import type { StatKey, Unit, WeaponDef } from './types';
import type { Rng } from './rng';

export interface TierUnlockSpec {
  weaponTypes?: string[];
  skillIds?: string[];
}

export interface PromotionGain {
  tier: number;
  bonuses: Partial<Record<StatKey, number>>;
  wlvBonus: number;
  unlockedWeapons?: string[];
  unlockedSkills?: string[];
}
export interface LevelUpResult {
  level: number;
  gains: Partial<Record<StatKey, number>>;
  statsAfter?: Record<StatKey, number>;
  wlvGain?: number;
  wlvAfter?: number;
  promoted?: PromotionGain;
}
export const LEVEL_CAP = 40;
export const WLV_CAP = 20;
export const WLV_RANK_THRESHOLDS = { E: 1, D: 4, C: 6, B: 8, A: 14, S: 18 } as const;
export const AUTO_PROMOTION_LEVELS = [5, 12, 22, 32] as const;

/** 計算武器實際裝備所需 Wlv（重校 A=14 / S=18 門檻避免中盤溢破）。 */
export function effectiveReqWlv(def: Pick<WeaponDef, 'reqWlv' | 'rankReq'>): number {
  if (def.rankReq === 'S') return Math.max(def.reqWlv ?? 1, WLV_RANK_THRESHOLDS.S);
  if (def.rankReq === 'A') return Math.max(def.reqWlv ?? 1, WLV_RANK_THRESHOLDS.A);
  return def.reqWlv ?? 1;
}
const STAT_KEYS: StatKey[] = ['hp', 'str', 'mag', 'skl', 'spd', 'lck', 'def', 'res', 'cha', 'con'];

const MAGIC_CLASSES = new Set(['mage', 'cleric', 'dark_mage', 'singer', 'saint']);
const MAGIC_WEAPONS = new Set(['fire', 'thunder', 'wind', 'ice', 'light', 'dark', 'staff', 'song']);

/** 內建五階轉職武器／技能解鎖規則（對齊 docs/ROSTER_ID_MASTER.md 與 CLASSES_27.md）。 */
const BUILTIN_TIER_UNLOCKS: Record<string, Record<number, TierUnlockSpec>> = {
  mio: {
    12: { weaponTypes: ['staff', 'light'] },
  },
};

function isMagicUnit(unit: Unit): boolean {
  if (MAGIC_CLASSES.has(unit.classId)) return true;
  return (unit.weaponTypes ?? []).some((w) => MAGIC_WEAPONS.has(w));
}

/** 依 CLASSES_27 §一之三：Lv.5/12/22/32 達標自動晉階保底加成表。 */
export function promotionBonusesForLevel(level: number, unit: Unit): PromotionGain | null {
  const magic = isMagicUnit(unit);
  const atkKey: StatKey = magic ? 'mag' : 'str';
  if (level === 5) return { tier: 2, bonuses: { hp: 2, [atkKey]: 1 }, wlvBonus: 1 };
  if (level === 12) return { tier: 3, bonuses: { hp: 2, [atkKey]: 1, [magic ? 'res' : 'def']: 1 }, wlvBonus: 2 };
  if (level === 22) return { tier: 4, bonuses: { hp: 3, [atkKey]: 1, skl: 1, spd: 1 }, wlvBonus: 2 };
  if (level === 32) return { tier: 5, bonuses: { hp: 3, [atkKey]: 2, def: 1, res: 1 }, wlvBonus: 2 };
  return null;
}

/** 查詢單位在指定等級節點應解鎖的新武器類型與技能（合併內建規則與 CharacterDef.promotionUnlocks）。 */
export function promotionUnlocksForUnit(
  unit: Pick<Unit, 'charId'>,
  level: number,
  customUnlocks?: Record<number, TierUnlockSpec>,
): TierUnlockSpec {
  const built = BUILTIN_TIER_UNLOCKS[unit.charId]?.[level];
  const custom = customUnlocks?.[level];
  const weaponTypes = [...new Set([...(built?.weaponTypes ?? []), ...(custom?.weaponTypes ?? [])])];
  const skillIds = [...new Set([...(built?.skillIds ?? []), ...(custom?.skillIds ?? [])])];
  return {
    ...(weaponTypes.length ? { weaponTypes } : {}),
    ...(skillIds.length ? { skillIds } : {}),
  };
}

function applyTierUnlocks(unit: Unit, spec: TierUnlockSpec): { unlockedWeapons: string[]; unlockedSkills: string[] } {
  const unlockedWeapons: string[] = [];
  const unlockedSkills: string[] = [];
  unit.weaponTypes ??= [];
  unit.skillIds ??= [];
  for (const w of spec.weaponTypes ?? []) {
    if (!unit.weaponTypes.includes(w)) {
      unit.weaponTypes.push(w);
      unlockedWeapons.push(w);
    }
  }
  for (const s of spec.skillIds ?? []) {
    if (!unit.skillIds.includes(s)) {
      unit.skillIds.push(s);
      unlockedSkills.push(s);
    }
  }
  return { unlockedWeapons, unlockedSkills };
}

/** 依單位目前等級補齊所有已跨越之轉職節點解鎖項目（供讀檔／出擊還原／高階入隊同步）。 */
export function syncUnitPromotionUnlocks(
  unit: Unit,
  customUnlocks?: Record<number, TierUnlockSpec>,
): { unlockedWeapons: string[]; unlockedSkills: string[] } {
  const unlockedWeapons: string[] = [];
  const unlockedSkills: string[] = [];
  for (let i = 0; i < AUTO_PROMOTION_LEVELS.length; i++) {
    const lv = AUTO_PROMOTION_LEVELS[i];
    if (unit.level >= lv) {
      unit.promotionStage = Math.max(unit.promotionStage ?? 0, i + 1);
      const added = applyTierUnlocks(unit, promotionUnlocksForUnit(unit, lv, customUnlocks));
      unlockedWeapons.push(...added.unlockedWeapons);
      unlockedSkills.push(...added.unlockedSkills);
    }
  }
  return { unlockedWeapons, unlockedSkills };
}

/** 多段成長判定：>100% 必+1、餘數再擲可+2；>200% 類推（每滿100必+1）。 */
export function rollGrowthGain(rate: number, rng: Rng): number {
  let gain = Math.floor(rate / 100);
  if (rate % 100 > 0 && rng.roll100() < rate % 100) gain += 1;
  return gain;
}

function applyStatDelta(unit: Unit, k: StatKey, delta: number, statCaps?: Record<string, number>): number {
  if (delta <= 0) return 0;
  const cap = statCaps?.[k];
  const cur = k === 'hp' ? unit.maxHp : unit.stats[k];
  const actual = typeof cap === 'number' ? Math.max(0, Math.min(delta, cap - cur)) : delta;
  if (actual <= 0) return 0;
  if (k === 'hp') { unit.maxHp += actual; unit.hp += actual; unit.stats.hp = unit.maxHp; }
  else unit.stats[k] += actual;
  return actual;
}

/** 隨 5 階轉職節點放寬能力上限（T1-T3 用基礎上限；T4 Lv.22+ 一般+2/HP+4；T5 Lv.32+ 一般+4/HP+8）。 */
export function effectiveStatCaps(baseCaps?: Record<string, number>, level = 1): Record<string, number> | undefined {
  if (!baseCaps) return undefined;
  const bonus = level >= 32 ? 4 : level >= 22 ? 2 : 0;
  if (bonus === 0) return baseCaps;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(baseCaps)) {
    out[k] = v + (k === 'hp' ? bonus * 2 : bonus);
  }
  return out;
}

/** 依單位目前等級之有效上限（effectiveStatCaps）將所有能力值與 maxHp 夾限至上限內。 */
export function clampUnitStatsToCaps(unit: Unit, baseCaps?: Record<string, number>): StatKey[] {
  const caps = effectiveStatCaps(baseCaps, unit.level);
  if (!caps) return [];
  const clamped: StatKey[] = [];
  for (const k of STAT_KEYS) {
    const cap = caps[k];
    if (typeof cap !== 'number') continue;
    if (k === 'hp') {
      if (unit.maxHp > cap) {
        unit.maxHp = cap;
        unit.stats.hp = cap;
        unit.hp = Math.min(unit.hp, cap);
        clamped.push('hp');
      }
    } else if (unit.stats[k] > cap) {
      unit.stats[k] = cap;
      clamped.push(k);
    }
  }
  return clamped;
}

function rollLevelUp(
  unit: Unit,
  rng: Rng,
  statCaps?: Record<string, number>,
  customUnlocks?: Record<number, TierUnlockSpec>,
): LevelUpResult {
  unit.level += 1;
  const caps = effectiveStatCaps(statCaps, unit.level);
  const gains: Partial<Record<StatKey, number>> = {};
  for (const k of STAT_KEYS) {
    const rolled = rollGrowthGain(unit.growthRates[k] ?? 0, rng);
    const actual = applyStatDelta(unit, k, rolled, caps);
    if (actual > 0) gains[k] = actual;
  }
  // #22 Wlv獨立成長檢定（wlvGrowth%，多段判定同rollGrowthGain，受 WLV_CAP 夾限）
  const wlvBefore = unit.wlv ?? 1;
  const rolledWlv = rollGrowthGain(unit.wlvGrowth ?? 0, rng);
  let wlvGain = 0;
  if (rolledWlv > 0) {
    const nextWlv = Math.min(WLV_CAP, wlvBefore + rolledWlv);
    wlvGain = nextWlv - wlvBefore;
    unit.wlv = nextWlv;
  }

  // 五階自動轉職保底加成與武器／技能解鎖（Lv.5/12/22/32）
  const promo = promotionBonusesForLevel(unit.level, unit);
  let promoted: PromotionGain | undefined;
  if (promo) {
    const applied: Partial<Record<StatKey, number>> = {};
    for (const [k, v] of Object.entries(promo.bonuses) as [StatKey, number][]) {
      const actual = applyStatDelta(unit, k, v, caps);
      if (actual > 0) {
        applied[k] = actual;
        gains[k] = (gains[k] ?? 0) + actual;
      }
    }
    const curWlv = unit.wlv ?? 1;
    const nextWlv = Math.min(WLV_CAP, curWlv + promo.wlvBonus);
    const actualWlvBonus = nextWlv - curWlv;
    unit.wlv = nextWlv;
    wlvGain += actualWlvBonus;
    unit.promotionStage = Math.max(unit.promotionStage ?? 0, promo.tier - 1);
    const unlocks = applyTierUnlocks(unit, promotionUnlocksForUnit(unit, unit.level, customUnlocks ?? unit.promotionUnlocks));
    promoted = {
      tier: promo.tier,
      bonuses: applied,
      wlvBonus: promo.wlvBonus,
      ...(unlocks.unlockedWeapons.length ? { unlockedWeapons: unlocks.unlockedWeapons } : {}),
      ...(unlocks.unlockedSkills.length ? { unlockedSkills: unlocks.unlockedSkills } : {}),
    };
  }
  return { level: unit.level, gains, statsAfter: { ...unit.stats, hp: unit.maxHp }, wlvGain, wlvAfter: unit.wlv, promoted };
}

/** 加經驗，exp>=100 升級（可連升），上限 40（滿級 exp 歸零不再累積）。 */
export function gainExp(
  unit: Unit,
  amount: number,
  rng: Rng,
  statCaps?: Record<string, number>,
  customUnlocks?: Record<number, TierUnlockSpec>,
): LevelUpResult[] {
  const results: LevelUpResult[] = [];
  if (unit.level >= LEVEL_CAP) { unit.exp = 0; return results; }
  unit.exp += amount;
  while (unit.exp >= 100 && unit.level < LEVEL_CAP) {
    unit.exp -= 100;
    results.push(rollLevelUp(unit, rng, statCaps, customUnlocks));
  }
  if (unit.level >= LEVEL_CAP) unit.exp = 0;
  return results;
}

/** Debug 用：exp 歸零直接升一級（已滿級則不升、gains 為空）。 */
export function forceLevelUp(
  unit: Unit,
  rng: Rng,
  statCaps?: Record<string, number>,
  customUnlocks?: Record<number, TierUnlockSpec>,
): LevelUpResult {
  unit.exp = 0;
  if (unit.level >= LEVEL_CAP) return { level: unit.level, gains: {} };
  return rollLevelUp(unit, rng, statCaps, customUnlocks);
}
