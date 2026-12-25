// #24-D 月見里澪 docs版（深靛藍高馬尾＋紅白巫女風束袖＋薙刀）8幀＋地圖小人，
// 統一由 heroAnim.ts 內嵌提供；舊制服版澪幀已棄用（本地PNG備份於 /tmp）。
import { HERO_ANIM, HERO_MAP_SPRITES } from './heroAnim';
import type { AnimFrame } from './anim';
export const MIO_ANIM: Partial<Record<AnimFrame, string>> = HERO_ANIM.mio ?? {};
export const MIO_MAP_SPRITE: string = HERO_MAP_SPRITES.mio ?? '';
