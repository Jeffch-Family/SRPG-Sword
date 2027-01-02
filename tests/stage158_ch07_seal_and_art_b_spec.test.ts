import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { execFileSync } from 'node:child_process';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { CHAPTER_ORDER, nextChapterId } from '../src/core/campaign';
import { mapSpriteHeight } from '../src/core/viewport';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('stage158: Ch.07 seal verification & global B-version art spec + CI sync', () => {
  it('confirms Ch.07 sealed in CHAPTER_ORDER and Ch.01–08 subtitle', () => {
    expect(CHAPTER_ORDER.slice(0, 7)).toEqual([
      'chapter01',
      'chapter02',
      'chapter03',
      'chapter04',
      'chapter05',
      'chapter06',
      'chapter07',
    ]);
    expect(nextChapterId('chapter06')).toBe('chapter07');
    expect(nextChapterId('chapter07')).toBe('chapter08');
    expect(read('index.html')).toContain('<div class="sub">法爾塞利亞戰記　・　Ch.01–08</div>');
  });

  it('locks B-version Japanese cel-painterly portraits & 2.5–3 head micro-Q map sprites across authoritative specs', () => {
    const styleLock = read('docs/STYLE_LOCK.md');
    const artGuide = read('docs/ART_STYLE_GUIDE.md');
    const qaSpec = read('docs/QA_PLAYTEST_SPEC.md');
    const agents = read('AGENTS.md');

    for (const [name, text] of [
      ['STYLE_LOCK.md', styleLock],
      ['ART_STYLE_GUIDE.md', artGuide],
      ['QA_PLAYTEST_SPEC.md', qaSpec],
      ['AGENTS.md', agents],
    ] as const) {
      expect(text, `${name} 2.5–3 頭身`).toContain('2.5–3 頭身');
      expect(text, `${name} 190×240`).toContain('190×240');
      expect(text, `${name} 256×240`).toContain('256×240');
      expect(text, `${name} y=240`).toContain('y=240');
    }

    for (const [name, text] of [
      ['STYLE_LOCK.md', styleLock],
      ['ART_STYLE_GUIDE.md', artGuide],
      ['AGENTS.md', agents],
    ] as const) {
      expect(text, `${name} 日系賽璐璐＋輕厚塗`).toContain('日系賽璐璐＋輕厚塗');
      expect(text, `${name} ayaka anchor`).toContain('ayaka');
      expect(text, `${name} valhart anchor`).toContain('valhart');
    }
  });

  it('keeps mapSpriteHeight invariants unchanged (foot 81–84, mounted 104)', () => {
    expect(mapSpriteHeight('soldier')).toBe(81);
    expect(mapSpriteHeight('ayaka')).toBe(82);
    expect(mapSpriteHeight('mio')).toBe(82);
    expect(mapSpriteHeight('kai')).toBe(83);
    expect(mapSpriteHeight('barton', 'cavalier', false, 'mounted')).toBe(104);
    expect(mapSpriteHeight('valhart', 'great_knight', true, 'mounted')).toBe(104);
    expect(mapSpriteHeight('imperial_cavalier', 'cavalier', false, 'mounted')).toBe(104);
  });

  it('passes L1 pixel metrics CI script cleanly under B-version rules', () => {
    // @ts-expect-error 無 @types/node
    const proc = process;
    const out = execFileSync(proc.execPath, ['scripts/check-sprite-metrics.mjs'], {
      encoding: 'utf8',
    });
    expect(out).toContain('face=');
    expect(out).toContain('[check:sprites] PASS');
  });

  it('locks face/*.webp (256×256) horizontal centering spec across docs and validates face/ in check-sprite-metrics.mjs', () => {
    for (const [name, text] of [
      ['STYLE_LOCK.md', read('docs/STYLE_LOCK.md')],
      ['ART_STYLE_GUIDE.md', read('docs/ART_STYLE_GUIDE.md')],
      ['QA_PLAYTEST_SPEC.md', read('docs/QA_PLAYTEST_SPEC.md')],
    ] as const) {
      expect(text, `${name} 256×256`).toContain('256×256');
      expect(text, `${name} x ≈ 128`).toContain('x ≈ 128');
      expect(text, `${name} ±8px`).toContain('±8px');
      expect(text, `${name} y=256`).toContain('y=256');
      expect(text, `${name} 懸空切邊`).toContain('懸空切邊');
    }
    const script = read('scripts/check-sprite-metrics.mjs');
    expect(script).toContain("public/assets/face");
    expect(script).toContain('faceWarnings');
  });
});
