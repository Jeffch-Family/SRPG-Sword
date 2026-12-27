import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { newCampaign } from '../src/core/campaign';
import { addToBag, makeItem } from '../src/core/inventory';
import { createGame, canOpenChest, openChest, restoreSuspend, chestKeyOf } from '../src/core/state';
import { saveSuspend, loadSuspend, snapshotUnits, type StorageLike } from '../src/core/save';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

function memStorage(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => { m.set(k, v); },
    removeItem: (k) => { m.delete(k); },
  };
}

describe('stage120 W1-04：關卡 chests、chest_key 消耗開鎖、獎勵發放與存檔持久化', () => {
  it('非潛行單位無 chest_key 不可開箱；持 chest_key 開箱消耗 1 次耐久並發放道具（滿欄轉倉庫）', () => {
    const data = loadGameData('chapter01');
    data.chapter = {
      ...data.chapter,
      chests: [
        { id: 'ch_chest_1', x: 2, y: 2, itemId: 'wind_tome' },
        { id: 'ch_chest_2', x: 3, y: 2, itemId: 'iron_whip', gold: 500 },
      ],
    };
    const campaign = newCampaign(data, 'casual');
    const state = createGame(data, 5);
    const kai = state.units.find((u) => u.charId === 'kai')!;
    kai.x = 2; kai.y = 2;

    // 尚無鑰匙 → 不可開箱
    expect(canOpenChest(state, kai).ok).toBe(false);
    expect(openChest(state, campaign, kai).ok).toBe(false);

    // 給予 1 把 2 次耐久的 chest_key → 開第 1 箱消耗為 1
    addToBag(data, kai, makeItem(data, 'chest_key'));
    const r1 = openChest(state, campaign, kai);
    expect(r1.ok).toBe(true);
    if (r1.ok) {
      expect(r1.consumedKey).toBe(true);
      expect(r1.itemId).toBe('wind_tome');
      expect(r1.deliveredTo).toBe('unit');
    }
    expect(kai.weapons.some((w) => w.itemId === 'wind_tome')).toBe(true);
    expect(kai.items.find((i) => i.itemId === 'chest_key')?.uses).toBe(1);
    // 不可重複開同一寶箱
    expect(canOpenChest(state, kai).ok).toBe(false);

    // 塞滿武器欄（4 格）再開第 2 箱 → 鑰匙歸零移除、武器自動轉入倉庫、金錢入帳
    while (kai.weapons.length < 4) addToBag(data, kai, makeItem(data, 'iron_sword'));
    kai.x = 3; kai.y = 2;
    const goldBefore = campaign.gold;
    const r2 = openChest(state, campaign, kai);
    expect(r2.ok).toBe(true);
    if (r2.ok) {
      expect(r2.consumedKey).toBe(true);
      expect(r2.deliveredTo).toBe('convoy');
      expect(r2.gold).toBe(500);
    }
    expect(kai.items.some((i) => i.itemId === 'chest_key')).toBe(false);
    expect(campaign.convoy.some((i) => i.itemId === 'iron_whip')).toBe(true);
    expect(campaign.gold).toBe(goldBefore + 500);
  });

  it('stealth 潛行職業可免鑰匙免費開箱', () => {
    const data = loadGameData('chapter01');
    data.classes.set('assassin_test', { id: 'assassin_test', name: '暗影斥候', movType: 'stealth', baseMov: 6, usableWeapons: ['sword'] });
    data.chapter = {
      ...data.chapter,
      chests: [{ x: 4, y: 4, itemId: 'vulnerary' }],
    };
    const campaign = newCampaign(data, 'casual');
    const state = createGame(data, 9);
    const scout = state.units.find((u) => u.charId === 'kai')!;
    scout.classId = 'assassin_test';
    scout.x = 4; scout.y = 4;

    const chk = canOpenChest(state, scout);
    expect(chk.ok).toBe(true);
    if (chk.ok) expect(chk.free).toBe(true);
    const res = openChest(state, campaign, scout);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.consumedKey).toBe(false);
    expect(state.openedChests.has(chestKeyOf({ x: 4, y: 4 }))).toBe(true);
  });

  it('中斷存檔保存與還原 openedChests，且相容舊版無 openedChests 存檔', () => {
    const data = loadGameData('chapter01');
    data.chapter = {
      ...data.chapter,
      chests: [{ id: 'mine_east', x: 5, y: 5, gold: 200 }],
    };
    const campaign = newCampaign(data, 'casual');
    const state = createGame(data, 13);
    state.openedChests.add('mine_east');

    const storage = memStorage();
    saveSuspend(storage, {
      campaign, chapterId: 'chapter01', turn: 3, phase: 'player',
      units: snapshotUnits(state.units),
      eventsDone: [], openedChests: [...state.openedChests],
      bossDialogueDone: false, goldEarned: 200,
    });
    const loaded = loadSuspend(storage)!;
    const restored = restoreSuspend(data, loaded, 13);
    expect(restored.openedChests.has('mine_east')).toBe(true);

    // 舊版中斷存檔缺 openedChests 不報錯
    const legacy = { ...loaded };
    delete legacy.openedChests;
    const restoredLegacy = restoreSuspend(data, legacy, 13);
    expect(restoredLegacy.openedChests.size).toBe(0);
  });

  it('src/main.ts 已接線開箱指令與中斷存檔 openedChests 持久化', () => {
    const main = read('src/main.ts');
    expect(main).toContain('canOpenChest(state, u)');
    expect(main).toContain('openChest(state, campaign, u)');
    expect(main).toContain('openedChests: [...state.openedChests]');
  });
});
