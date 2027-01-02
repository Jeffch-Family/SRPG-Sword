import { Application, Sprite, Texture } from 'pixi.js';
declare const __BUILD_TIME__: string;
import { loadGameData, setChapter } from './data/loader';
import { createGame, checkVictory, checkBossRetreat, victorySummaryText, applyReinforcements, startPlayerTurn, startEnemyTurnStatuses, startFactionTurn, endFactionTurnStatuses, nextActivePhase, recordFactionAttackHate, hateBonusFor, checkUnitEscaped, canSing, songTargetsInRange, performSong, settleEscortBonus, awardChapterClearItem, useStatBooster, recruitAllyOnTalk, pathCost, restoreSuspend, chestAt, canOpenChest, openChest, villageAt, canVisitVillage, visitVillage, canRescueMinerCage, rescueMinerCage, settleMinerCageFlags, isStealthActive, triggerStealthAlert, adjacentIronGates, canUnlockGate, unlockGate, attackGate, canTriggerMioAureliaTalk, triggerMioAureliaClash, canTriggerVeteransValhartTalk, canTriggerVeteransValhartBattle, triggerVeteransValhartFlag, canTriggerKaiTsukasaCh08Talk, canTriggerKaiTsukasaCh08Battle, triggerKaiTsukasaCh08Flag, canTriggerRenSakuCh08Talk, canTriggerRenSakuCh08Battle, triggerRenSakuCh08Flag, type GameState } from './core/state';
import { canUseAntidote, useAntidoteItem, STATUS_META } from './core/status';
import { rollEnemyDrops } from './core/drops';
import { movementRange, threatRange, targetsInRange, equippedItem, equippedWeapon, terrainAt, manhattan, unitTraits, actionAvailability, actionPreviewTiles, legalWeaponOptions, targetsForWeapon, findBestApproachTile, smartClickDecision, restoreSmartApproach, completeCantoMove } from './core/grid';
import { newCampaign, syncPartyFromBattle, recordPairSorties, nextChapterId, applyClearGold, normalizeCampaign, livingParty, reviveDeadUnit, snapshotCampaign, restoreCampaignSnapshot, defeatReasonText, hasStoryFlag, setStoryFlag, CHAPTER_ORDER, type Campaign, type PartyMember } from './core/campaign';
import { isQaMode, buildQaChapterCampaign, qaChapterIds } from './core/qaMode';
import { buyItem, sellItem, canSellItem } from './core/shop';
import { isForgeUnlocked, canForgeWeapon, forgeWeapon, formatForgedWeaponName, effectiveWeaponDef, nextForgeUpgrade, clampForgeLevel, MAX_FORGE_LEVEL, countOwnedItem, formatForgeInputs, repairCostFor, canRepairWeapon, repairWeapon, listForgeRecipes, canCraftRecipe, craftRecipe, dismantleRuleFor, canDismantleWeapon, dismantleWeapon } from './core/forge';
import { awardChapterBexp, canAllocateBexp, allocateBexp } from './core/bexp';
import { skirmishStatusFor, recordSkirmishClear, buildSkirmishChapter } from './core/skirmish';
import { canUse, canEquip, ensureBag, addToBag, makeItem, syncInventory, depositToConvoy, tradeItem, withdrawFromConvoy, MAX_INVENTORY, isBrokenWeapon } from './core/inventory';
import { clearSuspend, listSlots, loadSuspend, saveSuspend, saveToSlot, snapshotUnits } from './core/save';
import type { DialogueLine, GameMode, TurnPhase } from './core/types';
import { forecast, resolveCombat, healAmount, healAmountForWeapon, healDispatchFor, getEffectiveSpeed, CRITICAL_DAMAGE_MULT, type CombatResult } from './core/combat';
import { forecastWeaponOptions, forecastDockModel, compareWeapons, equipWeaponAt, monotonicHudHp, versionBadgeVisible, attackLabelForWeapon, detailEquipAllowed, equipFromDetail, grantDebugEquipment, applyPendingLiseGrant } from './core/advanced';
import { GAME_TITLE, CHAPTER01_TITLE, derivedStats, expRecipientFor, skillFormulaText, WEAPON_TYPE_ICONS, WEAPON_TYPE_NAMES, weaponTypeSvg, TRAIT_NAMES, DETAIL_BADGE_LABELS, detailJobBadge, detailJobSvg, resolvePromotionLine, PROMOTION_LEVELS, promotionStageForUnit, factionLabelForUnit, detailBaseStats, detailEquipmentSlots, weaponTypeCapsules, describeWeaponDef, inventoryCategoryLabel, shopCategoryForDef, shopCategoryLabel, debugTraitBadges, unitMov, quickCardSide, currentClassLabel as classLabelForUnit, unitClassAndTitle, describeInventoryItem, epithetForUnit, quickCardTerrainName, quickCardHtml, forecastStatsHtml, battleHudName, shouldHidePromotionTrack } from './core/detail';
import { chapterObjectiveStatus, applyObjectiveUpdateEvent, computeDangerZone, adjacentTradePartners, executeMapTrade, endTurnConfirmMessage, createRewindHistory, pushRewindSnapshot, applyRewind, unitOverheadBadges, forecastExtraInfo, overloadCountdownView, MAX_REWINDS_PER_CHAPTER, type ObjectiveUpdateBanner } from './core/battleUx';
import { gainExp, forceLevelUp, type LevelUpResult } from './core/growth';
import { decideAi } from './core/ai';
import type { Pos, Unit } from './core/types';
import { MapScene, TILE, MAP_X, MAP_Y, W, H, loadTexture, wait, setLogicalWidth } from './render/mapScene';
import { battleSides, HP_ROLL_MS, hpRollValue, logicalWidthForViewport, availableCommandLabels, deploymentStatusLabel, NO_ATTACK_WEAPON_MESSAGE, partyDrawerModel, quickCardLevelLine, terrainInfoText, healDisplay, regretEnemyDecision, emptyTileDecision, detailOpenAllowed, toastAllowedIn } from './core/viewport';
import { BattleScene } from './render/battleScene';
import { preloadChapterAssets } from './assets/chapterPreloader'; // #26-A/B 章節素材Lazy Load（外部WebP、缺檔降級不中斷）
import { BASE_FRAMES, CHAPTER_SPRITES } from './assets/spriteManifest';
import { cutInSkillName, heroSkillPlan, ultStyleOf, shouldShowCutIn, cutInQuoteFor } from './render/skillFx';
import { bossTalkLines } from './core/bossTalk';
import { sfx, unlockAudio, playBgm, playAllyDeathBgm, isAllyDeathBgm, duckHold, restoreBgm, setMuted, isMuted, currentBgmMode, currentBgmTrackFile, setBgmChapter, RIVAL_CHAR_IDS, resolveBattleBgm, resolveMapBgm, resolveCueBgm, playCueSfx, getBgmVolume, setBgmVolume, getSeVolume, setSeVolume, installVisibilityAudioGuard, getAudioEngineState } from './audio/sfx';
import { cutInDurationScale } from './core/viewport';
import { warAmbience } from './audio/warAmbience';
import { warFxEnabled, setWarFxEnabled, phaseBannerAllowed, phaseBannerAfterDialogue, phaseBannerSkipAllowed, phaseBannerResidualClasses } from './render/warAtmosphere';
import { expBarPlan, expFillPercent } from './core/expBar';
import { deathQuoteFor, deathQuoteLinesForMode, DEATH_DUCK_RATIO, ALLY_DEATH_BGM, allyDeathBgmFor } from './core/deathQuotes';
import { EXTERNAL_MAP_SPRITES as SPRITES } from './assets/externalAssets'; // #26-B 外部地圖小人
import { portraitFor, portraitStyle, dialogueFlipStyle, faceCropFor } from './assets/portraits';
import { spriteTierForUnit, type SpriteTier } from './assets/tierAssets';
import { BACKGROUNDS, factionBgFor, factionBgKeyFor, storyBgFor, prepBgFor } from './assets/backgrounds';
import { shioriBriefing, prepHallAsideHtml, prepCharacterAsideHtml, promotionEntryHtml, saveSlotBadge, revivePanelHtml, type PrepAsideMode } from './core/prepHall';
import { rosterModalHtml, ch10KannazukiKillGuard, availableSealBreakCommand, executeSealBreakStrike, type RosterModalTab } from './core/roster';
import { weaponKillStarBonus, supportCardHtml } from './core/starsSupport';
import { loadUserSettings, saveUserSettings, settingsModalHtml, creditsModalHtml } from './core/settings';

const $ = (id: string) => document.getElementById(id)!;
const data = loadGameData();
let state: GameState;
let app: Application;
let mapScene: MapScene;
let battleScene: BattleScene;
let titleBg: Sprite;

type Mode = 'title' | 'prep' | 'dialogue' | 'idle' | 'move' | 'command' | 'target' | 'forecast' | 'battle' | 'enemy' | 'removing' | 'over';
let mode: Mode = 'title';
let initReady = false; let pendingStart = false; // 首頁防卡：按鈕先綁，init未完成先排隊
let selected: Unit | null = null;
let inspectedUnit: Unit | null = null; // 速查卡目前查看單位（DEBUG升級優先，含已行動）
let origin: Pos | null = null;
let remainingMov = 0;
let moveTiles = new Map<string, { x: number; y: number; cost: number; path: Pos[] }>();
let pendingTarget: Unit | null = null;
let forecastBaselineWeaponId: string | null = null; // #22-v3 Dock差值基準=進入預測時裝備（切換後不歸零）
let pendingAction: 'attack' | 'heal' | 'song' = 'attack';
let pendingHealWeaponIndex: number | null = null; // #22-v2 治療切換列選中法杖（確認目標才自動裝備）
let pendingDebugGrant22Lise = false;
interface SmartApproachState { kind: 'attack' | 'heal'; actorUid: string; targetUid: string; origin: Pos; equippedWeaponIndex?: number; chosenIndex: number }
let smartApproach: SmartApproachState | null = null; // #22-v5 一鍵智慧移位返回還原用 // #22-v2 莉瑟未登場先按發放，增援入場補落雷
let cursor: Pos = { x: 2, y: 9 };
let selectedGameMode: GameMode = 'casual';
let campaign: Campaign = newCampaign(data);
let deployment: { charId: string; x: number; y: number }[] = [];
let bossDialogueDone = false;
let goldEarned = 0;
const storage = window.localStorage;
// 正式名：手機通知列/MediaSession 標題（存檔 key 前綴不動）
try { if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: GAME_TITLE, artist: CHAPTER01_TITLE, album: '異鄉義軍' }); } catch { /* 不支援略過 */ }
const userSettings = loadUserSettings(storage);
let battleAnimOn = userSettings.battleAnim;
setBgmVolume(userSettings.bgmVolume / 100);
setSeVolume(userSettings.seVolume / 100);
setMuted(userSettings.muted);
setWarFxEnabled(userSettings.warAmbience);
warAmbience.setEnabled(userSettings.warAmbience);
let hpOverride: Map<string, number> | null = null;
let partyDrawerOpen = false; // #22-v7 隊伍抽屜預設收合（0%常駐佔位）
let minimapCollapsed = false; // #22-v7 小地圖可收合成 [地圖] 膠囊
let lastFocusedUid: string | null = null;

const unitAt = (x: number, y: number) => state.units.find((u) => u.alive && u.x === x && u.y === y);
const tierForCharId = (charId: string): SpriteTier => {
  const unit = (typeof state !== 'undefined' && state?.units?.find((u) => u.charId === charId && u.alive))
    ?? (typeof state !== 'undefined' && state?.units?.find((u) => u.charId === charId))
    ?? (typeof campaign !== 'undefined' && campaign?.party?.find((m) => m.charId === charId));
  return unit ? spriteTierForUnit(unit) : 't1';
};
const portraitUrl = (u: Pick<Unit, 'charId' | 'level'>) => portraitFor(u.charId, spriteTierForUnit(u)) ?? ''; // #23-A-Final 12人全走新版立繪 import，舊泛用 base64 已清；支援 T5→T3→T1 靜態降級
const portraitUrlById = (charId: string, tier?: SpriteTier) => portraitFor(charId, tier ?? tierForCharId(charId));
const statNames: Record<string, string> = { hp: 'HP', str: '力量', mag: '魔力', skl: '技巧', spd: '速度', lck: '幸運', def: '防禦', res: '魔防', cha: '魅力', con: '體格' };

let toastTimer = 0;
let pendingToast: { msg: string; ms: number } | null = null;
function toast(msg: string, ms = 2200, kind: 'normal' | 'gold' = 'normal') {
  if (!toastAllowedIn(mode)) { clearToast(); return; } // #22-v8 VN對話/預測期間隱藏戰場Toast（金幣不蓋立繪、目標提示不殘留）
  const banner = document.getElementById('phase-banner');
  if (banner && banner.style.display === 'flex') { pendingToast = { msg, ms }; return; } // #12 橫幅期間延後 Toast
  const t = $('toast'); t.textContent = msg; t.className = `overlay toast-top${kind === 'gold' ? ' toast-gold' : ''}`;
  t.style.opacity = '1'; t.style.display = 'block';
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { t.style.opacity = '0'; t.style.display = 'none'; }, ms);
}
/** #22-v4 清殘層；#22-v5 根因：此處把 #dialogue 設 opacity:0，援軍對話只恢復 display 未恢復 opacity 而隱形。 */
function clearMapResidualLayers() {
  for (const id of ['phase-banner', 'prep', 'title-screen', 'dialogue']) {
    const el = document.getElementById(id);
    if (el) { el.style.opacity = '0'; el.style.display = 'none'; el.style.visibility = 'hidden'; el.classList.remove('show'); }
  }
}
/** 進入戰鬥場景前強制清空地圖提示，避免殘留字帶進戰鬥/下一場。 */
function clearToast() {
  pendingToast = null;
  window.clearTimeout(toastTimer);
  const t = $('toast'); t.textContent = ''; t.style.opacity = '0'; t.style.display = 'none';
}

let phaseBannerTimer = 0;
let phaseBannerShownAt = 0;
let phaseBannerDone: (() => void) | null = null;
function finishPhaseBanner() {
  window.clearTimeout(phaseBannerTimer);
  const el = document.getElementById('phase-banner');
  if (el) { el.style.opacity = '0'; el.style.display = 'none'; el.style.visibility = 'hidden'; el.classList.remove('show'); }
  const done = phaseBannerDone; phaseBannerDone = null;
  if (pendingToast) { const t = pendingToast; pendingToast = null; toast(t.msg, t.ms); }
  done?.();
}
/** #16 DEBUG BGM狀態顯示同步。 */
function syncDebugBgm() {
  const mode = currentBgmMode();
  const el = document.getElementById('dbg-bgm-state');
  if (el) el.textContent = `BGM：${mode}`;
  if (typeof document !== 'undefined' && document.body) {
    document.body.dataset.bgm = mode;
    document.body.dataset.bgmTrack = currentBgmTrackFile();
  }
}
/** 四陣營回合軍旗橫幅850ms（藍／綠／紅／紫），點擊略過；回傳 Promise 供非我方階段播完才移動。 */
function showPhaseBanner(side: TurnPhase): Promise<void> {
  if (!phaseBannerAllowed(mode, side)) return Promise.resolve();
  playBgm(resolveMapBgm(side)); // #16 橫幅彈出瞬間<=120ms切地圖曲（敵方陰沉行軍/我方與友軍明朗）
  syncDebugBgm();
  if (!warFxEnabled()) return Promise.resolve();
  finishPhaseBanner();
  // #25-A2 防殘留：mode 已 idle/enemy，in-battle/in-dialogue 等 class 與 enterBattlePresentation
  // 的 inline !important 若殘留，CSS !important 會蓋掉下方 display:flex 使橫幅隱形，先全清再顯示
  for (const cls of phaseBannerResidualClasses(mode, side)) $('stage').classList.remove(cls);
  battleOverlayHidden = false;
  const el = $('phase-banner');
  el.className = `overlay ${side}`;
  const mainTitle = side === 'player' ? '異鄉義軍進軍'
    : side === 'ally_npc' ? '友軍補給隊行動'
    : side === 'enemy2' ? '魔王軍進擊'
    : '帝國軍進擊';
  const subTitle = side === 'player' ? 'PLAYER'
    : side === 'ally_npc' ? 'ALLY'
    : side === 'enemy2' ? 'DEMON'
    : 'ENEMY';
  el.querySelector('.pb-main')!.textContent = mainTitle;
  el.querySelector('.pb-sub')!.textContent = `${subTitle} PHASE · TURN ${state.turn}`;
  el.style.removeProperty('display'); el.style.removeProperty('visibility'); el.style.removeProperty('opacity');
  el.style.opacity = '1'; el.style.visibility = 'visible'; el.style.display = 'flex';
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  phaseBannerShownAt = performance.now(); // #13 顯示後450ms內點擊不略過，防對話連點/搶點吃掉橫幅
  el.onclick = () => { if (phaseBannerSkipAllowed(phaseBannerShownAt, performance.now())) finishPhaseBanner(); };
  warAmbience.banner(side === 'enemy' || side === 'enemy2');
  return new Promise((resolve) => {
    phaseBannerDone = resolve;
    phaseBannerTimer = window.setTimeout(finishPhaseBanner, 850);
  });
}
function hidePhaseBanner() { finishPhaseBanner(); }

/** #22-v6 統一戰鬥入口清場。
 * 根因：#22-v5 的 #stage.has-quick-card #party-list{display:flex!important} 與
 * #stage.in-battle #party-list{display:none!important} 特異性相同且前者較晚，
 * 我方選人進戰鬥時隊伍欄勝出殘留；敵方未選人無 has-quick-card 故正常隱藏。
 * 修法：進場前以 inline !important + visibility 強隱全部地圖覆蓋層，離場才還原。 */
const MAP_OVERLAY_IDS = ['party-list', 'party-toggle', 'party-scrim', 'unit-card', 'minimap', 'terrain-info', 'weapon-bar',
  'commands', 'sys-bar', 'gold-bar', 'turn-banner', 'objective-bar', 'toast', 'phase-banner', 'version-badge'];
let dangerZoneOn = false;
let rewindHistory = createRewindHistory(MAX_REWINDS_PER_CHAPTER);
const triggeredObjectiveEvents = new Set<string>();

function syncDangerZone() {
  const btn = document.getElementById('danger-btn') as HTMLButtonElement | null;
  if (btn) btn.classList.toggle('on', dangerZoneOn);
  if (!state) return;
  if (!dangerZoneOn) {
    mapScene.clearDangerZone();
    return;
  }
  const dz = computeDangerZone(data, data.chapter, state.units);
  mapScene.setDangerZone(dz.enemy, dz.enemy2);
}

function syncOverheadBadges() {
  if (!state) return;
  const map = new Map<string, { talk: boolean; drop: boolean; statuses: string[] }>();
  for (const u of state.units) {
    if (!u.alive) continue;
    const b = unitOverheadBadges(state, campaign, u);
    if (b.talk || b.drop || b.statuses.length > 0) map.set(u.uid, b);
  }
  mapScene.setOverheadBadges(map);
}

function syncRewindBtn(sysHidden: boolean, sysUsable: boolean) {
  const b = document.getElementById('rewind-btn') as HTMLButtonElement | null;
  if (!b) return;
  b.style.display = sysHidden ? 'none' : 'block';
  b.textContent = `回溯 ${rewindHistory.remaining}`;
  const canUseRewind = sysUsable && rewindHistory.remaining > 0 && rewindHistory.snapshots.length > 0;
  b.disabled = !canUseRewind;
  b.classList.toggle('sys-dim', !canUseRewind);
}

function syncObjectiveBar(sysHidden: boolean) {
  const bar = document.getElementById('objective-bar') as HTMLButtonElement | null;
  if (!bar || !state) return;
  bar.style.display = sysHidden ? 'none' : 'block';
  if (!sysHidden) bar.textContent = chapterObjectiveStatus(state, campaign).compact;
}

function openObjectiveModal() {
  if (!state) return;
  const m = chapterObjectiveStatus(state, campaign);
  const el = $('objective-modal');
  el.innerHTML = `<div class="ux-panel">
    <h3>${data.chapter.title}｜作戰目標</h3>
    <div class="ux-kv"><b>勝利條件：</b>${m.victory}</div>
    <div class="ux-kv"><b>敗北條件：</b>${m.defeat}</div>
    <div class="ux-kv"><b>目前戰況：</b></div>
    <div class="ux-tags">${m.progress.map((p) => `<span class="ux-tag">${p}</span>`).join('')}</div>
    ${m.talks.length ? `<div class="ux-kv"><b>可觸發對話：</b><br>${m.talks.map((t) => `💬 ${t}`).join('<br>')}</div>` : ''}
    <div class="ux-actions"><button class="ux-btn primary" id="ux-obj-close">關閉</button></div>
  </div>`;
  el.style.display = 'flex';
  const close = () => { el.style.display = 'none'; sfx.cancel(); };
  $('ux-obj-close').onclick = close;
  el.onclick = (e) => { if (e.target === el) close(); };
}

async function showObjectiveUpdateBanner(banner: ObjectiveUpdateBanner): Promise<void> {
  const el = $('objective-update-banner');
  el.innerHTML = `<div class="oub-title">◆ ${banner.title} ◆</div>
    <div class="oub-body"><b>新勝利條件：</b>${banner.victory}${banner.defeat ? `<br><b>敗北條件：</b>${banner.defeat}` : ''}</div>`;
  el.style.display = 'block';
  const shownAt = performance.now();
  await new Promise<void>((resolve) => {
    const timer = window.setTimeout(done, 2800);
    function done() { window.clearTimeout(timer); el.onclick = null; el.style.display = 'none'; resolve(); }
    el.onclick = () => { if (performance.now() - shownAt >= 650) done(); };
  });
}

async function triggerTurnObjectiveEvents(turn: number, phase: TurnPhase) {
  for (let i = 0; i < (data.chapter.events ?? []).length; i++) {
    const ev = data.chapter.events[i];
    if (ev.action !== 'update_objective') continue;
    const key = `${data.chapter.id}:${i}:${ev.turn ?? ''}:${ev.phase ?? ''}`;
    if (triggeredObjectiveEvents.has(key)) continue;
    if (typeof ev.turn === 'number' && ev.turn !== turn) continue;
    if (ev.phase && ev.phase !== phase) continue;
    triggeredObjectiveEvents.add(key);
    const b = applyObjectiveUpdateEvent(data.chapter, ev);
    if (b) {
      refreshHud();
      await showObjectiveUpdateBanner(b);
    }
  }
}

function openConfirmModal(message: string, onConfirm: () => void, title = '確認結束回合', confirmLabel = '確定結束') {
  const el = $('confirm-modal');
  el.innerHTML = `<div class="ux-panel" style="max-width:460px">
    <h3>${title}</h3>
    <div class="ux-kv">${message}</div>
    <div class="ux-actions">
      <button class="ux-btn" id="ux-cfm-no">取消</button>
      <button class="ux-btn primary" id="ux-cfm-yes">${confirmLabel}</button>
    </div>
  </div>`;
  el.style.display = 'flex';
  const close = () => { el.style.display = 'none'; };
  $('ux-cfm-no').onclick = () => { close(); sfx.cancel(); };
  $('ux-cfm-yes').onclick = () => { close(); sfx.confirm(); onConfirm(); };
  el.onclick = (e) => { if (e.target === el) { close(); sfx.cancel(); } };
}

function openRosterModal(initialTab: RosterModalTab = 'students') {
  let activeTab: RosterModalTab = initialTab;
  const el = $('roster-modal');
  const close = () => { el.style.display = 'none'; sfx.cancel(); };
  const render = () => {
    const battleUnits = state?.units && mode !== 'prep' ? state.units : undefined;
    el.innerHTML = rosterModalHtml(data, campaign, activeTab, battleUnits);
    const closeBtn = document.getElementById('roster-close');
    if (closeBtn) closeBtn.onclick = close;
    el.querySelectorAll('[data-roster-tab]').forEach((btn) => {
      (btn as HTMLElement).onclick = () => {
        unlockAudio();
        sfx.cursor();
        activeTab = (btn as HTMLElement).dataset.rosterTab as RosterModalTab;
        render();
      };
    });
  };
  el.onclick = (e) => { if (e.target === el) close(); };
  render();
  el.style.display = 'flex';
}

const syncMuteBtnUi = () => {
  const b = document.getElementById('mute-btn') as HTMLButtonElement | null;
  if (b) { b.textContent = isMuted() ? '靜音' : '音效'; b.classList.toggle('off', isMuted()); }
};
const syncAnimBtnUi = () => {
  const b = document.getElementById('anim-toggle');
  if (b) { b.textContent = `動畫 ${battleAnimOn ? 'ON' : 'OFF'}`; b.classList.toggle('off', !battleAnimOn); }
};
const syncWarFxBtnUi = () => {
  const b = document.getElementById('dbg-war-fx');
  if (b) b.textContent = `戰場氛圍強化：${warFxEnabled() ? '開' : '關'}`;
};

function openSettingsModal() {
  const el = $('settings-modal');
  const close = () => { el.style.display = 'none'; sfx.cancel(); };
  const render = () => {
    const engine = getAudioEngineState();
    const fmtLabel = engine.preferredSeFormat === 'mp3'
      ? 'MP3 (iOS 相容)'
      : engine.preferredSeFormat === 'm4a' ? 'M4A (AAC)' : 'OGG Vorbis';
    el.innerHTML = settingsModalHtml(
      {
        ...userSettings,
        bgmVolume: Math.round(getBgmVolume() * 100),
        seVolume: Math.round(getSeVolume() * 100),
        muted: isMuted(),
        battleAnim: battleAnimOn,
        warAmbience: warFxEnabled(),
      },
      { formatLabel: fmtLabel, gainNodeActive: engine.hasMasterGainNode },
    );
    const closeBtn = document.getElementById('settings-close');
    if (closeBtn) closeBtn.onclick = close;
    const bgmSlider = document.getElementById('set-bgm-vol') as HTMLInputElement | null;
    const bgmVal = document.getElementById('set-bgm-val');
    if (bgmSlider) {
      const onBgm = () => {
        unlockAudio();
        const v = Number(bgmSlider.value);
        userSettings.bgmVolume = v;
        setBgmVolume(v / 100);
        if (bgmVal) bgmVal.textContent = `${v}%`;
        saveUserSettings(storage, userSettings);
      };
      bgmSlider.oninput = onBgm;
      bgmSlider.onchange = onBgm;
    }
    const seSlider = document.getElementById('set-se-vol') as HTMLInputElement | null;
    const seVal = document.getElementById('set-se-val');
    if (seSlider) {
      const onSe = () => {
        unlockAudio();
        const v = Number(seSlider.value);
        userSettings.seVolume = v;
        setSeVolume(v / 100);
        warAmbience.syncVolume();
        if (seVal) seVal.textContent = `${v}%`;
        saveUserSettings(storage, userSettings);
      };
      seSlider.oninput = onSe;
      seSlider.onchange = onSe;
    }
    const muteBtn = document.getElementById('set-mute-toggle');
    if (muteBtn) muteBtn.onclick = () => {
      unlockAudio();
      const next = !isMuted();
      userSettings.muted = next;
      setMuted(next);
      if (next) warAmbience.stop();
      syncMuteBtnUi();
      saveUserSettings(storage, userSettings);
      if (!next) {
        playBgm(mode === 'title' ? 'title' : mode === 'prep' ? 'prep' : resolveMapBgm(state.phase === 'enemy' || state.phase === 'enemy2' ? 'enemy' : 'player'));
        sfx.confirm();
      }
      render();
    };
    const animBtn = document.getElementById('set-anim-toggle');
    if (animBtn) animBtn.onclick = () => {
      unlockAudio();
      battleAnimOn = !battleAnimOn;
      userSettings.battleAnim = battleAnimOn;
      syncAnimBtnUi();
      saveUserSettings(storage, userSettings);
      sfx.confirm();
      render();
    };
    const ambBtn = document.getElementById('set-ambience-toggle');
    if (ambBtn) ambBtn.onclick = () => {
      unlockAudio();
      const next = !warFxEnabled();
      userSettings.warAmbience = next;
      setWarFxEnabled(next);
      warAmbience.setEnabled(next);
      syncWarFxBtnUi();
      saveUserSettings(storage, userSettings);
      sfx.confirm();
      render();
    };
  };
  el.onclick = (e) => { if (e.target === el) close(); };
  render();
  el.style.display = 'flex';
}

function openCreditsModal() {
  const el = $('credits-modal');
  const close = () => { el.style.display = 'none'; sfx.cancel(); };
  el.innerHTML = creditsModalHtml();
  const closeBtn = document.getElementById('credits-close');
  if (closeBtn) closeBtn.onclick = close;
  el.onclick = (e) => { if (e.target === el) close(); };
  el.style.display = 'flex';
}

function openTradeModal(actor: Unit, partners: Unit[]) {
  if (partners.length === 0) return;
  let partnerIdx = 0;
  const el = $('trade-modal');
  const render = () => {
    const target = partners[partnerIdx] ?? partners[0];
    const renderBag = (u: Unit, side: 'actor' | 'target') => {
      const bag = ensureBag(data, u);
      const rows = [
        ...bag.weapons.map((it, idx) => {
          const def = data.weapons.get(it.itemId);
          return `<button class="ux-trade-item" data-side="${side}" data-kind="weapon" data-idx="${idx}"><span>⚔ ${def?.name ?? it.itemId}</span><span>${it.uses}/${def?.uses ?? it.uses}</span></button>`;
        }),
        ...bag.items.map((it, idx) => {
          const def = data.weapons.get(it.itemId);
          return `<button class="ux-trade-item" data-side="${side}" data-kind="item" data-idx="${idx}"><span>🎒 ${def?.name ?? it.itemId}</span><span>${it.uses}/${def?.uses ?? it.uses}</span></button>`;
        }),
      ];
      return `<div class="ux-trade-col"><h4>${u.name}（武 ${bag.weapons.length}/4・道 ${bag.items.length}/4）</h4>${rows.join('') || '<div class="ux-kv" style="opacity:.6">空</div>'}</div>`;
    };
    const partnerTabs = partners.length > 1
      ? `<div class="ux-tags">${partners.map((p, i) => `<button class="ux-btn ${i === partnerIdx ? 'primary' : ''}" data-pidx="${i}">${p.name}</button>`).join('')}</div>`
      : '';
    el.innerHTML = `<div class="ux-panel">
      <h3>戰場交換（點擊物品直接移交）</h3>
      ${partnerTabs}
      <div class="ux-trade-grid">${renderBag(actor, 'actor')}${renderBag(target, 'target')}</div>
      <div class="ux-actions"><button class="ux-btn primary" id="ux-trade-done">完成交換</button></div>
    </div>`;
    el.style.display = 'flex';
    el.querySelectorAll('[data-pidx]').forEach((b) => {
      (b as HTMLElement).onclick = () => { partnerIdx = Number((b as HTMLElement).dataset.pidx); sfx.cursor(); render(); };
    });
    el.querySelectorAll('.ux-trade-item').forEach((b) => {
      (b as HTMLElement).onclick = () => {
        const side = (b as HTMLElement).dataset.side as 'actor' | 'target';
        const kind = (b as HTMLElement).dataset.kind as 'weapon' | 'item';
        const idx = Number((b as HTMLElement).dataset.idx);
        const fromU = side === 'actor' ? actor : target;
        const toU = side === 'actor' ? target : actor;
        const res = executeMapTrade(data, fromU, toU, kind, idx);
        if (!res.ok) { sfx.cancel(); toast(res.reason); return; }
        sfx.confirm();
        toast(`${fromU.name} 將 ${res.itemName} 交給 ${toU.name}`, 1600);
        render();
        showUnitCard(actor);
        refreshHud();
      };
    });
    $('ux-trade-done').onclick = () => { el.style.display = 'none'; sfx.confirm(); showCommands(actor); };
  };
  render();
}
let battleOverlayHidden = false;
function enterBattlePresentation() {
  battleOverlayHidden = true;
  partyDrawerOpen = false; // #22-v7 進戰鬥/預測抽屜必收合，不露餡
  $('stage').classList.add('in-battle');
  clearToast();
  for (const id of MAP_OVERLAY_IDS) {
    const el = document.getElementById(id);
    if (el) { el.style.setProperty('display', 'none', 'important'); el.style.setProperty('visibility', 'hidden', 'important'); }
  }
}
function exitBattlePresentation() {
  battleOverlayHidden = false;
  $('stage').classList.remove('in-battle');
  for (const id of MAP_OVERLAY_IDS) {
    const el = document.getElementById(id);
    if (el) { el.style.removeProperty('display'); el.style.removeProperty('visibility'); }
  }
  // 橫幅/浮水印離場仍須真隱藏，禁殘字回地圖
  const banner = document.getElementById('phase-banner');
  if (banner) { banner.style.display = 'none'; banner.style.visibility = 'hidden'; banner.classList.remove('show'); }
  const vb = document.getElementById('version-badge');
  if (vb && mode !== 'title') { vb.style.display = 'none'; vb.style.visibility = 'hidden'; }
  $('commands').style.display = 'none';
  refreshHud();
  if (inspectedUnit) showUnitCard(inspectedUnit); else renderMinimap();
}

function refreshHud() {
  if (battleOverlayHidden) return; // #26-A7 戰鬥中地圖覆蓋層全隱，逐擊重建隊伍列表DOM是頓卡來源；離場exitBattlePresentation統一刷新
  const ovEl = document.getElementById('overload-countdown');
  if (ovEl) {
    const ov = overloadCountdownView(state);
    if (ov.visible && !['title', 'prep', 'dialogue', 'over'].includes(mode)) {
      ovEl.style.display = 'block';
      ovEl.textContent = ov.text;
      ovEl.classList.toggle('warn', ov.warning);
    } else {
      ovEl.style.display = 'none';
    }
  }
  // 左側我方列表
  // #20 陣亡隊友移至清單最底部＋暗紅「陣亡」徽章＋壓暗不可選（活人順序不變）
  const partySorted = state.units.filter((u) => u.faction === 'player')
    .slice().sort((a, b) => Number(!a.alive) - Number(!b.alive));
  const drawer = $('party-list');
  drawer.classList.toggle('open', partyDrawerOpen && !battleOverlayHidden && !['title', 'prep', 'dialogue', 'over', 'forecast', 'battle'].includes(mode));
  const scrim = document.getElementById('party-scrim');
  if (scrim) scrim.style.display = drawer.classList.contains('open') ? 'block' : 'none';
  drawer.innerHTML = partySorted.map((u) => `
    <div class="party-row ${u.acted && u.alive ? 'acted' : ''} ${!u.alive ? 'dead' : ''}" data-party-uid="${u.uid}" ${!u.alive ? 'aria-disabled="true"' : ''}>
      <img class="face-crop" src="${faceCropFor(u.charId, spriteTierForUnit(u)) ?? portraitUrl(u)}" alt="">
      <div class="party-main">
      <div class="party-line1"><span class="pname">${u.name}${!u.alive ? '<span class="dead-badge">陣亡</span>' : ''}</span><span class="plv">Lv.${u.level}</span></div>
      <div class="party-line2"><span class="php">HP ${Math.max(0, hpOverride?.get(u.uid) ?? u.hp)}/${u.maxHp}</span><span class="pstate">${!u.alive ? '陣亡' : u.acted ? '已行動' : '待行'}</span></div>
      <div class="hpbar"><i style="width:${Math.max(0, (hpOverride?.get(u.uid) ?? u.hp) / u.maxHp * 100)}%"></i></div></div>
    </div>`).join('');
  drawer.querySelectorAll('[data-party-uid]').forEach((row) => {
    (row as HTMLElement).onclick = () => {
      const u = state.units.find((x) => x.uid === (row as HTMLElement).dataset.partyUid);
      if (!u || !u.alive) return;
      partyDrawerOpen = false; unlockAudio();
      mapScene.focusTile(u.x, u.y); // #22-v7 點角色對焦鏡頭
      if (!u.acted && mode === 'idle') selectUnit(u); else { showUnitCard(u); refreshHud(); }
    };
  });
  const pm = partyDrawerModel(state.units);
  const pt = document.getElementById('party-toggle') as HTMLButtonElement | null;
  if (pt) {
    pt.innerHTML = `${pm.label}<span class="pt-pending">${pm.pendingLabel}</span>`;
    pt.classList.toggle('all-done', pm.allDone);
    pt.style.display = battleOverlayHidden || ['title', 'prep', 'dialogue', 'over', 'forecast', 'battle'].includes(mode) ? 'none' : 'inline-flex';
  }
  $('turn-banner').textContent = mode === 'enemy' ? '敵方階段' : `第 ${state.turn} 回合`;
  // 工具列固定顯示不閃爍：地圖各模式常駐，僅不可用時變暗停用（版面不跳動）
  const sysHidden = battleOverlayHidden || ['title', 'prep', 'dialogue', 'over'].includes(mode);
  const sysUsable = mode === 'idle' || mode === 'move';
  for (const id of ['end-turn', 'suspend-btn', 'danger-btn']) {
    const b = document.getElementById(id) as HTMLButtonElement | null;
    if (!b) continue;
    b.style.display = sysHidden ? 'none' : 'block';
    b.disabled = id === 'danger-btn' ? sysHidden : !sysUsable;
    b.classList.toggle('sys-dim', id !== 'danger-btn' && !sysUsable);
  }
  syncRewindBtn(sysHidden, sysUsable);
  syncObjectiveBar(sysHidden);
  syncDangerZone();
  syncOverheadBadges();
  const gb = $('gold-bar'); // 全域固定金錢 HUD：位置不隨速查卡跳動/隱藏
  gb.textContent = `💰 ${campaign.gold} G`;
  gb.style.display = battleOverlayHidden || ['title', 'prep', 'dialogue'].includes(mode) ? 'none' : 'block';
  const vb = document.getElementById('version-badge');
  if (vb) { const showVb = !battleOverlayHidden && versionBadgeVisible(mode); vb.style.display = showVb ? 'block' : 'none'; vb.style.visibility = showVb ? 'visible' : 'hidden'; } // 版本浮水印僅標題畫面，右下殘字真隱藏
  mapScene.syncProps(state);
  mapScene.syncUnits(state.units, selected?.uid, hpOverride ?? undefined);
  renderMinimap();
  ($('anim-toggle') as HTMLElement).style.display = battleOverlayHidden || ['title', 'prep', 'dialogue', 'over'].includes(mode) ? 'none' : 'block';
}


/** 右上迷你小地圖（工具列下方）：藍我方/紅敵方/選中亮點。 */
function renderMinimap() {
  const el = $('minimap');
  if (battleOverlayHidden || inspectedUnit || ['title', 'prep', 'dialogue', 'over'].includes(mode)) { el.style.display = 'none'; el.style.visibility = 'hidden'; return; } // #22-v6 速查卡佔右上側欄時小地圖暫隱
  const { width, height, terrain, legend } = data.chapter.map;
  let cells = '';
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const t = legend[terrain[y][x]] ?? 'plain';
    const cls = t === 'river' || t === 'bridge' ? 'water' : t === 'forest' ? 'forest'
      : ['fort', 'gate', 'wall', 'village'].includes(t) ? 'fort' : '';
    const u = state.units.find((uu) => uu.alive && uu.x === x && uu.y === y);
    const dot = u ? `<i class="mm-dot ${u.faction} ${selected?.uid === u.uid ? 'sel' : ''}"></i>` : '';
    cells += `<div class="mm-cell ${cls}">${dot}</div>`;
  }
  el.classList.toggle('collapsed', minimapCollapsed);
  el.innerHTML = minimapCollapsed
    ? `<button id="mm-expand" class="mm-capsule">[地圖]</button>`
    : `<div class="mm-title">地圖<button id="mm-collapse" class="mm-collapse" title="收合小地圖">−</button></div><div class="mm-grid" style="grid-template-columns:repeat(${width},1fr)">${cells}</div>`;
  el.style.visibility = 'visible'; el.style.display = 'block';
  const mmBtn = document.getElementById(minimapCollapsed ? 'mm-expand' : 'mm-collapse');
  if (mmBtn) mmBtn.onclick = (e) => { e.stopPropagation(); unlockAudio(); minimapCollapsed = !minimapCollapsed; renderMinimap(); };
}

function showUnitCard(u: Unit | null) {
  const card = $('unit-card');
  inspectedUnit = u;
  if (!u) { lastFocusedUid = null; card.style.display = 'none'; $('weapon-bar').style.display = 'none'; $('stage').classList.remove('has-quick-card'); renderMinimap(); return; } // 取消選取還原小地圖
  $('stage').classList.add('has-quick-card');
  if (lastFocusedUid !== u.uid) { lastFocusedUid = u.uid; mapScene.focusTile(u.x, u.y); } // #22-v7 檢視單位鏡頭對焦
  const mm = $('minimap'); mm.style.display = 'none'; mm.style.visibility = 'hidden'; // #22-v6 速查卡停右上側欄，小地圖暫隱共位
  card.classList.remove('uc-side-left', 'uc-side-right');
  card.classList.add(`uc-side-${quickCardSide(u.x, data.chapter.map.width)}`); // #22-v3 左半停右避小地圖、右半停左避隊伍
  const w = equippedWeapon(data, u);
  const terr = terrainAt(data, data.chapter, u.x, u.y);
  card.innerHTML = quickCardHtml(data, u, portraitUrl(u), portraitStyle(u.charId, 'face')); // #22-v11 實際渲染模型（稱號獨行/陣營獨立/底行精簡）
  const supHtml = state?.units ? supportCardHtml(data, u, state.units) : '';
  if (supHtml) card.insertAdjacentHTML('beforeend', supHtml);
  card.style.display = battleOverlayHidden ? 'none' : 'block';
  const db = document.getElementById('uc-detail-btn');
  if (db) db.onclick = (e) => { e.stopPropagation(); unlockAudio(); sfx.cursor(); showUnitDetail(u); };
  const wb = $('weapon-bar');
  if (w) { const it = equippedItem(data, u); wb.innerHTML = `${weaponTypeSvg(w.type)}<span>${w.name}</span><b>${it?.uses ?? w.uses}/${w.uses}</b>`; wb.style.display = 'flex'; }
  else wb.style.display = 'none';
  $('terrain-info').textContent = terrainInfoText(terr) + interactiveTileHint(u.x, u.y); // #22-v7 完整字串不截斷
}


/** #22-v2 暗黑幻想燙金英雄詳細頁：一頁無捲動，左英雄柱＋右戰術面板（6膠囊/10屬性/4+4裝備/5階紋章軌）。 */
function showUnitDetail(u: Unit) {
  $('levelup').style.display = 'none';
  const el = $('unit-detail');
  $('stage').classList.add('in-detail');
  const cls = data.classes.get(u.classId);
  const d = derivedStats(data, u);
  const w = equippedWeapon(data, u);
  const terr = terrainAt(data, data.chapter, u.x, u.y);
  const burden = w ? Math.max(0, w.weight - u.stats.con) : 0;
  const skills = u.skillIds.map((id) => data.skills.get(id)).filter(Boolean);
  const traits = unitTraits(data, u);
  const jobBadge = detailJobBadge(u, cls);
  const extraTraits = traits.filter((t) => !['mounted', 'flying', 'armored'].includes(t));
  const canDetailEquip = detailEquipAllowed(u, { phase: state.phase, mode });
  const equipModel = detailEquipmentSlots(data, u);
  const slotHtml = (slot: typeof equipModel.weapons[number]) => {
    if (!slot.item || !slot.def) return `<div class="ud-slot empty"><span class="ud-ico">◇</span><span class="ud-slot-name">—</span><span class="ud-meta"></span><i class="ud-dur"><b style="width:0%"></b></i></div>`;
    const wd = slot.def;
    const durPct = Math.max(0, Math.min(100, slot.item.uses / Math.max(1, wd.uses) * 100));
    return `<div class="ud-slot ${slot.equipped ? 'equipped' : ''} ${slot.exclusive ? 'exclusive' : ''} ${slot.locked ? 'locked' : ''}" data-item="${slot.inventoryIndex}" data-kind="${slot.kind}" title="點擊查看說明${slot.kind === 'weapon' && canDetailEquip && !slot.locked && !slot.equipped ? '，雙擊直接裝備' : ''}">
      <span class="ud-ico">${weaponTypeSvg(wd.type)}</span>
      <span class="ud-slot-name">${slot.exclusive ? '☆' : ''}${slot.name}${slot.equipped ? '<span class="ud-eqtag">E</span>' : ''}${slot.locked ? `<span class="ud-lock">${slot.lockReason}</span>` : ''}</span>
      <span class="ud-meta">${slot.meta}</span>
      <i class="ud-dur"><b style="width:${durPct}%"></b></i></div>`;
  };
  const weaponSlots = equipModel.weapons.map(slotHtml).join('');
  const itemSlots = equipModel.items.map(slotHtml).join('');
  const stage = promotionStageForUnit(u); // 巴頓 Lv.4 固定退役騎士，其餘依等級階級
  u.promotionStage = stage;
  const promoNames = resolvePromotionLine(u, cls);
  u.promotionLine = promoNames; // 舊資料佔位表即時換成完整路線，左欄與紋章軌同源
  const currentClassLabel = classLabelForUnit(u, cls?.name ?? '', cls);
  const factionLabel = factionLabelForUnit(u);
  const promoSlots = PROMOTION_LEVELS.map((lv, i) => {
    const bartonCurrent = u.charId === 'barton' && i === stage; // #22-v5 巴頓現階不強制 Lv.12
    return `<div class="ud-promo ${i === stage ? 'cur' : i < stage ? 'done' : 'lock'}"><span class="ud-promo-dia"></span><b>${promoNames[i]}${bartonCurrent ? '（現階）' : ''}</b><small>${bartonCurrent ? '' : `Lv.${lv}`}</small></div>`;
  }).join('');
  const capsules: Array<[string, string]> = [
    ['攻擊 Atc', `${w?.magic || w?.damageType === 'magic' ? d.magAtk : d.physAtk} ${w ? weaponTypeSvg(w.type) : ''}`],
    ['射程 Rng', d.range],
    [w?.type === 'staff' ? '治療 / 迴避' : '命中 / 迴避', w?.type === 'staff' ? `+${healAmount(data, u)} / ${d.avoid}` : `${d.hit} / ${d.avoid}`],
    ['必殺 / 必避', w?.type === 'staff' ? `— / ${d.critAvoid}` : `${d.crit} / ${d.critAvoid}`],
    ['物防 (魔防)', `${d.physDef} (${d.magDef})`],
    ['攻速 Spd', `${d.atkSpeed}${burden > 0 ? `<span class="ud-down">▼-${burden}</span>` : ''}`],
  ];
  const baseRows = detailBaseStats(u);
  const corner = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M3 45 L3 14 Q3 3 14 3 L45 3 M10 38 L10 17 Q10 10 17 10 L38 10 M3 24 L12 24 M24 3 L24 12" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  el.innerHTML = `
  <div class="ud-quad ud-hero-page ${u.faction}">
    <span class="ud-corner tl">${corner}</span><span class="ud-corner tr">${corner}</span>
    <span class="ud-corner bl">${corner}</span><span class="ud-corner br">${corner}</span>
    <aside class="ud-hero-col" data-faction-bg="${factionBgKeyFor(u.charId, u.faction)}" style="background-image:linear-gradient(180deg,rgba(6,10,20,.35),rgba(6,10,20,.55) 72%,rgba(4,6,14,.88)),url(${factionBgFor(u.charId, u.faction)});background-size:cover;background-position:center">
      <div class="ud-portrait-wrap"><img class="ud-portrait2" src="${portraitUrl(u)}" alt="" style="${portraitStyle(u.charId, 'detail')}"></div>
      <div class="ud-nameplate">
        <div class="ud-navrow"><button class="ud-nav" id="ud-prev">◀</button><span class="ud-mv-badge">MV ${unitMov(u)}</span><button class="ud-nav" id="ud-next">▶</button></div>
        <div class="ud-name">${u.fullName ?? u.name}</div>
        <div class="ud-class-line">${currentClassLabel}</div>
        ${u.title ? `<div class="ud-title-line">稱號「${u.title}」</div>` : ''}
        <div class="ud-faction-line">${factionLabel}${u.isBoss ? '・Boss' : ''}</div>
        <div class="ud-hp-track"><i style="width:${Math.max(0, Math.min(100, u.hp / Math.max(1, u.maxHp) * 100))}%"></i><b>HP ${Math.max(0, u.hp)} / ${u.maxHp}</b></div>
        <div class="ud-lv-row"><span>LV ${u.level}</span><span class="ud-exp-track"><i style="width:${Math.max(0, Math.min(100, u.exp))}%"></i></span><span>EXP ${u.exp}%</span></div>
      </div>
    </aside>
    <main class="ud-tactical">
      <div class="ud-capsule-row">
        ${capsules.map(([k, v]) => `<div class="ud-capsule"><span>${k}</span><b>${v}</b></div>`).join('')}
        <button class="ud-help" id="ud-formula-btn" title="公式說明">[? 公式]</button>
      </div>
      <div class="ud-mid">
        <section class="ud-panel ud-stats-panel">
          <div class="ud-basegrid">${baseRows.map((s) => `<div class="ud-stat ${s.colorClass}"><span>${s.label}</span><b>${s.value}</b><i class="ud-stat-bar"><em style="width:${Math.max(0, Math.min(100, s.value / s.max * 100))}%"></em></i></div>`).join('')}</div>
        </section>
        <section class="ud-panel ud-equip-panel">
          <section class="ud-equip-section"><h4>武器欄（${equipModel.weapons.filter((s) => s.item).length}/4）</h4><div class="ud-slots ud-slots-single">${weaponSlots}</div></section>
          <section class="ud-equip-section"><h4>道具／飾品欄（${equipModel.items.filter((s) => s.item).length}/4）</h4><div class="ud-slots ud-slots-single">${itemSlots}</div></section>
          <div class="ud-desc ud-item-desc-row"><span id="ud-item-desc">Wlv ${u.wlv ?? 1}　W.P. ${u.winPoints ?? 0}${weaponKillStarBonus(u.winPoints).label ? ` <span class="uc-star">${weaponKillStarBonus(u.winPoints).label}</span>` : ''}　☆=專屬${canDetailEquip ? '　點擊武器可裝備' : '　唯讀'}</span><button id="ud-equip-btn" class="ud-equip-btn" style="display:none">[裝備]</button></div>
        </section>
      </div>
      <div class="ud-bottom">
        <div class="ud-badge-row">
          <span class="ud-badge-group"><span class="ud-rowlabel">${DETAIL_BADGE_LABELS.job}</span><button class="ud-chip ud-job-chip ${jobBadge.className}" data-desc="${jobBadge.description}">${detailJobSvg(jobBadge)}${jobBadge.movementLabel}</button>${extraTraits.map((t) => `<button class="ud-chip" data-desc="${TRAIT_NAMES[t] ?? t}">${TRAIT_NAMES[t] ?? t}</button>`).join('')}</span>
          <span class="ud-badge-group ud-weapon-group"><span class="ud-rowlabel">${DETAIL_BADGE_LABELS.weapon}</span><span class="ud-weapon-capsules">${weaponTypeCapsules(u).map((c) => `<button class="ud-chip ${c.className}" data-desc="${WEAPON_TYPE_NAMES[c.type] ?? c.type}武器種">${weaponTypeSvg(c.type)}${c.label}</button>`).join('')}</span></span>
          <span class="ud-badge-group"><span class="ud-rowlabel">${DETAIL_BADGE_LABELS.skill}</span>${skills.map((sk: any) => `<button class="ud-chip clickable" data-skill="${sk.id}">◆${sk.name}</button>`).join('') || '<span class="ud-chip">—</span>'}</span>
          <span class="ud-desc" id="ud-desc">點擊徽章/武器查看說明</span>
        </div>
        ${shouldHidePromotionTrack(u) ? '' : `<div class="ud-promo-row">${promoSlots}</div>`}
      </div>
    </main>
  </div>
  <div class="ud-formula-pop" id="ud-formula-pop" style="display:none">
    <b>戰鬥公式（敵我同一公式）</b><br>
    攻擊=力量/魔力+武器威力（物理三剋 劍&gt;斧&gt;槍 命中±15/傷害±1；魔法三剋 光&gt;暗&gt;理&gt;光 命中±15/傷害±2；特效威力×2）<br>
    攻速 Spd=速度−max(0,武器重量−體格)${burden > 0 ? `（目前負重 ▼ 攻速-${burden}）` : ''}；攻速差≥4 追擊<br>
    命中=武器命中+技巧×2+幸運/2+魅力/2+相剋−對方迴避（夾0–100），以 2RN 判定（兩次隨機平均，100%必中/0%必不中，顯示80%實戰約92%）；迴避=攻速×2+幸運+魅力/2+地形迴避（森林+20）<br>
    傷害=max(0,攻擊+相剋傷害−對方防禦/魔防−地形物防/魔防)；必殺=武器必殺+技巧/2+魅力/2−對方必避（幸運+魅力/2），一般必殺傷害×${CRITICAL_DAMAGE_MULT}（雜兵×2）；傷害技能（裂空×1.6/炎紋×2/破陣×2）與必殺不相乘（同發軟上限×3.5）；鷹眼類未必殺保底×1.25<br>
    Wlv 達武器 reqWlv 且武器種相符、☆專屬本人才能裝備；W.P.=擊破數
    <div style="margin-top:6px;color:#8df3ff">點擊關閉</div></div>
  <button class="ud-close" id="ud-close" style="z-index:5">✕</button>`;
  el.style.display = 'flex';
  const close = () => { el.style.display = 'none'; el.innerHTML = ''; $('stage').classList.remove('in-detail'); };
  el.onclick = (e) => {
    if (e.target !== el) return;
    if (fpop.style.display !== 'none') { fpop.style.display = 'none'; return; } // 公式開著先只關公式
    close();
  };
  document.getElementById('ud-close')!.onclick = () => { sfx.cancel(); close(); };
  const fpop = document.getElementById('ud-formula-pop')!;
  document.getElementById('ud-formula-btn')!.onclick = (e) => { e.stopPropagation(); fpop.style.display = fpop.style.display === 'none' ? 'block' : 'none'; sfx.cursor(); };
  fpop.onclick = (e) => { e.stopPropagation(); fpop.style.display = 'none'; };
  const roster = state.units.filter((x) => x.alive);
  const step = (dir: number) => {
    const i = roster.findIndex((x) => x.uid === u.uid);
    const next = roster[(i + dir + roster.length) % roster.length];
    sfx.cursor(); showUnitCard(next); showUnitDetail(next);
  };
  document.getElementById('ud-prev')!.onclick = () => step(-1);
  document.getElementById('ud-next')!.onclick = () => step(1);
  el.querySelectorAll('[data-skill]').forEach((node) => {
    (node as HTMLElement).onclick = () => {
      const sk = data.skills.get((node as HTMLElement).dataset.skill!)!;
      const a = document.getElementById('ud-desc');
      if (a) a.textContent = `${sk.name}：${skillFormulaText(sk, u)}；${sk.description ?? ''}`;
      sfx.cursor();
    };
  });
  el.querySelectorAll('[data-desc]').forEach((node) => {
    (node as HTMLElement).onclick = () => {
      const a = document.getElementById('ud-desc');
      if (a) a.textContent = (node as HTMLElement).dataset.desc ?? '';
      sfx.cursor();
    };
  });
  let pendingEquipIndex: number | null = null;
  const equipBtn = document.getElementById('ud-equip-btn') as HTMLButtonElement;
  const doEquip = (index: number) => {
    if (!equipFromDetail(data, u, index, { phase: state.phase, mode })) { sfx.cancel(); return; }
    sfx.confirm();
    showUnitCard(u); // 左下速查/武器條同步，不必關詳細頁
    showUnitDetail(u); // 詳細頁膠囊 Atc/Rng/命中/必殺/攻速即時刷新
    const now = equippedWeapon(data, u);
    const desc = document.getElementById('ud-item-desc');
    if (desc && now) desc.textContent = `已裝備 ${now.exclusiveCharId ? '☆' : ''}${now.name}`;
  };
  equipBtn.onclick = (e) => { e.stopPropagation(); if (pendingEquipIndex !== null) doEquip(pendingEquipIndex); };
  el.querySelectorAll('[data-item]').forEach((node) => {
    const showDesc = () => {
      const idx = Number((node as HTMLElement).dataset.item);
      const it = u.inventory[idx];
      const wd = data.weapons.get(it.itemId)!;
      const chk = canEquip(data, u, it.itemId);
      const isWeapon = (node as HTMLElement).dataset.kind === 'weapon';
      const isEquipped = it === equippedItem(data, u);
      const b = document.getElementById('ud-item-desc');
      if (b) b.textContent = isWeapon
        ? `${wd.exclusiveCharId ? '☆' : ''}${describeWeaponDef(wd, it.uses)}${chk.ok ? '' : `（${chk.reason}）`}${wd.effectiveAgainst ? ` 特效:${wd.effectiveAgainst.map((t) => TRAIT_NAMES[t] ?? t).join('/')}` : ''}${!canDetailEquip && !isEquipped ? '（唯讀）' : ''}`
        : describeInventoryItem(wd, it.uses); // 道具/飾品禁套武器欄位
      el.querySelectorAll('.ud-slot.selected').forEach((x) => x.classList.remove('selected'));
      (node as HTMLElement).classList.add('selected');
      pendingEquipIndex = isWeapon && canDetailEquip && chk.ok && !isEquipped ? idx : null;
      equipBtn.style.display = pendingEquipIndex !== null ? 'inline-flex' : 'none';
      sfx.cursor();
    };
    (node as HTMLElement).onclick = showDesc;
    (node as HTMLElement).ondblclick = () => {
      const idx = Number((node as HTMLElement).dataset.item);
      if ((node as HTMLElement).dataset.kind === 'weapon') doEquip(idx);
    };
  });
}

function showCommands(u: Unit) {
  mapScene.clearHighlights(); // #22-v8 回行動選單必清目標高亮，嚴禁紅格殘留
  showUnitCard(u); // 指令選單與左上資訊卡同步（查看敵軍後點回自己不殘留）
  const box = $('commands');
  // #22-v2 雙模式：獨立掃描武器欄4格，攻擊/治療可同時顯示，互不抑制
  const avail = actionAvailability(data, state.units, u);
  const hasItem = u.inventory.some((i) => { const d = data.weapons.get(i.itemId); return d?.type === 'item' && (d.healAmount ?? 0) > 0 && i.uses > 0; });
  box.innerHTML = '';
  const cmdSvg = (path: string) => `<svg class="cmd-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const mk = (ico: string, label: string, fn: () => void, disabled = false, cls = '') => {
    const b = document.createElement('button');
    b.className = `cmd-btn ${cls}`; b.disabled = disabled;
    b.innerHTML = `<span class="ico">${ico}</span><span>${label}</span>`;
    b.onclick = () => { unlockAudio(); fn(); };
    box.appendChild(b);
  };
  // #22-v6 只顯示當下可用指令，灰掉治療/傷藥不佔位擋道
  const labels = availableCommandLabels({ canAttack: avail.canAttack, canHeal: avail.canHeal, hasHealItem: hasItem, hp: u.hp, maxHp: u.maxHp });
  if (labels.includes('攻擊')) mk(cmdSvg('M4 20 L16 4 M13 3 L17 3 L17 7 M6 14 L10 18 M20 20 L8 4 M11 3 L7 3 L7 7'), '攻擊', () => startTarget('attack'), false, 'cmd-attack');
  if (labels.includes('治療')) mk(cmdSvg('M12 3 V21 M7 8 H17 M9 5 C9 2 15 2 15 5'), '治療', () => startTarget('heal'), false, 'cmd-heal');
  if (canSing(state, u).ok) {
    mk(cmdSvg('M9 17 A2.5 2 0 1 1 5 17 A2.5 2 0 1 1 9 17 M9 17 V6 L18 4 V15 M18 15 A2.5 2 0 1 1 14 15 A2.5 2 0 1 1 18 15'), '歌唱', () => startTarget('song'), false, 'cmd-heal');
  }
  if (labels.includes('傷藥')) mk(cmdSvg('M9 3 H15 V8 L18 12 V21 H6 V12 L9 8 Z M9 15 H15'), '傷藥', useItem, false, 'cmd-item');
  if (canUseAntidote(u, u.inventory)) {
    mk(cmdSvg('M10 3 H14 V7 L18 13 V20 H6 V13 L10 7 Z M9 14 L15 14 M12 11 L12 17'), '解毒', () => {
      const it = (u.items ?? u.inventory).find((i) => i.itemId === 'antidote' && i.uses > 0);
      const res = useAntidoteItem(u, it);
      if (!res.ok) { sfx.cancel(); toast(res.reason); return; }
      if (it && it.uses <= 0) {
        u.items = (u.items ?? []).filter((x) => x !== it);
        syncInventory(u);
      }
      sfx.heal();
      toast(`${u.name} 使用解毒藥，解除${res.removed.map((id) => STATUS_META[id].label).join('／')}`);
      hideCommands(); refreshHud();
      void afterAction(u);
    }, false, 'cmd-heal');
  }
  const statBoosterItem = (u.items ?? u.inventory).find((i) => {
    const d = data.weapons.get(i.itemId);
    return d?.effect === 'stat_booster' && i.uses > 0;
  });
  if (statBoosterItem) {
    const bDef = data.weapons.get(statBoosterItem.itemId)!;
    mk(cmdSvg('M12 3 L14.5 9.5 L21 12 L14.5 14.5 L12 21 L9.5 14.5 L3 12 L9.5 9.5 Z'), bDef.name, () => {
      const res = useStatBooster(data, u, statBoosterItem);
      if (!res.ok) { sfx.cancel(); toast(res.reason); return; }
      sfx.levelup();
      const summary = Object.entries(res.applied).map(([k, v]) => `${k.toUpperCase()} +${v}`).join('、');
      toast(`${u.name} 使用${bDef.name}，永久提升 ${summary}！`, 2800, 'gold');
      hideCommands(); refreshHud();
      void afterAction(u);
    }, false, 'cmd-item');
  }
  if (canOpenChest(state, u).ok) {
    mk(cmdSvg('M4 9 H20 V19 H4 Z M4 9 L7 5 H17 L20 9 M11 13 H13 V16 H11 Z'), '開箱', () => {
      const res = openChest(state, campaign, u);
      if (!res.ok) { sfx.cancel(); toast(res.reason); return; }
      sfx.coin();
      mapScene.syncProps(state);
      const itemName = res.itemId ? (data.weapons.get(res.itemId)?.name ?? res.itemId) : '';
      const parts = [itemName ? `獲得 ${itemName}${res.deliveredTo === 'convoy' ? '（送入倉庫）' : ''}` : '', res.gold > 0 ? `獲得 ${res.gold} G` : ''].filter(Boolean);
      toast(parts.join('、') || '開啟了寶箱！');
      finishUnit();
    }, false, 'cmd-item');
  } else if (chestAt(state, u.x, u.y)) {
    toast('需要寶箱鑰匙或潛行職業才可開箱', 2400);
  }
  if (canVisitVillage(state, u).ok) {
    mk(cmdSvg('M3 10.5 L12 3 L21 10.5 V20 H14 V14 H10 V20 H3 Z'), '拜訪', () => {
      const res = visitVillage(state, campaign, u);
      if (!res.ok) { sfx.cancel(); toast(res.reason); return; }
      sfx.coin();
      mapScene.syncProps(state);
      const itemName = res.itemId ? (data.weapons.get(res.itemId)?.name ?? res.itemId) : '';
      const parts = [itemName ? `獲得 ${itemName}${res.deliveredTo === 'convoy' ? '（送入倉庫）' : ''}` : '', res.gold > 0 ? `獲得 ${res.gold} G` : ''].filter(Boolean);
      toast(parts.join('、') || '拜訪了村莊！', 2600, 'gold');
      finishUnit();
    }, false, 'cmd-item');
  }
  if (canRescueMinerCage(state, u).ok) {
    mk(cmdSvg('M12 4 A4 4 0 1 0 12 12 A4 4 0 1 0 12 4 M5 20 C5 16 19 16 19 20 M16 7 L20 11 M20 7 L16 11'), '救援', () => {
      const res = rescueMinerCage(state, u);
      if (!res.ok) { sfx.cancel(); toast(res.reason); return; }
      sfx.confirm();
      mapScene.syncProps(state);
      toast(res.allRescued ? `全數礦工（${res.rescuedCount}/${res.totalCount}）已成功救出！` : `救出礦工俘虜（${res.rescuedCount}/${res.totalCount}）`);
      finishUnit();
    }, false, 'cmd-heal');
  }
  const tsukasaTalkTarget = data.chapter.id === 'chapter02' && u.charId === 'kai' && !hasStoryFlag(campaign, 'FLAG_RIVAL1_CH02_TALK')
    ? state.units.find((e) => e.charId === 'tsukasa' && e.alive && manhattan(u, e) <= 3)
    : undefined;
  if (tsukasaTalkTarget) {
    mk(cmdSvg('M4 5 H20 V16 H9 L4 20 Z'), '對話', async () => {
      sfx.confirm();
      hideCommands();
      setStoryFlag(campaign, 'FLAG_RIVAL1_CH02_TALK', true);
      if (data.dialogues.has('ch02_tsukasa_arrive')) await playDialogueById('ch02_tsukasa_arrive', 'story');
      toast('宿敵旗標達成：神城蒼真與黑羽 司隔空對話！', 2800, 'gold');
      finishUnit();
    }, false, 'cmd-heal');
  }
  const sakuTalkTarget = data.chapter.id === 'chapter04' && u.charId === 'ren' && !hasStoryFlag(campaign, 'FLAG_RIVAL2_CH04_REN_TALK')
    ? state.units.find((e) => e.charId === 'saku' && e.alive && manhattan(u, e) === 1)
    : undefined;
  if (sakuTalkTarget) {
    mk(cmdSvg('M4 5 H20 V16 H9 L4 20 Z'), '對話', async () => {
      sfx.confirm();
      hideCommands();
      setStoryFlag(campaign, 'FLAG_RIVAL2_CH04_REN_TALK', true);
      await playDialogueById('ch04_saku_ren_talk', 'story');
      toast('宿敵旗標達成：白石 蓮與霧島 朔對話！', 2800, 'gold');
      finishUnit();
    }, false, 'cmd-heal');
  }
  // W4-02：潛行警戒期間我方踏入警戒區（y <= alertLineY）立即解除警戒
  if (u.faction === 'player' && isStealthActive(state)) {
    const sc = state.data.chapter.stealthConfig;
    if (sc && u.y <= sc.alertLineY && triggerStealthAlert(state, 'line')) {
      toast('警報響起！敵軍已察覺潛行，中北段守軍轉為進攻！', 2600, 'gold');
    }
  }
  const adjGates = adjacentIronGates(state, u);
  if (adjGates.length > 0 && u.faction === 'player') {
    const gate = adjGates[0];
    if (canUnlockGate(state, u, gate.id).ok) {
      mk(cmdSvg('M7 11 V7 A5 5 0 0 1 17 7 V11 M5 11 H19 V21 H5 Z'), '開鎖', () => {
        const res = unlockGate(state, u, gate.id);
        if (!res.ok) { sfx.cancel(); toast(res.reason); return; }
        sfx.confirm();
        mapScene.syncProps(state);
        mapScene.syncUnits(state.units);
        toast(res.releasedUids.length ? '鐵柵門已開啟，牢內俘虜獲釋！' : '鐵柵門已開啟！', 2200, 'gold');
        finishUnit();
      }, false, 'cmd-item');
    }
    mk(cmdSvg('M4 20 L16 4 M13 3 L17 3 L17 7 M6 14 L10 18'), '破門', () => {
      const res = attackGate(state, u, gate.id);
      if (!res.ok) { sfx.cancel(); toast(res.reason); return; }
      sfx.hit();
      mapScene.syncProps(state);
      mapScene.syncUnits(state.units);
      toast(res.destroyed ? '鐵柵門已破壞，牢內俘虜獲釋！' : `對鐵柵門造成 ${res.damage} 傷害（剩餘 HP ${res.hpLeft}）`, 2200, 'gold');
      finishUnit();
    }, false, 'cmd-attack');
  }
  // W3-03／W4-02／W5-02：我方相鄰對話招募友軍 NPC（Ch.05 kotone／Ch.06 kenta、noah／Ch.07 ayaka 限定 kai）
  const recruitNpcTarget = state.units.find(
    (e) => e.faction === 'ally_npc' && e.alive && manhattan(u, e) === 1 && (
      e.charId === 'kotone' || e.charId === 'kenta' || e.charId === 'noah'
      || (e.charId === 'ayaka' && u.charId === 'kai')
    ),
  );
  if (recruitNpcTarget) {
    mk(cmdSvg('M4 5 H20 V16 H9 L4 20 Z'), '對話', async () => {
      sfx.confirm();
      hideCommands();
      if (recruitAllyOnTalk(state, u, recruitNpcTarget)) {
        if (recruitNpcTarget.charId === 'kotone' && data.dialogues.has('ch05_marcus_kotone')) {
          await playDialogueById('ch05_marcus_kotone', 'story');
        } else if (recruitNpcTarget.charId === 'ayaka' && data.dialogues.has('ch07_ayaka_arrive')) {
          await playDialogueById('ch07_ayaka_arrive', 'story');
        }
        toast(`${recruitNpcTarget.name} 加入我方隊伍！`, 2600, 'gold');
        mapScene.syncUnits(state.units);
      }
      finishUnit();
    }, false, 'cmd-heal');
  }
  const mioAureliaTarget = canTriggerMioAureliaTalk(state, campaign, u);
  if (mioAureliaTarget) {
    mk(cmdSvg('M4 5 H20 V16 H9 L4 20 Z'), '對話', async () => {
      sfx.confirm();
      hideCommands();
      const t = triggerMioAureliaClash(campaign);
      if (t.triggered && data.dialogues.has(t.dialogueId)) await playDialogueById(t.dialogueId, 'story');
      toast('宿敵旗標達成：月見里 澪與奧蕾莉亞正面交鋒！', 2800, 'gold');
      finishUnit();
    }, false, 'cmd-heal');
  }
  const veteransValhartTarget = canTriggerVeteransValhartTalk(state, campaign, u);
  if (veteransValhartTarget) {
    mk(cmdSvg('M4 5 H20 V16 H9 L4 20 Z'), '對話', async () => {
      sfx.confirm();
      hideCommands();
      const t = triggerVeteransValhartFlag(campaign);
      if (t.triggered && data.dialogues.has(t.dialogueId)) await playDialogueById(t.dialogueId, 'story');
      toast('宿敵旗標達成：老兵雙雄與瓦爾哈特對峙！', 2800, 'gold');
      finishUnit();
    }, false, 'cmd-heal');
  }
  const kaiTsukasaCh08Target = canTriggerKaiTsukasaCh08Talk(state, campaign, u);
  if (kaiTsukasaCh08Target) {
    mk(cmdSvg('M4 5 H20 V16 H9 L4 20 Z'), '對話', async () => {
      sfx.confirm();
      hideCommands();
      const t = triggerKaiTsukasaCh08Flag(campaign);
      if (t.triggered && data.dialogues.has(t.dialogueId)) await playDialogueById(t.dialogueId, 'story');
      toast('宿敵旗標達成：神城蒼真與黑羽 司正面對峙！', 2800, 'gold');
      finishUnit();
    }, false, 'cmd-heal');
  }
  const renSakuCh08Target = canTriggerRenSakuCh08Talk(state, campaign, u);
  if (renSakuCh08Target) {
    mk(cmdSvg('M4 5 H20 V16 H9 L4 20 Z'), '對話', async () => {
      sfx.confirm();
      hideCommands();
      const t = triggerRenSakuCh08Flag(campaign);
      if (t.triggered && data.dialogues.has(t.dialogueId)) await playDialogueById(t.dialogueId, 'story');
      toast('宿敵旗標達成：白石 蓮與霧島 朔正面對峙！', 2800, 'gold');
      finishUnit();
    }, false, 'cmd-heal');
  }
  const sealCmd = availableSealBreakCommand(state, campaign, u);
  if (sealCmd) {
    mk(cmdSvg('M12 2 L15 9 L22 12 L15 15 L12 22 L9 15 L2 12 L9 9 Z'), sealCmd.label, () => {
      sfx.confirm();
      hideCommands();
      const res = executeSealBreakStrike(state, campaign, u, sealCmd.target);
      if (res.ok) {
        toast(`${u.name} 發動「${res.label}」！成功解除 ${sealCmd.target.name} 的封印（鎖 HP=1）。`, 3200, 'gold');
        mapScene.syncUnits(state.units);
        refreshHud();
      } else {
        toast(res.reason);
      }
      finishUnit();
    }, false, 'cmd-seal-break');
  }
  const tradePartners = adjacentTradePartners(state, u);
  if (tradePartners.length > 0) {
    mk(cmdSvg('M4 8 H18 M14 4 L18 8 L14 12 M20 16 H6 M10 12 L6 16 L10 20'), '交換', () => {
      hideCommands();
      openTradeModal(u, tradePartners);
    }, false, 'cmd-item');
  }
  mk(cmdSvg('M7 3 H17 M7 21 H17 M8 3 C8 9 16 9 16 3 M8 21 C8 15 16 15 16 21'), '待機', () => finishUnit(), false, 'cmd-wait');
  mk(cmdSvg('M6 6 L18 18 M18 6 L6 18'), '取消', cancelToMove, false, 'cmd-cancel');
  box.style.display = 'flex';
  mode = 'command';
  refreshHud();
}
function hideCommands() { $('commands').style.display = 'none'; }

function selectUnit(u: Unit) {
  smartApproach = null;
  selected = u;
  origin = { x: u.x, y: u.y };
  remainingMov = u.mov;
  showUnitCard(u);
  sfx.confirm();
  enterMoveSelect();
}

function enterMoveSelect() {
  if (!selected) return;
  mode = 'move';
  moveTiles = movementRange(data, data.chapter, state.units, selected, remainingMov);
  const moveSet = new Set(moveTiles.keys());
  // #22-v2 移動預覽：紅=全部合法攻擊武器射程聯集、綠=全部合法法杖射程聯集（各自最大射程）
  const preview = actionPreviewTiles(data, selected, moveTiles.values(), data.chapter.map.width, data.chapter.map.height);
  for (const k of moveSet) { preview.attack.delete(k); preview.heal.delete(k); }
  // #22-v8 補師選取提示：一鍵可達的受傷友軍格翠綠框+十字
  const healMarkers = new Set<string>();
  if (legalWeaponOptions(data, selected, 'heal').length > 0) {
    for (const ally of state.units) {
      if (ally.alive && ally.faction === selected.faction && ally.uid !== selected.uid && ally.hp < ally.maxHp
        && findBestApproachTile(data, data.chapter, state.units, selected, ally, 'heal'))
        healMarkers.add(`${ally.x},${ally.y}`);
    }
  }
  mapScene.setHighlights(moveSet, preview.attack, preview.heal, healMarkers);
  refreshHud();
}

function cancelToMove() {
  if (!selected || !origin) return;
  selected.x = origin.x; selected.y = origin.y;
  remainingMov = selected.mov;
  hideCommands();
  sfx.cancel();
  enterMoveSelect();
  mapScene.syncUnits(state.units, selected.uid);
}

function deselect() {
  smartApproach = null;
  selected = null; origin = null; pendingTarget = null;
  mapScene.clearHighlights();
  hideCommands();
  showUnitCard(null);
  mode = 'idle';
  refreshHud();
}

/** #22-v8 後悔切檢視：取消我方選取，立即顯示敵人速查卡＋紅區威脅範圍，不跳錯誤鎖死。 */
function inspectEnemy(u: Unit) {
  smartApproach = null; selected = null; origin = null; pendingTarget = null;
  hideCommands();
  mode = 'idle';
  mapScene.setHighlights(new Set(), threatRange(data, data.chapter, state.units, u));
  showUnitCard(u);
  sfx.cursor();
  refreshHud();
}
async function moveSelectedTo(tile: { x: number; y: number; cost: number; path: Pos[] }) {
  if (!selected) return;
  mode = 'battle'; // 鎖輸入（借用）
  mapScene.clearHighlights();
  sfx.move();
  const cost = pathCost(data, data.chapter, selected, tile.path);
  await mapScene.animateMove(selected, tile.path);
  selected.x = tile.x; selected.y = tile.y;
  remainingMov = Math.max(0, remainingMov - cost);
  mapScene.syncUnits(state.units, selected.uid);
  showUnitCard(selected);
  showCommands(selected);
}

function startTarget(action: 'attack' | 'heal' | 'song') {
  if (!selected) return;
  pendingAction = action;
  mode = 'target';
  const avail = actionAvailability(data, state.units, selected);
  if (action === 'song') {
    pendingHealWeaponIndex = null;
    const targets = songTargetsInRange(state, selected);
    mapScene.setHighlights(new Set(), new Set(), new Set(targets.map((t) => `${t.x},${t.y}`)));
    const box = $('commands');
    box.innerHTML = '';
    const cancel = document.createElement('button');
    cancel.className = 'cmd-btn cmd-cancel'; cancel.innerHTML = '<span class="ico">✕</span>取消';
    cancel.onclick = () => { unlockAudio(); sfx.cancel(); mapScene.clearHighlights(); showCommands(selected!); };
    box.appendChild(cancel);
    box.style.display = 'flex';
    toast('選擇要再行動的已行動友軍', 1500);
    refreshHud();
    return;
  }
  if (action === 'heal') {
    const staves = avail.healWeapons;
    // 預選：目前主手法杖（若合法）→ 第一把能治到人的 → 第一把
    const chosen = staves.find((o) => o.index === pendingHealWeaponIndex)
      ?? staves.find((o) => o.equipped)
      ?? staves.find((o) => targetsForWeapon(data, state.units, selected!, o.weapon).length > 0)
      ?? staves[0];
    pendingHealWeaponIndex = chosen?.index ?? null;
    const targets = chosen ? targetsForWeapon(data, state.units, selected, chosen.weapon) : [];
    mapScene.setHighlights(new Set(), new Set(), new Set(targets.map((t) => `${t.x},${t.y}`)));
    // 法杖切換列：多杖並列，點選即重算綠格；確認目標才自動裝備選中杖
    const box = $('commands');
    box.innerHTML = '';
    const label = document.createElement('span');
    label.className = 'cmd-switch-label'; label.textContent = '治療杖';
    box.appendChild(label);
    for (const o of staves) {
      const b = document.createElement('button');
      b.className = `cmd-btn cmd-staff-btn ${o.index === pendingHealWeaponIndex ? 'selected' : ''}`;
      b.dataset.healWeapon = String(o.index);
      b.innerHTML = `<span class="ico">✚</span>${o.weapon.name} ${o.weapon.range[0]}~${o.weapon.range[1]}　${o.item.uses}/${o.weapon.uses}`;
      b.onclick = () => { unlockAudio(); pendingHealWeaponIndex = o.index; sfx.cursor(); startTarget('heal'); };
      box.appendChild(b);
    }
    const cancel = document.createElement('button');
    cancel.className = 'cmd-btn'; cancel.innerHTML = '<span class="ico">✕</span>取消';
    cancel.onclick = () => { unlockAudio(); sfx.cancel(); pendingHealWeaponIndex = null; showCommands(selected!); };
    box.appendChild(cancel);
    box.style.display = 'flex';
    toast(`選擇治療對象（${chosen?.weapon.name ?? '法杖'}）`, 1500);
  } else {
    pendingHealWeaponIndex = null;
    mapScene.setHighlights(new Set(), new Set(avail.attackTargets.map((t) => `${t.x},${t.y}`)));
    // #22-v8 攻擊目標選取必有 × 取消：穩定退回行動選單並清高亮（舊版hideCommands無取消鈕）
    const box = $('commands');
    box.innerHTML = '';
    const cancel = document.createElement('button');
    cancel.className = 'cmd-btn cmd-cancel'; cancel.innerHTML = '<span class="ico">✕</span>取消';
    cancel.onclick = () => { unlockAudio(); sfx.cancel(); mapScene.clearHighlights(); showCommands(selected!); };
    box.appendChild(cancel);
    box.style.display = 'flex';
    toast('選擇攻擊目標', 1500);
  }
  refreshHud();
}


/** #22-v5 一鍵智慧移位：點敵/傷友自動落腳＋暫切武器，進預測/治療確認；傳統流程完全保留。 */
async function smartApproachTo(clicked: Unit, kind: 'attack' | 'heal') {
  if (!selected) return;
  const actor = selected;
  if (kind === 'attack' && legalWeaponOptions(data, actor, 'attack').length === 0) {
    showUnitCard(actor); sfx.cancel(); // #22-v6 補師僅持法杖：明確提示且保持選中/藍格/速查一致，不分裂
    toast(NO_ATTACK_WEAPON_MESSAGE, 1800);
    return;
  }
  const plan = findBestApproachTile(data, data.chapter, state.units, actor, clicked, kind);
  if (!plan) {
    showUnitCard(actor); sfx.cancel();
    toast(kind === 'attack' ? '移動範圍內無可攻擊落腳格' : '移動範圍內無可治療落腳格', 1800);
    return;
  }
  smartApproach = { kind, actorUid: actor.uid, targetUid: clicked.uid,
    origin: { x: actor.x, y: actor.y }, equippedWeaponIndex: actor.equippedWeaponIndex, chosenIndex: plan.index };
  origin = { x: actor.x, y: actor.y };
  equipWeaponAt(actor, plan.index); // 暫切（返回還原）
  if (plan.tile.x !== actor.x || plan.tile.y !== actor.y) {
    mode = 'battle'; // 鎖輸入（借用）
    mapScene.clearHighlights(); hideCommands(); sfx.move();
    const cost = pathCost(data, data.chapter, actor, plan.tile.path);
    await mapScene.animateMove(actor, plan.tile.path);
    actor.x = plan.tile.x; actor.y = plan.tile.y;
    remainingMov = Math.max(0, actor.mov - cost);
    mapScene.syncUnits(state.units, actor.uid);
  } else remainingMov = actor.mov;
  showUnitCard(actor);
  if (kind === 'attack') showForecast(clicked);
  else showHealConfirm(clicked);
}
/** 一鍵返回：退原格、還原裝備、保持選中移動狀態、不耗行動。 */
function cancelSmartApproach(): boolean {
  if (!smartApproach || !selected || selected.uid !== smartApproach.actorUid) return false;
  restoreSmartApproach(selected, smartApproach.origin, smartApproach.equippedWeaponIndex);
  origin = { ...smartApproach.origin };
  smartApproach = null;
  remainingMov = selected.mov;
  const fc = $('forecast'); fc.style.display = 'none'; fc.innerHTML = '';
  $('stage').classList.remove('in-forecast');
  hideCommands(); sfx.cancel();
  showUnitCard(selected);
  enterMoveSelect();
  mapScene.syncUnits(state.units, selected.uid);
  return true;
}
/** #22-v5 治療確認：預計回復後 HP＋切杖列＋確認/返回（返回走一鍵還原）。 */
function showHealConfirm(target: Unit) {
  if (!selected) return;
  const healer = selected;
  mode = 'forecast';
  mapScene.clearHighlights(); hideCommands();
  const confirmStaff = equippedWeapon(data, healer); const amount = Math.min(healAmountForWeapon(healer, confirmStaff), target.maxHp - target.hp); // #22-v11 依實際選中法杖
  const staves = legalWeaponOptions(data, healer, 'heal');
  const dist = manhattan(healer, target);
  const chips = staves.map((o) => {
    const inRange = dist >= o.weapon.range[0] && dist <= o.weapon.range[1];
    return `<button class="fc-weapon-btn ${o.equipped ? 'equipped' : ''}" data-heal-staff="${o.index}" ${inRange ? '' : 'disabled'}>
      <span class="fc-wname">${weaponTypeSvg(o.weapon.type)}${o.weapon.name}</span>
      <span class="fc-wmeta"><span class="fc-dur">${o.item.uses}/${o.weapon.uses}</span>${inRange ? '' : '<span class="fc-badge lock">射程外</span>'}</span></button>`;
  }).join('');
  const el = $('forecast');
  el.innerHTML = `<div id="fc-dock" class="heal-confirm-dock">
    <div class="fc-dock-main">
      <div class="fc-dock-eyebrow">治療確認</div>
      <div class="heal-confirm-line">${healer.name} → ${target.name}　HP ${target.hp} ▶ ${target.hp + amount}<small>（預計回復 +${amount}）</small></div>
      <div class="fc-dock-weapons" style="--fc-count:${Math.max(1, staves.length)}">${chips}</div>
    </div>
    <div id="fc-actions">
      <button class="fc-go-btn" id="heal-go">確認治療</button>
      <button class="fc-back-btn" id="heal-back">返回</button>
    </div></div>`;
  el.style.display = 'block';
  $('stage').classList.add('in-forecast');
  el.querySelectorAll('[data-heal-staff]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      if (equipWeaponAt(healer, Number((b as HTMLElement).dataset.healStaff))) {
        sfx.confirm(); showUnitCard(healer); showHealConfirm(target);
      }
    };
  });
  $('heal-go').onclick = () => {
    smartApproach = null;
    el.style.display = 'none'; el.innerHTML = '';
    $('stage').classList.remove('in-forecast');
    void doHeal(healer, target);
  };
  $('heal-back').onclick = () => { if (!cancelSmartApproach()) { el.style.display = 'none'; $('stage').classList.remove('in-forecast'); showCommands(healer); } };
  sfx.cursor();
}

function showForecast(target: Unit) {
  if (!selected) return;
  const wasForecast = mode === 'forecast' && pendingTarget?.uid === target.uid;
  pendingTarget = target;
  mode = 'forecast';
  partyDrawerOpen = false; // #22-v7 預測卡隱藏抽屜/速查/小地圖/底HUD（CSS in-forecast）
  clearToast(); // #22-v8 預測卡開啟隱藏「選擇攻擊目標」提示條
  mapScene.clearHighlights();
  const fc = forecast(data, data.chapter, selected, target, state.units);
  const fcExtra = forecastExtraInfo(data, selected, target, fc, campaign.mode ?? 'casual');
  const w = equippedWeapon(data, selected);
  const sgn = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  const panel = (u: Unit, side: typeof fc.attacker | null, cls: string, hpAfterOverride?: number) => {
    const uw = equippedWeapon(data, u);
    const m = side?.mods;
    const triCls = !m || m.triangleHit === 0 ? 'fc-mod-none' : m.triangleHit > 0 ? 'fc-mod-good' : 'fc-mod-bad';
    const ownTerr = terrainAt(data, data.chapter, u.x, u.y); // 面板一律顯示該單位自己所在格地形（mods.targetTerrain是對手地形，勿貼錯側）
    const terGood = ownTerr.avoidBonus > 0 || ownTerr.defBonus > 0;
    const terrainDiv = `<div class="fc-mod ${terGood ? 'fc-mod-good' : 'fc-mod-none'}">地形 ${ownTerr.name} 迴避${sgn(ownTerr.avoidBonus)} 防${sgn(ownTerr.defBonus)}</div>`;
    const isLeft = cls === 'left';
    const skillsList = isLeft ? fcExtra.attackerSkills : fcExtra.defenderSkills;
    const skillChips = skillsList.slice(0, 2).map((sk) => `<span class="fc-skill-chip">◆${sk.name} ${sk.chance}%</span>`).join('');
    const starChip = m && m.killStars > 0 ? `<span class="fc-star-chip">${'★'.repeat(m.killStars)} 命+${m.killStarHit}/必+${m.killStarCrit}</span>` : '';
    const supChip = m && m.supportPartners.length > 0 ? `<span class="fc-sup-chip">🤝 支援(${m.supportPartners.join('・')})</span>` : '';
    const warnChips = isLeft
      ? `${fcExtra.lethalWarning ? `<span class="fc-warn-chip lethal">⚠ ${fcExtra.lethalClassic ? '致命陣亡危險' : '致死危險'}</span>` : ''}${fcExtra.attackerWeaponBreak ? '<span class="fc-warn-chip break">⚠ 耐久將歸零</span>' : ''}`
      : `${fcExtra.bossLockHint ? `<span class="fc-warn-chip lock">🔒 ${fcExtra.bossLockHint}</span>` : ''}`;
    const extraDiv = (skillChips || starChip || supChip || warnChips) ? `<div class="fc-extra-row">${skillChips}${starChip}${supChip}${warnChips}</div>` : '';
    const mods = m ? `
        <div class="fc-mod ${triCls}">相剋 ${m.triangleHit === 0 ? '無' : `命中${sgn(m.triangleHit)} 傷害${sgn(m.triangleDmg)}`}</div>
        ${m.effective ? '<div class="fc-effective-badge">特效</div>' : ''}
        ${terrainDiv}${extraDiv}`
      : `<div class="fc-mod fc-mod-none">不能反擊</div>${terrainDiv}${extraDiv}`;
    return `
    <div class="fc-panel ${cls}">
      <img src="${portraitUrl(u)}" alt="" style="${portraitStyle(u.charId, 'bust')}">
      <div class="fc-band">Lv.${u.level}　${u.name}${debugTraitBadges(u).map((b) => `<span class="debug-trait-badge">${b}</span>`).join('')}</div>
      ${forecastStatsHtml({ hp: u.hp, hpAfter: side ? side.hpAfter : (hpAfterOverride ?? u.hp),
        damage: side ? side.damage : null, strikes: side?.strikes,
        hit: side ? side.hit : null, crit: side ? side.crit : null, spd: getEffectiveSpeed(u, uw) })}
        <div class="fc-weapon-name">${uw ? `${weaponTypeSvg(uw.type)} ${uw.name}　射程 ${uw.range[0]}-${uw.range[1]}` : '無裝備武器'}</div>${mods}
      </div>
    </div>`;
  };
  const el = $('forecast');
  const dist = manhattan(selected, target);
  if (!wasForecast || !forecastBaselineWeaponId) forecastBaselineWeaponId = w?.id ?? null;
  const options = forecastWeaponOptions(data, selected, dist, target).slice(0, 4);
  const baseline = forecastBaselineWeaponId ? data.weapons.get(forecastBaselineWeaponId) ?? w : w;
  const compareRows = w ? compareWeapons(data, selected, baseline, w, target) : [];
  const dock = forecastDockModel(options, compareRows);
  const chips = options.map((o) => {
    const why = o.locked ? o.lockReason : o.inRange ? '' : '射程外';
    const badges = `${o.effective ? '<span class="fc-badge eff">特效</span>' : ''}${o.triangle === 'advantage' ? '<span class="fc-badge adv">▲優</span>' : o.triangle === 'disadvantage' ? '<span class="fc-badge dis">▼劣</span>' : ''}${why ? `<span class="fc-badge lock">${why}</span>` : ''}`;
    return `<button class="fc-weapon-btn ${o.equipped ? 'equipped' : ''} ${o.locked ? 'locked' : ''} ${o.weapon.exclusiveCharId ? 'exclusive' : ''}" data-fc-weapon="${o.index}" ${o.inRange ? '' : 'disabled'} title="威力${o.weapon.might} 命中${o.weapon.hit} 必殺${o.weapon.crit} 射程${o.weapon.range[0]}-${o.weapon.range[1]} 需Wlv ${o.weapon.reqWlv ?? 1}">
      <span class="fc-wname">${weaponTypeSvg(o.weapon.type)}${o.weapon.exclusiveCharId ? '<span class="fc-star">☆</span>' : ''}${o.weapon.name}</span>
      <span class="fc-wmeta"><span class="fc-dur">${o.item.uses}/${o.weapon.uses}</span>${badges}</span></button>`;
  }).join('');
  const isBaselineWeapon = !!w && !!baseline && w.id === baseline.id && compareRows.every((r) => r.diff === 0);
  const compareStrip = (dock.showCompare || isBaselineWeapon) ? `<div class="fc-compare-strip">${dock.compareRows.map((r) =>
    `<span class="fc-cmp-item">${r.label} <b>${r.next.replace('~', '-')}</b>${r.arrow ? `<span class="fc-diff ${r.arrow === '▲' ? 'up' : 'down'}">${r.arrow}${Math.abs(r.diff)}</span>` : ''}</span>`).join('')}${isBaselineWeapon ? '<span class="fc-current-equip">(目前裝備)</span>' : ''}</div>` : '';
  el.innerHTML = `${panel(selected, fc.attacker, 'left')}${panel(target, fc.defender, 'right', fc.defenderHpAfter)}
    <div id="fc-dock">
      <div class="fc-dock-main">
        <div class="fc-init-bar">${fcExtra.initiativeLabel}</div>
        <div class="fc-dock-eyebrow">切換武器</div>
        <div class="fc-dock-weapons" style="--fc-count:${Math.max(1, dock.count)}">${chips || `<span class="fc-single-weapon">${w ? `${weaponTypeSvg(w.type)}${w.name}` : '攻擊'}</span>`}</div>
        ${compareStrip}
      </div>
      <div id="fc-actions">
        <button class="fc-go-btn" id="fc-go">開戰</button>
        <button class="fc-back-btn" id="fc-back">返回</button>
      </div>
    </div>`;
  el.style.display = 'block';
  $('stage').classList.add('in-forecast');
  $('fc-go').onclick = () => {
    const startCombat = () => {
      smartApproach = null; forecastBaselineWeaponId = null; el.style.display = 'none'; $('stage').classList.remove('in-forecast');
      void doBattle(selected!, target);
    };
    const guard = ch10KannazukiKillGuard(state, campaign, target, fc.defenderHpAfter);
    if (guard.shouldWarn) {
      openConfirmModal(guard.message, startCombat, guard.title, '仍要開戰');
      return;
    }
    startCombat();
  };
  $('fc-back').onclick = () => { forecastBaselineWeaponId = null; if (cancelSmartApproach()) return; el.style.display = 'none'; $('stage').classList.remove('in-forecast'); sfx.cancel(); showUnitCard(selected!); showCommands(selected!); };
  // 戰前即時切換武器：只移裝備金框、槽位順序不變，重算預測面板
  el.querySelectorAll('[data-fc-weapon]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      if (equipWeaponAt(selected!, Number((b as HTMLElement).dataset.fcWeapon))) {
        sfx.confirm();
        showUnitCard(selected!); // 同步數值卡/武器條（預測中隱藏，返回即見新裝備）
        showForecast(target);
      }
    };
  });
  sfx.cursor();
}

/** #15-v2 HP數字+血條連續滾動：傷250ms/治療420ms，單調、終值精準停targetHpAfter，殘血條保留延遲追扣。 */
const hudRollToken = new Map<string, number>();
const hudRollShown = new Map<string, number>();
function rollHudHp(uid: string, from: number, to: number, maxHp: number, kind: 'init' | 'damage' | 'heal') {
  const token = (hudRollToken.get(uid) ?? 0) + 1;
  hudRollToken.set(uid, token);
  const num = document.querySelector(`[data-hp="${uid}"]`);
  const bar = document.querySelector(`[data-bar="${uid}"]`) as HTMLElement | null;
  const trail = document.querySelector(`[data-trail="${uid}"]`) as HTMLElement | null;
  const paint = (v: number) => {
    hudRollShown.set(uid, v);
    if (num) num.textContent = String(v);
    const pct = `${Math.max(0, v / maxHp * 100)}%`;
    if (bar) { bar.style.transition = 'none'; bar.style.width = pct; }
    if (trail && kind !== 'damage') { trail.style.transition = 'none'; trail.style.width = pct; }
  };
  if (kind === 'damage' && trail) { // 殘血底條停140ms後320ms追至最終值
    trail.style.transition = 'width .32s ease .14s';
    trail.style.width = `${Math.max(0, to / maxHp * 100)}%`;
  }
  if (kind === 'init' || from === to) { paint(to); return; }
  const ms = kind === 'heal' ? HP_ROLL_MS.heal : HP_ROLL_MS.damage;
  const t0 = performance.now();
  const step = (now: number) => {
    if (hudRollToken.get(uid) !== token) return; // 新一擊取消舊滾動，以中間值續滾
    const t = Math.min(1, (now - t0) / ms);
    paint(hpRollValue(from, to, t));
    if (t < 1) requestAnimationFrame(step);
    else paint(to); // 終值精準
  };
  requestAnimationFrame(step);
}
function battleHud(attacker: Unit, defender: Unit, fcHit: [number, number], fcCrit: [number, number], canCounter = true, hpInit?: Map<string, number>) {
  const el = $('battle-hud'); el.classList.remove('heal-hud');
  const side = (u: Unit, cls: string, hit: number, crit: number, noCounter = false) => {
    const uw = equippedWeapon(data, u);
    return `
    <div class="bh-side ${cls}">
      <div class="bh-dia"><img src="${portraitUrl(u)}" alt="" style="${portraitStyle(u.charId, 'face')}"></div>
      <div>
        <div class="bh-name">${battleHudName(u.name, classLabelForUnit(u, data.classes.get(u.classId)?.name ?? '', data.classes.get(u.classId)))}${debugTraitBadges(u).map((b) => `<span class="debug-trait-badge">${b}</span>`).join('')}</div>
        <div class="bh-hpnum">HP <span data-hp="${u.uid}">${Math.max(0, hpInit?.get(u.uid) ?? u.hp)}</span>/${u.maxHp}</div>
        <div class="bh-bar"><b class="damage-trail" data-trail="${u.uid}" style="width:${Math.max(0, (hpInit?.get(u.uid) ?? u.hp) / u.maxHp * 100)}%"></b><i data-bar="${u.uid}" style="width:${Math.max(0, (hpInit?.get(u.uid) ?? u.hp) / u.maxHp * 100)}%"></i></div>
        <div class="bh-meta">SKILL ${u.skillIds.map(() => '◆').join(' ') || '—'}　HIT ${hit}%　CRT ${crit}%</div>
        <div class="bh-meta">${uw ? weaponTypeSvg(uw.type)+' '+uw.name : '無裝備'}${noCounter ? '　不可反擊' : ''}</div>
      </div>
    </div>`;
  };
  // 固定站位 HUD：敵左我右（同陣營攻擊者在右），與戰鬥場一致不隨攻守翻轉
  const sides = battleSides(attacker.faction, defender.faction);
  const entries = [
    { u: attacker, cls: sides.attacker, hit: fcHit[0], crit: fcCrit[0], noCounter: false },
    { u: defender, cls: sides.defender, hit: fcHit[1], crit: fcCrit[1], noCounter: !canCounter },
  ].sort((a, b) => (a.cls === 'left' ? 0 : 1) - (b.cls === 'left' ? 0 : 1));
  el.innerHTML = entries.map((e) => side(e.u, e.cls, e.hit, e.crit, e.noCounter)).join('');
  el.classList.remove('bh-fade-in'); void el.offsetWidth; el.classList.add('bh-fade-in'); // #23-C 與舞台同步淡入
  el.style.display = 'block';
}
function updateBattleHud(units: Unit[]) {
  for (const u of units) {
    const num = document.querySelector(`[data-hp="${u.uid}"]`);
    const bar = document.querySelector(`[data-bar="${u.uid}"]`) as HTMLElement | null;
    // hp 已在 core 結算，這裡用事件的 hpAfter 逐擊更新，見 doBattle
    if (num && bar) { /* placeholder, updated per strike */ }
  }
}

const cutInCounts = new Map<string, number>();
async function showCutIn(unit: Unit, rawSkillName: string, weapon?: { type?: string; id?: string; name?: string; element?: string } | null) {
  const ult = ultStyleOf(data.characters.get(unit.charId)); // #25-A ultStyle資料驅動
  if (!shouldShowCutIn(data.characters.get(unit.charId))) return; // 雜魚無Cut-in
  enterBattlePresentation(); // #22-v6 Cut-in 同屬戰鬥演出，地圖覆蓋層全隱
  const skillName = cutInSkillName(rawSkillName, weapon ?? equippedWeapon(data, unit)); // #22-v3 落雷=雷霆轟鳴等依元素
  const ck = `${unit.uid}:${skillName}`;
  const count = (cutInCounts.get(ck) ?? 0) + 1; cutInCounts.set(ck, count); // #16 同場同招第2次縮半長
  const el = $('cutin');
  const theme = unit.charId === 'sister_mio'
    ? 'linear-gradient(100deg,rgba(255,210,80,.85),rgba(120,255,160,.75))'
    : `linear-gradient(100deg,${unit.colorTheme}dd,rgba(80,220,255,.75))`;
  const isMio = unit.charId === 'mio';
  const hero = skillName === '聖光奇蹟' ? null : heroSkillPlan(unit.charId, skillName);
  const tierCls = ult.tier === 'boss' ? ' ci-band-boss' : unit.charId === 'lise' ? ' ci-band-lise' : '';
  el.innerHTML = `<div class="ci-dark"></div><div class="ci-shards">${'<i></i>'.repeat(14)}</div>
    <div class="ci-band${isMio ? ' ci-band-mio' : ''}${tierCls}"><div class="ci-speed${isMio ? ' ci-speed-mio' : ''}"${hero ? ` style="background:${hero.speedCss}"` : ''}></div>${isMio ? '<div class="ci-mio-slash"></div><div class="ci-moon"></div>' : ''}<img class="ci-img ci-img-${unit.charId}" src="${portraitUrl(unit)}" alt="" style="${portraitStyle(unit.charId, 'cutin')};--ci-offset-y:${ult.cutinOffsetY}%"><div class="ci-tint" style="background:${theme}"></div><div class="ci-edge"></div></div>
    <div class="ci-user">${unit.name}</div><div class="ci-name${isMio ? ' ci-name-mio' : ''}"${hero ? ` style="${hero.nameCss}"` : ''}>${cutInQuoteFor(unit.charId, skillName, ult.quote || hero?.line)}</div>`;
  el.style.display = 'block';
  duckHold(0.30); // Cut-in 瞬間 BGM 壓至30%，命中後0.4s恢復
  sfx.cutin(); // 滑入同步閃光キラーン
  await wait(1150 * cutInDurationScale(count));
  el.style.display = 'none';
}

async function showLevelUps(unit: Unit, results: LevelUpResult[]) {
  $('stage').classList.add('in-levelup');
  const keys = ['hp', 'str', 'mag', 'skl', 'spd', 'lck', 'def', 'res', 'cha', 'con'] as const;
  for (const r of results) {
    const after = r.statsAfter ?? { ...unit.stats, hp: unit.maxHp };
    const el = $('levelup');
    const promoHtml = (() => {
      if (!r.promoted) return '';
      const cls = data.classes.get(unit.classId);
      const line = resolvePromotionLine(unit, cls);
      const title = line[r.promoted.tier - 1] ?? `T${r.promoted.tier}`;
      const unlockParts: string[] = [];
      if (r.promoted.unlockedWeapons?.length) {
        unlockParts.push(`解鎖武器：${r.promoted.unlockedWeapons.map((w) => WEAPON_TYPE_NAMES[w] ?? w).join('、')}`);
      }
      if (r.promoted.unlockedSkills?.length) {
        unlockParts.push(`習得技能：${r.promoted.unlockedSkills.map((id) => data.skills.get(id)?.name ?? id).join('、')}`);
      }
      const sub = unlockParts.length ? `<div style="font-size:12px;color:#fde68a;margin-top:2px">${unlockParts.join('｜')}</div>` : '';
      return `<div class="lu-promo" style="margin:6px 0 8px;padding:6px 10px;border-radius:8px;border:1px solid #f5c542;background:rgba(133,77,14,0.35);color:#fef08a;font-weight:700">★ 自動晉階 T${r.promoted.tier}：${title}（Wlv +${r.promoted.wlvBonus}）${sub}</div>`;
    })();
    el.innerHTML = `<div class="lu-panel"><h2>${r.promoted ? 'CLASS PROMOTION!' : 'LEVEL UP!'}</h2>
      <div class="gain">${unit.name}　Lv.${r.level - 1} ▶ <b>Lv.${r.level}</b></div>${promoHtml}
      <div class="lu-grid">${keys.map((k) => {
        const gain = r.gains[k] ?? 0;
        return `<div class="lu-stat" data-stat="${k}"><span class="lu-dia"></span>
          <span class="lu-label">${statNames[k]}</span>
          <span class="lu-val">${after[k] - gain}</span>
          <span class="lu-gain">${gain ? `+${gain}` : ''}</span></div>`;
      }).join('')}</div>
      <div class="lu-stat lu-wlv ${r.wlvGain ? 'lit' : ''}" data-stat="wlv"><span class="lu-dia"></span>
        <span class="lu-label">Wlv 武器等級</span><span class="lu-val">${(r.wlvAfter ?? unit.wlv ?? 1) - (r.wlvGain ?? 0)}${r.wlvGain ? ` ▶ ${r.wlvAfter}` : ''}</span>
        <span class="lu-gain">${r.wlvGain ? `+${r.wlvGain}` : ''}</span></div>
      <div style="margin-top:10px;color:#8df3ff">點擊繼續</div></div>`;
    el.style.display = 'flex'; // 全屏遮罩容器 flex 置中面板（#06）
    sfx.levelup();
    let skipped = false;
    let animDone = false;
    const clickP = new Promise<void>((resolve) => {
      el.onclick = () => { if (!animDone && !skipped) skipped = true; else resolve(); };
    });
    // 逐項點亮金色 +1/+2，se_ding 同步加值
    let dingIdx = 0;
    for (const k of keys) {
      const gain = r.gains[k] ?? 0;
      if (!gain) continue;
      if (!skipped) await wait(300);
      const row = el.querySelector(`[data-stat="${k}"]`)!;
      row.classList.add('lit');
      (row.querySelector('.lu-val') as HTMLElement).textContent = String(after[k]);
      sfx.ding(dingIdx++);
    }
    if (!Object.values(r.gains).some((v) => (v ?? 0) > 0) && !r.wlvGain) {
      el.querySelector('.lu-grid')!.insertAdjacentHTML('afterend', '<div class="gain">能力沒有提升…</div>');
    }
    animDone = true;
    await Promise.race([clickP, wait(5200)]);
    el.onclick = null;
    el.style.display = 'none';
  }
  $('stage').classList.remove('in-levelup');
  refreshHud(); // #14 升級結算後立即刷新隊伍清單（level/maxHp已由gainExp寫回unit）
  if (selected?.uid === unit.uid || inspectedUnit?.uid === unit.uid) showUnitCard(unit); // 速查卡同步新LV/HP
}

async function playBossTalk(challengerId = 'kai', bossId = 'boss_garem') {
  const def = data.chapter.dialogues?.boss ? data.dialogues.get(data.chapter.dialogues.boss) : undefined;
  if (!def) return;
  const el = $('boss-talk');
  const hud = $('battle-hud');
  const hudPrevDisplay = hud.style.display;
  hud.style.display = 'none'; // Boss 對話期間隱藏戰鬥 HUD，立繪不蓋巴頓血條（#06）
  $('stage').classList.add('in-boss-talk');
  for (const line of bossTalkLines(def.lines, challengerId, bossId)) {
    const speaker = line.speaker ? data.characters.get(line.speaker) : undefined;
    const side = line.side ?? (speaker?.faction === 'enemy' ? 'right' : 'left');
    el.innerHTML = `${line.speaker && portraitUrlById(line.speaker)
      ? `<span class="bt-portrait-wrap ${side}"><img src="${portraitUrlById(line.speaker)}" alt="" style="${portraitStyle(line.speaker, 'dialogue')}${dialogueFlipStyle(line.speaker, side as 'left' | 'right')}"></span>` : ''}
      <div class="bt-box"><div class="bt-name">${speaker?.name ?? ''}</div>
      <div class="bt-text">${line.text}</div><div class="bt-next">點擊繼續 ▼</div></div>`;
    el.style.display = 'block';
    await new Promise<void>((resolve) => {
      const t = setTimeout(resolve, 3600);
      el.onclick = () => { clearTimeout(t); resolve(); };
    });
  }
  el.onclick = null;
  el.style.display = 'none';
  $('stage').classList.remove('in-boss-talk');
  hud.style.display = hudPrevDisplay; // 對話結束恢復戰鬥 HUD
}

const deathQuoteShown = new Set<string>();
/** #19 具名角色陣亡遺言：藏battle-hud→BGM duck至40%→立繪遺言框（我藍銀/敵暗紅）點擊逐句。
 *  點完回傳，呼叫端才消散480ms→EXP/勝敗；同角色單次陣亡只播一次（debug預覽force除外）。 */
async function playDeathQuote(unit: Unit, opts?: { inBattle?: boolean; force?: boolean }): Promise<boolean> {
  const quote = deathQuoteFor(unit);
  if (!quote) return false;
  if (!opts?.force && deathQuoteShown.has(unit.uid)) return false;
  deathQuoteShown.add(unit.uid);
  const el = $('boss-talk');
  const hud = $('battle-hud');
  const hudPrev = hud.style.display;
  if (opts?.inBattle) hud.style.display = 'none'; // 立繪不蓋血條
  $('stage').classList.add('in-boss-talk');
  // #20 敵我分流：我方→戰BGM180ms淡靜+冷灰壓暗+哀傷輓歌；敵方Boss→只duck40%不播哀傷曲
  const allyDeath = allyDeathBgmFor(unit.faction) !== null;
  const deathDim = document.getElementById('death-dim');
  if (allyDeath) {
    playAllyDeathBgm();
    if (deathDim) { deathDim.style.opacity = String(ALLY_DEATH_BGM.dimAlpha); }
  } else duckHold(DEATH_DUCK_RATIO);
  const side = quote.faction === 'enemy' ? 'right' : 'left';
  const lines = deathQuoteLinesForMode(unit, campaign.mode ?? 'casual');
  for (const line of lines) {
    el.className = `overlay clickable death-quote ${quote.faction}`;
    el.innerHTML = `${portraitUrlById(unit.charId)
      ? `<span class="bt-portrait-wrap ${side}"><img src="${portraitUrlById(unit.charId)}" alt="" style="${portraitStyle(unit.charId, 'dialogue')}${dialogueFlipStyle(unit.charId, side as 'left' | 'right')}"></span>` : ''}
      <div class="bt-box"><div class="bt-name">${quote.name}</div>
      <div class="bt-text">${line}</div><div class="bt-next">點擊繼續 ▼</div></div>`;
    el.style.display = 'block';
    await new Promise<void>((resolve) => { el.onclick = () => { unlockAudio(); resolve(); }; });
  }
  el.onclick = null;
  el.style.display = 'none';
  el.className = 'overlay clickable';
  $('stage').classList.remove('in-boss-talk');
  if (deathDim) deathDim.style.opacity = '0'; // 冷灰壓暗隨遺言結束淡出（消散銀白粒接續）
  if (!opts?.inBattle && !allyDeath) { hud.style.display = hudPrev; restoreBgm(200); }
  else if (!opts?.inBattle) hud.style.display = hudPrev; // 我方哀傷曲持續至回地圖淡出/敗北畫面
  // inBattle：HUD保持隱藏至消散完成，doBattle在EXP前恢復
  return true;
}


/** EXP 條演出（攻擊/反擊/擊殺/治療共用）：old%→new%，溢出拉滿閃光再折返剩餘。 */
async function playExpBar(host: HTMLElement, unit: Unit, amount: number, ups: LevelUpResult[], expBefore: number) {
  const expAfter = unit.exp;
  host.innerHTML = `<span class="exp-label">${unit.name} EXP +${amount}</span>
    <div class="exp-track"><i class="exp-fill" style="width:${expFillPercent(expBefore)}"></i></div>
    <span class="exp-num">EXP ${expBefore}/100</span>`;
  host.style.visibility = 'visible';
  host.style.display = 'flex';
  const fill = host.querySelector('.exp-fill') as HTMLElement;
  const num = host.querySelector('.exp-num') as HTMLElement;
  const setExp = (v: number) => {
    fill.style.width = expFillPercent(v); num.dataset.v = String(v); num.textContent = `EXP ${v}/100`;
  };
  setExp(expBefore);
  const animateExp = async (from: number, to: number, ms: number) => {
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / ms);
        const v = Math.round(from + (to - from) * t);
        if (v !== Number(num.dataset.v ?? -1) && v % 5 === 0) (sfx as any).expTick?.(Math.floor(v/5));
        setExp(v);
        if (t < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
  };
  sfx.ding(0);
  for (const seg of expBarPlan(expBefore, expAfter, ups.length)) {
    if (seg.from === 0) setExp(0);
    await animateExp(seg.from, seg.to, seg.flashAtEnd ? 700 : 700);
    if (seg.flashAtEnd) {
      fill.classList.add('exp-flash');
      await wait(240);
      fill.classList.remove('exp-flash');
      setExp(0);
    }
  }
  await wait(320);
  host.style.display = 'none';
}

const expRecipient = expRecipientFor;

function collectGold(attacker: Unit, defender: Unit) {
  for (const [u, other] of [[attacker, defender], [defender, attacker]] as const) {
    if (!u.alive && (u.faction === 'enemy' || u.faction === 'enemy2')) {
      if (u.goldDrop > 0) {
        campaign.gold += u.goldDrop;
        goldEarned += u.goldDrop;
        toast(`獲得 ${u.goldDrop} G`, 1600, 'gold');
        sfx.coin();
        u.goldDrop = 0;
      }
      const drops = rollEnemyDrops(data, campaign, u, other.faction === 'player' ? other : null, state.rng);
      if (drops.length > 0) {
        const msg = drops.map((d) => `${d.name}${d.deliveredTo === 'convoy' ? '（送入倉庫）' : ''}`).join('、');
        toast(`擊破掉落：${msg}`, 2400, 'gold');
        sfx.coin();
      }
    }
  }
}

async function doBattle(attacker: Unit, defender: Unit) {
  // W4-03 Q5 雙保險路徑 B：mio 與 aurelia 任一方開戰且旗標尚未達成時，進戰前自動播放專屬鏡像對話
  if (data.chapter.id === 'chapter06' && ((attacker.charId === 'mio' && defender.charId === 'aurelia') || (attacker.charId === 'aurelia' && defender.charId === 'mio'))) {
    const clash = triggerMioAureliaClash(campaign);
    if (clash.triggered && data.dialogues.has(clash.dialogueId)) {
      await playDialogueById(clash.dialogueId, 'story');
    }
  }
  // W5-02 雙保險路徑 B：barton/elena（皆存活前提下）與 valhart 交鋒前自動觸發 FLAG_RIVAL3_CH07_VETERANS
  if (canTriggerVeteransValhartBattle(state, campaign, attacker, defender)) {
    const vt = triggerVeteransValhartFlag(campaign);
    if (vt.triggered && data.dialogues.has(vt.dialogueId)) {
      await playDialogueById(vt.dialogueId, 'story');
    }
    if (vt.triggered) toast('宿敵旗標達成：老兵雙雄與瓦爾哈特對峙！', 2800, 'gold');
  }
  // W5B-02 雙保險路徑 B：Ch.08 蒼真×黑羽司 / 蓮×霧島朔 交鋒前自動觸發
  if (canTriggerKaiTsukasaCh08Battle(state, campaign, attacker, defender)) {
    const kt = triggerKaiTsukasaCh08Flag(campaign);
    if (kt.triggered && data.dialogues.has(kt.dialogueId)) {
      await playDialogueById(kt.dialogueId, 'story');
    }
    if (kt.triggered) toast('宿敵旗標達成：神城蒼真與黑羽 司正面對峙！', 2800, 'gold');
  }
  if (canTriggerRenSakuCh08Battle(state, campaign, attacker, defender)) {
    const rs = triggerRenSakuCh08Flag(campaign);
    if (rs.triggered && data.dialogues.has(rs.dialogueId)) {
      await playDialogueById(rs.dialogueId, 'story');
    }
    if (rs.triggered) toast('宿敵旗標達成：白石 蓮與霧島 朔正面對峙！', 2800, 'gold');
  }
  if (attacker.faction === 'player') pushRewindSnapshot(rewindHistory, state, campaign, `Turn ${state.turn} ${attacker.name} 戰鬥前`);
  cutInCounts.clear(); // #16 每場戰鬥重置Cut-in計數
  clearToast(); // 進戰鬥前清地圖提示，金幣等回地圖才顯示
  const bossFirst = !bossDialogueDone && (attacker.isBoss || defender.isBoss);
  if (bossFirst) bossDialogueDone = true;
  const kaiTsukasaPair = data.chapter.id === 'chapter02'
    && !hasStoryFlag(campaign, 'FLAG_RIVAL1_CH02_TALK')
    && ((attacker.charId === 'kai' && defender.charId === 'tsukasa') || (attacker.charId === 'tsukasa' && defender.charId === 'kai'));
  if (kaiTsukasaPair) {
    setStoryFlag(campaign, 'FLAG_RIVAL1_CH02_TALK', true);
    toast('宿敵旗標達成：神城蒼真與黑羽 司交鋒！', 2600, 'gold');
  }
  const renSakuPair = data.chapter.id === 'chapter04'
    && !hasStoryFlag(campaign, 'FLAG_RIVAL2_CH04_REN_TALK')
    && ((attacker.charId === 'ren' && defender.charId === 'saku') || (attacker.charId === 'saku' && defender.charId === 'ren'));
  if (renSakuPair) {
    setStoryFlag(campaign, 'FLAG_RIVAL2_CH04_REN_TALK', true);
    await playDialogueById('ch04_saku_ren_talk', 'story');
  }
  mode = 'battle';
  hideCommands();
  mapScene.clearHighlights();
  const fc = forecast(data, data.chapter, attacker, defender, state.units);
  const terr = terrainAt(data, data.chapter, defender.x, defender.y);
  const hpBefore = new Map(state.units.map((u) => [u.uid, u.hp]));
  const forceSkill = ($('dbg-skill') as HTMLInputElement).checked;
  const result = resolveCombat(data, data.chapter, attacker, defender, state.rng, { forceSkill, playerInvincible: qaGodMode, units: state.units });
  if (!battleAnimOn) { // 地圖簡易戰鬥模式：不切戰鬥場景，地圖上快速結算
    if (bossFirst) await playBossTalk((attacker.isBoss ? defender : attacker).charId, (attacker.isBoss ? attacker : defender).charId);
    const byUidM = new Map(state.units.map((u) => [u.uid, u]));
    hpOverride = new Map(hpBefore);
    refreshHud();
    for (const ev of result.events) {
      const actor = byUidM.get(ev.actorUid)!, tgt = byUidM.get(ev.targetUid)!;
      await mapScene.playMapStrike(ev, actor, tgt, equippedWeapon(data, actor));
      if (ev.targetHpAfter <= 0) await playDeathQuote(tgt); // #19 OFF：單位消失前遺言，點完才移除/結算
      hpOverride.set(ev.targetUid, ev.targetHpAfter);
      if (ev.healed) hpOverride.set(ev.actorUid, ev.actorHpAfter);
      refreshHud(); // HP 條逐擊扣（override），死亡單位此時移除
    }
    hpOverride = null;
    const rec = expRecipient(attacker, defender, result, data.chapter);
    let ups: LevelUpResult[] = [];
    if (rec && rec.amount > 0) {
      const expBefore = rec.unit.exp;
      ups = gainExp(rec.unit, rec.amount, state.rng, data.classes.get(rec.unit.classId)?.statCaps);
      await playExpBar($('map-exp'), rec.unit, rec.amount, ups, expBefore);
    }
    if (ups.length && rec) await showLevelUps(rec.unit, ups); // EXP→升級後才金幣
    collectGold(attacker, defender);
    refreshHud();
    // #20 隊友陣亡回地圖哀傷曲600ms淡出恢復地圖曲；蒼真陣亡保留至敗北畫面
    if (isAllyDeathBgm() && state.units.find((u) => u.isLord)?.alive)
      playBgm(resolveMapBgm(state.phase === 'enemy' || state.phase === 'enemy2' ? 'enemy' : 'player'), ALLY_DEATH_BGM.returnMapFadeMs);
    const escEvM = result.events.find((e) => e.escapedBeforeRecruit);
    if (escEvM) {
      const escUnit = escEvM.targetUid === defender.uid ? defender : attacker;
      toast(`${escUnit.name} 重傷脫逃，暫離戰場！（不影響主線進度）`, 2800, 'gold');
      mapScene.syncUnits(state.units);
    }
    const retreatedBossM = [attacker, defender].find(
      (u) => checkBossRetreat(u) || result.events.some((e) => e.retreatedOnZero && e.targetUid === u.uid),
    );
    if (retreatedBossM) {
      collectGold(attacker, defender); // W3-03 三將撤退時正常結算金幣與一般掉落（不含專武）
      mapScene.syncUnits(state.units);
      refreshHud();
      const played = await playDeathQuote(retreatedBossM, { force: true });
      if (!played && data.chapter.id === 'chapter05' && data.dialogues.has('ch05_boss_retreat')) {
        const def = data.dialogues.get('ch05_boss_retreat')!;
        const filtered = def.lines.filter((l) => l.speaker === retreatedBossM.charId || l.speaker === null);
        await playDialogue(filtered.length ? filtered : def.lines, 'field');
      } else if (!played) {
        toast(`${retreatedBossM.name} 負傷撤退！`, 2600);
      }
    }
    if (await checkEnd()) return;
    if (attacker.faction === 'player') { selected = attacker; await afterAction(attacker); }
    return;
  }
  // 演出時先把 HP 還原顯示，逐擊扣；hpOverride 同步鏡像，隊伍列表/地圖與戰鬥 HUD 一致
  const displayHp = new Map(hpBefore);
  hpOverride = displayHp;
  refreshHud();
  const rivalBattle = RIVAL_CHAR_IDS.has(attacker.charId) || RIVAL_CHAR_IDS.has(defender.charId);
  playBgm(resolveBattleBgm({ attackerIsBoss: attacker.isBoss, defenderIsBoss: defender.isBoss, attackerFaction: attacker.faction }), undefined, { rivalBattle }); // #16 硬切<=40ms：Boss/宿敵優先/敵攻危機曲/我攻熱血曲，記地圖進度
  syncDebugBgm();
  warAmbience.setEnabled(warFxEnabled()); warAmbience.start(attacker.isBoss || defender.isBoss);
  enterBattlePresentation(); // #22-v6 我方攻擊/反擊/Cut-in 前強隱地圖覆蓋層
  await battleScene.show(attacker, defender, terr.id, { // #26-A4 Ready Gate就緒才畫HUD，禁HUD搶先疊黑屏/地圖
    attackerTerrainId: terrainAt(data, data.chapter, attacker.x, attacker.y).id,
    distance: manhattan(attacker, defender),
    onReady: () => { mapScene.root.visible = false; battleHud(attacker, defender, [fc.attacker.hit, fc.defender?.hit ?? 0], [fc.attacker.crit, fc.defender?.crit ?? 0], !!fc.defender, hpBefore); },
  });
  mapScene.root.visible = false;
  const hudShown = new Map<string, number>();
  // 單調防護：受傷顯示不可變高、補血不可低於目前顯示（消滅 4→5→0 逆增）
  const setHudHp = (uid: string, hp: number, kind: 'init' | 'damage' | 'heal' = 'damage') => {
    const u = state.units.find((x) => x.uid === uid)!;
    const shown = monotonicHudHp(hudShown.get(uid), hp, kind);
    const from = kind === 'init' ? shown : (hudRollShown.get(uid) ?? hudShown.get(uid) ?? shown);
    hudShown.set(uid, shown);
    if (from !== shown) (sfx as any).hpTick?.(shown > from);
    rollHudHp(uid, from, shown, u.maxHp, kind); // #15-v2 連續滾動，終值=targetHpAfter
    displayHp.set(uid, shown);
    refreshHud(); // 隊伍列表 HP 與戰鬥 HUD 同步（戰鬥中列表隱藏，回地圖即正確）
  };
  // 每場戰鬥重置基準，避免跨戰鬥被前一場低血量卡住
  const resetHudHp = (uid: string, hp: number) => { hudShown.delete(uid); setHudHp(uid, hp, 'init'); };
  resetHudHp(attacker.uid, hpBefore.get(attacker.uid)!);
  resetHudHp(defender.uid, hpBefore.get(defender.uid)!);
  if (bossFirst) await playBossTalk((attacker.isBoss ? defender : attacker).charId, (attacker.isBoss ? attacker : defender).charId); // 戰鬥畫面內 Boss 立繪+專屬台詞，播完再交鋒
  const byUid = new Map(state.units.map((u) => [u.uid, u]));
  battleScene.onDeathQuote = async (unit) => { await playDeathQuote(unit, { inBattle: true }); }; // #19 瀕死停格遺言
  for (const ev of result.events) {
    // 每個獨立事件組以 targetHpBefore 明確覆寫起始值（切換單位/反擊不沿用舊基準）
    resetHudHp(ev.targetUid, ev.targetHpBefore);
    if (ev.skillName && ev.cutIn) await showCutIn(byUid.get(ev.actorUid)!, ev.skillName, ev.attackerWeaponId ? data.weapons.get(ev.attackerWeaponId) : null);
    await battleScene.playStrike(ev, byUid, (partialHp) => {
      // 連斬逐段扣血時 partialHp 為該段扣完的 HP，否則用事件最終 HP
      setHudHp(ev.targetUid, partialHp ?? ev.targetHpAfter, ev.healed ? 'heal' : 'damage');
      if (ev.healed) setHudHp(ev.actorUid, ev.actorHpAfter, 'heal');
    });
  }
  battleScene.onDeathQuote = null;
  // #22陣亡消散後HUD不閃回HP0：有人陣亡時保持隱藏，EXP條改掛地圖EXP宿主；無人陣亡才恢復HUD接EXP
  const anyDeath = result.defenderDied || result.attackerDied;
  if (!anyDeath) { $('battle-hud').style.display = 'block'; await wait(300); }
  // 結算 EXP 條（一般攻擊/反擊擊殺/反擊命中皆給我方參戰者）
  const rec = expRecipient(attacker, defender, result, data.chapter);
  const expUnit = rec?.unit ?? null;
  let levelUps: LevelUpResult[] = [];
  if (rec && rec.amount > 0) {
    const expBefore = rec.unit.exp;
    levelUps = gainExp(rec.unit, rec.amount, state.rng, data.classes.get(rec.unit.classId)?.statCaps);
    if (anyDeath) {
      await playExpBar($('map-exp'), rec.unit, rec.amount, levelUps, expBefore);
    } else {
      const host = document.createElement('div');
      host.id = 'battle-exp';
      $('battle-hud').appendChild(host);
      await playExpBar(host, rec.unit, rec.amount, levelUps, expBefore);
    }
  }
  if (levelUps.length && expUnit) await showLevelUps(expUnit, levelUps); // 戰鬥畫面內先升級
  hpOverride = null;
  $('battle-hud').style.display = 'none';
  mapScene.root.visible = true;
  battleScene.hide(); warAmbience.stop(); // 先掀地圖再藏戰鬥，避免任何空白／黑畫面空窗
  exitBattlePresentation(); // 回大地圖才恢復 HUD
  // #20 哀傷曲中：隊友陣亡600ms淡出恢復地圖曲；蒼真陣亡保留伴隨敗北畫面（checkEnd不切）
  if (!(isAllyDeathBgm() && !state.units.find((u) => u.isLord)?.alive))
    playBgm(resolveMapBgm(state.phase === 'enemy' || state.phase === 'enemy2' ? 'enemy' : 'player'),
      isAllyDeathBgm() ? ALLY_DEATH_BGM.returnMapFadeMs : undefined); // #16 離戰續播地圖曲
  syncDebugBgm();
  collectGold(attacker, defender); // 回地圖後才跳金幣
  refreshHud();
  const escEv = result.events.find((e) => e.escapedBeforeRecruit);
  if (escEv) {
    const escUnit = escEv.targetUid === defender.uid ? defender : attacker;
    toast(`${escUnit.name} 重傷脫逃，暫離戰場！（不影響主線進度）`, 2800, 'gold');
    mapScene.syncUnits(state.units);
  }
  const retreatedBoss = [attacker, defender].find(
    (u) => checkBossRetreat(u) || result.events.some((e) => e.retreatedOnZero && e.targetUid === u.uid),
  );
  if (retreatedBoss) {
    collectGold(attacker, defender); // W3-03 三將撤退時正常結算金幣與一般掉落（不含專武）
    mapScene.syncUnits(state.units);
    refreshHud();
    const played = await playDeathQuote(retreatedBoss, { force: true });
    if (!played && data.chapter.id === 'chapter05' && data.dialogues.has('ch05_boss_retreat')) {
      const def = data.dialogues.get('ch05_boss_retreat')!;
      const filtered = def.lines.filter((l) => l.speaker === retreatedBoss.charId || l.speaker === null);
      await playDialogue(filtered.length ? filtered : def.lines, 'field');
    } else if (!played) {
      toast(`${retreatedBoss.name} 負傷撤退！`, 2600);
    }
  }

  if (await checkEnd()) return;
  if (attacker.faction === 'player') {
    selected = attacker;
    await afterAction(attacker);
  }
}

async function doHeal(healer: Unit, target: Unit) {
  clearToast();
  mode = 'battle';
  hideCommands();
  mapScene.clearHighlights();
  const hpBefore = target.hp;
  const healStaff = equippedWeapon(data, healer); // 結算前鎖定實際施放法杖
  const healDispatch = healDispatchFor(healer, target, healStaff); // #22-v11 HUD/演出共用派發快照
  const healDistance = healDispatch.distance;
  const fullHealPower = healDispatch.healPower;
  const forceSkill = ($('dbg-skill') as HTMLInputElement).checked;
  const healResult = resolveCombat(data, data.chapter, healer, target, state.rng, { forceSkill });
  const healEv = healResult.events[0];
  const amount = healEv?.healed ?? 0;
  const critHeal = !!healEv?.skillName;
  const expBefore = healer.exp;
  const ups = gainExp(healer, healResult.expGained, state.rng, data.classes.get(healer.classId)?.statCaps);
  if (!battleAnimOn) { // 地圖簡易治療
    hpOverride = new Map(state.units.map((u) => [u.uid, u.hp]));
    hpOverride.set(target.uid, hpBefore);
    refreshHud();
    await mapScene.playMapHeal(healer, target, amount, critHeal ? healEv.skillName : undefined);
    hpOverride = null;
    refreshHud();
    await playExpBar($('map-exp'), healer, healResult.expGained, ups, expBefore);
    if (ups.length) await showLevelUps(healer, ups);
    selected = healer;
    await afterAction(healer);
    return;
  }
  hpOverride = new Map(state.units.map((u) => [u.uid, u.hp]));
  hpOverride.set(target.uid, hpBefore);
  refreshHud();
  // 切換實機戰鬥畫面：左受治療隊友、右牧師（地形背景依隊友格）
  const terr = terrainAt(data, data.chapter, target.x, target.y);
  warAmbience.stop(); // #12 治療戰鬥強制靜音戰場底噪
  playBgm(resolveBattleBgm({ heal: true, attackerFaction: 'player' })); // #16 治療柔和短樂段，不播危機曲
  syncDebugBgm();
  enterBattlePresentation(); // #22-v6 治療演出同樣強隱地圖覆蓋層
  await battleScene.show(healer, target, terr.id, { attackerTerrainId: terrainAt(data, data.chapter, healer.x, healer.y).id, distance: healDistance, forceSingle: true, calmEntrance: true, onReady: () => { mapScene.root.visible = false; } }); // #26-A7 治療同走Ready Gate，背景上舞台才藏地圖 // #18 治療單背景雙人同框莊重淡入，禁快跑衝場
  mapScene.root.visible = false;
  // 治療 HUD：左右血條 + 底部牧師 EXP 條
  const hud = $('battle-hud');
  const side = (u: Unit, cls: string, hp: number, label: string) => `
    <div class="bh-side ${cls}">
      <div class="bh-dia"><img src="${portraitUrl(u)}" alt="" style="${portraitStyle(u.charId, 'face')}"></div>
      <div><div class="bh-name">${battleHudName(u.name, classLabelForUnit(u, data.classes.get(u.classId)?.name ?? '', data.classes.get(u.classId)))}${debugTraitBadges(u).map((b) => `<span class="debug-trait-badge">${b}</span>`).join('')}</div>
      <div class="bh-hpnum">HP <span data-hp="${u.uid}">${hp}</span>/${u.maxHp}</div>
      <div class="bh-bar"><b class="damage-trail" data-trail="${u.uid}" style="width:${hp / u.maxHp * 100}%"></b><i data-bar="${u.uid}" style="width:${hp / u.maxHp * 100}%"></i></div>
      <div class="bh-meta">${label}</div></div></div>`;
  const healWeapon = healStaff; // 名稱與 healDispatch.staffName 同源
  // #22-v10 HUD 與確認/實補同杖同公式：遠癒之杖完整治療力，跳字=有效量 min(完整,缺血)
  const healHud = healDisplay(Math.max(amount, fullHealPower), amount);
  hud.classList.add('heal-hud'); hud.innerHTML = side(target, 'left', hpBefore, '受治療')
    + side(healer, 'right', healer.hp, critHeal ? `${healEv.skillName ?? '聖光奇蹟'}　回復 ${healHud.hudAmount}` : `${healDispatch.staffName}　回復 ${healHud.hudAmount}`)
    + `<div id="heal-exp" style="visibility:hidden"></div>`;
  hud.style.display = 'block';
  if (critHeal && healEv.skillName) await showCutIn(healer, healEv.skillName);
  hudRollShown.set(target.uid, hpBefore);
  await battleScene.playHeal(target.uid, healer.uid, amount, () => {
    rollHudHp(target.uid, hpBefore, target.hp, target.maxHp, 'heal'); // 420ms連續回升滾動
    hpOverride?.set(target.uid, target.hp); refreshHud();
  }, critHeal, { distance: healDispatch.distance, weaponId: healDispatch.staffId ?? undefined, weaponName: healDispatch.staffName, healTier: healDispatch.healTier, skillName: healEv.skillName }); // 距>=2 → ranged 暖金轉場+天降聖光柱
  await playExpBar($('heal-exp'), healer, healResult.expGained, ups, expBefore); // 與一般戰鬥共用 EXP 元件
  hud.style.display = 'none';
  hpOverride = null;
  mapScene.root.visible = true;
  battleScene.hide(); warAmbience.stop();
  exitBattlePresentation();
  playBgm(resolveMapBgm(state.phase === 'enemy' || state.phase === 'enemy2' ? 'enemy' : 'player')); // #16 治療後續播地圖曲
  syncDebugBgm();
  refreshHud();
  if (ups.length) await showLevelUps(healer, ups);
  selected = healer;
  await afterAction(healer);
}

/** W3-02 歌姬「歌唱」再行動執行流：聲波環演出 → 恢復目標行動權 → 固定 15 EXP 與升級結算。 */
async function doSong(singer: Unit, target: Unit) {
  mode = 'battle';
  mapScene.clearHighlights();
  hideCommands();
  await mapScene.playMapSong(singer, target);
  const res = performSong(state, singer, target);
  if (!res.ok) {
    sfx.cancel();
    toast(res.reason, 1800);
    mode = 'idle';
    refreshHud();
    return;
  }
  toast(`${singer.name} 歌唱鼓舞 ${target.name} 再次行動！（+${res.expGained} EXP）`, 2200, 'gold');
  mapScene.syncUnits(state.units);
  refreshHud();
  if (res.levelUps.length) await showLevelUps(singer, res.levelUps);
  selected = singer;
  await afterAction(singer);
}

function useItem() {
  if (!selected) return;
  const itemInst = selected.inventory.find((i) => { const d = data.weapons.get(i.itemId); return d?.type === 'item' && (d.healAmount ?? 0) > 0 && i.uses > 0; }); // 護身符被動不可手動使用
  if (!itemInst) return;
  const item = data.weapons.get(itemInst.itemId)!;
  itemInst.uses--;
  const amount = Math.min(item.healAmount ?? 10, selected.maxHp - selected.hp);
  selected.hp += amount;
  sfx.heal();
  toast(`${selected.name} 使用${item.name}，回復 ${amount} HP`);
  hideCommands();
  refreshHud();
  void afterAction(selected);
}

// 行動後：騎士再移動判定
async function afterAction(unit: Unit) {
  if (await checkEnd()) return;
  if (unit.alive && unit.classId === 'cavalier' && remainingMov > 0) {
    selected = unit;
    mode = 'removing';
    showUnitCard(unit); // #14 再移動入口強制重繪速查卡，修升級後仍顯示舊LV/HP（根因：afterAction只refreshHud未重繪卡片）
    toast(`再移動：${unit.name} 還可移動 ${remainingMov} 格（點自己或待機結束）`, 2600);
    moveTiles = movementRange(data, data.chapter, state.units, unit, remainingMov);
    mapScene.setHighlights(new Set(moveTiles.keys()), new Set());
    const box = $('commands');
    box.innerHTML = '';
    const b = document.createElement('button');
    b.className = 'cmd-btn';
    b.innerHTML = '<span class="ico">⌛</span>待機';
    b.onclick = () => finishUnit();
    box.appendChild(b);
    box.style.display = 'flex';
    refreshHud();
    return;
  }
  finishUnit(unit);
}

function finishUnit(unit?: Unit) {
  const u = unit ?? selected;
  if (u && canVisitVillage(state, u).ok) {
    const vRes = visitVillage(state, campaign, u);
    if (vRes.ok) {
      sfx.coin();
      mapScene.syncProps(state);
      const itemName = vRes.itemId ? (data.weapons.get(vRes.itemId)?.name ?? vRes.itemId) : '';
      const parts = [itemName ? `獲得 ${itemName}${vRes.deliveredTo === 'convoy' ? '（送入倉庫）' : ''}` : '', vRes.gold > 0 ? `獲得 ${vRes.gold} G` : ''].filter(Boolean);
      toast(parts.join('、') || '拜訪了村莊！', 2600, 'gold');
    }
  }
  if (u) u.acted = true;
  moveTiles = new Map(); remainingMov = 0; // #22-v10 清藍格來源，防 resize 重繪殘留
  mapScene.clearHighlights();
  hideCommands();
  deselect(); // mode='idle' + refreshHud（待行數即時扣減、acted 變灰）
  sfx.confirm();
  // Ch.02 脫出即時判定：最後一人待機進脫出區立刻勝利，不進敵方階段（async 防重入）
  if ((mode as Mode) === 'over') return;
  void (async () => {
    if (await checkEnd()) return;
    if (state.units.filter((x) => x.faction === 'player' && x.alive).every((x) => x.acted)) void enemyPhase();
  })();
}


let checkEndBusy = false;
let flowSeq = 0;
/** #27-FIX 防重入：結算演出期間 busy，try/finally 必重置，跨章（Ch.01→Ch.02）可再次勝敗結算。 */
async function checkEnd(): Promise<boolean> {
  if (checkEndBusy || (mode as Mode) === 'over') return (mode as Mode) === 'over';
  const r = checkVictory(state);
  if (!r) return false;
  checkEndBusy = true;
  try { return await resolveEnd(r); } finally { checkEndBusy = false; }
}

async function resolveEnd(r: 'victory' | 'defeat'): Promise<boolean> {
  mode = 'over';
  deselectSilent();
  hidePhaseBanner(); warAmbience.stop();
  $('stage').classList.add('in-result'); // 結算清場：隱藏地圖 HUD（CSS），全屏遮罩聚焦（#06）
  clearSuspend(storage);
  if (r === 'defeat') {
    if (!isAllyDeathBgm()) playBgm('off'); // #20 蒼真陣亡哀傷曲持續伴隨敗北畫面至重開/標題
    sfx.death();
    const el = $('result');
    if (activeSkirmishParentChapterId !== null) {
      const parentId = activeSkirmishParentChapterId;
      activeSkirmishParentChapterId = null;
      campaign = restoreCampaignSnapshot(chapterEntryCampaign, campaign);
      setChapter(data, parentId);
      mapScene.setChapter();
      el.innerHTML = `<div class="result-panel result-defeat"><div class="result-ornament"></div><h2>演習敗北</h2>
        <div class="gain">邊境演習撤退，已保留戰前整備狀態與演習次數。</div>
        <div style="margin-top:18px;display:flex;gap:12px;justify-content:center">
          <button class="dia-btn" id="result-skirmish-return">返回軍議據點</button>
        </div></div>`;
      refreshHud();
      el.style.display = 'flex';
      $('result-skirmish-return').onclick = () => {
        unlockAudio();
        sfx.confirm();
        el.style.display = 'none';
        $('stage').classList.remove('in-result');
        checkEndBusy = false;
        showPrep();
      };
      return true;
    }
    const defendTile = data.chapter.defeat?.defendTile as { x: number; y: number } | undefined;
    const flagCaptured = !!defendTile && state.units.some((u) => (u.faction === 'enemy' || u.faction === 'enemy2') && u.alive && u.x === defendTile.x && u.y === defendTile.y);
    const escortId = data.chapter.defeat?.escortCharId as string | undefined;
    const escorts = escortId ? state.units.filter((u) => u.charId === escortId || u.classId === escortId) : [];
    const escortsLost = escorts.length > 0 && escorts.every((u) => !u.alive && !u.escaped);
    const protId = data.chapter.defeat?.protectBeforeRecruitId as string | undefined;
    const protNpc = protId ? state.units.find((u) => u.charId === protId) : undefined;
    const protectorFallen = protNpc && protNpc.faction === 'ally_npc' && !protNpc.alive && !protNpc.escaped ? protNpc.name : undefined;
    const turnLimitExceeded = typeof data.chapter.turnLimit === 'number' && data.chapter.turnLimit > 0 && state.turn > data.chapter.turnLimit;
    const protectCharId = data.chapter.defeat?.protectCharId as string | undefined;
    const protectTarget = protectCharId ? state.units.find((u) => u.charId === protectCharId) : undefined;
    const protectedObjectFallen = protectTarget && !protectTarget.alive ? protectTarget.name : undefined;
    const allFallenIds = data.chapter.defeat?.allFallenCharIds as string[] | undefined;
    const allFallenPair = !!(allFallenIds && allFallenIds.length > 0 && (() => {
      const pair = allFallenIds.map((cid) => state.units.find((u) => u.charId === cid)).filter((u): u is Unit => !!u);
      return pair.length >= allFallenIds.length && pair.every((u) => !u.alive);
    })());
    const defeatReason = defeatReasonText(data.chapter, state.minerCages, flagCaptured, { escortsLost, protectorFallen, turnLimitExceeded, protectedObjectFallen, allFallenPair });
    const slots = listSlots(storage);
    const hasAnySave = slots.some(Boolean);
    const loadSlotBtns = slots.map((s, i) => `<button class="dia-btn result-slot" data-defeat-load="${i}" ${s ? '' : 'disabled'}>${slotLabel(i)}</button>`).join('');
    el.innerHTML = `<div class="result-panel result-defeat"><div class="result-ornament"></div><h2>敗北…</h2><div class="gain">${defeatReason}</div>
      <div style="margin-top:18px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
        <button class="dia-btn" id="result-retry-prep">重試本關（回戰前整備）</button>
        <button class="dia-btn" id="result-load-toggle" ${hasAnySave ? '' : 'disabled'}>讀取存檔</button>
        <button class="dia-btn" id="result-title">回到標題</button>
      </div>
      <div id="result-load-slots" class="result-slots" style="display:none;margin-top:12px">${loadSlotBtns}</div></div>`;
    refreshHud();
    el.style.display = 'flex';
    $('result-retry-prep').onclick = () => {
      unlockAudio();
      sfx.confirm();
      campaign = restoreCampaignSnapshot(chapterEntryCampaign, campaign);
      el.style.display = 'none';
      $('stage').classList.remove('in-result');
      checkEndBusy = false;
      showPrep();
      toast('已回到本章戰前整備');
    };
    $('result-load-toggle').onclick = () => {
      unlockAudio();
      sfx.confirm();
      const panel = $('result-load-slots');
      panel.style.display = panel.style.display === 'none' ? 'flex' : 'none';
    };
    el.querySelectorAll('[data-defeat-load]').forEach((b) => {
      (b as HTMLElement).onclick = () => {
        const slot = Number((b as HTMLElement).dataset.defeatLoad);
        const s = listSlots(storage)[slot];
        if (!s) return;
        unlockAudio();
        sfx.confirm();
        el.style.display = 'none';
        $('stage').classList.remove('in-result');
        campaign = normalizeCampaign(data, s.campaign);
        toast(`已讀取存檔格 ${slot + 1}`);
        void chapterFlow(true);
      };
    });
    $('result-title').onclick = () => location.reload();
    return true;
  }
  if (activeSkirmishParentChapterId !== null) {
    const parentId = activeSkirmishParentChapterId;
    const clearGold = data.chapter.clearGold ?? 0;
    recordSkirmishClear(campaign, parentId);
    applyClearGold(campaign, clearGold);
    goldEarned += clearGold;
    refreshHud();
    syncPartyFromBattle(campaign, state.units);
    playBgm('victory');
    syncDebugBgm();
    const el = $('result');
    el.innerHTML = `<div class="result-panel result-victory"><div class="result-ornament"></div><h2>邊境演習通關！</h2>
      <div class="gain">${data.chapter.title}<br>第 ${state.turn} 回合通關<br>獲得金錢 <b>${goldEarned} G</b>（含演習賞金 ${clearGold} G）<br>目前持有 <b>${campaign.gold} G</b></div>
      <div style="margin-top:14px;display:flex;gap:14px;justify-content:center">
        <button class="dia-btn" id="result-skirmish-return">返回軍議據點</button>
      </div></div>`;
    el.style.display = 'flex';
    $('result-skirmish-return').onclick = () => {
      unlockAudio();
      sfx.confirm();
      el.style.display = 'none';
      $('stage').classList.remove('in-result');
      activeSkirmishParentChapterId = null;
      setChapter(data, parentId);
      mapScene.setChapter();
      checkEndBusy = false;
      showPrep();
    };
    return true;
  }
  // 勝利：過關金錢 → 護送全存獎勵（若有）→ 存活友軍琴音自動入隊 → 章末對話 → 結算
  const clearGold = data.chapter.clearGold ?? 0;
  applyClearGold(campaign, clearGold);
  goldEarned += clearGold;
  refreshHud(); // 發獎當下立即同步 #gold-bar，不等結算窗（#06）
  const escortBonus = settleEscortBonus(state, campaign);
  if (escortBonus.awarded) {
    goldEarned += escortBonus.gold;
    const itemName = escortBonus.itemId ? (data.weapons.get(escortBonus.itemId)?.name ?? escortBonus.itemId) : '';
    const bonusEscortId = (data.chapter.victory as { allEscortsBonus?: { escortCharId?: string } } | undefined)?.allEscortsBonus?.escortCharId;
    const bonusLabel = bonusEscortId === 'refugee' ? '全難民存活獎勵' : '全補給馬車生還獎勵';
    toast(`${bonusLabel}：${itemName}${escortBonus.gold ? ` ＋ ${escortBonus.gold} G` : ''}！`, 3200, 'gold');
    refreshHud();
  }
  // Ch.04 過關劇情贈禮：巴頓專武 frontier_lance（對齊 LEVEL_DESIGN_CH02_14 §5.1）
  if (campaign.chapterId === 'chapter04') {
    const fl = awardChapterClearItem(data, campaign, state.units, 'frontier_lance', 'barton');
    if (fl.awarded) toast(`獲得巴頓專武「邊境長槍」${fl.deliveredTo === 'convoy' ? '（送入倉庫）' : ''}！`, 3000, 'gold');
  }
  // Ch.05 琴音／Ch.07 綾香若過關時仍為存活未脫逃之 ally_npc，自動編入我方隊伍
  for (const u of state.units) {
    if (u.faction === 'ally_npc' && u.alive && !u.escaped && (u.charId === 'kotone' || u.charId === 'ayaka')) u.faction = 'player';
  }
  syncPartyFromBattle(campaign, state.units);
  recordPairSorties(campaign, campaign.chapterId, state.units);
  settleMinerCageFlags(state, campaign);
  const bexpAward = awardChapterBexp(campaign, state);
  const bexpSummary = bexpAward.total > 0
    ? `<br>獲得獎勵經驗池 <b>+${bexpAward.total} BEXP</b><div class="bexp-breakdown">${bexpAward.items.map((it) => `${it.label} +${it.amount}`).join('・')}</div>`
    : '';
  const myFlowSeq = flowSeq;
  playBgm('victory');
  syncDebugBgm();
  await playDialogueById(data.chapter.dialogues?.ending, 'story');
  if (myFlowSeq !== flowSeq) return false; // 過場期間若已由 QA 跳章或重開流程，放棄顯示舊章結算浮層
  playBgm('victory');
  syncDebugBgm();
  const next = nextChapterId(campaign.chapterId);
  const clearedTitle = data.chapter.title;
  if (next) campaign.chapterId = next; // 存檔點推進到下一章，讀檔不重打本章
  const el = $('result');
  const slotBtns = [0, 1, 2].map((i) => `<button class="dia-btn result-slot" data-result-save="${i}">${slotLabel(i)}</button>`).join('');
  mode = 'over'; // 章末對話改過 mode，結算前切回並同步金錢 HUD
  refreshHud();
  el.innerHTML = `<div class="result-panel result-victory"><div class="result-ornament"></div><h2>勝利！</h2>
    <div class="gain">${clearedTitle}<br>第 ${state.turn} 回合通關<br>獲得金錢 <b>${goldEarned} G</b>（含過關獎勵 ${clearGold} G）<br>目前持有 <b>${campaign.gold} G</b>${bexpSummary}</div>
    <div class="result-slots">${slotBtns}</div>
    <div id="result-saved" style="min-height:1.4em;color:#8df3ff"></div>
    <div style="margin-top:10px;display:flex;gap:14px;justify-content:center">
      <button class="dia-btn" id="result-next">${next ? '前往下一章' : '回到標題'}</button>
    </div></div>`;
  el.style.display = 'flex';
  el.querySelectorAll('[data-result-save]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      const slot = Number((b as HTMLElement).dataset.resultSave);
      saveToSlot(storage, slot, campaign); // 真存檔（chapterId 已推進）
      sfx.confirm();
      (b as HTMLElement).textContent = `✓ ${slotLabel(slot)}`;
      $('result-saved').textContent = `已存入存檔格 ${slot + 1}`;
    };
  });
  $('result-next').onclick = () => {
    el.style.display = 'none';
    $('stage').classList.remove('in-result');
    if (next) void chapterFlow(false); // 進第二章播開場對話
    else location.reload();
  };
  return true;
}

async function enemyPhase() {
  endFactionTurnStatuses(state, 'player');
  mode = 'enemy';
  deselectSilent();

  // W3-01 四陣營回合流：player 結束後依序輪替 ally_npc（綠）→ enemy（帝國・紅）→ enemy2（魔王軍・紫），自動略過空陣營
  let step = nextActivePhase(state);
  while (!step.newTurn && step.phase !== 'player') {
    const activePhase = step.phase;
    startFactionTurn(state, activePhase);
    // 支援指定非玩家階段初登場增援（如 Ch.05 Turn 5 enemy 初／Turn 6 enemy2 初）
    const phaseReinf = applyReinforcements(state, campaign.party, activePhase);
    if (phaseReinf.units.length > 0) {
      mapScene.syncUnits(state.units);
      mapScene.focusTile(phaseReinf.units[0].x, phaseReinf.units[0].y);
    }
    refreshHud();
    if (activePhase === 'enemy') {
      await showPhaseBanner('enemy'); // 每回合播完橫幅才移動第一隻敵人（氛圍關閉時仍切敵方曲）
    } else {
      await showPhaseBanner(activePhase);
    }
    if (!warFxEnabled()) {
      const label = activePhase === 'ally_npc' ? '友軍階段' : activePhase === 'enemy2' ? '魔王軍階段' : '敵方階段';
      toast(label, 1200);
      if ((sfx as any).phaseDrum) (sfx as any).phaseDrum(); else sfx.turn();
      await wait(800);
    }
    for (const actor of state.units.filter((u) => u.faction === activePhase && u.alive && !u.isStructure)) {
      if ((mode as Mode) === 'over') return;
      if (!actor.alive) continue;
      mapScene.focusTile(actor.x, actor.y); // #22-v7 行動鏡頭跟隨
      const decision = decideAi(data, data.chapter, state.units, actor, {
        openedChests: state.openedChests,
        minerCages: state.minerCages,
        escapeTiles: data.chapter.escapeTiles,
        hateBonus: hateBonusFor(state, actor),
        stealthActive: isStealthActive(state),
        alertLineY: state.data.chapter.stealthConfig?.alertLineY,
      });
      if (decision.path.length > 1) {
        sfx.move();
        await mapScene.animateMove(actor, decision.path);
        actor.x = decision.moveTo.x; actor.y = decision.moveTo.y;
        mapScene.syncUnits(state.units);
        await wait(180);
      }
      if (activePhase === 'ally_npc' && checkUnitEscaped(state, actor)) {
        mapScene.syncUnits(state.units);
        toast(`${actor.name} 安全脫出！`, 1800);
        if (await checkEnd()) return;
        refreshHud();
        continue;
      }
      if (decision.action === 'heal' && decision.healTargetUid) {
        const healTarget = state.units.find((u) => u.uid === decision.healTargetUid && u.alive);
        const staffInst = typeof decision.staffIndex === 'number' ? actor.weapons[decision.staffIndex] : undefined;
        const staffDef = staffInst ? data.weapons.get(staffInst.itemId) : undefined;
        if (healTarget && staffInst && staffDef && staffInst.uses > 0) {
          const healPow = healAmountForWeapon(actor, staffDef);
          const restored = Math.min(healPow, healTarget.maxHp - healTarget.hp);
          healTarget.hp += restored;
          staffInst.uses = Math.max(0, staffInst.uses - 1);
          sfx.heal();
          toast(`${actor.name} 以${staffDef.name}治療 ${healTarget.name} +${restored} HP`, 1600);
          await mapScene.playMapHeal(actor, healTarget, restored);
          mapScene.syncUnits(state.units);
          actor.acted = true;
          refreshHud();
          continue;
        }
      }
      const target = decision.targetUid ? state.units.find((u) => u.uid === decision.targetUid && u.alive) : undefined;
      if (target) {
        recordFactionAttackHate(state, actor, target);
        selected = actor;
        remainingMov = 0;
        await doBattle(actor, target);
        if ((mode as Mode) === 'over') return;
        // cavalry_hit_run 攻擊後 Canto 再移動撤退
        if (actor.alive && decision.retreatTo && decision.retreatPath && decision.retreatPath.length > 1) {
          sfx.move();
          await mapScene.animateMove(actor, decision.retreatPath);
          actor.x = decision.retreatTo.x;
          actor.y = decision.retreatTo.y;
          mapScene.syncUnits(state.units);
          await wait(160);
        }
      }
      actor.acted = true;
      refreshHud();
    }
    endFactionTurnStatuses(state, activePhase);
    step = nextActivePhase(state);
  }
  void startEnemyTurnStatuses;
  // 新回合
  state.turn++;
  startPlayerTurn(state, { skipMinerExecution: qaGodMode });
  const reinf = applyReinforcements(state, campaign.party);
  if (applyPendingLiseGrant(data, state.units, pendingDebugGrant22Lise)) {
    pendingDebugGrant22Lise = false; // 莉瑟登場即補落雷+Wlv8
    toast('莉瑟登場：#22測試裝備補發落雷（Wlv 8）', 2600);
  }
  mode = 'idle';
  refreshHud();
  const hadDialogue = reinf.units.length > 0 && !!reinf.dialogueId;
  if (reinf.units.length > 0) mapScene.focusTile(reinf.units[0].x, reinf.units[0].y); // 援軍登場鏡頭對焦
  try {
    if (hadDialogue) {
      await playDialogueById(reinf.dialogueId); // 先播增援對話，結束回地圖再補播橫幅
      if (await checkEnd()) return;
      mode = 'idle';
      refreshHud();
      if (phaseBannerAfterDialogue(hadDialogue, mode)) await showPhaseBanner('player');
    } else {
      await showPhaseBanner('player');
    }
  } catch (err) {
    console.error('[reinforcement]', err); // #22-v7 異常不鎖死流程
  } finally {
    // #22-v7 狀態保護：無論對話異常與否，HUD/模式必恢復玩家階段
    if ((mode as Mode) === 'dialogue') { dlg = null; $('dialogue').style.display = 'none'; $('dialogue').style.visibility = 'hidden'; $('stage').classList.remove('in-dialogue'); }
    if ((mode as Mode) !== 'over') { mode = 'idle'; refreshHud(); }
  }
  if (!warFxEnabled()) { if ((sfx as any).phaseHorn) (sfx as any).phaseHorn(); else sfx.turn(); toast(`第 ${state.turn} 回合・我方階段`, 1400); }
  await triggerTurnObjectiveEvents(state.turn, 'player');
  pushRewindSnapshot(rewindHistory, state, campaign, `第 ${state.turn} 回合開始`);
  if (await checkEnd()) return;
  mode = 'idle';
  refreshHud();
}
function deselectSilent() {
  selected = null; origin = null; pendingTarget = null; smartApproach = null;
  $('forecast').style.display = 'none';
  $('unit-detail').style.display = 'none';
  $('confirm-modal').style.display = 'none';
  $('stage').classList.remove('in-forecast', 'in-detail');
  mapScene.clearHighlights(); hideCommands(); showUnitCard(null);
}


// ===== 劇情對話系統（LOG/AUTO/FAST/SKIP、雙人立繪、打字機）=====
interface DlgState {
  lines: DialogueLine[]; idx: number; log: { name: string; text: string }[];
  auto: boolean; fast: boolean; typing: boolean; timer: number | null; done: () => void;
  left: string | null; right: string | null;
  kind: 'story' | 'field';
  bg?: string;
}
let dlg: DlgState | null = null;

function playDialogueById(id: string | undefined, kind: 'story' | 'field' = 'field'): Promise<void> {
  const def = id ? data.dialogues.get(id) : undefined;
  if (!def) return Promise.resolve();
  return playDialogue(def.lines, kind);
}

const storyBgPreloaded = new Set<string>();
/** #27-FIX 過場背景預載＋decode：對話開始即暖好所有場景圖，切景零空窗。 */
function preloadStoryBgs(lines: DialogueLine[]) {
  const keys = new Set<string | undefined>([undefined, ...lines.map((l) => l.bg).filter(Boolean)]);
  for (const k of keys) {
    const { primary, fallback } = storyBgFor(campaign.chapterId, k);
    for (const url of [primary, fallback]) {
      if (storyBgPreloaded.has(url)) continue;
      storyBgPreloaded.add(url);
      const img = new Image();
      img.src = url;
      img.decode?.().catch(() => { /* 缺圖由 fallback 層接手 */ });
    }
  }
}

function playDialogue(lines: DialogueLine[], kind: 'story' | 'field' = 'field'): Promise<void> {
  if (!lines.length) return Promise.resolve(); // #22-v7 空台詞不進狀態機，防卡死
  if (kind === 'story') preloadStoryBgs(lines);
  return new Promise((resolve) => {
    mode = 'dialogue';
    clearToast(); // #22-v8 VN對話隱藏戰場Toast（獲得金幣不蓋立繪）
    $('stage').classList.add('in-dialogue');
    const vb = document.getElementById('version-badge');
    if (vb) { vb.style.display = 'none'; vb.style.visibility = 'hidden'; } // 對話一律隱藏浮水印
    dlg = { lines, idx: 0, log: [], auto: false, fast: false, typing: false, timer: null, done: resolve, left: null, right: null, kind };
    const el = $('dialogue'); el.style.opacity = '1'; el.style.display = 'block'; el.style.visibility = 'visible'; el.style.pointerEvents = 'auto'; el.style.zIndex = '40'; // #22-v7 根因修復：clearMapResidualLayers設visibility:hidden，開啟必須恢復，否則對話隱形卡死
    renderDialogueLine();
  });
}

function speakerName(line: DialogueLine): string {
  return line.speaker ? data.characters.get(line.speaker)?.name ?? '' : '';
}

function renderDialogueLine() {
  if (!dlg) return;
  const el = $('dialogue');
  const line = dlg.lines[dlg.idx];
  if (!line) { endDialogue(); return; }
  if (line.bg) dlg.bg = line.bg;
  if (line.bgm) {
    const cueBgm = resolveCueBgm(line.bgm);
    if (cueBgm) { playBgm(cueBgm, undefined, { cue: line.bgm }); syncDebugBgm(); }
  }
  if (line.sfx) playCueSfx(line.sfx);
  if (line.speaker) {
    const side = line.side ?? (data.characters.get(line.speaker)?.faction === 'enemy' ? 'right' : 'left');
    if (side === 'left') dlg.left = line.speaker; else dlg.right = line.speaker;
  }
  const storyBg = dlg.kind === 'story' ? storyBgFor(campaign.chapterId, dlg.bg) : null;
  // #27-FIX 常駐底層：容器本身掛同張場景圖（缺圖自動露出 fallback 層），逐句重建 <img> 的空窗不再露出後方戰棋地圖
  if (storyBg) el.style.setProperty('background', `url("${storyBg.primary}") center / cover no-repeat, #05070f url("${storyBg.fallback}") center / cover no-repeat`, 'important');
  else el.style.removeProperty('background');
  const portrait = (charId: string | null, side: string) => {
    if (!charId || !portraitUrlById(charId)) return '';
    const speaking = line.speaker === charId;
    const expr = speaking && line.expression && line.expression !== 'normal' ? ` expr-${line.expression}` : '';
    // #23-A-Polish 內外層拆分：外層管位置/說話縮放，內層img只管scaleX翻轉，
    // 修舊CSS transform:none!important 蓋掉inline翻轉（說話不翻、待機才翻）。
    return `<span class="dlg-portrait-wrap ${side}${speaking ? ' speaking' : ' dim'}"><img class="dlg-portrait${expr}" src="${portraitUrlById(charId)}" alt="" style="${portraitStyle(charId, 'dialogue')}${dialogueFlipStyle(charId, side as 'left' | 'right')}"></span>`;
  };
  el.innerHTML = `
    ${storyBg
      ? `<img class="dlg-bg" src="${storyBg.primary}" onerror="this.onerror=null;this.src='${storyBg.fallback}'" alt=""><div class="dlg-vignette"></div>`
      : '<div class="dlg-shade"></div>'}
    ${portrait(dlg.left, 'left')}${portrait(dlg.right, 'right')}
    <div id="dlg-tools">
      <button data-tool="log">LOG</button>
      <button data-tool="auto" class="${dlg.auto ? 'on' : ''}">AUTO</button>
      <button data-tool="fast" class="${dlg.fast ? 'on' : ''}">FAST</button>
      <button data-tool="skip">SKIP</button>
    </div>
    <div id="dlg-log"></div>
    <div id="dlg-box"><span class="dlg-corner tl"></span><span class="dlg-corner tr"></span><span class="dlg-corner bl"></span><span class="dlg-corner br"></span><div id="dlg-name">${speakerName(line)}</div>
    <div id="dlg-text"></div><div id="dlg-next">點擊繼續 ▼</div></div>`;
  el.style.opacity = '1'; el.style.display = 'block'; el.style.visibility = 'visible'; el.style.pointerEvents = 'auto'; el.style.zIndex = '40';
  el.querySelectorAll('#dlg-tools button').forEach((b) => {
    (b as HTMLElement).onclick = (e) => { e.stopPropagation(); unlockAudio(); dlgTool((b as HTMLElement).dataset.tool!); };
  });
  el.onclick = () => { unlockAudio(); advanceDialogue(); };
  // 打字機
  const textEl = $('dlg-text');
  dlg.typing = true;
  let i = 0;
  const speed = dlg.fast ? 4 : 28;
  const type = () => {
    if (!dlg) return;
    i++;
    textEl.textContent = line.text.slice(0, i);
    if (i < line.text.length) dlg.timer = window.setTimeout(type, speed);
    else { dlg.typing = false; scheduleAuto(); }
  };
  type();
}

function scheduleAuto() {
  if (!dlg || !dlg.auto) return;
  dlg.timer = window.setTimeout(() => advanceDialogue(), dlg.fast ? 500 : 1600);
}

function advanceDialogue() {
  if (!dlg) return;
  if (dlg.timer !== null) { clearTimeout(dlg.timer); dlg.timer = null; }
  const line = dlg.lines[dlg.idx];
  if (dlg.typing) { // 先顯示全文
    dlg.typing = false;
    $('dlg-text').textContent = line.text;
    scheduleAuto();
    return;
  }
  dlg.log.push({ name: speakerName(line), text: line.text });
  dlg.idx++;
  sfx.cursor();
  renderDialogueLine();
}

function dlgTool(tool: string) {
  if (!dlg) return;
  if (tool === 'skip') { endDialogue(); return; }
  if (tool === 'auto') { dlg.auto = !dlg.auto; renderDialogueLineKeepText(); if (!dlg.typing) scheduleAuto(); return; }
  if (tool === 'fast') { dlg.fast = !dlg.fast; renderDialogueLineKeepText(); return; }
  if (tool === 'log') {
    const logEl = $('dlg-log');
    const cur = dlg.lines[dlg.idx];
    const all = [...dlg.log, ...(cur ? [{ name: speakerName(cur), text: cur.text }] : [])];
    logEl.innerHTML = `<h3>對話紀錄</h3>${all.map((l) => `<div class="log-line">${l.name ? `<span class="log-name">${l.name}</span>` : ''}${l.text}</div>`).join('') || '<div class="log-line">尚無紀錄</div>'}
      <button class="prep-btn" id="dlg-log-close">關閉</button>`;
    logEl.style.display = 'block';
    logEl.onclick = (e) => e.stopPropagation();
    $('dlg-log-close').onclick = (e) => { e.stopPropagation(); logEl.style.display = 'none'; };
  }
}
function renderDialogueLineKeepText() {
  // 切換 AUTO/FAST 時只更新按鈕狀態，不重打字
  if (!dlg) return;
  document.querySelectorAll('#dlg-tools button').forEach((b) => {
    const t = (b as HTMLElement).dataset.tool;
    b.classList.toggle('on', (t === 'auto' && dlg!.auto) || (t === 'fast' && dlg!.fast));
  });
}

function endDialogue() {
  if (!dlg) return;
  if (dlg.timer !== null) clearTimeout(dlg.timer);
  const done = dlg.done;
  dlg = null;
  $('dialogue').style.opacity = '0'; $('dialogue').style.display = 'none'; $('dialogue').style.visibility = 'hidden'; $('dialogue').style.pointerEvents = 'none';
  $('dialogue').style.removeProperty('background'); // #27-FIX 過場底層不殘留到戰場對話
  $('stage').classList.remove('in-dialogue');
  done();
}

/** 互動格／戰術格提示文字（接在地形欄後，不覆寫既有 terrainInfoText 格式）。 */
function interactiveTileHint(x: number, y: number): string {
  const ch = state?.data.chapter ?? data.chapter;
  if (state && chestAt(state, x, y)) return '｜🗝 寶箱（開箱需鑰匙／潛行）';
  if (state && villageAt(state, x, y)) return '｜🏠 村莊（拜訪免費領取獎勵）';
  if ((ch.villages ?? []).some((v) => v.x === x && v.y === y)) return '｜🏠 村莊（已拜訪）';
  const cage = (ch.minerCages ?? []).find((c) => c.x === x && c.y === y);
  if (cage && (state?.minerCages?.[cage.id] ?? 'trapped') === 'trapped') return '｜⛓ 礦工牢籠（相鄰救援）';
  const gate = (ch.ironGates ?? []).find((g) => g.x === x && g.y === y);
  if (gate) {
    const gs = state?.gates?.[gate.id];
    if (gs && !gs.open) return `｜🚪 鐵柵門 HP ${gs.hp}/${gs.maxHp}（開鎖／破門）`;
    if (gs?.open) return '｜🚪 鐵柵門（已開啟）';
  }
  if ((ch.objectiveTiles ?? []).some((o) => o.x === x && o.y === y)) return '｜🚩 防守據點';
  if ((ch.escapeTiles ?? []).some((e) => e.x === x && e.y === y)) return '｜🏃 脫出區';
  return '';
}

/** #22-v9 點任何格（含空地/取消檢視）左下地形條即時刷新為游標格真實地形，不殘留前目標。 */
function updateTerrainInfoAt(x: number, y: number) {
  if (x < 0 || y < 0 || x >= data.chapter.map.width || y >= data.chapter.map.height) return;
  $('terrain-info').textContent = terrainInfoText(terrainAt(data, data.chapter, x, y)) + interactiveTileHint(x, y);
}
function onTileClick(x: number, y: number) {
  cursor = { x, y };
  updateTerrainInfoAt(x, y); // #22-v9 空地平地立即取代城門等殘留地形
  mapScene.setCursor(x, y);
  const clicked = unitAt(x, y);
  if (mode === 'idle') {
    if (clicked?.faction === 'player' && !clicked.acted) selectUnit(clicked);
    else if (clicked && clicked.faction !== 'player') inspectEnemy(clicked); // 速查卡＋紅區威脅
    else if (clicked) { mapScene.clearHighlights(); showUnitCard(clicked); sfx.cursor(); }
    else { mapScene.clearHighlights(); showUnitCard(null); }
    return;
  }
  if (mode === 'move' && selected) {
    if (clicked?.uid === selected.uid) { showCommands(selected); return; }
    if (clicked) { // #22-v5 一鍵：敵=智慧攻擊、傷友=智慧治療、滿血友=切選
      const decision = smartClickDecision(selected, clicked, legalWeaponOptions(data, selected, 'heal').length > 0);
      if (decision === 'attack') {
        // #22-v8 後悔：無攻擊武器或敵在可達範圍外→取消選取切檢視敵人，不跳錯誤鎖死
        const hasWeapon = legalWeaponOptions(data, selected, 'attack').length > 0;
        const hasApproach = hasWeapon && !!findBestApproachTile(data, data.chapter, state.units, selected, clicked, 'attack');
        if (regretEnemyDecision(hasWeapon, hasApproach) === 'inspect-enemy') { inspectEnemy(clicked); return; }
        void smartApproachTo(clicked, 'attack'); return;
      }
      if (decision === 'heal') { void smartApproachTo(clicked, 'heal'); return; }
      if (decision === 'switch') { selectUnit(clicked); return; }
      showUnitCard(clicked); return;
    }
    const tile = moveTiles.get(`${x},${y}`);
    if (emptyTileDecision(!!tile) === 'move' && tile) { void moveSelectedTo(tile); return; }
    deselect(); // #22-v8 移動範圍外空地：立即取消選取回自由待機
    return;
  }
  if (mode === 'removing' && selected) {
    if (clicked?.uid === selected.uid) { finishUnit(); return; }
    const tile = moveTiles.get(`${x},${y}`);
    if (tile && !clicked) {
      const unit = selected;
      mode = 'battle'; // 鎖輸入（借用）
      mapScene.clearHighlights(); hideCommands(); clearToast();
      sfx.move();
      void (async () => {
        try {
          await mapScene.animateMove(unit, tile.path);
        } catch (err) {
          console.error('[canto]', err); // #22-v10 動畫異常不得鎖死回合
        } finally {
          // 根因修復：舊版 finishUnit 只在 await 成功後執行，動畫 promise 異常/停滯即
          // 停在無按鈕、未 acted、待行不減的死狀態。finally 必落格+acted+idle。
          completeCantoMove(unit, tile);
          mapScene.syncUnits(state.units, unit.uid);
          finishUnit(unit);
        }
      })();
    }
    return;
  }
  if (mode === 'target' && selected) {
    const avail = actionAvailability(data, state.units, selected);
    if (pendingAction === 'song') {
      const targets = songTargetsInRange(state, selected);
      const t = targets.find((u) => u.x === x && u.y === y);
      if (t) {
        hideCommands();
        void doSong(selected, t);
      } else {
        sfx.cancel(); showCommands(selected);
      }
      return;
    }
    if (pendingAction === 'heal') {
      const staff = avail.healWeapons.find((o) => o.index === pendingHealWeaponIndex) ?? avail.healWeapons[0];
      const targets = staff ? targetsForWeapon(data, state.units, selected, staff.weapon) : [];
      const t = targets.find((u) => u.x === x && u.y === y);
      if (t && staff) {
        equipWeaponAt(selected, staff.index); // 確認目標自動裝備選中杖（回復1格祈禱/遠癒>=2光柱依距離）
        pendingHealWeaponIndex = null;
        hideCommands();
        showUnitCard(selected);
        void doHeal(selected, t);
      } else {
        sfx.cancel(); pendingHealWeaponIndex = null; showCommands(selected);
      }
    } else {
      const t = avail.attackTargets.find((u) => u.x === x && u.y === y);
      if (t) {
        // 主手是杖/射程不到時，先自動切到能打中目標的合法攻擊武器，預測不拿杖計算
        const dist = manhattan(selected, t);
        const cur = equippedWeapon(data, selected);
        if (!cur || cur.type === 'staff' || dist < cur.range[0] || dist > cur.range[1]) {
          const opt = avail.attackWeapons.find((o) => dist >= o.weapon.range[0] && dist <= o.weapon.range[1]);
          if (opt) { equipWeaponAt(selected, opt.index); showUnitCard(selected); }
        }
        showForecast(t); // 預測內仍可切換全部可用攻擊武器
      } else {
        sfx.cancel(); showCommands(selected);
      }
    }
  }
}

// ===== 章節流程：開場對話 → 整備 → 戰鬥 =====
async function chapterFlow(skipOpening = false) {
  try {
    await runChapterFlow(skipOpening);
  } catch (err) {
    // #27-FIX 章節流程任何例外不得默默卡死：記錄錯誤並保底打開軍議大廳
    console.error('[chapterFlow]', err);
    try { endDialogue(); } catch { /* ignore */ }
    try { showPrep(); } catch (err2) { console.error('[chapterFlow:showPrep]', err2); }
    toast(`章節載入異常：${err instanceof Error ? err.message : String(err)}`, 4000);
  }
}

/** 切章／開戰／讀中斷檔同步瀏覽器分頁標題、游標落點與左下地形條，杜絕殘留前章橋樑資訊。 */
function syncChapterTitleAndTerrain() {
  document.title = `${GAME_TITLE} — ${data.chapter.title}`;
  const chId = data.chapter.skirmishBaseChapterId ?? data.chapter.id;
  setBgmChapter(chId);
  if (typeof battleScene !== 'undefined' && battleScene) {
    const chIds = new Set<string>([
      ...(state?.units ?? []).map((u) => u.charId),
      ...data.chapter.playerDeploy.map((d) => d.characterId),
      ...data.chapter.enemies.map((e) => e.characterId),
      ...(data.chapter.allyNpcs ?? []).map((a) => a.characterId),
      ...(data.chapter.events ?? []).flatMap((ev) => (ev.units ?? []).map((u) => u.characterId)),
    ]);
    const tiersByChar = new Map<string, SpriteTier>();
    for (const m of campaign?.party ?? []) tiersByChar.set(m.charId, spriteTierForUnit(m));
    for (const u of state?.units ?? []) tiersByChar.set(u.charId, spriteTierForUnit(u));
    void battleScene.preloadChapter(chId, [...chIds], typeof app !== 'undefined' ? (app.renderer as never) : undefined, tiersByChar);
  }
  const focus = state?.units?.find((u) => u.faction === 'player' && u.alive && u.isLord)
    ?? state?.units?.find((u) => u.faction === 'player' && u.alive);
  if (focus) {
    cursor = { x: focus.x, y: focus.y };
  } else {
    cursor = {
      x: Math.max(0, Math.min(data.chapter.map.width - 1, cursor.x)),
      y: Math.max(0, Math.min(data.chapter.map.height - 1, cursor.y)),
    };
  }
  updateTerrainInfoAt(cursor.x, cursor.y);
}

async function runChapterFlow(skipOpening: boolean) {
  flowSeq++;
  checkEndBusy = false;
  setChapter(data, campaign.chapterId);
  mapScene.setChapter();
  titleBg.visible = false;
  $('title-screen').style.display = 'none';
  $('result').style.display = 'none';
  $('stage').classList.remove('in-title');
  $('stage').classList.remove('in-result');
  bossDialogueDone = false;
  goldEarned = 0;
  // 預設編成：強制主角／敗北保護角優先，其次依本章 playerDeploy 名單（確保 Ch.04 新角自動出擊），最後補其餘存活隊員
  const slots = data.chapter.deploySlots ?? data.chapter.playerDeploy.map((d) => ({ x: d.x, y: d.y }));
  const maxDeploy = Math.min(data.chapter.maxDeploy ?? slots.length, slots.length);
  const defeatIds = (data.chapter.defeat?.charIds as string[] | undefined) ?? [];
  const roster = livingParty(campaign);
  const forced = roster.filter((m) => data.characters.get(m.charId)?.isLord || defeatIds.includes(m.charId));
  const chapterPreferred = data.chapter.playerDeploy
    .map((d) => roster.find((m) => m.charId === d.characterId))
    .filter((m): m is PartyMember => !!m && !forced.includes(m));
  const ordered = [
    ...forced,
    ...chapterPreferred,
    ...roster.filter((m) => !forced.includes(m) && !chapterPreferred.includes(m)),
  ]; // #24-C 蒼真澪強制出擊＋優先帶入本章新角（經典模式排除已陣亡隊員）
  deployment = ordered.slice(0, maxDeploy).map((m, i) => ({ charId: m.charId, x: slots[i].x, y: slots[i].y }));
  state = createGame(data, undefined, { deployment, party: campaign.party });
  syncChapterTitleAndTerrain();
  mapScene.root.visible = true;
  mode = skipOpening ? 'prep' : 'dialogue'; // 先切mode再refresh，浮水印不殘留到對話
  refreshHud();
  if (!skipOpening) {
    playBgm('prep');
    syncDebugBgm();
    await playDialogueById(data.chapter.dialogues?.opening, 'story');
  }
  showPrep();
}

let chapterEntryCampaign: Campaign | null = null;

function startBattle() {
  activeSkirmishParentChapterId = null;
  checkEndBusy = false;
  chapterEntryCampaign = snapshotCampaign(campaign); // GDD §8.2 敗北重試保留本章整備狀態
  placeDebug('sys');
  clearMapResidualLayers();
  $('stage').classList.remove('in-prep');
  setChapter(data, campaign.chapterId);
  mapScene.setChapter();
  state = createGame(data, undefined, { deployment, party: campaign.party });
  dangerZoneOn = false;
  rewindHistory = createRewindHistory(MAX_REWINDS_PER_CHAPTER);
  triggeredObjectiveEvents.clear();
  bossDialogueDone = false;
  goldEarned = 0;
  syncChapterTitleAndTerrain();
  mapScene.root.visible = true;
  mode = 'idle';
  playBgm('map_player');
  syncDebugBgm();
  refreshHud();
  mapScene.setCursor(cursor.x, cursor.y);
  mapScene.focusTile(cursor.x, cursor.y);
  void (async () => {
    await playDialogue([{ speaker: 'shiori', expression: 'normal', side: 'right',
      text: '出發前最後確認：編成與裝備都在軍議據點檢查過了。活著回來，這是老師的命令。' }], 'field');
    const reinf1 = applyReinforcements(state, campaign.party); // 第1回合進場增援（如 Ch.02 白石蓮・賽拉斯）
    if (reinf1.units.length > 0) {
      refreshHud();
      mapScene.focusTile(reinf1.units[0].x, reinf1.units[0].y);
      if (reinf1.dialogueId) await playDialogueById(reinf1.dialogueId);
    }
    mode = 'idle'; refreshHud();
    pushRewindSnapshot(rewindHistory, state, campaign, '第 1 回合開始');
    void showPhaseBanner('player');
    toast(`${data.chapter.title}　點選我方角色開始行動`, 2600);
  })();
}

function startSkirmishBattle(parentChapterId: string) {
  const st = skirmishStatusFor(campaign, parentChapterId);
  if (!st.available) { sfx.cancel(); toast('本章邊境演習次數已用完'); return; }
  const skirmishCh = buildSkirmishChapter(data, parentChapterId);
  if (!skirmishCh) { sfx.cancel(); toast('本章尚未開放邊境演習'); return; }
  activeSkirmishParentChapterId = parentChapterId;
  checkEndBusy = false;
  chapterEntryCampaign = snapshotCampaign(campaign);
  placeDebug('sys');
  clearMapResidualLayers();
  $('stage').classList.remove('in-prep');
  data.chapter = skirmishCh;
  mapScene.setChapter();
  state = createGame(data, undefined, { deployment, party: campaign.party });
  dangerZoneOn = false;
  rewindHistory = createRewindHistory(MAX_REWINDS_PER_CHAPTER);
  triggeredObjectiveEvents.clear();
  bossDialogueDone = false;
  goldEarned = 0;
  syncChapterTitleAndTerrain();
  mapScene.root.visible = true;
  mode = 'idle';
  playBgm('map_player');
  syncDebugBgm();
  refreshHud();
  mapScene.setCursor(cursor.x, cursor.y);
  mapScene.focusTile(cursor.x, cursor.y);
  pushRewindSnapshot(rewindHistory, state, campaign, '演習第 1 回合開始');
  void showPhaseBanner('player');
  toast(`邊境演習開始：全滅敵軍！（建議 Lv.${st.recommendedLevel}）`, 2800, 'gold');
}

// ===== 整備畫面 =====
type PrepTab = 'deploy' | 'items' | 'shop' | 'forge' | 'training' | 'save';
type ForgeSubTab = 'enhance' | 'repair' | 'craft' | 'dismantle';
let activeSkirmishParentChapterId: string | null = null;
let prepTab: PrepTab = 'deploy';
let forgeSubTab: ForgeSubTab = 'enhance';
let prepSelMember: string | null = null;
let prepSelItem: { from: 'member' | 'convoy'; index: number } | null = null;
let prepAsideMode: PrepAsideMode = 'briefing'; // #26-A5.2 左欄預設關卡簡報，選角切大立繪

const memberName = (charId: string) => data.characters.get(charId)?.name ?? charId;
/** 準備畫面職業與速查/詳細/HUD 同源：以角色定義＋成員等級解析轉職軌。 */
function prepClassLabel(m: PartyMember): string {
  const def = data.characters.get(m.charId)!;
  return classLabelForUnit({
    charId: m.charId, classId: def.classId, level: m.level, weaponTypes: def.weaponTypes ?? [],
    traits: def.traits ?? [], promotionLine: def.promotionLine, promotionRoute: def.promotionRoute,
    name: def.name, fullName: def.fullName, faction: 'player',
  }, data.classes.get(def.classId)?.name ?? '', data.classes.get(def.classId));
}
function prepMemberUnitLike(m: PartyMember) {
  const def = data.characters.get(m.charId)!;
  return { charId: m.charId, classId: def.classId, wlv: m.wlv, weaponTypes: def.weaponTypes ?? [] };
}
const itemLabel = (item: { itemId: string; uses: number; forgeLevel?: number }) => {
  const def = data.weapons.get(item.itemId)!;
  const broken = isBrokenWeapon(data, item) ? ' [破損]' : '';
  return `${formatForgedWeaponName(def.name, item.forgeLevel)}（${item.uses}/${def.uses}）${broken}`;
};

function placeDebug(where: 'sys' | 'stage') {
  const d = $('debug');
  if (where === 'sys') $('sys-bar').insertBefore(d, $('mute-btn')); // 地圖：頂部工具列音效旁緊湊 ⚙
  else $('stage').appendChild(d); // 準備/標題：獨立完整 ⚙ DEBUG（準備時在 3000G 左側）
  $('debug-toggle').textContent = where === 'sys' ? '⚙' : '⚙ DEBUG';
  $('debug-body').style.display = 'none';
}
function showPrep() {
  placeDebug('stage');
  mode = 'prep';
  playBgm('prep');
  syncDebugBgm();
  mapScene.root.visible = true;
  renderPrep();
  $('stage').classList.add('in-prep');
  $('prep').style.opacity = '1'; $('prep').style.display = 'flex';
  // #27-FIX 根因：startBattle()→clearMapResidualLayers() 會設 visibility:hidden，不恢復則 Ch.01→Ch.02 軍議隱形卡死
  $('prep').style.visibility = 'visible'; $('prep').style.pointerEvents = 'auto';
  refreshHud();
}

/** #26-A5.2 左欄：選中角色大立繪預覽 ↔ 佐倉栞關卡簡報。 */
function prepAsideHtml(): string {
  const m = prepAsideMode === 'character' ? livingParty(campaign).find((x) => x.charId === prepSelMember) : undefined;
  if (m) {
    const def = data.characters.get(m.charId)!;
    return prepCharacterAsideHtml({
      name: def.fullName ?? def.name, classLabel: prepClassLabel(m), level: m.level, maxHp: m.maxHp,
      atk: Math.max(m.stats.str, m.stats.mag), def: m.stats.def, spd: m.stats.spd,
      mov: def.baseStats.mov ?? data.classes.get(def.classId)?.baseMov ?? 5,
      portraitUrl: portraitUrl(m),
    });
  }
  return prepHallAsideHtml(portraitUrlById('shiori') ?? '', shioriBriefing(data.chapter.title, deployment.length, Math.min(data.chapter.maxDeploy ?? deployment.length, (data.chapter.deploySlots ?? []).length || deployment.length), deployment.map((d) => memberName(d.charId)), data.chapter.id), '');
}

function renderPrep() {
  const el = $('prep');
  const forgeOpen = isForgeUnlocked(campaign.chapterId);
  if (!forgeOpen && prepTab === 'forge') prepTab = 'deploy';
  const tabs: [PrepTab, string][] = [
    ['deploy', '出擊編成'],
    ['items', '道具・倉庫'],
    ['shop', '軍需商店'],
    ...(forgeOpen ? ([['forge', '鍛冶工坊']] as [PrepTab, string][]) : []),
    ['training', '經驗・演習'],
    ['save', '戰況存檔'],
  ];
  const isClassic = (campaign.mode ?? 'casual') === 'classic';
  const modeBadge = `<span class="prep-mode-badge ${isClassic ? 'classic' : 'casual'}">${isClassic ? '經典模式' : '休閒模式'}</span>`;
  const prepBg = prepBgFor(campaign.chapterId);
  const prepBgStyle = prepBg === BACKGROUNDS.sortieMarch
    ? `background-image:url(${BACKGROUNDS.sortieMarch})`
    : `background-image:url(${prepBg}),url(${BACKGROUNDS.sortieMarch})`;
  el.innerHTML = `
    <div id="prep-hall-bg" style="${prepBgStyle}"></div>
    <div id="prep-head"><h2>軍議據點大廳　｜　${data.chapter.title}</h2>
      <div class="prep-head-right">${modeBadge}<div id="prep-bexp">✨ BEXP ${campaign.bonusExp ?? 0}</div><div id="prep-gold"><span class="gold-coin">G</span>${campaign.gold} G</div></div></div>
    <div id="prep-tabs">${tabs.map(([t, label]) => `<button data-tab="${t}" class="${prepTab === t ? 'on' : ''}">${label}</button>`).join('')}</div>
    <div id="prep-hall">${prepAsideHtml()}<div id="prep-body">${prepTabHtml()}</div></div>
    <div id="prep-foot">${promotionEntryHtml()}<button class="prep-btn" id="prep-roster-foot" data-open-roster="1">📖 點名簿</button><button class="prep-btn" id="prep-settings-btn" data-open-settings="1">⚙ 設定</button><button class="prep-start-btn" id="prep-start">⚔️ 開始出擊</button></div>`;
  el.querySelectorAll('#prep-tabs button').forEach((b) => {
    (b as HTMLElement).onclick = () => { unlockAudio(); sfx.cursor(); prepTab = (b as HTMLElement).dataset.tab as PrepTab; prepSelItem = null; renderPrep(); };
  });
  $('prep-start').onclick = () => { unlockAudio(); sfx.confirm(); startBattle(); };
  bindPrepBody();
}

function prepTabHtml(): string {
  if (prepTab === 'deploy') return prepDeployHtml();
  if (prepTab === 'items') return prepItemsHtml();
  if (prepTab === 'shop') return prepShopHtml();
  if (prepTab === 'forge') return prepForgeHtml();
  if (prepTab === 'training') return prepTrainingHtml();
  return prepSaveHtml();
}

function prepForgeHtml(): string {
  if (!isForgeUnlocked(campaign.chapterId)) {
    return '<div class="prep-col"><h4>鍛冶工坊</h4><div class="sub">鍛冶工坊將於 Ch.04《黎明堡之夜》起正式開放。</div></div>';
  }
  const matIds = ['iron_ore', 'steel_ingot', 'silver_ingot', 'mithril_ingot', 'starsteel', 'flame_gem'];
  const matBar = `<div class="forge-mat-bar">${matIds.map((id) => `<span class="forge-mat-chip">${data.weapons.get(id)?.name ?? id} <b>${countOwnedItem(campaign, id)}</b></span>`).join('')}</div>`;
  const subTabs: [ForgeSubTab, string][] = [
    ['enhance', '強化'],
    ['repair', '修復'],
    ['craft', '合成'],
    ['dismantle', '分解'],
  ];
  const subTabBar = `<div class="forge-subtabs">${subTabs.map(([id, label]) => `<button class="prep-btn ${forgeSubTab === id ? 'on' : ''}" data-forge-sub="${id}">${label}</button>`).join('')}</div>`;

  let bodyLeft = '';
  let bodyRight = '';
  if (forgeSubTab === 'enhance') {
    const forgeRow = (item: typeof campaign.convoy[number], ownerLabel: string, refKey: string) => {
      const raw = data.weapons.get(item.itemId);
      if (!raw || raw.type === 'item' || raw.type === 'monster' || raw.type === 'staff' || raw.type === 'song') return '';
      const eff = effectiveWeaponDef(raw, item)!;
      const lv = clampForgeLevel(item.forgeLevel);
      const next = nextForgeUpgrade(lv, data);
      const chk = canForgeWeapon(data, campaign, item);
      const matText = next && next.materials.length > 0 ? `＋${formatForgeInputs(data, next.materials)}` : '';
      const nextDesc = next
        ? `→ +${next.level}（威+${next.might} 命+${next.hit} 必+${next.crit}｜${next.cost} G${matText}）`
        : `已達最大強化 (+${MAX_FORGE_LEVEL})`;
      return `<div class="prep-row prep-shop-row"><span class="prep-item-icon">${weaponTypeSvg(raw.type)}</span>
        <div class="prep-item-main"><b>${raw.exclusiveCharId ? '☆' : ''}${itemLabel(item)}</b>
        <div class="sub">${ownerLabel}｜威${eff.might} 命${eff.hit} 必${eff.crit}｜${nextDesc}</div></div>
        <div class="right"><button class="prep-btn" data-forge="${refKey}" ${chk.ok ? '' : 'disabled'} title="${chk.ok ? '' : chk.reason}">${next ? `強化 +${next.level}` : '已滿級'}</button></div></div>`;
    };
    const partyRows = livingParty(campaign).flatMap((m) =>
      (m.weapons ?? []).map((item, i) => forgeRow(item, `${memberName(m.charId)} 持有`, `member:${m.charId}:${i}`)),
    ).filter(Boolean).join('');
    const convoyRows = campaign.convoy.map((item, i) => forgeRow(item, '倉庫', `convoy:${i}`)).filter(Boolean).join('');
    bodyLeft = `<h4>成員裝備強化（+1～+3）</h4>${partyRows || '<div class="sub">（沒有可強化的武器）</div>'}`;
    bodyRight = `<h4>倉庫武器強化</h4>${convoyRows || '<div class="sub">（倉庫中沒有可強化的武器）</div>'}
      <div class="sub prep-shop-note">+1（400G）、+2（800G＋鐵礦石×1）、+3（1400G＋鋼錠×1）。</div>`;
  } else if (forgeSubTab === 'repair') {
    const repairRow = (item: typeof campaign.convoy[number], ownerLabel: string, refKey: string) => {
      const raw = data.weapons.get(item.itemId);
      if (!raw || raw.type === 'item' || raw.type === 'monster' || item.uses >= raw.uses) return '';
      const cost = repairCostFor(data, item);
      const chk = canRepairWeapon(data, campaign, item);
      const brokenBadge = item.uses <= 0 ? ' <span class="broken-tag">破損</span>' : '';
      const matText = cost && cost.materials.length > 0 ? `＋${formatForgeInputs(data, cost.materials)}` : '';
      const costText = cost ? `${cost.gold} G${matText}` : '不可修復';
      return `<div class="prep-row prep-shop-row"><span class="prep-item-icon">${weaponTypeSvg(raw.type)}</span>
        <div class="prep-item-main"><b>${raw.exclusiveCharId ? '☆' : ''}${itemLabel(item)}${brokenBadge}</b>
        <div class="sub">${ownerLabel}｜回復 ${raw.uses - item.uses} 耐久｜費用：${costText}</div></div>
        <div class="right"><button class="prep-btn" data-repair="${refKey}" ${chk.ok ? '' : 'disabled'} title="${chk.ok ? '' : chk.reason}">修復</button></div></div>`;
    };
    const partyRows = livingParty(campaign).flatMap((m) =>
      (m.weapons ?? []).map((item, i) => repairRow(item, `${memberName(m.charId)} 持有`, `member:${m.charId}:${i}`)),
    ).filter(Boolean).join('');
    const convoyRows = campaign.convoy.map((item, i) => repairRow(item, '倉庫', `convoy:${i}`)).filter(Boolean).join('');
    bodyLeft = `<h4>成員裝備修復</h4>${partyRows || '<div class="sub">（目前沒有受損裝備）</div>'}`;
    bodyRight = `<h4>倉庫裝備修復</h4>${convoyRows || '<div class="sub">（倉庫中沒有受損裝備）</div>'}
      <div class="sub prep-shop-note">專武與 S 階武器歸零後保留為「破損」狀態，可於此處修復至滿耐久。</div>`;
  } else if (forgeSubTab === 'craft') {
    const recipes = listForgeRecipes(data, campaign);
    const rows = recipes.map((rec) => {
      const out = data.weapons.get(rec.output);
      const chk = canCraftRecipe(data, campaign, rec.id);
      const inpText = formatForgeInputs(data, rec.inputs);
      const altText = rec.altInputs?.length ? `（替代：${formatForgeInputs(data, rec.altInputs)}）` : '';
      const statText = out ? `威${out.might} 命${out.hit} 必${out.crit} 耐${out.uses}` : '';
      return `<div class="prep-row prep-shop-row"><span class="prep-item-icon">${out ? weaponTypeSvg(out.type) : '⚒'}</span>
        <div class="prep-item-main"><b>${out?.exclusiveCharId ? '☆' : ''}${rec.name}</b>
        <div class="sub">材料：${inpText}${altText}｜${rec.gold} G｜${statText}</div></div>
        <div class="right"><button class="prep-btn" data-craft="${rec.id}" ${chk.ok ? '' : 'disabled'} title="${chk.ok ? '' : chk.reason}">合成</button></div></div>`;
    }).join('');
    bodyLeft = `<h4>素材合成與升階鍛冶</h4>${rows || '<div class="sub">（目前章節尚無可用配方）</div>'}`;
    bodyRight = `<h4>鍛冶說明</h4><div class="sub prep-shop-note">消耗素材與金幣後，產出裝備直接送入隊伍倉庫。標註☆之唯一專武僅可合成 1 次。</div>`;
  } else {
    const disRow = (item: typeof campaign.convoy[number], ownerLabel: string, refKey: string) => {
      const rule = dismantleRuleFor(data, item.itemId);
      const raw = data.weapons.get(item.itemId);
      if (!rule || !raw) return '';
      const chk = canDismantleWeapon(data, campaign, item);
      const outText = formatForgeInputs(data, rule.outputs);
      return `<div class="prep-row prep-shop-row"><span class="prep-item-icon">${weaponTypeSvg(raw.type)}</span>
        <div class="prep-item-main"><b>${itemLabel(item)}</b>
        <div class="sub">${ownerLabel}｜免費分解產出：${outText}</div></div>
        <div class="right"><button class="prep-btn" data-dismantle="${refKey}" ${chk.ok ? '' : 'disabled'} title="${chk.ok ? '' : chk.reason}">分解</button></div></div>`;
    };
    const convoyRows = campaign.convoy.map((item, i) => disRow(item, '倉庫', `convoy:${i}`)).filter(Boolean).join('');
    const partyRows = livingParty(campaign).flatMap((m) =>
      (m.weapons ?? []).map((item, i) => disRow(item, `${memberName(m.charId)} 持有`, `member:${m.charId}:${i}`)),
    ).filter(Boolean).join('');
    bodyLeft = `<h4>可分解武器（倉庫）</h4>${convoyRows || '<div class="sub">（倉庫中沒有可分解的敵方武器）</div>'}`;
    bodyRight = `<h4>可分解武器（成員）</h4>${partyRows || '<div class="sub">（成員身上沒有可分解的武器）</div>'}
      <div class="sub prep-shop-note">鐵鞭／鐵槌／骸骨彎刀／狼牙戰槌等武器可免費分解為鍛冶礦石素材送入倉庫；專武不可分解。</div>`;
  }

  return `<div class="forge-wrap">${matBar}${subTabBar}<div class="forge-cols"><div class="prep-col prep-scroll-hint">${bodyLeft}</div><div class="prep-col prep-scroll-hint">${bodyRight}</div></div></div>`;
}

function prepTrainingHtml(): string {
  const pool = Math.max(0, Math.floor(campaign.bonusExp ?? 0));
  const roster = livingParty(campaign);
  const bexpRows = roster.map((m) => {
    const def = data.characters.get(m.charId)!;
    const toNext = Math.max(1, 100 - m.exp);
    const chk20 = canAllocateBexp(data, campaign, m.charId, 20);
    const chkLv = canAllocateBexp(data, campaign, m.charId, toNext);
    return `<div class="prep-row bexp-row">
      <img class="face-crop" src="${faceCropFor(m.charId, spriteTierForUnit(m)) ?? portraitUrl(m)}" alt="">
      <div class="prep-member-main"><b>${def.name}</b><div class="sub">${prepClassLabel(m)}　Lv.${m.level}　EXP ${m.exp}/100</div>
      <div class="prep-hpbar"><i style="width:${Math.min(100, m.exp)}%"></i></div></div>
      <div class="right bexp-actions">
        <button class="prep-btn" data-bexp="${m.charId}:20" ${chk20.ok ? '' : 'disabled'} title="${chk20.ok ? '' : chk20.reason}">+20 EXP</button>
        <button class="prep-btn" data-bexp="${m.charId}:${toNext}" ${chkLv.ok ? '' : 'disabled'} title="${chkLv.ok ? '' : chkLv.reason}">升 1 級</button>
      </div></div>`;
  }).join('');

  const sk = skirmishStatusFor(campaign, campaign.chapterId);
  const skCard = sk.preset
    ? `<div class="skirmish-card">
        <div class="skirmish-title">${sk.preset.title}</div>
        <div class="skirmish-meta">
          <span>剩餘次數：<b>${sk.remaining}/${sk.maxRuns}</b></span>
          <span>建議等級：<b>Lv.${sk.recommendedLevel}</b></span>
          <span>敵軍數：<b>${sk.preset.enemies.length}</b></span>
          <span>通關賞金：<b>${sk.preset.clearGold} G</b></span>
        </div>
        <div class="sub skirmish-note">重用本章地圖與魔物模板，不消耗主線進度。隊員高於建議等級 +2（Lv.${sk.recommendedLevel + 2} 以上）時經驗將自然衰減防練爆。</div>
        <button class="prep-btn skirmish-start-btn" data-skirmish-start="${campaign.chapterId}" ${sk.available ? '' : 'disabled'}>${sk.available ? '⚔️ 出擊邊境演習' : '本章次數已用完'}</button>
      </div>`
    : `<div class="sub">本章目前尚未開放邊境演習。</div>`;

  return `<div class="prep-col prep-scroll-hint"><h4>獎勵經驗池分配（可用：${pool} BEXP）</h4>${bexpRows || '<div class="sub">（目前沒有可分配經驗的隊員）</div>'}</div>
    <div class="prep-col prep-scroll-hint"><h4>限量邊境演習／遭遇戰</h4>${skCard}</div>`;
}

function prepDeployHtml(): string {
  const slots = data.chapter.deploySlots ?? [];
  const maxDeploy = Math.min(data.chapter.maxDeploy ?? slots.length, slots.length);
  const roster = livingParty(campaign);
  const rows = roster.map((m) => {
    const dep = deployment.find((d) => d.charId === m.charId);
    const def = data.characters.get(m.charId)!;
    return `<div class="prep-row prep-roster-card prep-member-card ${dep ? '' : 'bench'} ${prepSelMember === m.charId ? 'sel' : ''}" data-member="${m.charId}">
      <img class="face-crop" src="${faceCropFor(m.charId, spriteTierForUnit(m)) ?? portraitUrl(m)}" alt="">
      <div class="prep-member-main"><b>${def.name}</b><div class="sub">${prepClassLabel(m)}　Lv.${m.level}　HP ${m.maxHp}/${m.maxHp}</div>
      <div class="prep-hpbar"><i style="width:100%"></i></div></div>
      <div class="right">${dep ? `${deploymentStatusLabel(true)}（${dep.x},${dep.y}）` : deploymentStatusLabel(false)}<br>
      <button class="prep-btn" data-toggle="${m.charId}" ${def.isLord || ((data.chapter.defeat?.charIds as string[] | undefined) ?? []).includes(m.charId) ? 'disabled' : ''}>${dep ? '✓ 已編入' : '+ 編入'}</button></div></div>`;
  }).join('');
  const slotButtons = slots.map((s) => {
    const who = deployment.find((d) => d.x === s.x && d.y === s.y);
    return `<button class="prep-map-slot ${who ? 'occupied' : ''}" data-slot="${s.x},${s.y}" title="${who ? memberName(who.charId) : '出擊格'}"
      style="left:${s.x / data.chapter.map.width * 100}%;top:${s.y / data.chapter.map.height * 100}%;width:${100 / data.chapter.map.width}%;height:${100 / data.chapter.map.height}%">${who ? `<span>${memberName(who.charId)[0]}</span>` : ''}</button>`;
  }).join('');
  const defeatIds = (data.chapter.defeat?.charIds as string[] | undefined) ?? [];
  const defeatText = defeatIds.includes('ren') ? '蒼真・澪或蓮重傷撤退' : defeatIds.includes('mio') ? '蒼真或澪重傷撤退' : '主角倒下';
  return `<div class="prep-col"><h4>出擊成員（${deployment.length}/${maxDeploy}）點選成員後點金框換位</h4>${rows}${revivePanelHtml(data, campaign)}</div>
    <div class="prep-col prep-map-col"><h4>地圖配置</h4>
      <div class="prep-map-wrap"><canvas id="prep-map-canvas" width="640" height="480" aria-label="戰場地形縮圖"></canvas>${slotButtons}</div>
      <div class="prep-map-legend"><span><i class="legend-player"></i>我方</span><span><i class="legend-enemy"></i>敵軍</span><span><i class="legend-slot"></i>出擊格</span><span>村莊回復</span></div>
      <div class="sub prep-victory">勝利條件：${victorySummaryText(data.chapter)}　敗北條件：${defeatText}</div></div>`;
}

function prepItemsHtml(): string {
  const roster = livingParty(campaign);
  const activeRoster = roster.length ? roster : campaign.party;
  const sel = activeRoster.find((m) => m.charId === prepSelMember) ?? activeRoster[0];
  prepSelMember = sel.charId;
  const members = activeRoster.map((m) => {
    const def = data.characters.get(m.charId)!;
    return `<div class="prep-row prep-roster-card prep-items-member ${m.charId === sel.charId ? 'sel' : ''}" data-member="${m.charId}">
      <img class="face-crop" src="${faceCropFor(m.charId, spriteTierForUnit(m)) ?? portraitUrl(m)}" alt="">
      <div class="prep-member-main"><b>${def.name}</b><div class="sub">${prepClassLabel(m)}　Lv.${m.level}　HP ${m.maxHp}/${m.maxHp}</div>
      <div class="prep-hpbar"><i style="width:100%"></i></div></div>
      <div class="right"><span class="prep-roster-badge">武器 ${m.weapons?.length ?? 0}/4<br>道具 ${m.items?.length ?? 0}/4</span></div></div>`;
  }).join('');
  const unitLike = prepMemberUnitLike(sel);
  const bagRow = (item: typeof sel.inventory[number], kind: 'weapon' | 'item', slotIndex: number) => {
    const def = data.weapons.get(item.itemId)!;
    const inventoryIndex = sel.inventory.indexOf(item);
    const equipped = kind === 'weapon' && slotIndex === (sel.equippedWeaponIndex ?? 0);
    const label = inventoryCategoryLabel(data, unitLike, item.itemId);
    const desc = def.type === 'item' ? describeInventoryItem(def, item.uses) : describeWeaponDef(def, item.uses);
    return `<div class="prep-row prep-bag-row ${prepSelItem?.from === 'member' && prepSelItem.index === inventoryIndex ? 'sel' : ''} ${equipped ? 'equipped' : ''}" data-item="member:${inventoryIndex}">
      <span class="prep-item-icon">${weaponTypeSvg(def.type)}</span>
      <div class="prep-item-main"><b>${equipped ? '<span class="prep-eq">E</span>' : ''}${def.exclusiveCharId ? '☆' : ''}${itemLabel(item)}</b>
      <div class="sub"><span class="prep-cat-label">${label}</span>　${desc}</div></div>
      <div class="right"><button class="prep-btn" data-deposit="${inventoryIndex}">存倉庫</button></div></div>`;
  };
  const weaponRows = (sel.weapons ?? []).map((item, i) => bagRow(item, 'weapon', i)).join('') || '<div class="sub prep-empty">（武器欄是空的）</div>';
  const itemRows = (sel.items ?? []).map((item, i) => bagRow(item, 'item', i)).join('') || '<div class="sub prep-empty">（道具欄是空的）</div>';
  const convoy = campaign.convoy.map((item, i) => {
    const def = data.weapons.get(item.itemId)!;
    const label = inventoryCategoryLabel(data, unitLike, item.itemId);
    const desc = def.type === 'item' ? describeInventoryItem(def, item.uses) : describeWeaponDef(def, item.uses);
    return `<div class="prep-row prep-bag-row ${prepSelItem?.from === 'convoy' && prepSelItem.index === i ? 'sel' : ''}" data-item="convoy:${i}">
      <span class="prep-item-icon">${weaponTypeSvg(def.type)}</span>
      <div class="prep-item-main"><b>${def.exclusiveCharId ? '☆' : ''}${itemLabel(item)}</b><div class="sub"><span class="prep-cat-label">${label}</span>　${desc}</div></div>
      <div class="right"><button class="prep-btn" data-withdraw="${i}">給${memberName(sel.charId)}</button></div></div>`;
  }).join('') || '<div class="sub prep-empty">（倉庫是空的）</div>';
  return `<div class="prep-col"><h4>成員（點道具再點其他成員＝交換／給予）</h4>${members}${revivePanelHtml(data, campaign)}</div>
    <div class="prep-col prep-bag-col prep-scroll-hint"><h4>${memberName(sel.charId)} 的個人背包</h4>
      <section class="prep-bag-section"><h5>武器欄（${sel.weapons?.length ?? 0}/4）</h5>${weaponRows}</section>
      <section class="prep-bag-section"><h5>道具・飾品欄（${sel.items?.length ?? 0}/4）</h5>${itemRows}</section>
      <section class="prep-bag-section prep-convoy"><h5>隊伍共用倉庫・輸送隊（${campaign.convoy.length}）</h5><div class="sub prep-convoy-note">共用物資，點「給${memberName(sel.charId)}」才歸入個人背包</div>${convoy}</section></div>`;
}

function prepShopHtml(): string {
  const shop = data.shops.get(campaign.chapterId);
  const isClassic = (campaign.mode ?? 'casual') === 'classic';
  const buyRow = (itemId: string) => {
    const def = data.weapons.get(itemId)!;
    const desc = def.type === 'item' ? describeInventoryItem(def, def.uses) : describeWeaponDef(def, def.uses);
    const limit = shop?.stockLimits?.[itemId];
    const bought = campaign.shopPurchased?.[campaign.chapterId]?.[itemId] ?? 0;
    const remain = typeof limit === 'number' ? Math.max(0, limit - bought) : null;
    const soldOut = remain !== null && remain <= 0;
    const stockBadge = remain !== null ? `<span class="prep-stock-badge">限購 ${remain}/${limit}</span>` : '';
    return `<div class="prep-row prep-shop-row"><span class="prep-item-icon">${weaponTypeSvg(def.type)}</span><div class="prep-item-main"><b>${def.exclusiveCharId ? '☆' : ''}${def.name}${stockBadge}</b>
      <div class="sub">${desc}</div></div>
      <div class="right"><span class="prep-price">${def.price} G</span><br><button class="prep-btn" data-buy="${itemId}" ${soldOut || campaign.gold < (def.price ?? 0) ? 'disabled' : ''}>${soldOut ? '已售罄' : '購買'}</button></div></div>`;
  };
  const allShopIds = [...new Set([...(shop?.armory ?? []), ...(shop?.itemShop ?? [])])]
    .filter((id) => { const def = data.weapons.get(id); return !!def && (!def.classicOnly || isClassic); });
  const weaponShopIds = allShopIds.filter((id) => shopCategoryForDef(data.weapons.get(id)!) === 'weapon');
  const itemShopIds = allShopIds.filter((id) => shopCategoryForDef(data.weapons.get(id)!) === 'item');
  const sellBtn = (itemId: string, attr: string) => {
    const chk = canSellItem(data, itemId);
    const isExcl = Boolean(data.weapons.get(itemId)?.exclusiveCharId);
    if (!chk.ok || isExcl) {
      const reason = !chk.ok ? chk.reason : '專屬武器不可販賣';
      return `<button class="prep-btn prep-btn-locked" disabled aria-disabled="true" title="${reason}">專武禁賣</button>`;
    }
    return `<button class="prep-btn" data-sell="${attr}">賣出</button>`;
  };
  const sellRows = campaign.convoy.map((item, i) => `
    <div class="prep-row"><div><b>${itemLabel(item)}</b><div class="sub">倉庫</div></div>
    <div class="right">${sellBtn(item.itemId, `convoy:${i}`)}</div></div>`).join('')
    + livingParty(campaign).flatMap((m) => m.inventory.map((item, i) => `
    <div class="prep-row"><div><b>${itemLabel(item)}</b><div class="sub">${memberName(m.charId)} 持有</div></div>
    <div class="right">${sellBtn(item.itemId, `member:${m.charId}:${i}`)}</div></div>`)).join('');
  return `<div class="prep-col prep-scroll-hint"><h4>${shopCategoryLabel('weapon')}</h4>${weaponShopIds.map(buyRow).join('')}
      <h4 style="margin-top:16px">${shopCategoryLabel('item')}</h4>${itemShopIds.map(buyRow).join('')}
      <div class="sub prep-shop-note">購買的道具送入倉庫（可在道具・倉庫頁分配）</div></div>
    <div class="prep-col prep-scroll-hint"><h4>販賣（依耐久折價）</h4>${sellRows || '<div class="sub">（無可賣道具）</div>'}</div>`;
}

function slotLabel(slot: number): string {
  const s = listSlots(storage)[slot];
  if (!s) return `存檔格 ${slot + 1}（空）`;
  const ch = data.chapters.get(s.campaign.chapterId);
  const when = new Date(s.savedAt).toLocaleString('zh-TW');
  return `存檔格 ${slot + 1}：${ch?.title ?? s.campaign.chapterId}　${s.campaign.gold} G　${when}`;
}

function prepSaveHtml(): string {
  const slots = listSlots(storage);
  return `<div class="prep-col prep-save-col"><h4>戰況紀錄（3 格）</h4><div class="prep-save-grid">
    ${[0, 1, 2].map((i) => {
      const s = slots[i];
      const chapter = s ? data.chapters.get(s.campaign.chapterId)?.title ?? s.campaign.chapterId : '尚無紀錄';
      const when = s ? new Date(s.savedAt).toLocaleString('zh-TW') : '—';
      return `<section class="prep-save-card ${s ? '' : 'empty'}"><div class="prep-save-no">紀錄 ${i + 1}</div>
        <div class="prep-save-badge">${saveSlotBadge(s?.campaign.chapterId ?? null, campaign.chapterId, s?.campaign.mode, CHAPTER_ORDER)}</div>
        <b>${chapter}</b><div class="sub">隊伍 ${s?.campaign.party.length ?? 0} 人　金幣 ${s?.campaign.gold ?? 0} G</div><div class="sub">${when}</div>
        <div class="prep-save-actions"><button class="prep-btn" data-save="${i}">存檔</button>
        <button class="prep-btn" data-load="${i}" ${s ? '' : 'disabled'}>讀檔</button></div></section>`;
    }).join('')}</div>
    <div class="sub prep-save-note">存檔記錄章節、角色等級／能力／道具耐久、倉庫與金錢。戰鬥中可用「中斷存檔」隨時離開。</div></div>`;
}

/** #22-v4 編成地圖縮圖：離屏 Canvas 程序厚塗地形，不依賴 public 圖片。 */
function drawPrepMapCanvas() {
  const canvas = document.getElementById('prep-map-canvas') as HTMLCanvasElement | null;
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  const { width, height } = data.chapter.map;
  const tw = canvas.width / width, th = canvas.height / height;
  const hash = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, '#496f3d'); grad.addColorStop(.55, '#335c35'); grad.addColorStop(1, '#213f2b');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 180; i++) {
    ctx.beginPath();
    ctx.ellipse(hash(i, 3) * canvas.width, hash(7, i) * canvas.height, 18 + hash(i, 9) * 54, 8 + hash(i, 11) * 22, hash(i, 13), 0, Math.PI * 2);
    ctx.fillStyle = i % 3 ? 'rgba(112,150,76,.20)' : 'rgba(24,58,34,.28)'; ctx.fill();
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const t = terrainAt(data, data.chapter, x, y).id;
    const px = x * tw, py = y * th;
    if (t === 'river' || t === 'bridge') {
      ctx.fillStyle = '#17598f'; ctx.fillRect(px, py, tw, th);
      ctx.fillStyle = 'rgba(95,184,238,.55)'; ctx.beginPath(); ctx.ellipse(px + tw / 2, py + th / 2, tw * .36, th * .22, .4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(10,35,58,.45)'; ctx.fillRect(px, py, 3, th); ctx.fillRect(px + tw - 3, py, 3, th);
    }
    if (t === 'bridge') {
      ctx.fillStyle = '#8a6a42'; ctx.fillRect(px, py + 3, tw, th - 6);
      ctx.strokeStyle = 'rgba(61,44,23,.8)'; ctx.lineWidth = 2;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px + 2, py + i * th / 4); ctx.lineTo(px + tw - 2, py + i * th / 4); ctx.stroke(); }
    }
    if (t === 'forest') for (let i = 0; i < 4; i++) {
      const tx = px + 8 + hash(x * 7 + i, y) * (tw - 16), ty = py + 12 + hash(x, y * 7 + i) * (th - 16);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(tx + 3, ty + 9, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i % 2 ? '#1d5c3a' : '#123d27'; ctx.beginPath(); ctx.moveTo(tx, ty - 15); ctx.lineTo(tx - 11, ty + 9); ctx.lineTo(tx + 11, ty + 9); ctx.closePath(); ctx.fill();
    }
    if (t === 'village') {
      ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.beginPath(); ctx.ellipse(px + tw / 2 + 3, py + th - 5, tw * .42, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e2d2ae'; ctx.fillRect(px + 8, py + th * .48, tw - 16, th * .42);
      ctx.fillStyle = '#9e4a3a'; ctx.beginPath(); ctx.moveTo(px + 4, py + th * .5); ctx.lineTo(px + tw / 2, py + 5); ctx.lineTo(px + tw - 4, py + th * .5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe9a8'; ctx.fillRect(px + 12, py + th * .62, 7, 7); ctx.fillRect(px + tw - 19, py + th * .62, 7, 7);
    }
    if (['fort', 'gate', 'wall'].includes(t)) {
      ctx.fillStyle = t === 'wall' ? '#59606c' : '#7d8794'; ctx.fillRect(px + 2, py + 5, tw - 4, th - 7);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(px + 2, py + th - 6, tw - 4, 5);
      ctx.strokeStyle = 'rgba(35,42,52,.75)'; ctx.lineWidth = 1.4; ctx.strokeRect(px + 5, py + 9, tw - 10, th - 15);
      if (t !== 'wall') { ctx.fillStyle = '#2c313a'; ctx.beginPath(); ctx.arc(px + tw / 2, py + th * .68, 8, Math.PI, 0); ctx.lineTo(px + tw / 2 + 8, py + th - 3); ctx.lineTo(px + tw / 2 - 8, py + th - 3); ctx.closePath(); ctx.fill(); }
    }
    if (t === 'mountain') {
      ctx.fillStyle = '#7d828e'; ctx.beginPath(); ctx.moveTo(px + tw / 2, py + 4); ctx.lineTo(px + 4, py + th - 4); ctx.lineTo(px + tw - 4, py + th - 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#eef4fa'; ctx.beginPath(); ctx.moveTo(px + tw / 2, py + 4); ctx.lineTo(px + tw * .38, py + th * .38); ctx.lineTo(px + tw * .62, py + th * .38); ctx.closePath(); ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 1;
  for (let x = 0; x <= width; x++) { ctx.beginPath(); ctx.moveTo(x * tw, 0); ctx.lineTo(x * tw, canvas.height); ctx.stroke(); }
  for (let y = 0; y <= height; y++) { ctx.beginPath(); ctx.moveTo(0, y * th); ctx.lineTo(canvas.width, y * th); ctx.stroke(); }
  const marker = (x: number, y: number, fill: string, stroke: string) => {
    const cx = (x + .5) * tw, cy = (y + .5) * th;
    ctx.save(); ctx.shadowColor = stroke; ctx.shadowBlur = 12;
    ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy - 13); ctx.lineTo(cx + 11, cy); ctx.lineTo(cx, cy + 13); ctx.lineTo(cx - 11, cy); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  };
  for (const e of data.chapter.enemies) marker(e.x, e.y, 'rgba(150,24,38,.92)', '#ff8090');
  for (const d of deployment) marker(d.x, d.y, 'rgba(24,74,140,.95)', '#ffd76a');
  const vg = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, canvas.width * .28, canvas.width / 2, canvas.height / 2, canvas.width * .72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.42)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function bindPrepBody() {
  drawPrepMapCanvas();
  $('prep').querySelectorAll('[data-prep-aside]').forEach((b) => {
    (b as HTMLElement).onclick = () => { unlockAudio(); sfx.cursor(); prepAsideMode = (b as HTMLElement).dataset.prepAside as PrepAsideMode; renderPrep(); };
  });
  $('prep').querySelectorAll('[data-open-roster]').forEach((b) => {
    (b as HTMLElement).onclick = () => { unlockAudio(); sfx.confirm(); openRosterModal('students'); };
  });
  $('prep').querySelectorAll('[data-open-settings]').forEach((b) => {
    (b as HTMLElement).onclick = () => { unlockAudio(); sfx.confirm(); openSettingsModal(); };
  });
  const el = $('prep');
  el.querySelectorAll('[data-member]').forEach((row) => {
    (row as HTMLElement).onclick = () => {
      unlockAudio();
      const charId = (row as HTMLElement).dataset.member!;
      // 道具交換：已選道具且點其他成員 → 給予/交換
      if (prepTab === 'items' && prepSelItem?.from === 'member' && prepSelMember && charId !== prepSelMember) {
        const from = campaign.party.find((m) => m.charId === prepSelMember)!;
        const to = campaign.party.find((m) => m.charId === charId)!;
        if (tradeItem(from, prepSelItem.index, to, -1)) { sfx.confirm(); toast(`把道具交給 ${memberName(charId)}`); }
        else { sfx.cancel(); toast('對方道具欄已滿'); }
        prepSelItem = null;
        renderPrep();
        return;
      }
      prepSelMember = charId;
      prepAsideMode = 'character'; // #26-A5.2 點選角色左欄切大立繪
      sfx.cursor();
      renderPrep();
    };
  });
  el.querySelectorAll('[data-toggle]').forEach((b) => {
    (b as HTMLElement).onclick = (e) => {
      e.stopPropagation(); unlockAudio();
      const charId = (b as HTMLElement).dataset.toggle!;
      const slots = data.chapter.deploySlots ?? [];
      const maxDeploy = Math.min(data.chapter.maxDeploy ?? slots.length, slots.length);
      const idx = deployment.findIndex((d) => d.charId === charId);
      if (idx >= 0) deployment.splice(idx, 1);
      else if (deployment.length < maxDeploy) {
        const free = slots.find((s) => !deployment.some((d) => d.x === s.x && d.y === s.y));
        if (free) deployment.push({ charId, x: free.x, y: free.y });
      } else { toast('出擊人數已滿'); sfx.cancel(); return; }
      sfx.confirm(); renderPrep();
    };
  });
  el.querySelectorAll('[data-slot]').forEach((cell) => {
    (cell as HTMLElement).onclick = () => {
      unlockAudio();
      const [x, y] = (cell as HTMLElement).dataset.slot!.split(',').map(Number);
      const slots = data.chapter.deploySlots ?? [];
      if (!slots.some((s) => s.x === x && s.y === y)) return;
      const occupant = deployment.find((d) => d.x === x && d.y === y);
      const mine = deployment.find((d) => d.charId === prepSelMember);
      if (mine && occupant && occupant !== mine) {
        [mine.x, occupant.x] = [occupant.x, mine.x];
        [mine.y, occupant.y] = [occupant.y, mine.y];
        sfx.confirm();
      } else if (mine) { mine.x = x; mine.y = y; sfx.confirm(); }
      else if (occupant) prepSelMember = occupant.charId;
      renderPrep();
    };
  });
  el.querySelectorAll('[data-item]').forEach((row) => {
    (row as HTMLElement).onclick = () => {
      unlockAudio();
      const [from, idx] = (row as HTMLElement).dataset.item!.split(':');
      const index = Number(idx);
      // 點自己武器＝裝備（只移金框，槽位順序不變）
      if (prepSelItem?.from === 'member' && from === 'member' && prepSelItem.index === index && prepSelMember) {
        const m = campaign.party.find((x) => x.charId === prepSelMember)!;
        const item = m.inventory[index];
        const weaponIndex = m.weapons?.indexOf(item) ?? -1;
        if (weaponIndex >= 0 && canEquip(data, prepMemberUnitLike(m), item.itemId).ok) {
          m.equippedWeaponIndex = weaponIndex; sfx.confirm();
        } else sfx.cancel();
        prepSelItem = null; renderPrep(); return;
      }
      prepSelItem = { from: from as 'member' | 'convoy', index };
      sfx.cursor(); renderPrep();
    };
  });
  el.querySelectorAll('[data-deposit]').forEach((b) => {
    (b as HTMLElement).onclick = (e) => {
      e.stopPropagation(); unlockAudio();
      const m = campaign.party.find((x) => x.charId === prepSelMember)!;
      if (depositToConvoy(m, Number((b as HTMLElement).dataset.deposit), campaign.convoy)) sfx.confirm();
      else { sfx.cancel(); toast('倉庫已滿'); }
      prepSelItem = null; renderPrep();
    };
  });
  el.querySelectorAll('[data-withdraw]').forEach((b) => {
    (b as HTMLElement).onclick = (e) => {
      e.stopPropagation(); unlockAudio();
      const m = campaign.party.find((x) => x.charId === prepSelMember)!;
      if (withdrawFromConvoy(m, campaign.convoy, Number((b as HTMLElement).dataset.withdraw))) sfx.confirm();
      else { sfx.cancel(); toast('道具欄已滿'); }
      prepSelItem = null; renderPrep();
    };
  });
  el.querySelectorAll('[data-buy]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      const r = buyItem(data, campaign, (b as HTMLElement).dataset.buy!);
      if (r.ok) { sfx.coin(); toast('購買完成，已送入倉庫'); } else { sfx.cancel(); toast(r.reason); }
      renderPrep();
    };
  });
  el.querySelectorAll('[data-forge-sub]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      sfx.cursor();
      forgeSubTab = (b as HTMLElement).dataset.forgeSub as ForgeSubTab;
      renderPrep();
    };
  });
  el.querySelectorAll('[data-forge]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      const [where, a, bIdx] = (b as HTMLElement).dataset.forge!.split(':');
      let target: typeof campaign.convoy[number] | undefined;
      if (where === 'convoy') target = campaign.convoy[Number(a)];
      else {
        const m = campaign.party.find((x) => x.charId === a);
        target = m?.weapons?.[Number(bIdx)];
      }
      const res = forgeWeapon(data, campaign, target);
      if (res.ok) { sfx.confirm(); toast(`鍛冶成功：${res.effectiveDef.name}（-${res.cost} G）`); }
      else { sfx.cancel(); toast(res.reason); }
      renderPrep();
    };
  });
  el.querySelectorAll('[data-repair]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      const [where, a, bIdx] = (b as HTMLElement).dataset.repair!.split(':');
      const target = where === 'convoy'
        ? campaign.convoy[Number(a)]
        : campaign.party.find((x) => x.charId === a)?.weapons?.[Number(bIdx)];
      const res = repairWeapon(data, campaign, target);
      if (res.ok) { sfx.confirm(); toast(`修復完成：${res.def.name}（回復 ${res.restoredUses} 耐久｜-${res.goldSpent} G）`); }
      else { sfx.cancel(); toast(res.reason); }
      renderPrep();
    };
  });
  el.querySelectorAll('[data-craft]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      const recipeId = (b as HTMLElement).dataset.craft!;
      const res = craftRecipe(data, campaign, recipeId);
      if (res.ok) { sfx.confirm(); toast(`合成成功：${res.outputDef.name}（已送入倉庫）`, 2600, 'gold'); }
      else { sfx.cancel(); toast(res.reason); }
      renderPrep();
    };
  });
  el.querySelectorAll('[data-dismantle]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      const [where, a, bIdx] = (b as HTMLElement).dataset.dismantle!.split(':');
      const res = where === 'convoy'
        ? dismantleWeapon(data, campaign, { kind: 'convoy', index: Number(a) })
        : dismantleWeapon(data, campaign, { kind: 'member', member: campaign.party.find((x) => x.charId === a)!, index: Number(bIdx) });
      if (res.ok) { sfx.confirm(); toast(`分解完成，獲得：${res.outputNames.join('、')}`, 2400, 'gold'); }
      else { sfx.cancel(); toast(res.reason); }
      renderPrep();
    };
  });
  el.querySelectorAll('[data-bexp]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      const [charId, amtStr] = (b as HTMLElement).dataset.bexp!.split(':');
      const res = allocateBexp(data, campaign, charId, Number(amtStr), state.rng);
      if (res.ok) {
        if (res.levelUps.length > 0) {
          sfx.levelup();
          const promo = res.levelUps.find((u) => u.promoted)?.promoted;
          toast(`${memberName(charId)} 獲得 ${res.spent} BEXP，升至 Lv.${res.levelAfter}${promo ? `（自動晉階 T${promo.tier}！）` : '！'}`, 2600, 'gold');
        } else {
          sfx.confirm();
          toast(`${memberName(charId)} 獲得 ${res.spent} BEXP（EXP ${res.expAfter}/100）`);
        }
      } else {
        sfx.cancel();
        toast(res.reason);
      }
      renderPrep();
    };
  });
  el.querySelectorAll('[data-skirmish-start]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      sfx.confirm();
      startSkirmishBattle((b as HTMLElement).dataset.skirmishStart!);
    };
  });
  el.querySelectorAll('[data-sell]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      const parts = (b as HTMLElement).dataset.sell!.split(':');
      const price = parts[0] === 'convoy'
        ? sellItem(data, campaign, { kind: 'convoy', index: Number(parts[1]) })
        : sellItem(data, campaign, { kind: 'member', member: campaign.party.find((m) => m.charId === parts[1])!, index: Number(parts[2]) });
      if (price >= 0) { sfx.coin(); toast(`賣出獲得 ${price} G`); }
      else { sfx.cancel(); toast('專屬武器不可販賣'); }
      renderPrep();
    };
  });
  el.querySelectorAll('[data-revive]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      const charId = (b as HTMLElement).dataset.revive!;
      const r = reviveDeadUnit(data, campaign, charId);
      if (r.ok) {
        sfx.heal();
        toast(`${memberName(charId)} 已透過復活藥水歸隊！`, 2600);
        prepSelMember = charId;
      } else {
        sfx.cancel();
        toast(r.reason);
      }
      renderPrep();
    };
  });
  el.querySelectorAll('[data-save]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      saveToSlot(storage, Number((b as HTMLElement).dataset.save), campaign);
      sfx.confirm(); toast('存檔完成'); renderPrep();
    };
  });
  el.querySelectorAll('[data-load]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      unlockAudio();
      const s = listSlots(storage)[Number((b as HTMLElement).dataset.load)];
      if (!s) return;
      campaign = normalizeCampaign(data, s.campaign);
      sfx.confirm(); toast('讀檔完成');
      void chapterFlow(true);
    };
  });
}


/** #22-v8 全螢幕/resize 後依當前狀態單一來源重繪疊層與底欄（根治底欄消失/紅菱孤兒/目標卡死）。 */
function refreshInteractionOverlays() {
  if (!mapScene || !state) return;
  if (mode === 'command' && selected) { showCommands(selected); return; } // 底欄重建貼底可見＋清高亮
  if (mode === 'target' && selected) { startTarget(pendingAction); return; } // 目標格/取消鈕即時重繪
  if (mode === 'move' && selected) { enterMoveSelect(); return; }
  if (mode === 'removing') { mapScene.setHighlights(new Set(moveTiles.keys()), new Set()); return; }
  if (mode === 'forecast') { clearToast(); mapScene.clearHighlights(); return; }
  if (mode === 'idle') {
    if (inspectedUnit && inspectedUnit.faction !== 'player' && inspectedUnit.alive)
      mapScene.setHighlights(new Set(), threatRange(data, data.chapter, state.units, inspectedUnit));
    else mapScene.clearHighlights();
    refreshHud(); return;
  }
  mapScene.redrawOverlays();
}
async function init() {
  // 首頁防卡：標題按鈕在任何 await（WebGL/預載）之前先綁定，init未完成點擊排隊自動開始
  if ((window as any).__bootSelectedMode === 'classic') selectedGameMode = 'classic';
  const syncModePills = () => {
    document.querySelectorAll<HTMLElement>('#title-mode-toggle [data-game-mode]').forEach((el) => {
      const active = el.dataset.gameMode === selectedGameMode;
      el.classList.toggle('on', active);
      el.setAttribute('aria-checked', String(active));
    });
  };
  syncModePills();
  document.querySelectorAll<HTMLElement>('#title-mode-toggle [data-game-mode]').forEach((btn) => {
    btn.onclick = () => {
      unlockAudio(); sfx.cursor();
      selectedGameMode = btn.dataset.gameMode === 'classic' ? 'classic' : 'casual';
      syncModePills();
    };
  });
  if ((window as any).__bootPendingStart) { pendingStart = true; $('start-btn').textContent = '載入中…'; }
  $('start-btn').onclick = async () => {
    unlockAudio(); sfx.confirm();
    if (!initReady) { pendingStart = true; $('start-btn').textContent = '載入中…'; toast('載入中，完成後自動開始', 3000); return; }
    campaign = newCampaign(data, selectedGameMode);
    await chapterFlow(false);
  };
  const vb = document.createElement('div');
  vb.id = 'version-badge';
  vb.textContent = 'v ' + __BUILD_TIME__.slice(0, 16).replace('T', ' ');
  vb.style.cssText = 'position:absolute;right:6px;bottom:4px;z-index:5;font-size:11px;color:#9fd8ff;opacity:.85;pointer-events:none;text-shadow:0 1px 3px #000';
  $('stage').appendChild(vb); // 掛stage內，CSS #stage:not(.in-title) 強制隱藏（雙重防護）
  setLogicalWidth(logicalWidthForViewport(window.innerWidth, window.innerHeight));
  app = new Application();
  await app.init({ width: W, height: H, background: 0x0a1428, antialias: true, resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true });
  $('pixi').appendChild(app.canvas);
  const applyViewport = () => {
    const stage = $('stage');
    // #22-v8 手機動態視口：以 visualViewport 實際可見尺寸定 stage（100dvh 在全螢幕切換瞬間會大於可見區，底欄被推到摺線下消失）
    const vv = window.visualViewport;
    const cw = Math.round(vv?.width || window.innerWidth), ch = Math.round(vv?.height || window.innerHeight);
    document.documentElement.style.setProperty('--app-w', `${cw}px`);
    document.documentElement.style.setProperty('--app-h', `${ch}px`);
    const lw = logicalWidthForViewport(cw, ch);
    if (lw !== W) setLogicalWidth(lw);
    app.renderer.resize(W, H);
    // canvas 保持邏輯比例填滿（20:9/21:9 無黑邊；較方螢幕置中不拉伸）
    const scale = Math.min(cw / W, ch / H);
    app.canvas.style.width = `${Math.round(W * scale)}px`;
    app.canvas.style.height = `${Math.round(H * scale)}px`;
    if (titleBg) { titleBg.width = W * 1.04; titleBg.height = H * 1.04; titleBg.position.set(-W * .02, -H * .02); }
    mapScene?.relayout(cw, ch); // #22-v6 安全內距 fit；relayout 內含孤兒清理＋疊層單一來源重繪
    battleScene?.relayout();
    refreshInteractionOverlays(); // #22-v8 依 command/target/idle 狀態重繪目標疊層與底欄
  };
  let resizeTimer = 0;
  const scheduleViewport = () => { window.clearTimeout(resizeTimer); resizeTimer = window.setTimeout(applyViewport, 60); };
  window.addEventListener('resize', scheduleViewport);
  window.addEventListener('orientationchange', scheduleViewport);
  window.visualViewport?.addEventListener('resize', scheduleViewport);
  window.visualViewport?.addEventListener('scroll', scheduleViewport);
  const syncFullscreenLabel = () => {
    const fb = document.getElementById('fullscreen-btn-title');
    if (fb) fb.textContent = document.fullscreenElement ? '退出全螢幕' : '全螢幕';
  };
  // #22-v8 全螢幕切換立即重算＋轉場後補算（120/350ms），不等 60ms debounce 累積事件
  document.addEventListener('fullscreenchange', () => {
    syncFullscreenLabel();
    applyViewport();
    window.setTimeout(applyViewport, 120);
    window.setTimeout(applyViewport, 350);
  });
  if ('ResizeObserver' in window) new ResizeObserver(scheduleViewport).observe($('stage'));
  const toggleFullscreen = async () => {
    unlockAudio();
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
    } catch { toast('此瀏覽器不支援全螢幕，可加到桌面開啟'); }
    syncFullscreenLabel();
    scheduleViewport();
  };
  syncFullscreenLabel();
  $('fullscreen-btn').onclick = () => void toggleFullscreen();
  $('fullscreen-btn-title').onclick = (e) => { e.stopPropagation(); void toggleFullscreen(); };
  $('settings-btn').onclick = () => { unlockAudio(); sfx.confirm(); openSettingsModal(); };
  $('settings-btn-title').onclick = (e) => { e.stopPropagation(); unlockAudio(); sfx.confirm(); openSettingsModal(); };
  $('credits-btn-title').onclick = (e) => { e.stopPropagation(); unlockAudio(); sfx.confirm(); openCreditsModal(); };
  installVisibilityAudioGuard();
  document.addEventListener('visibilitychange', () => { if (document.hidden) warAmbience.stop(); });

  await Promise.race([Promise.all(Object.values(SPRITES).map((u) => loadTexture(u).catch(() => null))), wait(4000)]); // 預載逾時保底，禁首頁卡死
  titleBg = new Sprite(await Promise.race([loadTexture(BACKGROUNDS.plainFortress), wait(4000).then(() => Texture.EMPTY)]));
  titleBg.width = W * 1.04; titleBg.height = H * 1.04; titleBg.position.set(-W * .02, -H * .02);
  app.stage.addChild(titleBg);

  state = createGame(data);
  mapScene = new MapScene(data);
  mapScene.root.visible = false;
  battleScene = new BattleScene(data);
  // #26-A7 預載入Pixi快取+GPU預上傳（分批讓出主線程）；chapterPreloader probe改在預載完成後才跑，
  // 舊版兩者並行重複decode同一批圖互相搶頻寬，是首戰頓卡來源之一。
  void battleScene.preload()
    .then(() => battleScene.warmupGpu(app.renderer as never))
    .then(() => preloadChapterAssets('ch01', { backgroundUrls: [BACKGROUNDS.ch01BattlePlain, BACKGROUNDS.ch01BattleForest, BACKGROUNDS.forestBattle, BACKGROUNDS.bridgeBattle] })
      .then(() => preloadChapterAssets('ch02', { backgroundUrls: [BACKGROUNDS.ch02BattleScorched] }))
      .then(() => preloadChapterAssets('ch03', { backgroundUrls: [BACKGROUNDS.ch03BattleMine] }))
      .then(() => preloadChapterAssets('ch04', { backgroundUrls: [BACKGROUNDS.ch04BattleNight] }))
      .then(() => preloadChapterAssets('ch05', { backgroundUrls: [BACKGROUNDS.ch05BattleCanyon] }))
      .then(() => preloadChapterAssets('ch06', { backgroundUrls: [BACKGROUNDS.ch06BattlePrison] }))) // Ch.01–06 2W 戰鬥背景預載
    .catch(() => null);
  document.addEventListener('pointerdown', () => warAmbience.warmup(), { once: true }); // #26-A7 AudioContext首觸預建，首戰不臨時建
  app.stage.addChild(mapScene.root, battleScene.root);
  applyViewport();
  app.ticker.add((ticker) => {
    const dt = ticker.deltaMS / 1000;
    mapScene.update(dt);
    battleScene.update(dt);
  });

  // 點擊座標轉格
  const tileFromEvent = (e: PointerEvent) => {
    const rect = app.canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width * W;
    const py = (e.clientY - rect.top) / rect.height * H;
    return mapScene.screenToTile(px, py); // #22-v6 反解安全區縮放
  };
  // #22-v7 隊伍抽屜開關＋點外關閉
  const ptBtn = document.getElementById('party-toggle');
  if (ptBtn) ptBtn.onclick = (e) => { e.stopPropagation(); unlockAudio(); partyDrawerOpen = !partyDrawerOpen; sfx.cursor(); refreshHud(); };
  const scrimEl = document.getElementById('party-scrim');
  if (scrimEl) scrimEl.onclick = () => { partyDrawerOpen = false; refreshHud(); };
  let longPressTimer = 0; let longPressed = false;
  // #22-v7 全幅地圖拖曳捲動：位移>10px 視為拖曳平移（不觸發點格），短按放開才點格
  let dragStart: { x: number; y: number; gx: number; gy: number; lx: number; ly: number } | null = null;
  let dragged = false;
  app.canvas.addEventListener('pointerdown', (e) => {
    unlockAudio();
    if (mode === 'title' || mode === 'prep' || mode === 'dialogue' || mode === 'battle' || mode === 'enemy' || mode === 'forecast' || mode === 'over') return;
    const { gx, gy } = tileFromEvent(e);
    dragStart = { x: e.clientX, y: e.clientY, gx, gy, lx: e.clientX, ly: e.clientY }; dragged = false;
    longPressed = false;
    const u = (gx >= 0 && gy >= 0 && gx < data.chapter.map.width && gy < data.chapter.map.height) ? unitAt(gx, gy) : undefined;
    if (u) {
      window.clearTimeout(longPressTimer);
      longPressTimer = window.setTimeout(() => { if (!detailOpenAllowed(mode)) return; longPressed = true; sfx.cursor(); showUnitDetail(u); }, 520); // #22-v8 command/target 禁誤開詳細
    }
  });
  const cancelLongPress = () => window.clearTimeout(longPressTimer);
  app.canvas.addEventListener('pointermove', (e) => {
    if (!dragStart) return;
    const dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
    if (!dragged && Math.hypot(dx, dy) > 10) { dragged = true; cancelLongPress(); }
    if (dragged) {
      const rect = app.canvas.getBoundingClientRect();
      mapScene.panBy((e.clientX - dragStart.lx) / rect.width * W, (e.clientY - dragStart.ly) / rect.height * H);
    }
    dragStart.lx = e.clientX; dragStart.ly = e.clientY;
  });
  app.canvas.addEventListener('pointerup', () => {
    cancelLongPress();
    if (dragStart && !dragged && !longPressed && mode !== 'command') {
      const { gx, gy } = dragStart;
      if (gx >= 0 && gy >= 0 && gx < data.chapter.map.width && gy < data.chapter.map.height) onTileClick(gx, gy);
    }
    dragStart = null; dragged = false;
  });
  app.canvas.addEventListener('pointercancel', () => { cancelLongPress(); dragStart = null; dragged = false; });
  app.canvas.addEventListener('dblclick', (e) => {
    if (!detailOpenAllowed(mode)) return; // #22-v8 command/target 禁誤開詳細頁干擾流程
    const { gx, gy } = tileFromEvent(e as PointerEvent);
    const u = unitAt(gx, gy);
    if (u) { unlockAudio(); sfx.cursor(); showUnitDetail(u); }
  });

  window.addEventListener('keydown', (e) => {
    if (mode === 'dialogue' && (e.key === 'z' || e.key === 'Enter' || e.key === ' ')) { advanceDialogue(); return; }
    if (!['idle', 'move', 'target', 'removing'].includes(mode)) return;
    const dirs: Record<string, Pos> = { ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 } };
    if (dirs[e.key]) {
      cursor = {
        x: Math.max(0, Math.min(data.chapter.map.width - 1, cursor.x + dirs[e.key].x)),
        y: Math.max(0, Math.min(data.chapter.map.height - 1, cursor.y + dirs[e.key].y)),
      };
      mapScene.setCursor(cursor.x, cursor.y); mapScene.focusTile(cursor.x, cursor.y);
      sfx.cursor();
      e.preventDefault();
    } else if (e.key === 'z' || e.key === 'Enter') onTileClick(cursor.x, cursor.y);
    else if (e.key === 'x' || e.key === 'Escape') {
      if (mode === 'move') deselect();
      else if (mode === 'target' && selected) showCommands(selected);
      else if (mode === 'removing') finishUnit();
    }
  });

  syncAnimBtnUi();
  $('anim-toggle').onclick = () => {
    unlockAudio();
    battleAnimOn = !battleAnimOn;
    userSettings.battleAnim = battleAnimOn;
    saveUserSettings(storage, userSettings);
    syncAnimBtnUi();
    sfx.confirm();
    toast(battleAnimOn ? '戰鬥動畫 ON：切換實機戰鬥畫面' : '戰鬥動畫 OFF：地圖上快速結算', 1800);
  };
  $('end-turn').onclick = () => {
    if (mode !== 'idle' && mode !== 'move') return;
    unlockAudio();
    const warn = endTurnConfirmMessage(state);
    const goEnd = () => { deselectSilent(); void enemyPhase(); };
    if (warn) openConfirmModal(warn, goEnd);
    else goEnd();
  };
  const objBarBtn = document.getElementById('objective-bar');
  if (objBarBtn) objBarBtn.onclick = () => { unlockAudio(); sfx.confirm(); openObjectiveModal(); };
  const dangerBtn = document.getElementById('danger-btn');
  if (dangerBtn) dangerBtn.onclick = () => {
    unlockAudio();
    dangerZoneOn = !dangerZoneOn;
    sfx.confirm();
    syncDangerZone();
    toast(dangerZoneOn ? '已顯示全敵威脅範圍（紅＝帝國／紫＝魔王軍）' : '已隱藏全敵威脅範圍', 1600);
  };
  const rewindBtn = document.getElementById('rewind-btn');
  if (rewindBtn) rewindBtn.onclick = () => {
    if (mode !== 'idle' && mode !== 'move') return;
    unlockAudio();
    const res = applyRewind(rewindHistory, state, campaign);
    if (!res.ok) { sfx.cancel(); toast(res.reason, 1800); return; }
    deselectSilent();
    sfx.confirm();
    refreshHud();
    toast(`時光回溯至「${res.label}」（剩餘 ${res.remaining}/${rewindHistory.maxUses} 次）`, 2200, 'gold');
  };

  // Debug
  const muteBtn = $('mute-btn') as HTMLButtonElement;
  syncMuteBtnUi();
  muteBtn.onclick = () => {
    unlockAudio();
    const next = !isMuted();
    userSettings.muted = next;
    setMuted(next);
    if (next) warAmbience.stop();
    saveUserSettings(storage, userSettings);
    syncMuteBtnUi();
    if (!next) { playBgm(mode === 'title' ? 'title' : mode === 'prep' ? 'prep' : resolveMapBgm(state.phase === 'enemy' || state.phase === 'enemy2' ? 'enemy' : 'player')); sfx.confirm(); }
  };
  let audioToastAt = 0;
  window.addEventListener('srpg-audio-error', (e) => {
    const d = (e as CustomEvent).detail;
    console.error('[audio]', d);
    if (mode === 'battle' || $('stage').classList.contains('in-battle')) return; // 不蓋戰鬥畫面
    if (Date.now() - audioToastAt < 30000) return; // 不常駐重跳
    audioToastAt = Date.now();
    toast('音訊載入失敗，點畫面重試', 2600);
  });
  window.addEventListener('srpg-audio-ok', () => {
    if ($('toast').textContent === '音訊載入失敗，點畫面重試') clearToast(); // 成功/靜音自動清
  });
  window.addEventListener('pointerdown', () => {
    if ($('toast').textContent === '音訊載入失敗，點畫面重試') clearToast(); // 點後消失
  });
  $('debug-toggle').onclick = () => {
    const b = $('debug-body');
    b.style.display = b.style.display === 'grid' ? 'none' : 'grid';
  };
  $('dbg-levelup').onclick = async () => {
    unlockAudio();
    const inspected = inspectedUnit?.alive ? inspectedUnit : null;
    const u = (inspected?.faction === 'player' ? inspected : null)
      ?? (selected?.faction === 'player' ? selected : null)
      ?? state.units.find((x) => x.faction === 'player' && x.alive);
    if (inspected && inspected.faction !== 'player') toast('查看中為敵軍，改升目前選中我方');
    if (!u) { toast('強制升級僅限我方角色'); return; }
    const r = forceLevelUp(u, state.rng, data.classes.get(u.classId)?.statCaps);
    refreshHud(); showUnitCard(u);
    await showLevelUps(u, [r]);
  };
  const warFxBtn = $('dbg-war-fx');
  syncWarFxBtnUi();
  warFxBtn.onclick = () => {
    unlockAudio();
    const on = !warFxEnabled();
    userSettings.warAmbience = on;
    setWarFxEnabled(on);
    syncWarFxBtnUi();
    warAmbience.setEnabled(on);
    saveUserSettings(storage, userSettings);
    toast(on ? '戰場氛圍強化：開（下一場戰鬥生效）' : '戰場氛圍強化：關（純單挑演出）', 1600);
  };
  // #16 DEBUG BGM試聽列
  for (const [id, scene] of [['dbg-bgm-map-enemy', 'map_enemy'], ['dbg-bgm-battle-enemy', 'battle_enemy'], ['dbg-bgm-battle-player', 'battle_player'], ['dbg-bgm-ally-death', 'ally_death']] as const) {
    $(id).onclick = () => { unlockAudio(); playBgm(scene); syncDebugBgm(); toast(`試聽 BGM：${scene}`, 1400); };
  }
  syncDebugBgm();
  let dbgQuoteIdx = 0;
  $('dbg-death-quote').onclick = async () => { // #19 DEBUG預覽遺言（我方蒼真↔Boss葛雷姆輪流）
    unlockAudio();
    const ids = ['kai', 'boss_garem'];
    const u = state.units.find((x) => x.charId === ids[dbgQuoteIdx++ % 2])
      ?? state.units.find((x) => deathQuoteFor(x));
    if (u) await playDeathQuote(u, { force: true });
  };
  $('phase-banner').onclick = () => { if (phaseBannerSkipAllowed(phaseBannerShownAt, performance.now())) hidePhaseBanner(); }; // 寬限後點擊略過
  $('dbg-grant22').onclick = () => {
    unlockAudio();
    // #22一鍵驗收包：配給全套新裝備（依武器種分配、補足Wlv至8）；#23-E 不再給人類敵兵加魔物/飛行標籤
    const give = (charId: string, ids: string[]) => {
      const u = (state.units.find((x) => x.charId === charId && x.faction === 'player')
        ?? campaign.party.find((m) => m.charId === charId)) as Unit | undefined;
      if (!u) {
        if (charId === 'lise') pendingDebugGrant22Lise = true; // 未登場先記旗標，增援入場自動補
        return;
      }
      grantDebugEquipment(data, u, ids);
    };
    give('kai', ['starsteel_katana', 'first_sun_tachi', 'guardian_charm']);
    give('barton', ['silver_lance']);
    give('nia', ['long_bow']);
    give('lise', ['thunder_bolt']);
    give('sister_mio', ['flash_light', 'holy_radiance', 'physic_staff']);
    // 蕾娜預設裝備閃光驗光魔法；遠癒在武器欄可切換（治療目標距>=2觸發ranged）
    for (const x of state.units) if (x.faction === 'enemy') { x.debugTags = []; if (['soldier','brigand','enemy_archer','enemy_mage','boss_garem'].includes(x.charId)) x.traits = (x.traits ?? []).filter((t) => !['undead','demon','flying'].includes(t)); } // #23-E 僅舊人類敵兵去誤標，飛行/魔物保留 trait
    for (const u of state.units) if (u.faction === 'player') u.wlv = Math.max(u.wlv ?? 1, 8);
    sfx.confirm(); refreshHud();
    if (inspectedUnit) showUnitCard(inspectedUnit); else if (selected) showUnitCard(selected);
    toast('#22測試裝備已發放：蒼真星鋼/☆初陽、巴頓銀槍、楓長弓(2~3)、莉瑟落雷、蕾娜閃光/聖輝/遠癒', 4200);
  };
  $('dbg-onehp').onclick = () => {
    unlockAudio();
    const u = (inspectedUnit?.faction === 'player' && inspectedUnit.alive ? inspectedUnit : null)
      ?? (selected?.faction === 'player' && selected.alive ? selected : null)
      ?? state.units.find((x) => x.charId === 'kai' && x.alive)
      ?? state.units.find((x) => x.faction === 'player' && x.alive);
    if (!u) { toast('沒有可設為 1HP 的我方角色'); return; }
    u.hp = 1; sfx.confirm(); refreshHud(); showUnitCard(u);
    toast(`${u.name} 已設為 1HP，可實測護身符發動`, 2200);
  };
  $('dbg-heal').onclick = () => {
    for (const u of state.units) if (u.faction === 'player' && u.alive) u.hp = u.maxHp;
    sfx.heal(); refreshHud();
    if (selected) showUnitCard(selected);
  };

  // 標題畫面：新遊戲 / 繼續遊戲（讀檔）/ 繼續中斷戰鬥
  playBgm('title');
  // 瀏覽器 autoplay 限制：首次互動才解鎖音訊，點標題任意處即播標題曲（按鈕本身也算）
  $('title-screen').addEventListener('pointerdown', () => {
    unlockAudio();
    playBgm('title');
    const hint = $('title-music-hint'); if (hint) hint.style.display = 'none';
  });
  const refreshTitle = () => {
    ($('continue-btn') as HTMLElement).style.display = listSlots(storage).some(Boolean) ? 'block' : 'none';
    ($('suspend-btn-title') as HTMLElement).style.display = loadSuspend(storage) ? 'block' : 'none';
  };
  refreshTitle();
  initReady = true;
  if (pendingStart) { pendingStart = false; $('start-btn').textContent = '開始新遊戲'; campaign = newCampaign(data, selectedGameMode); void chapterFlow(false); }
  const openTitleLoadModal = () => {
    const modal = $('title-load-modal');
    const slots = listSlots(storage);
    const cards = [0, 1, 2].map((i) => {
      const s = slots[i];
      const title = s ? (data.chapters.get(s.campaign.chapterId)?.title ?? s.campaign.chapterId) : '空存檔格';
      const badge = saveSlotBadge(s?.campaign.chapterId ?? null, '', s?.campaign.mode, CHAPTER_ORDER);
      const meta = s ? `隊伍 ${s.campaign.party.length} 人　${s.campaign.gold} G<br>${new Date(s.savedAt).toLocaleString('zh-TW')}` : '尚無紀錄';
      return `<button type="button" class="title-slot-card" data-title-load="${i}" ${s ? '' : 'disabled'}>
        <span class="title-slot-no">存檔格 ${i + 1}</span>
        <span class="title-slot-badge">${badge}</span>
        <span class="title-slot-title">${title}</span>
        <span class="title-slot-meta">${meta}</span>
      </button>`;
    }).join('');
    modal.innerHTML = `<div class="tlm-panel"><h3>選擇要繼續的戰況紀錄</h3><div class="tlm-grid">${cards}</div>
      <button type="button" class="dia-btn" id="title-load-close">返回標題</button></div>`;
    modal.style.display = 'flex';
    modal.onclick = (ev) => { if (ev.target === modal) { ev.stopPropagation(); modal.style.display = 'none'; } };
    $('title-load-close').onclick = (ev) => { ev.stopPropagation(); sfx.cancel(); modal.style.display = 'none'; };
    modal.querySelectorAll<HTMLElement>('[data-title-load]').forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation(); unlockAudio();
        const s = slots[Number(btn.dataset.titleLoad)];
        if (!s) return;
        modal.style.display = 'none';
        campaign = normalizeCampaign(data, s.campaign);
        sfx.confirm();
        toast(`已讀取存檔格 ${Number(btn.dataset.titleLoad) + 1}`);
        void chapterFlow(true);
      };
    });
  };
  $('continue-btn').onclick = (e) => {
    e.stopPropagation();
    unlockAudio();
    sfx.cursor();
    openTitleLoadModal();
  };
  $('suspend-btn-title').onclick = () => {
    unlockAudio();
    const suspend = loadSuspend(storage);
    if (!suspend) return;
    checkEndBusy = false;
    campaign = normalizeCampaign(data, suspend.campaign);
    setChapter(data, suspend.chapterId);
    clearMapResidualLayers();
    placeDebug('sys');
    battleScene.hide();
    mapScene.setChapter();
    state = restoreSuspend(data, suspend);
    bossDialogueDone = suspend.bossDialogueDone;
    goldEarned = suspend.goldEarned;
    $('title-screen').style.display = 'none';
    $('title-load-modal').style.display = 'none';
    $('stage').classList.remove('in-title', 'in-prep', 'in-result', 'in-dialogue', 'in-battle', 'in-forecast', 'in-detail');
    titleBg.visible = false;
    mapScene.root.visible = true;
    mode = 'idle';
    if (state.phase !== 'player') { state.turn++; startPlayerTurn(state, { skipMinerExecution: qaGodMode }); }
    syncChapterTitleAndTerrain();
    mapScene.syncUnits(state.units);
    mapScene.setCursor(cursor.x, cursor.y);
    mapScene.focusTile(cursor.x, cursor.y);
    playBgm(resolveMapBgm('player'));
    syncDebugBgm();
    sfx.confirm();
    toast(`中斷存檔還原：第 ${state.turn} 回合`);
    refreshHud();
  };
  $('suspend-btn').onclick = () => {
    if (mode !== 'idle' && mode !== 'move') return;
    if (activeSkirmishParentChapterId !== null) {
      sfx.cancel();
      toast('邊境演習不支援中斷存檔');
      return;
    }
    unlockAudio();
    deselectSilent();
    syncPartyFromBattle(campaign, state.units);
    saveSuspend(storage, {
      campaign, chapterId: campaign.chapterId,
      turn: state.turn, phase: state.phase,
      units: snapshotUnits(state.units),
      eventsDone: [...state.reinforcementsDone],
      openedChests: [...state.openedChests],
      visitedVillages: [...state.visitedVillages],
      minerCages: { ...state.minerCages },
      factionHate: state.factionHate ? structuredClone(state.factionHate) : undefined,
      refreshedThisTurn: [...state.refreshedThisTurn],
      bossDialogueDone, goldEarned,
    });
    sfx.confirm();
    toast('中斷存檔完成，回到標題畫面');
    setTimeout(() => location.reload(), 900);
  };
  setupQaModeUi();
  refreshHud();
}

const qaModeEnabled = isQaMode();
let qaGodMode = qaModeEnabled;

/** 僅網址帶 ?qa=1 時掛載迷你 QA 控制條與 window.__SRPG_QA__，一般玩家完全不可見。 */
function setupQaModeUi() {
  if (!qaModeEnabled) return;
  const qaChapters = qaChapterIds(data);
  const qaJumpChapter = (chapterId: string) => {
    if (!data.chapters.has(chapterId)) return;
    flowSeq++;
    checkEndBusy = false;
    unlockAudio();
    try { endDialogue(); } catch { /* ignore */ }
    selected = null; origin = null; pendingTarget = null; smartApproach = null;
    $('title-screen').style.display = 'none';
    $('title-load-modal').style.display = 'none';
    $('prep').style.display = 'none';
    $('result').style.display = 'none';
    $('forecast').style.display = 'none';
    $('unit-detail').style.display = 'none';
    $('confirm-modal').style.display = 'none';
    $('stage').classList.remove('in-title', 'in-prep', 'in-result', 'in-dialogue', 'in-forecast', 'in-detail');
    campaign = buildQaChapterCampaign(data, chapterId, campaign?.mode ?? selectedGameMode ?? 'casual');
    sfx.confirm();
    toast(`QA 跳轉：${data.chapters.get(chapterId)?.title ?? chapterId}`, 2000);
    void chapterFlow(false);
  };
  const qaHealAll = () => {
    if (!state) return;
    for (const u of state.units) if (u.faction === 'player' && u.alive) u.hp = u.maxHp;
    sfx.heal();
    refreshHud();
    if (selected) showUnitCard(selected);
    toast('QA：我方全員回復滿血', 1600);
  };
  const qaWinChapter = () => {
    if (!state || mode === 'over' || mode === 'prep' || mode === 'battle') {
      toast('QA：請先在戰場我方階段使用「立即過關」', 2000);
      return;
    }
    deselectSilent();
    void resolveEnd('victory');
  };

  (window as unknown as Record<string, unknown>).__SRPG_QA__ = {
    enabled: true,
    chapters: [...qaChapters],
    isGodMode: () => qaGodMode,
    setGodMode: (on: boolean) => { qaGodMode = Boolean(on); syncGodBtn(); },
    healAll: qaHealAll,
    winChapter: qaWinChapter,
    jumpChapter: qaJumpChapter,
    focusTile: (x: number, y: number) => mapScene.focusTile(x, y),
    tileScreenPos: (x: number, y: number) => {
      const rect = app.canvas.getBoundingClientRect();
      const pt = mapScene.tileToLogical(x, y);
      return {
        x: rect.left + (pt.x / W) * rect.width,
        y: rect.top + (pt.y / H) * rect.height,
      };
    },
    getState: () => ({
      mode,
      turn: state?.turn,
      phase: state?.phase,
      chapterId: data?.chapter?.id,
      units: state?.units?.map((u) => ({
        uid: u.uid, charId: u.charId, faction: u.faction,
        x: u.x, y: u.y, hp: u.hp, maxHp: u.maxHp, alive: u.alive, acted: u.acted,
      })),
      gates: state?.gates,
      openedChests: [...(state?.openedChests ?? [])],
      visitedVillages: [...(state?.visitedVillages ?? [])],
      flags: campaign?.flags,
    }),
    moveUnit: (charId: string, x: number, y: number) => {
      const u = state?.units?.find((t) => t.charId === charId && t.alive);
      if (!u) return false;
      u.x = x; u.y = y; u.acted = false;
      mapScene.syncUnits(state.units);
      return true;
    },
  };

  const bar = document.createElement('div');
  bar.id = 'qa-bar';
  bar.style.cssText = 'position:fixed;left:8px;bottom:42px;z-index:9999;display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:4px 6px;background:rgba(12,18,32,0.88);border:1px solid #f5c542;border-radius:8px;font:600 12px/1.2 sans-serif;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.5);';
  const mkBtn = (label: string, onClick: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = 'padding:3px 7px;border-radius:5px;border:1px solid #6b7aa1;background:#1e293b;color:#f8fafc;cursor:pointer;font:inherit;';
    b.onclick = (e) => { e.stopPropagation(); onClick(); };
    return b;
  };
  const body = document.createElement('span');
  body.style.cssText = 'display:inline-flex;flex-wrap:wrap;gap:4px;align-items:center;';
  const toggleBtn = mkBtn('🛠 QA', () => {
    body.style.display = body.style.display === 'none' ? 'inline-flex' : 'none';
  });
  toggleBtn.style.background = '#854d0e';
  toggleBtn.style.borderColor = '#f5c542';
  const godBtn = mkBtn('', () => {
    qaGodMode = !qaGodMode;
    syncGodBtn();
    toast(qaGodMode ? 'QA 鎖血不死：ON（我方最低 1 HP）' : 'QA 鎖血不死：OFF（正常判定）', 1800);
  });
  const syncGodBtn = () => {
    godBtn.textContent = `不死:${qaGodMode ? 'ON' : 'OFF'}`;
    godBtn.style.background = qaGodMode ? '#14532d' : '#7f1d1d';
    godBtn.style.borderColor = qaGodMode ? '#4ade80' : '#f87171';
  };
  syncGodBtn();
  body.appendChild(godBtn);
  body.appendChild(mkBtn('全補', qaHealAll));
  body.appendChild(mkBtn('立即過關', qaWinChapter));
  qaChapters.forEach((id, idx) => {
    body.appendChild(mkBtn(`Ch.0${idx + 1}`, () => qaJumpChapter(id)));
  });
  bar.appendChild(toggleBtn);
  bar.appendChild(body);
  document.body.appendChild(bar);
}

void init();
export { manhattan, threatRange };
