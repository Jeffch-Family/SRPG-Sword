// #26-B 澪戰鬥幀/地圖小人改外部 URL（base64 源 heroAnim.ts 僅供 build 解碼，runtime 禁 import；實體檔由 scripts/extract-assets.mjs 自 src/assets/sprites/mio/*.png 同步輸出）。
import { EXTERNAL_ANIM, EXTERNAL_MAP_SPRITES, type AnimFrame } from './externalAssets';
export const MIO_ANIM: Partial<Record<AnimFrame, string>> = EXTERNAL_ANIM.mio ?? {};
export const MIO_MAP_SPRITE: string = EXTERNAL_MAP_SPRITES.mio ?? '';
