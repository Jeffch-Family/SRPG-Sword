import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { COMBO_TRACKS, SWORD_FX, SKILL_LABEL_GAP_PX, skillLabelY, mountedDodgeFrame } from '../src/render/skillFx';
import { deathQuoteFor, DEATH_QUOTES, DEATH_QUOTE_FLOW, DEATH_DUCK_RATIO, DEATH_DISSOLVE_MS } from '../src/core/deathQuotes';
import { AUDIO_SE } from '../src/assets/audioSe';
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const bs = read('src/render/battleScene.ts');
const main = read('src/main.ts');
const sfxSrc = read('src/audio/sfx.ts');

describe('#19 劍士普攻無閃光/必殺才閃', () => {
  it('普攻段無swordGlint/starFlare起手，必殺段保留', () => {
    expect(SWORD_FX.normalAttackGlint).toBe(false);
    expect(SWORD_FX.skillGlint).toBe(true);
    const normal = bs.slice(bs.indexOf('async playStrike'), bs.indexOf('async playHeal'));
    expect(normal).not.toContain('swordGlint');
    const skill = bs.slice(bs.indexOf('private async skillSword'), bs.indexOf('private async skillKnight'));
    expect(skill).toContain('swordGlint');
    expect(bs.match(/swordGlint/g)).toHaveLength(1);
  });
  it('連斬雙位數飄字座標拉開', () => {
    expect(COMBO_TRACKS).toEqual([{ dx: -66, dy: -4 }, { dx: 4, dy: -58 }, { dx: 68, dy: -16 }]);
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++)
      expect(Math.hypot(COMBO_TRACKS[i].dx - COMBO_TRACKS[j].dx, COMBO_TRACKS[i].dy - COMBO_TRACKS[j].dy)).toBeGreaterThanOrEqual(60);
  });
});

describe('#19 魔王魂魔法SE/火尾', () => {
  it('刪合成嗡鳴，詠唱單發可即停，元素命中真實檔內嵌', () => {
    expect(sfxSrc).not.toContain('magicHum');
    expect(bs).not.toContain('magicHum');
    expect(bs).not.toContain('sfx.chant()');
    expect(sfxSrc).toContain('stopMagicCast');
    expect(bs).toContain('stopMagicCast(); // #19 法術MISS');
    for (const f of ['se_magic_cast.ogg', 'se_magic_fire.ogg', 'se_magic_thunder.ogg', 'se_magic_dark.ogg', 'se_magic_wind.ogg'])
      expect(AUDIO_SE[f]?.startsWith('data:audio/ogg;base64,'), f).toBe(true);
    expect(read('public/assets/audio/LICENSES_AUDIO.md')).toContain('se_magic_fire02'); // #20起手換炎02
  });
  it('火球尾連續漸細flameTrail，無圓環泡泡', () => {
    expect(bs).toContain('flameTrail(this.fx, g.x, g.y');
    expect(bs).toContain('flameTrail(this.fx, meteor.x, meteor.y');
    expect(bs).not.toContain("expandRing(this.fx, g.x, g.y, 0xff8a3c");
    expect(read('src/render/classFx.ts')).toContain('export function flameTrail');
  });
});

describe('#19 騎士貼身/閃避/盾標籤', () => {
  it('貼身必殺與閃避不切人立幀', () => {
    expect(mountedDodgeFrame()).toBe('idle');
    expect(bs).toContain('mountedDodgeFrame()');
    expect(bs).toContain("kind === 'knight' && actor.mounted"); // #20騎兵蓄力一律idle
    const miss = bs.slice(bs.indexOf('private onMiss'), bs.indexOf('private async playSkillStrike'));
    expect(miss).toContain('target.mounted');
  });
  it('盾之守護標籤在傷害上方>=30px', () => {
    expect(SKILL_LABEL_GAP_PX).toBe(56); // #20 gap56同速上飄防追疊
    expect(300 - skillLabelY(300)).toBeGreaterThanOrEqual(40);
    expect(bs).toContain('skillLabelLayout(this.floatBaseY(target');
  });
});

describe('#19 陣亡遺言', () => {
  it('6主角+Boss有遺言（#23-A 澪），雜兵null，實際ID對齊', () => {
    for (const id of ['kai', 'barton', 'nia', 'sister_mio', 'lise', 'mio', 'boss_garem'])
      expect(deathQuoteFor(id)?.lines.length, id).toBeGreaterThan(0);
    expect(deathQuoteFor('sister_mio')?.name).toBe('蕾娜');
    expect(deathQuoteFor('boss_garem')?.name).toBe('葛雷姆');
    for (const id of ['soldier', 'brigand', 'enemy_archer', 'enemy_mage'])
      expect(deathQuoteFor(id), id).toBeNull();
    expect(Object.keys(DEATH_QUOTES).length).toBeGreaterThanOrEqual(7);
    const chars = JSON.parse(read('data/characters.json')) as { id: string }[];
    for (const id of Object.keys(DEATH_QUOTES)) expect(chars.some((c) => c.id === id), id).toBe(true);
  });
  it('流程順序：致命→藏HUD→duck→遺言→消散→EXP/勝敗，ON/OFF接線', () => {
    expect(DEATH_QUOTE_FLOW).toEqual(['lethal-hit', 'hide-battle-hud', 'duck-bgm', 'show-death-quote', 'dissolve-480ms', 'restore-bgm', 'exp-levelup', 'victory-defeat']);
    expect(DEATH_DUCK_RATIO).toBeGreaterThanOrEqual(0.35);
    expect(DEATH_DUCK_RATIO).toBeLessThanOrEqual(0.45);
    expect(DEATH_DISSOLVE_MS).toBe(480);
    const fin = bs.slice(bs.indexOf('private async finishStrike'), bs.indexOf('async playHeal'));
    expect(fin.indexOf('onDeathQuote')).toBeLessThan(fin.indexOf('ALLY_DEATH_BGM.dissolveMs')); // #20我方650/敵480
    expect(main).toContain('battleScene.onDeathQuote');
    expect(main).toContain('await playDeathQuote(tgt); // #19 OFF');
    expect(main).toContain('deathQuoteShown');
    expect(main).toContain('dbg-death-quote');
    expect(read('index.html')).toContain('測試遺言');
    expect(read('index.html')).toContain('death-quote.player');
    expect(read('index.html')).toContain('death-quote.enemy');
  });
});
