import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { createGame, startPlayerTurn } from '../src/core/state';
import { resolveCombat } from '../src/core/combat';
import { CHAPTER_ORDER } from '../src/core/campaign';
import { isQaMode, buildQaChapterCampaign } from '../src/core/qaMode';
import { Rng } from '../src/core/rng';

describe('Stage 126: ?qa=1 隱藏 QA 實機測試模式（鎖血不死＋跨章跳轉）', () => {
  it('isQaMode 僅於網址含 qa=1 或 qa=true 時啟用，一般玩家一律關閉', () => {
    expect(isQaMode('')).toBe(false);
    expect(isQaMode('?foo=1')).toBe(false);
    expect(isQaMode('?qa=0')).toBe(false);
    expect(isQaMode('?qa=false')).toBe(false);
    expect(isQaMode('?qa=1')).toBe(true);
    expect(isQaMode('?lang=zh&qa=1&debug=0')).toBe(true);
    expect(isQaMode('?qa=true')).toBe(true);
    expect(isQaMode('qa=1')).toBe(true);
  });

  it('resolveCombat 在 playerInvincible=true 時將我方致命傷害鎖在 1 HP 且維持存活，敵方照常陣亡', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const state = createGame(data, 42);
    const kai = state.units.find((u) => u.charId === 'kai')!;
    const enemy = state.units.find((u) => u.faction === 'enemy')!;
    // 安排敵方必中且超高傷害攻擊 2 HP 蒼真
    kai.x = 5; kai.y = 5; kai.hp = 2; kai.stats.def = 0; kai.stats.spd = 1; kai.stats.lck = 0;
    enemy.x = 5; enemy.y = 6; enemy.stats.str = 40; enemy.stats.skl = 40;
    // 確保蒼真不會因護身符觸發干擾
    kai.items = []; kai.inventory = [...kai.weapons];

    const res = resolveCombat(data, data.chapter, enemy, kai, new Rng(7), { playerInvincible: true });
    expect(res.defenderDied).toBe(false);
    expect(kai.alive).toBe(true);
    expect(kai.hp).toBe(1);

    // 反向確認：我方攻擊 1 HP 敵軍時，敵軍仍正常陣亡
    enemy.hp = 1; enemy.stats.def = 0; enemy.stats.spd = 1;
    kai.stats.str = 35; kai.stats.skl = 40;
    const res2 = resolveCombat(data, data.chapter, kai, enemy, new Rng(7), { playerInvincible: true });
    expect(res2.defenderDied).toBe(true);
    expect(enemy.alive).toBe(false);
    expect(enemy.hp).toBe(0);
  });

  it('resolveCombat 未開啟 playerInvincible 時，致命傷害維持正常擊殺（無迴歸）', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const state = createGame(data, 42);
    const kai = state.units.find((u) => u.charId === 'kai')!;
    const enemy = state.units.find((u) => u.faction === 'enemy')!;
    kai.x = 5; kai.y = 5; kai.hp = 2; kai.stats.def = 0; kai.stats.spd = 1; kai.stats.lck = 0;
    kai.items = []; kai.inventory = [...kai.weapons];
    enemy.x = 5; enemy.y = 6; enemy.stats.str = 40; enemy.stats.skl = 40;

    const res = resolveCombat(data, data.chapter, enemy, kai, new Rng(7));
    expect(res.defenderDied).toBe(true);
    expect(kai.alive).toBe(false);
    expect(kai.hp).toBe(0);
  });

  it('startPlayerTurn 帶 skipMinerExecution=true 時不處決礦工牢籠，避免 QA 慢打意外敗北', () => {
    const data = loadGameData();
    setChapter(data, 'chapter03');
    const state = createGame(data, 42);
    state.turn = 20;
    startPlayerTurn(state, { skipMinerExecution: true });
    expect(Object.values(state.minerCages).every((s) => s === 'trapped')).toBe(true);

    // 未帶參數時正常觸發處決
    startPlayerTurn(state);
    expect(Object.values(state.minerCages).every((s) => s === 'executed')).toBe(true);
  });

  it('buildQaChapterCampaign 可為 CHAPTER_ORDER 每一章建立有效陣容與開戰狀態', () => {
    const data = loadGameData();
    for (const chId of CHAPTER_ORDER) {
      const c = buildQaChapterCampaign(data, chId);
      expect(c.chapterId).toBe(chId);
      expect(c.party.some((m) => m.charId === 'kai')).toBe(true);
      expect(c.convoy.some((i) => i.itemId === 'chest_key')).toBe(true);
      if (chId === 'chapter03') {
        expect(c.party.some((m) => m.charId === 'mio')).toBe(true);
        expect(c.party.some((m) => m.charId === 'ren')).toBe(true);
      }
      setChapter(data, chId);
      const st = createGame(data, 123, { party: c.party });
      expect(st.units.filter((u) => u.faction === 'player').length).toBeGreaterThan(0);
    }
  });

  it('main.ts 完整接線 isQaMode / playerInvincible / skipMinerExecution / setupQaModeUi', () => {
    const src = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
    expect(src).toContain("from './core/qaMode'");
    expect(src).toContain('playerInvincible: qaGodMode');
    expect(src).toContain('skipMinerExecution: qaGodMode');
    expect(src).toContain('setupQaModeUi()');
  });
});
