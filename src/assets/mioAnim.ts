// #26-B 澪戰鬥幀/地圖小人改外部 URL（由 scripts/extract-assets.mjs 從 src/assets/sprites/mio/*.png 同步輸出，禁 import base64 源）。
import type { AnimFrame } from './externalAssets';

const MIO_FRAMES: AnimFrame[] = ['idle', 'run1', 'run2', 'windup', 'strike', 'recovery', 'hurt', 'dodge'];
export const MIO_ANIM: Partial<Record<AnimFrame, string>> = Object.fromEntries(
  MIO_FRAMES.map((f) => [f, `assets/sprites/mio/t1/${f}.png`]),
);
export const MIO_MAP_SPRITE = 'assets/map/mio.png';
