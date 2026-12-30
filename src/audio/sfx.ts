// 真實音檔音訊系統（#26-B 外部化＋Q7 iOS 跨平台 Web Audio GainNode）：
// runtime 一律讀外部 assets/audio/*，build 時 scripts/extract-assets.mjs 由文字源解碼產生，
// 禁止引入 src/assets 內嵌 base64 源（會回流 bundle）。缺檔降級：靜默不中斷、不跳 toast。
import {
  BGM_TRACKS,
  bgmTransition,
  isMapScene,
  resolveChapterBgmFile,
  CHAPTER_MAP_BGM_FILE,
  CHAPTER_BATTLE_BGM_FILE,
  CUE_BGM_FILE,
  RIVAL_CHAR_IDS,
  findSeamlessLoopBounds,
  type BgmMode,
  type BgmScene,
} from './bgmLogic';
export type { BgmMode, BgmScene } from './bgmLogic';
export {
  BGM_TRACKS,
  EXPANDED_BGM_FALLBACK,
  resolveBattleBgm,
  resolveMapBgm,
  resolveCueBgm,
  resolveChapterBgmFile,
  CHAPTER_MAP_BGM_FILE,
  CHAPTER_BATTLE_BGM_FILE,
  CUE_BGM_FILE,
  RIVAL_CHAR_IDS,
  findSeamlessLoopBounds,
} from './bgmLogic';

const failedFiles = new Set<string>(); // #26-B 缺檔降級：記下失敗檔，後續靜默跳過
export const isAudioFileFailed = (file: string) => failedFiles.has(file);

const BGM_FILE: Record<string, string> = {
  title: 'bgm_title.mp3', prep: 'bgm_prep.mp3', victory: 'bgm_victory.mp3',
  map_player: 'bgm_map.mp3', map_enemy: 'bgm_map_enemy.mp3', battle_player: 'bgm_battle.mp3',
  battle_enemy: 'bgm_battle_enemy.mp3', battle_boss: 'bgm_boss.mp3', battle_heal: 'bgm_battle_heal.mp3',
  ally_death: 'bgm_ally_death.mp3', // #20 魔王魂ピアノ22「悲しみのモノクロ」
};

const SE_FILE: Record<string, string> = {
  cursor: 'se_cursor.ogg', confirm: 'se_confirm.ogg', cancel: 'se_cancel.ogg', move: 'se_move.ogg',
  slash: 'se_sword_slash.ogg', whoosh: 'se_whoosh.ogg', clash: 'se_clash.ogg', hit: 'se_hit.ogg',
  crit: 'se_crit.ogg', miss: 'se_miss.ogg', magic: 'se_magic.ogg', heal: 'se_heal.ogg',
  charge: 'se_charge.ogg', cutin: 'se_cutin.ogg', levelup: 'se_levelup.ogg', ding: 'se_ding.ogg',
  coin: 'se_coin.ogg', death: 'se_death.ogg', turn: 'se_turn.ogg', fanfare: 'se_fanfare.ogg',
  horse: 'se_horse.ogg', sword: 'se_sword.ogg', lance: 'se_lance.ogg', axe: 'se_axe.ogg',
  bowDraw: 'se_bow_draw.ogg', bow: 'se_bow.ogg', arrowHit: 'se_arrow_hit.ogg', fire: 'se_fire.ogg', critBoom: 'se_crit_boom.ogg',
  hoofbeat: 'se_hoofbeat.ogg', chant: 'se_magic_cast.ogg', magicBurst: 'se_magic_burst.ogg',
  magicCast: 'se_magic_cast.ogg', magicFire: 'se_magic_fire.ogg', magicThunder: 'se_magic_thunder.ogg',
  magicDark: 'se_magic_dark.ogg', magicWind: 'se_magic_wind.ogg', // #19 魔王魂魔法SE
  hpTickUp: 'se_hp_tick_up.ogg', hpTickDown: 'se_hp_tick_down.ogg', expTick: 'se_exp_tick.ogg',
  phaseHorn: 'se_phase_horn.ogg', phaseDrum: 'se_phase_drum.ogg', guard: 'se_guard.ogg',
};

/** 全部實際外部音效檔名（與 audioSe.ts 43 檔對應，含未接線備查之 se_chant.ogg）。 */
export const ALL_SE_FILES: readonly string[] = [...new Set([...Object.values(SE_FILE), 'se_chant.ogg'])];
export const SE_FILE_COUNT = ALL_SE_FILES.length;
/** W4-04 擴充外部 SE（不影響既有 43 首 MP3 轉碼基準 ALL_SE_FILES／SE_FILE_COUNT）。 */
export const EXTERNAL_SE_FILES: Record<string, string> = {
  song: 'se_song.ogg',
};

export type SeAudioFormat = 'mp3' | 'm4a' | 'ogg';

/** 偵測瀏覽器最佳 SE 格式（iOS Safari 不支援 ogg，優先選 mp3 / m4a）。 */
export function detectPreferredSeFormat(canPlayType?: (mime: string) => string): SeAudioFormat {
  let probe = canPlayType;
  if (!probe && typeof Audio !== 'undefined') {
    try {
      const a = new Audio();
      probe = (m: string) => a.canPlayType(m);
    } catch {
      return 'mp3';
    }
  }
  if (!probe) return 'mp3';
  try {
    if (probe('audio/mpeg')) return 'mp3';
    if (probe('audio/mp4; codecs="mp4a.40.2"') || probe('audio/mp4')) return 'm4a';
    if (probe('audio/ogg; codecs="vorbis"') || probe('audio/ogg')) return 'ogg';
  } catch { /* ignore */ }
  return 'mp3';
}

let preferredSeFormat: SeAudioFormat = 'mp3';
export const getPreferredSeFormat = (): SeAudioFormat => preferredSeFormat;

/** 產生依相容性排序之 SE 候選檔名清單（自動排除已知缺檔）。 */
export function seFileCandidates(oggFile: string, preferred: SeAudioFormat = preferredSeFormat): string[] {
  const stem = oggFile.replace(/\.(ogg|mp3|m4a)$/i, '');
  const ordered = [
    `${stem}.${preferred}`,
    `${stem}.mp3`,
    `${stem}.ogg`,
  ];
  const uniq = [...new Set(ordered)];
  const alive = uniq.filter((f) => !failedFiles.has(f));
  return alive.length > 0 ? alive : uniq;
}

const clampUnit = (v: number): number => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 1));

let unlocked = false;
let muted = false;
let pageHidden = false;
let bgmPausedByVisibility = false;
let bgmVolume = 1;
let seVolume = 1;
let visibilityGuardInstalled = false;

export const isMuted = () => muted;
export const isPageHidden = () => pageHidden;
export const isAudioUnlocked = () => unlocked;
export const getBgmVolume = () => bgmVolume;
export const getSeVolume = () => seVolume;

/** Web Audio GainNode 混音架構（解決 iOS Safari HTMLAudioElement.volume 唯讀問題）。 */
let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let bgmMasterGain: GainNode | null = null;
let bgmDuckGain: GainNode | null = null;
let seMasterGain: GainNode | null = null;
const bgmSlotGains: [GainNode | null, GainNode | null] = [null, null];
const bgmMediaSources = new WeakMap<HTMLAudioElement, MediaElementAudioSourceNode>();
const seBufferCache = new Map<string, AudioBuffer>();
const seLoading = new Map<string, Promise<AudioBuffer | null>>();

function getAudioContextCtor(): (typeof AudioContext) | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
}

function ensureAudioGraph(): AudioContext | null {
  if (audioCtx) return audioCtx;
  const AC = getAudioContextCtor();
  if (!AC) return null;
  try {
    const ctx = new AC();
    const m = ctx.createGain();
    const bm = ctx.createGain();
    const bd = ctx.createGain();
    const sm = ctx.createGain();
    const slot0 = ctx.createGain();
    const slot1 = ctx.createGain();
    slot0.gain.value = 0;
    slot1.gain.value = 0;
    bd.gain.value = 1;
    bm.gain.value = bgmVolume;
    sm.gain.value = seVolume;
    m.gain.value = (muted || pageHidden) ? 0 : 1;

    slot0.connect(bd);
    slot1.connect(bd);
    bd.connect(bm);
    bm.connect(m);

    // 戰鬥音效柔和化匯流排：抑製 4.5kHz 以上刺耳齒音與金屬破音峰值（無合成替代，純母帶 EQ/Limiting）
    let seOut: AudioNode = sm;
    try {
      if (typeof ctx.createBiquadFilter === 'function') {
        const seDeHarshEq = ctx.createBiquadFilter();
        seDeHarshEq.type = 'peaking';
        seDeHarshEq.frequency.value = 4500;
        seDeHarshEq.Q.value = 1.0;
        seDeHarshEq.gain.value = -4.5;
        const seHighRoll = ctx.createBiquadFilter();
        seHighRoll.type = 'highshelf';
        seHighRoll.frequency.value = 6500;
        seHighRoll.gain.value = -4.0;
        seOut.connect(seDeHarshEq);
        seDeHarshEq.connect(seHighRoll);
        seOut = seHighRoll;
      }
      if (typeof ctx.createDynamicsCompressor === 'function') {
        const seLimiter = ctx.createDynamicsCompressor();
        seLimiter.threshold.value = -6;
        seLimiter.knee.value = 6;
        seLimiter.ratio.value = 8;
        seLimiter.attack.value = 0.003;
        seLimiter.release.value = 0.12;
        seOut.connect(seLimiter);
        seOut = seLimiter;
      }
    } catch { /* 舊環境直連 masterGain */ }
    seOut.connect(m);
    m.connect(ctx.destination);

    audioCtx = ctx;
    masterGain = m;
    bgmMasterGain = bm;
    bgmDuckGain = bd;
    seMasterGain = sm;
    bgmSlotGains[0] = slot0;
    bgmSlotGains[1] = slot1;
    return ctx;
  } catch {
    return null;
  }
}

function connectBgmElementToSlot(el: HTMLAudioElement, slotIndex: 0 | 1): boolean {
  const ctx = ensureAudioGraph();
  const slotGain = bgmSlotGains[slotIndex];
  if (!ctx || !slotGain) return false;
  if (bgmMediaSources.has(el)) return true;
  try {
    const src = ctx.createMediaElementSource(el);
    src.connect(slotGain);
    bgmMediaSources.set(el, src);
    try { el.volume = 1; } catch { /* iOS Safari volume 唯讀 */ }
    return true;
  } catch {
    return false;
  }
}

function safeSetElVolume(el: HTMLAudioElement, v: number) {
  try { el.volume = clampUnit(v); } catch { /* iOS Safari volume 唯讀 */ }
}

function applyGainState() {
  const active = !(muted || pageHidden);
  if (audioCtx && masterGain && bgmMasterGain && seMasterGain) {
    const t = audioCtx.currentTime;
    try {
      masterGain.gain.cancelScheduledValues(t);
      masterGain.gain.setValueAtTime(active ? 1 : 0, t);
      bgmMasterGain.gain.cancelScheduledValues(t);
      bgmMasterGain.gain.setValueAtTime(bgmVolume, t);
      seMasterGain.gain.cancelScheduledValues(t);
      seMasterGain.gain.setValueAtTime(seVolume, t);
    } catch {
      masterGain.gain.value = active ? 1 : 0;
      bgmMasterGain.gain.value = bgmVolume;
      seMasterGain.gain.value = seVolume;
    }
  }
  for (let i = 0; i < bgmEls.length; i++) {
    const el = bgmEls[i];
    el.muted = muted || pageHidden;
    if (!bgmMediaSources.has(el) && i === bgmActive) {
      safeSetElVolume(el, active ? bgmBase() * bgmVolume * currentDuckRatio : 0);
    }
  }
}

export function setBgmVolume(v: number) {
  bgmVolume = clampUnit(v);
  applyGainState();
}

export function setSeVolume(v: number) {
  seVolume = clampUnit(v);
  applyGainState();
}

export function setMuted(m: boolean) {
  muted = m;
  applyGainState();
  if (m && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('srpg-audio-ok')); // 靜音不是失敗，清掉誤報 toast
  }
  if (!m && !pageHidden && unlocked && bgmMode !== 'off') retryBgm();
}

/** 良性錯誤不回報：AbortError=切換 src/暫停打斷、NotAllowedError=autoplay 尚未解鎖。 */
export function isBenignAudioError(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name ?? '';
  return name === 'AbortError' || name === 'NotAllowedError';
}

let lastErrorReportAt = 0;
function audioError(where: string, err: unknown) {
  console.error(`[audio] ${where}`, err);
  if (muted || pageHidden || isBenignAudioError(err)) return; // 靜音/良性錯誤不跳 toast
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
let activeChapterId = 'chapter01';
let currentTrackFile = '';
let bgmEls: HTMLAudioElement[] = [];
const preloadEls: HTMLAudioElement[] = []; // #26-A7 預載元素保留引用防GC
let bgmActive = 0;
let bgmGen = 0;
let fadeTimer: number | null = null;
let currentDuckRatio = 1;

interface BgmBufSlot {
  src: AudioBufferSourceNode;
  file: string;
  startCtxTime: number;
  startOffset: number;
  loopStart: number;
  loopEnd: number;
}
const bgmBufSlots: [BgmBufSlot | null, BgmBufSlot | null] = [null, null];
const bgmBufferCache = new Map<string, AudioBuffer>();
const bgmBufferLoading = new Map<string, Promise<AudioBuffer | null>>();

// PS1 管弦戰棋混音層次：BGM 退後讓 SE 打擊穿透；戰鬥/Boss 再壓低，標題/地圖稍抬。
const BGM_VOL: Record<string, number> = {
  title: 0.50, prep: 0.42, victory: 0.46,
  map_player: 0.48, map_enemy: 0.46, battle_player: 0.40, battle_enemy: 0.42, battle_boss: 0.44, battle_heal: 0.36, ally_death: 0.46,
};
const bgmBase = () => BGM_VOL[bgmMode] ?? 0.45;
export const currentBgmMode = () => bgmMode;
export const currentBgmTrackFile = () => currentTrackFile;

/** 切換目前章節 ID 並背景預載該章地圖／戰鬥 BGM 音軌（不中斷現行音樂）。 */
export function setBgmChapter(chapterId: string): void {
  if (!chapterId) return;
  activeChapterId = chapterId;
  if (typeof fetch === 'undefined') return;
  const mapFile = resolveChapterBgmFile('map_player', chapterId);
  const batFile = resolveChapterBgmFile('battle_player', chapterId);
  const enemyFile = resolveChapterBgmFile('map_enemy', chapterId);
  for (const f of [mapFile, batFile, enemyFile]) {
    if (f && !failedFiles.has(f)) void preloadBgmTrack(f);
  }
}

export function audioSrcFor(file: string): string {
  return `assets/audio/${file}`; // #26-B 外部音檔（build 解碼產生）
}
function srcFor(file: string): string { return audioSrcFor(file); }
function attachFallback(el: HTMLAudioElement, file: string) {
  el.onerror = () => { failedFiles.add(file); try { el.pause(); } catch { /* 缺檔靜默降級 */ } };
}

/** 預載並解碼指定 SE 至 AudioBuffer（iOS Safari GainNode 零延遲多軌複音）。 */
async function loadSeBuffer(oggFile: string): Promise<AudioBuffer | null> {
  if (seBufferCache.has(oggFile)) return seBufferCache.get(oggFile)!;
  if (seLoading.has(oggFile)) return seLoading.get(oggFile)!;
  const ctx = ensureAudioGraph();
  if (!ctx || typeof fetch === 'undefined') return null;

  const task = (async () => {
    for (const candidate of seFileCandidates(oggFile)) {
      if (failedFiles.has(candidate)) continue;
      try {
        const res = await fetch(srcFor(candidate));
        if (!res.ok) { failedFiles.add(candidate); continue; }
        const ab = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(ab);
        seBufferCache.set(oggFile, decoded);
        return decoded;
      } catch {
        failedFiles.add(candidate);
      }
    }
    return null;
  })().finally(() => {
    seLoading.delete(oggFile);
  });

  seLoading.set(oggFile, task);
  return task;
}

/** 預載並解碼 BGM 至 AudioBuffer（供 AudioBufferSourceNode 零接縫無頓卡循環播放）。 */
async function loadBgmBuffer(file: string): Promise<AudioBuffer | null> {
  if (bgmBufferCache.has(file)) return bgmBufferCache.get(file)!;
  if (bgmBufferLoading.has(file)) return bgmBufferLoading.get(file)!;
  if (failedFiles.has(file)) return null;
  const ctx = ensureAudioGraph();
  if (!ctx || typeof fetch === 'undefined' || typeof ctx.decodeAudioData !== 'function') return null;

  const task = (async () => {
    try {
      const res = await fetch(srcFor(file));
      if (!res.ok) { failedFiles.add(file); return null; }
      const ab = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(ab);
      bgmBufferCache.set(file, decoded);
      return decoded;
    } catch {
      // 若瀏覽器暫時無法 decodeAudioData，不要標記 failedFiles，讓 HTMLAudioElement 後備接手
      return null;
    }
  })().finally(() => {
    bgmBufferLoading.delete(file);
  });

  bgmBufferLoading.set(file, task);
  return task;
}

export async function preloadBgmTrack(file: string): Promise<void> {
  if (!file || failedFiles.has(file)) return;
  if (!audioCtx && typeof Audio !== 'undefined' && !preloadEls.some((e) => e.dataset.file === file)) {
    const el = new Audio(srcFor(file));
    el.preload = 'auto'; el.dataset.file = file; attachFallback(el, file);
    preloadEls.push(el);
  }
  await loadBgmBuffer(file);
}

function stopBufSlot(idx: 0 | 1) {
  const slot = bgmBufSlots[idx];
  if (!slot) return;
  bgmBufSlots[idx] = null;
  try { slot.src.stop(); } catch { /* 已結束 */ }
  try { slot.src.disconnect(); } catch { /* ignore */ }
}

function wrapLoopOffset(sec: number, loopStart: number, loopEnd: number): number {
  const span = loopEnd - loopStart;
  if (span <= 0.1) return loopStart;
  const rel = ((sec - loopStart) % span + span) % span;
  return loopStart + rel;
}

function activePlaybackTime(): number {
  const slot = bgmBufSlots[bgmActive];
  if (slot && audioCtx) {
    const elapsed = Math.max(0, audioCtx.currentTime - slot.startCtxTime);
    return wrapLoopOffset(slot.startOffset + elapsed, slot.loopStart, slot.loopEnd);
  }
  const el = bgmEls[bgmActive];
  return el ? el.currentTime : 0;
}

function isActiveBgmPlaying(): boolean {
  if (bgmBufSlots[bgmActive]) return true;
  const el = bgmEls[bgmActive];
  return !!el && !el.paused;
}

export function unlockAudio() {
  preferredSeFormat = detectPreferredSeFormat();
  const ctx = ensureAudioGraph();
  if (ctx && ctx.state === 'suspended' && !pageHidden) {
    void ctx.resume().catch(() => null);
  }
  if (unlocked) { retryBgm(); return; } // pointerdown 重試：autoplay 被擋時每次點擊再試
  unlocked = true;
  // #26-A7 預載SE+當前章節與戰鬥BGM；Q7 優先預載 iOS 相容 .mp3 並解碼常用 SE 與 BGM Buffer。
  const sePreloadFiles = Object.values(SE_FILE).map((f) => seFileCandidates(f)[0] ?? f);
  const bgmPreloadFiles = [
    resolveChapterBgmFile('map_player', activeChapterId),
    resolveChapterBgmFile('battle_player', activeChapterId),
    BGM_FILE.battle_enemy,
    BGM_FILE.battle_boss,
    BGM_FILE.battle_heal,
    'bgm_battle_rival.mp3',
  ].filter((f): f is string => !!f);
  for (const file of [...new Set([...sePreloadFiles, ...bgmPreloadFiles])]) {
    if (failedFiles.has(file) || preloadEls.some((e) => e.dataset.file === file)) continue;
    const el = new Audio(srcFor(file));
    el.preload = 'auto'; el.dataset.file = file; attachFallback(el, file);
    preloadEls.push(el);
  }
  for (const ogg of ['se_cursor.ogg', 'se_confirm.ogg', 'se_cancel.ogg', 'se_move.ogg', 'se_hit.ogg', 'se_sword.ogg', 'se_lance.ogg', 'se_axe.ogg', 'se_arrow_hit.ogg', 'se_crit.ogg']) {
    void loadSeBuffer(ogg);
  }
  for (const f of new Set(bgmPreloadFiles)) void loadBgmBuffer(f);
  applyGainState();
  if (bgmMode !== 'off' && !pageHidden) startBgm(bgmMode);
}

function makeBgmEl(file: string): HTMLAudioElement {
  const el = new Audio(srcFor(file));
  el.crossOrigin = 'anonymous';
  el.loop = true; // 無縫循環（後備路徑）
  safeSetElVolume(el, 0);
  el.preload = 'auto';
  attachFallback(el, file);
  return el;
}

const mapSavedTime: Record<string, number> = {}; // 地圖曲進度記憶（mode:file -> 秒）

function playBgmViaElement(
  gen: number,
  file: string,
  prevIdx: 0 | 1,
  nextIdx: 0 | 1,
  fadeMs: number,
  seekTo: number,
  targetBase: number,
) {
  if (gen !== bgmGen || pageHidden || bgmMode === 'off') return;
  if (bgmEls.length === 0) bgmEls = [makeBgmEl(file), makeBgmEl(file)];
  stopBufSlot(nextIdx);
  const next = bgmEls[nextIdx];
  const prev = bgmEls[prevIdx];
  if (!next.src.endsWith(srcFor(file))) next.src = srcFor(file);
  attachFallback(next, file);
  next.loop = true;
  next.dataset.wantPlay = '1'; prev.dataset.wantPlay = '';
  next.muted = muted || pageHidden;

  const nextRouted = connectBgmElementToSlot(next, nextIdx);
  const prevRouted = connectBgmElementToSlot(prev, prevIdx);
  const nextGain = bgmSlotGains[nextIdx];
  const prevGain = bgmSlotGains[prevIdx];
  const ctx = audioCtx;
  if (ctx && ctx.state === 'suspended' && !pageHidden) {
    void ctx.resume().catch(() => null);
  }
  applyGainState();

  if (nextRouted && nextGain) {
    safeSetElVolume(next, 1);
    if (ctx) {
      nextGain.gain.cancelScheduledValues(ctx.currentTime);
      nextGain.gain.setValueAtTime(0, ctx.currentTime);
    } else {
      nextGain.gain.value = 0;
    }
  } else {
    safeSetElVolume(next, 0);
  }

  const applySeek = () => {
    if (gen !== bgmGen) return;
    if (seekTo > 0) {
      try { next.currentTime = seekTo; } catch { /* 續播失敗從頭 */ }
    } else {
      try { next.currentTime = 0; } catch { /* ignore */ }
    }
  };
  if (next.readyState >= 1) applySeek();
  else next.addEventListener('loadedmetadata', applySeek, { once: true });

  void next.play().then(audioOk).catch((e) => { if (gen === bgmGen && !isBenignAudioError(e) && !failedFiles.has(file)) audioError(`bgm play ${file}`, e); });
  if (fadeTimer !== null) { clearInterval(fadeTimer); clearTimeout(fadeTimer); fadeTimer = null; }
  const durSec = Math.max(0.016, fadeMs / 1000);
  if (ctx && nextRouted && nextGain) {
    const t = ctx.currentTime;
    nextGain.gain.linearRampToValueAtTime(targetBase, t + durSec);
    if (prev !== next && prevRouted && prevGain) {
      prevGain.gain.cancelScheduledValues(t);
      prevGain.gain.setValueAtTime(prevGain.gain.value, t);
      prevGain.gain.linearRampToValueAtTime(0, t + durSec);
    }
    fadeTimer = window.setTimeout(() => {
      if (gen !== bgmGen) return;
      fadeTimer = null;
      stopBufSlot(prevIdx);
      if (prev !== next) prev.pause();
    }, Math.max(16, fadeMs + 25));
  } else {
    const t0 = performance.now();
    const prevStart = prev.volume;
    fadeTimer = window.setInterval(() => {
      if (gen !== bgmGen) { if (fadeTimer !== null) clearInterval(fadeTimer); fadeTimer = null; return; }
      const k = Math.min(1, (performance.now() - t0) / Math.max(16, fadeMs));
      safeSetElVolume(next, targetBase * bgmVolume * currentDuckRatio * k);
      if (prev !== next) safeSetElVolume(prev, prevStart * (1 - k));
      if (k >= 1) {
        if (fadeTimer !== null) clearInterval(fadeTimer);
        fadeTimer = null;
        stopBufSlot(prevIdx);
        if (prev !== next) prev.pause();
      }
    }, 16);
  }
}

function playBgmFromBuffer(
  gen: number,
  file: string,
  buf: AudioBuffer,
  prevIdx: 0 | 1,
  nextIdx: 0 | 1,
  fadeMs: number,
  seekTo: number,
  targetBase: number,
): boolean {
  const ctx = ensureAudioGraph();
  const nextGain = bgmSlotGains[nextIdx];
  const prevGain = bgmSlotGains[prevIdx];
  if (!ctx || !nextGain || gen !== bgmGen || pageHidden || bgmMode === 'off') return false;
  if (ctx.state === 'suspended') void ctx.resume().catch(() => null);
  try {
    // 確保此 slot 沒有殘留舊的 BufferSource 或 HTMLAudioElement 在播
    stopBufSlot(nextIdx);
    if (bgmEls[nextIdx]) { try { bgmEls[nextIdx].pause(); bgmEls[nextIdx].dataset.wantPlay = ''; } catch { /* ignore */ } }

    const bounds = findSeamlessLoopBounds(buf.getChannelData(0), buf.sampleRate);
    const loopStart = bounds.start;
    const loopEnd = bounds.end > loopStart + 0.5 ? bounds.end : buf.duration;
    const offset = seekTo > 0 ? wrapLoopOffset(seekTo, loopStart, loopEnd) : loopStart;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = loopStart;
    src.loopEnd = loopEnd;
    src.connect(nextGain);

    const t = ctx.currentTime;
    const durSec = Math.max(0.016, fadeMs / 1000);
    nextGain.gain.cancelScheduledValues(t);
    nextGain.gain.setValueAtTime(0, t);
    nextGain.gain.linearRampToValueAtTime(targetBase, t + durSec);

    if (prevGain && prevIdx !== nextIdx) {
      prevGain.gain.cancelScheduledValues(t);
      prevGain.gain.setValueAtTime(prevGain.gain.value, t);
      prevGain.gain.linearRampToValueAtTime(0, t + durSec);
    }

    src.start(0, offset);
    bgmBufSlots[nextIdx] = {
      src,
      file,
      startCtxTime: t,
      startOffset: offset,
      loopStart,
      loopEnd,
    };
    if (fadeTimer !== null) { clearInterval(fadeTimer); clearTimeout(fadeTimer); fadeTimer = null; }
    fadeTimer = window.setTimeout(() => {
      if (gen !== bgmGen) return;
      fadeTimer = null;
      stopBufSlot(prevIdx);
      if (bgmEls[prevIdx]) { try { bgmEls[prevIdx].pause(); } catch { /* ignore */ } }
    }, Math.max(16, fadeMs + 25));
    audioOk();
    return true;
  } catch {
    return false;
  }
}

function startBgm(
  mode: Exclude<BgmMode, 'off'>,
  fadeMs = 450,
  resume = false,
  opts?: { cue?: string; rivalBattle?: boolean },
) {
  const gen = ++bgmGen;
  const file = resolveChapterBgmFile(mode, activeChapterId, opts) ?? BGM_FILE[mode] ?? 'bgm_map.mp3';
  const prevIdx = bgmActive as 0 | 1;
  const nextIdx = (1 - bgmActive) as 0 | 1;
  bgmActive = nextIdx;
  currentTrackFile = file;

  const targetBase = bgmBase();
  const savedKey = `${mode}:${file}`;
  const seekTo = resume ? (mapSavedTime[savedKey] ?? 0) : 0;

  if (pageHidden) return;
  applyGainState();

  const cachedBuf = bgmBufferCache.get(file);
  if (cachedBuf && playBgmFromBuffer(gen, file, cachedBuf, prevIdx, nextIdx, fadeMs, seekTo, targetBase)) {
    return;
  }
  const ctx = ensureAudioGraph();
  if (ctx && typeof fetch !== 'undefined' && typeof ctx.decodeAudioData === 'function') {
    void loadBgmBuffer(file).then((buf) => {
      if (gen !== bgmGen || pageHidden || bgmMode === 'off') return;
      if (buf && playBgmFromBuffer(gen, file, buf, prevIdx, nextIdx, fadeMs, seekTo, targetBase)) return;
      playBgmViaElement(gen, file, prevIdx, nextIdx, fadeMs, seekTo, targetBase);
    });
    return;
  }
  playBgmViaElement(gen, file, prevIdx, nextIdx, fadeMs, seekTo, targetBase);
}

export function retryBgm() {
  if (!unlocked || muted || pageHidden || bgmMode === 'off') return;
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => null);
  }
  if (!isActiveBgmPlaying()) startBgm(bgmMode, 160, true);
}

/** #16 6情境＋章節專屬曲切曲：地圖→戰鬥記進度+硬切<=40ms；戰鬥→地圖續播；橫幅切<=120ms。
 *  #20 fadeMsOverride：我方陣亡回地圖600ms淡出、哀傷曲淡入；並修正 duckHold/allyDeathTimer 殘留靜音。 */
export function playBgm(
  mode: BgmMode,
  fadeMsOverride?: number,
  opts?: { cue?: string; rivalBattle?: boolean },
) {
  const nextFile = resolveChapterBgmFile(mode, activeChapterId, opts) ?? '';
  if (mode === bgmMode && nextFile === currentTrackFile) { retryBgm(); return; }
  const prevMode = bgmMode;
  const prevFile = currentTrackFile;
  const tr = bgmTransition(prevMode, mode);
  if (tr.saveMapProgress && isMapScene(prevMode) && prevFile) {
    mapSavedTime[`${prevMode}:${prevFile}`] = activePlaybackTime();
  }
  // 離開或切換曲目時必清 duckTimer / allyDeathTimer（除非正切入 ally_death）並重置 duck 音量
  if (mode !== 'ally_death' && allyDeathTimer !== null) {
    clearTimeout(allyDeathTimer);
    allyDeathTimer = null;
  }
  if (duckTimer !== null) {
    clearTimeout(duckTimer);
    duckTimer = null;
  }
  duckHeld = false;
  setBgmVol(1, 30);

  bgmMode = mode;
  if (!unlocked) {
    currentTrackFile = nextFile;
    return;
  }
  if (mode === 'off') {
    bgmGen++;
    if (fadeTimer !== null) { clearInterval(fadeTimer); clearTimeout(fadeTimer); fadeTimer = null; }
    currentTrackFile = '';
    stopBufSlot(0);
    stopBufSlot(1);
    for (const el of bgmEls) el.pause();
    return;
  }
  startBgm(mode, fadeMsOverride ?? tr.fadeMs, tr.resumeMapProgress, opts);
}

/** 命中瞬間壓低 BGM 讓打擊穿透（GainNode 平滑 ducking） */
let duckTimer: number | null = null;
let duckHeld = false;
let volRamp: number | null = null;
function setBgmVol(ratio: number, rampMs = 70) {
  currentDuckRatio = clampUnit(ratio);
  const ctx = audioCtx;
  if (ctx && bgmDuckGain) {
    const t = ctx.currentTime;
    try {
      bgmDuckGain.gain.cancelScheduledValues(t);
      bgmDuckGain.gain.setValueAtTime(bgmDuckGain.gain.value, t);
      bgmDuckGain.gain.linearRampToValueAtTime(currentDuckRatio, t + Math.max(0.016, rampMs / 1000));
    } catch {
      bgmDuckGain.gain.value = currentDuckRatio;
    }
    return;
  }
  const el = bgmEls[bgmActive];
  if (!el) return;
  const from = el.volume;
  const to = bgmBase() * bgmVolume * currentDuckRatio;
  const t0 = performance.now();
  if (volRamp !== null) clearInterval(volRamp);
  volRamp = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / rampMs);
    safeSetElVolume(el, from + (to - from) * k);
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

let allyDeathTimer: number | null = null;
/** #20 我方陣亡：當前戰BGM 180ms快速淡至靜音（悲痛留白）→哀傷輓歌淡入。僅player呼叫，敵方只duckHold。 */
export function playAllyDeathBgm() {
  duckHeld = false;
  if (duckTimer !== null) { clearTimeout(duckTimer); duckTimer = null; }
  setBgmVol(0, 180);
  if (allyDeathTimer !== null) clearTimeout(allyDeathTimer);
  allyDeathTimer = window.setTimeout(() => { allyDeathTimer = null; playBgm('ally_death', 600); }, 190);
}
export const isAllyDeathBgm = () => bgmMode === 'ally_death';

const lastPlay = new Map<string, number>();
let castEls: HTMLAudioElement[] = [];
let castSources: AudioBufferSourceNode[] = [];

function playSeViaElement(oggFile: string, vol: number, rate: number, isCast = false): HTMLAudioElement | null {
  const candidates = seFileCandidates(oggFile);
  const tryPlay = (idx: number): HTMLAudioElement | null => {
    const file = candidates[idx];
    if (!file) return null;
    const el = new Audio(srcFor(file));
    safeSetElVolume(el, Math.min(1, vol * seVolume));
    el.playbackRate = rate;
    el.muted = muted || pageHidden;
    el.onerror = () => {
      failedFiles.add(file);
      if (idx + 1 < candidates.length) tryPlay(idx + 1);
    };
    if (isCast) castEls.push(el);
    void el.play().then(audioOk).catch((e) => {
      if (isBenignAudioError(e) || failedFiles.has(file)) return;
      audioError(`se ${oggFile}`, e);
    });
    return el;
  };
  return tryPlay(0);
}

function recordQaSfx(key: string) {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { __SRPG_QA_SFX__?: string[] };
  if (!Array.isArray(w.__SRPG_QA_SFX__)) w.__SRPG_QA_SFX__ = [];
  if (w.__SRPG_QA_SFX__.length >= 100) w.__SRPG_QA_SFX__.shift();
  w.__SRPG_QA_SFX__.push(key);
}

function playSe(name: string, vol = 0.9, rate = 1, isCast = false): HTMLAudioElement | null {
  if (!unlocked || muted || pageHidden || seVolume <= 0) return null;
  const file = SE_FILE[name];
  if (!file) return null;
  const now = performance.now();
  const minGap = name.includes('Tick') ? 24 : 45; // 逐格音允許較密；其餘防疊加破音
  if (now - (lastPlay.get(name) ?? 0) < minGap) return null;
  lastPlay.set(name, now);
  recordQaSfx(name);

  const ctx = ensureAudioGraph();
  const cached = seBufferCache.get(file);
  if (ctx && seMasterGain && cached) {
    if (ctx.state === 'suspended') void ctx.resume().catch(() => null);
    try {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = cached;
      src.playbackRate.value = rate;
      gain.gain.value = clampUnit(vol);
      src.connect(gain);
      gain.connect(seMasterGain);
      if (isCast) castSources.push(src);
      src.start(0);
      return null;
    } catch { /* fallback below */ }
  }
  if (ctx) void loadSeBuffer(file);
  return playSeViaElement(file, vol, rate, isCast);
}

/** #20 詠唱SE（魔王魂炎02 se_magic_fire02 裁0.85s低沉火焰凝聚呼嘯）可即停：命中/MISS瞬間stopMagicCast不殘響。 */
export function stopMagicCast() {
  for (const el of castEls) { try { el.pause(); el.currentTime = 0; } catch { /* 已結束 */ } }
  castEls = [];
  for (const src of castSources) { try { src.stop(); } catch { /* 已結束 */ } }
  castSources = [];
}
function playMagicCast(vol = 0.8) {
  stopMagicCast();
  playSe('magicCast', vol, 1, true);
}

function playSeDelayed(name: string, delayMs: number, vol = 0.9, rate = 1) {
  if (typeof window === 'undefined') return;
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

/** Q7 切頁／鎖屏自動靜音與恢復（visibilitychange / pagehide / pageshow）。 */
export function handleVisibilityChange(hidden: boolean) {
  pageHidden = hidden;
  if (hidden) {
    stopHoofbeat();
    stopMagicCast();
    let hadPlaying = false;
    if (bgmBufSlots[bgmActive] && bgmMode !== 'off' && currentTrackFile) {
      mapSavedTime[`${bgmMode}:${currentTrackFile}`] = activePlaybackTime();
      hadPlaying = true;
    }
    stopBufSlot(0);
    stopBufSlot(1);
    for (const el of bgmEls) {
      if (!el.paused) {
        hadPlaying = true;
        try { el.pause(); } catch { /* ignore */ }
      }
    }
    bgmPausedByVisibility = hadPlaying;
    applyGainState();
    if (audioCtx && audioCtx.state === 'running') {
      void audioCtx.suspend().catch(() => null);
    }
    return;
  }
  applyGainState();
  if (audioCtx && audioCtx.state === 'suspended' && !muted) {
    void audioCtx.resume().catch(() => null);
  }
  if (bgmPausedByVisibility && !muted && unlocked && bgmMode !== 'off') {
    bgmPausedByVisibility = false;
    startBgm(bgmMode, 160, true);
  } else {
    bgmPausedByVisibility = false;
  }
}

export function installVisibilityAudioGuard(): void {
  if (visibilityGuardInstalled || typeof document === 'undefined') return;
  visibilityGuardInstalled = true;
  document.addEventListener('visibilitychange', () => {
    handleVisibilityChange(document.hidden);
  });
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => handleVisibilityChange(true));
    window.addEventListener('pageshow', () => handleVisibilityChange(false));
  }
}

export function getAudioEngineState() {
  return {
    unlocked,
    muted,
    pageHidden,
    bgmVolume,
    seVolume,
    preferredSeFormat,
    hasAudioContext: !!audioCtx,
    hasMasterGainNode: !!masterGain,
    hasBgmGainNode: !!bgmMasterGain,
    hasSeGainNode: !!seMasterGain,
  };
}

export const sfx = {
  cursor: () => playSe('cursor', 0.38),
  confirm: () => playSe('confirm', 0.62),
  cancel: () => playSe('cancel', 0.5),
  move: () => playSe('move', 0.35),
  slash: () => playSe('slash', 0.82),
  whoosh: () => playSe('whoosh', 0.62),
  clash: () => playSe('clash', 0.42),
  impact: (big = false, scale = 1) => { duck(big ? 0.60 : 0.52, 340); playSe('hit', (big ? 0.82 : 0.72) * scale, big ? 0.86 : 0.98); },
  charge: () => playSe('charge', 0.85),
  guard: () => { playSe('guard', 0.88); playSe('clash', 0.28, 1.15); },
  holy: () => { playSe('heal', 0.88); playSe('ding', 0.72, 1.25); },
  hit: () => playSe('hit', 0.78),
  crit: () => playSe('crit', 0.64),
  miss: () => playSe('miss', 0.68),
  magic: () => playSe('magic', 0.78),
  heal: () => playSe('heal', 0.76),
  cutin: () => playSe('cutin', 0.85),
  levelup: () => playSe('levelup', 0.85),
  death: () => playSe('death', 0.80),
  turn: () => playSe('turn', 0.58),
  ding: (i = 0) => playSe('ding', 0.52, 1 + i * 0.06),
  coin: () => playSe('coin', 0.58),
  fanfare: () => playSe('fanfare', 0.86),
  horse: () => playSe('horse', 0.68),
  hoofbeat: (rate = 1) => playSe('hoofbeat', 0.68, rate),
  hooves: (rate = 1) => playSe('hoofbeat', 0.68, rate),
  hoofbeatBurst: (count = 3, intervalMs = 900) => {
    for (let i = 0; i < count; i++) playSeDelayed('hoofbeat', i * intervalMs, 0.68, 1 + ((i % 3) - 1) * 0.03);
  },
  startHoofbeat: (intervalMs = 900) => startHoofbeat(intervalMs),
  stopHoofbeat: () => stopHoofbeat(),
  sword: () => playSe('sword', 0.78),
  lance: () => playSe('lance', 0.78),
  axe: () => playSe('axe', 0.80),
  bowDraw: () => playSe('bowDraw', 0.72),
  bow: () => playSe('bow', 0.76),
  arrowShoot: () => { playSe('bow', 0.76); playSeDelayed('whoosh', 60, 0.28, 1.45); },
  arrowHit: () => playSe('arrowHit', 0.78),
  fire: () => playSe('fire', 0.85),
  chant: () => playMagicCast(0.75), // #20 魔王魂炎02火焰呼嘯<=0.85s
  magicBurst: () => { duck(0.58, 360); playSe('magicBurst', 0.88); },
  hpTick: (up: boolean) => playSe(up ? 'hpTickUp' : 'hpTickDown', 0.36),
  hpTickUp: () => playSe('hpTickUp', 0.36),
  hpTickDown: () => playSe('hpTickDown', 0.36),
  expTick: (i = 0) => playSe('expTick', 0.38, 1 + Math.min(Math.max(i, 0), 12) * 0.04),
  phaseHorn: () => playSe('phaseHorn', 0.68),
  turnHorn: () => playSe('phaseHorn', 0.68),
  phaseDrum: () => playSe('phaseDrum', 0.62),
  phaseChange: (enemy = false) => {
    if (enemy) { playSe('phaseDrum', 0.62); }
    else { playSe('phaseHorn', 0.68); }
  },
  critBoom: () => { duckHold(0.32); playSe('critBoom', 0.78); },
  harpArp: () => { for (let i = 0; i < 5; i++) playSeDelayed('ding', i * 85, 0.46, 1 + i * 0.14); },
  windChime: () => { playSe('heal', 0.58); for (let i = 0; i < 4; i++) playSeDelayed('ding', 120 + i * 130, 0.34, 1.5 + (i % 2) * 0.22); },
  song: () => {
    const ext = EXTERNAL_SE_FILES.song;
    if (ext && typeof Audio !== 'undefined' && !failedFiles.has(ext) && !muted && !pageHidden) {
      try {
        recordQaSfx('song');
        const el = new Audio(srcFor(ext));
        el.volume = Math.min(1, 0.72 * getSeVolume());
        attachFallback(el, ext);
        void el.play().catch(() => { /* fallback below if blocked */ });
        return;
      } catch { /* fallback below */ }
    }
    playSe('heal', 0.58, 1.15);
    for (let i = 0; i < 4; i++) playSeDelayed('ding', i * 75, 0.48, 1.15 + i * 0.16);
  },
  magicCast: () => playMagicCast(0.75),
  stopMagicCast: () => stopMagicCast(),
  elementHit: (element: string) => {
    stopMagicCast();
    duck(0.56, 360);
    if (element === 'fire') playSe('magicFire', 0.85);
    else if (element === 'thunder') playSe('magicThunder', 0.82);
    else if (element === 'dark') playSe('magicDark', 0.82);
    else if (element === 'light') { playSe('ding', 0.75, 1.75); playSeDelayed('ding', 70, 0.55, 1.40); playSeDelayed('heal', 40, 0.48, 1.25); }
    else playSe('magicWind', 0.82);
  },
  swordGlint: () => playSe('ding', 0.38, 1.65),
  heavySlash: () => { duck(0.58, 360); playSe('sword', 0.86, 0.80); playSeDelayed('whoosh', 30, 0.52, 0.9); },
  bowString: () => playSe('bowDraw', 0.46, 1.1),
  arrowRelease: (pierce = false) => { playSe('bow', pierce ? 0.86 : 0.76); playSeDelayed('whoosh', 55, pierce ? 0.42 : 0.28, 1.45); },
  arrowPierce: (pierce = false) => { duck(pierce ? 0.58 : 0.48, 320); playSe('arrowHit', pierce ? 0.84 : 0.76, pierce ? 0.90 : 1.0); if (pierce) playSeDelayed('whoosh', 40, 0.30, 1.15); },
  weapon: (type?: string, magic = false) => {
    if (magic || type === 'fire') playSe('fire', 0.80);
    else if (type === 'lance') playSe('lance', 0.78);
    else if (type === 'hammer') { playSe('axe', 0.82, 0.78); playSeDelayed('hit', 45, 0.76, 0.82); }
    else if (type === 'axe') playSe('axe', 0.80);
    else if (type === 'bow') playSe('bow', 0.76);
    else if (type === 'thunder') playSe('magic', 0.80, 1.22);
    else if (type === 'wind') playSe('whoosh', 0.78, 1.12);
    else playSe('sword', 0.78);
  },
};

/** 過場／事件對話音效 Cue 播放：接受 SE_FILE 鍵名或 se_* snake_case 別名，缺檔靜默略過（song/se_song 自動降級至 sfx.song）。 */
export function playCueSfx(key: string | undefined): boolean {
  if (!key) return false;
  if (key === 'song' || key === 'se_song') {
    sfx.song();
    return true;
  }
  const direct = SE_FILE[key] ? key : undefined;
  const normalized = direct ?? Object.keys(SE_FILE).find((k) => SE_FILE[k] === `${key}.ogg` || `se_${k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)}` === key);
  if (!normalized) return false;
  playSe(normalized, 0.85);
  return true;
}
