import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { createGame, makeUnit } from '../src/core/state';
import {
  LEVEL_CAP,
  AUTO_PROMOTION_LEVELS,
  gainExp,
  forceLevelUp,
  effectiveStatCaps,
  clampUnitStatsToCaps,
  promotionUnlocksForUnit,
  syncUnitPromotionUnlocks,
} from '../src/core/growth';
import { Rng } from '../src/core/rng';

describe('Stage 127 (W2-01): Lv.40 上限＋Lv.5/12/22/32 自動五階轉職與 statCaps 夾限', () => {
  it('LEVEL_CAP = 40 且 AUTO_PROMOTION_LEVELS = [5, 12, 22, 32]，滿級後不再獲得經驗或升級', () => {
    expect(LEVEL_CAP).toBe(40);
    expect([...AUTO_PROMOTION_LEVELS]).toEqual([5, 12, 22, 32]);

    const data = loadGameData();
    setChapter(data, 'chapter01');
    const st = createGame(data, 1);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const caps = data.classes.get(kai.classId)?.statCaps;
    kai.level = 39;
    kai.exp = 50;

    const ups = gainExp(kai, 180, new Rng(10), caps);
    expect(ups.length).toBe(1);
    expect(kai.level).toBe(40);
    expect(kai.exp).toBe(0);

    const more = gainExp(kai, 200, new Rng(10), caps);
    expect(more).toEqual([]);
    expect(kai.level).toBe(40);
    expect(kai.exp).toBe(0);

    const forced = forceLevelUp(kai, new Rng(10), caps);
    expect(forced.level).toBe(40);
    expect(forced.gains).toEqual({});
  });

  it('物理與魔法單位於 Lv.5/12/22/32 觸發自動五階轉職紅利（T2→T5）與 Wlv 加成', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const st = createGame(data, 2);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const caps = data.classes.get(kai.classId)?.statCaps;
    // 清零成長率以精準檢驗純轉職保底紅利
    for (const k of Object.keys(kai.growthRates)) kai.growthRates[k] = 0;
    kai.wlvGrowth = 0;
    kai.level = 4;

    const r5 = forceLevelUp(kai, new Rng(1), caps);
    expect(r5.promoted?.tier).toBe(2);
    expect(r5.promoted?.bonuses).toEqual({ hp: 2, str: 1 });
    expect(r5.promoted?.wlvBonus).toBe(1);
    expect(kai.promotionStage).toBe(1);

    kai.level = 11;
    const r12 = forceLevelUp(kai, new Rng(1), caps);
    expect(r12.promoted?.tier).toBe(3);
    expect(r12.promoted?.bonuses).toEqual({ hp: 2, str: 1, def: 1 });
    expect(r12.promoted?.wlvBonus).toBe(2);
    expect(kai.promotionStage).toBe(2);

    kai.level = 21;
    const r22 = forceLevelUp(kai, new Rng(1), caps);
    expect(r22.promoted?.tier).toBe(4);
    expect(r22.promoted?.bonuses).toEqual({ hp: 3, str: 1, skl: 1, spd: 1 });
    expect(r22.promoted?.wlvBonus).toBe(2);
    expect(kai.promotionStage).toBe(3);

    kai.level = 31;
    const r32 = forceLevelUp(kai, new Rng(1), caps);
    expect(r32.promoted?.tier).toBe(5);
    expect(r32.promoted?.bonuses).toEqual({ hp: 3, str: 2, def: 1, res: 1 });
    expect(r32.promoted?.wlvBonus).toBe(2);
    expect(kai.promotionStage).toBe(4);
  });

  it('澪（mio）於 Lv.12 晉階 T3 時自動解鎖 staff 與 light，且高階生成同步補齊解鎖', () => {
    const data = loadGameData();
    setChapter(data, 'chapter02');
    const st = createGame(data, 3);
    const mio = st.units.find((u) => u.charId === 'mio')!;
    const caps = data.classes.get(mio.classId)?.statCaps;
    mio.level = 11;
    mio.weaponTypes = ['lance'];

    expect(promotionUnlocksForUnit(mio, 12).weaponTypes).toEqual(['staff', 'light']);
    const r12 = forceLevelUp(mio, new Rng(5), caps);
    expect(r12.promoted?.tier).toBe(3);
    expect(r12.promoted?.unlockedWeapons).toEqual(['staff', 'light']);
    expect(mio.weaponTypes).toContain('staff');
    expect(mio.weaponTypes).toContain('light');

    // makeUnit 直接建立 Lv.14 澪時自動同步解鎖 staff / light
    const highMio = makeUnit(data, 'mio_high', { characterId: 'mio', x: 1, y: 1, level: 14 }, 'player');
    expect(highMio.weaponTypes).toContain('staff');
    expect(highMio.weaponTypes).toContain('light');
    expect(highMio.promotionStage).toBeGreaterThanOrEqual(2);
  });

  it('支援自訂 promotionUnlocks（武器＋技能解鎖不重複）與 syncUnitPromotionUnlocks', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const st = createGame(data, 4);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const custom = {
      5: { weaponTypes: ['lance'], skillIds: ['aegis_guard'] },
      12: { weaponTypes: ['lance', 'bow'], skillIds: ['aegis_guard', 'miracle'] },
    };
    kai.level = 12;
    const synced = syncUnitPromotionUnlocks(kai, custom);
    expect(synced.unlockedWeapons).toEqual(['lance', 'bow']);
    expect(synced.unlockedSkills).toEqual(['aegis_guard', 'miracle']);
    // 再執行一次不重複新增
    const again = syncUnitPromotionUnlocks(kai, custom);
    expect(again.unlockedWeapons).toEqual([]);
    expect(again.unlockedSkills).toEqual([]);
  });

  it('effectiveStatCaps 與 clampUnitStatsToCaps 嚴格夾限（T1-T3 基礎、T4 +2/+4、T5 +4/+8），200% 成長亦不溢界', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const st = createGame(data, 9);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const baseCaps = data.classes.get(kai.classId)!.statCaps!;

    expect(effectiveStatCaps(baseCaps, 12)?.str).toBe(baseCaps.str);
    expect(effectiveStatCaps(baseCaps, 22)?.str).toBe(baseCaps.str + 2);
    expect(effectiveStatCaps(baseCaps, 22)?.hp).toBe(baseCaps.hp + 4);
    expect(effectiveStatCaps(baseCaps, 32)?.str).toBe(baseCaps.str + 4);
    expect(effectiveStatCaps(baseCaps, 32)?.hp).toBe(baseCaps.hp + 8);

    // 200% 全能力成長連升至 Lv.40，檢驗每項皆 <= T5 上限
    for (const k of Object.keys(kai.growthRates)) kai.growthRates[k] = 200;
    while (kai.level < LEVEL_CAP) {
      forceLevelUp(kai, new Rng(kai.level + 1), baseCaps);
    }
    const t5Caps = effectiveStatCaps(baseCaps, 40)!;
    expect(kai.maxHp).toBeLessThanOrEqual(t5Caps.hp);
    for (const [k, cap] of Object.entries(t5Caps)) {
      if (k === 'hp') expect(kai.maxHp).toBeLessThanOrEqual(cap);
      else expect(kai.stats[k as keyof typeof kai.stats]).toBeLessThanOrEqual(cap);
    }

    // 手動灌爆屬性後 clampUnitStatsToCaps 立即拉回有效上限
    kai.maxHp = 999; kai.hp = 999; kai.stats.str = 99;
    const clamped = clampUnitStatsToCaps(kai, baseCaps);
    expect(clamped).toContain('hp');
    expect(clamped).toContain('str');
    expect(kai.maxHp).toBe(t5Caps.hp);
    expect(kai.hp).toBe(t5Caps.hp);
    expect(kai.stats.str).toBe(t5Caps.str);
  });

  it('main.ts showLevelUps 呈現自動轉職橫幅與解鎖提示', () => {
    const src = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
    expect(src).toContain('CLASS PROMOTION!');
    expect(src).toContain('r.promoted.unlockedWeapons');
    expect(src).toContain('r.promoted.unlockedSkills');
  });
});
