import type { ChapterDef, GameData, Pos, Unit } from './types';
import { equippedWeapon, manhattan, movementRange, targetsInRange } from './grid';
import { forecast } from './combat';

export interface AiDecision { moveTo: Pos; path: Pos[]; targetUid?: string }

/**
 * 敵 AI 決策：
 * - guard：不移動，只打射程內目標。
 * - stationary：只有能移動到可攻擊格時才動，否則原地。
 * - aggressive（預設）：優先選能攻擊且可擊殺/預估傷害最高的格與目標；
 *   無法攻擊時朝最近玩家移動到最接近的格。
 * 評分：可擊殺 > 預估總傷害（damage*strikes）> 命中率 > 移動成本低。
 */
export function decideAi(
  data: GameData, chapter: ChapterDef, units: Unit[], unit: Unit,
): AiDecision {
  const stay: AiDecision = { moveTo: { x: unit.x, y: unit.y }, path: [{ x: unit.x, y: unit.y }] };
  const weapon = equippedWeapon(data, unit);
  const foes = units.filter((u) => u.alive && u.faction !== unit.faction);
  // healer AI（§6.3）：移動至杖射程治療傷兵，優先 Boss/具名＞HP比例最低；不治魔物；無傷員跟隨主力保持2格
  if (weapon?.type === 'staff' && unit.ai === 'healer') {
    const wounded = units.filter((u) => u.alive && u.faction === unit.faction && u.uid !== unit.uid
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
    const elite = units.filter((u) => u.alive && u.faction === unit.faction && u.uid !== unit.uid)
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

  let best: { score: number; decision: AiDecision } | null = null;
  const origX = unit.x, origY = unit.y;
  for (const tile of range.values()) {
    for (const target of targetsInRange(data, units, unit, tile)) {
      unit.x = tile.x; unit.y = tile.y;
      const f = forecast(data, chapter, unit, target);
      unit.x = origX; unit.y = origY;
      const total = f.attacker.damage * f.attacker.strikes;
      const kill = total >= target.hp ? 1 : 0;
      const score = kill * 100000 + total * 100 + f.attacker.hit - tile.cost;
      if (!best || score > best.score) {
        best = {
          score,
          decision: { moveTo: { x: tile.x, y: tile.y }, path: tile.path, targetUid: target.uid },
        };
      }
    }
  }
  if (best) return best.decision;
  if (unit.ai === 'guard' || unit.ai === 'stationary') return stay;

  // aggressive：朝最近玩家移動到最接近格（同距取成本低者）
  let bestTile: { dist: number; cost: number; tile: { x: number; y: number; path: Pos[] } } | null = null;
  for (const tile of range.values()) {
    const dist = Math.min(...foes.map((f) => manhattan(tile, f)));
    if (!bestTile || dist < bestTile.dist || (dist === bestTile.dist && tile.cost < bestTile.cost)) {
      bestTile = { dist, cost: tile.cost, tile };
    }
  }
  if (!bestTile) return stay;
  return { moveTo: { x: bestTile.tile.x, y: bestTile.tile.y }, path: bestTile.tile.path };
}
