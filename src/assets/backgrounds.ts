// #23-A-Fix 新版暗黑奇幻背景：使用者提供的 1280×720 WebP，標準 Vite import（不 inline）。
import bgPlainFortress from './backgrounds/bg_plain_fortress.webp';
import bgCampHall from './backgrounds/bg_camp_hall.webp';
import bgForestBattle from './backgrounds/bg_forest_battle.webp';
// #26-A3 木橋改外部全景（build由bgBridge.ts解碼至assets/bg/，不進bundle）
import bgFactionOtherworld from './backgrounds/bg_faction_otherworld.webp';
import bgFactionEmpire from './backgrounds/bg_faction_empire.webp';
import bgFactionDemon from './backgrounds/bg_faction_demon.webp';
import bgSortieMarch from './backgrounds/bg_sortie_march.webp';

export const BACKGROUNDS = {
  plainFortress: bgPlainFortress,
  campHall: bgCampHall,
  forestBattle: bgForestBattle,
  bridgeBattle: 'assets/bg/bg_bridge_battle.webp',
  factionOtherworld: bgFactionOtherworld,
  factionEmpire: bgFactionEmpire,
  factionDemon: bgFactionDemon,
  sortieMarch: bgSortieMarch,
} as const;

/** #23-A-Final 詳細頁三國陣營背景：我方+佐倉栞=異世界光明、帝國軍=暗黑鐵血、山賊/魔王軍=邪惡深淵。 */
export type FactionBgKey = 'otherworld' | 'empire' | 'demon';
export function factionBgKeyFor(charId: string, faction: string): FactionBgKey {
  if (charId === 'brigand') return 'demon';
  if (faction === 'enemy') return 'empire';
  return 'otherworld';
}
export function factionBgFor(charId: string, faction: string): string {
  const k = factionBgKeyFor(charId, faction);
  return k === 'demon' ? BACKGROUNDS.factionDemon : k === 'empire' ? BACKGROUNDS.factionEmpire : BACKGROUNDS.factionOtherworld;
}

/** 地形 → 戰鬥背景：平地/道路/要塞用要塞平原，森林、橋樑各用專屬圖。 */
export function battleBgForTerrainGroup(group: string): string {
  if (group === 'forest') return BACKGROUNDS.forestBattle;
  if (group === 'bridge') return BACKGROUNDS.bridgeBattle;
  return BACKGROUNDS.plainFortress;
}
