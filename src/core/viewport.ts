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
  const half = terrainId === 'bridge' || terrainId === 'river' ? 255 : 340;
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
  let d = opts.weaponType === 'lance' ? 168 : opts.weaponType === 'axe' ? 156 : 150;
  if (opts.actorMounted) d = Math.max(d, 208); // 馬頭不穿進目標身體
  if (opts.targetMounted) d += 38;
  if (opts.skill) d += 8;
  return d;
}

/** 結算順序：EXP（含升級）必須在回地圖/金幣提示之前。 */
export const SETTLEMENT_ORDER = ['exp', 'levelup', 'return-map', 'gold'] as const;
