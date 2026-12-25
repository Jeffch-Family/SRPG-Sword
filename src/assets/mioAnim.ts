// #23-A-Final 月見里澪 8 幀戰鬥精靈＋地圖小人：使用者提供 PNG，標準 Vite import（不 inline）。
// 512×320 透明、人物朝右、腳底貼齊 y=320，與 ANIM 其餘角色同規格（程式鏡像給右位）。
import idle from './sprites/mio/mio_frame_0_idle.png';
import run1 from './sprites/mio/mio_frame_1_run1.png';
import run2 from './sprites/mio/mio_frame_2_run2.png';
import windup from './sprites/mio/mio_frame_3_windup.png';
import strike from './sprites/mio/mio_frame_4_strike.png';
import recovery from './sprites/mio/mio_frame_5_recovery.png';
import hurt from './sprites/mio/mio_frame_6_hurt.png';
import dodge from './sprites/mio/mio_frame_7_dodge.png';
import mioMapSprite from './sprites/mio/mio_map_sprite.png';
import type { AnimFrame } from './anim';

/** ANIM.mio：strike 幀含銀藍月牙弧，遠程月牙斬擊波共用此幀。 */
export const MIO_ANIM: Partial<Record<AnimFrame, string>> = {
  idle, run1, run2, windup, strike, recovery, hurt, dodge,
};
export const MIO_MAP_SPRITE: string = mioMapSprite;
