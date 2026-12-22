// #11 戰場環境音景：Web Audio 合成，低音量（約 BGM 18~25%），
// 遵循既有靜音/解鎖規則；進戰鬥開啟、離場淡出停止，絕不洩漏回地圖。
import { isAudioUnlocked, isMuted } from './sfx';
import { warFxEnabled } from '../render/warAtmosphere';

const MASTER_VOL = 0.09; // BGM battle 約 .40 → 約 22%

export class WarAmbience {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private drumTimer: number | null = null;
  private clashTimer: number | null = null;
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
    this.scheduleClash();
  }
  stop() {
    if (!this.playing) return;
    this.playing = false;
    if (this.drumTimer !== null) { clearTimeout(this.drumTimer); this.drumTimer = null; }
    if (this.clashTimer !== null) { clearTimeout(this.clashTimer); this.clashTimer = null; }
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(this.master.gain.value, t);
      this.master.gain.linearRampToValueAtTime(0, t + 0.45); // 離場淡出
    }
  }

  private scheduleDrum() {
    if (!this.playing) return;
    this.drum(this.boss ? 0.85 : 0.6);
    if (this.boss && Math.random() < 0.6)
      this.drumTimer = window.setTimeout(() => { if (this.playing) this.drum(0.5); }, 340);
    const gap = this.boss ? 1150 + Math.random() * 500 : 1600 + Math.random() * 900;
    this.drumTimer = window.setTimeout(() => this.scheduleDrum(), gap);
  }
  private scheduleClash() {
    if (!this.playing) return;
    this.clashTimer = window.setTimeout(() => {
      if (this.playing && !isMuted()) this.clash();
      this.scheduleClash();
    }, 1500 + Math.random() * 1700); // 1.5~3.2s
  }

  /** 遠方戰鼓：低通正弦墜頻，厚重不刺耳。 */
  private drum(vol = 0.6, freq = 74) {
    if (!this.ctx || !this.master || isMuted()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 220;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.32);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    osc.connect(lp); lp.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + 0.45);
  }
  /** 遠方兵刃交擊：高通金屬泛音＋短殘響感，音量很輕。 */
  private clash() {
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    hp.connect(g); g.connect(this.master);
    for (const f of [3120, 4470, 5890]) {
      const o = ctx.createOscillator(); o.type = 'triangle';
      o.frequency.value = f * (0.94 + Math.random() * 0.12);
      o.connect(hp); o.start(t); o.stop(t + 0.5);
    }
  }
  private noiseBurst(vol: number, freq: number, q: number, dur: number, when = 0) {
    if (!this.ctx || !this.master || isMuted()) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(t);
  }
  /** 騎兵衝鋒 3~4 拍漸強馬蹄：木橋清脆木擊、平地沉實悶擊。 */
  hoofbeats(terrainId = 'plain') {
    if (!this.canPlay()) return;
    if (!this.playing) { // 橫幅/衝鋒單發也需 master
      const ctx = this.ensureCtx(); if (!ctx || !this.master) return;
      this.master.gain.setValueAtTime(MASTER_VOL, ctx.currentTime);
    }
    const bridge = terrainId === 'bridge' || terrainId === 'river';
    const beats = 3 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < beats; i++) {
      const v = 0.22 + i * 0.14;
      this.noiseBurst(v, bridge ? 1150 : 420, bridge ? 2.2 : 1.1, bridge ? 0.07 : 0.11, i * 0.16);
      if (!bridge) this.drumAt(v * 0.5, i * 0.16);
    }
  }
  private drumAt(vol: number, delay: number) {
    window.setTimeout(() => { if (!isMuted()) this.drum(vol, 66); }, delay * 1000);
  }
  /** 回合橫幅：我方短亮銅管號角感、敵方低沉重鼓。 */
  banner(enemy: boolean) {
    if (!this.canPlay()) return;
    const ctx = this.ensureCtx(); if (!ctx || !this.master) return;
    if (!this.playing) this.master.gain.setValueAtTime(MASTER_VOL, ctx.currentTime);
    if (enemy) { this.drum(1, 62); window.setTimeout(() => this.drum(0.7, 54), 190); return; }
    this.drum(0.7, 82);
    const t = ctx.currentTime;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.07);
    g.gain.setValueAtTime(0.16, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    lp.connect(g); g.connect(this.master);
    for (const f of [392, 587]) { // G4+D5 銅管感和聲
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      o.connect(lp); o.start(t); o.stop(t + 0.58);
    }
  }
}

export const warAmbience = new WarAmbience();
