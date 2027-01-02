// #23-A 新版立繪：標準 Vite 靜態模組 import（assetsInlineLimit=4096，不 inline 進主 JS）。
// 8 張皆為使用者提供的 864×1152 RGBA WebP（3:4 透明去背），原檔保留不改內容。
import lise from './portraits/lise.webp';
import { HERO_PORTRAITS } from './heroPortraits'; // #24-E Style Lock 尚未翻新之舊立繪內嵌覆寫
import { FACE_CROPS } from './faceCrops'; // #26-A7 真臉部裁切圖
import { resolveSpriteCharId } from './externalAssets';

/** charId → 新版立繪 URL（內部 id 不變：kai=蒼真、nia=楓、sister_mio=蕾娜、boss_garem=葛雷姆）。 */
export const NEW_PORTRAITS: Record<string, string> = {
  lise,
  soldier: 'assets/portraits/soldier.webp', // 帝國槍兵
  enemy_archer: 'assets/portraits/enemy_archer.webp',
  brigand: 'assets/portraits/brigand.webp',
  enemy_mage: 'assets/portraits/enemy_mage.webp',
  ren: 'assets/portraits/ren.webp', silas: 'assets/portraits/silas.webp', tsukasa: 'assets/portraits/tsukasa.webp',
  riku: 'assets/portraits/riku.webp', suzu: 'assets/portraits/suzu.webp', elena: 'assets/portraits/elena.webp', viktor: 'assets/portraits/viktor.webp',
  hayato: 'assets/portraits/hayato.webp', gareth: 'assets/portraits/gareth.webp', lilith: 'assets/portraits/lilith.webp',
  mars: 'assets/portraits/mars.webp', saku: 'assets/portraits/saku.webp',
  demon_shaman: 'assets/portraits/demon_shaman.webp', harpy: 'assets/portraits/harpy.webp',
  demon_warrior: 'assets/portraits/demon_warrior.webp', demon_archer: 'assets/portraits/demon_archer.webp',
  demon_dark_knight: 'assets/portraits/demon_dark_knight.webp', dark_wyvern: 'assets/portraits/dark_wyvern.webp',
  dire_wolf: 'assets/portraits/dire_wolf.webp', skeleton: 'assets/portraits/skeleton.webp',
  kotone: 'assets/portraits/kotone.webp', marcus: 'assets/portraits/marcus.webp',
  makoto: 'assets/portraits/makoto.webp', onizuka: 'assets/portraits/onizuka.webp',
  barto: 'assets/portraits/barto.webp', evil_eye: 'assets/portraits/evil_eye.webp',
  ogre_beast: 'assets/portraits/ogre_beast.webp', supply_cart: 'assets/map/supply_cart.webp',
  kenta: 'assets/portraits/kenta.webp', noah: 'assets/portraits/noah.webp',
  aurelia: 'assets/portraits/aurelia.webp', reina: 'assets/portraits/reina.webp',
  dominic: 'assets/portraits/dominic.webp', imperial_cleric: 'assets/portraits/imperial_cleric.webp',
  jail_spider: 'assets/portraits/jail_spider.webp',
  ayaka: 'assets/portraits/ayaka.webp',
  valhart: 'assets/portraits/valhart.webp',
  imperial_cavalier: 'assets/portraits/imperial_cavalier.webp',
  roland: 'assets/portraits/roland.webp',
  tsubasa: 'assets/portraits/tsubasa.webp',
  gaius: 'assets/portraits/gaius.webp',
  homura: 'assets/portraits/homura.webp',
  imperial_pegasus: 'assets/portraits/imperial_pegasus.webp',
  ...HERO_PORTRAITS, // #24-E 尚未翻新之舊核心角色（lise，待 Batch 4–5）
  // 2027-01-02 全作 B 版翻新 Batch 1 & 3：外部 WebP 優先覆寫舊內嵌 base64（解除 kai/mio/barton/shiori/nia/sister_mio/boss_garem 內嵌覆寫）
  kai: 'assets/portraits/kai.webp',
  mio: 'assets/portraits/mio.webp',
  barton: 'assets/portraits/barton.webp',
  shiori: 'assets/portraits/shiori.webp',
  nia: 'assets/portraits/nia.webp',
  sister_mio: 'assets/portraits/sister_mio.webp',
  boss_garem: 'assets/portraits/boss_garem.webp',
};

/** #23-G 單一權威錨點表：每位角色獨立 {x,y,scale}，禁止共用水平偏移。
 * x=源圖臉部中軸（雙眼/鼻樑，逐張量測 864×1152 原圖）、y=眼線、scale=小頭像放大。
 * 所有介面裁切窗皆以 x 為中心、容器 object-position 歸零 50%，臉必落容器水平中心，
 * 改一人不影響他人。detailScale/topPad/cutIn* 併入同表，舊 PORTRAIT_FOCUS/DETAIL 表廢除。 */
export interface CharacterPortraitAnchor {
  x: number; y: number; scale: number;
  /** 小頭像裁切框 Y 下移 %（巴頓/蒼真避免頭頂貼邊，僅影響本人） */
  shiftY?: number;
  /** #23-H 小頭像（face 視圖）專屬臉部中軸覆寫：僅 kai 使用。
   * 蒼真鼻樑實測在源圖 54%，以 x=0.505 裁切臉偏右；faceX=0.54 只移 face 裁窗。 */
  faceX?: number;
  /** #23-H2 詳細頁/戰前預覽專屬臉部中軸覆寫：僅 kai 使用（實機截圖兩處臉仍偏右，
   * 同因裁窗中心 0.505≠鼻樑 0.54）；detailX/bustX=0.54 只移該兩視圖裁窗，
   * x（cutin）與其他角色不受影響。 */
  detailX?: number; bustX?: number;
  detailScale: number; topPad: number;
  dialogueScale: number; cutInWidthCqh: number; cutInPosY: number;
  defaultFacing: 'left' | 'right';
}
export const CHARACTER_PORTRAIT_ANCHOR: Record<string, CharacterPortraitAnchor> = {
  kai:        { x: 0.531, y: 0.130, scale: 1.35, shiftY: 3.5, detailScale: 1.06, topPad: 10, dialogueScale: 1.12, cutInWidthCqh: 180, cutInPosY: 10.0, defaultFacing: 'right' }, // #24-E 新立繪臉.48/.13
  mio:        { x: 0.506, y: 0.140, scale: 1.35, detailScale: 1.06, topPad: 10, dialogueScale: 1.12, cutInWidthCqh: 180, cutInPosY: 11.0, defaultFacing: 'right' }, // #24-E 臉409,196
  nia:        { x: 0.545, y: 0.132, scale: 1.32, detailScale: 0.96, topPad: 13, dialogueScale: 1.12, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'right' }, // 2026-12-26破損學生服新立繪臉.545/.132 // #24-E 臉439,203 Cut-in嘴完整
  shiori:     { x: 0.506, y: 0.160, scale: 1.30, detailScale: 1.06, topPad: 10, dialogueScale: 1.12, cutInWidthCqh: 180, cutInPosY: 12.0, defaultFacing: 'right' }, // 2026-12-26 STYLE_LOCK重修臉.506/.160
  barton:     { x: 0.470, y: 0.155, scale: 1.18, shiftY: 6, detailScale: 1.00, topPad: 10, dialogueScale: 1.10, cutInWidthCqh: 200, cutInPosY: 12.3, defaultFacing: 'right' }, // #24-E 臉406,179
  sister_mio: { x: 0.478, y: 0.145, scale: 1.00, detailScale: 1.12, topPad: 10, dialogueScale: 1.10, cutInWidthCqh: 180, cutInPosY: 11.7, defaultFacing: 'right' }, // #24-E 臉413,167
  lise:       { x: 0.52, y: 0.104, scale: 1.00, detailScale: 1.02, topPad: 10, dialogueScale: 1.10, cutInWidthCqh: 180, cutInPosY: 6.8, defaultFacing: 'right' }, // 2026-12-26白皙膚色新立繪臉.52/.104 // #24-E 臉418,120
  boss_garem: { x: 0.495, y: 0.150, scale: 1.00, detailScale: 1.00, topPad: 10, dialogueScale: 1.10, cutInWidthCqh: 208, cutInPosY: 11.0, defaultFacing: 'left' },
  soldier:      { x: 0.50,  y: 0.130, scale: 1.00, detailScale: 1.00, topPad: 10, dialogueScale: 1.10, cutInWidthCqh: 196, cutInPosY: 9.0, defaultFacing: 'right' },
  enemy_archer: { x: 0.475, y: 0.120, scale: 1.00, detailScale: 1.00, topPad: 10, dialogueScale: 1.10, cutInWidthCqh: 196, cutInPosY: 8.0, defaultFacing: 'right' },
  brigand:      { x: 0.49,  y: 0.110, scale: 1.00, detailScale: 1.00, topPad: 10, dialogueScale: 1.10, cutInWidthCqh: 196, cutInPosY: 6.5, defaultFacing: 'right' },
  enemy_mage:   { x: 0.50,  y: 0.130, scale: 1.00, detailScale: 1.00, topPad: 10, dialogueScale: 1.10, cutInWidthCqh: 196, cutInPosY: 9.0, defaultFacing: 'right' },
  // Track B 新角源圖為腰上半身大圖（人物佔寬~73%，舊角~45%），錨點逐張量測臉中軸/眼線；
  // detailScale/scale/dialogueScale 須小於舊角，否則資訊欄頭像比舊角大近一倍（2026-12-27 錄影驗收）。
  ren:     { x: 0.446, y: 0.160, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 12.0, defaultFacing: 'right' },
  silas:   { x: 0.544, y: 0.180, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 14.4, defaultFacing: 'right' },
  tsukasa: { x: 0.463, y: 0.190, scale: 0.95, shiftY: 5, detailScale: 0.64, topPad: 12, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 15.6, defaultFacing: 'left' },
  // Ch.03 新角全身立繪（人物佔寬~70%），錨點依臉部裁切量測
  riku:   { x: 0.47, y: 0.130, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 7.0, defaultFacing: 'right' },
  suzu:   { x: 0.47, y: 0.170, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 12.0, defaultFacing: 'right' },
  elena:  { x: 0.52, y: 0.150, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.6, defaultFacing: 'right' },
  viktor: { x: 0.52, y: 0.130, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 7.0, defaultFacing: 'left' },
  // Ch.04 新角與魔王軍魔物全身立繪（864×1152），錨點通過 Cut-in 眼線幾何校驗
  hayato:            { x: 0.48, y: 0.140, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.0, defaultFacing: 'right' },
  gareth:            { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'right' },
  lilith:            { x: 0.49, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'right' },
  mars:              { x: 0.50, y: 0.150, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 10.0, defaultFacing: 'left' },
  saku:              { x: 0.46, y: 0.140, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.0, defaultFacing: 'left' },
  demon_shaman:      { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  harpy:             { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  demon_warrior:     { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  demon_archer:      { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  demon_dark_knight: { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  dark_wyvern:       { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  dire_wolf:         { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  skeleton:          { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  // Ch.05 新角與魔王軍魔物全身立繪（864×1152）＋補給馬車
  kotone:            { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'right' },
  marcus:            { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'right' },
  supply_cart:       { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'right' },
  makoto:            { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  onizuka:           { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  barto:             { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  evil_eye:          { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  ogre_beast:        { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  // Ch.06 新角與監牢魔物全身立繪（864×1152）
  kenta:             { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'right' },
  noah:              { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'right' },
  aurelia:           { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  reina:             { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  dominic:           { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  imperial_cleric:   { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  jail_spider:       { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  // Ch.07 新角與宿敵 #3（864×1152）
  ayaka:             { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'right' },
  valhart:           { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  imperial_cavalier: { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  // Ch.08 新角與雙星大平原會戰單位（864×1152）
  roland:            { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'right' },
  tsubasa:           { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  gaius:             { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  homura:            { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
  imperial_pegasus:  { x: 0.50, y: 0.145, scale: 0.95, detailScale: 0.64, topPad: 14, dialogueScale: 0.88, cutInWidthCqh: 180, cutInPosY: 9.5, defaultFacing: 'left' },
};

export const portraitFor = (charId: string): string | undefined =>
  NEW_PORTRAITS[charId] ?? NEW_PORTRAITS[resolveSpriteCharId(charId)];
/** #26-A7 軍議/隊伍側欄臉部特寫：實體裁切圖優先，缺圖退立繪。 */
export const faceCropFor = (charId: string): string | undefined =>
  FACE_CROPS[charId] ?? FACE_CROPS[resolveSpriteCharId(charId)] ?? portraitFor(charId);
export const anchorFor = (charId: string): CharacterPortraitAnchor =>
  CHARACTER_PORTRAIT_ANCHOR[charId]
  ?? CHARACTER_PORTRAIT_ANCHOR[resolveSpriteCharId(charId)]
  ?? { x: 0.5, y: 0.12, scale: 1, detailScale: 1, topPad: 10, dialogueScale: 1.1, cutInWidthCqh: 110, cutInPosY: 5, defaultFacing: 'right' as const };

export type PortraitView = 'face' | 'prepFace' | 'detail' | 'dialogue' | 'cutin' | 'bust';

/** 裁切窗水平置中於錨點 x（clamp 防出界），回傳左右 inset%。 */
export function cropInsetsX(xPct: number, boxW: number): { left: number; right: number } {
  const left = Math.max(0, Math.min(100 - boxW, xPct - boxW / 2));
  return { left, right: 100 - left - boxW };
}

/** 依視圖產生 inline style（#23-G 錨點架構）：裁切窗以本人 x 為中心，
 * object-position 水平一律 50% 歸零，臉落容器中心；無任何共用水平偏移。 */
export function portraitStyle(charId: string, view: PortraitView): string {
  const a = anchorFor(charId);
  const x = a.x * 100;
  const y = a.y * 100;
  const fmt = (n: number) => Math.round(n * 10) / 10;
  switch (view) {
    case 'detail': {
      const boxH = 58 / a.detailScale;
      const boxW = Math.min(100, 88 / a.detailScale);
      const top = Math.max(0, y - a.topPad);
      const { left, right } = cropInsetsX((a.detailX ?? a.x) * 100, boxW); // #23-H2 僅 kai detailX 覆寫
      return `object-fit:cover;object-position:50% 50%;object-view-box:inset(${fmt(top)}% ${fmt(right)}% ${fmt(Math.max(0, 100 - top - boxH))}% ${fmt(left)}%)`;
    }
    case 'dialogue':
      return `object-fit:contain;object-position:50% 100%;object-view-box:inset(0% 0% 36% 0%);--dlg-scale:${a.dialogueScale}`;
    case 'bust': {
      const { left, right } = cropInsetsX((a.bustX ?? a.x) * 100, 64); // #23-H2 僅 kai bustX 覆寫
      return `object-fit:cover;object-position:50% 50%;object-view-box:inset(${fmt(Math.max(0, y - 11))}% ${fmt(right)}% ${fmt(Math.max(0, 100 - (y + 27)))}% ${fmt(left)}%)`;
    }
    case 'cutin':
      const cx = a.detailX !== undefined ? a.detailX * 100 : x; // #24-C Cut-in 臉中軸（蒼真 detailX .54，避免偏右）
      return `--ci-x:${fmt(cx)}%;--ci-y:${a.cutInPosY}%;--ci-w:min(${a.cutInWidthCqh}cqh,118cqw);object-fit:cover;object-position:${fmt(cx)}% ${a.cutInPosY}%`;
    case 'prepFace': {
      // #26-A5.2 軍議頭像臉部特寫：裁窗收緊至 25/scale（臉佔框75%以上），
      // 窗頂上移含髮頂（0.42係數逐人目視驗證蒼真/巴頓/楓/蕾娜/澪）
      const boxH = 25 / a.scale;
      const boxW = boxH * 1.15;
      const { left, right } = cropInsetsX((a.faceX ?? a.x) * 100, boxW);
      const top = Math.max(0, Math.min(100 - boxH, y - boxH * 0.42 + (a.shiftY ?? 0) * 0.5));
      return `object-fit:cover;object-position:50% 50%;object-view-box:inset(${fmt(top)}% ${fmt(right)}% ${fmt(100 - top - boxH)}% ${fmt(left)}%)`;
    }
    default: {
      const boxH = 38 / a.scale;
      const boxW = boxH * 1.15;
      const { left, right } = cropInsetsX((a.faceX ?? a.x) * 100, boxW); // #23-H 僅 kai faceX 覆寫
      const top = Math.max(0, Math.min(100 - boxH, y - boxH * 0.30 + (a.shiftY ?? 0)));
      return `object-fit:cover;object-position:50% 50%;object-view-box:inset(${fmt(top)}% ${fmt(right)}% ${fmt(100 - top - boxH)}% ${fmt(left)}%)`;
    }
  }
}

/** 對話面對面：左側角色應面朝右、右側應面朝左；原圖方向相反時水平翻轉。 */
export function dialogueFlipStyle(charId: string, side: 'left' | 'right'): string {
  const want = side === 'left' ? 'right' : 'left';
  return anchorFor(charId).defaultFacing === want ? '' : 'transform:scaleX(-1);';
}

/** 戰鬥立繪替代者（無 ANIM 精靈，如澪）的水平縮放符號：ANIM 精靈原圖朝右，左位+1/右位-1；
 * 立繪依 defaultFacing，方向已對敵時不翻（澪原圖朝左、站右側刀尖指敵，禁多餘翻轉）。 */
export function battleVisualSign(charId: string, side: 'left' | 'right', hasAnim: boolean): 1 | -1 {
  if (hasAnim) return side === 'left' ? 1 : -1;
  return dialogueFlipStyle(charId, side) ? -1 : 1;
}

/** 逐幀朝向修正：enemy_mage idle/recovery/hurt 源圖朝左（run/windup/strike/dodge 朝右），
 * 左向幀須額外鏡像，否則左位敵法師背對敵人。所有 img.scale 路徑必須經此派發。 */
const LEFT_FACING_FRAMES: Record<string, ReadonlySet<string>> = {
  // 逐幀目視：idle/recovery/hurt 源圖朝左，run1/run2/windup/strike/dodge 朝右
  // #25-B enemy_mage新8幀全朝右（黑髮男性對齊立繪），無左向幀
};
export function frameVisualSign(charId: string, frame: string, baseSign: 1 | -1): 1 | -1 {
  return LEFT_FACING_FRAMES[charId]?.has(frame) ? (baseSign === 1 ? -1 : 1) : baseSign;
}
