import type { GameData, ItemInstance, Unit, WeaponDef } from './types';
import { equippedItem } from './grid';
import { canEquip, ensureBag, syncInventory } from './inventory';
import { attackSpeed, baseCritRate, baseHitRate, isEffectiveAgainst } from './combat';

export interface ForecastWeaponOption {
  index: number; item: ItemInstance; weapon: WeaponDef;
  equipped: boolean; inRange: boolean;
  locked?: boolean; lockReason?: string;
  compare?: WeaponCompareRow[];
}
export interface WeaponCompareRow { label: string; cur: string; next: string; diff: number; arrow: '▲' | '▼' | '' }
/** #22切武器即時試算：攻擊/射程/命中/必殺/攻速差值，上升綠▲下降紅▼（含重武器扣Spd）。 */
export function compareWeapons(data: GameData, unit: Unit, cur: WeaponDef | null, next: WeaponDef, target?: Unit): WeaponCompareRow[] {
  const atk = (w: WeaponDef | null) => !w ? 0 : (w.magic || w.damageType === 'magic' ? unit.stats.mag : unit.stats.str) + w.might;
  const rows: Array<[string, number, number, string?, string?]> = [
    ['攻擊', atk(cur), atk(next)],
    ['射程', cur?.range[1] ?? 0, next.range[1], cur ? `${cur.range[0]}~${cur.range[1]}` : '—', `${next.range[0]}~${next.range[1]}`],
    ['命中', baseHitRate(cur, unit), baseHitRate(next, unit)],
    ['必殺', baseCritRate(cur, unit), baseCritRate(next, unit)],
    ['攻速', attackSpeed(unit, cur), attackSpeed(unit, next)],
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
    out.push({
      index: unit.inventory.indexOf(item), item, weapon, equipped: item === eq,
      inRange: dist >= weapon.range[0] && dist <= weapon.range[1] && chk.ok,
      locked: !chk.ok, lockReason: chk.reason,
      compare: compareWeapons(data, unit, cur, weapon, target),
    });
  });
  return out;
}

/** 裝備指定索引武器（移到背包最前，equippedItem 即取它）；裝備狀態隨單位/存檔同步。 */
export function equipWeaponAt(unit: Unit, index: number): boolean {
  if (index < 0 || index >= unit.inventory.length) return false;
  const [it] = unit.inventory.splice(index, 1);
  unit.inventory.unshift(it);
  if (unit.weapons?.includes(it)) { // 同步武器欄第0格=裝備
    unit.weapons = [it, ...unit.weapons.filter((i) => i !== it)];
    syncInventory(unit);
  }
  return true;
}

/** 戰鬥背景分組：同組地形不需切換背景。 */
export function terrainBgGroup(terrainId: string): string {
  if (terrainId === 'forest') return 'forest';
  if (terrainId === 'bridge' || terrainId === 'river') return 'bridge';
  if (['fort', 'gate', 'wall', 'village'].includes(terrainId)) return 'fort';
  return 'plain';
}

/** 遠攻雙背景條件：距離>=2 一律 A圖攻擊方→甩鏡→B圖防守方（同地形也切）。 */
export function shouldDualBackground(dist: number, _attackerTerrainId?: string, _defenderTerrainId?: string): boolean {
  return dist >= 2;
}
/** 甩鏡時長（ms）：0.14-0.20s 內。 */
export const WHIP_PAN_MS = 170;
/** 遠程演出判定：距離>=2 且武器可打到該距離（弓2-2/魔法投擲1-2/治療杖強制）。 */
export function isRangedPresentation(dist: number, weapon: WeaponDef | null, force = false): boolean {
  if (force) return true;
  return dist >= 2 && !!weapon && weapon.range[1] >= 2;
}

export const BATTLE_ANIM_KEY = 'srpg-battle-anim';
export function parseBattleAnim(value: string | null): boolean { return value !== 'off'; }

/** #04 呈現模式（覆寫#03）：距離>=2一律兩段式dualBg分鏡（同地形也切）、貼臉魔法法術、治療雙人同框。 */
export type BattlePresentation = 'melee' | 'magic-close' | 'ranged-single' | 'ranged-dual' | 'heal-single';
export function battlePresentation(dist: number, weapon: WeaponDef | null,
  attackerTerrainId = 'plain', defenderTerrainId = 'plain', heal = false): BattlePresentation {
  if (heal || weapon?.type === 'staff') return 'heal-single';
  const isMagic = !!weapon?.magic && weapon.type !== 'staff';
  if (isMagic && dist <= 1) return 'magic-close';
  if (dist >= 2 && weapon && weapon.range[1] >= 2) return 'ranged-dual'; // 同地形也切鏡（#04補充覆寫）
  return 'melee';
}
export const shouldDualBackgroundPresentation = (dist: number, _a = 'plain', _d = 'plain') => dist >= 2;
/** dualBg背景嚴格單張全屏寬（1.0W）visible切換，禁止1.05W重疊露右緣縫。 */
export const DUAL_BG_WIDTH_RATIO = 1.0;
/** dualBg每一刻只允許當前鏡頭側角色可見（含finishStrike結算/EXP）。 */
export function dualBgVisible(fighterSide: 'attacker' | 'defender', bgSide: 'attacker' | 'defender'): boolean {
  return fighterSide === bgSide;
}
/** 版本浮水印僅標題畫面顯示。 */
export function versionBadgeVisible(mode: string): boolean { return mode === 'title'; }
/** 速查卡攻擊標籤：法系武器顯示魔攻、物理顯示物攻。 */
export function attackLabelForWeapon(weapon: WeaponDef | null | undefined): '魔攻' | '物攻' {
  return weapon?.magic ? '魔攻' : '物攻';
}
/** 魔法投射物規格：火球半徑>=18、暗/奧術>=16，飛行220~280ms清晰可見。 */
export function magicProjectileStyle(weaponType: string | undefined, enemy = false):
  { color: number; radius: number; flightMs: number; enterMs: number; closeMs: number } {
  if (weaponType === 'fire') return { color: 0xff6a1f, radius: 18, flightMs: 260, enterMs: 220, closeMs: 200 }; // 炎之書一律橘紅火球
  if (enemy) return { color: 0x9a5cff, radius: 16, flightMs: 240, enterMs: 200, closeMs: 200 }; // 帝國魔導兵紫藍能量球
  if (weaponType === 'thunder') return { color: 0xffe14d, radius: 16, flightMs: 240, enterMs: 200, closeMs: 190 };
  if (weaponType === 'wind') return { color: 0x6affc4, radius: 16, flightMs: 240, enterMs: 200, closeMs: 190 };
  return { color: 0xff6a1f, radius: 18, flightMs: 260, enterMs: 220, closeMs: 200 }; // 炎之書橘紅火球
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
