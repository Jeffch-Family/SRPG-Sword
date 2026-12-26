import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { newCampaign, livingParty, reviveDeadUnit } from '../src/core/campaign';
import { buyItem } from '../src/core/shop';
import { createGame, checkVictory, checkBossRetreat, victorySummaryText, applyReinforcements } from '../src/core/state';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('Track A：休閒／經典模式 UI、復活藥水接線與 Ch.02 生存／撤退勝利', () => {
  it('index.html 與 main.ts 具備標題模式切換、軍議模式徽章、復活面板與限購／專武鎖定接線', () => {
    const html = read('index.html');
    const main = read('src/main.ts');

    // 標題畫面模式選擇器
    expect(html).toContain('id="title-mode-toggle"');
    expect(html).toContain('data-game-mode="casual"');
    expect(html).toContain('data-game-mode="classic"');
    expect(main).toContain('selectedGameMode');
    expect(main).toContain('newCampaign(data, selectedGameMode)');

    // 經典模式遺言分流＋軍議復活面板＋限購／專武防賣
    expect(main).toContain('deathQuoteLinesForMode(unit, campaign.mode ?? \'casual\')');
    expect(main).toContain('revivePanelHtml(data, campaign)');
    expect(main).toContain('data-revive');
    expect(main).toContain('reviveDeadUnit(data, campaign, charId)');
    expect(main).toContain('prep-mode-badge');
    expect(main).toContain('!def.classicOnly || isClassic');
    expect(main).toContain('stockLimits');
    expect(main).toContain('exclusiveCharId');
  });

  it('livingParty 在經典模式自動排除陣亡隊員，使用復活藥水後立即歸隊', () => {
    const data = loadGameData('chapter02');
    const c = newCampaign(data, 'classic');
    c.chapterId = 'chapter02';
    c.gold = 10000;
    c.deadUnits = ['nia'];

    expect(livingParty(c).some((m) => m.charId === 'nia')).toBe(false);
    expect(buyItem(data, c, 'revive_potion').ok).toBe(true);
    expect(reviveDeadUnit(data, c, 'nia').ok).toBe(true);
    expect(livingParty(c).some((m) => m.charId === 'nia')).toBe(true);
  });

  it('Ch.02 支援 10 回合生存勝利（第 10 回合未結束、第 11 回合結算勝利，敗北優先）', () => {
    const data = loadGameData('chapter02');
    setChapter(data, 'chapter02');
    const state = createGame(data, 42);

    state.turn = 10;
    expect(checkVictory(state)).toBeNull();

    state.turn = 11;
    expect(checkVictory(state)).toBe('victory');

    // 敗北優先於生存回合達標
    const kai = state.units.find((u) => u.charId === 'kai')!;
    kai.alive = false;
    expect(checkVictory(state)).toBe('defeat');
  });

  it('Ch.02 黑羽司 Turn5 登場、HP <= 30% 撤退但不直接勝利（須脫出/撐滿）', () => {
    const data = loadGameData('chapter02');
    setChapter(data, 'chapter02');
    const state = createGame(data, 99);
    expect(state.units.some((u) => u.charId === 'tsukasa')).toBe(false); // 開場不在場
    state.turn = 5; applyReinforcements(state);
    const tsukasa = state.units.find((u) => u.charId === 'tsukasa')!;

    expect(tsukasa.isBoss).toBe(true);
    expect(tsukasa.retreatHpPercent).toBe(30);

    // 35% HP 尚未達撤退門檻
    tsukasa.hp = Math.ceil(tsukasa.maxHp * 0.35);
    expect(checkBossRetreat(tsukasa)).toBe(false);
    expect(tsukasa.alive).toBe(true);
    expect(checkVictory(state)).toBeNull();

    // 30% HP 以下觸發撤退 → 不直接勝利（rescue_escape）
    tsukasa.hp = Math.floor(tsukasa.maxHp * 0.30);
    expect(checkBossRetreat(tsukasa)).toBe(true);
    expect(tsukasa.alive).toBe(false);
    expect(checkVictory(state)).toBeNull();
  });

  it('Ch.02 第 1 回合增援正常召喚白石蓮與賽拉斯，Ch.01 第 1 回合不受影響', () => {
    const ch01Data = loadGameData('chapter01');
    const s1 = createGame(ch01Data, 1);
    expect(applyReinforcements(s1).units).toHaveLength(0);

    const ch02Data = loadGameData('chapter02');
    setChapter(ch02Data, 'chapter02');
    const s2 = createGame(ch02Data, 2);
    const r2 = applyReinforcements(s2);
    expect(r2.units.map((u) => u.charId)).toEqual(['ren', 'silas']);
    expect(r2.dialogueId).toBe('ch02_reinforce');
    expect(victorySummaryText(ch01Data.chapter)).toBe('擊敗 Boss');
    expect(victorySummaryText(ch02Data.chapter)).toContain('生存 10 回合');
    expect(victorySummaryText(ch02Data.chapter)).toContain('勿近身');
  });
});
