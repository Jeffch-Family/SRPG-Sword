import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node，vitest 執行期可用
import { readFileSync, statSync } from 'node:fs';
import {
  MODE_B_BG_RATIO, MODE_B_BRAKE, MODE_B_CAM_FOLLOW, MODE_B_CHARGE_MS,
  MODE_B_GALLOP_BOB_PX, MODE_B_GALLOP_PITCH_RAD, MODE_B_RUN_FRAME_MS,
  MODE_B_WORLD_GAP, clampCamera, modeBChargeCamTo, modeBChargeEase,
  modeBHomeX, modeBOpening, modeBScreenX, standoffPx,
} from '../src/core/viewport';
import { BGM_TRACKS } from '../src/audio/bgmLogic';
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const size = (p: string) => statSync(new URL(`../${p}`, import.meta.url)).size;

describe('#17 騎士衝鋒修正', () => {
  it('背景1.9~2.1W、站距980~1150、淨衝820~960、680~780ms', () => {
    expect(MODE_B_BG_RATIO).toBeGreaterThanOrEqual(1.9);
    expect(MODE_B_BG_RATIO).toBeLessThanOrEqual(2.1);
    expect(MODE_B_WORLD_GAP).toBeGreaterThanOrEqual(980);
    expect(MODE_B_WORLD_GAP).toBeLessThanOrEqual(1150);
    const netInf = MODE_B_WORLD_GAP - standoffPx({ actorMounted: true, targetMounted: false, weaponType: 'lance' });
    const netMnt = MODE_B_WORLD_GAP - standoffPx({ actorMounted: true, targetMounted: true, weaponType: 'lance', skill: true });
    expect(netInf).toBeGreaterThanOrEqual(820); expect(netInf).toBeLessThanOrEqual(960);
    expect(netMnt).toBeGreaterThanOrEqual(820); expect(netMnt).toBeLessThanOrEqual(960);
    expect(MODE_B_CHARGE_MS).toBeGreaterThanOrEqual(680);
    expect(MODE_B_CHARGE_MS).toBeLessThanOrEqual(780);
    const avg = netInf / (MODE_B_CHARGE_MS / 1000);
    expect(avg).toBeGreaterThanOrEqual(1100); expect(avg).toBeLessThanOrEqual(1300);
  });
  it('開場騎士x64~70%、敵完全畫面外>=160px、clamp無黑邊（16:9/20:9/21:9）', () => {
    for (const W of [1280, 1600, 1680]) {
      const o = modeBOpening(W, 'right');
      expect(o.attackerScreenX / W).toBeGreaterThanOrEqual(0.64);
      expect(o.attackerScreenX / W).toBeLessThanOrEqual(0.70);
      expect(o.defenderScreenX).toBeLessThanOrEqual(-160);
      for (const shake of [-8, 0, 8]) {
        expect(clampCamera(o.camX, o.zoom, W, 720, MODE_B_BG_RATIO, shake, shake / 2).coversViewport).toBe(true);
      }
    }
  });
  it('鏡頭跟隨0.72~0.78：騎士畫面真實前進、敵帶入接觸位', () => {
    expect(MODE_B_CAM_FOLLOW).toBeGreaterThanOrEqual(0.72);
    expect(MODE_B_CAM_FOLLOW).toBeLessThanOrEqual(0.78);
    for (const W of [1280, 1600]) {
      const o = modeBOpening(W, 'right');
      const actorFrom = modeBHomeX(W, 'right'), targetX = modeBHomeX(W, 'left');
      const dashX = targetX + standoffPx({ actorMounted: true, targetMounted: false, weaponType: 'lance' });
      const camTo = modeBChargeCamTo(o.camX, actorFrom, dashX);
      const actorScreen = modeBScreenX(dashX, camTo, o.zoom, W) / W;
      const targetScreen = modeBScreenX(targetX, camTo, o.zoom, W) / W;
      expect(actorScreen).toBeLessThan(0.60); // 自65%真實前進（非跑步機）
      expect(actorScreen).toBeGreaterThan(0.42);
      expect(targetScreen).toBeGreaterThan(0.15); // 敵進入畫面接觸位
      expect(targetScreen).toBeLessThan(0.40);
    }
    // 前25%加速、後75%等速貫穿
    expect(modeBChargeEase(0.25)).toBeCloseTo(1 / 7, 3);
    expect(modeBChargeEase(0.5) - modeBChargeEase(0.25)).toBeCloseTo(modeBChargeEase(1) - modeBChargeEase(0.75), 3);
  });
  it('跑幀85~100ms、騰躍5~7px、俯仰±0.03、煞滑15~25px/120ms禁人立', () => {
    expect(MODE_B_RUN_FRAME_MS).toBeGreaterThanOrEqual(85);
    expect(MODE_B_RUN_FRAME_MS).toBeLessThanOrEqual(100);
    expect(MODE_B_GALLOP_BOB_PX).toBeGreaterThanOrEqual(5);
    expect(MODE_B_GALLOP_BOB_PX).toBeLessThanOrEqual(7);
    expect(MODE_B_GALLOP_PITCH_RAD).toBeCloseTo(0.03);
    expect(MODE_B_BRAKE.slidePx).toBeGreaterThanOrEqual(15);
    expect(MODE_B_BRAKE.slidePx).toBeLessThanOrEqual(25);
    expect(MODE_B_BRAKE.ms).toBe(120);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('mountedBrake');
    expect(bs).toContain('MODE_B_CHARGE_MS, 5, modeBChargeCamTo'); // 5拍馬蹄
    expect(bs).toContain('hoofbeats(actor.terrainId, 5, MODE_B_CHARGE_MS)');
  });
});

describe('#17 魔王魂真實BGM（刪合成）', () => {
  it('map_enemy/battle_enemy/battle_heal真實音檔存在且內嵌', () => {
    for (const f of ['bgm_map_enemy.mp3', 'bgm_battle_enemy.mp3', 'bgm_battle_heal.mp3']) {
      expect(size(`public/assets/audio/${f}`)).toBeGreaterThan(400_000);
    }
    const a3 = read('src/assets/audio3.ts');
    for (const f of ['bgm_map_enemy.mp3', 'bgm_battle_enemy.mp3', 'bgm_battle_heal.mp3']) expect(a3).toContain(f);
    expect(a3).toContain('data:audio/mpeg;base64,');
    const sfx = read('src/audio/sfx.ts');
    expect(sfx).toContain('AUDIO_BGM3');
    expect(sfx).not.toContain('synth');
    expect(sfx).not.toContain('createOscillator'); // BGM合成全刪（SFX馬蹄在warAmbience保留）
    expect(read('src/audio/bgmLogic.ts')).not.toContain('SYNTH');
    expect(BGM_TRACKS.map_enemy.source).toContain('魔王魂');
    const lic = read('public/assets/audio/LICENSES_AUDIO.md');
    expect(lic).toContain('オーケストラ10「エデンの園」');
    expect(lic).toContain('オーケストラ21「新たな危険」');
    expect(lic).toContain('オーケストラ15「他が為に」');
    expect(lic).toContain('音楽素材：魔王魂 https://maou.audio/');
  });
});
