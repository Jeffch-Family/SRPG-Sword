import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { shouldDualBackground } from '../src/core/advanced';
import { projectileTrajectory } from '../src/core/viewport';
import { cavalryChargeLayout, returnStateAfterStrike, cutInQuoteFor, resolveMagicVisual } from '../src/render/skillFx';
import { bossTalkLines } from '../src/core/bossTalk';
import { currentClassLabel } from '../src/core/detail';
const read = (p: string) => readFileSync(p, 'utf8');
const skills = JSON.parse(read('data/skills.json'));
const chars = JSON.parse(read('data/characters.json'));
const byId = (id: string) => skills.find((s: any) => s.id === id);

describe('B級全改＋#25-A4', () => {
  it('B4 技能參數：蒼真x1.3/炎紋x2.7 skl/楓crit+30', () => {
    expect(byId('azure_combo')).toMatchObject({ type: 'damage_multiplier', value: 1.3 });
    expect(byId('flame_burst')).toMatchObject({ value: 2.7, activation: { formula: 'skl' } });
    expect(byId('deadeye').value).toBe(30);
  });
  it('B5 澪月影一閃取代vantage、葛雷姆必殺可觸發', () => {
    expect(byId('mio_moon_flash')).toMatchObject({ type: 'damage_multiplier', value: 2, cutIn: true });
    expect(chars.find((c: any) => c.id === 'mio').skillIds).toEqual(['mio_moon_flash']);
    expect(chars.find((c: any) => c.id === 'boss_garem').skillIds).toContain('garem_crush');
    expect(byId('garem_crush').cutIn).toBe(true);
  });
  it('A4 雙人同框廢單邊、弓弧12-18必殺0、巴頓跑道>=60%', () => {
    for (const d of [1, 2, 3]) expect(shouldDualBackground(d, 'plain', 'forest')).toBe(false);
    expect(projectileTrajectory('bow', 2).arcHeight).toBe(12);
    expect(projectileTrajectory('bow', 3).arcHeight).toBe(18);
    expect(projectileTrajectory('bowSkill', 3).arcHeight).toBe(0);
    const l = cavalryChargeLayout(1280, 'right');
    expect(l.runway60).toBe(true); expect(l.chargerAtEdge).toBe(true); expect(l.defenderAlpha).toBe(1);
  });
  it('A4 回位狀態機/Cut-in台詞/職業名/莉瑟visual非null', () => {
    expect(returnStateAfterStrike({ actorDead: false, displacedPx: 200 })).toBe('return-home');
    expect(returnStateAfterStrike({ actorDead: false, displacedPx: 2 })).toBe('stay');
    expect(returnStateAfterStrike({ actorDead: true, displacedPx: 200 })).toBe('dead');
    for (const c of chars.filter((x: any) => x.ultStyle.tier !== 'generic'))
      expect(c.ultStyle.quote.length, c.id).toBeGreaterThan(3);
    expect(cutInQuoteFor('sister_mio', '聖光奇蹟', '「聖光啊，降下審判！」')).toContain('癒合');
    expect(currentClassLabel({ charId: 'boss_garem', level: 6 } as any)).toBe('鋼鐵守將');
    expect(currentClassLabel({ charId: 'lise', level: 3 } as any)).toBe('炎紋魔導士');
    expect(resolveMagicVisual({}).element).toBeTruthy();
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('if (!orb) meteor.destroy()');
    expect(bs).toContain('固定鏡頭');
  });
  it('A4 Boss對話依交戰者/軍議栞/治療HUD', () => {
    const lines = JSON.parse(read('data/dialogues/ch01_boss.json')).lines;
    const talk = bossTalkLines(lines, 'lise', 'boss_garem');
    expect(talk.map((l: any) => l.speaker)).toEqual(['boss_garem', 'lise', 'boss_garem']);
    const html = read('index.html');
    expect(html).toContain('#prep-hall-aside .prep-hall-portrait img');
    expect(html).toContain('#battle-hud.heal-hud');
  });
  it('B1/B2/B3/B9 文件定案', () => {
    const bible = read('docs/STORY_BIBLE.md');
    expect(bible).toContain('29 名學生');
    expect(bible).not.toContain('30 名學生');
    expect(read('docs/EPILOGUES_28.md')).toContain('失敗分支');
    expect(bible).toContain('奴隸魔紋解除');
  });
});
