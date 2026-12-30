import type { ItemInstance, SealScope, StatusId, UnitStatus, WeaponDef } from './types';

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

/** Q5：Ch.12 黑羽 司狂暴自燃扣血強制鎖 HP=1（永不自焚而死）。 */
export function tickSelfBurnTurnStart(unit: StatusCarrier & { selfBurnPercent?: number }): number {
  if (!unit.alive || typeof unit.selfBurnPercent !== 'number' || unit.selfBurnPercent <= 0) return 0;
  const dmg = Math.max(1, Math.floor((Math.max(1, unit.maxHp) * unit.selfBurnPercent) / 100));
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

export const STATUS_META: Record<StatusId, { icon: string; label: string; color: string; desc: string }> = {
  poison: { icon: '☠', label: '中毒', color: '#16a34a', desc: '回合開始扣最大 HP 10%（3–10 點，Boss 上限 5，不致命）' },
  freeze: { icon: '❄', label: '凍結', color: '#38bdf8', desc: '無法移動與行動，受傷害時自動解除' },
  seal: { icon: '⛓', label: '封印', color: '#f59e0b', desc: '暫時封印主動技能或魔法攻擊' },
};

/** 產出異常狀態說明文字（供滑鼠懸停／點擊 Tooltip 顯示）。 */
export function statusTooltipText(unit: Pick<StatusCarrier, 'statuses'>): string {
  const list = (unit.statuses ?? []).filter((s) => s.turns > 0);
  if (list.length === 0) return '';
  return list.map((s) => {
    const m = STATUS_META[s.id];
    return `${m.icon} ${m.label}（剩餘 ${s.turns} 回合）：${m.desc}`;
  }).join('｜');
}

/** 判斷單位目前是否因 magic 封印而被禁止使用魔法武器。 */
export function isWeaponBlockedByStatus(
  unit: Pick<StatusCarrier, 'statuses'>,
  weapon: Pick<WeaponDef, 'magic' | 'damageType'> | null | undefined,
): boolean {
  if (!weapon) return false;
  const isMagic = weapon.damageType ? weapon.damageType === 'magic' : !!weapon.magic;
  return isMagic && isMagicSealed(unit);
}

/** 檢驗單位是否處於中毒或凍結狀態且攜帶耐久 > 0 之解毒藥（antidote）。 */
export function canUseAntidote(
  unit: Pick<StatusCarrier, 'alive' | 'statuses'>,
  inventory: ItemInstance[],
): boolean {
  if (!unit.alive) return false;
  const hasCurable = hasStatus(unit, 'poison') || hasStatus(unit, 'freeze');
  if (!hasCurable) return false;
  return inventory.some((i) => i.itemId === 'antidote' && i.uses > 0);
}

/** 使用解毒藥解除 poison / freeze 異常並消耗 1 次耐久（WEAPONS_SPEC.md L314）。 */
export function useAntidoteItem(
  unit: StatusCarrier,
  item: ItemInstance | null | undefined,
): { ok: true; removed: StatusId[] } | { ok: false; reason: string } {
  if (!unit.alive) return { ok: false, reason: '單位無法行動' };
  if (!item || item.itemId !== 'antidote' || item.uses <= 0) return { ok: false, reason: '沒有可用的解毒藥' };
  const removed = cleanseStatuses(unit, ['poison', 'freeze']);
  if (removed.length === 0) return { ok: false, reason: '目前沒有中毒或凍結狀態' };
  item.uses = Math.max(0, item.uses - 1);
  return { ok: true, removed };
}

/** 產出速查卡／詳情頁異常狀態徽章 HTML（無異常時回傳空字串）。 */
export function statusBadgesHtml(unit: Pick<StatusCarrier, 'statuses'>): string {
  const list = (unit.statuses ?? []).filter((s) => s.turns > 0);
  if (list.length === 0) return '';
  return `<div class="uc-status-row" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:2px">${list.map((s) => {
    const m = STATUS_META[s.id];
    return `<span class="status-badge status-${s.id}" title="${m.label}（剩餘 ${s.turns} 回合）：${m.desc}" style="display:inline-flex;align-items:center;gap:2px;padding:1px 5px;border-radius:4px;font-size:11px;font-weight:700;background:${m.color}33;border:1px solid ${m.color};color:#fff">${m.icon} ${m.label} ${s.turns}T</span>`;
  }).join('')}</div>`;
}
