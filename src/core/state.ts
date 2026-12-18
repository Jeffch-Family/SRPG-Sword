import type { ChapterDef, DeployDef, Faction, GameData, Pos, Stats, Unit } from './types';
import { Rng } from './rng';
import { moveCostOf, terrainAt } from './grid';

export interface GameState {
  data: GameData;
  units: Unit[];
  turn: number;
  phase: 'player' | 'enemy';
  rng: Rng;
  reinforcementsDone: Set<number>; // 已觸發的 events 索引
}

export function makeUnit(
  data: GameData, uid: string, deploy: DeployDef, factionOverride?: Faction,
): Unit {
  const def = data.characters.get(deploy.characterId);
  if (!def) throw new Error(`makeUnit: unknown character ${deploy.characterId}`);
  const cls = data.classes.get(def.classId);
  const inventory = [...(deploy.inventory ?? def.inventory)];
  const weaponUses: Record<string, number> = {};
  for (const id of inventory) weaponUses[id] = data.weapons.get(id)?.uses ?? 0;
  const stats: Stats = {
    hp: def.baseStats.hp, str: def.baseStats.str, mag: def.baseStats.mag,
    skl: def.baseStats.skl, spd: def.baseStats.spd, lck: def.baseStats.lck,
    def: def.baseStats.def, res: def.baseStats.res,
  };
  return {
    uid, charId: def.id, name: def.name, title: def.title, classId: def.classId,
    faction: factionOverride ?? ((deploy.faction as Faction) ?? (def.faction as Faction)),
    level: deploy.level ?? def.level, exp: 0,
    stats, maxHp: def.baseStats.hp, hp: def.baseStats.hp,
    mov: def.baseStats.mov ?? cls?.baseMov ?? 5,
    x: deploy.x, y: deploy.y,
    inventory, weaponUses,
    skillIds: [...def.skillIds], colorTheme: def.colorTheme,
    isLord: !!def.isLord, isBoss: !!deploy.isBoss, ai: deploy.ai,
    acted: false, alive: true,
    growthRates: { ...def.growthRates }, portrait: def.portrait,
  };
}

/**
 * 依 chapter 部署。uid：全章（含增援）只出現一次的角色用 charId（如 kai），
 * 重複出現者編號（如 soldier_1, soldier_2）。
 */
export function createGame(data: GameData, seed?: number): GameState {
  const chapter = data.chapter;
  const counts = new Map<string, number>();
  const allDeploys: DeployDef[] = [
    ...chapter.playerDeploy, ...chapter.enemies,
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
  const units: Unit[] = [
    ...chapter.playerDeploy.map((d) => makeUnit(data, uidFor(d.characterId), d, 'player')),
    ...chapter.enemies.map((d) => makeUnit(data, uidFor(d.characterId), d, 'enemy')),
  ];
  return {
    data, units, turn: 1, phase: 'player',
    rng: new Rng(seed), reinforcementsDone: new Set<number>(),
  };
}

/** boss 死=勝；lord 死=敗（同時發生時敗北優先）。 */
export function checkVictory(state: GameState): 'victory' | 'defeat' | null {
  if (state.units.some((u) => u.isLord && !u.alive)) return 'defeat';
  const bosses = state.units.filter((u) => u.isBoss);
  if (bosses.length > 0 && bosses.every((u) => !u.alive)) return 'victory';
  if (state.data.chapter.victory?.type === 'rout'
      && !state.units.some((u) => u.faction === 'enemy' && u.alive)) return 'victory';
  return null;
}

/**
 * 觸發符合目前 turn 的增援事件（每個 event 只觸發一次），新單位加入 state.units。
 * 回傳 { units: 新單位, dialogueId?: 第一個觸發事件的 dialogueId }。
 */
export function applyReinforcements(state: GameState): { units: Unit[]; dialogueId?: string } {
  const added: Unit[] = [];
  let dialogueId: string | undefined;
  state.data.chapter.events.forEach((ev, idx) => {
    if (state.reinforcementsDone.has(idx)) return;
    if (ev.trigger !== 'turn_start' || ev.action !== 'reinforcement' || ev.turn !== state.turn) return;
    state.reinforcementsDone.add(idx);
    if (dialogueId === undefined) dialogueId = ev.dialogueId;
    for (const d of ev.units ?? []) {
      // uid 唯一化：與既有衝突時加後綴
      let uid = d.characterId;
      let n = 2;
      while (state.units.some((u) => u.uid === uid) || added.some((u) => u.uid === uid)) {
        uid = `${d.characterId}_${n++}`;
      }
      const unit = makeUnit(state.data, uid, d);
      state.units.push(unit);
      added.push(unit);
    }
  });
  return { units: added, dialogueId };
}

/**
 * 我方回合開始：phase='player'、我方 acted=false、我方地形回復。
 * 注意：turn 不在此 +1，由外部（敵方階段結束時）先 +1 再呼叫本函式，
 * 以便 applyReinforcements 以新 turn 檢查。
 */
export function startPlayerTurn(state: GameState): void {
  state.phase = 'player';
  for (const u of state.units) {
    if (u.faction !== 'player' || !u.alive) continue;
    u.acted = false;
    const terrain = terrainAt(state.data, state.data.chapter, u.x, u.y);
    if (terrain.healPercent > 0) {
      u.hp = Math.min(u.maxHp, u.hp + Math.floor((u.maxHp * terrain.healPercent) / 100));
    }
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
