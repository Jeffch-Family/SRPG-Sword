import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { CHARACTER_PORTRAIT_ANCHOR } from '../src/assets/portraits';
import { debugTraitBadges } from '../src/core/detail';
const html = readFileSync('index.html','utf8');
const main = readFileSync('src/main.ts','utf8');
describe('#23-E', () => {
  it('人類敵兵無魔物/飛行標籤，DEBUG發裝不再誤標', () => {
    expect(debugTraitBadges({ debugTags: [] } as any)).toEqual([]);
    expect(main).not.toContain("foes[0].debugTags");
    expect(main).toContain("x.debugTags = []");
  });
  it('戰前dock左右Flex防重疊+膠囊防溢出+深色圖示', () => {
    const layer = html.slice(html.lastIndexOf('#23-E'));
    expect(layer).toContain('gap:16px');
    expect(layer).toContain('flex-shrink:0');
    expect(layer).toContain('overflow:hidden');
    expect(layer).toContain('#3a2405');
    expect(layer).toContain('max-width:96%');
  });
  it('頭像放大左調、詳細置中、敵軍Cut-in降寬', () => {
    expect(CHARACTER_PORTRAIT_ANCHOR.kai.scale).toBeGreaterThanOrEqual(1.15);
    expect(CHARACTER_PORTRAIT_ANCHOR.kai.x).toBe(0.531); // #24-E // #23-G鼻樑量測
    expect(CHARACTER_PORTRAIT_ANCHOR.mio.x).toBe(0.506);
    for (const id of ['soldier','enemy_archer','brigand','enemy_mage']) expect(CHARACTER_PORTRAIT_ANCHOR[id].cutInWidthCqh).toBeLessThanOrEqual(196);
  });
});
