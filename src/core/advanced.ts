import type { GameData, ItemInstance, Unit, WeaponDef } from './types';
import { equippedItem } from './grid';
import { canUse } from './inventory';

export interface ForecastWeaponOption {
  index: number; item: ItemInstance; weapon: WeaponDef;
  equipped: boolean; inRange: boolean;
}

/** 戰前預測可切換武器：背包內職業可用、耐久>0、非道具/治療杖；射程外標記不可選。 */
export function forecastWeaponOptions(data: GameData, unit: Unit, dist: number): ForecastWeaponOption[] {
  const eq = equippedItem(data, unit);
  const out: ForecastWeaponOption[] = [];
  unit.inventory.forEach((item, index) => {
    const weapon = data.weapons.get(item.itemId);
    if (!weapon || weapon.type === 'item' || weapon.type === 'staff') return;
    if (item.uses <= 0 || !canUse(data, unit.classId, item.itemId)) return;
    out.push({
      index, item, weapon, equipped: item === eq,
      inRange: dist >= weapon.range[0] && dist <= weapon.range[1],
    });
  });
  return out;
}

/** 裝備指定索引武器（移到背包最前，equippedItem 即取它）；裝備狀態隨單位/存檔同步。 */
export function equipWeaponAt(unit: Unit, index: number): boolean {
  if (index < 0 || index >= unit.inventory.length) return false;
  const [it] = unit.inventory.splice(index, 1);
  unit.inventory.unshift(it);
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
