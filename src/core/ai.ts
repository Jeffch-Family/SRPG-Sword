import type { AiTeam, ChapterDef, GameData, MinerCageStatus, Pos, Unit } from './types';
import { equippedWeapon, manhattan, movementRange, targetsInRange, terrainAt } from './grid';
import { forecast, isEffectiveAgainst } from './combat';
import { chestKeyOf } from './state';

export interface AiDecision {
  moveTo: Pos;
  path: Pos[];
  targetUid?: string;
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
}

/** 宿敵避開難民格規則（LEVEL_DESIGN_CH02_14 §一）：黑羽司與霧島朔強制不攻擊友軍難民。 */
const AVOID_REFUGEE_CHAR_IDS = new Set(['tsukasa', 'saku']);

/** 取得單位所屬戰場陣營（支援 team 覆寫為 ally 友軍 NPC 或 third_party 第三方勢力）。 */
export const unitTeam = (u: Pick<Unit, 'faction' | 'team'>): AiTeam => u.team ?? u.faction;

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
  target: Pick<Unit, 'faction' | 'team'>,
  ctx?: AiContext,
): number {
  const atkTeam = unitTeam(attacker);
  const tgtTeam = unitTeam(target);
  if (!areFactionsHostile(atkTeam, tgtTeam)) return 0;
  if (tgtTeam === 'ally' && AVOID_REFUGEE_CHAR_IDS.has(attacker.charId)) return 0;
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
 * 敵軍／友軍／第三方 AI 決策：
 * - guard：不移動，只打射程內目標。
 * - stationary：只有能移動到可攻擊格時才動，否則原地。
 * - healer：移動至杖射程治療傷兵，優先 Boss/具名＞HP比例最低；無傷員跟隨主力保持 2 格。
 * - objective_hunter（W1-06）：優先鎖定目標格／牢籠／寶箱推進，被阻擋才攻擊，無目標降級為 aggressive。
 * - cavalry_hit_run（W2-06）：攻擊後利用剩餘移動力退回安全／地形加成格（retreatTo/retreatPath）。
 * - ally_npc_escort（W2-06）：有撤離格時全力朝撤離點移動並避敵；否則朝最近我方靠攏護衛。
 * - third_party_hate（W2-06）：依三方仇恨權重動態鎖定目標（反擊挑釁方優先；黑羽司／霧島朔避開難民）。
 * - aggressive（預設）：優先可擊殺＞預估總傷害＞命中率＞移動成本低；無法攻擊時朝最近敵對目標推進。
 */
export function decideAi(
  data: GameData, chapter: ChapterDef, units: Unit[], unit: Unit, ctx?: AiContext,
): AiDecision {
  const stay: AiDecision = { moveTo: { x: unit.x, y: unit.y }, path: [{ x: unit.x, y: unit.y }] };
  const weapon = equippedWeapon(data, unit);
  const foes = units.filter((u) => u.alive && areFactionsHostile(unitTeam(unit), unitTeam(u)));

  // ally_npc_escort AI（W2-06）：逃難型朝撤離點全力撤退；護衛型向最近我方靠攏（被逼近可反擊）
  if (unit.ai === 'ally_npc_escort') {
    const range = movementRange(data, chapter, units, unit);
    const escapes = ctx?.escapeTiles ?? chapter.escapeTiles ?? [];
    if (escapes.length > 0) {
      let bestEsc: { score: number; tile: { x: number; y: number; path: Pos[] } } | null = null;
      for (const tile of range.values()) {
        const escDist = Math.min(...escapes.map((e) => manhattan(tile, e)));
        const foeDist = foes.length ? Math.min(...foes.map((f) => manhattan(tile, f))) : 10;
        const score = -escDist * 100 + Math.min(foeDist, 6) * 8 - tile.cost;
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

  // healer AI（§6.3）：移動至杖射程治療傷兵，優先 Boss/具名＞HP比例最低；不治魔物；無傷員跟隨主力保持2格
  if (weapon?.type === 'staff' && unit.ai === 'healer') {
    const wounded = units.filter((u) => u.alive && !areFactionsHostile(unitTeam(unit), unitTeam(u)) && u.uid !== unit.uid
      && u.hp < u.maxHp * 0.75 && !(u.traits ?? []).some((t) => t === 'beast' || t === 'undead' || t === 'demon'))
      .sort((a, b) => Number(!!b.isBoss || !!b.isNamed) - Number(!!a.isBoss || !!a.isNamed)
        || a.hp / a.maxHp - b.hp / b.maxHp || manhattan(unit, a) - manhattan(unit, b));
    const range = movementRange(data, chapter, units, unit);
    for (const target of wounded) {
      let bestTile: { score: number; tile: { x: number; y: number; cost: number; path: Pos[] } } | null = null;
      for (const tile of range.values()) {
        const d = manhattan(tile, target);
        if (d < weapon.range[0] || d > weapon.range[1]) continue;
        const foeDist = foes.length ? Math.min(...foes.map((f) => manhattan(tile, f))) : 99;
        const score = foeDist * 10 - tile.cost;
        if (!bestTile || score > bestTile.score) bestTile = { score, tile };
      }
      if (bestTile) return { moveTo: { x: bestTile.tile.x, y: bestTile.tile.y }, path: bestTile.tile.path, targetUid: target.uid };
    }
    const elite = units.filter((u) => u.alive && !areFactionsHostile(unitTeam(unit), unitTeam(u)) && u.uid !== unit.uid)
      .sort((a, b) => Number(!!b.isBoss || !!b.isNamed) - Number(!!a.isBoss || !!a.isNamed) || manhattan(unit, a) - manhattan(unit, b))[0];
    if (elite && manhattan(unit, elite) > 2) {
      let bestTile: { score: number; tile: { x: number; y: number; cost: number; path: Pos[] } } | null = null;
      for (const tile of range.values()) {
        const foeDist = foes.length ? Math.min(...foes.map((f) => manhattan(tile, f))) : 99;
        const score = -Math.abs(manhattan(tile, elite) - 2) * 100 + foeDist * 10 - tile.cost;
        if (!bestTile || score > bestTile.score) bestTile = { score, tile };
      }
      if (bestTile) return { moveTo: { x: bestTile.tile.x, y: bestTile.tile.y }, path: bestTile.tile.path };
    }
    return stay;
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

  // objective_hunter AI（W1-06）
  if (unit.ai === 'objective_hunter') {
    const objectives = collectObjectiveTargets(chapter, ctx);
    if (objectives.length > 0) {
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
      const origX = unit.x, origY = unit.y;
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
      const hateScore = isThirdParty ? thirdPartyHateWeight(unit, target, ctx) * 500 : 0;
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
  if (unit.ai === 'guard' || unit.ai === 'stationary') return stay;

  // 追擊移動：third_party_hate 依最高仇恨目標優先推進；其餘朝最近敵人推進
  const chaseTargets = isThirdParty
    ? (() => {
        const maxHate = Math.max(...validFoes.map((f) => thirdPartyHateWeight(unit, f, ctx)));
        return validFoes.filter((f) => thirdPartyHateWeight(unit, f, ctx) === maxHate);
      })()
    : validFoes;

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
