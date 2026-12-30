import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/data/loader';
import {
  createGame,
  checkVictory,
  canTriggerMioAureliaTalk,
  triggerMioAureliaClash,
} from '../src/core/state';
import { forecast, resolveCombat } from '../src/core/combat';
import { overloadCountdownView } from '../src/core/battleUx';
import { newCampaign, defeatReasonText } from '../src/core/campaign';
import { Rng } from '../src/core/rng';
import type { ChapterDef, Unit } from '../src/core/types';

function makeFurnaceChapter(): ChapterDef {
  return {
    id: 'chapter06',
    title: 'W4-03 Test',
    map: {
      width: 10,
      height: 10,
      terrain: Array.from({ length: 10 }, () => '.'.repeat(10)),
      legend: { '.': 'plain' },
    },
    playerDeploy: [{ characterId: 'kai', x: 5, y: 3 }],
    allyNpcs: [],
    enemies: [],
    victory: { type: 'destroy_object', targetCharId: 'furnace_core' },
    defeat: { type: 'lord_or_turn_limit', charIds: ['kai'] },
    turnLimit: 18,
    turnWarningStart: 15,
    events: [],
  };
}

function makeUnit(overrides: Partial<Unit> & { uid: string; charId: string; x: number; y: number }): Unit {
  return {
    name: overrides.charId,
    classId: 'soldier',
    faction: 'enemy',
    level: 12,
    exp: 0,
    stats: { hp: 60, str: 15, mag: 10, skl: 10, spd: 0, lck: 0, def: 10, res: 8, cha: 0, con: 20 },
    maxHp: 60,
    hp: 60,
    mov: 0,
    weapons: [{ itemId: 'steel_sword', uses: 20 }],
    items: [],
    inventory: [{ itemId: 'steel_sword', uses: 20 }],
    equippedWeaponIndex: 0,
    wlv: 5,
    wlvGrowth: 0,
    winPoints: 0,
    traits: [],
    weaponTypes: ['sword'],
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

describe('W4-03 熔爐核心、Turn 18 超載倒數與 FLAG_RIVAL4_CH06_MIO_CLASH 雙保險', () => {
  it('熔爐核心無法反擊、免疫暴擊與異常狀態，HP 歸 0 立即判定勝利', () => {
    const base = loadGameData('chapter01');
    const chapter = makeFurnaceChapter();
    const state = createGame({ ...base, chapter });
    const kai = state.units.find((u) => u.charId === 'kai')!;
    kai.x = 5; kai.y = 3;
    kai.stats.str = 14;
    kai.stats.spd = 0;
    kai.stats.skl = 30;
    kai.weapons = [{ itemId: 'steel_sword', uses: 20 }];
    kai.inventory = [...kai.weapons];
    // 測試免疫異常狀態
    const core = makeUnit({
      uid: 'furnace_core',
      charId: 'furnace_core',
      x: 5,
      y: 2,
      maxHp: 60,
      hp: 60,
      isStructure: true,
      cannotCounter: true,
      immuneToCrit: true,
      immuneToStatus: true,
    });
    state.units.push(core);

    const fc = forecast(state.data, state.data.chapter, kai, core);
    expect(fc.defender).toBeNull();
    expect(fc.attacker.crit).toBe(0);

    const res = resolveCombat(state.data, state.data.chapter, kai, core, new Rng(1));
    expect(res.events.every((e) => !e.crit)).toBe(true);
    expect(res.events.every((e) => e.actorUid === kai.uid)).toBe(true);
    expect(core.statuses ?? []).toHaveLength(0);

    expect(checkVictory(state)).toBeNull();
    core.hp = 0;
    core.alive = false;
    expect(checkVictory(state)).toBe('victory');
  });

  it('Turn 18 超載倒數：Turn 15 起紅字警訊，超過 Turn 18 判定敗北', () => {
    const base = loadGameData('chapter01');
    const chapter = makeFurnaceChapter();
    const state = createGame({ ...base, chapter });
    const core = makeUnit({ uid: 'furnace_core', charId: 'furnace_core', x: 5, y: 2, isStructure: true });
    state.units.push(core);

    state.turn = 1;
    const v1 = overloadCountdownView(state);
    expect(v1.visible).toBe(true);
    expect(v1.remaining).toBe(18);
    expect(v1.warning).toBe(false);
    expect(v1.text).toBe('熔爐超載倒數：剩餘 18 回合');

    state.turn = 15;
    const v15 = overloadCountdownView(state);
    expect(v15.remaining).toBe(4);
    expect(v15.warning).toBe(true);

    state.turn = 18;
    expect(checkVictory(state)).toBeNull();

    state.turn = 19;
    expect(checkVictory(state)).toBe('defeat');
    expect(defeatReasonText(chapter, undefined, false, { turnLimitExceeded: true })).toContain('超載');
  });

  it('FLAG_RIVAL4_CH06_MIO_CLASH 雙保險互斥觸發（路徑 A 相鄰對話 / 路徑 B 戰前自動觸發）', () => {
    const base = loadGameData('chapter01');
    const chapter = makeFurnaceChapter();
    const state = createGame({ ...base, chapter });
    const campaign = newCampaign(base);
    const mio = makeUnit({ uid: 'mio', charId: 'mio', faction: 'player', x: 4, y: 4 });
    const aurelia = makeUnit({ uid: 'aurelia', charId: 'aurelia', faction: 'enemy', x: 5, y: 4 });
    state.units.push(mio, aurelia);

    // 路徑 A：相鄰可對話
    expect(canTriggerMioAureliaTalk(state, campaign, mio)?.uid).toBe('aurelia');
    const t1 = triggerMioAureliaClash(campaign);
    expect(t1.triggered).toBe(true);
    expect(t1.dialogueId).toBe('ch06_mio_aurelia');
    expect(campaign.flags?.FLAG_RIVAL4_CH06_MIO_CLASH).toBe(true);

    // 互斥：再觸發（或改走路徑 B）不重複播放
    expect(canTriggerMioAureliaTalk(state, campaign, mio)).toBeNull();
    const t2 = triggerMioAureliaClash(campaign);
    expect(t2.triggered).toBe(false);
  });
});
