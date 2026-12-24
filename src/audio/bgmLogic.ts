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

export function resolveMapBgm(phase: 'player' | 'enemy'): BgmScene {
  return phase === 'enemy' ? 'map_enemy' : 'map_player';
}
/** 進戰鬥判定優先序：治療 > Boss（任一方）> 敵方主動攻擊=危機曲 > 我方主動攻擊。 */
export function resolveBattleBgm(opts: {
  heal?: boolean; attackerIsBoss?: boolean; defenderIsBoss?: boolean;
  attackerFaction: 'player' | 'enemy';
}): BgmScene {
  if (opts.heal) return 'battle_heal';
  if (opts.attackerIsBoss || opts.defenderIsBoss) return 'battle_boss';
  return opts.attackerFaction === 'enemy' ? 'battle_enemy' : 'battle_player';
}
export const isMapScene = (m: BgmMode): m is 'map_player' | 'map_enemy' =>
  m === 'map_player' || m === 'map_enemy';
export const isBattleScene = (m: BgmMode): boolean => m.startsWith('battle_');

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
