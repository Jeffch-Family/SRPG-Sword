import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync, statSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { makeUnit } from '../src/core/state';
import { factionLabelForUnit, epithetForUnit, resolvePromotionLine } from '../src/core/detail';
import { buildQaChapterCampaign } from '../src/core/qaMode';
import { livingParty } from '../src/core/campaign';
import { mapSpriteHeight, isMountedVisual, battleCanvasHeight, MAP_CAVALRY_H, MAP_INFANTRY_H, MAP_GIANT_H, MAP_DRAGON_H, MAP_QUADRUPED_H, FLYING_MOUNT_CLASSES, GIANT_MAP_CLASSES, DRAGON_MAP_CLASSES, QUADRUPED_MAP_IDS, NO_BOSS_SCALE_IDS } from '../src/core/viewport';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('stage135 Ch.04 實機 QA 4 項拋光修復回歸測試', () => {
  it('Fix 1: Ch.04 預設編成優先帶入本章 playerDeploy 新角（hayato/gareth/lilith 不再板凳）', () => {
    const data = loadGameData('chapter04');
    const campaign = buildQaChapterCampaign(data, 'chapter04');
    const roster = livingParty(campaign);
    const defeatIds = (data.chapter.defeat?.charIds as string[] | undefined) ?? [];
    const forced = roster.filter((m) => data.characters.get(m.charId)?.isLord || defeatIds.includes(m.charId));
    const chapterPreferred = data.chapter.playerDeploy
      .map((d) => roster.find((m) => m.charId === d.characterId))
      .filter((m): m is (typeof roster)[number] => !!m && !forced.includes(m));
    const ordered = [
      ...forced,
      ...chapterPreferred,
      ...roster.filter((m) => !forced.includes(m) && !chapterPreferred.includes(m)),
    ].slice(0, data.chapter.maxDeploy ?? 9);

    const deployedIds = ordered.map((m) => m.charId);
    expect(deployedIds).toHaveLength(9);
    for (const id of ['kai', 'mio', 'ren', 'hayato', 'gareth', 'lilith']) {
      expect(deployedIds, `Ch.04 default deploy includes ${id}`).toContain(id);
    }

    const mainSrc = read('src/main.ts');
    expect(mainSrc).toContain('const chapterPreferred = data.chapter.playerDeploy');
  });

  it('Fix 2: 魔王軍單位陣營標籤顯示「魔王軍」，帝國軍維持「帝國軍」，且稱號不重複印出陣營名', () => {
    const data = loadGameData('chapter04');
    for (const id of ['mars', 'saku', 'demon_shaman', 'harpy', 'demon_warrior', 'demon_archer', 'demon_dark_knight', 'dark_wyvern', 'dire_wolf', 'skeleton']) {
      expect(factionLabelForUnit({ charId: id, faction: 'enemy' }), id).toBe('魔王軍');
    }
    expect(factionLabelForUnit({ charId: 'soldier', faction: 'enemy' })).toBe('帝國軍');
    expect(factionLabelForUnit({ charId: 'boss_garem', faction: 'enemy' })).toBe('帝國軍');
    expect(epithetForUnit(data, { charId: 'demon_dark_knight', title: '魔王軍' })).toBe('');
  });

  it('Fix 3: QA 跳章透過 flowSeq 守衛防止舊章 resolveEnd 結算浮層殘留', () => {
    const mainSrc = read('src/main.ts');
    expect(mainSrc).toContain('let flowSeq = 0;');
    expect(mainSrc).toContain('if (myFlowSeq !== flowSeq) return false;');
    expect(mainSrc).toContain("$('result').style.display = 'none';");
  });

  it('Fix 4: 標題畫面副標更新為 Ch.01–04，且 syncDebugBgm 同步 document.body.dataset.bgm', () => {
    const html = read('index.html');
    expect(html).toContain('法爾塞利亞戰記　・　Ch.01–05');
    const mainSrc = read('src/main.ts');
    expect(mainSrc).toContain('document.body.dataset.bgm = mode');
  });

  it('Fix 5: 地圖小人比例統一（ren/silas 回歸 82px、dire_wolf 四足 68px、great_knight 騎兵對齊 104px 且 Boss 不雙重放大）', () => {
    expect(mapSpriteHeight('ren', 'cleric')).toBe(82);
    expect(mapSpriteHeight('silas', 'archer')).toBe(82);
    expect(mapSpriteHeight('dire_wolf', 'monster_stealth')).toBe(68);
    expect(mapSpriteHeight('hayato', 'cavalier')).toBe(MAP_CAVALRY_H);
    expect(mapSpriteHeight('gareth', 'great_knight')).toBe(MAP_CAVALRY_H);
    expect(mapSpriteHeight('mars', 'great_knight', true)).toBe(MAP_CAVALRY_H);

    // 全角色 CI 數值硬紅線（QA_PLAYTEST_SPEC 鐵律 8 全作 6 級體型表）：任何新角／新職業超標即擋合併
    const data = loadGameData('chapter04');
    for (const c of data.characters.values()) {
      const cls = data.classes.get(c.classId);
      const h = mapSpriteHeight(c.id, c.classId, false, cls?.movType);
      const hBoss = mapSpriteHeight(c.id, c.classId, true, cls?.movType);
      if (QUADRUPED_MAP_IDS.has(c.id)) {
        expect(h, `quadruped:${c.id}`).toBeGreaterThanOrEqual(64);
        expect(h, `quadruped:${c.id}`).toBeLessThanOrEqual(72);
      } else if (cls?.movType === 'mounted' || FLYING_MOUNT_CLASSES.has(c.classId)) {
        expect(h, `mountedOrFlyMount:${c.id}`).toBeGreaterThanOrEqual(98);
        expect(h, `mountedOrFlyMount:${c.id}`).toBeLessThanOrEqual(106);
        expect(hBoss, `mountedBoss:${c.id}`).toBeLessThanOrEqual(106);
      } else if (GIANT_MAP_CLASSES.has(c.classId)) {
        expect(h, `giant:${c.id}`).toBeGreaterThanOrEqual(100);
        expect(h, `giant:${c.id}`).toBeLessThanOrEqual(110);
      } else if (DRAGON_MAP_CLASSES.has(c.classId)) {
        expect(h, `dragon:${c.id}`).toBeGreaterThanOrEqual(88);
        expect(h, `dragon:${c.id}`).toBeLessThanOrEqual(98);
      } else if (NO_BOSS_SCALE_IDS.has(c.id)) {
        expect(h, `namedCommander:${c.id}`).toBeGreaterThanOrEqual(82);
        expect(h, `namedCommander:${c.id}`).toBeLessThanOrEqual(106);
        expect(hBoss, `namedCommanderNoDouble:${c.id}`).toBe(h);
      } else {
        expect(h, `infantry:${c.id}`).toBeGreaterThanOrEqual(77);
        expect(h, `infantry:${c.id}`).toBeLessThanOrEqual(84);
        expect(hBoss, `infantryBoss:${c.id}`).toBeGreaterThanOrEqual(98);
        expect(hBoss, `infantryBoss:${c.id}`).toBeLessThanOrEqual(108);
      }
    }
  });

  it('Fix 6: isMountedVisual 不誤判步行重甲 knight，mapSpriteHeight 支援 movType，巴頓／蕾娜 T5 稱號對齊 ROSTER_ID_MASTER', () => {
    expect(isMountedVisual('riku', 'knight', 'armored')).toBe(false);
    expect(isMountedVisual('viktor', 'knight', 'armored')).toBe(false);
    expect(isMountedVisual('imperial_knight', 'knight')).toBe(false);
    expect(isMountedVisual('boss_garem', 'knight', 'armored')).toBe(false);
    expect(isMountedVisual('barton', 'cavalier', 'mounted')).toBe(true);
    expect(isMountedVisual('gareth', 'great_knight', 'mounted')).toBe(true);
    expect(isMountedVisual('mars', 'great_knight', 'mounted')).toBe(true);
    // 未來任何 movType=mounted 新職業皆自動 104px 且 Boss 不雙重放大
    expect(mapSpriteHeight('future_rider', 'custom_mounted', false, 'mounted')).toBe(MAP_CAVALRY_H);
    expect(mapSpriteHeight('future_rider', 'custom_mounted', true, 'mounted')).toBe(MAP_CAVALRY_H);
    expect(mapSpriteHeight('riku', 'knight', false, 'armored')).toBe(MAP_INFANTRY_H);

    const data = loadGameData('chapter04');
    const barton = makeUnit(data, 'barton', { characterId: 'barton', x: 0, y: 0 });
    const rena = makeUnit(data, 'sister_mio', { characterId: 'sister_mio', x: 0, y: 0 });
    expect(resolvePromotionLine(barton, data.classes.get(barton.classId))[4]).toBe('曉之鐵騎統領');
    expect(resolvePromotionLine(rena, data.classes.get(rena.classId))[4]).toBe('聖光修女長');
  });

  it('Fix 7: Ch.01–Ch.04 15 張 3.5 頭身重繪地圖小人入庫且 extract-assets.mjs 保護 public/assets/map/mio.webp 優先權', () => {
    const redrawnIds = [
      'mio', 'elena', 'riku', 'viktor', 'lilith', 'saku',
      'demon_shaman', 'demon_warrior', 'demon_archer', 'demon_dark_knight', 'harpy', 'skeleton',
      'hayato', 'gareth', 'mars',
    ];
    for (const id of redrawnIds) {
      const p = `public/assets/map/${id}.webp`;
      expect(statSync(p).size, p).toBeGreaterThan(10000);
      const hdr = readFileSync(p).subarray(0, 4).toString('ascii');
      expect(hdr, ` RIFF`).toBe('RIFF');
    }
    const ext = read('scripts/extract-assets.mjs');
    expect(ext).toContain('PUBLIC_MAP_OVERRIDES');
    expect(ext).toContain('public/assets/map/mio.webp');
  });

  it('Fix 8: 全作 6 級體型比例（魔物／天馬／飛龍／覺醒魔王）、神無月零瞳色對齊與 Ch.05 邪眼＋魔獸巨人規格鎖定', () => {
    // 地圖 6 級
    expect(mapSpriteHeight('jail_spider', 'monster_beast')).toBe(MAP_QUADRUPED_H);
    expect(mapSpriteHeight('ogre_beast', 'monster_giant')).toBe(MAP_GIANT_H);
    expect(mapSpriteHeight('dark_wyvern', 'monster_dragon')).toBe(MAP_DRAGON_H);
    expect(mapSpriteHeight('marcus', 'pegasus_knight', false, 'flying')).toBe(MAP_CAVALRY_H);
    expect(mapSpriteHeight('tsubasa', 'pegasus_knight', true, 'flying')).toBe(MAP_CAVALRY_H);
    expect(mapSpriteHeight('roland', 'wyvern_rider', false, 'flying')).toBe(MAP_CAVALRY_H);
    expect(mapSpriteHeight('serene', 'wyvern_rider', true, 'flying')).toBe(MAP_CAVALRY_H);
    // 戰鬥 6 級
    expect(battleCanvasHeight('dire_wolf', false)).toBe(225);
    expect(battleCanvasHeight('jail_spider', false)).toBe(225);
    expect(battleCanvasHeight('marcus', false)).toBe(356);
    expect(battleCanvasHeight('tsubasa', false, true)).toBe(356);
    expect(battleCanvasHeight('kannazuki_awake', false, true)).toBe(356);
    expect(battleCanvasHeight('ogre_beast', false)).toBe(362);
    expect(battleCanvasHeight('dark_wyvern', false)).toBe(370);
    expect(battleCanvasHeight('roland', false)).toBe(373);
    expect(battleCanvasHeight('serene', false, true)).toBe(373);
    // 規格書連動鎖定
    expect(read('docs/BATTLE_ANIM_SPEC.md')).toContain('全作 6 級體型比例總表');
    const evo = read('docs/APPEARANCE_EVOLUTION_42.md');
    expect(evo).toContain('虛無銀灰瞳（魔化暗金裂紋');
    const ch05 = read('docs/scripts/ch05_crossroads.md');
    expect(ch05).toContain('evil_eye');
    expect(ch05).toContain('ogre_beast');
  });
});
