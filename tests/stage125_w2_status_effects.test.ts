import { describe, it, expect } from 'vitest';
import {
  applyStatus,
  hasStatus,
  isFrozen,
  isSkillSealed,
  isMagicSealed,
  tickPoisonTurnStart,
  tickStatusesTurnEnd,
  onUnitDamagedStatuses,
  cleanseStatuses,
  type StatusCarrier,
} from '../src/core/status';

function mkUnit(over: Partial<StatusCarrier> = {}): StatusCarrier {
  return { hp: 40, maxHp: 40, alive: true, isBoss: false, ...over };
}

describe('stage125 Wave 2：異常狀態統一框架（毒／凍結／封印與 Boss 抗性，對齊 SKILLS_42 §6-2）', () => {
  it('毒（poison）依 maxHp 10% 扣血（下限 3、一般上限 10、Boss 上限 5），不可致命最低留 HP 1', () => {
    const lowHp = mkUnit({ hp: 20, maxHp: 20 });
    expect(applyStatus(lowHp, 'poison').applied).toBe(true);
    expect(tickPoisonTurnStart(lowHp)).toBe(3); // floor(20*0.1)=2 → 下限 3
    expect(lowHp.hp).toBe(17);

    const tank = mkUnit({ hp: 120, maxHp: 120 });
    applyStatus(tank, 'poison');
    expect(tickPoisonTurnStart(tank)).toBe(10); // 上限 10

    const boss = mkUnit({ hp: 80, maxHp: 80, isBoss: true });
    applyStatus(boss, 'poison');
    expect(tickPoisonTurnStart(boss)).toBe(5); // Boss 上限 5

    // 不可致命（最低保留 1 HP）
    const dying = mkUnit({ hp: 2, maxHp: 40 });
    applyStatus(dying, 'poison');
    expect(tickPoisonTurnStart(dying)).toBe(1);
    expect(dying.hp).toBe(1);
  });

  it('凍結（freeze）：一般單位凍結 1 回合、受傷立即解凍；Boss 完全免疫凍結', () => {
    const u = mkUnit();
    expect(applyStatus(u, 'freeze').applied).toBe(true);
    expect(isFrozen(u)).toBe(true);
    expect(onUnitDamagedStatuses(u, 0)).toBe(false);
    expect(isFrozen(u)).toBe(true);
    expect(onUnitDamagedStatuses(u, 5)).toBe(true);
    expect(isFrozen(u)).toBe(false);

    const boss = mkUnit({ isBoss: true });
    const res = applyStatus(boss, 'freeze');
    expect(res.applied).toBe(false);
    expect(isFrozen(boss)).toBe(false);
  });

  it('封印（seal）：區分 skill / magic / skill_and_magic，Boss 縮減為 1 回合且冷卻 2 回合內不可再封', () => {
    const mage = mkUnit();
    applyStatus(mage, 'seal', { sealScope: 'skill' });
    expect(isSkillSealed(mage)).toBe(true);
    expect(isMagicSealed(mage)).toBe(false);

    // 同狀態重複命中不累加回合、只刷新至較長回合並合併封鎖範圍
    applyStatus(mage, 'seal', { turns: 1, sealScope: 'magic' });
    expect(mage.statuses?.find((s) => s.id === 'seal')?.turns).toBe(2);
    expect(isSkillSealed(mage)).toBe(true);
    expect(isMagicSealed(mage)).toBe(true);

    // Boss 封印縮減為 1 回合 + 2 回合冷卻
    const boss = mkUnit({ isBoss: true });
    const first = applyStatus(boss, 'seal', { turns: 2, sealScope: 'skill_and_magic' });
    expect(first.applied).toBe(true);
    expect(boss.statuses?.find((s) => s.id === 'seal')?.turns).toBe(1);

    // 回合結束封印解除，但冷卻尚餘 1 回合不可再封
    expect(tickStatusesTurnEnd(boss)).toEqual(['seal']);
    expect(isSkillSealed(boss)).toBe(false);
    expect(applyStatus(boss, 'seal').applied).toBe(false);

    // 再過 1 回合冷卻歸零，可再次封印
    tickStatusesTurnEnd(boss);
    expect(applyStatus(boss, 'seal').applied).toBe(true);
  });

  it('cleanseStatuses 支援全體淨化（all）與指定解除（如解毒），且回合結束正確遞減移除', () => {
    const u = mkUnit();
    applyStatus(u, 'poison', { turns: 3 });
    applyStatus(u, 'seal', { turns: 2 });

    expect(cleanseStatuses(u, ['poison'])).toEqual(['poison']);
    expect(hasStatus(u, 'poison')).toBe(false);
    expect(hasStatus(u, 'seal')).toBe(true);

    applyStatus(u, 'freeze', { turns: 1 });
    expect(cleanseStatuses(u, 'all').sort()).toEqual(['freeze', 'seal']);
    expect(u.statuses).toEqual([]);
  });
});
