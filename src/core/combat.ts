import type { ChapterDef, GameData, TerrainDef, Unit, WeaponDef } from './types';
import { equippedItem, equippedWeapon, manhattan, terrainAt, unitTraits } from './grid';
import { consumeWeaponUse, ensureBag, syncInventory } from './inventory';
import { rollSkill, unitSkills, activationRate } from './skills';
import { applyStatus, onUnitDamagedStatuses, isWeaponBlockedByStatus } from './status';
import { applySkirmishExpDecay } from './skirmish';
import { supportBonusFor, weaponKillStarBonus } from './starsSupport';
import type { Rng } from './rng';

let activeCombatUnits: Unit[] | undefined;
function withCombatUnits<T>(units: Unit[] | undefined, fn: () => T): T {
  const prev = activeCombatUnits;
  activeCombatUnits = units;
  try { return fn(); } finally { activeCombatUnits = prev; }
}

const clamp100 = (n: number): number => Math.max(0, Math.min(100, n));
/** 具名角色（我方／具名 Boss）一般必殺倍率唯一常數。 */
export const CRITICAL_DAMAGE_MULT = 3;
/** 雜兵暴擊倍率（避免經典模式遭無預警 ×3 RNG 滿血秒殺）。 */
export const GENERIC_CRITICAL_DAMAGE_MULT = 2;
/** 傷害技能與必殺同時觸發時之軟上限（取較高者 +0.5，上限 ×3.5，絕不相乘成 ×6）。 */
export const SKILL_CRIT_SYNERGY_CAP = 3.5;
/** crit_boost 類技能（如鷹眼狙擊）發動卻未暴擊時之保底增傷倍率，避免空播 Cut-in。 */
export const CRIT_BOOST_FLOOR_MULT = 1.25;

/** Q2 戰鬥經驗公式常數（Single Source of Truth：攻擊／反擊／治療共用）。 */
export const BASE_HIT_EXP = 14;
export const HIT_EXP_MIN = 2;
export const HIT_EXP_MAX = 22;
export const BASE_KILL_EXP = 45;
export const KILL_EXP_MIN = 5;
export const KILL_EXP_LEVEL_SCALE = 4;
export const BOSS_KILL_EXP_BONUS = 60;
export const MISS_EXP = 1;
export const HEAL_EXP = 15;

export function calcCombatExp(params: {
  actorLevel: number;
  targetLevel: number;
  targetIsBoss: boolean;
  killedOrRetreated: boolean;
  hitAny: boolean;
  skirmishRecommendedLevel?: number;
}): number {
  let raw: number;
  if (params.killedOrRetreated) {
    raw = Math.max(KILL_EXP_MIN, BASE_KILL_EXP + (params.targetLevel - params.actorLevel) * KILL_EXP_LEVEL_SCALE)
      + (params.targetIsBoss ? BOSS_KILL_EXP_BONUS : 0);
  } else if (params.hitAny) {
    raw = Math.max(HIT_EXP_MIN, Math.min(HIT_EXP_MAX, BASE_HIT_EXP + (params.targetLevel - params.actorLevel) * 2));
  } else {
    raw = MISS_EXP;
  }
  return typeof params.skirmishRecommendedLevel === 'number'
    ? applySkirmishExpDecay(raw, params.actorLevel, params.skirmishRecommendedLevel)
    : raw;
}

/** 傷害倍率結算：單獨取倍率；傷害技能(>1)與必殺同發時給軟上限加成（max+0.5，封頂×3.5），絕不相乘成×6。 */
export function strikeDamageMultiplier(
  skillMult: number | undefined,
  crit: boolean,
  critMult = CRITICAL_DAMAGE_MULT,
): number {
  const s = Math.max(1, skillMult ?? 1);
  if (!crit) return s;
  if (s > 1) return Math.min(SKILL_CRIT_SYNERGY_CAP, Math.max(s, critMult) + 0.5);
  return critMult;
}

/** 基礎命中（Single Source of Truth）：武器命中 + Skl×2 + floor(Lck/2) + floor(Cha/2) + 擊破星命中。 */
export function baseHitRate(weapon: WeaponDef | null, unit: Unit): number {
  if (!weapon || weapon.type === 'staff' || weapon.type === 'song' || weapon.type === 'item') return 0;
  return weapon.hit + unit.stats.skl * 2 + Math.floor(unit.stats.lck / 2) + Math.floor((unit.stats.cha ?? 0) / 2)
    + weaponKillStarBonus(unit.winPoints).hit;
}
/** 基礎必殺（同上 SSOT；對方必避在 calcSide 另扣；含擊破星必殺）。 */
export function baseCritRate(weapon: WeaponDef | null, unit: Unit): number {
  if (!weapon || weapon.type === 'staff' || weapon.type === 'song' || weapon.type === 'item') return 0;
  return weapon.crit + Math.floor(unit.stats.skl / 2) + Math.floor((unit.stats.cha ?? 0) / 2)
    + weaponKillStarBonus(unit.winPoints).crit;
}

/** #22-v10 攻速唯一純函式：速查卡/預測頂卡/切武器比較條/combat 全呼叫此函式，禁各算一份。 */
export function getEffectiveSpeed(unit: Unit, weapon: WeaponDef | null): number {
  if (!weapon) return unit.stats.spd;
  return unit.stats.spd - Math.max(0, weapon.weight - (unit.stats.con ?? 5));
}
export const attackSpeed = getEffectiveSpeed;

/** #24-A 命中判定唯一入口（2RN True Hit）：平均兩次 [0,100) 與顯示命中率比較。
 * 100% 必中（平均上限 99.5）、0% 必不中；80/90 顯示值實戰約 92.2%/98.1%（經典戰棋體感）。
 * 必殺/技能仍單擲，不套 2RN。 */
export function rollTrueHit(rng: Rng, hitRate: number): boolean {
  if (hitRate >= 100) return true;
  if (hitRate <= 0) return false;
  return (typeof rng.roll2RN === 'function' ? rng.roll2RN() : (rng.roll100() + rng.roll100()) / 2) < hitRate;
}

export interface CombatStats {
  physAtk: number; magAtk: number; attack: number; hit: number; avoid: number;
  crit: number; critAvoid: number; atkSpeed: number; physDef: number; magDef: number; range: string;
}
/** #22-Hotfix 唯一衍生數值純函式：速查卡/詳細頁/切武器試算/combat迴避必避全走此處。
 *  命中=武器命中+Skl*2+floor(Lck/2)+floor(Cha/2)（PR#5/#6 平衡定案）。 */
export function combatStatsForWeapon(
  unit: Unit, weapon: WeaponDef | null,
  terrain?: Pick<TerrainDef, 'avoidBonus' | 'defBonus' | 'resBonus'>,
): CombatStats {
  const might = weapon && weapon.type !== 'staff' && weapon.type !== 'song' && weapon.type !== 'item' ? weapon.might : 0;
  const physAtk = unit.stats.str + (weapon && !weapon.magic && weapon.damageType !== 'magic' ? might : 0);
  const magAtk = unit.stats.mag + (weapon && (weapon.magic || weapon.damageType === 'magic') ? might : 0);
  return {
    physAtk, magAtk,
    attack: weapon && (weapon.magic || weapon.damageType === 'magic') ? magAtk : physAtk,
    hit: baseHitRate(weapon, unit),
    avoid: getEffectiveSpeed(unit, weapon) * 2 + unit.stats.lck + Math.floor((unit.stats.cha ?? 0) / 2) + (terrain?.avoidBonus ?? 0),
    crit: baseCritRate(weapon, unit),
    critAvoid: unit.stats.lck + Math.floor((unit.stats.cha ?? 0) / 2),
    atkSpeed: getEffectiveSpeed(unit, weapon),
    physDef: unit.stats.def + (terrain?.defBonus ?? 0), magDef: unit.stats.res + (terrain?.resBonus ?? 0),
    range: weapon ? (weapon.range[0] === weapon.range[1] ? `${weapon.range[0]}` : `${weapon.range[0]}~${weapon.range[1]}`) : '—',
  };
}

/** 物理三剋 劍>斧>槍>劍。monster天然兵器不參與物理三剋。 */
export function triangleBonus(atkType: string, defType: string): { hit: number; dmg: number } {
  if (atkType === 'monster' || defType === 'monster') return { hit: 0, dmg: 0 };
  const beats: Record<string, string> = { sword: 'axe', axe: 'lance', lance: 'sword' };
  if (beats[atkType] === defType) return { hit: 15, dmg: 1 };
  if (beats[defType] === atkType) return { hit: -15, dmg: -1 };
  return { hit: 0, dmg: 0 };
}
/** 武器元素（#22五元素）：element欄位優先，否則type；monster吐息/射線標dark。 */
export function weaponElement(w: WeaponDef | null | undefined): string | null {
  if (!w) return null;
  if (w.element) return w.element;
  return ['fire','thunder','wind','dark','light'].includes(w.type) ? w.type : null;
}
const isReason = (e: string | null) => e === 'fire' || e === 'thunder' || e === 'wind';
/** 魔法三剋：光>暗>理(火/雷/風)>光。優勢命中+15傷害+2，劣勢-15/-2。 */
export function magicTriangleBonus(atk: WeaponDef | null | undefined, def: WeaponDef | null | undefined):
  { hit: number; dmg: number } {
  const a = weaponElement(atk), d = weaponElement(def);
  if (!a || !d) return { hit: 0, dmg: 0 };
  const beats = (a === 'light' && d === 'dark') || (a === 'dark' && isReason(d)) || (isReason(a) && d === 'light');
  const loses = (d === 'light' && a === 'dark') || (d === 'dark' && isReason(a)) || (isReason(d) && a === 'light');
  if (beats) return { hit: 15, dmg: 2 };
  if (loses) return { hit: -15, dmg: -2 };
  return { hit: 0, dmg: 0 };
}
/** 特效判定：effectiveAgainst ∩ 目標traits（光→undead/demon、弓→flying預設寫在武器資料）。 */
export function isEffectiveAgainst(data: GameData, weapon: WeaponDef, target: Unit): boolean {
  if (!weapon.effectiveAgainst?.length) return false;
  const traits = unitTraits(data, target);
  return weapon.effectiveAgainst.some((t) => traits.includes(t));
}
export const EFFECTIVE_MIGHT_MULT = 2; // #22 基礎威力x2（可與三剋疊加）

export interface ForecastMods {
  triangleHit: number; triangleDmg: number;
  targetTerrainName: string; targetTerrainAvoid: number; targetTerrainDef: number;
  ownTerrainName: string; ownTerrainAvoid: number; ownTerrainDef: number;
  effective: boolean;
  killStars: number; killStarHit: number; killStarCrit: number;
  supportAtk: number; supportDef: number; supportHit: number; supportAvoid: number; supportCrit: number;
  supportPartners: string[];
}
interface SideCalc { damage: number; hit: number; crit: number; as: number; mods: ForecastMods }

function calcSide(
  data: GameData, chapter: ChapterDef, atk: Unit, def: Unit,
  atkWeapon: WeaponDef, defWeapon: WeaponDef | null,
): SideCalc {
  const physTri = defWeapon ? triangleBonus(atkWeapon.type, defWeapon.type) : { hit: 0, dmg: 0 };
  const magTri = magicTriangleBonus(atkWeapon, defWeapon);
  const tri = { hit: physTri.hit + magTri.hit, dmg: physTri.dmg + magTri.dmg };
  const effective = isEffectiveAgainst(data, atkWeapon, def);
  const might = effective ? atkWeapon.might * EFFECTIVE_MIGHT_MULT : atkWeapon.might;
  const terrain = terrainAt(data, chapter, def.x, def.y); // 計算正確：受擊方地形
  const ownTerrain = terrainAt(data, chapter, atk.x, atk.y);
  const star = weaponKillStarBonus(atk.winPoints);
  const atkSup = supportBonusFor(data, atk, activeCombatUnits);
  const defSup = supportBonusFor(data, def, activeCombatUnits);
  const isMagicDmg = atkWeapon.damageType ? atkWeapon.damageType === 'magic' : !!atkWeapon.magic;
  const atkStat = isMagicDmg ? atk.stats.mag : atk.stats.str;
  const defStat = isMagicDmg ? def.stats.res : def.stats.def;
  const terrainDef = isMagicDmg ? (terrain.resBonus ?? 0) : terrain.defBonus;
  const damage = Math.max(0, atkStat + might + tri.dmg + atkSup.atk - defStat - terrainDef - defSup.def);
  const atkStats = combatStatsForWeapon(atk, atkWeapon, ownTerrain);
  const defStats = combatStatsForWeapon(def, defWeapon, terrain);
  const hit = clamp100(atkStats.hit + tri.hit - defStats.avoid + atkSup.hit - defSup.avoid);
  const crit = clamp100(atkStats.crit + atkSup.crit - defStats.critAvoid);
  return { damage, hit, crit, as: getEffectiveSpeed(atk, atkWeapon), mods: {
    triangleHit: tri.hit, triangleDmg: tri.dmg,
    targetTerrainName: terrain.name, targetTerrainAvoid: terrain.avoidBonus,
    targetTerrainDef: terrainDef, // 魔法看 resBonus、物理看 defBonus，與傷害結算同源
    ownTerrainName: ownTerrain.name, ownTerrainAvoid: ownTerrain.avoidBonus, ownTerrainDef: ownTerrain.defBonus, effective,
    killStars: star.stars, killStarHit: star.hit, killStarCrit: star.crit,
    supportAtk: atkSup.atk, supportDef: atkSup.def, supportHit: atkSup.hit, supportAvoid: atkSup.avoid, supportCrit: atkSup.crit,
    supportPartners: atkSup.partners.map((p) => p.partnerName),
  } };
}

export interface ForecastSide { damage: number; strikes: number; hit: number; crit: number; hpAfter: number; mods: ForecastMods | null }
export interface Forecast {
  attacker: ForecastSide;
  defender: ForecastSide | null; // null = 不能反擊
  /** 防守方被攻擊後 HP（全命中估算）；不能反擊時右側面板仍顯示扣血後 HP 看能否擊殺。 */
  defenderHpAfter: number;
  attackerAS: number; defenderAS: number;
}

/**
 * 戰前預測（DATA_SCHEMA 第8節）。地形防禦/迴避用防守方所在格；
 * hpAfter 為全命中、無必殺、無技能估算（含追擊 strikes）。
 * defender 為 null：射程外，或防守方武器為 staff/item/無武器。
 * 攻擊方無武器或持 staff 時 damage/hit/crit 為 0（治療不走預測）。
 */
export function forecast(
  data: GameData, chapter: ChapterDef, attacker: Unit, defender: Unit, units?: Unit[],
): Forecast {
  return withCombatUnits(units, () => {
    const atkW = equippedWeapon(data, attacker);
    const defW = equippedWeapon(data, defender);
    const attackerAS = getEffectiveSpeed(attacker, atkW);
    const defenderAS = getEffectiveSpeed(defender, defW);
    const dist = manhattan(attacker, defender);

    // ForecastSide.hpAfter 語意：該方「自身」在全命中估算下的剩餘 HP
    // （attacker.hpAfter = 攻擊方被反擊後的 HP；defender.hpAfter = 防守方被攻擊後的 HP），
    // 對應預測面板左右各顯示「目前 HP → 扣血後」。
    let atkDamage = 0, atkStrikes = 1, atkHit = 0, atkCrit = 0;
    let atkMods: ForecastMods | null = null;
    if (atkW && atkW.type !== 'staff') {
      const c = calcSide(data, chapter, attacker, defender, atkW, defW);
      atkDamage = c.damage; atkHit = c.hit; atkCrit = defender.immuneToCrit ? 0 : c.crit; atkMods = c.mods;
      atkStrikes = attackerAS - defenderAS >= 4 ? 2 : 1;
    }
    let defSide: ForecastSide | null = null;
    let defTotalDamage = 0;
    // 攻擊方第一擊傷害已足以擊殺目標時，目標在反擊前即陣亡，預測面板不得計入敵方反擊傷害
    const firstHitKills = !!atkW && atkW.type !== 'staff' && atkDamage >= defender.hp;
    if (!firstHitKills && defW && defW.type !== 'staff' && !defender.cannotCounter && dist >= defW.range[0] && dist <= defW.range[1]) {
      const c = calcSide(data, chapter, defender, attacker, defW, atkW);
      const strikes = defenderAS - attackerAS >= 4 ? 2 : 1;
      defTotalDamage = c.damage * strikes;
      defSide = {
        damage: c.damage, strikes, hit: c.hit, crit: c.crit, mods: c.mods,
        hpAfter: Math.max(0, defender.hp - atkDamage * atkStrikes),
      };
    }
    const atkSide: ForecastSide = {
      damage: atkDamage, strikes: atkStrikes, hit: atkHit, crit: atkCrit, mods: atkMods,
      hpAfter: Math.max(0, attacker.hp - defTotalDamage),
    };
    return { attacker: atkSide, defender: defSide, defenderHpAfter: Math.max(0, defender.hp - atkDamage * atkStrikes), attackerAS, defenderAS };
  });
}

export interface StrikeEvent {
  actorUid: string; targetUid: string;
  hit: boolean; crit: boolean; damage: number;
  skillId?: string; skillName?: string; cutIn?: boolean;
  /** 該擊結算前目標真實 HP（overkill 時 targetHpAfter 已 clamp 0，演出分段扣血須以此為起點，禁止反推）。 */
  targetHpBefore: number;
  targetHpAfter: number; actorHpAfter: number;
  /** 本次實際使用的裝備武器（治療杖同）；演出判定類型以此為準，非背包第一項。 */
  attackerWeaponId?: string; attackerWeaponType?: string;
  healed?: number;
  guardSkillId?: string; guardSkillName?: string;
  /** #22護身符發動：致命傷留1HP、消耗飾品、跳過遺言/哀傷/退場。 */
  charmTriggered?: boolean; effective?: boolean;
  /** W5-02：入隊前保護 NPC 遭致命傷時改判重傷脫逃（鎖 1 HP、離場不計陣亡）。 */
  escapedBeforeRecruit?: boolean;
  /** W5B-02：具名敵將 HP 歸零擊退撤退保護（鎖 1 HP、離場標記 retreated 不戰死）。 */
  retreatedOnZero?: boolean;
}
export interface CombatResult {
  events: StrikeEvent[]; expGained: number;
  defenderDied: boolean; attackerDied: boolean;
}

/** #22-v10 治療力唯一公式（依實際施放法杖）：杖基礎 + floor(魔力/2) + floor(魅力/4)。
 * 確認窗/實補/HUD 必須傳同一把杖；舊版 HUD 在結算後重讀 equippedWeapon，
 * 裝備欄位若已切回回復杖便印 16，與遠癒之杖實補 17/18 打架。 */
export function healAmountForWeapon(unit: Unit, weapon: WeaponDef | null): number {
  const base = weapon?.type === 'staff' ? (weapon.healAmount ?? 0) : 0;
  return base + Math.floor(unit.stats.mag / 2) + Math.floor((unit.stats.cha ?? 0) / 4);
}
export function healAmount(data: GameData, unit: Unit): number {
  return healAmountForWeapon(unit, equippedWeapon(data, unit));
}

/** #22-v11 治療派發快照：確認窗按下當下鎖定實際法杖/距離/治療力/tier，
 * HUD 與演出只讀此快照，絕不結算後重讀裝備欄（舊測試只驗 helper，未驗派發參數）。 */
export interface HealDispatch {
  staffId: string | null; staffName: string; distance: number;
  healPower: number; healTier: 'standard' | 'ranged';
}
export function healDispatchFor(healer: Unit, target: Unit, staff: WeaponDef | null): HealDispatch {
  const distance = manhattan(healer, target);
  return {
    staffId: staff?.id ?? null,
    staffName: staff?.name ?? '回復杖',
    distance,
    healPower: healAmountForWeapon(healer, staff),
    healTier: distance >= 2 || staff?.id === 'physic_staff' ? 'ranged' : 'standard',
  };
}

/**
 * 戰鬥結算：直接修改 unit.hp/alive 與裝備道具耐久。
 * 順序：攻擊 → 反擊 → 追擊（攻速差>=4 者）。
 * vantage（negate_counter）註明：本順序下反擊本就先於攻擊方追擊，
 * 故 vantage 不需改變順序，僅作為技能存在（不額外判定）。
 * 每擊判定 on_attack 技能（combo_split 如裂空連斬：該擊本身拆3段演出，結算只有一筆事件、
 * 絕不追加免費普攻——#20根因：舊extra_strike多推一筆完整傷害事件而演出又拆三段，變多砍一刀；
 * extra_strike 保留給真正追加一擊的未來技能，該追加擊不再觸發 extra_strike；
 * damage_multiplier / crit_boost / heal_on_hit）與 on_defend 技能
 * （guard 減傷；miracle 致命留 1HP，每場戰鬥一次）。
 * forceSkill=true 時攻擊/反擊/治療技能必發動（Debug 用；guard/miracle 仍正常擲骰）。
 * 命中 2RN True Hit（#24-A），必殺/技能單擲。武器耐久每擊 -1（未命中也扣）。
 * 經驗只算攻擊方：擊殺 30+max(0,等級差)*3（Boss +60）；
 * 未擊殺但有命中 clamp(10+等級差*2,2,15)；全未命中 1。staff 治療：回復 healAmount、經驗 15（不遞減）。
 */
export function resolveCombat(
  data: GameData, chapter: ChapterDef, attacker: Unit, defender: Unit,
  rng: Rng, opts?: { forceSkill?: boolean; playerInvincible?: boolean; units?: Unit[] },
): CombatResult {
  return withCombatUnits(opts?.units, () => {
    const events: StrikeEvent[] = [];
    const atkW = equippedWeapon(data, attacker);

    // staff 治療路徑（治療必殺 on_heal 判定，Debug force 必觸發；溢出回滿）
    if (atkW?.type === 'staff') {
      const skill = rollSkill(data, attacker, 'on_heal', rng, !!opts?.forceSkill);
      const mult = skill?.type === 'heal_multiplier' ? skill.value : 1;
      const amount = (defender.cannotHeal || defender.isStructure)
        ? 0
        : Math.min(Math.ceil(healAmount(data, attacker) * mult), defender.maxHp - defender.hp);
      const targetHpBefore = defender.hp;
      defender.hp += amount;
      const staffItem = equippedItem(data, attacker);
      if (staffItem) consumeWeaponUse(data, attacker, staffItem);
      const healExp = chapter.isSkirmish && typeof chapter.skirmishRecommendedLevel === 'number'
        ? applySkirmishExpDecay(HEAL_EXP, attacker.level, chapter.skirmishRecommendedLevel)
        : HEAL_EXP;
      events.push({
        actorUid: attacker.uid, targetUid: defender.uid, hit: true, crit: !!skill,
        damage: 0, healed: amount, targetHpBefore, targetHpAfter: defender.hp, actorHpAfter: attacker.hp,
        attackerWeaponId: atkW.id, attackerWeaponType: atkW.type,
        skillId: skill?.id, skillName: skill?.name, cutIn: skill?.cutIn,
      });
      return { events, expGained: healExp, defenderDied: false, attackerDied: false };
    }

    const miracleUsed = new Set<string>();
    let attackerHitAny = false;

    const doStrike = (actor: Unit, target: Unit, isExtra: boolean): void => {
      if (!actor.alive || !target.alive) return;
      const weapon = equippedWeapon(data, actor);
      if (!weapon || weapon.type === 'staff') return;
      const targetHpBefore = target.hp; // 該擊前真實 HP（extra_strike 遞迴各自記錄）
      const targetWeapon = equippedWeapon(data, target);
      const calc = calcSide(data, chapter, actor, target, weapon, targetWeapon);

      // 攻擊技能（每擊最多一個，依 skillIds 順序）
      let skill = rollSkill(data, actor, 'on_attack', rng, !!opts?.forceSkill); // 反擊同走主動必殺判定
      if (skill?.type === 'extra_strike' && isExtra) skill = null;
      let critRate = calc.crit;
      if (skill?.type === 'crit_boost') critRate = clamp100(critRate + skill.value);

      const hit = rollTrueHit(rng, calc.hit); // #24-A 2RN；DEBUG必殺100%只令技能必發，不改命中率
      const crit = !target.immuneToCrit && hit && rng.roll100() < critRate;
      let damage = 0;
      let guardSkillId: string | undefined;
      let guardSkillName: string | undefined;
      let charmTriggered = false;
      let escapedBeforeRecruit = false;
      let retreatedOnZero = false;
      let healed: number | undefined;

      if (hit) {
        const isGenericEnemy = (actor.faction === 'enemy' || actor.faction === 'enemy2') && !actor.isBoss && !actor.isNamed;
        const critMult = isGenericEnemy ? GENERIC_CRITICAL_DAMAGE_MULT : CRITICAL_DAMAGE_MULT;
        const skillMult = skill?.type === 'damage_multiplier'
          ? skill.value
          : (skill?.type === 'crit_boost' && !crit ? CRIT_BOOST_FLOOR_MULT : undefined);
        damage = Math.floor(calc.damage * strikeDamageMultiplier(skillMult, crit, critMult));
        // 防守技能：guard 減傷 / miracle 致命留 1
        for (const ds of unitSkills(data, target, 'on_defend')) {
          if (ds.id === 'miracle' || ds.type === 'miracle') {
            if (damage >= target.hp && target.hp > 1 && !miracleUsed.has(target.uid)
                && rng.roll100() < activationRate(ds, target)) {
              damage = target.hp - 1;
              miracleUsed.add(target.uid);
              guardSkillId = ds.id; guardSkillName = ds.name;
            }
          } else if (ds.type === 'guard') {
            if (rng.roll100() < activationRate(ds, target)) {
              damage = Math.floor(damage * ds.value);
              guardSkillId = ds.id; guardSkillName = ds.name;
            }
          }
          // negate_counter (vantage)：順序本已是反擊先於追擊，不需處理
        }
        // QA 測試鎖血不死模式（?qa=1）：我方最低鎖在 1 HP，不消耗護身符、不觸發 Game Over，戰鬥演出照常播放
        if (opts?.playerInvincible && target.faction === 'player' && damage >= target.hp && target.hp > 0) {
          damage = Math.max(0, target.hp - 1);
        } else if (typeof target.retreatHpPercent === 'number' && target.retreatHpPercent > 0 && damage >= target.hp && target.hp > 0) {
          // W3-03 三將／具名撤退 Boss 防卡關：單擊或追擊致 HP 歸 0 時強制鎖 HP=1，交戰後 checkBossRetreat 播撤退台詞並離場結算掉落
          damage = Math.max(0, target.hp - 1);
        } else if (target.retreatOnZero && damage >= target.hp && target.hp > 0) {
          // W5B-02：具名敵將 HP 歸零擊退撤退保護（鎖 1 HP、離場標記 retreated 不戰死）
          damage = Math.max(0, target.hp - 1);
          retreatedOnZero = true;
        } else if (target.nonLethalLock && damage >= target.hp && target.hp > 0) {
          // Q5 宿敵防誤殺保護：鎖定 HP=1 不死亡（待指定角色對話後以破印一擊／封刃一擊完成說得）
          damage = Math.max(0, target.hp - 1);
        } else if (target.escapeBeforeRecruit && target.faction === 'ally_npc' && damage >= target.hp && target.hp > 0) {
          // W5-02：入隊前防呆脫逃（如 Ch.07 綾香未入隊遭擊倒改判重傷脫逃，不陣亡不鎖主線帳本）
          damage = Math.max(0, target.hp - 1);
          escapedBeforeRecruit = true;
        } else if (damage >= target.hp && target.hp > 0) {
          // #22護身符（道具欄被動）：致命傷自動留1HP、碎裂消耗1個，跳過陣亡流程
          const { items } = ensureBag(data, target);
          const ci = items.findIndex((i) => i.itemId === 'guardian_charm' && i.uses > 0);
          if (ci >= 0) {
            items.splice(ci, 1); syncInventory(target);
            damage = Math.max(0, target.hp - 1);
            charmTriggered = true;
            guardSkillName = '護身符發動！';
          }
        }
        target.hp = Math.max(0, target.hp - damage);
        if (damage > 0) onUnitDamagedStatuses(target, damage);
        if (escapedBeforeRecruit) {
          target.hp = 1;
          target.alive = false;
          target.escaped = true;
          target.retreated = true;
        } else if (retreatedOnZero) {
          target.hp = 1;
          target.alive = false;
          target.retreated = true;
        } else if (target.hp <= 0) {
          target.alive = false;
          actor.winPoints = (actor.winPoints ?? 0) + 1; // #22 W.P.擊破+1
        } else if (weapon.inflictStatus && !target.immuneToStatus) {
          applyStatus(target, weapon.inflictStatus.id, {
            turns: weapon.inflictStatus.turns,
            sealScope: weapon.inflictStatus.sealScope,
          });
        }
        if (actor === attacker) attackerHitAny = true;
        if (skill?.type === 'heal_on_hit' && damage > 0) {
          healed = Math.min(Math.floor(damage * skill.value), actor.maxHp - actor.hp);
          actor.hp += healed;
        }
      }
      const usedItem = equippedItem(data, actor);
      if (usedItem) consumeWeaponUse(data, actor, usedItem);
      events.push({
        actorUid: actor.uid, targetUid: target.uid, hit, crit, damage,
        skillId: skill?.id, skillName: skill?.name ?? (opts?.forceSkill ? '必殺' : undefined), cutIn: skill?.cutIn ?? !!opts?.forceSkill,
        targetHpBefore, targetHpAfter: target.hp, actorHpAfter: actor.hp,
        attackerWeaponId: weapon.id, attackerWeaponType: weapon.type,
        healed, guardSkillId, guardSkillName, charmTriggered, effective: calc.mods.effective,
        ...(escapedBeforeRecruit ? { escapedBeforeRecruit: true } : {}),
        ...(retreatedOnZero ? { retreatedOnZero: true } : {}),
      });
      if (skill?.type === 'extra_strike' && !isExtra && target.alive && actor.alive) {
        const extra = Math.max(1, Math.floor(skill.value) || 1);
        for (let i = 0; i < extra; i++) doStrike(actor, target, true);
      }
    };

    const defW = equippedWeapon(data, defender);
    const dist = manhattan(attacker, defender);
    const canCounter = !!defW && defW.type !== 'staff' && !defender.cannotCounter && !isWeaponBlockedByStatus(defender, defW)
      && dist >= defW.range[0] && dist <= defW.range[1];
    const atkAS = getEffectiveSpeed(attacker, atkW);
    const defAS = getEffectiveSpeed(defender, defW);

    doStrike(attacker, defender, false);                       // 攻擊
    if (canCounter) doStrike(defender, attacker, false);       // 反擊
    if (atkAS - defAS >= 4) doStrike(attacker, defender, false); // 攻擊方追擊
    else if (canCounter && defAS - atkAS >= 4) doStrike(defender, attacker, false); // 防守方追擊

    const bossRetreatTriggered = defender.isBoss
      && typeof defender.retreatHpPercent === 'number'
      && defender.retreatHpPercent > 0
      && defender.hp <= Math.floor((Math.max(1, defender.maxHp) * defender.retreatHpPercent) / 100);
    const expGained = calcCombatExp({
      actorLevel: attacker.level,
      targetLevel: defender.level,
      targetIsBoss: defender.isBoss,
      killedOrRetreated: !defender.alive || bossRetreatTriggered,
      hitAny: attackerHitAny,
      skirmishRecommendedLevel: chapter.isSkirmish ? chapter.skirmishRecommendedLevel : undefined,
    });
    return {
      events, expGained,
      defenderDied: !defender.alive, attackerDied: !attacker.alive,
    };
  });
}
