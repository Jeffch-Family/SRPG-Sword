import { describe, it, expect } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { movementRange, moveCostOf, keyOf } from '../src/core/grid';
import { createGame, pathCost } from '../src/core/state';
import { terrainInfoText } from '../src/core/viewport';
import type { ChapterDef } from '../src/core/types';

function railCorridorChapter(base: ChapterDef): ChapterDef {
  return {
    ...base,
    id: 'test_rail_corridor',
    map: {
      width: 12,
      height: 1,
      terrain: ['rrrrrrrrrrrr'],
      legend: { r: 'rail' },
    },
    playerDeploy: [],
    enemies: [],
    events: [],
  };
}

describe('stage119 W1-03：rail 礦車軌道地形定義、移動消耗與地形資訊欄顯示', () => {
  it('data/terrain.json 載入 rail（礦車軌道），步兵／重甲／潛行耗 0.5、騎兵／飛行耗 1', () => {
    const data = loadGameData('chapter01');
    const rail = data.terrains.get('rail')!;
    expect(rail).toBeDefined();
    expect(rail.name).toBe('礦車軌道');
    expect(rail.moveCost.foot).toBe(0.5);
    expect(rail.moveCost.armored).toBe(0.5);
    expect(rail.moveCost.stealth).toBe(0.5);
    expect(rail.moveCost.mounted).toBe(1);
    expect(rail.moveCost.flying).toBe(1);
    expect(rail.avoidBonus).toBe(0);
    expect(rail.defBonus).toBe(0);
    expect(rail.healPercent).toBe(0);
  });

  it('movementRange 與 pathCost 在礦車軌道上正確套用 0.5 移動消耗（步兵與重甲移動格數翻倍）', () => {
    const data = loadGameData('chapter01');
    const state = createGame(data, 1);
    const ch = railCorridorChapter(data.chapter);

    // 步兵（kai, mov=5）沿軌道最多可走 10 格（10 * 0.5 = 5）
    const foot = { ...state.units.find((u) => u.charId === 'kai')!, x: 0, y: 0, mov: 5 };
    expect(moveCostOf(data, ch, foot, 1, 0)).toBe(0.5);
    const footRange = movementRange(data, ch, [foot], foot);
    expect(footRange.has(keyOf(10, 0))).toBe(true);
    expect(footRange.has(keyOf(11, 0))).toBe(false);
    expect(pathCost(data, ch, foot, footRange.get(keyOf(10, 0))!.path)).toBe(5);

    // 重甲（knight, mov=4）沿軌道最多可走 8 格（8 * 0.5 = 4）
    const armored = { ...foot, uid: 'armored_test', classId: 'knight', mov: 4 };
    const armRange = movementRange(data, ch, [armored], armored);
    expect(armRange.has(keyOf(8, 0))).toBe(true);
    expect(armRange.has(keyOf(9, 0))).toBe(false);
    expect(pathCost(data, ch, armored, armRange.get(keyOf(8, 0))!.path)).toBe(4);

    // 騎兵（barton, mov=7）沿軌道維持每格消耗 1，最多 7 格
    const mounted = { ...state.units.find((u) => u.charId === 'barton')!, x: 0, y: 0, mov: 7 };
    expect(moveCostOf(data, ch, mounted, 1, 0)).toBe(1);
    const mountRange = movementRange(data, ch, [mounted], mounted);
    expect(mountRange.has(keyOf(7, 0))).toBe(true);
    expect(mountRange.has(keyOf(8, 0))).toBe(false);
  });

  it('terrainInfoText 正確顯示礦車軌道移動提示且不影響既有地形格式', () => {
    const data = loadGameData('chapter01');
    const railText = terrainInfoText(data.terrains.get('rail')!);
    expect(railText).toContain('礦車軌道');
    expect(railText).toContain('物防 +0');
    expect(railText).toContain('迴避 +0');
    expect(railText).toContain('步／重甲移動耗減半');

    // 既有地形無 moveHint，輸出不變
    expect(terrainInfoText(data.terrains.get('plain')!)).toBe('平地｜物防 +0｜迴避 +0');
    expect(terrainInfoText(data.terrains.get('fire')!)).toContain('灼傷 -3 HP/回合');
  });
});
