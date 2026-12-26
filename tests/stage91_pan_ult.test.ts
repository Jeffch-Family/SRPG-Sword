import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { battlePresentation, shouldPanPresentation, shouldDualBackground, dualBgVisible, PAN_BG_WIDTH_RATIO } from '../src/core/advanced';
import {
  PAN_WORLD_RATIO, panWorldWidth, panHomeX, clampPanCamX, panCamXAt, panCamXForFocus,
  panScreenX, panViewportRange, panFlightMs, projectileTrajectory,
} from '../src/core/viewport';
import { detectUltTier, ultSequence, runCycleFrames } from '../src/assets/spriteManifest';
import { HERO_ANIM } from '../src/assets/heroAnim';

const data = loadGameData();
const w = (id: string) => data.weapons.get(id)!;
const read = (p: string) => readFileSync(p, 'utf8');
const bs = read('src/render/battleScene.ts');

describe('#26-A 遠程全景Pan + tier/ult自動偵測 + 騎兵run1-4', () => {
  it('Pan世界2W、站位世界座標14%/86%、背景2W', () => {
    for (const W of [1280, 1600, 1680]) {
      expect(PAN_WORLD_RATIO).toBe(2);
      expect(panWorldWidth(W)).toBe(2 * W);
      expect(panHomeX(W, 'left')).toBeCloseTo(2 * W * 0.14);
      expect(panHomeX(W, 'right')).toBeCloseTo(2 * W * 0.86);
      expect(panHomeX(W, 'right') - panHomeX(W, 'left')).toBeCloseTo(1.44 * W);
    }
    expect(PAN_BG_WIDTH_RATIO).toBe(2.0);
    expect(bs).toContain("bgR.label = 'bg-mirror'"); // 同圖鏡像拼接無縫
    expect(bs).toContain('bgR.scale.x *= -1');
    expect(bs).toContain('panHomeX(W, side)');
  });

  it('Pan邊界clamp：任一camX視口⊆[0,2W]零黑邊，站位畫面位置28%/72%', () => {
    for (const W of [1280, 1600, 1680]) {
      for (const cam of [-9999, 0, W / 2, W, 1.5 * W, 2 * W, 99999]) {
        const r = panViewportRange(cam, W);
        expect(r.covers).toBe(true);
        expect(r.left).toBeGreaterThanOrEqual(0);
        expect(r.right).toBeLessThanOrEqual(2 * W);
        expect(clampPanCamX(cam, W)).toBeGreaterThanOrEqual(W / 2);
        expect(clampPanCamX(cam, W)).toBeLessThanOrEqual(1.5 * W);
      }
      // 開場停攻擊方側：左攻 cam=W/2 左站位畫面28%、右守在畫面外但alpha=1；右攻鏡像
      expect(panCamXForFocus(panHomeX(W, 'left'), W)).toBe(W / 2);
      expect(panCamXForFocus(panHomeX(W, 'right'), W)).toBe(1.5 * W);
      expect(panScreenX(panHomeX(W, 'left'), W / 2, W) / W).toBeCloseTo(0.28);
      expect(panScreenX(panHomeX(W, 'right'), 1.5 * W, W) / W).toBeCloseTo(0.72);
    }
  });

  it('投射跟隨+反擊回拉：panCamXAt單調、端點clamp、投射物全程畫面內', () => {
    const W = 1280;
    const L = panHomeX(W, 'left'), R = panHomeX(W, 'right');
    let prev = -Infinity;
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const cam = panCamXAt(L, R, t, W);
      expect(cam).toBeGreaterThanOrEqual(prev); // 正向單調Pan
      prev = cam;
      const projX = L + (R - L) * t;
      const sx = panScreenX(projX, cam, W);
      expect(sx).toBeGreaterThan(0); expect(sx).toBeLessThan(W); // 投射物全程可見
      expect(panViewportRange(cam, W).covers).toBe(true);
    }
    expect(panCamXAt(L, R, 0, W)).toBe(W / 2);
    expect(panCamXAt(L, R, 1, W)).toBe(1.5 * W);
    expect(panCamXAt(L, R, 0.5, W)).toBeCloseTo(W); // 中點鏡頭置中
    // 反擊回拉：from/to互換即對稱回拉，端點互換、單調遞減
    prev = Infinity;
    for (let i = 0; i <= 20; i++) {
      const cam = panCamXAt(R, L, i / 20, W);
      expect(cam).toBeLessThanOrEqual(prev);
      prev = cam;
      expect(panViewportRange(cam, W).covers).toBe(true);
    }
    expect(panCamXAt(R, L, 0, W)).toBe(1.5 * W);
    expect(panCamXAt(R, L, 1, W)).toBe(W / 2);
    // 超界t亦clamp
    expect(panCamXAt(L, R, -1, W)).toBe(W / 2);
    expect(panCamXAt(L, R, 2, W)).toBe(1.5 * W);
  });

  it('莉瑟2格炎之書 vs 飛投槍反擊、楓 vs 手斧反擊：皆ranged-pan零例外', () => {
    // 莉瑟炎之書(fire_tome)2格攻擊 → Pan；敵飛投槍(javelin)2格反擊 → 同Pan回拉
    expect(battlePresentation(2, w('fire_tome'))).toBe('ranged-pan');
    expect(battlePresentation(2, w('javelin'))).toBe('ranged-pan');
    // 楓弓2格 → Pan；手斧(hand_axe)2格反擊 → Pan
    expect(battlePresentation(2, w('iron_bow'))).toBe('ranged-pan');
    expect(battlePresentation(2, w('hand_axe'))).toBe('ranged-pan');
    expect(battlePresentation(3, w('fire_tome'))).toBe('ranged-pan');
    expect(battlePresentation(1, w('fire_tome'))).toBe('magic-close'); // 貼臉不Pan
    expect(shouldPanPresentation(2)).toBe(true);
    expect(shouldPanPresentation(2, true)).toBe(false); // 治療forceSingle
    expect(shouldPanPresentation(1)).toBe(false);
    expect(shouldDualBackground(2, 'plain', 'forest')).toBe(false); // dualBg已廢
    expect(dualBgVisible('attacker', 'defender')).toBe(true); // 雙方全程alpha=1
    expect(dualBgVisible('defender', 'attacker')).toBe(true);
    // 軌跡保留：魔法近直線小弧、飛投槍拋物線、手斧拋物線+旋轉、弓淺弧
    expect(projectileTrajectory('magic', 2).arcHeight).toBeLessThanOrEqual(18);
    expect(projectileTrajectory('lance', 2).arcHeight).toBeGreaterThan(50);
    expect(projectileTrajectory('axe', 2).spinTurns).toBeGreaterThan(0);
    expect(projectileTrajectory('bow', 2).arcHeight).toBeLessThanOrEqual(18);
  });

  it('battleScene廢dualBg/whipPan隱藏人：無切鏡、無alpha=0藏人、投射全程+跟隨', () => {
    expect(bs).not.toContain('whipPan');
    expect(bs).not.toContain('projectileEnter');
    expect(bs).not.toContain('this.dualBg');
    expect(bs).not.toContain('d.root.alpha = 0'); // 僅陣亡消散可alpha=0
    expect(bs).not.toContain('hide.root.alpha = 0');
    expect(bs).toContain('shouldPanPresentation(this.battleDist');
    expect(bs).toContain('panCamXAt(x0, x1, k, W)'); // projectile鏡頭跟隨
    expect(bs).toContain('bowDrawTremble'); // 弓拉弦保留
    expect(bs).toContain("thrown === 'axe'"); // 手斧旋轉保留
    expect(bs).toContain('flameTrail'); // 魔法火焰軌跡保留
    expect(bs).toContain('actor.root.alpha = 1; target.root.alpha = 1');
  });

  it('Pan飛行時長：全景拉長可跟隨、短程維持原規格', () => {
    expect(panFlightMs(180, 1843, 4.2)).toBeGreaterThan(400); // 弓全景
    expect(panFlightMs(460, 1843, 3.4)).toBeGreaterThan(500); // 魔法/手斧全景
    expect(panFlightMs(460, 300, 3.4)).toBe(460); // 短程不變
    expect(panFlightMs(110, 100, 5.0)).toBe(110);
  });

  it('ult自動偵測：5/4=S、3/2=A、0/1=none降級，序列只播存在幀', () => {
    const all = ['ult_pose', 'ult_windup', 'ult_strike1', 'ult_strike2', 'ult_finish'];
    expect(detectUltTier(new Set(all))).toBe('S');
    expect(detectUltTier(new Set(all.slice(0, 4)))).toBe('S');
    expect(detectUltTier(new Set(all.slice(0, 3)))).toBe('A');
    expect(detectUltTier(new Set(['ult_strike1', 'ult_finish']))).toBe('A');
    expect(detectUltTier(new Set(['ult_pose']))).toBe('none');
    expect(detectUltTier(new Set(['idle', 'run1', 'strike']))).toBe('none'); // 現有角色無ult幀
    expect(ultSequence(new Set(all))).toEqual(all);
    expect(ultSequence(new Set(['ult_finish', 'ult_pose']))).toEqual(['ult_pose', 'ult_finish']);
    expect(ultSequence(new Set(['idle']))).toEqual([]);
    // 派發接線：import主線純函數、ultActive期間換幀、結束關閉
    expect(bs).toContain("from '../assets/spriteManifest'");
    expect(bs).toContain('detectUltTier(available)');
    expect(bs).toContain('ultSequence(available)');
    expect(bs).toContain("'ult_windup'");
    expect(bs).toContain("'ult_strike1'");
    expect(bs).toContain("'ult_finish'");
    expect(bs).toContain('actor.ultActive = false');
    const anim = read('src/assets/anim.ts');
    for (const f of ['run3', 'run4', 'ult_pose', 'ult_windup', 'ult_strike1', 'ult_strike2', 'ult_finish'])
      expect(anim).toContain(`'${f}'`);
  });

  it('騎兵run1-4：巴頓具run3/run4播4幀、僅2幀相容', () => {
    expect(HERO_ANIM.barton.run3).toMatch(/^data:image\/webp;base64,/);
    expect(HERO_ANIM.barton.run4).toMatch(/^data:image\/webp;base64,/);
    expect(HERO_ANIM.barton.run3!.length).toBeGreaterThan(10000);
    expect(HERO_ANIM.barton.run4!.length).toBeGreaterThan(10000);
    expect(runCycleFrames(new Set(Object.keys(HERO_ANIM.barton)))).toEqual(['run1', 'run2', 'run3', 'run4']);
    expect(runCycleFrames(new Set(['run1', 'run2']))).toEqual(['run1', 'run2']);
    expect(runCycleFrames(new Set(['run1', 'run2', 'run3']))).toEqual(['run1', 'run2']); // 缺run4降級2幀
    expect(bs).toContain('runCycleFrames(new Set(Object.keys(f.frames)))');
    expect(bs).toContain('runCycleFrames(new Set(Object.keys(actor.frames)))');
  });
});
