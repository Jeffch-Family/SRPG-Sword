import type { ChapterDef, GameData, GameMode, ItemInstance, MinerCageStatus, Stats, Unit } from './types';
import { makeItem, MAX_CONVOY, splitInventory, syncInventory } from './inventory';
import { normalizeItemForgeLevel } from './forge';

/** 核心保護名單（9+1 人，含舊 ID kai 與正式 ID souma）：經典模式 HP 歸零＝重傷撤退不死。 */
export const PROTECTED_CHAR_IDS = new Set([
  'kai', 'souma', 'mio', 'ren', 'barton', 'elena',
  'saku', 'tsukasa', 'valhart', 'aurelia', 'shiori',
]);
export const isProtectedChar = (charId: string): boolean => PROTECTED_CHAR_IDS.has(charId);

/**
 * 劇情、宿敵說得與結局分歧旗標唯一權威清單（對齊 docs/STORY_FLAGS_AND_ROSTER_CHECK.md §一～二）。
 * 未登記鍵名禁止寫入 campaign.flags。
 */
export const STORY_FLAG_IDS = [
  'FLAG_RIVAL1_CH02_TALK',
  'FLAG_RIVAL1_CH08_TALK',
  'FLAG_RIVAL1_SHIORI_TRUTH',
  'FLAG_RIVAL2_CH04_REN_TALK',
  'FLAG_RIVAL2_CH08_REN_TALK',
  'FLAG_RIVAL2_CH10_SPARE_MARS',
  'FLAG_RIVAL3_CH03_SAVE_MINERS',
  'FLAG_RIVAL3_CH07_VETERANS',
  'FLAG_RIVAL3_CH11_DUEL_SPARE',
  'FLAG_RIVAL4_CH06_MIO_CLASH',
  'FLAG_RIVAL4_CH09_MERCY',
  'FLAG_RIVAL4_CH13_BREAK_STAFF',
  'CHOICE_DESTROY_GATE',
  'CHOICE_OPEN_GATE',
  'CHOICE_STABILIZE_GATE',
] as const;

export type StoryFlagId = (typeof STORY_FLAG_IDS)[number];

const STORY_FLAG_SET: ReadonlySet<string> = new Set(STORY_FLAG_IDS);

export const isRegisteredStoryFlag = (flagId: string): flagId is StoryFlagId =>
  STORY_FLAG_SET.has(flagId);

/** 寫入已登記之劇情／宿敵旗標；未登記鍵名回傳 false 且不寫入存檔（DATA_SCHEMA 1A）。 */
export function setStoryFlag(campaign: Campaign, flagId: string, value = true): boolean {
  if (!isRegisteredStoryFlag(flagId)) return false;
  campaign.flags ??= {};
  campaign.flags[flagId] = Boolean(value);
  return true;
}

/** 讀取劇情／宿敵旗標；未登記或未設定一律回傳 false。 */
export function hasStoryFlag(campaign: Campaign, flagId: string): boolean {
  if (!isRegisteredStoryFlag(flagId)) return false;
  return campaign.flags?.[flagId] === true;
}

/** 配對並肩出擊鍵名：兩名角色 ID 轉小寫後依英文字母序以 '+' 串接（例："kai+mio"）。 */
export function pairSortieKey(charA: string, charB: string): string {
  const [a, b] = [charA.trim().toLowerCase(), charB.trim().toLowerCase()].sort();
  return `${a}+${b}`;
}

/** 讀取兩名角色累計並肩出擊次數。 */
export function getPairSortieCount(campaign: Campaign, charA: string, charB: string): number {
  const a = charA.trim().toLowerCase();
  const b = charB.trim().toLowerCase();
  if (!a || !b || a === b) return 0;
  return campaign.pairSorties?.[pairSortieKey(a, b)] ?? 0;
}

/**
 * 每章過關結算時，針對該章實際出擊且存活之我方名單兩兩組合 +1（DATA_SCHEMA 1A）。
 * - 排除敵方、本關陣亡者（!u.alive）與經典模式 deadUnits
 * - 以 pairSortiesRecordedChapters 鎖定章節，避免重玩／重複結算重複累計
 */
export function recordPairSorties(campaign: Campaign, chapterId: string, units: Unit[]): string[] {
  if (!chapterId) return [];
  campaign.pairSorties ??= {};
  campaign.pairSortiesRecordedChapters ??= [];
  if (campaign.pairSortiesRecordedChapters.includes(chapterId)) return [];

  const dead = new Set((campaign.deadUnits ?? []).map((id) => id.trim().toLowerCase()));
  const survivors: string[] = [];
  const seen = new Set<string>();
  for (const u of units) {
    if (u.faction !== 'player' || !u.alive) continue;
    const id = u.charId.trim().toLowerCase();
    if (!id || dead.has(id) || seen.has(id)) continue;
    seen.add(id);
    survivors.push(id);
  }

  const updated: string[] = [];
  for (let i = 0; i < survivors.length; i++) {
    for (let j = i + 1; j < survivors.length; j++) {
      const key = pairSortieKey(survivors[i], survivors[j]);
      campaign.pairSorties[key] = (campaign.pairSorties[key] ?? 0) + 1;
      updated.push(key);
    }
  }
  campaign.pairSortiesRecordedChapters.push(chapterId);
  return updated;
}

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
  /** 劇情與宿敵說得旗標（鍵名權威見 STORY_FLAG_IDS）。 */
  flags?: Record<string, boolean>;
  /** 兩兩角色並肩出擊次數（鍵名：小寫字母序 "a+b"，驅動 4 組配對後日談）。 */
  pairSorties?: Record<string, number>;
  /** 已結算並肩出擊累計之章節 ID（防止重玩／重複結算重複累計）。 */
  pairSortiesRecordedChapters?: string[];
  /** Q2 獎勵經驗池（BEXP）：過關副目標累積，於據點整備大廳分配。 */
  bonusExp?: number;
  /** Q2 每章已通關邊境演習次數：{ chapterId: count }。 */
  skirmishClears?: Record<string, number>;
  /** Q3 已合成之唯一鍛冶配方 ID 清單（防重複製作專武）。 */
  craftedUniqueRecipes?: string[];
}

export const STARTING_GOLD = 3000;

/** 發放過關獎勵並回傳新持有金；呼叫端須立即 refreshHud() 同步 #gold-bar（#06）。 */
export function applyClearGold(campaign: Campaign, clearGold: number): number {
  campaign.gold += clearGold;
  return campaign.gold;
}
export const CHAPTER_ORDER = ['chapter01', 'chapter02', 'chapter03', 'chapter04', 'chapter05', 'chapter06', 'chapter07', 'chapter08'];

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
    pairSorties: {},
    pairSortiesRecordedChapters: [],
    bonusExp: 0,
    skirmishClears: {},
    craftedUniqueRecipes: [],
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

/** 建立本章戰前整備快照（深拷貝，供敗北重試時無損還原編成／購買狀態，GDD §8.2）。 */
export function snapshotCampaign(campaign: Campaign): Campaign {
  return structuredClone(campaign);
}

/** 還原本章戰前整備快照；無快照時退回當前 campaign 深拷貝。 */
export function restoreCampaignSnapshot(snapshot: Campaign | null | undefined, fallback: Campaign): Campaign {
  return structuredClone(snapshot ?? fallback);
}

/** 敗北畫面原因文案單一來源（含 Ch.05 馬車全滅／琴音陣亡、Ch.04 守旗失守、Ch.03 礦工全遭處決、Ch.02 蓮／Ch.01 蒼真澪撤退）。 */
export function defeatReasonText(
  chapter: ChapterDef,
  minerCages?: Record<string, MinerCageStatus>,
  flagCaptured = false,
  extra?: { escortsLost?: boolean; protectorFallen?: string; turnLimitExceeded?: boolean; protectedObjectFallen?: string; allFallenPair?: boolean },
): string {
  if (extra?.turnLimitExceeded) return '超過回合上限，熔爐核心已超載引爆！加快推進再試一次吧。';
  if (extra?.protectedObjectFallen) return `${extra.protectedObjectFallen} 被摧毀了。重整防線守住據點再試一次吧。`;
  if (extra?.allFallenPair) return '巴頓與艾蕾娜同時重傷撤退，戰線崩潰了。注意兩人互相掩護再試一次吧。';
  if (extra?.escortsLost) {
    return (chapter.defeat as { escortCharId?: string } | undefined)?.escortCharId === 'refugee'
      ? '難民全滅，護送撤離失敗！調整護衛陣線再試一次吧。'
      : '三台補給馬車全數遭摧毀了。調整護衛陣線再試一次吧。';
  }
  if (extra?.protectorFallen) return `${extra.protectorFallen} 在入隊前陣亡了。搶先護駕再試一次吧。`;
  if (flagCaptured) return '敵軍佔領了中央守衛旗幟！調整防線再試一次吧。';
  const cages = chapter.minerCages ?? [];
  if (cages.length > 0 && cages.every((c) => minerCages?.[c.id] === 'executed')) {
    return '四組礦工俘虜全數遭處決了。調整分工再試一次吧。';
  }
  const defeatCharIds = (chapter.defeat?.charIds as string[] | undefined) ?? [];
  if (defeatCharIds.includes('ren')) return '蒼真、澪或蓮重傷撤退了。調整走位再試一次吧。';
  if (defeatCharIds.includes('mio')) return '蒼真或澪重傷撤退了。調整走位再試一次吧。';
  return '主角倒下了。調整走位再試一次吧。';
}

export { MAX_CONVOY };

function sanitizeFlags(raw: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (isRegisteredStoryFlag(k) && typeof v === 'boolean') out[k] = v;
  }
  return out;
}

function sanitizePairSorties(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) continue;
    const parts = k.split('+').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (parts.length !== 2 || parts[0] === parts[1]) continue;
    const key = pairSortieKey(parts[0], parts[1]);
    out[key] = Math.max(out[key] ?? 0, Math.floor(v));
  }
  return out;
}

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
    flags: sanitizeFlags(raw?.flags),
    pairSorties: sanitizePairSorties(raw?.pairSorties),
    pairSortiesRecordedChapters: Array.isArray(raw?.pairSortiesRecordedChapters)
      ? [...new Set(raw.pairSortiesRecordedChapters.filter((id): id is string => typeof id === 'string' && id.length > 0))]
      : [],
    bonusExp: typeof raw?.bonusExp === 'number' && Number.isFinite(raw.bonusExp) ? Math.max(0, Math.floor(raw.bonusExp)) : 0,
    skirmishClears: (() => {
      const out: Record<string, number> = {};
      if (raw?.skirmishClears && typeof raw.skirmishClears === 'object') {
        for (const [k, v] of Object.entries(raw.skirmishClears as Record<string, unknown>)) {
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = Math.floor(v);
        }
      }
      return out;
    })(),
    craftedUniqueRecipes: Array.isArray(raw?.craftedUniqueRecipes)
      ? [...new Set(raw.craftedUniqueRecipes.filter((id): id is string => typeof id === 'string' && id.length > 0))]
      : [],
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
    m.weapons = m.weapons.map((i) => normalizeItemForgeLevel({ ...i }));
    m.items = m.items.map((i) => normalizeItemForgeLevel({ ...i }));
    m.inventory = [...m.weapons, ...m.items];
    m.equippedWeaponIndex = Math.min(m.equippedWeaponIndex ?? 0, Math.max(0, m.weapons.length - 1));
    m.wlv ??= def?.wlv ?? 3; m.winPoints ??= 0;
    if (!c.recruited.includes(m.charId)) c.recruited.push(m.charId);
  }
  c.convoy = c.convoy.map((i) => normalizeItemForgeLevel({ ...i }));
  const chapter = data.chapters.get(c.chapterId);
  const required = [...(chapter?.playerDeploy.map((d) => d.characterId) ?? []), ...(c.chapterId !== 'chapter01' ? ['mio'] : [])];
  for (const id of [...new Set(required)]) {
    if (data.characters.has(id) && !c.party.some((m) => m.charId === id)) c.party.push(memberFromDef(data, id));
    if (!c.recruited.includes(id)) c.recruited.push(id);
  }
  return c;
}
