// #17 敵方危險背景音樂系統：6 情境 BGM 狀態機純邏輯（可單元測試，不含音檔 base64）。
// 全部真實魔王魂管弦音檔：mp3 內嵌 base64（src/assets/audio*.ts）+ 雙 HTMLAudioElement 交叉淡化。
// #16 Web Audio 合成 BGM 已刪除（總監判定難聽），嚴禁退回合成。
export type BgmScene =
  | 'map_player' | 'map_enemy'
  | 'battle_player' | 'battle_enemy' | 'battle_boss' | 'battle_heal';
export type BgmMode = BgmScene | 'title' | 'prep' | 'victory' | 'ally_death' | 'off'; // #20 ally_death=我方陣亡哀傷輓歌（非6情境）

export const BGM_SCENES: BgmScene[] = [
  'map_player', 'map_enemy', 'battle_player', 'battle_enemy', 'battle_boss', 'battle_heal',
];

/** 真實音檔路徑（相對站台根目錄）；線上以 base64 內嵌版播放（snapshot 不含 public 二進位）。 */
export const BGM_TRACKS: Record<BgmScene, { file: string; label: string; source: string }> = {
  map_player: { file: 'assets/audio/bgm_map.mp3', label: '我方地圖（明朗冒險）', source: '魔王魂 ファンタジー13「新たな大地」' },
  map_enemy: { file: 'assets/audio/bgm_map_enemy.mp3', label: '敵方地圖（暗黑行軍）', source: '魔王魂 オーケストラ10「エデンの園」' },
  battle_player: { file: 'assets/audio/bgm_battle.mp3', label: '我方戰鬥（熱血昂揚）', source: '魔王魂 オーケストラ24「crisis」' },
  battle_enemy: { file: 'assets/audio/bgm_battle_enemy.mp3', label: '敵方襲擊（高壓危機）', source: '魔王魂 オーケストラ21「新たな危険」' },
  battle_boss: { file: 'assets/audio/bgm_boss.mp3', label: 'Boss 戰（威壓）', source: '魔王魂 オーケストラ11「魔王の魂」' },
  battle_heal: { file: 'assets/audio/bgm_battle_heal.mp3', label: '治療（柔和管弦）', source: '魔王魂 オーケストラ15「他が為に」' },
};

/** #20 我方陣亡哀傷曲（魔王魂ピアノ22「悲しみのモノクロ」）；敵方陣亡不播、只duck。 */
export const ALLY_DEATH_TRACK = { file: 'assets/audio/bgm_ally_death.mp3', label: '我方陣亡（哀傷輓歌）', source: '魔王魂 ピアノ22「悲しみのモノクロ」' };
export const BANNER_CUT_MS = 100; // 回合橫幅瞬間切曲 <=120ms
export const BATTLE_CUT_MS = 30; // 進戰鬥硬切 <=40ms

export function resolveMapBgm(phase: 'player' | 'ally_npc' | 'enemy' | 'enemy2'): BgmScene {
  return phase === 'enemy' || phase === 'enemy2' ? 'map_enemy' : 'map_player';
}
/** 進戰鬥判定優先序：治療 > Boss（任一方）> 敵方主動攻擊=危機曲 > 我方主動攻擊。 */
export function resolveBattleBgm(opts: {
  heal?: boolean; attackerIsBoss?: boolean; defenderIsBoss?: boolean;
  attackerFaction: 'player' | 'ally_npc' | 'enemy' | 'enemy2';
}): BgmScene {
  if (opts.heal) return 'battle_heal';
  if (opts.attackerIsBoss || opts.defenderIsBoss) return 'battle_boss';
  return opts.attackerFaction === 'enemy' || opts.attackerFaction === 'enemy2' ? 'battle_enemy' : 'battle_player';
}
export const isMapScene = (m: BgmMode): m is 'map_player' | 'map_enemy' =>
  m === 'map_player' || m === 'map_enemy';
export const isBattleScene = (m: BgmMode): boolean => m.startsWith('battle_');

/** 現行已實裝之 10 首真實 BGM 情境鍵（不含 off）。 */
export const IMPLEMENTED_BGM_KEYS: ReadonlySet<string> = new Set([
  'title', 'prep', 'victory',
  'map_player', 'map_enemy', 'battle_player', 'battle_enemy', 'battle_boss', 'battle_heal', 'ally_death',
]);

/** 全 15 章擴充 BGM 鍵 → 現行最貼近氣氛之後備曲（未下載新檔前安全降級，避免焦土／黑幕播明朗曲）。 */
export const EXPANDED_BGM_FALLBACK: Record<string, BgmMode> = {
  story_school: 'battle_heal',
  story_dark: 'map_enemy',
  map_urgent: 'map_enemy',
  map_underground: 'map_enemy',
  map_night: 'map_enemy',
  map_act2: 'map_player',
  map_act3: 'map_enemy',
  map_finale: 'map_enemy',
  map_prison: 'map_enemy',
  bgm_ch06_prison: 'map_enemy',
  battle_rival: 'battle_boss',
  battle_zero: 'battle_boss',
  battle_seraphim: 'battle_boss',
  ending_a: 'victory',
  ending_b: 'ally_death',
  ending_c: 'victory',
};

/** 解析對話行或章節指定之 BGM cue：已入庫直接播放，尚未入庫之擴充鍵自動降級至同氣氛現有曲目。 */
export function resolveCueBgm(
  cue: string | undefined,
  availableKeys: ReadonlySet<string> = IMPLEMENTED_BGM_KEYS,
): BgmMode | null {
  if (!cue || cue === 'off') return cue === 'off' ? 'off' : null;
  if (availableKeys.has(cue)) return cue as BgmMode;
  return EXPANDED_BGM_FALLBACK[cue] ?? null;
}

/** 切曲規則：地圖→戰鬥記住地圖進度並硬切；戰鬥→地圖從暫停處續播；地圖回合切換橫幅瞬間切。 */
export function bgmTransition(from: BgmMode, to: BgmMode) {
  return {
    saveMapProgress: isMapScene(from) && isBattleScene(to),
    resumeMapProgress: isBattleScene(from) && isMapScene(to),
    fadeMs: isBattleScene(to) ? BATTLE_CUT_MS
      : isMapScene(from) && isMapScene(to) ? BANNER_CUT_MS
      : 450,
    // 任一時刻只播一首：切換必先停舊聲源（檔案 pause）
    stopPrevious: from !== to && from !== 'off',
  };
}

/** 四大宿敵角色 ID（交戰優先切換 bgm_battle_rival.mp3）。 */
export const RIVAL_CHAR_IDS: ReadonlySet<string> = new Set(['tsukasa', 'saku', 'valhart', 'aurelia']);

/** 預設情境鍵 → 外部 MP3 檔名。 */
const DEFAULT_BGM_FILE: Record<string, string> = {
  title: 'bgm_title.mp3',
  prep: 'bgm_prep.mp3',
  victory: 'bgm_victory.mp3',
  map_player: 'bgm_map.mp3',
  map_enemy: 'bgm_map_enemy.mp3',
  battle_player: 'bgm_battle.mp3',
  battle_enemy: 'bgm_battle_enemy.mp3',
  battle_boss: 'bgm_boss.mp3',
  battle_heal: 'bgm_battle_heal.mp3',
  ally_death: 'bgm_ally_death.mp3',
};

/** 對話／過場擴充 Cue → 已入庫真實魔王魂 MP3 檔名。 */
export const CUE_BGM_FILE: Record<string, string> = {
  map_urgent: 'bgm_map_urgent.mp3',
  map_underground: 'bgm_map_underground.mp3',
  map_night: 'bgm_map_night.mp3',
  map_act2: 'bgm_map_act2.mp3',
  map_prison: 'bgm_ch06_prison.mp3',
  bgm_ch06_prison: 'bgm_ch06_prison.mp3',
  battle_rival: 'bgm_battle_rival.mp3',
};

/** Ch.01–Ch.06 我方地圖專屬 BGM 檔名（告別全篇同曲）。 */
export const CHAPTER_MAP_BGM_FILE: Record<string, string> = {
  chapter01: 'bgm_map.mp3',
  chapter02: 'bgm_map_urgent.mp3',
  chapter03: 'bgm_map_underground.mp3',
  chapter04: 'bgm_map_night.mp3',
  chapter05: 'bgm_map_act2.mp3',
  chapter06: 'bgm_ch06_prison.mp3',
  chapter07: 'bgm_map_act2.mp3',
  chapter08: 'bgm_map_act2.mp3',
};

/** Ch.01–Ch.08 我方一般戰鬥專屬 BGM 檔名（配合章節氣氛遞進）。 */
export const CHAPTER_BATTLE_BGM_FILE: Record<string, string> = {
  chapter01: 'bgm_battle.mp3',
  chapter02: 'bgm_battle_enemy.mp3',
  chapter03: 'bgm_battle_rival.mp3',
  chapter04: 'bgm_battle_rival.mp3',
  chapter05: 'bgm_battle.mp3',
  chapter06: 'bgm_battle_enemy.mp3',
  chapter07: 'bgm_battle.mp3',
  chapter08: 'bgm_battle.mp3',
};

/**
 * 解析實際要播放的外部 MP3 檔名（純函式可單元測試）：
 * 1) `off` 回傳 null；
 * 2) 明確指定已實裝擴充 Cue（`map_urgent`/`map_underground`/`map_night`/`map_act2`/`map_prison`/`battle_rival`）優先；
 * 3) 宿敵交戰（`opts.rivalBattle`）於戰鬥情境優先播放 `bgm_battle_rival.mp3`；
 * 4) `map_player`／`battle_player` 依 `chapterId` 分派專屬章節曲；
 * 5) 其餘回退 `DEFAULT_BGM_FILE`。
 */
export function resolveChapterBgmFile(
  mode: BgmMode,
  chapterId?: string,
  opts?: { cue?: string; rivalBattle?: boolean },
): string | null {
  if (mode === 'off') return null;
  if (opts?.cue && CUE_BGM_FILE[opts.cue]) return CUE_BGM_FILE[opts.cue];
  if (opts?.rivalBattle && (mode === 'battle_player' || mode === 'battle_enemy' || mode === 'battle_boss')) {
    return 'bgm_battle_rival.mp3';
  }
  const ch = chapterId ?? '';
  if (mode === 'map_player' && CHAPTER_MAP_BGM_FILE[ch]) return CHAPTER_MAP_BGM_FILE[ch];
  if (mode === 'battle_player' && CHAPTER_BATTLE_BGM_FILE[ch]) return CHAPTER_BATTLE_BGM_FILE[ch];
  return DEFAULT_BGM_FILE[mode] ?? BGM_TRACKS[mode as BgmScene]?.file.split('/').pop() ?? 'bgm_map.mp3';
}

/**
 * 偵測 Web Audio AudioBufferSourceNode 無縫循環起迄點（秒）：
 * 略過 MP3 編碼器首尾靜音 padding（首 <= 0.16s、尾 <= 0.08s，門檻 0.004），
 * 並吸附至最近的過零點（zero-crossing）以避免循環接縫產生爆音／頓卡。
 */
export function findSeamlessLoopBounds(
  samples: ArrayLike<number>,
  sampleRate: number,
  threshold = 0.004,
): { start: number; end: number } {
  const len = samples.length;
  if (!len || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return { start: 0, end: 0 };
  }
  const maxHead = Math.min(len - 1, Math.floor(sampleRate * 0.16));
  const minTail = Math.max(0, len - Math.floor(sampleRate * 0.08));
  let startIdx = 0;
  for (let i = 0; i < maxHead; i++) {
    if (Math.abs(samples[i]) >= threshold) {
      startIdx = i;
      break;
    }
  }
  let endIdx = len;
  for (let i = len - 1; i > Math.max(startIdx + 1, minTail); i--) {
    if (Math.abs(samples[i]) >= threshold) {
      endIdx = i + 1;
      break;
    }
  }
  const snapZero = (idx: number, lo: number, hi: number): number => {
    const win = Math.min(Math.floor(sampleRate * 0.005), 256);
    const a = Math.max(lo, idx - win);
    const b = Math.min(hi, idx + win);
    let best = idx;
    let bestDist = Infinity;
    for (let i = Math.max(a + 1, 1); i <= b; i++) {
      if ((samples[i - 1] <= 0 && samples[i] >= 0) || (samples[i - 1] >= 0 && samples[i] <= 0)) {
        const d = Math.abs(i - idx);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
    }
    return best;
  };
  startIdx = snapZero(startIdx, 0, Math.min(len - 1, startIdx + 256));
  endIdx = snapZero(endIdx, Math.max(startIdx + 1, endIdx - 256), len - 1);
  if (endIdx <= startIdx) return { start: 0, end: len / sampleRate };
  return { start: startIdx / sampleRate, end: endIdx / sampleRate };
}
