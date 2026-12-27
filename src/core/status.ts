import type { SealScope, StatusId, UnitStatus } from './types';

/**
 * 異常狀態統一框架（毒 poison／凍結 freeze／封印 seal），
 * 數值與 Boss 抗性規則完全對齊 docs/SKILLS_42.md §6-2。
 */
export interface StatusCarrier {
  hp: number;
  maxHp: number;
  alive: boolean;
  isBoss?: boolean;
  statuses?: UnitStatus[];
  sealCooldown?: number;
}

export const DEFAULT_STATUS_TURNS: Record<StatusId, number> = {
  poison: 3,
  freeze: 1,
  seal: 2,
};

export interface ApplyStatusOptions {
  turns?: number;
  sealScope?: SealScope;
}

export type ApplyStatusResult =
  | { applied: true; status: UnitStatus; refreshed: boolean }
  | { applied: false; reason: string };

const SEAL_SCOPE_RANK: Record<SealScope, number> = {
  skill: 1,
  magic: 1,
  skill_and_magic: 2,
};

function mergeSealScope(a: SealScope | undefined, b: SealScope | undefined): SealScope {
  if (!a) return b ?? 'skill';
  if (!b || a === b) return a;
  if (SEAL_SCOPE_RANK[a] >= 2 || SEAL_SCOPE_RANK[b] >= 2) return 'skill_and_magic';
  // skill + magic 同時命中 → 升級為 skill_and_magic
  return 'skill_and_magic';
}

/**
 * 套用異常狀態：
 * - Boss 完全免疫凍結（freeze）
 * - Boss 遭封印（seal）時縮減為 1 回合且進入 2 回合冷卻（冷卻內不可再封）
 * - 同狀態重複命中採「刷新至較長剩餘回合」（不疊加層數／不累加回合）
 */
export function applyStatus(
  target: StatusCarrier,
  id: StatusId,
  opts?: ApplyStatusOptions,
): ApplyStatusResult {
  if (!target.alive) return { applied: false, reason: '目標已無法行動' };
  const rawTurns = opts?.turns ?? DEFAULT_STATUS_TURNS[id];
  if (rawTurns <= 0) return { applied: false, reason: '無效回合數' };

  if (target.isBoss && id === 'freeze') {
    return { applied: false, reason: 'Boss 免疫凍結' };
  }
  let finalTurns = rawTurns;
  if (target.isBoss && id === 'seal') {
    if ((target.sealCooldown ?? 0) > 0) {
      return { applied: false, reason: 'Boss 封印冷卻中' };
    }
    finalTurns = Math.min(rawTurns, 1);
    target.sealCooldown = 2;
  }

  target.statuses ??= [];
  const existing = target.statuses.find((s) => s.id === id);
  if (existing) {
    existing.turns = Math.max(existing.turns, finalTurns);
    if (id === 'seal') existing.sealScope = mergeSealScope(existing.sealScope, opts?.sealScope);
    return { applied: true, status: existing, refreshed: true };
  }

  const created: UnitStatus = id === 'seal'
    ? { id, turns: finalTurns, sealScope: opts?.sealScope ?? 'skill' }
    : { id, turns: finalTurns };
  target.statuses.push(created);
  return { applied: true, status: created, refreshed: false };
}

export const hasStatus = (unit: Pick<StatusCarrier, 'statuses'>, id: StatusId): boolean =>
  (unit.statuses ?? []).some((s) => s.id === id && s.turns > 0);

export const isFrozen = (unit: Pick<StatusCarrier, 'statuses'>): boolean =>
  hasStatus(unit, 'freeze');

export function isSkillSealed(unit: Pick<StatusCarrier, 'statuses'>): boolean {
  const s = (unit.statuses ?? []).find((x) => x.id === 'seal' && x.turns > 0);
  if (!s) return false;
  return (s.sealScope ?? 'skill') === 'skill' || s.sealScope === 'skill_and_magic';
}

export function isMagicSealed(unit: Pick<StatusCarrier, 'statuses'>): boolean {
  const s = (unit.statuses ?? []).find((x) => x.id === 'seal' && x.turns > 0);
  if (!s) return false;
  return s.sealScope === 'magic' || s.sealScope === 'skill_and_magic';
}

/**
 * 中毒方回合開始結算毒傷（SKILLS_42 §6-2.3）：
 * 扣除最大 HP 10%（下限 3 點、上限 10 點；Boss 上限 5 點），不可致命（最低保留 HP 1）。
 */
export function tickPoisonTurnStart(unit: StatusCarrier): number {
  if (!unit.alive || !hasStatus(unit, 'poison')) return 0;
  const maxCap = unit.isBoss ? 5 : 10;
  const raw = Math.floor(unit.maxHp * 0.1);
  const dmg = Math.max(3, Math.min(maxCap, raw));
  const before = unit.hp;
  unit.hp = Math.max(1, unit.hp - dmg);
  return before - unit.hp;
}

/**
 * 受影響方回合結束遞減所有狀態剩餘回合與 Boss 封印冷卻，移除歸零狀態（SKILLS_42 §6-2.4）。
 */
export function tickStatusesTurnEnd(unit: StatusCarrier): StatusId[] {
  const expired: StatusId[] = [];
  if (unit.statuses?.length) {
    const keep: UnitStatus[] = [];
    for (const s of unit.statuses) {
      s.turns -= 1;
      if (s.turns > 0) keep.push(s);
      else expired.push(s.id);
    }
    unit.statuses = keep;
  }
  if ((unit.sealCooldown ?? 0) > 0) {
    unit.sealCooldown = Math.max(0, (unit.sealCooldown ?? 0) - 1);
  }
  return expired;
}

/** 受傷時解除凍結（freezeBreakOnDamage: true）；回傳是否解凍。 */
export function onUnitDamagedStatuses(unit: StatusCarrier, damage: number): boolean {
  if (damage <= 0 || !unit.statuses?.length) return false;
  const before = unit.statuses.length;
  unit.statuses = unit.statuses.filter((s) => s.id !== 'freeze');
  return unit.statuses.length < before;
}

/** 淨化／解毒解除異常狀態（白石蓮淨化、淨化杖、解毒藥共用）。 */
export function cleanseStatuses(unit: StatusCarrier, targets: 'all' | StatusId[] = 'all'): StatusId[] {
  if (!unit.statuses?.length) return [];
  const removed: StatusId[] = [];
  if (targets === 'all') {
    for (const s of unit.statuses) removed.push(s.id);
    unit.statuses = [];
    return removed;
  }
  const set = new Set<StatusId>(targets);
  const keep: UnitStatus[] = [];
  for (const s of unit.statuses) {
    if (set.has(s.id)) removed.push(s.id);
    else keep.push(s);
  }
  unit.statuses = keep;
  return removed;
}
