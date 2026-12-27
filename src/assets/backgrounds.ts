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
  ch01CellarObelisk: 'assets/bg/bg_ch01_cellar_obelisk.webp',
  ch01BattlePlain: 'assets/bg/bg_ch01_battle_plain.webp',
  ch01BattleForest: 'assets/bg/bg_ch01_battle_forest.webp',
  ch02MarchSmoke: 'assets/bg/bg_ch02_march_smoke.webp',
  ch02BurningVillage: 'assets/bg/bg_ch02_burning_village.webp',
  ch02BattleScorched: 'assets/bg/bg_ch02_battle_scorched.webp',
  ch03MineEntrance: 'assets/bg/bg_ch03_mine_entrance.webp',
  ch03MineInterior: 'assets/bg/bg_ch03_mine_interior.webp',
  ch03RidgeValhart: 'assets/bg/bg_ch03_ridge_valhart.webp',
  ch03MapMine: 'assets/bg/bg_ch03_map.webp',
  ch03BattleMine: 'assets/bg/bg_ch03_battle_mine.webp',
  ch04FortNight: 'assets/bg/bg_ch04_fort_night.webp',
  ch04Map: 'assets/bg/bg_ch04_map.webp',
  ch04BattleNight: 'assets/bg/bg_ch04_battle_night.webp',
  factionOtherworld: bgFactionOtherworld,
  factionEmpire: bgFactionEmpire,
  factionDemon: bgFactionDemon,
  sortieMarch: bgSortieMarch,
} as const;

export type StoryBgKey = keyof typeof BACKGROUNDS;

/** 故事過場背景解析：支援對話行指定 bg key，依章節給預設背景與缺圖安全降級後備圖。 */
export function storyBgFor(chapterId: string, bgKey?: string): { primary: string; fallback: string } {
  const key: StoryBgKey = bgKey && bgKey in BACKGROUNDS
    ? (bgKey as StoryBgKey)
    : (chapterId === 'chapter02' ? 'ch02BurningVillage' : chapterId === 'chapter04' ? 'ch04FortNight' : 'plainFortress');
  const fallback = key === 'ch02MarchSmoke' ? BACKGROUNDS.sortieMarch : BACKGROUNDS.plainFortress;
  return { primary: BACKGROUNDS[key], fallback };
}

/** 軍議大廳背景解析（Ch.02 焦土村莊、Ch.03 血色礦坑入口、Ch.04 黎明堡之夜，搭配 CSS 多層背景自動降級至 sortieMarch）。 */
export function prepBgFor(chapterId: string): string {
  if (chapterId === 'chapter02') return BACKGROUNDS.ch02BurningVillage;
  if (chapterId === 'chapter03') return BACKGROUNDS.ch03MineEntrance;
  if (chapterId === 'chapter04') return BACKGROUNDS.ch04FortNight;
  return BACKGROUNDS.sortieMarch;
}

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

/** 地形＋章節 → 戰鬥背景：Ch.03 地下礦坑統一礦坑內景；Ch.02 焦土村莊（林／橋保留專屬圖）；Ch.01 要塞平原／森林／橋樑。 */
export function battleBgForTerrainGroup(group: string, chapterId?: string): string {
  if (chapterId === 'chapter04') return BACKGROUNDS.ch04BattleNight;
  if (chapterId === 'chapter03') return BACKGROUNDS.ch03MineInterior;
  if (group === 'forest') return BACKGROUNDS.forestBattle;
  if (group === 'bridge') return BACKGROUNDS.bridgeBattle;
  if (chapterId === 'chapter02') return BACKGROUNDS.ch02BurningVillage;
  return BACKGROUNDS.plainFortress;
}