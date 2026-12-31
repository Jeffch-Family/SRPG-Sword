import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/data/loader';
import {
  applyReinforcements,
  canVisitVillage,
  checkVictory,
  createGame,
  findNearestOpenTile,
  nextActivePhase,
  restoreSuspend,
  startPlayerTurn,
  visitVillage,
} from '../src/core/state';
import { decideAi } from '../src/core/ai';
import { resolveCombat } from '../src/core/combat';
import { findBestApproachTile, smartClickDecision, targetsForWeapon } from '../src/core/grid';
import { defeatReasonText, newCampaign } from '../src/core/campaign';
import { applyRewind, chapterObjectiveStatus, createRewindHistory, pushRewindSnapshot } from '../src/core/battleUx';
import { saveSuspend, snapshotUnits } from '../src/core/save';
import { Rng } from '../src/core/rng';
import type { ChapterDef, Unit } from '../src/core/types';

function makeCh07Sandbox(): ChapterDef {
  return {
    id: 'chapter07',
    title: 'W5-01 Test',
    map: {
      width: 10,
      height: 10,
      terrain: [
        '..........',
        '..........',
        '....#.....',
        '..........',
        '..........',
        '..........',
        '..........',
        '..........',
        '..........',
        '..........',
      ],
      legend: { '.': 'plain', '#': 'wall' },
    },
    playerDeploy: [
      { characterId: 'kai', x: 3, y: 5 },
      { characterId: 'barton', x: 4, y: 5 },
      { characterId: 'elena', x: 5, y: 5 },
    ],
    allyNpcs: [
      {
        characterId: 'furnace_core',
        x: 5,
        y: 6,
        faction: 'ally_npc',
        isStructure: true,
        cannotCounter: true,
        immuneToCrit: true,
        immuneToStatus: true,
        cannotHeal: true,
      },
    ],
    enemies: [
      { characterId: 'boss_garem', x: 1, y: 1, faction: 'enemy', isBoss: true },
    ],
    villages: [
      { id: 'v_killer_axe', x: 6, y: 5, itemId: 'iron_axe', label: '鐵斧村莊' },
    ],
    objectiveTiles: [{ x: 5, y: 6 }],
    victory: { type: 'defeat_boss_and_protect', protectCharId: 'furnace_core', bossIds: ['boss_garem'] },
    defeat: { type: 'ch07_protect', charIds: ['kai', 'mio'], allFallenCharIds: ['barton', 'elena'], protectCharId: 'furnace_core' },
    events: [
      {
        trigger: 'turn_start',
        turn: 9,
        phase: 'player',
        action: 'reinforcement',
        condition: { type: 'unit_hp_below', charId: 'furnace_core', hpBelow: 40 },
        units: [
          { characterId: 'soldier', x: 4, y: 2, faction: 'ally_npc' },
          { characterId: 'soldier', x: 3, y: 5, faction: 'ally_npc' },
        ],
      },
    ],
  };
}

function makeFakeUnit(overrides: Partial<Unit> & { uid: string; charId: string; x: number; y: number }): Unit {
  return {
    name: overrides.charId,
    classId: 'soldier',
    faction: 'enemy',
    level: 12,
    exp: 0,
    stats: { hp: 40, str: 14, mag: 8, skl: 10, spd: 8, lck: 5, def: 8, res: 6, cha: 0, con: 8 },
    maxHp: 40,
    hp: 40,
    mov: 5,
    weapons: [{ itemId: 'iron_lance', uses: 30 }],
    items: [],
    inventory: [{ itemId: 'iron_lance', uses: 30 }],
    equippedWeaponIndex: 0,
    wlv: 5,
    wlvGrowth: 0,
    winPoints: 0,
    traits: [],
    weaponTypes: ['lance'],
    promotionStage: 0,
    skillIds: [],
    colorTheme: '#ef4444',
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

describe('W5-01 糧倉護衛不可治療、複合勝敗、Turn 9 條件援軍與村莊免費領取', () => {
  it('granary/isStructure 不可受杖治療、不受地形回復、不被 healer AI 選中，且 nextActivePhase 跳過純建築陣營', () => {
    const base = loadGameData('chapter01');
    const chapter = makeCh07Sandbox();
    const state = createGame({ ...base, chapter });
    const granary = state.units.find((u) => u.charId === 'furnace_core')!;
    expect(granary.cannotHeal).toBe(true);
    expect(granary.isStructure).toBe(true);
    granary.hp = 20;

    const healer = makeFakeUnit({
      uid: 'healer_1',
      charId: 'elena',
      faction: 'player',
      classId: 'cleric',
      x: 5,
      y: 7,
      weapons: [{ itemId: 'heal_staff', uses: 20 }],
      inventory: [{ itemId: 'heal_staff', uses: 20 }],
      weaponTypes: ['staff'],
    });
    state.units.push(healer);

    // 不可被法杖選中
    const staffDef = base.weapons.get('heal_staff')!;
    expect(targetsForWeapon(state.data, state.units, healer, staffDef, healer)).toHaveLength(0);
    expect(smartClickDecision(healer, granary, true)).toBe('inspect');
    expect(findBestApproachTile(state.data, chapter, state.units, healer, granary, 'heal')).toBeNull();

    // 直接呼叫 resolveCombat 仍鎖定治療量 = 0
    const res = resolveCombat(state.data, chapter, healer, granary, new Rng(1));
    expect(res.events[0]?.healed).toBe(0);
    expect(granary.hp).toBe(20);

    // healer AI 不將不可治療友軍當成傷患
    const npcHealer = makeFakeUnit({
      uid: 'npc_healer',
      charId: 'elena',
      faction: 'ally_npc',
      ai: 'healer',
      x: 4,
      y: 6,
      weapons: [{ itemId: 'heal_staff', uses: 20 }],
      inventory: [{ itemId: 'heal_staff', uses: 20 }],
      weaponTypes: ['staff'],
    });
    state.units.push(npcHealer);
    const healDecision = decideAi(state.data, chapter, state.units, npcHealer);
    expect(healDecision.action).not.toBe('heal');

    // 移除非建築 ally_npc 後，nextActivePhase 跳過 ally_npc 直接進入 enemy
    npcHealer.alive = false;
    state.phase = 'player';
    expect(nextActivePhase(state).phase).toBe('enemy');

    // 即使站在 fort 上，startPlayerTurn 也不會回復 cannotHeal 建築
    granary.faction = 'player';
    chapter.map.legend['F'] = 'fort';
    chapter.map.terrain[6] = '.....F....';
    startPlayerTurn(state);
    expect(granary.hp).toBe(20);
  });

  it('defeat_boss_and_protect 複合勝利與糧倉歸零／雙老兵撤退敗北優先', () => {
    const base = loadGameData('chapter01');
    const chapter = makeCh07Sandbox();
    const state = createGame({ ...base, chapter });
    const granary = state.units.find((u) => u.charId === 'furnace_core')!;
    const boss = state.units.find((u) => u.charId === 'boss_garem')!;
    const barton = state.units.find((u) => u.charId === 'barton')!;
    const elena = state.units.find((u) => u.charId === 'elena')!;

    expect(checkVictory(state)).toBeNull();
    const status = chapterObjectiveStatus(state);
    expect(status.progress.some((p) => p.includes('HP'))).toBe(true);

    // 單獨倒下 barton 不敗北
    barton.alive = false;
    expect(checkVictory(state)).toBeNull();

    // 擊退 Boss 且糧倉存活 -> 勝利
    boss.alive = false;
    expect(checkVictory(state)).toBe('victory');

    // 同時糧倉被毀 -> 敗北優先
    granary.alive = false;
    expect(checkVictory(state)).toBe('defeat');
    expect(defeatReasonText(chapter, undefined, false, { protectedObjectFallen: '糧倉' })).toContain('糧倉');

    // 糧倉存活但 barton + elena 同時撤退 -> 敗北
    granary.alive = true;
    elena.alive = false;
    expect(checkVictory(state)).toBe('defeat');
    expect(defeatReasonText(chapter, undefined, false, { allFallenPair: true })).toContain('巴頓與艾蕾娜');
  });

  it('objective_hunter 會在射程內主動攻擊站於目標格上的敵對建築', () => {
    const base = loadGameData('chapter01');
    const chapter = makeCh07Sandbox();
    const state = createGame({ ...base, chapter });
    const granary = state.units.find((u) => u.charId === 'furnace_core')!;
    const hunter = makeFakeUnit({
      uid: 'hunter_1',
      charId: 'soldier',
      faction: 'enemy',
      ai: 'objective_hunter',
      x: 5,
      y: 4,
    });
    state.units.push(hunter);
    const dec = decideAi(state.data, chapter, state.units, hunter, { objectiveTiles: [{ x: granary.x, y: granary.y }] });
    expect(dec.targetUid).toBe(granary.uid);
  });

  it('Turn 9 條件民兵援軍：HP >= 40 不觸發，HP < 40 觸發並以 BFS 避開牆格與佔位格', () => {
    const base = loadGameData('chapter01');
    const chapter = makeCh07Sandbox();
    const state = createGame({ ...base, chapter });
    const granary = state.units.find((u) => u.charId === 'furnace_core')!;
    granary.maxHp = 80;
    granary.hp = 40;
    state.turn = 9;

    // HP === 40 不觸發，也不標記 reinforcementsDone
    expect(applyReinforcements(state).units).toHaveLength(0);
    expect(state.reinforcementsDone.size).toBe(0);

    // HP === 39 觸發並避開牆格 (4,2) 與被 kai 佔用的 (3,5)
    granary.hp = 39;
    const res = applyReinforcements(state);
    expect(res.units).toHaveLength(2);
    expect(res.units.every((u) => !(u.x === 4 && u.y === 2))).toBe(true);
    expect(res.units.every((u) => !(u.x === 3 && u.y === 5))).toBe(true);
    const open = findNearestOpenTile(state, 4, 2, res.units[0]);
    expect(`${open.x},${open.y}`).not.toBe('4,2');
  });

  it('村莊格免鑰匙一次領取並支援 rewind 與 suspend 還原', () => {
    const base = loadGameData('chapter01');
    const chapter = makeCh07Sandbox();
    const state = createGame({ ...base, chapter });
    const campaign = newCampaign(base);
    const kai = state.units.find((u) => u.charId === 'kai')!;
    kai.x = 6; kai.y = 5;

    const history = createRewindHistory();
    pushRewindSnapshot(history, state, campaign, 'before_visit');

    expect(canVisitVillage(state, kai).ok).toBe(true);
    const vRes = visitVillage(state, campaign, kai);
    expect(vRes.ok).toBe(true);
    if (vRes.ok) {
      expect(vRes.itemId).toBe('iron_axe');
      expect(vRes.deliveredTo).toBe('unit');
    }
    expect(canVisitVillage(state, kai).ok).toBe(false);

    // Suspend / restore 保留 visitedVillages 與 cannotHeal
    const mem = new Map<string, string>();
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => { mem.set(k, v); },
      removeItem: (k: string) => { mem.delete(k); },
    };
    const saved = saveSuspend(storage, {
      campaign,
      chapterId: chapter.id,
      turn: state.turn,
      phase: state.phase,
      units: snapshotUnits(state.units),
      eventsDone: [...state.reinforcementsDone],
      openedChests: [...state.openedChests],
      visitedVillages: [...state.visitedVillages],
      bossDialogueDone: false,
      goldEarned: 0,
    });
    const restored = restoreSuspend(state.data, saved, 1);
    expect(restored.visitedVillages.has('v_killer_axe')).toBe(true);
    expect(restored.units.find((u) => u.charId === 'furnace_core')?.cannotHeal).toBe(true);

    // Rewind 還原至未拜訪
    const rw = applyRewind(history, state, campaign);
    expect(rw.ok).toBe(true);
    expect(canVisitVillage(state, kai).ok).toBe(true);
  });
});
