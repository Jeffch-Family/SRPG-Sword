import type { GameData, ItemInstance, Unit, WeaponDef } from './types';
import { equippedItem } from './grid';
import { addToBag, canEquip, ensureBag, makeItem, syncInventory } from './inventory';
import { combatStatsForWeapon, isEffectiveAgainst, triangleBonus, magicTriangleBonus } from './combat';

export interface ForecastWeaponOption {
  index: number; item: ItemInstance; weapon: WeaponDef;
  equipped: boolean; inRange: boolean;
  locked?: boolean; lockReason?: string;
  compare?: WeaponCompareRow[];
  effective?: boolean; triangle?: 'advantage' | 'disadvantage' | 'none';
}
export interface WeaponCompareRow { label: string; cur: string; next: string; diff: number; arrow: '▲' | '▼' | '' }
/** #22切武器即時試算：攻擊/射程/命中/必殺/攻速差值，上升綠▲下降紅▼（含重武器扣Spd）。 */
export function compareWeapons(data: GameData, unit: Unit, cur: WeaponDef | null, next: WeaponDef, target?: Unit): WeaponCompareRow[] {
  const cs = combatStatsForWeapon(unit, cur); // SSOT：與速查/詳細同一純函式
  const ns = combatStatsForWeapon(unit, next);
  // #24-A 切武器命中差須含對目標相剋（換武器種時 ±15），否則差值與預覽最終命中打架
  const triHitFor = (w: WeaponDef | null): number => {
    if (!target || !w) return 0;
    const tw = equippedItem(data, target);
    const td = tw ? data.weapons.get(tw.itemId) ?? null : null;
    return triangleBonus(w.type, td?.type ?? '').hit + magicTriangleBonus(w, td).hit;
  };
  const rows: Array<[string, number, number, string?, string?]> = [
    ['攻擊', cs.attack, ns.attack],
    ['射程', cur?.range[1] ?? 0, next.range[1], cs.range, ns.range],
    ['命中', cs.hit + triHitFor(cur), ns.hit + triHitFor(next)],
    ['必殺', cs.crit, ns.crit],
    ['攻速', cs.atkSpeed, ns.atkSpeed],
  ];
  const out = rows.map(([label, c, n, cs, ns]) => ({
    label, cur: cs ?? String(c), next: ns ?? String(n), diff: n - c,
    arrow: (n > c ? '▲' : n < c ? '▼' : '') as '▲' | '▼' | '',
  }));
  if (target && isEffectiveAgainst(data, next, target))
    out.push({ label: '特效', cur: '—', next: '特效×2', diff: 1, arrow: '▲' });
  return out;
}

/** 戰前預測可切換武器：背包內職業可用、耐久>0、非道具/治療杖；射程外標記不可選。 */
export function forecastWeaponOptions(data: GameData, unit: Unit, dist: number, target?: Unit): ForecastWeaponOption[] {
  const eq = equippedItem(data, unit);
  const cur = eq ? data.weapons.get(eq.itemId) ?? null : null;
  const { weapons } = ensureBag(data, unit);
  const out: ForecastWeaponOption[] = [];
  weapons.forEach((item) => {
    const weapon = data.weapons.get(item.itemId);
    if (!weapon || weapon.type === 'item' || weapon.type === 'staff') return;
    if (item.uses <= 0) return;
    const chk = canEquip(data, unit, item.itemId);
    const targetWeapon = target ? equippedItem(data, target) : null;
    const targetDef = targetWeapon ? data.weapons.get(targetWeapon.itemId) ?? null : null;
    const triHit = (targetDef ? triangleBonus(weapon.type, targetDef.type).hit : 0)
      + magicTriangleBonus(weapon, targetDef).hit;
    out.push({
      index: unit.inventory.indexOf(item), item, weapon, equipped: item === eq,
      inRange: dist >= weapon.range[0] && dist <= weapon.range[1] && chk.ok,
      locked: !chk.ok, lockReason: chk.reason,
      compare: compareWeapons(data, unit, cur, weapon, target),
      effective: target ? isEffectiveAgainst(data, weapon, target) : false,
      triangle: triHit > 0 ? 'advantage' : triHit < 0 ? 'disadvantage' : 'none',
    });
  });
  return out;
}

/** #22-v4 裝備指定合併索引武器：只更新 equippedWeaponIndex，武器欄與合併清單順序完全不變。 */
export function equipWeaponAt(unit: Unit, index: number): boolean {
  if (index < 0 || index >= unit.inventory.length) return false;
  const item = unit.inventory[index];
  const weaponIndex = unit.weapons?.indexOf(item) ?? -1;
  if (weaponIndex < 0) return false;
  unit.equippedWeaponIndex = weaponIndex;
  return true;
}


export interface DetailEquipContext { phase: string; mode?: string }
/** #22-v2 詳細頁換裝權限：僅我方回合、我方且未行動；敵軍/已待機唯讀。 */
export function detailEquipAllowed(unit: Unit, ctx: DetailEquipContext): boolean {
  return ctx.phase === 'player' && unit.faction === 'player' && unit.alive && !unit.acted;
}
/** 詳細頁點選裝備：驗證合法武器後才移到主手；非法/唯讀不動背包。 */
export function equipFromDetail(data: GameData, unit: Unit, index: number, ctx: DetailEquipContext): boolean {
  if (!detailEquipAllowed(unit, ctx)) return false;
  const item = unit.inventory[index];
  const weapon = item ? data.weapons.get(item.itemId) : undefined;
  if (!item || !weapon || weapon.type === 'item' || item.uses <= 0) return false;
  if (!canEquip(data, unit, item.itemId).ok) return false;
  return equipWeaponAt(unit, index);
}

/** #22-v2 DEBUG發放單一單位（可測）：補Wlv8、缺裝補齊、欄滿擠掉同欄最後一件，新攻擊武器置主手。 */
export function grantDebugEquipment(data: GameData, unit: Unit, ids: string[]): void {
  unit.wlv = Math.max(unit.wlv ?? 1, 8);
  for (const id of ids) {
    if (unit.inventory.some((i) => i.itemId === id)) continue;
    if (!addToBag(data, unit, makeItem(data, id))) {
      const { weapons, items } = ensureBag(data, unit);
      const bag = data.weapons.get(id)?.type === 'item' ? items : weapons;
      if (!bag.length) continue;
      bag[bag.length - 1] = makeItem(data, id);
      syncInventory(unit);
    }
  }
  const { weapons } = ensureBag(data, unit);
  const firstNewIndex = weapons.findIndex((i) => ids.includes(i.itemId) && data.weapons.get(i.itemId)?.type !== 'staff');
  if (firstNewIndex >= 0) unit.equippedWeaponIndex = firstNewIndex; // 只移裝備金框，不重排槽位
}
/** 莉瑟未登場先按發放：旗標在增援入場後補落雷+Wlv8；已補或未設旗標回傳false。 */
export function applyPendingLiseGrant(data: GameData, units: Unit[], pending: boolean): boolean {
  if (!pending) return false;
  const lise = units.find((u) => u.charId === 'lise' && u.faction === 'player' && u.alive);
  if (!lise) return false;
  grantDebugEquipment(data, lise, ['thunder_bolt']);
  return true;
}

/** 戰鬥背景分組：同組地形不需切換背景。 */
export function terrainBgGroup(terrainId: string): string {
  if (terrainId === 'forest') return 'forest';
  if (terrainId === 'bridge' || terrainId === 'river') return 'bridge';
  if (['fort', 'gate', 'wall', 'village'].includes(terrainId)) return 'fort';
  return 'plain';
}

/** #26-A 遠程全景 Pan 條件：距離>=2 且非治療強制單背景，一律 2W 全景 Pan（同地形/異地形皆同）。 */
export function shouldPanPresentation(dist: number, forceSingle = false): boolean {
  return dist >= 2 && !forceSingle;
}
/** @deprecated #26-A dualBg 切鏡已廢，永遠 false；遠程改 shouldPanPresentation 全景 Pan。 */
export function shouldDualBackground(dist: number, attackerTerrainId = 'plain', defenderTerrainId = 'plain'): boolean {
  void dist; void attackerTerrainId; void defenderTerrainId;
  return false;
}
/** @deprecated #26-A whipPan 隱藏人切鏡已廢；保留常數相容舊引用，Pan 跟隨見 viewport.panCamXAt。 */
export const WHIP_PAN_MS = 170;
/** 遠程演出判定：距離>=2 且武器可打到該距離（弓2-2/魔法投擲1-2/治療杖強制）。 */
export function isRangedPresentation(dist: number, weapon: WeaponDef | null, force = false): boolean {
  if (force) return true;
  return dist >= 2 && !!weapon && weapon.range[1] >= 2;
}

export const BATTLE_ANIM_KEY = 'srpg-battle-anim';
export function parseBattleAnim(value: string | null): boolean { return value !== 'off'; }

/** #26-A 呈現模式：距離>=2一律2W全景Pan（廢dualBg切鏡）、貼臉魔法法術、治療雙人同框。 */
export type BattlePresentation = 'melee' | 'magic-close' | 'ranged-single' | 'ranged-pan' | 'heal-single';
export function battlePresentation(dist: number, weapon: WeaponDef | null,
  attackerTerrainId = 'plain', defenderTerrainId = 'plain', heal = false): BattlePresentation {
  if (heal || weapon?.type === 'staff') return 'heal-single';
  const isMagic = !!weapon?.magic && weapon.type !== 'staff';
  if (isMagic && dist <= 1) return 'magic-close';
  if (dist >= 2 && weapon && weapon.range[1] >= 2)
    return 'ranged-pan'; // #26-A 距離>=2必2W全景Pan，鏡頭跟隨投射物、雙方alpha=1
  return 'melee';
}
export const shouldDualBackgroundPresentation = (dist: number, a = 'plain', d = 'plain') => shouldDualBackground(dist, a, d);
/** #26-A Pan 背景單張 2W（同圖鏡像拼接無縫），鏡頭 clamp 無黑邊。 */
export const PAN_BG_WIDTH_RATIO = 2.0;
/** @deprecated #26-A dualBg 已廢，保留相容。 */
export const DUAL_BG_WIDTH_RATIO = 1.0;
/** #26-A 可見度契約：Pan 全程雙方 alpha=1，永不隱藏任何一側（含結算/EXP）。 */
export function dualBgVisible(fighterSide: 'attacker' | 'defender', bgSide: 'attacker' | 'defender'): boolean {
  void fighterSide; void bgSide;
  return true;
}
/** 版本浮水印僅標題畫面顯示。 */
export function versionBadgeVisible(mode: string): boolean { return mode === 'title'; }
/** 速查卡攻擊標籤：法系武器顯示魔攻、物理顯示物攻。 */
export function attackLabelForWeapon(weapon: WeaponDef | null | undefined): '魔攻' | '物攻' {
  return weapon?.magic ? '魔攻' : '物攻';
}
/** 魔法投射物規格：火球半徑>=18、暗/奧術>=16，飛行220~280ms清晰可見。 */
/** #25 遠程投射物可見度規格：舊箭74x8px/170~280ms+add混亮天幾乎不可見（3803/3805）；
 * 加大加亮加深色描邊、放慢飛行、拖尾加粗，2格+弓/魔法全程可追蹤。 */
export const PROJECTILE_FX = {
  bowLength: 184, bowShaftH: 12, bowHeadH: 30, // 箭全長/桿高/箭頭高（舊74/4/8）
  flightMs: 460, exitMs: 340, enterMs: 400, // 單背景全程/dualBg射出段/dualBg入畫段（舊280/170/200）
  trailSize: 48, trailAlpha: 0.85, // 拖尾（舊27~28/0.5）
  magicMinRadius: 24,
} as const;
export function magicProjectileStyle(weaponType: string | undefined, enemy = false):
  { color: number; radius: number; flightMs: number; enterMs: number; closeMs: number } {
  // #25 半徑18/16->24/22、飛行260/240->400、入畫220/200->360
  if (weaponType === 'fire') return { color: 0xff6a1f, radius: 24, flightMs: 400, enterMs: 360, closeMs: 300 }; // 炎之書一律橘紅火球
  if (enemy) return { color: 0x9a5cff, radius: 22, flightMs: 380, enterMs: 340, closeMs: 300 }; // 帝國魔導兵紫藍能量球
  if (weaponType === 'thunder') return { color: 0xffe14d, radius: 22, flightMs: 380, enterMs: 340, closeMs: 290 };
  if (weaponType === 'wind') return { color: 0x6affc4, radius: 22, flightMs: 380, enterMs: 340, closeMs: 290 };
  return { color: 0xff6a1f, radius: 24, flightMs: 400, enterMs: 360, closeMs: 300 }; // 炎之書橘紅火球
}
/** HUD HP 單調防護（純函式）：damage 不可變高、heal 不可變低、init/reset 直接覆寫基準。 */
export function monotonicHudHp(cur: number | undefined, hp: number, kind: 'init' | 'damage' | 'heal'): number {
  const shown = Math.max(0, hp);
  if (cur === undefined || kind === 'init') return shown;
  return kind === 'damage' ? Math.min(cur, shown) : Math.max(cur, shown);
}
/** Cut-in 眼睛垂直位置（立繪高度%）：2026-12-22 目視量測 504x504 立繪。 */
export const CUTIN_EYE_Y: Record<string, number> = {
  kai: 25, barton: 23, nia: 33, sister_mio: 27, lise: 26, boss_garem: 22,
};
/**
 * object-position Y%（#04重算）：504方圖cover進108cqw×30cqh band（20:9可見切片r=12.5%），
 * 眼睛在band內位置 y=(e/r)-p(1/r-1)（e=眼睛%,r=.125）；p太小→眼睛被推向band下緣裁掉，
 * 必須調大p把原圖上拉。莉瑟p23實機完美為基準驗證公式（y≈47%），其餘依此解p使眼睛落45~48%。
 */
export const CUTIN_POS_Y: Record<string, number> = {
  kai: 22, barton: 20, nia: 31, sister_mio: 24, lise: 23, boss_garem: 19,
};

/** #22-v3 Forecast Dock 模型：1~4 把武器膠囊＋單行差值列（差值沿用 compareWeapons 試算函式）。 */
export interface ForecastDockModel {
  count: number;
  selectedIndex: number;
  compareRows: WeaponCompareRow[];
  showCompare: boolean;
}
export function forecastDockModel(options: ForecastWeaponOption[], compareRows?: WeaponCompareRow[]): ForecastDockModel {
  const selected = options.find((o) => o.equipped) ?? options[0];
  const rows = (compareRows ?? selected?.compare ?? []).filter((r) => r.label !== '特效');
  return {
    count: Math.min(4, options.length),
    selectedIndex: selected?.index ?? -1,
    compareRows: rows,
    showCompare: options.length > 1,
  };
}

/** 遠距斬擊波派發：射程含2的近戰武器在2格改銀藍月牙劍氣（薙刀已改射程1，不觸發）。
 * 弓/投擲/魔法維持原投射物；僅非弓非魔法非投擲的近戰武器走劍氣。 */
export function rangedStrikeKind(weapon: { id?: string; type?: string; magic?: unknown; range?: number[] } | null | undefined,
  thrown: unknown): 'crescent' | 'projectile' {
  if (!weapon || thrown) return 'projectile';
  if (weapon.range && Math.max(...weapon.range) < 2) return 'projectile'; // #23-A-AllInOne 薙刀射程1，無2格劍氣
  if (weapon.type === 'bow' || weapon.type === 'staff' || weapon.magic) return 'projectile';
  return 'crescent';
}
export const CRESCENT_WAVE = { color: 0x9fd0ff, coreColor: 0xffffff, flightMs: 240, enterMs: 210 } as const;
