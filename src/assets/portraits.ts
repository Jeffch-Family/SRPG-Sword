// #23-A 新版立繪：標準 Vite 靜態模組 import（assetsInlineLimit=4096，不 inline 進主 JS）。
// 8 張皆為使用者提供的 864×1152 RGBA WebP（3:4 透明去背），原檔保留不改內容。
import soma from './portraits/soma.webp';
import mio from './portraits/mio.webp';
import kaede from './portraits/kaede.webp';
import shiori from './portraits/shiori.webp';
import barton from './portraits/barton.webp';
import rena from './portraits/rena.webp';
import lise from './portraits/lise.webp';
import graham from './portraits/graham.webp';
import imperialSpearman from './portraits/imperial_spearman.webp';
import imperialArcher from './portraits/imperial_archer.webp';
import banditAxe from './portraits/bandit_axe.webp';
import imperialMage from './portraits/imperial_mage.webp';

/** charId → 新版立繪 URL（內部 id 不變：kai=蒼真、nia=楓、sister_mio=蕾娜、boss_garem=葛雷姆）。 */
export const NEW_PORTRAITS: Record<string, string> = {
  kai: soma,
  mio,
  nia: kaede,
  shiori,
  barton,
  sister_mio: rena,
  lise,
  boss_garem: graham,
  soldier: imperialSpearman, // 帝國槍兵
  enemy_archer: imperialArcher,
  brigand: banditAxe,
  enemy_mage: imperialMage,
};

export interface PortraitFocus {
  /** 臉部中心 x（0–1，逐張目視校準） */
  faceX: number;
  /** 眼部水平線 y（0–1） */
  eyeY: number;
  /** 對話半身放大倍率（保留相容，#23-A-Fix 改 object-view-box 膝上裁切） */
  dialogueScale: number;
  /** Cut-in 橫幅圖寬（cqh）：圖寬越大臉越大，配合 cutInPosY 鎖眼線 */
  cutInWidthCqh: number;
  /** Cut-in object-position y%（#23-A-Polish 滿版特寫）：圖寬224–232cqh（舊112的2.0–2.07倍，Polish2微降）填滿橫帶，
   * 切片約源圖高14%，posY依eyeY換算使雙眼約在帶高35%、鼻嘴下巴（eyeY+7%）約85%完整入帶 */
  cutInPosY: number;
  /** 原圖面朝方向（#23-A-Hotfix 對話面對面翻轉） */
  defaultFacing: 'left' | 'right';
  /** 小頭像臉部放大倍率（1=基準；澪/楓臉偏小放大 15–20%） */
  faceScale?: number;
  /** 小頭像裁切框 Y 下移 %（巴頓避免頭頂貼邊） */
  faceShiftY?: number;
}

/** 每人獨立焦點：四視圖（對話/詳細/頭像/Cut-in）共用同一組校準值，禁裁臉。 */
export const PORTRAIT_FOCUS: Record<string, PortraitFocus> = {
  kai:        { faceX: 0.56, eyeY: 0.115, dialogueScale: 1.12, cutInWidthCqh: 224, cutInPosY: 7.7, defaultFacing: 'right', faceShiftY: 3.5, faceScale: 1.30 },
  mio:        { faceX: 0.45, eyeY: 0.155, dialogueScale: 1.12, cutInWidthCqh: 164, cutInPosY: 11.5, defaultFacing: 'left', faceScale: 1.32 }, // #23-D Cut-in降寬+posY上移五官置中；小頭像放大12%
  nia:        { faceX: 0.53, eyeY: 0.125, dialogueScale: 1.12, cutInWidthCqh: 224, cutInPosY: 8.8, defaultFacing: 'right', faceScale: 1.32 },
  shiori:     { faceX: 0.50, eyeY: 0.130, dialogueScale: 1.10, cutInWidthCqh: 224, cutInPosY: 9.4, defaultFacing: 'right' },
  barton:     { faceX: 0.48, eyeY: 0.120, dialogueScale: 1.10, cutInWidthCqh: 232, cutInPosY: 8.4, defaultFacing: 'left', faceShiftY: 6, faceScale: 1.18 },
  sister_mio: { faceX: 0.50, eyeY: 0.140, dialogueScale: 1.10, cutInWidthCqh: 224, cutInPosY: 10.6, defaultFacing: 'right' },
  lise:       { faceX: 0.50, eyeY: 0.140, dialogueScale: 1.10, cutInWidthCqh: 224, cutInPosY: 10.6, defaultFacing: 'left' },
  boss_garem: { faceX: 0.50, eyeY: 0.150, dialogueScale: 1.10, cutInWidthCqh: 208, cutInPosY: 11.0, defaultFacing: 'left' },
  soldier:      { faceX: 0.50, eyeY: 0.130, dialogueScale: 1.10, cutInWidthCqh: 196, cutInPosY: 9.0, defaultFacing: 'right' },
  enemy_archer: { faceX: 0.50, eyeY: 0.120, dialogueScale: 1.10, cutInWidthCqh: 196, cutInPosY: 8.0, defaultFacing: 'right' },
  brigand:      { faceX: 0.50, eyeY: 0.110, dialogueScale: 1.10, cutInWidthCqh: 196, cutInPosY: 6.5, defaultFacing: 'right' },
  enemy_mage:   { faceX: 0.50, eyeY: 0.130, dialogueScale: 1.10, cutInWidthCqh: 196, cutInPosY: 9.0, defaultFacing: 'right' },
};

export const portraitFor = (charId: string): string | undefined => NEW_PORTRAITS[charId];
export const focusFor = (charId: string): PortraitFocus =>
  PORTRAIT_FOCUS[charId] ?? { faceX: 0.5, eyeY: 0.12, dialogueScale: 1.1, cutInWidthCqh: 110, cutInPosY: 5, defaultFacing: 'right' as const };

/** #23-C 詳細頁逐人焦點：以帝國魔導兵/澪為基準，臉同中心線/高度、頭頂留白5-8%。
 * posX=object-position X（越大圖越左移）、posY=Y、scale=裁切放大、topPad=眼線以上留白% */
export interface DetailFocus { posX: number; posY: number; scale: number; topPad: number; cropX?: number }
export const DETAIL_PORTRAIT_FOCUS: Record<string, DetailFocus> = {
  kai:        { posX: 60, posY: 12, scale: 1.00, topPad: 10, cropX: 9 }, // 偏右→左拉
  mio:        { posX: 50, posY: 16, scale: 1.00, topPad: 10, cropX: 3 }, // 基準
  nia:        { posX: 59, posY: 10, scale: 0.96, topPad: 13, cropX: 6 }, // 嚴重偏右+頭貼框→左拉降Y
  shiori:     { posX: 50, posY: 13, scale: 1.00, topPad: 10 },
  barton:     { posX: 50, posY: 12, scale: 1.00, topPad: 10 },
  sister_mio: { posX: 56, posY: 14, scale: 1.12, topPad: 10 }, // 偏右偏小→左拉放大
  lise:       { posX: 53, posY: 14, scale: 1.02, topPad: 10 },
  boss_garem: { posX: 50, posY: 15, scale: 1.00, topPad: 10 },
  soldier:      { posX: 50, posY: 13, scale: 1.00, topPad: 10 },
  enemy_archer: { posX: 51, posY: 12, scale: 1.00, topPad: 10 },
  brigand:      { posX: 50, posY: 11, scale: 1.00, topPad: 10 },
  enemy_mage:   { posX: 50, posY: 13, scale: 1.00, topPad: 10 }, // 基準
};
export const detailFocusFor = (charId: string): DetailFocus =>
  DETAIL_PORTRAIT_FOCUS[charId] ?? { posX: 50, posY: 13, scale: 1, topPad: 10 };

export type PortraitView = 'face' | 'detail' | 'dialogue' | 'cutin' | 'bust';

/** 依視圖產生 inline style（#23-A-Fix）：
 * face=object-view-box 臉部大頭特寫（源圖先裁臉區再 cover，禁縮全身）；
 * detail=contain 全身含武器；dialogue=object-view-box 膝上裁切放大；
 * cutin=CSS 變數供 index.html 最終覆寫規則鎖眼線（舊 ci-img-* !important 規則以變數接管）。 */
export function portraitStyle(charId: string, view: PortraitView): string {
  const f = focusFor(charId);
  const x = Math.round(f.faceX * 100);
  const y = Math.round(f.eyeY * 100);
  switch (view) {
    case 'detail': {
      // #23-C 逐人焦點：裁切框高58/scale%、頂=眼線-topPad（頭頂留白），posX/posY逐人校準居中
      const d = detailFocusFor(charId);
      const boxH = Math.round(58 / d.scale);
      const top = Math.max(0, Math.round(f.eyeY * 100 - d.topPad));
      const side = Math.round(6 / d.scale); const cx = d.cropX ?? 0; const lft = Math.max(0, side + cx); const rgt = Math.max(0, side - cx);
      return `object-fit:cover;object-position:${d.posX}% ${d.posY}%;object-view-box:inset(${top}% ${rgt}% ${Math.max(0, 100 - top - boxH)}% ${lft}%)`;
    }
    case 'dialogue':
      // 膝上裁切：保留源圖上 64%（頭頂/武器尖不切、臉放大），下緣藏進對話框後
      return `object-fit:contain;object-position:50% 100%;object-view-box:inset(0% 0% 36% 0%);--dlg-scale:${f.dialogueScale}`;
    case 'bust':
      // 預測面板半身：裁上半身放大，臉不縮小
      return `object-fit:cover;object-position:${x}% ${y}%;object-view-box:inset(${Math.max(0,y-11)}% 18% ${Math.max(0,100-(y+27))}% 18%)`; // #23-B 預覽頭頂→胸口臉置中
    case 'cutin':
      return `--ci-x:${x}%;--ci-y:${f.cutInPosY}%;--ci-w:min(${f.cutInWidthCqh}cqh,118cqw);object-fit:cover;object-position:${x}% ${f.cutInPosY}%`;
    default: {
      // #23-B 統一臉焦點：裁頭頂→胸口（高38%/faceScale），臉置中佔60–70%，五介面共用
      const boxH = Math.round(38 / (f.faceScale ?? 1));
      const boxW = Math.round(boxH * 1.15);
      const left = Math.round(Math.max(0, Math.min(100 - boxW, x - boxW / 2)));
      const top = Math.round(Math.max(0, Math.min(100 - boxH, y - boxH * 0.30 + (f.faceShiftY ?? 0))));
      return `object-fit:cover;object-position:50% 42%;object-view-box:inset(${top}% ${100 - left - boxW}% ${100 - top - boxH}% ${left}%)`;
    }
  }
}

/** 對話面對面：左側角色應面朝右、右側應面朝左；原圖方向相反時水平翻轉。 */
export function dialogueFlipStyle(charId: string, side: 'left' | 'right'): string {
  const want = side === 'left' ? 'right' : 'left';
  return focusFor(charId).defaultFacing === want ? '' : 'transform:scaleX(-1);';
}

/** 戰鬥立繪替代者（無 ANIM 精靈，如澪）的水平縮放符號：ANIM 精靈原圖朝右，左位+1/右位-1；
 * 立繪依 defaultFacing，方向已對敵時不翻（澪原圖朝左、站右側刀尖指敵，禁多餘翻轉）。 */
export function battleVisualSign(charId: string, side: 'left' | 'right', hasAnim: boolean): 1 | -1 {
  if (hasAnim) return side === 'left' ? 1 : -1;
  return dialogueFlipStyle(charId, side) ? -1 : 1;
}
