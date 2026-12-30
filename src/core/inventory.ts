import type { GameData, ItemInstance, Unit, WeaponDef } from './types';
import { effectiveReqWlv } from './growth';

/** #22 背包4+4：武器欄4＋道具/飾品欄4，徹底分離不互搶。MAX_INVENTORY保留舊名=合併上限8。 */
export const MAX_WEAPONS = 4;
export const MAX_ITEMS = 4;
export const MAX_INVENTORY = MAX_WEAPONS + MAX_ITEMS;
export const MAX_CONVOY = 100;

/** 專武或 S 階傳說武器耐久歸零後進入破損狀態，保留在背包不消失待修復。 */
export function isPreservedOnBreak(def: WeaponDef | null | undefined): boolean {
  if (!def || def.type === 'item' || def.type === 'monster') return false;
  return Boolean(def.exclusiveCharId) || def.rankReq === 'S';
}

/** 判斷道具實例是否為已破損（耐久 0）之武器。 */
export function isBrokenWeapon(data: GameData, item: ItemInstance | null | undefined): boolean {
  if (!item || item.uses > 0) return false;
  const def = data.weapons.get(item.itemId);
  return Boolean(def && def.type !== 'item' && def.type !== 'monster');
}

/** 消耗武器 1 點耐久；專武／S 階歸零保留破損不移除，其餘武器歸零自武器欄移除。 */
export function consumeWeaponUse(
  data: GameData,
  actor: Unit,
  item: ItemInstance,
): { broken: boolean; removed: boolean } {
  item.uses = Math.max(0, item.uses - 1);
  if (item.uses > 0) return { broken: false, removed: false };
  const def = data.weapons.get(item.itemId);
  if (isPreservedOnBreak(def)) return { broken: true, removed: false };
  if (actor.weapons) {
    const idx = actor.weapons.indexOf(item);
    if (idx >= 0) actor.weapons.splice(idx, 1);
    syncInventory(actor);
  }
  return { broken: true, removed: true };
}

export function makeItem(data: GameData, itemId: string): ItemInstance {
  const def = data.weapons.get(itemId) ?? data.items?.get(itemId);
  if (!def) throw new Error(`makeItem: unknown item ${itemId}`);
  return { itemId, uses: def.uses };
}
export const isItemDef = (data: GameData, itemId: string): boolean =>
  data.weapons.get(itemId)?.type === 'item' || !!data.items?.has(itemId);

/** 把合併清單拆成4+4（超出上限者丟回overflow供倉庫/戰利品處理，不默默消失由呼叫端決定）。 */
export function splitInventory(data: GameData, inv: ItemInstance[]):
  { weapons: ItemInstance[]; items: ItemInstance[]; overflow: ItemInstance[] } {
  const weapons: ItemInstance[] = [], items: ItemInstance[] = [], overflow: ItemInstance[] = [];
  for (const it of inv) {
    const bag = isItemDef(data, it.itemId) ? items : weapons;
    if (bag.length < (bag === items ? MAX_ITEMS : MAX_WEAPONS)) bag.push(it);
    else overflow.push(it);
  }
  return { weapons, items, overflow };
}

export interface BagHolder {
  inventory: ItemInstance[]; weapons?: ItemInstance[]; items?: ItemInstance[];
}
/** 同步合併檢視 inventory=[...weapons,...items]（舊存檔/舊UI相容）。 */
export function syncInventory(holder: BagHolder): void {
  if (holder.weapons && holder.items) holder.inventory = [...holder.weapons, ...holder.items];
}
/** 確保holder有4+4欄位（舊存檔只有inventory時依類型拆分；直接push進inventory的舊路徑也會被吸收）。 */
export function ensureBag(data: GameData, holder: BagHolder): { weapons: ItemInstance[]; items: ItemInstance[] } {
  if (!holder.weapons || !holder.items) {
    const s = splitInventory(data, holder.inventory ?? []);
    holder.weapons = s.weapons; holder.items = [...s.items, ...s.overflow].slice(0, MAX_ITEMS);
    syncInventory(holder);
    return { weapons: holder.weapons, items: holder.items };
  }
  // 吸收直接push到inventory但不在兩欄的物件（舊測試/舊UI路徑）
  const known = new Set([...holder.weapons, ...holder.items]);
  for (const it of holder.inventory ?? []) {
    if (known.has(it)) continue;
    const bag = isItemDef(data, it.itemId) ? holder.items : holder.weapons;
    if (bag.length < (bag === holder.items ? MAX_ITEMS : MAX_WEAPONS)) bag.push(it);
  }
  syncInventory(holder);
  return { weapons: holder.weapons, items: holder.items };
}
/** 加入正確欄位；滿欄回false不變更。 */
export function addToBag(data: GameData, holder: BagHolder, item: ItemInstance): boolean {
  const { weapons, items } = ensureBag(data, holder);
  const bag = isItemDef(data, item.itemId) ? items : weapons;
  if (bag.length >= (bag === items ? MAX_ITEMS : MAX_WEAPONS)) return false;
  bag.push(item); syncInventory(holder); return true;
}
export function bagFullFor(data: GameData, holder: BagHolder, itemId: string): boolean {
  const { weapons, items } = ensureBag(data, holder);
  return isItemDef(data, itemId) ? items.length >= MAX_ITEMS : weapons.length >= MAX_WEAPONS;
}

/** 職業可否裝備（舊簽名保留；item任何人可用）。 */
export function canUse(data: GameData, classId: string, itemId: string): boolean {
  const def = data.weapons.get(itemId) ?? data.items?.get(itemId);
  if (!def) return false;
  if (def.type === 'item') return true;
  return data.classes.get(classId)?.usableWeapons.includes(def.type) ?? false;
}
export interface EquipCheck { ok: boolean; reason?: string }
/** #22 裝備檢查：武器種(weaponTypes多修)＋Wlv門檻＋☆專屬。灰顯原因：需Wlv N／專屬／武器種不符。 */
export function canEquip(data: GameData, unit: Pick<Unit,'charId'|'classId'|'wlv'|'weaponTypes'>, itemId: string): EquipCheck {
  const def = data.weapons.get(itemId) ?? data.items?.get(itemId);
  if (!def) return { ok: false, reason: '未知物品' };
  if (def.type === 'item') return { ok: true };
  if (def.exclusiveCharId && def.exclusiveCharId !== unit.charId) return { ok: false, reason: '專屬' };
  const types = unit.weaponTypes?.length ? unit.weaponTypes : (data.classes.get(unit.classId)?.usableWeapons ?? []);
  if (!types.includes(def.type)) return { ok: false, reason: '武器種不符' };
  const req = effectiveReqWlv(def);
  if ((unit.wlv ?? 1) < req) return { ok: false, reason: `需Wlv ${req}` };
  return { ok: true };
}

export function sellPrice(data: GameData, item: ItemInstance): number {
  const def = data.weapons.get(item.itemId) ?? data.items?.get(item.itemId);
  if (!def?.price || def.exclusiveCharId) return 0;
  return Math.floor((def.price * Math.max(0, item.uses)) / def.uses / 2);
}

export interface InventoryHolder { inventory: ItemInstance[]; weapons?: ItemInstance[]; items?: ItemInstance[] }

/**
 * 角色間交換一件道具（合併索引指定，舊UI相容）。同人=調整順序（移到所屬欄最前＝裝備）。
 * 跨人給予/交換時檢查目標對應欄位上限（武器不進道具欄、道具不進武器欄）。
 * 無data時以itemId啟發式分類（vulnerary/guardian_charm等道具id），有data請用tradeItemInBag。
 */
const ITEM_ID_HINT = /vulnerary|charm|potion|elixir|chest_key|antidote|stat_booster|herb|iron_ore|steel_ingot|silver_ingot|mithril_ingot|starsteel|flame_gem|magic_crystal|dragon_scale|angelic_robe/;
function syncLoose(h: InventoryHolder): void { syncInventory(h); }
function rebuildLoose(h: InventoryHolder): void {
  if (!h.weapons || !h.items) return;
  // 依inventory順序重建兩欄（交換/裝備順序不被欄位重排吃掉）
  h.weapons = h.inventory.filter((i) => !ITEM_ID_HINT.test(i.itemId));
  h.items = h.inventory.filter((i) => ITEM_ID_HINT.test(i.itemId));
  syncLoose(h);
}
export function tradeItem(a: InventoryHolder, aIndex: number, b: InventoryHolder, bIndex: number): boolean {
  if (aIndex < 0 || aIndex >= a.inventory.length) return false;
  if (a === b) {
    const [it] = a.inventory.splice(aIndex, 1);
    a.inventory.unshift(it); rebuildLoose(a); return true;
  }
  if (bIndex < 0) {
    const it = a.inventory[aIndex];
    const isItem = ITEM_ID_HINT.test(it.itemId);
    if (b.weapons && b.items) {
      if ((isItem ? b.items.length : b.weapons.length) >= 4) return false;
    } else if (b.inventory.length >= MAX_INVENTORY) return false;
    b.inventory.push(a.inventory.splice(aIndex, 1)[0]);
    rebuildLoose(a); rebuildLoose(b); return true;
  }
  if (bIndex >= b.inventory.length) return false;
  [a.inventory[aIndex], b.inventory[bIndex]] = [b.inventory[bIndex], a.inventory[aIndex]];
  rebuildLoose(a); rebuildLoose(b); return true;
}

export function depositToConvoy(holder: InventoryHolder, index: number, convoy: ItemInstance[]): boolean {
  if (index < 0 || index >= holder.inventory.length) return false;
  if (convoy.length >= MAX_CONVOY) return false;
  convoy.push(holder.inventory.splice(index, 1)[0]);
  rebuildLoose(holder); return true;
}
export function withdrawFromConvoy(holder: InventoryHolder, convoy: ItemInstance[], index: number): boolean {
  if (index < 0 || index >= convoy.length) return false;
  const it = convoy[index];
  if (holder.weapons && holder.items) {
    const isItem = ITEM_ID_HINT.test(it.itemId);
    if ((isItem ? holder.items.length : holder.weapons.length) >= 4) return false;
  } else if (holder.inventory.length >= MAX_INVENTORY) return false;
  holder.inventory.push(convoy.splice(index, 1)[0]);
  rebuildLoose(holder); return true;
}

/** 精準類型判定版倉庫存取（以 GameData `type === 'item'` 判定，不依賴正則猜測，防止 seal_staff 等誤判）。 */
export function withdrawFromConvoyWithData(data: GameData, holder: BagHolder, convoy: ItemInstance[], index: number): boolean {
  if (index < 0 || index >= convoy.length) return false;
  const it = convoy[index];
  if (bagFullFor(data, holder, it.itemId)) return false;
  convoy.splice(index, 1);
  return addToBag(data, holder, it);
}
