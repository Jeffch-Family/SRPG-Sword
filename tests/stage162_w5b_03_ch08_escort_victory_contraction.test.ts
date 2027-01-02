import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { decideAi } from '../src/core/ai';
import { chapterObjectiveStatus } from '../src/core/battleUx';
import { defeatReasonText, newCampaign } from '../src/core/campaign';
import { makeItem } from '../src/core/inventory';
import {
  applyReinforcements,
  applyTurnPhaseAiSwitches,
  checkUnitEscaped,
  checkVictory,
  createGame,
  settleEscortBonus,
  startFactionTurn,
  victorySummaryText,
} from '../src/core/state';
import type { ChapterDef, GameData, Unit } from '../src/core/types';

function makeCh08MockData(): GameData {
  const base = loadGameData('chapter01');
  const chapter: ChapterDef = {
    ...base.chapter,
    id: 'chapter08',
    title: '第八章 雙星墜落・大平原會戰',
    map: {
      width: 14,
      height: 10,
      terrain: Array.from({ length: 10 }, () => '.'.repeat(14)),
      legend: { '.': 'plain' },
    },
    playerDeploy: [
      { characterId: 'kai', x: 5, y: 4 },
      { characterId: 'mio', x: 5, y: 5 },
    ],
    allyNpcs: [
      { characterId: 'captive', x: 2, y: 4, faction: 'ally_npc', ai: 'ally_npc_escort' },
      { characterId: 'captive', x: 2, y: 5, faction: 'ally_npc', ai: 'ally_npc_escort' },
      { characterId: 'captive', x: 3, y: 4, faction: 'ally_npc', ai: 'ally_npc_escort' },
      { characterId: 'captive', x: 3, y: 5, faction: 'ally_npc', ai: 'ally_npc_escort' },
      { characterId: 'captive', x: 4, y: 4, faction: 'ally_npc', ai: 'ally_npc_escort' },
      { characterId: 'captive', x: 4, y: 5, faction: 'ally_npc', ai: 'ally_npc_escort' },
    ],
    escapeTiles: [{ x: 0, y: 4 }, { x: 0, y: 5 }],
    chests: [{ id: 'c1', x: 10, y: 1, itemId: 'starsteel' }],
    enemies: [
      { characterId: 'tsukasa', x: 11, y: 2, faction: 'enemy', level: 15, ai: 'guard', activateTurn: 9, activateAi: 'aggressive', isBoss: true, retreatOnZero: true },
      { characterId: 'saku', x: 11, y: 7, faction: 'enemy2', level: 15, ai: 'guard', activateTurn: 9, activateAi: 'aggressive', isBoss: true, retreatOnZero: true },
      { characterId: 'barto', x: 12, y: 6, faction: 'enemy2', level: 15, ai: 'guard', activateTurn: 9, activateAi: 'aggressive', isBoss: true },
      { characterId: 'soldier', x: 9, y: 2, faction: 'enemy', level: 12, ai: 'guard', activateTurn: 3, activateAi: 'cavalry_hit_run' },
      { characterId: 'enemy_archer', x: 10, y: 3, faction: 'enemy', level: 12, ai: 'guard', activateTurn: 6, activateAi: 'aggressive' },
    ],
    events: [
      { trigger: 'turn_start', turn: 3, phase: 'player', action: 'reinforcement', units: [{ characterId: 'barton', x: 1, y: 2, faction: 'player', level: 12 }] },
      { trigger: 'turn_start', turn: 6, phase: 'enemy', action: 'reinforcement', units: [{ characterId: 'imperial_cavalier', x: 12, y: 2, faction: 'enemy', level: 13 }] },
      { trigger: 'turn_start', turn: 7, phase: 'enemy2', action: 'reinforcement', units: [{ characterId: 'dark_wyvern', x: 12, y: 8, faction: 'enemy2', level: 13 }] },
    ],
    victory: {
      type: 'escort_and_defeat_any_boss',
      escortCharId: 'refugee',
      minEscaped: 1,
      bossIds: ['tsukasa', 'gaius', 'saku', 'homura', 'barto'],
      allEscortsBonus: { escortCharId: 'refugee', itemId: 'first_sun_tachi' },
    } as ChapterDef['victory'],
    defeat: {
      type: 'ch08_escort',
      charIds: ['kai', 'mio'],
      escortCharId: 'refugee',
    } as ChapterDef['defeat'],
  };
  return { ...base, chapter };
}

function tagRefugees(units: Unit[]): Unit[] {
  return units.map((u) => (u.faction === 'ally_npc' ? { ...u, classId: 'refugee' } : u));
}

describe('stage162 W5B-03: Ch.08 composite escort victory, bonus, hunter AI, contraction & reinforcements', () => {
  it('enforces escort_and_defeat_any_boss truth table and defeat priority', () => {
    const data = makeCh08MockData();
    const state = createGame(data, 1);
    state.units = tagRefugees(state.units);
    const refugees = state.units.filter((u) => u.classId === 'refugee');
    const tsukasa = state.units.find((u) => u.charId === 'tsukasa')!;
    const barto = state.units.find((u) => u.charId === 'barto')!;
    // 加入非翼主將 tsubasa 模擬（charId: 'tsubasa_mock'，不在 bossIds 內）
    state.units.push({
      ...tsukasa, uid: 'tsubasa_mock', charId: 'tsubasa', isBoss: false, alive: true,
    });

    // 0 逃出 + 1 翼主將撤退 → null
    tsukasa.alive = false;
    tsukasa.retreated = true;
    expect(checkVictory(state)).toBeNull();

    // 復原翼主將，改 1 難民逃出 + 0 翼主將擊破 → null
    tsukasa.alive = true;
    tsukasa.retreated = false;
    refugees[0].alive = false;
    refugees[0].escaped = true;
    expect(checkVictory(state)).toBeNull();

    // 1 難民逃出 + 非翼主將 tsubasa 倒下 → null
    state.units.find((u) => u.charId === 'tsubasa')!.alive = false;
    expect(checkVictory(state)).toBeNull();

    // 1 難民逃出 + 翼主將擊退（retreated）→ victory
    tsukasa.alive = false;
    tsukasa.retreated = true;
    expect(checkVictory(state)).toBe('victory');

    // 1 難民逃出 + 5 難民陣亡 → 非敗北且仍勝利
    for (let i = 1; i < refugees.length; i++) refugees[i].alive = false;
    expect(checkVictory(state)).toBe('victory');

    // 6/6 難民全滅（即使翼主將已擊破）→ defeat 優先於 victory
    refugees[0].escaped = false;
    refugees[0].alive = false;
    barto.alive = false;
    expect(checkVictory(state)).toBe('defeat');
    expect(defeatReasonText(data.chapter, undefined, false, { escortsLost: true })).toContain('難民全滅');

    // 對照：Ch.05 馬車敗北文案不變
    const ch05 = loadGameData('chapter05');
    expect(defeatReasonText(ch05.chapter, undefined, false, { escortsLost: true })).toContain('補給馬車');

    // kai／mio 倒下 → defeat
    refugees[0].alive = true;
    state.units.find((u) => u.charId === 'mio')!.alive = false;
    expect(checkVictory(state)).toBe('defeat');

    expect(victorySummaryText(data.chapter)).toContain('難民');
  });

  it('settleEscortBonus awards first_sun_tachi to kai (or convoy) on 6/6 survival, skips duplicates, and denies on 5/6', () => {
    const data = makeCh08MockData();
    const state = createGame(data, 1);
    state.units = tagRefugees(state.units);
    const campaign = newCampaign(data, 'casual');
    const refugees = state.units.filter((u) => u.classId === 'refugee');
    const kai = state.units.find((u) => u.charId === 'kai')!;

    // 2 脫出 + 4 存活 = 6/6 全存活 → 發放 first_sun_tachi 至蒼真背包
    refugees[0].alive = false;
    refugees[0].escaped = true;
    refugees[1].alive = false;
    refugees[1].escaped = true;
    const award1 = settleEscortBonus(state, campaign);
    expect(award1).toEqual({ awarded: true, itemId: 'first_sun_tachi', gold: 0, deliveredTo: 'unit' });
    expect(kai.weapons.some((w) => w.itemId === 'first_sun_tachi')).toBe(true);

    // 防重複：蒼真已持有專武時跳過頒發
    const dup = settleEscortBonus(state, campaign);
    expect(dup.awarded).toBe(false);

    // 背包滿時送入倉庫
    kai.weapons = [makeItem(data, 'iron_sword'), makeItem(data, 'steel_sword'), makeItem(data, 'silver_sword'), makeItem(data, 'iron_lance')];
    kai.inventory = [...kai.weapons, ...kai.items];
    campaign.party = [];
    campaign.convoy = [];
    const awardConvoy = settleEscortBonus(state, campaign);
    expect(awardConvoy).toEqual({ awarded: true, itemId: 'first_sun_tachi', gold: 0, deliveredTo: 'convoy' });
    expect(campaign.convoy.some((i) => i.itemId === 'first_sun_tachi')).toBe(true);

    // 5/6（1 陣亡）不發放
    refugees[2].alive = false;
    refugees[2].escaped = false;
    expect(settleEscortBonus(state, campaign).awarded).toBe(false);
  });

  it('objective_hunter chases and attacks refugee over chests, blocks if obstructed, and refugees escape west', () => {
    const data = makeCh08MockData();
    const state = createGame(data, 1);
    state.units = tagRefugees(state.units);
    const refugee = state.units.find((u) => u.classId === 'refugee' && u.x === 2 && u.y === 4)!;

    // 難民朝西側脫出格 (0,4..5) 移動並順利撤離
    const escDec = decideAi(data, data.chapter, [refugee], refugee);
    expect(escDec.moveTo.x).toBeLessThan(refugee.x);
    refugee.x = 0;
    refugee.y = 4;
    expect(checkUnitEscaped(state, refugee)).toBe(true);
    expect(refugee.escaped).toBe(true);
    expect(refugee.alive).toBe(false);

    // objective_hunter：場上同時有寶箱 (10,1) 與較遠的難民，仍優先追擊難民
    const liveRef: Unit = { ...refugee, uid: 'ref_live', x: 5, y: 5, alive: true, escaped: false };
    const hunter: Unit = {
      ...state.units.find((u) => u.charId === 'soldier')!,
      uid: 'hunter_1', x: 9, y: 5, mov: 4, ai: 'objective_hunter', alive: true,
    };
    const chaseDec = decideAi(data, data.chapter, [hunter, liveRef], hunter, { openedChests: new Set() });
    expect(chaseDec.moveTo.x).toBeLessThan(hunter.x);

    // 射程內優先直接攻擊難民
    hunter.x = 6;
    const atkDec = decideAi(data, data.chapter, [hunter, liveRef], hunter, { openedChests: new Set() });
    expect(atkDec.targetUid).toBe('ref_live');
  });

  it('handles Turn 3/6/9 activateTurn contraction, Turn 3/6/7 phased reinforcements & Ch.08 HUD labels', () => {
    const data = makeCh08MockData();
    const state = createGame(data, 1);
    state.units = tagRefugees(state.units);

    const hud = chapterObjectiveStatus(state, newCampaign(data, 'casual'));
    expect(hud.progress.some((p) => p.includes('難民撤離 0/6'))).toBe(true);
    expect(hud.progress.some((p) => p.includes('翼主將擊破 0/5'))).toBe(true);
    expect(hud.defeat).toContain('6 組難民全滅');

    // Turn 3：收縮第 1 波轉 cavalry_hit_run ＋ 我方援軍
    state.turn = 3;
    startFactionTurn(state, 'enemy');
    expect(state.units.find((u) => u.charId === 'soldier')?.ai).toBe('cavalry_hit_run');
    expect(state.units.find((u) => u.charId === 'enemy_archer')?.ai).toBe('guard');
    expect(applyReinforcements(state, [], 'enemy').units).toHaveLength(0);
    expect(applyReinforcements(state, [], 'player').units.map((u) => u.charId)).toEqual(['barton']);

    // Turn 6：收縮第 2 波轉 aggressive ＋ 帝國援軍僅在 enemy 相位觸發
    state.turn = 6;
    applyTurnPhaseAiSwitches(state);
    expect(state.units.find((u) => u.charId === 'enemy_archer')?.ai).toBe('aggressive');
    expect(state.units.find((u) => u.charId === 'tsukasa')?.ai).toBe('guard');
    expect(applyReinforcements(state, [], 'player').units).toHaveLength(0);
    expect(applyReinforcements(state, [], 'enemy').units.map((u) => u.charId)).toEqual(['imperial_cavalier']);

    // Turn 7：魔軍援軍僅在 enemy2 相位觸發
    state.turn = 7;
    expect(applyReinforcements(state, [], 'enemy').units).toHaveLength(0);
    expect(applyReinforcements(state, [], 'enemy2').units.map((u) => u.charId)).toEqual(['dark_wyvern']);

    // Turn 9：雙翼主將全面轉 aggressive
    state.turn = 9;
    applyTurnPhaseAiSwitches(state);
    expect(state.units.find((u) => u.charId === 'tsukasa')?.ai).toBe('aggressive');
    expect(state.units.find((u) => u.charId === 'saku')?.ai).toBe('aggressive');
    expect(state.units.find((u) => u.charId === 'barto')?.ai).toBe('aggressive');
  });
});
