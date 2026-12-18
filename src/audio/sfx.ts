// Web Audio 原創合成音效與 BGM（第二階段重做）
// 致敬 PS1 時代 SRPG 的編曲手法（弦樂群/豎琴琶音/軍鼓/銅管感），
// 旋律與音效皆為原創合成，不使用任何原作錄音或取樣。
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let verb: ConvolverNode | null = null;
let bgmTimer: number | null = null;
let bgmMode: BgmMode = 'off';
export type BgmMode = 'title' | 'map' | 'battle' | 'boss' | 'prep' | 'off';

export function unlockAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 6;
    master = ctx.createGain(); master.gain.value = 0.9;
    master.connect(comp).connect(ctx.destination);
    // 合成殘響（指數衰減噪聲 IR）
    verb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 1.6);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    verb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.35;
    verb.connect(wet).connect(master);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

function out(verbSend = 0.25): GainNode {
  const g = ctx!.createGain();
  g.connect(master!);
  if (verb && verbSend > 0) {
    const s = ctx!.createGain(); s.gain.value = verbSend;
    g.connect(s).connect(verb);
  }
  return g;
}

interface ToneOpts { type?: OscillatorType; vol?: number; slideTo?: number; delay?: number; attack?: number; verb?: number; detune?: number }
function tone(freq: number, dur: number, o: ToneOpts = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + (o.delay ?? 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = o.type ?? 'triangle';
  osc.frequency.setValueAtTime(freq, t);
  if (o.detune) osc.detune.value = o.detune;
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, o.slideTo), t + dur);
  const vol = o.vol ?? 0.1;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + (o.attack ?? 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(out(o.verb ?? 0.25));
  osc.start(t); osc.stop(t + dur + 0.05);
}

function noise(dur: number, vol = 0.15, freq = 1800, delay = 0, type: BiquadFilterType = 'bandpass', q = 0.9) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(out(0.18));
  src.start(t);
}

// ---- 樂器 ----
const mf = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
/** 弦樂群：雙鋸齒微失諧 + 低通，慢起音。 */
function strings(midi: number, dur: number, vol = 0.05, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1900;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.35, dur * 0.4));
  g.gain.setValueAtTime(vol, t + Math.max(0.36, dur - 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  f.connect(g).connect(out(0.5));
  for (const det of [-7, 0, 7]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth'; o.frequency.value = mf(midi); o.detune.value = det;
    o.connect(f); o.start(t); o.stop(t + dur + 0.05);
  }
}
/** 豎琴撥弦。 */
function harp(midi: number, vol = 0.09, delay = 0) {
  tone(mf(midi), 1.1, { type: 'triangle', vol, delay, verb: 0.55 });
  tone(mf(midi) * 2, 0.5, { type: 'sine', vol: vol * 0.35, delay, verb: 0.55 });
  tone(mf(midi) * 3, 0.22, { type: 'sine', vol: vol * 0.12, delay, verb: 0.4 });
}
/** 銅管感主旋律。 */
function brass(midi: number, dur: number, vol = 0.07, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass';
  f.frequency.setValueAtTime(700, t);
  f.frequency.exponentialRampToValueAtTime(2400, t + 0.09);
  f.frequency.exponentialRampToValueAtTime(1200, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.07);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  f.connect(g).connect(out(0.45));
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(midi);
  const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = mf(midi) / 2;
  const g2 = ctx.createGain(); g2.gain.value = 0.35;
  o.connect(f); o2.connect(g2).connect(f);
  o.start(t); o.stop(t + dur + 0.05); o2.start(t); o2.stop(t + dur + 0.05);
}
function bass(midi: number, dur: number, vol = 0.11, delay = 0) {
  tone(mf(midi), dur, { type: 'triangle', vol, delay, verb: 0.12 });
  tone(mf(midi) / 2, dur, { type: 'sine', vol: vol * 0.7, delay, verb: 0.05 });
}
function snare(delay = 0, vol = 0.07) { noise(0.13, vol, 1900, delay, 'highpass'); noise(0.08, vol * 0.7, 900, delay); }
function kick(delay = 0, vol = 0.16) { tone(120, 0.16, { type: 'sine', vol, delay, slideTo: 44, verb: 0.05 }); }
function cymbal(delay = 0, vol = 0.05) { noise(0.9, vol, 7200, delay, 'highpass'); noise(0.5, vol * .6, 9800, delay + .01, 'highpass'); }
/** 合唱墊：鋸齒+方波微失諧經帶通，營造管弦合唱氛圍（原創合成）。 */
function choir(midi: number, dur: number, vol = 0.028, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.7;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.5, dur * .45));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  f.connect(g).connect(out(0.65));
  for (const det of [-9, -3, 4, 10]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(midi); o.detune.value = det;
    o.connect(f); o.start(t); o.stop(t + dur + .05);
  }
}
/** 命中瞬間壓低整體音量再回升，讓打擊感穿透 BGM。 */
export function duck(amount = 0.45, ms = 260) {
  if (!ctx || !master) return;
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(master.gain.value, t);
  master.gain.exponentialRampToValueAtTime(0.9 * (1 - amount), t + 0.015);
  master.gain.exponentialRampToValueAtTime(0.9, t + ms / 1000);
}
function timpani(midi: number, delay = 0, vol = 0.16) {
  tone(mf(midi), 0.55, { type: 'sine', vol, delay, slideTo: mf(midi) * 0.82, verb: 0.4 });
  noise(0.06, vol * 0.35, 500, delay, 'lowpass');
}

// ---- SFX ----
export const sfx = {
  cursor: () => { tone(2093, 0.06, { type: 'sine', vol: 0.05, verb: 0.35 }); tone(3136, 0.045, { type: 'sine', vol: 0.02, verb: 0.3 }); noise(0.03, 0.02, 4200, 0, 'highpass'); }, // 水晶敲擊
  confirm: () => { harp(76, 0.12); harp(83, 0.12, 0.06); tone(1568, 0.14, { type: 'sine', vol: 0.045, delay: 0.06, verb: 0.4 }); noise(0.04, 0.03, 5000, 0, 'highpass'); },
  cancel: () => { tone(440, 0.14, { type: 'triangle', vol: 0.08, slideTo: 330 }); tone(220, 0.12, { type: 'sine', vol: 0.05, slideTo: 165 }); },
  move: () => { noise(0.09, 0.035, 700, 0, 'lowpass'); noise(0.09, 0.03, 620, 0.11, 'lowpass'); },
  slash: () => {
    noise(0.26, 0.24, 2800); noise(0.2, 0.16, 4600, 0.03); noise(0.16, 0.1, 1500, 0.01);
    tone(2600, 0.22, { type: 'sawtooth', vol: 0.04, slideTo: 340, verb: 0.4 });
    tone(5200, 0.14, { type: 'sine', vol: 0.025, slideTo: 1800, delay: 0.02, verb: 0.45 });
  },
  whoosh: () => { noise(0.34, 0.13, 900); noise(0.3, 0.1, 2400, 0.06); },
  clash: () => {
    [2840, 3710, 4630, 5890].forEach((f, i) => tone(f, 0.34 - i * 0.05, { type: 'sine', vol: 0.05 - i * 0.009, delay: i * 0.008, verb: 0.55 }));
    noise(0.12, 0.2, 5200, 0, 'highpass');
  },
  impact: (big = false) => {
    duck(big ? 0.55 : 0.4, big ? 380 : 260);
    kick(0, big ? 0.3 : 0.22); timpani(big ? 33 : 38, 0, big ? 0.3 : 0.22);
    noise(0.2, 0.26, 1100); noise(0.14, 0.16, 3800, 0.01, 'highpass');
    tone(big ? 98 : 130, 0.34, { type: 'sine', vol: 0.22, slideTo: 42, verb: 0.2 });
    if (big) { cymbal(0.02, 0.07); brass(72, 0.55, 0.08, 0.03); brass(79, 0.6, 0.08, 0.1); }
  },
  charge: () => {
    [57, 64, 69, 76, 81].forEach((m, i) => harp(m, 0.08, i * 0.09));
    strings(69, 0.9, 0.04, 0.05); choir(69, 0.9, 0.03, 0.05);
    noise(0.6, 0.07, 3200, 0.1);
  },
  hit: () => {
    noise(0.18, 0.26, 950); timpani(41, 0, 0.22); kick(0, 0.18);
    tone(220, 0.24, { type: 'square', vol: 0.075, slideTo: 76 });
    tone(1560, 0.12, { type: 'sine', vol: 0.03, slideTo: 620, verb: 0.4 });
  },
  crit: () => {
    noise(0.4, 0.3, 3400); tone(2400, 0.34, { type: 'sawtooth', vol: 0.07, slideTo: 240, verb: 0.5 });
    timpani(36, 0.04, 0.26); brass(84, 0.5, 0.09, 0.05); brass(88, 0.6, 0.09, 0.16);
  },
  miss: () => { noise(0.2, 0.14, 5200); noise(0.16, 0.09, 2400, 0.03); tone(2100, 0.16, { type: 'sine', vol: 0.035, slideTo: 900, verb: 0.35 }); },
  magic: () => {
    [72, 76, 79, 84, 88].forEach((m, i) => harp(m, 0.07, i * 0.055));
    noise(0.45, 0.1, 2400, 0.12);
  },
  heal: () => { [72, 76, 79, 84].forEach((m, i) => harp(m, 0.1, i * 0.1)); strings(72, 1.2, 0.03, 0.1); },
  cutin: () => {
    noise(0.5, 0.22, 6400, 0, 'highpass'); [5233, 6272, 7840].forEach((f,i)=>tone(f,0.4,{type:'sine',vol:0.04,delay:i*0.03,verb:0.6})); tone(330, 0.55, { type: 'sawtooth', vol: 0.06, slideTo: 1980, verb: 0.5 });
    brass(79, 0.7, 0.1, 0.18); timpani(43, 0.18, 0.2);
  },
  levelup: () => {
    [72, 76, 79, 84].forEach((m, i) => brass(m, 0.42, 0.085, i * 0.13));
    [84, 88, 91, 96].forEach((m, i) => harp(m, 0.08, 0.5 + i * 0.09));
    timpani(48, 0.52, 0.18); snare(0.52, 0.06);
  },
  death: () => { strings(57, 1.1, 0.06); strings(56, 1.2, 0.06, 0.35); timpani(36, 0.1, 0.18); },
  turn: () => { brass(72, 0.3, 0.07); brass(79, 0.45, 0.07, 0.14); snare(0, 0.045); },
  ding: (i = 0) => { const f = 1568 * Math.pow(2, i / 12); tone(f, 0.22, { type: 'sine', vol: 0.07, verb: 0.5 }); tone(f*2, 0.12, { type: 'sine', vol: 0.025, verb: 0.45 }); },
  coin: () => { tone(1976, 0.09, { type: 'square', vol: 0.04 }); tone(2637, 0.22, { type: 'square', vol: 0.04, delay: 0.07 }); },
  fanfare: () => {
    [72, 72, 72, 76, 79, 84].forEach((m, i) => brass(m, i === 5 ? 1.1 : 0.3, 0.09, i * 0.16));
    [60, 64, 67, 72].forEach((m) => strings(m, 1.6, 0.045, 0.8));
    timpani(48, 0.8, 0.2); snare(0.8, 0.07);
  },
};

// ---- BGM：原創合成編曲（弦樂和聲 + 豎琴琶音 + 銅管旋律 + 軍鼓/定音鼓）----
// 和弦進行（midi 根音 + 和弦音），每小節 4 拍
interface Bar { bass: number; chord: number[]; melody: (number | 0)[] }
const MAP_BARS: Bar[] = [ // A 小調 → F → C → G，勇壯行軍
  { bass: 45, chord: [57, 60, 64], melody: [69, 0, 72, 76, 74, 72, 69, 0] },
  { bass: 41, chord: [53, 57, 60], melody: [65, 0, 69, 72, 69, 65, 64, 0] },
  { bass: 48, chord: [55, 60, 64], melody: [67, 0, 72, 76, 79, 76, 72, 0] },
  { bass: 43, chord: [55, 59, 62], melody: [74, 0, 71, 67, 69, 71, 69, 0] },
  { bass: 45, chord: [57, 60, 64], melody: [69, 0, 72, 76, 81, 79, 76, 74] },
  { bass: 41, chord: [53, 57, 60], melody: [72, 0, 69, 65, 69, 72, 74, 0] },
  { bass: 40, chord: [52, 56, 59], melody: [71, 0, 68, 64, 68, 71, 76, 0] },
  { bass: 45, chord: [57, 60, 64], melody: [76, 74, 72, 69, 0, 0, 69, 0] },
];
const BATTLE_BARS: Bar[] = [ // D 小調緊張推進
  { bass: 38, chord: [50, 53, 57], melody: [74, 74, 0, 72, 74, 0, 77, 76] },
  { bass: 38, chord: [50, 53, 57], melody: [74, 0, 69, 70, 72, 0, 74, 0] },
  { bass: 34, chord: [46, 50, 53], melody: [70, 70, 0, 69, 70, 0, 74, 72] },
  { bass: 36, chord: [48, 52, 55], melody: [72, 0, 76, 79, 76, 72, 74, 0] },
];
const PREP_BARS: Bar[] = [ // C 大調平穩整備
  { bass: 48, chord: [60, 64, 67], melody: [72, 0, 0, 76, 0, 79, 0, 76] },
  { bass: 45, chord: [57, 60, 64], melody: [76, 0, 0, 72, 0, 69, 0, 72] },
  { bass: 41, chord: [53, 57, 60], melody: [72, 0, 0, 69, 0, 65, 0, 69] },
  { bass: 43, chord: [55, 59, 62], melody: [71, 0, 0, 74, 0, 71, 0, 0] },
];
const TITLE_BARS: Bar[] = [
  { bass: 45, chord: [57, 60, 64, 71], melody: [76, 0, 0, 0, 72, 0, 69, 0] },
  { bass: 41, chord: [53, 57, 60, 64], melody: [65, 0, 0, 0, 69, 0, 72, 0] },
  { bass: 48, chord: [55, 60, 64, 71], melody: [79, 0, 0, 0, 76, 0, 72, 0] },
  { bass: 40, chord: [52, 56, 59, 64], melody: [71, 0, 0, 0, 0, 0, 0, 0] },
];

const BOSS_BARS: Bar[] = [ // E 小調壓迫：低音定音鼓+合唱+銅管短句（原創）
  { bass: 40, chord: [52, 55, 59], melody: [76, 0, 75, 76, 0, 79, 76, 0] },
  { bass: 40, chord: [52, 55, 59], melody: [74, 0, 71, 0, 72, 74, 71, 0] },
  { bass: 36, chord: [48, 52, 55], melody: [72, 0, 71, 72, 0, 76, 72, 0] },
  { bass: 35, chord: [47, 51, 54], melody: [71, 0, 70, 71, 83, 0, 79, 76] },
];
const BGM_CONF: Record<Exclude<BgmMode, 'off'>, { bars: Bar[]; stepMs: number; drums: boolean }> = {
  title: { bars: TITLE_BARS, stepMs: 420, drums: false },
  prep: { bars: PREP_BARS, stepMs: 360, drums: false },
  map: { bars: MAP_BARS, stepMs: 300, drums: true },
  battle: { bars: BATTLE_BARS, stepMs: 215, drums: true },
  boss: { bars: BOSS_BARS, stepMs: 235, drums: true },
};

export function playBgm(mode: BgmMode) {
  if (mode === bgmMode) return;
  bgmMode = mode;
  if (bgmTimer !== null) { clearInterval(bgmTimer); bgmTimer = null; }
  if (mode === 'off' || !ctx) return;
  const conf = BGM_CONF[mode];
  const stepDur = conf.stepMs / 1000;
  let step = 0;
  const tick = () => {
    if (!ctx || bgmMode !== mode) return;
    const bar = conf.bars[Math.floor(step / 8) % conf.bars.length];
    const s = step % 8;
    if (s === 0) {
      bass(bar.bass, stepDur * 7.5, 0.1);
      for (const c of bar.chord) strings(c, stepDur * 8, 0.032);
      if (mode === 'battle' || mode === 'title' || mode === 'boss') for (const c of bar.chord) { choir(c + 12, stepDur * 8, mode==='boss'?0.034:0.02); if (mode==='boss') choir(c, stepDur*8, 0.026); }
      if (conf.drums) { timpani(bar.bass + 12, 0, mode==='boss'?0.17:0.1); if (mode==='boss') timpani(bar.bass+19, stepDur*2, 0.13); if (mode === 'battle' || mode==='boss') cymbal(0, 0.035); }
    }
    // 戰鬥：弦樂十六分音符 ostinato 推進緊張感；地圖：低音弦樂撥奏
    if (mode === 'battle' || mode === 'boss') {
      const ost = bar.chord[s % bar.chord.length] + 12;
      strings(ost, stepDur * 0.92, 0.045);
      strings(ost + 12, stepDur * 0.92, 0.02);
      if (s % 2 === 1) strings(bar.chord[(s + 1) % bar.chord.length] + 12, stepDur * 0.45, 0.03, stepDur / 2);
    } else if (mode === 'map' && s % 2 === 0) {
      tone(mf(bar.chord[(s / 2) % bar.chord.length]), stepDur * 0.8, { type: 'triangle', vol: 0.05, verb: 0.2 });
    }
    if (s === 4) bass(bar.bass + 7, stepDur * 3.5, 0.07);
    // 豎琴琶音（和弦音上行下行）
    const arp = [...bar.chord, bar.chord[1] + 12, bar.chord[2] + 12, bar.chord[1] + 12, bar.chord[0] + 12];
    harp(arp[s] + 12, 0.045);
    const mel = bar.melody[s];
    if (mel) {
      brass(mel, stepDur * 1.9, mode === 'battle' ? 0.065 : 0.055);
      if (mode === 'battle' || mode === 'map') brass(mel - 5, stepDur * 1.7, 0.028); // 銅管和聲
      strings(mel + 12, stepDur * 1.8, 0.018); // 弦樂八度疊加
    }
    if (conf.drums) {
      if (s % 4 === 0) kick(0, mode === 'battle' ? 0.13 : 0.09);
      if (s % 4 === 2) snare(0, mode === 'battle' ? 0.055 : 0.04);
      if (mode === 'battle' && s % 2 === 1) snare(stepDur / 2, 0.022); // 軍鼓碎擊
      if (s === 6) { snare(0, 0.045); snare(stepDur / 2, 0.04); }
      if (s === 7 && mode === 'battle') { snare(0, 0.05); snare(stepDur / 3, 0.045); snare(stepDur * 2 / 3, 0.05); } // 過門
    }
    step++;
  };
  tick();
  bgmTimer = window.setInterval(tick, conf.stepMs);
}
