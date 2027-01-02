import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { mapSpriteHeight, MAP_SPRITE_H } from '../src/core/viewport';
import { HERO_MAP_SPRITES } from '../src/assets/heroAnim';

// 2026-12-26 量測：敵軍小人像素風約3.5頭身 opaque191-246x240 顯示高94；
// 我方舊小人厚塗約4頭身 opaque寬108-183，同高體寬約敵軍一半。
// 重繪後我方 opaque168-188x236-238（art-src-28），顯示高回歸敵軍基準微調。
describe('地圖小人敵我統一', () => {
  it('顯示高：敵軍81基準（#26-A2微縮）、我方依身高微調、巴頓騎馬104、Boss x1.28', () => {
    expect(mapSpriteHeight('soldier')).toBe(81);
    expect(mapSpriteHeight('brigand')).toBe(81);
    expect(MAP_SPRITE_H).toEqual({
      kai: 83, mio: 82, nia: 77, sister_mio: 82, lise: 81, barton: 104,
      ren: 82, silas: 82, dire_wolf: 68, kotone: 82, makoto: 84, onizuka: 90, barto: 104,
      jail_spider: 68, kenta: 82, noah: 82, aurelia: 82, reina: 82, imperial_cleric: 81,
      ayaka: 82, valhart: 104, imperial_cavalier: 104,
      gaius: 84, homura: 83, roland: 104, tsubasa: 104, imperial_pegasus: 104,
    }); // 新角細身拉高補視覺量＋Ch.05/06/07/08 顯示高定案
    expect(mapSpriteHeight('boss_garem', undefined, true)).toBeCloseTo(81 * 1.28, 5);
    for (const id of ['kai', 'mio', 'nia', 'sister_mio', 'lise'])
      expect(Math.abs(mapSpriteHeight(id) - 81), id).toBeLessThanOrEqual(5);
  });

  it('我方6人新小人已嵌入（webp data URI）', () => {
    for (const id of ['kai', 'mio', 'nia', 'barton', 'sister_mio', 'lise']) {
      expect(HERO_MAP_SPRITES[id].startsWith('data:image/webp;base64,'), id).toBe(true);
      expect(HERO_MAP_SPRITES[id].length, id).toBeGreaterThan(10000);
    }
  });

  it('mapScene 實際派發 mapSpriteHeight，STYLE_LOCK 規格同步', () => {
    const src = readFileSync('src/render/mapScene.ts', 'utf8');
    expect(src).toContain('mapSpriteHeight(u.charId, u.classId, u.isBoss,');
    const lock = readFileSync('docs/STYLE_LOCK.md', 'utf8');
    expect(lock).toContain('敵我統一像素戰棋風');
    expect(lock).toContain('art-src-28');
    // 菱形立繪徽章移除：僅Boss/選中小型標記，不遮頭；小人原色無藍灰染色
    expect(src).not.toContain('spr.width = 122');
    expect(src).toContain('badge.visible = u.isBoss || u.uid === selectedUid');
    expect(src).not.toContain('0xb9c8e8');
    expect(src).toContain('body.y = 0; body.scale.y = 1'); // 腳底貼地禁浮動
  });
});
