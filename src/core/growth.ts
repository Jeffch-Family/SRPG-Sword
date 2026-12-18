import type { StatKey, Unit } from './types';
import type { Rng } from './rng';

export interface LevelUpResult { level: number; gains: Partial<Record<StatKey, number>> }
export const LEVEL_CAP = 20;
const STAT_KEYS: StatKey[] = ['hp', 'str', 'mag', 'skl', 'spd', 'lck', 'def', 'res'];

function rollLevelUp(unit: Unit, rng: Rng): LevelUpResult {
  unit.level += 1;
  const gains: Partial<Record<StatKey, number>> = {};
  for (const k of STAT_KEYS) {
    const rate = unit.growthRates[k] ?? 0;
    let gain = Math.floor(rate / 100);
    if (rng.roll100() < rate % 100) gain += 1;
    if (gain > 0) {
      gains[k] = gain;
      if (k === 'hp') { unit.maxHp += gain; unit.hp += gain; unit.stats.hp = unit.maxHp; }
      else unit.stats[k] += gain;
    }
  }
  return { level: unit.level, gains };
}

/** 加經驗，exp>=100 升級（可連升），上限 20（滿級 exp 歸零不再累積）。 */
export function gainExp(unit: Unit, amount: number, rng: Rng): LevelUpResult[] {
  const results: LevelUpResult[] = [];
  if (unit.level >= LEVEL_CAP) { unit.exp = 0; return results; }
  unit.exp += amount;
  while (unit.exp >= 100 && unit.level < LEVEL_CAP) {
    unit.exp -= 100;
    results.push(rollLevelUp(unit, rng));
  }
  if (unit.level >= LEVEL_CAP) unit.exp = 0;
  return results;
}

/** Debug 用：exp 歸零直接升一級（已滿級則不升、gains 為空）。 */
export function forceLevelUp(unit: Unit, rng: Rng): LevelUpResult {
  unit.exp = 0;
  if (unit.level >= LEVEL_CAP) return { level: unit.level, gains: {} };
  return rollLevelUp(unit, rng);
}
