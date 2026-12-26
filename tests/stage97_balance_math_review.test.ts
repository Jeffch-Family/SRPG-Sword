import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import {
  CRITICAL_DAMAGE_MULT,
  GENERIC_CRITICAL_DAMAGE_MULT,
  SKILL_CRIT_SYNERGY_CAP,
  CRIT_BOOST_FLOOR_MULT,
  strikeDamageMultiplier,
  forecast,
  resolveCombat,
  getEffectiveSpeed,
} from '../src/core/combat';
import { effectiveStatCaps, gainExp } from '../src/core/growth';
import { activationRate } from '../src/core/skills';
import { expRecipientFor } from '../src/core/detail';
import { Rng } from '../src/core/rng';

describe('數學平衡與公式 Review 全套驗證', () => {
  it('傷害倍率規則：單獨取倍率、技能+必殺軟上限 ×3.5、雜兵暴擊 ×2', () => {
    expect(CRITICAL_DAMAGE_MULT).toBe(3);
    expect(GENERIC_CRITICAL_DAMAGE_MULT).toBe(2);
    expect(SKILL_CRIT_SYNERGY_CAP).toBe(3.5);
    expect(CRIT_BOOST_FLOOR_MULT).toBe(1.25);

    expect(strikeDamageMultiplier(1.6, false)).toBe(1.6);
    expect(strikeDamageMultiplier(undefined, true, 3)).toBe(3);
    expect(strikeDamageMultiplier(undefined, true, 2)).toBe(2);
    expect(strikeDamageMultiplier(1.6, true, 3)).toBe(3.5);
    expect(strikeDamageMultiplier(2.0, true, 3)).toBe(3.5);
    expect(strikeDamageMultiplier(2.5, true, 3)).toBe(3.5);

    // 雜兵暴擊實戰驗算：確為 ×2 而非 ×3
    const data = loadGameData('chapter01');
    const state = createGame(data, 1);
    const soldier = state.units.find((u) => u.charId === 'soldier')!;
    const kai = state.units.find((u) => u.charId === 'kai')!;
    soldier.x = 5; soldier.y = 11; kai.x = 6; kai.y = 11;
    soldier.stats.skl = 99; soldier.stats.cha = 99; soldier.stats.spd = 0;
    kai.stats.lck = 0; kai.stats.cha = 0; kai.hp = 999; kai.maxHp = 999; kai.skillIds = [];
    const base = forecast(data, data.chapter, soldier, kai).attacker.damage;
    const res = resolveCombat(data, data.chapter, soldier, kai, { roll100: () => 0 } as never);
    expect(res.events[0].crit).toBe(true);
    expect(res.events[0].damage).toBe(base * 2);
  });

  it('crit_boost（鷹眼狙擊）發動但未暴擊時保底 ×1.25 增傷，絕不空播 Cut-in', () => {
    const data = loadGameData('chapter01');
    const state = createGame(data, 1);
    const nia = state.units.find((u) => u.charId === 'nia')!;
    const soldier = state.units.find((u) => u.charId === 'soldier')!;
    nia.x = 5; nia.y = 11; soldier.x = 7; soldier.y = 11;
    nia.stats.skl = 50; nia.stats.cha = 0; nia.stats.spd = 0;
    soldier.stats.lck = 20; soldier.stats.cha = 0; soldier.stats.spd = 0; soldier.hp = 999; soldier.maxHp = 999;
    const fc = forecast(data, data.chapter, nia, soldier);
    expect(fc.attacker.hit).toBe(100);
    const base = fc.attacker.damage;
    // hitRate=100 必中；必殺擲 99 >= (5+30) 不暴擊 → 應觸發保底 ×1.25
    const res = resolveCombat(data, data.chapter, nia, soldier, { roll100: () => 99 } as never, { forceSkill: true });
    expect(res.events[0].skillId).toBe('deadeye');
    expect(res.events[0].hit).toBe(true);
    expect(res.events[0].crit).toBe(false);
    expect(res.events[0].damage).toBe(Math.floor(base * 1.25));
  });

  it('Ch.01 城門葛雷姆物攻可穩定破防（蒼真/澪/楓/巴頓皆 > 0 傷），莉瑟炎之書攻速不再倒扣', () => {
    const data = loadGameData('chapter01');
    const state = createGame(data, 42);
    const garem = state.units.find((u) => u.charId === 'boss_garem')!;
    expect(garem.x).toBe(14);
    expect(garem.y).toBe(1); // gate: defBonus 2, resBonus 0
    for (const id of ['kai', 'mio', 'nia', 'barton']) {
      const u = state.units.find((x) => x.charId === id)!;
      u.x = id === 'nia' ? 12 : 13;
      u.y = 1;
      const fc = forecast(data, data.chapter, u, garem);
      expect(fc.attacker.damage, `${id} vs gate garem`).toBeGreaterThanOrEqual(2);
    }
    const fire = data.weapons.get('fire_tome')!;
    expect(fire.weight).toBe(4);
    const steelSword = data.weapons.get('steel_sword')!;
    expect(steelSword.might).toBe(10);
    expect(steelSword.weight).toBe(6);
    const mage = state.units.find((u) => u.charId === 'enemy_mage')!;
    expect(getEffectiveSpeed(mage, fire)).toBe(mage.stats.spd);
  });

  it('地形修正：wall 禁止 flying 停入、支援 stealth 與 ford、gate defBonus=2', () => {
    const data = loadGameData('chapter01');
    expect(data.terrains.get('wall')!.moveCost.flying).toBe(99);
    expect(data.terrains.get('gate')!.defBonus).toBe(2);
    expect(data.terrains.get('ford')!.moveCost.foot).toBe(2);
    for (const t of data.terrains.values()) {
      expect(typeof t.moveCost.stealth, `${t.id}.stealth`).toBe('number');
    }
  });

  it('EXP 高打低遞減保底 5 EXP（正向與反擊皆一致），且 main.ts 升級接上 statCaps', () => {
    const data = loadGameData('chapter01');
    const state = createGame(data, 1);
    const kai = state.units.find((u) => u.charId === 'kai')!;
    const soldier = state.units.find((u) => u.charId === 'soldier')!;
    kai.level = 20; soldier.level = 2; soldier.hp = 1; soldier.stats.def = 0;
    kai.x = 5; kai.y = 11; soldier.x = 6; soldier.y = 11;
    const res = resolveCombat(data, data.chapter, kai, soldier, new Rng(1));
    expect(res.defenderDied).toBe(true);
    expect(res.expGained).toBe(5);

    // 反擊擊殺低等敵軍同受保底 5 遞減
    const fakeRes = {
      events: [{ actorUid: kai.uid, targetUid: soldier.uid, hit: true, crit: false, damage: 99, targetHpBefore: 1, targetHpAfter: 0, actorHpAfter: kai.hp }],
      expGained: 5, defenderDied: false, attackerDied: true,
    };
    expect(expRecipientFor(soldier, kai, fakeRes)?.amount).toBe(5);

    // 階級放寬 statCaps 與 main.ts 接線驗證
    const baseCaps = data.classes.get('lord')!.statCaps!;
    expect(effectiveStatCaps(baseCaps, 10)!.str).toBe(baseCaps.str);
    expect(effectiveStatCaps(baseCaps, 22)!.str).toBe(baseCaps.str + 2);
    expect(effectiveStatCaps(baseCaps, 32)!.str).toBe(baseCaps.str + 4);
    expect(effectiveStatCaps(baseCaps, 32)!.hp).toBe(baseCaps.hp + 8);
    const mainSrc = readFileSync('src/main.ts', 'utf8');
    expect(mainSrc).toContain('gainExp(rec.unit, rec.amount, state.rng, data.classes.get(rec.unit.classId)?.statCaps)');
    expect(mainSrc).toContain('forceLevelUp(u, state.rng, data.classes.get(u.classId)?.statCaps)');

    // 正式版技能發動率回歸 ×1.0
    const skill = data.skills.get('azure_combo')!;
    kai.stats.skl = 18;
    expect(activationRate(skill, kai)).toBe(18);
    // 升級遵守上限
    kai.level = 10; kai.stats.str = baseCaps.str; kai.growthRates.str = 100;
    gainExp(kai, 100, new Rng(1), baseCaps);
    expect(kai.stats.str).toBe(baseCaps.str);
  });
});
