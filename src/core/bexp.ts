import type { GameData, StatKey } from './types';
import type { Campaign, PartyMember } from './campaign';
import { evaluateCaptiveSurvivors, makeUnit, type GameState } from './state';
import { gainExp, LEVEL_CAP, type LevelUpResult } from './growth';
import type { Rng } from './rng';

export const CHAPTER_PAR_TURNS: Record<string, number> = {
  chapter01: 8,
  chapter02: 10,
  chapter03: 10,
  chapter04: 10,
  chapter05: 10,
  chapter06: 14,
  chapter07: 14,
  chapter08: 14,
};

export interface BexpLine {
  label: string;
  amount: number;
}

export interface BexpBreakdown {
  total: number;
  items: BexpLine[];
}

/** Q2 計算章節過關獎勵經驗池（BEXP）：演習關不發放 BEXP。 */
export function calculateChapterBexp(state: GameState): BexpBreakdown {
  const chapter = state.data.chapter;
  if (chapter.isSkirmish) return { total: 0, items: [] };

  const items: BexpLine[] = [];
  items.push({ label: '章節通關', amount: 80 });

  const par = CHAPTER_PAR_TURNS[chapter.id];
  if (typeof par === 'number' && state.turn <= par) {
    const speedAmt = Math.min(180, 40 + (par - state.turn) * 20);
    items.push({ label: `速攻獎勵（第 ${state.turn}/${par} 回合）`, amount: speedAmt });
  }

  const players = state.units.filter((u) => u.faction === 'player');
  if (players.length > 0 && players.every((u) => u.alive)) {
    items.push({ label: '全員生還', amount: 60 });
  }

  const cages = chapter.minerCages ?? [];
  if (cages.length > 0) {
    const rescued = cages.filter((c) => state.minerCages[c.id] === 'rescued').length;
    if (rescued > 0) {
      items.push({ label: `救出礦工 ${rescued}/${cages.length}`, amount: rescued * 35 });
    }
    if (rescued === cages.length) {
      items.push({ label: '礦工全數生還', amount: 60 });
    }
  }

  const v = chapter.victory as { escortCharId?: string } | undefined;
  const escortId = v?.escortCharId;
  if (escortId) {
    const escorts = state.units.filter((u) => u.charId === escortId);
    if (escorts.length > 0) {
      const survived = escorts.filter((u) => u.alive || u.escaped).length;
      if (survived > 0) {
        items.push({ label: `保全護送目標 ${survived}/${escorts.length}`, amount: survived * 45 });
      }
      if (survived === escorts.length) {
        items.push({ label: '護送目標全數保全', amount: 65 });
      }
    }
  }

  const chests = chapter.chests ?? [];
  if (chests.length > 0) {
    const allOpened = chests.every((c) => state.openedChests.has(c.id ?? `${c.x},${c.y}`));
    if (allOpened) {
      items.push({ label: '全寶箱回收', amount: 50 });
    }
  }

  if (chapter.id === 'chapter05') {
    const kotone = state.units.find((u) => u.charId === 'kotone');
    if (kotone && (kotone.alive || kotone.escaped)) {
      items.push({ label: '水瀨琴音生還', amount: 40 });
    }
  }

  // W4-02：俘虜生還分級 BEXP 結算（6/6 滿額、4–5 標準、≤3 無額外獎勵）
  const captives = evaluateCaptiveSurvivors(state);
  if (captives.total > 0 && captives.bonusBexp > 0) {
    items.push({
      label: captives.tier === 'full'
        ? `俘虜全數生還 ${captives.survived}/${captives.total}`
        : `俘虜生還 ${captives.survived}/${captives.total}`,
      amount: captives.bonusBexp,
    });
  }

  const total = items.reduce((s, it) => s + it.amount, 0);
  return { total, items };
}

/** 過關時結算並將本章 BEXP 寫入 campaign.bonusExp。 */
export function awardChapterBexp(campaign: Campaign, state: GameState): BexpBreakdown {
  const breakdown = calculateChapterBexp(state);
  if (breakdown.total > 0) {
    campaign.bonusExp = Math.max(0, Math.floor(campaign.bonusExp ?? 0)) + breakdown.total;
  }
  return breakdown;
}

export function canAllocateBexp(
  data: GameData,
  campaign: Campaign,
  charId: string,
  amount: number,
): { ok: true; member: PartyMember; actualAmount: number } | { ok: false; reason: string } {
  const req = Math.floor(amount);
  if (!Number.isFinite(req) || req <= 0) return { ok: false, reason: '分配經驗須大於 0' };
  const pool = Math.max(0, Math.floor(campaign.bonusExp ?? 0));
  if (pool <= 0) return { ok: false, reason: '經驗池已耗盡' };
  if ((campaign.deadUnits ?? []).includes(charId)) return { ok: false, reason: '陣亡隊友無法分配經驗' };
  const member = campaign.party.find((m) => m.charId === charId);
  if (!member) return { ok: false, reason: '找不到該隊員' };
  if (!data.characters.has(charId)) return { ok: false, reason: '未知的角色資料' };
  if (member.level >= LEVEL_CAP) return { ok: false, reason: `已達等級上限 Lv.${LEVEL_CAP}` };
  const actualAmount = Math.min(req, pool);
  return { ok: true, member, actualAmount };
}

export type AllocateBexpResult =
  | { ok: true; charId: string; spent: number; remainingPool: number; levelUps: LevelUpResult[]; levelAfter: number; expAfter: number }
  | { ok: false; reason: string };

/** 於整備大廳分配 BEXP 給存活隊員（共用 makeUnit + gainExp 以一致套用轉職／成長／statCaps／WLV_CAP）。 */
export function allocateBexp(
  data: GameData,
  campaign: Campaign,
  charId: string,
  amount: number,
  rng: Rng,
): AllocateBexpResult {
  const chk = canAllocateBexp(data, campaign, charId, amount);
  if (!chk.ok) return chk;
  const { member, actualAmount } = chk;
  const def = data.characters.get(charId)!;
  const cls = data.classes.get(def.classId);
  const pseudo = makeUnit(data, member.charId, { characterId: member.charId, x: 0, y: 0 }, 'player', member);
  const levelUps = gainExp(pseudo, actualAmount, rng, cls?.statCaps, def.promotionUnlocks);

  member.level = pseudo.level;
  member.exp = pseudo.exp;
  member.stats = { ...pseudo.stats } as Record<StatKey, number>;
  member.maxHp = pseudo.maxHp;
  member.wlv = pseudo.wlv;
  campaign.bonusExp = Math.max(0, Math.floor(campaign.bonusExp ?? 0)) - actualAmount;

  return {
    ok: true,
    charId,
    spent: actualAmount,
    remainingPool: campaign.bonusExp,
    levelUps,
    levelAfter: member.level,
    expAfter: member.exp,
  };
}
