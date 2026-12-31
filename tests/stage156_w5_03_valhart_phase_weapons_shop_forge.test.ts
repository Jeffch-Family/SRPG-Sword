import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/data/loader';
import {
  applyTurnPhaseAiSwitches,
  checkBossRetreat,
  createGame,
  restoreSuspend,
  startFactionTurn,
  startPlayerTurn,
} from '../src/core/state';
import { decideAi } from '../src/core/ai';
import { resolveCombat } from '../src/core/combat';
import { effectiveReqWlv } from '../src/core/growth';
import { craftRecipe } from '../src/core/forge';
import { newCampaign } from '../src/core/campaign';
import { saveSuspend, snapshotUnits } from '../src/core/save';
import { Rng } from '../src/core/rng';
import type { ChapterDef } from '../src/core/types';

function makeCh07PhaseSandbox(): ChapterDef {
  return {
    id: 'chapter07',
    title: 'W5-03 Test',
    map: {
      width: 12,
      height: 12,
      terrain: Array.from({ length: 12 }, () => '.'.repeat(12)),
      legend: { '.': 'plain' },
    },
    playerDeploy: [{ characterId: 'kai', x: 10, y: 5 }],
    allyNpcs: [],
    enemies: [
      {
        characterId: 'valhart',
        x: 2,
        y: 5,
        level: 17,
        ai: 'guard',
        activateTurn: 5,
        activateAi: 'aggressive',
        isBoss: true,
        retreatHpPercent: 35,
        inventory: ['oldland_greatsword', 'silver_lance'],
      },
      {
        characterId: 'soldier',
        x: 4,
        y: 4,
        level: 15,
        ai: 'guard_bridge',
        inventory: ['silver_lance'],
      },
    ],
    victory: { type: 'defeat_boss', bossIds: ['valhart'] },
    defeat: { type: 'lord', charIds: ['kai', 'mio'] },
    events: [],
  };
}

describe('W5-03 瓦爾哈特相位切換、guard_bridge、6 把新武器、Ch.07 商店與銀斧鍛冶配方', () => {
  it('瓦爾哈特 Turn 1–4 待機、Turn 5 自動轉 aggressive，且支援 suspend/restore 與 HP<=35% 撤退保護', () => {
    const base = loadGameData('chapter01');
    const chapter = makeCh07PhaseSandbox();
    const state = createGame({ ...base, chapter });
    const campaign = newCampaign(base);
    const valhart = state.units.find((u) => u.charId === 'valhart')!;
    const kai = state.units.find((u) => u.charId === 'kai')!;

    expect(valhart.ai).toBe('guard');
    expect(valhart.activateTurn).toBe(5);
    expect(valhart.activateAi).toBe('aggressive');

    // Turn 1–4 維持待機原地不動
    for (let t = 1; t <= 4; t++) {
      state.turn = t;
      startPlayerTurn(state);
      startFactionTurn(state, 'enemy');
      expect(valhart.ai).toBe('guard');
      const dec = decideAi(state.data, chapter, state.units, valhart);
      expect(dec.moveTo).toEqual({ x: 2, y: 5 });
    }

    // 中斷存檔與還原保留 activateTurn / activateAi
    const mem = new Map<string, string>();
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => { mem.set(k, v); },
      removeItem: (k: string) => { mem.delete(k); },
    };
    const saved = saveSuspend(storage, {
      campaign,
      chapterId: chapter.id,
      turn: 4,
      phase: 'player',
      units: snapshotUnits(state.units),
      eventsDone: [],
      bossDialogueDone: false,
      goldEarned: 0,
    });
    const restored = restoreSuspend(state.data, saved, 1);
    const rv = restored.units.find((u) => u.charId === 'valhart')!;
    expect(rv.activateTurn).toBe(5);
    expect(rv.activateAi).toBe('aggressive');

    // Turn 5 轉 aggressive 並朝我方推進
    restored.turn = 5;
    const switched = applyTurnPhaseAiSwitches(restored);
    expect(switched.map((u) => u.charId)).toContain('valhart');
    expect(rv.ai).toBe('aggressive');
    const dec5 = decideAi(restored.data, chapter, restored.units, rv);
    expect(dec5.moveTo.x).toBeGreaterThan(2);

    // HP <= 35% 單擊致命鎖 HP=1 並判定撤退
    valhart.maxHp = 50;
    valhart.hp = 18;
    kai.x = 3; kai.y = 5;
    kai.stats.str = 40;
    kai.stats.skl = 40;
    resolveCombat(state.data, chapter, kai, valhart, new Rng(1));
    expect(valhart.hp).toBe(1);
    expect(checkBossRetreat(valhart)).toBe(true);
    expect(valhart.retreated).toBe(true);
    expect(valhart.alive).toBe(false);
  });

  it('guard_bridge AI 在無敵軍入射程時原地守橋，有敵軍入射程時主動出擊', () => {
    const base = loadGameData('chapter01');
    const chapter = makeCh07PhaseSandbox();
    const state = createGame({ ...base, chapter });
    const guard = state.units.find((u) => u.charId === 'soldier')!;
    const kai = state.units.find((u) => u.charId === 'kai')!;

    kai.x = 11; kai.y = 11;
    const hold = decideAi(state.data, chapter, state.units, guard);
    expect(hold.moveTo).toEqual({ x: 4, y: 4 });
    expect(hold.targetUid).toBeUndefined();

    kai.x = 6; kai.y = 4;
    const strike = decideAi(state.data, chapter, state.units, guard);
    expect(strike.targetUid).toBe(kai.uid);
  });

  it('6 把新武器數值對齊 docs/WEAPONS_SPEC.md', () => {
    const data = loadGameData('chapter01');
    const expected = {
      azure_flame_tome: { type: 'fire', might: 12, hit: 85, crit: 5, weight: 8, range: [1, 2], uses: 25, reqWlv: 8, price: 2400, magic: true },
      oldland_greatsword: { type: 'sword', might: 18, hit: 85, crit: 15, weight: 12, range: [1, 1], uses: 40, reqWlv: 11, price: 0, exclusiveCharId: 'valhart' },
      silver_axe: { type: 'axe', might: 15, hit: 70, crit: 5, weight: 12, range: [1, 1], uses: 25, reqWlv: 8, price: 2200 },
      silver_thunder: { type: 'thunder', might: 11, hit: 80, crit: 10, weight: 6, range: [1, 2], uses: 25, reqWlv: 8, price: 2400, magic: true },
      killer_lance: { type: 'lance', might: 11, hit: 75, crit: 30, weight: 10, range: [1, 1], uses: 25, reqWlv: 6, price: 1800 },
      killer_axe: { type: 'axe', might: 11, hit: 65, crit: 30, weight: 11, range: [1, 1], uses: 25, reqWlv: 6, price: 1800 },
    } as const;

    for (const [id, spec] of Object.entries(expected)) {
      const w = data.weapons.get(id);
      expect(w, `missing weapon ${id}`).toBeDefined();
      for (const [k, v] of Object.entries(spec)) {
        expect(w![k as keyof typeof w], `${id}.${k}`).toEqual(v);
      }
    }
    expect(effectiveReqWlv(data.weapons.get('oldland_greatsword')!)).toBe(11);
  });

  it('Ch.07 商店上架符合 stage56 紅線（naginata<3、禁 hammer/whip/ice）且鋼→銀斧鍛冶可執行', () => {
    const data = loadGameData('chapter01');
    const shop = data.shops.get('chapter07');
    expect(shop).toBeDefined();
    expect(shop!.armory.indexOf('naginata')).toBeGreaterThanOrEqual(0);
    expect(shop!.armory.indexOf('naginata')).toBeLessThan(3);
    for (const wId of shop!.armory) {
      const def = data.weapons.get(wId);
      expect(['hammer', 'whip', 'ice']).not.toContain(def?.type);
    }
    expect(shop!.stockLimits).toEqual({
      silver_sword: 3,
      silver_lance: 3,
      naginata: 3,
      silver_axe: 3,
      silver_bow: 3,
      silver_thunder: 2,
      killer_lance: 1,
      mend_staff: 3,
      elixir: 5,
      revive_potion: 1,
    });

    const recipe = data.forge!.recipes.find((r) => r.id === 'upgrade_steel_to_silver_axe');
    expect(recipe).toBeDefined();
    expect(recipe!.gold).toBe(725);
    expect(recipe!.chapterReq).toBe(6);

    const camp = newCampaign(data);
    camp.chapterId = 'chapter06';
    camp.gold = 2000;
    camp.convoy.push(
      { itemId: 'steel_axe', uses: 1 },
      { itemId: 'silver_ingot', uses: 1 },
      { itemId: 'silver_ingot', uses: 1 },
    );
    const res = craftRecipe(data, camp, 'upgrade_steel_to_silver_axe');
    expect(res.ok).toBe(true);
    expect(camp.gold).toBe(1275);
    expect(camp.convoy.some((i) => i.itemId === 'silver_axe' && i.uses === 25)).toBe(true);
  });
});
