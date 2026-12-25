import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { projectileTrajectory, projectilePoint } from '../src/core/viewport';

describe('投射軌跡分工（弓拋射/魔法近直線/槍斧拋物線）', () => {
  it('弓距2大弧斜上拋射、距3更高，魔法近直線', () => {
    expect(projectileTrajectory('bow', 2).arcHeight).toBe(115);
    expect(projectileTrajectory('bow', 2).risePx).toBe(105);
    expect(projectileTrajectory('bow', 3).arcHeight).toBeGreaterThan(115);
    expect(projectileTrajectory('magic', 2).arcHeight).toBeLessThanOrEqual(18);
    expect(projectileTrajectory('magic', 3).arcHeight).toBeLessThan(projectileTrajectory('bow', 3).arcHeight / 4);
  });

  it('飛投槍拋物線不旋轉、手斧拋物線+旋轉2.5圈', () => {
    expect(projectileTrajectory('lance', 2).arcHeight).toBe(82);
    expect(projectileTrajectory('lance', 2).spinTurns).toBe(0);
    expect(projectileTrajectory('axe', 2).arcHeight).toBe(70);
    expect(projectileTrajectory('axe', 2).spinTurns).toBe(2.5);
    expect(projectileTrajectory('crescent', 2).arcHeight).toBe(36);
  });

  it('拋物線取點：起點斜上、峰頂高於兩端、落點斜下，角度跟切線', () => {
    const h = projectileTrajectory('bow', 2).arcHeight;
    const p0 = projectilePoint(0, 450, 700, 450, 0, h);
    const pm = projectilePoint(0, 450, 700, 450, 0.5, h);
    const p1 = projectilePoint(0, 450, 700, 450, 1, h);
    expect(p0.y).toBe(450); expect(p1.y).toBe(450);
    expect(pm.y).toBe(450 - h); // 峰頂高115px，非舊平射26px
    expect(p0.angle).toBeLessThan(-0.45); // 發射斜上約-33°
    expect(pm.angle).toBeCloseTo(0, 5);
    expect(p1.angle).toBeGreaterThan(0.45); // 落點斜下
    // 反向（敵方左射右/我方右射左）切線角對稱
    const r0 = projectilePoint(700, 450, 0, 450, 0, h);
    expect(r0.angle).toBeCloseTo(p0.angle, 5);
  });

  it('魔法小弧峰高遠小於弓', () => {
    const pm = projectilePoint(0, 450, 700, 450, 0.5, projectileTrajectory('magic', 2).arcHeight);
    expect(450 - pm.y).toBe(12);
  });

  it('battleScene 三路徑實際派發軌跡（普攻/入畫/必殺箭），舊平射已廢', () => {
    const src = readFileSync('src/render/battleScene.ts', 'utf8');
    expect(src).toContain("projectileTrajectory(kind, this.battleDist)");
    expect(src).toContain("projectileTrajectory('bow', this.battleDist)");
    expect(src).toContain("projectileTrajectory('magic', this.battleDist)");
    expect(src).toContain('g.rotation = actor.facing * pt.angle');
    expect(src).toContain('arrow.rotation = actor.facing * pt.angle');
    expect(src).not.toContain('y1 - 8');
    expect(src).not.toContain('isBow ? 26');
    // 精緻箭矢：羽翼/綁線/鋼箭頭切面
    expect(src).toContain('精緻箭矢');
    expect(src).toContain('0xc63b3b'); // 紅羽
    expect(src).toContain('this.projectileGraphics(color, true)'); // 必殺箭共用
  });
});
