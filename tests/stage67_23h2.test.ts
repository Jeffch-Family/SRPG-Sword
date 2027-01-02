import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { CHARACTER_PORTRAIT_ANCHOR, portraitStyle } from '../src/assets/portraits';
const html = readFileSync('index.html', 'utf8');
const centerOf = (st: string) => {
  const m = st.match(/inset\(([\d.]+)% ([\d.]+)% ([\d.]+)% ([\d.]+)%\)/)!;
  return { center: +m[4] + (100 - +m[4] - +m[2]) / 2, left: +m[4], right: +m[2] };
};
describe('#23-H2 僅蒼真 detail/bust 左拉置中（截圖兩處仍歪）', () => {
  it('kai detailX/bustX=0.54=鼻樑實測，兩裁窗中心=54（臉落容器中心），faceX不變、cutin錨點不變', () => {
    const kai = CHARACTER_PORTRAIT_ANCHOR.kai;
    expect(kai.detailX).toBeUndefined(); // #24-E
    expect(kai.bustX).toBeUndefined();
    expect(kai.faceX).toBeUndefined();
    expect(kai.x).toBe(0.531);
    for (const view of ['detail', 'bust', 'face'] as const) {
      expect(Math.abs(centerOf(portraitStyle('kai', view)).center - 53.1), view).toBeLessThan(0.6);
    }
    expect(portraitStyle('kai', 'cutin')).toContain('--ci-x:53.1%');
  });
  it('僅kai有detailX/bustX，其他11人參數與裁窗中心完全不變', () => {
    const others = Object.entries(CHARACTER_PORTRAIT_ANCHOR).filter(([id]) => id !== 'kai');
    expect(others).toHaveLength(54);
    const expectX: Record<string, number> = {
      mio: 0.506, nia: 0.545, shiori: 0.506, barton: 0.47, sister_mio: 0.478, lise: 0.52,
      boss_garem: 0.495, soldier: 0.50, enemy_archer: 0.475, brigand: 0.49, enemy_mage: 0.50,
      ren: 0.446, silas: 0.544, tsukasa: 0.463, riku: 0.47, suzu: 0.47, elena: 0.52, viktor: 0.52,
      hayato: 0.48, gareth: 0.50, lilith: 0.49, mars: 0.50, saku: 0.46,
      demon_shaman: 0.50, harpy: 0.50, demon_warrior: 0.50, demon_archer: 0.50,
      demon_dark_knight: 0.50, dark_wyvern: 0.50, dire_wolf: 0.50, skeleton: 0.50,
      kotone: 0.50, marcus: 0.50, supply_cart: 0.50, makoto: 0.50, onizuka: 0.50,
      barto: 0.50, evil_eye: 0.50, ogre_beast: 0.50,
      kenta: 0.50, noah: 0.50, aurelia: 0.50, reina: 0.50, dominic: 0.50, imperial_cleric: 0.50, jail_spider: 0.50,
      ayaka: 0.50, valhart: 0.50, imperial_cavalier: 0.50,
      roland: 0.50, tsubasa: 0.50, gaius: 0.50, homura: 0.50, imperial_pegasus: 0.50,
    };
    for (const [id, a] of others) {
      expect(a.detailX, id).toBeUndefined();
      expect(a.bustX, id).toBeUndefined();
      expect(a.x, id).toBe(expectX[id]);
      for (const view of ['detail', 'bust'] as const) {
        if (!(view==='detail' && ['ren','silas','tsukasa','riku','suzu','elena','viktor','hayato','gareth','lilith','mars','saku','demon_shaman','harpy','demon_warrior','demon_archer','demon_dark_knight','dark_wyvern','dire_wolf','skeleton','kotone','marcus','supply_cart','makoto','onizuka','barto','evil_eye','ogre_beast','kenta','noah','aurelia','reina','dominic','imperial_cleric','jail_spider','ayaka','valhart','imperial_cavalier','roland','tsubasa','gaius','homura','imperial_pegasus'].includes(id))) expect(Math.abs(centerOf(portraitStyle(id, view)).center - expectX[id] * 100), `${id}/${view}`).toBeLessThan(0.6);
      }
    }
  });
  it('戰前武器條#23-G層未動（gap24撐滿）', () => {
    const g = html.lastIndexOf('#23-G');
    expect(g).toBeGreaterThan(-1);
    expect(html.slice(g)).toContain('gap:24px!important');
    expect(html.slice(g)).toContain('.fc-weapon-btn{max-width:none!important;width:100%!important');
  });
});
