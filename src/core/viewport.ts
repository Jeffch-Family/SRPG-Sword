// 滿版響應式邏輯座標：高度固定 720，寬度依螢幕比例擴展（16:9=1280、20:9=1600、21:9=1680）。
export const LOGICAL_H = 720;
export const MIN_LOGICAL_W = 1280;
export const MAX_LOGICAL_W = 1680;

export function logicalWidthForViewport(clientW: number, clientH: number): number {
  if (!Number.isFinite(clientW) || !Number.isFinite(clientH) || clientW <= 0 || clientH <= 0) return MIN_LOGICAL_W;
  return Math.round(Math.max(MIN_LOGICAL_W, Math.min(MAX_LOGICAL_W, LOGICAL_H * clientW / clientH)));
}

/** 戰鬥站位中央安全區：寬螢幕只擴背景，雙方距離不被拉散。 */
export function battleHomeX(logicalW: number, side: 'left' | 'right', terrainId?: string): number {
  // 橋面背景是斜向木橋：站位收窄到橋面範圍內，禁止站在水邊石頭/橋外
  const half = terrainId === 'bridge' || terrainId === 'river' ? 280 : 365; // #13 中近景放大後站距外推
  return logicalW / 2 + (side === 'left' ? -half : half);
}

/** 各地形地面高度（邏輯座標）：橋面高於河面，避免角色站進河裡。 */
export function groundYForTerrain(terrainId: string): number {
  switch (terrainId) {
    case 'bridge': case 'river': return 472; // 木橋橋面中線（背景橋面約畫面65%高），雙方腳底同Y站在橋板上
    case 'fort': case 'gate': case 'wall': case 'village': return 596;
    case 'forest': return 606;
    default: return 612;
  }
}

/** 近戰停步距離：停在目標身前一個武器身位，騎兵/長槍更遠，避免重疊蓋住對方。 */
export function meleeStopDistance(opts: {
  actorMounted?: boolean; targetMounted?: boolean; weaponType?: string; skill?: boolean;
}): number {
  // #03 接觸距離：sprite 畫布 512 寬但可視身體僅約 90~190px（idle 量測），
  // strike 幀武器伸至可視寬 190~310px；停步須讓武器尖觸及受擊框邊緣。
  let d = opts.weaponType === 'lance' ? 160 : opts.weaponType === 'axe' ? 137 : 127; // #14 步兵放大後+28防肩膀穿模（劍127/斧137/槍160）
  if (opts.actorMounted) d = Math.max(d, opts.targetMounted ? 238 : 270); // #14 對步兵strike_low槍尖較長，停步270防馬頭壓臉；對騎乘238+64
  if (opts.targetMounted) d += 64; // 目標騎兵馬頭外推
  if (opts.skill) d += 4;
  return d;
}

/** 結算順序：EXP（含升級）必須在回地圖/金幣提示之前。 */
export const SETTLEMENT_ORDER = ['exp', 'levelup', 'return-map', 'gold'] as const;

export type BattleSide = 'left' | 'right';
/** 固定站位：敵方永遠左（面右）、我方永遠右（面左），不隨攻守翻轉；同陣營（補血）攻擊/治療者在右、受治療者在左。 */
export function battleSides(attackerFaction: string, defenderFaction: string): { attacker: BattleSide; defender: BattleSide } {
  if (attackerFaction === defenderFaction) return { attacker: 'right', defender: 'left' };
  return attackerFaction === 'player'
    ? { attacker: 'right', defender: 'left' }
    : { attacker: 'left', defender: 'right' };
}
export const facingForSide = (side: BattleSide): 1 | -1 => side === 'left' ? 1 : -1;

/** 每張戰鬥背景專屬左右地面線：木橋斜角左高右低貼橋面中線，其餘近水平。 */
export function groundYsForTerrain(terrainId: string): { leftGroundY: number; rightGroundY: number } {
  switch (terrainId) {
    case 'bridge': case 'river': return { leftGroundY: 452, rightGroundY: 492 };
    case 'fort': case 'gate': case 'wall': case 'village': return { leftGroundY: 592, rightGroundY: 600 };
    case 'forest': return { leftGroundY: 602, rightGroundY: 610 };
    default: return { leftGroundY: 608, rightGroundY: 616 };
  }
}
export const groundYForSide = (terrainId: string, side: BattleSide) =>
  side === 'left' ? groundYsForTerrain(terrainId).leftGroundY : groundYsForTerrain(terrainId).rightGroundY;

/** 腳底透明留白校正（邏輯px，往下補）：2026-12-22 量測 10 角色×8 幀 alpha bbox 底皆貼齊畫布底，留白 0。 */
export const FOOT_OFFSET_Y: Record<string, number> = {
  kai: 0, barton: 0, nia: 0, sister_mio: 0, lise: 0,
  soldier: 0, brigand: 0, enemy_archer: 0, enemy_mage: 0, boss_garem: 0,
};
export const footOffsetYFor = (charId: string) => FOOT_OFFSET_Y[charId] ?? 0;

/** 近戰停步 standoffPx：依雙方半寬＋武器身位，禁止貼臉/踩上對方。 */
export function standoffPx(opts: { actorWidth?: number; targetWidth?: number; actorMounted?: boolean; targetMounted?: boolean; weaponType?: string; skill?: boolean }): number {
  // 不再用整張畫布寬（512*縮放≈371px）推算，否則停步 >400px 必然揮空；
  // actorWidth/targetWidth 保留介面相容，實際以武器/騎乘接觸距離為準。
  void opts.actorWidth; void opts.targetWidth;
  return meleeStopDistance(opts);
}

/** #12 idle 幀 alpha bbox 真實可視高度（512x320 畫布，2026-12-22 量測）。 */
export const SPRITE_OPAQUE_HEIGHT: Record<string, number> = {
  kai: 320, barton: 306, nia: 283, sister_mio: 295, lise: 294,
  soldier: 309, brigand: 318, enemy_archer: 301, enemy_mage: 284, boss_garem: 313,
};
/** #13 騎士頭頂至馬蹄高度（排除高舉長槍）：barton idle 目視+列寬量測，頭頂y≈117、馬蹄y=320。 */
export const RIDER_HEAD_HEIGHT: Record<string, number> = { barton: 203 };
export const SPRITE_CANVAS_H = 320;
export const INFANTRY_VISUAL_H = 274; // #13 中近景：232*1.181，頭頂距HUD仍有餘裕
export const INFANTRY_CANVAS_H = INFANTRY_VISUAL_H;
export const MOUNTED_HEAD_VISUAL_H = 378; // 378/274 = 1.38x 步兵（馬蹄到騎士頭頂）
export const MOUNTED_VISUAL_H = MOUNTED_HEAD_VISUAL_H;
export const BOSS_VISUAL_H = 323; // 站立Boss約1.18x步兵
export const isMountedVisual = (charId: string, classId: string, movType?: string) =>
  charId !== 'boss_garem' && (movType === 'mounted' || classId === 'cavalier' || classId === 'knight'); // 葛雷姆圖為站立重裝騎士，非騎乘
/** 騎乘以「馬蹄到騎士頭頂」反推畫布高，長槍尖端另計更高。 */
export function battleCanvasHeight(charId: string, mounted: boolean, isBoss = false): number {
  const opaque = SPRITE_OPAQUE_HEIGHT[charId] ?? SPRITE_CANVAS_H;
  if (mounted) return Math.round(MOUNTED_HEAD_VISUAL_H * SPRITE_CANVAS_H / (RIDER_HEAD_HEIGHT[charId] ?? 203));
  if (isBoss) return Math.round(BOSS_VISUAL_H * SPRITE_CANVAS_H / opaque);
  return INFANTRY_CANVAS_H;
}
/** 含武器尖端的總可視高度。 */
export function battleVisualHeight(charId: string, mounted: boolean, isBoss = false): number {
  const opaque = SPRITE_OPAQUE_HEIGHT[charId] ?? SPRITE_CANVAS_H;
  return battleCanvasHeight(charId, mounted, isBoss) * opaque / SPRITE_CANVAS_H;
}
/** 騎乘單位馬蹄到騎士頭頂可視高度（步兵=總可視高度）。 */
export function battleHeadVisualHeight(charId: string, mounted: boolean, isBoss = false): number {
  if (!mounted) return battleVisualHeight(charId, false, isBoss);
  return battleCanvasHeight(charId, true) * (RIDER_HEAD_HEIGHT[charId] ?? 203) / SPRITE_CANVAS_H;
}

/** #14 騎士突刺幀分流：對步兵斜下俯刺strike_low（槍尖對胸口），對騎乘水平strike；禁旋轉整個sprite。 */
export function mountedStrikeFrame(actorMounted: boolean, targetMounted: boolean, hasStrikeLow: boolean): 'strike' | 'strike_low' {
  return actorMounted && !targetMounted && hasStrikeLow ? 'strike_low' : 'strike';
}
export const STRIKE_LOW_ANGLE_DEG = 25; // strike_low幀槍身斜下25°（22~28°規範內）
/** #14 傷害飄字安全Y：初始中心不得高於252（HUD底約130+上升63+半字高），騎兵高大也不撞SKILL/HIT列。 */
export const DAMAGE_FLOAT_MIN_Y = 252;
export function damageFloatY(groundY: number, height: number, dy = 0): number {
  const base = Math.max(300, groundY - Math.min(430, Math.max(320, height * 0.72)));
  return Math.max(DAMAGE_FLOAT_MIN_Y, base + dy);
}
