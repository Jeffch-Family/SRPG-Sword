import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('stage114 全 15 章過場 CG 清冊與 Ch.03 血色礦坑詳細關卡藍圖', () => {
  it('docs/MAP_BG_SPEC.md §8 覆蓋 Ch.00～Ch.14 全部 15 章過場 CG 與三結局背景', () => {
    const doc = read('docs/MAP_BG_SPEC.md');
    expect(doc).toContain('## 8. 全 15 章過場背景 CG 清冊');
    for (let i = 0; i <= 14; i++) {
      const tag = `Ch.${String(i).padStart(2, '0')}`;
      expect(doc, tag).toContain(tag);
    }
    for (const key of ['ch00ClassroomSunset', 'ch02MarchSmoke', 'ch02BurningVillage', 'ch03MineEntrance', 'ch03MineInterior', 'ch03RidgeValhart', 'ch14FurnaceCore', 'ch14EndingDawn', 'ch14EndingHome']) {
      expect(doc, key).toContain(`\`${key}\``);
    }
  });

  it('docs/LEVEL_DESIGN_CH02_14.md §四 具備 Ch.03 24x16 藍圖、角色/武器 ID 與礦工倒數規格', () => {
    const lvl = read('docs/LEVEL_DESIGN_CH02_14.md');
    expect(lvl).toContain('## 四、Ch.03《血色礦坑與舊土之怒》詳細配置藍圖');
    for (const token of ['24 × 16', 'riku', 'suzu', 'elena', 'viktor', 'spiked_iron_whip', 'iron_whip', 'armor_slayer', 'flame_gem', 'FLAG_RIVAL3_CH03_SAVE_MINERS', 'Turn 6', 'Turn 9', 'Turn 12', 'Turn 15', 'map_underground']) {
      expect(lvl, token).toContain(token);
    }
    // 確認 16 列 ASCII 礦坑藍圖皆為 24 格寬
    const rows = [...lvl.matchAll(/^y=\d{2}: ([a-z]+)$/gm)].map((m) => m[1]);
    expect(rows).toHaveLength(16);
    for (const r of rows) expect(r.length).toBe(24);
  });

  it('docs/SPEC_AUTHORITY_INDEX.md 已登記 Ch.03 藍圖與 15 章 CG 清冊', () => {
    const idx = read('docs/SPEC_AUTHORITY_INDEX.md');
    expect(idx).toContain('MAP_BG_SPEC.md` §8');
    expect(idx).toContain('Ch.04–14');
  });
});
