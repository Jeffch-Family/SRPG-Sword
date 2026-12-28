import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('stage135b Step 0 Ch.05《斷罪的十字路》藍圖與基礎資料落盤檢查', () => {
  it('LEVEL_DESIGN_CH02_14.md §六含完整 26x18 ASCII 地形圖與 Ch.05 全部權威設定', () => {
    const lvl = read('docs/LEVEL_DESIGN_CH02_14.md');
    expect(lvl).toContain('## 六、Ch.05《斷罪的十字路》詳細配置藍圖');
    for (const token of [
      '26 × 18', 'cliff', 'supply_cart', 'kotone', 'marcus', 'makoto', 'onizuka', 'barto',
      'ogre_beast', 'evil_eye', 'harpy', 'angelic_robe', 'starsteel', 'zanbato', 'clear_song',
      'dawn_tuning_staff', 'ogre_smash', 'third_party_hate', 'ally_npc_escort',
    ]) {
      expect(lvl, token).toContain(token);
    }
    // 確認 18 列 ASCII 峽谷藍圖皆為精確 26 格寬
    const rows = [...lvl.matchAll(/^(?:0\d|1[0-7]) ([#.\^TCE]+)$/gm)].map((m) => m[1]);
    expect(rows).toHaveLength(18);
    for (const r of rows) expect(r.length).toBe(26);
    // 寶箱 C 座標 (2,2) 與 (23,2)
    expect(rows[2][2]).toBe('C');
    expect(rows[2][23]).toBe('C');
    // 脫出區 E 座標 (11..14, 16..17)
    for (const y of [16, 17]) {
      for (const x of [11, 12, 13, 14]) expect(rows[y][x]).toBe('E');
    }
  });

  it('CURRENT_TASK.md 與 SPEC_AUTHORITY_INDEX.md 已登記 Step 0 與 Wave 3A（W3-01～W3-04）', () => {
    const task = read('docs/CURRENT_TASK.md');
    for (const k of ['W3-01', 'W3-02', 'W3-03', 'W3-04', 'feat/muse-ch05-art', 'stage136', 'stage139']) {
      expect(task, k).toContain(k);
    }
    const idx = read('docs/SPEC_AUTHORITY_INDEX.md');
    expect(idx).toContain('Ch.06–14');
    expect(idx).toContain('Ch.05 詳細藍圖');
  });

  it('Step 0 基礎資料入庫：cliff（不動 wall）、angelic_robe／starsteel、supply_cart 等 5 種擴充職業', () => {
    const data = loadGameData();
    const cliff = data.terrains.get('cliff');
    expect(cliff).toBeDefined();
    expect(cliff!.moveCost).toEqual({ foot: 99, mounted: 99, flying: 1, armored: 99, stealth: 99 });
    expect(data.terrains.get('wall')!.moveCost.flying).toBe(99);

    const robe = data.items.get('angelic_robe');
    expect(robe).toBeDefined();
    expect(robe!.price).toBe(0);
    expect((robe as { statBoost?: { hp?: number } }).statBoost?.hp).toBe(5);

    const starsteel = data.items.get('starsteel');
    expect(starsteel).toBeDefined();
    expect(starsteel!.effect).toBe('forge_material');

    const cart = data.classes.get('supply_cart');
    expect(cart).toBeDefined();
    expect(cart!.movType).toBe('mounted');
    expect(cart!.baseMov).toBe(2);
    expect(cart!.traits).toEqual([]);
    expect(cart!.usableWeapons).toEqual([]);

    for (const cid of ['singer', 'pegasus_knight', 'berserker', 'monster_giant']) {
      expect(data.classes.has(cid), cid).toBe(true);
    }
  });
});
