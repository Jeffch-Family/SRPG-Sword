// 真實音檔音訊系統（階段1.6）：全面移除程式合成，改讀 public/assets/audio/ 的 mp3/ogg。
// 線上版因 snapshot push 僅支援文字檔，音檔以 base64 內嵌於 src/assets/audio.ts 作為後備；
// 本機把同名檔案放進 public/assets/audio/ 即優先播放外部檔案。
import { AUDIO_BGM } from '../assets/audio';
import { AUDIO_SE } from '../assets/audioSe';
import { AUDIO_BGM2 } from '../assets/audio2';
const AUDIO: Record<string,string> = { ...AUDIO_BGM, ...AUDIO_BGM2, ...AUDIO_SE };

export type BgmMode = 'title' | 'map' | 'battle' | 'boss' | 'prep' | 'off';

const BGM_FILE: Record<Exclude<BgmMode, 'off'>, string> = {
  title: 'bgm_title.mp3', prep: 'bgm_prep.mp3', map: 'bgm_map.mp3',
  battle: 'bgm_battle.mp3', boss: 'bgm_boss.mp3',
};
const SE_FILE: Record<string, string> = {
  cursor: 'se_cursor.ogg', confirm: 'se_confirm.ogg', cancel: 'se_cancel.ogg', move: 'se_move.ogg',
  slash: 'se_sword_slash.ogg', whoosh: 'se_whoosh.ogg', clash: 'se_clash.ogg', hit: 'se_hit.ogg',
  crit: 'se_crit.ogg', miss: 'se_miss.ogg', magic: 'se_magic.ogg', heal: 'se_heal.ogg',
  charge: 'se_charge.ogg', cutin: 'se_cutin.ogg', levelup: 'se_levelup.ogg', ding: 'se_ding.ogg',
  coin: 'se_coin.ogg', death: 'se_death.ogg', turn: 'se_turn.ogg', fanfare: 'bgm_victory.mp3',
  horse: 'se_horse.ogg', sword: 'se_sword.ogg', lance: 'se_lance.ogg', axe: 'se_axe.ogg',
  bowDraw: 'se_bow_draw.ogg', bow: 'se_bow.ogg', arrowHit: 'se_arrow_hit.ogg', fire: 'se_fire.ogg', critBoom: 'se_crit_boom.ogg',
};

let unlocked = false;
let bgmMode: BgmMode = 'off';
let bgmEls: HTMLAudioElement[] = [];
let bgmActive = 0;
let fadeTimer: number | null = null;
const BGM_VOL = 0.55;

function srcFor(file: string): string {
  // 優先外部檔案（使用者放進 public/assets/audio/），載入失敗時由 onerror 切換內嵌
  return `assets/audio/${file}`;
}
function attachFallback(el: HTMLAudioElement, file: string) {
  el.onerror = () => {
    const embedded = AUDIO[file];
    if (embedded && !el.src.startsWith('data:')) { el.src = embedded; el.load(); if (el.dataset.wantPlay) void el.play().catch(() => {}); }
  };
}

export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  // 預載常用 SE（內嵌後備，確保離線/線上都有聲）
  for (const file of Object.values(SE_FILE)) {
    const el = new Audio(AUDIO[file] ?? srcFor(file));
    el.preload = 'auto';
  }
  if (bgmMode !== 'off') startBgm(bgmMode);
}

function makeBgmEl(file: string): HTMLAudioElement {
  const el = new Audio(srcFor(file));
  el.loop = true; // 無縫循環
  el.volume = 0;
  el.preload = 'auto';
  attachFallback(el, file);
  return el;
}

function startBgm(mode: Exclude<BgmMode, 'off'>) {
  const file = BGM_FILE[mode];
  if (bgmEls.length === 0) bgmEls = [makeBgmEl(file), makeBgmEl(file)];
  const next = bgmEls[1 - bgmActive];
  const prev = bgmEls[bgmActive];
  next.src = srcFor(file);
  attachFallback(next, file);
  next.loop = true;
  next.volume = 0;
  next.dataset.wantPlay = '1'; prev.dataset.wantPlay = '';
  void next.play().catch(() => { if (AUDIO[file]) { next.src = AUDIO[file]; void next.play().catch(() => {}); } });
  // 淡入淡出交叉切換
  if (fadeTimer !== null) clearInterval(fadeTimer);
  const t0 = performance.now();
  fadeTimer = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / 700);
    next.volume = BGM_VOL * k;
    if (prev !== next) prev.volume = BGM_VOL * (1 - k);
    if (k >= 1) {
      if (fadeTimer !== null) clearInterval(fadeTimer);
      fadeTimer = null;
      if (prev !== next) { prev.pause(); prev.currentTime = 0; }
    }
  }, 40);
  bgmActive = 1 - bgmActive;
}

export function playBgm(mode: BgmMode) {
  if (mode === bgmMode) return;
  bgmMode = mode;
  if (!unlocked) return;
  if (mode === 'off') {
    for (const el of bgmEls) { el.pause(); }
    return;
  }
  startBgm(mode);
}

/** 命中瞬間壓低 BGM 讓打擊穿透（真實音檔版 ducking） */
let duckTimer: number | null = null;
let duckHeld = false;
function setBgmVol(ratio: number) {
  const el = bgmEls[bgmActive];
  if (el) el.volume = BGM_VOL * ratio;
}
export function duck(amount = 0.4, ms = 260) {
  if (duckHeld) return; // Cut-in ducking 期間不被短 duck 蓋掉
  setBgmVol(1 - amount);
  if (duckTimer !== null) clearTimeout(duckTimer);
  duckTimer = window.setTimeout(() => { if (bgmMode !== 'off' && !duckHeld) setBgmVol(1); }, ms);
}
/** Cut-in 瞬間 BGM 壓至 30-35% 並保持，命中後 restoreBgm(400) 恢復。 */
export function duckHold(ratio = 0.30) {
  duckHeld = true;
  if (duckTimer !== null) { clearTimeout(duckTimer); duckTimer = null; }
  setBgmVol(ratio);
}
export function restoreBgm(delayMs = 400) {
  if (!duckHeld) return;
  duckHeld = false;
  if (duckTimer !== null) clearTimeout(duckTimer);
  duckTimer = window.setTimeout(() => { if (bgmMode !== 'off') setBgmVol(1); }, delayMs);
}

const lastPlay = new Map<string, number>();
function playSe(name: string, vol = 0.9, rate = 1) {
  if (!unlocked) return;
  const file = SE_FILE[name];
  if (!file) return;
  const now = performance.now();
  if (now - (lastPlay.get(name) ?? 0) < 45) return; // 防疊加破音
  lastPlay.set(name, now);
  const el = new Audio(srcFor(file));
  el.volume = Math.min(1, vol);
  el.playbackRate = rate;
  attachFallback(el, file);
  void el.play().catch(() => {
    if (AUDIO[file]) { const e2 = new Audio(AUDIO[file]); e2.volume = Math.min(1, vol); e2.playbackRate = rate; void e2.play().catch(() => {}); }
  });
}

export const sfx = {
  cursor: () => playSe('cursor', 0.55),
  confirm: () => playSe('confirm', 0.8),
  cancel: () => playSe('cancel', 0.7),
  move: () => playSe('move', 0.5),
  slash: () => playSe('slash', 0.95),
  whoosh: () => playSe('whoosh', 0.7),
  clash: () => playSe('clash', 0.9),
  impact: (big = false) => { duck(big ? 0.5 : 0.35, big ? 360 : 240); playSe('hit', big ? 1 : 0.9, big ? 0.82 : 1); },
  charge: () => playSe('charge', 0.95),
  guard: () => { playSe('clash', 1, 1.25); playSe('crit', 0.35, 1.6); },
  holy: () => { playSe('heal', 0.95); playSe('ding', 0.8, 1.3); },
  hit: () => playSe('hit', 0.9),
  crit: () => playSe('crit', 1),
  miss: () => playSe('miss', 0.75),
  magic: () => playSe('magic', 0.85),
  heal: () => playSe('heal', 0.8),
  cutin: () => playSe('cutin', 0.95),
  levelup: () => playSe('levelup', 0.9),
  death: () => playSe('death', 0.85),
  turn: () => playSe('turn', 0.8),
  ding: (i = 0) => playSe('ding', 0.7, 1 + i * 0.06),
  coin: () => playSe('coin', 0.75),
  fanfare: () => playSe('fanfare', 0.9),
  horse: () => playSe('horse', 0.72),
  sword: () => playSe('sword', 0.95),
  lance: () => playSe('lance', 0.95),
  axe: () => playSe('axe', 0.98),
  bowDraw: () => playSe('bowDraw', 0.75),
  bow: () => playSe('bow', 0.92),
  arrowHit: () => playSe('arrowHit', 0.9),
  fire: () => playSe('fire', 0.95),
  critBoom: () => { duckHold(0.30); playSe('critBoom', 1); },
  weapon: (type?: string, magic = false) => {
    if (magic || type === 'fire') playSe('fire', 0.95);
    else if (type === 'lance') playSe('lance', 0.95);
    else if (type === 'axe') playSe('axe', 0.98);
    else if (type === 'bow') playSe('bow', 0.92);
    else if (type === 'thunder') playSe('magic', 0.95, 1.25);
    else if (type === 'wind') playSe('whoosh', 0.9, 1.15);
    else playSe('sword', 0.95);
  },
};
