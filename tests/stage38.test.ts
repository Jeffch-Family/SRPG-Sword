import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node，vitest 執行期可用
import { readFileSync } from 'node:fs';
import {
  battleCameraMode, clampCamera, hpRollValue, HP_ROLL_MS, INFANTRY_SKILL_AURA,
  MAGIC_FLASH, magicFlashTransition, MODE_B_BG_RATIO, MODE_B_CHARGE_MS,
  MODE_B_COUNTER_GAP, MODE_B_HITSTOP_MS, MODE_B_WORLD_GAP, modeBHomeX, modeBOpening, rangedArcParams,
} from '../src/core/viewport';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('#15-v2 尤特納3模式鏡頭', () => {
  it('模式B僅騎兵1格主動近戰，站距>=740含橋，步兵不誤觸單側開場', () => {
    expect(battleCameraMode({ distance: 1, attackerMounted: true })).toBe('B');
    expect(battleCameraMode({ distance: 1, attackerMounted: false })).toBe('A'); // 步兵vs步兵
    // 步兵先攻騎兵：attackerMounted=false → A中距同框，不單側隱藏
    expect(battleCameraMode({ distance: 1, attackerMounted: false })).toBe('A');
    expect(battleCameraMode({ distance: 2, attackerMounted: true })).toBe('C');
    expect(battleCameraMode({ distance: 3, attackerMounted: false })).toBe('C');
    expect(battleCameraMode({ distance: 1, attackerMounted: true, forceSingle: true })).toBe('A'); // 治療
    expect(battleCameraMode({ distance: 1, attackerMounted: true, attackerRangedOrMagic: true })).toBe('A');
    expect(MODE_B_WORLD_GAP).toBeGreaterThanOrEqual(960); // #17
    expect(MODE_B_WORLD_GAP).toBeLessThanOrEqual(1150);
    for (const W of [1280, 1600]) {
      expect(modeBHomeX(W, 'right') - modeBHomeX(W, 'left')).toBe(MODE_B_WORLD_GAP);
      // #25-A2 取代#17敵畫面外開場：同屏佈局由 cavalryChargeLayout 驗證（stage88），
      // modeBOpening 僅保留鏡頭數學工具，不再是實戰開場
      const open = modeBOpening(W, 'right');
      expect(open.zoom).toBeGreaterThan(1);
    }
    expect(MODE_B_BG_RATIO).toBeGreaterThanOrEqual(1.9);
    expect(MODE_B_BG_RATIO).toBeLessThanOrEqual(2.1);
    expect(MODE_B_CHARGE_MS).toBeGreaterThanOrEqual(680);
    expect(MODE_B_CHARGE_MS).toBeLessThanOrEqual(780);
    expect(MODE_B_COUNTER_GAP).toBeGreaterThanOrEqual(320);
    expect(MODE_B_COUNTER_GAP).toBeLessThanOrEqual(380);
    expect(MODE_B_HITSTOP_MS).toBeGreaterThanOrEqual(65);
    expect(MODE_B_HITSTOP_MS).toBeLessThanOrEqual(80);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('模式B同屏開場'); // #25-A2 敵同屏可見，取代單側獨自開場
    expect(bs).toContain('cavalryChargeLayout(W,'); // 起跑貼邊跑道>=半舞台，含木橋不壓縮
    expect(bs).toContain('MODE_B_CHARGE_MS, 5, modeBChargeCamTo'); // #17 730ms+5拍馬蹄+75%跟隨
    expect(bs).toContain('settleModeBClose'); // 反擊留近中距不倒車
    expect(bs).toContain('strike_low'); // #14俯刺保留
  });

  it('clampCamera 16:9/20:9極端橫移+推鏡+震動四邊0黑邊', () => {
    for (const W of [1280, 1600]) { // 16:9 / 20:9 (H=720)
      for (const zoom of [1, 1.06, 1.13, 1.2]) {
        for (const camX of [-2000, 0, W / 2 - 410, W / 2, W / 2 + 410, W + 2000]) {
          for (const shake of [-8, 0, 8]) {
            const c = clampCamera(camX, zoom, W, 720, MODE_B_BG_RATIO, shake, shake / 2);
            expect(c.coversViewport).toBe(true);
            expect(Math.abs(c.offsetX)).toBeLessThanOrEqual(c.maxOffsetX + 1e-9);
            expect(Math.abs(c.offsetY)).toBeLessThanOrEqual(c.maxOffsetY + 1e-9);
            // 視口世界區間落在背景區間內
            const bgHalf = MODE_B_BG_RATIO * W / 2;
            const viewHalf = W / (2 * zoom);
            expect(c.cameraX - viewHalf).toBeGreaterThanOrEqual(W / 2 - bgHalf - 9);
            expect(c.cameraX + viewHalf).toBeLessThanOrEqual(W / 2 + bgHalf + 9);
          }
        }
      }
    }
    // 正常跟拍範圍不被clamp吃掉
    const c = clampCamera(1280 / 2 + 410, 1, 1280, 720);
    expect(c.offsetX).toBe(-410);
    expect(read('src/render/battleScene.ts')).toContain('clampCamera(panCamX');
  });

  it('距離>=2法術Pan跟隨（廢閃爆切鏡），>=3高仰角彈道+140ms', () => {
    expect(magicFlashTransition(2, true)).toBe(true);
    expect(magicFlashTransition(3, true)).toBe(true);
    expect(magicFlashTransition(1, true)).toBe(false); // 貼臉不閃爆
    expect(magicFlashTransition(2, false)).toBe(false); // 弓箭dip
    expect(MAGIC_FLASH.peakAlpha).toBe(0.32);
    const a3 = rangedArcParams(3);
    expect(a3.launchAngleDeg).toBeGreaterThanOrEqual(32);
    expect(a3.launchAngleDeg).toBeLessThanOrEqual(38);
    expect(a3.enterAngleDeg).toBeGreaterThanOrEqual(35);
    expect(a3.enterAngleDeg).toBeLessThanOrEqual(42);
    expect(a3.extraFlightMs).toBe(140);
    expect(rangedArcParams(2).highArc).toBe(false);
    expect(rangedArcParams(2).extraFlightMs).toBe(0);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('magicFlash');
    expect(bs).not.toContain('MAGIC_FLASH.peakAlpha'); // #26-A 廢閃爆切鏡，peakAlpha僅保留常數規格
    expect(bs).not.toContain('whipPan'); expect(bs).not.toContain('projectileEnter'); expect(bs).not.toContain('this.dualBg');
    expect(bs).toContain('panCamXAt(x0, x1, k, W)'); // 投射全程鏡頭跟隨
    expect(bs).toContain('panCameraTo(target.root.x, 420)'); // 天降魔法Pan至守方側
    expect(bs).toContain('transitionToTarget(actor, target, flashColor)');
    expect(bs).toContain('留在守方空戰場'); // 擊殺留白不瞬移
    expect(bs).not.toContain('await this.whipPan(this.sideOf(actor), actor, target);\n      applyAlpha();');
  });

  it('HP滾動終值精準=targetHpAfter且單調無逆增', () => {
    expect(HP_ROLL_MS.damage).toBeGreaterThanOrEqual(220);
    expect(HP_ROLL_MS.damage).toBeLessThanOrEqual(280);
    expect(HP_ROLL_MS.heal).toBeGreaterThanOrEqual(380);
    expect(HP_ROLL_MS.heal).toBeLessThanOrEqual(450);
    for (const [from, to] of [[30, 12], [30, 0], [4, 30], [24, 29]] as const) {
      let prev: number = from;
      for (let i = 0; i <= 20; i++) {
        const v = hpRollValue(from, to, i / 20);
        if (to < from) { expect(v).toBeLessThanOrEqual(prev); expect(v).toBeGreaterThanOrEqual(to); }
        else { expect(v).toBeGreaterThanOrEqual(prev); expect(v).toBeLessThanOrEqual(to); }
        prev = v;
      }
      expect(hpRollValue(from, to, 1)).toBe(to);
      expect(hpRollValue(from, to, 2)).toBe(to);
    }
    const main = read('src/main.ts');
    expect(main).toContain('rollHudHp(uid, from, shown, u.maxHp, kind)');
    expect(main).toContain("rollHudHp(target.uid, hpBefore, target.hp, target.maxHp, 'heal')");
    expect(main).toContain('damage-trail'); // 殘血條保留
  });

  it('步兵必殺蓄力戰氣200ms紫紅/青白', () => {
    expect(INFANTRY_SKILL_AURA.ms).toBe(200);
    expect(INFANTRY_SKILL_AURA.colors).toHaveLength(2);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('infantrySkillAura');
    expect(bs).toContain('INFANTRY_SKILL_AURA.ms');
  });
});
