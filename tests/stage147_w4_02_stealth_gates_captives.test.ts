import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/data/loader';
import {
  createGame,
  isStealthActive,
  triggerStealthAlert,
  canUnlockGate,
  unlockGate,
  attackGate,
  checkUnitEscaped,
  evaluateCaptiveSurvivors,
  endFactionTurnStatuses,
  applyReinforcements,
} from '../src/core/state';
import { decideAi } from '../src/core/ai';
import { moveCostOf, manhattan } from '../src/core/grid';
import { calculateChapterBexp } from '../src/core/bexp';
import type { ChapterDef, Unit } from '../src/core/types';

function makeStealthGateChapter(): ChapterDef {
  return {
    id: 'ch_test_w402',
    title: 'W4-02 Test',
    map: {
      width: 10,
      height: 16,
      terrain: [
        '..........', // 0
        '..........', // 1
        '..........', // 2
        '..........', // 3
        '..........', // 4
        '####D#####', // 5
        '..........', // 6
        '..........', // 7
        '..........', // 8
        '..........', // 9
        '..........', // 10
        '..........', // 11
        '..........', // 12
        '..........', // 13
        '..........', // 14
        '....EE....', // 15
      ],
      legend: { '.': 'plain', '#': 'wall', 'D': 'iron_gate', 'E': 'plain' },
    },
    playerDeploy: [{ characterId: 'kai', x: 4, y: 14 }],
    allyNpcs: [],
    enemies: [
      { characterId: 'soldier', x: 4, y: 8, ai: 'guard', stealthDormant: true },
      { characterId: 'soldier', x: 4, y: 12, ai: 'aggressive' },
    ],
    victory: { type: 'rout' },
    defeat: { type: 'lord_dies' },
    events: [
      {
        trigger: 'turn_or_alert',
        turn: 6,
        alertDelay: 3,
        phase: 'enemy',
        action: 'reinforcement',
        units: [{ characterId: 'soldier', x: 0, y: 12, ai: 'aggressive' }],
      },
    ],
    ironGates: [
      { id: 'gate_west', x: 4, y: 5, hp: 25, def: 8, openedTerrain: '.', releasesCaptives: ['cap_west'] },
    ],
    stealthConfig: { stealthTurns: 2, alertLineY: 11, patrolMinY: 12, patrolMaxY: 13 },
    captiveConfig: {
      charIds: ['kenta_mock', 'noah_mock', 'captive_a', 'captive_b', 'captive_c', 'captive_d'],
      escapeCharIds: ['captive_a', 'captive_b', 'captive_c', 'captive_d'],
      fullRewardBexp: 240,
      standardRewardBexp: 120,
      fullRewardItemId: 'angelic_robe',
    },
    escapeTiles: [{ x: 4, y: 15 }, { x: 5, y: 15 }],
  };
}

function makeUnit(overrides: Partial<Unit> & { uid: string; charId: string; x: number; y: number }): Unit {
  return {
    name: overrides.charId,
    classId: 'soldier',
    faction: 'ally_npc',
    level: 8,
    exp: 0,
    stats: { hp: 24, str: 15, mag: 0, skl: 10, spd: 10, lck: 5, def: 6, res: 4, cha: 5, con: 6 },
    maxHp: 24,
    hp: 24,
    mov: 4,
    weapons: [{ itemId: 'steel_sword', uses: 20 }],
    items: [],
    inventory: [{ itemId: 'steel_sword', uses: 20 }],
    equippedWeaponIndex: 0,
    wlv: 5,
    wlvGrowth: 30,
    winPoints: 0,
    traits: [],
    weaponTypes: ['sword'],
    promotionStage: 0,
    skillIds: [],
    colorTheme: '#22c55e',
    isLord: false,
    isBoss: false,
    acted: false,
    alive: true,
    goldDrop: 0,
    growthRates: {},
    portrait: '',
    ...overrides,
  };
}

describe('W4-02 潛行警戒、鐵柵開鎖／破壞與俘虜脫出結算', () => {
  it('前 2 回合警戒區內敵軍待機，Turn 2 敵方結束自動解除警戒並切換為 aggressive', () => {
    const base = loadGameData('chapter01');
    const chapter = makeStealthGateChapter();
    const state = createGame({ ...base, chapter });
    const dormant = state.units.find((u) => u.faction === 'enemy' && u.y === 8)!;

    expect(isStealthActive(state)).toBe(true);
    const d1 = decideAi(state.data, state.data.chapter, state.units, dormant, {
      stealthActive: isStealthActive(state),
      alertLineY: chapter.stealthConfig!.alertLineY,
    });
    expect(d1.action).toBe('wait');
    expect(d1.moveTo).toEqual({ x: 4, y: 8 });

    // Turn 2 敵方結束後自動換班發現
    state.turn = 2;
    endFactionTurnStatuses(state, 'enemy');
    expect(state.stealthAlerted).toBe(true);
    expect(state.alertTurn).toBe(2);
    expect(dormant.ai).toBe('aggressive');

    // turn_or_alert 援軍於 alert+3 (=Turn 5) 即提前登場
    state.turn = 5;
    const reinf = applyReinforcements(state, undefined, 'enemy');
    expect(reinf.units.length).toBe(1);
  });

  it('盜賊免費開鎖鐵柵門、一般單位消耗 door_key，且開門後地形轉可通行並釋放俘虜', () => {
    const base = loadGameData('chapter01');
    const chapter = makeStealthGateChapter();
    const state = createGame({ ...base, chapter });
    const cap = makeUnit({ uid: 'cap_1', charId: 'captive_a', captiveGroup: 'cap_west', x: 4, y: 4 });
    state.units.push(cap);

    expect(moveCostOf(state.data, state.data.chapter, state.units[0], 4, 5)).toBe(99);

    // 盜賊免費開鎖
    const rogue = makeUnit({ uid: 'r1', charId: 'noah', classId: 'rogue', faction: 'player', x: 4, y: 6 });
    state.units.push(rogue);
    const chkRogue = canUnlockGate(state, rogue);
    expect(chkRogue.ok && chkRogue.free).toBe(true);
    const resRogue = unlockGate(state, rogue);
    expect(resRogue.ok).toBe(true);
    if (resRogue.ok) {
      expect(resRogue.consumedKey).toBe(false);
      expect(resRogue.releasedUids).toContain('cap_1');
    }
    expect(cap.ai).toBe('escape');
    expect(moveCostOf(state.data, state.data.chapter, rogue, 4, 5)).toBe(1);
    expect(state.stealthAlerted).toBe(true);
    // 共用原 chapter JSON 未被污染
    expect(chapter.map.terrain[5][4]).toBe('D');

    // 一般單位消耗 door_key
    const state2 = createGame({ ...base, chapter });
    const kai = state2.units.find((u) => u.charId === 'kai')!;
    kai.x = 4; kai.y = 6;
    kai.items = [{ itemId: 'door_key', uses: 1 }];
    kai.inventory = [...kai.weapons, ...kai.items];
    const resKey = unlockGate(state2, kai);
    expect(resKey.ok).toBe(true);
    if (resKey.ok) expect(resKey.consumedKey).toBe(true);
    expect(kai.items.some((i) => i.itemId === 'door_key')).toBe(false);
  });

  it('鐵柵門可物理破壞（HP 25 / DEF 8，無法反擊），歸零開門並解除警戒', () => {
    const base = loadGameData('chapter01');
    const chapter = makeStealthGateChapter();
    const state = createGame({ ...base, chapter });
    const kai = state.units.find((u) => u.charId === 'kai')!;
    kai.x = 4; kai.y = 6;
    kai.stats.str = 20;
    const hpBefore = kai.hp;

    const r1 = attackGate(state, kai, 'gate_west');
    expect(r1.ok).toBe(true);
    expect(kai.hp).toBe(hpBefore); // 無法反擊
    expect(state.stealthAlerted).toBe(true);

    if (r1.ok && !r1.destroyed) {
      const r2 = attackGate(state, kai, 'gate_west');
      expect(r2.ok && r2.destroyed).toBe(true);
    }
    expect(state.gates!['gate_west'].open).toBe(true);
    expect(moveCostOf(state.data, state.data.chapter, kai, 4, 5)).toBe(1);
  });

  it('俘虜 escape AI 朝脫出點移動不攻擊，且 6 人存活分級 BEXP 正確（全滅不 Game Over）', () => {
    const base = loadGameData('chapter01');
    const chapter = makeStealthGateChapter();
    const state = createGame({ ...base, chapter });
    triggerStealthAlert(state, 'test');

    const captives = chapter.captiveConfig!.charIds.map((cid, i) =>
      makeUnit({
        uid: `c_${i}`,
        charId: cid,
        x: 4,
        y: 12,
        ai: i >= 2 ? 'escape' : undefined,
      }),
    );
    state.units.push(...captives);

    // escape AI 應朝 (4,15) 拉近距離
    const esc = captives[2];
    const d = decideAi(state.data, state.data.chapter, state.units, esc, {
      escapeTiles: chapter.escapeTiles,
    });
    expect(d.targetUid).toBeUndefined();
    expect(manhattan(d.moveTo, { x: 4, y: 15 })).toBeLessThan(manhattan(esc, { x: 4, y: 15 }));

    // 抵達脫出格計為安全脫出
    esc.x = 4; esc.y = 15;
    expect(checkUnitEscaped(state, esc)).toBe(true);
    expect(esc.escaped).toBe(true);

    // 6/6 滿額獎勵
    const r6 = evaluateCaptiveSurvivors(state);
    expect(r6.survived).toBe(6);
    expect(r6.tier).toBe('full');
    expect(r6.bonusBexp).toBe(240);
    expect(r6.bonusItemId).toBe('angelic_robe');
    expect(calculateChapterBexp(state).items.some((it) => it.label.includes('俘虜全數生還'))).toBe(true);

    // 4/6 標準獎勵
    captives[4].alive = false; captives[4].escaped = false;
    captives[5].alive = false; captives[5].escaped = false;
    const r4 = evaluateCaptiveSurvivors(state);
    expect(r4.survived).toBe(4);
    expect(r4.tier).toBe('standard');
    expect(r4.bonusBexp).toBe(120);

    // 0/6 無額外獎勵，不 Game Over
    for (const c of captives) { c.alive = false; c.escaped = false; }
    const r0 = evaluateCaptiveSurvivors(state);
    expect(r0.survived).toBe(0);
    expect(r0.tier).toBe('none');
    expect(r0.bonusBexp).toBe(0);
  });
});
