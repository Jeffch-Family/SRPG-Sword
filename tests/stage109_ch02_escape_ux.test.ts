import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { terrainInfoText } from '../src/core/viewport';
const read = (p: string) => readFileSync(p, 'utf8');
const json = (p: string) => JSON.parse(read(p));

describe('stage109 Ch.02 脫出UX四修正', () => {
  it('修正1 finishUnit 即時 checkEnd 且防重入', () => {
    const main = read('src/main.ts');
    const finish = main.slice(main.indexOf('function finishUnit'), main.indexOf('async function checkEnd'));
    expect(finish).toContain('await checkEnd()');
    expect(finish.indexOf('await checkEnd()')).toBeLessThan(finish.indexOf('void enemyPhase()'));
    expect(main).toContain('checkEndBusy');
  });
  it('修正2 火焰/脫出區標記＋地形條灼傷', () => {
    const map = read('src/render/mapScene.ts');
    expect(map).toContain('drawHazardMarkers');
    expect(map).toContain("rescue_escape");
    expect(map).toContain('escapeMaxX');
    expect(terrainInfoText({ name: '焦土火焰', defBonus: 0, avoidBonus: 0, damagePerTurn: 3 }))
      .toBe('焦土火焰｜物防 +0｜迴避 +0｜灼傷 -3 HP/回合');
  });
  it('修正3 黑羽登場對話＋aggressive', () => {
    const ch = json('data/chapters/chapter02.json');
    const ev = ch.events.find((e: any) => e.turn === 5);
    expect(ev.dialogueId).toBe('ch02_tsukasa_arrive');
    expect(ev.units.find((u: any) => u.characterId === 'tsukasa').ai).toBe('aggressive');
    const dlg = json('data/dialogues/ch02_tsukasa_arrive.json');
    expect(dlg.lines.length).toBeGreaterThanOrEqual(2);
    expect(dlg.lines.length).toBeLessThanOrEqual(3);
    const data = loadGameData('chapter02'); setChapter(data, 'chapter02');
    expect(data.dialogues.has('ch02_tsukasa_arrive')).toBe(true);
  });
  it('修正4 過場文案＋規格同步', () => {
    const opening = json('data/dialogues/ch02_opening.json');
    expect(opening.lines.at(-1).text).toContain('救出蓮後全軍向西側脫出點撤離');
    expect(opening.lines.at(-1).text).toContain('切勿近身硬拼');
    expect(read('docs/GDD.md')).toContain('脫出格（escapeMaxX）與焦土火焰格須具地圖視覺標記');
    expect(read('docs/GDD.md')).toContain('即時判定');
    expect(read('docs/LEVEL_DESIGN_CH02_14.md')).toContain('ch02_tsukasa_arrive');
    expect(read('docs/LEVEL_DESIGN_CH02_14.md')).toContain('aggressive');
    expect(read('docs/SPEC_AUTHORITY_INDEX.md')).toContain('stage109');
  });
});
