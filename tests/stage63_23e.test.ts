import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { PORTRAIT_FOCUS, DETAIL_PORTRAIT_FOCUS } from '../src/assets/portraits';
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
    expect(PORTRAIT_FOCUS.kai.faceScale).toBeGreaterThanOrEqual(1.15);
    expect(PORTRAIT_FOCUS.kai.faceX).toBe(0.56); // #23-F源圖量測臉中心
    expect(DETAIL_PORTRAIT_FOCUS.kai.posX).toBe(60);
    expect(DETAIL_PORTRAIT_FOCUS.mio.posX).toBe(50);
    for (const id of ['soldier','enemy_archer','brigand','enemy_mage']) expect(PORTRAIT_FOCUS[id].cutInWidthCqh).toBeLessThanOrEqual(196);
  });
});
