import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node，vitest 執行期可用
import { readFileSync } from 'node:fs';
import {
  MODE_B_CHARGE_MS, modeBChargeEase, QUICK_THRUST, quickThrust,
  shouldRetreatAfterStrike, STRIKE_LOCK_MS, STRIKE_LOW_ANGLE_DEG,
  SKILL_WAKE_ALPHA, cutInDurationScale,
} from '../src/core/viewport';
import {
  BANNER_CUT_MS, BATTLE_CUT_MS, BGM_SCENES, BGM_TRACKS, SYNTH_BGM,
  bgmTransition, resolveBattleBgm, resolveMapBgm,
} from '../src/audio/bgmLogic';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('#16 騎士手感精修', () => {
  it('strike_low夾槍12~18°、鎖幀120~150ms、尾流低遮蔽', () => {
    expect(STRIKE_LOW_ANGLE_DEG).toBeGreaterThanOrEqual(12);
    expect(STRIKE_LOW_ANGLE_DEG).toBeLessThanOrEqual(18);
    expect(STRIKE_LOCK_MS).toBeGreaterThanOrEqual(120);
    expect(STRIKE_LOCK_MS).toBeLessThanOrEqual(150);
    expect(SKILL_WAKE_ALPHA).toBeGreaterThanOrEqual(0.25);
    expect(SKILL_WAKE_ALPHA).toBeLessThanOrEqual(0.40);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('STRIKE_LOCK_MS');
    expect(bs).toContain("target.mounted ? 'idle' : 'hurt'"); // 陣亡四蹄著地
    expect(bs).toContain("hurt: f.mounted ? 'idle' : 'hurt'"); // 受擊禁人立
    expect(bs).toContain('槍尖菱形閃光，刪馬胸白圓光球');
  });
  it('模式B長跑道850~1050ms，前穩後加速曲線', () => {
    expect(MODE_B_CHARGE_MS).toBeGreaterThanOrEqual(850);
    expect(MODE_B_CHARGE_MS).toBeLessThanOrEqual(1050);
    expect(modeBChargeEase(0)).toBe(0);
    expect(modeBChargeEase(1)).toBeCloseTo(1);
    // 中後段速度 > 前段（導數遞增）
    const early = modeBChargeEase(0.25) - modeBChargeEase(0);
    const late = modeBChargeEase(1) - modeBChargeEase(0.75);
    expect(late).toBeGreaterThan(early);
    const wa = read('src/audio/warAmbience.ts');
    expect(wa).toContain('spanMs'); // 馬蹄5~6拍展開配合衝刺
  });
  it('貼身<260迅捷突刺不助跑、擊殺不倒車、Cut-in第2次半長', () => {
    expect(quickThrust(true, 259)).toBe(true);
    expect(quickThrust(true, 260)).toBe(false);
    expect(quickThrust(false, 100)).toBe(false); // 步兵不走騎兵突刺
    expect(quickThrust(true, 350, true)).toBe(true); // 模式B已收攏近中距
    expect(QUICK_THRUST.pressMs).toBe(120);
    expect(QUICK_THRUST.lungePx).toBeGreaterThanOrEqual(30);
    expect(QUICK_THRUST.lungePx).toBeLessThanOrEqual(45);
    expect(shouldRetreatAfterStrike(0)).toBe(false); // 擊殺原地煞停
    expect(shouldRetreatAfterStrike(-3)).toBe(false);
    expect(shouldRetreatAfterStrike(5)).toBe(true);
    expect(cutInDurationScale(1)).toBe(1);
    expect(cutInDurationScale(2)).toBe(0.5);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('quickThrust(actor.mounted');
    expect(bs).toContain('shouldRetreatAfterStrike(ev.targetHpAfter)');
  });
});

describe('#16 敵方危險BGM 6情境狀態機', () => {
  it('6情境判定：敵回合/敵襲擊/Boss優先/治療', () => {
    expect(BGM_SCENES).toHaveLength(6);
    expect(resolveMapBgm('enemy')).toBe('map_enemy');
    expect(resolveMapBgm('player')).toBe('map_player');
    expect(resolveBattleBgm({ attackerFaction: 'enemy' })).toBe('battle_enemy');
    expect(resolveBattleBgm({ attackerFaction: 'player' })).toBe('battle_player');
    expect(resolveBattleBgm({ attackerFaction: 'enemy', defenderIsBoss: true })).toBe('battle_boss');
    expect(resolveBattleBgm({ attackerFaction: 'player', attackerIsBoss: true })).toBe('battle_boss');
    expect(resolveBattleBgm({ heal: true, attackerFaction: 'enemy', defenderIsBoss: true })).toBe('battle_heal');
  });
  it('切曲規則：橫幅<=120ms、進戰硬切<=40ms、記進度續播不疊音', () => {
    expect(BANNER_CUT_MS).toBeLessThanOrEqual(120);
    expect(BATTLE_CUT_MS).toBeLessThanOrEqual(40);
    const toBattle = bgmTransition('map_enemy', 'battle_enemy');
    expect(toBattle.saveMapProgress).toBe(true);
    expect(toBattle.fadeMs).toBeLessThanOrEqual(40);
    expect(toBattle.stopPrevious).toBe(true);
    const back = bgmTransition('battle_enemy', 'map_enemy');
    expect(back.resumeMapProgress).toBe(true);
    expect(back.stopPrevious).toBe(true);
    expect(bgmTransition('map_player', 'map_enemy').fadeMs).toBeLessThanOrEqual(120);
    const main = read('src/main.ts');
    expect(main).toContain('resolveBattleBgm({ attackerIsBoss');
    expect(main).toContain('resolveMapBgm(side)'); // 橫幅瞬間切
    expect(main).toContain('dbg-bgm-battle-enemy'); // DEBUG試聽
    const sfx = read('src/audio/sfx.ts');
    expect(sfx).toContain('mapSavedTime'); // 檔案版進度記憶
    expect(sfx).toContain('synthSavedStep'); // 合成版進度記憶
    expect(sfx).not.toContain("'square'"); // 禁方波刺耳
  });
  it('新曲規格與熱替換路徑', () => {
    expect(SYNTH_BGM.map_enemy.bpm).toBeGreaterThanOrEqual(94);
    expect(SYNTH_BGM.map_enemy.bpm).toBeLessThanOrEqual(100);
    expect(SYNTH_BGM.battle_enemy.bpm).toBeGreaterThanOrEqual(146);
    expect(SYNTH_BGM.battle_enemy.bpm).toBeLessThanOrEqual(152);
    expect(BGM_TRACKS.map_enemy.file).toBe('assets/audio/bgm_map_enemy.mp3');
    expect(BGM_TRACKS.battle_enemy.file).toBe('assets/audio/bgm_battle_enemy.mp3');
    expect(BGM_TRACKS.map_enemy.synth).toBe('map_enemy');
    expect(BGM_TRACKS.battle_enemy.synth).toBe('battle_enemy');
    const html = read('index.html');
    expect(html).toContain('dbg-bgm-state');
    expect(html).toContain('敵方危機戰');
  });
});
