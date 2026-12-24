import type { GameData, SkillDef, Unit, WeaponDef } from './types';
import { equippedWeapon, terrainAt } from './grid';
import { combatStatsForWeapon, type CombatResult } from './combat';
import { activationRate } from './skills';

export interface DerivedStats {
  physAtk: number; magAtk: number; atkSpeed: number;
  hit: number; avoid: number; crit: number; critAvoid: number; physDef: number; magDef: number; range: string;
}
/** 衍生戰鬥數值（與 combat calcSide 同公式：命中=武器+技*2+運/2+魅力，迴避=速*2+運+魅力/2+地形，攻速=速-max(0,重量-體格)，必殺=武器+技/2+魅力/2，必避=運+魅力/2）。 */
export function derivedStats(data: GameData, unit: Unit): DerivedStats {
  const w = equippedWeapon(data, unit);
  const terr = terrainAt(data, data.chapter, unit.x, unit.y);
  const s = combatStatsForWeapon(unit, w, terr); // SSOT：速查/詳細/試算/combat同一純函式
  return { physAtk: s.physAtk, magAtk: s.magAtk, atkSpeed: s.atkSpeed, hit: s.hit, avoid: s.avoid,
    crit: s.crit, critAvoid: s.critAvoid, physDef: s.physDef, magDef: s.magDef, range: s.range };
}

export const WEAPON_TYPE_NAMES: Record<string, string> = {
  sword: '劍', lance: '槍', axe: '斧', bow: '弓', fire: '炎魔法', thunder: '雷魔法',
  wind: '風魔法', dark: '暗魔法', light: '光魔法', staff: '杖', item: '道具', monster: '魔物兵器',
};
export const WEAPON_TYPE_ICONS: Record<string, string> = {
  sword: '🗡', lance: '🔱', axe: '🪓', bow: '🏹', fire: '🔥', thunder: '⚡', wind: '🌪',
  dark: '🌑', light: '✨', staff: '✚', item: '🧪', monster: '👁',
};
/** #22武器類型精細內嵌SVG圖示（離屏/SVG內嵌，禁僅public破圖）。 */
export function weaponTypeSvg(type: string): string {
  const paths: Record<string, string> = {
    sword: 'M4 20 L16 4 M13 3 L17 3 L17 7 M6 14 L10 18',
    lance: 'M12 2 L15 9 L12 12 L9 9 Z M12 12 L12 22',
    axe: 'M6 4 C14 2 18 7 16 13 C12 10 8 10 6 12 Z M8 10 L6 21',
    bow: 'M7 3 C16 8 16 16 7 21 M7 3 L7 21 M7 12 L19 12 M16 9 L19 12 L16 15',
    fire: 'M12 3 C15 8 18 10 16 16 C14 20 9 20 7 16 C6 12 9 9 10 6 C11 8 12 9 13 9 C12 7 12 5 12 3 Z',
    thunder: 'M13 2 L6 13 L11 13 L9 22 L18 10 L13 10 Z',
    wind: 'M4 9 C10 5 16 7 15 11 C14 14 10 13 10 11 M3 15 C9 12 17 13 18 17',
    dark: 'M15 4 A8 8 0 1 0 20 15 A6.5 6.5 0 0 1 15 4 Z',
    light: 'M12 2 L14 9 L21 12 L14 15 L12 22 L10 15 L3 12 L10 9 Z',
    staff: 'M12 3 L12 21 M7 8 L17 8 M9 5 C9 2 15 2 15 5',
    item: 'M9 3 L15 3 L15 8 L18 12 L18 21 L6 21 L6 12 L9 8 Z',
    monster: 'M3 12 C7 5 17 5 21 12 C17 19 7 19 3 12 Z M12 9 A3 3 0 1 0 12 15 A3 3 0 1 0 12 9 Z',
  };
  return `<svg class="wpn-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[type] ?? paths.sword}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
export const TRAIT_NAMES: Record<string, string> = {
  mounted: '騎兵', flying: '飛行', armored: '重甲', undead: '死靈', demon: '魔族', beast: '魔獸', dragon: '龍',
};
export const PROMOTION_STAGES = ['異界學生', '初級', '中級', '高級', '菁英'] as const;
export const PROMOTION_LEVELS = [1, 5, 12, 22, 32] as const;
/** #22-v2 轉職亮燈以實際等級為準（Lv.3必亮第1階Lv.1，不吃舊promotionStage誤值）。 */
export function promotionStageForLevel(level: number): number {
  let stage = 0;
  PROMOTION_LEVELS.forEach((lv, i) => { if (level >= lv) stage = i; });
  return stage;
}
/** #22-v2 DEBUG標記徽章（只認debugTags，不誤標天生飛行/魔物）。 */
export function debugTraitBadges(unit: Unit): string[] {
  const tags = unit.debugTags ?? [];
  const out: string[] = [];
  if (tags.includes('undead') || tags.includes('demon')) out.push('[魔物]');
  if (tags.includes('flying')) out.push('[飛行]');
  return out;
}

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

/** #22-v3 MV 唯一來源：速查卡與詳細頁都直接讀 unit.mov（禁寫死 5）。 */
export const unitMov = (unit: Pick<Unit, 'mov'>): number => unit.mov;
/** #22-v3 速查卡避讓：單位在地圖左半邊停右側、右半邊停左側。 */
export function quickCardSide(unitX: number, mapWidth: number): 'left' | 'right' {
  return unitX < mapWidth / 2 ? 'right' : 'left';
}
/** #22-v3 職業階級唯一來源：轉職軌亮哪格，各畫面職業欄就顯示哪格；title 是稱號、另行標示。 */
export function currentClassLabel(unit: Pick<Unit, 'level' | 'promotionLine'>, fallback = ''): string {
  const stage = promotionStageForLevel(unit.level);
  return unit.promotionLine?.[stage] ?? fallback;
}
export function unitClassAndTitle(unit: Pick<Unit, 'level' | 'promotionLine' | 'title'>, fallback = ''): string {
  const cls = currentClassLabel(unit, fallback);
  return unit.title && unit.title !== cls ? `${cls}・稱號「${unit.title}」` : cls;
}
/** #22-v3 道具/飾品專屬說明：禁套武器欄位（威力0/命中0/射程0-0）。 */
export function describeInventoryItem(def: WeaponDef, uses: number): string {
  if (def.type !== 'item') return '';
  if (def.id === 'guardian_charm' || def.passive === 'guardian_charm')
    return `${def.name}（飾品）：持有時受致命傷自動留 1 HP 並碎裂｜耐久 ${uses}/${def.uses}`;
  if ((def.healAmount ?? 0) > 0)
    return `${def.name}（消耗品）：回復 HP ${def.healAmount}｜耐久 ${uses}/${def.uses}`;
  return `${def.name}（道具）：持有型道具｜耐久 ${uses}/${def.uses}`;
}
