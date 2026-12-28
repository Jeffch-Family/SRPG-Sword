import type { GameData, GameMode } from './types';
import { CHAPTER_ORDER, memberFromDef, newCampaign, normalizeCampaign, type Campaign } from './campaign';
import { makeItem } from './inventory';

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

/** QA 模式可跳轉章節清單（含尚未接上正式流程之開發中骨架章，如 chapter05）。 */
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

  // 補發 2 把寶箱鑰匙到倉庫，方便 QA 直接測 Ch.03+ 寶箱開鎖
  if (data.weapons.has('chest_key') && !c.convoy.some((i) => i.itemId === 'chest_key')) {
    c.convoy.push(makeItem(data, 'chest_key'));
    c.convoy.push(makeItem(data, 'chest_key'));
  }

  return normalizeCampaign(data, c);
}
