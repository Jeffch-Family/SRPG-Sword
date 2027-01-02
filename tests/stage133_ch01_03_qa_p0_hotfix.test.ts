import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { existsSync, readFileSync, statSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { createGame, restoreSuspend, applyReinforcements } from '../src/core/state';
import { threatRange, terrainAt } from '../src/core/grid';
import { forecast } from '../src/core/combat';
import { newCampaign } from '../src/core/campaign';
import { snapshotUnits } from '../src/core/save';
import { MIO_ANIM, MIO_MAP_SPRITE } from '../src/assets/mioAnim';
import { EXTERNAL_ANIM, EXTERNAL_MAP_SPRITES, resolveSpriteCharId } from '../src/assets/externalAssets';
import { portraitFor, faceCropFor, anchorFor } from '../src/assets/portraits';
import { BACKGROUNDS, battleBgForTerrainGroup, prepBgFor } from '../src/assets/backgrounds';
import { terrainBgGroup } from '../src/core/advanced';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('Stage 133 (QA P0 Hotfix): Ch.01–Ch.03 實機 7 項 P0 修復回歸測試', () => {
  it('P0-1: Ch.01–Ch.03 中斷存檔還原狀態完整，且 setChapter 與 suspend-btn-title 重建視口與單位', () => {
    const data = loadGameData();
    for (const chId of ['chapter01', 'chapter02', 'chapter03']) {
      setChapter(data, chId);
      const campaign = newCampaign(data);
      campaign.chapterId = chId;
      const st = createGame(data, 11);
      const restored = restoreSuspend(data, {
        version: 1, savedAt: new Date().toISOString(), campaign,
        chapterId: chId, turn: 3, phase: 'player',
        units: snapshotUnits(st.units), eventsDone: [],
        openedChests: [...st.openedChests], minerCages: { ...st.minerCages },
        bossDialogueDone: false, goldEarned: 200,
      });
      expect(restored.units.length).toBe(st.units.length);
      expect(restored.units.some((u) => u.faction === 'player' && u.alive)).toBe(true);
    }

    const ms = read('src/render/mapScene.ts');
    const setChapterBlock = ms.slice(ms.indexOf('setChapter()'), ms.indexOf('setChapter()') + 900);
    expect(setChapterBlock).toContain('this.applyViewportFit(');
    expect(setChapterBlock).toContain('this.drawBackdrop()');

    const mainSrc = read('src/main.ts');
    const suspendBlock = mainSrc.slice(mainSrc.indexOf("$('suspend-btn-title').onclick"), mainSrc.indexOf("$('suspend-btn').onclick"));
    expect(suspendBlock).toContain('clearMapResidualLayers()');
    expect(suspendBlock).toContain('mapScene.syncUnits(state.units)');
    expect(suspendBlock).toContain('syncChapterTitleAndTerrain()');
    expect(suspendBlock).toContain('mapScene.focusTile(');
  });

  it('P0-2: 攻擊方第一擊傷害 >= 防守方 HP 時，預測不計入敵方反擊傷害', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const st = createGame(data, 2);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const enemy = st.units.find((u) => u.faction === 'enemy' && !u.isBoss)!;
    kai.x = 5; kai.y = 5; kai.hp = 24; kai.maxHp = 24; kai.stats.str = 22;
    enemy.x = 5; enemy.y = 6; enemy.hp = 5; enemy.stats.def = 0; enemy.stats.str = 18;

    const killFc = forecast(data, data.chapter, kai, enemy);
    expect(killFc.attacker.damage).toBeGreaterThanOrEqual(enemy.hp);
    expect(killFc.defender).toBeNull();
    expect(killFc.attacker.hpAfter).toBe(kai.hp); // 一擊必殺不吃反擊傷
    expect(killFc.defenderHpAfter).toBe(0);

    // 反向確認：若第一擊未能擊殺（enemy.hp 夠高），仍正常顯示反擊傷害
    enemy.hp = 40;
    const liveFc = forecast(data, data.chapter, kai, enemy);
    expect(liveFc.defender).not.toBeNull();
    expect(liveFc.attacker.hpAfter).toBeLessThan(kai.hp);
  });

  it('P0-3: 澪 8 幀與地圖小人實體提取至外部資產（非 404），且飛投槍顯示套用 0.62× 縮放', () => {
    expect(MIO_MAP_SPRITE).toBe('assets/map/mio.webp');
    expect(MIO_ANIM.idle).toBe('assets/sprites/mio/t1/idle.webp');
    expect(Object.keys(MIO_ANIM)).toHaveLength(8);

    const extScript = read('scripts/extract-assets.mjs');
    expect(extScript).toContain('src/assets/sprites/mio');
    expect(extScript).toContain('assets/sprites/mio/t1/');
    expect(extScript).toContain('assets/map/mio.webp');

    // 確認源圖檔存在於 repo，確保 build/extract 後 100% 非空
    expect(existsSync('src/assets/sprites/mio/mio_frame_0_idle.png')).toBe(true);
    expect(statSync('src/assets/sprites/mio/mio_map_sprite.png').size).toBeGreaterThan(1000);

    const bs = read('src/render/battleScene.ts');
    const tier = read('src/assets/tierAssets.ts');
    expect(bs).toContain("thrown === 'lance' ? 0.62 : 1");
    expect(bs).toContain('resolveTierSpriteSheet(u.charId, tier)');
    expect(tier).toContain("id === 'mio' ? MIO_ANIM : undefined");
  });

  it('P0-4: Ch.03 敵軍所有兵種（含 imperial_knight）皆可解析有效 Sprite 與立繪，無灰色剪影', () => {
    const data = loadGameData();
    setChapter(data, 'chapter03');
    expect(resolveSpriteCharId('imperial_knight')).toBe('boss_garem');
    expect(portraitFor('imperial_knight')).toBeTruthy();
    expect(faceCropFor('imperial_knight')).toBeTruthy();
    expect(anchorFor('imperial_knight')).toBeDefined();

    const ch03EnemyIds = new Set([
      ...data.chapter.enemies.map((e) => e.characterId),
      ...data.chapter.events.flatMap((ev) => (ev.units ?? []).filter((u) => u.faction === 'enemy').map((u) => u.characterId)),
    ]);
    for (const id of ch03EnemyIds) {
      const key = resolveSpriteCharId(id);
      expect(EXTERNAL_MAP_SPRITES[key], `map sprite for ${id}`).toBeTruthy();
      expect(EXTERNAL_ANIM[key]?.idle, `battle anim for ${id}`).toBeTruthy();
    }
  });

  it('P0-5 & 分頁標題: 切章／開戰／讀檔同步 document.title 與左下地形條，杜絕殘留 Ch.01 橋資訊', () => {
    const mainSrc = read('src/main.ts');
    expect(mainSrc).toContain('function syncChapterTitleAndTerrain()');
    expect(mainSrc).toContain('document.title = `${GAME_TITLE} — ${data.chapter.title}`');
    expect(mainSrc).toContain('updateTerrainInfoAt(cursor.x, cursor.y)');
  });

  it('P0-6: Ch.01–Ch.04 戰鬥背景依章節正確切換為高配原生 2W 全景，不誤用舊圖', () => {
    expect(battleBgForTerrainGroup(terrainBgGroup('plain'), 'chapter01')).toBe(BACKGROUNDS.ch01BattlePlain);
    expect(battleBgForTerrainGroup(terrainBgGroup('forest'), 'chapter01')).toBe(BACKGROUNDS.ch01BattleForest);
    expect(battleBgForTerrainGroup(terrainBgGroup('bridge'), 'chapter01')).toBe(BACKGROUNDS.bridgeBattle);
    expect(battleBgForTerrainGroup(terrainBgGroup('plain'), 'chapter02')).toBe(BACKGROUNDS.ch02BattleScorched);
    expect(battleBgForTerrainGroup(terrainBgGroup('fire'), 'chapter02')).toBe(BACKGROUNDS.ch02BattleScorched);
    expect(battleBgForTerrainGroup(terrainBgGroup('forest'), 'chapter02')).toBe(BACKGROUNDS.ch01BattleForest);
    expect(battleBgForTerrainGroup(terrainBgGroup('plain'), 'chapter03')).toBe(BACKGROUNDS.ch03BattleMine);
    expect(battleBgForTerrainGroup(terrainBgGroup('rail'), 'chapter03')).toBe(BACKGROUNDS.ch03BattleMine);
    expect(battleBgForTerrainGroup(terrainBgGroup('fort'), 'chapter03')).toBe(BACKGROUNDS.ch03BattleMine);
    expect(battleBgForTerrainGroup(terrainBgGroup('plain'), 'chapter04')).toBe(BACKGROUNDS.ch04BattleNight);
    expect(prepBgFor('chapter03')).toBe(BACKGROUNDS.ch03MineEntrance);
    expect(prepBgFor('chapter04')).toBe(BACKGROUNDS.ch04FortNight);

    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain("if (chId === 'chapter04') return BACKGROUNDS.ch04BattleNight;");
    expect(bs).toContain("if (chId === 'chapter03') return BACKGROUNDS.ch03BattleMine;");
    expect(bs).toContain("return BACKGROUNDS.ch02BattleScorched;");
    expect(bs).toContain("return BACKGROUNDS.ch01BattlePlain;");
  });

  it('P0-6: 出擊準備名單鎖定捲動容器防第 7 人裁切，Ch.02/03 切章重算視口與底色消除青色圖外帶', () => {
    const html = read('index.html');
    expect(html).toContain('QA P0-6：出擊準備名單防裁切與順暢捲動');
    expect(html).toContain('scrollbar-gutter:stable');
    const ms = read('src/render/mapScene.ts');
    expect(ms).toContain("if (chId === 'chapter02')");
    expect(ms).toContain("if (chId === 'chapter03')");
    expect(ms).toContain('this.unitLayer.removeChildren()');
    expect(ms).toContain('this.fxLayer.removeChildren()');
  });

  it('P0-7: Ch.02 白石蓮開局移至東側高地後方 (20,6) 由林地賽拉斯 (19,6) 掩護，Turn 1 零敵軍可集火且角色數值不變', () => {
    const data = loadGameData();
    setChapter(data, 'chapter02');
    const st = createGame(data, 7);
    applyReinforcements(st);
    const ren = st.units.find((u) => u.charId === 'ren')!;
    const silas = st.units.find((u) => u.charId === 'silas')!;
    expect(ren.x).toBe(20);
    expect(ren.y).toBe(6);
    expect(silas.x).toBe(19);
    expect(silas.y).toBe(6);
    expect(terrainAt(data, data.chapter, silas.x, silas.y).id).toBe('forest');

    // 驗證 Turn 1 場上初始敵軍威脅範圍皆無法觸及白石蓮 (20,6)
    const renKey = `${ren.x},${ren.y}`;
    const threatening = st.units
      .filter((u) => u.faction === 'enemy' && u.alive)
      .filter((e) => threatRange(data, data.chapter, st.units, e).has(renKey));
    expect(threatening.map((e) => e.uid)).toEqual([]);
  });
});
