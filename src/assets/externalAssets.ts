// #26-B runtime 素材一律外部 URL（build 時 scripts/extract-assets.mjs 由 base64 文字源解碼產生）。
// 禁止在此 import src/assets/audio*.ts / anim.ts / heroAnim.ts / sprites.ts（base64 會回流 bundle）。
// 缺檔降級：音檔靜默、戰鬥幀退 idle/立繪、地圖小人退後備圖形，皆不中斷遊戲。
import { externalSpriteUrl } from './spriteManifest';

export type AnimFrame = 'idle' | 'run1' | 'run2' | 'run3' | 'run4' | 'windup' | 'strike' | 'strike_low'
  | 'recovery' | 'hurt' | 'dodge' | 'ult_pose' | 'ult_windup' | 'ult_strike1' | 'ult_strike2' | 'ult_finish';

export const BATTLE_CHARS = [
  'kai', 'mio', 'nia', 'barton', 'sister_mio', 'lise',
  'boss_garem', 'brigand', 'enemy_archer', 'enemy_mage', 'soldier',
  'ren', 'silas', 'tsukasa', 'riku', 'suzu', 'elena', 'viktor',
  'hayato', 'gareth', 'lilith', 'mars', 'saku',
  'demon_shaman', 'harpy', 'demon_warrior', 'demon_archer', 'demon_dark_knight',
  'dark_wyvern', 'dire_wolf', 'skeleton',
  'kotone', 'marcus', 'supply_cart', 'makoto', 'onizuka', 'barto', 'evil_eye', 'ogre_beast',
  'kenta', 'noah', 'aurelia', 'reina', 'dominic', 'imperial_cleric', 'jail_spider',
  'ayaka', 'valhart', 'imperial_cavalier',
  'roland', 'tsubasa', 'gaius', 'homura', 'imperial_pegasus',
] as const;
export const HERO_CHARS = [
  'kai', 'mio', 'nia', 'barton', 'sister_mio', 'lise',
  'ren', 'silas', 'riku', 'suzu', 'elena',
  'hayato', 'gareth', 'lilith', 'kotone', 'marcus', 'kenta', 'noah', 'ayaka', 'roland',
] as const;
const BASE8: AnimFrame[] = ['idle', 'run1', 'run2', 'windup', 'strike', 'recovery', 'hurt', 'dodge'];

function sheet(charId: string): Partial<Record<AnimFrame, string>> {
  const frames: AnimFrame[] = charId === 'supply_cart'
    ? ['idle', 'hurt']
    : charId === 'barton'
      ? [...BASE8, 'strike_low', 'run3', 'run4']
      : ['ren', 'silas', 'tsukasa', 'riku', 'suzu', 'elena', 'viktor'].includes(charId)
        ? [...BASE8, 'ult_windup', 'ult_strike1']
        : BASE8;
  return Object.fromEntries(frames.map((f) => [f, externalSpriteUrl(charId, 't1', f)]));
}

export const EXTERNAL_ANIM: Record<string, Partial<Record<AnimFrame, string>>> =
  Object.fromEntries(BATTLE_CHARS.map((c) => [c, sheet(c)]));
export const EXTERNAL_HERO_ANIM: Record<string, Partial<Record<AnimFrame, string>>> =
  Object.fromEntries(HERO_CHARS.map((c) => [c, EXTERNAL_ANIM[c]]));
/** 僅具地圖小人、無戰鬥 8 幀之非戰鬥角（如據點導師佐倉栞）。 */
export const NON_BATTLE_MAP_CHARS = ['shiori'] as const;
export const EXTERNAL_MAP_SPRITES: Record<string, string> = {
  ...Object.fromEntries(BATTLE_CHARS.map((c) => [c, `assets/map/${c}.webp`])),
  ...Object.fromEntries(NON_BATTLE_MAP_CHARS.map((c) => [c, `assets/map/${c}.webp`])),
};
export const EXTERNAL_HERO_MAP_SPRITES: Record<string, string> =
  Object.fromEntries(HERO_CHARS.map((c) => [c, EXTERNAL_MAP_SPRITES[c]]));

/** 泛用重甲／擴充兵種共享既有精靈映射（imperial_cavalier 已於 Ch.07 入庫解除 tsukasa 別名）。 */
export const SPRITE_CHAR_ALIAS: Record<string, string> = {
  imperial_knight: 'boss_garem',
  captive: 'soldier',
  refugee: 'soldier',
  militia: 'soldier',
  granary: 'boss_garem',
  furnace_core: 'boss_garem',
};

export function resolveSpriteCharId(charId: string): string {
  return SPRITE_CHAR_ALIAS[charId] ?? charId;
}
