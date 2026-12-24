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
  if (campaign.gold < def.price) return { ok: false, reason: '金錢不足' };
  const toMember = recipient && !bagFullFor(data, recipient, itemId);
  if (!toMember && campaign.convoy.length >= MAX_CONVOY) return { ok: false, reason: '倉庫已滿' };
  campaign.gold -= def.price;
  const item = makeItem(data, itemId);
  if (toMember) addToBag(data, recipient, item);
  else campaign.convoy.push(item);
  return { ok: true };
}

/** 販賣倉庫或成員持有的道具（依耐久折價），回傳售價；索引無效回傳 -1。 */
export function sellItem(
  data: GameData, campaign: Campaign,
  from: { kind: 'convoy'; index: number } | { kind: 'member'; member: PartyMember; index: number },
): number {
  const holder: ItemInstance[] = from.kind === 'convoy' ? campaign.convoy : from.member.inventory;
  if (from.index < 0 || from.index >= holder.length) return -1;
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
