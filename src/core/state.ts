import type { AiTeam, ChapterDef, ChestDef, DeployDef, EventCondition, Faction, FactionHateMap, GameData, GateState, IronGateDef, ItemInstance, MinerCageDef, MinerCageStatus, Pos, Stats, TurnPhase, Unit, VillageDef } from './types';
import { setStoryFlag, type Campaign, type PartyMember } from './campaign';
import type { SuspendData } from './save';
import { addToBag, bagFullFor, consumeWeaponUse, makeItem, MAX_CONVOY, splitInventory, syncInventory } from './inventory';
import { Rng } from './rng';
import { manhattan, moveCostOf, terrainAt, legalWeaponOptions } from './grid';
import { clampUnitStatsToCaps, gainExp, LEVEL_CAP, syncUnitPromotionUnlocks, type LevelUpResult } from './growth';
import { applySkirmishExpDecay } from './skirmish';
import { tickPoisonTurnStart, tickSelfBurnTurnStart, tickStatusesTurnEnd } from './status';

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
  visitedVillages: Set<string>;    // W5-01：已拜訪的村莊鍵（village.id 或 "x,y"）
  minerCages: Record<string, MinerCageStatus>; // 礦工牢籠狀態（trapped / rescued / executed）
  gates?: Record<string, GateState>;           // W4-02：可開鎖／可破壞鐵柵門狀態
  stealthAlerted?: boolean;                    // W4-02：潛行警戒是否已解除
  alertTurn?: number;                          // W4-02：警戒觸發回合（供 alert+3 動態援軍）
  factionHate?: FactionHateMap;    // 三方混戰動態仇恨（受第三方攻擊後對該陣營 +80 持續 3 回合）
  refreshedThisTurn: Set<string>;  // W3-02：本回合已接受歌唱再行動之單位 uid（每回合每人限 1 次）
  rivalTalkUnlocked: Set<string>;  // Q5：Ch.11–13 已對話解鎖「破印一擊／封刃一擊」之鍵（"chapterId:targetCharId"）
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
  const faction = factionOverride ?? ((deploy.faction as Faction) ?? (def.faction as Faction));
  const isHostileFaction = faction === 'enemy' || faction === 'enemy2';
  // Q2 Bugfix：敵軍成長率不再重複疊加職業 growthBonuses（避免跨等縮放通膨）；我方／友軍維持角色＋職業加成
  const growthRates: Record<string, number> = {};
  for (const k of Object.keys(stats)) {
    growthRates[k] = (def.growthRates[k] ?? 0) + (isHostileFaction ? 0 : (cls?.growthBonuses?.[k as keyof Stats] ?? 0));
  }
  // 敵方／NPC 指定 level 高於基礎時，依期望值粗略補強
  const level = Math.min(LEVEL_CAP, member?.level ?? deploy.level ?? def.level);
  if (!member && level > def.level) {
    const ups = level - def.level;
    for (const k of Object.keys(stats) as (keyof Stats)[]) {
      stats[k] += Math.floor(((growthRates[k] ?? 0) / 100) * ups);
    }
  }
  const maxHp = member?.maxHp ?? stats.hp;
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
    ...(deploy.alertAi ? { alertAi: deploy.alertAi } : {}),
    ...(typeof deploy.activateTurn === 'number' ? { activateTurn: deploy.activateTurn } : {}),
    ...(deploy.activateAi ? { activateAi: deploy.activateAi } : {}),
    ...(deploy.captiveGroup ? { captiveGroup: deploy.captiveGroup } : {}),
    ...(deploy.stealthDormant ? { stealthDormant: true } : {}),
    ...(deploy.isStructure ? { isStructure: true } : {}),
    ...(deploy.cannotCounter ? { cannotCounter: true } : {}),
    ...(deploy.immuneToCrit ? { immuneToCrit: true } : {}),
    ...(deploy.immuneToStatus ? { immuneToStatus: true } : {}),
    ...(deploy.cannotHeal || deploy.isStructure ? { cannotHeal: true } : {}),
    retreatHpPercent: typeof deploy.retreatHpPercent === 'number' ? deploy.retreatHpPercent : undefined,
    ...(typeof deploy.selfBurnPercent === 'number' && deploy.selfBurnPercent > 0 ? { selfBurnPercent: deploy.selfBurnPercent } : {}),
    ...(deploy.nonLethalLock ? { nonLethalLock: true } : {}),
    ...(deploy.escapeBeforeRecruit ? { escapeBeforeRecruit: true } : {}),
    ...(deploy.retreatOnZero ? { retreatOnZero: true } : {}),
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
  // W4-02：僅在章節含 ironGates 時複製一份 terrain，避免直接污染共用 JSON
  const stateData = (chapter.ironGates?.length ?? 0) > 0
    ? { ...data, chapter: { ...chapter, map: { ...chapter.map, terrain: [...chapter.map.terrain] } } }
    : data;
  const gates: Record<string, GateState> = {};
  for (const g of chapter.ironGates ?? []) {
    gates[g.id] = { hp: g.hp, maxHp: g.hp, def: g.def, open: false };
  }
  return {
    data: stateData, units, turn: 1, phase: 'player',
    rng: new Rng(seed), reinforcementsDone: new Set<number>(), openedChests: new Set<string>(),
    visitedVillages: new Set<string>(),
    minerCages, gates, stealthAlerted: false,
    factionHate: {}, refreshedThisTurn: new Set<string>(), rivalTalkUnlocked: new Set<string>(),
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

/** 村莊唯一識別鍵（優先 village.id，否則 "x,y"）。 */
export function villageKeyOf(village: Pick<VillageDef, 'id' | 'x' | 'y'>): string {
  return village.id || `${village.x},${village.y}`;
}

/** 查詢座標上尚未拜訪的村莊。 */
export function villageAt(state: GameState, x: number, y: number): VillageDef | null {
  for (const v of state.data.chapter.villages ?? []) {
    if (v.x === x && v.y === y && !state.visitedVillages.has(villageKeyOf(v))) return v;
  }
  return null;
}

/** W5-01：檢查單位是否位於未拜訪的村莊格上（免鑰匙一次領取）。 */
export function canVisitVillage(
  state: GameState, unit: Unit,
): { ok: true; village: VillageDef } | { ok: false; reason: string } {
  if (unit.faction !== 'player' || !unit.alive) return { ok: false, reason: '僅存活我方單位可拜訪村莊' };
  const village = villageAt(state, unit.x, unit.y);
  if (!village) return { ok: false, reason: '此格沒有可拜訪的村莊' };
  return { ok: true, village };
}

export type VisitVillageResult =
  | { ok: true; village: VillageDef; itemId?: string; gold: number; deliveredTo?: 'unit' | 'convoy' | 'full' }
  | { ok: false; reason: string };

/** W5-01：拜訪村莊免費一次領取道具或金錢（背包滿欄自動轉入倉庫）。 */
export function visitVillage(state: GameState, campaign: Campaign, unit: Unit): VisitVillageResult {
  const chk = canVisitVillage(state, unit);
  if (!chk.ok) return { ok: false, reason: chk.reason };
  const { village } = chk;
  state.visitedVillages.add(villageKeyOf(village));

  let deliveredTo: 'unit' | 'convoy' | 'full' | undefined;
  if (village.itemId) {
    const reward = makeItem(state.data, village.itemId);
    if (!bagFullFor(state.data, unit, village.itemId)) {
      addToBag(state.data, unit, reward);
      deliveredTo = 'unit';
    } else if (campaign.convoy.length < MAX_CONVOY) {
      campaign.convoy.push(reward);
      deliveredTo = 'convoy';
    } else {
      deliveredTo = 'full';
    }
  }
  const gold = village.gold ?? 0;
  if (gold > 0) campaign.gold += gold;
  return { ok: true, village, itemId: village.itemId, gold, deliveredTo };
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
  // Ch.04+ 敗北條件：任一敵對陣營（enemy／enemy2）踩踏／佔領守旗目標格（defendTile）即敗北
  const defendTile = state.data.chapter.defeat?.defendTile as Pos | undefined;
  if (defendTile && state.units.some((u) => (u.faction === 'enemy' || u.faction === 'enemy2') && u.alive && u.x === defendTile.x && u.y === defendTile.y)) {
    return 'defeat';
  }
  // Ch.03 敗北條件：所有礦工牢籠全數被處決即敗北（敗北優先於勝利）
  const cages = state.data.chapter.minerCages ?? [];
  if (cages.length > 0 && cages.every((c) => state.minerCages[c.id] === 'executed')) return 'defeat';
  // W3-03 Ch.05 敗北條件：指定護送單位（supply_cart）全滅（0 存活且 0 脫出），或入隊前保護 NPC（kotone）陣亡
  const escortCharId = state.data.chapter.defeat?.escortCharId as string | undefined;
  if (escortCharId) {
    const escorts = state.units.filter((u) => u.charId === escortCharId || u.classId === escortCharId);
    if (escorts.length > 0 && escorts.every((u) => !u.alive && !u.escaped)) return 'defeat';
  }
  const protectBeforeRecruitId = state.data.chapter.defeat?.protectBeforeRecruitId as string | undefined;
  if (protectBeforeRecruitId) {
    const npc = state.units.find((u) => u.charId === protectBeforeRecruitId);
    if (npc && npc.faction === 'ally_npc' && !npc.alive && !npc.escaped) return 'defeat';
  }
  // W5-01：指定護衛搭檔全員撤退（如 Ch.07 barton + elena 同時撤退）或守護物件被毀（granary）即敗北（優先於勝利）
  const allFallenIds = state.data.chapter.defeat?.allFallenCharIds as string[] | undefined;
  if (allFallenIds && allFallenIds.length > 0) {
    const pair = allFallenIds.map((cid) => state.units.find((u) => u.charId === cid)).filter((u): u is Unit => !!u);
    if (pair.length >= allFallenIds.length && pair.every((u) => !u.alive)) return 'defeat';
  }
  const protectCharId = state.data.chapter.defeat?.protectCharId as string | undefined;
  if (protectCharId) {
    const protectedUnit = state.units.find((u) => u.charId === protectCharId);
    if (protectedUnit && !protectedUnit.alive) return 'defeat';
  }
  // W4-03：超過回合上限（如 Ch.06 Turn 18 敵方結束後熔爐核心仍未毀）即敗北
  const turnLimit = state.data.chapter.turnLimit;
  if (typeof turnLimit === 'number' && turnLimit > 0 && state.turn > turnLimit) return 'defeat';
  // W5-01：複合勝利條件（擊退指定 Boss／全部 Boss 且守護目標存活，如 Ch.07 護糧＋擊退瓦爾哈特）
  if (state.data.chapter.victory?.type === 'defeat_boss_and_protect') {
    const v = state.data.chapter.victory as { protectCharId?: string; bossIds?: string[] };
    const pId = v.protectCharId ?? protectCharId;
    const protUnit = pId ? state.units.find((u) => u.charId === pId) : undefined;
    if (protUnit && !protUnit.alive) return 'defeat';
    const bossTargets = Array.isArray(v.bossIds) && v.bossIds.length > 0
      ? state.units.filter((u) => v.bossIds!.includes(u.charId))
      : state.units.filter((u) => u.isBoss);
    if (bossTargets.length > 0 && bossTargets.every((u) => !u.alive) && (!pId || !!protUnit?.alive)) {
      return 'victory';
    }
    return null;
  }
  // W4-03：破壞目標物件勝利（如 Ch.06 熔爐核心 furnace_core）
  if (state.data.chapter.victory?.type === 'destroy_object') {
    const targetId = state.data.chapter.victory.targetCharId as string | undefined;
    if (targetId) {
      const target = state.units.find((u) => u.charId === targetId);
      if (target && !target.alive) return 'victory';
    }
    return null;
  }
  // W3-03 Ch.05 複合勝利條件：>=1 台馬車脫出且其餘存活馬車皆脫出，或三指揮官全數撤退
  if (state.data.chapter.victory?.type === 'escort_or_commanders') {
    const v = state.data.chapter.victory as {
      escortCharId?: string;
      commanderIds?: string[];
    };
    const eId = v.escortCharId ?? 'supply_cart';
    const escorts = state.units.filter((u) => u.charId === eId);
    const escapedCount = escorts.filter((u) => u.escaped).length;
    const stillOnMap = escorts.filter((u) => u.alive).length;
    if (escorts.length > 0 && escapedCount >= 1 && stillOnMap === 0) return 'victory';
    const cmdIds = v.commanderIds ?? [];
    if (cmdIds.length > 0) {
      const commanders = state.units.filter((u) => cmdIds.includes(u.charId));
      if (commanders.length >= cmdIds.length && commanders.every((u) => !u.alive)) return 'victory';
    }
    return null;
  }
  // W5B-03 Ch.08 複合勝利條件：>= minEscaped 組護送單位（難民）撤離 AND 擊破／擊退任一翼主將
  if (state.data.chapter.victory?.type === 'escort_and_defeat_any_boss') {
    const v = state.data.chapter.victory as {
      escortCharId?: string;
      minEscaped?: number;
      bossIds?: string[];
    };
    const eId = v.escortCharId ?? 'refugee';
    const minEscaped = Math.max(1, v.minEscaped ?? 1);
    const escorts = state.units.filter((u) => u.charId === eId || u.classId === eId);
    const escapedCount = escorts.filter((u) => u.escaped).length;
    const bossIds = Array.isArray(v.bossIds) ? v.bossIds : [];
    const anyWingBossDown = bossIds.length > 0
      ? bossIds.some((bid) => state.units.some((u) => u.charId === bid && !u.alive))
      : state.units.some((u) => u.isBoss && !u.alive);
    if (escorts.length > 0 && escapedCount >= minEscaped && anyWingBossDown) return 'victory';
    return null;
  }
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

/** Boss 撤退門檻判定（W3-03 精確門檻 Math.floor(maxHp * pct / 100)，含單擊鎖 1 強制撤退退場）。 */
export function checkBossRetreat(unit: Unit): boolean {
  if (!unit.alive) return false;
  if (unit.retreatOnZero && unit.hp <= 0) {
    unit.hp = 1;
    unit.alive = false;
    unit.retreated = true;
    return true;
  }
  const pct = unit.retreatHpPercent;
  if (typeof pct !== 'number' || pct <= 0) return false;
  const threshold = Math.floor((Math.max(1, unit.maxHp) * pct) / 100);
  if (unit.hp <= threshold) {
    unit.hp = 1;
    unit.alive = false;
    unit.retreated = true;
    return true;
  }
  return false;
}

/** W3-03 / W5B-03：護送單位全數存活（全數脫出或仍存活、無任何戰毀）時發放獎勵道具／金幣。 */
export function settleEscortBonus(
  state: GameState,
  campaign: Campaign,
): { awarded: boolean; itemId?: string; gold: number; deliveredTo?: 'unit' | 'convoy' | 'full' } {
  const bonus = state.data.chapter.victory?.allEscortsBonus as
    | { escortCharId?: string; itemId?: string; gold?: number }
    | undefined;
  if (!bonus) return { awarded: false, gold: 0 };
  const eId = bonus.escortCharId ?? 'supply_cart';
  const escorts = state.units.filter((u) => u.charId === eId || u.classId === eId);
  if (escorts.length === 0) return { awarded: false, gold: 0 };
  const allSurvived = escorts.every((u) => u.alive || u.escaped);
  if (!allSurvived) return { awarded: false, gold: 0 };

  let deliveredTo: 'unit' | 'convoy' | 'full' | undefined;
  let itemAwarded = false;
  if (bonus.itemId && state.data.weapons.has(bonus.itemId)) {
    const def = state.data.weapons.get(bonus.itemId);
    const alreadyOwnedExclusive = !!def?.exclusiveCharId && (
      state.units.some((u) => u.faction === 'player' && u.inventory.some((i) => i.itemId === bonus.itemId))
      || campaign.party.some((m) => m.weapons.some((i) => i.itemId === bonus.itemId) || m.items.some((i) => i.itemId === bonus.itemId))
      || campaign.convoy.some((i) => i.itemId === bonus.itemId)
    );
    if (!alreadyOwnedExclusive) {
      const item = makeItem(state.data, bonus.itemId);
      const preferred = def?.exclusiveCharId
        ? state.units.find((u) => u.faction === 'player' && u.alive && u.charId === def.exclusiveCharId)
        : undefined;
      const recipient = preferred ?? state.units.find((u) => u.isLord && u.alive);
      if (recipient && !bagFullFor(state.data, recipient, bonus.itemId)) {
        addToBag(state.data, recipient, item);
        deliveredTo = 'unit';
      } else if (campaign.convoy.length < MAX_CONVOY) {
        campaign.convoy.push(item);
        deliveredTo = 'convoy';
      } else {
        deliveredTo = 'full';
      }
      itemAwarded = true;
    }
  }
  const gold = bonus.gold ?? 0;
  if (gold > 0) campaign.gold += gold;
  if (!itemAwarded && gold <= 0) return { awarded: false, gold: 0 };
  return { awarded: true, ...(itemAwarded ? { itemId: bonus.itemId } : {}), gold, deliveredTo };
}

/** 過關劇情武器／道具頒發（防重複入庫；如 Ch.04 過關贈送巴頓專武 frontier_lance）。 */
export function awardChapterClearItem(
  data: GameData,
  campaign: Campaign,
  units: Unit[],
  itemId: string,
  preferredCharId?: string,
): { awarded: boolean; deliveredTo?: 'unit' | 'convoy' | 'full' } {
  if (!data.weapons.has(itemId)) return { awarded: false };
  const alreadyOwned = units.some((u) => u.faction === 'player' && u.inventory.some((i) => i.itemId === itemId))
    || campaign.party.some((m) => m.weapons.some((i) => i.itemId === itemId) || m.items.some((i) => i.itemId === itemId))
    || campaign.convoy.some((i) => i.itemId === itemId);
  if (alreadyOwned) return { awarded: false };
  const inst = makeItem(data, itemId);
  const target = preferredCharId
    ? units.find((u) => u.faction === 'player' && u.alive && u.charId === preferredCharId)
    : units.find((u) => u.isLord && u.alive);
  if (target && !bagFullFor(data, target, itemId)) {
    addToBag(data, target, inst);
    return { awarded: true, deliveredTo: 'unit' };
  }
  if (campaign.convoy.length < MAX_CONVOY) {
    campaign.convoy.push(inst);
    return { awarded: true, deliveredTo: 'convoy' };
  }
  return { awarded: false, deliveredTo: 'full' };
}

/** W3-03：使用永久能力提升道具（如 angelic_robe 永久 MaxHP +5）。 */
export function useStatBooster(
  data: GameData,
  unit: Unit,
  itemInst: ItemInstance,
): { ok: true; applied: Partial<Record<keyof Stats, number>> } | { ok: false; reason: string } {
  const def = data.weapons.get(itemInst.itemId);
  if (!def || def.effect !== 'stat_booster' || !def.statBoost || itemInst.uses <= 0) {
    return { ok: false, reason: '非有效的能力提升道具' };
  }
  const applied: Partial<Record<keyof Stats, number>> = {};
  for (const [k, delta] of Object.entries(def.statBoost) as [keyof Stats, number][]) {
    if (typeof delta !== 'number' || delta === 0) continue;
    unit.stats[k] = (unit.stats[k] ?? 0) + delta;
    if (k === 'hp') {
      unit.maxHp += delta;
      unit.hp += delta;
    }
    applied[k] = delta;
  }
  itemInst.uses = Math.max(0, itemInst.uses - 1);
  if (itemInst.uses <= 0) {
    unit.items = (unit.items ?? []).filter((x) => x !== itemInst);
  }
  syncInventory(unit);
  return { ok: true, applied };
}

/** W3-03：我方相鄰對話將指定 ally_npc（如 kotone）招募轉為我方（player）。 */
export function recruitAllyOnTalk(state: GameState, talker: Unit, target: Unit): boolean {
  if (!talker.alive || talker.faction !== 'player') return false;
  if (!target.alive || target.faction !== 'ally_npc') return false;
  if (manhattan(talker, target) !== 1) return false;
  target.faction = 'player';
  target.team = undefined;
  target.ai = undefined;
  target.escapeBeforeRecruit = false;
  target.acted = false;
  void state;
  return true;
}

/** W4-03 Q5 雙保險：檢查 mio 是否可與相鄰 aurelia 觸發 FLAG_RIVAL4_CH06_MIO_CLASH 對話。 */
export function canTriggerMioAureliaTalk(state: GameState, campaign: Campaign, unit: Unit): Unit | null {
  if (state.data.chapter.id !== 'chapter06') return null;
  if (!unit.alive || unit.charId !== 'mio') return null;
  if (campaign.flags?.FLAG_RIVAL4_CH06_MIO_CLASH) return null;
  const aurelia = state.units.find((u) => u.charId === 'aurelia' && u.alive && manhattan(unit, u) === 1);
  return aurelia ?? null;
}

/** W4-03 Q5 雙保險：互斥觸發 FLAG_RIVAL4_CH06_MIO_CLASH（路徑 A 相鄰對話／路徑 B 進戰前自動觸發）。 */
export function triggerMioAureliaClash(campaign: Campaign): { triggered: boolean; dialogueId: string } {
  if (campaign.flags?.FLAG_RIVAL4_CH06_MIO_CLASH) {
    return { triggered: false, dialogueId: 'ch06_mio_aurelia' };
  }
  setStoryFlag(campaign, 'FLAG_RIVAL4_CH06_MIO_CLASH', true);
  return { triggered: true, dialogueId: 'ch06_mio_aurelia' };
}

/** W5-02：檢查巴頓與艾蕾娜是否皆以存活我方身分在場。 */
export function areVeteransBothAlive(state: GameState): boolean {
  const bartonAlive = state.units.some((u) => u.charId === 'barton' && u.faction === 'player' && u.alive);
  const elenaAlive = state.units.some((u) => u.charId === 'elena' && u.faction === 'player' && u.alive);
  return bartonAlive && elenaAlive;
}

/** W5-02 雙保險路徑 A：巴頓或艾蕾娜（皆存活前提下）與相鄰瓦爾哈特觸發 FLAG_RIVAL3_CH07_VETERANS。 */
export function canTriggerVeteransValhartTalk(state: GameState, campaign: Campaign, unit: Unit): Unit | null {
  if (state.data.chapter.id !== 'chapter07') return null;
  if (campaign.flags?.FLAG_RIVAL3_CH07_VETERANS) return null;
  if (!unit.alive || unit.faction !== 'player') return null;
  if (unit.charId !== 'barton' && unit.charId !== 'elena') return null;
  if (!areVeteransBothAlive(state)) return null;
  const valhart = state.units.find((u) => u.charId === 'valhart' && u.alive && manhattan(unit, u) === 1);
  return valhart ?? null;
}

/** W5-02 雙保險路徑 B：巴頓／艾蕾娜（皆存活前提下）與瓦爾哈特交鋒開戰前觸發。 */
export function canTriggerVeteransValhartBattle(
  state: GameState, campaign: Campaign, attacker: Unit, defender: Unit,
): boolean {
  if (state.data.chapter.id !== 'chapter07') return false;
  if (campaign.flags?.FLAG_RIVAL3_CH07_VETERANS) return false;
  if (!areVeteransBothAlive(state)) return false;
  const isVet = (u: Unit) => (u.charId === 'barton' || u.charId === 'elena') && u.faction === 'player';
  return (isVet(attacker) && defender.charId === 'valhart')
    || (attacker.charId === 'valhart' && isVet(defender));
}

/** W5-02 雙保險互斥寫入 FLAG_RIVAL3_CH07_VETERANS。 */
export function triggerVeteransValhartFlag(campaign: Campaign): { triggered: boolean; dialogueId: string } {
  if (campaign.flags?.FLAG_RIVAL3_CH07_VETERANS) {
    return { triggered: false, dialogueId: 'ch07_veterans_talk' };
  }
  setStoryFlag(campaign, 'FLAG_RIVAL3_CH07_VETERANS', true);
  return { triggered: true, dialogueId: 'ch07_veterans_talk' };
}

/** W5B-02 雙保險路徑 A：Ch.08 蒼真與相鄰黑羽 司觸發 FLAG_RIVAL1_CH08_TALK。 */
export function canTriggerKaiTsukasaCh08Talk(state: GameState, campaign: Campaign, unit: Unit): Unit | null {
  if (state.data.chapter.id !== 'chapter08') return null;
  if (campaign.flags?.FLAG_RIVAL1_CH08_TALK) return null;
  if (!unit.alive || unit.faction !== 'player' || unit.charId !== 'kai') return null;
  const tsukasa = state.units.find((u) => u.charId === 'tsukasa' && u.alive && manhattan(unit, u) === 1);
  return tsukasa ?? null;
}

/** W5B-02 雙保險路徑 B：Ch.08 蒼真與黑羽 司交鋒開戰前觸發。 */
export function canTriggerKaiTsukasaCh08Battle(
  state: GameState, campaign: Campaign, attacker: Unit, defender: Unit,
): boolean {
  if (state.data.chapter.id !== 'chapter08') return false;
  if (campaign.flags?.FLAG_RIVAL1_CH08_TALK) return false;
  return (attacker.charId === 'kai' && attacker.faction === 'player' && defender.charId === 'tsukasa')
    || (attacker.charId === 'tsukasa' && defender.charId === 'kai' && defender.faction === 'player');
}

/** W5B-02 雙保險互斥寫入 FLAG_RIVAL1_CH08_TALK。 */
export function triggerKaiTsukasaCh08Flag(campaign: Campaign): { triggered: boolean; dialogueId: string } {
  if (campaign.flags?.FLAG_RIVAL1_CH08_TALK) {
    return { triggered: false, dialogueId: 'ch08_kai_tsukasa_talk' };
  }
  setStoryFlag(campaign, 'FLAG_RIVAL1_CH08_TALK', true);
  return { triggered: true, dialogueId: 'ch08_kai_tsukasa_talk' };
}

/** W5B-02 雙保險路徑 A：Ch.08 白石 蓮與相鄰霧島 朔觸發 FLAG_RIVAL2_CH08_REN_TALK。 */
export function canTriggerRenSakuCh08Talk(state: GameState, campaign: Campaign, unit: Unit): Unit | null {
  if (state.data.chapter.id !== 'chapter08') return null;
  if (campaign.flags?.FLAG_RIVAL2_CH08_REN_TALK) return null;
  if (!unit.alive || unit.faction !== 'player' || unit.charId !== 'ren') return null;
  const saku = state.units.find((u) => u.charId === 'saku' && u.alive && manhattan(unit, u) === 1);
  return saku ?? null;
}

/** W5B-02 雙保險路徑 B：Ch.08 白石 蓮與霧島 朔交鋒開戰前觸發。 */
export function canTriggerRenSakuCh08Battle(
  state: GameState, campaign: Campaign, attacker: Unit, defender: Unit,
): boolean {
  if (state.data.chapter.id !== 'chapter08') return false;
  if (campaign.flags?.FLAG_RIVAL2_CH08_REN_TALK) return false;
  return (attacker.charId === 'ren' && attacker.faction === 'player' && defender.charId === 'saku')
    || (attacker.charId === 'saku' && defender.charId === 'ren' && defender.faction === 'player');
}

/** W5B-02 雙保險互斥寫入 FLAG_RIVAL2_CH08_REN_TALK。 */
export function triggerRenSakuCh08Flag(campaign: Campaign): { triggered: boolean; dialogueId: string } {
  if (campaign.flags?.FLAG_RIVAL2_CH08_REN_TALK) {
    return { triggered: false, dialogueId: 'ch08_ren_saku_talk' };
  }
  setStoryFlag(campaign, 'FLAG_RIVAL2_CH08_REN_TALK', true);
  return { triggered: true, dialogueId: 'ch08_ren_saku_talk' };
}

/** 整備畫面與提示用勝利條件摘要。 */
export function victorySummaryText(chapter: ChapterDef): string {
  const survive = typeof chapter.victory?.surviveTurns === 'number' ? chapter.victory.surviveTurns : null;
  const retreatBoss = [...chapter.enemies, ...chapter.events.flatMap((e) => e.units ?? [])].find((e) => e.isBoss && typeof e.retreatHpPercent === 'number');
  if (chapter.victory?.type === 'escort_or_commanders') {
    return '護送補給馬車撤至南側脫出區，或擊退帝國與魔王軍三名指揮官';
  }
  if (chapter.victory?.type === 'escort_and_defeat_any_boss') {
    return typeof chapter.victory.summary === 'string' && chapter.victory.summary.trim()
      ? chapter.victory.summary.trim()
      : '至少 1 組難民撤離至西側撤離格，且擊破／擊退任一翼主將';
  }
  if (chapter.victory?.type === 'rescue_escape') {
    return `救出白石 蓮後全軍撤至西側脫出點，或生存 ${survive ?? 10} 回合（黑羽司勿近身）`;
  }
  if (survive && chapter.victory?.type === 'defeat_boss') {
    return retreatBoss
      ? `生存 ${survive} 回合，或擊退強敵（HP≤${retreatBoss.retreatHpPercent}%）`
      : `生存 ${survive} 回合或擊敗 Boss`;
  }
  if (chapter.victory?.type === 'defeat_boss_and_protect') {
    return typeof chapter.victory.summary === 'string' && chapter.victory.summary.trim()
      ? chapter.victory.summary.trim()
      : '守護糧倉並擊退敵軍主將';
  }
  if (chapter.victory?.type === 'destroy_object') {
    return typeof chapter.victory.summary === 'string' ? chapter.victory.summary : '破壞目標核心物件';
  }
  if (survive) return `生存 ${survive} 回合`;
  if (chapter.victory?.type === 'rout') return '全滅敵軍';
  return '擊敗 Boss';
}

/** W5-01：評估章節事件附加條件（如 Turn 9 僅在糧倉 HP < 40 時觸發民兵援軍）。 */
export function evaluateEventCondition(state: GameState, cond: EventCondition | undefined): boolean {
  if (!cond) return true;
  if (cond.type === 'unit_hp_below') {
    const target = state.units.find((u) => u.charId === cond.charId);
    return !!target && target.alive && target.hp < cond.hpBelow;
  }
  return false;
}

/** W5-01：援軍出生格遭佔用或不可通行時，BFS 搜尋最近可通行空位。 */
export function findNearestOpenTile(state: GameState, startX: number, startY: number, unit: Unit): Pos {
  const { width, height } = state.data.chapter.map;
  const occupied = new Set<string>();
  for (const u of state.units) if (u.alive) occupied.add(`${u.x},${u.y}`);
  const isPassable = (x: number, y: number): boolean => {
    try { return moveCostOf(state.data, state.data.chapter, unit, x, y) < 99; }
    catch { return false; }
  };
  const clampX = Math.max(0, Math.min(width - 1, startX));
  const clampY = Math.max(0, Math.min(height - 1, startY));
  if (!occupied.has(`${clampX},${clampY}`) && isPassable(clampX, clampY)) {
    return { x: clampX, y: clampY };
  }
  const visited = new Set<string>([`${clampX},${clampY}`]);
  const queue: Pos[] = [{ x: clampX, y: clampY }];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const k = `${nx},${ny}`;
      if (visited.has(k)) continue;
      visited.add(k);
      if (!occupied.has(k) && isPassable(nx, ny)) return { x: nx, y: ny };
      queue.push({ x: nx, y: ny });
    }
  }
  return { x: clampX, y: clampY };
}

/**
 * 觸發符合目前 turn（與可選 phase / condition）的增援事件（每個 event 只觸發一次），新單位加入 state.units。
 * event 未指定 phase 時預設於 player 回合開始觸發（保持 Ch.01–04 100% 相容）。
 */
export function applyReinforcements(
  state: GameState, party?: PartyMember[], phase: TurnPhase = 'player',
): { units: Unit[]; dialogueId?: string } {
  const added: Unit[] = [];
  let dialogueId: string | undefined;
  state.data.chapter.events.forEach((ev, idx) => {
    if (state.reinforcementsDone.has(idx)) return;
    if (ev.action !== 'reinforcement') return;
    const isTurnStartMatch = ev.trigger === 'turn_start' && ev.turn === state.turn;
    const isAlertMatch = ev.trigger === 'turn_or_alert' && (
      (typeof ev.turn === 'number' && state.turn >= ev.turn)
      || (state.alertTurn !== undefined && state.turn >= state.alertTurn + (ev.alertDelay ?? 3))
    );
    if (!isTurnStartMatch && !isAlertMatch) return;
    const evPhase: TurnPhase = (ev.phase as TurnPhase | undefined) ?? 'player';
    if (evPhase !== phase) return;
    if (!evaluateEventCondition(state, ev.condition)) return;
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
      const openPos = findNearestOpenTile(state, d.x, d.y, unit);
      unit.x = openPos.x;
      unit.y = openPos.y;
      state.units.push(unit);
      added.push(unit);
    }
  });
  return { units: added, dialogueId };
}

/** 計算下一有效相位：依 player → ally_npc → enemy → enemy2 輪替，自動略過場上無存活（且非固定建築）單位的非我方陣營。 */
export function nextActivePhase(state: GameState): { phase: TurnPhase; newTurn: boolean } {
  const curIdx = PHASE_ORDER.indexOf(state.phase);
  for (let offset = 1; offset <= PHASE_ORDER.length; offset++) {
    const nextIdx = (curIdx + offset) % PHASE_ORDER.length;
    const nextPhase = PHASE_ORDER[nextIdx];
    const wrapped = curIdx + offset >= PHASE_ORDER.length;
    if (nextPhase === 'player') return { phase: 'player', newTurn: wrapped };
    if (state.units.some((u) => u.faction === nextPhase && u.alive && !u.isStructure)) {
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

/** 檢查友軍 NPC（如補給馬車或脫出型俘虜）是否抵達章節脫出區（escapeTiles）。 */
export function checkUnitEscaped(state: GameState, unit: Unit): boolean {
  if (!unit.alive || unit.faction !== 'ally_npc') return false;
  if (unit.ai !== 'escape') {
    const v = state.data.chapter.victory as { escortCharId?: string; anyOf?: Array<{ escortCharId?: string }> } | undefined;
    const escortCharId = v?.escortCharId ?? (Array.isArray(v?.anyOf) ? v.anyOf.find((c) => c.escortCharId)?.escortCharId : undefined);
    if (escortCharId && unit.charId !== escortCharId && unit.classId !== escortCharId) return false;
  }
  const escapes = state.data.chapter.escapeTiles ?? [];
  if (!escapes.some((e) => e.x === unit.x && e.y === unit.y)) return false;
  unit.escaped = true;
  unit.alive = false;
  unit.acted = true;
  return true;
}

/** W4-02：潛行警戒是否仍在作用中。 */
export function isStealthActive(state: GameState): boolean {
  const cfg = state.data.chapter.stealthConfig;
  if (!cfg || state.stealthAlerted) return false;
  return state.turn <= cfg.stealthTurns;
}

/** W4-02：解除潛行警戒並切換中北段待機敵軍為 alertAi（預設 aggressive）。 */
export function triggerStealthAlert(state: GameState, _reason: string): boolean {
  if (state.stealthAlerted) return false;
  if (!state.data.chapter.stealthConfig) return false;
  state.stealthAlerted = true;
  state.alertTurn = state.turn;
  for (const u of state.units) {
    if (!u.alive || u.faction !== 'enemy') continue;
    if (u.alertAi) {
      u.ai = u.alertAi;
      u.stealthDormant = false;
    } else if (u.stealthDormant) {
      u.ai = 'aggressive';
      u.stealthDormant = false;
    }
  }
  return true;
}

function setTerrainCharAt(chapter: ChapterDef, x: number, y: number, ch: string): void {
  const row = chapter.map.terrain[y];
  if (typeof row !== 'string' || x < 0 || x >= row.length) return;
  chapter.map.terrain[y] = row.slice(0, x) + ch + row.slice(x + 1);
}

/** W4-02：查詢座標上尚未開啟的鐵柵門。 */
export function ironGateAt(state: GameState, x: number, y: number): IronGateDef | null {
  for (const g of state.data.chapter.ironGates ?? []) {
    const st = state.gates?.[g.id];
    if (!st?.open && g.x === x && g.y === y) return g;
  }
  return null;
}

/** W4-02：查詢單位相鄰（曼哈頓距離 1）尚未開啟的鐵柵門清單。 */
export function adjacentIronGates(state: GameState, unit: Unit): IronGateDef[] {
  return (state.data.chapter.ironGates ?? []).filter((g) => {
    const st = state.gates?.[g.id];
    return !st?.open && manhattan(unit, g) === 1;
  });
}

function openGateAndRelease(state: GameState, gate: IronGateDef): string[] {
  if (!state.gates) state.gates = {};
  const cur = state.gates[gate.id];
  if (cur) { cur.open = true; cur.hp = 0; }
  else state.gates[gate.id] = { hp: 0, maxHp: gate.hp, def: gate.def, open: true };
  setTerrainCharAt(state.data.chapter, gate.x, gate.y, gate.openedTerrain ?? '.');
  triggerStealthAlert(state, 'gate');
  const released: string[] = [];
  const escapeIds = new Set(state.data.chapter.captiveConfig?.escapeCharIds ?? ['captive']);
  const groupSet = new Set(gate.releasesCaptives ?? []);
  for (const u of state.units) {
    if (!u.alive || u.faction !== 'ally_npc') continue;
    const match = groupSet.has(u.uid) || groupSet.has(u.charId) || (!!u.captiveGroup && groupSet.has(u.captiveGroup));
    if (!match) continue;
    if (escapeIds.has(u.charId)) u.ai = 'escape';
    released.push(u.uid);
  }
  return released;
}

/** W4-02：檢查單位是否可開鎖相鄰鐵柵門（盜賊／潛行免費，其餘需 door_key）。 */
export function canUnlockGate(
  state: GameState, unit: Unit, gateId?: string,
): { ok: true; gate: IronGateDef; free: boolean } | { ok: false; reason: string } {
  if (!unit.alive || unit.faction !== 'player') return { ok: false, reason: '僅存活我方單位可開鎖' };
  const adj = adjacentIronGates(state, unit);
  const gate = gateId ? adj.find((g) => g.id === gateId) : adj[0];
  if (!gate) return { ok: false, reason: '相鄰沒有可開啟的鐵柵門' };
  const isRogue = unit.classId === 'rogue' || state.data.classes.get(unit.classId)?.movType === 'stealth';
  if (isRogue) return { ok: true, gate, free: true };
  const hasKey = (unit.items ?? unit.inventory).some((i) => i.itemId === 'door_key' && i.uses > 0);
  if (!hasKey) return { ok: false, reason: '需要牢門鑰匙或盜賊開鎖' };
  return { ok: true, gate, free: false };
}

/** W4-02：開鎖鐵柵門（非盜賊消耗 1 次 door_key），開門後地形轉通行並釋放俘虜、解除潛行警戒。 */
export function unlockGate(
  state: GameState, unit: Unit, gateId?: string,
): { ok: true; gateId: string; consumedKey: boolean; releasedUids: string[] } | { ok: false; reason: string } {
  const chk = canUnlockGate(state, unit, gateId);
  if (!chk.ok) return chk;
  let consumedKey = false;
  if (!chk.free) {
    const idx = (unit.items ?? []).findIndex((i) => i.itemId === 'door_key' && i.uses > 0);
    if (idx >= 0) {
      unit.items[idx].uses -= 1;
      if (unit.items[idx].uses <= 0) unit.items.splice(idx, 1);
      syncInventory(unit);
      consumedKey = true;
    } else {
      const invIdx = unit.inventory.findIndex((i) => i.itemId === 'door_key' && i.uses > 0);
      if (invIdx < 0) return { ok: false, reason: '沒有可用的牢門鑰匙' };
      unit.inventory[invIdx].uses -= 1;
      if (unit.inventory[invIdx].uses <= 0) unit.inventory.splice(invIdx, 1);
      consumedKey = true;
    }
  }
  const releasedUids = openGateAndRelease(state, chk.gate);
  return { ok: true, gateId: chk.gate.id, consumedKey, releasedUids };
}

/** W4-02：物理破壞鐵柵門（傷害 = max(1, 攻 - 門防)，無法反擊；歸零開門放俘虜並觸發警戒）。 */
export function attackGate(
  state: GameState, unit: Unit, gateId: string,
): { ok: true; gateId: string; damage: number; hpLeft: number; destroyed: boolean; releasedUids: string[] } | { ok: false; reason: string } {
  if (!unit.alive || unit.faction !== 'player') return { ok: false, reason: '僅存活我方單位可攻擊鐵柵門' };
  const gate = (state.data.chapter.ironGates ?? []).find((g) => g.id === gateId);
  if (!gate) return { ok: false, reason: '找不到指定鐵柵門' };
  const st = state.gates?.[gate.id];
  if (!st || st.open) return { ok: false, reason: '鐵柵門已經開啟' };
  if (manhattan(unit, gate) !== 1) return { ok: false, reason: '需與鐵柵門相鄰才能攻擊' };
  const wInst = unit.weapons?.[unit.equippedWeaponIndex ?? 0] ?? unit.weapons?.[0];
  const wDef = wInst ? state.data.weapons.get(wInst.itemId) : undefined;
  const atk = (wDef?.magic ? unit.stats.mag : unit.stats.str) + (wDef?.might ?? 0);
  const damage = Math.max(1, atk - st.def);
  st.hp = Math.max(0, st.hp - damage);
  triggerStealthAlert(state, 'attack_gate');
  if (st.hp <= 0) {
    const releasedUids = openGateAndRelease(state, gate);
    return { ok: true, gateId: gate.id, damage, hpLeft: 0, destroyed: true, releasedUids };
  }
  return { ok: true, gateId: gate.id, damage, hpLeft: st.hp, destroyed: false, releasedUids: [] };
}

/** W4-02：統計 Ch.06 俘虜存活數與分級獎勵（6/6 滿額、4–5 標準、≤3 無額外獎勵；全滅不 Game Over）。 */
export function evaluateCaptiveSurvivors(state: GameState): {
  survived: number;
  total: number;
  tier: 'full' | 'standard' | 'none';
  bonusBexp: number;
  bonusItemId?: string;
} {
  const cfg = state.data.chapter.captiveConfig;
  if (!cfg || cfg.charIds.length === 0) return { survived: 0, total: 0, tier: 'none', bonusBexp: 0 };
  const allowed = new Set(cfg.charIds);
  const tracked = state.units.filter((u) => allowed.has(u.charId));
  const total = tracked.length || cfg.charIds.length;
  const survived = tracked.filter((u) => u.alive || u.escaped).length;
  if (total > 0 && survived === total) {
    return {
      survived,
      total,
      tier: 'full',
      bonusBexp: cfg.fullRewardBexp ?? 200,
      ...(cfg.fullRewardItemId ? { bonusItemId: cfg.fullRewardItemId } : {}),
    };
  }
  if (survived >= 4) {
    return {
      survived,
      total,
      tier: 'standard',
      bonusBexp: cfg.standardRewardBexp ?? 100,
    };
  }
  return { survived, total, tier: 'none', bonusBexp: 0 };
}

/** W3-02 歌姬再行動固定獲得經驗值（不隨等級衰減）。 */
export const SONG_EXP_GAIN = 15;

/** 判斷單位是否屬歌姬系（職業 singer、可使用 song 武器、或具備 re_act 技能；供禁套娃與顯示歌唱指令）。 */
export function isSingerUnit(data: GameData, unit: Pick<Unit, 'classId' | 'weaponTypes' | 'skillIds'>): boolean {
  if (unit.classId === 'singer') return true;
  if (unit.weaponTypes?.includes('song')) return true;
  return (unit.skillIds ?? []).some((sid) => data.skills.get(sid)?.type === 're_act');
}

/** 查詢歌姬目前可歌唱再行動之相鄰已行動友軍（每回合每人限 1 次，且禁止歌姬互相套娃）。 */
export function songTargetsInRange(state: GameState, singer: Unit, from?: Pos): Unit[] {
  if (!singer.alive || singer.faction !== 'player') return [];
  if (!isSingerUnit(state.data, singer)) return [];
  const songWeapons = legalWeaponOptions(state.data, singer, 'song');
  // 歌姬若裝備/持有合法 song 武器依其射程（預設 1–1）；即使尚無 song 武器仍支援自帶 re_act 技能相鄰 1 格
  const hasReActSkill = (singer.skillIds ?? []).some((sid) => state.data.skills.get(sid)?.type === 're_act');
  if (songWeapons.length === 0 && !hasReActSkill) return [];
  const origin = from ?? singer;
  const [minR, maxR] = songWeapons[0]?.weapon.range ?? [1, 1];
  const refreshed = state.refreshedThisTurn ?? new Set<string>();
  return state.units.filter((u) => {
    if (!u.alive || u.uid === singer.uid) return false;
    if (u.faction !== 'player') return false;
    if (!u.acted) return false; // 僅限已行動友軍
    if (refreshed.has(u.uid)) return false; // 每回合每人限 1 次
    if (isSingerUnit(state.data, u)) return false; // 禁止歌姬互相套娃
    const d = manhattan(origin, u);
    return d >= minR && d <= maxR;
  });
}

/** 檢查歌姬目前位置是否可執行「歌唱」指令。 */
export function canSing(
  state: GameState, singer: Unit, from?: Pos,
): { ok: true; targets: Unit[] } | { ok: false; reason: string } {
  if (!singer.alive || singer.faction !== 'player') return { ok: false, reason: '僅存活我方歌姬可歌唱' };
  if (!isSingerUnit(state.data, singer)) return { ok: false, reason: '非歌姬單位無法歌唱' };
  const targets = songTargetsInRange(state, singer, from);
  if (targets.length === 0) return { ok: false, reason: '周圍沒有可再行動的已行動友軍' };
  return { ok: true, targets };
}

export type PerformSongResult =
  | { ok: true; targetUid: string; expGained: number; levelUps: LevelUpResult[]; weaponId?: string }
  | { ok: false; reason: string };

/**
 * 執行歌姬「歌唱」再行動（W3-02）：
 * - 恢復目標行動權（target.acted = false）並登記至 state.refreshedThisTurn（每回合每人限 1 次）
 * - 消耗 1 次合法 song 武器耐久（專武歸零保留破損不移除）
 * - 歌姬固定獲得 15 EXP 並結算升級
 */
export function performSong(state: GameState, singer: Unit, target: Unit): PerformSongResult {
  const validTargets = songTargetsInRange(state, singer);
  if (!validTargets.some((t) => t.uid === target.uid)) {
    if (isSingerUnit(state.data, target)) return { ok: false, reason: '禁止對歌姬使用再行動' };
    if (state.refreshedThisTurn?.has(target.uid)) return { ok: false, reason: '該單位本回合已接受過再行動' };
    if (!target.acted) return { ok: false, reason: '目標尚未行動，無需再行動' };
    return { ok: false, reason: '目標不在歌唱範圍內' };
  }

  target.acted = false;
  if (!state.refreshedThisTurn) state.refreshedThisTurn = new Set<string>();
  state.refreshedThisTurn.add(target.uid);

  // 消耗 1 次合法 song 武器耐久（專武／S 階歸零保留破損不移除）
  const songOpts = legalWeaponOptions(state.data, singer, 'song');
  const chosen = songOpts.find((o) => o.equipped) ?? songOpts[0];
  let weaponId: string | undefined;
  if (chosen) {
    weaponId = chosen.item.itemId;
    consumeWeaponUse(state.data, singer, chosen.item);
  }

  const cls = state.data.classes.get(singer.classId);
  const expGained = state.data.chapter.isSkirmish && typeof state.data.chapter.skirmishRecommendedLevel === 'number'
    ? applySkirmishExpDecay(SONG_EXP_GAIN, singer.level, state.data.chapter.skirmishRecommendedLevel)
    : SONG_EXP_GAIN;
  const levelUps = gainExp(singer, expGained, state.rng, cls?.statCaps);
  return { ok: true, targetUid: target.uid, expGained, levelUps, weaponId };
}

/** W5-03：依回合數觸發單位 AI 相位切換（含 Ch.07 瓦爾哈特 Turn 5 轉 aggressive 保底）。 */
export function applyTurnPhaseAiSwitches(state: GameState): Unit[] {
  const switched: Unit[] = [];
  for (const u of state.units) {
    if (!u.alive) continue;
    if (typeof u.activateTurn === 'number' && state.turn >= u.activateTurn && u.activateAi && u.ai !== u.activateAi) {
      u.ai = u.activateAi;
      switched.push(u);
      continue;
    }
    if (state.data.chapter.id === 'chapter07' && state.turn >= 5 && u.charId === 'valhart' && u.ai === 'guard') {
      u.ai = 'aggressive';
      switched.push(u);
    }
  }
  return switched;
}

/** 啟動指定陣營階段：重設 acted 並結算該陣營回合開始異常狀態（player 走完整 startPlayerTurn）。 */
export function startFactionTurn(state: GameState, faction: TurnPhase, opts?: { skipMinerExecution?: boolean }): void {
  if (faction === 'player') {
    startPlayerTurn(state, opts);
    return;
  }
  state.phase = faction;
  applyTurnPhaseAiSwitches(state);
  for (const u of state.units) {
    if (u.faction !== faction || !u.alive) continue;
    u.acted = false;
    tickPoisonTurnStart(u);
    tickSelfBurnTurnStart(u);
  }
}

/**
 * 我方回合開始：phase='player'、我方 acted=false、我方地形回復。
 * 注意：turn 不在此 +1，由外部（敵方階段結束時）先 +1 再呼叫本函式，
 * 以便 applyReinforcements 以新 turn 檢查。
 */
export function startPlayerTurn(state: GameState, opts?: { skipMinerExecution?: boolean }): void {
  state.phase = 'player';
  if (state.refreshedThisTurn) state.refreshedThisTurn.clear();
  else state.refreshedThisTurn = new Set<string>();
  for (const u of state.units) {
    if (u.faction !== 'player' || !u.alive) continue;
    u.acted = false;
    const terrain = terrainAt(state.data, state.data.chapter, u.x, u.y);
    if (terrain.healPercent > 0 && !u.cannotHeal && !u.isStructure) {
      u.hp = Math.min(u.maxHp, u.hp + Math.floor((u.maxHp * terrain.healPercent) / 100));
    }
    // 焦土火焰地形：回合開始固定傷害（保底 1 HP，不因地形直接敗北）
    if ((terrain.damagePerTurn ?? 0) > 0) u.hp = Math.max(1, u.hp - (terrain.damagePerTurn ?? 0));
    tickPoisonTurnStart(u);
    tickSelfBurnTurnStart(u);
  }
  if (!opts?.skipMinerExecution) tickMinerCages(state);
  // Ch.04 Turn 8 總攻相位切換：瑪爾斯由 guard 轉為 aggressive
  if (state.data.chapter.id === 'chapter04' && state.turn >= 8) {
    const mars = state.units.find((u) => u.charId === 'mars' && u.alive && u.ai === 'guard');
    if (mars) mars.ai = 'aggressive';
  }
  applyTurnPhaseAiSwitches(state);
}

/** 敵方階段開始時結算敵軍中毒傷害與自燃扣血（皆保底 1 HP）。 */
export function startEnemyTurnStatuses(state: GameState): void {
  for (const u of state.units) {
    if (u.faction !== 'enemy' || !u.alive) continue;
    tickPoisonTurnStart(u);
    tickSelfBurnTurnStart(u);
  }
}

/** 陣營回合結束遞減該方所有存活單位之異常狀態剩餘回合、Boss 封印冷卻與三方仇恨。 */
export function endFactionTurnStatuses(state: GameState, faction: Faction): void {
  for (const u of state.units) {
    if (u.faction !== faction || !u.alive) continue;
    tickStatusesTurnEnd(u);
  }
  tickFactionHate(state, faction);
  // W4-02：第 stealthTurns 回合敵方階段結束後自動換班發現，解除潛行警戒
  const sc = state.data.chapter.stealthConfig;
  if (sc && faction === 'enemy' && !state.stealthAlerted && state.turn >= sc.stealthTurns) {
    triggerStealthAlert(state, 'turn_limit');
  }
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
      ...(su.alertAi ? { alertAi: su.alertAi } : {}),
      ...(typeof su.activateTurn === 'number' ? { activateTurn: su.activateTurn } : {}),
      ...(su.activateAi ? { activateAi: su.activateAi } : {}),
      ...(su.captiveGroup ? { captiveGroup: su.captiveGroup } : {}),
      ...(su.stealthDormant ? { stealthDormant: true } : {}),
      ...(su.isStructure ? { isStructure: true } : {}),
      ...(su.cannotCounter ? { cannotCounter: true } : {}),
      ...(su.immuneToCrit ? { immuneToCrit: true } : {}),
      ...(su.immuneToStatus ? { immuneToStatus: true } : {}),
      ...(su.cannotHeal || su.isStructure ? { cannotHeal: true } : {}),
      retreatHpPercent: [...data.chapter.enemies, ...data.chapter.events.flatMap((e) => e.units ?? [])].find((e) => e.characterId === su.charId && typeof e.retreatHpPercent === 'number')?.retreatHpPercent,
      ...(typeof su.selfBurnPercent === 'number' && su.selfBurnPercent > 0 ? { selfBurnPercent: su.selfBurnPercent } : {}),
      ...(su.nonLethalLock ? { nonLethalLock: true } : {}),
      ...(su.escapeBeforeRecruit ? { escapeBeforeRecruit: true } : {}),
      ...(su.retreatOnZero || [...data.chapter.enemies, ...data.chapter.events.flatMap((e) => e.units ?? [])].some((e) => e.characterId === su.charId && e.retreatOnZero) ? { retreatOnZero: true } : {}),
      acted: su.acted, alive: su.alive,
      ...(su.escaped ? { escaped: true } : {}),
      ...(su.statuses?.length ? { statuses: su.statuses.map((s) => ({ ...s })) } : {}),
      ...(typeof su.sealCooldown === 'number' && su.sealCooldown > 0 ? { sealCooldown: su.sealCooldown } : {}),
      growthRates: Object.fromEntries(Object.keys(su.stats).map((k) => {
        const isHostile = su.faction === 'enemy' || su.faction === 'enemy2';
        return [k, (def.growthRates[k] ?? 0) + (isHostile ? 0 : (cls?.growthBonuses?.[k as keyof Stats] ?? 0))];
      })),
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
  const hasIronGates = (data.chapter.ironGates?.length ?? 0) > 0;
  const stateData = hasIronGates
    ? { ...data, chapter: { ...data.chapter, map: { ...data.chapter.map, terrain: [...data.chapter.map.terrain] } } }
    : data;
  const gates: Record<string, GateState> = {};
  for (const g of data.chapter.ironGates ?? []) {
    const saved = suspend.gates?.[g.id];
    gates[g.id] = saved ? { ...saved } : { hp: g.hp, maxHp: g.hp, def: g.def, open: false };
    if (gates[g.id].open) setTerrainCharAt(stateData.chapter, g.x, g.y, g.openedTerrain ?? '.');
  }
  return {
    data: stateData, units, turn: suspend.turn, phase: suspend.phase,
    rng: new Rng(seed), reinforcementsDone: new Set(suspend.eventsDone),
    openedChests: new Set(suspend.openedChests ?? []),
    visitedVillages: new Set(suspend.visitedVillages ?? []),
    minerCages,
    gates,
    stealthAlerted: !!suspend.stealthAlerted,
    ...(typeof suspend.alertTurn === 'number' ? { alertTurn: suspend.alertTurn } : {}),
    factionHate: suspend.factionHate ? structuredClone(suspend.factionHate) : {},
    refreshedThisTurn: new Set(suspend.refreshedThisTurn ?? []),
    rivalTalkUnlocked: new Set(suspend.rivalTalkUnlocked ?? []),
  };
}
