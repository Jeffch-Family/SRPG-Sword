import type { ChapterDef, DeployDef, GameData } from './types';
import type { Campaign } from './campaign';
import { chapterNumberOf } from './forge';

export const CHAPTER_RECOMMENDED_LEVEL: Record<string, number> = {
  chapter01: 3,
  chapter02: 5,
  chapter03: 7,
  chapter04: 9,
  chapter05: 11,
  chapter06: 13,
};

export interface SkirmishPreset {
  baseChapterId: string;
  title: string;
  maxRuns: number;
  recommendedLevel: number;
  clearGold: number;
  enemies: DeployDef[];
}

/** 限量邊境演習／遭遇戰設定（Ch.01–06，重用既有地圖與敵軍／魔物模板，零新美術）。 */
export const SKIRMISH_PRESETS: Record<string, SkirmishPreset> = {
  chapter01: {
    baseChapterId: 'chapter01',
    title: '邊境演習・要塞外圍掃蕩',
    maxRuns: 1,
    recommendedLevel: 3,
    clearGold: 400,
    enemies: [
      { characterId: 'brigand', x: 7, y: 8, ai: 'aggressive', level: 2, gold: 40, inventory: ['iron_axe'] },
      { characterId: 'soldier', x: 7, y: 6, ai: 'aggressive', level: 2, gold: 40, inventory: ['iron_lance'] },
      { characterId: 'enemy_archer', x: 9, y: 7, ai: 'aggressive', level: 3, gold: 45, inventory: ['iron_bow'] },
      { characterId: 'soldier', x: 10, y: 5, ai: 'aggressive', level: 3, gold: 45, inventory: ['iron_lance'] },
      { characterId: 'brigand', x: 11, y: 8, ai: 'aggressive', level: 3, gold: 50, inventory: ['iron_axe'] },
      { characterId: 'enemy_mage', x: 12, y: 5, ai: 'aggressive', level: 3, gold: 60, inventory: ['fire_tome'], dropTable: [{ itemId: 'iron_ore', chance: 1 }] },
    ],
  },
  chapter02: {
    baseChapterId: 'chapter02',
    title: '邊境演習・焦土偵察遭遇戰',
    maxRuns: 1,
    recommendedLevel: 5,
    clearGold: 500,
    enemies: [
      { characterId: 'soldier', x: 7, y: 10, ai: 'aggressive', level: 4, gold: 45, inventory: ['iron_lance'] },
      { characterId: 'soldier', x: 8, y: 9, ai: 'aggressive', level: 4, gold: 45, inventory: ['javelin'] },
      { characterId: 'brigand', x: 9, y: 11, ai: 'aggressive', level: 5, gold: 50, inventory: ['hand_axe'] },
      { characterId: 'enemy_archer', x: 11, y: 9, ai: 'aggressive', level: 5, gold: 50, inventory: ['iron_bow'] },
      { characterId: 'enemy_mage', x: 10, y: 7, ai: 'aggressive', level: 5, gold: 55, inventory: ['fire_tome'] },
      { characterId: 'enemy_archer', x: 14, y: 8, ai: 'aggressive', level: 5, gold: 65, inventory: ['steel_bow'], dropTable: [{ itemId: 'iron_ore', chance: 1 }] },
    ],
  },
  chapter03: {
    baseChapterId: 'chapter03',
    title: '邊境演習・礦道魔物驅逐',
    maxRuns: 2,
    recommendedLevel: 7,
    clearGold: 600,
    enemies: [
      { characterId: 'dire_wolf', x: 8, y: 11, ai: 'aggressive', level: 6, gold: 45, inventory: ['wolf_claw'] },
      { characterId: 'skeleton', x: 15, y: 11, ai: 'aggressive', level: 6, gold: 45, inventory: ['bone_scimitar'] },
      { characterId: 'brigand', x: 11, y: 10, ai: 'aggressive', level: 7, gold: 55, inventory: ['iron_axe'] },
      { characterId: 'enemy_archer', x: 5, y: 8, ai: 'aggressive', level: 7, gold: 50, inventory: ['iron_bow'] },
      { characterId: 'enemy_archer', x: 18, y: 8, ai: 'aggressive', level: 7, gold: 50, inventory: ['steel_bow'] },
      { characterId: 'dire_wolf', x: 7, y: 10, ai: 'aggressive', level: 7, gold: 50, inventory: ['wolf_claw'] },
      { characterId: 'demon_warrior', x: 16, y: 10, ai: 'aggressive', level: 7, gold: 70, inventory: ['steel_axe'], dropTable: [{ itemId: 'iron_ore', chance: 1 }] },
    ],
  },
  chapter04: {
    baseChapterId: 'chapter04',
    title: '邊境演習・黎明堡外圍魔潮',
    maxRuns: 2,
    recommendedLevel: 9,
    clearGold: 700,
    enemies: [
      { characterId: 'dire_wolf', x: 4, y: 13, ai: 'aggressive', level: 8, gold: 45, inventory: ['wolf_claw'] },
      { characterId: 'skeleton', x: 5, y: 13, ai: 'aggressive', level: 8, gold: 45, inventory: ['bone_scimitar'] },
      { characterId: 'demon_warrior', x: 4, y: 14, ai: 'aggressive', level: 9, gold: 55, inventory: ['steel_axe'] },
      { characterId: 'demon_archer', x: 3, y: 15, ai: 'aggressive', level: 9, gold: 55, inventory: ['steel_bow'] },
      { characterId: 'demon_shaman', x: 6, y: 15, ai: 'aggressive', level: 9, gold: 60, inventory: ['thunder_tome'] },
      { characterId: 'harpy', x: 5, y: 16, ai: 'aggressive', level: 9, gold: 60, inventory: ['harpy_talon'] },
      { characterId: 'demon_dark_knight', x: 10, y: 17, ai: 'aggressive', level: 9, gold: 80, inventory: ['steel_lance'], dropTable: [{ itemId: 'steel_ingot', chance: 1 }] },
    ],
  },
  chapter05: {
    baseChapterId: 'chapter05',
    title: '邊境演習・峽谷殘餘魔群',
    maxRuns: 2,
    recommendedLevel: 11,
    clearGold: 800,
    enemies: [
      { characterId: 'harpy', x: 4, y: 8, ai: 'aggressive', level: 10, gold: 50, inventory: ['harpy_talon'] },
      { characterId: 'evil_eye', x: 4, y: 9, ai: 'aggressive', level: 10, gold: 55, inventory: ['evil_eye_ray'] },
      { characterId: 'demon_warrior', x: 4, y: 7, ai: 'aggressive', level: 11, gold: 55, inventory: ['steel_axe'] },
      { characterId: 'demon_shaman', x: 4, y: 10, ai: 'aggressive', level: 11, gold: 60, inventory: ['thunder_tome'] },
      { characterId: 'harpy', x: 3, y: 6, ai: 'aggressive', level: 11, gold: 50, inventory: ['harpy_talon'] },
      { characterId: 'evil_eye', x: 21, y: 6, ai: 'aggressive', level: 11, gold: 60, inventory: ['evil_eye_ray'] },
      { characterId: 'demon_warrior', x: 20, y: 7, ai: 'aggressive', level: 11, gold: 55, inventory: ['steel_axe'] },
      { characterId: 'ogre_beast', x: 21, y: 8, ai: 'aggressive', level: 12, gold: 100, inventory: ['ogre_smash'], dropTable: [{ itemId: 'steel_ingot', chance: 1 }] },
    ],
  },
  chapter06: {
    baseChapterId: 'chapter06',
    title: '邊境演習・聖痕監牢外廊掃蕩',
    maxRuns: 2,
    recommendedLevel: 13,
    clearGold: 900,
    enemies: [
      { characterId: 'jail_spider', x: 10, y: 12, ai: 'aggressive', level: 12, gold: 55, inventory: ['spider_fang'] },
      { characterId: 'jail_spider', x: 13, y: 12, ai: 'aggressive', level: 12, gold: 55, inventory: ['spider_fang'] },
      { characterId: 'soldier', x: 7, y: 10, ai: 'aggressive', level: 12, gold: 60, inventory: ['steel_lance'] },
      { characterId: 'soldier', x: 16, y: 10, ai: 'aggressive', level: 12, gold: 60, inventory: ['steel_sword'] },
      { characterId: 'imperial_knight', x: 9, y: 9, ai: 'aggressive', level: 13, gold: 70, inventory: ['steel_lance'] },
      { characterId: 'imperial_knight', x: 14, y: 9, ai: 'aggressive', level: 13, gold: 70, inventory: ['javelin'] },
      { characterId: 'enemy_archer', x: 11, y: 8, ai: 'aggressive', level: 13, gold: 65, inventory: ['steel_bow'] },
      { characterId: 'imperial_knight', x: 12, y: 8, ai: 'aggressive', level: 14, gold: 100, inventory: ['steel_lance'], dropTable: [{ itemId: 'silver_ingot', chance: 1 }] },
    ],
  },
};

/** 邊境演習自然衰減規則：高於本章建議等級 +2 起衰減（+3 剩 50%、+4 剩 25%、>=+5 保底 1 EXP）。 */
export function applySkirmishExpDecay(baseExp: number, actorLevel: number, recommendedLevel: number): number {
  const raw = Math.max(0, Math.floor(baseExp));
  if (raw === 0) return 0;
  const over = actorLevel - (recommendedLevel + 2);
  if (over <= 0) return raw;
  if (over === 1) return Math.max(1, Math.floor(raw * 0.5));
  if (over === 2) return Math.max(1, Math.floor(raw * 0.25));
  return 1;
}

export interface SkirmishStatus {
  available: boolean;
  preset: SkirmishPreset | null;
  used: number;
  maxRuns: number;
  remaining: number;
  recommendedLevel: number;
}

export function skirmishStatusFor(campaign: Campaign, chapterId = campaign.chapterId): SkirmishStatus {
  const preset = SKIRMISH_PRESETS[chapterId] ?? null;
  if (!preset) {
    return {
      available: false,
      preset: null,
      used: 0,
      maxRuns: 0,
      remaining: 0,
      recommendedLevel: CHAPTER_RECOMMENDED_LEVEL[chapterId] ?? Math.max(3, chapterNumberOf(chapterId) * 2 + 1),
    };
  }
  const used = Math.max(0, Math.floor(campaign.skirmishClears?.[chapterId] ?? 0));
  const remaining = Math.max(0, preset.maxRuns - used);
  return {
    available: remaining > 0,
    preset,
    used,
    maxRuns: preset.maxRuns,
    remaining,
    recommendedLevel: preset.recommendedLevel,
  };
}

export function recordSkirmishClear(campaign: Campaign, chapterId: string): number {
  campaign.skirmishClears ??= {};
  const next = Math.max(0, Math.floor(campaign.skirmishClears[chapterId] ?? 0)) + 1;
  campaign.skirmishClears[chapterId] = next;
  return next;
}

export function buildSkirmishChapter(data: GameData, chapterId: string): ChapterDef | null {
  const preset = SKIRMISH_PRESETS[chapterId];
  const base = data.chapters.get(chapterId);
  if (!preset || !base) return null;
  return {
    id: `${chapterId}_skirmish`,
    title: preset.title,
    map: {
      width: base.map.width,
      height: base.map.height,
      terrain: [...base.map.terrain],
      legend: { ...base.map.legend },
    },
    playerDeploy: base.playerDeploy.map((d) => ({ ...d })),
    deploySlots: base.deploySlots ? base.deploySlots.map((s) => ({ ...s })) : undefined,
    maxDeploy: base.maxDeploy,
    clearGold: preset.clearGold,
    isSkirmish: true,
    skirmishBaseChapterId: chapterId,
    skirmishRecommendedLevel: preset.recommendedLevel,
    enemies: preset.enemies.map((e) => ({
      ...e,
      ...(e.inventory ? { inventory: [...e.inventory] } : {}),
      ...(e.dropTable ? { dropTable: e.dropTable.map((d) => ({ ...d })) } : {}),
    })),
    allyNpcs: [],
    victory: { type: 'rout' },
    defeat: { type: 'lord_falls', charIds: ['kai'] },
    events: [],
    chests: [],
    minerCages: [],
    dialogues: {},
    bgm: base.bgm ? { ...base.bgm } : undefined,
  };
}
