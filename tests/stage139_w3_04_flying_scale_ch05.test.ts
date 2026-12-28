import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { createGame, applyReinforcements, openChest } from '../src/core/state';
import { movementRange, moveCostOf, terrainAt } from '../src/core/grid';
import { buildQaChapterCampaign, qaChapterIds } from '../src/core/qaMode';
import { addToBag, makeItem } from '../src/core/inventory';
import {
  mapSpriteHeight,
  battleCanvasHeight,
  battleHoverOffsetY,
  battleHudHeadroom,
  isFloatingMapUnit,
  groundYForSide,
  topSafeClampGroundY,
  MAP_CAVALRY_H,
  MAP_GIANT_H,
  MAP_INFANTRY_H,
  FLYING_HOVER_OFFSET_Y,
} from '../src/core/viewport';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('stage139 (W3-04): 飛行移動、6 級體型實戰對接與 Ch.05 骨架（含 ?qa=1 跳關）', () => {
  it('flying 單位（marcus / evil_eye）無視 cliff (#) 與河川（消耗固定 1），可飛越岩壁直取 (23,2) 星鋼寶箱', () => {
    const data = loadGameData('chapter05');
    setChapter(data, 'chapter05');
    const st = createGame(data, 30);

    // Turn 2 玩家階段增援馬庫斯登場於 (12,15)
    st.turn = 2;
    const r2 = applyReinforcements(st, undefined, 'player');
    expect(r2.units.map((u) => u.charId)).toEqual(['marcus']);
    const marcus = r2.units[0];
    expect(marcus.x).toBe(12);
    expect(marcus.y).toBe(15);

    // 峽谷岩壁 cliff (#) 驗證：步兵／騎兵／重甲／潛行不可進入（99），飛行單位耗 1
    expect(terrainAt(data, data.chapter, 21, 2).id).toBe('cliff');
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const evilEye = st.units.find((u) => u.charId === 'evil_eye')!;
    expect(moveCostOf(data, data.chapter, kai, 21, 2)).toBe(99);
    expect(moveCostOf(data, data.chapter, marcus, 21, 2)).toBe(1);
    expect(moveCostOf(data, data.chapter, evilEye, 21, 2)).toBe(1);
    // 河川亦固定消耗 1
    expect(data.terrains.get('river')!.moveCost.flying).toBe(1);

    // 馬庫斯從岩壁外側 (19,2) 跨過 (20,2)(21,2) 岩壁直抵 (23,2) 星鋼寶箱
    marcus.x = 19; marcus.y = 2;
    const range = movementRange(data, data.chapter, st.units, marcus);
    expect(range.has('23,2')).toBe(true);
    expect(range.get('23,2')!.cost).toBe(4);

    // 確認步兵無法進入 (23,2)
    kai.x = 19; kai.y = 2;
    expect(movementRange(data, data.chapter, st.units, kai).has('23,2')).toBe(false);

    // 開啟 (23,2) 星鋼寶箱
    const camp = buildQaChapterCampaign(data, 'chapter05');
    addToBag(data, marcus, makeItem(data, 'chest_key'));
    marcus.x = 23; marcus.y = 2;
    const opened = openChest(st, camp, marcus);
    expect(opened.ok && opened.itemId).toBe('starsteel');
  });

  it('6 級體型實戰對接：marcus (104/356+浮動)、ogre_beast (94/362 且 HUD 頂部留白 ≥ 48px)、evil_eye (y=290 懸空與地面陰影)', () => {
    // 天馬 marcus：地圖 104px + 輕微浮動；戰鬥 356px + 懸空
    expect(mapSpriteHeight('marcus', 'pegasus_knight', false, 'flying')).toBe(MAP_CAVALRY_H);
    expect(battleCanvasHeight('marcus', false)).toBe(356);
    expect(isFloatingMapUnit('marcus', 'flying')).toBe(true);

    // 魔獸巨人 ogre_beast：地圖 94px；戰鬥 1.32x = 362px；確認全地形 HUD 頂部留白 >= 48px 不裁切血條
    expect(mapSpriteHeight('ogre_beast', 'monster_giant', false, 'foot')).toBe(MAP_GIANT_H);
    const ogreH = battleCanvasHeight('ogre_beast', false);
    expect(ogreH).toBe(362);
    for (const terr of ['plain', 'forest', 'fort'] as const) {
      for (const side of ['left', 'right'] as const) {
        const gy = topSafeClampGroundY(groundYForSide(terr, side), ogreH);
        const headroom = battleHudHeadroom(gy, ogreH);
        expect(headroom, `${terr}/${side}`).toBeGreaterThanOrEqual(48);
      }
    }

    // 異形邪眼 evil_eye：地圖 81px + 浮空陰影；戰鬥懸空 y=290（hoverOffsetY = -30px）
    expect(mapSpriteHeight('evil_eye', 'monster_flying', false, 'flying')).toBe(MAP_INFANTRY_H);
    expect(battleHoverOffsetY('evil_eye', 'flying')).toBe(-FLYING_HOVER_OFFSET_Y);
    expect(battleHoverOffsetY('evil_eye', 'flying')).toBe(-30);
    expect(isFloatingMapUnit('evil_eye', 'flying')).toBe(true);
    expect(isFloatingMapUnit('ogre_beast', 'foot')).toBe(false);

    // 驗證渲染層已接線懸空與浮動陰影
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('battleHoverOffsetY(');
    expect(bs).toContain('f.hoverOffsetY');
    const ms = read('src/render/mapScene.ts');
    expect(ms).toContain('isFloatingMapUnit(');
    expect(ms).toContain('floatingUids');
  });

  it('chapter05.json 26x18 骨架完整驗證與 ?qa=1 跳關測試（不破壞 Ch.01–04 正式 CHAPTER_ORDER）', () => {
    const data = loadGameData('chapter05');
    const ch = data.chapter;
    expect(ch.id).toBe('chapter05');
    expect(ch.map.width).toBe(26);
    expect(ch.map.height).toBe(18);
    expect(ch.maxDeploy).toBe(10);
    expect(ch.clearGold).toBe(4500);
    expect(ch.deploySlots).toHaveLength(10);
    expect(ch.escapeTiles).toHaveLength(8);
    expect(ch.allyNpcs).toHaveLength(4); // kotone + 3 supply_cart
    expect(ch.enemies).toHaveLength(18); // 9 帝國 + 9 魔王軍
    expect(ch.chests).toHaveLength(2);

    // 驗證 Turn 5 帝國增援與 Turn 6 魔王軍增援皆可依對應 phase 觸發
    const st = createGame(data, 31);
    expect(st.units.filter((u) => u.faction === 'ally_npc')).toHaveLength(4);
    expect(st.units.filter((u) => u.faction === 'enemy')).toHaveLength(9);
    expect(st.units.filter((u) => u.faction === 'enemy2')).toHaveLength(9);

    st.turn = 5;
    const r5 = applyReinforcements(st, undefined, 'enemy');
    expect(r5.units).toHaveLength(2);
    expect(r5.units.every((u) => u.faction === 'enemy')).toBe(true);

    st.turn = 6;
    const r6 = applyReinforcements(st, undefined, 'enemy2');
    expect(r6.units).toHaveLength(2);
    expect(r6.units.every((u) => u.faction === 'enemy2')).toBe(true);

    // ?qa=1 跳關支援 chapter05 並補齊 Ch.01–04 全員與鑰匙
    expect(qaChapterIds(data)).toContain('chapter05');
    const qaCamp = buildQaChapterCampaign(data, 'chapter05');
    expect(qaCamp.chapterId).toBe('chapter05');
    for (const id of ['kai', 'mio', 'barton', 'ren', 'riku', 'suzu', 'elena', 'hayato']) {
      expect(qaCamp.party.some((m) => m.charId === id), `qa ch05 party:${id}`).toBe(true);
    }
    expect(qaCamp.convoy.some((i) => i.itemId === 'chest_key')).toBe(true);
  });
});
