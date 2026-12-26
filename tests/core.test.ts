import { describe, it, expect } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { Rng } from '../src/core/rng';
import {
  movementRange, attackTilesFrom, threatRange, targetsInRange,
  equippedWeapon, terrainAt, keyOf,
} from '../src/core/grid';
import { forecast, resolveCombat, triangleBonus, attackSpeed, healAmount } from '../src/core/combat';
import { gainExp, forceLevelUp, LEVEL_CAP } from '../src/core/growth';
import { decideAi } from '../src/core/ai';
import { activationRate } from '../src/core/skills';
import { createGame, checkVictory, applyReinforcements, startPlayerTurn, pathCost } from '../src/core/state';
import type { Unit } from '../src/core/types';

function setup(seed = 42) {
  const data = loadGameData();
  const state = createGame(data, seed);
  const byUid = (uid: string): Unit => {
    const u = state.units.find((x) => x.uid === uid);
    if (!u) throw new Error(`no unit ${uid}`);
    return u;
  };
  return { data, state, byUid, chapter: data.chapter };
}
const place = (u: Unit, x: number, y: number) => { u.x = x; u.y = y; };

describe('loader / createGame', () => {
  it('loads data and deploys unique uids', () => {
    const { state, byUid } = setup();
    expect(byUid('kai').isLord).toBe(true);
    expect(byUid('soldier_1')).toBeTruthy();
    expect(byUid('boss_garem').isBoss).toBe(true);
    const uids = state.units.map((u) => u.uid);
    expect(new Set(uids).size).toBe(uids.length);
    expect(state.units.filter((u) => u.faction === 'player')).toHaveLength(5); // #23-A 澪加入第一章
    expect(state.units.filter((u) => u.faction === 'enemy')).toHaveLength(10);
  });
  it('rng is deterministic with seed', () => {
    const a = new Rng(7); const b = new Rng(7);
    expect([a.roll100(), a.roll100()]).toEqual([b.roll100(), b.roll100()]);
  });
});

describe('grid movement', () => {
  it('terrain costs: forest costs 2 for foot, river impassable', () => {
    const { data, state, byUid, chapter } = setup();
    const kai = byUid('kai');
    place(kai, 1, 5); // row5: ppffrr... forest at (2,5),(3,5), river (4,5)
    const range = movementRange(data, chapter, state.units, kai);
    expect(terrainAt(data, chapter, 2, 5).id).toBe('forest');
    expect(range.get(keyOf(2, 5))?.cost).toBe(2);
    expect(range.get(keyOf(3, 5))?.cost).toBe(4);
    expect(range.has(keyOf(4, 5))).toBe(false); // river 99
    expect(range.get(keyOf(1, 5))?.cost).toBe(0); // start included
  });
  it('mounted forest cost 3, mountain/wall impassable', () => {
    const { data, state, byUid, chapter } = setup();
    const barton = byUid('barton');
    place(barton, 1, 5);
    const range = movementRange(data, chapter, state.units, barton);
    expect(range.get(keyOf(2, 5))?.cost).toBe(3);
    place(barton, 9, 0);
    const r2 = movementRange(data, chapter, state.units, barton);
    expect(r2.has(keyOf(10, 0))).toBe(false); // wall
  });
  it('enemy tile blocked, ally tile pass-through but not stoppable', () => {
    const { data, state, byUid, chapter } = setup();
    const kai = byUid('kai'); const nia = byUid('nia'); const brigand = byUid('brigand_1');
    place(kai, 0, 11); place(nia, 1, 11); place(brigand, 0, 10); place(byUid('sister_mio'), 15, 11); place(byUid('barton'), 14, 11);
    const range = movementRange(data, chapter, state.units, kai);
    expect(range.has(keyOf(1, 11))).toBe(false); // ally occupied: excluded
    expect(range.has(keyOf(2, 11))).toBe(true); // but can pass through ally
    expect(range.has(keyOf(0, 10))).toBe(false); // enemy occupied
  });
  it('re-move: movementRange with remaining movePoints + pathCost', () => {
    const { data, state, byUid, chapter } = setup();
    const barton = byUid('barton'); // mov 7 cavalier
    place(barton, 0, 11);
    const full = movementRange(data, chapter, state.units, barton);
    const dest = full.get(keyOf(3, 11))!; // #22-v10 河道貫通，左岸內再移動
    const spent = pathCost(data, chapter, barton, dest.path);
    expect(spent).toBe(3);
    const remaining = barton.mov - spent;
    place(barton, 3, 11);
    const reMove = movementRange(data, chapter, state.units, barton, remaining);
    expect(reMove.has(keyOf(0, 11))).toBe(true); // 3 more tiles back
    expect(reMove.has(keyOf(4, 11))).toBe(false); // river impassable
  });
});

describe('attack range / threat / targets', () => {
  it('bow attack tiles are exactly distance 2', () => {
    const { data } = setup();
    const bow = data.weapons.get('iron_bow')!;
    const tiles = attackTilesFrom({ x: 5, y: 5 }, bow);
    expect(tiles).toHaveLength(8);
    expect(tiles.every((t) => Math.abs(t.x - 5) + Math.abs(t.y - 5) === 2)).toBe(true);
  });
  it('targetsInRange and staff targets wounded allies', () => {
    const { data, state, byUid } = setup();
    const kai = byUid('kai'); const brigand = byUid('brigand_1'); const mio = byUid('sister_mio');
    place(kai, 5, 11); place(brigand, 6, 11);
    expect(targetsInRange(data, state.units, kai).map((u) => u.uid)).toContain('brigand_1');
    place(mio, 4, 11); kai.hp = 10;
    expect(equippedWeapon(data, mio)?.type).toBe('staff');
    expect(targetsInRange(data, state.units, mio).map((u) => u.uid)).toContain('kai');
    expect(healAmount(data, mio)).toBe(10 + Math.floor(9 / 2) + Math.floor(10 / 4)); // 杖+魔/2+魅/4
  });
  it('threatRange covers move+weapon reach', () => {
    const { data, state, byUid, chapter } = setup();
    const brigand = byUid('brigand_1');
    place(brigand, 5, 11);
    const threat = threatRange(data, chapter, state.units, brigand);
    expect(threat.has(keyOf(11, 11))).toBe(true); // mov5 east to (10,11) + range1
    expect(threat.has(keyOf(5, 10))).toBe(true);
  });
});

describe('forecast', () => {
  it('triangle bonuses', () => {
    expect(triangleBonus('sword', 'axe')).toEqual({ hit: 15, dmg: 1 });
    expect(triangleBonus('axe', 'sword')).toEqual({ hit: -15, dmg: -1 });
    expect(triangleBonus('lance', 'sword')).toEqual({ hit: 15, dmg: 1 });
    expect(triangleBonus('bow', 'sword')).toEqual({ hit: 0, dmg: 0 });
  });
  it('kai vs brigand on plain: damage/hit/crit/AS/follow-up', () => {
    const { data, byUid, chapter } = setup();
    const kai = byUid('kai'); const brigand = byUid('brigand_1');
    place(kai, 5, 11); place(brigand, 6, 11); // plain
    const f = forecast(data, chapter, kai, brigand);
    // dmg = 8+5+1-4 = 10; hit = 90+18+3+15-(12+1)=113->100; crit=0+4-1=3
    expect(f.attacker.damage).toBe(12); // 鐵劍威力7: 8+7+1-4
    expect(f.attacker.hit).toBe(100);
    expect(f.attacker.crit).toBe(7); // 0+技/2+魅/2-(運+魅/2)=4+4-1
    expect(f.attackerAS).toBe(10); // 速10-max(0,重4-體格7)
    expect(f.defenderAS).toBe(6); // 速6-max(0,重9-體格9)
    expect(f.attacker.strikes).toBe(2); // AS diff >= 4 follow-up
    expect(f.defender?.hpAfter).toBe(brigand.hp - 24); // 12x2追擊 // defender own HP after
    expect(f.attacker.hpAfter).toBe(kai.hp - 11); // attacker own HP after counter (鐵斧威9: 9+9-1-6=11)
    // counter: dmg=9+9-1-6=11; hit=75+8+0+0-15-(20+7+4)=37; crit=0+2+0-(7+4)->0
    expect(f.defender?.damage).toBe(11);
    expect(f.defender?.hit).toBe(37); // 含雙方魅力/2
    expect(f.defender?.crit).toBe(0);
    expect(f.defender?.strikes).toBe(1);
    expect(attackSpeed(kai, equippedWeapon(data, kai))).toBe(10);
  });
  it('no counter when defender out of range (bow vs adjacent)', () => {
    const { data, byUid, chapter } = setup();
    const kai = byUid('kai'); const archer = byUid('enemy_archer_1');
    place(kai, 5, 11); place(archer, 6, 11);
    expect(forecast(data, chapter, kai, archer).defender).toBeNull();
  });
  it('terrain def/avoid applied to defender tile', () => {
    const { data, byUid, chapter } = setup();
    const kai = byUid('kai'); const brigand = byUid('brigand_1');
    place(kai, 1, 5); place(brigand, 2, 5); // brigand on forest: def+1 avoid+20
    const f = forecast(data, chapter, kai, brigand);
    expect(f.attacker.damage).toBe(11);
    expect(f.attacker.hit).toBe(100); // 含魅力後113+8-20=101→100
    // 明細須與計算一致：劍>斧 相剋+15/+1；目標森林迴避+20 防+1
    expect(f.attacker.mods).toMatchObject({ triangleHit: 15, triangleDmg: 1,
      targetTerrainName: '森林', targetTerrainAvoid: 20, targetTerrainDef: 1 });
    // 反擊方相剋反轉，目標（凱）所在格地形
    expect(f.defender?.mods?.triangleHit).toBe(-15);
    expect(f.defender?.mods?.triangleDmg).toBe(-1);
  });
  it('forecast mods on plain: no triangle vs bow, terrain zero', () => {
    const { data, byUid, chapter } = setup();
    const kai = byUid('kai'); const archer = byUid('enemy_archer_1');
    place(kai, 5, 11); place(archer, 7, 11);
    const f = forecast(data, chapter, kai, archer);
    expect(f.attacker.mods).toMatchObject({ triangleHit: 0, triangleDmg: 0,
      targetTerrainAvoid: 0, targetTerrainDef: 0 });
  });
});

describe('resolveCombat', () => {
  it('#20 forceSkill 裂空連斬不追加免費普攻（combo_split單事件拆3段）', () => {
    const { data, byUid, chapter } = setup();
    const kai = byUid('kai'); const archer = byUid('enemy_archer_1');
    place(kai, 5, 11); place(archer, 6, 11); // bow cannot counter adjacent
    archer.stats.spd = 8; archer.hp = 99; archer.maxHp = 99; // AS 4, diff 3: no follow-up
    const usesBefore = kai.inventory[0].uses;
    const res = resolveCombat(data, chapter, kai, archer, new Rng(1), { forceSkill: true });
    const kaiStrikes = res.events.filter((e) => e.actorUid === 'kai');
    expect(kaiStrikes).toHaveLength(1); // 該擊即完整3段連斬，絕無額外普攻事件
    expect(kaiStrikes[0].skillId).toBe('azure_combo');
    expect(data.skills.get('azure_combo')!.type).toBe('damage_multiplier') // B級全改總傷x1.3;
    expect(kaiStrikes[0].hit).toBe(true);
    expect(archer.hp).toBe(99 - kaiStrikes[0].damage); // HP扣減=單事件傷害，預測一致
    expect(res.expGained).toBe(10);
    expect(kai.inventory[0].uses).toBe(usesBefore - 1);
  });
  it('guard halves damage', () => {
    const { data, byUid, chapter } = setup();
    data.skills.set('test_guard', {
      id: 'test_guard', name: '測試守護', type: 'guard', trigger: 'on_defend',
      activation: { formula: 'fixed', rate: 100 }, value: 0.5, cutIn: false,
    });
    const kai = byUid('kai'); const brigand = byUid('brigand_1');
    kai.skillIds = []; brigand.skillIds = ['test_guard']; kai.stats.cha = 0; // 隔離魅力必殺，專測守護減半
    place(kai, 5, 11); place(brigand, 6, 11);
    brigand.hp = 99; brigand.maxHp = 99;
    const res = resolveCombat(data, chapter, kai, brigand, new Rng(3));
    const first = res.events.find((e) => e.actorUid === 'kai')!;
    expect(first.hit).toBe(true);
    expect(first.guardSkillId).toBe('test_guard');
    expect(first.damage).toBe(6); // 12 halved (no crit: crit 3%, seed fixed; if crit would be 15)
  });
  it('kill exp includes level diff and boss bonus', () => {
    const { data, byUid, chapter } = setup();
    const kai = byUid('kai'); const boss = byUid('boss_garem');
    kai.skillIds = []; boss.skillIds = [];
    place(kai, 5, 11); place(boss, 6, 11);
    boss.hp = 1; boss.stats.def = 0;
    const res = resolveCombat(data, chapter, kai, boss, new Rng(5));
    expect(res.defenderDied).toBe(true);
    expect(res.expGained).toBe(30 + (6 - 3) * 3 + 60);
  });
  it('staff heal via resolveCombat', () => {
    const { data, byUid, chapter } = setup();
    const mio = byUid('sister_mio'); const kai = byUid('kai');
    place(mio, 5, 11); place(kai, 6, 11); kai.hp = 5;
    const res = resolveCombat(data, chapter, mio, kai, new Rng(1));
    expect(res.events[0].healed).toBe(16); // 10+魔/2+魅/4
    expect(kai.hp).toBe(21);
    expect(res.expGained).toBe(15);
  });
});

describe('growth', () => {
  it('gainExp levels up with growth rolls; hp growth raises maxHp and hp', () => {
    const { byUid } = setup();
    const kai = byUid('kai');
    kai.growthRates = { hp: 100, str: 100, mag: 0, skl: 0, spd: 0, lck: 0, def: 0, res: 0 };
    const hpBefore = kai.hp; const maxBefore = kai.maxHp;
    const ups = gainExp(kai, 100, new Rng(9));
    expect(ups).toHaveLength(1);
    expect(ups[0].gains).toEqual({ hp: 1, str: 1 });
    expect(kai.level).toBe(4); expect(kai.exp).toBe(0);
    expect(kai.maxHp).toBe(maxBefore + 1); expect(kai.hp).toBe(hpBefore + 1);
  });
  it('forceLevelUp for debug, cap 40', () => {
    const { byUid } = setup();
    const kai = byUid('kai'); kai.exp = 55;
    const up = forceLevelUp(kai, new Rng(9));
    expect(up.level).toBe(4); expect(kai.exp).toBe(0);
    kai.level = LEVEL_CAP;
    expect(forceLevelUp(kai, new Rng(9)).gains).toEqual({});
    expect(gainExp(kai, 200, new Rng(9))).toEqual([]);
  });
});

describe('ai', () => {
  it('guard does not move, targets in range only', () => {
    const { data, state, byUid, chapter } = setup();
    const boss = byUid('boss_garem'); const kai = byUid('kai');
    place(boss, 6, 11); place(kai, 5, 11);
    const d = decideAi(data, chapter, state.units, boss);
    expect(d.moveTo).toEqual({ x: 6, y: 11 });
    expect(d.targetUid).toBe('kai');
    place(kai, 0, 11);
    const d2 = decideAi(data, chapter, state.units, boss);
    expect(d2.moveTo).toEqual({ x: 6, y: 11 });
    expect(d2.targetUid).toBeUndefined();
  });
  it('aggressive moves to attack when possible, else approaches nearest player', () => {
    const { data, state, byUid, chapter } = setup();
    const brigand = byUid('brigand_1'); const kai = byUid('kai');
    // isolate: move other players far / dead for approach check
    for (const u of state.units) if (u.faction === 'player' && u.uid !== 'kai') u.alive = false;
    place(brigand, 10, 11); place(kai, 5, 11);
    const d = decideAi(data, chapter, state.units, brigand);
    expect(d.targetUid).toBe('kai'); // mov5 reaches adjacent
    expect(Math.abs(d.moveTo.x - 5) + Math.abs(d.moveTo.y - 11)).toBe(1);
    place(brigand, 15, 11);
    const d2 = decideAi(data, chapter, state.units, brigand);
    expect(d2.targetUid).toBeUndefined();
    expect(d2.moveTo.x).toBeLessThan(15); // approached
    expect(d2.path[d2.path.length - 1]).toEqual(d2.moveTo);
  });
  it('stationary stays when no target reachable', () => {
    const { data, state, byUid, chapter } = setup();
    const archer = byUid('enemy_archer_1');
    place(archer, 15, 0);
    const d = decideAi(data, chapter, state.units, archer);
    expect(d.moveTo).toEqual({ x: 15, y: 0 });
    expect(d.targetUid).toBeUndefined();
  });
});

describe('state: reinforcements / victory / turn', () => {
  it('turn 3 reinforcement adds lise once with dialogueId', () => {
    const { state } = setup();
    expect(applyReinforcements(state).units).toHaveLength(0); // turn 1
    state.turn = 3;
    const r = applyReinforcements(state);
    expect(r.units.map((u) => u.uid)).toEqual(['lise']);
    expect(r.dialogueId).toBe('ch01_reinforce');
    expect(applyReinforcements(state).units).toHaveLength(0); // once only
  });
  it('victory when boss dies, defeat when lord dies', () => {
    const { state, byUid } = setup();
    expect(checkVictory(state)).toBeNull();
    byUid('boss_garem').alive = false;
    expect(checkVictory(state)).toBe('victory');
    byUid('kai').alive = false;
    expect(checkVictory(state)).toBe('defeat');
  });
  it('startPlayerTurn resets acted and heals on fort/village (turn not incremented)', () => {
    const { state, byUid } = setup();
    const kai = byUid('kai');
    place(kai, 1, 9); // village heal 20%
    kai.hp = 10; kai.acted = true; state.turn = 2; state.phase = 'enemy';
    startPlayerTurn(state);
    expect(state.turn).toBe(2);
    expect(state.phase).toBe('player');
    expect(kai.acted).toBe(false);
    expect(kai.hp).toBe(10 + Math.floor(24 * 0.2));
  });
});

describe('skill activation formal x1.0 (with optional mode mult)', () => {
  it('uses x1.0 by default and supports optional rateMult capped at 100', () => {
    const { data, byUid } = setup();
    const kai = byUid('kai');
    const skl = { id:'t', name:'t', trigger:'on_attack', effect:'extra_strike', activation:{ formula:'skl' } } as never;
    kai.stats.skl = 20;
    expect(activationRate(skl, kai)).toBe(20);
    expect(activationRate(skl, kai, 1.5)).toBe(30);
    kai.stats.skl = 120; expect(activationRate(skl, kai)).toBe(100);
    expect(data.skills.size).toBeGreaterThan(0);
  });
});
