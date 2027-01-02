import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { existsSync, readFileSync, statSync } from 'node:fs';
import { CHAPTER_ORDER, nextChapterId } from '../src/core/campaign';
import { CHAPTER_PAR_TURNS, calculateChapterBexp } from '../src/core/bexp';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const urlOf = (p: string) => new URL(`../${p}`, import.meta.url);

describe('stage152: Ch.06 L3 PASS seal, mainline CHAPTER_ORDER, favicon & 844x390 HUD fix', () => {
  it('wires chapter06 into CHAPTER_ORDER with nextChapterId continuity', () => {
    expect(CHAPTER_ORDER.slice(0, 6)).toEqual([
      'chapter01',
      'chapter02',
      'chapter03',
      'chapter04',
      'chapter05',
      'chapter06',
    ]);
    expect(nextChapterId('chapter05')).toBe('chapter06');
    expect(nextChapterId('chapter06')).toBe('chapter07');
  });

  it('registers chapter06 par turn (14) and calculates speed + captive BEXP bonuses', () => {
    expect(CHAPTER_PAR_TURNS.chapter06).toBe(14);
    const data = loadGameData('chapter06');
    const st = createGame(data, 152);
    st.turn = 12;
    const bexp = calculateChapterBexp(st);
    expect(bexp.items.some((it) => it.label.includes('速攻獎勵（第 12/14 回合）'))).toBe(true);
    expect(bexp.items.some((it) => it.label.includes('俘虜全數生還'))).toBe(true);
    expect(bexp.total).toBeGreaterThan(200);
  });

  it('ships valid favicon.svg and favicon.ico and links both in index.html head', () => {
    expect(existsSync(urlOf('public/favicon.svg'))).toBe(true);
    expect(existsSync(urlOf('public/favicon.ico'))).toBe(true);
    expect(statSync(urlOf('public/favicon.svg')).size).toBeGreaterThan(100);
    expect(statSync(urlOf('public/favicon.ico')).size).toBeGreaterThan(100);

    const html = read('index.html');
    expect(html).toContain('<link rel="icon" type="image/svg+xml" href="./favicon.svg" />');
    expect(html).toContain('<link rel="icon" href="./favicon.ico" sizes="any" />');
    expect(html).toContain('<div class="sub">法爾塞利亞戰記　・　Ch.01–07</div>');
  });

  it('applies non-overlapping mobile <=960px top HUD layout rules', () => {
    const html = read('index.html');
    const start = html.indexOf('@media (max-width:960px){');
    expect(start).toBeGreaterThan(-1);
    const block = html.slice(start, start + 1200);
    expect(block).toContain('#gold-bar{left:max(6px,var(--safe-l))!important');
    expect(block).toContain('#party-toggle{left:calc(max(6px,var(--safe-l)) + 96px)!important');
    expect(block).toContain('#turn-banner{left:calc(max(6px,var(--safe-l)) + 236px)!important;transform:none!important');
  });
});
