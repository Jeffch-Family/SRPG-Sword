import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { existsSync, readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { CHAPTER_ORDER, nextChapterId, newCampaign, hasStoryFlag } from '../src/core/campaign';
import {
  createGame,
  applyReinforcements,
  startPlayerTurn,
  checkVictory,
  openChest,
  rescueMinerCage,
  settleMinerCageFlags,
} from '../src/core/state';
import { addToBag, makeItem } from '../src/core/inventory';
import { terrainAt, moveCostOf } from '../src/core/grid';
import { decideAi } from '../src/core/ai';
import { buyItem } from '../src/core/shop';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('stage123 Ch.03《血色礦坑與舊土之怒》關卡組裝、資料入庫與 WebP 資產聯動', () => {
  it('56 份 Ch.03 外部 WebP 美術資源全數存在於 public/assets/', () => {
    const chars = ['riku', 'suzu', 'elena', 'viktor'];
    const frames = ['idle', 'run1', 'run2', 'windup', 'strike', 'recovery', 'hurt', 'dodge', 'ult_windup', 'ult_strike1'];
    const bgs = ['bg_ch03_map.webp', 'bg_ch03_mine_entrance.webp', 'bg_ch03_mine_interior.webp', 'bg_ch03_ridge_valhart.webp'];

    for (const bg of bgs) expect(existsSync(`public/assets/bg/${bg}`), bg).toBe(true);
    for (const id of chars) {
      expect(existsSync(`public/assets/portraits/${id}.webp`), `portrait:${id}`).toBe(true);
      expect(existsSync(`public/assets/face/${id}.webp`), `face:${id}`).toBe(true);
      expect(existsSync(`public/assets/map/${id}.webp`), `map:${id}`).toBe(true);
      for (const f of frames) {
        expect(existsSync(`public/assets/sprites/${id}/t1/${f}.webp`), `sprite:${id}/${f}`).toBe(true);
      }
    }
  });

  it('CHAPTER_ORDER 串接 chapter01 → chapter02 → chapter03，且 loadGameData("chapter03") 通過全部引用檢查', () => {
    expect(CHAPTER_ORDER.slice(0, 3)).toEqual(['chapter01', 'chapter02', 'chapter03']);
    expect(nextChapterId('chapter02')).toBe('chapter03');

    const data = loadGameData('chapter03');
    expect(data.chapter.id).toBe('chapter03');
    expect(data.chapter.title).toContain('血色礦坑');
    expect(data.chapter.map.width).toBe(24);
    expect(data.chapter.map.height).toBe(16);
    expect(data.chapter.clearGold).toBe(3500);
    expect(data.chapter.chests).toHaveLength(2);
    expect(data.chapter.minerCages).toHaveLength(4);

    // 全部對話與新角色皆已入庫
    for (const dlg of ['ch03_opening', 'ch03_reinforce', 'ch03_boss', 'ch03_ending']) {
      expect(data.dialogues.has(dlg), dlg).toBe(true);
    }
    for (const cid of ['riku', 'suzu', 'elena', 'viktor', 'valhart', 'imperial_knight']) {
      expect(data.characters.has(cid), cid).toBe(true);
    }
    for (const wid of ['steel_axe', 'armor_slayer', 'iron_hammer', 'wind_tome', 'iron_whip', 'spiked_iron_whip', 'flame_gem']) {
      expect(data.weapons.has(wid), wid).toBe(true);
    }
  });

  it('Ch.03 所有出擊格、敵軍、增援、寶箱與牢籠皆位於可通行格（非 wall）', () => {
    const data = loadGameData('chapter03');
    const ch = data.chapter;
    const allPos = [
      ...ch.playerDeploy,
      ...(ch.deploySlots ?? []),
      ...ch.enemies,
      ...ch.events.flatMap((e) => e.units ?? []),
      ...(ch.chests ?? []),
      ...(ch.minerCages ?? []),
    ];
    for (const p of allPos) {
      const t = terrainAt(data, ch, p.x, p.y);
      expect(t.id, `(${p.x},${p.y})`).not.toBe('wall');
    }
  });

  it('Ch.03 完整玩法閉環：Turn 2/4/7 增援、rail 減半、寶箱開鎖、礦工全救 Flag、objective_hunter AI 與擊破維克托勝利', () => {
    const data = loadGameData('chapter03');
    setChapter(data, 'chapter03');
    const campaign = newCampaign(data, 'classic');
    campaign.chapterId = 'chapter03';
    campaign.gold = 10000;

    // 商店可買 steel_axe、wind_tome、chest_key 與限購 1 瓶 revive_potion
    expect(buyItem(data, campaign, 'steel_axe').ok).toBe(true);
    expect(buyItem(data, campaign, 'wind_tome').ok).toBe(true);
    expect(buyItem(data, campaign, 'chest_key').ok).toBe(true);
    expect(buyItem(data, campaign, 'revive_potion').ok).toBe(true);
    expect(buyItem(data, campaign, 'revive_potion').ok).toBe(false);

    const state = createGame(data, 42);

    // Turn 2 破牢增援：結城陸、朝比奈鈴、艾琳娜
    state.turn = 2; startPlayerTurn(state);
    const r2 = applyReinforcements(state);
    expect(r2.units.map((u) => u.charId)).toEqual(['riku', 'suzu', 'elena']);
    expect(r2.dialogueId).toBe('ch03_reinforce');

    // rail 礦車軌道：riku（重甲）消耗 0.5
    const riku = state.units.find((u) => u.charId === 'riku')!;
    expect(moveCostOf(data, data.chapter, riku, 10, 3)).toBe(0.5);

    // 寶箱開鎖：取得 armor_slayer 與 flame_gem
    addToBag(data, riku, makeItem(data, 'chest_key'));
    riku.x = 19; riku.y = 12;
    const c1 = openChest(state, campaign, riku);
    expect(c1.ok && c1.itemId).toBe('armor_slayer');
    riku.x = 22; riku.y = 1;
    const c2 = openChest(state, campaign, riku);
    expect(c2.ok && c2.itemId).toBe('flame_gem');

    // 處刑手 objective_hunter AI 鎖定尚未解放的牢籠推進
    const exec = state.units.find((u) => u.ai === 'objective_hunter')!;
    expect(exec).toBeDefined();
    const aiDecision = decideAi(data, data.chapter, state.units, exec, {
      openedChests: state.openedChests,
      minerCages: state.minerCages,
    });
    expect(aiDecision.path.length).toBeGreaterThan(1);

    // 救出 4 組礦工並結算 FLAG_RIVAL3_CH03_SAVE_MINERS
    for (const cage of data.chapter.minerCages ?? []) {
      riku.x = cage.x; riku.y = cage.y;
      expect(rescueMinerCage(state, riku).ok).toBe(true);
    }
    expect(settleMinerCageFlags(state, campaign)).toBe(true);
    expect(hasStoryFlag(campaign, 'FLAG_RIVAL3_CH03_SAVE_MINERS')).toBe(true);

    // Turn 4 與 Turn 7 敵軍增援
    state.turn = 4; expect(applyReinforcements(state).units).toHaveLength(2);
    state.turn = 7; expect(applyReinforcements(state).units).toHaveLength(2);

    // 擊破 Boss 維克托即觸發勝利
    const viktor = state.units.find((u) => u.charId === 'viktor')!;
    expect(viktor.isBoss).toBe(true);
    expect(checkVictory(state)).toBeNull();
    viktor.alive = false;
    expect(checkVictory(state)).toBe('victory');
  });

  it('src/render/mapScene.ts 已接線 Ch.03 外部礦坑底圖 assets/bg/bg_ch03_map.webp', () => {
    const ms = read('src/render/mapScene.ts');
    expect(ms).toContain('drawChapter03Bg()');
    expect(ms).toContain("assets/bg/bg_ch03_map.webp");
  });
});
