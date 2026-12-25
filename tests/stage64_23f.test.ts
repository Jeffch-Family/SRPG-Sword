import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { CHARACTER_PORTRAIT_ANCHOR, portraitStyle } from '../src/assets/portraits';
const html = readFileSync('index.html', 'utf8');
describe('#23-F', () => {
  it('dock最終層在#23-E之後且清除transform殘留', () => {
    const f = html.lastIndexOf('#23-F'); expect(f).toBeGreaterThan(html.lastIndexOf('#23-E'));
    const layer = html.slice(f);
    expect(layer).toContain('justify-content:space-between!important;gap:20px!important');
    expect(layer).toContain('#forecast #fc-actions{position:static!important;transform:none!important');
    expect(layer).toContain('max-width:340px!important');
  });
  it('蒼真臉中心量測56%置中放大', () => {
    expect(CHARACTER_PORTRAIT_ANCHOR.kai.x).toBe(0.531); // #24-E // #23-G鼻樑量測，舊56%為頭部重心誤判
    expect(CHARACTER_PORTRAIT_ANCHOR.kai.scale).toBeGreaterThanOrEqual(1.25);
  });
  it('詳細裁切窗以本人錨點為中心（#23-G取代cropX共用左拉）', () => {
    for (const id of ['kai', 'nia', 'mio']) {
      const st = portraitStyle(id, 'detail');
      const m = st.match(/inset\(([\d.]+)% ([\d.]+)% ([\d.]+)% ([\d.]+)%\)/)!;
      const center = +m[4] + (100 - +m[4] - +m[2]) / 2;
      const a = CHARACTER_PORTRAIT_ANCHOR[id];
      expect(Math.abs(center - (a.detailX ?? a.x) * 100)).toBeLessThan(0.6); // #23-H2 kai detailX
    }
  });
  it('Cut-in刀光速度線在立繪下方', () => {
    const layer = html.slice(html.lastIndexOf('#23-F'));
    expect(layer).toContain('.ci-mio-slash{z-index:0!important}');
    expect(layer).toContain('img.ci-img{position:absolute!important;z-index:1!important}');
  });
});
