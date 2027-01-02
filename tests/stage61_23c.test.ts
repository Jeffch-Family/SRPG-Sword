import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { CHARACTER_PORTRAIT_ANCHOR, portraitStyle } from '../src/assets/portraits';
import { MIO_SKILL_FX, mioSkillPlan } from '../src/render/skillFx';
const read = (p: string) => readFileSync(p, 'utf8');

describe('#23-C', () => {
  it('栞最終層在AllInOne之後且特異度更高，inline bust裁切已移除', () => {
    const html = read('index.html');
    const allInOne = html.lastIndexOf('width:175%!important');
    const fix = html.lastIndexOf('#prep-hall-aside .prep-hall-portrait img{width:100%!important');
    expect(fix).toBeGreaterThan(allInOne); // 後寫者勝
    expect(html.slice(fix)).toContain('object-position:50% 6%!important');
    expect(html.slice(fix)).toContain('transform:scale(1.18)!important');
    expect(html.slice(fix)).not.toContain('translateX(-21.5%)');
    const main = read('src/main.ts');
    expect(main).not.toContain("portraitStyle('shiori', 'bust')");
  });
  it('錨點表12人逐人校準（#23-G單一權威表，detail併入）', () => {
    expect(Object.keys(CHARACTER_PORTRAIT_ANCHOR)).toHaveLength(55);
    expect(CHARACTER_PORTRAIT_ANCHOR.nia.topPad).toBeGreaterThan(10);
    expect(CHARACTER_PORTRAIT_ANCHOR.sister_mio.detailScale).toBeGreaterThan(1.05);
    for (const [id, a] of Object.entries(CHARACTER_PORTRAIT_ANCHOR)) {
      const st = portraitStyle(id, 'detail');
      expect(st).toContain('object-position:50% 50%'); // 共用偏移歸零
      const m = st.match(/inset\(([\d.]+)% ([\d.]+)% ([\d.]+)% ([\d.]+)%\)/)!;
      expect(+m[1], `${id}頭頂留白`).toBeLessThanOrEqual(a.y * 100 - 4);
      const center = +m[4] + (100 - +m[4] - +m[2]) / 2; // 裁切窗中心=本人臉中軸
      if (!['ren','silas','tsukasa','riku','suzu','elena','viktor','hayato','gareth','lilith','mars','saku','demon_shaman','harpy','demon_warrior','demon_archer','demon_dark_knight','dark_wyvern','dire_wolf','skeleton'].includes(id)) expect(Math.abs(center - (a.detailX ?? a.x) * 100), `${id}臉置中`).toBeLessThan(0.6); // 新角detail全寬裁窗中心=50，臉依源圖構圖
    }
  });
  it('澪Cut-in切片五官完整（眼鼻嘴下巴入帶）＋專屬台詞', () => {
    const f = CHARACTER_PORTRAIT_ANCHOR.mio;
    const imgH = f.cutInWidthCqh * (1152 / 864); // cqh
    const slice = 42 / imgH; // 橫帶42cqh佔源圖高比例
    const top = (f.cutInPosY / 100) * (1 - slice);
    const at = (y: number) => (y - top) / slice; // 帶內位置0-1
    expect(at(f.y)).toBeGreaterThan(0.15); expect(at(f.y)).toBeLessThan(0.5);
    expect(at(f.y + 0.04)).toBeLessThan(0.75); // 鼻
    expect(at(f.y + 0.065)).toBeLessThan(0.9); // 嘴
    expect(at(f.y + 0.085)).toBeLessThan(1); // 下巴
    const main = read('src/main.ts');
    expect(main).toContain('ult.quote'); expect(main).toContain('ci-mio-slash');
    expect(read('index.html')).toContain('.ci-speed-mio');
  });
  it('澪必殺三段派發＋HUD同步淡入＋成員頭像下移', () => {
    const plan = mioSkillPlan('mio', '月影')!;
    expect(plan.phases).toEqual(['dim-windup', 'ghost-dash-double-crescent', 'hitstop-shake-flash']);
    // #25-A2 強化：壓暗.55、巨型新月2.6（取代舊.4/2.2）
    expect(plan.dimAlpha).toBe(0.55); expect(plan.windupMs).toBe(220);
    expect(plan.ghostLayers).toBe(3); expect(plan.crescentScale).toBe(2.6); expect(plan.hitstopMs).toBe(140);
    expect(mioSkillPlan('kai', '裂空連斬')).toBeNull();
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('skillMioMoon'); expect(bs).toContain('MIO_SKILL_FX');
    const main = read('src/main.ts');
    expect(main).toContain('onReady: () => { mapScene.root.visible = false; battleHud(attacker, defender'); // #26-A7 onReady先藏地圖再畫HUD // #26-A4 HUD改Ready Gate就緒後畫（取代#23-C先掛載）
    expect(main).toContain('bh-fade-in');
    expect(CHARACTER_PORTRAIT_ANCHOR.kai.shiftY).toBeGreaterThan(0);
    expect(CHARACTER_PORTRAIT_ANCHOR.barton.shiftY).toBeGreaterThan(2.5);
    expect(MIO_SKILL_FX.name).toBe('月影・一閃！');
  });
});
