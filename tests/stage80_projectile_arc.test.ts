import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { projectileTrajectory, projectilePoint } from '../src/core/viewport';
import { ARCHER_FX, archerArc } from '../src/render/skillFx';

describe('#25-A3 弓高速平射（普攻微弧/必殺弧0，斧魔法解耦維持拋物線）', () => {
  it('弓普攻 arcHeight 4~8px 微弧平射、必殺弧0，魔法近直線不變', () => {
    for (const d of [2, 3, 4]) {
      const bow = projectileTrajectory('bow', d);
      expect(bow.arcHeight).toBeGreaterThanOrEqual(12);
      expect(bow.arcHeight).toBeLessThanOrEqual(18);
      expect(bow.risePx).toBe(bow.arcHeight);
      expect(projectileTrajectory('bowSkill', d).arcHeight).toBe(0);
      expect(projectileTrajectory('bowSkill', d).risePx).toBe(0);
    }
    expect(projectileTrajectory('bow', 2).arcHeight).toBe(14);
    expect(projectileTrajectory('bow', 3).arcHeight).toBe(18);
    expect(projectileTrajectory('magic', 2).arcHeight).toBe(12);
    expect(projectileTrajectory('magic', 3).arcHeight).toBe(18);
  });

  it('解耦：飛投槍/手斧拋物線與旋轉、月牙小弧皆維持舊值', () => {
    expect(projectileTrajectory('lance', 2).arcHeight).toBe(82);
    expect(projectileTrajectory('lance', 3).arcHeight).toBe(120);
    expect(projectileTrajectory('lance', 2).spinTurns).toBe(0);
    expect(projectileTrajectory('axe', 2).arcHeight).toBe(70);
    expect(projectileTrajectory('axe', 3).arcHeight).toBe(105);
    expect(projectileTrajectory('axe', 2).spinTurns).toBe(2.5);
    expect(projectileTrajectory('crescent', 2).arcHeight).toBe(36);
  });

  it('平射取點：峰高僅微弧、發射/落點近水平；必殺弧0全程直線', () => {
    const h = projectileTrajectory('bow', 2).arcHeight;
    const p0 = projectilePoint(0, 450, 700, 450, 0, h);
    const pm = projectilePoint(0, 450, 700, 450, 0.5, h);
    const p1 = projectilePoint(0, 450, 700, 450, 1, h);
    expect(pm.y).toBe(450 - h);
    expect(Math.abs(p0.angle)).toBeLessThan(0.08); // #25-A4弧12近水平
    expect(Math.abs(p1.angle)).toBeLessThan(0.08);
    const s0 = projectilePoint(0, 450, 700, 450, 0, projectileTrajectory('bowSkill', 3).arcHeight);
    const sm = projectilePoint(0, 450, 700, 450, 0.5, 0);
    expect(s0.angle).toBe(0); expect(sm.y).toBe(450);
    expect(archerArc(3).steep).toBe(false);
    expect(archerArc(3).extraFlightMs).toBe(0);
  });

  it('ARCHER_FX：普攻飛行140~180ms/段、必殺100~120ms/段、頓幀50~60、銀白/金紅配色', () => {
    for (const ms of [ARCHER_FX.flightMs, ARCHER_FX.exitMs, ARCHER_FX.enterMs]) {
      expect(ms).toBeGreaterThanOrEqual(140); expect(ms).toBeLessThanOrEqual(180);
    }
    for (const ms of [ARCHER_FX.skillFlightMs, ARCHER_FX.skillExitMs, ARCHER_FX.skillEnterMs]) {
      expect(ms).toBeGreaterThanOrEqual(100); expect(ms).toBeLessThanOrEqual(120);
    }
    for (const ms of Object.values(ARCHER_FX.hitstopMs)) {
      expect(ms).toBeGreaterThanOrEqual(50); expect(ms).toBeLessThanOrEqual(60);
    }
    expect(ARCHER_FX.trailColor).toBe(0xe8f1ff); // 銀白光軌
    expect(ARCHER_FX.skillBeamColor).toBe(0xffc23c); // 金
    expect(ARCHER_FX.skillBeamCoreColor).toBe(0xff4a2a); // 紅芯
    expect(ARCHER_FX.skillDoubleRing).toBe(true);
    expect(ARCHER_FX.sonicRingsAt.length).toBeGreaterThanOrEqual(1); // 破空氣環
  });

  it('battleScene 實際派發（普攻全程Pan跟隨/必殺弧0），弓不吃高仰額外時間、斧魔法路徑不變', () => {
    const src = readFileSync('src/render/battleScene.ts', 'utf8');
    expect(src).toContain("projectileTrajectory(kind, this.battleDist)");
    expect(src).toContain("projectileTrajectory('bowSkill', this.battleDist)");
    expect(src).toContain("projectileTrajectory('magic', this.battleDist)");
    expect(src).toContain('ARCHER_FX.flightMs');
    expect(src).not.toContain('ARCHER_FX.skillEnterMs'); // #26-A 廢入畫段，必殺全程飛行
    expect(src).not.toContain('projectileEnter');
    expect(src).toContain('panFlightMs(ARCHER_FX.skillFlightMs, x1 - x0, 5.0)'); // 必殺全景飛行時長
    expect(src).toContain('panCamXAt(x0, x1, t, W)'); // 必殺鏡頭跟隨
    expect(src).toContain('panCamXAt(x0, x1, k, W)'); // 普攻投射鏡頭跟隨
    expect(src).toContain('const x1 = ev.hit ? target.root.x - actor.facing * 14 : target.root.x + actor.facing * 150;'); // MISS掠過
    expect(src).toContain('bowSonicRing'); // 破空氣環/必殺雙環
    expect(src).toContain('ARCHER_FX.skillBeamColor'); // 金紅光束
    expect(src).toContain('g.rotation = from.facing * pt.angle'); // 普攻投射跟切線（參數from）
    expect(src).toContain('arrow.rotation = actor.facing * pt.angle');
    expect(src).not.toContain('420 + arcA.extraFlightMs'); // 舊必殺放慢拋射已廢
    expect(src).not.toContain('0x9fe8ff'); // 舊青色弓拖尾已廢，改銀白
    // 精緻箭矢：羽翼/綁線/鋼箭頭切面
    expect(src).toContain('精緻箭矢');
    expect(src).toContain('0xf6efdd');
    expect(src).toContain('this.projectileGraphics(ARCHER_FX.skillBeamColor, true)'); // 必殺箭共用圖形
    const ws = readFileSync('docs/WEAPON_STYLE.md', 'utf8');
    expect(ws).toContain('高速平射');
    expect(ws).toContain('金紅光束');
    expect(ws).not.toContain('斜上拋射大弧');
  });
});
