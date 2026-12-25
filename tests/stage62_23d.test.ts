import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { PORTRAIT_FOCUS, portraitStyle } from '../src/assets/portraits';
import { weaponTypeSvg } from '../src/core/detail';
const read = (p: string) => readFileSync(p, 'utf8');

describe('#23-D', () => {
  it('戰前 dock 最終層在檔尾：padding/標題內收/左右分區/多武器 grid', () => {
    const html = read('index.html');
    const layer = html.lastIndexOf('#23-D 最終覆寫層');
    expect(layer).toBeGreaterThan(html.lastIndexOf('#23-C 最終覆寫層'));
    const css = html.slice(layer);
    expect(css).toContain('#forecast #fc-dock{');
    expect(css).toContain('padding:12px 14px!important');
    expect(css).toContain('.fc-dock-eyebrow{margin:0!important;text-align:left!important');
    expect(css).toContain('grid-template-columns:repeat(var(--fc-count),minmax(0,1fr))!important');
    expect(css).toContain('.fc-compare-strip{margin:0!important');
    expect(read('src/main.ts')).toContain('fc-dock-eyebrow">切換武器</div>');
  });
  it('澪 Cut-in 切片五官置中（眼32/鼻43/嘴53/下巴60%）＋專屬 CSS 鎖定', () => {
    const f = PORTRAIT_FOCUS.mio;
    expect(f.cutInWidthCqh).toBe(164); expect(f.cutInPosY).toBe(11.5);
    const slice = 42 / (f.cutInWidthCqh * 4 / 3);
    const top = (f.cutInPosY / 100) * (1 - slice);
    const at = (y: number) => (y - top) / slice;
    expect(at(f.eyeY)).toBeGreaterThan(0.25); expect(at(f.eyeY)).toBeLessThan(0.4);
    expect(at(f.eyeY + 0.02)).toBeLessThan(0.55); // 鼻
    expect(at(f.eyeY + 0.04)).toBeLessThan(0.65); // 嘴
    expect(at(f.eyeY + 0.055)).toBeLessThan(0.75); // 下巴
    const html = read('index.html');
    expect(html.slice(html.lastIndexOf('#23-D'))).toContain('img.ci-img-mio{width:min(164cqh,100cqw)!important;object-position:47% 11.5%!important}');
    expect(portraitStyle('mio', 'cutin')).toContain('--ci-y:11.5%');
  });
  it('鐵薙刀槍系圖示：lance svg 與鐵槍同路徑，預測/HUD 無硬寫⚔', () => {
    const weapons = JSON.parse(read('data/weapons.json'));
    const naginata = weapons.find((w: any) => w.id === 'naginata');
    const lance = weapons.find((w: any) => w.id === 'iron_lance');
    expect(naginata.type).toBe('lance'); expect(naginata.range).toEqual([1, 1]);
    expect(weaponTypeSvg(naginata.type)).toBe(weaponTypeSvg(lance.type));
    expect(weaponTypeSvg(naginata.type)).not.toBe(weaponTypeSvg('sword'));
    const main = read('src/main.ts');
    expect(main).not.toContain('⚔ ${uw');
    expect(main).toContain('weaponTypeSvg(uw.type)');
  });
  it('小頭像：蒼真/巴頓下移留白、澪放大12%', () => {
    expect(PORTRAIT_FOCUS.kai.faceShiftY).toBeGreaterThanOrEqual(3);
    expect(PORTRAIT_FOCUS.barton.faceShiftY).toBeGreaterThanOrEqual(5);
    expect(PORTRAIT_FOCUS.mio.faceScale).toBeGreaterThanOrEqual(1.3);
    const topOf = (id: string) => +portraitStyle(id, 'face').match(/inset\((\d+)%/)![1];
    expect(topOf('kai')).toBeGreaterThan(0); expect(topOf('barton')).toBeGreaterThan(0);
  });
});
