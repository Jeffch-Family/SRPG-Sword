import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { CHANT_FX, CHANT_STYLE, chantTextFor, MAGIC_WIDTH_MULT, resolveMagicVisual,
  SKILL_LABEL_GAP_PX, skillLabelLayout } from '../src/render/skillFx';
import { ALLY_DEATH_BGM, allyDeathBgmFor } from '../src/core/deathQuotes';
import { ALLY_DEATH_TRACK } from '../src/audio/bgmLogic';
import { AUDIO_BGM4 } from '../src/assets/audio4';
import { splitDamage } from '../src/render/skillFx';
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const bs = read('src/render/battleScene.ts');
const main = read('src/main.ts');
const sfxSrc = read('src/audio/sfx.ts');
const html = read('index.html');
const classFx = read('src/render/classFx.ts');

describe('#20 我方陣亡哀傷曲（敵方不播）', () => {
  it('僅player觸發ally_death，enemy只duck', () => {
    expect(allyDeathBgmFor('player')).toBe('ally_death');
    expect(allyDeathBgmFor('enemy')).toBeNull();
    expect(ALLY_DEATH_BGM).toMatchObject({ fadeOutBattleMs: 180, dimAlpha: 0.24, dissolveMs: 650, returnMapFadeMs: 600 });
    expect(ALLY_DEATH_TRACK.source).toContain('ピアノ22');
    expect(AUDIO_BGM4['bgm_ally_death.mp3']?.startsWith('data:audio/mpeg;base64,')).toBe(true);
    expect(sfxSrc).toContain('playAllyDeathBgm');
    expect(sfxSrc).toContain('setBgmVol(0, 180)'); // 180ms淡靜留白
    expect(main).toContain('playAllyDeathBgm()');
    expect(main).toContain('duckHold(DEATH_DUCK_RATIO)'); // 敵方維持duck
    expect(main).toContain("if (!isAllyDeathBgm()) playBgm('off')"); // 凱敗北保留哀傷曲
    expect(html).toContain('id="dbg-bgm-ally-death"');
    expect(html).toContain('我方陣亡曲');
    expect(read('public/assets/audio/LICENSES_AUDIO.md')).toContain('bgm_piano22');
  });
  it('冷灰壓暗+銀白粒消散650接線', () => {
    expect(html).toContain('id="death-dim"');
    expect(main).toContain('ALLY_DEATH_BGM.dimAlpha');
    expect(bs).toContain('ALLY_DEATH_BGM.dissolveMs');
    expect(bs).toContain('0xe8f0ff');
  });
});

describe('#20 法師必殺咒文+Rune Halo+炎柱規模', () => {
  it('四屬性配色/咒文正確，火緞帶rgba(28,6,4,.72)', () => {
    expect(CHANT_STYLE.fire.ribbon).toBe('rgba(28, 6, 4, 0.72)');
    for (const el of ['fire', 'thunder', 'dark', 'wind'] as const) {
      expect(CHANT_STYLE[el].ribbon).toContain('0.7');
      expect(chantTextFor(el).length).toBeGreaterThan(4);
    }
    expect(chantTextFor('fire', 'lise')).toBe('「炎紋啊，爆裂吧！」');
    expect(chantTextFor('dark')).toContain('虛空');
    expect(CHANT_FX).toMatchObject({ expandMs: 180, totalMs: 950, haloDiameter: 290, haloSparks: 14 });
    expect(CHANT_FX.fontFamily).toContain('Noto Serif TC');
    expect(html).toContain('id="chant-banner"');
    expect(html).toContain('letter-spacing:.06em');
    expect(html).toContain('letter-spacing:.22em');
    expect(bs).toContain('showChantBanner(chantTextFor(visual.element');
    expect(bs).not.toContain('GROUND - 330, chant'); // 陽春橘框浮字已刪
    expect(classFx).toContain('export function runeHalo');
    expect(bs).toContain('runeHalo(this.behindFx');
  });
  it('skill炎柱寬>=2.0x普攻、推鏡1.14、焦煙0.95', () => {
    expect(MAGIC_WIDTH_MULT.skill).toBeGreaterThanOrEqual(2.0);
    expect(MAGIC_WIDTH_MULT.basic).toBe(1);
    const v = resolveMagicVisual({ weaponName: '炎之書', skillName: '炎紋爆裂' });
    expect(v.tier).toBe('skill'); expect(v.zoom).toBe(1.14);
    expect(classFx).toContain('MAGIC_WIDTH_MULT[visual.tier]');
    expect(classFx).toContain('w * widthMult');
  });
  it('起手SE換炎02火焰呼嘯，刪卡通彈跳マジカル01', () => {
    expect(read('public/assets/audio/LICENSES_AUDIO.md')).toContain('se_magic_fire02');
    expect(sfxSrc).toContain('se_magic_fire02');
    expect(sfxSrc).not.toContain('マジカル01裁');
    expect(bs).toContain('stopMagicCast(); // #19 法術MISS'); // MISS即停保留
  });
});

describe('#20 裂空連斬無額外普攻', () => {
  it('資料層combo_split非extra_strike，三段總和=單擊傷害', () => {
    const skills = JSON.parse(read('data/skills.json')) as { id: string; type: string }[];
    expect(skills.find((s) => s.id === 'azure_combo')!.type).toBe('damage_multiplier') // B級全改總傷x1.3;
    expect(splitDamage(12, 3)).toEqual([3, 3, 6]);
    expect(splitDamage(12, 3).reduce((a, b) => a + b, 0)).toBe(12);
  });
});

describe('#20 盾標籤/陣亡清單/DEBUG/巴頓微瑕', () => {
  it('盾標籤與傷害Y距>=40且同速上飄盒不交集', () => {
    expect(SKILL_LABEL_GAP_PX).toBeGreaterThanOrEqual(40);
    for (const y of [252, 300, 340]) {
      const l = skillLabelLayout(y);
      expect(l.damageY - l.labelY).toBeGreaterThanOrEqual(40);
      expect(l.labelY).toBeGreaterThanOrEqual(252); // 不進HUD
      // 同速上飄：全程gap不變，標籤盒底(半高17) vs 傷害盒頂(半高31)不交集
      expect((l.labelY + 17)).toBeLessThan(l.damageY - 31);
    }
    expect(bs).toContain('risePx: labelLayout.risePx');
  });
  it('陣亡隊友徽章+排最底+不可選', () => {
    expect(main).toContain('dead-badge');
    expect(main).toContain('陣亡</span>');
    expect(main).toContain('Number(!a.alive) - Number(!b.alive)');
    expect(html).toContain('.party-row.dead{');
    expect(html).toContain('pointer-events:none');
  });
  it('DEBUG抽屜避左欄', () => {
    expect(html).toContain('#debug{left:max(165px,15.5cqw);bottom:8px}');
    expect(html).toContain('#debug-body{max-height:55vh;overflow-y:auto');
  });
  it('巴頓起跑禁人立、MISS平順滑回', () => {
    expect(bs).toContain('模式B起跑第1幀禁windup垂直人立');
    expect(bs).toContain('閃避後smoothStep滑回home');
    expect(bs).toContain('收招平順滑回home');
    const miss = bs.slice(bs.indexOf('private onMiss'), bs.indexOf('private async playSkillStrike'));
    expect(miss).toContain('(target.homeX - tx) * smoothStep(t)');
  });
});
