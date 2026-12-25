import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { PORTRAIT_FOCUS, DETAIL_PORTRAIT_FOCUS, portraitStyle } from '../src/assets/portraits';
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
  it('DETAIL_PORTRAIT_FOCUS 12人逐人校準，蒼真/楓/蕾娜左拉、基準不動', () => {
    expect(Object.keys(DETAIL_PORTRAIT_FOCUS)).toHaveLength(12);
    expect(DETAIL_PORTRAIT_FOCUS.kai.posX).toBeGreaterThan(50);
    expect(DETAIL_PORTRAIT_FOCUS.nia.posX).toBeGreaterThan(DETAIL_PORTRAIT_FOCUS.kai.posX);
    expect(DETAIL_PORTRAIT_FOCUS.nia.topPad).toBeGreaterThan(10); // 頭頂留白
    expect(DETAIL_PORTRAIT_FOCUS.sister_mio.posX).toBeGreaterThan(50);
    expect(DETAIL_PORTRAIT_FOCUS.sister_mio.scale).toBeGreaterThan(1.05);
    expect(DETAIL_PORTRAIT_FOCUS.enemy_mage.posX).toBe(50);
    for (const [id, d] of Object.entries(DETAIL_PORTRAIT_FOCUS)) {
      const st = portraitStyle(id, 'detail');
      expect(st).toContain(`object-position:${d.posX}% ${d.posY}%`);
      const m = st.match(/inset\((\d+)% (\d+)% (\d+)% (\d+)%\)/)!;
      const top = +m[1];
      expect(top, `${id}頭頂留白`).toBeLessThanOrEqual(PORTRAIT_FOCUS[id].eyeY * 100 - 4);
    }
  });
  it('澪Cut-in切片五官完整（眼鼻嘴下巴入帶）＋專屬台詞', () => {
    const f = PORTRAIT_FOCUS.mio;
    const imgH = f.cutInWidthCqh * (1152 / 864); // cqh
    const slice = 42 / imgH; // 橫帶42cqh佔源圖高比例
    const top = (f.cutInPosY / 100) * (1 - slice);
    const at = (y: number) => (y - top) / slice; // 帶內位置0-1
    expect(at(f.eyeY)).toBeGreaterThan(0.15); expect(at(f.eyeY)).toBeLessThan(0.5);
    expect(at(f.eyeY + 0.04)).toBeLessThan(0.75); // 鼻
    expect(at(f.eyeY + 0.065)).toBeLessThan(0.9); // 嘴
    expect(at(f.eyeY + 0.085)).toBeLessThan(1); // 下巴
    const main = read('src/main.ts');
    expect(main).toContain('「月影・一閃！」'); expect(main).toContain('ci-mio-slash');
    expect(read('index.html')).toContain('.ci-speed-mio');
  });
  it('澪必殺三段派發＋HUD同步淡入＋成員頭像下移', () => {
    const plan = mioSkillPlan('mio', '月影')!;
    expect(plan.phases).toEqual(['dim-windup', 'ghost-dash-double-crescent', 'hitstop-shake-flash']);
    expect(plan.dimAlpha).toBe(0.4); expect(plan.windupMs).toBe(250);
    expect(plan.ghostLayers).toBe(3); expect(plan.crescentScale).toBe(2.2); expect(plan.hitstopMs).toBe(120);
    expect(mioSkillPlan('kai', '裂空連斬')).toBeNull();
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('skillMioMoon'); expect(bs).toContain('MIO_SKILL_FX');
    const main = read('src/main.ts');
    expect(main.indexOf('battleHud(attacker, defender')).toBeLessThan(main.indexOf('await battleScene.show'));
    expect(main).toContain('bh-fade-in');
    expect(PORTRAIT_FOCUS.kai.faceShiftY).toBeGreaterThan(0);
    expect(PORTRAIT_FOCUS.barton.faceShiftY).toBeGreaterThan(2.5);
    expect(MIO_SKILL_FX.name).toBe('月影・一閃！');
  });
});
