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
  /** 對話半身放大倍率 */
  dialogueScale: number;
  /** Cut-in 橫幅寬度（cqh，鎖眼部水平線） */
  cutInWidthCqh: number;
}

/** 每人獨立焦點：四視圖（對話/詳細/頭像/Cut-in）共用同一組校準值，禁裁臉。 */
export const PORTRAIT_FOCUS: Record<string, PortraitFocus> = {
  kai:        { faceX: 0.50, eyeY: 0.075, dialogueScale: 1.12, cutInWidthCqh: 92 },
  mio:        { faceX: 0.47, eyeY: 0.090, dialogueScale: 1.12, cutInWidthCqh: 92 },
  nia:        { faceX: 0.50, eyeY: 0.085, dialogueScale: 1.12, cutInWidthCqh: 92 },
  shiori:     { faceX: 0.50, eyeY: 0.090, dialogueScale: 1.10, cutInWidthCqh: 90 },
  barton:     { faceX: 0.50, eyeY: 0.100, dialogueScale: 1.10, cutInWidthCqh: 96 },
  sister_mio: { faceX: 0.50, eyeY: 0.110, dialogueScale: 1.10, cutInWidthCqh: 90 },
  lise:       { faceX: 0.50, eyeY: 0.110, dialogueScale: 1.10, cutInWidthCqh: 90 },
  boss_garem: { faceX: 0.50, eyeY: 0.110, dialogueScale: 1.10, cutInWidthCqh: 96 },
};

export const portraitFor = (charId: string): string | undefined => NEW_PORTRAITS[charId];
export const focusFor = (charId: string): PortraitFocus =>
  PORTRAIT_FOCUS[charId] ?? { faceX: 0.5, eyeY: 0.12, dialogueScale: 1.1, cutInWidthCqh: 92 };

export type PortraitView = 'face' | 'detail' | 'dialogue' | 'cutin';

/** 依視圖產生 inline style：face/cutin 鎖臉與眼線；detail contain 全身含武器不硬切；dialogue 半身放大。 */
export function portraitStyle(charId: string, view: PortraitView): string {
  const f = focusFor(charId);
  const x = Math.round(f.faceX * 100);
  const y = Math.round(f.eyeY * 100);
  switch (view) {
    case 'detail':
      return 'object-fit:contain;object-position:50% 100%';
    case 'dialogue':
      return `object-position:${x}% ${y}%;--dlg-scale:${f.dialogueScale}`;
    case 'cutin':
      return `left:50%;width:min(${f.cutInWidthCqh}cqh,64cqw);object-fit:cover;object-position:${x}% ${y}%`;
    default:
      return `object-fit:cover;object-position:${x}% ${y}%`;
  }
}
