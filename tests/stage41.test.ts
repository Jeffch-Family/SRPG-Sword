import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node，vitest 執行期可用
import { readFileSync } from 'node:fs';
import {
  COMBO_TRACKS, COMBO_SEGMENT_DELAY_MS, COMBO_FX, HEAL_FX, HEAL_POSE_FRAME, HEAL_FORBIDDEN_FRAMES,
  MAGIC_FX, ARCHER_FX, SWORD_FX, KNIGHT_FX, resolveHealTier, resolveMagicVisual, resolveArcherTier,
  archerArc, clampStatusFloatY, BATTLE_HUD_BOTTOM_Y, STATUS_FLOAT_GAP_PX, STATUS_FLOAT_RISE_PX,
  mountedRecoveryFrame,
} from '../src/render/skillFx';
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const bs = read('src/render/battleScene.ts');
const cf = read('src/render/classFx.ts');

describe('#18 補師神聖治癒', () => {
  it('healTier standard/ranged/blessing', () => {
    expect(resolveHealTier({ distance: 1, weaponName: '回復杖' })).toBe('standard');
    expect(resolveHealTier({ distance: 2, weaponName: '回復杖' })).toBe('ranged');
    expect(resolveHealTier({ distance: 1, weaponName: '遠癒之杖' })).toBe('ranged');
    expect(resolveHealTier({ distance: 1, skillName: '聖光祝禱' })).toBe('blessing');
    expect(resolveHealTier({ distance: 1, skillName: '聖光奇蹟' })).toBe('blessing');
  });
  it('高舉祈禱姿態、禁前衝攻擊幀、暖金暗幕/推鏡/節奏', () => {
    expect(HEAL_POSE_FRAME).toBe('windup');
    expect(HEAL_FORBIDDEN_FRAMES).toContain('strike');
    const heal = bs.slice(bs.indexOf('async playHeal'), bs.indexOf('private onHit'));
    expect(heal).toContain('HEAL_POSE_FRAME');
    expect(heal).not.toContain("setState(healer, 'skill')");
    expect(heal).not.toContain("'strike'");
    expect(heal).not.toContain("'recovery'");
    expect(HEAL_FX.dimAlpha).toBeGreaterThanOrEqual(0.18);
    expect(HEAL_FX.dimAlpha).toBeLessThanOrEqual(0.24);
    expect(HEAL_FX.dimFadeOutMs).toBe(300);
    expect(HEAL_FX.flareMs).toBe(450);
    expect(HEAL_FX.pillarMs).toBe(950);
    expect(HEAL_FX.zoom).toBe(1.05);
    expect(HEAL_FX.feathers).toBeGreaterThanOrEqual(24);
    expect(HEAL_FX.feathers).toBeLessThanOrEqual(32);
    expect(HEAL_FX.totalMs).toBeGreaterThanOrEqual(2200);
    expect(HEAL_FX.totalMs).toBeLessThanOrEqual(2700);
    expect(bs).toContain('calmEntrance'); // 莊重淡入進場
    expect(read('src/main.ts')).toContain('calmEntrance: true');
  });
});

describe('#18 法師元素魔法', () => {
  it('resolveMagicVisual 4元素x3階級', () => {
    expect(resolveMagicVisual({ weaponType: 'fire', weaponName: '炎之書' })).toMatchObject({ element: 'fire', tier: 'basic' });
    expect(resolveMagicVisual({ weaponType: 'fire', weaponName: '炎之書', skillName: '炎紋爆裂' })).toMatchObject({ element: 'fire', tier: 'skill' });
    expect(resolveMagicVisual({ weaponType: 'thunder', weaponName: '雷之書' })).toMatchObject({ element: 'thunder', tier: 'basic' });
    expect(resolveMagicVisual({ weaponType: 'thunder', weaponName: '落雷' })).toMatchObject({ element: 'thunder', tier: 'advanced' });
    expect(resolveMagicVisual({ weaponType: 'dark', weaponName: '暗之書' })).toMatchObject({ element: 'dark', tier: 'basic' });
    expect(resolveMagicVisual({ enemy: true })).toMatchObject({ element: 'dark' });
    expect(resolveMagicVisual({ weaponType: 'wind', weaponName: '風之書' })).toMatchObject({ element: 'wind', tier: 'basic' });
    expect(resolveMagicVisual({ weaponType: 'wind', weaponName: '暴風' })).toMatchObject({ element: 'wind', tier: 'advanced' });
    expect(resolveMagicVisual({ weaponType: 'thunder', skillName: '落雷轟頂' }).tier).toBe('skill');
  });
  it('壓暗分級/推鏡/預兆/焦煙參數', () => {
    const basic = resolveMagicVisual({ weaponType: 'fire' });
    const skill = resolveMagicVisual({ weaponType: 'fire', skillName: '炎紋爆裂' });
    expect(basic.dimAlpha).toBeGreaterThanOrEqual(0.36); expect(basic.dimAlpha).toBeLessThanOrEqual(0.42);
    expect(skill.dimAlpha).toBeGreaterThanOrEqual(0.48); expect(skill.dimAlpha).toBeLessThanOrEqual(0.56);
    expect(basic.zoom).toBe(1.08); expect(skill.zoom).toBe(1.14); // #20必殺推鏡1.14
    expect(MAGIC_FX.dimFadeOutMs).toBe(280);
    expect(MAGIC_FX.scorchSealMs).toBe(120);
    expect(MAGIC_FX.darkCollapseMs).toBe(160);
    expect(MAGIC_FX.smokeMs).toBe(900);
    expect(MAGIC_FX.chargeParticles).toBeGreaterThanOrEqual(14);
    expect(MAGIC_FX.chargeParticles).toBeLessThanOrEqual(20);
    expect(cf).toContain('elementBurst');
    expect(bs).toContain('elementBurst(this.fx, visual');
    expect(bs).toContain('fireWave'); // 距1火浪
  });
});

describe('#18 劍士裂空連斬', () => {
  it('3段飄字座標兩兩距離>=48、間隔160、第3段騰空', () => {
    expect(COMBO_TRACKS).toEqual([{ dx: -66, dy: -4 }, { dx: 4, dy: -58 }, { dx: 68, dy: -16 }]); // #19雙位數拉開
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
      const d = Math.hypot(COMBO_TRACKS[i].dx - COMBO_TRACKS[j].dx, COMBO_TRACKS[i].dy - COMBO_TRACKS[j].dy);
      expect(d).toBeGreaterThanOrEqual(48);
    }
    expect(COMBO_SEGMENT_DELAY_MS).toBe(160);
    expect(COMBO_FX.leapPx).toBeGreaterThanOrEqual(58);
    expect(COMBO_FX.leapPx).toBeLessThanOrEqual(72);
    expect(COMBO_FX.hitstopMs).toEqual([40, 45, 95]);
    expect(COMBO_FX.zoom).toBe(1.12);
    expect(COMBO_FX.auraMs).toBe(160);
    expect(bs).toContain('COMBO_FX.leapPx');
    expect(SWORD_FX.glintMs).toBe(85);
    expect(SWORD_FX.ghostAlphas[0]).toBe(0.24);
    expect(SWORD_FX.dodgeGhostMs).toBe(160);
  });
});

describe('#18 弓手狙擊', () => {
  it('archerTier standard/pierce/rapid與#25-A3高速平射', () => {
    expect(resolveArcherTier({})).toBe('standard');
    expect(resolveArcherTier({ crit: true })).toBe('pierce');
    expect(resolveArcherTier({ skillName: '鷹眼狙擊' })).toBe('pierce');
    expect(resolveArcherTier({ skillName: '連射之技' })).toBe('rapid');
    expect(archerArc(2).steep).toBe(false);
    const a3 = archerArc(3); // #25-A3 高速平射：距3亦不陡降
    expect(a3.steep).toBe(false);
    expect(a3.extraFlightMs).toBe(0);
    expect(ARCHER_FX.drawHoldMs).toBe(140);
    expect(ARCHER_FX.reticleMs).toBe(180);
    expect(ARCHER_FX.hitstopMs.standard).toBeGreaterThanOrEqual(50); // #25-A3 頓幀50~60
    expect(ARCHER_FX.hitstopMs.standard).toBeLessThanOrEqual(60);
    expect(ARCHER_FX.hitstopMs.pierce).toBeLessThanOrEqual(60);
    expect(ARCHER_FX.zoom.standard).toBe(1.06);
    expect(ARCHER_FX.zoom.pierce).toBe(1.11);
    expect(bs).toContain('sonicCone');
    expect(bs).toContain('sniperReticle');
  });
});

describe('#18 騎士微瑕與飄字安全區', () => {
  it('CRITICAL Y clamp在HUD下緣>=24px以下（含上飄）', () => {
    const y = clampStatusFloatY(170, 52, STATUS_FLOAT_RISE_PX);
    expect(y - STATUS_FLOAT_RISE_PX - 26).toBeGreaterThanOrEqual(BATTLE_HUD_BOTTOM_Y + STATUS_FLOAT_GAP_PX);
    expect(clampStatusFloatY(400)).toBe(400);
    expect(bs).toContain("'CRITICAL', 52, 0xffd23c, true");
  });
  it('非擊殺收招不切抬蹄人立幀、過曝壓降35~45%', () => {
    expect(mountedRecoveryFrame()).toBe('idle');
    const hop = bs.slice(bs.indexOf('private async hopBack'), bs.indexOf('async playStrike'));
    expect(hop).toContain('mountedRecoveryFrame()');
    expect(KNIGHT_FX.overexposureCut).toBeGreaterThanOrEqual(0.35);
    expect(KNIGHT_FX.overexposureCut).toBeLessThanOrEqual(0.45);
    expect(KNIGHT_FX.wakeAlpha).toBeLessThan(0.32 * 0.65);
    expect(bs).toContain('KNIGHT_FX.wakeAlpha');
    expect(bs).toContain('KNIGHT_FX.ghostAlpha');
  });
  it('classFx離屏柔邊紋理＋add混合、無硬邊光柱', () => {
    expect(cf).toContain("document.createElement('canvas')");
    expect(cf).toContain('createRadialGradient');
    expect(cf).toContain('createLinearGradient');
    expect(cf).toContain("blendMode = 'add'");
    expect(bs).not.toContain('magicBurstFx');
    expect(bs).not.toContain('holyBurst');
  });
});
