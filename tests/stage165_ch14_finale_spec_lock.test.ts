import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync, readdirSync } from 'node:fs';
import { STORY_FLAG_IDS } from '../src/core/campaign';
import { KANNAZUKI_MEMORIAL_NOTE } from '../src/core/roster';

const read = (p: string) => readFileSync(p, 'utf8');

function walkFiles(dir: string, ext: RegExp): string[] {
  const out: string[] = [];
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${ent.name}`;
    if (ent.isDirectory()) out.push(...walkFiles(p, ext));
    else if (ext.test(ent.name)) out.push(p);
  }
  return out;
}

describe('stage165 Ch.14 終盤總定案（不回去版＋尤特納式三階段＋合體技規格）跨倉鎖定守衛', () => {
  const BANNED_LEGACY_TERMS = [
    '神無月 零',
    '神無月零',
    '破曉新世',
    '歸鄉的代價',
    '星界雙星',
    'CHOICE_DESTROY_GATE',
    'CHOICE_OPEN_GATE',
    'CHOICE_STABILIZE_GATE',
    '固定人選',
    '返鄉（3 人）',
    '強行返鄉',
    '灰燼法爾',
  ] as const;

  it('全倉 docs / src / tests（排除歸檔 DESIGN_AUDIT 與本測試檔）零舊名／零舊結局殘留', () => {
    const targets = [
      ...walkFiles('docs', /\.md$/).filter((p) => p !== 'docs/DESIGN_AUDIT_2026-12-26.md'),
      ...walkFiles('src', /\.ts$/),
      ...walkFiles('tests', /\.ts$/).filter((p) => p !== 'tests/stage165_ch14_finale_spec_lock.test.ts'),
    ];
    const hits: string[] = [];
    for (const file of targets) {
      const content = read(file);
      for (const term of BANNED_LEGACY_TERMS) {
        if (content.includes(term)) hits.push(`${file} => ${term}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('STORY_FLAG_IDS 與 roster 顯示名對齊新三大結局旗標與神無月 弦（保留 12 個宿敵旗標）', () => {
    for (const id of ['CHOICE_IRON_KING', 'CHOICE_NO_KING', 'CHOICE_DAWN_CHARTER']) {
      expect(STORY_FLAG_IDS).toContain(id);
    }
    expect(STORY_FLAG_IDS.filter((f) => f.startsWith('FLAG_RIVAL'))).toHaveLength(12);
    expect(KANNAZUKI_MEMORIAL_NOTE).toContain('神無月 弦（C35）');
  });

  it('紅線鍵名、新專武、合體技規格、音訊鍵與 6 項 PixiJS 引擎方案全數就位', () => {
    const ch14 = read('docs/scripts/ch14_dawn_or_home.md');
    expect(ch14).toContain('# 第 14 章《破曉之劍，抑或歸鄉之門》');
    expect(ch14).toContain('百年反制星晶');
    expect(ch14).toContain('CHOICE_IRON_KING');
    expect(ch14).toContain('CHOICE_NO_KING');
    expect(ch14).toContain('CHOICE_DAWN_CHARTER');

    const mapBg = read('docs/MAP_BG_SPEC.md');
    expect(mapBg).toContain('ch10ZeroAltar');
    expect(mapBg).toContain('ch14EndingHome');
    expect(mapBg).toContain('ch14BattleDawnResonance');
    expect(mapBg).toContain('無王之土');

    const skills = read('docs/SKILLS_42.md');
    expect(skills).toContain('kannazuki_dark_blade');
    for (const sfxKey of ['combo_array_resonance', 'barrier_zero_block', 'combo_relay_whoosh', 'finale_dawn_shatter']) {
      expect(skills, sfxKey).toContain(sfxKey);
      expect(read('docs/BGM_TRACKS.md'), sfxKey).toContain(sfxKey);
    }
    expect(read('docs/BGM_TRACKS.md')).toContain('finale_dawn_resonance');

    const weapons = read('docs/WEAPONS_SPEC.md');
    expect(weapons).toContain('celestial_moonshadow_naginata');
    expect(weapons).toContain('共 13 件');
    expect(read('docs/README.md')).toContain('專武 13 件');

    const anim = read('docs/BATTLE_ANIM_SPEC.md');
    for (const token of ['playFinaleCombo', 'finaleCamMode', 'lockBgm', 'Impact Frame', 'weaponFx', 'dawnGlowLayer']) {
      expect(anim, token).toContain(token);
    }
  });
});
