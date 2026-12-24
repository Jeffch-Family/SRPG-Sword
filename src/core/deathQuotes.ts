import deathQuotesJson from '../../data/deathQuotes.json';

/** #19 具名主要角色陣亡遺言：台詞只改 data/deathQuotes.json（鍵=characters.json 實際 id）。
 *  我方 kai/barton/nia/sister_mio（蕾娜）/lise、敵將 boss_garem（葛雷姆）。
 *  大眾臉雜兵（soldier/brigand/enemy_archer/enemy_mage）不在表中→null 絕不觸發。
 *  未來新章節敵將：在 JSON 加一筆（或單位標 isNamed 且表中有該 id）即擴充，免改程式。 */
export interface DeathQuote { name: string; faction: 'player' | 'enemy'; lines: string[] }
export const DEATH_QUOTES = deathQuotesJson as unknown as Record<string, DeathQuote>;

export function deathQuoteFor(unit: { charId: string; isNamed?: boolean } | string): DeathQuote | null {
  const charId = typeof unit === 'string' ? unit : unit.charId;
  const q = DEATH_QUOTES[charId];
  if (!q || !Array.isArray(q.lines) || q.lines.length === 0) return null;
  return q;
}
export const isNamedUnit = (unit: { charId: string; isNamed?: boolean; isBoss?: boolean }) =>
  !!unit.isNamed || !!unit.isBoss || deathQuoteFor(unit) !== null;

/** 陣亡流程順序契約（動畫ON/OFF共用）：致命傷→藏HUD/BGM duck→遺言→消散480→EXP/勝敗。 */
export const DEATH_QUOTE_FLOW = [
  'lethal-hit', 'hide-battle-hud', 'duck-bgm', 'show-death-quote',
  'dissolve-480ms', 'restore-bgm', 'exp-levelup', 'victory-defeat',
] as const;
export const DEATH_DUCK_RATIO = 0.4; // BGM壓至35~45%
export const DEATH_DISSOLVE_MS = 480;
