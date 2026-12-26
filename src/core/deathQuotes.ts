import deathQuotesJson from '../../data/deathQuotes.json';

/** #19 具名主要角色陣亡遺言：台詞只改 data/deathQuotes.json（鍵=characters.json 實際 id）。
 *  我方 kai/barton/nia/sister_mio（蕾娜）/lise、敵將 boss_garem（葛雷姆）。
 *  大眾臉雜兵（soldier/brigand/enemy_archer/enemy_mage）不在表中→null 絕不觸發。
 *  未來新章節敵將：在 JSON 加一筆（或單位標 isNamed 且表中有該 id）即擴充，免改程式。 */
export interface DeathQuote { name: string; faction: 'player' | 'enemy'; lines: string[]; classicLines?: string[] }
export const DEATH_QUOTES = deathQuotesJson as unknown as Record<string, DeathQuote>;

export function deathQuoteFor(unit: { charId: string; isNamed?: boolean } | string): DeathQuote | null {
  const charId = typeof unit === 'string' ? unit : unit.charId;
  const q = DEATH_QUOTES[charId];
  if (!q || !Array.isArray(q.lines) || q.lines.length === 0) return null;
  return q;
}
/** 依遊戲模式取台詞：經典模式且該角具備戰死遺言（classicLines）時回傳戰死遺言，否則回傳重傷撤退台詞。 */
export function deathQuoteLinesForMode(unit: { charId: string; isNamed?: boolean } | string, mode: 'casual' | 'classic' = 'casual'): string[] {
  const q = deathQuoteFor(unit);
  if (!q) return [];
  if (mode === 'classic' && Array.isArray(q.classicLines) && q.classicLines.length > 0) return q.classicLines;
  return q.lines;
}
export const isNamedUnit = (unit: { charId: string; isNamed?: boolean; isBoss?: boolean }) =>
  !!unit.isNamed || !!unit.isBoss || deathQuoteFor(unit) !== null;

/** 陣亡流程順序契約（動畫ON/OFF共用）：致命傷→藏HUD/BGM duck→遺言→消散480→EXP/勝敗。 */
export const DEATH_QUOTE_FLOW = [
  'lethal-hit', 'hide-battle-hud', 'duck-bgm', 'show-death-quote',
  'dissolve-480ms', 'restore-bgm', 'exp-levelup', 'victory-defeat',
] as const;
export const DEATH_DUCK_RATIO = 0.4; // 敵方具名陣亡：BGM壓至35~45%（不播哀傷曲）
export const DEATH_DISSOLVE_MS = 480; // 敵方消散
/** #20 我方陣亡專屬哀傷配樂（敵人不用）：戰BGM180ms淡靜留白→冷灰壓暗→bgm_ally_death→銀白微粒消散650ms。
 *  隊友回地圖600ms淡出恢復地圖曲；蒼真陣亡哀傷曲持續伴隨敗北畫面至重開/標題。 */
export const ALLY_DEATH_BGM = {
  mode: 'ally_death', file: 'bgm_ally_death.mp3',
  fadeOutBattleMs: 180, dimAlpha: 0.24, dissolveMs: 650, returnMapFadeMs: 600,
} as const;
export const allyDeathBgmFor = (faction: string): 'ally_death' | null =>
  faction === 'player' ? 'ally_death' : null; // 僅我方；Boss葛雷姆等敵方只duck
