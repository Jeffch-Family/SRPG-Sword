import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { EXPANDED_BGM_FALLBACK, IMPLEMENTED_BGM_KEYS, resolveCueBgm } from '../src/audio/bgmLogic';
import { loadGameData } from '../src/data/loader';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('stage113 全 15 章逐章音樂規格、7 大氣氛音效總表與對話音訊 Cue 接線', () => {
  it('docs/BGM_TRACKS.md 覆蓋 Ch.00～Ch.14 全 15 章分配表與 7 大氣氛對照表', () => {
    const doc = read('docs/BGM_TRACKS.md');
    for (let i = 0; i <= 14; i++) {
      const tag = `Ch.${String(i).padStart(2, '0')}`;
      expect(doc, tag).toContain(tag);
    }
    for (const mood of ['school', 'scorched_escape', 'dark_conspiracy', 'night_stealth', 'underground_mine', 'epic_rival', 'sacred_finale']) {
      expect(doc, mood).toContain(`\`${mood}\``);
    }
    expect(doc).toContain('DialogueLine.bgm');
    expect(doc).toContain('DialogueLine.sfx');
  });

  it('resolveCueBgm 正確解析現行 10 首與全部 14 個擴充鍵並安全降級至現有真實曲目', () => {
    for (const k of IMPLEMENTED_BGM_KEYS) {
      expect(resolveCueBgm(k), k).toBe(k);
    }
    for (const [cue, fallback] of Object.entries(EXPANDED_BGM_FALLBACK)) {
      const resolved = resolveCueBgm(cue);
      expect(resolved, cue).toBe(fallback);
      expect(IMPLEMENTED_BGM_KEYS.has(resolved!), `${cue} -> ${resolved}`).toBe(true);
    }
    expect(resolveCueBgm('story_dark')).toBe('map_enemy');
    expect(resolveCueBgm('battle_rival')).toBe('battle_boss');
    expect(resolveCueBgm('nonexistent_key')).toBeNull();
    expect(resolveCueBgm(undefined)).toBeNull();
  });

  it('main.ts 與 Ch.02 過場／登場對話已接線 bgm/sfx 氣氛切換', () => {
    const main = read('src/main.ts');
    expect(main).toContain('resolveCueBgm(line.bgm)');
    expect(main).toContain('playCueSfx(line.sfx)');

    const data = loadGameData('chapter02');
    const opening = data.dialogues.get('ch02_opening')!;
    expect(opening.lines[0].bgm).toBe('story_dark');
    expect(opening.lines.some((l) => l.bgm === 'map_urgent' && l.sfx === 'phaseHorn')).toBe(true);

    const arrive = data.dialogues.get('ch02_tsukasa_arrive')!;
    expect(arrive.lines[0].bgm).toBe('battle_rival');
    expect(arrive.lines[0].sfx).toBe('hoofbeat');

    const schema = read('docs/DATA_SCHEMA.md');
    expect(schema).toContain('bgm?');
    expect(schema).toContain('sfx?');
  });
});
