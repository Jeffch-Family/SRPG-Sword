import { describe, it, expect } from 'vitest';
import { anchorFor, portraitStyle } from '../src/assets/portraits';
import { mapSpriteHeight, MAP_CAVALRY_H } from '../src/core/viewport';

// 2026-12-27 錄影驗收：新角資訊欄頭像比舊角大近一倍（源圖半身大圖＋舊角錨點值）
describe('stage105 Ch02 new-char portrait proportion', () => {
  it('ren/silas/tsukasa detail crop is wider than old cast (smaller head in panel)', () => {
    for (const c of ['ren', 'silas', 'tsukasa']) {
      expect(anchorFor(c).detailScale).toBeLessThan(0.75);
      expect(anchorFor(c).scale).toBeLessThan(1);
      // detail 裁窗高度 = 58/detailScale，須 >80% 源圖高
      const m = portraitStyle(c, 'detail').match(/inset\(([\d.]+)% ([\d.]+)% ([\d.]+)%/);
      expect(m).toBeTruthy();
      const boxH = 100 - Number(m![1]) - Number(m![3]);
      expect(boxH).toBeGreaterThan(80);
    }
  });
  it('anchors are per-character measured, not copied defaults', () => {
    expect(anchorFor('ren').x).not.toBe(0.5);
    expect(anchorFor('tsukasa').y).toBeGreaterThan(0.18);
  });
  it('cavalry boss is not double-scaled; thin new map sprites are taller', () => {
    expect(mapSpriteHeight('tsukasa', 'cavalier', true)).toBe(MAP_CAVALRY_H);
    expect(mapSpriteHeight('boss_garem', 'general', true)).toBeGreaterThan(100);
    expect(mapSpriteHeight('ren', 'cleric')).toBeGreaterThan(mapSpriteHeight('kai', 'lord'));
    expect(mapSpriteHeight('silas', 'archer')).toBeGreaterThan(mapSpriteHeight('kai', 'lord'));
  });
});
