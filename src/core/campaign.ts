import type { GameData, GameMode, ItemInstance, Stats, Unit } from './types';
import { makeItem, MAX_CONVOY, splitInventory, syncInventory } from './inventory';

/** 核心保護名單（9+1 人，含舊 ID kai 與正式 ID souma）：經典模式 HP 歸零＝重傷撤退不死。 */
export const PROTECTED_CHAR_IDS = new Set([
  'kai', 'souma', 'mio', 'ren', 'barton', 'elena',
  'saku', 'tsukasa', 'valhart', 'aurelia', 'shiori',
]);
export const isProtectedChar = (charId: string): boolean => PROTECTED_CHAR_IDS.has(charId);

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
  /** 遊戲模式：casual（預設撤退不死）｜classic（18 名一般角色永久死亡，可用復活藥水救回）。 */
  mode?: GameMode;
  /** 經典模式處於陣亡狀態的 charId 清單（復活藥水使用後移出）。 */
  deadUnits?: string[];
  /** 每章商店限購已購買次數：{ chapterId: { itemId: count } }。 */
  shopPurchased?: Record<string, Record<string, number>>;
  /** 劇情與宿敵說得旗標。 */
  flags?: Record<string, boolean>;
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
export function newCampaign(data: GameData, mode: GameMode = 'casual'): Campaign {
  const chapter = data.chapters.get(CHAPTER_ORDER[0])!;
  const ids = chapter.playerDeploy.map((d) => d.characterId);
  return {
    chapterId: CHAPTER_ORDER[0],
    gold: STARTING_GOLD,
    party: ids.map((id) => memberFromDef(data, id)),
    convoy: [makeItem(data, 'vulnerary')],
    recruited: [...ids],
    mode,
    deadUnits: [],
    shopPurchased: {},
    flags: {},
  };
}

/**
 * 戰鬥結束後把我方單位狀態寫回 campaign：等級/經驗/能力/持有物。
 * 新參戰角色（增援）自動加入 party；
 * 經典模式（classic）下，非保護名單（18 人）陣亡者寫入 deadUnits 且裝備自動回收至倉庫。
 */
export function syncPartyFromBattle(campaign: Campaign, units: Unit[]): void {
  campaign.deadUnits ??= [];
  const isClassic = campaign.mode === 'classic';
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

    if (isClassic && !u.alive && !isProtectedChar(u.charId)) {
      if (!campaign.deadUnits.includes(u.charId)) campaign.deadUnits.push(u.charId);
      // 陣亡者隨身裝備自動回收倉庫，避免專武或高階裝備永久蒸發
      for (const item of [...m.weapons, ...m.items]) {
        if (campaign.convoy.length < MAX_CONVOY) campaign.convoy.push({ ...item });
      }
      m.weapons = []; m.items = []; m.inventory = []; m.equippedWeaponIndex = 0;
    }
  }
}

/** 計算倉庫＋全員背包中擁有的復活藥水總瓶數。 */
export function countRevivePotions(campaign: Campaign): number {
  let n = campaign.convoy.filter((i) => i.itemId === 'revive_potion' && i.uses > 0).length;
  for (const m of campaign.party) {
    n += (m.items ?? []).filter((i) => i.itemId === 'revive_potion' && i.uses > 0).length;
  }
  return n;
}

/** 取得目前可編成／可裝備的存活隊員（經典模式自動排除 deadUnits）。 */
export function livingParty(campaign: Campaign): PartyMember[] {
  const dead = new Set(campaign.deadUnits ?? []);
  return campaign.party.filter((m) => !dead.has(m.charId));
}

export type ReviveResult = { ok: true; member: PartyMember } | { ok: false; reason: string };

/** 檢查是否可於據點整備使用復活藥水復活指定陣亡隊友。 */
export function canReviveUnit(campaign: Campaign, charId: string): { ok: boolean; reason?: string } {
  if (campaign.mode !== 'classic') return { ok: false, reason: '僅限經典模式使用' };
  if (isProtectedChar(charId)) return { ok: false, reason: '核心保護角色不會戰死' };
  if (!(campaign.deadUnits ?? []).includes(charId)) return { ok: false, reason: '此角色未處於陣亡狀態' };
  if (countRevivePotions(campaign) <= 0) return { ok: false, reason: '沒有復活藥水（可於 Ch.02 起據點商店購買）' };
  return { ok: true };
}

/**
 * 據點整備使用「復活藥水（revive_potion）」復活 1 名經典模式陣亡隊友：
 * 優先消耗倉庫中的復活藥水，其次消耗成員道具欄；保留等級/能力/經驗/Wlv，移出 deadUnits。
 */
export function reviveDeadUnit(data: GameData, campaign: Campaign, charId: string): ReviveResult {
  const chk = canReviveUnit(campaign, charId);
  if (!chk.ok) return { ok: false, reason: chk.reason ?? '無法復活' };

  // 消耗 1 瓶復活藥水（優先倉庫，其次隊員背包）
  let consumed = false;
  const cIdx = campaign.convoy.findIndex((i) => i.itemId === 'revive_potion' && i.uses > 0);
  if (cIdx >= 0) {
    campaign.convoy[cIdx].uses -= 1;
    if (campaign.convoy[cIdx].uses <= 0) campaign.convoy.splice(cIdx, 1);
    consumed = true;
  } else {
    for (const m of campaign.party) {
      const iIdx = (m.items ?? []).findIndex((i) => i.itemId === 'revive_potion' && i.uses > 0);
      if (iIdx >= 0) {
        m.items[iIdx].uses -= 1;
        if (m.items[iIdx].uses <= 0) m.items.splice(iIdx, 1);
        syncInventory(m);
        consumed = true;
        break;
      }
    }
  }
  if (!consumed) return { ok: false, reason: '沒有復活藥水' };

  campaign.deadUnits = (campaign.deadUnits ?? []).filter((id) => id !== charId);
  let member = campaign.party.find((p) => p.charId === charId);
  if (!member) {
    member = memberFromDef(data, charId);
    campaign.party.push(member);
  }
  if (!campaign.recruited.includes(charId)) campaign.recruited.push(charId);
  return { ok: true, member };
}

export function nextChapterId(chapterId: string): string | null {
  const i = CHAPTER_ORDER.indexOf(chapterId);
  return i >= 0 && i + 1 < CHAPTER_ORDER.length ? CHAPTER_ORDER[i + 1] : null;
}

export { MAX_CONVOY };

/** #23-A-Hotfix 舊存檔相容：補齊新欄位與新角色（澪），缺欄位不報錯。 */
export function normalizeCampaign(data: GameData, raw: Partial<Campaign> | null | undefined): Campaign {
  const base = newCampaign(data);
  const c: Campaign = {
    chapterId: raw?.chapterId && data.chapters.has(raw.chapterId) ? raw.chapterId : base.chapterId,
    gold: typeof raw?.gold === 'number' ? raw.gold : base.gold,
    party: Array.isArray(raw?.party) ? raw.party : [],
    convoy: Array.isArray(raw?.convoy) ? raw.convoy : base.convoy,
    recruited: Array.isArray(raw?.recruited) ? [...raw.recruited] : [],
    mode: raw?.mode === 'classic' ? 'classic' : 'casual',
    deadUnits: Array.isArray(raw?.deadUnits) ? [...raw.deadUnits] : [],
    shopPurchased: raw?.shopPurchased && typeof raw.shopPurchased === 'object' ? { ...raw.shopPurchased } : {},
    flags: raw?.flags && typeof raw.flags === 'object' ? { ...raw.flags } : {},
  };
  for (const m of c.party) {
    const def = data.characters.get(m.charId);
    m.level ??= def?.level ?? 1; m.exp ??= 0;
    m.stats = Object.assign({ hp: def?.baseStats.hp ?? 20, str: 0, mag: 0, skl: 0, spd: 0, lck: 0, def: 0, res: 0, cha: 0, con: 5 }, m.stats ?? {});
    m.maxHp ??= m.stats.hp;
    if (!Array.isArray(m.weapons) || !Array.isArray(m.items)) {
      const inv = Array.isArray(m.inventory) ? m.inventory : (def?.inventory.map((id) => makeItem(data, id)) ?? []);
      const split = splitInventory(data, inv); m.weapons = split.weapons; m.items = split.items;
    }
    m.inventory = [...m.weapons, ...m.items];
    m.equippedWeaponIndex = Math.min(m.equippedWeaponIndex ?? 0, Math.max(0, m.weapons.length - 1));
    m.wlv ??= def?.wlv ?? 3; m.winPoints ??= 0;
    if (!c.recruited.includes(m.charId)) c.recruited.push(m.charId);
  }
  const chapter = data.chapters.get(c.chapterId);
  const required = [...(chapter?.playerDeploy.map((d) => d.characterId) ?? []), ...(c.chapterId !== 'chapter01' ? ['mio'] : [])];
  for (const id of [...new Set(required)]) {
    if (data.characters.has(id) && !c.party.some((m) => m.charId === id)) c.party.push(memberFromDef(data, id));
    if (!c.recruited.includes(id)) c.recruited.push(id);
  }
  return c;
}
