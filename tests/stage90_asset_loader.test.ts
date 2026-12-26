import { describe, it, expect } from 'vitest';
import { externalSpriteUrl, detectUltTier, ultSequence, runCycleFrames, tierFallbackChain, CHAPTER_SPRITES } from '../src/assets/spriteManifest';
import { preloadChapterAssets, releaseChapterAssets } from '../src/assets/chapterPreloader';

describe('#26-A 外部WebP路徑與偵測', () => {
  it('路徑慣例 assets/sprites/{charId}/{tier}/{frame}.webp', () => {
    expect(externalSpriteUrl('barton', 't1', 'run3')).toBe('assets/sprites/barton/t1/run3.webp');
    expect(externalSpriteUrl('kai', 't5', 'ult_finish')).toBe('assets/sprites/kai/t5/ult_finish.webp');
  });
  it('ult自動偵測 5/4=S、3/2=A、1/0=none降級', () => {
    const all = ['ult_pose', 'ult_windup', 'ult_strike1', 'ult_strike2', 'ult_finish'];
    expect(detectUltTier(all)).toBe('S');
    expect(detectUltTier(all.slice(0, 4))).toBe('S');
    expect(detectUltTier(all.slice(0, 3))).toBe('A');
    expect(detectUltTier(all.slice(0, 2))).toBe('A');
    expect(detectUltTier(all.slice(0, 1))).toBe('none');
    expect(detectUltTier([])).toBe('none');
    expect(ultSequence(all.slice(0, 3))).toEqual(all.slice(0, 3));
    expect(ultSequence([])).toEqual([]);
  });
  it('騎兵run循環：4幀齊播4、缺圖相容2', () => {
    expect(runCycleFrames(['run1', 'run2', 'run3', 'run4'])).toEqual(['run1', 'run2', 'run3', 'run4']);
    expect(runCycleFrames(['run1', 'run2'])).toEqual(['run1', 'run2']);
    expect(runCycleFrames(['run1', 'run2', 'run3'])).toEqual(['run1', 'run2']);
  });
  it('tier降級鏈 t5→t3→t1', () => {
    expect(tierFallbackChain('t5')).toEqual(['t5', 't3', 't1']);
    expect(tierFallbackChain('t3')).toEqual(['t3', 't1']);
    expect(tierFallbackChain('t1')).toEqual(['t1']);
  });
});

describe('#26-A 章節預載與缺圖降級', () => {
  it('外部全缺時降級missing、0例外、不中斷（#26-B無內嵌後備）', async () => {
    releaseChapterAssets();
    const embedded = Object.fromEntries(CHAPTER_SPRITES.ch01.map((c) => [c, ['idle', 'run1', 'run2', 'windup', 'strike', 'recovery', 'hurt', 'dodge']]));
    const r = await preloadChapterAssets('ch01', { embeddedFrames: embedded, probe: async () => false });
    expect(r.external).toBe(0);
    expect(r.embeddedFallback).toBe(0); expect(r.missing).toBeGreaterThan(0);
    expect(r.availableFrames.get('barton')?.has('idle')).toBe(false);
    expect(detectUltTier(r.availableFrames.get('kai')!)).toBe('none');
  });
  it('外部存在時優先外部', async () => {
    releaseChapterAssets();
    const r = await preloadChapterAssets('ch02', { embeddedFrames: {}, probe: async (u) => u.includes('/idle.') });
    expect(r.external).toBe(CHAPTER_SPRITES.ch02.length);
    expect(r.availableFrames.get('kai')?.has('idle')).toBe(true);
  });
  it('未知章節回空報告不報錯', async () => {
    const r = await preloadChapterAssets('ch99', { probe: async () => false });
    expect(r.external + r.embeddedFallback + r.missing).toBe(0);
  });
});
