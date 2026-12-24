import type { GameData, ItemInstance, Stats, Unit } from './types';
import { makeItem, MAX_CONVOY, splitInventory, syncInventory } from './inventory';

/** 跨章節保存的我方成員狀態（整備畫面編輯的對象）。 */
export interface PartyMember {
  charId: string;
  level: number;
  exp: number;
  stats: Stats;
  maxHp: number;
  weapons: ItemInstance[]; items: ItemInstance[]; inventory: ItemInstance[];
  equippedWeaponIndex?: number;
  wlv: number; winPoints: number;
}

export interface Campaign {
  chapterId: string;
  gold: number;
  party: PartyMember[];
  convoy: ItemInstance[];
  /** 已加入隊伍的 charId（含尚未在整備出現的增援角色加入後）。 */
  recruited: string[];
}

export const STARTING_GOLD = 3000;

/** 發放過關獎勵並回傳新持有金；呼叫端須立即 refreshHud() 同步 #gold-bar（#06）。 */
export function applyClearGold(campaign: Campaign, clearGold: number): number {
  campaign.gold += clearGold;
  return campaign.gold;
}
export const CHAPTER_ORDER = ['chapter01', 'chapter02'];

export function memberFromDef(data: GameData, charId: string): PartyMember {
  const def = data.characters.get(charId);
  if (!def) throw new Error(`memberFromDef: unknown ${charId}`);
  return {
    charId, level: def.level, exp: 0,
    stats: { hp:def.baseStats.hp,str:def.baseStats.str,mag:def.baseStats.mag,skl:def.baseStats.skl,spd:def.baseStats.spd,lck:def.baseStats.lck,def:def.baseStats.def,res:def.baseStats.res,cha:def.baseStats.cha??0,con:def.baseStats.con??5 },
    maxHp: def.baseStats.hp,
    ...(() => { const b = splitInventory(data, def.inventory.map((id) => makeItem(data, id)));
      return { weapons: b.weapons, items: b.items, inventory: [...b.weapons, ...b.items] }; })(),
    wlv: def.wlv ?? 3, winPoints: 0,
  };
}

/** 新遊戲：第一章出擊名單為初始隊伍（增援角色參戰後才加入）。 */
export function newCampaign(data: GameData): Campaign {
  const chapter = data.chapters.get(CHAPTER_ORDER[0])!;
  const ids = chapter.playerDeploy.map((d) => d.characterId);
  return {
    chapterId: CHAPTER_ORDER[0],
    gold: STARTING_GOLD,
    party: ids.map((id) => memberFromDef(data, id)),
    convoy: [makeItem(data, 'vulnerary')],
    recruited: [...ids],
  };
}

/**
 * 戰鬥結束後把我方單位狀態寫回 campaign：等級/經驗/能力/持有物。
 * 新參戰角色（增援）自動加入 party；陣亡者保留紀錄但由呼叫端決定去留（目前保留）。
 */
export function syncPartyFromBattle(campaign: Campaign, units: Unit[]): void {
  for (const u of units) {
    if (u.faction !== 'player') continue;
    let m = campaign.party.find((p) => p.charId === u.charId);
    if (!m) {
      m = { charId: u.charId, level: u.level, exp: u.exp, stats: { ...u.stats }, maxHp: u.maxHp, weapons: [], items: [], inventory: [], wlv: u.wlv ?? 3, winPoints: u.winPoints ?? 0 };
      campaign.party.push(m);
      if (!campaign.recruited.includes(u.charId)) campaign.recruited.push(u.charId);
    }
    m.level = u.level; m.exp = u.exp;
    m.stats = { ...u.stats }; m.maxHp = u.maxHp;
    m.weapons = (u.weapons ?? []).map((i) => ({ ...i }));
    m.items = (u.items ?? []).map((i) => ({ ...i }));
    m.inventory = u.inventory.map((i) => ({ ...i }));
    m.equippedWeaponIndex = u.equippedWeaponIndex;
    m.wlv = u.wlv ?? m.wlv ?? 3; m.winPoints = u.winPoints ?? m.winPoints ?? 0;
  }
}

export function nextChapterId(chapterId: string): string | null {
  const i = CHAPTER_ORDER.indexOf(chapterId);
  return i >= 0 && i + 1 < CHAPTER_ORDER.length ? CHAPTER_ORDER[i + 1] : null;
}

export { MAX_CONVOY };
