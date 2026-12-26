import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { BACKGROUNDS, storyBgFor, prepBgFor } from '../src/assets/backgrounds';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('Ch.01→Ch.02 過場劇情銜接與逐行場景背景切換', () => {
  it('storyBgFor 與 prepBgFor 依章節與對話行 bg key 回傳正確前景與安全降級後備圖', () => {
    expect(storyBgFor('chapter01').primary).toBe(BACKGROUNDS.plainFortress);
    expect(storyBgFor('chapter02').primary).toBe(BACKGROUNDS.ch02BurningVillage);
    expect(storyBgFor('chapter02').fallback).toBe(BACKGROUNDS.plainFortress);

    const march = storyBgFor('chapter02', 'ch02MarchSmoke');
    expect(march.primary).toBe(BACKGROUNDS.ch02MarchSmoke);
    expect(march.fallback).toBe(BACKGROUNDS.sortieMarch);

    const village = storyBgFor('chapter02', 'ch02BurningVillage');
    expect(village.primary).toBe(BACKGROUNDS.ch02BurningVillage);
    expect(village.fallback).toBe(BACKGROUNDS.plainFortress);

    expect(prepBgFor('chapter01')).toBe(BACKGROUNDS.sortieMarch);
    expect(prepBgFor('chapter02')).toBe(BACKGROUNDS.ch02BurningVillage);
  });

  it('ch02_opening 具備北上行軍→焦土焚村雙場景過場與全員自然銜接（不再空降）', () => {
    const data = loadGameData('chapter02');
    const opening = data.dialogues.get('ch02_opening')!;
    expect(opening.lines.length).toBeGreaterThanOrEqual(10);
    expect(opening.lines[0].bg).toBe('ch02MarchSmoke');
    expect(opening.lines.some((l) => l.bg === 'ch02BurningVillage')).toBe(true);

    const joined = opening.lines.map((l) => l.text).join('');
    expect(joined).toContain('收魂方尖碑');
    expect(joined).toContain('白石 蓮');
    expect(joined).toContain('黑羽 司');
    expect(joined).toContain('軍議');

    const speakers = new Set(opening.lines.map((l) => l.speaker).filter(Boolean));
    for (const id of ['kai', 'mio', 'barton', 'nia', 'sister_mio', 'lise', 'shiori']) {
      expect(speakers.has(id), id).toBe(true);
    }
  });

  it('main.ts 對話系統與軍議背景已接線 storyBgFor / prepBgFor 與缺圖降級', () => {
    const main = read('src/main.ts');
    expect(main).toContain('storyBgFor(campaign.chapterId, dlg.bg)');
    expect(main).toContain('prepBgFor(campaign.chapterId)');
    expect(main).toContain('this.onerror=null;this.src=');
  });
});
