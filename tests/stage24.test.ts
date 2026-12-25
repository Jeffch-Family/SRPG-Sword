import { describe, expect, it } from 'vitest';
import { battleHomeX, groundYForTerrain } from '../src/core/viewport';

describe('stage2.5 錄影驗收修復', () => {
  it('橋面站位收窄且雙方同Y在橋板中線', () => {
    expect(battleHomeX(1680, 'left', 'bridge')).toBe(560); // #13 橋站距280
    expect(battleHomeX(1680, 'right', 'bridge')).toBe(1120);
    expect(battleHomeX(1680, 'left')).toBe(475); // #13 非橋站距365
    expect(groundYForTerrain('bridge')).toBe(492); // #23-A-Polish 上抬12%至甲板中央68.3%高
    expect(groundYForTerrain('bridge')).toBeLessThan(groundYForTerrain('plain'));
  });
});
