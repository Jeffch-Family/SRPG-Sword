import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { audioSrcFor, isBenignAudioError } from '../src/audio/sfx';
import { ANIM } from '../src/assets/anim';

describe('音訊 toast 誤報根因', () => {
  it('內嵌優先：BGM/SE 不先讀線上不存在的外部路徑', () => {
    expect(audioSrcFor('bgm_title.mp3').startsWith('data:audio/')).toBe(true);
    expect(audioSrcFor('bgm_victory.mp3').startsWith('data:audio/')).toBe(true);
    expect(audioSrcFor('se_sword.ogg').startsWith('data:audio/')).toBe(true);
  });
  it('Abort/NotAllowed 為良性不誤報，真錯誤才報', () => {
    expect(isBenignAudioError({ name: 'AbortError' })).toBe(true);
    expect(isBenignAudioError({ name: 'NotAllowedError' })).toBe(true);
    expect(isBenignAudioError({ name: 'NotSupportedError' })).toBe(false);
    expect(isBenignAudioError('decode failed')).toBe(false);
  });
  it('toast 不蓋戰鬥、成功自動清、標題靜音鈕可見', () => {
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main).toContain('srpg-audio-ok');
    expect(main).toContain("mode === 'battle'");
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('#stage.in-battle #toast');
    expect(html).toContain('#stage.in-title #sys-bar button:not(#mute-btn)');
  });
});
describe('戰鬥 HP 同步', () => {
  it('戰鬥 HUD 顯示分母且 hpOverride 鏡像同步隊伍列表', () => {
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main).toContain('hpOverride = displayHp');
    expect(main).toContain('hpInit?.get(u.uid)'); // #23-C
  });
});
describe('5.5-6 頭身戰鬥角色（全職業）', () => {
  it('10 角色各 8 幀內嵌，巴頓11幀（+strike_low/run3/run4）', () => {
    const ids = ['kai','nia','soldier','barton','brigand','enemy_archer','enemy_mage','lise','sister_mio','boss_garem'];
    for (const id of ids) {
      // public/ 二進位不進 repo（snapshot 文字推送），以內嵌 ANIM 為準
      expect(Object.keys(ANIM[id] ?? {}).length, id).toBe(id === 'barton' ? 11 : 8); // #14 strike_low + #26-A run3/run4四幀奔跑
      if (id === 'barton') expect(Object.keys(ANIM[id]!)).toEqual(expect.arrayContaining(['strike_low', 'run3', 'run4']));
      for (const v of Object.values(ANIM[id]!)) expect(v!.startsWith('data:image/webp;base64,')).toBe(true);
    }
  });
  it('#13 中近景站位高度（步兵274、騎兵畫布596、Boss 330）', () => {
    const bs = readFileSync('src/render/battleScene.ts', 'utf8');
    expect(bs).toContain('FIGHTER_H = 274');
    expect(bs).toContain('battleCanvasHeight(unit.charId, mounted, unit.isBoss)'); // #12 opaqueHeight校正
  });
});
