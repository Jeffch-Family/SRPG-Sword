import type { AiTeam, ChapterDef, GameData, MinerCageStatus, Pos, Unit } from './types';
import { equippedWeapon, keyOf, manhattan, moveCostOf, movementRange, targetsInRange, terrainAt } from './grid';
import { forecast, isEffectiveAgainst } from './combat';
import { chestKeyOf } from './state';

export interface AiDecision {
  moveTo: Pos;
  path: Pos[];
  targetUid?: string;
  /** W4-01：AI 行動類型（attack / heal / wait）。 */
  action?: 'attack' | 'heal' | 'wait';
  /** W4-01：healer AI 治療目標 uid 與武器欄法杖索引。 */
  healTargetUid?: string;
  staffIndex?: number;
  /** cavalry_hit_run 攻擊後之 Canto 再移動撤退點與路徑。 */
  retreatTo?: Pos;
  retreatPath?: Pos[];
}

export interface AiContext {
  openedChests?: ReadonlySet<string>;
  minerCages?: Readonly<Record<string, MinerCageStatus>>;
  objectiveTiles?: readonly Pos[];
  /** ally_npc_escort 逃難型撤離目標格（如 Ch.06 俘虜／Ch.08 難民）。 */
  escapeTiles?: readonly Pos[];
  /** third_party_hate 額外仇恨加成（如遭第三方攻擊後對該陣營 +80，持續 3 回合）。 */
  hateBonus?: Partial<Record<AiTeam, number>>;
  /** W4-02：潛行警戒是否仍在生效中，及警戒線 Y 座標。 */
  stealthActive?: boolean;
  alertLineY?: number;
}

/** 宿敵避開難民格規則（LEVEL_DESIGN_CH02_14 §一）：黑羽司與霧島朔強制不攻擊友軍難民。 */
const AVOID_REFUGEE_CHAR_IDS = new Set(['tsukasa', 'saku']);

/** W5B-02：判斷攻擊者是否須避開該目標（黑羽司／霧島朔於全 AI 模式皆避開 ally／refugee）。 */
export function isRivalAvoidTarget(
  attacker: Pick<Unit, 'charId'>,
  target: Pick<Unit, 'faction' | 'team' | 'charId'>,
): boolean {
  return AVOID_REFUGEE_CHAR_IDS.has(attacker.charId) && (unitTeam(target) === 'ally' || target.charId === 'refugee');
}

/** 取得單位所屬戰場陣營（支援 team 覆寫，並將 ally_npc→ally、enemy2→third_party）。 */
export const unitTeam = (u: Pick<Unit, 'faction' | 'team'>): AiTeam => {
  if (u.team) return u.team;
  if (u.faction === 'ally_npc') return 'ally';
  if (u.faction === 'enemy2') return 'third_party';
  return u.faction;
};

/** 判斷兩陣營是否敵對（player 與 ally 同盟；enemy 與 third_party 彼此及對我方皆敵對）。 */
export function areFactionsHostile(a: AiTeam, b: AiTeam): boolean {
  if (a === b) return false;
  if ((a === 'player' && b === 'ally') || (a === 'ally' && b === 'player')) return false;
  return true;
}

/**
 * third_party_hate 三方混戰仇恨值計算（LEVEL_DESIGN_CH02_14 §一）：
 * - 基礎：對 player = 100，對敵對第三方（enemy / third_party）= 65，對 ally = 50
 * - 疊加 ctx.hateBonus[targetTeam]（本回合遭對方攻擊 +80 → 145 優先反打第三方）
 * - 黑羽司（tsukasa）／霧島朔（saku）對 ally（難民／友軍 NPC）回傳 0（強制避開）
 */
export function thirdPartyHateWeight(
  attacker: Pick<Unit, 'charId' | 'faction' | 'team'>,
  target: Pick<Unit, 'faction' | 'team' | 'charId'>,
  ctx?: AiContext,
): number {
  const atkTeam = unitTeam(attacker);
  const tgtTeam = unitTeam(target);
  if (!areFactionsHostile(atkTeam, tgtTeam)) return 0;
  if (isRivalAvoidTarget(attacker, target)) return 0;
  const base = tgtTeam === 'player' ? 100 : tgtTeam === 'ally' ? 50 : 65;
  return base + (ctx?.hateBonus?.[tgtTeam] ?? 0);
}

/**
 * 收集目前場上仍具效力的目標格（依優先級：明確指定目標格 / 尚待救援礦工牢籠 / 未開啟寶箱）。
 * 供 objective_hunter AI 鎖定推進；回傳空陣列時應安全降級為標準追擊 AI。
 */
export function collectObjectiveTargets(chapter: ChapterDef, ctx?: AiContext): Pos[] {
  const out: Pos[] = [];
  const seen = new Set<string>();
  const push = (p: Pos) => {
    const k = `${p.x},${p.y}`;
    if (!seen.has(k)) { seen.add(k); out.push({ x: p.x, y: p.y }); }
  };

  for (const p of ctx?.objectiveTiles ?? []) push(p);
  for (const p of chapter.objectiveTiles ?? []) push(p);

  const activeCages = [...(chapter.minerCages ?? [])]
    .filter((c) => (ctx?.minerCages?.[c.id] ?? 'trapped') === 'trapped')
    .sort((a, b) => a.executeTurn - b.executeTurn);
  for (const c of activeCages) push(c);

  for (const ch of chapter.chests ?? []) {
    if (!ctx?.openedChests?.has(chestKeyOf(ch))) push(ch);
  }
  return out;
}

/**
 * 計算 cavalry_hit_run 攻擊後的 Canto 撤退格：
 * 利用剩餘移動力退向地形防禦／迴避高、遠離敵方（尤遠離剋制特效武器）且靠近友軍陣線的格。
 */
export function decideCantoRetreat(
  data: GameData,
  chapter: ChapterDef,
  units: Unit[],
  unit: Unit,
  attackPos: Pos,
  remainingMov: number,
): { retreatTo: Pos; retreatPath: Pos[] } | null {
  if (remainingMov <= 0) return null;
  const foes = units.filter((u) => u.alive && areFactionsHostile(unitTeam(unit), unitTeam(u)));
  const allies = units.filter((u) => u.alive && u.uid !== unit.uid && !areFactionsHostile(unitTeam(unit), unitTeam(u)));
  const simUnit: Unit = { ...unit, x: attackPos.x, y: attackPos.y };
  const retreatRange = movementRange(data, chapter, units, simUnit, remainingMov);
  if (retreatRange.size <= 1) return null;

  let best: { score: number; x: number; y: number; path: Pos[] } | null = null;
  for (const tile of retreatRange.values()) {
    const minFoeDist = foes.length ? Math.min(...foes.map((f) => manhattan(tile, f))) : 10;
    // 額外懲罰落在敵方剋制特效武器（如弓對飛行、破甲對重甲）近距射程內
    let effectivePenalty = 0;
    for (const f of foes) {
      const fw = equippedWeapon(data, f);
      if (fw && isEffectiveAgainst(data, fw, unit) && manhattan(tile, f) <= f.mov + fw.range[1]) {
        effectivePenalty += 120;
      }
    }
    const terr = terrainAt(data, chapter, tile.x, tile.y);
    const terrainScore = terr.defBonus * 25 + terr.avoidBonus;
    const allyBonus = allies.length ? -Math.min(...allies.map((a) => manhattan(tile, a))) * 6 : 0;
    const score = minFoeDist * 80 + terrainScore + allyBonus - effectivePenalty;
    if (!best || score > best.score) {
      best = { score, x: tile.x, y: tile.y, path: tile.path };
    }
  }
  if (!best || (best.x === attackPos.x && best.y === attackPos.y)) return null;
  return { retreatTo: { x: best.x, y: best.y }, retreatPath: best.path };
}

/**
 * 計算由全圖各格抵達最近脫出格（escapeTiles）之真實可通行繞行距離（反向 Dijkstra）。
 * 不可通行地形視為阻斷，敵對單位佔格施加高額繞行懲罰（+6），使補給馬車遇阻自動繞道前往南側脫出區。
 */
function escapeDistanceMap(
  data: GameData, chapter: ChapterDef, units: Unit[], unit: Unit, escapes: readonly Pos[],
): Map<string, number> {
  const { width, height } = chapter.map;
  const hostileAt = new Set<string>();
  const myTeam = unitTeam(unit);
  for (const u of units) {
    if (u.alive && u.uid !== unit.uid && areFactionsHostile(myTeam, unitTeam(u))) {
      hostileAt.add(keyOf(u.x, u.y));
    }
  }
  const dist = new Map<string, number>();
  const queue: { x: number; y: number; d: number }[] = [];
  for (const e of escapes) {
    if (e.x < 0 || e.y < 0 || e.x >= width || e.y >= height) continue;
    const k = keyOf(e.x, e.y);
    if (!dist.has(k)) { dist.set(k, 0); queue.push({ x: e.x, y: e.y, d: 0 }); }
  }
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  while (queue.length) {
    let mi = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].d < queue[mi].d) mi = i;
    const cur = queue.splice(mi, 1)[0];
    if (dist.get(keyOf(cur.x, cur.y)) !== cur.d) continue;
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const step = moveCostOf(data, chapter, unit, nx, ny);
      if (step >= 99) continue;
      const penalty = hostileAt.has(keyOf(nx, ny)) ? 4 : 0;
      const nd = cur.d + 1 + penalty;
      const nk = keyOf(nx, ny);
      if (nd < (dist.get(nk) ?? Infinity)) {
        dist.set(nk, nd);
        queue.push({ x: nx, y: ny, d: nd });
      }
    }
  }
  return dist;
}

/**
 * 敵軍／友軍／第三方 AI 決策：
 * - guard：不移動，只打射程內目標。
 * - stationary：只有能移動到可攻擊格時才動，否則原地。
 * - healer：移動至杖射程治療傷兵，優先 Boss/具名＞HP比例最低；無傷員跟隨主力保持 2 格。
 * - objective_hunter（W1-06）：優先鎖定目標格／牢籠／寶箱推進，被阻擋才攻擊，無目標降級為 aggressive。
 * - cavalry_hit_run（W2-06）：攻擊後利用剩餘移動力退回安全／地形加成格（retreatTo/retreatPath）。
 * - ally_npc_escort（W2-06／W3-01）：有撤離格時以真實可通行繞行距離朝脫出點移動、遇阻繞道且不主動攻擊；否則朝最近我方靠攏護衛。
 * - third_party_hate（W2-06／W3-01）：依三方仇恨權重動態鎖定目標（帝國與魔王軍互打＋反擊挑釁方優先；黑羽司／霧島朔避開難民）。
 * - aggressive（預設）：優先可擊殺＞預估總傷害＞命中率＞移動成本低；無法攻擊時朝最近敵對目標推進。
 */
export function decideAi(
  data: GameData, chapter: ChapterDef, units: Unit[], unit: Unit, ctx?: AiContext,
): AiDecision {
  const stay: AiDecision = { moveTo: { x: unit.x, y: unit.y }, path: [{ x: unit.x, y: unit.y }] };
  const weapon = equippedWeapon(data, unit);
  const foes = units.filter((u) => u.alive && areFactionsHostile(unitTeam(unit), unitTeam(u)) && !isRivalAvoidTarget(unit, u));

  // W4-02 潛行警戒期間：位於警戒線內（y <= alertLineY - 1）或標記 stealthDormant 之敵軍待機
  if (ctx?.stealthActive && unit.faction === 'enemy') {
    const dormant = !!unit.stealthDormant || (typeof ctx.alertLineY === 'number' && unit.y <= ctx.alertLineY - 1);
    if (dormant) return { ...stay, action: 'wait' };
  }

  // W4-02 escape AI：通用俘虜獲釋後純移動朝脫出點撤離，不主動攻擊
  if (unit.ai === 'escape') {
    const escapes = ctx?.escapeTiles ?? chapter.escapeTiles ?? [];
    if (escapes.length === 0) return { ...stay, action: 'wait' };
    const range = movementRange(data, chapter, units, unit);
    const distMap = escapeDistanceMap(data, chapter, units, unit, escapes);
    let bestEsc: { score: number; tile: { x: number; y: number; path: Pos[] } } | null = null;
    for (const tile of range.values()) {
      const bfsDist = distMap.get(keyOf(tile.x, tile.y));
      const manhDist = Math.min(...escapes.map((e) => manhattan(tile, e)));
      const escDist = bfsDist ?? (manhDist + 50);
      const reachedBonus = escDist === 0 ? 10000 : 0;
      const score = reachedBonus - escDist * 100 - manhDist * 5 - tile.cost;
      if (!bestEsc || score > bestEsc.score) bestEsc = { score, tile };
    }
    return bestEsc
      ? { moveTo: { x: bestEsc.tile.x, y: bestEsc.tile.y }, path: bestEsc.tile.path, action: 'wait' }
      : { ...stay, action: 'wait' };
  }

  // ally_npc_escort AI（W2-06／W3-01／Q1）：僅符合章節 escortCharId（如 supply_cart）朝脫出點前進；非護送車（如 kotone）改朝最近我方靠攏且不自動脫出
  if (unit.ai === 'ally_npc_escort') {
    const range = movementRange(data, chapter, units, unit);
    const v = chapter.victory as { escortCharId?: string; anyOf?: Array<{ escortCharId?: string }> } | undefined;
    const escortCharId = v?.escortCharId ?? (Array.isArray(v?.anyOf) ? v.anyOf.find((c) => c.escortCharId)?.escortCharId : undefined);
    const isEscortEscaper = !escortCharId || unit.charId === escortCharId || unit.classId === escortCharId;
    const escapes = isEscortEscaper ? (ctx?.escapeTiles ?? chapter.escapeTiles ?? []) : [];
    if (escapes.length > 0) {
      const distMap = escapeDistanceMap(data, chapter, units, unit, escapes);
      let bestEsc: { score: number; tile: { x: number; y: number; path: Pos[] } } | null = null;
      for (const tile of range.values()) {
        const bfsDist = distMap.get(keyOf(tile.x, tile.y));
        const manhDist = Math.min(...escapes.map((e) => manhattan(tile, e)));
        const escDist = bfsDist ?? (manhDist + 50);
        const foeDist = foes.length ? Math.min(...foes.map((f) => manhattan(tile, f))) : 10;
        // 抵達脫出格給予壓倒性優先權
        const reachedBonus = escDist === 0 ? 10000 : 0;
        const score = reachedBonus - escDist * 100 - manhDist * 5 + Math.min(foeDist, 6) * 8 - tile.cost;
        if (!bestEsc || score > bestEsc.score) bestEsc = { score, tile };
      }
      return bestEsc
        ? { moveTo: { x: bestEsc.tile.x, y: bestEsc.tile.y }, path: bestEsc.tile.path }
        : stay;
    }
    // 護衛型：向最近我方（player）靠攏；若已在附近且有武器可順手反擊射程內敵軍
    const players = units.filter((u) => u.alive && u.faction === 'player' && u.uid !== unit.uid);
    if (players.length > 0) {
      let bestGuard: { dist: number; cost: number; tile: { x: number; y: number; path: Pos[] } } | null = null;
      for (const tile of range.values()) {
        const dist = Math.min(...players.map((p) => manhattan(tile, p)));
        if (!bestGuard || dist < bestGuard.dist || (dist === bestGuard.dist && tile.cost < bestGuard.cost)) {
          bestGuard = { dist, cost: tile.cost, tile };
        }
      }
      if (bestGuard) {
        let targetUid: string | undefined;
        if (weapon && weapon.type !== 'staff') {
          const hitList = foes.filter((f) => {
            const d = manhattan(bestGuard!.tile, f);
            return d >= weapon.range[0] && d <= weapon.range[1];
          });
          if (hitList.length > 0) targetUid = hitList[0].uid;
        }
        return {
          moveTo: { x: bestGuard.tile.x, y: bestGuard.tile.y },
          path: bestGuard.tile.path,
          ...(targetUid ? { targetUid } : {}),
        };
      }
    }
    return stay;
  }

  // healer AI（W4-01）：優先治療射程內 HP% 最低且 < 80% 友軍（不治魔物）；無傷患站主力後方 2 格安全位；法杖歸零安全待機
  if (unit.ai === 'healer') {
    const staffIdx = (unit.weapons ?? []).findIndex((item) => {
      if (item.uses <= 0) return false;
      const def = data.weapons.get(item.itemId);
      return def?.type === 'staff' && (def.healAmount ?? 0) > 0;
    });
    const staffInst = staffIdx >= 0 ? unit.weapons[staffIdx] : undefined;
    const staffDef = staffInst ? data.weapons.get(staffInst.itemId) : undefined;
    if (!staffDef) return { ...stay, action: 'wait' };

    const range = movementRange(data, chapter, units, unit);
    const wounded = units
      .filter((u) => u.alive && !areFactionsHostile(unitTeam(unit), unitTeam(u)) && u.uid !== unit.uid
        && u.hp < u.maxHp * 0.8
        && !u.cannotHeal && !u.isStructure
        && !(u.traits ?? []).some((t) => t === 'beast' || t === 'undead' || t === 'demon'))
      .sort((a, b) => Number(!!b.isBoss || !!b.isNamed) - Number(!!a.isBoss || !!a.isNamed)
        || (a.hp / a.maxHp) - (b.hp / b.maxHp)
        || manhattan(unit, a) - manhattan(unit, b));

    let bestHeal: { vip: number; hpPct: number; foeDist: number; cost: number; decision: AiDecision } | null = null;
    for (const target of wounded) {
      const vip = target.isBoss || target.isNamed ? 1 : 0;
      const hpPct = target.hp / target.maxHp;
      for (const tile of range.values()) {
        const d = manhattan(tile, target);
        if (d < staffDef.range[0] || d > staffDef.range[1]) continue;
        const foeDist = foes.length ? Math.min(...foes.map((f) => manhattan(tile, f))) : 99;
        const better = !bestHeal
          || vip > bestHeal.vip
          || (vip === bestHeal.vip && (
            hpPct < bestHeal.hpPct - 1e-9
            || (Math.abs(hpPct - bestHeal.hpPct) <= 1e-9 && (
              foeDist > bestHeal.foeDist
              || (foeDist === bestHeal.foeDist && tile.cost < bestHeal.cost)
            ))
          ));
        if (better) {
          bestHeal = {
            vip,
            hpPct,
            foeDist,
            cost: tile.cost,
            decision: {
              moveTo: { x: tile.x, y: tile.y },
              path: tile.path,
              action: 'heal',
              healTargetUid: target.uid,
              staffIndex: staffIdx,
              targetUid: target.uid,
            },
          };
        }
      }
    }
    if (bestHeal) return bestHeal.decision;

    const anchor = units
      .filter((u) => u.alive && !areFactionsHostile(unitTeam(unit), unitTeam(u)) && u.uid !== unit.uid && u.ai !== 'healer')
      .sort((a, b) => Number(!!b.isBoss || !!b.isNamed) - Number(!!a.isBoss || !!a.isNamed)
        || b.level - a.level
        || manhattan(unit, a) - manhattan(unit, b))[0];
    if (anchor) {
      let bestTile: { score: number; tile: { x: number; y: number; cost: number; path: Pos[] } } | null = null;
      for (const tile of range.values()) {
        const foeDist = foes.length ? Math.min(...foes.map((f) => manhattan(tile, f))) : 99;
        const distAnchor = manhattan(tile, anchor);
        const exactTwoBonus = distAnchor === 2 ? 200 : 0;
        const score = exactTwoBonus - Math.abs(distAnchor - 2) * 100 + Math.min(foeDist, 8) * 12 - tile.cost;
        if (!bestTile || score > bestTile.score) bestTile = { score, tile };
      }
      if (bestTile) {
        return { moveTo: { x: bestTile.tile.x, y: bestTile.tile.y }, path: bestTile.tile.path, action: 'wait' };
      }
    }
    return { ...stay, action: 'wait' };
  }
  if (!weapon || weapon.type === 'staff' || foes.length === 0) {
    if (weapon?.type === 'staff') {
      const t = targetsInRange(data, units, unit)[0];
      if (t) return { ...stay, targetUid: t.uid };
    }
    return stay;
  }

  const range = unit.ai === 'guard'
    ? new Map([[`${unit.x},${unit.y}`, { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] }]])
    : movementRange(data, chapter, units, unit);

  // objective_hunter AI（W1-06 / W5B-03：存在敵對護送目標如難民時優先追擊攔截，無目標才轉往建築／寶箱）
  if (unit.ai === 'objective_hunter') {
    const escortId = (chapter.victory as { escortCharId?: string } | undefined)?.escortCharId
      ?? (chapter.defeat as { escortCharId?: string } | undefined)?.escortCharId;
    const escortTargets = escortId
      ? foes.filter((f) => (f.charId === escortId || f.classId === escortId) && !f.isStructure)
      : [];
    if (escortTargets.length > 0) {
      let bestEscAtk: { score: number; decision: AiDecision } | null = null;
      const origX = unit.x, origY = unit.y;
      for (const tile of range.values()) {
        for (const target of targetsInRange(data, units, unit, tile)) {
          if (!escortTargets.some((e) => e.uid === target.uid)) continue;
          unit.x = tile.x; unit.y = tile.y;
          const f = forecast(data, chapter, unit, target);
          unit.x = origX; unit.y = origY;
          const total = f.attacker.damage * f.attacker.strikes;
          const kill = total >= target.hp ? 1 : 0;
          const score = kill * 100000 + total * 100 + f.attacker.hit - tile.cost;
          if (!bestEscAtk || score > bestEscAtk.score) {
            bestEscAtk = { score, decision: { moveTo: { x: tile.x, y: tile.y }, path: tile.path, targetUid: target.uid } };
          }
        }
      }
      if (bestEscAtk) return bestEscAtk.decision;
      const curDist = Math.min(...escortTargets.map((e) => manhattan(unit, e)));
      let bestEscTile: { dist: number; cost: number; tile: { x: number; y: number; path: Pos[] } } | null = null;
      for (const tile of range.values()) {
        const dist = Math.min(...escortTargets.map((e) => manhattan(tile, e)));
        if (!bestEscTile || dist < bestEscTile.dist || (dist === bestEscTile.dist && tile.cost < bestEscTile.cost)) {
          bestEscTile = { dist, cost: tile.cost, tile };
        }
      }
      if (bestEscTile && bestEscTile.dist < curDist) {
        return { moveTo: { x: bestEscTile.tile.x, y: bestEscTile.tile.y }, path: bestEscTile.tile.path };
      }
      let bestBlocked: { score: number; decision: AiDecision } | null = null;
      for (const tile of range.values()) {
        for (const target of targetsInRange(data, units, unit, tile)) {
          if (!areFactionsHostile(unitTeam(unit), unitTeam(target)) || isRivalAvoidTarget(unit, target)) continue;
          unit.x = tile.x; unit.y = tile.y;
          const f = forecast(data, chapter, unit, target);
          unit.x = origX; unit.y = origY;
          const total = f.attacker.damage * f.attacker.strikes;
          const kill = total >= target.hp ? 1 : 0;
          const score = kill * 100000 + total * 100 + f.attacker.hit - tile.cost;
          if (!bestBlocked || score > bestBlocked.score) {
            bestBlocked = { score, decision: { moveTo: { x: tile.x, y: tile.y }, path: tile.path, targetUid: target.uid } };
          }
        }
      }
      if (bestBlocked) return bestBlocked.decision;
      return bestEscTile
        ? { moveTo: { x: bestEscTile.tile.x, y: bestEscTile.tile.y }, path: bestEscTile.tile.path }
        : stay;
    }
    const objectives = collectObjectiveTargets(chapter, ctx);
    if (objectives.length > 0) {
      let bestObjAttack: { score: number; decision: AiDecision } | null = null;
      const origX = unit.x, origY = unit.y;
      for (const tile of range.values()) {
        for (const target of targetsInRange(data, units, unit, tile)) {
          if (!areFactionsHostile(unitTeam(unit), unitTeam(target))) continue;
          if (!target.isStructure || !objectives.some((o) => o.x === target.x && o.y === target.y)) continue;
          unit.x = tile.x; unit.y = tile.y;
          const f = forecast(data, chapter, unit, target);
          unit.x = origX; unit.y = origY;
          const total = f.attacker.damage * f.attacker.strikes;
          const kill = total >= target.hp ? 1 : 0;
          const score = kill * 100000 + total * 100 + f.attacker.hit - tile.cost;
          if (!bestObjAttack || score > bestObjAttack.score) {
            bestObjAttack = { score, decision: { moveTo: { x: tile.x, y: tile.y }, path: tile.path, targetUid: target.uid } };
          }
        }
      }
      if (bestObjAttack) return bestObjAttack.decision;
      const curDist = Math.min(...objectives.map((o) => manhattan(unit, o)));
      let bestObjTile: { dist: number; cost: number; tile: { x: number; y: number; path: Pos[] } } | null = null;
      for (const tile of range.values()) {
        const dist = Math.min(...objectives.map((o) => manhattan(tile, o)));
        if (!bestObjTile || dist < bestObjTile.dist || (dist === bestObjTile.dist && tile.cost < bestObjTile.cost)) {
          bestObjTile = { dist, cost: tile.cost, tile };
        }
      }
      if (bestObjTile && bestObjTile.dist < curDist) {
        return { moveTo: { x: bestObjTile.tile.x, y: bestObjTile.tile.y }, path: bestObjTile.tile.path };
      }
      let bestBlocked: { score: number; decision: AiDecision } | null = null;
      for (const tile of range.values()) {
        for (const target of targetsInRange(data, units, unit, tile)) {
          if (!areFactionsHostile(unitTeam(unit), unitTeam(target))) continue;
          unit.x = tile.x; unit.y = tile.y;
          const f = forecast(data, chapter, unit, target);
          unit.x = origX; unit.y = origY;
          const total = f.attacker.damage * f.attacker.strikes;
          const kill = total >= target.hp ? 1 : 0;
          const score = kill * 100000 + total * 100 + f.attacker.hit - tile.cost;
          if (!bestBlocked || score > bestBlocked.score) {
            bestBlocked = { score, decision: { moveTo: { x: tile.x, y: tile.y }, path: tile.path, targetUid: target.uid } };
          }
        }
      }
      if (bestBlocked) return bestBlocked.decision;
      return bestObjTile
        ? { moveTo: { x: bestObjTile.tile.x, y: bestObjTile.tile.y }, path: bestObjTile.tile.path }
        : stay;
    }
  }

  // 目標清單（third_party_hate 過濾避開難民並加權仇恨）
  const isThirdParty = unit.ai === 'third_party_hate';
  const validFoes = isThirdParty
    ? foes.filter((f) => thirdPartyHateWeight(unit, f, ctx) > 0)
    : foes;
  if (validFoes.length === 0) return stay;

  let best: { score: number; tileCost: number; decision: AiDecision } | null = null;
  const origX = unit.x, origY = unit.y;
  for (const tile of range.values()) {
    const candidates = validFoes.filter((f) => {
      const d = manhattan(tile, f);
      return d >= weapon.range[0] && d <= weapon.range[1];
    });
    for (const target of candidates) {
      unit.x = tile.x; unit.y = tile.y;
      const f = forecast(data, chapter, unit, target);
      unit.x = origX; unit.y = origY;
      const total = f.attacker.damage * f.attacker.strikes;
      const kill = total >= target.hp ? 1 : 0;
      const hateScore = isThirdParty
        ? thirdPartyHateWeight(unit, target, ctx) * 500
        : (ctx?.hateBonus?.[unitTeam(target)] ?? 0) * 500;
      const score = hateScore + kill * 100000 + total * 100 + f.attacker.hit - tile.cost;
      if (!best || score > best.score) {
        best = {
          score,
          tileCost: tile.cost,
          decision: { moveTo: { x: tile.x, y: tile.y }, path: tile.path, targetUid: target.uid },
        };
      }
    }
  }
  if (best) {
    if (unit.ai === 'cavalry_hit_run') {
      const rem = Math.max(0, unit.mov - best.tileCost);
      const retreat = decideCantoRetreat(data, chapter, units, unit, best.decision.moveTo, rem);
      if (retreat) {
        best.decision.retreatTo = retreat.retreatTo;
        best.decision.retreatPath = retreat.retreatPath;
      }
    }
    return best.decision;
  }
  if (unit.ai === 'guard' || unit.ai === 'stationary' || unit.ai === 'guard_bridge') return stay;

  // 追擊移動：third_party_hate 綜合仇恨權重與實際距離（使帝國與魔王軍在十字路實戰接近互打，同時威脅我方與馬車）；其餘朝最近敵人推進
  let chaseTargets = validFoes;
  if (isThirdParty) {
    let bestScore = -Infinity;
    let chosen: Unit | null = null;
    for (const f of validFoes) {
      const w = thirdPartyHateWeight(unit, f, ctx);
      const d = manhattan(unit, f);
      const s = w - d * 6;
      if (s > bestScore) { bestScore = s; chosen = f; }
    }
    if (chosen) chaseTargets = [chosen];
  }

  let bestTile: { dist: number; cost: number; tile: { x: number; y: number; path: Pos[] } } | null = null;
  for (const tile of range.values()) {
    const dist = Math.min(...chaseTargets.map((f) => manhattan(tile, f)));
    if (!bestTile || dist < bestTile.dist || (dist === bestTile.dist && tile.cost < bestTile.cost)) {
      bestTile = { dist, cost: tile.cost, tile };
    }
  }
  if (!bestTile) return stay;
  return { moveTo: { x: bestTile.tile.x, y: bestTile.tile.y }, path: bestTile.tile.path };
}
