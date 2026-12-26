import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node，vitest 執行期可用
import { readFileSync } from 'node:fs';
import { ARCHER_FX } from '../src/render/skillFx';
describe('封板補丁 弓拉弦/騎兵煞車', () => {
  it('拉弦抖動120ms+後座參數', () => {
    expect(ARCHER_FX.drawTrembleMs).toBe(120);
    expect(ARCHER_FX.recoilPx).toBeGreaterThan(0);
  });
  it('battleScene 接線抖動聚光後座與騎兵100ms頓幀錐形波', () => {
    const s = readFileSync('src/render/battleScene.ts', 'utf8');
    expect(s).toContain('bowDrawTremble');
    expect(s).toContain('bowRecoil');
    expect(s).toContain('actor.mounted ? 100');
    expect(s).toContain('煞車土煙');
  });
});
