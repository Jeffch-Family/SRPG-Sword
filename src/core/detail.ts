import type { ChapterDef, ClassDef, GameData, ItemInstance, SkillDef, Unit, WeaponDef } from './types';
import { equippedItem, equippedWeapon, terrainAt } from './grid';
import { effectiveWeaponDef } from './forge';
import { calcCombatExp, combatStatsForWeapon, healAmountForWeapon, type CombatResult } from './combat';
import { WLV_CAP } from './growth';
import { canEquip, ensureBag } from './inventory';
import { activationRate } from './skills';
import { statusBadgesHtml } from './status';
import { guaranteedDropBadgesHtml } from './drops';
import { quickCardLevelLine } from './viewport';
import { supportCardHtml, weaponKillStarBonus } from './starsSupport';

export const GAME_TITLE = '異界流放戰記';
export const CHAPTER01_TITLE = '第一章　邊境要塞突圍';

export interface DerivedStats {
  physAtk: number; magAtk: number; atkSpeed: number;
  hit: number; avoid: number; crit: number; critAvoid: number; physDef: number; magDef: number; range: string;
}
/** 衍生戰鬥數值（與 combat calcSide 同公式：命中=武器+技*2+運/2+魅力/2，迴避=攻速*2+運+魅力/2+地形（#24-A 負重同步降迴避），攻速=速-max(0,重量-體格)，必殺=武器+技/2+魅力/2，必避=運+魅力/2）。 */
export function derivedStats(data: GameData, unit: Unit): DerivedStats {
  const w = equippedWeapon(data, unit);
  const terr = terrainAt(data, data.chapter, unit.x, unit.y);
  const s = combatStatsForWeapon(unit, w, terr); // SSOT：速查/詳細/試算/combat同一純函式
  return { physAtk: s.physAtk, magAtk: s.magAtk, atkSpeed: s.atkSpeed, hit: s.hit, avoid: s.avoid,
    crit: s.crit, critAvoid: s.critAvoid, physDef: s.physDef, magDef: s.magDef, range: s.range };
}

export const WEAPON_TYPE_NAMES: Record<string, string> = {
  sword: '劍', lance: '槍', axe: '斧', bow: '弓', whip: '鞭', hammer: '槌', fire: '炎魔法', thunder: '雷魔法',
  wind: '風魔法', dark: '暗魔法', light: '光魔法', staff: '杖', song: '歌', item: '道具', monster: '魔物兵器',
};
export const WEAPON_TYPE_SHORT_NAMES: Record<string, string> = {
  sword: '劍', lance: '槍', axe: '斧', bow: '弓', whip: '鞭', hammer: '槌', fire: '炎', thunder: '雷',
  wind: '風', dark: '暗', light: '光', staff: '杖', song: '歌', item: '道具', monster: '魔物',
};
export const WEAPON_TYPE_ICONS: Record<string, string> = {
  sword: '🗡', lance: '🔱', axe: '🪓', bow: '🏹', whip: '〰', hammer: '🔨', fire: '🔥', thunder: '⚡', wind: '🌪',
  dark: '🌑', light: '✨', staff: '✚', song: '♪', item: '🧪', monster: '👁',
};
/** #22武器類型精細內嵌SVG圖示（離屏/SVG內嵌，禁僅public破圖）。 */
export function weaponTypeSvg(type: string): string {
  const paths: Record<string, string> = {
    sword: 'M4 20 L16 4 M13 3 L17 3 L17 7 M6 14 L10 18',
    lance: 'M12 2 L15 9 L12 12 L9 9 Z M12 12 L12 22',
    axe: 'M6 4 C14 2 18 7 16 13 C12 10 8 10 6 12 Z M8 10 L6 21',
    bow: 'M7 3 C16 8 16 16 7 21 M7 3 L7 21 M7 12 L19 12 M16 9 L19 12 L16 15',
    whip: 'M4 20 L8 16 M8 16 C11 13 6 9 11 6 C15 4 19 8 15 12 C13 14 17 16 20 13',
    hammer: 'M4 20 L13 11 M11 5 L19 13 L15 17 L7 9 Z M14 4 L16 2 M20 10 L22 8',
    fire: 'M12 3 C15 8 18 10 16 16 C14 20 9 20 7 16 C6 12 9 9 10 6 C11 8 12 9 13 9 C12 7 12 5 12 3 Z',
    thunder: 'M13 2 L6 13 L11 13 L9 22 L18 10 L13 10 Z',
    wind: 'M4 9 C10 5 16 7 15 11 C14 14 10 13 10 11 M3 15 C9 12 17 13 18 17',
    dark: 'M15 4 A8 8 0 1 0 20 15 A6.5 6.5 0 0 1 15 4 Z',
    light: 'M12 2 L14 9 L21 12 L14 15 L12 22 L10 15 L3 12 L10 9 Z',
    staff: 'M12 3 L12 21 M7 8 L17 8 M9 5 C9 2 15 2 15 5',
    song: 'M9 17 A2.5 2 0 1 1 5 17 A2.5 2 0 1 1 9 17 M9 17 V6 L18 4 V15 M18 15 A2.5 2 0 1 1 14 15 A2.5 2 0 1 1 18 15 M19 8 C21 9.5 21 12.5 19 14',
    item: 'M9 3 L15 3 L15 8 L18 12 L18 21 L6 21 L6 12 L9 8 Z',
    monster: 'M3 12 C7 5 17 5 21 12 C17 19 7 19 3 12 Z M12 9 A3 3 0 1 0 12 15 A3 3 0 1 0 12 9 Z',
  };
  return `<svg class="wpn-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[type] ?? paths.sword}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
export const TRAIT_NAMES: Record<string, string> = {
  mounted: '騎兵', flying: '飛行', armored: '重甲', undead: '死靈', demon: '魔族', beast: '魔獸', dragon: '龍',
};
/** #22-v3追加：詳細頁下排全角色共用中文標籤（禁再出現英文縮寫）。 */
export const DETAIL_BADGE_LABELS = { job: '兵種', weapon: '武器', skill: '特技' } as const;

export type DetailProfessionFamily = 'sword' | 'bow' | 'cavalry' | 'magic' | 'healer' | 'heavy' | 'flying' | 'stealth';
export interface DetailJobBadge {
  movementLabel: '步兵' | '騎兵' | '飛行' | '重甲' | '潛行';
  family: DetailProfessionFamily;
  iconType: string;
  className: string;
  description: string;
}
type DetailUnitLike = Pick<Unit, 'charId' | 'classId' | 'weaponTypes' | 'traits' | 'promotionLine' | 'promotionRoute'> &
  Partial<Pick<Unit, 'name' | 'fullName' | 'faction'>>;

/** 兵種徽章：保留移動分類，圖示與微光色依職業系別區分，避免全員灰白步兵。 */
export function detailJobBadge(unit: DetailUnitLike, classDef?: Pick<ClassDef, 'movType' | 'traits'>): DetailJobBadge {
  const traits = new Set([...(unit.traits ?? []), ...(classDef?.traits ?? [])]);
  const weapons = unit.weaponTypes ?? [];
  const movementLabel = traits.has('flying') || classDef?.movType === 'flying' ? '飛行'
    : classDef?.movType === 'stealth' ? '潛行'
    : traits.has('mounted') || classDef?.movType === 'mounted' ? '騎兵'
    : traits.has('armored') || classDef?.movType === 'armored' ? '重甲' : '步兵';
  const route = unit.promotionRoute ?? '';
  let family: DetailProfessionFamily;
  let iconType: string;
  if (movementLabel === '飛行' || route === 'flying') { family = 'flying'; iconType = 'flying'; }
  else if (movementLabel === '潛行' || route === 'scout' || route === 'scout_native') { family = 'stealth'; iconType = 'stealth'; }
  else if (movementLabel === '重甲' || route === 'heavy' || weapons.includes('axe')) { family = 'heavy'; iconType = 'heavy'; }
  else if (route === 'healer_native' || route === 'mio' || unit.classId === 'cleric' || weapons.includes('staff')) { family = 'healer'; iconType = 'staff'; }
  else if (route.startsWith('magic') || unit.classId === 'mage' || weapons.some((w) => ['fire', 'thunder', 'wind', 'dark', 'light'].includes(w))) {
    family = 'magic'; iconType = weapons.find((w) => ['fire', 'thunder', 'wind', 'dark', 'light'].includes(w)) ?? 'light';
  }
  else if (movementLabel === '騎兵' || route.startsWith('cavalry') || weapons.includes('lance')) { family = 'cavalry'; iconType = 'lance'; }
  else if (route === 'bow' || unit.classId === 'archer' || weapons.includes('bow')) { family = 'bow'; iconType = 'bow'; }
  else { family = 'sword'; iconType = 'sword'; }
  const familyName: Record<DetailProfessionFamily, string> = {
    sword: '劍系', bow: '弓系', cavalry: '槍騎系', magic: '魔導系', healer: '治癒系', heavy: '重甲系', flying: '飛行系', stealth: '潛行系',
  };
  return {
    movementLabel, family, iconType, className: `ud-job-${family}`,
    description: `${movementLabel}・${familyName[family]}`,
  };
}
/** 兵種徽章專用內嵌 SVG（劍/弓/槍沿用武器圖示；重甲盾、飛行翼另繪）。 */
export function detailJobSvg(badge: Pick<DetailJobBadge, 'family' | 'iconType'>): string {
  if (badge.family === 'heavy')
    return '<svg class="wpn-svg ud-job-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 L19 5 V11 C19 16 16 19 12 21 C8 19 5 16 5 11 V5 Z M12 7 V17 M8.5 10 H15.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  if (badge.family === 'flying')
    return '<svg class="wpn-svg ud-job-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15 C7 7 14 3 21 3 C20 10 16 15 9 17 L3 19 L6 15 Z M7 15 C10 11 14 8 18 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  if (badge.family === 'stealth')
    return '<svg class="wpn-svg ud-job-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 C8 6 6 10 6 14 L12 12 L18 14 C18 10 16 6 12 3 Z M5 19 L14 14 M15 13 L19 11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  return weaponTypeSvg(badge.iconType).replace('class="wpn-svg"', 'class="wpn-svg ud-job-svg"');
}

/**
 * #22-v3追加：全職業 5 階轉職表（唯一來源）。
 * 新角色在 characters.json 設定 promotionRoute 即可共用；學生/大陸民變體分開，避免大陸民顯示異界學生。
 */
export const PROMOTION_ROUTES = {
  souma: ['異界學生', '反抗劍士', '異鄉劍長', '解放將軍', '創國劍王'],
  mio: ['異界學生', '祈願薙士', '戰地巫女', '黎明女武神', '蒼穹聖女'],
  bow: ['異界學生', '弓手', '狙擊手', '弓箭達人', '蒼穹神射手'],
  bow_native: ['見習弓手', '弓手', '狙擊手', '弓箭達人', '蒼穹神射手'],
  sword: ['異界學生', '劍士', '決鬥士', '劍豪', '劍聖'],
  sword_native: ['見習劍士', '劍士', '決鬥士', '劍豪', '劍聖'],
  cavalry_student: ['異界學生', '輕騎兵', '騎士', '聖騎士', '皇家統領'],
  cavalry_native: ['見習騎士', '輕騎兵', '騎士', '聖騎士', '皇家統領'],
  barton: ['見習騎士', '輕騎兵', '退役騎士', '聖騎士', '曉之鐵騎統領'],
  heavy: ['異界學生', '戰士', '鐵衛士', '鐵壁將軍', '鋼鐵霸鎧'],
  heavy_native: ['見習戰士', '戰士', '鐵衛士', '鐵壁將軍', '鋼鐵霸鎧'],
  spear: ['異界學生', '槍兵', '重槍兵', '鐵衛士', '鋼鐵霸鎧'],
  spear_native: ['帝國槍兵', '帝國重槍兵', '鐵衛士', '鐵壁將軍', '鋼鐵霸鎧'],
  scout: ['異界學生', '盜賊', '密探', '暗影客', '暗影遊俠'],
  scout_native: ['見習斥候', '盜賊', '密探', '暗影客', '暗影遊俠'],
  flying: ['異界學生', '馭風見習', '天馬騎士', '銀翼騎士', '龍騎士'],
  flying_native: ['馭風見習', '天馬騎士', '銀翼騎士', '龍騎士', '蒼穹龍騎士'],
  magic_student: ['異界學生', '魔導士', '賢者', '魔導將', '大賢者'],
  magic_native: ['見習法師', '魔導士', '賢者', '魔導將', '大賢者'], // #22-v9 泛用敵魔導去專屬化
  magic_lise: ['見習法師', '魔導士', '炎紋賢者', '魔導將', '大賢者'], // 莉瑟專屬
  healer_student: ['異界學生', '巡禮修女', '祭司', '主教', '大聖司'],
  singer: ['異界學生', '戰場歌姬', '聖歌巫女', '黎明歌后', '蒼穹聖歌姬'],
  healer_native: ['見習修女', '巡禮修女', '祭司', '主教', '聖光修女長'],
  ren: ['異界學生', '見習司祭', '祭司', '主教', '淨光大聖司'],
  silas: ['見習弓手', '弓手', '狙擊手', '弓箭達人', '林影神射手'],
  tsukasa: ['異界學生', '輕騎兵', '聖騎士', '蒼穹聖騎士', '黎明聖騎王'],
  mentor: ['導師', '軍議參謀', '據點總管', '王國宰輔', '曉之賢者'],
} as const;
export type PromotionRouteId = keyof typeof PROMOTION_ROUTES;
const PROMOTION_PLACEHOLDERS = new Set(['學生', '初級', '中級', '高級', '菁英']);
export const isCompletePromotionLine = (line?: readonly string[]): line is readonly string[] =>
  !!line && line.length === 5 && line.every((name) => !!name && !PROMOTION_PLACEHOLDERS.has(name));

function inferredPromotionRoute(unit: DetailUnitLike, classDef?: Pick<ClassDef, 'movType' | 'traits'>): PromotionRouteId {
  const traits = new Set([...(unit.traits ?? []), ...(classDef?.traits ?? [])]);
  const weapons = unit.weaponTypes ?? [];
  const first = unit.promotionLine?.[0];
  if (unit.charId === 'barton') return 'barton';
  if (unit.charId === 'kai') return 'souma';
  if (unit.charId === 'mio' || unit.name === '澪' || unit.fullName?.includes('月見里')) return 'mio';
  if (unit.charId === 'nia' || unit.classId === 'archer' || weapons.includes('bow')) return unit.faction === 'enemy' || first === '見習弓手' ? 'bow_native' : 'bow';
  if (traits.has('flying') || classDef?.movType === 'flying') return unit.faction === 'enemy' || first === '馭風見習' ? 'flying_native' : 'flying';
  if (unit.classId === 'cleric' || weapons.includes('staff')) return first === '異界學生' ? 'healer_student' : 'healer_native';
  if (traits.has('mounted') || classDef?.movType === 'mounted' || unit.classId === 'cavalier')
    return first === '見習騎士' || unit.charId === 'barton' || unit.faction === 'enemy' ? 'cavalry_native' : 'cavalry_student';
  if (traits.has('armored') || classDef?.movType === 'armored' || unit.classId === 'knight' || weapons.includes('axe')) return unit.faction === 'enemy' || first === '見習戰士' ? 'heavy_native' : 'heavy';
  if (['thief', 'scout', 'rogue'].includes(unit.classId)) return unit.faction === 'enemy' || first === '見習斥候' ? 'scout_native' : 'scout';
  if (unit.classId === 'mage' || weapons.some((w) => ['fire', 'thunder', 'wind', 'dark', 'light'].includes(w)))
    return unit.charId === 'lise' ? 'magic_lise' : first === '見習法師' || unit.faction === 'enemy' ? 'magic_native' : 'magic_student';
  if (weapons.includes('lance') && !weapons.includes('axe')) return unit.faction === 'enemy' || unit.charId === 'soldier' ? 'spear_native' : 'spear'; // #22-v5 槍兵獨立路線，禁顯示見習戰士
  return unit.faction === 'enemy' || first === '見習劍士' ? 'sword_native' : 'sword';
}
/** 解析實際顯示的 5 階表：專屬路線優先；舊存檔/舊資料含佔位字時自動換成完整路線。 */
export function resolvePromotionLine(unit: DetailUnitLike, classDef?: Pick<ClassDef, 'movType' | 'traits'>): string[] {
  if (unit.charId === 'barton') return [...PROMOTION_ROUTES.barton];
  if (unit.charId === 'lise') return [...PROMOTION_ROUTES.magic_lise]; // #22-v9 炎紋賢者僅莉瑟專屬，舊存檔 magic_native 亦導正
  const route = unit.promotionRoute as PromotionRouteId | undefined;
  if (route && route in PROMOTION_ROUTES) return [...PROMOTION_ROUTES[route]];
  if (isCompletePromotionLine(unit.promotionLine)) return [...unit.promotionLine];
  return [...PROMOTION_ROUTES[inferredPromotionRoute(unit, classDef)]];
}
/** 相容舊 import；不再是佔位表，預設為劍系共通完整路線。 */
export const PROMOTION_STAGES = PROMOTION_ROUTES.sword;
export const PROMOTION_LEVELS = [1, 5, 12, 22, 32] as const;
/** #22-v2 轉職亮燈以實際等級為準（Lv.3必亮第1階Lv.1，不吃舊promotionStage誤值）。 */
export function promotionStageForLevel(level: number): number {
  let stage = 0;
  PROMOTION_LEVELS.forEach((lv, i) => { if (level >= lv) stage = i; });
  return stage;
}
/** #22-v4 巴頓已歷見習/輕騎，Lv.4 當前固定第3階退役騎士；後續仍依 Lv.22/32 晉階。 */
export function promotionStageForUnit(unit: Pick<Unit, 'charId' | 'level'>): number {
  return unit.charId === 'barton' ? Math.max(2, promotionStageForLevel(unit.level)) : promotionStageForLevel(unit.level);
}
const DEMON_ARMY_CHAR_IDS = new Set([
  'mars', 'saku', 'barto', 'ogre_beast', 'evil_eye', 'demon_shaman', 'harpy', 'demon_warrior',
  'demon_archer', 'demon_dark_knight', 'dark_wyvern', 'dire_wolf', 'skeleton',
]);

/** #22-v4 陣營標籤：四陣營（我方／友軍／帝國軍／魔王軍）對齊 UI_STYLE_GUIDE。 */
export function factionLabelForUnit(unit: Pick<Unit, 'charId' | 'faction'>): string {
  if (unit.faction === 'ally_npc') return '友軍';
  if (unit.faction === 'enemy2') return '魔王軍';
  if (unit.faction === 'enemy') {
    if (DEMON_ARMY_CHAR_IDS.has(unit.charId)) return '魔王軍';
    return '帝國軍';
  }
  if (unit.charId === 'barton') return '同盟騎士';
  if (unit.charId === 'sister_mio') return '同盟修女';
  if (unit.charId === 'lise') return '同盟法師';
  if (unit.charId === 'shiori') return '軍議據點';
  return '異鄉義軍';
}
/** #22-v2 DEBUG標記徽章（只認debugTags，不誤標天生飛行/魔物）。 */
export function debugTraitBadges(unit: Unit): string[] {
  const tags = unit.debugTags ?? [];
  const out: string[] = [];
  if (tags.includes('undead') || tags.includes('demon')) out.push('[魔物]');
  if (tags.includes('flying')) out.push('[飛行]');
  return out;
}

/** 技能發動公式中文說明（正式版 ×1.0 基準）。 */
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
export function expRecipientFor(attacker: Unit, defender: Unit, result: CombatResult, chapter?: ChapterDef):
  { unit: Unit; amount: number } | null {
  if (attacker.faction === 'player') {
    return attacker.alive ? { unit: attacker, amount: result.expGained } : null;
  }
  if (defender.faction === 'player' && defender.alive) {
    const attackerRetreatTriggered = attacker.isBoss
      && typeof attacker.retreatHpPercent === 'number'
      && attacker.retreatHpPercent > 0
      && attacker.hp <= Math.floor((Math.max(1, attacker.maxHp) * attacker.retreatHpPercent) / 100);
    const amount = calcCombatExp({
      actorLevel: defender.level,
      targetLevel: attacker.level,
      targetIsBoss: attacker.isBoss,
      killedOrRetreated: result.attackerDied || attackerRetreatTriggered,
      hitAny: result.events.some((e) => e.actorUid === defender.uid && e.hit),
      skirmishRecommendedLevel: chapter?.isSkirmish ? chapter.skirmishRecommendedLevel : undefined,
    });
    return { unit: defender, amount };
  }
  return null;
}

/** #22-v3 MV 唯一來源：速查卡與詳細頁都直接讀 unit.mov（禁寫死 5）。 */
export const unitMov = (unit: Pick<Unit, 'mov'>): number => unit.mov;
/** #22-v3 速查卡避讓：單位在地圖左半邊停右側、右半邊停左側。 */
export function quickCardSide(unitX: number, mapWidth: number): 'left' | 'right' {
  return unitX < mapWidth / 2 ? 'right' : 'left';
}
/** Q4/W3B-01：魔物（monster_*）與補給馬車（supply_cart）不屬人類五階轉職路線，詳情頁應隱藏底部 5 階進度條。 */
export function shouldHidePromotionTrack(unit: Pick<Partial<DetailUnitLike>, 'classId'>): boolean {
  return !!unit.classId && (unit.classId.startsWith('monster_') || unit.classId === 'supply_cart' || unit.classId === 'refugee');
}

/** #22-v3 職業階級唯一來源：轉職軌亮哪格，各畫面職業欄就顯示哪格；title 是稱號、另行標示。 */
export function currentClassLabel(
  unit: Pick<Unit, 'level'> & Partial<DetailUnitLike>,
  fallback = '',
  classDef?: Pick<ClassDef, 'movType' | 'traits'>,
): string {
  if (unit.charId === 'boss_garem') return '鋼鐵守將'; // #25-A4 職業名
  if (unit.charId === 'lise') return '炎紋魔導士'; // #25-A4 職業名
  if (unit.charId === 'soldier') return '帝國槍兵'; // #22-v5 持槍帝國兵統一稱槍兵（速查/詳細/HUD同源）
  if (unit.classId?.startsWith('monster_') || unit.classId === 'supply_cart') {
    return fallback || unit.name || '魔物';
  }
  const stage = promotionStageForUnit({ charId: unit.charId ?? '', level: unit.level });
  const line = resolvePromotionLine({
    charId: unit.charId ?? '', classId: unit.classId ?? '', weaponTypes: unit.weaponTypes ?? [],
    traits: unit.traits ?? [], promotionLine: unit.promotionLine, promotionRoute: unit.promotionRoute,
    name: unit.name, fullName: unit.fullName, faction: unit.faction,
  }, classDef);
  return line[stage] ?? fallback;
}
export function unitClassAndTitle(
  unit: Pick<Unit, 'level' | 'title'> & Partial<DetailUnitLike>,
  fallback = '',
  classDef?: Pick<ClassDef, 'movType' | 'traits'>,
): string {
  const cls = currentClassLabel(unit, fallback, classDef);
  return unit.title && unit.title !== cls ? `${cls}・稱號「${unit.title}」` : cls;
}
/** #22-v3 道具/飾品專屬說明：禁套武器欄位（威力0/命中0/射程0-0）。 */
export function describeInventoryItem(def: WeaponDef, uses: number): string {
  if (def.type !== 'item') return '';
  if (def.effect === 'forge_material')
    return `${def.name}（鍛冶素材）：於鍛冶工坊用於強化、合成或修復`;
  if (def.id === 'guardian_charm' || def.passive === 'guardian_charm')
    return `${def.name}（飾品）：持有時受致命傷自動留 1 HP 並碎裂｜耐久 ${uses}/${def.uses}`;
  if (def.id === 'revive_potion' || def.effect === 'revive_ally')
    return `${def.name}（經典模式專用）：於章節間整備復活 1 名陣亡隊友｜耐久 ${uses}/${def.uses}`;
  if (def.id === 'chest_key' || def.effect === 'unlock')
    return `${def.name}（消耗品）：開啟戰場寶箱或牢門｜耐久 ${uses}/${def.uses}`;
  if (def.id === 'antidote' || def.effect === 'cleanse_status')
    return `${def.name}（消耗品）：解除中毒與凍結狀態｜耐久 ${uses}/${def.uses}`;
  if ((def.healAmount ?? 0) > 0)
    return `${def.name}（消耗品）：回復 HP ${def.healAmount}｜耐久 ${uses}/${def.uses}`;
  return `${def.name}（道具）：持有型道具｜耐久 ${uses}/${def.uses}`;
}

export interface DetailBaseStat { key: string; label: string; value: number; max: number; colorClass: string }
/** #22-v4 詳細頁中左 2×5 十屬性唯一模型，順序固定且每項自帶彩條上限。 */
export function detailBaseStats(unit: Unit): DetailBaseStat[] {
  const rows: Array<[string, string, number, number]> = [
    ['mhp', 'MHP', unit.maxHp, 45], ['str', 'Str', unit.stats.str, 25],
    ['mag', 'Mag', unit.stats.mag, 25], ['skl', 'Skl', unit.stats.skl, 25],
    ['agi', 'Agi', unit.stats.spd, 25], ['luk', 'Luk', unit.stats.lck, 25],
    ['def', 'Def', unit.stats.def, 25], ['res', 'Res', unit.stats.res, 25],
    ['wlv', 'Wlv', unit.wlv ?? 1, WLV_CAP], ['wp', 'W.P.', unit.winPoints ?? 0, 30],
  ];
  return rows.map(([key, label, value, max]) => ({ key, label, value, max, colorClass: `ud-stat-${key}` }));
}

export interface DetailEquipmentSlot {
  kind: 'weapon' | 'item'; slotIndex: number; inventoryIndex: number;
  item: ItemInstance | null; def: WeaponDef | null;
  name: string; meta: string; equipped: boolean; exclusive: boolean; locked: boolean; lockReason?: string;
}
/** #22-v4 詳細頁中右 4+4 單欄槽位模型；空槽也保留，名稱/E/☆/射程/耐久不靠 CSS 猜測。 */
export function detailEquipmentSlots(data: GameData, unit: Unit): { weapons: DetailEquipmentSlot[]; items: DetailEquipmentSlot[] } {
  const bag = ensureBag(data, unit);
  const eq = equippedItem(data, unit);
  const make = (kind: 'weapon' | 'item', list: ItemInstance[]): DetailEquipmentSlot[] =>
    Array.from({ length: 4 }, (_, slotIndex) => {
      const item = list[slotIndex] ?? null;
      const rawDef = item ? data.weapons.get(item.itemId) ?? null : null;
      const def = item ? effectiveWeaponDef(rawDef, item) : null;
      const broken = kind === 'weapon' && !!item && item.uses <= 0;
      const chk = item && kind === 'weapon'
        ? (broken ? { ok: false as const, reason: '破損（可於鍛冶修復）' } : canEquip(data, unit, item.itemId))
        : { ok: true as const };
      return {
        kind, slotIndex, inventoryIndex: item ? unit.inventory.indexOf(item) : -1,
        item, def, name: def?.name ?? '—',
        meta: item && def ? `${kind === 'weapon' ? `${def.range[0]}~${def.range[1]}　` : ''}${item.uses}/${def.uses}${broken ? ' [破損]' : ''}` : '',
        equipped: kind === 'weapon' && !!item && !broken && (item === eq || slotIndex === (unit.equippedWeaponIndex ?? -1)), // #22-v9 敵我一致 E 標記（破損不可裝備）
        exclusive: !!def?.exclusiveCharId, locked: !chk.ok, lockReason: chk.ok ? undefined : chk.reason,
      };
    });
  return { weapons: make('weapon', bag.weapons), items: make('item', bag.items) };
}

export interface WeaponTypeCapsule { type: string; label: string; className: 'ud-weapon-capsule' }
/** #22-v4 多武器種逐一獨立膠囊，禁止以斜線裸字串擠壓特技標籤。 */
export function weaponTypeCapsules(unit: Pick<Unit, 'weaponTypes'>): WeaponTypeCapsule[] {
  return [...new Set(unit.weaponTypes ?? [])].map((type) => ({
    type, label: WEAPON_TYPE_SHORT_NAMES[type] ?? WEAPON_TYPE_NAMES[type] ?? type, className: 'ud-weapon-capsule',
  }));
}

/** 法杖治療量公式文字與 combat.healAmount 同源：基礎值＋魔力/2＋魅力/4。 */
export function staffHealFormulaText(def: WeaponDef): string {
  return `治療量（回復 魔力/2+魅力/4+${def.healAmount ?? 0}）`;
}
/** 武器/魔導/法杖說明：法杖只顯示治療量，永不套威力/命中/必殺。 */
export function describeWeaponDef(def: WeaponDef, uses = def.uses): string {
  if (def.type === 'staff')
    return `${def.name}（杖）：${staffHealFormulaText(def)}／射程 ${def.range[0]}-${def.range[1]}／耐久 ${uses}/${def.uses}／重 ${def.weight}／需Wlv ${def.reqWlv ?? 1}`;
  if (def.type === 'item') return describeInventoryItem(def, uses);
  return `${def.name}（${WEAPON_TYPE_NAMES[def.type] ?? def.type}）：威力${def.might} 命中${def.hit} 必殺${def.crit} 重 ${def.weight} 射程${def.range[0]}-${def.range[1]} 耐久${uses}/${def.uses} 需Wlv ${def.reqWlv ?? 1}`;
}
export type InventoryCategoryLabel = '消耗品' | '被動飾品' | '可裝備' | '不可裝備';
/** 倉庫分類標籤：消耗品/被動飾品不寫可裝備；武器類依 weaponTypes＋Wlv＋專屬判定。 */
export function inventoryCategoryLabel(data: GameData, unit: Pick<Unit, 'charId' | 'classId' | 'wlv' | 'weaponTypes'>, itemId: string): InventoryCategoryLabel {
  const def = data.weapons.get(itemId) ?? data.items?.get(itemId);
  if (!def) return '不可裝備';
  if (def.type === 'item') return def.passive ? '被動飾品' : '消耗品';
  return canEquip(data, unit, itemId).ok ? '可裝備' : '不可裝備';
}
export type ShopCategory = 'weapon' | 'item';
/** 商店分類唯一判定：武器/魔導書/法杖歸武器類，消耗品/飾品歸道具類。 */
export function shopCategoryForDef(def: WeaponDef): ShopCategory {
  return def.type === 'item' ? 'item' : 'weapon';
}
export function shopCategoryLabel(category: ShopCategory): string {
  return category === 'weapon' ? '武器・魔導・法杖' : '消耗品・飾品';
}

/** #22-v10 稱號唯一來源：characters 定義優先；陣營名永遠不得混進稱號框。 */
const FACTION_LABELS = new Set(['異鄉義軍', '同盟騎士', '同盟修女', '同盟法師', '帝國軍', '魔王軍']);
export function epithetForUnit(data: GameData, unit: Pick<Unit, 'charId' | 'title'>): string {
  const defTitle = data.characters.get(unit.charId)?.title?.trim();
  if (defTitle && !FACTION_LABELS.has(defTitle)) return defTitle;
  const own = unit.title?.trim();
  return own && !FACTION_LABELS.has(own) ? own : '';
}
/** #22-v10 速查卡地形名與左下地形條一致：草地一律顯示平地。 */
export function quickCardTerrainName(name: string): string {
  return name === '草地' ? '平地' : name;
}


/** #22-v11 速查卡實際渲染 HTML（main 直接使用；測試驗 DOM 字串而非只驗 helper）。
 * 根因：舊版稱號與陣營膠囊同列 nowrap，稱號被 overflow 擠掉只剩陣營；底行又被右下
 * [詳細] 鈕壓住右端。現稱號獨占一行、陣營獨立膠囊、底行精簡且 CSS 預留按鈕寬。 */
export function quickCardHtml(data: GameData, u: Unit, portrait: string, portraitStyleAttr = '', units?: Unit[]): string {
  const w = equippedWeapon(data, u);
  const cls = data.classes.get(u.classId);
  const terr = terrainAt(data, data.chapter, u.x, u.y);
  const d = derivedStats(data, u);
  const epithet = epithetForUnit(data, u);
  const star = weaponKillStarBonus(u.winPoints);
  const sgn = (n: number) => `${n >= 0 ? '+' : ''}${n}`;
  return `
    <button class="uc-detail-btn" id="uc-detail-btn" title="角色詳情">[詳細]</button>
    <div class="uc-head"><div class="uc-head-text">
      <div class="uc-name">${u.name}${debugTraitBadges(u).map((b) => `<span class="debug-trait-badge">${b}</span>`).join('')}</div>
      <div class="uc-class">${currentClassLabel(u, cls?.name ?? '', cls)}</div>
      <div class="uc-lvmv">${quickCardLevelLine(u.level, unitMov(u))}</div>
      ${epithet ? `<div class="uc-title">稱號「${epithet}」</div>` : ''}
      <div class="uc-faction-row"><span class="uc-faction">${factionLabelForUnit(u)}${u.isBoss ? '・Boss' : ''}</span></div>${statusBadgesHtml(u)}${guaranteedDropBadgesHtml(data, u)}
      <div class="uc-hprow"><span class="uc-sub">HP</span><span class="uc-hpbig">${Math.max(0, u.hp)}<small>/${u.maxHp}</small></span></div>
    </div><img class="uc-portrait" src="${portrait}" alt="" style="${portraitStyleAttr}"></div>
    <div class="uc-hpbar"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i></div>
    <div class="uc-core">
      <div><span>${w?.magic ? '魔攻' : '物攻'}</span><b>${w?.magic ? d.magAtk : d.physAtk}</b></div><div><span>${w?.type === 'staff' ? '回復' : '命中'}</span><b>${w?.type === 'staff' ? `+${healAmountForWeapon(u, w)}` : d.hit}</b></div>
      <div><span>耐物</span><b>${d.physDef}</b></div><div><span>耐魔</span><b>${d.magDef}</b></div>
      <div><span>攻速</span><b>${d.atkSpeed}${w && Math.max(0, w.weight - u.stats.con) > 0 ? '<i class="ud-down">▼</i>' : ''}</b></div>
      <div><span>射程</span><b>${d.range}</b></div>
    </div>
    <div class="uc-sub uc-terrain-line">${w ? `${WEAPON_TYPE_ICONS[w.type] ?? '⚔'} ${w.name}${star.stars > 0 ? ` <span class="uc-star">${star.label}</span>` : ''}` : '無裝備'}　${quickCardTerrainName(terr.name)}｜防${sgn(terr.defBonus)}｜迴${sgn(terr.avoidBonus)}</div>${units ? supportCardHtml(data, u, units) : ''}`;
}

/** #22-v11 預測卡數值列實際渲染（main 直接使用）：三段 flex + tabular-nums，
 * HIT/CRT 100% 與 Spd 99 滿載仍由 CSS max-width/padding 收在菱形卡內。 */
export function forecastStatsHtml(opts: {
  hp: number; hpAfter: number; damage: number | null; strikes?: number;
  hit: number | null; crit: number | null; spd: number;
}): string {
  return `<div class="fc-stats">
        <div class="fc-hp">${opts.hp} <small>▶</small> ${opts.hpAfter}</div>
        <div class="fc-dmg">${opts.damage === null ? '—' : `${opts.damage}${(opts.strikes ?? 1) > 1 ? ` ×${opts.strikes}` : ''}`}</div>
        <div class="fc-hit"><span>HIT ${opts.hit === null ? '—' : `${opts.hit}%`}</span><span>CRT ${opts.crit === null ? '—' : `${opts.crit}%`}</span><span>Spd ${opts.spd}</span></div>`;
}

/** #27 HUD名稱去重：名稱=職階時只顯示單一稱謂。 */
export function battleHudName(name: string, classLabel: string): string {
  return !classLabel || name === classLabel ? name : `${name}・${classLabel}`;
}
