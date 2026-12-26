import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { audioSrcFor, isBenignAudioError } from '../src/audio/sfx';
import { EXTERNAL_ANIM as ANIM } from '../src/assets/externalAssets';

describe('音訊 toast 誤報根因', () => {
  it('#26-B 外部音檔：BGM/SE 走 assets/audio 外部路徑', () => {
    expect(audioSrcFor('bgm_title.mp3')).toBe('assets/audio/bgm_title.mp3');
    expect(audioSrcFor('bgm_victory.mp3')).toBe('assets/audio/bgm_victory.mp3');
    expect(audioSrcFor('se_sword.ogg')).toBe('assets/audio/se_sword.ogg');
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
  it('10 角色各 8 幀外部，巴頓11幀（+strike_low/run3/run4）', () => {
    const ids = ['kai','nia','soldier','barton','brigand','enemy_archer','enemy_mage','lise','sister_mio','boss_garem'];
    for (const id of ids) {
      // #26-B build 解碼外部幀，runtime ANIM 為外部 URL
      expect(Object.keys(ANIM[id] ?? {}).length, id).toBe(id === 'barton' ? 11 : 8); // #14 strike_low + #26-A run3/run4四幀奔跑
      if (id === 'barton') expect(Object.keys(ANIM[id]!)).toEqual(expect.arrayContaining(['strike_low', 'run3', 'run4']));
      for (const v of Object.values(ANIM[id]!)) expect(v!.startsWith('assets/sprites/')).toBe(true); // #26-B 外部幀
    }
  });
  it('#13 中近景站位高度（步兵274、騎兵畫布596、Boss 330）', () => {
    const bs = readFileSync('src/render/battleScene.ts', 'utf8');
    expect(bs).toContain('FIGHTER_H = 274');
    expect(bs).toContain('battleCanvasHeight(unit.charId, mounted, unit.isBoss)'); // #12 opaqueHeight校正
  });
});
