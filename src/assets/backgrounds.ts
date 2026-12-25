// #23-A-Fix 新版暗黑奇幻背景：使用者提供的 1280×720 WebP，標準 Vite import（不 inline）。
import bgPlainFortress from './backgrounds/bg_plain_fortress.webp';
import bgCampHall from './backgrounds/bg_camp_hall.webp';
import bgForestBattle from './backgrounds/bg_forest_battle.webp';
import bgBridgeBattle from './backgrounds/bg_bridge_battle.webp';

export const BACKGROUNDS = {
  plainFortress: bgPlainFortress,
  campHall: bgCampHall,
  forestBattle: bgForestBattle,
  bridgeBattle: bgBridgeBattle,
} as const;

/** 地形 → 戰鬥背景：平地/道路/要塞用要塞平原，森林、橋樑各用專屬圖。 */
export function battleBgForTerrainGroup(group: string): string {
  if (group === 'forest') return BACKGROUNDS.forestBattle;
  if (group === 'bridge') return BACKGROUNDS.bridgeBattle;
  return BACKGROUNDS.plainFortress;
}
