/** 三段連斬傷害拆分（總和恆等於結算傷害，末段最重）。
 * #26-A6 總傷>0 禁 0 段：小總傷合併段數（回傳長度 min(parts,total)），
 * 每段保底 1、餘額依權重分配且餘數歸末段，總和不變（12→[3,3,6]、2→[1,1]、1→[1]）。 */
export function splitDamage(total: number, parts = 3): number[] {
  if (total <= 0) return Array(parts).fill(0);
  const effective = Math.max(1, Math.min(parts, Math.floor(total)));
  const weights = effective === 3 ? [0.3, 0.3, 0.4]
    : effective === 2 ? [0.4, 0.6]
    : effective === 1 ? [1]
    : Array(effective).fill(1 / effective);
  const rest = Math.floor(total) - effective; // 保底每段 1 後的餘額
  const out = weights.map((w) => 1 + Math.floor(rest * w));
  out[effective - 1] += Math.floor(total) - out.reduce((a, b) => a + b, 0);
  return out;
}
/** #18 連擊3段固定大間距扇形分軌（段間160ms），三數字零重疊。 */
export const COMBO_TRACKS = [
  { dx: -66, dy: -4 },
  { dx: 4, dy: -58 },
  { dx: 68, dy: -16 },
] as const; // #19 雙位數飄字再拉開，10/10不黏成1010
export const COMBO_SEGMENT_DELAY_MS = 160;
/** #18 裂空連斬編排：第1/2斬短頓、第3斬騰空58~72px＋hitstop95＋推鏡1.12。 */
export const COMBO_FX = {
  auraMs: 160, hitstopMs: [40, 45, 95], leapPx: 65, hangMs: 90, zoom: 1.12,
  angles: [-0.75, 0.75, 0], // 逆斜 / 順斜交錯X / 垂直裂空
} as const;

// ===== #18 補師分級 =====
export type HealTier = 'standard' | 'ranged' | 'blessing';
export function resolveHealTier(opts: {
  distance?: number; weaponId?: string; weaponName?: string; skillName?: string;
}): HealTier {
  const name = `${opts.weaponName ?? ''} ${opts.skillName ?? ''}`;
  if (/聖光祝禱|聖光奇蹟|blessing/i.test(name) || opts.weaponId === 'blessing_staff') return 'blessing';
  if ((opts.distance ?? 1) >= 2 || /遠癒/.test(name) || opts.weaponId === 'physic_staff') return 'ranged';
  return 'standard';
}
/** 補師全程高舉法杖祈禱（windup幀），嚴禁前弓步平指攻擊幀。 */
export const HEAL_POSE_FRAME = 'windup' as const;
export const HEAL_FORBIDDEN_FRAMES = ['strike', 'strike_low', 'run1', 'run2'] as const;
export const HEAL_FX = {
  dimAlpha: 0.21, dimColor: 0x2a1c08, dimFadeOutMs: 300, // 暖金柔暗幕18~24%
  flareMs: 450, pillarMs: 950, zoom: 1.05, whiteEdgeMs: 350,
  feathers: 28, spiralBands: 2, totalMs: 2400,
} as const;

// ===== #18 法師元素/階級 =====
export type MagicElement = 'fire' | 'thunder' | 'dark' | 'wind' | 'light'; // #22第5元素光
export type MagicTier = 'basic' | 'advanced' | 'skill';
export interface MagicVisual {
  element: MagicElement; tier: MagicTier;
  color: number; coreColor: number; dimColor: number; dimAlpha: number;
  zoom: number; flashColor: number; radius: number;
}
const ELEMENT_STYLE: Record<MagicElement, { color: number; coreColor: number; dimColor: number; flashColor: number }> = {
  fire: { color: 0xff6a1f, coreColor: 0xffe9a8, dimColor: 0x401106, flashColor: 0xff8a3c },
  thunder: { color: 0xb78cff, coreColor: 0xffffff, dimColor: 0x1c1440, flashColor: 0xd8c8ff },
  dark: { color: 0x8a5cff, coreColor: 0xd8c8ff, dimColor: 0x120e33, flashColor: 0x6a4cff },
  wind: { color: 0x4fe8c0, coreColor: 0xeafff8, dimColor: 0x0a2e2a, flashColor: 0x9fffe0 },
  // #22光：白金銳利審判光（與補師溫柔暖金治癒明確區隔），晨曦金藍暗角
  light: { color: 0xffe9a8, coreColor: 0xffffff, dimColor: 0x1a2440, flashColor: 0xfff6d8 },
};
export function resolveMagicVisual(opts: {
  weaponType?: string; weaponId?: string; weaponName?: string; skillName?: string; enemy?: boolean;
}): MagicVisual {
  const name = `${opts.weaponName ?? ''} ${opts.skillName ?? ''} ${opts.weaponId ?? ''}`;
  let element: MagicElement = 'fire';
  if (opts.weaponType === 'light' || /閃光|聖輝|光魔法|light|holy|flash/i.test(name)) element = 'light';
  else if (opts.weaponType === 'thunder' || /雷|thunder|bolt/i.test(name)) element = 'thunder';
  else if (opts.weaponType === 'dark' || opts.weaponType === 'shadow' || /暗|虛空|dark|void|shadow/i.test(name)) element = 'dark';
  else if (opts.weaponType === 'wind' || /風|wind|gale/i.test(name)) element = 'wind';
  else if (opts.weaponType === 'fire' || /炎|火|fire|flame/i.test(name)) element = 'fire';
  else if (opts.enemy) element = 'dark'; // 帝國魔導暗法（無屬性武器時）
  let tier: MagicTier = 'basic';
  if (opts.skillName) tier = 'skill'; // 炎紋爆裂等必殺
  else if (/落雷|烈炎|炎獄|暴風|疾風|暗黑|虛空|聖輝|elthunder|elfire|bolganone|thoron|fenrir|excalibur/i.test(name)) tier = 'advanced';
  const st = ELEMENT_STYLE[element];
  return {
    element, tier, ...st,
    dimAlpha: tier === 'basic' ? 0.39 : tier === 'advanced' ? 0.50 : 0.53, // 普.36~.42 / 高階必殺.48~.56
    zoom: tier === 'basic' ? 1.08 : tier === 'advanced' ? 1.10 : 1.14, // #20 必殺強微推鏡1.14
    radius: tier === 'basic' ? 24 : tier === 'advanced' ? 27 : 30, // #25 投射物加大可見（舊18/21/24）
  };
}
export const MAGIC_FX = {
  dimFadeOutMs: 280, chargeParticles: 17, airStreams: 3,
  scorchSealMs: 120, darkCollapseMs: 160, smokeMs: 900, totalMs: 2350,
  skillSmokeMs: 950, // #20 必殺焦煙0.95s
} as const;
/** #20 必殺炎柱寬度=普攻2.0~2.2x（舊skill僅1.32x跟普攻幾乎一樣細）。 */
export const MAGIC_WIDTH_MULT: Record<MagicTier, number> = { basic: 1, advanced: 1.16, skill: 2.1 };
/** #20 法師必殺咒文捲軸：四屬性緞帶配色（火=暗酒紅黑rgba(28,6,4,.72)+暖金暈）＋Rune Halo規格。 */
export const CHANT_FX = {
  expandMs: 180, totalMs: 950, letterSpacingFrom: '0.06em', letterSpacingTo: '0.22em',
  haloDiameter: 290, haloSparks: 14, // 直徑260~320、12~16火星
  fontFamily: "'Noto Serif TC', 'PMingLiU', Georgia, serif",
} as const;
export const CHANT_STYLE: Record<MagicElement, { ribbon: string; glow: string; textFrom: string; textTo: string; seal: string }> = {
  fire:    { ribbon: 'rgba(28, 6, 4, 0.72)',  glow: 'rgba(255,150,50,.55)',  textFrom: '#ffffff', textTo: '#ffb03c', seal: '#ffd76a' },
  thunder: { ribbon: 'rgba(16, 10, 38, 0.72)', glow: 'rgba(170,130,255,.55)', textFrom: '#ffffff', textTo: '#c8a8ff', seal: '#d8c8ff' },
  dark:    { ribbon: 'rgba(10, 6, 30, 0.76)', glow: 'rgba(120,80,255,.55)',  textFrom: '#f0e8ff', textTo: '#9a7bff', seal: '#b79aff' },
  wind:    { ribbon: 'rgba(4, 28, 26, 0.72)',  glow: 'rgba(80,255,210,.5)',   textFrom: '#ffffff', textTo: '#5ff2c8', seal: '#9fffe0' },
  light:   { ribbon: 'rgba(24, 22, 8, 0.72)',  glow: 'rgba(255,233,168,.65)', textFrom: '#ffffff', textTo: '#ffe9a8', seal: '#fff6d8' },
};
export const chantTextFor = (element: MagicElement, charId?: string): string =>
  charId === 'lise' && element === 'fire' ? '「炎紋啊，爆裂吧！」'
  : element === 'thunder' ? '「雷霆啊，轟鳴吧！」'
  : element === 'dark' ? '「虛空啊，吞噬吧！」'
  : element === 'wind' ? '「風啊，撕裂吧！」'
  : element === 'light' ? '「聖光啊，審判吧！」' : '「火焰啊，聚集吧！」';
/** #22光魔法演出規格：金白聖陣/十字光印/稜鏡閃爆/3審判光矛/白金光柱/光晶/聖鐘。 */
export const LIGHT_FX = {
  spears: 3, prismFlash: true, crossSeal: true, pillarColor: 0xfff6d8,
  crystalShards: 24, bell: true, dawnDimColor: 0x1a2440,
  // #22-v2：距>=2刪水平實心白球，稜鏡閃爆直切守方→3審判光矛→1.7x審判柱
  noHorizontalBall: true, pillarWidthMult: 1.7, spearTail: true, lockSeal: true,
} as const;
/** #22-v2 物理投擲武器判定：手斧旋轉斧／飛投槍疾槍，距2必有實體投射物。
 * #26-A6 通用判定：1-2格（range含1且max>=2）非魔法 axe→飛斧、lance→飛槍，
 * 未來同型武器（投斧/投槍類）免加 id；已知 id 相容舊呼叫；弓/魔法/杖/劍不誤判。 */
export type ThrownWeaponKind = 'axe' | 'lance';
export function resolveThrownWeapon(
  weaponId?: string, weaponType?: string,
  opts?: { range?: number[]; magic?: boolean; name?: string },
): ThrownWeaponKind | null {
  if (opts?.magic) return null;
  if (weaponId === 'hand_axe') return 'axe';
  if (weaponId === 'javelin') return 'lance';
  const range = opts?.range;
  const is12 = !!range && Math.min(...range) <= 1 && Math.max(...range) >= 2;
  const namedThrown = /飛投槍|投槍|手斧|飛斧|投斧/.test(opts?.name ?? '');
  if (!is12 && !namedThrown) return null;
  if (weaponType === 'axe') return 'axe';
  if (weaponType === 'lance') return 'lance';
  return null;
}
/** #26-A6 投擲強制演出計畫（純函式，普攻/反擊/追擊/必殺共用同一 StrikeEvent 派發）：
 * 距>=2 且投擲武器 → 強制實體投擲 + Pan 跟鏡，禁貼臉衝鋒/突進；距1 維持近戰。 */
export function thrownStrikePlan(opts: {
  weaponId?: string; weaponType?: string; weaponRange?: number[]; magic?: boolean;
  weaponName?: string; distance?: number;
}) {
  const kind = resolveThrownWeapon(opts.weaponId, opts.weaponType,
    { range: opts.weaponRange, magic: opts.magic, name: opts.weaponName });
  const forcedThrown = (opts.distance ?? 1) >= 2 && kind !== null;
  return { kind, forcedThrown, pan: forcedThrown, meleeCharge: !forcedThrown };
}
export const THROWN_FX = { windTrail: true, whoosh: true, hitSparks: true, missOvershootPx: 280 } as const;
/** #26-A6 飛投槍投射物規格（單一來源，battleScene.thrownGraphics 依此繪製）：
 * 全長 300px ≈ 弓箭 168px 的 1.79x（PROJECTILE_FX.bowLength 184 的 1.63x，皆在 1.6~1.8x）；
 * 粗深木桿、銀灰菱形長槍頭、槍頭基部紅藍槍纓、粗錐形破風（半寬 34px 錐體）。 */
export const THROWN_LANCE_FX = {
  lengthPx: 300, bowArrowPx: 168, lengthRatioVsBow: 300 / 168,
  shaftWidthPx: 14, shaftColor: 0x2e1a0e, shaftHighlightColor: 0x6b4423,
  headLengthPx: 76, headHalfWidthPx: 17, headColor: 0xaebfd0, headFacetColor: 0xe8f2ff, headShadeColor: 0x71808f,
  tasselColors: [0xd8232a, 0x2456c8] as const, // 紅 / 藍槍纓
  windConeHalfWidthPx: 34, windConeAlpha: 0.20,
} as const;
/** #26-A6 必殺演出 kind 判定（純函式）：距>=2 的飛投槍/手斧必走 thrown 遠程投擲，禁貼臉。
 * 根因：javelin type='lance'、巴頓 classId='cavalier'，舊判定落入 knight 衝鋒貼臉；
 * 手斧步兵舊判定落入 sword 突進同理。距 1 投擲武器維持近戰 kind（knight/sword）。 */
export type SkillKind = 'archer' | 'sword' | 'knight' | 'mage' | 'thrown';
export function resolveSkillKind(opts: {
  weaponId?: string; weaponType?: string; weaponRange?: number[]; weaponName?: string;
  magic?: boolean; classId?: string; distance?: number;
}): SkillKind {
  if (thrownStrikePlan(opts).forcedThrown) return 'thrown';
  if (opts.weaponType === 'bow') return 'archer';
  if (opts.magic) return 'mage';
  if (opts.classId === 'cavalier' || opts.classId === 'knight' || opts.weaponType === 'lance') return 'knight';
  return 'sword';
}

// ===== #18 弓手分級 =====
export type ArcherTier = 'standard' | 'pierce' | 'rapid';
export function resolveArcherTier(opts: { skillName?: string; crit?: boolean; rapid?: boolean }): ArcherTier {
  if (opts.rapid || /連射|rapid/i.test(opts.skillName ?? '')) return 'rapid';
  if (opts.skillName || opts.crit) return 'pierce';
  return 'standard';
}
/** #25-A3 弓高速平射規格單一來源：普攻微弧（viewport bow 6/8px）飛行140~180ms/段、
 * 破空氣環＋銀白光軌、命中頓幀50~60ms；必殺弧0飛行100~120ms/段、金紅光束＋雙環。
 * dualBg 射出/入畫各一段皆在規格內（exit/enter 分列）；斧/魔法飛行與拋物線解耦不共用此表。 */
export const ARCHER_FX = {
  drawHoldMs: 140, reticleMs: 180,
  drawTrembleMs: 120, drawTremblePx: 2.5, recoilPx: 10, recoilMs: 80, // 封板補丁 拉弦抖動+箭尖聚光+放箭後座
  flightMs: 180, exitMs: 180, enterMs: 180, // #25-A5 普攻全程170~190ms
  skillFlightMs: 110, skillExitMs: 110, skillEnterMs: 110, // 必殺每段100~120ms
  trailColor: 0xe8f1ff, trailCoreColor: 0xffffff, // 銀白光軌
  sonicRingColor: 0xdceaff, sonicRingsAt: [0.38, 0.72], // 普攻破空氣環（沿途2環）
  skillBeamColor: 0xffc23c, skillBeamCoreColor: 0xff4a2a, // 必殺金紅光束（金外層/紅芯）
  skillRingsAt: [0.32, 0.66], skillDoubleRing: true, // 必殺雙環（金外環+紅內環同心）
  hitstopMs: { standard: 55, pierce: 60, rapid: 50 }, // 普攻命中頓幀50~60ms
  zoom: { standard: 1.06, pierce: 1.11, rapid: 1.08 },
  feathers: 4, totalMs: 2300,
} as const;
/** #25-A3 弓一律高速平射：距3+亦不陡降、不加飛行時間（舊35~42°高仰已廢，僅斧/槍保留高弧）。 */
export function archerArc(distance: number) {
  void distance;
  return { launchAngleDeg: 2, enterAngleDeg: 2, extraFlightMs: 0, steep: false };
}

// ===== #18 劍士 / 騎士 / 飄字安全區 =====
export const SWORD_FX = {
  glintMs: 85, ghostAlphas: [0.24, 0.12], sparks: 10, dodgeGhostMs: 160,
  normalAttackGlint: false, skillGlint: true, // #19 普攻禁起手閃光，閃光/戰氣只給必殺
} as const;
/** #20 盾之守護標籤與傷害數字分離（根因：舊gap36但傷害上飄84、標籤只飄36又被HUD clamp下壓，
 *  數字追上標籤疊成「盾2守護」）。新版gap56、兩者同速上飄48、傷害Y下限308確保標籤不進HUD，盒永不交集。 */
export const SKILL_LABEL_GAP_PX = 56;
export const skillLabelY = (damageFloatY: number) => damageFloatY - SKILL_LABEL_GAP_PX;
export function skillLabelLayout(damageFloatY: number) {
  const damageY = Math.max(damageFloatY, 308);
  return { damageY, labelY: damageY - SKILL_LABEL_GAP_PX, risePx: 48, gapPx: SKILL_LABEL_GAP_PX };
}
/** #19 騎兵貼身第二擊/閃避一律四蹄idle（壓身前刺/微退側閃），禁dodge/windup人立幀。 */
export const mountedDodgeFrame = () => 'idle' as const;
export const mountedCloseSkillFrame = () => 'idle' as const;
/** 破陣衝鋒過曝壓降40%：尾流/殘影光層alpha乘0.6，光流留馬尾後方。 */
export const KNIGHT_FX = {
  wakeAlpha: 0.32 * 0.6, ghostAlpha: 0.5 * 0.6, overexposureCut: 0.40,
} as const;
/** 騎兵一切收招（含非擊殺）四蹄著地idle，嚴禁recovery人立幀。 */
export const mountedRecoveryFrame = () => 'idle' as const;
/** #26-A6 巴頓（騎兵）近戰 recovery→回位銜接（純函式）：煞滑收招用 idle 幀（禁 recovery 人立），
 * 存活且位移>4px 一律回 home（擊殺/未擊殺皆同，finishStrike 狀態機為兜底）；陣亡不回。 */
export function mountedRecoveryPlan(o: { actorDead?: boolean; displacedPx: number }) {
  return {
    frame: mountedRecoveryFrame(),
    brake: !o.actorDead,
    returnHome: !o.actorDead && Math.abs(o.displacedPx) > 4,
  };
}
/** #battle-hud下緣估計（20:9：top2.5cqh＋菱形頭像8cqw≈146邏輯px）。 */
export const BATTLE_HUD_BOTTOM_Y = 146;
export const STATUS_FLOAT_GAP_PX = 24;
/** CRITICAL/狀態浮字Y clamp：上飄結束時字頂仍在HUD下緣24px以下。 */
export function clampStatusFloatY(y: number, size = 52, risePx = 36): number {
  return Math.max(y, BATTLE_HUD_BOTTOM_Y + STATUS_FLOAT_GAP_PX + size / 2 + risePx);
}
export const STATUS_FLOAT_RISE_PX = 36;

/** #22-v3 Cut-in 標題依當前武器元素動態綁定（落雷不可再寫死炎紋爆裂）。 */
export function cutInSkillName(skillName: string, weapon?: { type?: string; id?: string; name?: string; element?: string } | null): string {
  const visual = resolveMagicVisual({ weaponType: weapon?.type, weaponId: weapon?.id, weaponName: weapon?.name, skillName });
  const isMageSkill = skillName === '炎紋爆裂' || !!weapon?.element
    || ['fire', 'thunder', 'wind', 'dark', 'light'].includes(weapon?.type ?? '');
  if (!isMageSkill) return skillName;
  return visual.element === 'thunder' ? '雷霆轟鳴'
    : visual.element === 'light' ? '聖光裁決'
    : visual.element === 'dark' ? '虛空侵蝕'
    : visual.element === 'wind' ? '疾風撕裂'
    : '炎紋爆裂';
}
/** #22-v3 雷/光距>=2 為天降打擊：禁水平飛入紫球/白球，閃爆切鏡後直接降雷柱/光矛。 */
export const isSkyStrikeMagic = (element: string | undefined, distance: number): boolean =>
  distance >= 2 && (element === 'thunder' || element === 'light');
/** #22-v3 杖尖元素光芒（非火系禁火焰粒子殘留）。 */
export const STAFF_ELEMENT_FX: Record<MagicElement, { color: number; coreColor: number; label: string }> = {
  fire: { color: 0xff6a1f, coreColor: 0xffe9a8, label: '火焰' },
  thunder: { color: 0xb78cff, coreColor: 0xffffff, label: '紫白電弧' },
  wind: { color: 0x4fe8c0, coreColor: 0xeafff8, label: '青綠氣旋' },
  dark: { color: 0x8a5cff, coreColor: 0xd8c8ff, label: '幽紫暗焰' },
  light: { color: 0xffe9a8, coreColor: 0xffffff, label: '金白聖芒' },
};

/** #23-C 澪專屬必殺「月影・一閃」三段式派發規格（不改傷害判定）
 * #25-A2 強化：壓暗.40→.55、巨型新月2.2→2.6、月暈440px、櫻花瓣18、3殘影定格alpha遞減、斜斬-0.5rad、頓幀140維持。 */
export const MIO_SKILL_FX = {
  name: '月影・一閃！',
  dimAlpha: 0.55, windupMs: 220, ghostLayers: 3,
  ghostAlphas: [0.5, 0.38, 0.26] as const,
  crescentScale: 2.6, hitstopMs: 140, shakePx: 9, flashAlpha: 0.85,
  moonHaloDiameter: 440, moonHaloAlpha: 0.5, petalCount: 18, slashAngleRad: -0.5,
  color: 0x9fd0ff, coreColor: 0xffffff,
} as const;
export function mioSkillPlan(charId: string, skillName?: string) {
  if (charId !== 'mio' || !skillName) return null;
  return { name: MIO_SKILL_FX.name, phases: ['dim-windup', 'ghost-dash-double-crescent', 'hitstop-shake-flash'] as const,
    dimAlpha: MIO_SKILL_FX.dimAlpha, windupMs: MIO_SKILL_FX.windupMs,
    ghostLayers: MIO_SKILL_FX.ghostLayers, ghostAlphas: MIO_SKILL_FX.ghostAlphas,
    crescentScale: MIO_SKILL_FX.crescentScale, moonHaloDiameter: MIO_SKILL_FX.moonHaloDiameter,
    petalCount: MIO_SKILL_FX.petalCount, slashAngleRad: MIO_SKILL_FX.slashAngleRad,
    hitstopMs: MIO_SKILL_FX.hitstopMs };
}

/** #24-C 主角群必殺升級至澪黃金標準：暗場40%＋蓄力250ms→專屬強化演出→120ms頓幀+震屏+微反白。
 * Cut-in 台詞/代表色單一來源（main 與 battleScene 共用）；不改傷害判定。 */
export interface HeroSkillFx {
  line: string; color: number; coreColor: number; dimColor: number;
  dimAlpha: number; windupMs: number; hitstopMs: number; shakePx: number; flashAlpha: number;
  stage2: string; speedCss: string; nameCss: string;
}
export const HERO_SKILL_FX: Record<string, HeroSkillFx> = {
  kai: { line: '「裂空・連斬！」', color: 0x54c8ff, coreColor: 0xffffff, dimColor: 0x04101f,
    dimAlpha: 0.40, windupMs: 250, hitstopMs: 120, shakePx: 7, flashAlpha: 0.55,
    stage2: 'ghost-dash-cross-slash',
    speedCss: 'repeating-linear-gradient(115deg,transparent 0 34px,rgba(84,200,255,.5) 34px 37px,transparent 37px 72px,rgba(255,255,255,.6) 72px 74px)',
    nameCss: 'color:#eaf7ff;text-shadow:0 0 24px #54c8ff,0 3px 6px #000' },
  nia: { line: '「鷹眼・貫穿！」', color: 0x3fe08a, coreColor: 0xeafff2, dimColor: 0x041a10,
    dimAlpha: 0.40, windupMs: 250, hitstopMs: 120, shakePx: 7, flashAlpha: 0.55,
    stage2: 'piercing-arrow-wind-trail',
    speedCss: 'repeating-linear-gradient(115deg,transparent 0 34px,rgba(63,224,138,.5) 34px 37px,transparent 37px 72px,rgba(234,255,242,.6) 72px 74px)',
    nameCss: 'color:#eafff2;text-shadow:0 0 24px #3fe08a,0 3px 6px #000' },
  barton: { line: '「騎士突擊・破陣！」', color: 0xffb03c, coreColor: 0xff5a3c, dimColor: 0x1f0a04,
    dimAlpha: 0.40, windupMs: 250, hitstopMs: 120, shakePx: 7, flashAlpha: 0.55,
    stage2: 'lance-charge-shockwave-dust',
    speedCss: 'repeating-linear-gradient(115deg,transparent 0 34px,rgba(255,176,60,.55) 34px 37px,transparent 37px 72px,rgba(255,90,60,.6) 72px 74px)',
    nameCss: 'color:#fff3e0;text-shadow:0 0 24px #ff8a3c,0 3px 6px #000' },
  sister_mio: { line: '「聖光啊，降下審判！」', color: 0xffd76a, coreColor: 0xfff6d8, dimColor: 0x1a1404,
    dimAlpha: 0.40, windupMs: 250, hitstopMs: 120, shakePx: 7, flashAlpha: 0.30,
    stage2: 'holy-seal-light-pillar',
    speedCss: 'repeating-linear-gradient(115deg,transparent 0 34px,rgba(255,215,106,.5) 34px 37px,transparent 37px 72px,rgba(255,246,216,.6) 72px 74px)',
    nameCss: 'color:#fffbe8;text-shadow:0 0 24px #ffd76a,0 3px 6px #000' },
  lise: { line: '「炎紋啊，爆裂吧！」', color: 0xff6a1f, coreColor: 0xffe9a8, dimColor: 0x2a0614,
    dimAlpha: 0.40, windupMs: 250, hitstopMs: 120, shakePx: 7, flashAlpha: 0.45,
    stage2: 'double-seal-spiral-flame-pillar',
    speedCss: 'repeating-linear-gradient(115deg,transparent 0 34px,rgba(255,106,31,.55) 34px 37px,transparent 37px 72px,rgba(168,50,94,.6) 72px 74px)',
    nameCss: 'color:#fff0e0;text-shadow:0 0 24px #ff6a1f,0 3px 6px #000' },
};
export function heroSkillPlan(charId: string, skillName?: string) {
  const fx = HERO_SKILL_FX[charId];
  if (!fx || !skillName) return null;
  return { ...fx, phases: ['dim-windup', fx.stage2, 'hitstop-shake-flash'] as const };
}

// ===== #25-A 必殺三級分層（ultStyle 資料驅動，見 data/characters.json）=====
export interface UltStyleLike { tier: string; cutin: boolean; quote?: string; themeColor?: string; accentColor?: string; fxPreset?: string; cutinOffsetY?: number }
export const GENERIC_ULT: UltStyleLike = { tier: 'generic', cutin: false, quote: '', themeColor: '#b03a3a', accentColor: '#ffd76a', fxPreset: 'generic_crit', cutinOffsetY: 0 };
export function ultStyleOf(def?: { ultStyle?: UltStyleLike } | null): UltStyleLike { return def?.ultStyle ?? GENERIC_ULT; }
export function shouldShowCutIn(def?: { ultStyle?: UltStyleLike } | null): boolean {
  const u = ultStyleOf(def); return u.cutin && (u.tier === 'hero' || u.tier === 'boss');
}
/** #26-A6 金色台詞橫幅（chant banner）去重（純函式）：僅無 Cut-in 的必殺才顯示。
 * 有 Cut-in（hero/boss 且該擊 cutIn）台詞已在 Cut-in 呈現，禁再跳橫幅重複
 * （莉瑟「炎紋啊，爆裂吧！」Cut-in 與 chant 同句為根因）；雜魚/無 Cut-in 法師維持橫幅。
 * cutInFlag 未傳時以角色 ultStyle 推定 Cut-in 會顯示。 */
export function shouldShowChantBanner(
  def?: { ultStyle?: UltStyleLike } | null, cutInFlag?: boolean,
): boolean {
  const cutInShown = cutInFlag === undefined ? shouldShowCutIn(def) : cutInFlag && shouldShowCutIn(def);
  return !cutInShown;
}
export const STRIKE_RHYTHM = { windupMs: 145, strikeMs: 40, hitstopMs: 110, ghostLayers: 3, ghostAlphas: [0.38, 0.26, 0.16] } as const; // #25-B 尤特納不等速播幀
export const GENERIC_CRIT_FX = { redFlashMs: 150, hitstopMs: 100, shakePx: 6, color: 0xff2a2a } as const;
export const BOSS_ULT_FX = { dimColor: 0x2a0206, dimAlpha: 0.55, chargeMs: 240, hitstopMs: 150, shakePx: 11, color: 0xd81f2a, accent: 0xd8a83c } as const;
export const CUTIN_EASE = 'cubic-bezier(.22,1,.36,1)';
/** #25-A 騎兵待機外拉：衝鋒距離較步行站距拉長約45%。 */
export const CAVALRY_HOME_OFFSET_PX = 180;
export function cavalryChargePlan(baseGapPx: number) {
  const chargePx = baseGapPx + CAVALRY_HOME_OFFSET_PX;
  return { homeOffsetPx: CAVALRY_HOME_OFFSET_PX, chargePx, ratio: chargePx / baseGapPx, dust: true, speedLines: true };
}
/** #25-A2 騎兵同屏衝鋒佈局（巴頓根因修復）：舊模式B開場敵人在畫面外-490px、巴頓僅65%W，
 * 敵人形同隱形；模式A寬螢幕(1600)淨衝640<半舞台800。新佈局：騎兵起跑貼右緣(中心距邊150px)、
 * 守方同屏可見(alpha=1、中心16%W)、淨跑道=站距-standoff 恆>=半舞台（1280:651、1600:920、1680:991）。
 * standoff 預設274=騎兵槍必殺停步（普攻270更長）。左側騎兵鏡像。 */
export const CAVALRY_EDGE_MARGIN_PX = 110; // #25-A4 右緣起跑
export function cavalryChargeLayout(logicalW: number, chargerSide: 'left' | 'right', standoff = 274) {
  const chargerHomeX = chargerSide === 'right' ? logicalW - CAVALRY_EDGE_MARGIN_PX : CAVALRY_EDGE_MARGIN_PX;
  const defenderHomeX = chargerSide === 'right'
    ? Math.max(120, Math.round(logicalW * 0.10))
    : Math.min(logicalW - 120, Math.round(logicalW * 0.90));
  const gapPx = Math.abs(chargerHomeX - defenderHomeX);
  const runPx = gapPx - standoff;
  return {
    chargerHomeX, defenderHomeX, gapPx, runPx,
    defenderAlpha: 1 as const,
    defenderVisible: defenderHomeX >= 80 && defenderHomeX <= logicalW - 80,
    chargerAtEdge: chargerSide === 'right' ? chargerHomeX >= logicalW - 130 : chargerHomeX <= 130,
    runwayRatio: runPx / logicalW, runway60: runPx >= logicalW * 0.6,
    runwayAtLeastHalfStage: runPx >= logicalW / 2,
    dust: true, speedLines: true,
  };
}

/** #25-A4 攻擊後回位狀態機：存活且位移>4px一律回home（含擊殺，不原地停）；陣亡不回。 */
export type ReturnState = 'stay' | 'return-home' | 'dead';
export function returnStateAfterStrike(o: { actorDead: boolean; displacedPx: number }): ReturnState {
  if (o.actorDead) return 'dead';
  return Math.abs(o.displacedPx) > 4 ? 'return-home' : 'stay';
}
/** #25-A4 Cut-in台詞單一來源：具名全員有台詞，治療/必殺分流（蕾娜）。 */
export function cutInQuoteFor(charId: string, skillName: string, ultQuote?: string): string {
  if (charId === 'sister_mio' && skillName === '聖光奇蹟') return '「聖光奇蹟，癒合吧！」';
  if (ultQuote) return ultQuote;
  return `◆ ${skillName}`;
}
