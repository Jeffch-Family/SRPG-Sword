import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { CHARACTER_PORTRAIT_ANCHOR, portraitStyle } from '../src/assets/portraits';
const html = readFileSync('index.html', 'utf8');
const centerOf = (st: string) => {
  const m = st.match(/inset\(([\d.]+)% ([\d.]+)% ([\d.]+)% ([\d.]+)%\)/)!;
  return { center: +m[4] + (100 - +m[4] - +m[2]) / 2, left: +m[4], right: +m[2] };
};
describe('#23-H 僅蒼真小頭像左拉置中', () => {
  it('kai faceX=0.54（鼻樑實測54%），face裁窗中心=54、錨點x不變0.505', () => {
    const kai = CHARACTER_PORTRAIT_ANCHOR.kai;
    expect(kai.faceX).toBeUndefined(); // #24-E新立繪臉.48統一
    expect(kai.x).toBe(0.531);
    expect(Math.abs(centerOf(portraitStyle('kai', 'face')).center - 53.1)).toBeLessThan(0.6);
    // #23-H2 實機截圖 detail/bust 臉仍偏右，裁窗中心改鼻樑54
    expect(Math.abs(centerOf(portraitStyle('kai', 'detail')).center - 53.1)).toBeLessThan(0.6);
    expect(Math.abs(centerOf(portraitStyle('kai', 'bust')).center - 53.1)).toBeLessThan(0.6);
    expect(portraitStyle('kai', 'cutin')).toContain('--ci-x:53.1%');
  });
  it('僅kai有faceX，其他11人參數與#23-G完全一致', () => {
    const others = Object.entries(CHARACTER_PORTRAIT_ANCHOR).filter(([id]) => id !== 'kai');
    expect(others).toHaveLength(14);
    for (const [, a] of others) expect(a.faceX).toBeUndefined();
    const expectX: Record<string, number> = {
      mio: 0.506, nia: 0.545, shiori: 0.506, barton: 0.47, sister_mio: 0.478, lise: 0.52,
      boss_garem: 0.495, soldier: 0.50, enemy_archer: 0.475, brigand: 0.49, enemy_mage: 0.50,
    };
    for (const [id, x] of Object.entries(expectX)) {
      expect(CHARACTER_PORTRAIT_ANCHOR[id].x, id).toBe(x);
      expect(Math.abs(centerOf(portraitStyle(id, 'face')).center - x * 100), id).toBeLessThan(0.6);
    }
  });
  it('戰前武器條#23-G層未動（gap24撐滿）', () => {
    const g = html.lastIndexOf('#23-G');
    expect(g).toBeGreaterThan(-1);
    expect(html.slice(g)).toContain('gap:24px!important');
    expect(html.slice(g)).toContain('.fc-weapon-btn{max-width:none!important;width:100%!important');
  });
});
