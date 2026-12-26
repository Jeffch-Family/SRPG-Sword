import { describe, it, expect } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { resolveCombat } from '../src/core/combat';
import { decideAi } from '../src/core/ai';
import { expRecipientFor } from '../src/core/detail';

describe('#26 調整4：葛雷姆魔防/城門resBonus/命中EXP遞減/healer AI', () => {
  it('葛雷姆 res=8，要塞與城門 resBonus=1', () => {
    const data = loadGameData('chapter01');
    const g = createGame(data, 1).units.find((u) => u.charId === 'boss_garem')!;
    expect(g.stats.res).toBe(8);
    expect(data.terrains.get('fort')?.resBonus).toBe(1);
    expect(data.terrains.get('gate')?.resBonus).toBe(1);
  });
  it('命中EXP等級遞減、治療EXP 15不遞減（紅線）', () => {
    const data = loadGameData('chapter01');
    const s = createGame(data, 1);
    const kai = s.units.find((u) => u.charId === 'kai')!;
    const sol = s.units.find((u) => u.charId === 'soldier')!;
    kai.x = 5; kai.y = 11; sol.x = 6; sol.y = 11;
    kai.level = 12; sol.level = 2; sol.hp = 999; sol.maxHp = 999; kai.skillIds = [];
    const res = resolveCombat(data, data.chapter, kai, sol, { roll100: () => 0 } as never);
    expect(res.expGained).toBe(2); // clamp(10+(2-12)*2,2,15)
    const rena = s.units.find((u) => u.charId === 'sister_mio')!;
    kai.hp = 10; rena.level = 20;
    const heal = resolveCombat(data, data.chapter, rena, kai, { roll100: () => 99 } as never);
    expect(heal.expGained).toBe(15);
    // 反擊未擊殺有命中同步遞減：高等級我方反擊低等級敵軍保底 2
    const counter = { events: [{ actorUid: kai.uid, targetUid: sol.uid, hit: true }], expGained: 0, defenderDied: false, attackerDied: false } as never;
    expect(expRecipientFor(sol, kai, counter)?.amount).toBe(2); // clamp(10+(2-12)*2,2,15)
  });
  it('healer AI：移動治療傷兵、優先Boss、不治魔物、無傷員跟隨', () => {
    const data = loadGameData('chapter01');
    const s = createGame(data, 1);
    const healer = s.units.find((u) => u.charId === 'sister_mio')!;
    healer.faction = 'enemy'; healer.ai = 'healer'; healer.x = 5; healer.y = 5;
    const sol = s.units.find((u) => u.charId === 'soldier')!;
    sol.x = 5; sol.y = 8; sol.hp = 5; // 傷兵，距離3需移動
    const boss = s.units.find((u) => u.charId === 'boss_garem')!;
    boss.x = 9; boss.y = 5; boss.hp = 10; // Boss傷員優先
    const d1 = decideAi(data, data.chapter, s.units, healer);
    expect(d1.targetUid).toBe(boss.uid);
    boss.hp = boss.maxHp;
    const d2 = decideAi(data, data.chapter, s.units, healer);
    expect(d2.targetUid).toBe(sol.uid);
    expect(Math.abs(d2.moveTo.x - sol.x) + Math.abs(d2.moveTo.y - sol.y)).toBe(1);
    sol.traits = ['beast']; // 魔物不治
    const d3 = decideAi(data, data.chapter, s.units, healer);
    expect(d3.targetUid).toBeUndefined();
  });
});
