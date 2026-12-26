import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { frameVisualScale, battleCanvasHeight, SPRITE_CANVAS_H } from '../src/core/viewport';

// 2026-12-26 量測（512x320 畫布 alpha bbox）：
// 澪 idle 185x312 / hurt 308x312 / dodge 357x312，alpha 23k/30k/44k
// 蒼真 idle 118x312 / hurt 162x312 / dodge 264x312，alpha 19k/20k/40k
// 楓 idle 115x270 / hurt 190x270 / dodge 268x270，alpha 13k/18k/32k
// 全幀 opaque 高被切圖拉齊，屈身 dodge 因此整體放大（頭部約 idle 1.39 倍）。
const OPAQUE: Record<string, Record<string, number>> = {
  mio: { idle: 312, dodge: 312 },
  kai: { idle: 312, dodge: 312 },
  nia: { idle: 270, dodge: 270 },
};
const displayOpaqueH = (charId: string, frame: string) =>
  battleCanvasHeight(charId, false) / SPRITE_CANVAS_H
  * frameVisualScale(charId, frame) * OPAQUE[charId][frame];

describe('閃避幀體量正規化（澪突然變大張）', () => {
  it('澪/蒼真/楓 dodge x0.72，其餘幀與角色不縮', () => {
    for (const id of ['mio', 'kai', 'nia']) {
      expect(frameVisualScale(id, 'dodge'), id).toBe(0.72);
      for (const f of ['idle', 'run1', 'run2', 'windup', 'strike', 'recovery', 'hurt'])
        // 例外：蒼真 windup 2026-12-26 長刃修正 x1.30 補償人物體量（見 viewport 註解）
        expect(frameVisualScale(id, f), `${id}/${f}`).toBe(id === 'kai' && f === 'windup' ? 1.30 : 1);
    }
    // 連帶檢查無膨脹：蕾娜/莉瑟 dodge 頭部與 idle 一致；巴頓騎兵閃避派發 idle
    for (const id of ['sister_mio', 'lise', 'barton'])
      for (const f of ['idle', 'hurt', 'dodge'])
        expect(frameVisualScale(id, f), `${id}/${f}`).toBe(1);
  });

  it('dodge 顯示 opaque 高約站姿 idle 的 72%（屈身跳躍，不再等高放大）', () => {
    for (const id of ['mio', 'kai', 'nia']) {
      const ratio = displayOpaqueH(id, 'dodge') / displayOpaqueH(id, 'idle');
      expect(ratio, id).toBeCloseTo(0.72, 5);
    }
    // 澪絕對值：idle 約266px → dodge 約192px
    expect(displayOpaqueH('mio', 'idle')).toBeGreaterThan(260);
    expect(displayOpaqueH('mio', 'dodge')).toBeGreaterThan(185);
    expect(displayOpaqueH('mio', 'dodge')).toBeLessThan(198);
  });

  it('setFrame 實際派發套用 frameVisualScale（非僅 helper）', () => {
    const src = readFileSync('src/render/battleScene.ts', 'utf8');
    expect(src).toContain("frameVisualScale(f.unit.charId, f.frames[name] ? name : 'idle')");
    expect(src).toContain('f.img.scale.set(s * this.signOf(f), s)');
  });
});
