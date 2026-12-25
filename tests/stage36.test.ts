import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error 無 @types/node，vitest 執行期可用
import { readFileSync } from 'node:fs';
import {
  WAR_FX_KEY, warFxEnabled, setWarFxEnabled, warTerrainConfig, warTerrainOf,
  clampCameraOffset, phaseBannerAllowed, phaseBannerAfterDialogue, WAR_FX_VISIBILITY, CAMERA_ZOOM, MAGIC_DIM, phaseBannerSkipAllowed,
} from '../src/render/warAtmosphere';
import { WarAmbience, WAR_AMBIENCE_CONFIG, warAmbienceForBattle } from '../src/audio/warAmbience';
import { expBarPlan, expFillPercent } from '../src/core/expBar';
import { battleCanvasHeight, battleVisualHeight, battleHeadVisualHeight, INFANTRY_VISUAL_H, mountedStrikeFrame, STRIKE_LOW_ANGLE_DEG, damageFloatY, DAMAGE_FLOAT_MIN_Y, meleeStopDistance } from '../src/core/viewport';
import { gainExp } from '../src/core/growth';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { COMBO_TRACKS, COMBO_SEGMENT_DELAY_MS } from '../src/render/skillFx';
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
    expect(html).toContain('異鄉義軍進軍'); expect(html).not.toContain('異鄉人進軍');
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
  it('#13 騎士馬蹄到頭頂1.35~1.42x步兵、步兵1.18x中近景', () => {
    const ratio = battleHeadVisualHeight('barton', true) / INFANTRY_VISUAL_H;
    expect(ratio).toBeGreaterThanOrEqual(1.35);
    expect(ratio).toBeLessThanOrEqual(1.42);
    expect(INFANTRY_VISUAL_H).toBe(274); // 232*1.181
    expect(battleVisualHeight('kai', false)).toBeCloseTo(274 * 301 / 320); // #24-D docs版idle bbox301
    expect(battleCanvasHeight('barton', true)).toBe(445); // #24-D docs版騎馬幀頭頂至馬蹄272反推
    expect(battleVisualHeight('barton', true)).toBeGreaterThan(battleHeadVisualHeight('barton', true)); // 含槍尖更高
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
    expect(battle).toContain('COMBO_TRACKS[i].dx');
    expect(battle).toContain('floatDx: COMBO_TRACKS[2].dx');
    expect(phaseBannerAfterDialogue(true, 'idle')).toBe(true);
    expect(phaseBannerAfterDialogue(true, 'dialogue')).toBe(false);
    expect(phaseBannerAfterDialogue(false, 'idle')).toBe(false);
    const main = read('src/main.ts');
    expect(main).toContain("await showPhaseBanner('enemy')");
    expect(main).toContain('phaseBannerAfterDialogue(hadDialogue, mode)');
    expect(main).toContain('pendingToast');
  });
});

describe('#13 真比例/推鏡/壓暗/殘血/橫幅', () => {
  it('推鏡作用於含bgLayer根舞台、倍率1.06/1.13、clamp歸零', () => {
    expect(CAMERA_ZOOM.normal).toBe(1.06);
    expect(CAMERA_ZOOM.big).toBeGreaterThanOrEqual(1.12);
    expect(CAMERA_ZOOM.big).toBeLessThanOrEqual(1.15);
    expect(CAMERA_ZOOM.returnMs).toBe(280);
    const b = read('src/render/battleScene.ts');
    expect(b).toContain('this.root.addChild(this.bgLayer)');
    expect(b).toContain('this.root.addChild(this.atmosphere.back)');
    expect(b).toContain('this.root.addChild(this.atmosphere.mid)');
    expect(b).toContain('this.root.addChild(this.fx)');
    expect(b).toContain('this.root.scale.set(this.camZoom)'); // 根舞台縮放含背景
    expect(clampCameraOffset(CAMERA_ZOOM.big, 0, 0, 1280, 720).x).toBeLessThanOrEqual(1280 * (CAMERA_ZOOM.big - 1) / 2 + 1e-9);
    expect(clampCameraOffset(1, 0, 0, 1280, 720)).toEqual({ x: 0, y: 0 });
  });
  it('法術壓暗火.38~.48/暗.42~.52、250ms淡回、法陣炎柱焦煙', () => {
    expect(MAGIC_DIM.fire.alpha).toBeGreaterThanOrEqual(0.38);
    expect(MAGIC_DIM.fire.alpha).toBeLessThanOrEqual(0.48);
    expect(MAGIC_DIM.dark.alpha).toBeGreaterThanOrEqual(0.42);
    expect(MAGIC_DIM.dark.alpha).toBeLessThanOrEqual(0.52);
    expect(MAGIC_DIM.fadeOutMs).toBe(250);
    const b = read('src/render/battleScene.ts');
    expect(b).toContain('magicDimOn');
    expect(b).toContain('mageChargeFx'); // #18 classFx詠唱儀式
    expect(b).toContain('behindFx.addChild(line)'); // 衝鋒線身後
    expect(read('src/render/warAtmosphere.ts')).toContain('0.85, 72'); // 焦煙.85s
  });
  it('連擊3軌座標距離足夠、延遲160ms（#18大間距）', () => {
    expect(COMBO_TRACKS).toEqual([{ dx: -66, dy: -4 }, { dx: 4, dy: -58 }, { dx: 68, dy: -16 }]);
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
      const d = Math.hypot(COMBO_TRACKS[i].dx - COMBO_TRACKS[j].dx, COMBO_TRACKS[i].dy - COMBO_TRACKS[j].dy);
      expect(d).toBeGreaterThanOrEqual(48);
    }
    expect(COMBO_SEGMENT_DELAY_MS).toBe(160);
  });
  it('Turn3對話後與Turn4我方橫幅穩定、450ms防誤觸', () => {
    expect(phaseBannerSkipAllowed(1000, 1200)).toBe(false);
    expect(phaseBannerSkipAllowed(1000, 1500)).toBe(true);
    const main = read('src/main.ts');
    expect(main).toContain('phaseBannerAfterDialogue(hadDialogue, mode)'); // Turn3對話後補播
    expect(main).toContain("await showPhaseBanner('player')"); // 每回合我方（含Turn4）
    expect(main).toContain('phaseBannerSkipAllowed(phaseBannerShownAt');
    expect(main).toContain('damage-trail'); // 殘血條
    expect(main).toContain("'width .32s ease .14s'"); // 停140ms追320ms
    const html = read('index.html');
    expect(html).toContain('.damage-trail');
    expect(html).toContain('ci-img-barton{--ci-pos-y:50%'); // #14預裁圖雙眼居中
  });
});

describe('#14 去旗/俯刺/升級刷新/穿幫精修', () => {
  it('騎兵對步兵strike_low、對騎乘水平strike，角度12~18夾槍', () => {
    expect(mountedStrikeFrame(true, false, true)).toBe('strike_low');
    expect(mountedStrikeFrame(true, true, true)).toBe('strike');
    expect(mountedStrikeFrame(false, false, true)).toBe('strike');
    expect(mountedStrikeFrame(true, false, false)).toBe('strike'); // 無幀fallback不切idle
    expect(STRIKE_LOW_ANGLE_DEG).toBeGreaterThanOrEqual(12);
    expect(STRIKE_LOW_ANGLE_DEG).toBeLessThanOrEqual(18);
    const b = read('src/render/battleScene.ts');
    expect(b).toContain('mountedStrikeFrame(actor.mounted, target.mounted');
    expect(b).not.toContain('sprite.rotation');
    expect(read('src/assets/heroAnim.ts')).toContain('strike_low'); // #24-D 巴頓strike_low=windup斜刺幀
  });
  it('騎兵擊殺升級後再移動：level/maxHp寫回且速查卡強制刷新', () => {
    const data = loadGameData(); const state = createGame(data);
    const barton = state.units.find((u) => u.charId === 'barton')!;
    barton.level = 4; barton.exp = 90; const maxBefore = barton.maxHp; const hpBefore = barton.hp;
    const ups = gainExp(barton, 30, { roll100: () => 0 } as any); // 全成長必中含HP
    expect(ups.length).toBe(1); expect(barton.level).toBe(5);
    expect(barton.maxHp).toBeGreaterThan(maxBefore); expect(barton.hp).toBe(hpBefore + (barton.maxHp - maxBefore));
    const main = read('src/main.ts');
    const after = main.slice(main.indexOf('async function afterAction'), main.indexOf('function finishUnit'));
    expect(after).toContain('showUnitCard(unit)'); // 再移動入口重繪（根因修復）
    expect(main).toContain("portraitStyle(unit.charId, 'cutin')"); // #23-A 巴頓改用新立繪 Cut-in
  });
  it('騎兵傷害飄字Y不越HUD安全線、步兵standoff下限', () => {
    expect(damageFloatY(616, 596)).toBeGreaterThanOrEqual(DAMAGE_FLOAT_MIN_Y);
    expect(damageFloatY(616, 596, -48)).toBeGreaterThanOrEqual(DAMAGE_FLOAT_MIN_Y);
    expect(damageFloatY(616, 274)).toBeGreaterThanOrEqual(300);
    expect(meleeStopDistance({ weaponType: 'sword' })).toBeGreaterThanOrEqual(123); // 99+24
    expect(meleeStopDistance({ weaponType: 'axe' })).toBeGreaterThanOrEqual(133);
    expect(meleeStopDistance({ weaponType: 'lance' })).toBeGreaterThanOrEqual(156);
    expect(meleeStopDistance({ actorMounted: true, targetMounted: true })).toBeGreaterThan(meleeStopDistance({ actorMounted: true }));
    const b = read('src/render/battleScene.ts');
    expect(b).toContain("target.mounted ? 'idle' : 'windup'"); // 受擊禁人立
    expect(read('index.html')).toContain('#stage.has-quick-card #debug-body{max-height:24cqh}');
  });
});
