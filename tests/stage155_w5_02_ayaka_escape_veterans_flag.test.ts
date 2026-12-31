import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/data/loader';
import {
  areVeteransBothAlive,
  canTriggerVeteransValhartBattle,
  canTriggerVeteransValhartTalk,
  checkVictory,
  createGame,
  recruitAllyOnTalk,
  restoreSuspend,
  triggerVeteransValhartFlag,
} from '../src/core/state';
import { resolveCombat } from '../src/core/combat';
import { newCampaign, syncPartyFromBattle } from '../src/core/campaign';
import { chapterObjectiveStatus, unitOverheadBadges } from '../src/core/battleUx';
import { saveSuspend, snapshotUnits } from '../src/core/save';
import { Rng } from '../src/core/rng';
import type { ChapterDef, Unit } from '../src/core/types';

function makeCh07Sandbox(): ChapterDef {
  return {
    id: 'chapter07',
    title: 'W5-02 Test',
    map: {
      width: 10,
      height: 10,
      terrain: Array.from({ length: 10 }, () => '.'.repeat(10)),
      legend: { '.': 'plain' },
    },
    playerDeploy: [
      { characterId: 'kai', x: 5, y: 5 },
      { characterId: 'barton', x: 2, y: 5 },
      { characterId: 'elena', x: 3, y: 5 },
    ],
    allyNpcs: [],
    enemies: [
      { characterId: 'valhart', x: 1, y: 5, faction: 'enemy', isBoss: true },
    ],
    victory: { type: 'defeat_boss', bossIds: ['valhart'] },
    defeat: { type: 'lord', charIds: ['kai', 'mio'] },
    events: [],
  };
}

function makeFakeUnit(overrides: Partial<Unit> & { uid: string; charId: string; x: number; y: number }): Unit {
  return {
    name: overrides.charId,
    classId: 'mage',
    faction: 'ally_npc',
    level: 14,
    exp: 0,
    stats: { hp: 20, str: 3, mag: 18, skl: 14, spd: 14, lck: 9, def: 2, res: 5, cha: 10, con: 6 },
    maxHp: 20,
    hp: 20,
    mov: 5,
    weapons: [{ itemId: 'fire_tome', uses: 20 }],
    items: [],
    inventory: [{ itemId: 'fire_tome', uses: 20 }],
    equippedWeaponIndex: 0,
    wlv: 9,
    wlvGrowth: 50,
    winPoints: 0,
    traits: [],
    weaponTypes: ['fire'],
    promotionStage: 1,
    skillIds: [],
    colorTheme: '#e11d48',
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

describe('W5-02 綾香未入隊防呆脫逃與 FLAG_RIVAL3_CH07_VETERANS 雙保險', () => {
  it('escapeBeforeRecruit 友軍遭擊倒改判重傷脫逃（鎖 HP=1、不加 W.P.、不 Game Over、不進 deadUnits）', () => {
    const base = loadGameData('chapter01');
    const chapter = makeCh07Sandbox();
    const state = createGame({ ...base, chapter });
    const campaign = newCampaign(base, 'classic');

    const ayaka = makeFakeUnit({
      uid: 'ayaka',
      charId: 'ayaka',
      faction: 'ally_npc',
      x: 5,
      y: 6,
      hp: 5,
      maxHp: 31,
      escapeBeforeRecruit: true,
    });
    const scout = makeFakeUnit({
      uid: 'scout',
      charId: 'enemy_archer',
      classId: 'archer',
      faction: 'enemy',
      x: 5,
      y: 8,
      stats: { hp: 30, str: 20, mag: 0, skl: 30, spd: 20, lck: 10, def: 10, res: 10, cha: 0, con: 8 },
      weapons: [{ itemId: 'steel_bow', uses: 20 }],
      inventory: [{ itemId: 'steel_bow', uses: 20 }],
      weaponTypes: ['bow'],
    });
    state.units.push(ayaka, scout);

    const res = resolveCombat(state.data, chapter, scout, ayaka, new Rng(7));
    expect(res.events.some((e) => e.escapedBeforeRecruit)).toBe(true);
    expect(ayaka.hp).toBe(1);
    expect(ayaka.alive).toBe(false);
    expect(ayaka.escaped).toBe(true);
    expect(ayaka.retreated).toBe(true);
    expect(scout.winPoints).toBe(0);
    expect(checkVictory(state)).toBeNull();

    // 經典模式結算不加入 deadUnits 也不加入 party
    syncPartyFromBattle(campaign, state.units);
    expect(campaign.deadUnits ?? []).not.toContain('ayaka');
    expect(campaign.party.some((m) => m.charId === 'ayaka')).toBe(false);
  });

  it('綾香由蒼真相鄰招募後清除 escapeBeforeRecruit，並支援 suspend/restore 保留旗標', () => {
    const base = loadGameData('chapter01');
    const chapter = makeCh07Sandbox();
    const state = createGame({ ...base, chapter });
    const campaign = newCampaign(base);
    const kai = state.units.find((u) => u.charId === 'kai')!;
    const ayaka = makeFakeUnit({
      uid: 'ayaka',
      charId: 'ayaka',
      faction: 'ally_npc',
      x: 5,
      y: 6,
      escapeBeforeRecruit: true,
    });
    state.units.push(ayaka);

    expect(unitOverheadBadges(state, campaign, ayaka).talk).toBe(true);
    expect(chapterObjectiveStatus(state, campaign).talks.some((t) => t.includes('綾香'))).toBe(true);

    // 驗證中斷存檔保留 escapeBeforeRecruit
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
      eventsDone: [],
      bossDialogueDone: false,
      goldEarned: 0,
    });
    // 借用既有角色避免 restoreSuspend 找不到 ayaka（正式資料於 W5-04 入庫）
    const origId = saved.units.find((u) => u.uid === 'ayaka')!;
    origId.charId = 'lise';
    const restored = restoreSuspend(state.data, saved, 1);
    expect(restored.units.find((u) => u.uid === 'ayaka')?.escapeBeforeRecruit).toBe(true);

    expect(recruitAllyOnTalk(state, kai, ayaka)).toBe(true);
    expect(ayaka.faction).toBe('player');
    expect(ayaka.escapeBeforeRecruit).toBe(false);
    expect(unitOverheadBadges(state, campaign, ayaka).talk).toBe(false);
  });

  it('FLAG_RIVAL3_CH07_VETERANS 雙保險：須 barton+elena 皆存活，路徑 A/B 互斥觸發且同步頭頂標記', () => {
    const base = loadGameData('chapter01');
    const chapter = makeCh07Sandbox();
    const state = createGame({ ...base, chapter });
    const campaign = newCampaign(base);
    const barton = state.units.find((u) => u.charId === 'barton')!;
    const elena = state.units.find((u) => u.charId === 'elena')!;
    const valhart = state.units.find((u) => u.charId === 'valhart')!;

    expect(areVeteransBothAlive(state)).toBe(true);
    expect(canTriggerVeteransValhartTalk(state, campaign, barton)?.uid).toBe('valhart');
    expect(canTriggerVeteransValhartBattle(state, campaign, elena, valhart)).toBe(true);
    expect(unitOverheadBadges(state, campaign, valhart).talk).toBe(true);
    expect(chapterObjectiveStatus(state, campaign).talks.some((t) => t.includes('瓦爾哈特'))).toBe(true);

    // 任一老兵倒下即不可觸發
    elena.alive = false;
    expect(areVeteransBothAlive(state)).toBe(false);
    expect(canTriggerVeteransValhartTalk(state, campaign, barton)).toBeNull();
    expect(canTriggerVeteransValhartBattle(state, campaign, barton, valhart)).toBe(false);
    expect(unitOverheadBadges(state, campaign, valhart).talk).toBe(false);

    // 恢復存活，互斥觸發一次後不再重複觸發
    elena.alive = true;
    const t1 = triggerVeteransValhartFlag(campaign);
    expect(t1).toEqual({ triggered: true, dialogueId: 'ch07_veterans_valhart' });
    expect(campaign.flags?.FLAG_RIVAL3_CH07_VETERANS).toBe(true);
    expect(canTriggerVeteransValhartTalk(state, campaign, barton)).toBeNull();
    expect(canTriggerVeteransValhartBattle(state, campaign, barton, valhart)).toBe(false);
    expect(unitOverheadBadges(state, campaign, valhart).talk).toBe(false);
    expect(triggerVeteransValhartFlag(campaign).triggered).toBe(false);
  });
});
