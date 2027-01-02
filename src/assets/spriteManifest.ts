// #26-A 素材外部化規格：外部 WebP 路徑慣例 + tier/ult/run 自動偵測（純函數，可測）
// 目錄：public/assets/sprites/{charId}/{tier}/{frame}.webp（tier=t1|t3|t5）
// binary 無法經 snapshot push 上傳：#26-B 起 build 時由 base64 文字源解碼產生外部檔；
// 缺檔時 chapterPreloader 降級（idle/立繪），遊戲不中斷、不破圖。
import { promotionStageForUnit } from '../core/detail';
import type { Unit } from '../core/types';

export type SpriteTier = 't1' | 't3' | 't5';
export const BASE_FRAMES = ['idle', 'run1', 'run2', 'windup', 'strike', 'strike_low', 'recovery', 'hurt', 'dodge'] as const;
export const RUN_FRAMES = ['run1', 'run2', 'run3', 'run4'] as const;
export const ULT_FRAMES = ['ult_pose', 'ult_windup', 'ult_strike1', 'ult_strike2', 'ult_finish'] as const;

export function externalSpriteUrl(charId: string, tier: SpriteTier, frame: string): string {
  return `assets/sprites/${charId}/${tier}/${frame}.webp`;
}

/** 章節登場單位（按章節 Lazy Load 清單；新章節在此登記，勿全量載入 42 人）。 */
export const CHAPTER_SPRITES: Record<string, string[]> = {
  ch01: ['kai', 'mio', 'nia', 'barton', 'sister_mio', 'lise', 'boss_garem', 'brigand', 'enemy_archer', 'enemy_mage', 'soldier'],
  // Ch.02 首批（白石蓮/賽拉斯/黑羽司）實裝時在此登記 charId
  ch02: ['kai', 'mio', 'nia', 'barton', 'sister_mio', 'lise', 'ren', 'silas', 'tsukasa'],
  ch04: ['kai','mio','nia','barton','sister_mio','lise','ren','silas','riku','suzu','elena','hayato','gareth','lilith','mars','saku','demon_shaman','harpy','demon_warrior','demon_archer','demon_dark_knight','dark_wyvern','dire_wolf','skeleton'],
  ch05: ['kai','mio','nia','barton','sister_mio','lise','ren','silas','riku','suzu','elena','hayato','gareth','lilith','kotone','marcus','supply_cart','makoto','onizuka','barto','evil_eye','ogre_beast','harpy','demon_warrior','demon_shaman','soldier','enemy_archer','enemy_mage','boss_garem','tsukasa','imperial_cavalier'],
  ch06: ['kai','mio','nia','barton','sister_mio','lise','ren','silas','riku','suzu','elena','hayato','gareth','lilith','kotone','marcus','kenta','noah','aurelia','reina','dominic','imperial_cleric','jail_spider','soldier','enemy_archer','boss_garem'],
  ch07: ['kai','mio','nia','barton','sister_mio','lise','ren','silas','riku','suzu','elena','hayato','gareth','lilith','kotone','marcus','kenta','noah','ayaka','valhart','imperial_cleric','soldier','brigand','enemy_archer','enemy_mage','imperial_cavalier'],
  ch08: ['kai','mio','nia','barton','sister_mio','lise','ren','silas','riku','suzu','elena','hayato','gareth','lilith','kotone','marcus','kenta','noah','ayaka','roland','tsukasa','gaius','tsubasa','saku','homura','barto','imperial_cavalier','imperial_pegasus','imperial_cleric','soldier','enemy_archer','enemy_mage','demon_warrior','demon_dark_knight','demon_archer','demon_shaman','dark_wyvern'],
  ch03: ['kai', 'mio', 'nia', 'barton', 'sister_mio', 'lise', 'ren', 'silas', 'riku', 'suzu', 'elena', 'viktor'],
};

export type UltTier = 'S' | 'A' | 'none';
/** 必殺幀自動偵測：4–5 幀=S 級完整演出、2–3 幀=A 級、0–1 幀=降級基礎 8 幀+程式特效。 */
export function detectUltTier(available: ReadonlySet<string> | readonly string[]): UltTier {
  const set = available instanceof Set ? available : new Set(available);
  const n = ULT_FRAMES.filter((f) => set.has(f)).length;
  if (n >= 4) return 'S';
  if (n >= 2) return 'A';
  return 'none';
}
/** 必殺播放序列：只播實際存在的幀（熱插拔補圖自動升級），none 回空陣列走基礎幀。 */
export function ultSequence(available: ReadonlySet<string> | readonly string[]): string[] {
  if (detectUltTier(available) === 'none') return [];
  const set = available instanceof Set ? available : new Set(available);
  return ULT_FRAMES.filter((f) => set.has(f));
}
/** 騎兵奔跑循環：具備 run3+run4 播 4 幀，否則向下相容 run1/run2。 */
export function runCycleFrames(available: ReadonlySet<string> | readonly string[]): string[] {
  const set = available instanceof Set ? available : new Set(available);
  return set.has('run3') && set.has('run4') ? [...RUN_FRAMES] : ['run1', 'run2'];
}
/** tier 降級鏈：請求形態缺圖時依序回退 t5→t3→t1，永遠有圖可播。 */
export function tierFallbackChain(tier: SpriteTier): SpriteTier[] {
  return tier === 't5' ? ['t5', 't3', 't1'] : tier === 't3' ? ['t3', 't1'] : ['t1'];
}

/** 轉職階段對應立繪／小人／戰鬥幀 tier（SSOT：Stage 0–1 → t1、Stage 2–3 → t3、Stage 4 → t5）。 */
export function spriteTierForStage(stage: number): SpriteTier {
  if (stage >= 4) return 't5';
  if (stage >= 2) return 't3';
  return 't1';
}

/** 依現行 promotionStageForUnit(unit) 推導角色素材 tier（巴頓 Lv.4 起為 Stage 2 → t3，缺檔自動降級 t1）。 */
export function spriteTierForUnit(unit: Pick<Unit, 'charId' | 'level'>): SpriteTier {
  return spriteTierForStage(promotionStageForUnit(unit));
}
