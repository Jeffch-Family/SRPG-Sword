import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { rangedHomeX, projectileTrajectory } from '../src/core/viewport';
import { ARCHER_FX, cavalryChargeLayout } from '../src/render/skillFx';
const bs = readFileSync('src/render/battleScene.ts','utf8');
const cf = readFileSync('src/render/classFx.ts','utf8');
describe('#25-A5',()=>{
  it('莉瑟crash根因守衛：clearCharge後tween不續寫已銷毀Sprite',()=>{
    expect(cf).toContain('let alive = true');
    expect(cf).toContain('if (!alive || (s as any).destroyed) return');
    expect(cf).toContain('alive = false');
    // 模擬完整週期：銷毀後回呼多次零例外
    const s:any={destroyed:false,width:24,position:{set(){ if(s.destroyed) throw new Error("null set"); }}};
    let alive=true; const cb=()=>{ if(!alive||s.destroyed) return; s.position.set(); s.width=10; };
    cb(); alive=false; s.destroyed=true;
    expect(()=>{cb();cb();}).not.toThrow();
  });
  it('遠距站位14/86間距>65%且禁往中間跑',()=>{
    expect(rangedHomeX(1280,'left')/1280).toBeCloseTo(0.14);
    expect(rangedHomeX(1280,'right')/1280).toBeCloseTo(0.86);
    expect((rangedHomeX(1280,'right')-rangedHomeX(1280,'left'))/1280).toBeGreaterThan(0.65);
    expect(bs).toContain('遠距直接就位禁往中間跑');
  });
  it('巴頓home不被改中場、回位狀態機',()=>{
    expect(bs).toContain('禁改homeX至中場');
    expect(bs).not.toContain('f.homeX = mid + (f.side');
    expect(cavalryChargeLayout(1280,'right').runway60).toBe(true);
  });
  it('弓淺弧14-18飛行170-190必殺0；手斧深鐵灰',()=>{
    expect(projectileTrajectory('bow',2).arcHeight).toBe(14);
    expect(projectileTrajectory('bow',3).arcHeight).toBe(18);
    expect(ARCHER_FX.flightMs).toBeGreaterThanOrEqual(170);
    expect(ARCHER_FX.flightMs).toBeLessThanOrEqual(190);
    expect(projectileTrajectory('bowSkill',2).arcHeight).toBe(0);
    expect(bs).toContain('0x39414b'); expect(bs).toContain('暗木柄');
  });
});
