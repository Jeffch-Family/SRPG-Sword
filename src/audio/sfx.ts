// Web Audio 合成音效與 BGM（無外部檔案；之後可換免費素材並記錄授權）
let ctx: AudioContext | null = null;
let bgmTimer: number | null = null;
let bgmMode: 'map' | 'battle' | 'off' = 'off';

export function unlockAudio() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
}

function tone(freq: number, dur: number, type: OscillatorType, vol = 0.12, slideTo?: number, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 0.15, freq = 1800, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  cursor: () => tone(880, 0.06, 'sine', 0.05),
  confirm: () => { tone(660, 0.09, 'triangle', 0.1); tone(990, 0.12, 'triangle', 0.1, undefined, 0.07); },
  cancel: () => tone(440, 0.1, 'triangle', 0.08, 330),
  move: () => noise(0.12, 0.04, 600),
  slash: () => { noise(0.22, 0.2, 2600); tone(1400, 0.18, 'sawtooth', 0.04, 300); },
  hit: () => { noise(0.18, 0.22, 900); tone(160, 0.2, 'square', 0.1, 70); },
  crit: () => { noise(0.35, 0.28, 3200); tone(1800, 0.3, 'sawtooth', 0.08, 200); tone(90, 0.4, 'square', 0.14, 45, 0.05); },
  miss: () => noise(0.18, 0.1, 3400),
  magic: () => { tone(520, 0.35, 'sine', 0.1, 1560); noise(0.4, 0.12, 2000, 0.1); },
  heal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'sine', 0.09, undefined, i * 0.09)),
  cutin: () => { tone(220, 0.5, 'sawtooth', 0.07, 1760); noise(0.5, 0.16, 4200); },
  levelup: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.32, 'triangle', 0.11, undefined, i * 0.11)),
  death: () => tone(392, 0.7, 'triangle', 0.1, 98),
  turn: () => { tone(784, 0.14, 'triangle', 0.09); tone(1047, 0.2, 'triangle', 0.09, undefined, 0.12); },
};

// 簡易合成 BGM loop（地圖：勇壯進行曲感；戰鬥：緊張琶音）
const MAP_NOTES = [262, 330, 392, 523, 392, 440, 392, 330, 294, 370, 440, 587, 523, 440, 392, 330];
const BATTLE_NOTES = [220, 220, 262, 220, 330, 220, 262, 294, 220, 220, 262, 220, 392, 330, 294, 262];
export function playBgm(mode: 'map' | 'battle' | 'off') {
  if (mode === bgmMode) return;
  bgmMode = mode;
  if (bgmTimer !== null) { clearInterval(bgmTimer); bgmTimer = null; }
  if (mode === 'off' || !ctx) return;
  const notes = mode === 'map' ? MAP_NOTES : BATTLE_NOTES;
  const step = mode === 'map' ? 340 : 210;
  let i = 0;
  const tick = () => {
    if (!ctx) return;
    tone(notes[i % notes.length], step / 1000 * 0.95, 'triangle', 0.045);
    if (i % 4 === 0) tone(notes[i % notes.length] / 2, step / 1000 * 3.5, 'sine', 0.05);
    i++;
  };
  tick();
  bgmTimer = window.setInterval(tick, step);
}
