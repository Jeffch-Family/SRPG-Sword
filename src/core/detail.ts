import type { GameData, SkillDef, Unit } from './types';
import { equippedWeapon, terrainAt } from './grid';
import { attackSpeed, type CombatResult } from './combat';
import { activationRate } from './skills';

export interface DerivedStats {
  physAtk: number; magAtk: number; atkSpeed: number;
  hit: number; avoid: number; crit: number; critAvoid: number; physDef: number; magDef: number; range: string;
}
/** 衍生戰鬥數值（與 combat calcSide 同公式：命中=武器+技*2+運/2+魅力，迴避=速*2+運+魅力/2+地形，攻速=速-max(0,重量-體格)，必殺=武器+技/2+魅力/2，必避=運+魅力/2）。 */
export function derivedStats(data: GameData, unit: Unit): DerivedStats {
  const w = equippedWeapon(data, unit);
  const terr = terrainAt(data, data.chapter, unit.x, unit.y);
  const might = w && w.type !== 'staff' && w.type !== 'item' ? w.might : 0;
  return {
    physAtk: unit.stats.str + (w && !w.magic ? might : 0),
    magAtk: unit.stats.mag + (w?.magic ? might : 0),
    atkSpeed: attackSpeed(unit, w),
    hit: w && w.type !== 'staff' ? w.hit + unit.stats.skl * 2 + Math.floor(unit.stats.lck / 2) + (unit.stats.cha ?? 0) : 0,
    avoid: unit.stats.spd * 2 + unit.stats.lck + Math.floor((unit.stats.cha ?? 0) / 2) + terr.avoidBonus,
    crit: w && w.type !== 'staff' ? w.crit + Math.floor(unit.stats.skl / 2) + Math.floor((unit.stats.cha ?? 0) / 2) : 0,
    critAvoid: unit.stats.lck + Math.floor((unit.stats.cha ?? 0) / 2),
    physDef: unit.stats.def + terr.defBonus, magDef: unit.stats.res,
    range: w ? `${w.range[0]}-${w.range[1]}` : '—',
  };
}

export const WEAPON_TYPE_NAMES: Record<string, string> = {
  sword: '劍', lance: '槍', axe: '斧', bow: '弓', fire: '炎魔法', thunder: '雷魔法',
  wind: '風魔法', staff: '杖', item: '道具',
};
export const WEAPON_TYPE_ICONS: Record<string, string> = {
  sword: '🗡', lance: '🔱', axe: '🪓', bow: '🏹', fire: '🔥', thunder: '⚡', wind: '🌪', staff: '✚', item: '🧪',
};

/** 技能發動公式中文說明（含目前實際發動率，已含 ×1.5 調整）。 */
export function skillFormulaText(skill: SkillDef, unit: Unit): string {
  const a = skill.activation;
  const base = a.formula === 'skl' ? `技巧 ${unit.stats.skl}%`
    : a.formula === 'skl_half' ? `技巧/2 ${Math.floor(unit.stats.skl / 2)}%`
    : a.formula === 'lck' ? `幸運 ${unit.stats.lck}%`
    : a.formula === 'level' ? `等級 ${unit.level}%`
    : a.formula === 'fixed' ? `固定 ${a.rate ?? 100}%`
    : a.formula;
  const bonus = a.bonus ? ` +${a.bonus}` : '';
  const trigger = skill.trigger === 'on_attack' ? '攻擊/反擊時'
    : skill.trigger === 'on_defend' ? '受擊時'
    : skill.trigger === 'on_heal' ? '治療時' : skill.trigger;
  return `${trigger}發動率 ${base}${bonus}（現 ${activationRate(skill, unit)}%）`;
}

/**
 * 結算 EXP 對象：我方攻擊方優先；敵方回合我方反擊殺敵/命中亦必須給 EXP 並跑 EXP 條。
 * 攻擊方我方但已陣亡時不給（死者不領經驗）。
 */
export function expRecipientFor(attacker: Unit, defender: Unit, result: CombatResult):
  { unit: Unit; amount: number } | null {
  if (attacker.faction === 'player') {
    return attacker.alive ? { unit: attacker, amount: result.expGained } : null;
  }
  if (defender.faction === 'player' && defender.alive) {
    return {
      unit: defender,
      amount: result.attackerDied ? 30
        : result.events.some((e) => e.actorUid === defender.uid && e.hit) ? 10 : 1,
    };
  }
  return null;
}
