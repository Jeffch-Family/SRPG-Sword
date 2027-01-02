// 滿版響應式邏輯座標：高度固定 720，寬度依螢幕比例擴展（16:9=1280、20:9=1600、21:9=1680）。
export const LOGICAL_H = 720;
export const MIN_LOGICAL_W = 1280;
export const MAX_LOGICAL_W = 1680;

export function logicalWidthForViewport(clientW: number, clientH: number): number {
  if (!Number.isFinite(clientW) || !Number.isFinite(clientH) || clientW <= 0 || clientH <= 0) return MIN_LOGICAL_W;
  return Math.round(Math.max(MIN_LOGICAL_W, Math.min(MAX_LOGICAL_W, LOGICAL_H * clientW / clientH)));
}

/** 戰鬥站位中央安全區：寬螢幕只擴背景，雙方距離不被拉散。 */
/** #25-A5 遠距雙人同框站位：左14%/右86%，間距72%舞台。 */
export function rangedHomeX(logicalW:number, side:'left'|'right'){ return logicalW*(side==='left'?0.14:0.86); }
/**
 * #26-A 遠程全景 Pan（廢 dualBg 切鏡/隱藏人）：距離>=2 世界寬 2W，
 * 左右站位世界座標 14%/86%（=0.28W/1.72W），背景單張 2W 鏡像拼接，
 * 鏡頭平滑跟隨投射物、反擊同函數回拉，clamp 保證視口永遠落在世界內（0 黑邊），雙方全程 alpha=1。
 */
export const PAN_WORLD_RATIO = 2;
export const panWorldWidth = (logicalW: number) => logicalW * PAN_WORLD_RATIO;
export function panHomeX(logicalW: number, side: 'left' | 'right'): number {
  return panWorldWidth(logicalW) * (side === 'left' ? 0.14 : 0.86);
}
/** 鏡頭中心 clamp：視口 [camX-W/2, camX+W/2] ⊆ 世界 [0,2W]。 */
export function clampPanCamX(camX: number, logicalW: number): number {
  return Math.max(logicalW / 2, Math.min(panWorldWidth(logicalW) - logicalW / 2, camX));
}
export const panCamXForFocus = (focusX: number, logicalW: number) => clampPanCamX(focusX, logicalW);
export const panScreenX = (worldX: number, camX: number, logicalW: number) =>
  worldX - clampPanCamX(camX, logicalW) + logicalW / 2;
export function panViewportRange(camX: number, logicalW: number) {
  const c = clampPanCamX(camX, logicalW);
  const left = c - logicalW / 2, right = c + logicalW / 2;
  return { camX: c, left, right, covers: left >= 0 && right <= panWorldWidth(logicalW) };
}
/**
 * 投射物跟隨鏡頭：由 clamp(from) 平滑（smoothstep，兩端零速度）移至 clamp(to)。
 * 正向攻擊與反擊回拉共用同一函數（from/to 互換即回拉），任一 t 皆 clamp 無黑邊，
 * 投射物全程在畫面內（起點畫面 28%/72%、中點置中、終點 72%/28%）。
 */
export function panCamXAt(fromX: number, toX: number, t: number, logicalW: number): number {
  const k = Math.max(0, Math.min(1, t));
  const smooth = k * k * (3 - 2 * k);
  const a = clampPanCamX(fromX, logicalW), b = clampPanCamX(toX, logicalW);
  return clampPanCamX(a + (b - a) * smooth, logicalW);
}
/** Pan 飛行時長下限：世界距離拉長後維持可跟隨的投射速度（px/ms），短程維持原規格不變。 */
export function panFlightMs(baseMs: number, distPx: number, pxPerMs = 3.4): number {
  return Math.max(baseMs, Math.round(Math.abs(distPx) / pxPerMs));
}

export function battleHomeX(logicalW: number, side: 'left' | 'right', terrainId?: string): number {
  // 橋面背景是斜向木橋：站位收窄到橋面範圍內，禁止站在水邊石頭/橋外
  const half = terrainId === 'bridge' || terrainId === 'river' ? 280 : 365; // #13 中近景放大後站距外推
  return logicalW / 2 + (side === 'left' ? -half : half);
}

/** 各地形地面高度（邏輯座標）：#26-A3 木橋低視角全景橋面鋪滿68%~92%+，橋/河共用標準groundY，無特例偏移。 */
export function groundYForTerrain(terrainId: string): number {
  switch (terrainId) {
    case 'fort': case 'gate': case 'wall': case 'village': return 636;
    case 'forest': return 646;
    default: return 652;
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
    case 'fort': case 'gate': case 'wall': case 'village': return { leftGroundY: 632, rightGroundY: 640 };
    case 'forest': return { leftGroundY: 642, rightGroundY: 650 };
    default: return { leftGroundY: 648, rightGroundY: 656 };
  }
}
export const groundYForSide = (terrainId: string, side: BattleSide) =>
  side === 'left' ? groundYsForTerrain(terrainId).leftGroundY : groundYsForTerrain(terrainId).rightGroundY;

/** #26-A2 Top Safe-Zone：戰鬥精靈畫布頂不得進入 HUD 區（緊湊HUD底約118+餘裕14）。 */
export const BATTLE_TOP_SAFE_Y = 132;
/** W3-04 飛行／浮空單位戰鬥懸空基準（BATTLE_ANIM_SPEC y=290，相對 320px 畫布底上浮 30px 預留地面陰影）。 */
export const FLYING_HOVER_OFFSET_Y = 30;
/** 飛行／浮空單位清單（戰鬥懸空 y=290、地圖小人輕微浮動＋半透明地面陰影）。 */
export const FLYING_HOVER_CHAR_IDS = new Set([
  'evil_eye', 'harpy', 'banshee', 'dark_wyvern',
  'marcus', 'tsubasa', 'roland', 'serene', 'imperial_pegasus', 'demon_wyvern_rider',
]);
export function battleHoverOffsetY(charId: string, movType?: string): number {
  return movType === 'flying' || FLYING_HOVER_CHAR_IDS.has(charId) ? -FLYING_HOVER_OFFSET_Y : 0;
}
export function isFloatingMapUnit(charId: string, movType?: string): boolean {
  return movType === 'flying' || FLYING_HOVER_CHAR_IDS.has(charId);
}
/** 計算戰鬥精靈頂部與頂部 HUD 下緣間之實際留白（px）；ogre_beast 等大型巨獸須 ≥ 48px 不裁切血條。 */
export function battleHudHeadroom(groundY: number, canvasHeight: number, hudBottomY = 118, hoverOffsetY = 0): number {
  return (groundY + hoverOffsetY - canvasHeight) - hudBottomY;
}
export function topSafeClampGroundY(groundY: number, canvasHeight: number, safeY = BATTLE_TOP_SAFE_Y): number {
  return Math.max(groundY, safeY + canvasHeight); // 頂部越界時整體下移，腳底錨點不變形
}
/** #26-A3 原生2倍寬全景背景（aspect>2.2）：Pan直接鋪滿2W不鏡像拼接。 */
export const isPanoramaBg = (aspect: number) => aspect > 2.2;
export const fighterTopY = (groundY: number, canvasHeight: number) => groundY - canvasHeight;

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
  // #24-D docs版新幀 idle bbox 高
  kai: 312, barton: 318, nia: 270, sister_mio: 285, lise: 302, // 2026-12-26 audit6 idle bbox實測
  soldier: 240, // #25 新槍兵本體高（盔頂至腳底，矛尖不計；舊309含紅羽）
  brigand: 318, enemy_archer: 301, enemy_mage: 288, boss_garem: 312, mio: 312,
  ren: 273, silas: 286, tsukasa: 300, // Track B idle bbox實測（缺登錄時ren/silas戰鬥矮15%、黑羽騎乘預設203放大26%）
  ayaka: 288, // Ch.07 idle bbox實測（y=32..319）
};
/** #13 騎士頭頂至馬蹄高度（排除高舉長槍）：實測 512×320 idle.webp，防漏登退回 203 暴漲踩出畫面底緣。 */
export const RIDER_HEAD_HEIGHT: Record<string, number> = {
  barton: 272, tsukasa: 250, imperial_cavalier: 250,
  hayato: 276, gareth: 247, mars: 291, valhart: 292,
};
export const SPRITE_CANVAS_H = 320;
export const INFANTRY_VISUAL_H = 274; // #13 中近景：232*1.181，頭頂距HUD仍有餘裕
export const INFANTRY_CANVAS_H = INFANTRY_VISUAL_H;
export const MOUNTED_HEAD_VISUAL_H = 378; // 378/274 = 1.38x 步兵（馬蹄到騎士頭頂）
export const MOUNTED_VISUAL_H = MOUNTED_HEAD_VISUAL_H;
export const BOSS_VISUAL_H = 323; // 站立Boss約1.18x步兵
export const MOUNTED_MAP_CLASSES = new Set(['cavalier', 'great_knight', 'troubadour', 'paladin']);
/** 飛行坐騎職業（天馬／飛龍騎士）：地圖小人同騎兵採 256×240／104px（Boss 禁雙重放大）。 */
export const FLYING_MOUNT_CLASSES = new Set(['pegasus_knight', 'wyvern_rider']);
/** 大型巨獸／野生魔龍職業：地圖小人採 256×240／92–94px（介於步兵 81 與 Boss 104 間）。 */
export const GIANT_MAP_CLASSES = new Set(['monster_giant']);
export const DRAGON_MAP_CLASSES = new Set(['monster_dragon']);
/** 四足小型野獸 ID：地圖小人壓至 68px（64–72px）不跨格壓人。 */
export const QUADRUPED_MAP_IDS = new Set(['dire_wolf', 'jail_spider']);
export const isMountedVisual = (charId: string, classId: string, movType?: string) => {
  if (charId === 'boss_garem') return false; // 葛雷姆圖為站立重裝騎士，非騎乘
  if (movType !== undefined) return movType === 'mounted';
  return MOUNTED_MAP_CLASSES.has(classId);
};
/** 騎乘以「馬蹄到騎士頭頂」反推畫布高，長槍尖端另計更高。 */
/** #23-A-AllInOne 澪8幀精靈因薙刀留白放大1.27x（274→348），腳底anchor貼地、身高對齊蒼真/帝國弓兵。 */
export const MIO_BATTLE_SCALE = 1.08; // #23-B 歷史係數（#25 起改 opaque 正規化，不再單獨放大澪）
/** #25 + 2026-12-28 全作 6 級戰鬥體型係數（對步兵 274px 倍率，對齊 BATTLE_ANIM_SPEC.md）：
 * 四足野獸 0.82x｜步兵 0.94–1.03x｜天馬騎／覺醒魔王 1.30x｜魔獸巨人 1.32x｜魔龍／飛龍騎 1.35–1.36x。 */
export const HEIGHT_FACTOR: Record<string, number> = {
  nia: 0.94, kai: 1.03, mio: 0.97, sister_mio: 1.0,
  dire_wolf: 0.82, jail_spider: 0.82,
  marcus: 1.30, tsubasa: 1.30, imperial_pegasus: 1.30, kannazuki_awake: 1.30,
  ogre_beast: 1.32,
  dark_wyvern: 1.35, roland: 1.36, serene: 1.36, demon_wyvern_rider: 1.36,
};
/**
 * 逐幀體量正規化（2026-12-26 澪閃避突然變大張根因）：
 * 8 幀切圖時全員 opaque 高被強制拉齊（澪/蒼真全幀312、楓全幀270），
 * 但 dodge 是屈身跳躍姿勢，同體量本應矮於站姿 idle，拉齊等高＝整體放大。
 * 量測：dodge opaque 澪357x312/蒼真264x312/楓268x270，alpha 像素
 * 澪44k vs idle23k、蒼真40k vs 19k、楓32k vs 13k，頭部約 idle 的1.39倍。
 * 故三人 dodge 顯示縮放 x0.72（頭部與 idle 對齊，屈身高約站姿72%），
 * anchor(0.5,1) 腳底貼地不變。連帶檢查：三人 hurt 頭部與 idle 一致不縮；
 * 蕾娜/莉瑟 dodge 頭部與 idle 一致（alpha 30k/28k vs idle24k/23k）不縮；
 * 巴頓 dodge 與 run 幀體量一致且騎兵閃避實際派發 idle 幀，不縮。
 */
export const FRAME_VISUAL_SCALE: Record<string, Partial<Record<string, number>>> = {
  // kai windup x1.30：2026-12-26 刀長修正，長刃（劍身約身高55%）高舉使 opaque 高含刃尖，
  // 若不補償人物體量僅 idle 約65%（alpha 10.1k vs 舊 windup 19.0k）；x1.30 後 alpha 等效約17k、頭部與 idle 對齊，刃尖高出頭頂為預期。
  mio: { dodge: 0.72 }, kai: { dodge: 0.72, windup: 1.30 }, nia: { dodge: 0.72 },
};
export function frameVisualScale(charId: string, frame: string): number {
  return FRAME_VISUAL_SCALE[charId]?.[frame] ?? 1;
}
/**
 * 地圖小人顯示高度（2026-12-26 敵我統一）：敵軍像素小人約3.5頭身、
 * opaque 填滿畫布（204-246x240），顯示高94。我方舊小人厚塗細身約4頭身、
 * opaque 寬僅108-183，同高顯示體寬約敵軍一半。重繪我方為同像素風3.5頭身
 * 填滿畫布後，顯示高回歸敵軍基準94，僅依身高微調（楓158矮、巴頓騎馬高）。
 */
// #26-A2 小人分級：步兵微縮約13.5%（94->81基準，不跨格互擋）；騎兵/Boss 1.28x步兵（104）一眼可辨。
export const MAP_INFANTRY_H = 81;
export const MAP_CAVALRY_H = 104; // 81*1.28（騎兵／天馬騎／飛龍騎）
export const MAP_GIANT_H = 107;   // 大型步行巨獸（ogre_beast，Ch.05 總監 ALL PASS 定案高於騎兵 104px）
export const MAP_DRAGON_H = 92;   // 野生飛翼魔龍（dark_wyvern）
export const MAP_QUADRUPED_H = 68; // 四足小型野獸（dire_wolf／jail_spider）
export const MAP_BOSS_SCALE = 1.28;
/** 已於 MAP_SPRITE_H 採專屬定高之命名指揮官（不套用步兵 Boss 1.28x 雙重放大）。 */
export const NO_BOSS_SCALE_IDS = new Set(['makoto', 'onizuka', 'barto', 'gaius', 'homura']);
export const MAP_SPRITE_H: Record<string, number> = {
  kai: 83, mio: 82, nia: 77, sister_mio: 82, lise: 81, barton: MAP_CAVALRY_H,
  // 2026-12-28 實機比例校正：ren/silas 回歸標準步兵高（原 94px 視覺過大）；dire_wolf 四足橫幅收斂至 68px 不跨格壓人
  ren: 82, silas: 82, dire_wolf: 68,
  // Ch.05 總監 ALL PASS 顯示高定案（CH05_FIX_MANIFEST.md）：kotone 82、makoto 84、onizuka 90、barto 104
  kotone: 82, makoto: 84, onizuka: 90, barto: MAP_CAVALRY_H,
  // Ch.06 新角與魔物：jail_spider 68px（64–72px 紅線），dominic Boss 走 1.28x 步兵比例
  jail_spider: 68, kenta: 82, noah: 82, aurelia: 82, reina: 82, imperial_cleric: 81,
  // Ch.07 新角：ayaka 82、valhart／imperial_cavalier 騎乘 104（總監拍板維持騎乘版，Boss 不雙重放大）
  ayaka: 82, valhart: MAP_CAVALRY_H, imperial_cavalier: MAP_CAVALRY_H,
  // Ch.08 新角：gaius 步行大元帥 84、homura 83（禁 Boss 1.28x 雙重放大）、飛行坐騎 104
  gaius: 84, homura: 83, roland: MAP_CAVALRY_H, tsubasa: MAP_CAVALRY_H, imperial_pegasus: MAP_CAVALRY_H,
};
export function mapSpriteHeight(charId: string, classId?: string, isBoss = false, movType?: string): number {
  const isMountedOrFlyMount = (movType === 'mounted')
    || (!!classId && (MOUNTED_MAP_CLASSES.has(classId) || FLYING_MOUNT_CLASSES.has(classId)));
  const isGiant = !!classId && GIANT_MAP_CLASSES.has(classId);
  const isDragon = !!classId && DRAGON_MAP_CLASSES.has(classId);
  const isQuad = QUADRUPED_MAP_IDS.has(charId);
  const base = MAP_SPRITE_H[charId]
    ?? (isQuad ? MAP_QUADRUPED_H
      : isMountedOrFlyMount ? MAP_CAVALRY_H
      : isGiant ? MAP_GIANT_H
      : isDragon ? MAP_DRAGON_H
      : MAP_INFANTRY_H);
  // Boss 1.28x 僅一般步兵：騎兵／天馬／飛龍坐騎／巨獸／魔龍／專屬定高指揮官嚴禁雙重放大
  return base * (isBoss && !isMountedOrFlyMount && !isGiant && !isDragon && !NO_BOSS_SCALE_IDS.has(charId) ? MAP_BOSS_SCALE : 1);
}
export function battleCanvasHeight(charId: string, mounted: boolean, isBoss = false): number {
  const opaque = SPRITE_OPAQUE_HEIGHT[charId] ?? SPRITE_CANVAS_H;
  if (mounted) return Math.round(MOUNTED_HEAD_VISUAL_H * SPRITE_CANVAS_H / (RIDER_HEAD_HEIGHT[charId] ?? 203));
  const factor = HEIGHT_FACTOR[charId];
  if (isBoss) {
    // 飛行坐騎 Boss（桐生翼／塞蓮）或覺醒初代魔王若具高於 1.18x 的專屬體型倍率，以專屬倍率為準不縮回 323px
    const bossH = factor && factor * INFANTRY_VISUAL_H > BOSS_VISUAL_H ? INFANTRY_VISUAL_H * factor : BOSS_VISUAL_H;
    return Math.round(bossH * SPRITE_CANVAS_H / opaque);
  }
  // #25 依 SPRITE_OPAQUE_HEIGHT 正規化：畫布高反推使可視身高=274*身高係數
  // （舊制全員畫布274，楓 opaque264 可視僅226 偏小；正規化後楓312畫布/可視258）
  return Math.round(INFANTRY_VISUAL_H * (factor ?? 1) * SPRITE_CANVAS_H / opaque);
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
export const STRIKE_LOW_ANGLE_DEG = 18; // #16 strike_low夾槍腰肋斜下18°（12~18°規範，槍桿粗細同idle）
export const STRIKE_LOCK_MS = 135; // #16 命中火花+hitstop期間鎖定貫穿幀120~150ms，傷害數字/受擊後才收槍
/** #16 貼身迅捷突刺：騎兵與目標<260px（或模式B已收攏近中距）不助跑，壓肩120ms+前衝30~45px直接猛刺。 */
export const QUICK_THRUST = { maxDistPx: 260, pressMs: 120, lungePx: 38 } as const;
export function quickThrust(mounted: boolean, distPx: number, modeBClose = false): boolean {
  void modeBClose; return mounted && distPx < QUICK_THRUST.maxDistPx; // #25-B 追擊已回home距離大，禁modeBClose強制貼身戳空氣
}
/** #16 擊殺後原地煞停不倒車；未擊殺才後跳回位。 */
export function shouldRetreatAfterStrike(targetHpAfter: number): boolean { return targetHpAfter > 0; }
/** #16 同場同招第2次必殺Cut-in縮半長，避免貼身補刀節奏被打斷。 */
export function cutInDurationScale(sameSkillCount: number): number { return sameSkillCount >= 2 ? 0.5 : 1; }
export const SKILL_WAKE_ALPHA = 0.32; // #16 必殺金光尾流alpha0.25~0.40置身後，不糊馬身
/** #14 傷害飄字安全Y：初始中心不得高於252（HUD底約130+上升63+半字高），騎兵高大也不撞SKILL/HIT列。 */
export const DAMAGE_FLOAT_MIN_Y = 252;
export function damageFloatY(groundY: number, height: number, dy = 0): number {
  const base = Math.max(300, groundY - Math.min(430, Math.max(320, height * 0.72)));
  return Math.max(DAMAGE_FLOAT_MIN_Y, base + dy);
}

/** #15-v2 尤特納3模式鏡頭：A固定同框 / B騎兵寬幅滑鏡 / C遠程單側分鏡。 */
export type BattleCameraMode = 'A' | 'B' | 'C';
export const MODE_B_BG_RATIO = 2.0; // #17 寬幅跑道背景1.9~2.1W
export const MODE_B_WORLD_GAP = 1150; // #17 世界站距980~1150px（含木橋不壓縮）
export const MODE_B_CHARGE_MS = 730; // #17 680~780ms高速貫穿，淨衝約880px均速約1205px/s
/** #16 衝鋒曲線：前段平穩提速、中後段全力加速貫穿（導數遞增）。 */
export function modeBChargeEase(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  // 前25%加速至巡航速度，後75%等速貫穿（非慢動作拉長）：vmax=8/7，25%時進度1/7
  return x < 0.25 ? (16 / 7) * x * x : 1 / 7 + (8 / 7) * (x - 0.25);
}
export const MODE_B_CAM_FOLLOW = 0.78; // #17 鏡頭跟隨0.72~0.78，非100%鎖騎士（防跑步機感）
export const MODE_B_OPEN_ZOOM = 1.15; // 開場微推鏡：騎士x65%、敵中心左畫面外>=230px（16:9/20:9/21:9）
export const MODE_B_RUN_FRAME_MS = 90; // 跑幀交替85~100ms
export const MODE_B_GALLOP_BOB_PX = 6; // 騰躍起伏5~7px
export const MODE_B_GALLOP_PITCH_RAD = 0.03; // 俯仰振盪±0.03rad
export const MODE_B_BRAKE = { slidePx: 20, ms: 120 } as const; // 收招四蹄著地煞滑15~25px+揚塵120ms，禁人立幀
export const modeBScreenX = (worldX: number, camX: number, zoom: number, logicalW: number) =>
  (worldX - camX) * zoom + logicalW / 2;
/** #17 開場構圖：右側騎士x=65%W、左側敵在畫面外；左側攻擊者鏡像。 */
export function modeBOpening(logicalW: number, attackerSide: BattleSide) {
  const zoom = MODE_B_OPEN_ZOOM;
  const attackerX = modeBHomeX(logicalW, attackerSide);
  const defenderX = modeBHomeX(logicalW, attackerSide === 'right' ? 'left' : 'right');
  const targetScreenX = logicalW * (attackerSide === 'right' ? 0.65 : 0.35);
  const camX = attackerX - (targetScreenX - logicalW / 2) / zoom;
  return { camX, zoom, attackerScreenX: modeBScreenX(attackerX, camX, zoom, logicalW),
    defenderScreenX: modeBScreenX(defenderX, camX, zoom, logicalW) };
}
/** #17 鏡頭只跟騎士位移的78%：騎士在畫面上真實前進，敵被帶入接觸位。 */
export const modeBChargeCamTo = (camFrom: number, actorFrom: number, actorTo: number) =>
  camFrom + (actorTo - actorFrom) * MODE_B_CAM_FOLLOW;
export const MODE_B_COUNTER_GAP = 350; // 反擊/追擊近中交戰距320~380px，不倒車
export const MODE_B_HITSTOP_MS = 72; // 65~80ms
export function battleCameraMode(opts: {
  distance: number; attackerMounted: boolean; forceSingle?: boolean; attackerRangedOrMagic?: boolean;
}): BattleCameraMode {
  if (opts.distance >= 2 && !opts.forceSingle) return 'C';
  // B僅單背景1格且主動攻擊方騎乘近戰；步兵vs步兵、步兵先攻騎兵皆A中距同框
  if (opts.distance <= 1 && opts.attackerMounted && !opts.forceSingle && !opts.attackerRangedOrMagic) return 'B';
  return 'A';
}
export function modeBHomeX(logicalW: number, side: BattleSide): number {
  return logicalW / 2 + (side === 'left' ? -MODE_B_WORLD_GAP / 2 : MODE_B_WORLD_GAP / 2);
}
/**
 * #15-v2 clampCamera：cameraX為世界鏡頭中心，bg以畫面中心為軸鋪寬bgRatio*W。
 * 橫移+推鏡+震動疊加後總偏移嚴格clamp，16:9/20:9四邊0黑邊。
 * 回傳clamp後cameraX與root偏移（screen = world*zoom + offset，pivot=W/2）。
 */
export function clampCamera(cameraX: number, zoom: number, viewW: number, viewH: number,
  bgRatio = MODE_B_BG_RATIO, shakeX = 0, shakeY = 0, bgRatioY = bgRatio) {
  const z = Math.max(1, zoom);
  const maxOffsetX = Math.max(0, viewW * (bgRatio * z - 1) / 2);
  const maxOffsetY = Math.max(0, viewH * (bgRatioY * z - 1) / 2);
  const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  const offsetX = clamp((viewW / 2 - cameraX) * z + shakeX, maxOffsetX);
  const offsetY = clamp(shakeY, maxOffsetY);
  return {
    cameraX: viewW / 2 - (offsetX - shakeX) / z,
    offsetX, offsetY, maxOffsetX, maxOffsetY,
    // 背景覆蓋檢查：視口世界區間是否完全落在背景區間內
    coversViewport: Math.abs(offsetX) <= maxOffsetX + 1e-9 && Math.abs(offsetY) <= maxOffsetY + 1e-9,
  };
}
/** #15-v2 模式C法術強光閃爆：alpha0→0.92峰值切鏡→0散開（取代普通黑幕dip）。 */
export const MAGIC_FLASH = { peakAlpha: 0.32, riseMs: 140, fallMs: 190 } as const; // #23-B 降曝0.25–0.35，角色背景可見
export function magicFlashTransition(distance: number, isMagic: boolean): boolean {
  return isMagic && distance >= 2;
}
/** #15-v2 3格超遠程：高仰角射出/陡降貫穿+140ms飛行時間差；2格維持低弧。 */
export function rangedArcParams(distance: number) {
  if (distance >= 3) return { launchAngleDeg: 35, enterAngleDeg: 38, extraFlightMs: 140, highArc: true };
  return { launchAngleDeg: 8, enterAngleDeg: 8, extraFlightMs: 0, highArc: false };
}
/**
 * 投射軌跡單一來源（#25-A3 弓高速平射定案，取代 audit6 拋射大弧）。
 * 弓普攻=高速平射微弧 arcHeight 6px（距3+ 8px，規格4~8）；弓必殺 bowSkill=弧高0直線光束。
 * 解耦：飛投槍/手斧維持拋物線（斧旋轉）、魔法維持近直線小弧、月牙劍氣小弧，皆不受弓改版影響。
 * arcHeight 為全程拋物線峰高（邏輯px），dualBg 射出/入畫段以 risePx 銜接同一條弧（弓 risePx=arcHeight 近水平）。
 * 飛行時間/光軌/破空環/頓幀單一來源 ARCHER_FX（src/render/skillFx.ts）。
 */
export type ProjectileKind = 'bow' | 'bowSkill' | 'magic' | 'lance' | 'axe' | 'crescent' | 'other';
export function projectileTrajectory(kind: ProjectileKind, distance: number) {
  const far = distance >= 3;
  switch (kind) {
    case 'bow': return { arcHeight: far ? 18 : 14, risePx: far ? 18 : 14, spinTurns: 0 }; // #25-A5 普攻淺弧14~18px（必殺仍0）
    case 'bowSkill': return { arcHeight: 0, risePx: 0, spinTurns: 0 }; // #25-A3 必殺弧0直線
    case 'lance': return { arcHeight: far ? 120 : 82, risePx: far ? 120 : 76, spinTurns: 0 };
    case 'axe': return { arcHeight: far ? 105 : 70, risePx: far ? 105 : 64, spinTurns: 2.5 };
    case 'magic': return { arcHeight: far ? 18 : 12, risePx: far ? 18 : 10, spinTurns: 0 };
    case 'crescent': return { arcHeight: 36, risePx: 32, spinTurns: 0 };
    default: return { arcHeight: 24, risePx: 20, spinTurns: 0 };
  }
}
/** 拋物線取點：y=線性-4*h*k*(1-k)；angle 為前進方向切線角（弧度，上射為負），
 *  顯示 rotation = facing * angle（圖形朝 +x、scale.x=facing）。 */
export function projectilePoint(x0: number, y0: number, x1: number, y1: number, t: number, arcHeight: number) {
  const k = Math.max(0, Math.min(1, t));
  const x = x0 + (x1 - x0) * k;
  const y = y0 + (y1 - y0) * k - 4 * arcHeight * k * (1 - k);
  const angle = Math.atan2((y1 - y0) - 4 * arcHeight * (1 - 2 * k), Math.abs(x1 - x0) || 1);
  return { x, y, angle };
}
/** #15-v2 HP滾動：傷220~280ms、治療380~450ms，單調且終值精準=targetHpAfter。 */
export const HP_ROLL_MS = { damage: 250, heal: 420 } as const;
export function hpRollValue(from: number, to: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  if (k >= 1) return Math.max(0, Math.round(to));
  const v = Math.round(from + (to - from) * k);
  // 單調防護：扣血不逆增、回血不倒退
  return Math.max(0, to < from ? Math.min(from, Math.max(to, v)) : Math.max(from, Math.min(to, v)));
}
/** #15-v2 步兵必殺蓄力戰氣：紫紅/青白剪影脈動~200ms。 */
export const INFANTRY_SKILL_AURA = { ms: 200, colors: [0xd84dff, 0xbfeaff] as const } as const;

/** #22-v7 全幅滿版：取消左右大留白，僅扣極細頂欄38/底緣34（CSS px），格子放大後拖曳捲動。 */
export const MAP_SAFE_PADS = { padTop: 38, padBottom: 34, padLeft: 8, padRight: 8 } as const;
export const MAP_FULLBLEED_ZOOM = 1.38; // 相對 v6 高度fit放大38%（規格30~45%），超高部分以平移捲動抵達全列
export const MAP_SCROLL_MARGIN_TILES = 1.5;
/**
 * 將完整地圖（預設 16×12 格、960×720 邏輯 px）等比縮放進四邊安全區。
 * 回傳 world 容器 scale/position（screenLogical = world*scale + position）與 CSS 顯示矩形；
 * 地圖整張可見時無需捲動，scrollMarginTiles 保留 +1.5 格捲動邊界餘量規格。
 */
export function mapViewportFit(opts: {
  logicalW: number; logicalH?: number; cssW: number; cssH: number;
  mapW?: number; mapH?: number; mapCenterX?: number; mapCenterY?: number;
}) {
  const logicalH = opts.logicalH ?? LOGICAL_H;
  const mapW = opts.mapW ?? 960, mapH = opts.mapH ?? 720;
  const cssScale = Math.min(opts.cssW / opts.logicalW, opts.cssH / logicalH) || 1;
  const pad = {
    top: MAP_SAFE_PADS.padTop / cssScale, bottom: MAP_SAFE_PADS.padBottom / cssScale,
    left: MAP_SAFE_PADS.padLeft / cssScale, right: MAP_SAFE_PADS.padRight / cssScale,
  };
  const availW = Math.max(1, opts.logicalW - pad.left - pad.right);
  const availH = Math.max(1, logicalH - pad.top - pad.bottom);
  const scale = Math.min(availW / mapW, availH / mapH) * MAP_FULLBLEED_ZOOM; // #22-v7 全幅放大，rect可超出安全區、由pan clamp捲動
  const displayW = mapW * scale, displayH = mapH * scale;
  const rectX = pad.left + (availW - displayW) / 2;
  const rectY = pad.top + (availH - displayH) / 2;
  const centerX = opts.mapCenterX ?? mapW / 2, centerY = opts.mapCenterY ?? mapH / 2;
  return {
    scale, cssScale, pads: { ...MAP_SAFE_PADS }, scrollMarginTiles: MAP_SCROLL_MARGIN_TILES,
    rect: { x: rectX, y: rectY, width: displayW, height: displayH },
    availRect: { x: pad.left, y: pad.top, width: availW, height: availH }, zoom: MAP_FULLBLEED_ZOOM,
    cssRect: { x: rectX * cssScale, y: rectY * cssScale, width: displayW * cssScale, height: displayH * cssScale },
    position: { x: rectX + displayW / 2 - centerX * scale, y: rectY + displayH / 2 - centerY * scale },
  };
}
/** #22-v6 行動選單只輸出當下可用指令（灰掉的治療/傷藥不佔位）。 */
export function availableCommandLabels(opts: {
  canAttack: boolean; canHeal: boolean; hasHealItem: boolean; hp: number; maxHp: number;
}): string[] {
  const labels: string[] = [];
  if (opts.canAttack) labels.push('攻擊');
  if (opts.canHeal) labels.push('治療');
  if (opts.hasHealItem && opts.hp < opts.maxHp) labels.push('傷藥');
  labels.push('待機', '取消');
  return labels;
}
/** #22-v6 出擊編成標籤：已上場=出擊中，未上場=待命。 */
export const deploymentStatusLabel = (deployed: boolean) => deployed ? '出擊中' : '待命';
/** #22-v6 補師無合法攻擊武器點敵的明確提示（不進分裂狀態）。 */
export const NO_ATTACK_WEAPON_MESSAGE = '無可用攻擊武器';

/** #22-v7 地圖平移 clamp：地圖大於安全區時，任一邊皆可拉齊安全區邊（全列/全欄可達）；較小時置中不漂移。 */
export function clampMapPan(pan: { x: number; y: number }, fit: ReturnType<typeof mapViewportFit>) {
  const axis = (v: number, rectPos: number, rectSize: number, availPos: number, availSize: number) => {
    if (rectSize <= availSize) return 0;
    const lo = availPos + availSize - (rectPos + rectSize); // 拉到底/右邊
    const hi = availPos - rectPos; // 拉到頂/左邊
    return Math.max(lo, Math.min(hi, v));
  };
  return {
    x: axis(pan.x, fit.rect.x, fit.rect.width, fit.availRect.x, fit.availRect.width),
    y: axis(pan.y, fit.rect.y, fit.rect.height, fit.availRect.y, fit.availRect.height),
  };
}
/** #22-v7 隊伍抽屜模型：預設收合、待行人數（存活未行動）、全員動完轉灰。 */
export function partyDrawerModel(units: { faction: string; alive: boolean; acted: boolean }[]) {
  const party = units.filter((u) => u.faction === 'player');
  const alive = party.filter((u) => u.alive);
  const pending = alive.filter((u) => !u.acted).length;
  return { total: party.length, alive: alive.length, pending, allDone: alive.length > 0 && pending === 0,
    label: `隊伍 ${alive.length}/${party.length}`, pendingLabel: `待行 ${pending}` };
}
/** #22-v7 速查卡 LV/MV 獨立單行（姓名下方，永不被頭像吃字）。 */
export const quickCardLevelLine = (level: number, mov: number) => `LV ${level}　MV ${mov}`;
/** #22-v7 地形條完整字串（迴避+0/村莊回復+20% 不截斷）。 */
export function terrainInfoText(t: { name: string; defBonus: number; avoidBonus: number; healPercent?: number; damagePerTurn?: number; moveHint?: string }): string {
  const sgn = (n: number) => `${n >= 0 ? '+' : ''}${n}`;
  return `${t.name}｜物防 ${sgn(t.defBonus)}｜迴避 ${sgn(t.avoidBonus)}${t.healPercent ? `｜回復 +${t.healPercent}%` : ''}${t.damagePerTurn ? `｜灼傷 -${t.damagePerTurn} HP/回合` : ''}${t.moveHint ? `｜${t.moveHint}` : ''}`;
}
/** #22-v7 治療 HUD 顯示完整治療力，跳字顯示有效量（滿血截斷 min）。 */
export function healDisplay(full: number, effective: number) {
  return { hudAmount: full, floatAmount: Math.min(full, effective), capped: effective < full };
}

/** #22-v8 後悔點敵：有合法攻擊武器且找得到落腳格才一鍵攻擊，否則取消選取改檢視敵人（不跳錯誤鎖死）。 */
export type RegretEnemyDecision = 'smart-attack' | 'inspect-enemy';
export function regretEnemyDecision(hasAttackWeapon: boolean, hasApproachTile: boolean): RegretEnemyDecision {
  return hasAttackWeapon && hasApproachTile ? 'smart-attack' : 'inspect-enemy';
}
/** #22-v8 選中後點空地：移動範圍內=移動，範圍外=立即取消選取回自由待機。 */
export const emptyTileDecision = (inMoveRange: boolean): 'move' | 'deselect' => inMoveRange ? 'move' : 'deselect';
/** #22-v8 地圖點擊開詳細頁鎖定：行動選單(command)/目標選取(target)期間禁止，避免干擾流程卡死。 */
export function detailOpenAllowed(mode: string): boolean {
  return mode === 'idle' || mode === 'move';
}
/** #22-v8 Toast 顯示閘門：VN 對話與戰前預測期間一律隱藏（金幣浮標不蓋立繪、選擇攻擊目標不殘留預測卡頂）。 */
export function toastAllowedIn(mode: string): boolean {
  return mode !== 'dialogue' && mode !== 'forecast';
}
/** #22-v8 螢幕邏輯座標→地圖格（與 MapScene.screenToTile 同源，resize 後以新 fit 反解零偏移）。 */
export function screenToTileCoords(px: number, py: number, fitX: number, fitY: number, scale: number,
  mapX: number, mapY: number, tile = 60): { gx: number; gy: number } {
  return { gx: Math.floor(((px - fitX) / scale - mapX) / tile), gy: Math.floor(((py - fitY) / scale - mapY) / tile) };
}
/**
 * #22-v10 戰鬥背景暖紫暮霞（真正作用在每張背景 sprite 上，dualBg 兩端各自帶漸層）：
 * 舊版木橋 tint 0xd8c4dc 乘色幾乎不改天藍、覆層 alpha .10 太淡，實機仍正午藍天。
 * 新版：暖橙紫 tint 壓藍 + 天空漸層覆層（頂 skyAlpha → 底 duskAlpha），
 * 木橋 .44→.10、森林 .36→.12、平原/要塞 .20→.08；只在 bgLayer，角色/特效不壓暗、不抹黑。
 */
export interface BattleBgGrade { tint: number; duskAlpha: number; skyAlpha: number; skyColor: number; brightness: number }
export function battleBgGrade(terrainId: string): BattleBgGrade {
  // #23-A-Fix 新暗黑奇幻背景本身已是暮色，停用舊暖紫染色/天空覆層，避免雙重染色看不清
  const tint = 0xffffff;
  const skyAlpha = 0.05;
  const duskAlpha = 0.03;
  const skyColor = 0x2a2438;
  const brightness = (((tint >> 16) & 255) + ((tint >> 8) & 255) + (tint & 255)) / (3 * 255);
  return { tint, duskAlpha, skyAlpha, skyColor, brightness };
}
/** #22-v8 戰場氛圍暗角預設減弱 40%（輕柔模式）：一般 .22→.132、Boss/必殺 .36→.216、法術 .42(封頂.36)→.252。 */
export const VIGNETTE_STRENGTH = { normal: 0.132, boss: 0.216, skill: 0.216, magic: 0.252 } as const;
