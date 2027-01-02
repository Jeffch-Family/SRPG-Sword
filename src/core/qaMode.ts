import type { GameData, GameMode, StatKey, Unit } from './types';
import { CHAPTER_ORDER, memberFromDef, newCampaign, normalizeCampaign, type Campaign, type PartyMember } from './campaign';
import { makeItem } from './inventory';
import { LEVEL_CAP, promotionBonusesForLevel } from './growth';

const STAT_KEYS: StatKey[] = ['hp', 'str', 'mag', 'skl', 'spd', 'lck', 'def', 'res', 'cha', 'con'];

/** Q1 定案：?qa=1 跳關時各章標準隊伍基準等級（低於此等級之早期隊員自動確定性升級拉齊）。 */
export const QA_CHAPTER_TARGET_LEVEL: Record<string, number> = {
  chapter01: 1,
  chapter02: 4,
  chapter03: 7,
  chapter04: 9,
  chapter05: 11,
  chapter06: 13,
  chapter07: 15,
  chapter08: 17,
};

/** 確定性將 PartyMember 升級至目標等級（依成長率期望值＋Lv.5/12/22/32 自動轉職保底加成並受職業上限約束）。 */
export function scalePartyMemberToLevel(data: GameData, member: PartyMember, targetLevel: number): void {
  const goal = Math.min(LEVEL_CAP, Math.max(1, Math.floor(targetLevel)));
  if (member.level >= goal) return;
  const def = data.characters.get(member.charId);
  if (!def) return;
  const cls = data.classes.get(def.classId);
  const caps = cls?.statCaps;
  const acc: Record<StatKey, number> = {
    hp: 0, str: 0, mag: 0, skl: 0, spd: 0, lck: 0, def: 0, res: 0, cha: 0, con: 0,
  };
  let wlvAcc = 0;
  const wlvRate = def.wlvGrowth ?? 35;

  while (member.level < goal) {
    member.level += 1;
    for (const k of STAT_KEYS) {
      const rate = (def.growthRates?.[k] ?? 0) + (cls?.growthBonuses?.[k] ?? 0);
      acc[k] += rate;
      while (acc[k] >= 100) {
        acc[k] -= 100;
        const cap = caps?.[k] ?? 99;
        if (member.stats[k] < cap) member.stats[k] += 1;
      }
    }
    wlvAcc += wlvRate;
    while (wlvAcc >= 100) {
      wlvAcc -= 100;
      member.wlv = Math.min(20, member.wlv + 1);
    }
    const pseudoUnit = {
      charId: member.charId,
      classId: def.classId,
      weaponTypes: cls?.usableWeapons ?? [],
    } as Pick<Unit, 'charId' | 'classId' | 'weaponTypes'> as Unit;
    const promo = promotionBonusesForLevel(member.level, pseudoUnit);
    if (promo) {
      for (const [k, bonus] of Object.entries(promo.bonuses) as [StatKey, number][]) {
        const cap = caps?.[k] ?? 99;
        member.stats[k] = Math.min(cap, member.stats[k] + bonus);
      }
      member.wlv = Math.min(20, member.wlv + promo.wlvBonus);
    }
  }
  member.maxHp = member.stats.hp;
  member.exp = 0;
}

/**
 * 檢查是否啟用 QA 實機測試模式（網址含 ?qa=1 或 ?qa=true）。
 * 一般玩家不帶此參數時回傳 false，對正式遊戲零影響。
 */
export function isQaMode(search?: string): boolean {
  const raw = search ?? (typeof window !== 'undefined' ? window.location.search : '');
  if (!raw) return false;
  const params = new URLSearchParams(raw.startsWith('?') ? raw : `?${raw}`);
  const val = params.get('qa')?.trim().toLowerCase();
  return val === '1' || val === 'true';
}

/** QA 模式可跳轉章節清單（含尚未接上正式流程之開發中骨架章）。 */
export function qaChapterIds(data: GameData): string[] {
  const ordered = [...CHAPTER_ORDER];
  for (const id of data.chapters.keys()) {
    if (!ordered.includes(id)) ordered.push(id);
  }
  return ordered;
}

/**
 * 建立可供 QA 直接跳轉指定章節的乾淨 Campaign 狀態：
 * - 自動補齊該章以前（含過往增援）應已入隊之我方核心隊員
 * - Q1 定案：依章節標準等級將早期隊員拉齊（例 Ch.05 基準 Lv.11）
 * - 依章節進度提供合理金幣與寶箱鑰匙，方便驗收商店／寶箱／礦工牢籠與戰鬥演出
 */
export function buildQaChapterCampaign(
  data: GameData,
  chapterId: string,
  mode: GameMode = 'casual',
): Campaign {
  const order = qaChapterIds(data);
  const targetId = data.chapters.has(chapterId) ? chapterId : CHAPTER_ORDER[0];
  const targetIdx = Math.max(0, order.indexOf(targetId));
  const c = newCampaign(data, mode);
  c.chapterId = targetId;
  c.gold = Math.max(c.gold, 3000 + targetIdx * 3000);

  // 依序收集 targetIdx 以前各章初始出擊與增援的我方角色
  const expectedIds = new Set<string>(c.party.map((m) => m.charId));
  for (let i = 0; i <= targetIdx; i++) {
    const ch = data.chapters.get(order[i]);
    if (!ch) continue;
    for (const d of ch.playerDeploy) expectedIds.add(d.characterId);
    if (i < targetIdx) {
      for (const ev of ch.events ?? []) {
        if (ev.action !== 'reinforcement') continue;
        for (const u of ev.units ?? []) {
          if (u.faction === 'player') expectedIds.add(u.characterId);
        }
      }
    }
  }

  for (const id of expectedIds) {
    if (!data.characters.has(id)) continue;
    if (!c.party.some((m) => m.charId === id)) c.party.push(memberFromDef(data, id));
    if (!c.recruited.includes(id)) c.recruited.push(id);
  }

  // Q1：將低於本章標準等級之隊員拉齊至標準等級（不降級已高於標準之新隊員）
  const targetLv = QA_CHAPTER_TARGET_LEVEL[targetId] ?? (1 + targetIdx * 2);
  for (const member of c.party) {
    scalePartyMemberToLevel(data, member, targetLv);
  }

  // 補發 2 把寶箱鑰匙到倉庫，方便 QA 直接測 Ch.03+ 寶箱開鎖
  if (data.weapons.has('chest_key') && !c.convoy.some((i) => i.itemId === 'chest_key')) {
    c.convoy.push(makeItem(data, 'chest_key'));
    c.convoy.push(makeItem(data, 'chest_key'));
  }

  return normalizeCampaign(data, c);
}
