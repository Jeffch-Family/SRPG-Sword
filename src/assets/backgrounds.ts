// #23-A-Fix 新版暗黑奇幻背景：Ch.01–Ch.04 原生 2560×720 2W 戰鬥全景＋過場 CG 外部 WebP（禁內聯 >8KB Base64）。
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
  ch05CanyonCrossroads: 'assets/bg/bg_ch05_canyon_crossroads.webp',
  ch05Map: 'assets/bg/bg_ch05_map.webp',
  ch05BattleCanyon: 'assets/bg/bg_ch05_battle_canyon.webp',
  ch06PrisonGate: 'assets/bg/bg_ch06_battle_prison.webp',
  ch06FurnaceCore: 'assets/bg/bg_ch06_furnace_core.webp',
  ch06Map: 'assets/bg/bg_ch06_map.webp',
  ch06BattlePrison: 'assets/bg/bg_ch06_battle_prison.webp',
  ch07Map: 'assets/bg/bg_ch07_map.webp',
  ch07BattlePlains: 'assets/bg/bg_ch07_battle_plains.webp',
  ch07GranaryCamp: 'assets/bg/bg_ch07_granary_camp.webp',
  ch07GranaryVillage: 'assets/bg/bg_ch07_battle_plains.webp',
  ch07WestBridge: 'assets/bg/bg_ch07_battle_plains.webp',
  ch07SouthHill: 'assets/bg/bg_ch07_battle_plains.webp',
  ch08Map: 'assets/bg/bg_ch08_map.webp',
  ch08BattlePlains: 'assets/bg/bg_ch08_battle_plains.webp',
  ch08GreatPlainsCg: 'assets/bg/bg_ch08_great_plains_cg.webp',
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
    : (chapterId === 'chapter02' ? 'ch02BurningVillage' : chapterId === 'chapter04' ? 'ch04FortNight' : chapterId === 'chapter05' ? 'ch05CanyonCrossroads' : chapterId === 'chapter06' ? 'ch06FurnaceCore' : chapterId === 'chapter07' ? 'ch07GranaryCamp' : chapterId === 'chapter08' ? 'ch08GreatPlainsCg' : 'plainFortress');
  const fallback = key === 'ch02MarchSmoke' ? BACKGROUNDS.sortieMarch : BACKGROUNDS.plainFortress;
  return { primary: BACKGROUNDS[key], fallback };
}

/** 軍議大廳背景解析（Ch.02 焦土村莊、Ch.03 血色礦坑入口、Ch.04 黎明堡之夜、Ch.05 斷罪十字路，搭配 CSS 多層背景自動降級至 sortieMarch）。 */
export function prepBgFor(chapterId: string): string {
  if (chapterId === 'chapter02') return BACKGROUNDS.ch02BurningVillage;
  if (chapterId === 'chapter03') return BACKGROUNDS.ch03MineEntrance;
  if (chapterId === 'chapter04') return BACKGROUNDS.ch04FortNight;
  if (chapterId === 'chapter05') return BACKGROUNDS.ch05CanyonCrossroads;
  if (chapterId === 'chapter06') return BACKGROUNDS.ch06FurnaceCore;
  if (chapterId === 'chapter07') return BACKGROUNDS.ch07GranaryCamp;
  if (chapterId === 'chapter08') return BACKGROUNDS.ch08GreatPlainsCg;
  return BACKGROUNDS.sortieMarch;
}

const DEMON_FACTION_IDS = new Set([
  'brigand', 'mars', 'saku', 'homura', 'barto', 'evil_eye', 'ogre_beast', 'demon_shaman', 'harpy', 'demon_warrior',
  'demon_archer', 'demon_dark_knight', 'dark_wyvern', 'dire_wolf', 'skeleton',
]);

/** #23-A-Final 詳細頁三國陣營背景：我方+佐倉栞=異世界光明、帝國軍=暗黑鐵血、山賊/魔王軍=邪惡深淵。 */
export type FactionBgKey = 'otherworld' | 'empire' | 'demon';
export function factionBgKeyFor(charId: string, faction: string): FactionBgKey {
  if (faction === 'enemy2' || DEMON_FACTION_IDS.has(charId)) return 'demon';
  if (faction === 'enemy') return 'empire';
  return 'otherworld';
}
export function factionBgFor(charId: string, faction: string): string {
  const k = factionBgKeyFor(charId, faction);
  return k === 'demon' ? BACKGROUNDS.factionDemon : k === 'empire' ? BACKGROUNDS.factionEmpire : BACKGROUNDS.factionOtherworld;
}

/**
 * 地形＋章節 → 高配 2W 戰鬥背景（MAP_BG_SPEC.md §6.1）：
 * - 指定 chapterId 時派發各章原生 2560×720 2W 全景（Ch.01 平原/森林/木橋、Ch.02 焦土焚村、Ch.03 地下礦坑、Ch.04 夜間黎明堡、Ch.05 斷罪峽谷）。
 * - 未傳 chapterId 時維持相容基底（供舊版單測直接查地形組）。
 */
export function battleBgForTerrainGroup(group: string, chapterId?: string): string {
  if (chapterId === 'chapter08') return BACKGROUNDS.ch08BattlePlains;
  if (chapterId === 'chapter07') return BACKGROUNDS.ch07BattlePlains;
  if (chapterId === 'chapter06') return BACKGROUNDS.ch06BattlePrison;
  if (chapterId === 'chapter05') return BACKGROUNDS.ch05BattleCanyon;
  if (chapterId === 'chapter04') return BACKGROUNDS.ch04BattleNight;
  if (chapterId === 'chapter03') return BACKGROUNDS.ch03BattleMine;
  if (chapterId === 'chapter02') {
    if (group === 'forest') return BACKGROUNDS.ch01BattleForest;
    if (group === 'bridge') return BACKGROUNDS.bridgeBattle;
    return BACKGROUNDS.ch02BattleScorched;
  }
  if (chapterId === 'chapter01') {
    if (group === 'forest') return BACKGROUNDS.ch01BattleForest;
    if (group === 'bridge') return BACKGROUNDS.bridgeBattle;
    if (group === 'fort') return BACKGROUNDS.plainFortress;
    return BACKGROUNDS.ch01BattlePlain;
  }
  if (group === 'forest') return BACKGROUNDS.forestBattle;
  if (group === 'bridge') return BACKGROUNDS.bridgeBattle;
  return BACKGROUNDS.plainFortress;
}
