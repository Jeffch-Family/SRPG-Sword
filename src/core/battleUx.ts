import type {
  ChapterDef, ChapterEvent, GameData, GameMode,
  StatusId, TurnPhase, Unit,
} from './types';
import type { Forecast } from './combat';
import type { Campaign } from './campaign';
import { hasStoryFlag } from './campaign';
import { equippedItem, equippedWeapon, keyOf, manhattan, movementRange } from './grid';
import { ensureBag, MAX_ITEMS, MAX_WEAPONS, syncInventory } from './inventory';
import { activationRate, unitSkills } from './skills';
import { isFrozen, isSkillSealed, isWeaponBlockedByStatus } from './status';
import { victorySummaryText, type GameState } from './state';

/** Q4 定案：每章時光回溯次數上限（固定 3 次）。 */
export const MAX_REWINDS_PER_CHAPTER = 3;

export interface OverloadCountdownView {
  visible: boolean;
  remaining: number;
  text: string;
  warning: boolean;
}

/** W4-03：回合超載倒數 HUD 模型（如 Ch.06 熔爐核心 Turn 18 上限，Turn 15 起紅字閃爍）。 */
export function overloadCountdownView(state: GameState): OverloadCountdownView {
  const limit = state.data.chapter.turnLimit;
  if (typeof limit !== 'number' || limit <= 0) {
    return { visible: false, remaining: 0, text: '', warning: false };
  }
  const warnStart = state.data.chapter.turnWarningStart ?? Math.max(1, limit - 3);
  const remaining = Math.max(0, limit - state.turn + 1);
  return {
    visible: true,
    remaining,
    text: `熔爐超載倒數：剩餘 ${remaining} 回合`,
    warning: state.turn >= warnStart,
  };
}

export interface ObjectiveStatusModel {
  compact: string;
  victory: string;
  defeat: string;
  progress: string[];
  talks: string[];
}

/** 產出戰場頂部目標條與展開詳情資料（勝敗條件、即時進度、本章可對話提示）。 */
export function chapterObjectiveStatus(state: GameState, campaign?: Campaign | null): ObjectiveStatusModel {
  const ch = state.data.chapter;
  const customVic = typeof ch.victory?.summary === 'string' && ch.victory.summary.trim()
    ? ch.victory.summary.trim()
    : '';
  const victory = customVic || victorySummaryText(ch);
  const defeatCustom = typeof ch.defeat?.summary === 'string' && ch.defeat.summary.trim()
    ? ch.defeat.summary.trim()
    : '';
  const defeat = defeatCustom || defaultDefeatSummary(ch);

  const progress: string[] = [];
  const v = ch.victory as {
    type?: string;
    turns?: number;
    escortCharId?: string;
    commanderIds?: string[];
    bossIds?: string[];
    minEscaped?: number;
    anyOf?: Array<{ type?: string; escortCharId?: string; bossIds?: string[]; charIds?: string[]; commanderIds?: string[] }>;
  };

  const escortId = v.escortCharId ?? v.anyOf?.find((x) => x.escortCharId)?.escortCharId;
  if (escortId) {
    const carts = state.units.filter((u) => u.charId === escortId || u.classId === escortId);
    const escaped = carts.filter((u) => u.escaped).length;
    const alive = carts.filter((u) => u.alive).length;
    const escortLabel = escortId === 'refugee' ? '難民撤離' : '補給馬車 脫出';
    progress.push(`${escortLabel} ${escaped}/${carts.length}（場上 ${alive}）`);
  }

  const bossEntry = v.anyOf?.find((x) => Array.isArray(x.commanderIds) || Array.isArray(x.bossIds) || Array.isArray(x.charIds));
  const bossIds = Array.isArray(v.commanderIds)
    ? v.commanderIds
    : Array.isArray(v.bossIds)
      ? v.bossIds
      : (bossEntry?.commanderIds ?? bossEntry?.bossIds ?? bossEntry?.charIds);
  if (bossIds && bossIds.length > 0) {
    if (v.type === 'escort_and_defeat_any_boss') {
      const defeatedCount = bossIds.filter((bid) =>
        state.units.some((u) => u.charId === bid && !u.alive),
      ).length;
      progress.push('翼主將擊破 ' + defeatedCount + '/' + bossIds.length + '（需 ≥1）');
    } else {
      const remainingBosses = bossIds.filter((bid) =>
        state.units.some((u) => u.charId === bid && u.alive && !u.retreated),
      ).length;
      progress.push(`敵方主將 剩餘 ${remainingBosses}/${bossIds.length}`);
    }
  }

  if (ch.minerCages && ch.minerCages.length > 0) {
    const rescued = Object.values(state.minerCages).filter((s) => s === 'rescued').length;
    const trapped = Object.values(state.minerCages).filter((s) => s === 'trapped').length;
    progress.push(`礦工救援 ${rescued}/${ch.minerCages.length}（待救 ${trapped}）`);
  }

  if (v.type === 'survive' && typeof v.turns === 'number') {
    const left = Math.max(0, v.turns - state.turn + 1);
    progress.push(`防衛剩餘 ${left} 回合（第 ${state.turn}/${v.turns} 回合）`);
  }

  const protectCharId = ch.defeat?.protectCharId as string | undefined;
  if (protectCharId) {
    const prot = state.units.find((u) => u.charId === protectCharId);
    if (prot) progress.push(`守護目標 ${prot.name} HP ${prot.hp}/${prot.maxHp}`);
  }

  const hostileAlive = state.units.filter((u) => u.alive && (u.faction === 'enemy' || u.faction === 'enemy2')).length;
  progress.push(`敵軍殘存 ${hostileAlive}`);

  const talks: string[] = [];
  if (ch.id === 'chapter02' && !(campaign && hasStoryFlag(campaign, 'FLAG_RIVAL1_CH02_TALK'))) {
    if (state.units.some((u) => u.charId === 'tsukasa' && u.alive)) {
      talks.push('蒼真 → 黑羽 司（3 格內隔空對話／交鋒）');
    }
  }
  if (ch.id === 'chapter04' && !(campaign && hasStoryFlag(campaign, 'FLAG_RIVAL2_CH04_REN_TALK'))) {
    if (state.units.some((u) => u.charId === 'saku' && u.alive)) {
      talks.push('白石 蓮 → 霧島 朔（相鄰對話／交鋒）');
    }
  }
  if (ch.id === 'chapter05') {
    if (state.units.some((u) => u.charId === 'kotone' && u.alive && u.faction === 'ally_npc')) {
      talks.push('我方任一人 → 水瀨 琴音（相鄰對話入隊）');
    }
  }
  if (ch.id === 'chapter06' && !(campaign && hasStoryFlag(campaign, 'FLAG_RIVAL4_CH06_MIO_CLASH'))) {
    if (state.units.some((u) => u.charId === 'aurelia' && u.alive)) {
      talks.push('月見里 澪 → 奧蕾莉亞（相鄰對話／交鋒，宿敵 #4 雙保險）');
    }
  }
  if (ch.id === 'chapter07') {
    if (state.units.some((u) => u.charId === 'ayaka' && u.alive && u.faction === 'ally_npc')) {
      talks.push('神城蒼真 → 藤堂 綾香（相鄰對話入隊）');
    }
    const bothVeterans = state.units.some((u) => u.charId === 'barton' && u.alive && u.faction === 'player')
      && state.units.some((u) => u.charId === 'elena' && u.alive && u.faction === 'player');
    if (bothVeterans && !(campaign && hasStoryFlag(campaign, 'FLAG_RIVAL3_CH07_VETERANS'))) {
      if (state.units.some((u) => u.charId === 'valhart' && u.alive)) {
        talks.push('巴頓／艾蕾娜（皆存活）→ 瓦爾哈特（相鄰對話／交鋒，宿敵 #3 雙保險）');
      }
    }
  }
  if (ch.id === 'chapter08') {
    if (!(campaign && hasStoryFlag(campaign, 'FLAG_RIVAL1_CH08_TALK'))
      && state.units.some((u) => u.charId === 'kai' && u.alive && u.faction === 'player')
      && state.units.some((u) => u.charId === 'tsukasa' && u.alive)) {
      talks.push('神城蒼真 → 黑羽 司（相鄰對話／交鋒，宿敵 #1 雙保險）');
    }
    if (!(campaign && hasStoryFlag(campaign, 'FLAG_RIVAL2_CH08_REN_TALK'))
      && state.units.some((u) => u.charId === 'ren' && u.alive && u.faction === 'player')
      && state.units.some((u) => u.charId === 'saku' && u.alive)) {
      talks.push('白石 蓮 → 霧島 朔（相鄰對話／交鋒，宿敵 #2 雙保險）');
    }
  }

  const lead = progress[0] ? `｜${progress[0]}` : '';
  const compact = `目標：${victory.length > 22 ? `${victory.slice(0, 22)}…` : victory}${lead}`;
  return { compact, victory, defeat, progress, talks };
}

function defaultDefeatSummary(ch: ChapterDef): string {
  if (ch.id === 'chapter02') return '蒼真、澪或白石 蓮重傷撤退';
  if (ch.id === 'chapter03') return '蒼真或澪重傷撤退，或 4 組礦工全滅';
  if (ch.id === 'chapter04') return '蒼真或澪重傷撤退，或黎明堡旗幟失守';
  if (ch.id === 'chapter05') return '蒼真或澪重傷撤退、3 台馬車全滅，或琴音入隊前陣亡';
  if (ch.id === 'chapter06') return '蒼真或澪重傷撤退，或 Turn 18 敵方結束時核心仍未毀';
  if (ch.id === 'chapter07') return '糧倉被毀、巴頓與艾蕾娜同時撤退，或蒼真／澪重傷撤退';
  if (ch.id === 'chapter08') return '蒼真／澪重傷撤退，或 6 組難民全滅';
  return '蒼真或澪重傷撤退';
}

export interface ObjectiveUpdateBanner {
  title: string;
  victory: string;
  defeat?: string;
}

/** 資料驅動 `update_objective` 事件處理：更新章節勝敗文字並回傳橫幅內容。 */
export function applyObjectiveUpdateEvent(
  chapter: ChapterDef,
  ev: { action: string; objectiveText?: unknown; defeatText?: unknown; title?: unknown },
): ObjectiveUpdateBanner | null {
  if (ev.action !== 'update_objective') return null;
  const nextVictory = typeof ev.objectiveText === 'string' && ev.objectiveText.trim()
    ? ev.objectiveText.trim()
    : victorySummaryText(chapter);
  chapter.victory.summary = nextVictory;
  let nextDefeat: string | undefined;
  if (typeof ev.defeatText === 'string' && ev.defeatText.trim()) {
    nextDefeat = ev.defeatText.trim();
    chapter.defeat.summary = nextDefeat;
  }
  const title = typeof ev.title === 'string' && ev.title.trim() ? ev.title.trim() : '作戰目標變更';
  return { title, victory: nextVictory, defeat: nextDefeat };
}

export interface DangerZoneResult {
  enemy: Set<string>;
  enemy2: Set<string>;
  combined: Set<string>;
}

/** 計算全場（或指定陣營／單一敵人）所有敵對單位之移動＋攻擊威脅範圍（紅＝enemy，紫＝enemy2）。 */
export function computeDangerZone(
  data: GameData,
  chapter: ChapterDef,
  units: Unit[],
  filter?: { faction?: 'enemy' | 'enemy2'; onlyUid?: string },
): DangerZoneResult {
  const enemy = new Set<string>();
  const enemy2 = new Set<string>();
  const combined = new Set<string>();

  for (const u of units) {
    if (!u.alive) continue;
    if (u.faction !== 'enemy' && u.faction !== 'enemy2') continue;
    if (filter?.faction && u.faction !== filter.faction) continue;
    if (filter?.onlyUid && u.uid !== filter.onlyUid) continue;
    if (isFrozen(u)) continue;

    // 收集該敵軍所有可用非杖武器
    const bag = ensureBag(data, u);
    const usableWeapons = bag.weapons
      .filter((it) => it.uses > 0)
      .map((it) => data.weapons.get(it.itemId))
      .filter((w): w is NonNullable<typeof w> => !!w && w.type !== 'staff' && w.type !== 'song' && w.type !== 'item' && !isWeaponBlockedByStatus(u, w));
    if (usableWeapons.length === 0) continue;

    const moveMap = movementRange(data, chapter, units, u);
    const bucket = u.faction === 'enemy2' ? enemy2 : enemy;
    const mw = chapter.map.width;
    const mh = chapter.map.height;
    for (const tile of moveMap.values()) {
      for (const w of usableWeapons) {
        const [rMin, rMax] = w.range;
        for (let dy = -rMax; dy <= rMax; dy++) {
          const ny = tile.y + dy;
          if (ny < 0 || ny >= mh) continue;
          const rem = rMax - Math.abs(dy);
          for (let dx = -rem; dx <= rem; dx++) {
            const dist = Math.abs(dx) + Math.abs(dy);
            if (dist < rMin || dist > rMax) continue;
            const nx = tile.x + dx;
            if (nx < 0 || nx >= mw) continue;
            const k = keyOf(nx, ny);
            bucket.add(k);
            combined.add(k);
          }
        }
      }
    }
  }
  return { enemy, enemy2, combined };
}

/** 查詢與指定我方單位相鄰（曼哈頓距離 1）且存活之可交換友軍。 */
export function adjacentTradePartners(state: GameState, unit: Unit): Unit[] {
  if (!unit.alive || unit.faction !== 'player') return [];
  return state.units.filter(
    (other) => other.alive && other.faction === 'player' && other.uid !== unit.uid && manhattan(unit, other) === 1,
  );
}

/** 戰場相鄰道具／武器交換：將 `fromUnit` 指定槽位物品移交至 `toUnit`（守 4 武器＋4 道具上限並同步背包）。 */
export function executeMapTrade(
  data: GameData,
  fromUnit: Unit,
  toUnit: Unit,
  kind: 'weapon' | 'item',
  slotIndex: number,
): { ok: true; itemName: string } | { ok: false; reason: string } {
  if (!fromUnit.alive || !toUnit.alive) return { ok: false, reason: '單位無法交換' };
  if (fromUnit.faction !== 'player' || toUnit.faction !== 'player') return { ok: false, reason: '僅限我方單位交換' };
  if (fromUnit.uid === toUnit.uid) return { ok: false, reason: '無法與自己交換' };
  if (manhattan(fromUnit, toUnit) !== 1) return { ok: false, reason: '須與友軍相鄰（距離 1 格）才能交換' };

  const fromBag = ensureBag(data, fromUnit);
  const toBag = ensureBag(data, toUnit);
  const srcList = kind === 'weapon' ? fromBag.weapons : fromBag.items;
  const dstList = kind === 'weapon' ? toBag.weapons : toBag.items;
  const cap = kind === 'weapon' ? MAX_WEAPONS : MAX_ITEMS;

  if (slotIndex < 0 || slotIndex >= srcList.length) return { ok: false, reason: '無效的物品槽位' };
  if (dstList.length >= cap) return { ok: false, reason: `${toUnit.name} 的${kind === 'weapon' ? '武器欄' : '道具欄'}已滿（${cap}/${cap}）` };

  const [moved] = srcList.splice(slotIndex, 1);
  dstList.push(moved);

  if (kind === 'weapon') {
    const eq = fromUnit.equippedWeaponIndex ?? 0;
    if (fromBag.weapons.length === 0) fromUnit.equippedWeaponIndex = 0;
    else if (eq >= fromBag.weapons.length) fromUnit.equippedWeaponIndex = fromBag.weapons.length - 1;
    else if (slotIndex < eq) fromUnit.equippedWeaponIndex = Math.max(0, eq - 1);
  }
  syncInventory(fromUnit);
  syncInventory(toUnit);
  const itemName = data.weapons.get(moved.itemId)?.name ?? moved.itemId;
  return { ok: true, itemName };
}

/** 回傳目前所有存活且尚未行動之我方單位。 */
export function unactedPlayerUnits(state: GameState): Unit[] {
  return state.units.filter((u) => u.alive && u.faction === 'player' && !u.acted);
}

/** 結束回合防誤觸提示文案；若全員皆已行動回傳 null（無需彈窗確認）。 */
export function endTurnConfirmMessage(state: GameState): string | null {
  const idle = unactedPlayerUnits(state);
  if (idle.length === 0) return null;
  const names = idle.slice(0, 4).map((u) => u.name).join('、');
  const more = idle.length > 4 ? ` 等 ${idle.length} 人` : '';
  return `尚有 ${idle.length} 名我方單位未行動（${names}${more}），確定要結束本回合嗎？`;
}

export interface RewindSnapshot {
  label: string;
  turn: number;
  phase: TurnPhase;
  units: Unit[];
  minerCages: Record<string, 'trapped' | 'rescued' | 'executed'>;
  openedChests: string[];
  visitedVillages?: string[];
  factionHate: GameState['factionHate'];
  gates?: GameState['gates'];
  stealthAlerted?: boolean;
  alertTurn?: number;
  mapTerrain?: string[];
  refreshedThisTurn?: string[];
  rivalTalkUnlocked?: string[];
  reinforcementsDone?: number[];
  campaignGold: number;
  campaignFlags: Record<string, boolean>;
}

export interface RewindHistory {
  maxUses: number;
  remaining: number;
  snapshots: RewindSnapshot[];
}

const cloneDeep = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export function createRewindHistory(maxUses = MAX_REWINDS_PER_CHAPTER): RewindHistory {
  return { maxUses, remaining: maxUses, snapshots: [] };
}

/** 紀錄一次時光回溯快照（最多保留最近 12 筆操作點以控管記憶體）。 */
export function pushRewindSnapshot(
  history: RewindHistory,
  state: GameState,
  campaign: Pick<Campaign, 'gold' | 'flags'>,
  label: string,
): void {
  history.snapshots.push({
    label,
    turn: state.turn,
    phase: state.phase,
    units: cloneDeep(state.units),
    minerCages: cloneDeep(state.minerCages),
    openedChests: [...state.openedChests],
    visitedVillages: [...(state.visitedVillages ?? [])],
    factionHate: state.factionHate ? cloneDeep(state.factionHate) : undefined,
    gates: state.gates ? cloneDeep(state.gates) : undefined,
    stealthAlerted: state.stealthAlerted,
    alertTurn: state.alertTurn,
    mapTerrain: (state.data.chapter.ironGates?.length ?? 0) > 0 ? [...state.data.chapter.map.terrain] : undefined,
    refreshedThisTurn: state.refreshedThisTurn ? [...state.refreshedThisTurn] : undefined,
    rivalTalkUnlocked: state.rivalTalkUnlocked ? [...state.rivalTalkUnlocked] : undefined,
    reinforcementsDone: state.reinforcementsDone ? [...state.reinforcementsDone] : undefined,
    campaignGold: campaign.gold,
    campaignFlags: cloneDeep(campaign.flags ?? {}),
  });
  if (history.snapshots.length > 12) history.snapshots.shift();
}

/** 消耗 1 次時光回溯並還原至上一個操作點；剩餘次數為 0 或無快照時回傳失敗。 */
export function applyRewind(
  history: RewindHistory,
  state: GameState,
  campaign: Pick<Campaign, 'gold' | 'flags'>,
): { ok: true; label: string; remaining: number } | { ok: false; reason: string } {
  if (history.remaining <= 0) return { ok: false, reason: `本章時光回溯次數已用盡（0/${history.maxUses}）` };
  const snap = history.snapshots.pop();
  if (!snap) return { ok: false, reason: '目前沒有可回溯的操作紀錄' };

  state.turn = snap.turn;
  state.phase = snap.phase;
  state.units = cloneDeep(snap.units);
  state.minerCages = cloneDeep(snap.minerCages);
  state.openedChests = new Set(snap.openedChests);
  if (snap.visitedVillages) state.visitedVillages = new Set(snap.visitedVillages);
  state.factionHate = snap.factionHate ? cloneDeep(snap.factionHate) : undefined;
  state.gates = snap.gates ? cloneDeep(snap.gates) : undefined;
  if ('stealthAlerted' in snap) state.stealthAlerted = snap.stealthAlerted;
  if ('alertTurn' in snap) state.alertTurn = snap.alertTurn;
  if (snap.mapTerrain) state.data.chapter.map.terrain = [...snap.mapTerrain];
  if (snap.refreshedThisTurn) state.refreshedThisTurn = new Set(snap.refreshedThisTurn);
  if (snap.rivalTalkUnlocked) state.rivalTalkUnlocked = new Set(snap.rivalTalkUnlocked);
  if (snap.reinforcementsDone) state.reinforcementsDone = new Set(snap.reinforcementsDone);
  campaign.gold = snap.campaignGold;
  campaign.flags = cloneDeep(snap.campaignFlags);
  history.remaining -= 1;
  return { ok: true, label: snap.label, remaining: history.remaining };
}

export interface UnitOverheadBadges {
  talk: boolean;
  drop: boolean;
  statuses: StatusId[];
}

/** 計算地圖單位頭頂標記：💬 可對話、🎁 必掉道具、異常狀態（毒為暗綠避開 enemy2 紫）。 */
export function unitOverheadBadges(
  state: GameState,
  campaign: Campaign | null | undefined,
  unit: Unit,
): UnitOverheadBadges {
  if (!unit.alive) return { talk: false, drop: false, statuses: [] };
  const chId = state.data.chapter.id;
  let talk = false;
  if (chId === 'chapter02' && unit.charId === 'tsukasa' && !(campaign && hasStoryFlag(campaign, 'FLAG_RIVAL1_CH02_TALK'))) {
    talk = true;
  } else if (chId === 'chapter04' && unit.charId === 'saku' && !(campaign && hasStoryFlag(campaign, 'FLAG_RIVAL2_CH04_REN_TALK'))) {
    talk = true;
  } else if (chId === 'chapter05' && unit.charId === 'kotone' && unit.faction === 'ally_npc') {
    talk = true;
  } else if (chId === 'chapter06' && unit.charId === 'aurelia' && !(campaign && hasStoryFlag(campaign, 'FLAG_RIVAL4_CH06_MIO_CLASH'))) {
    talk = true;
  } else if (chId === 'chapter07' && unit.charId === 'ayaka' && unit.faction === 'ally_npc') {
    talk = true;
  } else if (chId === 'chapter07' && unit.charId === 'valhart' && !(campaign && hasStoryFlag(campaign, 'FLAG_RIVAL3_CH07_VETERANS'))) {
    const bothVeterans = state.units.some((u) => u.charId === 'barton' && u.alive && u.faction === 'player')
      && state.units.some((u) => u.charId === 'elena' && u.alive && u.faction === 'player');
    if (bothVeterans) talk = true;
  } else if (chId === 'chapter08' && unit.charId === 'tsukasa' && !(campaign && hasStoryFlag(campaign, 'FLAG_RIVAL1_CH08_TALK'))
    && state.units.some((u) => u.charId === 'kai' && u.alive && u.faction === 'player')) {
    talk = true;
  } else if (chId === 'chapter08' && unit.charId === 'saku' && !(campaign && hasStoryFlag(campaign, 'FLAG_RIVAL2_CH08_REN_TALK'))
    && state.units.some((u) => u.charId === 'ren' && u.alive && u.faction === 'player')) {
    talk = true;
  }

  const drop = (unit.faction === 'enemy' || unit.faction === 'enemy2')
    && (unit.dropTable ?? []).some((d) => (d.chance ?? 1) >= 1 && !!d.itemId);

  const statuses: StatusId[] = (unit.statuses ?? [])
    .filter((s) => s.turns > 0)
    .map((s) => s.id);

  return { talk, drop, statuses };
}

export interface ForecastSkillHint {
  id: string;
  name: string;
  chance: number;
}

export interface ForecastExtraInfo {
  attackerSkills: ForecastSkillHint[];
  defenderSkills: ForecastSkillHint[];
  attackerWeaponBreak: boolean;
  lethalWarning: boolean;
  lethalClassic: boolean;
  bossLockHint: string | null;
  initiativeLabel: string;
}

/** 計算戰前預測擴充資訊：主動攻擊／防禦技能發動率 %、武器破損、致死紅警與 Boss 鎖 1 撤退提示。 */
export function forecastExtraInfo(
  data: GameData,
  attacker: Unit,
  defender: Unit,
  fc: Forecast,
  mode: GameMode = 'casual',
): ForecastExtraInfo {
  const collectSkills = (u: Unit, triggers: string[]): ForecastSkillHint[] => {
    if (isSkillSealed(u)) return [];
    const seen = new Set<string>();
    const out: ForecastSkillHint[] = [];
    for (const tr of triggers) {
      for (const s of unitSkills(data, u, tr)) {
        if (seen.has(s.id)) continue;
        seen.add(s.id);
        out.push({ id: s.id, name: s.name, chance: activationRate(s, u) });
      }
    }
    return out;
  };

  const attackerSkills = collectSkills(attacker, ['on_attack', 'on_hit', 'on_combat']);
  const defenderSkills = collectSkills(defender, ['on_defend', 'on_attack', 'on_hit']);

  const eqItem = equippedItem(data, attacker);
  const eqW = equippedWeapon(data, attacker);
  const attackerWeaponBreak = !!eqItem && !!eqW && eqW.uses > 0 && eqItem.uses <= fc.attacker.strikes;

  const lethalWarning = fc.attacker.hpAfter <= 0;
  const lethalClassic = lethalWarning && mode === 'classic';

  let bossLockHint: string | null = null;
  if (typeof defender.retreatHpPercent === 'number' && defender.retreatHpPercent > 0) {
    bossLockHint = `HP ≤ ${defender.retreatHpPercent}% 鎖血撤退（鎖 1 HP）`;
  } else if (defender.retreatOnZero) {
    bossLockHint = 'HP 歸零擊退撤退保護（鎖 1 HP）';
  }

  const initiativeLabel = fc.attacker.strikes >= 2
    ? '我方先攻・追擊 ×2'
    : fc.defender && fc.defender.strikes >= 2
      ? '我方先攻・敵反擊 ×2'
      : fc.defender
        ? '我方先攻・雙方各 1 擊'
        : '我方單方面先攻（敵不可反擊）';

  return {
    attackerSkills,
    defenderSkills,
    attackerWeaponBreak,
    lethalWarning,
    lethalClassic,
    bossLockHint,
    initiativeLabel,
  };
}
