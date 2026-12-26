import { describe, expect, it } from 'vitest';
import { splitDamage } from '../src/render/skillFx';

describe('裂空連斬三段傷害拆分', () => {
  it('總和恆等於結算傷害，末段最重；#26-A6小總傷合併段數禁0段', () => {
    for (const total of [1, 2, 3, 7, 10, 27, 99, 123]) {
      const parts = splitDamage(total, 3);
      expect(parts).toHaveLength(Math.min(3, total));
      expect(parts.every((p) => p > 0)).toBe(true);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
      expect(parts[parts.length - 1]).toBeGreaterThanOrEqual(parts[0]);
    }
  });
  it('零傷害回傳三個 0', () => {
    expect(splitDamage(0, 3)).toEqual([0, 0, 0]);
  });
});
