// 真實音檔音訊系統：音檔以 base64 內嵌（src/assets/audio*.ts）為正式來源。
// 線上 snapshot push 不含 public/ 二進位，先讀外部路徑必 404，且 onerror 切換內嵌與
// play() reject 競態會誤報「音訊載入失敗」toast 常駐——故內嵌優先，外部僅作缺檔後備。
import { AUDIO_BGM } from '../assets/audio';
import { AUDIO_SE } from '../assets/audioSe';
import { AUDIO_BGM2 } from '../assets/audio2';
import { BGM_TRACKS, SYNTH_BGM, bgmTransition, isMapScene, type BgmMode, type BgmScene } from './bgmLogic';
export type { BgmMode, BgmScene } from './bgmLogic';
export { BGM_TRACKS, resolveBattleBgm, resolveMapBgm } from './bgmLogic';
const AUDIO: Record<string,string> = { ...AUDIO_BGM, ...AUDIO_BGM2, ...AUDIO_SE };


const BGM_FILE: Record<string, string> = {
  title: 'bgm_title.mp3', prep: 'bgm_prep.mp3', victory: 'bgm_victory.mp3',
  map_player: 'bgm_map.mp3', battle_player: 'bgm_battle.mp3', battle_boss: 'bgm_boss.mp3',
};
const SE_FILE: Record<string, string> = {
  cursor: 'se_cursor.ogg', confirm: 'se_confirm.ogg', cancel: 'se_cancel.ogg', move: 'se_move.ogg',
  slash: 'se_sword_slash.ogg', whoosh: 'se_whoosh.ogg', clash: 'se_clash.ogg', hit: 'se_hit.ogg',
  crit: 'se_crit.ogg', miss: 'se_miss.ogg', magic: 'se_magic.ogg', heal: 'se_heal.ogg',
  charge: 'se_charge.ogg', cutin: 'se_cutin.ogg', levelup: 'se_levelup.ogg', ding: 'se_ding.ogg',
  coin: 'se_coin.ogg', death: 'se_death.ogg', turn: 'se_turn.ogg', fanfare: 'se_fanfare.ogg',
  horse: 'se_horse.ogg', sword: 'se_sword.ogg', lance: 'se_lance.ogg', axe: 'se_axe.ogg',
  bowDraw: 'se_bow_draw.ogg', bow: 'se_bow.ogg', arrowHit: 'se_arrow_hit.ogg', fire: 'se_fire.ogg', critBoom: 'se_crit_boom.ogg',
  hoofbeat: 'se_hoofbeat.ogg', chant: 'se_chant.ogg', magicBurst: 'se_magic_burst.ogg',
  hpTickUp: 'se_hp_tick_up.ogg', hpTickDown: 'se_hp_tick_down.ogg', expTick: 'se_exp_tick.ogg',
  phaseHorn: 'se_phase_horn.ogg', phaseDrum: 'se_phase_drum.ogg', guard: 'se_guard.ogg',
};

let unlocked = false;
let muted = false;
export const isMuted = () => muted;
export const isAudioUnlocked = () => unlocked;
export function setMuted(m: boolean) {
  muted = m;
  for (const el of bgmEls) el.muted = m;
  if (synthMaster) synthMaster.gain.value = m ? 0 : synthVol; // #16 合成曲同步靜音
  if (m) window.dispatchEvent(new CustomEvent('srpg-audio-ok')); // 靜音不是失敗，清掉誤報 toast
  if (!m && unlocked && bgmMode !== 'off') retryBgm();
}
/** 良性錯誤不回報：AbortError=切換 src/暫停打斷、NotAllowedError=autoplay 尚未解鎖。 */
export function isBenignAudioError(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name ?? '';
  return name === 'AbortError' || name === 'NotAllowedError';
}
let lastErrorReportAt = 0;
function audioError(where: string, err: unknown) {
  console.error(`[audio] ${where}`, err);
  if (muted || isBenignAudioError(err)) return; // 靜音/良性錯誤不跳 toast
  const now = Date.now();
  if (now - lastErrorReportAt < 30000) return; // 真失敗只報一次，不常駐重跳
  lastErrorReportAt = now;
  window.dispatchEvent(new CustomEvent('srpg-audio-error', { detail: { where, message: String(err) } }));
}
function audioOk() {
  lastErrorReportAt = 0;
  window.dispatchEvent(new CustomEvent('srpg-audio-ok'));
}
let bgmMode: BgmMode = 'off';
let bgmEls: HTMLAudioElement[] = [];
let bgmActive = 0;
let fadeTimer: number | null = null;
// PS1 管弦戰棋混音層次：BGM 退後讓 SE 打擊穿透；戰鬥/Boss 再壓低，標題/地圖稍抬。
const BGM_VOL: Record<string, number> = {
  title: 0.50, prep: 0.42, victory: 0.46,
  map_player: 0.48, map_enemy: 0.46, battle_player: 0.40, battle_enemy: 0.42, battle_boss: 0.44, battle_heal: 0.36,
};
const bgmBase = () => BGM_VOL[bgmMode] ?? 0.45;
export const currentBgmMode = () => bgmMode;

export function audioSrcFor(file: string): string {
  return AUDIO[file] ?? `assets/audio/${file}`; // 內嵌優先，避免線上外部路徑 404
}
function srcFor(file: string): string { return audioSrcFor(file); }
function attachFallback(el: HTMLAudioElement, file: string) {
  el.onerror = () => {
    const embedded = AUDIO[file];
    if (embedded && !el.src.startsWith('data:')) {
      el.src = embedded; el.load();
      if (el.dataset.wantPlay) void el.play().then(audioOk).catch((e) => audioError(`bgm fallback ${file}`, e));
    } else if (!muted) audioError(`bgm load ${file}`, 'embedded audio failed to load');
  };
}

export function unlockAudio() {
  if (unlocked) { retryBgm(); return; } // pointerdown 重試：autoplay 被擋時每次點擊再試
  unlocked = true;
  // 預載常用 SE（內嵌後備，確保離線/線上都有聲）
  for (const file of Object.values(SE_FILE)) {
    const el = new Audio(AUDIO[file] ?? srcFor(file));
    el.preload = 'auto';
  }
  probeSynthFiles(); // #16 熱替換探測：外部MP3存在改播檔案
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

// ===== #16 合成 BGM 引擎（map_enemy/battle_enemy/battle_heal）=====
// 多聲部：低音銅管(三角+正弦疊加)/低弦/斷奏弦/定音鼓，經低通+動態壓縮，禁方波刺耳。
let synthCtx: AudioContext | null = null;
let synthMaster: GainNode | null = null;
let synthVol = 0.5;
let synthTimer: number | null = null;
let synthScene: string | null = null;
let synthStep = 0;
let synthNextT = 0;
const synthSavedStep: Record<string, number> = {}; // 地圖曲進度記憶（合成版）
const mapSavedTime: Record<string, number> = {}; // 地圖曲進度記憶（檔案版 currentTime）
const fileProbe: Record<string, boolean> = {}; // 熱替換探測結果
function probeSynthFiles() {
  for (const scene of ['map_enemy', 'battle_enemy', 'battle_heal'] as BgmScene[]) {
    const file = BGM_TRACKS[scene].file;
    fetch(file, { method: 'HEAD' }).then((r) => { fileProbe[scene] = r.ok; }).catch(() => { fileProbe[scene] = false; });
  }
}
function ensureSynth() {
  if (synthCtx) { if (synthCtx.state === 'suspended') void synthCtx.resume(); return synthCtx; }
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  synthCtx = new AC();
  const comp = synthCtx.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 6; comp.attack.value = 0.01; comp.release.value = 0.24;
  const lp = synthCtx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600; // 低通柔化去刺耳
  synthMaster = synthCtx.createGain(); synthMaster.gain.value = muted ? 0 : synthVol;
  synthMaster.connect(lp); lp.connect(comp); comp.connect(synthCtx.destination);
  return synthCtx;
}
const NOTE = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
function tone(midi: number, t: number, dur: number, vol: number, type: OscillatorType = 'triangle', attack = 0.02) {
  if (!synthCtx || !synthMaster) return;
  for (const [mult, v] of [[1, 1], [2, 0.35], [0.5, 0.5]] as const) { // 基音+泛音+下八度=管弦厚度
    const o = synthCtx.createOscillator(); o.type = mult === 1 ? type : 'sine';
    o.frequency.value = NOTE(midi) * mult;
    const g = synthCtx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0012, vol * v), t + attack);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(synthMaster); o.start(t); o.stop(t + dur + 0.05);
  }
}
function timpani(t: number, vol: number, base = 62) {
  if (!synthCtx || !synthMaster) return;
  const o = synthCtx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(base, t);
  o.frequency.exponentialRampToValueAtTime(base * 0.62, t + 0.3);
  const g = synthCtx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
  o.connect(g); g.connect(synthMaster); o.start(t); o.stop(t + 0.45);
}
function snareRoll(t: number, vol: number) { // 低通噪聲軍鼓滾奏（壓低頻段不刺耳）
  if (!synthCtx || !synthMaster) return;
  const len = Math.floor(synthCtx.sampleRate * 0.16);
  const buf = synthCtx.createBuffer(1, len, synthCtx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = synthCtx.createBufferSource(); src.buffer = buf;
  const lp = synthCtx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
  const g = synthCtx.createGain(); g.gain.value = vol;
  src.connect(lp); lp.connect(g); g.connect(synthMaster); src.start(t);
}
/** 每步排程：map_enemy 8分音符96BPM / battle_enemy 16分150BPM / battle_heal 8分72BPM。 */
function synthScheduleStep(scene: string, step: number, t: number) {
  if (scene === 'map_enemy') {
    const bar = Math.floor(step / 8) % 4, beat = step % 8;
    const roots = [38, 34, 41, 33]; // D2 Bb1 F2 A1 小調進行
    const root = roots[bar];
    if (beat === 0) { tone(root, t, 2.4, 0.30, 'triangle', 0.35); tone(root + 7, t, 2.4, 0.16, 'triangle', 0.4); } // 低銅長音
    if (beat === 0 || beat === 4) timpani(t, 0.5, 58); // 定音鼓1、3拍壓迫推進
    tone(root + 12, t, 0.30, 0.055, 'sine', 0.03); // 低弦顫音
    if (bar === 3 && beat === 6) tone(62, t, 0.9, 0.10, 'triangle', 0.08); // D4 壓抑號角尾
    if (bar === 3 && beat === 7) tone(60, t, 0.9, 0.09, 'triangle', 0.08);
  } else if (scene === 'battle_enemy') {
    const bar = Math.floor(step / 16) % 4, s16 = step % 16;
    const roots = [38, 38, 39, 36]; // D D Eb C 弗里吉亞壓迫
    const root = roots[bar];
    // 16分低音頑固音型 ostinato（心跳推進）
    const ost = [0, 0, 12, 0, 0, 0, 10, 0, 0, 0, 12, 0, 13, 12, 10, 8][s16];
    tone(root + 12 + ost, t, 0.13, s16 % 4 === 0 ? 0.20 : 0.13, 'triangle', 0.008);
    if (s16 === 0) { // 第1拍斷奏弦樂刺音+低銅重擊
      for (const m of [62, 65, 69]) tone(m, t, 0.22, 0.13, 'triangle', 0.006);
      tone(root, t, 0.5, 0.34, 'triangle', 0.01); timpani(t, 0.62, 64);
    }
    if (s16 === 7 || s16 === 10) { for (const m of [63, 67]) tone(m, t, 0.16, 0.10, 'triangle', 0.006); } // 切分刺音
    if (s16 === 4 || s16 === 12) timpani(t, 0.42, 58);
    if (s16 === 14) snareRoll(t, 0.10); // 軍鼓滾奏推向下一小節
  } else { // battle_heal
    const bar = Math.floor(step / 8) % 4, beat = step % 8;
    const chords = [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 53]];
    if (beat === 0) for (const m of chords[bar]) tone(m, t, 3.2, 0.07, 'sine', 0.6); // 柔和pad
    tone(chords[bar][beat % 4] + 12, t, 0.8, 0.06, 'sine', 0.02); // 豎琴琶音
  }
}
function startSynth(scene: string, resume: boolean) {
  const ctx = ensureSynth(); if (!ctx) return;
  stopSynth(false);
  synthScene = scene;
  synthVol = BGM_VOL[scene] ?? 0.45;
  if (synthMaster) synthMaster.gain.value = muted ? 0 : synthVol;
  const spec = SYNTH_BGM[scene as keyof typeof SYNTH_BGM];
  const stepsPerBeat = scene === 'battle_enemy' ? 4 : 2;
  const stepDur = 60 / spec.bpm / stepsPerBeat;
  synthStep = resume ? (synthSavedStep[scene] ?? 0) : 0;
  synthNextT = ctx.currentTime + 0.05;
  synthTimer = window.setInterval(() => {
    if (!synthCtx || synthScene !== scene) return;
    while (synthNextT < synthCtx.currentTime + 0.28) {
      synthScheduleStep(scene, synthStep, synthNextT);
      synthStep++; synthNextT += stepDur;
    }
  }, 90);
}
function stopSynth(saveStep = true) {
  if (synthTimer !== null) { clearInterval(synthTimer); synthTimer = null; }
  if (saveStep && synthScene) synthSavedStep[synthScene] = synthStep; // 記住進度供續播
  synthScene = null;
}

function startBgm(mode: Exclude<BgmMode, 'off'>, fadeMs = 450, resume = false) {
  const track = (BGM_TRACKS as Record<string, { file: string; synth?: string }>)[mode];
  const useSynth = !!track?.synth && !fileProbe[mode]; // 外部MP3存在則熱替換播檔案
  if (useSynth) {
    for (const el of bgmEls) { el.pause(); el.dataset.wantPlay = ''; } // 不雙曲疊音
    startSynth(mode, resume);
    return;
  }
  stopSynth();
  const file = track && fileProbe[mode] ? track.file.split('/').pop()! : (BGM_FILE[mode] ?? track?.file.split('/').pop() ?? 'bgm_map.mp3');
  if (bgmEls.length === 0) bgmEls = [makeBgmEl(file), makeBgmEl(file)];
  const next = bgmEls[1 - bgmActive];
  const prev = bgmEls[bgmActive];
  next.src = fileProbe[mode] && track ? track.file : srcFor(file);
  attachFallback(next, file);
  next.loop = true;
  next.volume = 0;
  next.dataset.wantPlay = '1'; prev.dataset.wantPlay = '';
  next.muted = muted;
  const seekTo = resume ? (mapSavedTime[mode] ?? 0) : 0;
  if (seekTo > 0) next.addEventListener('loadedmetadata', () => { try { next.currentTime = seekTo; } catch { /* 續播失敗從頭 */ } }, { once: true });
  void next.play().then(audioOk).catch((e) => { if (AUDIO[file] && !next.src.startsWith('data:')) { next.src = AUDIO[file]; void next.play().then(audioOk).catch((e2) => audioError(`bgm play ${file}`, e2)); } else if (!isBenignAudioError(e)) audioError(`bgm play ${file}`, e); });
  if (fadeTimer !== null) clearInterval(fadeTimer);
  const t0 = performance.now();
  const prevStart = prev.volume;
  fadeTimer = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / Math.max(16, fadeMs));
    next.volume = bgmBase() * k;
    if (prev !== next) prev.volume = prevStart * (1 - k);
    if (k >= 1) {
      if (fadeTimer !== null) clearInterval(fadeTimer);
      fadeTimer = null;
      if (prev !== next) prev.pause(); // 進度已另存，不歸零
    }
  }, 16);
  bgmActive = 1 - bgmActive;
}

export function retryBgm() {
  if (!unlocked || muted || bgmMode === 'off') return;
  if (synthScene) return;
  const el = bgmEls[bgmActive];
  if (!el || el.paused) startBgm(bgmMode);
}
/** #16 6情境切曲：地圖→戰鬥記進度+硬切<=40ms；戰鬥→地圖續播；橫幅切<=120ms。 */
export function playBgm(mode: BgmMode) {
  if (mode === bgmMode) { retryBgm(); return; }
  const tr = bgmTransition(bgmMode, mode);
  if (tr.saveMapProgress && isMapScene(bgmMode)) {
    const el = bgmEls[bgmActive];
    if (el && !synthScene) mapSavedTime[bgmMode] = el.currentTime;
    if (synthScene === bgmMode) synthSavedStep[bgmMode] = synthStep;
  }
  bgmMode = mode;
  if (!unlocked) return;
  if (mode === 'off') {
    stopSynth();
    for (const el of bgmEls) el.pause();
    return;
  }
  startBgm(mode, tr.fadeMs, tr.resumeMapProgress);
}

/** 命中瞬間壓低 BGM 讓打擊穿透（真實音檔版 ducking） */
let duckTimer: number | null = null;
let duckHeld = false;
let volRamp: number | null = null;
function setBgmVol(ratio: number, rampMs = 70) {
  if (synthMaster && synthScene) synthMaster.gain.value = muted ? 0 : synthVol * ratio; // #16 合成曲同步duck
  const el = bgmEls[bgmActive];
  if (!el) return;
  const from = el.volume; const to = bgmBase() * ratio; const t0 = performance.now();
  if (volRamp !== null) clearInterval(volRamp);
  volRamp = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / rampMs);
    el.volume = from + (to - from) * k;
    if (k >= 1 && volRamp !== null) { clearInterval(volRamp); volRamp = null; }
  }, 16);
}
export function duck(amount = 0.4, ms = 260) {
  if (duckHeld) return; // Cut-in ducking 期間不被短 duck 蓋掉
  setBgmVol(1 - amount);
  if (duckTimer !== null) clearTimeout(duckTimer);
  duckTimer = window.setTimeout(() => { if (bgmMode !== 'off' && !duckHeld) setBgmVol(1, 280); }, ms);
}
/** Cut-in 瞬間 BGM 壓至 30-35% 並保持，命中後 restoreBgm(400) 恢復。 */
export function duckHold(ratio = 0.32) {
  duckHeld = true;
  if (duckTimer !== null) { clearTimeout(duckTimer); duckTimer = null; }
  setBgmVol(ratio);
}
export function restoreBgm(delayMs = 400) {
  if (!duckHeld) return;
  duckHeld = false;
  if (duckTimer !== null) clearTimeout(duckTimer);
  duckTimer = window.setTimeout(() => { if (bgmMode !== 'off') setBgmVol(1, 280); }, delayMs);
}

const lastPlay = new Map<string, number>();
function playSe(name: string, vol = 0.9, rate = 1) {
  if (!unlocked || muted) return;
  const file = SE_FILE[name];
  if (!file) return;
  const now = performance.now();
  const minGap = name.includes('Tick') ? 24 : 45; // 逐格音允許較密；其餘防疊加破音
  if (now - (lastPlay.get(name) ?? 0) < minGap) return;
  lastPlay.set(name, now);
  const el = new Audio(srcFor(file));
  el.volume = Math.min(1, vol);
  el.playbackRate = rate;
  attachFallback(el, file);
  el.muted = muted;
  void el.play().then(audioOk).catch((e) => {
    if (isBenignAudioError(e)) return; // onerror 已切內嵌或被打斷，不誤報
    if (AUDIO[file] && !el.src.startsWith('data:')) { const e2 = new Audio(AUDIO[file]); e2.volume = Math.min(1, vol); e2.playbackRate = rate; e2.muted = muted; void e2.play().then(audioOk).catch((e3) => audioError(`se ${name}`, e3)); }
    else audioError(`se ${name}`, e);
  });
}

function playSeDelayed(name: string, delayMs: number, vol = 0.9, rate = 1) {
  window.setTimeout(() => playSe(name, vol, rate), delayMs);
}

// 馬蹄連續節奏：se_hoofbeat 約 1 秒含兩組疾走蹄聲，預設 900ms 間隔無縫接續。
let hoofTimer: number | null = null;
export function stopHoofbeat() {
  if (hoofTimer !== null) { clearInterval(hoofTimer); hoofTimer = null; }
}
export function startHoofbeat(intervalMs = 900, vol = 0.72) {
  stopHoofbeat();
  playSe('hoofbeat', vol);
  let n = 0;
  hoofTimer = window.setInterval(() => playSe('hoofbeat', vol, 1 + ((n++ % 3) - 1) * 0.03), intervalMs);
}

export const sfx = {
  cursor: () => playSe('cursor', 0.38),
  confirm: () => playSe('confirm', 0.62),
  cancel: () => playSe('cancel', 0.5),
  move: () => playSe('move', 0.35),
  slash: () => playSe('slash', 0.95),
  whoosh: () => playSe('whoosh', 0.7),
  clash: () => playSe('clash', 0.9),
  // 命中 ducking：BGM 壓至約 32%（30-35%），0.4 秒後恢復。
  impact: (big = false, scale = 1) => { duck(big ? 0.70 : 0.68, 400); playSe('hit', (big ? 1 : 0.92) * scale, big ? 0.82 : 1); },
  charge: () => playSe('charge', 0.95),
  guard: () => { playSe('guard', 0.98); playSe('clash', 0.4, 1.25); },
  holy: () => { playSe('heal', 0.95); playSe('ding', 0.8, 1.3); },
  hit: () => playSe('hit', 0.9),
  crit: () => playSe('crit', 0.85),
  miss: () => playSe('miss', 0.75),
  magic: () => playSe('magic', 0.85),
  heal: () => playSe('heal', 0.8),
  cutin: () => playSe('cutin', 0.95),
  levelup: () => playSe('levelup', 0.9),
  death: () => playSe('death', 0.85),
  turn: () => playSe('turn', 0.6),
  ding: (i = 0) => playSe('ding', 0.55, 1 + i * 0.06),
  coin: () => playSe('coin', 0.6),
  fanfare: () => playSe('fanfare', 0.9),
  horse: () => playSe('horse', 0.72),
  // 馬蹄奔跑節奏（單次約 1 秒兩組蹄聲）：逐格移動時呼叫；連續奔跑用 startHoofbeat()/stopHoofbeat()。
  hoofbeat: (rate = 1) => playSe('hoofbeat', 0.72, rate),
  hooves: (rate = 1) => playSe('hoofbeat', 0.72, rate),
  hoofbeatBurst: (count = 3, intervalMs = 900) => {
    for (let i = 0; i < count; i++) playSeDelayed('hoofbeat', i * intervalMs, 0.72, 1 + ((i % 3) - 1) * 0.03);
  },
  startHoofbeat: (intervalMs = 900) => startHoofbeat(intervalMs),
  stopHoofbeat: () => stopHoofbeat(),
  sword: () => playSe('sword', 0.95),
  lance: () => playSe('lance', 0.95),
  axe: () => playSe('axe', 0.98),
  bowDraw: () => playSe('bowDraw', 0.8),
  bow: () => playSe('bow', 0.92),
  // 破空放箭：放弦 + 延遲 60ms 高速風切層。
  arrowShoot: () => { playSe('bow', 0.92); playSeDelayed('whoosh', 60, 0.32, 1.5); },
  arrowHit: () => playSe('arrowHit', 0.9),
  fire: () => playSe('fire', 0.95),
  // 詠唱（魔法陣展開，約 1.8 秒）：魔法蓄力/施法前搖。
  chant: () => playSe('chant', 0.85),
  // 魔法爆裂：爆發 + 火炎層，命中 ducking 至約 35%、0.4 秒恢復。
  magicBurst: () => { duck(0.65, 400); playSe('magicBurst', 1); },
  // HP 逐格：上（回血）高音、下（扣血）低音；hpTick(true/false) 或 hpTickUp/hpTickDown。
  hpTick: (up: boolean) => playSe(up ? 'hpTickUp' : 'hpTickDown', 0.4),
  hpTickUp: () => playSe('hpTickUp', 0.4),
  hpTickDown: () => playSe('hpTickDown', 0.4),
  // EXP 逐格：i 為格序，音高逐格微升（上限 +48%）。
  expTick: (i = 0) => playSe('expTick', 0.42, 1 + Math.min(Math.max(i, 0), 12) * 0.04),
  // 階段切換（尤特納式短促低沉轉場）：自軍低沉鼓滾 0.65s / 敵軍低沉鐘 0.8s，低通去刺耳、快速 fade，不用法螺/喇叭、不拖長。
  phaseHorn: () => playSe('phaseHorn', 0.7),
  turnHorn: () => playSe('phaseHorn', 0.7),
  phaseDrum: () => playSe('phaseDrum', 0.65),
  phaseChange: (enemy = false) => {
    if (enemy) { playSe('phaseDrum', 0.65); }
    else { playSe('phaseHorn', 0.7); }
  },
  critBoom: () => { duckHold(0.32); playSe('critBoom', 1); },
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
