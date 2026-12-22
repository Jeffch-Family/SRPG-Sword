import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error 無 @types/node，vitest 執行期可用
import { readFileSync } from 'node:fs';
import {
  WAR_FX_KEY, warFxEnabled, setWarFxEnabled, warTerrainConfig, warTerrainOf,
  clampCameraOffset, phaseBannerAllowed,
} from '../src/render/warAtmosphere';
import { WarAmbience } from '../src/audio/warAmbience';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('#11 戰場氛圍', () => {
  it('4地形氛圍設定，fort室內停用流矢', () => {
    expect(warTerrainOf('river')).toBe('bridge');
    expect(warTerrainOf('gate')).toBe('fort');
    const plain = warTerrainConfig('plain');
    expect(plain.embers).toBeGreaterThanOrEqual(12);
    expect(plain.embers).toBeLessThanOrEqual(18);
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
