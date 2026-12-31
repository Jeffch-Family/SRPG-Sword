import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync, existsSync, statSync } from 'node:fs';
import { audioSrcFor, isAudioFileFailed } from '../src/audio/sfx';
import { EXTERNAL_ANIM, EXTERNAL_MAP_SPRITES, BATTLE_CHARS } from '../src/assets/externalAssets';
import { groundYsForTerrain, groundYForTerrain, topSafeClampGroundY, fighterTopY, BATTLE_TOP_SAFE_Y,
  mapSpriteHeight, MAP_INFANTRY_H, MAP_CAVALRY_H, battleCanvasHeight } from '../src/core/viewport';
import { RANGED_KILL_RETURN_MS } from '../src/render/battleScene';

const read = (p: string) => readFileSync(p, 'utf8');

describe('#26-B 音檔+精靈外部化（方案2）', () => {
  it('runtime 外部 URL、禁 import base64 源', () => {
    expect(audioSrcFor('bgm_title.mp3')).toBe('assets/audio/bgm_title.mp3');
    expect(isAudioFileFailed('bgm_title.mp3')).toBe(false);
    for (const f of ['src/audio/sfx.ts', 'src/render/battleScene.ts', 'src/render/mapScene.ts', 'src/main.ts', 'src/assets/mioAnim.ts']) {
      const s = read(f);
      expect(s, f).not.toMatch(/from '[^']*assets\/(audio|anim|heroAnim|sprites)'/);
    }
    expect(EXTERNAL_ANIM.barton.run3).toBe('assets/sprites/barton/t1/run3.webp');
    expect(EXTERNAL_ANIM.barton.run4).toBe('assets/sprites/barton/t1/run4.webp');
    expect(Object.keys(EXTERNAL_ANIM)).toHaveLength(BATTLE_CHARS.length);
    expect(BATTLE_CHARS.length).toBe(49);
    for (const c of BATTLE_CHARS) expect(EXTERNAL_MAP_SPRITES[c]).toBe(`assets/map/${c}.webp`);
  });
  it('build 解碼腳本與 vite plugin 接線、缺檔降級', () => {
    const script = read('scripts/extract-assets.mjs');
    expect(script).toContain('assets/audio/');
    expect(script).toContain('assets/sprites/');
    expect(script).toContain('assets/map/');
    const vite = read('vite.config.ts');
    expect(vite).toContain('extract-assets.mjs');
    expect(vite).toContain('closeBundle');
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('缺檔降級'); // 單幀失敗退 idle/立繪
    expect(read('src/audio/sfx.ts')).toContain('failedFiles'); // 音檔缺檔靜默
    // 本地 public 外部檔已產生且非空（build 前置）
    for (const p of ['public/assets/audio/bgm_title.mp3', 'public/assets/sprites/kai/t1/idle.webp', 'public/assets/map/boss_garem.webp']) {
      expect(existsSync(p), p).toBe(true);
      expect(statSync(p).size, p).toBeGreaterThan(1000);
    }
  });
});

describe('#26-A2 站位安全線/HUD/小人分級/擊殺回鏡', () => {
  it('groundY 降40、橋統一標準（#26-A3）', () => {
    expect(groundYsForTerrain('bridge')).toEqual({ leftGroundY: 648, rightGroundY: 656 });
    expect(groundYForTerrain('bridge')).toBe(652);
    expect(groundYsForTerrain('plain')).toEqual({ leftGroundY: 648, rightGroundY: 656 });
    expect(groundYsForTerrain('forest').leftGroundY).toBe(642);
    expect(groundYsForTerrain('fort').rightGroundY).toBe(640);
  });
  it('Top Safe-Zone Clamp 防擋頭', () => {
    expect(BATTLE_TOP_SAFE_Y).toBe(132);
    // 現行站位頭頂皆在安全線下
    for (const [id, mounted, boss] of [['kai', false, false], ['barton', true, false], ['boss_garem', false, true]] as const) {
      const h = battleCanvasHeight(id, mounted, boss);
      expect(fighterTopY(topSafeClampGroundY(652, h), h), id).toBeGreaterThanOrEqual(BATTLE_TOP_SAFE_Y);
    }
    expect(topSafeClampGroundY(300, 400)).toBe(532); // 越界下移
    expect(topSafeClampGroundY(652, 274)).toBe(652); // 未越界不動
    expect(read('src/render/battleScene.ts')).toContain('topSafeClampGroundY(groundYForSide');
  });
  it('步兵小人微縮、騎兵/Boss 1.25-1.3x', () => {
    expect(MAP_INFANTRY_H).toBe(81); // 94*0.865
    expect(MAP_CAVALRY_H / MAP_INFANTRY_H).toBeGreaterThanOrEqual(1.25);
    expect(MAP_CAVALRY_H / MAP_INFANTRY_H).toBeLessThanOrEqual(1.3);
    expect(mapSpriteHeight('barton')).toBe(104);
    expect(mapSpriteHeight('boss_garem', undefined, true) / MAP_INFANTRY_H).toBeCloseTo(1.28, 5);
    for (const id of ['kai', 'mio', 'nia', 'sister_mio', 'lise', 'soldier'])
      expect(mapSpriteHeight(id), id).toBeLessThanOrEqual(83);
  });
  it('HUD緊湊 + 遠程擊殺300ms回鏡結算 + 規格同步', () => {
    const html = read('index.html');
    expect(html).toContain('#26-A2 最終覆寫層：戰鬥HUD緊湊');
    expect(html).toContain('width:6.2cqw!important');
    expect(RANGED_KILL_RETURN_MS).toBe(300);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('panCameraTo(actor.homeX, RANGED_KILL_RETURN_MS)');
    expect(bs).toContain('this.battleDist >= 2 && ev.targetHpAfter <= 0');
    for (const doc of ['docs/BATTLE_ANIM_SPEC.md', 'docs/ART_STYLE_GUIDE.md']) {
      const s = read(doc);
      expect(s, doc).toContain('#26-A2');
      expect(s, doc).toContain('648/656');
      expect(s, doc).toContain('300ms');
    }
    expect(read('docs/ART_STYLE_GUIDE.md')).toContain('1.28x');
  });
});
