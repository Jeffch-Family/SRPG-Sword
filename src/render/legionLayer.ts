// 總監#08 實驗性功能：5v5 小軍團大亂鬥視覺層（可開關、高度模組化）。
// 全部小兵繪製/狀態機/傷亡規則封裝於此，對 battleScene.ts 僅暴露少量事件鉤子，
// 不觸碰任何戰鬥數值、單/雙背景切換、近戰接觸與治療同框邏輯。
import { Container, Graphics, Sprite, Texture } from 'pixi.js';

export const LEGION_STORAGE_KEY = 'srpg_legion_enabled';
/** DEBUG 開關：預設開，localStorage 明確存 'off' 才關閉（關閉時不建立軍團層）。 */
export function legionEnabled(storage?: Pick<Storage, 'getItem'> | null): boolean {
  try {
    const s = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    return s?.getItem(LEGION_STORAGE_KEY) !== 'off';
  } catch { return true; }
}

export type LegionKind = 'sword' | 'lance' | 'cavalry' | 'archer' | 'mage' | 'cleric' | 'axe';
export type LegionPalette = 'player' | 'empire' | 'brigand';
export type LegionPose = 'idle' | 'charge' | 'attack' | 'dodge' | 'dead';
export type LegionMode = 'melee' | 'formation' | 'heal';

/** 開戰存活人數：滿血 5、半血 3、殘血至少 1、HP 0 為 0。 */
export function aliveForHp(hp: number, maxHp: number): number {
  if (hp <= 0 || maxHp <= 0) return 0;
  return Math.max(1, Math.min(5, Math.ceil((hp / maxHp) * 5)));
}
/**
 * 單次命中陣亡數（嚴格對齊核心數值）：
 * - MISS / damage<=0：0 陣亡。
 * - hpAfter<=0：全數陣亡。
 * - 否則 targetAlive=ceil(hpAfter/maxHp*5)（至少1），陣亡 alive-targetAlive；
 *   未跨 20% 區間但確實扣血且 alive>1 時象徵性陣亡 1（主角活著永遠至少留 1 護衛）。
 */
export function casualtiesForHit(alive: number, damage: number, hpAfter: number, maxHp: number): number {
  if (alive <= 0 || damage <= 0) return 0;
  if (hpAfter <= 0) return alive;
  const targetAlive = Math.max(1, Math.ceil((hpAfter / Math.max(1, maxHp)) * 5));
  const byBand = Math.max(0, alive - targetAlive);
  if (byBand > 0) return Math.min(alive - 1, byBand);
  return alive > 1 ? 1 : 0;
}
/** 職業映射：classId 優先、裝備武器輔助（7 種小兵）。 */
export function legionKindFor(classId: string, weaponType?: string | null): LegionKind {
  switch (classId) {
    case 'lord': return 'sword';
    case 'cavalier': case 'paladin': return 'cavalry';
    case 'archer': return 'archer';
    case 'cleric': return 'cleric';
    case 'mage': return 'mage';
    case 'fighter': return 'axe';
    case 'soldier': case 'knight': return 'lance';
    default: break;
  }
  switch (weaponType) {
    case 'bow': return 'archer';
    case 'staff': return 'cleric';
    case 'fire': case 'thunder': case 'wind': return 'mage';
    case 'axe': return 'axe';
    case 'lance': return 'lance';
    default: return 'sword';
  }
}
/** 陣營配色：我方藍銀、帝國深紅黑、山賊棕皮甲。 */
export function legionPaletteFor(faction: string, charId: string, classId: string): LegionPalette {
  if (faction === 'player') return 'player';
  if (charId.includes('brigand') || charId.includes('bandit') || classId === 'fighter') return 'brigand';
  return 'empire';
}
/** dualBg 可見度隔離：只顯示當前鏡頭所屬側的小兵，異地形絕不穿幫。 */
export function legionSideVisible(side: 'attacker' | 'defender', dualBg: boolean,
  bgSide: 'attacker' | 'defender'): boolean {
  return !dualBg || side === bgSide;
}
/** 2 排交錯站位（後排 3、前排 2）：x 為距錨點的縱深偏移、y 在 groundY-28..+4 中景帶。 */
export const LEGION_FORMATION: { depth: number; dy: number; scale: number }[] = [
  { depth: 118, dy: -26, scale: .92 }, { depth: 168, dy: -18, scale: .92 }, { depth: 218, dy: -27, scale: .92 },
  { depth: 82, dy: 2, scale: 1 }, { depth: 142, dy: 4, scale: 1 },
];

interface PaletteDef { armor: string; armorDark: string; cape: string; accent: string; trim: string }
const PALETTES: Record<LegionPalette, PaletteDef> = {
  player: { armor: '#8fb4e0', armorDark: '#4a6fa5', cape: '#cfe9ff', accent: '#2f6fd0', trim: '#e8f2ff' },
  empire: { armor: '#6e2a33', armorDark: '#2b2f3a', cape: '#7a1622', accent: '#c0392b', trim: '#d8b25a' },
  brigand: { armor: '#9a6a3d', armorDark: '#5f3d20', cape: '#6b4423', accent: '#d97b2f', trim: '#e8c98a' },
};
const OUTLINE = '#1a1e2c';
const SKIN = '#f2c49b'; const SKIN_DARK = '#d69a6e';

// ===== 離屏 Canvas 預繪製 Q 版小兵（2.5~3 頭身、深色描邊、2 階賽璐璐） =====
const TEX_W = 192; const TEX_H = 192; const GROUND_PX = 184;
const textureCache = new Map<string, Texture>();

function drawSoldier(kind: LegionKind, pal: PaletteDef, attack: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = TEX_W; c.height = TEX_H;
  const g = c.getContext('2d')!;
  g.lineJoin = 'round'; g.lineCap = 'round';
  const cx = 96;
  const mounted = kind === 'cavalry';
  const headR = 33;                       // 頭高 66 / 總高約 176 = 37.5%（36~40%）
  const headY = mounted ? 52 : 62;
  const torsoTop = headY + headR - 6;
  const torsoBot = mounted ? 118 : 132;
  const poly = (pts: [number, number][], fill: string, lw = 5) => {
    g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath();
    g.fillStyle = fill; g.fill(); g.strokeStyle = OUTLINE; g.lineWidth = lw; g.stroke();
  };
  const ellipse = (x: number, y: number, rx: number, ry: number, fill: string, lw = 5) => {
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fillStyle = fill; g.fill(); g.strokeStyle = OUTLINE; g.lineWidth = lw; g.stroke();
  };
  const line = (x1: number, y1: number, x2: number, y2: number, color: string, lw: number) => {
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
    g.strokeStyle = OUTLINE; g.lineWidth = lw + 4; g.stroke();
    g.strokeStyle = color; g.lineWidth = lw; g.stroke();
  };
  // 地面橢圓投影
  g.beginPath(); g.ellipse(cx, GROUND_PX - 2, mounted ? 62 : 44, 9, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(8,10,18,.38)'; g.fill();
  // 披風（身後，賽璐璐暗面）
  poly([[cx - 30, torsoTop + 4], [cx - 52, torsoBot + 34], [cx - 8, torsoBot + 26], [cx - 4, torsoTop + 10]], pal.cape);
  if (mounted) {
    // Q 版小馬：身軀、頸頭、鬃毛、四腿、馬尾、鞍
    const horse = '#8a6a4a'; const horseDark = '#65482c';
    line(cx - 44, 140, cx - 50, 176, horseDark, 11); line(cx + 38, 140, cx + 46, 176, horseDark, 11);
    line(cx - 26, 142, cx - 20, 178, horse, 11); line(cx + 22, 142, cx + 30, 178, horse, 11);
    poly([[cx - 58, 122], [cx - 78, 148], [cx - 58, 152], [cx - 44, 130]], horseDark); // 馬尾
    ellipse(cx, 128, 58, 27, horse);
    g.beginPath(); g.ellipse(cx + 14, 136, 44, 18, 0, 0, Math.PI); g.fillStyle = horseDark; g.fill(); // 腹部暗面
    poly([[cx + 34, 112], [cx + 62, 78], [cx + 84, 88], [cx + 58, 126]], horse); // 頸
    ellipse(cx + 74, 84, 21, 15, horse); // 馬頭
    poly([[cx + 58, 72], [cx + 64, 52], [cx + 72, 70]], horseDark); // 耳
    poly([[cx + 40, 104], [cx + 62, 66], [cx + 74, 74], [cx + 52, 112]], pal.accent); // 鬃毛
    ellipse(cx + 80, 82, 3.5, 4.5, OUTLINE, 1); // 馬眼
    poly([[cx - 24, 104], [cx + 24, 104], [cx + 18, 124], [cx - 18, 124]], pal.cape); // 鞍墊
  } else {
    // 下肢（約 30%）：雙腿＋靴，attack 時前踏
    const step = attack ? 10 : 0;
    poly([[cx - 20, torsoBot - 4], [cx - 4, torsoBot - 4], [cx - 6, 168], [cx - 22, 168]], pal.armorDark);
    poly([[cx + 4, torsoBot - 4], [cx + 20, torsoBot - 4], [cx + 24 + step, 168], [cx + 8 + step, 168]], pal.armorDark);
    poly([[cx - 24, 166], [cx - 2, 166], [cx - 2, 178], [cx - 26, 178]], '#3a2c20');
    poly([[cx + 6 + step, 166], [cx + 28 + step, 166], [cx + 32 + step, 178], [cx + 6 + step, 178]], '#3a2c20');
    if (kind === 'mage' || kind === 'cleric') // 法袍/聖袍下襬
      poly([[cx - 30, torsoBot - 16], [cx + 30, torsoBot - 16], [cx + 40, 172], [cx - 40, 172]],
        kind === 'cleric' ? '#f4f0e2' : pal.armorDark);
  }
  // 軀幹盔甲（約 30%）＋右半暗面（2 階賽璐璐）
  poly([[cx - 30, torsoTop], [cx + 30, torsoTop], [cx + 24, torsoBot], [cx - 24, torsoBot]], pal.armor);
  poly([[cx + 2, torsoTop], [cx + 30, torsoTop], [cx + 24, torsoBot], [cx + 2, torsoBot]], pal.armorDark);
  poly([[cx - 24, torsoBot - 14], [cx + 24, torsoBot - 14], [cx + 23, torsoBot - 2], [cx - 23, torsoBot - 2]], '#4a3520'); // 腰帶
  ellipse(cx, torsoBot - 8, 7, 6, pal.trim, 3); // 帶扣
  poly([[cx - 30, torsoTop], [cx + 30, torsoTop], [cx + 26, torsoTop + 12], [cx - 26, torsoTop + 12]], pal.trim); // 胸甲飾邊
  // 後臂（左，持盾側）
  line(cx - 26, torsoTop + 12, cx - 44, torsoTop + 40, pal.armorDark, 13);
  ellipse(cx - 46, torsoTop + 44, 8, 8, SKIN_DARK, 4);
  // 頭部：臉＋賽璐璐暗面＋簡潔眼神
  ellipse(cx, headY, headR, headR, SKIN);
  g.beginPath(); g.ellipse(cx, headY, headR, headR, 0, -Math.PI / 2, Math.PI / 2);
  g.closePath(); g.fillStyle = 'rgba(214,154,110,.55)'; g.fill();
  const eyeY = headY + 6;
  ellipse(cx + 10, eyeY, 4, 6, OUTLINE, 1); ellipse(cx + 26, eyeY, 3.4, 5.4, OUTLINE, 1);
  g.beginPath(); g.arc(cx + 16, headY + 18, 7, .15 * Math.PI, .7 * Math.PI);
  g.strokeStyle = OUTLINE; g.lineWidth = 3.4; g.stroke(); // 嘴
  ellipse(cx - 14, headY + 16, 7, 4.5, 'rgba(240,140,120,.5)', 1); // 腮紅
  // 頭飾（依職業）
  if (kind === 'sword' || kind === 'lance' || kind === 'cavalry') {
    g.beginPath(); g.ellipse(cx, headY - 6, headR + 3, headR - 2, 0, Math.PI, Math.PI * 2); g.closePath();
    g.fillStyle = pal.armor; g.fill(); g.strokeStyle = OUTLINE; g.lineWidth = 5; g.stroke(); // 頭盔
    poly([[cx - 4, headY - headR - 4], [cx + 16, headY - headR - 16], [cx + 22, headY - headR + 2], [cx + 4, headY - headR + 4]], pal.accent); // 盔纓
    poly([[cx + headR - 8, headY - 8], [cx + headR + 6, headY - 4], [cx + headR - 4, headY + 14], [cx + headR - 12, headY + 8]], pal.armorDark); // 護頰
  } else if (kind === 'archer') {
    g.beginPath(); g.ellipse(cx - 4, headY - 2, headR + 7, headR + 4, 0, Math.PI * .95, Math.PI * 2.05); g.closePath();
    g.fillStyle = pal.armorDark; g.fill(); g.strokeStyle = OUTLINE; g.lineWidth = 5; g.stroke(); // 兜帽
    poly([[cx - headR - 8, headY + 6], [cx - headR + 8, headY + 2], [cx - headR + 2, headY + 34], [cx - headR - 12, headY + 30]], pal.armorDark);
  } else if (kind === 'mage') {
    poly([[cx - 42, headY - 18], [cx + 42, headY - 18], [cx + 34, headY - 6], [cx - 34, headY - 6]], pal.armorDark); // 法帽簷
    poly([[cx - 26, headY - 16], [cx + 6, headY - 74], [cx + 30, headY - 16]], pal.armor); // 尖頂
    poly([[cx + 2, headY - 16], [cx + 6, headY - 74], [cx + 30, headY - 16]], pal.armorDark);
    ellipse(cx + 6, headY - 74, 6, 6, pal.trim, 3);
  } else if (kind === 'cleric') {
    g.beginPath(); g.ellipse(cx - 6, headY - 4, headR + 8, headR + 6, 0, Math.PI * .9, Math.PI * 2.02); g.closePath();
    g.fillStyle = '#f8f4e8'; g.fill(); g.strokeStyle = OUTLINE; g.lineWidth = 5; g.stroke(); // 白頭紗
    poly([[cx - headR - 10, headY + 2], [cx - headR + 6, headY - 2], [cx - headR - 2, headY + 52], [cx - headR - 16, headY + 46]], '#efe8d4');
    poly([[cx - 30, headY - 26], [cx + 34, headY - 26], [cx + 34, headY - 14], [cx - 30, headY - 14]], pal.accent); // 頭紗飾帶
  } else { // axe 山賊頭巾
    g.beginPath(); g.ellipse(cx, headY - 10, headR + 2, headR - 6, 0, Math.PI, Math.PI * 2); g.closePath();
    g.fillStyle = pal.accent; g.fill(); g.strokeStyle = OUTLINE; g.lineWidth = 5; g.stroke();
    poly([[cx - headR - 2, headY - 16], [cx - headR - 20, headY + 16], [cx - headR - 4, headY + 20], [cx - headR + 8, headY - 8]], pal.accent); // 頭巾結
  }
  // 前臂＋武器（attack 姿態武器舉起/前刺）
  const shX = cx + 26, shY = torsoTop + 12;
  const handX = attack ? cx + 52 : cx + 44, handY = attack ? torsoTop - 6 : torsoTop + 42;
  line(shX, shY, handX, handY, pal.armor, 13);
  ellipse(handX, handY, 8, 8, SKIN, 4);
  const steel = '#dfe8f2'; const wood = '#7a5230';
  if (kind === 'sword') {
    const tipX = attack ? handX + 44 : handX + 30, tipY = attack ? handY - 34 : handY + 26;
    line(handX, handY, tipX, tipY, steel, 7);
    line(handX - 6, handY + 8, handX + 10, handY - 8, pal.trim, 5); // 護手
    ellipse(cx - 50, torsoTop + 42, 20, 24, pal.armor, 5); // 圓盾
    ellipse(cx - 50, torsoTop + 42, 8, 9, pal.accent, 3);
  } else if (kind === 'lance' || kind === 'cavalry') {
    const tipX = attack ? handX + 62 : handX + 40, tipY = attack ? handY - 4 : handY - 52;
    line(handX - 26, handY + 30, tipX, tipY, wood, 7);
    poly([[tipX, tipY], [tipX - 20, tipY - 8], [tipX - 14, tipY + 9]], steel); // 槍尖
    poly([[tipX - 22, tipY + 2], [tipX - 44, tipY + 16], [tipX - 20, tipY + 18]], pal.accent); // 槍纓旗
    if (kind === 'lance') { poly([[cx - 68, torsoTop + 16], [cx - 34, torsoTop + 16], [cx - 38, torsoTop + 70], [cx - 64, torsoTop + 70]], pal.armor); ellipse(cx - 51, torsoTop + 42, 7, 8, pal.accent, 3); }
  } else if (kind === 'archer') {
    g.beginPath(); g.arc(handX + 6, handY - 8, 34, -Math.PI * .62, Math.PI * .62);
    g.strokeStyle = OUTLINE; g.lineWidth = 9; g.stroke();
    g.strokeStyle = wood; g.lineWidth = 5.5; g.stroke(); // 短弓
    const topX = handX + 6 + 34 * Math.cos(-Math.PI * .62), topY = handY - 8 + 34 * Math.sin(-Math.PI * .62);
    const botX = handX + 6 + 34 * Math.cos(Math.PI * .62), botY = handY - 8 + 34 * Math.sin(Math.PI * .62);
    line(topX, topY, attack ? handX - 14 : topX, attack ? handY - 8 : botY, '#f4f0e2', 2.4); // 弓弦
    if (attack) line(handX - 14, handY - 8, botX, botY, '#f4f0e2', 2.4);
    if (attack) line(handX - 16, handY - 8, handX + 46, handY - 8, steel, 4); // 搭箭
  } else if (kind === 'mage' || kind === 'cleric') {
    const topX = handX + (attack ? 16 : 6), topY = handY - (attack ? 58 : 44);
    line(handX, handY + 22, topX, topY, wood, 6); // 魔杖/回復杖
    const orbColor = kind === 'cleric' ? '#7dff9a' : pal.accent;
    ellipse(topX, topY - 6, 11, 11, orbColor, 4);
    ellipse(topX - 3, topY - 10, 4, 4, '#ffffff', 1);
    if (kind === 'cleric') { line(topX - 12, topY - 6, topX + 12, topY - 6, pal.trim, 4); line(topX, topY - 18, topX, topY + 6, pal.trim, 4); }
  } else { // axe 手斧
    const topX = attack ? handX + 26 : handX + 14, topY = attack ? handY - 40 : handY - 18;
    line(handX - 8, handY + 24, topX, topY, wood, 7);
    poly([[topX - 4, topY - 16], [topX + 30, topY - 6], [topX + 26, topY + 20], [topX - 2, topY + 12]], steel); // 斧刃
  }
  return c;
}
/** 小兵貼圖快取（kind×陣營×姿態），避免重複繪圖與 base64 膨脹。 */
export function legionTexture(kind: LegionKind, palette: LegionPalette, attack = false): Texture {
  const key = `${kind}|${palette}|${attack ? 'atk' : 'idle'}`;
  let t = textureCache.get(key);
  if (!t) { t = Texture.from(drawSoldier(kind, PALETTES[palette], attack)); textureCache.set(key, t); }
  return t;
}

export interface LegionSideSpec {
  uid: string; role: 'attacker' | 'defender';
  kind: LegionKind; palette: LegionPalette;
  facing: 1 | -1; homeX: number; groundY: number; hp: number; maxHp: number;
  /** 主角高度（小兵高約其 55~65%）。 */
  heroHeight: number;
}
interface Soldier {
  root: Container; img: Sprite; slot: number; alive: boolean;
  pose: LegionPose; poseT: number; phase: number; baseScale: number;
  x: number; y: number; tx: number; ty: number; deadT: number; reviveT: number;
}
interface Side {
  spec: LegionSideSpec; layer: Container; soldiers: Soldier[]; alive: number;
}
interface MiniFx { g: Container; t: number; ms: number; step: (k: number) => void }

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

/**
 * 5v5 小軍團層：掛在 shade 與主角 fighters 之間，絕不遮擋主角與傷害跳字。
 * battleScene 只需在 show/playStrike/playHeal/finishStrike/update 呼叫對應鉤子。
 */
export class LegionLayer {
  root = new Container();
  private sides = new Map<string, Side>();
  private fxs: MiniFx[] = [];
  private time = 0;
  private mode: LegionMode = 'formation';
  private dualBg = false;
  private bgSide: 'attacker' | 'defender' = 'attacker';
  private worldW = 1280;
  /** 中央戰線（近戰大亂鬥）：正弦拉鋸 ±26~42px＋受擊/必殺推力。 */
  private frontlineX = 640;
  private frontPush = 0; private frontPushV = 0;
  private surgeT = 0; private surgeDir = 0;
  private cheerUid = '';
  private chargeT = 0;

  setup(specs: LegionSideSpec[], opts: { dualBg: boolean; worldW: number; mode: LegionMode }) {
    this.root.removeChildren(); this.sides.clear(); this.fxs = [];
    this.dualBg = opts.dualBg; this.worldW = opts.worldW; this.mode = opts.mode;
    this.bgSide = 'attacker'; this.frontlineX = opts.worldW / 2;
    this.frontPush = 0; this.frontPushV = 0; this.surgeT = 0; this.cheerUid = ''; this.chargeT = 0;
    for (const spec of specs) {
      const layer = new Container(); this.root.addChild(layer);
      const alive = aliveForHp(spec.hp, spec.maxHp);
      const soldiers: Soldier[] = [];
      for (let i = 0; i < 5; i++) {
        const root = new Container();
        const img = new Sprite(legionTexture(spec.kind, spec.palette));
        img.anchor.set(.5, 1);
        const h = spec.heroHeight * .6 * LEGION_FORMATION[i].scale; // 主角 55~65%
        const baseScale = h / TEX_H;
        img.scale.set(baseScale * spec.facing, baseScale);
        root.addChild(img); layer.addChild(root);
        const s: Soldier = {
          root, img, slot: i, alive: i < alive, pose: 'idle', poseT: 0,
          phase: i * 1.37 + (spec.role === 'attacker' ? 0 : 2.1), baseScale,
          x: 0, y: 0, tx: 0, ty: 0, deadT: i < alive ? 0 : 1, reviveT: 0,
        };
        // 開場自主角後方衝入（近戰向中央、其餘列隊就位）
        const t = this.targetFor(spec, i);
        s.tx = t.x; s.ty = t.y;
        s.x = spec.homeX - spec.facing * (260 + i * 36); s.y = t.y;
        root.position.set(s.x, s.y);
        root.visible = s.alive;
        soldiers.push(s);
      }
      this.sides.set(spec.uid, { spec, layer, soldiers, alive });
    }
    this.chargeT = .62; // 開場衝鋒揚塵
    this.applyVisibility();
  }

  /** 每側錨點更新（dualBg 切鏡站位/relayout 時由 battleScene 同步）。 */
  syncAnchors(anchors: { uid: string; homeX: number; groundY: number }[], worldW: number) {
    this.worldW = worldW;
    for (const a of anchors) {
      const side = this.sides.get(a.uid); if (!side) continue;
      side.spec.homeX = a.homeX; side.spec.groundY = a.groundY;
      this.retarget(side);
    }
  }
  setMode(mode: LegionMode) { this.mode = mode; for (const s of this.sides.values()) this.retarget(s); }
  /** dualBg 切鏡：只顯示當前鏡頭側小兵（全黑遮罩下呼叫，無穿幫）。 */
  setCameraSide(side: 'attacker' | 'defender') { this.bgSide = side; this.applyVisibility(); }
  private applyVisibility() {
    for (const s of this.sides.values())
      s.layer.visible = legionSideVisible(s.spec.role, this.dualBg, this.bgSide);
  }
  aliveOf(uid: string): number { return this.sides.get(uid)?.alive ?? 0; }

  private targetFor(spec: LegionSideSpec, slot: number): { x: number; y: number } {
    const f = LEGION_FORMATION[slot];
    const y = spec.groundY + f.dy;
    if (this.mode === 'melee' && !this.dualBg) {
      // 中央纏鬥：前排貼戰線、後排縱深；人多佔優時外側包抄（slot 0/2 向中央多壓）
      const mine = this.sides.get(spec.uid);
      const foeAlive = [...this.sides.values()].find(s => s.spec.uid !== spec.uid)?.alive ?? 5;
      const flank = mine && mine.alive > foeAlive && (slot === 0 || slot === 2) ? -34 : 0;
      const depth = (slot < 3 ? 96 + (slot) * 44 : 52 + (slot - 3) * 52) + flank;
      return { x: this.frontlineX - spec.facing * depth, y };
    }
    // 列隊於主角後方（遠程齊射/法術/治療）：不遮主角本體
    return { x: spec.homeX - spec.facing * f.depth, y };
  }
  private retarget(side: Side) {
    for (const s of side.soldiers) { const t = this.targetFor(side.spec, s.slot); s.tx = t.x; s.ty = t.y; }
  }

  // ===== 事件鉤子（battleScene 呼叫） =====
  /** 近戰衝鋒/必殺前壓：攻方小兵集體 charge，戰線獲得推力。 */
  surge(uid: string, strong = false) {
    const side = this.sides.get(uid); if (!side) return;
    this.surgeDir = side.spec.facing; this.surgeT = strong ? .85 : .55;
    this.frontPushV += side.spec.facing * (strong ? 150 : 80);
    for (const s of side.soldiers) if (s.alive) { s.pose = 'charge'; s.poseT = .55; }
    this.dust(side, 8);
  }
  /** 遠程/法術齊射：攻方小兵錯開 0~80ms 同步 attack 並飛出縮小彈道。 */
  volley(uid: string, kind: 'arrow' | 'thrown' | 'magic', color: number, exitScreen: boolean, targetUid?: string) {
    const side = this.sides.get(uid); if (!side) return;
    const foe = targetUid ? this.sides.get(targetUid) : undefined;
    side.soldiers.filter(s => s.alive).forEach((s, i) => {
      const delay = (i * 37) % 81; // 0~80ms 錯開
      this.after(delay, () => {
        if (!s.alive) return;
        s.pose = 'attack'; s.poseT = .42;
        s.img.texture = legionTexture(side.spec.kind, side.spec.palette, true);
        const x0 = s.x + side.spec.facing * 34, y0 = s.y - 96 * s.baseScale * 1.6;
        const x1 = exitScreen ? (side.spec.facing > 0 ? this.worldW + 60 : -60)
          : (foe ? foe.spec.homeX - side.spec.facing * (60 + (i % 3) * 46) : x0 + side.spec.facing * 420);
        const y1 = (foe && !exitScreen ? foe.spec.groundY - 70 - (i % 3) * 22 : y0 + 26);
        this.miniProjectile(x0, y0, x1, y1, kind, color, side.spec.facing, () => {
          if (kind === 'magic' && !exitScreen) this.miniBurst(x1, y1, color);
        });
      });
    });
  }
  /** 守方鏡頭箭雨飛入：只動守方小兵舉盾/閃避（陣亡由 applyHit 結算）。 */
  incoming(uid: string, kind: 'arrow' | 'thrown' | 'magic', color: number, count = 5) {
    const side = this.sides.get(uid); if (!side) return;
    const dir = -side.spec.facing; // 彈道自攻方方向飛來
    for (let i = 0; i < count; i++) {
      const x1 = side.spec.homeX + side.spec.facing * (30 + (i % 3) * 52) - side.spec.facing * 40;
      const y1 = side.spec.groundY - 66 - (i % 3) * 24;
      const x0 = dir > 0 ? -60 : this.worldW + 60;
      this.after(i * 34, () => this.miniProjectile(x0, y1 - 30, x1, y1, kind, color, dir as 1 | -1,
        () => { this.miniSparks(x1, y1, color, 5); if (kind === 'magic') this.miniBurst(x1, y1, color); }));
    }
    for (const s of side.soldiers) if (s.alive && Math.random() < .7) { s.pose = 'dodge'; s.poseT = .4; }
  }
  /** 貼臉魔法壓退：守方近戰小兵前衝半路被彈幕壓回。 */
  suppressed(uid: string) {
    const side = this.sides.get(uid); if (!side) return;
    for (const s of side.soldiers) if (s.alive) { s.pose = 'charge'; s.poseT = .34; }
    this.after(340, () => { for (const s of side.soldiers) if (s.alive) { s.pose = 'dodge'; s.poseT = .42; } });
  }
  /**
   * 命中傷亡（damage/hpAfter 來自核心結算）：陣亡者擊飛倒地半透明；
   * forcedDeaths 供連擊分段分散陣亡（總數仍由 casualtiesForHit 決定）。
   */
  applyHit(uid: string, damage: number, hpAfter: number, maxHp: number,
    opts?: { forcedDeaths?: number; attackerFacing?: number }) {
    const side = this.sides.get(uid); if (!side) return 0;
    const deaths = opts?.forcedDeaths ?? casualtiesForHit(side.alive, damage, hpAfter, maxHp);
    if (damage > 0 && opts?.attackerFacing) this.frontPushV += opts.attackerFacing * 105; // 受擊推戰線
    if (deaths <= 0) return 0;
    const victims = side.soldiers.filter(s => s.alive).slice(-deaths);
    for (const v of victims) {
      v.alive = false; v.pose = 'dead'; v.poseT = 0; v.deadT = 0; v.root.visible = true;
      this.miniSparks(v.x, v.y - 70, 0xffd76a, 7);
    }
    side.alive = Math.max(0, side.alive - victims.length);
    for (const s of this.sides.values()) this.retarget(s); // 人數佔優包抄重算
    return victims.length;
  }
  /** MISS：0 陣亡，集體小跳閃避＋盾牌格擋火花。 */
  applyMiss(uid: string) {
    const side = this.sides.get(uid); if (!side) return;
    for (const s of side.soldiers) if (s.alive) {
      s.pose = 'dodge'; s.poseT = .46;
      this.miniSparks(s.x + side.spec.facing * 30, s.y - 78, 0xbfe6ff, 4);
    }
  }
  /** 治療同框：小修女舉杖聖光粒子；跨 20% 門檻缺員淡入歸隊。 */
  heal(healerUid: string, targetUid: string, hpBefore: number, hpAfter: number, maxHp: number) {
    const healer = this.sides.get(healerUid); const target = this.sides.get(targetUid);
    if (healer) for (const s of healer.soldiers) if (s.alive) {
      s.pose = 'attack'; s.poseT = .8;
      s.img.texture = legionTexture(healer.spec.kind, healer.spec.palette, true);
      this.holyMotes(s.x + healer.spec.facing * 30, s.y - 110);
    }
    if (!target) return;
    for (const s of target.soldiers) if (s.alive) this.holyMotes(s.x, s.y - 84);
    const want = aliveForHp(hpAfter, maxHp);
    if (want > target.alive && hpAfter > hpBefore) {
      const back = target.soldiers.filter(s => !s.alive).slice(0, want - target.alive);
      back.forEach((s, i) => this.after(320 + i * 160, () => {
        s.alive = true; s.pose = 'idle'; s.deadT = 0; s.reviveT = 0; s.root.visible = true;
        s.img.rotation = 0; this.holyMotes(s.x, s.y - 90);
      }));
      target.alive += back.length;
    }
  }
  /** 勝方歡呼：存活小兵舉武器跳躍（dualBg 只當前鏡頭側可見由 layer 控制）。 */
  victory(uid: string) {
    this.cheerUid = uid;
    const side = this.sides.get(uid); if (!side) return;
    for (const s of side.soldiers) if (s.alive) {
      s.pose = 'attack'; s.poseT = 1.4;
      s.img.texture = legionTexture(side.spec.kind, side.spec.palette, true);
    }
  }

  // ===== 迷你特效（軍團層內，不蓋主角跳字） =====
  private after(ms: number, fn: () => void) {
    const g = new Container(); this.root.addChild(g);
    this.fxs.push({ g, t: -ms / 1000, ms: 1, step: () => {} });
    const fx = this.fxs[this.fxs.length - 1];
    fx.step = () => { fn(); };
  }
  private addFx(g: Container, ms: number, step: (k: number) => void) {
    this.root.addChild(g); this.fxs.push({ g, t: 0, ms, step });
  }
  private miniProjectile(x0: number, y0: number, x1: number, y1: number,
    kind: 'arrow' | 'thrown' | 'magic', color: number, facing: 1 | -1, onArrive?: () => void) {
    const g = new Graphics();
    if (kind === 'arrow') g.poly([20, 0, 2, -4, 7, 0, 2, 4]).fill(0xffffff)
      .rect(-26, -1.8, 30, 3.6).fill({ color: 0xd8ffd0, alpha: .95 })
      .poly([-26, 0, -38, -7, -33, 0, -38, 7]).fill({ color: 0xffd76a, alpha: .9 });
    else if (kind === 'magic') g.poly([-4, -7, -34, 0, -4, 7]).fill({ color, alpha: .5 })
      .circle(0, 0, 9).fill({ color, alpha: .95 }).circle(0, 0, 4.5).fill({ color: 0xffffff, alpha: .95 });
    else g.poly([16, 0, 0, -7, -20, 0, 0, 7]).fill({ color, alpha: .95 })
      .poly([8, 0, 0, -3, -10, 0, 0, 3]).fill({ color: 0xffffff, alpha: .95 });
    g.position.set(x0, y0); g.scale.x = facing; g.blendMode = 'add';
    this.addFx(g, kind === 'magic' ? 300 : 260, (k) => {
      g.position.set(x0 + (x1 - x0) * k * k, y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * (kind === 'arrow' ? 20 : 8));
      if (kind === 'thrown') g.rotation = facing * k * 9;
      if (k >= 1) onArrive?.();
    });
  }
  private miniBurst(x: number, y: number, color: number) {
    const g = new Graphics().circle(0, 0, 20).stroke({ width: 4, color, alpha: .95 })
      .circle(0, 0, 11).stroke({ width: 2.5, color: 0xffffff, alpha: .95 });
    g.position.set(x, y); g.blendMode = 'add'; g.scale.set(.4);
    this.addFx(g, 340, (k) => { g.scale.set(.4 + easeOut(k) * 1.3); g.alpha = 1 - k; });
    this.miniSparks(x, y, color, 9);
  }
  private miniSparks(x: number, y: number, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, dist = 20 + Math.random() * 44;
      const g = new Graphics().moveTo(0, 0).lineTo(Math.cos(ang) * 10, Math.sin(ang) * 10)
        .stroke({ width: 2, color: i % 3 ? color : 0xffffff, alpha: .95 });
      g.position.set(x, y); g.blendMode = 'add';
      this.addFx(g, 300, (k) => {
        g.position.set(x + Math.cos(ang) * dist * easeOut(k), y + Math.sin(ang) * dist * easeOut(k) + k * k * 30);
        g.alpha = 1 - k;
      });
    }
  }
  private holyMotes(x: number, y: number) {
    for (let i = 0; i < 7; i++) {
      const g = new Graphics().poly([0, -6, 3, 0, 0, 6, -3, 0])
        .fill({ color: i % 2 ? 0xffd76a : 0x7dff9a, alpha: .95 });
      const x0 = x + (Math.random() - .5) * 56, y0 = y - Math.random() * 40;
      g.position.set(x0, y0); g.blendMode = 'add';
      this.addFx(g, 760, (k) => {
        g.position.set(x0 + Math.sin(k * 8 + i) * 8, y0 + k * 74);
        g.alpha = k < .75 ? 1 : 1 - (k - .75) / .25;
      });
    }
  }
  private dust(side: Side, n: number) {
    for (let i = 0; i < n; i++) {
      const s = side.soldiers[i % side.soldiers.length]; if (!s?.alive) continue;
      const g = new Graphics().circle(0, 0, 3 + Math.random() * 5).fill({ color: 0xcbb98a, alpha: .5 });
      const x0 = s.x - side.spec.facing * 22, y0 = s.y - 2;
      g.position.set(x0, y0);
      this.addFx(g, 380, (k) => {
        g.position.set(x0 - side.spec.facing * k * 34, y0 - k * 20);
        g.alpha = .5 * (1 - k); g.scale.set(1 + k);
      });
    }
  }

  // ===== 每幀驅動（Pixi ticker 經 battleScene.update 傳入 dt 秒） =====
  update(dt: number) {
    if (!this.root.visible || this.sides.size === 0) return;
    this.time += dt;
    // 戰線：正弦拉鋸 ±26~42px + 推力彈簧衰減
    this.frontPushV += (-this.frontPush * 7 - this.frontPushV * 3.2) * dt;
    this.frontPush = Math.max(-130, Math.min(130, this.frontPush + this.frontPushV * dt));
    const sway = Math.sin(this.time * 1.15) * 30 + Math.sin(this.time * 2.7 + 1.3) * 12;
    this.frontlineX = this.worldW / 2 + sway + this.frontPush;
    if (this.surgeT > 0) this.surgeT -= dt;
    if (this.chargeT > 0) {
      this.chargeT -= dt;
      if (Math.random() < .5) for (const s of this.sides.values()) this.dust(s, 2);
    }
    if (this.mode === 'melee' && !this.dualBg)
      for (const s of this.sides.values()) this.retarget(s);
    // 中央纏鬥隨機揮砍＋迷你金屬火花（不僵住）
    if (this.mode === 'melee' && !this.cheerUid && Math.random() < dt * 3.2) {
      const all = [...this.sides.values()];
      const side = all[Math.floor(Math.random() * all.length)];
      const alive = side?.soldiers.filter(s => s.alive && s.pose === 'idle');
      const s = alive?.[Math.floor(Math.random() * alive.length)];
      if (s && side) {
        s.pose = 'attack'; s.poseT = .38;
        s.img.texture = legionTexture(side.spec.kind, side.spec.palette, true);
        this.miniSparks(this.frontlineX + (Math.random() - .5) * 60,
          side.spec.groundY - 72 - Math.random() * 30, 0xffe9a8, 4);
      }
    }
    for (const side of this.sides.values()) {
      for (const s of side.soldiers) {
        if (!s.alive && s.pose !== 'dead') { s.root.visible = false; continue; }
        s.root.visible = true;
        // 位置趨近目標（衝鋒/列隊/戰線推動皆平滑）
        const speed = s.pose === 'charge' || this.chargeT > 0 ? 7.5 : 4.6;
        const k = 1 - Math.exp(-speed * dt);
        let tx = s.tx, ty = s.ty;
        if (s.pose === 'charge') tx += side.spec.facing * 30;
        if (s.pose === 'dodge') tx -= side.spec.facing * 26;
        if (this.surgeT > 0 && side.spec.facing === this.surgeDir && this.mode === 'melee')
          tx += side.spec.facing * 22;
        s.x += (tx - s.x) * k; s.y += (ty - s.y) * k;
        // 姿態動畫
        let bob = Math.sin(this.time * 3.1 + s.phase) * 2.2; // idle 呼吸
        let rot = 0; let alpha = 1;
        if (s.poseT > 0) s.poseT -= dt;
        else if (s.pose !== 'dead' && s.pose !== 'idle') {
          s.pose = 'idle';
          s.img.texture = legionTexture(side.spec.kind, side.spec.palette);
        }
        if (s.pose === 'charge') { bob = -Math.abs(Math.sin(this.time * 13 + s.phase)) * 9; rot = side.spec.facing * .12; }
        else if (s.pose === 'attack') {
          const cheer = this.cheerUid === side.spec.uid;
          bob = cheer ? -Math.abs(Math.sin(this.time * 9 + s.phase)) * 14 : -4;
          rot = side.spec.facing * (cheer ? -.08 : .14);
        } else if (s.pose === 'dodge') { bob = -Math.sin(clamp01(1 - s.poseT / .46) * Math.PI) * 16; rot = -side.spec.facing * .16; }
        else if (s.pose === 'dead') {
          s.deadT = Math.min(1, s.deadT + dt * 2.4);
          const d = easeOut(s.deadT);
          rot = -side.spec.facing * d * 1.35; // 向後擊飛倒地
          alpha = 1 - d * .48;                 // 半透明躺地
          s.root.position.set(s.x - side.spec.facing * d * 34, s.y + d * 4);
          s.img.rotation = rot; s.root.alpha = alpha;
          continue;
        }
        if (s.reviveT < 1) { s.reviveT = Math.min(1, s.reviveT + dt * 1.8); alpha = .25 + .75 * s.reviveT; }
        s.root.position.set(s.x, s.y + bob);
        s.img.rotation = rot; s.root.alpha = alpha;
        const breathe = 1 + Math.sin(this.time * 3.1 + s.phase) * .012;
        s.img.scale.set(s.baseScale * side.spec.facing, s.baseScale * breathe);
      }
    }
    // 迷你特效/延遲事件
    for (let i = this.fxs.length - 1; i >= 0; i--) {
      const fx = this.fxs[i];
      fx.t += dt;
      if (fx.t < 0) continue;
      const k = clamp01(fx.t / (fx.ms / 1000));
      fx.step(k);
      if (k >= 1) { fx.g.destroy({ children: true }); this.fxs.splice(i, 1); }
    }
  }
}
