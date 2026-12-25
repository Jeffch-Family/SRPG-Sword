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
  /** Cut-in object-position y%（#23-A-Polish 滿版特寫）：圖寬252–276cqh（舊112的2.25–2.46倍）填滿橫帶，
   * 切片約源圖高12%，posY依eyeY換算使雙眼約在帶高42%、下巴/肩線入帶，禁小頭浮黑帶 */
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
  kai:        { faceX: 0.50, eyeY: 0.115, dialogueScale: 1.12, cutInWidthCqh: 264, cutInPosY: 7, defaultFacing: 'right' },
  mio:        { faceX: 0.47, eyeY: 0.155, dialogueScale: 1.12, cutInWidthCqh: 264, cutInPosY: 12, defaultFacing: 'left', faceScale: 1.18 },
  nia:        { faceX: 0.50, eyeY: 0.125, dialogueScale: 1.12, cutInWidthCqh: 264, cutInPosY: 9, defaultFacing: 'right', faceScale: 1.18 },
  shiori:     { faceX: 0.50, eyeY: 0.130, dialogueScale: 1.10, cutInWidthCqh: 252, cutInPosY: 9, defaultFacing: 'right' },
  barton:     { faceX: 0.50, eyeY: 0.120, dialogueScale: 1.10, cutInWidthCqh: 276, cutInPosY: 8, defaultFacing: 'left', faceShiftY: 2.5 },
  sister_mio: { faceX: 0.50, eyeY: 0.140, dialogueScale: 1.10, cutInWidthCqh: 252, cutInPosY: 10, defaultFacing: 'right' },
  lise:       { faceX: 0.50, eyeY: 0.140, dialogueScale: 1.10, cutInWidthCqh: 252, cutInPosY: 10, defaultFacing: 'left' },
  boss_garem: { faceX: 0.50, eyeY: 0.150, dialogueScale: 1.10, cutInWidthCqh: 276, cutInPosY: 11, defaultFacing: 'left' },
};

export const portraitFor = (charId: string): string | undefined => NEW_PORTRAITS[charId];
export const focusFor = (charId: string): PortraitFocus =>
  PORTRAIT_FOCUS[charId] ?? { faceX: 0.5, eyeY: 0.12, dialogueScale: 1.1, cutInWidthCqh: 110, cutInPosY: 5, defaultFacing: 'right' as const };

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
    case 'detail':
      return 'object-fit:contain;object-position:50% 50%';
    case 'dialogue':
      // 膝上裁切：保留源圖上 64%（頭頂/武器尖不切、臉放大），下緣藏進對話框後
      return `object-fit:contain;object-position:50% 100%;object-view-box:inset(0% 0% 36% 0%);--dlg-scale:${f.dialogueScale}`;
    case 'bust':
      // 預測面板半身：裁上半身放大，臉不縮小
      return `object-fit:cover;object-position:${x}% 12%;object-view-box:inset(0% 10% 54% 10%)`;
    case 'cutin':
      return `--ci-x:${x}%;--ci-y:${f.cutInPosY}%;--ci-w:min(${f.cutInWidthCqh}cqh,118cqw);object-fit:cover;object-position:${x}% ${f.cutInPosY}%`;
    default: {
      // 臉區裁切：基準 32% 源圖，faceScale 放大臉（框縮小）、faceShiftY 下移防貼邊
      const box = Math.round(32 / (f.faceScale ?? 1));
      const left = Math.round(Math.max(0, Math.min(100 - box, x - box / 2)));
      const top = Math.round(Math.max(0, Math.min(100 - box, y - box * 0.28 + (f.faceShiftY ?? 0))));
      return `object-fit:cover;object-position:50% 42%;object-view-box:inset(${top}% ${100 - left - box}% ${100 - top - box}% ${left}%)`;
    }
  }
}

/** 對話面對面：左側角色應面朝右、右側應面朝左；原圖方向相反時水平翻轉。 */
export function dialogueFlipStyle(charId: string, side: 'left' | 'right'): string {
  const want = side === 'left' ? 'right' : 'left';
  return focusFor(charId).defaultFacing === want ? '' : 'transform:scaleX(-1);';
}
