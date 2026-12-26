import { describe, it, expect } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { derivedStats, expRecipientFor, skillFormulaText } from '../src/core/detail';
import { groundYForTerrain, meleeStopDistance } from '../src/core/viewport';
import type { CombatResult } from '../src/core/combat';

describe('stage2.3 詳情/EXP/停步', () => {
  it('衍生數值與公式一致（凱鐵劍）', () => {
    const data = loadGameData();
    const state = createGame(data);
    const kai = state.units.find((u) => u.charId === 'kai')!;
    const d = derivedStats(data, kai);
    expect(d.physAtk).toBe(kai.stats.str + 7); // 鐵劍+2
    expect(d.hit).toBe(90 + kai.stats.skl * 2 + Math.floor(kai.stats.lck / 2) + Math.floor(kai.stats.cha / 2));
    expect(d.critAvoid).toBe(kai.stats.lck + Math.floor(kai.stats.cha / 2));
    expect(d.atkSpeed).toBeLessThanOrEqual(kai.stats.spd);
  });
  it('技能公式中文含實際發動率', () => {
    const data = loadGameData();
    const state = createGame(data);
    const kai = state.units.find((u) => u.charId === 'kai')!;
    const sk = data.skills.get('azure_combo')!;
    expect(skillFormulaText(sk, kai)).toContain('攻擊/反擊時');
    expect(skillFormulaText(sk, kai)).toContain('現');
  });
  it('敵方回合我方反擊殺敵必須給 EXP（跑EXP條）', () => {
    const data = loadGameData();
    const state = createGame(data);
    const enemy = state.units.find((u) => u.faction === 'enemy')!;
    const kai = state.units.find((u) => u.charId === 'kai')!;
    enemy.alive = false;
    const result: CombatResult = {
      events: [{ actorUid: kai.uid, targetUid: enemy.uid, hit: true, crit: false, damage: 99, targetHpBefore: 4, targetHpAfter: 0, actorHpAfter: kai.hp }],
      expGained: 30, defenderDied: false, attackerDied: true,
    };
    const rec = expRecipientFor(enemy, kai, result);
    expect(rec?.unit).toBe(kai);
    expect(rec?.amount).toBe(Math.max(5, 30 + (enemy.level - kai.level) * 3));
  });
  it('河/橋地面同高不站河裡；騎兵停步不穿模', () => {
    expect(groundYForTerrain('river')).toBe(groundYForTerrain('bridge'));
    expect(meleeStopDistance({ actorMounted: true, weaponType: 'lance' })).toBeGreaterThanOrEqual(105); // #03 騎兵接觸
    expect(meleeStopDistance({ actorMounted: true, weaponType: 'lance' })).toBe(270); // #14 對步兵俯刺停步
    expect(meleeStopDistance({ actorMounted: true, targetMounted: true }))
      .toBeGreaterThan(meleeStopDistance({ actorMounted: true }));
  });
});
