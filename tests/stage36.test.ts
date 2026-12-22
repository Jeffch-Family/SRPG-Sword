import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error 無 @types/node，vitest 執行期可用
import { readFileSync } from 'node:fs';
import {
  WAR_FX_KEY, warFxEnabled, setWarFxEnabled, warTerrainConfig, warTerrainOf,
  clampCameraOffset, phaseBannerAllowed, phaseBannerAfterDialogue, WAR_FX_VISIBILITY,
} from '../src/render/warAtmosphere';
import { WarAmbience, WAR_AMBIENCE_CONFIG, warAmbienceForBattle } from '../src/audio/warAmbience';
import { expBarPlan, expFillPercent } from '../src/core/expBar';
import { battleCanvasHeight, battleVisualHeight, INFANTRY_VISUAL_H } from '../src/core/viewport';
import { magicProjectileStyle } from '../src/core/advanced';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('#11 戰場氛圍', () => {
  it('4地形氛圍設定，fort室內停用流矢', () => {
    expect(warTerrainOf('river')).toBe('bridge');
    expect(warTerrainOf('gate')).toBe('fort');
    const plain = warTerrainConfig('plain');
    expect(plain.embers).toBeGreaterThanOrEqual(20);
    expect(plain.embers).toBeLessThanOrEqual(26);
    expect(plain.wolfSmoke).toBeGreaterThanOrEqual(1);
    expect(plain.arrows).toBe(true);
    expect(warTerrainConfig('bridge').wind).toBeGreaterThan(0);
    expect(warTerrainConfig('bridge').arrows).toBe(true);
    expect(warTerrainConfig('forest').leaves).toBeGreaterThan(0);
    expect(warTerrainConfig('forest').arrows).toBe(true);
    const fort = warTerrainConfig('fort');
    expect(fort.arrows).toBe(false);
    expect(fort.glows).toBeGreaterThan(0);
    expect(warTerrainConfig('fort', true).embers).toBeGreaterThan(fort.embers); // Boss加密
  });

  it('推鏡clamp四邊不露邊、歸零', () => {
    const W = 1280, H = 720;
    expect(clampCameraOffset(1, 0, 0, W, H)).toEqual({ x: 0, y: 0 });
    for (const z of [1.06, 1.09]) {
      for (const [fx, fy] of [[0, 0], [W, H], [W / 2, H / 2], [100, 650]]) {
        const o = clampCameraOffset(z, fx, fy, W, H);
        expect(Math.abs(o.x)).toBeLessThanOrEqual(W * (z - 1) / 2 + 1e-9);
        expect(Math.abs(o.y)).toBeLessThanOrEqual(H * (z - 1) / 2 + 1e-9);
      }
    }
    const battle = read('src/render/battleScene.ts');
    expect(battle).toContain('resetCamera()');
    expect(battle).toContain('this.camZoom = 1; this.shakeX = 0; this.shakeY = 0;');
    expect(battle).toContain('atmosphereBack');
    expect(battle).not.toContain('legion');
  });

  it('回合橫幅不誤觸 title/prep/dialogue/over/battle', () => {
    for (const m of ['title', 'prep', 'dialogue', 'over', 'battle', 'forecast', 'command']) {
      expect(phaseBannerAllowed(m, 'player')).toBe(false);
      expect(phaseBannerAllowed(m, 'enemy')).toBe(false);
    }
    expect(phaseBannerAllowed('idle', 'player')).toBe(true);
    expect(phaseBannerAllowed('enemy', 'enemy')).toBe(true);
    expect(phaseBannerAllowed('idle', 'enemy')).toBe(false);
    const html = read('index.html');
    expect(html).toContain('異鄉人進軍');
    expect(html).toContain('z-index:24');
    const main = read('src/main.ts');
    expect(main).toContain('帝國軍進擊');
    expect(main).toContain('850');
  });

  it('srpg_war_fx_enabled開關預設開、關閉停用', () => {
    const store = new Map<string, string>();
    const fake = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
    expect(WAR_FX_KEY).toBe('srpg_war_fx_enabled');
    expect(warFxEnabled(fake)).toBe(true);
    setWarFxEnabled(false, fake);
    expect(warFxEnabled(fake)).toBe(false);
    setWarFxEnabled(true, fake);
    expect(warFxEnabled(fake)).toBe(true);
    expect(read('index.html')).toContain('戰場氛圍強化：開');
  });

  it('音景啟停不殘留：未解鎖不啟動、stop清timer', () => {
    vi.useFakeTimers();
    const amb = new WarAmbience();
    amb.start(false); // node環境無window/未解鎖
    expect(amb.isPlaying).toBe(false);
    amb.stop();
    expect(amb.isPlaying).toBe(false);
    amb.setEnabled(false);
    amb.start(true);
    expect(amb.isPlaying).toBe(false);
    vi.useRealTimers();
    const main = read('src/main.ts');
    expect(main).toContain('warAmbience.start(');
    expect(main).toContain('warAmbience.stop()');
  });

  it('無人形小兵/粗黑邊手繪殘留', () => {
    const atmo = read('src/render/warAtmosphere.ts');
    expect(atmo).not.toContain('legion');
    expect(atmo).toContain('createRadialGradient');
  });
});

describe('#12 EXP/騎兵/音景/氛圍重調', () => {
  it('EXP 46→60 共用填充寬度非零，溢出滿閃折返', () => {
    expect(expFillPercent(46)).toBe('46%');
    expect(expBarPlan(46, 60, 0)).toEqual([{ from: 46, to: 60, flashAtEnd: false }]);
    expect(expBarPlan(90, 12, 1)).toEqual([
      { from: 90, to: 100, flashAtEnd: true },
      { from: 0, to: 12, flashAtEnd: false },
    ]);
    const html = read('index.html'), main = read('src/main.ts');
    expect(html).toContain('#battle-exp .exp-fill');
    expect(html).not.toContain('#battle-exp-fill');
    expect(main).toContain("playExpBar($('heal-exp')");
    expect(main).toContain("host.querySelector('.exp-fill')");
  });
  it('騎兵可視高度約1.28~1.35x步兵，馬蹄groundY錨點不變', () => {
    for (const id of ['barton', 'boss_garem']) {
      const ratio = battleVisualHeight(id, true, id === 'boss_garem') / INFANTRY_VISUAL_H;
      expect(ratio).toBeGreaterThanOrEqual(1.28);
      expect(ratio).toBeLessThanOrEqual(1.35);
      expect(battleCanvasHeight(id, true)).toBeGreaterThan(297);
    }
    expect(battleVisualHeight('kai', false)).toBe(232);
    expect(read('src/render/battleScene.ts')).toContain('root.y = groundY');
  });
  it('治療不啟動底噪，音景無高頻刮擦、慢鼓低通、馬蹄3拍', () => {
    expect(warAmbienceForBattle(true)).toBe(false);
    expect(warAmbienceForBattle(false)).toBe(true);
    expect(WAR_AMBIENCE_CONFIG.clash).toBe(false);
    expect(WAR_AMBIENCE_CONFIG.drumLowpassHz).toBeLessThanOrEqual(160);
    expect(WAR_AMBIENCE_CONFIG.drumGapMs[0]).toBeGreaterThanOrEqual(750);
    expect(WAR_AMBIENCE_CONFIG.bossDrumGapMs[1]).toBeLessThanOrEqual(650);
    expect(WAR_AMBIENCE_CONFIG.masterVol).toBeLessThanOrEqual(0.09 * 0.45);
    expect(WAR_AMBIENCE_CONFIG.hoofBeats).toBe(3);
    const amb = read('src/audio/warAmbience.ts');
    expect(amb).not.toContain('highpass');
    expect(amb).not.toContain('noiseBurst');
    const main = read('src/main.ts');
    const heal = main.slice(main.indexOf('async function doHeal'), main.indexOf('function useItem'));
    expect(heal).not.toContain('warAmbience.start');
    expect(heal).toContain('warAmbience.stop()');
  });
  it('氛圍可見度與炎之書橘紅焦煙', () => {
    expect(WAR_FX_VISIBILITY.emberAlpha[0]).toBeGreaterThanOrEqual(0.65);
    expect(WAR_FX_VISIBILITY.smokeAlpha[0]).toBeGreaterThanOrEqual(0.16);
    expect(WAR_FX_VISIBILITY.arrowAlpha[0]).toBeGreaterThanOrEqual(0.5);
    expect(WAR_FX_VISIBILITY.dustAlpha).toBe(0.55);
    expect(magicProjectileStyle('fire', true).color).toBe(0xff6a1f);
    const atmo = read('src/render/warAtmosphere.ts');
    expect(atmo).toContain('arrowOpeningDone');
    expect(atmo).toContain('0x2e2a30');
  });
  it('連擊間距>=24、對話後補播橫幅、敵方播完才移動', () => {
    const battle = read('src/render/battleScene.ts');
    expect(battle).toContain('(i - 1) * 28');
    expect(battle).toContain('floatDx: 28');
    expect(phaseBannerAfterDialogue(true, 'idle')).toBe(true);
    expect(phaseBannerAfterDialogue(true, 'dialogue')).toBe(false);
    expect(phaseBannerAfterDialogue(false, 'idle')).toBe(false);
    const main = read('src/main.ts');
    expect(main).toContain("await showPhaseBanner('enemy')");
    expect(main).toContain('phaseBannerAfterDialogue(hadDialogue, mode)');
    expect(main).toContain('pendingToast');
  });
});
