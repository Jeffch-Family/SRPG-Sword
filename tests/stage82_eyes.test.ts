import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { CHARACTER_PORTRAIT_ANCHOR } from '../src/assets/portraits';
import { HERO_PORTRAITS } from '../src/assets/heroPortraits';
import { MAP_SPRITE_H, mapSpriteHeight } from '../src/core/viewport';

// 2026-12-26 眼神微調：楓正向眼神為基準，蒼真/澪立繪換新、澪小人放大
describe('stage82 eyes', () => {
  it('kai/mio 新立繪內嵌且錨點放大補頭部比例', () => {
    for (const id of ['kai', 'mio']) expect(HERO_PORTRAITS[id].startsWith('data:image/webp;base64,')).toBe(true);
    expect(CHARACTER_PORTRAIT_ANCHOR.kai.scale).toBe(1.35);
    expect(CHARACTER_PORTRAIT_ANCHOR.mio.scale).toBe(1.35);
    expect(CHARACTER_PORTRAIT_ANCHOR.kai.x).toBe(0.531);
    expect(CHARACTER_PORTRAIT_ANCHOR.mio.x).toBe(0.506);
  });
  it('澪地圖小人 82 與蒼真 83 協調（#26-A2微縮）', () => {
    expect(MAP_SPRITE_H.mio).toBe(82);
    expect(mapSpriteHeight('mio')).toBe(82);
    expect(MAP_SPRITE_H.kai - MAP_SPRITE_H.mio).toBe(1);
  });
  it('STYLE_LOCK 寫入眼神基準', () => {
    const doc = readFileSync('docs/STYLE_LOCK.md', 'utf8');
    expect(doc).toContain('眼神以楓立繪');
    expect(doc).toContain('禁止陰鬱無神');
    expect(doc).toContain('澪 82');
  });
});
