import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { PORTRAIT_FOCUS, DETAIL_PORTRAIT_FOCUS, portraitStyle } from '../src/assets/portraits';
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
    expect(PORTRAIT_FOCUS.kai.faceX).toBe(0.56);
    expect(PORTRAIT_FOCUS.kai.faceScale).toBeGreaterThanOrEqual(1.25);
  });
  it('詳細cropX左拉：裁切窗右移臉左移', () => {
    expect(DETAIL_PORTRAIT_FOCUS.kai.cropX).toBe(9);
    expect(DETAIL_PORTRAIT_FOCUS.nia.cropX).toBe(6);
    expect(DETAIL_PORTRAIT_FOCUS.mio.cropX).toBe(3);
    const s = portraitStyle('kai', 'detail');
    const m = s.match(/inset\((\d+)% (\d+)% (\d+)% (\d+)%\)/)!;
    expect(+m[4]).toBeGreaterThan(+m[2]); // 左inset大=窗右移
  });
  it('Cut-in刀光速度線在立繪下方', () => {
    const layer = html.slice(html.lastIndexOf('#23-F'));
    expect(layer).toContain('.ci-mio-slash{z-index:0!important}');
    expect(layer).toContain('img.ci-img{position:absolute!important;z-index:1!important}');
  });
});
