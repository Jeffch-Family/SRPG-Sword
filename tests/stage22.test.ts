import { describe, expect, it } from 'vitest';
import { battleHomeX, groundYForTerrain, logicalWidthForViewport, meleeStopDistance, SETTLEMENT_ORDER } from '../src/core/viewport';

describe('stage2.2 fullscreen viewport', () => {
  it('16:9 / 20:9 / 21:9 logical widths', () => {
    expect(logicalWidthForViewport(1920, 1080)).toBe(1280);
    expect(logicalWidthForViewport(2400, 1080)).toBe(1600);
    expect(logicalWidthForViewport(2520, 1080)).toBe(1680);
    expect(logicalWidthForViewport(3440, 1440)).toBe(1680);
    expect(logicalWidthForViewport(1024, 768)).toBe(1280);
  });
  it('battle positions stay in center safe area on ultrawide', () => {
    expect(battleHomeX(1680, 'left')).toBe(475); // #13 站距365
    expect(battleHomeX(1680, 'right')).toBe(1205);
  });
  it('bridge ground is above river/plain ground', () => {
    expect(groundYForTerrain('bridge')).toBeLessThan(groundYForTerrain('plain'));
  });
  it('melee stop distance prevents overlap, mounted farther', () => {
    expect(meleeStopDistance({ weaponType: 'sword' })).toBeGreaterThanOrEqual(72); // #03 接觸距離
    expect(meleeStopDistance({ weaponType: 'sword' })).toBeLessThanOrEqual(110); // #13 步兵放大
    expect(meleeStopDistance({ actorMounted: true, weaponType: 'lance' }))
      .toBeGreaterThan(meleeStopDistance({ weaponType: 'sword' }));
    expect(meleeStopDistance({ actorMounted: true, targetMounted: true }))
      .toBeGreaterThan(meleeStopDistance({ actorMounted: true }));
  });
  it('settlement order exp/levelup before map/gold', () => {
    expect([...SETTLEMENT_ORDER]).toEqual(['exp', 'levelup', 'return-map', 'gold']);
  });
});
