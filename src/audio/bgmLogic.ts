// #16 敵方危險背景音樂系統：6 情境 BGM 狀態機純邏輯（可單元測試，不含音檔 base64）。
// 原本機制：mp3 內嵌 base64（src/assets/audio*.ts）+ 雙 HTMLAudioElement 450ms 交叉淡化。
// 新增 map_enemy / battle_enemy / battle_heal 為 Web Audio 多聲部合成（低通+壓縮，禁方波刺耳）；
// 熱替換：把自挑 MP3/OGG 放到 BGM_TRACKS 對應 file 路徑（public/assets/audio/ 下同名檔），
// 引擎啟動時探測檔案存在即改播檔案，不存在自動用合成版，不需改程式。
export type BgmScene =
  | 'map_player' | 'map_enemy'
  | 'battle_player' | 'battle_enemy' | 'battle_boss' | 'battle_heal';
export type BgmMode = BgmScene | 'title' | 'prep' | 'victory' | 'off';

export const BGM_SCENES: BgmScene[] = [
  'map_player', 'map_enemy', 'battle_player', 'battle_enemy', 'battle_boss', 'battle_heal',
];

/** 熱替換槽：file 為外部音檔路徑（相對站台根目錄）；synth 為無檔案時的合成曲 id。 */
export const BGM_TRACKS: Record<BgmScene, { file: string; synth?: string; label: string }> = {
  map_player: { file: 'assets/audio/bgm_map.mp3', label: '我方地圖（明朗冒險）' },
  map_enemy: { file: 'assets/audio/bgm_map_enemy.mp3', synth: 'map_enemy', label: '敵方地圖（暗黑行軍）' },
  battle_player: { file: 'assets/audio/bgm_battle.mp3', label: '我方戰鬥（熱血昂揚）' },
  battle_enemy: { file: 'assets/audio/bgm_battle_enemy.mp3', synth: 'battle_enemy', label: '敵方襲擊（高壓危機）' },
  battle_boss: { file: 'assets/audio/bgm_boss.mp3', label: 'Boss 戰（威壓）' },
  battle_heal: { file: 'assets/audio/bgm_battle_heal.mp3', synth: 'battle_heal', label: '治療（柔和短樂段）' },
};

/** 合成曲規格：多聲部管弦音色（三角/正弦疊加+低通+動態壓縮），嚴禁方波嗶嗶/破音。 */
export const SYNTH_BGM = {
  map_enemy: { bpm: 96, mode: 'D minor', desc: '低音銅管長音+定音鼓1/3拍+低弦顫音' },
  battle_enemy: { bpm: 150, mode: 'D phrygian/harmonic minor', desc: '斷奏弦樂刺音+16分低音ostinato+切分定音鼓/軍鼓' },
  battle_heal: { bpm: 72, mode: 'C major7', desc: '柔和pad+豎琴式琶音，無戰鼓底噪' },
} as const;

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
    // 任一時刻只播一首：切換必先停舊聲源（檔案 pause / 合成 scheduler stop）
    stopPrevious: from !== to && from !== 'off',
  };
}
