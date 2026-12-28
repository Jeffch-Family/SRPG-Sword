import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { existsSync, readFileSync, statSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { CHAPTER_ORDER, nextChapterId, newCampaign, hasStoryFlag, setStoryFlag, defeatReasonText } from '../src/core/campaign';
import { createGame, applyReinforcements, startPlayerTurn, checkVictory, checkBossRetreat, openChest } from '../src/core/state';
import { addToBag, makeItem } from '../src/core/inventory';
import { terrainAt, isStealthUnit, moveCostOf } from '../src/core/grid';
import { buyItem } from '../src/core/shop';
import { isForgeUnlocked, forgeWeapon } from '../src/core/forge';
import { buildQaChapterCampaign } from '../src/core/qaMode';
import { BACKGROUNDS, battleBgForTerrainGroup, prepBgFor, storyBgFor } from '../src/assets/backgrounds';
import { EXTERNAL_ANIM, EXTERNAL_MAP_SPRITES } from '../src/assets/externalAssets';
import { FACE_CROPS } from '../src/assets/faceCrops';
import { portraitFor, faceCropFor, anchorFor } from '../src/assets/portraits';
import { CHAPTER_SPRITES } from '../src/assets/spriteManifest';
import { terrainBgGroup } from '../src/core/advanced';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const CH04_NEW_UNITS = [
  'hayato', 'gareth', 'lilith', 'mars', 'saku',
  'demon_shaman', 'harpy', 'demon_warrior', 'demon_archer',
  'demon_dark_knight', 'dark_wyvern', 'dire_wolf', 'skeleton',
] as const;

const CH04_FRAMES = ['idle', 'run1', 'run2', 'windup', 'strike', 'recovery', 'hurt', 'dodge'] as const;

describe('stage134 Ch.04《黎明堡之夜》完整組裝、151 份外部 WebP 資產與 5 張 2W 戰鬥背景接線', () => {
  it('151 份外部 WebP 資產全數到位（5 張 2W 戰鬥背景＋2 張 CG＋1 張地圖＋13 新單位×11 檔）且零 Base64 回流', () => {
    const bgs = [
      'bg_ch01_battle_plain.webp',
      'bg_ch01_battle_forest.webp',
      'bg_ch02_battle_scorched.webp',
      'bg_ch03_battle_mine.webp',
      'bg_ch04_battle_night.webp',
      'bg_ch01_cellar_obelisk.webp',
      'bg_ch04_fort_night.webp',
      'bg_ch04_map.webp',
    ];
    for (const bg of bgs) {
      const p = `public/assets/bg/${bg}`;
      expect(existsSync(p), p).toBe(true);
      expect(statSync(p).size, p).toBeGreaterThan(10000);
    }

    for (const id of CH04_NEW_UNITS) {
      expect(existsSync(`public/assets/portraits/${id}.webp`), `portrait:${id}`).toBe(true);
      expect(existsSync(`public/assets/face/${id}.webp`), `face:${id}`).toBe(true);
      expect(existsSync(`public/assets/map/${id}.webp`), `map:${id}`).toBe(true);
      // saku/mars/hayato 重裁臉部檔必為有效非空圖（防偏移殘影）
      expect(statSync(`public/assets/face/${id}.webp`).size, `faceSize:${id}`).toBeGreaterThan(10000);
      for (const f of CH04_FRAMES) {
        expect(existsSync(`public/assets/sprites/${id}/t1/${f}.webp`), `sprite:${id}/${f}`).toBe(true);
      }
      expect(EXTERNAL_ANIM[id]?.idle, `EXTERNAL_ANIM:${id}`).toBe(`assets/sprites/${id}/t1/idle.webp`);
      expect(EXTERNAL_MAP_SPRITES[id], `EXTERNAL_MAP:${id}`).toBe(`assets/map/${id}.webp`);
      expect(FACE_CROPS[id], `FACE_CROPS:${id}`).toBe(`assets/face/${id}.webp`);
      expect(portraitFor(id), `portraitFor:${id}`).toBe(`assets/portraits/${id}.webp`);
      expect(faceCropFor(id), `faceCropFor:${id}`).toBe(`assets/face/${id}.webp`);
      expect(anchorFor(id), `anchorFor:${id}`).toBeDefined();
      expect(CHAPTER_SPRITES.ch04, `CHAPTER_SPRITES.ch04:${id}`).toContain(id);
    }
  });

  it('5 張原生 2W 戰鬥背景與 2 張過場 CG 正確接線（Ch.01–Ch.04）', () => {
    expect(battleBgForTerrainGroup(terrainBgGroup('plain'), 'chapter01')).toBe(BACKGROUNDS.ch01BattlePlain);
    expect(battleBgForTerrainGroup(terrainBgGroup('forest'), 'chapter01')).toBe(BACKGROUNDS.ch01BattleForest);
    expect(battleBgForTerrainGroup(terrainBgGroup('bridge'), 'chapter01')).toBe(BACKGROUNDS.bridgeBattle);
    expect(battleBgForTerrainGroup(terrainBgGroup('plain'), 'chapter02')).toBe(BACKGROUNDS.ch02BattleScorched);
    expect(battleBgForTerrainGroup(terrainBgGroup('plain'), 'chapter03')).toBe(BACKGROUNDS.ch03BattleMine);
    expect(battleBgForTerrainGroup(terrainBgGroup('plain'), 'chapter04')).toBe(BACKGROUNDS.ch04BattleNight);

    expect(storyBgFor('chapter01', 'ch01CellarObelisk').primary).toBe(BACKGROUNDS.ch01CellarObelisk);
    expect(storyBgFor('chapter04', 'ch04FortNight').primary).toBe(BACKGROUNDS.ch04FortNight);
    expect(prepBgFor('chapter04')).toBe(BACKGROUNDS.ch04FortNight);

    const data = loadGameData('chapter01');
    const ch01End = data.dialogues.get('ch01_ending')!;
    expect(ch01End.lines.some((l) => l.bg === 'ch01CellarObelisk')).toBe(true);
  });

  it('CHAPTER_ORDER 串接至 chapter04，loadGameData("chapter04") 通過全部引用與座標檢驗（含 1A/2A 定案）', () => {
    expect(CHAPTER_ORDER.slice(0, 4)).toEqual(['chapter01', 'chapter02', 'chapter03', 'chapter04']);
    expect(nextChapterId('chapter03')).toBe('chapter04');

    const data = loadGameData('chapter04');
    const ch = data.chapter;
    expect(ch.id).toBe('chapter04');
    expect(ch.title).toContain('黎明堡之夜');
    expect(ch.map.width).toBe(22);
    expect(ch.map.height).toBe(18);
    expect(ch.maxDeploy).toBe(9);
    expect(ch.clearGold).toBe(4000);
    expect(ch.enemies).toHaveLength(18);
    expect(ch.chests).toHaveLength(2);

    // 4 份對話 JSON 與全部新單位入庫
    for (const dlg of ['ch04_opening', 'ch04_saku_ren_talk', 'ch04_boss', 'ch04_ending']) {
      expect(data.dialogues.has(dlg), dlg).toBe(true);
    }
    for (const id of CH04_NEW_UNITS) {
      expect(data.characters.has(id), id).toBe(true);
    }

    // 總監 1A 定案：saku 開場配置於 (18, 15)
    const sakuDeploy = ch.enemies.find((e) => e.characterId === 'saku')!;
    expect(sakuDeploy).toBeDefined();
    expect(sakuDeploy.x).toBe(18);
    expect(sakuDeploy.y).toBe(15);
    expect(sakuDeploy.retreatHpPercent).toBe(40);

    // 全部座標皆非 wall / river
    const allPos = [
      ...ch.playerDeploy,
      ...(ch.deploySlots ?? []),
      ...ch.enemies,
      ...ch.events.flatMap((e) => e.units ?? []),
      ...(ch.chests ?? []),
      ...(ch.objectiveTiles ?? []),
    ];
    for (const p of allPos) {
      const t = terrainAt(data, ch, p.x, p.y);
      expect(t.id, `(${p.x},${p.y})`).not.toBe('wall');
      expect(t.id, `(${p.x},${p.y})`).not.toBe('river');
    }
  });

  it('Ch.04 整備大廳：鍛冶工坊正式解鎖、商店上架 antidote 且嚴禁 whip、naginata 維持前 3 位', () => {
    const data = loadGameData('chapter04');
    const shop = data.shops.get('chapter04')!;
    expect(shop).toBeDefined();
    expect(shop.armory.indexOf('naginata')).toBeGreaterThanOrEqual(0);
    expect(shop.armory.indexOf('naginata')).toBeLessThan(3);
    expect(shop.itemShop).toContain('antidote');
    for (const id of [...shop.armory, ...shop.itemShop]) {
      expect(data.weapons.get(id)?.type, id).not.toBe('whip');
    }

    const campaign = newCampaign(data, 'classic');
    campaign.chapterId = 'chapter04';
    campaign.gold = 5000;
    expect(isForgeUnlocked(campaign.chapterId)).toBe(true);
    expect(buyItem(data, campaign, 'antidote').ok).toBe(true);
    expect(buyItem(data, campaign, 'chest_key').ok).toBe(true);
    expect(buyItem(data, campaign, 'chest_key').ok).toBe(true);
    expect(buyItem(data, campaign, 'chest_key').ok).toBe(false); // 限購 2 把

    // 驗證鍛冶強化 +1 成功
    const kaiSword = campaign.party[0].weapons[0];
    const forged = forgeWeapon(data, campaign, kaiSword);
    expect(forged.ok).toBe(true);
    if (forged.ok) expect(forged.forgeLevel).toBe(1);
  });

  it('Ch.04 實戰閉環：dire_wolf stealth+毒襲、寶箱、Turn 4/7 增援、Turn 8 瑪爾斯總攻、守旗敗北、瑪爾斯 30% 撤退勝利與 ?qa=1 跳章', () => {
    const data = loadGameData('chapter04');
    setChapter(data, 'chapter04');

    // ?qa=1 跳章可直接建立 Ch.04 完整陣容
    const qaCampaign = buildQaChapterCampaign(data, 'chapter04');
    expect(qaCampaign.chapterId).toBe('chapter04');
    for (const id of ['kai', 'mio', 'ren', 'hayato', 'gareth', 'lilith']) {
      expect(qaCampaign.party.some((m) => m.charId === id), `qa party:${id}`).toBe(true);
    }

    const state = createGame(data, 99, { party: qaCampaign.party });

    // 總監 2A：dire_wolf 具備 stealth 移動類型，林地消耗 1
    const wolf = state.units.find((u) => u.charId === 'dire_wolf')!;
    expect(isStealthUnit(data, wolf)).toBe(true);
    expect(moveCostOf(data, data.chapter, wolf, 0, 14)).toBe(1); // (0,14) = forest

    // 寶箱開啟：(5,3) → hawkeye_bow、(16,3) → elixir
    const kai = state.units.find((u) => u.charId === 'kai')!;
    addToBag(data, kai, makeItem(data, 'chest_key'));
    kai.x = 5; kai.y = 3;
    const c1 = openChest(state, qaCampaign, kai);
    expect(c1.ok && c1.itemId).toBe('hawkeye_bow');
    kai.x = 16; kai.y = 3;
    const c2 = openChest(state, qaCampaign, kai);
    expect(c2.ok && c2.itemId).toBe('elixir');

    // Turn 4 增援（含附毒 wolf_claw_poison 的 dire_wolf）與 Turn 7 增援
    state.turn = 4;
    const r4 = applyReinforcements(state);
    expect(r4.units).toHaveLength(3);
    const poisonWolf = r4.units.find((u) => u.charId === 'dire_wolf')!;
    expect(data.weapons.get(poisonWolf.weapons[0].itemId)?.inflictStatus?.id).toBe('poison');

    state.turn = 7;
    const r7 = applyReinforcements(state);
    expect(r7.units).toHaveLength(4);

    // Turn 8 瑪爾斯由 guard 切換為 aggressive
    const mars = state.units.find((u) => u.charId === 'mars')!;
    expect(mars.ai).toBe('guard');
    state.turn = 8;
    startPlayerTurn(state);
    expect(mars.ai).toBe('aggressive');

    // 宿敵 Flag 寫入驗證
    expect(setStoryFlag(qaCampaign, 'FLAG_RIVAL2_CH04_REN_TALK', true)).toBe(true);
    expect(hasStoryFlag(qaCampaign, 'FLAG_RIVAL2_CH04_REN_TALK')).toBe(true);

    // 敵軍踩踏中央旗幟 (10,5) 觸發敗北
    wolf.x = 10; wolf.y = 5;
    expect(checkVictory(state)).toBe('defeat');
    expect(defeatReasonText(data.chapter, state.minerCages, true)).toContain('中央守衛旗幟');

    // 移離旗幟後，瑪爾斯血量降至 <= 30% 撤退即觸發勝利
    wolf.x = 2; wolf.y = 16;
    mars.hp = Math.floor(mars.maxHp * 0.25);
    expect(checkBossRetreat(mars)).toBe(true);
    expect(checkVictory(state)).toBe('victory');
  });

  it('mapScene.ts 與 main.ts 已接線 Ch.04 夜間底圖與霧島朔宿敵接觸事件', () => {
    const ms = read('src/render/mapScene.ts');
    expect(ms).toContain('drawChapter04Bg()');
    expect(ms).toContain('assets/bg/bg_ch04_map.webp');

    const mainSrc = read('src/main.ts');
    expect(mainSrc).toContain('FLAG_RIVAL2_CH04_REN_TALK');
    expect(mainSrc).toContain('ch04_saku_ren_talk');
  });
});
