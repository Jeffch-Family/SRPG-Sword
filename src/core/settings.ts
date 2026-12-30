import type { StorageLike } from './save';

export const SETTINGS_STORAGE_KEY = 'srpg-user-settings';

export interface UserSettings {
  bgmVolume: number;    // 0–100 integer
  seVolume: number;     // 0–100 integer
  muted: boolean;
  battleAnim: boolean;
  warAmbience: boolean;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  bgmVolume: 100,
  seVolume: 100,
  muted: false,
  battleAnim: true,
  warAmbience: true,
};

export function clampVolumePercent(v: unknown, fallback = 100): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

/** 讀取使用者偏好設定（若尚未建立新鍵，自動自舊鍵 srpg-muted / srpg-battle-anim 無痛遷移）。 */
export function loadUserSettings(storage: Pick<StorageLike, 'getItem'>): UserSettings {
  const legacyMuted = storage.getItem('srpg-muted') === 'on';
  const legacyAnim = storage.getItem('srpg-battle-anim') !== 'off';
  const raw = storage.getItem(SETTINGS_STORAGE_KEY);
  if (!raw) {
    return {
      ...DEFAULT_USER_SETTINGS,
      muted: legacyMuted,
      battleAnim: legacyAnim,
    };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      bgmVolume: clampVolumePercent(parsed.bgmVolume, 100),
      seVolume: clampVolumePercent(parsed.seVolume, 100),
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : legacyMuted,
      battleAnim: typeof parsed.battleAnim === 'boolean' ? parsed.battleAnim : legacyAnim,
      warAmbience: typeof parsed.warAmbience === 'boolean' ? parsed.warAmbience : true,
    };
  } catch {
    return {
      ...DEFAULT_USER_SETTINGS,
      muted: legacyMuted,
      battleAnim: legacyAnim,
    };
  }
}

/** 儲存偏好設定並同步舊鍵，維持既有模組與重開相容性。 */
export function saveUserSettings(storage: Pick<StorageLike, 'setItem'>, settings: UserSettings): UserSettings {
  const clean: UserSettings = {
    bgmVolume: clampVolumePercent(settings.bgmVolume, 100),
    seVolume: clampVolumePercent(settings.seVolume, 100),
    muted: Boolean(settings.muted),
    battleAnim: Boolean(settings.battleAnim),
    warAmbience: Boolean(settings.warAmbience),
  };
  storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clean));
  storage.setItem('srpg-muted', clean.muted ? 'on' : 'off');
  storage.setItem('srpg-battle-anim', clean.battleAnim ? 'on' : 'off');
  return clean;
}

/** 製作名單與授權標示資料（對齊 public/assets/audio/LICENSES_AUDIO.md 與 docs/UI_STYLE_GUIDE.md §6.2）。 */
export const CREDITS_DATA = {
  title: '異界流放戰記（SRPG-Sword）',
  audioCreditLine: '音楽：魔王魂（森田交一）／効果音：魔王魂・効果音ラボ',
  bgmTracks: [
    { key: 'title', file: 'bgm_title.mp3', label: '標題畫面', credit: '魔王魂 オーケストラ06「大聖堂」' },
    { key: 'prep', file: 'bgm_prep.mp3', label: '軍議整備', credit: '魔王魂 オーケストラ25「神々の試練」' },
    { key: 'map_player', file: 'bgm_map.mp3', label: '我方地圖', credit: '魔王魂 ファンタジー13「新たな大地」' },
    { key: 'map_enemy', file: 'bgm_map_enemy.mp3', label: '敵方地圖', credit: '魔王魂 オーケストラ10「エデンの園」' },
    { key: 'battle_player', file: 'bgm_battle.mp3', label: '我方戰鬥', credit: '魔王魂 オーケストラ24「crisis」' },
    { key: 'battle_enemy', file: 'bgm_battle_enemy.mp3', label: '敵方危機戰', credit: '魔王魂 オーケストラ21「新たな危険」' },
    { key: 'battle_boss', file: 'bgm_boss.mp3', label: 'Boss 戰', credit: '魔王魂 オーケストラ11「魔王の魂」' },
    { key: 'battle_heal', file: 'bgm_battle_heal.mp3', label: '治療演出', credit: '魔王魂 オーケストラ15「他が為に」' },
    { key: 'victory', file: 'bgm_victory.mp3', label: '過關勝利', credit: '魔王魂 ファンタジー06「新世界へ」' },
    { key: 'ally_death', file: 'bgm_ally_death.mp3', label: '我方陣亡輓歌', credit: '魔王魂 ピアノ22「悲しみのモノクロ」' },
    { key: 'map_urgent', file: 'bgm_map_urgent.mp3', label: 'Ch.02 焦土地圖', credit: '魔王魂 オーケストラ18「堕とされた楽園」' },
    { key: 'map_underground', file: 'bgm_map_underground.mp3', label: 'Ch.03 血色礦坑地圖', credit: '魔王魂 オーケストラ19「End of war」' },
    { key: 'map_night', file: 'bgm_map_night.mp3', label: 'Ch.04 夜戰守城地圖', credit: '魔王魂 オーケストラ22「天使が招いた輪廻」' },
    { key: 'map_act2', file: 'bgm_map_act2.mp3', label: 'Ch.05 第二幕行軍地圖', credit: '魔王魂 オーケストラ20「裸足の勇者」' },
    { key: 'map_prison', file: 'bgm_ch06_prison.mp3', label: 'Ch.06 結晶監牢地圖', credit: '魔王魂 ファンタジー09「闇に眠る場所」' },
    { key: 'battle_rival', file: 'bgm_battle_rival.mp3', label: '宿敵與進階戰鬥', credit: '魔王魂 ファンタジー15「駆け抜ける戦場の嵐」' },
  ] as const,
  seSummary: '全 43 個音效（SE）來源為魔王魂（https://maou.audio/）與効果音ラボ（https://soundeffect-lab.info/），已批次轉碼為跨平台 MP3（128kbps / 44.1kHz）支援 iOS Safari 與行動端瀏覽器；僅嵌入遊戲內播放，嚴禁單獨再配布或供 AI 訓練。',
  techCredits: [
    '字型：Noto Serif TC / Noto Sans TC / Cinzel（SIL Open Font License 1.1）',
    '圖形引擎：PixiJS v8（MIT License）',
    '建置與測試工具：Vite 6（MIT License）、TypeScript 5.7（Apache-2.0）、Vitest（MIT License）',
  ] as const,
} as const;

export function settingsModalHtml(
  settings: UserSettings,
  info?: { formatLabel?: string; gainNodeActive?: boolean },
): string {
  const fmt = info?.formatLabel ?? 'MP3 (iOS 相容)';
  const engine = info?.gainNodeActive ? 'Web Audio GainNode（硬體控音）' : '自動降級（將於首次點擊啟用 GainNode）';
  return `<div class="ux-panel settings-panel">
    <div class="roster-head">
      <h3>⚙ 音量與演出設定</h3>
      <button type="button" class="ux-btn" id="settings-close" aria-label="關閉設定">關閉</button>
    </div>
    <div class="settings-list">
      <div class="settings-row">
        <label for="set-bgm-vol">BGM 音樂音量</label>
        <div class="settings-slider-wrap">
          <input id="set-bgm-vol" class="settings-slider" type="range" min="0" max="100" step="5" value="${settings.bgmVolume}" aria-label="BGM 音樂音量">
          <b id="set-bgm-val">${settings.bgmVolume}%</b>
        </div>
      </div>
      <div class="settings-row">
        <label for="set-se-vol">SE 音效音量</label>
        <div class="settings-slider-wrap">
          <input id="set-se-vol" class="settings-slider" type="range" min="0" max="100" step="5" value="${settings.seVolume}" aria-label="SE 音效音量">
          <b id="set-se-val">${settings.seVolume}%</b>
        </div>
      </div>
      <div class="settings-row">
        <span>一鍵靜音</span>
        <button type="button" class="ux-btn ${settings.muted ? 'primary' : ''}" id="set-mute-toggle">${settings.muted ? '已靜音（點擊恢復）' : '開啟中（點擊靜音）'}</button>
      </div>
      <div class="settings-row">
        <span>戰鬥動畫</span>
        <button type="button" class="ux-btn ${settings.battleAnim ? 'primary' : ''}" id="set-anim-toggle">${settings.battleAnim ? '開（完整演出）' : '關（地圖簡易結算）'}</button>
      </div>
      <div class="settings-row">
        <span>戰場環境底噪</span>
        <button type="button" class="ux-btn ${settings.warAmbience ? 'primary' : ''}" id="set-ambience-toggle">${settings.warAmbience ? '開' : '關'}</button>
      </div>
    </div>
    <div class="settings-meta">
      <div>音訊核心：${engine}</div>
      <div>SE 格式：${fmt}｜切頁／背景自動靜音</div>
    </div>
  </div>`;
}

export function creditsModalHtml(): string {
  const tracks = CREDITS_DATA.bgmTracks.map((t) =>
    `<li><span class="cr-label">${t.label}</span><span class="cr-credit">${t.credit}</span></li>`,
  ).join('');
  const tech = CREDITS_DATA.techCredits.map((line) => `<li>${line}</li>`).join('');
  return `<div class="ux-panel credits-panel">
    <div class="roster-head">
      <h3>製作名單與授權標示（Credits）</h3>
      <button type="button" class="ux-btn" id="credits-close" aria-label="關閉製作名單">關閉</button>
    </div>
    <div class="credits-section">
      <div class="credits-highlight">${CREDITS_DATA.audioCreditLine}</div>
      <p class="credits-note">遊戲企劃與開發：《異界流放戰記》開發團隊（Jeffch-Family/SRPG-Sword）</p>
    </div>
    <div class="credits-section">
      <h4>音樂（BGM，10 首）— 魔王魂（森田交一） https://maou.audio/</h4>
      <ul class="credits-list">${tracks}</ul>
    </div>
    <div class="credits-section">
      <h4>音效（SE，43 個）— 魔王魂・効果音ラボ</h4>
      <p class="credits-note">${CREDITS_DATA.seSummary}</p>
    </div>
    <div class="credits-section">
      <h4>開源字型與技術框架</h4>
      <ul class="credits-tech">${tech}</ul>
    </div>
  </div>`;
}
