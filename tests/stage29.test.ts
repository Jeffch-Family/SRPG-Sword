import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync, existsSync } from 'node:fs';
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
    expect(main).toMatch(/bh-hpnum">HP <span data-hp="\$\{u\.uid\}">\$\{Math\.max\(0, u\.hp\)\}<\/span>\/\$\{u\.maxHp\}/);
  });
});
describe('5.5-6 頭身戰鬥角色（全職業）', () => {
  it('10 角色各 8 幀內嵌且原圖存在', () => {
    const ids = ['kai','nia','soldier','barton','brigand','enemy_archer','enemy_mage','lise','sister_mio','boss_garem'];
    for (const id of ids) {
      expect(Object.keys(ANIM[id] ?? {}).length, id).toBe(8);
      for (const f of ['idle','run1','run2','windup','strike','recovery','hurt','dodge'])
        expect(existsSync(`public/assets/anim/${id}/${f}.png`), `${id}/${f}`).toBe(true);
    }
  });
  it('站位高度維持 28-35%（232/720、騎兵 297、Boss 262）', () => {
    const bs = readFileSync('src/render/battleScene.ts', 'utf8');
    expect(bs).toContain('FIGHTER_H = 232');
    expect(bs).toContain('MOUNTED_H = 297');
  });
});
