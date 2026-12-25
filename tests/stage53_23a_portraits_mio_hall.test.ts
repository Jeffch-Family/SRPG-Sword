import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { forecast } from '../src/core/combat';
import { quickCardHtml, epithetForUnit } from '../src/core/detail';
import { NEW_PORTRAITS, PORTRAIT_FOCUS, portraitFor, portraitStyle } from '../src/assets/portraits';
import { shioriBriefing, prepHallAsideHtml, promotionEntryHtml } from '../src/core/prepHall';
import { deathQuoteFor } from '../src/core/deathQuotes';

const read = (p: string) => readFileSync(p, 'utf8');

describe('#23-A 新立繪資產與焦點', () => {
  it('8 張立繪 import 對映齊全、每人焦點在合理範圍', () => {
    for (const id of ['kai', 'mio', 'nia', 'shiori', 'barton', 'sister_mio', 'lise', 'boss_garem']) {
      expect(portraitFor(id), id).toBeTruthy();
      expect(String(NEW_PORTRAITS[id])).toContain('.webp');
      const f = PORTRAIT_FOCUS[id];
      expect(f.faceX).toBeGreaterThan(0.3); expect(f.faceX).toBeLessThan(0.7);
      expect(f.eyeY).toBeGreaterThan(0.03); expect(f.eyeY).toBeLessThan(0.25);
    }
  });
  it('四視圖 style：詳細 contain 全身、頭像/Cut-in 鎖眼線、對話放大', () => {
    expect(portraitStyle('mio', 'detail')).toContain('object-fit:contain');
    expect(portraitStyle('barton', 'face')).toContain('object-view-box:inset(6% 34% 62% 34%)'); // #23-A-Fix 大頭裁切
    expect(portraitStyle('boss_garem', 'cutin')).toContain('--ci-y:11.9%'); // #23-A-Polish 滿版特寫鎖眼
    expect(portraitStyle('kai', 'dialogue')).toContain('--dlg-scale:1.12');
  });
  it('速查卡實際 DOM 帶新立繪焦點 style 與真稱號', () => {
    const data = loadGameData('chapter01');
    const state = createGame(data, 5);
    const mio = state.units.find((u) => u.charId === 'mio')!;
    const html = quickCardHtml(data, mio, portraitFor('mio')!, portraitStyle('mio', 'face'));
    expect(html).toContain('object-view-box:inset(8% 39% 65% 34%)'); // #23-A-Fix 澪大頭裁切
    expect(html).toContain(epithetForUnit(data, mio));
    expect(html).toContain('異鄉義軍');
  });
  it('資產瘦身：assetsInlineLimit=4096、舊具名立繪 base64 已清除、泛用敵人保留', () => {
    expect(read('vite.config.ts')).toContain('assetsInlineLimit: 4096');
    for (const f of ['src/assets/images.ts', 'src/assets/portraitsCut.ts']) {
      const s = read(f);
      for (const k of ['"kai":', '"nia":', '"barton":', '"sister_mio":', '"lise":', '"boss_garem":'])
        expect(s, `${f} ${k}`).not.toContain(k);
      expect(s).toContain('"soldier":');
    }
    expect(read('src/main.ts')).not.toContain('BARTON_CUTIN');
  });
});

describe('#23-A 月見里澪入隊', () => {
  it('第一章出擊 5 人含澪、薙刀射程1-2對騎兵特效、預測實際生效', () => {
    const data = loadGameData('chapter01');
    expect(data.chapter.maxDeploy).toBe(5);
    expect(data.chapter.playerDeploy.map((d) => d.characterId)).toContain('mio');
    const naginata = data.weapons.get('naginata')!;
    expect(naginata.range).toEqual([1, 2]);
    expect(naginata.effectiveAgainst).toContain('mounted');
    const state = createGame(data, 5);
    const mio = state.units.find((u) => u.charId === 'mio')!;
    const barton = state.units.find((u) => u.charId === 'barton')!;
    expect(mio.name).toBe('澪');
    expect(mio.fullName).toBe('月見里 澪');
    barton.faction = 'enemy'; barton.x = mio.x + 1; barton.y = mio.y;
    const fc = forecast(data, data.chapter, mio, barton);
    expect(fc.attacker.mods?.effective).toBe(true);
    expect(deathQuoteFor('mio')?.name).toBe('澪');
  });
  it('開局與 Boss 對話有澪台詞、佐倉栞開局簡報台詞', () => {
    const opening = JSON.parse(read('data/dialogues/chapter01.json'));
    expect(opening.lines.some((l: any) => l.speaker === 'mio')).toBe(true);
    expect(opening.lines.some((l: any) => l.speaker === 'shiori')).toBe(true);
    const boss = JSON.parse(read('data/dialogues/ch01_boss.json'));
    expect(boss.lines.some((l: any) => l.speaker === 'mio')).toBe(true);
  });
});

describe('#23-A 佐倉栞軍議據點大廳', () => {
  it('簡報含章名與編成數、側欄 DOM 有栞立繪、轉職按鈕 disabled', () => {
    const b = shioriBriefing('第一章　邊境要塞突圍', 5, 5);
    expect(b.speaker).toBe('佐倉 栞');
    expect(b.lines.join('')).toContain('5/5');
    expect(b.lines.join('')).toContain('葛雷姆');
    const html = prepHallAsideHtml(portraitFor('shiori')!, b, portraitStyle('shiori', 'detail'));
    expect(html).toContain('prep-hall-aside');
    expect(html).toContain('.webp');
    expect(html).toContain('佐倉 栞');
    const btn = promotionEntryHtml();
    expect(btn).toContain('轉職（即將開放）');
    expect(btn).toContain('disabled');
    const main = read('src/main.ts');
    expect(main).toContain('軍議據點大廳');
    expect(main).toContain('prepHallAsideHtml');
    expect(main).toContain('promotionEntryHtml()');
  });
});
