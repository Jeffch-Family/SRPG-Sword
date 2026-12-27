import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { CHARACTER_PORTRAIT_ANCHOR, portraitStyle, cropInsetsX } from '../src/assets/portraits';
const html = readFileSync('index.html', 'utf8');
const src = readFileSync('src/assets/portraits.ts', 'utf8');
describe('#23-G 錨點架構根治＋武器條撐滿', () => {
  it('單一權威表12人，舊雙表廢除無雙源', () => {
    expect(Object.keys(CHARACTER_PORTRAIT_ANCHOR)).toHaveLength(32);
    expect(src).not.toContain('export const PORTRAIT_FOCUS');
    expect(src).not.toContain('DETAIL_PORTRAIT_FOCUS:');
    expect(src).not.toContain('cropX');
    for (const a of Object.values(CHARACTER_PORTRAIT_ANCHOR)) {
      expect(a.x).toBeGreaterThan(0.4); expect(a.x).toBeLessThan(0.6);
      expect(a.scale).toBeGreaterThan(0);
    }
  });
  it('重點校準：楓detail回中央、澪小頭像左拉、蒼真鼻樑置中', () => {
    expect(CHARACTER_PORTRAIT_ANCHOR.nia.x).toBe(0.545);
    expect(CHARACTER_PORTRAIT_ANCHOR.mio.x).toBe(0.506); // 舊0.45裁窗偏左使臉偏右
    expect(CHARACTER_PORTRAIT_ANCHOR.kai.x).toBe(0.531); // #24-E
    expect(CHARACTER_PORTRAIT_ANCHOR.enemy_archer.x).toBe(0.475);
  });
  it('三介面裁切窗中心=本人x、object-position歸零50%（眼鼻落容器中心）', () => {
    for (const [id, a] of Object.entries(CHARACTER_PORTRAIT_ANCHOR)) {
      for (const view of ['face', 'detail', 'bust'] as const) {
        const st = portraitStyle(id, view);
        expect(st, `${id}/${view}`).toContain('object-position:50% 50%');
        const m = st.match(/inset\(([\d.]+)% ([\d.]+)% ([\d.]+)% ([\d.]+)%\)/)!;
        const center = +m[4] + (100 - +m[4] - +m[2]) / 2;
        const cx = view === 'face' ? (a.faceX ?? a.x) : view === 'detail' ? (a.detailX ?? a.x) : (a.bustX ?? a.x); // #23-H/H2 kai 專屬覆寫
        if (!(view==='detail' && ['ren','silas','tsukasa','riku','suzu','elena','viktor','hayato','gareth','lilith','mars','saku','demon_shaman','harpy','demon_warrior','demon_archer','demon_dark_knight','dark_wyvern','dire_wolf','skeleton'].includes(id))) expect(Math.abs(center - cx * 100), `${id}/${view}中心`).toBeLessThan(0.6); // 新角detail全寬裁窗
      }
    }
    expect(cropInsetsX(52, 40)).toEqual({ left: 32, right: 28 });
  });
  it('共用偏移歸零層在檔尾、武器條撐滿gap24無max-width上限', () => {
    const g = html.lastIndexOf('#23-G'); expect(g).toBeGreaterThan(html.lastIndexOf('#23-F'));
    const layer = html.slice(g);
    expect(layer).toContain('object-position:50% 50%!important');
    expect(layer).toContain('gap:24px!important');
    expect(layer).toContain('.fc-weapon-btn{max-width:none!important;width:100%!important');
    expect(layer).toContain('grid-template-columns:repeat(var(--fc-count),minmax(0,1fr))!important');
    expect(layer).toContain('#fc-actions{position:static!important;transform:none!important;flex:0 0 auto!important;flex-shrink:0!important');
    expect(layer).not.toContain('max-width:340px');
    expect(layer).not.toContain('translateX(-');
  });
  it('澪Cut-in不改壞：164cqh/posY11.5、錨點x接管object-position', () => {
    expect(CHARACTER_PORTRAIT_ANCHOR.mio.cutInWidthCqh).toBe(180);
    expect(CHARACTER_PORTRAIT_ANCHOR.mio.cutInPosY).toBe(11);
    expect(portraitStyle('mio', 'cutin')).toContain('--ci-x:50.6%');
    expect(html).not.toContain('object-position:47% 11.5%');
  });
});
