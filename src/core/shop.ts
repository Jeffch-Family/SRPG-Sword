import type { GameData, ItemInstance } from './types';
import type { Campaign, PartyMember } from './campaign';
import { makeItem, sellPrice, MAX_CONVOY, addToBag, bagFullFor, syncInventory } from './inventory';

export type ShopResult = { ok: true } | { ok: false; reason: string };

/**
 * 購買：扣金錢，道具送入指定成員（有空位時）否則倉庫；倉庫也滿則失敗不扣款。
 * itemId 必須在該章商店清單（武器屋或道具屋）內。
 */
export function buyItem(
  data: GameData, campaign: Campaign, itemId: string, recipient?: PartyMember,
): ShopResult {
  const shop = data.shops.get(campaign.chapterId);
  const list = [...(shop?.armory ?? []), ...(shop?.itemShop ?? [])];
  if (!list.includes(itemId)) return { ok: false, reason: '此章商店沒有販售' };
  const def = data.weapons.get(itemId);
  if (!def?.price) return { ok: false, reason: '無定價' };
  if (def.classicOnly && (campaign.mode ?? 'casual') !== 'classic') {
    return { ok: false, reason: '僅限經典模式購買' };
  }
  const limit = shop?.stockLimits?.[itemId];
  if (typeof limit === 'number') {
    const bought = campaign.shopPurchased?.[campaign.chapterId]?.[itemId] ?? 0;
    if (bought >= limit) return { ok: false, reason: `本章限購 ${limit} 件，已達上限` };
  }
  if (campaign.gold < def.price) return { ok: false, reason: '金錢不足' };
  const toMember = recipient && !bagFullFor(data, recipient, itemId);
  if (!toMember && campaign.convoy.length >= MAX_CONVOY) return { ok: false, reason: '倉庫已滿' };
  campaign.gold -= def.price;
  if (typeof limit === 'number') {
    campaign.shopPurchased ??= {};
    campaign.shopPurchased[campaign.chapterId] ??= {};
    campaign.shopPurchased[campaign.chapterId][itemId] = (campaign.shopPurchased[campaign.chapterId][itemId] ?? 0) + 1;
  }
  const item = makeItem(data, itemId);
  if (toMember) addToBag(data, recipient, item);
  else campaign.convoy.push(item);
  return { ok: true };
}

/** 判斷物品是否為角色專屬武器（exclusiveCharId 存在時禁止販賣）。 */
export function isExclusiveItem(data: GameData, itemId: string): boolean {
  const def = data.weapons.get(itemId) ?? data.items?.get(itemId);
  return Boolean(def?.exclusiveCharId);
}

/** 商店／整備大廳販賣前檢查（UI 與底層共用單一來源防呆）。 */
export function canSellItem(data: GameData, itemId: string): ShopResult {
  const def = data.weapons.get(itemId) ?? data.items?.get(itemId);
  if (!def) return { ok: false, reason: '未知物品' };
  if (def.exclusiveCharId) return { ok: false, reason: '專屬武器不可販賣' };
  return { ok: true };
}

/** 販賣倉庫或成員持有的道具（依耐久折價），回傳售價；專武不可賣出、索引無效皆回傳 -1。 */
export function sellItem(
  data: GameData, campaign: Campaign,
  from: { kind: 'convoy'; index: number } | { kind: 'member'; member: PartyMember; index: number },
): number {
  const holder: ItemInstance[] = from.kind === 'convoy' ? campaign.convoy : from.member.inventory;
  if (from.index < 0 || from.index >= holder.length) return -1;
  const target = holder[from.index];
  if (!canSellItem(data, target.itemId).ok) return -1; // 專武禁止賣出，防誤刪為 0 金
  const [item] = holder.splice(from.index, 1);
  if (from.kind === 'member') { // 同步4+4欄位
    from.member.weapons = (from.member.weapons ?? []).filter((i) => i !== item);
    from.member.items = (from.member.items ?? []).filter((i) => i !== item);
    syncInventory(from.member);
  }
  const price = sellPrice(data, item);
  campaign.gold += price;
  return price;
}
