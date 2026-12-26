// #11 戰場環境音景：Web Audio 合成，低音量（約 BGM 18~25%），
// 遵循既有靜音/解鎖規則；進戰鬥開啟、離場淡出停止，絕不洩漏回地圖。
import { isAudioUnlocked, isMuted } from './sfx';
import { warFxEnabled } from '../render/warAtmosphere';

export const WAR_AMBIENCE_CONFIG = {
  masterVol: 0.036, // #12 降至 #11 的 40%
  drumLowpassHz: 160,
  drumGapMs: [750, 950] as const,
  bossDrumGapMs: [550, 650] as const,
  hoofBeats: 3,
  clash: false, // 徹底移除高頻金屬刮擦
};
const MASTER_VOL = WAR_AMBIENCE_CONFIG.masterVol;
export const warAmbienceForBattle = (isHeal: boolean) => !isHeal; // 治療強制靜音

export class WarAmbience {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private drumTimer: number | null = null;
  private playing = false;
  private boss = false;
  enabled = true;

  get isPlaying() { return this.playing; }
  setEnabled(on: boolean) {
    this.enabled = on;
    if (!on) this.stop();
  }
  private canPlay() { return this.enabled && warFxEnabled() && isAudioUnlocked() && !isMuted(); }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp); comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => null);
    return this.ctx;
  }

  /** #26-A7 首觸預建AudioContext，首戰start不臨時建（建ctx+壓縮器是同步重活）。 */
  warmup() { if (this.canPlay()) this.ensureCtx(); }
  start(boss = false) {
    this.boss = boss;
    if (this.playing || !this.canPlay()) return;
    const ctx = this.ensureCtx();
    if (!ctx || !this.master) return;
    this.playing = true;
    const t = ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(MASTER_VOL, t + 0.9);
    this.scheduleDrum();
  }
  stop() {
    if (!this.playing) return;
    this.playing = false;
    if (this.drumTimer !== null) { clearTimeout(this.drumTimer); this.drumTimer = null; }
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(this.master.gain.value, t);
      this.master.gain.linearRampToValueAtTime(0, t + 0.45); // 離場淡出
    }
  }

  private scheduleDrum() {
    if (!this.playing) return;
    this.drum(this.boss ? 0.8 : 0.55);
    const [lo, hi] = this.boss ? WAR_AMBIENCE_CONFIG.bossDrumGapMs : WAR_AMBIENCE_CONFIG.drumGapMs;
    this.drumTimer = window.setTimeout(() => this.scheduleDrum(), lo + Math.random() * (hi - lo));
  }
  /** 遠方戰鼓：低通正弦墜頻，厚重不刺耳。 */
  private drum(vol = 0.6, freq = 74) {
    if (!this.ctx || !this.master || isMuted()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = WAR_AMBIENCE_CONFIG.drumLowpassHz;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.32);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0011, vol), t + 0.05); // 圓潤軟起音
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(lp); lp.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + 0.45);
  }
  /** 騎兵衝鋒嚴格節流：僅衝刺位移內 3 拍溫潤低沉馬蹄（0/110/220ms），無噪音連打。 */
  hoofbeats(terrainId = 'plain', beats: number = WAR_AMBIENCE_CONFIG.hoofBeats, spanMs = 330) { // #16 5~6拍由慢漸快漸強，均勻展開配合950ms衝刺、撞擊收止
    if (!this.canPlay()) return;
    if (!this.playing) {
      const ctx = this.ensureCtx(); if (!ctx || !this.master) return;
      this.master.gain.setValueAtTime(MASTER_VOL, ctx.currentTime);
    }
    const bridge = terrainId === 'bridge' || terrainId === 'river';
    for (let i = 0; i < beats; i++) {
      const vol = 0.3 + i * 0.09; // 漸強
      const at = beats <= 1 ? 0 : spanMs * Math.pow(i / beats, 1.25); // 間隔漸密=由慢漸快，末拍在撞擊前收止
      window.setTimeout(() => { if (!isMuted()) this.drum(vol, bridge ? 96 : 68); }, at);
    }
  }
  /** 回合橫幅：我方短亮銅管號角感、敵方低沉重鼓。 */
  banner(enemy: boolean) {
    if (!this.canPlay()) return;
    const ctx = this.ensureCtx(); if (!ctx || !this.master) return;
    if (!this.playing) this.master.gain.setValueAtTime(MASTER_VOL, ctx.currentTime);
    if (enemy) { this.drum(1, 62); window.setTimeout(() => this.drum(0.7, 54), 190); return; }
    this.drum(0.7, 82);
    const t = ctx.currentTime;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 720;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.09);
    g.gain.setValueAtTime(0.07, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    lp.connect(g); g.connect(this.master);
    for (const f of [392, 587]) { // G4+D5 銅管感和聲
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      o.connect(lp); o.start(t); o.stop(t + 0.58);
    }
  }
}

export const warAmbience = new WarAmbience();
