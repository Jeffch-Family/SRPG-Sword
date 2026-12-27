import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { newCampaign, hasStoryFlag } from '../src/core/campaign';
import {
  createGame,
  startPlayerTurn,
  checkVictory,
  minerCageRemainingTurns,
  canRescueMinerCage,
  rescueMinerCage,
  settleMinerCageFlags,
  restoreSuspend,
} from '../src/core/state';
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

const CH03_MINERS = [
  { id: 'miner_1', x: 3, y: 9, executeTurn: 6, label: '西南牢籠' },
  { id: 'miner_2', x: 10, y: 9, executeTurn: 9, label: '東南牢籠' },
  { id: 'miner_3', x: 2, y: 2, executeTurn: 12, label: '西北牢籠' },
  { id: 'miner_4', x: 10, y: 2, executeTurn: 15, label: '東北牢籠' },
];

describe('stage121 W1-05：礦工牢籠倒數、救援互動、全處決敗北與全救 Flag 寫入', () => {
  it('4 組礦工牢籠依 Turn 6/9/12/15 處決倒數，全數被處決時判定敗北', () => {
    const data = loadGameData('chapter01');
    data.chapter = { ...data.chapter, minerCages: CH03_MINERS };
    const state = createGame(data, 1);

    expect(minerCageRemainingTurns(state, CH03_MINERS[0])).toBe(5);
    expect(state.minerCages.miner_1).toBe('trapped');

    state.turn = 6; startPlayerTurn(state);
    expect(state.minerCages.miner_1).toBe('executed');
    expect(state.minerCages.miner_2).toBe('trapped');
    expect(checkVictory(state)).toBeNull();

    state.turn = 9; startPlayerTurn(state);
    expect(state.minerCages.miner_2).toBe('executed');
    state.turn = 12; startPlayerTurn(state);
    expect(state.minerCages.miner_3).toBe('executed');
    expect(checkVictory(state)).toBeNull();

    state.turn = 15; startPlayerTurn(state);
    expect(state.minerCages.miner_4).toBe('executed');
    // 全數處決立即敗北
    expect(checkVictory(state)).toBe('defeat');
  });

  it('相鄰或站上牢籠格可救援；僅全數救出才於過關結算寫入 FLAG_RIVAL3_CH03_SAVE_MINERS', () => {
    const data = loadGameData('chapter01');
    data.chapter = { ...data.chapter, minerCages: CH03_MINERS };
    const campaign = newCampaign(data, 'casual');
    const state = createGame(data, 2);
    const kai = state.units.find((u) => u.charId === 'kai')!;

    // 距離過遠無法救援
    kai.x = 0; kai.y = 0;
    expect(canRescueMinerCage(state, kai).ok).toBe(false);

    // 相鄰 1 格救出 miner_1（救出後即使過 Turn 6 也不會被處決）
    kai.x = 3; kai.y = 8;
    const r1 = rescueMinerCage(state, kai);
    expect(r1.ok).toBe(true);
    if (r1.ok) { expect(r1.rescuedCount).toBe(1); expect(r1.allRescued).toBe(false); }
    state.turn = 6; startPlayerTurn(state);
    expect(state.minerCages.miner_1).toBe('rescued');

    // 未全救時過關不寫入 Flag
    expect(settleMinerCageFlags(state, campaign)).toBe(false);
    expect(hasStoryFlag(campaign, 'FLAG_RIVAL3_CH03_SAVE_MINERS')).toBe(false);

    // 依序救出其餘 3 組
    kai.x = 10; kai.y = 9; expect(rescueMinerCage(state, kai).ok).toBe(true);
    kai.x = 2; kai.y = 2; expect(rescueMinerCage(state, kai).ok).toBe(true);
    kai.x = 10; kai.y = 3;
    const r4 = rescueMinerCage(state, kai);
    expect(r4.ok).toBe(true);
    if (r4.ok) { expect(r4.rescuedCount).toBe(4); expect(r4.allRescued).toBe(true); }

    // 過關結算寫入 FLAG_RIVAL3_CH03_SAVE_MINERS = true
    expect(settleMinerCageFlags(state, campaign)).toBe(true);
    expect(hasStoryFlag(campaign, 'FLAG_RIVAL3_CH03_SAVE_MINERS')).toBe(true);
    expect(campaign.flags?.FLAG_RIVAL3_CH03_SAVE_MINERS).toBe(true);
  });

  it('中斷存檔保存並還原 minerCages 狀態，相容舊版無 minerCages 存檔', () => {
    const data = loadGameData('chapter01');
    data.chapter = { ...data.chapter, minerCages: CH03_MINERS };
    const campaign = newCampaign(data, 'casual');
    const state = createGame(data, 3);
    state.minerCages.miner_1 = 'rescued';
    state.minerCages.miner_2 = 'executed';

    const storage = memStorage();
    saveSuspend(storage, {
      campaign, chapterId: 'chapter01', turn: 9, phase: 'player',
      units: snapshotUnits(state.units),
      eventsDone: [], openedChests: [], minerCages: { ...state.minerCages },
      bossDialogueDone: false, goldEarned: 0,
    });
    const loaded = loadSuspend(storage)!;
    const restored = restoreSuspend(data, loaded, 3);
    expect(restored.minerCages.miner_1).toBe('rescued');
    expect(restored.minerCages.miner_2).toBe('executed');
    expect(restored.minerCages.miner_3).toBe('trapped');

    // 舊版中斷存檔缺 minerCages → 安全補齊 trapped
    const legacy = { ...loaded };
    delete legacy.minerCages;
    const restoredLegacy = restoreSuspend(data, legacy, 3);
    expect(restoredLegacy.minerCages.miner_1).toBe('trapped');
  });

  it('src/main.ts 已接線救援指令、過關結算 Flag 與中斷存檔 minerCages', () => {
    const main = read('src/main.ts');
    expect(main).toContain('canRescueMinerCage(state, u)');
    expect(main).toContain('rescueMinerCage(state, u)');
    expect(main).toContain('settleMinerCageFlags(state, campaign)');
    expect(main).toContain('minerCages: { ...state.minerCages }');
  });
});
