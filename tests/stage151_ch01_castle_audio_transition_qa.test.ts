import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { existsSync, readFileSync, statSync } from 'node:fs';
import { BACKGROUNDS, battleBgForTerrainGroup } from '../src/assets/backgrounds';
import { terrainBgGroup } from '../src/core/advanced';
import {
  CHAPTER_MAP_BGM_FILE,
  findSeamlessLoopBounds,
  resolveChapterBgmFile,
} from '../src/audio/bgmLogic';

const urlOf = (p: string) => new URL(`../${p}`, import.meta.url);
const readText = (p: string): string => readFileSync(urlOf(p), 'utf8');

function isLikelyMp3(buf: Uint8Array): boolean {
  if (buf.length < 4) return false;
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return true;
  return buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
}

describe('stage151: Ch.01 castle BG/map mask, gapless chapter BGM, zero-black transition & weapon hit SFX', () => {
  it('Ch.01 fort/gate/wall/village resolve to plainFortress while plain/forest/bridge keep 2W panoramas', () => {
    expect(battleBgForTerrainGroup(terrainBgGroup('fort'), 'chapter01')).toBe(BACKGROUNDS.plainFortress);
    expect(battleBgForTerrainGroup(terrainBgGroup('gate'), 'chapter01')).toBe(BACKGROUNDS.plainFortress);
    expect(battleBgForTerrainGroup(terrainBgGroup('wall'), 'chapter01')).toBe(BACKGROUNDS.plainFortress);
    expect(battleBgForTerrainGroup(terrainBgGroup('village'), 'chapter01')).toBe(BACKGROUNDS.plainFortress);
    expect(battleBgForTerrainGroup(terrainBgGroup('plain'), 'chapter01')).toBe(BACKGROUNDS.ch01BattlePlain);
    expect(battleBgForTerrainGroup(terrainBgGroup('forest'), 'chapter01')).toBe(BACKGROUNDS.ch01BattleForest);
    expect(battleBgForTerrainGroup(terrainBgGroup('bridge'), 'chapter01')).toBe(BACKGROUNDS.bridgeBattle);

    const battleSrc = readText('src/render/battleScene.ts');
    expect(battleSrc).toContain("if (group === 'fort') return BACKGROUNDS.plainFortress;");
    expect(battleSrc).toContain('BACKGROUNDS.plainFortress,');

    const mapSrc = readText('src/render/mapScene.ts');
    expect(mapSrc).toContain('isProtectedFeature');
    expect(mapSrc).toContain("ctx.clip('evenodd')");
    expect(mapSrc).toContain("gateG.label='gate-slab'");
    expect(mapSrc).not.toContain('gateG.poly([px+14,py+32,px+14,py+12,px+30,py+2,px+46,py+12,px+46,py+32]).fill(0x2c313a)');
  });

  it('produces 6 distinct chapter map BGM MP3s across Ch.01–Ch.06 plus valid external files & rival battle track', () => {
    const mapFiles = ['chapter01', 'chapter02', 'chapter03', 'chapter04', 'chapter05', 'chapter06'].map(
      (ch) => resolveChapterBgmFile('map_player', ch),
    );
    expect(new Set(mapFiles).size).toBe(6);
    expect(Object.keys(CHAPTER_MAP_BGM_FILE)).toHaveLength(8); // Ch.01–06 專屬 6 曲 + Ch.07/08 沿用 bgm_map_act2.mp3

    expect(resolveChapterBgmFile('battle_player', 'chapter01')).toBe('bgm_battle.mp3');
    expect(resolveChapterBgmFile('battle_player', 'chapter02')).toBe('bgm_battle_enemy.mp3');
    expect(resolveChapterBgmFile('battle_player', 'chapter03')).toBe('bgm_battle_rival.mp3');
    expect(resolveChapterBgmFile('battle_player', 'chapter04')).toBe('bgm_battle_rival.mp3');
    expect(resolveChapterBgmFile('battle_player', 'chapter01', { rivalBattle: true })).toBe('bgm_battle_rival.mp3');
    expect(resolveChapterBgmFile('map_player', 'chapter02', { cue: 'map_urgent' })).toBe('bgm_map_urgent.mp3');
    expect(resolveChapterBgmFile('off', 'chapter01')).toBeNull();

    for (const file of [
      'bgm_map_urgent.mp3',
      'bgm_map_underground.mp3',
      'bgm_map_night.mp3',
      'bgm_map_act2.mp3',
      'bgm_ch06_prison.mp3',
      'bgm_battle_rival.mp3',
    ]) {
      const full = urlOf(`public/assets/audio/${file}`);
      expect(existsSync(full), `missing ${file}`).toBe(true);
      expect(statSync(full).size, `${file} too small`).toBeGreaterThan(300_000);
      const head = readFileSync(full) as Uint8Array;
      expect(isLikelyMp3(head.subarray(0, 16)), `${file} invalid mp3`).toBe(true);
    }

    const lic = readText('public/assets/audio/LICENSES_AUDIO.md');
    for (const slug of ['bgm_orchestra18', 'bgm_orchestra19', 'bgm_orchestra22', 'bgm_orchestra20', 'bgm_fantasy15', 'bgm_fantasy09']) {
      expect(lic, slug).toContain(slug);
    }
  });

  it('findSeamlessLoopBounds trims encoder head/tail padding and snaps to zero-crossing', () => {
    const sr = 1000;
    const arr = new Float32Array(sr * 2);
    // 50ms leading silence, 1.9s sine wave, 50ms trailing silence
    for (let i = 50; i < 1950; i++) {
      arr[i] = Math.sin((2 * Math.PI * (i - 50)) / 20);
    }
    const bounds = findSeamlessLoopBounds(arr, sr);
    expect(bounds.start).toBeGreaterThanOrEqual(0.045);
    expect(bounds.start).toBeLessThanOrEqual(0.08);
    expect(bounds.end).toBeGreaterThanOrEqual(1.93);
    expect(bounds.end).toBeLessThanOrEqual(1.96);
  });

  it('wires AudioBuffer gapless loop, bgmGen race guard, SE de-harsher, zero-black exit order & weapon hitKind SFX', () => {
    const sfxSrc = readText('src/audio/sfx.ts');
    expect(sfxSrc).toContain('createBiquadFilter');
    expect(sfxSrc).toContain('createDynamicsCompressor');
    expect(sfxSrc).toContain('bgmBufSlots');
    expect(sfxSrc).toContain('loopStart');
    expect(sfxSrc).toContain('loopEnd');
    expect(sfxSrc).toContain('let bgmGen = 0');
    expect(sfxSrc).toContain('setBgmVol(1, 30)');

    const battleSrc = readText('src/render/battleScene.ts');
    expect(battleSrc).toContain('preloadChapter(');
    expect(battleSrc).toContain("else if (hitKind === 'bow')");
    expect(battleSrc).toContain("else if (hitKind === 'magic')");
    expect(battleSrc).toContain("else if (hitKind === 'hammer' || hitKind === 'axe')");
    expect(battleSrc).toContain("else if (hitKind === 'lance')");
    expect(battleSrc).toContain('keepAtmo');
    const showIdx = battleSrc.indexOf('this.root.visible = true;');
    const onReadyIdx = battleSrc.indexOf('opts?.onReady?.();');
    expect(showIdx).toBeGreaterThan(0);
    expect(onReadyIdx).toBeGreaterThan(showIdx);

    const mainSrc = readText('src/main.ts');
    expect(mainSrc).toContain('mapScene.root.visible = true;\n  battleScene.hide();');
    expect(mainSrc).toContain('setBgmChapter(');
    expect(mainSrc).toContain('dataset.bgmTrack');
    expect(mainSrc).toContain('{ cue: line.bgm }');
    expect(mainSrc).toContain('{ rivalBattle }');
  });
});
