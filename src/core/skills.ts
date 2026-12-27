import type { GameData, SkillDef, Unit } from './types';
import type { Rng } from './rng';
import { isSkillSealed } from './status';

/** 依 DATA_SCHEMA 第4節公式計算發動率 %（0-100）；正式版回歸 ×1.0（可選傳 rateMult 如休閒 ×1.25）。 */
export function activationRate(skill: SkillDef, unit: Unit, rateMult = 1): number {
  const a = skill.activation;
  let rate: number;
  switch (a.formula) {
    case 'skl': rate = unit.stats.skl; break;
    case 'skl_half': rate = Math.floor(unit.stats.skl / 2); break;
    case 'level': rate = unit.level; break;
    case 'lck': rate = unit.stats.lck; break;
    case 'fixed': rate = a.rate ?? 0; break;
    default: rate = 0;
  }
  rate += a.bonus ?? 0;
  return Math.max(0, Math.min(100, Math.floor(rate * rateMult)));
}

export function unitSkills(data: GameData, unit: Unit, trigger?: string): SkillDef[] {
  const out: SkillDef[] = [];
  for (const id of unit.skillIds) {
    const s = data.skills.get(id);
    if (s && (!trigger || s.trigger === trigger)) out.push(s);
  }
  return out;
}

/** 依 skillIds 順序判定，先中先發；force 時第一個符合 trigger 的技能必發動。 */
export function rollSkill(
  data: GameData, unit: Unit, trigger: string, rng: Rng, force = false,
): SkillDef | null {
  if (isSkillSealed(unit)) return null;
  for (const skill of unitSkills(data, unit, trigger)) {
    if (force) return skill;
    if (rng.roll100() < activationRate(skill, unit)) return skill;
  }
  return null;
}
