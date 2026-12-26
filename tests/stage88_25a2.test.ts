import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { cavalryChargeLayout, MIO_SKILL_FX, mioSkillPlan } from '../src/render/skillFx';
import { phaseBannerAllowed, phaseBannerResidualClasses, PHASE_BANNER_RESIDUAL_CLASSES } from '../src/render/warAtmosphere';
import { standoffPx } from '../src/core/viewport';
const read = (p: string) => readFileSync(p, 'utf8');
const chars = JSON.parse(read('data/characters.json'));
const byId = Object.fromEntries(chars.map((c: any) => [c.id, c]));

describe('#25-A2 階段橫幅真根因', () => {
  it('pb-inner opacity 不得 !important（CSS階層壓過 pb-fade 動畫＝橫幅透明消失）', () => {
    const html = read('index.html');
    expect(html).not.toMatch(/\.pb-inner\{[^}]*opacity:0!important/);
    expect(html).toContain('#phase-banner.show .pb-inner{animation:pb-fade .85s ease both!important}');
    expect(html).toContain('@keyframes pb-fade{0%{opacity:0}19%{opacity:1}78%{opacity:1}100%{opacity:0}}');
  });
  it('mode idle/enemy 顯示前清 in-battle/in-dialogue/in-title/in-result 殘留，其他 mode 不亂清', () => {
    expect(phaseBannerResidualClasses('idle', 'player')).toEqual(PHASE_BANNER_RESIDUAL_CLASSES);
    expect(phaseBannerResidualClasses('enemy', 'enemy')).toContain('in-dialogue');
    expect(phaseBannerResidualClasses('dialogue', 'player')).toEqual([]);
    expect(phaseBannerResidualClasses('battle', 'enemy')).toEqual([]);
    expect(phaseBannerAllowed('idle', 'player')).toBe(true);
    const main = read('src/main.ts');
    const show = main.slice(main.indexOf('function showPhaseBanner'), main.indexOf('function hidePhaseBanner'));
    expect(show).toContain('phaseBannerResidualClasses(mode, side)');
    expect(show).toContain("el.style.removeProperty('display')"); // 清 enterBattlePresentation inline !important 殘留
    expect(show).toContain("el.style.display = 'flex'");
  });
});

describe('#25-A2 巴頓同屏衝鋒', () => {
  it('起跑貼右緣、敵同屏可見 alpha=1、淨跑道>=半舞台（1280/1600/1680，普攻+必殺停步）', () => {
    for (const W of [1280, 1600, 1680]) {
      for (const skill of [false, true]) {
        const standoff = standoffPx({ actorMounted: true, targetMounted: false, weaponType: 'lance', skill });
        const l = cavalryChargeLayout(W, 'right', standoff);
        expect(l.chargerAtEdge).toBe(true);
        expect(l.chargerHomeX).toBeGreaterThanOrEqual(W - 170);
        expect(l.defenderVisible).toBe(true);
        expect(l.defenderAlpha).toBe(1);
        expect(l.defenderHomeX).toBeGreaterThanOrEqual(80);
        expect(l.defenderHomeX).toBeLessThanOrEqual(W - 80);
        expect(l.runPx).toBeGreaterThanOrEqual(W / 2);
        expect(l.runwayAtLeastHalfStage).toBe(true);
        expect(l.dust).toBe(true); expect(l.speedLines).toBe(true);
      }
      const left = cavalryChargeLayout(W, 'left'); // 左側騎兵鏡像
      expect(left.chargerHomeX).toBeLessThanOrEqual(170);
      expect(left.defenderVisible).toBe(true);
      expect(left.runPx).toBeGreaterThanOrEqual(W / 2);
    }
  });
  it('battleScene 實派發：同屏佈局+守方 alpha/visible+煙塵速度線，Pan近戰必殺不斬隱形敵', () => {
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('cavalryChargeLayout(W,');
    expect(bs).toContain('模式B同屏開場');
    expect(bs).toContain('actor.root.visible = true; target.root.visible = true');
    expect(bs).toContain('meleeChargeSkill');
    expect(bs).toContain('meleeChargeSkill && this.panMode'); // #26-A 距>=2近戰必殺保留Pan全景站位
    expect(bs).toContain('actor.root.alpha = 1; target.root.alpha = 1'); // 雙方不隱形
    expect(bs).toContain('panCameraTo(actor.root.x, 340)'); // 鏡頭先停衝鋒者側
    expect(bs).not.toContain('keepBothVisible'); expect(bs).not.toContain('this.dualBg');
    // runTo 煙塵+速度線（衝鋒距離>120 必觸發）
    expect(bs).toContain('atmosphere.dustBurst(f.root.x - dir * (f.mounted ? 95 : 30)');
    expect(bs).toContain('behindFx.addChild(line)'); // 速度線身後層
    expect(bs).not.toContain('敵人在對側畫面外');
  });
});

describe('#25-A2 楓 Cut-in 下移臉完整', () => {
  it('cutinOffsetY 正值=translate向下，12% 使額髮入帶、眼/下巴仍在帶內', () => {
    const off = byId.nia.ultStyle.cutinOffsetY;
    expect(off).toBe(12); // 舊6下移不足；正號經 index.html translate:-50% var(--ci-offset-y) 向下
    const html = read('index.html');
    expect(html).toContain('translate:-50% var(--ci-offset-y,0%)!important');
    // 幾何：帶高42cqh、圖寬180cqh(864x1152→內容高240cqh)、object-positionY9.5%
    // 可見源圖切片高=42/240=17.5%，切片頂=(240-42)*9.5%/240=7.84%，下移12%帶高=5.04cqh=2.1%源高
    const sliceTop = (240 - 42) * 0.095 / 240 - (off / 100 * 42) / 240;
    const sliceH = 42 / 240;
    const eyeY = 0.132; // nia 錨點眼線
    expect(sliceTop).toBeLessThanOrEqual(0.06); // 額髮(約5-6%)入帶
    expect((eyeY - sliceTop) / sliceH).toBeGreaterThan(0.3);
    expect((eyeY - sliceTop) / sliceH).toBeLessThan(0.55); // 眼睛帶中段
    expect(sliceTop + sliceH).toBeGreaterThan(0.22); // 下巴/嘴完整不切
  });
});

describe('#25-A2 澪月影強化實戰繪製', () => {
  it('壓暗.55+月暈440+3殘影+巨型新月2.6斜斬+花瓣18+頓幀140', () => {
    const plan = mioSkillPlan('mio', '月影・一閃')!;
    expect(plan.dimAlpha).toBeGreaterThanOrEqual(0.5);
    expect(plan.ghostLayers).toBe(3);
    expect(plan.ghostAlphas).toEqual([0.5, 0.38, 0.26]);
    expect(plan.crescentScale).toBeGreaterThanOrEqual(2.5);
    expect(plan.moonHaloDiameter).toBeGreaterThanOrEqual(400);
    expect(plan.petalCount).toBeGreaterThanOrEqual(16);
    expect(plan.slashAngleRad).toBe(-0.5);
    expect(plan.hitstopMs).toBe(140);
    expect(MIO_SKILL_FX.windupMs).toBe(220);
  });
  it('skillMioMoon 實繪月暈/花瓣/殘影/新月且雙人可見', () => {
    const bs = read('src/render/battleScene.ts');
    const mio = bs.slice(bs.indexOf('private async skillMioMoon'), bs.indexOf('private async skillSword'));
    expect(mio).toContain("moonHalo.label = 'mio-moon-halo'");
    expect(mio).toContain("petal.label = 'mio-petal'");
    expect(mio).toContain('fx.ghostAlphas[ghostSpawned]');
    expect(mio).toContain('crescentSlash(this.fx, cx, cy, actor.facing, fx.color, fx.crescentScale, fx.slashAngleRad');
    expect(mio).toContain('target.root.alpha = 1');
    expect(mio).toContain('wait(fx.hitstopMs)');
    expect(mio).toContain('this.dimOn(0x02061a, fx.dimAlpha');
  });
});
