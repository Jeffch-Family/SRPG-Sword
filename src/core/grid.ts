import type { AiTeam, ChapterDef, GameData, ItemInstance, Pos, TerrainDef, Unit, WeaponDef } from './types';
import { canEquip, ensureBag } from './inventory';
import { effectiveWeaponDef } from './forge';
import { isFrozen } from './status';

function gridTeamOf(u: Pick<Unit, 'faction' | 'team'>): AiTeam {
  if (u.team) return u.team;
  if (u.faction === 'ally_npc') return 'ally';
  if (u.faction === 'enemy2') return 'third_party';
  return u.faction;
}
function gridAreHostile(a: Pick<Unit, 'faction' | 'team'>, b: Pick<Unit, 'faction' | 'team'>): boolean {
  const ta = gridTeamOf(a), tb = gridTeamOf(b);
  if (ta === tb) return false;
  if ((ta === 'player' && tb === 'ally') || (ta === 'ally' && tb === 'player')) return false;
  return true;
}

export const keyOf = (x: number, y: number): string => `${x},${y}`;
export const manhattan = (a: Pos, b: Pos): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(data: GameData, chapter: ChapterDef, x: number, y: number): TerrainDef {
  const row = chapter.map.terrain[y];
  const ch = row?.[x];
  const id = ch !== undefined ? chapter.map.legend[ch] : undefined;
  const terrain = id ? data.terrains.get(id) : undefined;
  if (!terrain) throw new Error(`terrainAt: no terrain at (${x},${y})`);
  return terrain;
}

/** 解析單位實際移動類型（支援單位級 movType 覆寫、職業 movType 與潛行判定）。 */
export function unitMovType(data: GameData, unit: Pick<Unit, 'classId'> & { movType?: string }): string {
  if (unit.movType) return unit.movType;
  return data.classes.get(unit.classId)?.movType ?? 'foot';
}

/** 判斷單位是否屬潛行移動類型（stealth：林地 1 耗、山地 2 耗、免費開寶箱）。 */
export function isStealthUnit(data: GameData, unit: Pick<Unit, 'classId'> & { movType?: string }): boolean {
  return unitMovType(data, unit) === 'stealth';
}

export const INDOOR_CAVALRY_MIN_COST = 2;

export function isIndoorTile(terrain: TerrainDef, chapter?: Pick<ChapterDef, 'indoor'>): boolean {
  return !!terrain.indoor || !!chapter?.indoor;
}

export function moveCostOf(data: GameData, chapter: ChapterDef, unit: Unit, x: number, y: number): number {
  const movType = unitMovType(data, unit);
  const terr = terrainAt(data, chapter, x, y);
  const base = terr.moveCost[movType] ?? 99;
  if (base < 99 && movType === 'mounted' && unit.classId !== 'supply_cart' && isIndoorTile(terr, chapter)) {
    return Math.max(INDOOR_CAVALRY_MIN_COST, terr.indoor ? base : base + 1);
  }
  return base;
}

/** #22-v4 裝備索引優先；索引失效時退回第一把合法武器並同步索引，槽位順序永不因裝備改變。 */
export function equippedItem(data: GameData, unit: Unit): ItemInstance | null {
  const { weapons } = ensureBag(data, unit);
  const legal = (item: ItemInstance | undefined): item is ItemInstance => {
    if (!item) return false;
    const w = data.weapons.get(item.itemId);
    return !!w && w.type !== 'item' && item.uses > 0 && canEquip(data, unit, item.itemId).ok;
  };
  const chosen = weapons[unit.equippedWeaponIndex ?? -1];
  if (legal(chosen)) return chosen;
  const fallbackIndex = weapons.findIndex(legal);
  if (fallbackIndex < 0) { unit.equippedWeaponIndex = undefined; return null; }
  unit.equippedWeaponIndex = fallbackIndex;
  return weapons[fallbackIndex];
}
/** 單位traits（#22）：unit.traits＋職業movType推導(mounted/flying/armored)去重；supply_cart 不掛騎兵弱點 trait。 */
export function unitTraits(data: GameData, unit: Unit): string[] {
  const cls = data.classes.get(unit.classId);
  const set = new Set<string>([...(unit.traits ?? []), ...(cls?.traits ?? [])]);
  if (cls?.movType === 'mounted' && unit.classId !== 'supply_cart') set.add('mounted');
  if (cls?.movType === 'flying') set.add('flying');
  if (cls?.movType === 'armored') set.add('armored');
  return [...set];
}
export function equippedWeapon(data: GameData, unit: Unit): WeaponDef | null {
  const item = equippedItem(data, unit);
  return item ? effectiveWeaponDef(data.weapons.get(item.itemId) ?? null, item) : null;
}

export interface MoveTile { x: number; y: number; cost: number; path: Pos[] }

/**
 * Dijkstra 移動範圍。地形 moveCost 依職業 movType，99 不可入；
 * 敵方單位格不可穿越，友方格可穿越不可停留。
 * 結果含起點（cost 0），排除其他有人佔的格。
 * movePoints 預設 unit.mov（再移動時傳剩餘移動力）。
 */
export function movementRange(
  data: GameData, chapter: ChapterDef, units: Unit[], unit: Unit, movePoints?: number,
): Map<string, MoveTile> {
  const budget = isFrozen(unit) ? 0 : (movePoints ?? unit.mov);
  const { width, height } = chapter.map;
  const occupied = new Map<string, Unit>();
  for (const u of units) if (u.alive && u.uid !== unit.uid) occupied.set(keyOf(u.x, u.y), u);

  const best = new Map<string, MoveTile>();
  const start: MoveTile = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(keyOf(unit.x, unit.y), start);
  // 簡單優先佇列（地圖小，線性取最小即可）
  const queue: MoveTile[] = [start];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  while (queue.length) {
    let mi = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].cost < queue[mi].cost) mi = i;
    const cur = queue.splice(mi, 1)[0];
    if (best.get(keyOf(cur.x, cur.y)) !== cur) continue;
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const occ = occupied.get(keyOf(nx, ny));
      if (occ && gridAreHostile(unit, occ)) continue; // 敵對陣營不可穿越；同盟（player/ally_npc）可穿越不可停留
      const step = moveCostOf(data, chapter, unit, nx, ny);
      if (step >= 99) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = keyOf(nx, ny);
      const prev = best.get(k);
      if (!prev || cost < prev.cost) {
        const tile: MoveTile = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
        best.set(k, tile);
        queue.push(tile);
      }
    }
  }
  // 友方佔格可穿越不可停留：從結果排除（起點保留）
  for (const k of [...best.keys()]) {
    if (occupied.has(k)) best.delete(k);
  }
  return best;
}

/** 從 pos 出發、曼哈頓距離在武器射程內的格（不做地圖邊界檢查，UI 繪製時自行裁切）。 */
export function attackTilesFrom(pos: Pos, weapon: WeaponDef): Pos[] {
  const [min, max] = weapon.range;
  const out: Pos[] = [];
  for (let dx = -max; dx <= max; dx++) {
    for (let dy = -max; dy <= max; dy++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d >= min && d <= max) out.push({ x: pos.x + dx, y: pos.y + dy });
    }
  }
  return out;
}

/** 威脅範圍：移動範圍每一格 + 裝備武器射程（裁切至地圖內）。 */
export function threatRange(
  data: GameData, chapter: ChapterDef, units: Unit[], unit: Unit,
): Set<string> {
  const out = new Set<string>();
  const weapon = equippedWeapon(data, unit);
  if (!weapon || weapon.type === 'staff' || weapon.type === 'song') return out;
  for (const tile of movementRange(data, chapter, units, unit).values()) {
    for (const p of attackTilesFrom(tile, weapon)) {
      if (p.x >= 0 && p.y >= 0 && p.x < chapter.map.width && p.y < chapter.map.height) {
        out.add(keyOf(p.x, p.y));
      }
    }
  }
  return out;
}


export type ActionKind = 'attack' | 'heal' | 'song';
export interface LegalWeaponOption { index: number; item: ItemInstance; weapon: WeaponDef; equipped: boolean }
export interface ActionAvailability {
  attackWeapons: LegalWeaponOption[]; healWeapons: LegalWeaponOption[];
  attackTargets: Unit[]; healTargets: Unit[];
  canAttack: boolean; canHeal: boolean;
}

/** #22-v2：獨立掃描武器欄4格，不受目前主手限制；合法=武器種/Wlv/專屬通過且耐久>0。 */
export function legalWeaponOptions(data: GameData, unit: Unit, action?: ActionKind): LegalWeaponOption[] {
  const { weapons } = ensureBag(data, unit);
  const eq = equippedItem(data, unit);
  const out: LegalWeaponOption[] = [];
  weapons.slice(0, 4).forEach((item) => {
    const weapon = data.weapons.get(item.itemId);
    if (!weapon || weapon.type === 'item' || item.uses <= 0) return;
    if (!canEquip(data, unit, item.itemId).ok) return;
    if (action === 'attack' && (weapon.type === 'staff' || weapon.type === 'song')) return;
    if (action === 'heal' && weapon.type !== 'staff') return;
    if (action === 'song' && weapon.type !== 'song') return;
    out.push({ index: unit.inventory.indexOf(item), item, weapon, equipped: item === eq });
  });
  return out;
}

/** 指定武器可命中的目標；治療認同盟受傷單位（含 ally_npc），攻擊認敵對陣營（含 enemy2）。 */
export function targetsForWeapon(data: GameData, units: Unit[], unit: Unit, weapon: WeaponDef, from?: Pos): Unit[] {
  const origin = from ?? unit;
  const [min, max] = weapon.range;
  return units.filter((u) => {
    if (!u.alive || u.uid === unit.uid) return false;
    const d = manhattan(origin, u);
    if (d < min || d > max) return false;
    return weapon.type === 'staff'
      ? !gridAreHostile(unit, u) && u.hp < u.maxHp && !u.cannotHeal && !u.isStructure
      : gridAreHostile(unit, u);
  });
  void data;
}

/** #22-v2 雙模式判定：攻擊與治療各自掃全背包，可同時成立、互不抑制。 */
export function actionAvailability(data: GameData, units: Unit[], unit: Unit, from?: Pos): ActionAvailability {
  const attackWeapons = legalWeaponOptions(data, unit, 'attack');
  const healWeapons = legalWeaponOptions(data, unit, 'heal');
  const uniq = (lists: Unit[][]) => [...new Map(lists.flat().map((u) => [u.uid, u])).values()];
  const attackTargets = uniq(attackWeapons.map((o) => targetsForWeapon(data, units, unit, o.weapon, from)));
  const healTargets = uniq(healWeapons.map((o) => targetsForWeapon(data, units, unit, o.weapon, from)));
  return {
    attackWeapons, healWeapons, attackTargets, healTargets,
    canAttack: attackTargets.length > 0, canHeal: healTargets.length > 0,
  };
}

/** 移動預覽紅/綠格：每個可停留格聯集全部合法攻擊武器/法杖的實際射程環（含各自最大射程）。 */
export function actionPreviewTiles(
  data: GameData, unit: Unit, moveTiles: Iterable<Pos>, mapWidth: number, mapHeight: number,
): { attack: Set<string>; heal: Set<string> } {
  const attack = new Set<string>(); const heal = new Set<string>();
  const atkWeapons = legalWeaponOptions(data, unit, 'attack').map((o) => o.weapon);
  const healWeapons = legalWeaponOptions(data, unit, 'heal').map((o) => o.weapon);
  for (const tile of moveTiles) {
    for (const w of atkWeapons) for (const p of attackTilesFrom(tile, w))
      if (p.x >= 0 && p.y >= 0 && p.x < mapWidth && p.y < mapHeight) attack.add(keyOf(p.x, p.y));
    for (const w of healWeapons) for (const p of attackTilesFrom(tile, w))
      if (p.x >= 0 && p.y >= 0 && p.x < mapWidth && p.y < mapHeight) heal.add(keyOf(p.x, p.y));
  }
  return { attack, heal };
}

/**
 * 從 from（預設 unit 目前位置）可攻擊的目標：
 * 一般武器 → 敵對存活單位；staff → 友方受傷單位（不含自己）。
 */
export function targetsInRange(data: GameData, units: Unit[], unit: Unit, from?: Pos): Unit[] {
  const weapon = equippedWeapon(data, unit);
  return weapon ? targetsForWeapon(data, units, unit, weapon, from) : [];
}

/** 騎兵（mounted）行動後可再移動（canto）：剩餘移動力 = unit.mov - pathCost。 */
export function canCanto(data: GameData, unit: Unit): boolean {
  return data.classes.get(unit.classId)?.movType === 'mounted';
}
/** #22-v10 再移動完成唯一狀態轉換：落新格即 acted，呼叫端在 finally 執行，動畫異常也不卡死。 */
export function completeCantoMove(unit: Unit, tile: Pos): { acted: true; mode: 'idle' } {
  unit.x = tile.x; unit.y = tile.y; unit.acted = true;
  return { acted: true, mode: 'idle' };
}

/** #22-v5 一鍵智慧移位：選中 A 後點敵/傷友，自動找落腳格＋暫切武器（傳統流程不變）。 */
export interface SmartApproach {
  kind: ActionKind; targetUid: string;
  /** inventory 合併索引（equipWeaponAt 用）；weaponIndex 為武器欄索引。 */
  index: number; weaponIndex: number; weapon: WeaponDef;
  tile: MoveTile; distance: number; canCounter: boolean; terrainScore: number;
}
export type SmartClickDecision = 'attack' | 'heal' | 'switch' | 'inspect';
/** 點選判定：敵對=攻擊、傷同盟（有杖）=治療、滿血未行動我方=切選、其餘查看。 */
export function smartClickDecision(actor: Unit, clicked: Unit, hasHealStaff: boolean): SmartClickDecision {
  if (clicked.uid === actor.uid) return 'inspect';
  if (gridAreHostile(actor, clicked)) return 'attack';
  if (clicked.hp < clicked.maxHp && hasHealStaff && !clicked.cannotHeal && !clicked.isStructure) return 'heal';
  if (clicked.faction === actor.faction && !clicked.acted && clicked.hp >= clicked.maxHp) return 'switch';
  if (clicked.faction === actor.faction && !clicked.acted && (!hasHealStaff || clicked.cannotHeal || clicked.isStructure)) return 'switch';
  return 'inspect';
}
function approachTilesFor(
  data: GameData, chapter: ChapterDef, units: Unit[], actor: Unit, target: Unit,
  kind: ActionKind, opt: LegalWeaponOption, moveTiles: Map<string, MoveTile>,
): SmartApproach[] {
  const targetWeapon = equippedWeapon(data, target);
  const out: SmartApproach[] = [];
  for (const tile of moveTiles.values()) {
    const distance = manhattan(tile, target);
    if (distance < opt.weapon.range[0] || distance > opt.weapon.range[1]) continue;
    const terr = terrainAt(data, chapter, tile.x, tile.y);
    out.push({
      kind, targetUid: target.uid, index: opt.index,
      weaponIndex: actor.weapons?.indexOf(opt.item) ?? -1, weapon: opt.weapon,
      tile, distance,
      canCounter: kind === 'attack' && !!targetWeapon && targetWeapon.type !== 'staff'
        && distance >= targetWeapon.range[0] && distance <= targetWeapon.range[1],
      terrainScore: terr.avoidBonus + terr.defBonus,
    });
  }
  void units;
  return out;
}
/** 落腳評分：避反擊最高 → 地形（迴避+物防）→ 原地/最短移動 → 路徑短。 */
export function compareApproach(a: SmartApproach, b: SmartApproach): number {
  return Number(a.canCounter) - Number(b.canCounter)
    || b.terrainScore - a.terrainScore
    || a.tile.cost - b.tile.cost
    || a.tile.path.length - b.tile.path.length
    || a.distance - b.distance;
}
/**
 * 找最佳落腳格。攻擊：先試目前裝備武器，夠不到才依武器欄順序掃第一把能打中的暫切；
 * 治療：主手法杖優先，否則全杖依落腳評分選最合適（遠癒可原地時勝過回復杖走位）。
 * 候選格必為可達、無人佔（原位含）、與目標距離在所選武器射程內。
 */
export function findBestApproachTile(
  data: GameData, chapter: ChapterDef, units: Unit[], actor: Unit, target: Unit, kind: ActionKind,
): SmartApproach | null {
  if (!actor.alive || !target.alive || actor.uid === target.uid) return null;
  if (kind === 'attack' && !gridAreHostile(actor, target)) return null;
  if (kind === 'heal' && (gridAreHostile(actor, target) || target.hp >= target.maxHp || target.cannotHeal || target.isStructure)) return null;
  const options = legalWeaponOptions(data, actor, kind);
  if (!options.length) return null;
  const moveTiles = movementRange(data, chapter, units, actor);
  const equipped = options.find((o) => o.equipped);
  if (kind === 'attack') {
    const ordered = equipped ? [equipped, ...options.filter((o) => o !== equipped)] : options;
    for (const opt of ordered) {
      const cands = approachTilesFor(data, chapter, units, actor, target, kind, opt, moveTiles);
      if (cands.length) return cands.sort(compareApproach)[0];
    }
    return null;
  }
  if (equipped) {
    const cands = approachTilesFor(data, chapter, units, actor, target, kind, equipped, moveTiles);
    if (cands.length) return cands.sort(compareApproach)[0];
  }
  const all = options.flatMap((opt) => approachTilesFor(data, chapter, units, actor, target, kind, opt, moveTiles));
  if (!all.length) return null;
  const slotOrder = new Map(options.map((o, i) => [o.index, i]));
  return all.sort((a, b) => compareApproach(a, b) || (slotOrder.get(a.index)! - slotOrder.get(b.index)!))[0];
}
/** 一鍵返回：退回原格＋還原原裝備（不耗行動，呼叫端重進移動選取）。 */
export function restoreSmartApproach(actor: Unit, origin: Pos, equippedWeaponIndex: number | undefined): void {
  actor.x = origin.x; actor.y = origin.y;
  actor.equippedWeaponIndex = equippedWeaponIndex;
}
