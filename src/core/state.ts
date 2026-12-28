import type { AiTeam, ChapterDef, ChestDef, DeployDef, Faction, FactionHateMap, GameData, ItemInstance, MinerCageDef, MinerCageStatus, Pos, Stats, TurnPhase, Unit } from './types';
import { setStoryFlag, type Campaign, type PartyMember } from './campaign';
import type { SuspendData } from './save';
import { addToBag, bagFullFor, makeItem, MAX_CONVOY, splitInventory, syncInventory } from './inventory';
import { Rng } from './rng';
import { manhattan, moveCostOf, terrainAt } from './grid';
import { clampUnitStatsToCaps, LEVEL_CAP, syncUnitPromotionUnlocks } from './growth';
import { tickPoisonTurnStart, tickStatusesTurnEnd } from './status';

/** 四陣營標準回合順序：我方 → 友軍補給隊 → 聖輝帝國軍 → 魔王軍。 */
export const PHASE_ORDER: readonly TurnPhase[] = ['player', 'ally_npc', 'enemy', 'enemy2'];

export interface GameState {
  data: GameData;
  units: Unit[];
  turn: number;
  phase: TurnPhase;
  rng: Rng;
  reinforcementsDone: Set<number>; // 已觸發的 events 索引
  openedChests: Set<string>;       // 已開啟的寶箱鍵（chest.id 或 "x,y"）
  minerCages: Record<string, MinerCageStatus>; // 礦工牢籠狀態（trapped / rescued / executed）
  factionHate?: FactionHateMap;    // 三方混戰動態仇恨（受第三方攻擊後對該陣營 +80 持續 3 回合）
}

export function makeUnit(
  data: GameData, uid: string, deploy: DeployDef, factionOverride?: Faction,
  member?: PartyMember,
): Unit {
  const def = data.characters.get(deploy.characterId);
  if (!def) throw new Error(`makeUnit: unknown character ${deploy.characterId}`);
  const cls = data.classes.get(def.classId);
  const rawInv = member
    ? [...(member.weapons ?? []), ...(member.items ?? [])].length
      ? [...(member.weapons ?? []), ...(member.items ?? [])].map((i) => ({ ...i }))
      : member.inventory.map((i) => ({ ...i }))
    : (deploy.inventory ?? def.inventory).map((id) => makeItem(data, id));
  const bag = splitInventory(data, rawInv);
  const inventory = [...bag.weapons, ...bag.items];
  const stats: Stats = member ? { cha: def.baseStats.cha ?? 0, con: def.baseStats.con ?? 5, ...(member.stats as Partial<Stats>) } as Stats : {
    hp: def.baseStats.hp, str: def.baseStats.str, mag: def.baseStats.mag,
    skl: def.baseStats.skl, spd: def.baseStats.spd, lck: def.baseStats.lck,
    def: def.baseStats.def, res: def.baseStats.res,
    cha: def.baseStats.cha ?? 0, con: def.baseStats.con ?? 5,
  };
  // 最終成長率 = 角色基礎成長 + 職業成長加成
  const growthRates: Record<string, number> = {};
  for (const k of Object.keys(stats)) growthRates[k] = (def.growthRates[k] ?? 0) + (cls?.growthBonuses?.[k as keyof Stats] ?? 0);
  // 敵方指定 level 高於基礎時，依最終成長率期望值粗略補強（佔位平衡）
  const level = Math.min(LEVEL_CAP, member?.level ?? deploy.level ?? def.level);
  if (!member && level > def.level) {
    const ups = level - def.level;
    for (const k of Object.keys(stats) as (keyof Stats)[]) {
      stats[k] += Math.floor(((growthRates[k] ?? 0) / 100) * ups);
    }
  }
  const maxHp = member?.maxHp ?? stats.hp;
  const faction = factionOverride ?? ((deploy.faction as Faction) ?? (def.faction as Faction));
  const isHostileFaction = faction === 'enemy' || faction === 'enemy2';
  // #22-Hotfix：敵兵配發武器不得被Wlv門檻鎖死（山賊手斧/士兵飛投槍req4但模板wlv3→equippedWeapon回null空手）。
  const enemyReqWlv = Math.max(0, ...bag.weapons.map((i) => data.weapons.get(i.itemId)?.reqWlv ?? 1));
  const baseWlv = member?.wlv ?? def.wlv ?? 3;
  const wlv = isHostileFaction && !member ? Math.max(baseWlv, enemyReqWlv) : baseWlv;
  const unit: Unit = {
    uid, charId: def.id, name: def.name, title: def.title, classId: def.classId,
    faction,
    level, exp: member?.exp ?? 0,
    stats, maxHp, hp: maxHp,
    mov: def.baseStats.mov ?? cls?.baseMov ?? 5,
    x: deploy.x, y: deploy.y,
    weapons: bag.weapons, items: bag.items, inventory,
    equippedWeaponIndex: member?.equippedWeaponIndex ?? 0,
    wlv, wlvGrowth: def.wlvGrowth ?? 35,
    winPoints: member?.winPoints ?? 0,
    traits: [...(def.traits ?? cls?.traits ?? [])],
    // 敵兵配發武器種一律可裝備（ch02魔導兵落雷thunder不在模板fire/dark內亦然）
    weaponTypes: [...new Set([...(def.weaponTypes ?? cls?.usableWeapons ?? []),
      ...(isHostileFaction ? bag.weapons.map((i) => data.weapons.get(i.itemId)?.type).filter(Boolean) as string[] : [])])],
    promotionStage: def.promotionStage ?? 0, promotionLine: def.promotionLine, promotionRoute: def.promotionRoute, fullName: def.fullName,
    promotionUnlocks: def.promotionUnlocks,
    goldDrop: deploy.gold ?? 0,
    ...(deploy.dropTable?.length || def.dropTable?.length
      ? { dropTable: (deploy.dropTable ?? def.dropTable)!.map((d) => ({ ...d })) }
      : {}),
    skillIds: [...def.skillIds], colorTheme: def.colorTheme,
    isLord: !!def.isLord, isBoss: !!deploy.isBoss, isNamed: !!(def as {isNamed?:boolean}).isNamed || !!deploy.isNamed || !!deploy.isBoss, ai: deploy.ai,
    retreatHpPercent: typeof deploy.retreatHpPercent === 'number' ? deploy.retreatHpPercent : undefined,
    acted: false, alive: true,
    growthRates, portrait: def.portrait,
  };
  syncUnitPromotionUnlocks(unit, def.promotionUnlocks);
  clampUnitStatsToCaps(unit, cls?.statCaps);
  return unit;
}

/**
 * 依 chapter 部署。uid：全章（含增援）只出現一次的角色用 charId（如 kai），
 * 重複出現者編號（如 soldier_1, soldier_2）。
 */
export interface CreateGameOptions {
  /** 整備編成：charId -> 出擊格。未提供時用 chapter.playerDeploy。 */
  deployment?: { charId: string; x: number; y: number }[];
  party?: PartyMember[];
}
export function createGame(data: GameData, seed?: number, opts?: CreateGameOptions): GameState {
  const chapter = data.chapter;
  const counts = new Map<string, number>();
  const allDeploys: DeployDef[] = [
    ...chapter.playerDeploy, ...(chapter.allyNpcs ?? []), ...chapter.enemies,
    ...chapter.events.flatMap((e) => e.units ?? []),
  ];
  for (const d of allDeploys) counts.set(d.characterId, (counts.get(d.characterId) ?? 0) + 1);
  const seen = new Map<string, number>();
  const uidFor = (charId: string): string => {
    if ((counts.get(charId) ?? 0) <= 1) return charId;
    const n = (seen.get(charId) ?? 0) + 1;
    seen.set(charId, n);
    return `${charId}_${n}`;
  };
  const playerDeploys: DeployDef[] = opts?.deployment
    ? opts.deployment.map((d) => ({ characterId: d.charId, x: d.x, y: d.y }))
    : chapter.playerDeploy;
  const memberOf = (charId: string) => opts?.party?.find((m) => m.charId === charId);
  const units: Unit[] = [
    ...playerDeploys.map((d) => makeUnit(data, uidFor(d.characterId), d, 'player', memberOf(d.characterId))),
    ...(chapter.allyNpcs ?? []).map((d) => makeUnit(data, uidFor(d.characterId), d, (d.faction as Faction) ?? 'ally_npc')),
    ...chapter.enemies.map((d) => makeUnit(data, uidFor(d.characterId), d, (d.faction as Faction) ?? 'enemy')),
  ];
  const minerCages: Record<string, MinerCageStatus> = {};
  for (const c of chapter.minerCages ?? []) minerCages[c.id] = 'trapped';
  return {
    data, units, turn: 1, phase: 'player',
    rng: new Rng(seed), reinforcementsDone: new Set<number>(), openedChests: new Set<string>(),
    minerCages, factionHate: {},
  };
}

/** 寶箱唯一識別鍵（優先 chest.id，否則 "x,y"）。 */
export function chestKeyOf(chest: Pick<ChestDef, 'id' | 'x' | 'y'>): string {
  return chest.id ?? `${chest.x},${chest.y}`;
}

/** 查詢座標上尚未開啟的寶箱。 */
export function chestAt(state: GameState, x: number, y: number): ChestDef | null {
  const list = state.data.chapter.chests ?? [];
  for (const c of list) {
    if (c.x === x && c.y === y && !state.openedChests.has(chestKeyOf(c))) return c;
  }
  return null;
}

/** 檢查單位目前位置是否可開箱（潛行職業免費開鎖，其餘需持有耐久 > 0 之 chest_key）。 */
export function canOpenChest(
  state: GameState, unit: Unit,
): { ok: true; chest: ChestDef; free: boolean } | { ok: false; chest?: ChestDef; reason: string } {
  if (unit.faction !== 'player' || !unit.alive) return { ok: false, reason: '僅存活我方單位可開箱' };
  const chest = chestAt(state, unit.x, unit.y);
  if (!chest) return { ok: false, reason: '此格沒有可開啟的寶箱' };
  const isStealth = state.data.classes.get(unit.classId)?.movType === 'stealth';
  if (isStealth) return { ok: true, chest, free: true };
  const hasKey = (unit.items ?? unit.inventory).some((i) => i.itemId === 'chest_key' && i.uses > 0);
  if (!hasKey) return { ok: false, chest, reason: '需要寶箱鑰匙或潛行職業' };
  return { ok: true, chest, free: false };
}

export type OpenChestResult =
  | { ok: true; chest: ChestDef; consumedKey: boolean; itemId?: string; gold: number; deliveredTo?: 'unit' | 'convoy' | 'full' }
  | { ok: false; reason: string };

/**
 * 開啟單位腳下寶箱：非潛行單位消耗 1 次 chest_key 耐久（歸零自動移除），
 * 標記 openedChests，並將道具優先發放至單位背包（滿欄轉輸送隊倉庫）或入帳金錢。
 */
export function openChest(state: GameState, campaign: Campaign, unit: Unit): OpenChestResult {
  const chk = canOpenChest(state, unit);
  if (!chk.ok) return { ok: false, reason: chk.reason };

  let consumedKey = false;
  if (!chk.free) {
    const idx = (unit.items ?? []).findIndex((i) => i.itemId === 'chest_key' && i.uses > 0);
    if (idx >= 0) {
      unit.items[idx].uses -= 1;
      if (unit.items[idx].uses <= 0) unit.items.splice(idx, 1);
      syncInventory(unit);
      consumedKey = true;
    } else {
      const invIdx = unit.inventory.findIndex((i) => i.itemId === 'chest_key' && i.uses > 0);
      if (invIdx < 0) return { ok: false, reason: '沒有可用的寶箱鑰匙' };
      unit.inventory[invIdx].uses -= 1;
      if (unit.inventory[invIdx].uses <= 0) unit.inventory.splice(invIdx, 1);
      consumedKey = true;
    }
  }

  const { chest } = chk;
  state.openedChests.add(chestKeyOf(chest));

  let deliveredTo: 'unit' | 'convoy' | 'full' | undefined;
  if (chest.itemId) {
    const reward = makeItem(state.data, chest.itemId);
    if (!bagFullFor(state.data, unit, chest.itemId)) {
      addToBag(state.data, unit, reward);
      deliveredTo = 'unit';
    } else if (campaign.convoy.length < MAX_CONVOY) {
      campaign.convoy.push(reward);
      deliveredTo = 'convoy';
    } else {
      deliveredTo = 'full';
    }
  }
  const gold = chest.gold ?? 0;
  if (gold > 0) campaign.gold += gold;

  return { ok: true, chest, consumedKey, itemId: chest.itemId, gold, deliveredTo };
}

/** 計算牢籠距離處決尚餘回合數（0 代表本回合即處決或已處決）。 */
export function minerCageRemainingTurns(state: GameState, cage: MinerCageDef): number {
  return Math.max(0, cage.executeTurn - state.turn);
}

/** 回合開始更新礦工牢籠倒數：達 executeTurn 且仍 trapped 者標記 executed，回傳本回合遭處決之牢籠 ID。 */
export function tickMinerCages(state: GameState): string[] {
  const executed: string[] = [];
  for (const cage of state.data.chapter.minerCages ?? []) {
    const status = state.minerCages[cage.id] ?? 'trapped';
    if (status === 'trapped' && state.turn >= cage.executeTurn) {
      state.minerCages[cage.id] = 'executed';
      executed.push(cage.id);
    }
  }
  return executed;
}

/** 檢查單位是否位於未解放之礦工牢籠格上或相鄰 1 格內，可執行救援。 */
export function canRescueMinerCage(
  state: GameState, unit: Unit,
): { ok: true; cage: MinerCageDef } | { ok: false; reason: string } {
  if (unit.faction !== 'player' || !unit.alive) return { ok: false, reason: '僅存活我方單位可救援' };
  for (const cage of state.data.chapter.minerCages ?? []) {
    if ((state.minerCages[cage.id] ?? 'trapped') !== 'trapped') continue;
    if (manhattan(unit, cage) <= 1) return { ok: true, cage };
  }
  return { ok: false, reason: '周圍沒有待救援的礦工牢籠' };
}

export type RescueMinerResult =
  | { ok: true; cage: MinerCageDef; rescuedCount: number; totalCount: number; allRescued: boolean }
  | { ok: false; reason: string };

/** 救援相鄰或同格的礦工牢籠，更新狀態並回傳最新救援進度。 */
export function rescueMinerCage(state: GameState, unit: Unit): RescueMinerResult {
  const chk = canRescueMinerCage(state, unit);
  if (!chk.ok) return { ok: false, reason: chk.reason };
  state.minerCages[chk.cage.id] = 'rescued';
  const cages = state.data.chapter.minerCages ?? [];
  const rescuedCount = cages.filter((c) => state.minerCages[c.id] === 'rescued').length;
  return {
    ok: true,
    cage: chk.cage,
    rescuedCount,
    totalCount: cages.length,
    allRescued: cages.length > 0 && rescuedCount === cages.length,
  };
}

/** 過關結算礦工全救 Flag：所有牢籠皆為 rescued 時自動寫入 FLAG_RIVAL3_CH03_SAVE_MINERS（或章節指定 Flag）。 */
export function settleMinerCageFlags(state: GameState, campaign: Campaign): boolean {
  const cages = state.data.chapter.minerCages ?? [];
  if (cages.length === 0) return false;
  if (!cages.every((c) => state.minerCages[c.id] === 'rescued')) return false;
  const flagId = state.data.chapter.allRescuedFlag ?? 'FLAG_RIVAL3_CH03_SAVE_MINERS';
  return setStoryFlag(campaign, flagId, true);
}

/** boss 死/退=勝；生存回合達標=勝；敗北角色（chapter.defeat.charIds）HP歸零重傷撤退=敗（同時發生時敗北優先）。 */
export function checkVictory(state: GameState): 'victory' | 'defeat' | null {
  const defeatIds = state.data.chapter.defeat?.charIds as string[] | undefined;
  if (defeatIds?.length
    ? state.units.some((u) => defeatIds.includes(u.charId) && !u.alive)
    : state.units.some((u) => u.isLord && !u.alive)) return 'defeat';
  // Ch.04 敗北條件：任一敵軍踩踏／佔領中央守旗目標格（defendTile）即敗北
  const defendTile = state.data.chapter.defeat?.defendTile as Pos | undefined;
  if (defendTile && state.units.some((u) => u.faction === 'enemy' && u.alive && u.x === defendTile.x && u.y === defendTile.y)) {
    return 'defeat';
  }
  // Ch.03 敗北條件：所有礦工牢籠全數被處決即敗北（敗北優先於勝利）
  const cages = state.data.chapter.minerCages ?? [];
  if (cages.length > 0 && cages.every((c) => state.minerCages[c.id] === 'executed')) return 'defeat';
  // 2026-12-27 B組定案：rescue_escape 章（Ch.02）Boss 擊退/倒下不直接勝利，須救出指定角色全軍脫出或撐滿回合。
  if (state.data.chapter.victory?.type === 'rescue_escape') {
    const v = state.data.chapter.victory as { rescueCharId?: string; escapeMaxX?: number; surviveTurns?: number };
    const players = state.units.filter((u) => u.faction === 'player' && u.alive);
    const rescued = !v.rescueCharId || players.some((u) => u.charId === v.rescueCharId);
    if (rescued && players.length > 0 && players.every((u) => u.x <= (v.escapeMaxX ?? 1))) return 'victory';
    if (typeof v.surviveTurns === 'number' && state.turn > v.surviveTurns) return 'victory';
    return null;
  }
  const bosses = state.units.filter((u) => u.isBoss);
  if (bosses.length > 0 && bosses.every((u) => !u.alive)) return 'victory';
  if (state.data.chapter.victory?.type === 'rout'
      && !state.units.some((u) => u.faction === 'enemy' && u.alive)) return 'victory';
  const surviveTurns = state.data.chapter.victory?.surviveTurns;
  if (typeof surviveTurns === 'number' && surviveTurns > 0 && state.turn > surviveTurns) return 'victory';
  return null;
}

/** Boss 撤退門檻判定（如 Ch.02 黑羽司 HP <= 30% 撤退退場，觸發擊退勝利而不殺死核心宿敵）。 */
export function checkBossRetreat(unit: Unit): boolean {
  if (!unit.alive || unit.hp <= 0) return false;
  const pct = unit.retreatHpPercent;
  if (typeof pct !== 'number' || pct <= 0) return false;
  if ((unit.hp / Math.max(1, unit.maxHp)) * 100 <= pct) {
    unit.alive = false;
    return true;
  }
  return false;
}

/** 整備畫面與提示用勝利條件摘要。 */
export function victorySummaryText(chapter: ChapterDef): string {
  const survive = typeof chapter.victory?.surviveTurns === 'number' ? chapter.victory.surviveTurns : null;
  const retreatBoss = [...chapter.enemies, ...chapter.events.flatMap((e) => e.units ?? [])].find((e) => e.isBoss && typeof e.retreatHpPercent === 'number');
  if (chapter.victory?.type === 'rescue_escape') {
    return `救出白石 蓮後全軍撤至西側脫出點，或生存 ${survive ?? 10} 回合（黑羽司勿近身）`;
  }
  if (survive && chapter.victory?.type === 'defeat_boss') {
    return retreatBoss
      ? `生存 ${survive} 回合，或擊退強敵（HP≤${retreatBoss.retreatHpPercent}%）`
      : `生存 ${survive} 回合或擊敗 Boss`;
  }
  if (survive) return `生存 ${survive} 回合`;
  if (chapter.victory?.type === 'rout') return '全滅敵軍';
  return '擊敗 Boss';
}

/**
 * 觸發符合目前 turn（與可選 phase）的增援事件（每個 event 只觸發一次），新單位加入 state.units。
 * event 未指定 phase 時預設於 player 回合開始觸發（保持 Ch.01–04 100% 相容）。
 */
export function applyReinforcements(
  state: GameState, party?: PartyMember[], phase: TurnPhase = 'player',
): { units: Unit[]; dialogueId?: string } {
  const added: Unit[] = [];
  let dialogueId: string | undefined;
  state.data.chapter.events.forEach((ev, idx) => {
    if (state.reinforcementsDone.has(idx)) return;
    if (ev.trigger !== 'turn_start' || ev.action !== 'reinforcement' || ev.turn !== state.turn) return;
    const evPhase: TurnPhase = (ev.phase as TurnPhase | undefined) ?? 'player';
    if (evPhase !== phase) return;
    state.reinforcementsDone.add(idx);
    if (dialogueId === undefined) dialogueId = ev.dialogueId;
    for (const d of ev.units ?? []) {
      // uid 唯一化：與既有衝突時加後綴
      let uid = d.characterId;
      let n = 2;
      while (state.units.some((u) => u.uid === uid) || added.some((u) => u.uid === uid)) {
        uid = `${d.characterId}_${n++}`;
      }
      const unit = makeUnit(state.data, uid, d, undefined, party?.find((m) => m.charId === d.characterId));
      state.units.push(unit);
      added.push(unit);
    }
  });
  return { units: added, dialogueId };
}

/** 計算下一有效相位：依 player → ally_npc → enemy → enemy2 輪替，自動略過場上無存活單位的非我方陣營。 */
export function nextActivePhase(state: GameState): { phase: TurnPhase; newTurn: boolean } {
  const curIdx = PHASE_ORDER.indexOf(state.phase);
  for (let offset = 1; offset <= PHASE_ORDER.length; offset++) {
    const nextIdx = (curIdx + offset) % PHASE_ORDER.length;
    const nextPhase = PHASE_ORDER[nextIdx];
    const wrapped = curIdx + offset >= PHASE_ORDER.length;
    if (nextPhase === 'player') return { phase: 'player', newTurn: wrapped };
    if (state.units.some((u) => u.faction === nextPhase && u.alive)) {
      return { phase: nextPhase, newTurn: wrapped };
    }
  }
  return { phase: 'player', newTurn: true };
}

/** 取得單位所屬陣營之 AiTeam。 */
function stateTeamOf(u: Pick<Unit, 'faction' | 'team'>): AiTeam {
  if (u.team) return u.team;
  if (u.faction === 'ally_npc') return 'ally';
  if (u.faction === 'enemy2') return 'third_party';
  return u.faction;
}

/** 三方混戰仇恨寫入：當帝國（enemy）與魔王軍（enemy2/third_party）互相攻擊時，受擊方對攻擊方 +80 持續 3 回合。 */
export function recordFactionAttackHate(state: GameState, attacker: Unit, defender: Unit): void {
  const atkTeam = stateTeamOf(attacker);
  const defTeam = stateTeamOf(defender);
  const isCrossEnemy = (atkTeam === 'enemy' && defTeam === 'third_party')
    || (atkTeam === 'third_party' && defTeam === 'enemy');
  if (!isCrossEnemy) return;
  if (!state.factionHate) state.factionHate = {};
  if (!state.factionHate[defTeam]) state.factionHate[defTeam] = {};
  state.factionHate[defTeam]![atkTeam] = { bonus: 80, turns: 3 };
}

/** 查詢單位目前有效之三方仇恨加成表（供 AiContext.hateBonus 使用）。 */
export function hateBonusFor(state: GameState, unit: Pick<Unit, 'faction' | 'team'>): Partial<Record<AiTeam, number>> {
  const team = stateTeamOf(unit);
  const entries = state.factionHate?.[team];
  if (!entries) return {};
  const out: Partial<Record<AiTeam, number>> = {};
  for (const [target, info] of Object.entries(entries)) {
    if (info && info.turns > 0 && info.bonus > 0) out[target as AiTeam] = info.bonus;
  }
  return out;
}

/** 該陣營回合結束時遞減三方仇恨持續回合。 */
export function tickFactionHate(state: GameState, faction: TurnPhase): void {
  const team: AiTeam = faction === 'ally_npc' ? 'ally' : faction === 'enemy2' ? 'third_party' : faction;
  const entries = state.factionHate?.[team];
  if (!entries) return;
  for (const k of Object.keys(entries) as AiTeam[]) {
    const e = entries[k];
    if (!e) continue;
    e.turns -= 1;
    if (e.turns <= 0) delete entries[k];
  }
}

/** 檢查友軍 NPC（如補給馬車）是否抵達章節脫出區（escapeTiles）；抵達即標記 escaped 並安全離場。 */
export function checkUnitEscaped(state: GameState, unit: Unit): boolean {
  if (!unit.alive || unit.faction !== 'ally_npc') return false;
  const escapes = state.data.chapter.escapeTiles ?? [];
  if (!escapes.some((e) => e.x === unit.x && e.y === unit.y)) return false;
  unit.escaped = true;
  unit.alive = false;
  unit.acted = true;
  return true;
}

/** 啟動指定陣營階段：重設 acted 並結算該陣營回合開始異常狀態（player 走完整 startPlayerTurn）。 */
export function startFactionTurn(state: GameState, faction: TurnPhase, opts?: { skipMinerExecution?: boolean }): void {
  if (faction === 'player') {
    startPlayerTurn(state, opts);
    return;
  }
  state.phase = faction;
  for (const u of state.units) {
    if (u.faction !== faction || !u.alive) continue;
    u.acted = false;
    tickPoisonTurnStart(u);
  }
}

/**
 * 我方回合開始：phase='player'、我方 acted=false、我方地形回復。
 * 注意：turn 不在此 +1，由外部（敵方階段結束時）先 +1 再呼叫本函式，
 * 以便 applyReinforcements 以新 turn 檢查。
 */
export function startPlayerTurn(state: GameState, opts?: { skipMinerExecution?: boolean }): void {
  state.phase = 'player';
  for (const u of state.units) {
    if (u.faction !== 'player' || !u.alive) continue;
    u.acted = false;
    const terrain = terrainAt(state.data, state.data.chapter, u.x, u.y);
    if (terrain.healPercent > 0) {
      u.hp = Math.min(u.maxHp, u.hp + Math.floor((u.maxHp * terrain.healPercent) / 100));
    }
    // 焦土火焰地形：回合開始固定傷害（保底 1 HP，不因地形直接敗北）
    if ((terrain.damagePerTurn ?? 0) > 0) u.hp = Math.max(1, u.hp - (terrain.damagePerTurn ?? 0));
    tickPoisonTurnStart(u);
  }
  if (!opts?.skipMinerExecution) tickMinerCages(state);
  // Ch.04 Turn 8 總攻相位切換：瑪爾斯由 guard 轉為 aggressive
  if (state.data.chapter.id === 'chapter04' && state.turn >= 8) {
    const mars = state.units.find((u) => u.charId === 'mars' && u.alive && u.ai === 'guard');
    if (mars) mars.ai = 'aggressive';
  }
}

/** 敵方階段開始時結算敵軍中毒傷害（保底 1 HP）。 */
export function startEnemyTurnStatuses(state: GameState): void {
  for (const u of state.units) {
    if (u.faction !== 'enemy' || !u.alive) continue;
    tickPoisonTurnStart(u);
  }
}

/** 陣營回合結束遞減該方所有存活單位之異常狀態剩餘回合、Boss 封印冷卻與三方仇恨。 */
export function endFactionTurnStatuses(state: GameState, faction: Faction): void {
  for (const u of state.units) {
    if (u.faction !== faction || !u.alive) continue;
    tickStatusesTurnEnd(u);
  }
  tickFactionHate(state, faction);
}

/**
 * 路徑移動成本：path 為 movementRange 回傳的 path（含起點），
 * 成本 = 踏入每一格（不含起點）的地形 moveCost 總和。
 * 再移動剩餘移動力 = unit.mov - pathCost(...)。
 */
export function pathCost(data: GameData, chapter: ChapterDef, unit: Unit, path: Pos[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    total += moveCostOf(data, chapter, unit, path[i].x, path[i].y);
  }
  return total;
}

/** 從中斷存檔還原戰場狀態（data.chapter 需已切換到 suspend 的章節）。 */
export function restoreSuspend(data: GameData, suspend: SuspendData, seed?: number): GameState {
  const units: Unit[] = suspend.units.map((su) => {
    const def = data.characters.get(su.charId)!;
    const cls = data.classes.get(def.classId);
    return {
      uid: su.uid, charId: su.charId, name: def.name, title: def.title, classId: def.classId,
      faction: su.faction, level: su.level, exp: su.exp,
      stats: { cha: def.baseStats.cha ?? 0, con: def.baseStats.con ?? 5, ...(su.stats as Partial<Stats>) } as Stats, maxHp: su.maxHp, hp: su.hp,
      mov: def.baseStats.mov ?? cls?.baseMov ?? 5,
      x: su.x, y: su.y,
      ...(() => { const b = splitInventory(data, [...(su.weapons ?? []), ...(su.items ?? [])].length
        ? [...(su.weapons ?? []), ...(su.items ?? [])].map((i) => ({ ...i }))
        : su.inventory.map((i) => ({ ...i })));
        return { weapons: b.weapons, items: b.items, inventory: [...b.weapons, ...b.items] }; })(),
      equippedWeaponIndex: su.equippedWeaponIndex ?? 0,
      wlv: su.wlv ?? def.wlv ?? 3, wlvGrowth: def.wlvGrowth ?? 35, winPoints: su.winPoints ?? 0,
      traits: [...(su.traits ?? def.traits ?? cls?.traits ?? [])].filter((t) => !(['soldier','brigand','enemy_archer','enemy_mage','boss_garem'].includes(su.charId) && ['undead','demon','flying'].includes(t))), // #23-E 僅舊人類敵兵去誤標；女天馬/妖鳥/女靈/魔族保留 flying/demon/undead
      weaponTypes: [...(def.weaponTypes ?? cls?.usableWeapons ?? [])],
      promotionStage: def.promotionStage ?? 0, promotionLine: def.promotionLine, promotionRoute: def.promotionRoute, fullName: def.fullName,
    promotionUnlocks: def.promotionUnlocks,
      goldDrop: su.goldDrop,
      ...(su.dropTable?.length ? { dropTable: su.dropTable.map((d) => ({ ...d })) } : {}),
      skillIds: [...def.skillIds], colorTheme: def.colorTheme,
      isLord: !!def.isLord, isBoss: su.isBoss, isNamed: !!(def as {isNamed?:boolean}).isNamed || !!su.isNamed || su.isBoss, ai: su.ai,
      retreatHpPercent: [...data.chapter.enemies, ...data.chapter.events.flatMap((e) => e.units ?? [])].find((e) => e.characterId === su.charId && typeof e.retreatHpPercent === 'number')?.retreatHpPercent,
      acted: su.acted, alive: su.alive,
      ...(su.escaped ? { escaped: true } : {}),
      ...(su.statuses?.length ? { statuses: su.statuses.map((s) => ({ ...s })) } : {}),
      ...(typeof su.sealCooldown === 'number' && su.sealCooldown > 0 ? { sealCooldown: su.sealCooldown } : {}),
      growthRates: Object.fromEntries(Object.keys(su.stats).map((k) => [k,
        (def.growthRates[k] ?? 0) + (cls?.growthBonuses?.[k as keyof Stats] ?? 0)])),
      portrait: def.portrait,
    };
  });
  for (const u of units) if (u.faction === 'enemy' || u.faction === 'enemy2') { // 舊中斷存檔同修：敵兵武器不被Wlv/武器種鎖死
    u.wlv = Math.max(u.wlv ?? 3, ...u.weapons.map((i) => data.weapons.get(i.itemId)?.reqWlv ?? 1));
    u.weaponTypes = [...new Set([...u.weaponTypes, ...u.weapons.map((i) => data.weapons.get(i.itemId)?.type).filter(Boolean) as string[]])];
  }
  const minerCages: Record<string, MinerCageStatus> = {};
  for (const c of data.chapter.minerCages ?? []) {
    const saved = suspend.minerCages?.[c.id];
    minerCages[c.id] = saved === 'rescued' || saved === 'executed' ? saved : 'trapped';
  }
  return {
    data, units, turn: suspend.turn, phase: suspend.phase,
    rng: new Rng(seed), reinforcementsDone: new Set(suspend.eventsDone),
    openedChests: new Set(suspend.openedChests ?? []),
    minerCages,
    factionHate: suspend.factionHate ? structuredClone(suspend.factionHate) : {},
  };
}
