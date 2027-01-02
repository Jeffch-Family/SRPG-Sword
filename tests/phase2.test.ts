import { describe, it, expect } from 'vitest';
import { loadGameData, setChapter } from '../src/data/loader';
import { newCampaign, syncPartyFromBattle, nextChapterId } from '../src/core/campaign';
import { buyItem, sellItem } from '../src/core/shop';
import { canUse, depositToConvoy, makeItem, sellPrice, tradeItem, withdrawFromConvoy } from '../src/core/inventory';
import {
  clearSuspend, listSlots, loadFromSlot, loadSuspend, saveSuspend, saveToSlot, snapshotUnits,
  type StorageLike,
} from '../src/core/save';
import { createGame, restoreSuspend } from '../src/core/state';

function memStorage(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => { m.set(k, v); },
    removeItem: (k) => { m.delete(k); },
  };
}

describe('campaign / shop', () => {
  it('new campaign starts chapter01 with party and gold', () => {
    const data = loadGameData();
    const c = newCampaign(data);
    expect(c.chapterId).toBe('chapter01');
    expect(c.party.map((m) => m.charId)).toEqual(['kai', 'barton', 'nia', 'sister_mio', 'mio']);
    expect(c.gold).toBeGreaterThan(0);
    expect(nextChapterId('chapter01')).toBe('chapter02');
    expect(nextChapterId('chapter02')).toBe('chapter03');
    expect(nextChapterId('chapter03')).toBe('chapter04');
    expect(nextChapterId('chapter04')).toBe('chapter05');
    expect(nextChapterId('chapter05')).toBe('chapter06');
    expect(nextChapterId('chapter06')).toBe('chapter07');
    expect(nextChapterId('chapter07')).toBe('chapter08');
    expect(nextChapterId('chapter08')).toBeNull();
  });
  it('buy deducts gold and sends item to convoy; insufficient gold fails', () => {
    const data = loadGameData();
    const c = newCampaign(data);
    const gold0 = c.gold; const convoy0 = c.convoy.length;
    expect(buyItem(data, c, 'iron_sword').ok).toBe(true);
    expect(c.gold).toBe(gold0 - 460);
    expect(c.convoy.length).toBe(convoy0 + 1);
    expect(buyItem(data, c, 'steel_sword').ok).toBe(false); // 第一章未販售
    c.gold = 10;
    const r = buyItem(data, c, 'iron_axe');
    expect(r.ok).toBe(false);
    expect(c.gold).toBe(10);
  });
  it('buy to member with space; sell by durability', () => {
    const data = loadGameData();
    const c = newCampaign(data);
    const kai = c.party[0];
    const n = kai.inventory.length;
    expect(buyItem(data, c, 'vulnerary', kai).ok).toBe(true);
    expect(kai.inventory.length).toBe(n + 1);
    // 賣半耐久鐵劍：460 * 20/40 / 2 = 115
    kai.inventory[0].uses = 20;
    expect(sellPrice(data, kai.inventory[0])).toBe(115);
    const gold0 = c.gold;
    expect(sellItem(data, c, { kind: 'member', member: kai, index: 0 })).toBe(115);
    expect(c.gold).toBe(gold0 + 115);
    expect(sellItem(data, c, { kind: 'convoy', index: 99 })).toBe(-1);
  });
});

describe('inventory / convoy', () => {
  it('trade, give, equip-order, deposit/withdraw with limits', () => {
    const data = loadGameData();
    const c = newCampaign(data);
    const [kai, barton] = c.party;
    // 交換
    const kaiFirst = kai.inventory[0].itemId;
    expect(tradeItem(kai, 0, barton, 0)).toBe(true);
    expect(barton.inventory[0].itemId).toBe(kaiFirst);
    // 單向給予
    expect(tradeItem(barton, 0, kai, -1)).toBe(true);
    expect(kai.inventory.some((i) => i.itemId === kaiFirst)).toBe(true);
    // 同人調整順序＝裝備（#22武器欄第0格）
    const wIdx = kai.inventory.findIndex((i) => i.itemId === 'iron_sword');
    expect(tradeItem(kai, wIdx, kai, 0)).toBe(true);
    expect(kai.inventory[0].itemId).toBe('iron_sword');
    expect(kai.weapons[0].itemId).toBe('iron_sword');
    // 倉庫存取
    const before = kai.inventory.length;
    expect(depositToConvoy(kai, 0, c.convoy)).toBe(true);
    expect(kai.inventory.length).toBe(before - 1);
    expect(withdrawFromConvoy(kai, c.convoy, c.convoy.length - 1)).toBe(true);
    expect(kai.inventory.length).toBe(before);
    // #22道具欄滿(4)不可再取道具，但武器欄未滿仍可收武器（分欄不互搶）
    while (kai.items.length < 4) { const it = makeItem(data, 'vulnerary'); kai.items.push(it); kai.inventory.push(it); }
    expect(withdrawFromConvoy(kai, c.convoy, 0)).toBe(false); // convoy[0]=傷藥，道具欄滿
    expect(tradeItem(barton, 0, kai, -1)).toBe(true); // 武器進武器欄
    while (kai.weapons.length < 4) { const it = makeItem(data, 'iron_sword'); kai.weapons.push(it); kai.inventory.push(it); }
    expect(tradeItem(barton, 0, kai, -1)).toBe(false); // 武器欄也滿
  });
  it('canUse respects class weapons, items for everyone', () => {
    const data = loadGameData();
    expect(canUse(data, 'lord', 'iron_sword')).toBe(true);
    expect(canUse(data, 'lord', 'iron_lance')).toBe(false);
    expect(canUse(data, 'cleric', 'heal_staff')).toBe(true);
    expect(canUse(data, 'archer', 'vulnerary')).toBe(true);
  });
});

describe('save / suspend', () => {
  it('slot save/load roundtrip preserves campaign; empty slots null', () => {
    const data = loadGameData();
    const storage = memStorage();
    const c = newCampaign(data);
    c.gold = 1234;
    c.party[0].level = 7;
    c.party[0].inventory[0].uses = 13;
    saveToSlot(storage, 1, c);
    const loaded = loadFromSlot(storage, 1)!;
    expect(loaded.version).toBe(1);
    expect(loaded.campaign.gold).toBe(1234);
    expect(loaded.campaign.party[0].level).toBe(7);
    expect(loaded.campaign.party[0].inventory[0].uses).toBe(13);
    expect(listSlots(storage).map(Boolean)).toEqual([false, true, false]);
    // 深拷貝：改原物件不影響存檔
    c.gold = 0;
    expect(loadFromSlot(storage, 1)!.campaign.gold).toBe(1234);
  });
  it('suspend snapshot restores turn, positions, hp, acted', () => {
    const data = loadGameData();
    const c = newCampaign(data);
    const state = createGame(data, 5, { party: c.party });
    state.turn = 4;
    const kai = state.units.find((u) => u.uid === 'kai')!;
    kai.x = 5; kai.y = 8; kai.hp = 9; kai.acted = true;
    const storage = memStorage();
    saveSuspend(storage, {
      campaign: c, chapterId: 'chapter01', turn: state.turn, phase: 'player',
      units: snapshotUnits(state.units), eventsDone: [0],
      bossDialogueDone: true, goldEarned: 360,
    });
    const loaded = loadSuspend(storage)!;
    expect(loaded.goldEarned).toBe(360);
    const restored = restoreSuspend(data, loaded, 5);
    expect(restored.turn).toBe(4);
    expect(restored.reinforcementsDone.has(0)).toBe(true);
    const rk = restored.units.find((u) => u.uid === 'kai')!;
    expect([rk.x, rk.y, rk.hp, rk.acted]).toEqual([5, 8, 9, true]);
    clearSuspend(storage);
    expect(loadSuspend(storage)).toBeNull();
  });
  it('syncPartyFromBattle adds reinforcement member and persists growth', () => {
    const data = loadGameData();
    const c = newCampaign(data);
    const state = createGame(data, 5, { party: c.party });
    const kai = state.units.find((u) => u.uid === 'kai')!;
    kai.level = 5; kai.stats.str += 2; kai.inventory[0].uses = 30;
    syncPartyFromBattle(c, state.units);
    expect(c.party[0].level).toBe(5);
    expect(c.party[0].inventory[0].uses).toBe(30);
  });
  it('chapter02 loads and deploys', () => {
    const data = loadGameData('chapter02');
    expect(data.chapter.id).toBe('chapter02');
    const c = newCampaign(data);
    c.chapterId = 'chapter02';
    setChapter(data, 'chapter02');
    const state = createGame(data, 5, { party: c.party });
    expect(data.chapter.events.some((e) => e.turn === 5 && (e.units ?? []).some((u) => u.isBoss))).toBe(true); // B組黑羽Turn5登場
    expect(data.dialogues.get('ch02_opening')).toBeTruthy();
    expect(data.shops.get('chapter02')?.armory).toContain('steel_sword');
  });
});

describe('chapter01 deployment (regression: 4th member visible)', () => {
  it('deploys all 5 player units incl. sister_mio at unique in-bounds tiles', () => {
    const data = loadGameData('chapter01');
    const c = newCampaign(data);
    const slots = data.chapter.deploySlots ?? [];
    const deployment = c.party.map((m, i) => ({ charId: m.charId, x: slots[i].x, y: slots[i].y }));
    const state = createGame(data, 5, { deployment, party: c.party });
    const players = state.units.filter((u) => u.faction === 'player' && u.alive);
    expect(players.map((u) => u.charId).sort()).toEqual(['barton', 'kai', 'mio', 'nia', 'sister_mio']);
    const tiles = new Set(players.map((u) => `${u.x},${u.y}`));
    expect(tiles.size).toBe(5);
    for (const u of players) {
      expect(u.x).toBeGreaterThanOrEqual(0); expect(u.x).toBeLessThan(data.chapter.map.width);
      expect(u.y).toBeGreaterThanOrEqual(0); expect(u.y).toBeLessThan(data.chapter.map.height);
      expect(u.acted).toBe(false);
    }
    const mio = players.find((u) => u.charId === 'sister_mio')!;
    expect(mio).toBeDefined();
    expect(slots.length).toBeGreaterThanOrEqual(4);
  });
});
