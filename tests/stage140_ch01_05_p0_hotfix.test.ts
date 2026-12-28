import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { createGame, checkVictory, awardChapterClearItem } from '../src/core/state';
import { resolveCombat } from '../src/core/combat';
import { expRecipientFor } from '../src/core/detail';
import { forgeWeapon, canForgeWeapon } from '../src/core/forge';
import { newCampaign } from '../src/core/campaign';
import { makeItem } from '../src/core/inventory';
import { shioriBriefing, promotionEntryHtml } from '../src/core/prepHall';
import { battleCanvasHeight, RIDER_HEAD_HEIGHT, topSafeClampGroundY, groundYForSide, LOGICAL_H } from '../src/core/viewport';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('stage140 Ch.01–Ch.05 全文件稽核 P0 硬傷一次修復回歸', () => {
  it('Ch.04 騎兵（hayato / gareth / mars）補齊 RIDER_HEAD_HEIGHT，戰鬥畫布不再暴漲踩出 720px 底緣', () => {
    for (const id of ['hayato', 'gareth', 'mars'] as const) {
      expect(RIDER_HEAD_HEIGHT[id], id).toBeGreaterThanOrEqual(240);
      const h = battleCanvasHeight(id, true);
      expect(h, `${id} battleCanvasHeight`).toBeLessThan(500);
      const gy = topSafeClampGroundY(groundYForSide('plain', 'right'), h);
      expect(gy, `${id} clamped groundY <= LOGICAL_H`).toBeLessThanOrEqual(LOGICAL_H);
    }
  });

  it('撤退型 Boss（retreatHpPercent）觸發撤退時正常發放完整擊破＋Boss EXP（正向與反擊皆一致）', () => {
    const data = loadGameData('chapter05');
    setChapter(data, 'chapter05');
    const st = createGame(data, 7);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const makoto = st.units.find((u) => u.charId === 'makoto')!;
    kai.level = 14;
    kai.stats.str = 40;
    kai.stats.skl = 40;
    kai.x = 5; kai.y = 8;
    makoto.x = 6; makoto.y = 8;
    makoto.hp = 10;
    const res = resolveCombat(data, data.chapter, kai, makoto, { roll100: () => 50 } as never);
    // 觸發撤退鎖 HP=1，應領到 30 + 60 = 90 EXP 而非 10 EXP 命中經驗
    expect(makoto.hp).toBe(1);
    expect(makoto.alive).toBe(true);
    expect(res.expGained).toBe(90);

    // 反擊把撤退 Boss 打進撤退門檻時亦發放 90 EXP
    const counterRec = expRecipientFor(makoto, kai, res);
    expect(counterRec?.amount).toBe(90);
  });

  it('鍛冶禁強化清單涵蓋 song（歌譜禁止鍛冶強化），且 prepHall 移除過時「即將開放」文案', () => {
    const data = loadGameData('chapter05');
    const camp = newCampaign(data, 'classic');
    camp.chapterId = 'chapter05';
    camp.gold = 9999;
    const clearSong = makeItem(data, 'clear_song');
    expect(canForgeWeapon(data, camp, clearSong).ok).toBe(false);
    expect(forgeWeapon(data, camp, clearSong).ok).toBe(false);

    const promoBtn = promotionEntryHtml();
    expect(promoBtn).toContain('五階自動轉職');
    expect(promoBtn).not.toContain('即將開放');
    expect(shioriBriefing('第二章', 7, 7, ['蒼真'], 'chapter02').lines.join('')).toContain('對話');
  });

  it('Ch.03 重甲 (4,9) chest_key 移入 dropTable、Ch.04 過關發放 frontier_lance、defendTile 納入 enemy2', () => {
    const d3 = loadGameData('chapter03');
    const knight = d3.chapter.enemies.find((e) => e.characterId === 'imperial_knight' && e.x === 4 && e.y === 9)!;
    expect(knight.inventory ?? []).not.toContain('chest_key');
    expect(knight.dropTable?.some((d) => d.itemId === 'chest_key' && d.chance >= 1)).toBe(true);

    // Ch.04 過關贈送巴頓專武 frontier_lance（不重複頒發）
    const d4 = loadGameData('chapter04');
    setChapter(d4, 'chapter04');
    const camp4 = newCampaign(d4, 'classic');
    camp4.chapterId = 'chapter04';
    const st4 = createGame(d4, 11);
    const first = awardChapterClearItem(d4, camp4, st4.units, 'frontier_lance', 'barton');
    expect(first.awarded).toBe(true);
    const second = awardChapterClearItem(d4, camp4, st4.units, 'frontier_lance', 'barton');
    expect(second.awarded).toBe(false);

    // defendTile 同時偵測 enemy2 踩點敗北
    const attacker = st4.units.find((u) => u.faction === 'enemy')!;
    attacker.faction = 'enemy2';
    attacker.x = 10; attacker.y = 5;
    expect(checkVictory(st4)).toBe('defeat');
  });

  it('main.ts 接線 Ch.02 FLAG_RIVAL1_CH02_TALK、stat_booster UI、enemy2 離戰續播，且 warAmbience 移除合成銅管', () => {
    const main = read('src/main.ts');
    expect(main).toContain("setStoryFlag(campaign, 'FLAG_RIVAL1_CH02_TALK', true)");
    expect(main).toContain('useStatBooster(data, u, statBoosterItem)');
    expect(main).toContain("awardChapterClearItem(data, campaign, state.units, 'frontier_lance', 'barton')");
    expect(main).not.toContain("resolveMapBgm(state.phase === 'enemy' ? 'enemy' : 'player')");

    const amb = read('src/audio/warAmbience.ts');
    expect(amb).not.toContain('sawtooth');
  });

  it('Ch.05 實機 QA 拋光：battleScene 派發 ch05BattleCanyon、imperial_cavalier 頭高、魔物職階、四陣營小地圖與手機頂欄', () => {
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain("if (chId === 'chapter05') return BACKGROUNDS.ch05BattleCanyon;");
    expect(bs).toContain('BACKGROUNDS.ch05BattleCanyon');

    expect(RIDER_HEAD_HEIGHT.imperial_cavalier).toBe(250);
    expect(battleCanvasHeight('imperial_cavalier', true)).toBeLessThan(500);

    const html = read('index.html');
    expect(html).toContain('#minimap .mm-dot.ally_npc');
    expect(html).toContain('#minimap .mm-dot.enemy2');
    expect(html).toContain('@media (max-width:960px)');
  });
});
