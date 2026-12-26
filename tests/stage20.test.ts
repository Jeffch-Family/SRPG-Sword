import { describe, it, expect } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { Rng } from '../src/core/rng';
import { resolveCombat, healAmount } from '../src/core/combat';
import { gainExp, rollGrowthGain } from '../src/core/growth';
import { createGame } from '../src/core/state';
import { unitSkills } from '../src/core/skills';
import type { Unit } from '../src/core/types';

function setup(seed = 42) {
  const data = loadGameData();
  const state = createGame(data, seed);
  const byUid = (uid: string): Unit => state.units.find((x) => x.uid === uid)!;
  return { data, state, byUid, chapter: data.chapter };
}

describe('階段2.0 主力必殺與反擊判定', () => {
  it('全主力至少1個 on_attack 或 on_heal 專屬必殺', () => {
    const { data, byUid } = setup();
    for (const uid of ['kai', 'barton', 'nia', 'sister_mio']) {
      const u = byUid(uid);
      const skills = [...unitSkills(data, u, 'on_attack'), ...unitSkills(data, u, 'on_heal')];
      expect(skills.length, uid).toBeGreaterThanOrEqual(1);
      expect(skills[0].cutIn).toBe(true);
    }
    // 莉瑟增援後加入，角色定義同樣有 on_attack
    const lise = data.characters.get('lise')!;
    expect(lise.skillIds).toContain('flame_burst');
  });

  it('巴頓 Debug100% 必觸發破陣衝鋒（傷害2倍）', () => {
    const { data, byUid, chapter } = setup();
    const barton = byUid('barton'); const soldier = byUid('soldier_1');
    barton.x = 5; barton.y = 5; soldier.x = 6; soldier.y = 5;
    for (let seed = 1; seed <= 8; seed++) {
      const b = { ...barton, hp: barton.maxHp, alive: true, inventory: barton.inventory.map((i) => ({ ...i })) };
      const t = { ...soldier, hp: 99, maxHp: 99, alive: true, inventory: soldier.inventory.map((i) => ({ ...i })) };
      const res = resolveCombat(data, chapter, b, t, new Rng(seed), { forceSkill: true });
      const ev = res.events.find((e) => e.actorUid === b.uid)!;
      expect(ev.skillId).toBe('barton_charge');
      expect(ev.cutIn).toBe(true);
    }
  });

  it('反擊走主動必殺判定：防守方 Debug100% 必觸發', () => {
    const { data, byUid, chapter } = setup();
    const soldier = byUid('soldier_1'); const kai = byUid('kai');
    soldier.x = 5; soldier.y = 5; kai.x = 6; kai.y = 5; kai.hp = 99; kai.maxHp = 99;
    const res = resolveCombat(data, chapter, soldier, kai, new Rng(3), { forceSkill: true });
    const counter = res.events.find((e) => e.actorUid === kai.uid);
    expect(counter).toBeTruthy();
    expect(counter!.skillId).toBe('azure_combo');
  });

  it('蕾娜治療必殺 Debug100% 必觸發，×1.8 溢出回滿', () => {
    const { data, byUid, chapter } = setup();
    const mio = byUid('sister_mio'); const kai = byUid('kai');
    mio.x = 5; mio.y = 5; kai.x = 6; kai.y = 5;
    const base = healAmount(data, mio);
    kai.hp = kai.maxHp - 3; // 溢出情境
    const res = resolveCombat(data, chapter, mio, kai, new Rng(1), { forceSkill: true });
    expect(res.events[0].skillId).toBe('mio_holy');
    expect(res.events[0].skillName).toBe('聖光奇蹟');
    expect(res.events[0].cutIn).toBe(true);
    expect(kai.hp).toBe(kai.maxHp); // 回滿
    // 非溢出：恰為 ceil(base*1.8)
    kai.hp = 1; kai.maxHp = 999;
    const res2 = resolveCombat(data, chapter, mio, kai, new Rng(2), { forceSkill: true });
    expect(res2.events[0].healed).toBe(Math.ceil(base * 1.8));
    expect(res2.events[0].crit).toBe(true);
  });
});

describe('階段2.0 職業成長加成與多段判定', () => {
  it('最終成長 = 基礎 + 職業（平衡微調後：凱領主 HP80+10=90）', () => {
    const { byUid } = setup();
    expect(byUid('kai').growthRates.hp).toBe(90);
    expect(byUid('kai').growthRates.str).toBe(60);
    expect(byUid('barton').growthRates.hp).toBe(95);
    expect(byUid('barton').growthRates.def).toBe(65);
    expect(byUid('nia').growthRates.skl).toBe(80);
    expect(byUid('sister_mio').growthRates.res).toBe(75);
  });

  it('rollGrowthGain >100 必+1 餘數再擲 +2，>200 類推', () => {
    const always = { roll100: () => 0 } as unknown as Rng;
    const never = { roll100: () => 99 } as unknown as Rng;
    expect(rollGrowthGain(110, never)).toBe(1);
    expect(rollGrowthGain(110, always)).toBe(2);
    expect(rollGrowthGain(100, never)).toBe(1);
    expect(rollGrowthGain(210, never)).toBe(2);
    expect(rollGrowthGain(210, always)).toBe(3);
    expect(rollGrowthGain(0, always)).toBe(0);
    expect(rollGrowthGain(55, always)).toBe(1);
    expect(rollGrowthGain(55, never)).toBe(0);
  });

  it('升級 statsAfter 供面板八圍顯示', () => {
    const { byUid } = setup();
    const kai = byUid('kai');
    kai.growthRates = { hp: 110, str: 100, mag: 0, skl: 0, spd: 0, lck: 0, def: 0, res: 0 };
    const before = { ...kai.stats, hp: kai.maxHp };
    const ups = gainExp(kai, 100, new Rng(9));
    expect(ups).toHaveLength(1);
    expect(ups[0].gains.hp).toBeGreaterThanOrEqual(1);
    expect(ups[0].statsAfter!.hp).toBe(before.hp + (ups[0].gains.hp ?? 0));
    expect(ups[0].statsAfter!.str).toBe(before.str + 1);
  });
});
