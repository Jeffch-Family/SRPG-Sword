// 真實音檔音訊系統（#26-B 外部化）：runtime 一律讀外部 assets/audio/*，
// build 時 scripts/extract-assets.mjs 由 base64 文字源（src/assets/audio*.ts）解碼產生，
// 禁止 import base64 源（會回流 bundle）。缺檔降級：靜默不中斷、不跳 toast。
import { BGM_TRACKS, bgmTransition, isMapScene, resolveCueBgm, EXPANDED_BGM_FALLBACK, type BgmMode, type BgmScene } from './bgmLogic';
export type { BgmMode, BgmScene } from './bgmLogic';
export { BGM_TRACKS, EXPANDED_BGM_FALLBACK, resolveBattleBgm, resolveMapBgm, resolveCueBgm } from './bgmLogic';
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

let unlocked = false;
let muted = false;
export const isMuted = () => muted;
export const isAudioUnlocked = () => unlocked;
export function setMuted(m: boolean) {
  muted = m;
  for (const el of bgmEls) el.muted = m;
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
const preloadEls: HTMLAudioElement[] = []; // #26-A7 預載元素保留引用防GC
let bgmActive = 0;
let fadeTimer: number | null = null;
// PS1 管弦戰棋混音層次：BGM 退後讓 SE 打擊穿透；戰鬥/Boss 再壓低，標題/地圖稍抬。
const BGM_VOL: Record<string, number> = {
  title: 0.50, prep: 0.42, victory: 0.46,
  map_player: 0.48, map_enemy: 0.46, battle_player: 0.40, battle_enemy: 0.42, battle_boss: 0.44, battle_heal: 0.36, ally_death: 0.46,
};
const bgmBase = () => BGM_VOL[bgmMode] ?? 0.45;
export const currentBgmMode = () => bgmMode;

export function audioSrcFor(file: string): string {
  return `assets/audio/${file}`; // #26-B 外部音檔（build 解碼產生）
}
function srcFor(file: string): string { return audioSrcFor(file); }
function attachFallback(el: HTMLAudioElement, file: string) {
  el.onerror = () => { failedFiles.add(file); try { el.pause(); } catch { /* 缺檔靜默降級 */ } };
}

export function unlockAudio() {
  if (unlocked) { retryBgm(); return; } // pointerdown 重試：autoplay 被擋時每次點擊再試
  unlocked = true;
  // #26-A7 預載SE+戰鬥BGM並保留元素引用（舊版元素未保留被GC、preload等於沒做，
  // 首戰切曲才下載/解碼mp3與進場動畫搶主線程）；缺檔靜默降級。
  for (const file of [...Object.values(SE_FILE), BGM_FILE.battle_player, BGM_FILE.battle_enemy, BGM_FILE.battle_boss, BGM_FILE.battle_heal]) {
    if (failedFiles.has(file) || preloadEls.some((e) => e.dataset.file === file)) continue;
    const el = new Audio(srcFor(file));
    el.preload = 'auto'; el.dataset.file = file; attachFallback(el, file);
    preloadEls.push(el);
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

const mapSavedTime: Record<string, number> = {}; // 地圖曲進度記憶（檔案版 currentTime）

function startBgm(mode: Exclude<BgmMode, 'off'>, fadeMs = 450, resume = false) {
  const track = (BGM_TRACKS as Record<string, { file: string }>)[mode];
  const file = BGM_FILE[mode] ?? track?.file.split('/').pop() ?? 'bgm_map.mp3';
  if (bgmEls.length === 0) bgmEls = [makeBgmEl(file), makeBgmEl(file)];
  const next = bgmEls[1 - bgmActive];
  const prev = bgmEls[bgmActive];
  next.src = srcFor(file); // #26-B 外部真實音檔
  attachFallback(next, file);
  next.loop = true;
  next.volume = 0;
  next.dataset.wantPlay = '1'; prev.dataset.wantPlay = '';
  next.muted = muted;
  const seekTo = resume ? (mapSavedTime[mode] ?? 0) : 0;
  if (seekTo > 0) next.addEventListener('loadedmetadata', () => { try { next.currentTime = seekTo; } catch { /* 續播失敗從頭 */ } }, { once: true });
  void next.play().then(audioOk).catch((e) => { if (!isBenignAudioError(e) && !failedFiles.has(file)) audioError(`bgm play ${file}`, e); });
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
  const el = bgmEls[bgmActive];
  if (!el || el.paused) startBgm(bgmMode);
}
/** #16 6情境切曲：地圖→戰鬥記進度+硬切<=40ms；戰鬥→地圖續播；橫幅切<=120ms。
 *  #20 fadeMsOverride：我方陣亡回地圖600ms淡出、哀傷曲淡入。 */
export function playBgm(mode: BgmMode, fadeMsOverride?: number) {
  if (mode === bgmMode) { retryBgm(); return; }
  const tr = bgmTransition(bgmMode, mode);
  if (tr.saveMapProgress && isMapScene(bgmMode)) {
    const el = bgmEls[bgmActive];
    if (el) mapSavedTime[bgmMode] = el.currentTime;
  }
  bgmMode = mode;
  if (!unlocked) return;
  if (mode === 'off') {
    for (const el of bgmEls) el.pause();
    return;
  }
  startBgm(mode, fadeMsOverride ?? tr.fadeMs, tr.resumeMapProgress);
}

/** 命中瞬間壓低 BGM 讓打擊穿透（真實音檔版 ducking） */
let duckTimer: number | null = null;
let duckHeld = false;
let volRamp: number | null = null;
function setBgmVol(ratio: number, rampMs = 70) {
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
function playSe(name: string, vol = 0.9, rate = 1): HTMLAudioElement | null {
  if (!unlocked || muted) return null;
  const file = SE_FILE[name];
  if (!file) return null;
  const now = performance.now();
  const minGap = name.includes('Tick') ? 24 : 45; // 逐格音允許較密；其餘防疊加破音
  if (now - (lastPlay.get(name) ?? 0) < minGap) return null;
  lastPlay.set(name, now);
  const el = new Audio(srcFor(file));
  el.volume = Math.min(1, vol);
  el.playbackRate = rate;
  attachFallback(el, file);
  el.muted = muted;
  void el.play().then(audioOk).catch((e) => {
    if (isBenignAudioError(e) || failedFiles.has(file)) return; // 缺檔靜默降級，不誤報
    audioError(`se ${name}`, e);
  });
  return el;
}
/** #20 詠唱SE（魔王魂炎02 se_magic_fire02 裁0.85s低沉火焰凝聚呼嘯，取代滑稽マジカル01卡通彈跳音）
 *  可即停：命中/MISS瞬間stopMagicCast不殘響。 */
let castEls: HTMLAudioElement[] = [];
export function stopMagicCast() {
  for (const el of castEls) { try { el.pause(); el.currentTime = 0; } catch { /* 已結束 */ } }
  castEls = [];
}
function playMagicCast(vol = 0.8) {
  stopMagicCast();
  const el = playSe('magicCast', vol);
  if (el) castEls.push(el);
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
  chant: () => playMagicCast(0.8), // #20 魔王魂炎02火焰呼嘯<=0.85s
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
  // #18 補師：豎琴上行琶音（ding階梯音高）＋神聖風鈴共鳴，無戰場鼓底噪
  harpArp: () => { for (let i = 0; i < 5; i++) playSeDelayed('ding', i * 85, 0.5, 1 + i * 0.14); },
  windChime: () => { playSe('heal', 0.62); for (let i = 0; i < 4; i++) playSeDelayed('ding', 120 + i * 130, 0.36, 1.5 + (i % 2) * 0.22); },
  // W3-02 歌姬再動音效：未有專屬 se_song 實檔前以真實魔王魂／効果音ラボ音檔（ding/heal）安全分層降級，禁 Web Audio 合成
  song: () => {
    playSe('heal', 0.58, 1.15);
    for (let i = 0; i < 4; i++) playSeDelayed('ding', i * 75, 0.48, 1.15 + i * 0.16);
  },
  // #20 法師：魔王魂真實SE（起手炎02火焰呼嘯/命中炎01/雷01/闇01/風01），刪卡通彈跳與合成掃頻
  magicCast: () => playMagicCast(0.8),
  stopMagicCast: () => stopMagicCast(),
  elementHit: (element: string) => {
    stopMagicCast(); // 命中瞬間停詠唱不殘響
    duck(0.62, 400);
    if (element === 'fire') playSe('magicFire', 0.95);
    else if (element === 'thunder') playSe('magicThunder', 0.95);
    else if (element === 'dark') playSe('magicDark', 0.92);
    else if (element === 'light') { playSe('ding', 0.85, 1.9); playSeDelayed('ding', 70, 0.6, 1.45); playSeDelayed('heal', 40, 0.5, 1.25); } // #22聖鐘震爆（真實SE分層，非合成）
    else playSe('magicWind', 0.9);
  },
  // #18 劍士/弓手層次音
  swordGlint: () => playSe('ding', 0.42, 1.85),
  heavySlash: () => { duck(0.66, 400); playSe('sword', 1, 0.78); playSeDelayed('whoosh', 30, 0.6, 0.9); },
  bowString: () => playSe('bowDraw', 0.5, 1.12),
  arrowRelease: (pierce = false) => { playSe('bow', pierce ? 1 : 0.92); playSeDelayed('whoosh', 55, pierce ? 0.5 : 0.32, 1.55); },
  arrowPierce: (pierce = false) => { duck(pierce ? 0.68 : 0.6, 400); playSe('arrowHit', pierce ? 1 : 0.9, pierce ? 0.85 : 1); if (pierce) playSeDelayed('whoosh', 40, 0.45, 1.2); },

  weapon: (type?: string, magic = false) => {
    if (magic || type === 'fire') playSe('fire', 0.95);
    else if (type === 'lance') playSe('lance', 0.95);
    else if (type === 'hammer') { playSe('axe', 1.0, 0.78); playSeDelayed('hit', 45, 0.92, 0.8); }
    else if (type === 'axe') playSe('axe', 0.98);
    else if (type === 'bow') playSe('bow', 0.92);
    else if (type === 'thunder') playSe('magic', 0.95, 1.25);
    else if (type === 'wind') playSe('whoosh', 0.9, 1.15);
    else playSe('sword', 0.95);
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
