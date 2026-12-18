import type { GameData, ItemInstance } from './types';

export const MAX_INVENTORY = 5;
export const MAX_CONVOY = 100;

export function makeItem(data: GameData, itemId: string): ItemInstance {
  const def = data.weapons.get(itemId);
  if (!def) throw new Error(`makeItem: unknown item ${itemId}`);
  return { itemId, uses: def.uses };
}

/** 職業可否裝備（item 道具任何人可用；武器看 class usableWeapons）。 */
export function canUse(data: GameData, classId: string, itemId: string): boolean {
  const def = data.weapons.get(itemId);
  if (!def) return false;
  if (def.type === 'item') return true;
  return data.classes.get(classId)?.usableWeapons.includes(def.type) ?? false;
}

/** 販賣價：定價 × 剩餘耐久比例 ÷ 2（無條件捨去）。 */
export function sellPrice(data: GameData, item: ItemInstance): number {
  const def = data.weapons.get(item.itemId);
  if (!def?.price) return 0;
  return Math.floor((def.price * Math.max(0, item.uses)) / def.uses / 2);
}

export interface InventoryHolder { inventory: ItemInstance[] }

/**
 * 角色間交換一件道具（以索引指定）。任一方索引無效或交換後超上限回傳 false 且不變更。
 * 兩邊都是同一人時視為調整順序（把 a 移到最前＝裝備）。
 */
export function tradeItem(a: InventoryHolder, aIndex: number, b: InventoryHolder, bIndex: number): boolean {
  if (aIndex < 0 || aIndex >= a.inventory.length) return false;
  if (a === b) {
    const [it] = a.inventory.splice(aIndex, 1);
    a.inventory.unshift(it);
    return true;
  }
  if (bIndex < 0) { // bIndex=-1：單向給予（b 需有空位）
    if (b.inventory.length >= MAX_INVENTORY) return false;
    b.inventory.push(a.inventory.splice(aIndex, 1)[0]);
    return true;
  }
  if (bIndex >= b.inventory.length) return false;
  [a.inventory[aIndex], b.inventory[bIndex]] = [b.inventory[bIndex], a.inventory[aIndex]];
  return true;
}

/** 存入倉庫（convoy）。角色欄位或倉庫滿回傳 false。 */
export function depositToConvoy(holder: InventoryHolder, index: number, convoy: ItemInstance[]): boolean {
  if (index < 0 || index >= holder.inventory.length) return false;
  if (convoy.length >= MAX_CONVOY) return false;
  convoy.push(holder.inventory.splice(index, 1)[0]);
  return true;
}

/** 從倉庫取出給角色。角色滿欄或索引無效回傳 false。 */
export function withdrawFromConvoy(holder: InventoryHolder, convoy: ItemInstance[], index: number): boolean {
  if (index < 0 || index >= convoy.length) return false;
  if (holder.inventory.length >= MAX_INVENTORY) return false;
  holder.inventory.push(convoy.splice(index, 1)[0]);
  return true;
}
