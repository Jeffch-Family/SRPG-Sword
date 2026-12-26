import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { groundYForTerrain, groundYsForTerrain, isPanoramaBg } from '../src/core/viewport';
const read = (p: string) => readFileSync(p, 'utf8');
describe('#26-A3 木橋全景+groundY統一', () => {
  it('橋/河共用標準groundY無特例', () => {
    expect(groundYsForTerrain('bridge')).toEqual(groundYsForTerrain('plain'));
    expect(groundYsForTerrain('river')).toEqual({ leftGroundY: 648, rightGroundY: 656 });
    expect(groundYForTerrain('bridge')).toBe(652);
    expect(read('src/core/viewport.ts')).not.toContain('542');
  });
  it('原生全景偵測與Pan不鏡像', () => {
    expect(isPanoramaBg(2560 / 720)).toBe(true);
    expect(isPanoramaBg(1280 / 720)).toBe(false);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('this.panMode && pano');
    expect(bs).toContain('this.panMode && !pano');
    expect(read('src/assets/backgrounds.ts')).toContain('assets/bg/bg_bridge_battle.webp');
    expect(read('scripts/extract-assets.mjs')).toContain('bgBridge.ts');
  });
});
