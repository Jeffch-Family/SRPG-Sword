import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import type { GameData, Unit, WeaponDef } from '../core/types';
import type { StrikeEvent } from '../core/combat';
import { sfx } from '../audio/sfx';
import { terrainAt } from '../core/grid';
import { mapViewportFit, clampMapPan, screenToTileCoords, mapSpriteHeight, isFloatingMapUnit } from '../core/viewport';
import { EXTERNAL_MAP_SPRITES as SPRITES, resolveSpriteCharId } from '../assets/externalAssets'; // #26-B 外部地圖小人
import { resolveTierAsset, spriteTierForUnit } from '../assets/tierAssets';
import { CHAPTER01_MAP_BG } from '../assets/mapBg';
import { MIO_MAP_SPRITE } from '../assets/mioAnim';

export const TILE = 60;
export let MAP_X = 160;
export const MAP_Y = 0;
export let W = 1280;
export const H = 720;
/** 滿版寬螢幕：邏輯寬擴展，地圖置中，兩側以地形延伸填滿（無黑邊）。 */
export function setLogicalWidth(w:number){ W=w; MAP_X=Math.round((W-16*TILE)/2); }

const TERRAIN_COLORS: Record<string, [number, number]> = {
  plain: [0x3d7a44, 0x356b3b], forest: [0x24543a, 0x1e4630], mountain: [0x6b6f7a, 0x5a5e68],
  river: [0x1d5f9e, 0x18507f], bridge: [0x8a6a42, 0x7a5c38], village: [0x4a7a4e, 0x3f6b43],
  fort: [0x5d6470, 0x4e545f], gate: [0x6a5a48, 0x5a4c3c], wall: [0x4a4f5a, 0x3e434d],
  cliff: [0x3c3f4a, 0x262831], fire: [0x8c3a1e, 0x6b2814], rail: [0x6e6254, 0x584e42],
  ford: [0x3b789c, 0x2f6485], pillar: [0x6b707c, 0x565b66],
};

function hash(x: number, y: number) { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; }

export interface MapPropState {
  openedChests?: Set<string>;
  visitedVillages?: ReadonlySet<string>;
  minerCages?: Record<string, 'trapped' | 'rescued' | 'executed'>;
  gates?: Record<string, { hp: number; maxHp: number; open: boolean }>;
}

export class MapScene {
  root = new Container();
  private backdrop = new Graphics();
  private world = new Container();
  private fitScale = 1;
  private fitX = 0;
  private fitY = 0;
  private pan = { x: 0, y: 0 }; // #22-v7 全幅放大後拖曳/對焦平移（邏輯px）
  private lastFit: ReturnType<typeof mapViewportFit> | null = null;
  private propLayer = new Container();
  private lastPropState?: MapPropState;
  private dangerLayer = new Container();
  private highlightLayer = new Container();
  private pathG = new Graphics();
  private terrainToken = 0;
  private forcedPath: {x:number;y:number}[]|null = null;
  private unitLayer = new Container();
  private fxLayer = new Container();
  private cursorG = new Graphics();
  private unitSprites = new Map<string, Container>();
  private unitSpriteUrls = new Map<string, string | undefined>();
  private floatingUids = new Set<string>();
  private overheadBadges = new Map<string, { talk: boolean; drop: boolean; statuses: string[] }>();
  private lastDangerEnemy = new Set<string>();
  private lastDangerEnemy2 = new Set<string>();
  private time = 0;

  private terrainLayer = new Container();
  private waterG = new Graphics();
  private waterTiles: {x:number;y:number}[] = [];
  private lastUnits: Unit[] = [];
  private lastSelected?: string;
  private lastHp?: Map<string,number>;
  private lastMove = new Set<string>();
  private lastAttack = new Set<string>();
  private lastHeal = new Set<string>();
  private lastHealMarkers = new Set<string>(); // #22-v8 可治療傷友翠綠框+十字（選補師時）
  private cursorPos: {x:number;y:number}|null = null;
  constructor(private data: GameData) {
    this.unitLayer.sortableChildren = true; // Y-sorting：下方列自然遮上方列腳部
    this.world.addChild(this.terrainLayer, this.waterG, this.propLayer, this.dangerLayer, this.highlightLayer, this.pathG, this.unitLayer, this.fxLayer, this.cursorG);
    this.root.addChild(this.backdrop, this.world);
    this.drawTerrain();
  }
  /** 切換章節地圖：重繪地形並清除單位 sprite。 */
  /** resize/旋轉：重繪延伸地形並同步單位/高亮/游標座標。 */
  relayout(cssW = window.innerWidth, cssH = window.innerHeight) {
    this.drawBackdrop();
    this.applyViewportFit(cssW, cssH);
    for (const c of this.terrainLayer.removeChildren()) c.destroy({children:true});
    this.drawTerrain();
    this.syncProps(this.lastPropState);
    this.pruneOrphanUnitSprites(); // #22-v8 全螢幕/resize 重繪先清孤兒單位疊層（紅菱徽章殘留根治）
    if (this.lastUnits.length) this.syncUnits(this.lastUnits,this.lastSelected,this.lastHp);
    this.redrawOverlays();
  }
  /** #22-v6 + QA P0-6 安全區外背景：依章節切換色調，Ch.02 焦土深褐、Ch.03 礦坑深石，杜絕 Ch.01 綠／青色圖外帶。 */
  private drawBackdrop() {
    const g = this.backdrop;
    g.clear();
    const chId = this.data.chapter.skirmishBaseChapterId ?? this.data.chapter.id;
    if (chId === 'chapter02') {
      g.rect(0, 0, W, H).fill(0x1a1410);
      g.rect(0, 0, W, 30).fill({ color: 0x0c0806, alpha: .3 });
      g.rect(0, H - 30, W, 30).fill({ color: 0x0c0806, alpha: .35 });
      return;
    }
    if (chId === 'chapter03') {
      g.rect(0, 0, W, H).fill(0x14100e);
      g.rect(0, 0, W, 30).fill({ color: 0x090706, alpha: .3 });
      g.rect(0, H - 30, W, 30).fill({ color: 0x090706, alpha: .35 });
      return;
    }
    if (chId === 'chapter04') {
      g.rect(0, 0, W, H).fill(0x0c0e18);
      g.rect(0, 0, W, 30).fill({ color: 0x06070d, alpha: .35 });
      g.rect(0, H - 30, W, 30).fill({ color: 0x06070d, alpha: .4 });
      return;
    }
    if (chId === 'chapter05') {
      g.rect(0, 0, W, H).fill(0x1b1614);
      g.rect(0, 0, W, 30).fill({ color: 0x0d0a09, alpha: .35 });
      g.rect(0, H - 30, W, 30).fill({ color: 0x0d0a09, alpha: .4 });
      return;
    }
    if (chId === 'chapter06') {
      g.rect(0, 0, W, H).fill(0x10131a);
      g.rect(0, 0, W, 30).fill({ color: 0x07090d, alpha: .4 });
      g.rect(0, H - 30, W, 30).fill({ color: 0x07090d, alpha: .45 });
      return;
    }
    g.rect(0, 0, W, H).fill(0x2e5c36);
    for (let i = 0; i < 180; i++) {
      const bx = hash(i, 211) * W, by = hash(223, i) * H;
      g.ellipse(bx, by, 46 + hash(i, 227) * 130, 20 + hash(i, 229) * 48)
        .fill({ color: [0x3d7a44, 0x2e6136, 0x47854c, 0x274f2e][i % 4], alpha: .5 });
    }
    for (let i = 0; i < 70; i++) {
      const tx = hash(i, 233) * W, ty = 24 + hash(239, i) * (H - 48);
      g.ellipse(tx + 5, ty + 16, 24, 7).fill({ color: 0x000000, alpha: .3 });
      g.poly([tx, ty - 32, tx - 20, ty + 14, tx + 20, ty + 14]).fill({ color: 0x173f2a, alpha: .88 });
      g.poly([tx, ty - 42, tx - 13, ty - 2, tx + 13, ty - 2]).fill({ color: 0x235c39, alpha: .9 });
    }
    g.rect(0, 0, W, 30).fill({ color: 0x0a2414, alpha: .2 });
    g.rect(0, H - 30, W, 30).fill({ color: 0x0a2414, alpha: .24 });
  }
  /** #22-v6 四邊安全內距 fit：完整 16×12 格置於中央無 HUD 區（padTop44/Bottom40/Left146/Right188 CSS px）。 */
  applyViewportFit(cssW: number, cssH: number) {
    const ch = this.data.chapter;
    const fit = mapViewportFit({
      logicalW: W, logicalH: H, cssW, cssH,
      mapW: ch.map.width * TILE, mapH: ch.map.height * TILE,
      mapCenterX: MAP_X + ch.map.width * TILE / 2, mapCenterY: MAP_Y + ch.map.height * TILE / 2,
    });
    this.fitScale = fit.scale; this.lastFit = fit;
    this.pan = clampMapPan(this.pan, fit);
    this.fitX = fit.position.x + this.pan.x; this.fitY = fit.position.y + this.pan.y;
    this.world.scale.set(fit.scale);
    this.world.position.set(this.fitX, this.fitY);
    return fit;
  }
  /** 螢幕邏輯座標 → 地圖格（反解安全區縮放/位移，點擊與顯示同源）。 */
  /** #22-v7 拖曳捲動：螢幕邏輯位移直接平移 world，clamp 保證全列可拉離頂/底 HUD。 */
  panBy(dx: number, dy: number) {
    if (!this.lastFit) return;
    this.pan = clampMapPan({ x: this.pan.x + dx, y: this.pan.y + dy }, this.lastFit);
    this.fitX = this.lastFit.position.x + this.pan.x; this.fitY = this.lastFit.position.y + this.pan.y;
    this.world.position.set(this.fitX, this.fitY);
  }
  /** #22-v7 鏡頭對焦：目標格中心拉進安全區（留1.2格邊距），已在區內不亂跳。 */
  focusTile(gx: number, gy: number) {
    if (!this.lastFit) return;
    const cx = (MAP_X + gx * TILE + TILE / 2) * this.fitScale + this.fitX;
    const cy = (MAP_Y + gy * TILE + TILE / 2) * this.fitScale + this.fitY;
    const a = this.lastFit.availRect, m = TILE * this.fitScale * 1.2;
    let dx = 0, dy = 0;
    if (cx < a.x + m) dx = a.x + m - cx; else if (cx > a.x + a.width - m) dx = a.x + a.width - m - cx;
    if (cy < a.y + m) dy = a.y + m - cy; else if (cy > a.y + a.height - m) dy = a.y + a.height - m - cy;
    if (dx || dy) this.panBy(dx, dy);
  }
  screenToTile(px: number, py: number) {
    return screenToTileCoords(px, py, this.fitX, this.fitY, this.fitScale, MAP_X, MAP_Y, TILE);
  }
  tileToLogical(gx: number, gy: number) {
    return {
      x: (MAP_X + gx * TILE + TILE / 2) * this.fitScale + this.fitX,
      y: (MAP_Y + gy * TILE + TILE / 2) * this.fitScale + this.fitY,
    };
  }
  /** #22-v8 單一來源清理：highlightLayer/path/cursor 全清後依 last* 集合即時重繪，嚴禁孤兒疊層。 */
  redrawOverlays() {
    const move = this.lastMove, attack = this.lastAttack, heal = this.lastHeal, markers = this.lastHealMarkers;
    for (const c of this.highlightLayer.removeChildren()) c.destroy();
    this.pathG.clear(); this.cursorG.clear();
    this.setHighlights(move, attack, heal, markers);
    if (this.cursorPos) this.drawCursor();
    this.redrawPathPreview();
  }
  /** #22-v8 清除不在存活名單內的單位 sprite（全螢幕切換後歪在空地的紅菱徽章即此類孤兒）。 */
  pruneOrphanUnitSprites() {
    const alive = new Set(this.lastUnits.filter((u) => u.alive).map((u) => u.uid));
    for (const [uid, c] of this.unitSprites) {
      if (!alive.has(uid)) { c.destroy({ children: true }); this.unitSprites.delete(uid); this.unitSpriteUrls.delete(uid); }
    }
    // 單位層只准 unitSprites 內的容器，其餘一律移除銷毀
    const keep = new Set(this.unitSprites.values());
    for (const c of [...this.unitLayer.children]) if (!keep.has(c as Container)) c.destroy({ children: true });
  }
  setChapter() {
    this.pan = { x: 0, y: 0 };
    this.lastUnits = [];
    this.lastPropState = undefined;
    this.waterG.clear();
    for (const c of this.terrainLayer.removeChildren()) c.destroy({children:true});
    for (const c of this.propLayer.removeChildren()) c.destroy({children:true});
    for (const c of this.unitLayer.removeChildren()) c.destroy({children:true});
    for (const c of this.fxLayer.removeChildren()) c.destroy({children:true});
    this.unitSprites.clear();
    this.unitSpriteUrls.clear();
    this.clearHighlights();
    this.setCursor(null);
    const cssW = typeof window !== 'undefined' ? window.innerWidth : W;
    const cssH = typeof window !== 'undefined' ? window.innerHeight : H;
    this.drawBackdrop();
    this.applyViewportFit(cssW, cssH);
    this.drawTerrain();
  }

  /** 第一章：單張底圖（外部 assets/maps/chapter01_bg.png 優先，內嵌 WebP 後備）＋兩側滿版延伸＋淡格線。
   *  底圖 1920x1440 = 16x12 格 x 120px，顯示縮至 960x720（TILE=60）置於 (MAP_X,MAP_Y)，觸控座標不變。 */

  /** 兩側延伸裝飾：草原/土路/森林/村屋/營帳填滿寬螢幕邊區，不留純綠空邊。 */
  private drawSideExtension(ext: Graphics, mapW: number) {
    const L = MAP_X, R = MAP_X + mapW;
    ext.rect(0, 0, W, H).fill(0x356b3b);
    // 草地斑塊（全寬，底圖下亦可）
    for (let i = 0; i < 240; i++) {
      const bx = hash(i, 41) * W, by = hash(42, i) * H;
      ext.ellipse(bx, by, 46 + hash(i, 43) * 130, 20 + hash(i, 44) * 48)
        .fill({ color: [0x3d7a44, 0x2e6136, 0x47854c, 0x274f2e][i % 4], alpha: .5 });
    }
    // 土路向左右延伸（對齊地圖村莊→橋→城門道路高度）
    for (const ry of [318, 468]) {
      ext.poly([0, ry + 26, L + 30, ry - 6, L + 30, ry + 34, 0, ry + 66]).fill({ color: 0x9a7a4e, alpha: .85 });
      // #22-v9 移除右側界外懸空斷頭泥路（未接主道路，界外只留樹林裝飾）
      for (let i = 0; i < 26; i++) {
        ext.circle(hash(i, ry) * L, ry + 8 + hash(ry, i) * 44, 2 + hash(i, 7) * 3.4).fill({ color: 0x7a5f3a, alpha: .8 });
      }
    }
    // 兩側密林（避開道路與地圖本體）
    const tree = (tx: number, ty: number, sc: number) => {
      ext.ellipse(tx + 6 * sc, ty + 17 * sc, 26 * sc, 8 * sc).fill({ color: 0x000000, alpha: .34 });
      ext.rect(tx - 3 * sc, ty + 4 * sc, 6 * sc, 14 * sc).fill(0x5a4230);
      ext.poly([tx, ty - 34 * sc, tx - 21 * sc, ty + 15 * sc, tx + 21 * sc, ty + 15 * sc]).fill({ color: 0x173f2a, alpha: .95 });
      ext.poly([tx, ty - 44 * sc, tx - 14 * sc, ty - 2 * sc, tx + 14 * sc, ty - 2 * sc]).fill({ color: 0x235c39, alpha: .95 });
      ext.circle(tx - 15 * sc, ty + 9 * sc, 12 * sc).fill({ color: 0x2c6b3c, alpha: .9 });
      ext.circle(tx + 15 * sc, ty + 11 * sc, 11 * sc).fill({ color: 0x35784a, alpha: .88 });
    };
    for (let i = 0; i < 110; i++) {
      const leftSide = i % 2 === 0;
      const tx = leftSide ? hash(i, 45) * Math.max(40, L - 16) : R + 16 + hash(i, 45) * Math.max(40, W - R - 32);
      const ty = 26 + hash(46, i) * (H - 52);
      if (Math.abs(ty - 350) < 52 || Math.abs(ty - 440) < 52) continue; // 道路留空
      tree(tx, ty, .75 + hash(i, 47) * .8);
    }
    // #22-v5 村屋/營帳只畫在正式格內，延伸背景禁重複生成界外房屋帳篷
    // 野花/岩石點綴
    for (let i = 0; i < 170; i++) {
      const leftSide = i % 2 === 0;
      const fx = leftSide ? hash(i, 51) * Math.max(30, L - 8) : R + 8 + hash(i, 51) * Math.max(30, W - R - 16);
      const fy = hash(52, i) * H;
      ext.circle(fx, fy, 1.8 + hash(i, 53) * 2.2).fill({ color: [0xffe27a, 0xffb7d5, 0xffffff, 0x9fd8ff][i % 4], alpha: .9 });
    }
    // 地圖邊緣柔和過渡＋四角暗角，消除硬直切邊
    for (let i = 0; i < 12; i++) {
      const a = .16 * (1 - i / 12);
      ext.rect(L - 4 - i * 5, 0, 5, H).fill({ color: 0x1d4026, alpha: a });
      ext.rect(R + i * 5, 0, 5, H).fill({ color: 0x1d4026, alpha: a });
    }
    ext.rect(0, 0, W, 26).fill({ color: 0x0a2414, alpha: .22 });
    ext.rect(0, H - 26, W, 26).fill({ color: 0x0a2414, alpha: .26 });
  }

  /** #22-v4 離屏 Canvas 厚塗覆層：不依賴 public，疊在底圖上補草斑/土徑/河岸/AO/暗角/兩翼與村屋營帳。 */
  private makePainterlyOverlay(): Sprite | null {
    if (typeof document === 'undefined') return null;
    const ch = this.data.chapter;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, W); canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const mapW = ch.map.width * TILE, mapH = ch.map.height * TILE;
    const terrId = (x: number, y: number) => (x < 0 || y < 0 || x >= ch.map.width || y >= ch.map.height) ? 'plain' : terrainAt(this.data, ch, x, y).id;
    const ellipse = (x: number, y: number, rx: number, ry: number, color: string) => {
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, hash(x, y) * .7 - .35, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
    };
    const isProtectedFeature = (px: number, py: number) => {
      const gx = Math.floor((px - MAP_X) / TILE);
      const gy = Math.floor((py - MAP_Y) / TILE);
      if (gx < 0 || gy < 0 || gx >= ch.map.width || gy >= ch.map.height) return false;
      if (ch.id === 'chapter01' && gx >= 10 && gy <= 3) return true;
      return ['wall', 'fort', 'gate', 'river', 'bridge', 'village'].includes(terrId(gx, gy));
    };
    // 草地明暗筆觸與邊界層（全畫面，避開城堡／城門／河道／村屋避免陸地覆蓋建築）
    ctx.save();
    if (ch.id === 'chapter01') {
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.rect(MAP_X + 10 * TILE - 8, MAP_Y, 6 * TILE + 8, 4 * TILE + 6);
      ctx.clip('evenodd');
    }
    for (let i = 0; i < 420; i++) {
      const x = hash(i, 71) * W, y = hash(73, i) * H;
      if (isProtectedFeature(x, y)) continue;
      ellipse(x, y, 24 + hash(i, 79) * 92, 9 + hash(i, 83) * 34,
        i % 4 === 0 ? 'rgba(214,190,110,.10)' : i % 3 === 0 ? 'rgba(18,52,30,.18)' : 'rgba(116,166,82,.13)');
    }
    for (let i = 0; i < 760; i++) {
      const x = hash(i, 89) * W, y = hash(97, i) * H;
      if (isProtectedFeature(x, y)) continue;
      ctx.strokeStyle = i % 5 ? 'rgba(150,205,105,.34)' : 'rgba(238,220,150,.42)';
      ctx.lineWidth = 1.4; ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x - 3 + hash(i, 101) * 6, y - 6 - hash(i, 103) * 8);
      ctx.moveTo(x + 3, y); ctx.lineTo(x + 5, y - 8); ctx.stroke();
      if (i % 9 === 0 && !isProtectedFeature(x + 8, y + 2)) { ctx.fillStyle = 'rgba(150,154,160,.72)'; ctx.beginPath(); ctx.ellipse(x + 8, y + 2, 3 + hash(i, 107) * 5, 2 + hash(i, 109) * 3, .4, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
    // #22-v10 單一條完整貫通厚塗河道：先以草地覆蓋底圖舊灰藍河彎，再以連續緞帶
    // （泥草岸→沙岸→深藍綠水體→亮面水波）一筆貫通上緣至底緣，禁逐格亮藍積木/黑框/接縫。
    const riverRows: { cx: number; cy: number; minX: number; maxX: number }[] = [];
    for (let y = 0; y < ch.map.height; y++) {
      const xs: number[] = [];
      for (let x = 0; x < ch.map.width; x++) if (['river', 'bridge'].includes(terrId(x, y))) xs.push(x);
      if (xs.length) riverRows.push({
        cx: MAP_X + (Math.min(...xs) + Math.max(...xs) + 1) * TILE / 2,
        cy: MAP_Y + y * TILE + TILE / 2,
        minX: MAP_X + Math.min(...xs) * TILE, maxX: MAP_X + (Math.max(...xs) + 1) * TILE,
      });
    }
    if (riverRows.length >= 2) {
      const minX = Math.min(...riverRows.map((r) => r.minX)), maxX = Math.max(...riverRows.map((r) => r.maxX));
      // 草地覆蓋帶：徹底抹除底圖殘留舊灰河彎（單位腳下灰尾巴根源）
      const cover = ctx.createLinearGradient(minX - 10, 0, maxX + 10, 0);
      cover.addColorStop(0, 'rgba(53,107,59,0)'); cover.addColorStop(.12, '#356b3b');
      cover.addColorStop(.88, '#356b3b'); cover.addColorStop(1, 'rgba(53,107,59,0)');
      ctx.fillStyle = cover; ctx.fillRect(minX - 10, -4, maxX - minX + 20, H + 8);
      for (let i = 0; i < 260; i++)
        ellipse(minX - 6 + hash(i, 401) * (maxX - minX + 12), hash(409, i) * H,
          12 + hash(i, 419) * 30, 5 + hash(i, 421) * 12,
          i % 3 ? 'rgba(71,133,76,.35)' : 'rgba(39,79,46,.4)');
      const centerX = (minX + maxX) / 2;
      const path = (wobble: number) => {
        ctx.beginPath();
        ctx.moveTo(centerX + Math.sin(-1.2) * wobble, -36); // 上游貫通地圖上緣
        riverRows.forEach((r, i) => {
          const x = r.cx + Math.sin(i * 1.35) * wobble;
          if (i === 0) ctx.lineTo(x, r.cy);
          else {
            const prev = riverRows[i - 1];
            ctx.quadraticCurveTo(prev.cx + Math.sin((i - 1) * 1.35) * wobble, prev.cy + TILE / 2, x, r.cy);
          }
        });
        ctx.lineTo(centerX + Math.sin(riverRows.length * 1.35) * wobble, H + 36); // 下游銜接地圖底緣
      };
      const ribbon = (width: number, style: string | CanvasGradient) => {
        path(5); ctx.strokeStyle = style; ctx.lineWidth = width;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
      };
      ribbon(116, 'rgba(62,96,52,.96)');   // 外泥草岸（收束於河道格寬 120 內）
      ribbon(104, 'rgba(122,110,72,.92)'); // 泥沙岸
      const waterGrad = ctx.createLinearGradient(minX, 0, maxX, 0);
      waterGrad.addColorStop(0, '#14506e'); waterGrad.addColorStop(.32, '#1d6f8e');
      waterGrad.addColorStop(.58, '#2a8aa8'); waterGrad.addColorStop(1, '#123f5c');
      ribbon(92, waterGrad);                // 深藍綠水體（去高飽和青藍）
      ribbon(58, 'rgba(64,150,175,.5)');   // 亮面
      ribbon(26, 'rgba(165,220,230,.34)'); // 中央流光
      // 岸邊 scallop＋蘆葦＋碎石：打散直邊，右岸不越入可通行草地格
      for (let i = 0; i < 72; i++) {
        const side = i % 2 ? 1 : -1;
        const ex = centerX + side * (52 + hash(i, 431) * 7), ey = hash(433, i) * H;
        ellipse(ex, ey, 7 + hash(i, 439) * 6, 9 + hash(i, 443) * 7,
          i % 3 ? 'rgba(62,110,58,.94)' : 'rgba(96,138,70,.9)');
        if (i % 3 === 0) {
          ctx.strokeStyle = 'rgba(110,175,100,.95)'; ctx.lineWidth = 1.8; ctx.beginPath();
          ctx.moveTo(ex, ey + 5); ctx.lineTo(ex - 2, ey - 9);
          ctx.moveTo(ex + 3, ey + 5); ctx.lineTo(ex + 5, ey - 10); ctx.stroke();
        }
        if (i % 4 === 0) ellipse(ex - side * 5, ey + 8, 3 + hash(i, 449) * 3, 2.4, 'rgba(141,146,156,.92)');
      }
      // 上游源頭岩塊＋深影灌木自然遮收（河已貫通上緣，僅作岸景）
      for (let i = 0; i < 8; i++)
        ellipse(minX + 8 + i * 15, 4 + hash(i, 457) * 9, 9 + hash(i, 461) * 6, 6,
          i % 2 ? 'rgba(38,84,48,.96)' : 'rgba(112,118,126,.95)');
      // 水面靜態波光（動態水波在 update 以中心線繪製）
      for (let i = 0; i < 46; i++) {
        const wx = centerX + (hash(i, 463) - .5) * 62, wy = hash(467, i) * H;
        ctx.strokeStyle = 'rgba(190,235,245,.4)'; ctx.lineWidth = 1.7; ctx.beginPath();
        ctx.moveTo(wx - 11, wy); ctx.quadraticCurveTo(wx, wy - 4, wx + 12, wy); ctx.stroke();
      }
    }
    // 城牆腳 AO
    for (let y = 0; y < ch.map.height; y++) for (let x = 0; x < ch.map.width; x++) {
      const t = terrId(x, y), px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
      if (['wall', 'fort', 'gate'].includes(t)) {
        const ao = ctx.createLinearGradient(0, py + TILE - 24, 0, py + TILE + 14);
        ao.addColorStop(0, 'rgba(0,0,0,0)'); ao.addColorStop(.55, 'rgba(0,0,0,.42)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ao; ctx.fillRect(px - 4, py + TILE - 24, TILE + 8, 38);
      }
    }
    const drawHouse = (hx: number, hy: number, s = 1) => {
      ellipse(hx + 36 * s, hy + 54 * s, 46 * s, 10 * s, 'rgba(0,0,0,.38)');
      ctx.fillStyle = '#e6d7b8'; ctx.fillRect(hx + 8 * s, hy + 22 * s, 56 * s, 32 * s);
      ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 4 * s;
      ctx.strokeRect(hx + 8 * s, hy + 22 * s, 56 * s, 32 * s);
      ctx.beginPath(); ctx.moveTo(hx + 22 * s, hy + 22 * s); ctx.lineTo(hx + 22 * s, hy + 54 * s);
      ctx.moveTo(hx + 50 * s, hy + 22 * s); ctx.lineTo(hx + 50 * s, hy + 54 * s);
      ctx.moveTo(hx + 8 * s, hy + 38 * s); ctx.lineTo(hx + 64 * s, hy + 38 * s); ctx.stroke();
      ctx.fillStyle = '#8f4436'; ctx.beginPath(); ctx.moveTo(hx, hy + 24 * s); ctx.lineTo(hx + 36 * s, hy - 12 * s); ctx.lineTo(hx + 72 * s, hy + 24 * s); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(70,28,22,.65)'; ctx.lineWidth = 2 * s;
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(hx + (8 + i * 14) * s, hy + (20 - Math.abs(i - 2) * 5) * s); ctx.lineTo(hx + (16 + i * 12) * s, hy + 24 * s); ctx.stroke(); }
      ctx.fillStyle = '#7d828e'; ctx.fillRect(hx + 52 * s, hy - 8 * s, 10 * s, 24 * s);
      ctx.fillStyle = 'rgba(240,244,248,.55)'; ellipse(hx + 58 * s, hy - 14 * s, 8 * s, 5 * s, 'rgba(240,244,248,.42)');
      ctx.fillStyle = '#5a3d22'; ctx.fillRect(hx + 30 * s, hy + 36 * s, 13 * s, 18 * s);
      ctx.fillStyle = '#ffe9a8'; ctx.shadowColor = '#ffcf6a'; ctx.shadowBlur = 12 * s;
      ctx.fillRect(hx + 14 * s, hy + 29 * s, 11 * s, 11 * s); ctx.fillRect(hx + 48 * s, hy + 29 * s, 11 * s, 11 * s);
      ctx.shadowBlur = 0;
    };
    for (let y = 0; y < ch.map.height; y++) for (let x = 0; x < ch.map.width; x++)
      if (terrId(x, y) === 'village') drawHouse(MAP_X + x * TILE - 6, MAP_Y + y * TILE - 4, .92);
    // 左右翼：錯落樹林、岩石、木柵（#22-v5 禁界外村屋/營帳重複），消除塑膠綠空邊
    const tree = (tx: number, ty: number, s: number) => {
      ellipse(tx + 7 * s, ty + 20 * s, 28 * s, 8 * s, 'rgba(0,0,0,.36)');
      ctx.fillStyle = '#5a4230'; ctx.fillRect(tx - 3 * s, ty + 5 * s, 6 * s, 16 * s);
      for (const [dy, r, col] of [[-28, 25, '#173f2a'], [-40, 18, '#235c39'], [-50, 12, '#2f7347']] as const) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(tx, ty + dy * s); ctx.lineTo(tx - r * s, ty + 16 * s); ctx.lineTo(tx + r * s, ty + 16 * s); ctx.closePath(); ctx.fill();
      }
      ellipse(tx - 15 * s, ty + 10 * s, 14 * s, 10 * s, 'rgba(44,107,60,.88)');
      ellipse(tx + 15 * s, ty + 12 * s, 13 * s, 9 * s, 'rgba(53,120,74,.86)');
    };
    const fence = (x: number, y: number, dir: 1 | -1) => {
      ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x + dir * i * 24, y + (i % 2) * 4); ctx.lineTo(x + dir * i * 24, y - 24); ctx.stroke(); }
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - dir * 6, y - 18); ctx.lineTo(x + dir * 102, y - 14);
      ctx.moveTo(x - dir * 6, y - 7); ctx.lineTo(x + dir * 102, y - 3); ctx.stroke();
    };
    if (MAP_X > 70) {
      for (let i = 0; i < 34; i++) tree(18 + hash(i, 113) * Math.max(30, MAP_X - 36), 34 + hash(127, i) * (H - 68), .72 + hash(i, 131) * .72);
      fence(18, 292, 1); // #22-v7 刪左下角木柵（暗紅殘字真兇：柵柱+橫桿形似文字）
    }
    const rightX = MAP_X + mapW;
    if (W - rightX > 70) {
      for (let i = 0; i < 34; i++) tree(rightX + 20 + hash(i, 137) * Math.max(30, W - rightX - 40), 34 + hash(139, i) * (H - 68), .72 + hash(i, 149) * .72);
      fence(W - 24, 292, -1); // #22-v7 刪右下角木柵（同左）
    }
    // 地圖邊框與全屏暗角
    ctx.strokeStyle = 'rgba(212,175,55,.58)'; ctx.lineWidth = 3; ctx.strokeRect(MAP_X - 2, MAP_Y - 2, mapW + 4, mapH + 4);
    ctx.strokeStyle = 'rgba(8,18,12,.72)'; ctx.lineWidth = 10; ctx.strokeRect(MAP_X + 4, MAP_Y + 4, mapW - 8, mapH - 8);
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .34, W / 2, H / 2, Math.max(W, H) * .72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(3,10,8,.46)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    const spr = new Sprite(Texture.from(canvas));
    spr.width = W; spr.height = H; spr.label = 'painterly-overlay';
    return spr;
  }

  private drawChapter01Bg() {
    const ch = this.data.chapter;
    const token = ++this.terrainToken;
    this.waterTiles = [];
    for (let y = 0; y < ch.map.height; y++) for (let x = 0; x < ch.map.width; x++) {
      const t = terrainAt(this.data, ch, x, y).id;
      if (t === 'river' || t === 'bridge') this.waterTiles.push({x, y});
    }
    const ext = new Graphics();
    this.drawSideExtension(ext, ch.map.width * TILE);
    ext.rect(MAP_X, MAP_Y, ch.map.width * TILE, ch.map.height * TILE).fill(0x3a7040); // 底圖載入前佔位
    // 淡格線＋邊框（疊在底圖上）
    const grid = new Graphics();
    for (let x = 0; x <= ch.map.width; x++)
      grid.moveTo(MAP_X + x * TILE, MAP_Y).lineTo(MAP_X + x * TILE, MAP_Y + ch.map.height * TILE)
        .stroke({width: 1, color: 0xffffff, alpha: .07});
    for (let y = 0; y <= ch.map.height; y++)
      grid.moveTo(MAP_X, MAP_Y + y * TILE).lineTo(MAP_X + ch.map.width * TILE, MAP_Y + y * TILE)
        .stroke({width: 1, color: 0xffffff, alpha: .07});
    grid.rect(MAP_X - 2, MAP_Y - 2, ch.map.width * TILE + 4, ch.map.height * TILE + 4)
      .stroke({width: 3, color: 0xd4af37, alpha: .62});
    grid.rect(MAP_X, MAP_Y, ch.map.width * TILE, ch.map.height * TILE)
      .stroke({width: 10, color: 0x000000, alpha: .14});
    const overlay = this.makePainterlyOverlay();
    this.terrainLayer.addChild(ext, ...(overlay ? [overlay] : []), grid);
    // #22-v10 木橋一體橋面：以橋格 bounding box 一次繪製，木板橫貫全寬，
    // 無 2x2 四格十字中縫、無黑框；左右橋頭泥土漸層銜接，欄杆只畫上下外緣。
    const deck = new Graphics();
    const bridgeTiles: { x: number; y: number }[] = [];
    for (let y = 0; y < ch.map.height; y++) for (let x = 0; x < ch.map.width; x++)
      if (terrainAt(this.data, ch, x, y).id === 'bridge') bridgeTiles.push({ x, y });
    if (bridgeTiles.length) {
      const bx = MAP_X + Math.min(...bridgeTiles.map((t) => t.x)) * TILE;
      const by = MAP_Y + Math.min(...bridgeTiles.map((t) => t.y)) * TILE;
      const bw = (Math.max(...bridgeTiles.map((t) => t.x)) - Math.min(...bridgeTiles.map((t) => t.x)) + 1) * TILE;
      const bh = (Math.max(...bridgeTiles.map((t) => t.y)) - Math.min(...bridgeTiles.map((t) => t.y)) + 1) * TILE;
      deck.ellipse(bx + bw / 2, by + bh - 4, bw * .48, 10).fill({ color: 0x06283f, alpha: .34 }); // 橋下柔影
      deck.ellipse(bx - 4, by + bh / 2, 20, bh * .42).fill({ color: 0x9a7a4e, alpha: .85 }); // 左橋頭泥路漸層
      deck.ellipse(bx + bw + 4, by + bh / 2, 20, bh * .42).fill({ color: 0x9a7a4e, alpha: .85 }); // 右橋頭
      deck.ellipse(bx - 14, by + bh / 2, 14, bh * .3).fill({ color: 0xbfa071, alpha: .55 });
      deck.ellipse(bx + bw + 14, by + bh / 2, 14, bh * .3).fill({ color: 0xbfa071, alpha: .55 });
      // 深棕木板：每列橫貫全寬，列間柔和陰影縫（透水），木紋連續不斷格
      const rows = Math.max(4, Math.round(bh / 15));
      for (let i = 0; i < rows; i++) {
        const py = by + 6 + i * ((bh - 12) / rows), ph = (bh - 12) / rows - 3;
        deck.roundRect(bx + 4, py, bw - 8, ph, 3).fill(i % 2 ? 0x8a6540 : 0x9a7448);
        deck.roundRect(bx + 6, py + 1.2, bw - 12, 2.2, 1.1).fill({ color: 0xc49a63, alpha: .7 });
        deck.moveTo(bx + 10, py + ph * .62)
          .quadraticCurveTo(bx + bw / 2, py + ph * .45 + hash(i, 3) * 3, bx + bw - 10, py + ph * .6)
          .stroke({ width: 1.1, color: 0x5f452a, alpha: .45 });
        // 板端釘點（錯位，不在格界形成十字縫）
        deck.circle(bx + 14 + (i % 3) * 7, py + ph / 2, 1.8).fill({ color: 0x4a3826, alpha: .8 });
        deck.circle(bx + bw - 14 - ((i + 1) % 3) * 7, py + ph / 2, 1.8).fill({ color: 0x4a3826, alpha: .8 });
      }
      // 上下低飽和樁欄（全寬一線）
      for (const ry of [by + 5, by + bh - 5]) {
        deck.moveTo(bx + 6, ry).lineTo(bx + bw - 6, ry).stroke({ width: 3, color: 0x7a6248, alpha: .9, cap: 'round' });
        for (let i = 0; i < 5; i++)
          deck.circle(bx + 12 + i * ((bw - 24) / 4), ry, 3.4).fill(0x6b543a);
      }
    }
    this.terrainLayer.addChild(deck);
    // 城門格：底圖已繪製雙小塔拱門與鐵柵，僅疊柔和半透明石階亮面供站位辨識（不遮蓋城堡建築）
    const gateG = new Graphics();
    for (let y=0;y<ch.map.height;y++) for (let x=0;x<ch.map.width;x++)
      if (terrainAt(this.data,ch,x,y).id==='gate') {
        const px=MAP_X+x*TILE, py=MAP_Y+y*TILE;
        gateG.roundRect(px+6,py+TILE-16,TILE-12,12,3).fill({color:0xd8ccb4,alpha:.22}); // 門檻柔和石階亮面
        gateG.roundRect(px+6,py+TILE-16,TILE-12,12,3).stroke({width:1.2,color:0xfff1cc,alpha:.28});
      }
    gateG.label='gate-slab'; this.terrainLayer.addChild(gateG);
    const place = (tex: Texture) => {
      if (token !== this.terrainToken || grid.destroyed) return null;
      const spr = new Sprite(tex);
      spr.x = MAP_X; spr.y = MAP_Y;
      spr.width = ch.map.width * TILE; spr.height = ch.map.height * TILE;
      this.terrainLayer.addChildAt(spr, this.terrainLayer.getChildIndex(ext) + 1); // 底圖在厚塗覆層之下
      return spr;
    };
    // 先顯示內嵌圖（線上保證可見），外部替換圖載入成功後再換上（外部優先）
    let bgSpr: Sprite | null = null;
    loadTexture(CHAPTER01_MAP_BG).then((tex) => { bgSpr = place(tex) ?? bgSpr; }).catch(() => {});
    loadTexture('assets/maps/chapter01_bg.png').then((tex) => {
      if (token !== this.terrainToken) return;
      if (bgSpr && !bgSpr.destroyed) bgSpr.texture = tex;
      else bgSpr = place(tex) ?? bgSpr;
    }).catch(() => { /* 無外部檔：維持內嵌圖 */ });
  }

  // 火焰格＋脫出區視覺標記（疊在底圖/地形層之上、單位之下）
  private drawHazardMarkers() {
    const ch = this.data.chapter;
    const g = new Graphics(); g.label = 'hazard-markers';
    for (let y = 0; y < ch.map.height; y++) for (let x = 0; x < ch.map.width; x++) {
      if (terrainAt(this.data, ch, x, y).id !== 'fire') continue;
      const px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
      g.rect(px + 2, py + 2, TILE - 4, TILE - 4).fill({ color: 0xff5a00, alpha: .28 });
      g.rect(px + 2, py + 2, TILE - 4, TILE - 4).stroke({ width: 2.5, color: 0xff8c1a, alpha: .95 });
      for (let i = 0; i < 3; i++) {
        const fx = px + 16 + i * 14, fy = py + TILE - 10;
        g.poly([fx - 6, fy, fx, fy - 20 - (i % 2) * 7, fx + 6, fy]).fill({ color: i % 2 ? 0xffd23f : 0xff6a00, alpha: .92 });
      }
    }
    const v = ch.victory as { type?: string; escapeMaxX?: number } | undefined;
    if (v?.type === 'rescue_escape') {
      const maxX = v.escapeMaxX ?? 1;
      const ex = MAP_X, ew = (maxX + 1) * TILE, eh = ch.map.height * TILE;
      g.rect(ex + 2, MAP_Y + 2, ew - 4, eh - 4).fill({ color: 0x22d3ee, alpha: .13 });
      g.rect(ex + 2, MAP_Y + 2, ew - 4, eh - 4).stroke({ width: 3.5, color: 0x22d3ee, alpha: .95 });
      // #27-FIX 脫出箭頭朝西（←，撤離方向）
      for (let y = 0; y < ch.map.height; y++)
        g.poly([ex + ew - 4, MAP_Y + y * TILE + TILE / 2 - 8, ex + ew - 16, MAP_Y + y * TILE + TILE / 2, ex + ew - 4, MAP_Y + y * TILE + TILE / 2 + 8])
          .fill({ color: 0x22d3ee, alpha: .8 });
    }
    this.terrainLayer.addChild(g);
  }

  // Ch.02 焦土燃燒村落地圖底圖（MAP_BG_SPEC 定案；外部化 assets/bg/bg_ch02_map.webp，失敗維持焦土佔位不回綠平原）
  private drawChapter02Bg() {
    const ch = this.data.chapter;
    const token = ++this.terrainToken;
    this.waterTiles = [];
    for (let y = 0; y < ch.map.height; y++) for (let x = 0; x < ch.map.width; x++) {
      const t = terrainAt(this.data, ch, x, y).id;
      if (t === 'river' || t === 'bridge') this.waterTiles.push({x, y});
    }
    const ext = new Graphics();
    ext.rect(0, 0, W, H).fill(0x1a1410);
    ext.rect(MAP_X, MAP_Y, ch.map.width * TILE, ch.map.height * TILE).fill(0x2b2018);
    const grid = new Graphics();
    for (let x = 0; x <= ch.map.width; x++)
      grid.moveTo(MAP_X + x * TILE, MAP_Y).lineTo(MAP_X + x * TILE, MAP_Y + ch.map.height * TILE)
        .stroke({width: 1, color: 0xffffff, alpha: .07});
    for (let y = 0; y <= ch.map.height; y++)
      grid.moveTo(MAP_X, MAP_Y + y * TILE).lineTo(MAP_X + ch.map.width * TILE, MAP_Y + y * TILE)
        .stroke({width: 1, color: 0xffffff, alpha: .07});
    grid.rect(MAP_X - 2, MAP_Y - 2, ch.map.width * TILE + 4, ch.map.height * TILE + 4)
      .stroke({width: 3, color: 0xd4af37, alpha: .62});
    this.terrainLayer.addChild(ext, grid);
    this.drawHazardMarkers();
    loadTexture('assets/bg/bg_ch02_map.webp').then((tex) => {
      if (token !== this.terrainToken || grid.destroyed) return;
      const spr = new Sprite(tex);
      spr.x = MAP_X; spr.y = MAP_Y;
      spr.width = ch.map.width * TILE; spr.height = ch.map.height * TILE;
      this.terrainLayer.addChildAt(spr, this.terrainLayer.getChildIndex(ext) + 1);
    }).catch(() => { /* 維持焦土佔位 */ });
  }

  // Ch.03 血色礦坑地圖底圖（外部化 assets/bg/bg_ch03_map.webp，並疊繪礦車軌道／牢籠／寶箱標記）
  // 連貫木枕＋雙軌鋼鐵軌道（每格獨立 Graphics＋填色矩形，徹底避開 PixiJS v8 跨路徑連線）
  private drawRailNetwork(parent: Container) {
    const ch = this.data.chapter;
    const isRail = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < ch.map.width && y < ch.map.height && terrainAt(this.data, ch, x, y).id === 'rail';
    for (let y = 0; y < ch.map.height; y++) for (let x = 0; x < ch.map.width; x++) {
      if (!isRail(x, y)) continue;
      const g = new Graphics();
      const px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
      const cx = px + TILE / 2, cy = py + TILE / 2;
      const n = isRail(x, y - 1), s = isRail(x, y + 1), w = isRail(x - 1, y), e = isRail(x + 1, y);
      const horiz = w || e || (!n && !s);
      const vert = n || s;
      if (horiz) {
        for (const ox of [-20, -7, 7, 20]) {
          if ((ox < 0 && !w && (n || s)) || (ox > 0 && !e && (n || s))) continue;
          g.rect(cx + ox - 3, cy - 13, 6, 26).fill({ color: 0x3b2a1c, alpha: .85 });
        }
        const x0 = w ? px : cx - 22, x1 = e ? px + TILE : cx + 22;
        const rw = x1 - x0;
        g.rect(x0, cy - 10, rw, 4).fill({ color: 0x4b5563, alpha: .9 });
        g.rect(x0, cy - 9.5, rw, 1.5).fill({ color: 0xd1d5db, alpha: .82 });
        g.rect(x0, cy + 6, rw, 4).fill({ color: 0x4b5563, alpha: .9 });
        g.rect(x0, cy + 6.5, rw, 1.5).fill({ color: 0xd1d5db, alpha: .82 });
      }
      if (vert) {
        for (const oy of [-20, -7, 7, 20]) {
          if ((oy < 0 && !n && (w || e)) || (oy > 0 && !s && (w || e))) continue;
          g.rect(cx - 13, cy + oy - 3, 26, 6).fill({ color: 0x3b2a1c, alpha: .85 });
        }
        const y0 = n ? py : cy - 22, y1 = s ? py + TILE : cy + 22;
        const rh = y1 - y0;
        g.rect(cx - 10, y0, 4, rh).fill({ color: 0x4b5563, alpha: .9 });
        g.rect(cx - 9.5, y0, 1.5, rh).fill({ color: 0xd1d5db, alpha: .82 });
        g.rect(cx + 6, y0, 4, rh).fill({ color: 0x4b5563, alpha: .9 });
        g.rect(cx + 6.5, y0, 1.5, rh).fill({ color: 0xd1d5db, alpha: .82 });
      }
      parent.addChild(g);
    }
  }

  /** 繪製可互動／戰術物件層（寶箱／礦工牢籠／鐵柵門／守旗據點／脫出箭頭），每物件獨立 Graphics 防 Pixi v8 路徑串連。 */
  syncProps(st?: MapPropState) {
    this.lastPropState = st;
    for (const c of this.propLayer.removeChildren()) c.destroy();
    const ch = this.data.chapter;
    const mk = (lbl: string) => { const g = new Graphics(); g.label = lbl; this.propLayer.addChild(g); return g; };

    // 1. 脫出區 E（翠綠光暈＋角框＋雙層向下箭頭）
    for (const esc of ch.escapeTiles ?? []) {
      const g = mk('prop-escape');
      const px = MAP_X + esc.x * TILE, py = MAP_Y + esc.y * TILE, cx = px + TILE / 2;
      g.roundRect(px + 4, py + 4, TILE - 8, TILE - 8, 6)
        .fill({ color: 0x10b981, alpha: .16 })
        .stroke({ width: 2, color: 0x6ee7b7, alpha: .78 });
      for (const oy of [18, 30]) {
        g.beginPath().moveTo(cx - 12, py + oy).lineTo(cx, py + oy + 10).lineTo(cx + 12, py + oy)
          .stroke({ width: 3.5, color: 0x052e16, alpha: .72, cap: 'round', join: 'round' });
        g.beginPath().moveTo(cx - 12, py + oy).lineTo(cx, py + oy + 10).lineTo(cx + 12, py + oy)
          .stroke({ width: 2.2, color: 0xa7f3d0, alpha: .95, cap: 'round', join: 'round' });
      }
    }

    // 2. 防守據點旗幟（石座＋金暈＋銅旗桿＋紅金三角戰旗）
    for (const obj of ch.objectiveTiles ?? []) {
      const g = mk('prop-objective');
      const px = MAP_X + obj.x * TILE, py = MAP_Y + obj.y * TILE, cx = px + TILE / 2, cy = py + TILE / 2;
      g.ellipse(cx, cy + 12, 22, 10).fill({ color: 0xf59e0b, alpha: .2 }).stroke({ width: 2, color: 0xfde047, alpha: .85 });
      g.ellipse(cx + 2, cy + 14, 14, 5).fill({ color: 0x000000, alpha: .45 });
      g.ellipse(cx, cy + 12, 11, 5).fill(0x64748b).stroke({ width: 1.5, color: 0xe2e8f0, alpha: .75 });
      g.rect(cx - 2, py + 4, 4, 38).fill(0xd97706).stroke({ width: 1, color: 0xfef08a, alpha: .9 });
      g.circle(cx, py + 4, 3.5).fill(0xfde047);
      g.poly([cx + 2, py + 6, cx + 24, py + 13, cx + 2, py + 23]).fill(0xb91c1c).stroke({ width: 1.4, color: 0xfde047, alpha: .95 });
      g.poly([cx + 6, py + 12, cx + 14, py + 14, cx + 6, py + 17]).fill(0xfef08a);
    }

    // 3. 寶箱（手繪木箱＋弧蓋＋金邊鐵帶＋鎖頭＋閃光；已開啟顯示敞開空箱）
    for (const chest of ch.chests ?? []) {
      const g = mk('prop-chest');
      const key = chest.id ?? `${chest.x},${chest.y}`;
      const opened = st?.openedChests?.has(key) ?? false;
      const px = MAP_X + chest.x * TILE, py = MAP_Y + chest.y * TILE;
      const cx = px + TILE / 2, base = py + 47;
      g.ellipse(cx, base + 2, 20, 6).fill({ color: 0x000000, alpha: .48 });
      if (!opened) {
        g.circle(cx, py + 32, 22).fill({ color: 0xfbbf24, alpha: .16 });
        g.roundRect(cx - 17, py + 26, 34, 21, 3).fill(0x5c361a).stroke({ width: 1.8, color: 0x1c120a });
        g.roundRect(cx - 18, py + 18, 36, 11, 5).fill(0x854d23).stroke({ width: 1.8, color: 0x1c120a });
        g.rect(cx - 15, py + 20, 30, 3).fill({ color: 0xb4713a, alpha: .75 });
        g.rect(cx - 14, py + 18, 4.5, 29).fill(0xd99b26);
        g.rect(cx + 9.5, py + 18, 4.5, 29).fill(0xd99b26);
        g.rect(cx - 18, py + 26, 36, 3).fill(0xfbbf24);
        g.roundRect(cx - 4.5, py + 24, 9, 10, 2).fill(0xfde047).stroke({ width: 1.2, color: 0x713f12 });
        g.circle(cx, py + 28, 1.6).fill(0x27170b);
        g.rect(cx - 0.8, py + 28.5, 1.6, 3.2).fill(0x27170b);
        g.poly([cx, py + 5, cx + 2.5, py + 10.5, cx + 8, py + 13, cx + 2.5, py + 15.5, cx, py + 21, cx - 2.5, py + 15.5, cx - 8, py + 13, cx - 2.5, py + 10.5])
          .fill({ color: 0xfef9c3, alpha: .95 });
      } else {
        g.roundRect(cx - 17, py + 28, 34, 18, 3).fill(0x3f2918).stroke({ width: 1.5, color: 0x1c120a });
        g.rect(cx - 14, py + 27, 28, 6).fill(0x120c08);
        g.poly([cx - 18, py + 27, cx - 15, py + 17, cx + 15, py + 17, cx + 18, py + 27])
          .fill(0x5c361a).stroke({ width: 1.5, color: 0x78716c });
        g.rect(cx - 14, py + 28, 4, 18).fill(0x78716c);
        g.rect(cx + 10, py + 28, 4, 18).fill(0x78716c);
      }
    }

    // 4. 礦工牢籠（待救：縮身礦工剪影＋鐵柵籠＋銅鎖；已救：開門翠綠勾；處決：碎裂灰木）
    for (const cage of ch.minerCages ?? []) {
      const g = mk('prop-cage');
      const cState = st?.minerCages?.[cage.id] ?? 'trapped';
      const px = MAP_X + cage.x * TILE, py = MAP_Y + cage.y * TILE, cx = px + TILE / 2;
      g.ellipse(cx, py + 50, 22, 6).fill({ color: 0x000000, alpha: .5 });
      if (cState === 'trapped') {
        g.circle(cx, py + 31, 24).fill({ color: 0x4ade80, alpha: .12 });
        g.roundRect(cx - 21, py + 12, 42, 38, 3).fill(0x1f242c).stroke({ width: 2, color: 0x64748b });
        g.rect(cx - 19, py + 43, 38, 6).fill(0x57402a);
        // 籠內受困礦工剪影（全用獨立填色形狀，不用未閉合 arc）
        g.ellipse(cx, py + 39, 10, 7).fill(0x9a6f3d);
        g.circle(cx, py + 27, 6.2).fill(0xe2b890);
        g.roundRect(cx - 7, py + 20, 14, 6, 3).fill(0x64748b);
        g.circle(cx, py + 20.5, 2.2).fill(0xfef08a); // 頭燈微光
        for (const ox of [-16, -8, 0, 8, 16]) {
          g.rect(cx + ox - 1.5, py + 12, 3, 37).fill(0x334155);
          g.rect(cx + ox - 0.5, py + 12, 1.1, 37).fill({ color: 0xcbd5e1, alpha: .7 });
        }
        g.rect(cx - 21, py + 11, 42, 4).fill(0x475569).stroke({ width: 1.2, color: 0x0f172a });
        g.rect(cx - 21, py + 45, 42, 4).fill(0x475569).stroke({ width: 1.2, color: 0x0f172a });
        g.roundRect(cx - 4.5, py + 29, 9, 8.5, 2).fill(0xfbbf24).stroke({ width: 1.2, color: 0x713f12 });
        g.circle(cx, py + 33, 1.3).fill(0x1f2937);
      } else if (cState === 'rescued') {
        g.roundRect(cx - 20, py + 13, 40, 36, 4).fill({ color: 0x064e3b, alpha: .35 }).stroke({ width: 2, color: 0x4ade80, alpha: .85 });
        g.rect(cx - 20, py + 13, 6, 36).fill(0x475569);
        g.rect(cx + 14, py + 13, 6, 36).fill(0x475569);
        g.beginPath().moveTo(cx - 8, py + 31).lineTo(cx - 2, py + 38).lineTo(cx + 10, py + 22)
          .stroke({ width: 3.5, color: 0x86efac, cap: 'round', join: 'round' });
      } else {
        g.beginPath().moveTo(cx - 16, py + 42).lineTo(cx - 2, py + 26)
          .stroke({ width: 3, color: 0x52525b, cap: 'round' });
        g.beginPath().moveTo(cx - 5, py + 44).lineTo(cx + 15, py + 32)
          .stroke({ width: 3, color: 0x52525b, cap: 'round' });
        g.ellipse(cx, py + 44, 15, 5).fill({ color: 0x27272a, alpha: .85 });
      }
    }

    // 5. 鐵柵門 D（未開：石框＋鐵欄＋掛鎖＋損血條；已開／破壞：石地通道＋敞開門框）
    for (const gate of ch.ironGates ?? []) {
      const g = mk('prop-gate');
      const gs = st?.gates?.[gate.id];
      const isOpen = gs?.open ?? false;
      const px = MAP_X + gate.x * TILE, py = MAP_Y + gate.y * TILE, cx = px + TILE / 2;
      if (isOpen) {
        g.rect(px + 8, py + 4, TILE - 16, TILE - 8).fill(0x3b444f);
        g.beginPath().moveTo(px + 8, py + Math.round(TILE / 2)).lineTo(px + TILE - 8, py + Math.round(TILE / 2))
          .stroke({ width: 1.2, color: 0x262d36, alpha: .7 });
        g.rect(px + 2, py + 6, 7, TILE - 12).fill(0x475569).stroke({ width: 1, color: 0x1e293b });
        g.rect(px + TILE - 9, py + 6, 7, TILE - 12).fill(0x475569).stroke({ width: 1, color: 0x1e293b });
        g.rect(px + 10, py + TILE - 10, TILE - 20, 5).fill({ color: 0x94a3b8, alpha: .35 });
        continue;
      }
      g.rect(px + 2, py + 4, TILE - 4, TILE - 8).fill({ color: 0x0f172a, alpha: .75 });
      g.rect(px + 1, py + 3, 7, TILE - 6).fill(0x64748b).stroke({ width: 1.2, color: 0x0f172a });
      g.rect(px + TILE - 8, py + 3, 7, TILE - 6).fill(0x64748b).stroke({ width: 1.2, color: 0x0f172a });
      g.rect(px + 4, py + 5, TILE - 8, 6).fill(0x334155).stroke({ width: 1.2, color: 0x0f172a });
      g.rect(px + 4, py + TILE - 11, TILE - 8, 6).fill(0x334155).stroke({ width: 1.2, color: 0x0f172a });
      for (const ox of [-16, -8, 0, 8, 16]) {
        g.rect(cx + ox - 1.7, py + 7, 3.4, TILE - 14).fill(0x1f2937);
        g.rect(cx + ox - 0.6, py + 7, 1.2, TILE - 14).fill({ color: 0xe2e8f0, alpha: .75 });
      }
      g.roundRect(cx - 5, py + 24, 10, 11, 2).fill(0xd97706).stroke({ width: 1.2, color: 0x451a03 });
      g.circle(cx, py + 29, 1.6).fill(0x1c1917);
      if (gs && gs.hp < gs.maxHp) {
        const frac = Math.max(0, Math.min(1, gs.hp / Math.max(1, gs.maxHp)));
        g.rect(px + 6, py + 2, TILE - 12, 5).fill(0x09090b);
        g.rect(px + 7, py + 3, (TILE - 14) * frac, 3).fill(0xf59e0b);
      }
    }

    // 6. W5-01 可拜訪村莊（未拜訪：金暈＋屋頂菱標＋星芒；已拜訪：暗淡灰標＋勾）
    for (const v of ch.villages ?? []) {
      const g = mk('prop-village');
      const vKey = v.id || `${v.x},${v.y}`;
      const visited = st?.visitedVillages?.has(vKey) ?? false;
      const px = MAP_X + v.x * TILE, py = MAP_Y + v.y * TILE, cx = px + TILE / 2;
      if (!visited) {
        g.circle(cx, py + 22, 18).fill({ color: 0xfbbf24, alpha: .18 });
        g.roundRect(cx - 13, py + 19, 26, 20, 2).fill(0x785a3b).stroke({ width: 1.5, color: 0x1c120a });
        g.poly([cx, py + 7, cx + 17, py + 21, cx - 17, py + 21]).fill(0xb45309).stroke({ width: 1.5, color: 0xfde047 });
        g.roundRect(cx - 4, py + 28, 8, 11, 1).fill(0xfef08a).stroke({ width: 1, color: 0x713f12 });
        g.poly([cx, py + 1, cx + 2, py + 5.5, cx + 6.5, py + 7.5, cx + 2, py + 9.5, cx, py + 14, cx - 2, py + 9.5, cx - 6.5, py + 7.5, cx - 2, py + 5.5])
          .fill({ color: 0xfef9c3, alpha: .95 });
      } else {
        g.roundRect(cx - 13, py + 20, 26, 19, 2).fill({ color: 0x44403c, alpha: .7 }).stroke({ width: 1.2, color: 0x1c1917 });
        g.poly([cx, py + 9, cx + 16, py + 21, cx - 16, py + 21]).fill({ color: 0x57534e, alpha: .78 }).stroke({ width: 1.2, color: 0x78716c });
        g.beginPath().moveTo(cx - 5, py + 30).lineTo(cx - 1, py + 35).lineTo(cx + 6, py + 25)
          .stroke({ width: 2.5, color: 0x86efac, cap: 'round', join: 'round' });
      }
    }
  }

  private drawChapter03Bg() {
    const ch = this.data.chapter;
    const token = ++this.terrainToken;
    this.waterTiles = [];
    const ext = new Graphics();
    ext.rect(0, 0, W, H).fill(0x14100e);
    ext.rect(MAP_X, MAP_Y, ch.map.width * TILE, ch.map.height * TILE).fill(0x231b16);
    const grid = new Graphics();
    for (let x = 0; x <= ch.map.width; x++)
      grid.moveTo(MAP_X + x * TILE, MAP_Y).lineTo(MAP_X + x * TILE, MAP_Y + ch.map.height * TILE)
        .stroke({width: 1, color: 0xffffff, alpha: .07});
    for (let y = 0; y <= ch.map.height; y++)
      grid.moveTo(MAP_X, MAP_Y + y * TILE).lineTo(MAP_X + ch.map.width * TILE, MAP_Y + y * TILE)
        .stroke({width: 1, color: 0xffffff, alpha: .07});
    const railLayer = new Container();
    railLayer.label = 'rail-layer';
    this.drawRailNetwork(railLayer);
    grid.rect(MAP_X - 2, MAP_Y - 2, ch.map.width * TILE + 4, ch.map.height * TILE + 4)
      .stroke({width: 3, color: 0xd4af37, alpha: .62});
    this.terrainLayer.addChild(ext, grid, railLayer);
    this.syncProps(this.lastPropState);
    loadTexture('assets/bg/bg_ch03_map.webp').then((tex) => {
      if (token !== this.terrainToken || grid.destroyed) return;
      const spr = new Sprite(tex);
      spr.x = MAP_X; spr.y = MAP_Y;
      spr.width = ch.map.width * TILE; spr.height = ch.map.height * TILE;
      this.terrainLayer.addChildAt(spr, this.terrainLayer.getChildIndex(ext) + 1);
    }).catch(() => { /* 維持礦坑深褐佔位 */ });
  }

  // Ch.04 夜間黎明堡地圖底圖（外部化 assets/bg/bg_ch04_map.webp，守旗／寶箱統一由 propLayer 繪製）
  private drawChapter04Bg() {
    const ch = this.data.chapter;
    const token = ++this.terrainToken;
    this.waterTiles = [];
    const ext = new Graphics();
    ext.rect(0, 0, W, H).fill(0x0c0e18);
    ext.rect(MAP_X, MAP_Y, ch.map.width * TILE, ch.map.height * TILE).fill(0x191d2b);
    const grid = new Graphics();
    for (let x = 0; x <= ch.map.width; x++)
      grid.moveTo(MAP_X + x * TILE, MAP_Y).lineTo(MAP_X + x * TILE, MAP_Y + ch.map.height * TILE)
        .stroke({ width: 1, color: 0xffffff, alpha: .07 });
    for (let y = 0; y <= ch.map.height; y++)
      grid.moveTo(MAP_X, MAP_Y + y * TILE).lineTo(MAP_X + ch.map.width * TILE, MAP_Y + y * TILE)
        .stroke({ width: 1, color: 0xffffff, alpha: .07 });
    grid.rect(MAP_X - 2, MAP_Y - 2, ch.map.width * TILE + 4, ch.map.height * TILE + 4)
      .stroke({ width: 3, color: 0xd4af37, alpha: .62 });
    this.terrainLayer.addChild(ext, grid);
    this.syncProps(this.lastPropState);
    loadTexture('assets/bg/bg_ch04_map.webp').then((tex) => {
      if (token !== this.terrainToken || grid.destroyed) return;
      const spr = new Sprite(tex);
      spr.x = MAP_X; spr.y = MAP_Y;
      spr.width = ch.map.width * TILE; spr.height = ch.map.height * TILE;
      this.terrainLayer.addChildAt(spr, this.terrainLayer.getChildIndex(ext) + 1);
    }).catch(() => { /* 維持夜間深藍石牆佔位 */ });
  }

  // Ch.05 斷罪的十字路地圖底圖（外部化 assets/bg/bg_ch05_map.webp，脫出區／寶箱統一由 propLayer 繪製）
  private drawChapter05Bg() {
    const ch = this.data.chapter;
    const token = ++this.terrainToken;
    this.waterTiles = [];
    const ext = new Graphics();
    ext.rect(0, 0, W, H).fill(0x1b1614);
    ext.rect(MAP_X, MAP_Y, ch.map.width * TILE, ch.map.height * TILE).fill(0x3a2e26);
    const grid = new Graphics();
    for (let x = 0; x <= ch.map.width; x++)
      grid.moveTo(MAP_X + x * TILE, MAP_Y).lineTo(MAP_X + x * TILE, MAP_Y + ch.map.height * TILE)
        .stroke({ width: 1, color: 0xffffff, alpha: .07 });
    for (let y = 0; y <= ch.map.height; y++)
      grid.moveTo(MAP_X, MAP_Y + y * TILE).lineTo(MAP_X + ch.map.width * TILE, MAP_Y + y * TILE)
        .stroke({ width: 1, color: 0xffffff, alpha: .07 });
    grid.rect(MAP_X - 2, MAP_Y - 2, ch.map.width * TILE + 4, ch.map.height * TILE + 4)
      .stroke({ width: 3, color: 0xd4af37, alpha: .62 });
    this.terrainLayer.addChild(ext, grid);
    this.syncProps(this.lastPropState);
    loadTexture('assets/bg/bg_ch05_map.webp').then((tex) => {
      if (token !== this.terrainToken || grid.destroyed) return;
      const spr = new Sprite(tex);
      spr.x = MAP_X; spr.y = MAP_Y;
      spr.width = ch.map.width * TILE; spr.height = ch.map.height * TILE;
      this.terrainLayer.addChildAt(spr, this.terrainLayer.getChildIndex(ext) + 1);
    }).catch(() => { /* 維持峽谷岩褐佔位 */ });
  }

  // Ch.06 聖痕的真相（地下監牢／靈魂熔爐，外部化 assets/bg/bg_ch06_map.webp）
  private drawChapter06Bg() {
    const ch = this.data.chapter;
    const token = ++this.terrainToken;
    this.waterTiles = [];
    const ext = new Graphics();
    ext.rect(0, 0, W, H).fill(0x10131a);
    ext.rect(MAP_X, MAP_Y, ch.map.width * TILE, ch.map.height * TILE).fill(0x1b1f29);
    const grid = new Graphics();
    for (let x = 0; x <= ch.map.width; x++)
      grid.moveTo(MAP_X + x * TILE, MAP_Y).lineTo(MAP_X + x * TILE, MAP_Y + ch.map.height * TILE)
        .stroke({ width: 1, color: 0xffffff, alpha: .06 });
    for (let y = 0; y <= ch.map.height; y++)
      grid.moveTo(MAP_X, MAP_Y + y * TILE).lineTo(MAP_X + ch.map.width * TILE, MAP_Y + y * TILE)
        .stroke({ width: 1, color: 0xffffff, alpha: .06 });
    grid.rect(MAP_X - 2, MAP_Y - 2, ch.map.width * TILE + 4, ch.map.height * TILE + 4)
      .stroke({ width: 3, color: 0xd4af37, alpha: .62 });
    this.terrainLayer.addChild(ext, grid);
    this.syncProps(this.lastPropState);
    loadTexture('assets/bg/bg_ch06_map.webp').then((tex) => {
      if (token !== this.terrainToken || grid.destroyed) return;
      const spr = new Sprite(tex);
      spr.x = MAP_X; spr.y = MAP_Y;
      spr.width = ch.map.width * TILE; spr.height = ch.map.height * TILE;
      this.terrainLayer.addChildAt(spr, this.terrainLayer.getChildIndex(ext) + 1);
    }).catch(() => { /* 維持監牢深石佔位 */ });
  }

  // Ch.07 舊土的鐵騎（西境糧倉平原／雙橋戰場，外部化 assets/bg/bg_ch07_map.webp）
  private drawChapter07Bg() {
    const ch = this.data.chapter;
    const token = ++this.terrainToken;
    this.waterTiles = [];
    const ext = new Graphics();
    ext.rect(0, 0, W, H).fill(0x23301f);
    ext.rect(MAP_X, MAP_Y, ch.map.width * TILE, ch.map.height * TILE).fill(0x3a4f31);
    const grid = new Graphics();
    for (let x = 0; x <= ch.map.width; x++)
      grid.moveTo(MAP_X + x * TILE, MAP_Y).lineTo(MAP_X + x * TILE, MAP_Y + ch.map.height * TILE)
        .stroke({ width: 1, color: 0xffffff, alpha: .07 });
    for (let y = 0; y <= ch.map.height; y++)
      grid.moveTo(MAP_X, MAP_Y + y * TILE).lineTo(MAP_X + ch.map.width * TILE, MAP_Y + y * TILE)
        .stroke({ width: 1, color: 0xffffff, alpha: .07 });
    grid.rect(MAP_X - 2, MAP_Y - 2, ch.map.width * TILE + 4, ch.map.height * TILE + 4)
      .stroke({ width: 3, color: 0xd4af37, alpha: .62 });
    this.terrainLayer.addChild(ext, grid);
    this.syncProps(this.lastPropState);
    loadTexture('assets/bg/bg_ch07_map.webp').then((tex) => {
      if (token !== this.terrainToken || grid.destroyed) return;
      const spr = new Sprite(tex);
      spr.x = MAP_X; spr.y = MAP_Y;
      spr.width = ch.map.width * TILE; spr.height = ch.map.height * TILE;
      this.terrainLayer.addChildAt(spr, this.terrainLayer.getChildIndex(ext) + 1);
    }).catch(() => { /* 維持西境平原草褐佔位 */ });
  }

  // Ch.08 雙星墜落・大平原會戰（30×20，外部化 assets/bg/bg_ch08_map.webp）
  private drawChapter08Bg() {
    const ch = this.data.chapter;
    const token = ++this.terrainToken;
    this.waterTiles = [];
    const ext = new Graphics();
    ext.rect(0, 0, W, H).fill(0x3b2f24);
    ext.rect(MAP_X, MAP_Y, ch.map.width * TILE, ch.map.height * TILE).fill(0x524231);
    const grid = new Graphics();
    for (let x = 0; x <= ch.map.width; x++)
      grid.moveTo(MAP_X + x * TILE, MAP_Y).lineTo(MAP_X + x * TILE, MAP_Y + ch.map.height * TILE)
        .stroke({ width: 1, color: 0xffffff, alpha: .07 });
    for (let y = 0; y <= ch.map.height; y++)
      grid.moveTo(MAP_X, MAP_Y + y * TILE).lineTo(MAP_X + ch.map.width * TILE, MAP_Y + y * TILE)
        .stroke({ width: 1, color: 0xffffff, alpha: .07 });
    grid.rect(MAP_X - 2, MAP_Y - 2, ch.map.width * TILE + 4, ch.map.height * TILE + 4)
      .stroke({ width: 3, color: 0xd4af37, alpha: .62 });
    this.terrainLayer.addChild(ext, grid);
    this.syncProps(this.lastPropState);
    loadTexture('assets/bg/bg_ch08_map.webp').then((tex) => {
      if (token !== this.terrainToken || grid.destroyed) return;
      const spr = new Sprite(tex);
      spr.x = MAP_X; spr.y = MAP_Y;
      spr.width = ch.map.width * TILE; spr.height = ch.map.height * TILE;
      this.terrainLayer.addChildAt(spr, this.terrainLayer.getChildIndex(ext) + 1);
    }).catch(() => { /* 維持大平原黃昏塵土佔位 */ });
  }

  private drawTerrain() {
    const ch = this.data.chapter;
    const chId = ch.skirmishBaseChapterId ?? ch.id;
    if (chId === 'chapter01' && ch.map.width === 16 && ch.map.height === 12) { this.drawChapter01Bg(); return; }
    if (chId === 'chapter02' && ch.map.width === 22 && ch.map.height === 16) { this.drawChapter02Bg(); return; }
    if (chId === 'chapter03' && ch.map.width === 24 && ch.map.height === 16) { this.drawChapter03Bg(); return; }
    if (chId === 'chapter04' && ch.map.width === 22 && ch.map.height === 18) { this.drawChapter04Bg(); return; }
    if (chId === 'chapter05' && ch.map.width === 26 && ch.map.height === 18) { this.drawChapter05Bg(); return; }
    if (chId === 'chapter06' && ch.map.width === 24 && ch.map.height === 18) { this.drawChapter06Bg(); return; }
    if (chId === 'chapter07' && ch.map.width === 26 && ch.map.height === 18) { this.drawChapter07Bg(); return; }
    if (chId === 'chapter08' && ch.map.width === 30 && ch.map.height === 20) { this.drawChapter08Bg(); return; }
    this.terrainToken++;
    const g = new Graphics();          // 基底層
    const obj = new Graphics();        // 立體物件層（樹/房屋/要塞，帶陰影）
    this.waterTiles = [];
    const terrId = (x:number,y:number)=> (x<0||y<0||x>=ch.map.width||y>=ch.map.height)?'plain':terrainAt(this.data,ch,x,y).id;
    // 滿版延伸：地圖外兩側延續草原/遠山/樹影，寬螢幕無黑邊
    g.rect(0,0,W,H).fill(0x2e5c36);
    for(let i=0;i<130;i++){const bx=hash(i,41)*W,by=hash(42,i)*H;
      g.ellipse(bx,by,60+hash(i,43)*150,28+hash(i,44)*62).fill({color:i%3?0x3d7a44:0x274f2e,alpha:.38});}
    for(let i=0;i<46;i++){const tx=hash(i,45)*W,ty=hash(46,i)*H;
      if(tx>MAP_X-30&&tx<MAP_X+ch.map.width*TILE+30) continue;
      g.ellipse(tx+5,ty+16,24,7).fill({color:0x000000,alpha:.32});
      g.poly([tx,ty-30,tx-19,ty+14,tx+19,ty+14]).fill({color:0x173f2a,alpha:.9});
      g.poly([tx,ty-38,tx-12,ty-2,tx+12,ty-2]).fill({color:0x235c39,alpha:.92});}
    // 基底：草地大面積明暗斑塊（跨格連續，非色塊平鋪）
    g.rect(MAP_X,MAP_Y,ch.map.width*TILE,ch.map.height*TILE).fill(0x3a7040);
    for(let i=0;i<90;i++){
      const bx=MAP_X+hash(i,7)*ch.map.width*TILE, by=MAP_Y+hash(3,i)*ch.map.height*TILE;
      g.ellipse(bx,by,50+hash(i,1)*110,26+hash(i,2)*55).fill({color:i%2?0x47854c:0x2f6136,alpha:.35});
    }
    for(let i=0;i<520;i++){const gx=MAP_X+hash(i,51)*ch.map.width*TILE,gy=MAP_Y+hash(52,i)*ch.map.height*TILE;
      g.circle(gx,gy,.8+hash(i,53)*1.7).fill({color:i%4?0x5da85e:0x2a5430,alpha:.5});}
    // 道路小徑：村莊→橋→城門 的泥土路（找不到則略過）
    const find=(id:string)=>{for(let y=0;y<ch.map.height;y++)for(let x=0;x<ch.map.width;x++)if(terrId(x,y)===id)return{x,y};return null;};
    const wp=[find('village'),find('bridge'),find('gate')].filter(Boolean) as {x:number;y:number}[];
    if(wp.length>=2){
      const pts=wp.map(p=>({x:MAP_X+p.x*TILE+TILE/2,y:MAP_Y+p.y*TILE+TILE/2}));
      for(const [wdt,col,al] of [[34,0x8a6f4a,.55],[24,0xa5855c,.7],[13,0xbfa071,.65]] as const){
        g.moveTo(pts[0].x,pts[0].y);
        for(let i=1;i<pts.length;i++){const mx=(pts[i-1].x+pts[i].x)/2,my=(pts[i-1].y+pts[i].y)/2+((i%2)?26:-26);g.quadraticCurveTo(mx,my,pts[i].x,pts[i].y);}
        g.stroke({width:wdt,color:col,alpha:al});
      }
      for(let i=0;i<70;i++){const t=hash(i,21);const seg=Math.min(pts.length-2,Math.floor(t*(pts.length-1)));const lt=t*(pts.length-1)-seg;
        g.circle(pts[seg].x+(pts[seg+1].x-pts[seg].x)*lt+(hash(i,22)-.5)*22,pts[seg].y+(pts[seg+1].y-pts[seg].y)*lt+(hash(i,23)-.5)*22,1.8).fill({color:0x6e5638,alpha:.6});}
    }
    for (let y = 0; y < ch.map.height; y++) for (let x = 0; x < ch.map.width; x++) {
      const t = terrId(x,y);
      const px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
      const r = hash(x, y);
      if(t==='forest') g.ellipse(px+30,py+32,42,30).fill({color:0x1e4a30,alpha:.55});
      if(t==='mountain') g.rect(px,py,TILE,TILE).fill({color:0x5c6068,alpha:.85});
      if(t==='fort'||t==='gate'||t==='wall') g.rect(px,py,TILE,TILE).fill({color:0x565d68,alpha:.9});
      // 草葉/花（平地森林村莊）
      if(t==='plain'||t==='village'||t==='forest'){
        for(let i=0;i<8;i++){const gx=px+5+hash(x*11+i,y)*50,gy=py+10+hash(x,y*11+i)*44;
          g.moveTo(gx,gy).lineTo(gx-2,gy-6).moveTo(gx+3,gy).lineTo(gx+4,gy-7).stroke({width:1.6,color:0x8fd06a,alpha:.75});}
        if(r>.84){g.circle(px+14+r*30,py+16+r*26,2.6).fill(0xffe9a8);g.circle(px+14+r*30,py+16+r*26,1.2).fill(0xffb03c);}
      }
      if(t==='river'){
        this.waterTiles.push({x,y});
        // 水體漸層
        g.rect(px,py,TILE,TILE).fill(0x1a5c96);
        g.ellipse(px+30,py+30,34,26).fill({color:0x2a7fc4,alpha:.55});
        g.ellipse(px+22+r*16,py+20+r*18,18,11).fill({color:0x5fb8ee,alpha:.4});
        // 河岸自然過渡：鄰接陸地側畫泥沙岸+碎石
        const bank=(dx:number,dy:number)=>{
          const n=terrId(x+dx,y+dy); if(n==='river'||n==='bridge')return;
          if(dx===-1){g.rect(px,py,11,TILE).fill({color:0xa08b5e,alpha:.95});g.rect(px+9,py,5,TILE).fill({color:0xcbb98a,alpha:.8});}
          if(dx===1){g.rect(px+TILE-11,py,11,TILE).fill({color:0xa08b5e,alpha:.95});g.rect(px+TILE-14,py,5,TILE).fill({color:0xcbb98a,alpha:.8});}
          if(dy===-1){g.rect(px,py,TILE,11).fill({color:0xa08b5e,alpha:.95});g.rect(px,py+9,TILE,5).fill({color:0xcbb98a,alpha:.8});}
          if(dy===1){g.rect(px,py+TILE-11,TILE,11).fill({color:0xa08b5e,alpha:.95});g.rect(px,py+TILE-14,TILE,5).fill({color:0xcbb98a,alpha:.8});}
          for(let i=0;i<5;i++){const sx=px+(dx===-1?3+hash(i,x)*7:dx===1?TILE-10+hash(i,x)*7:6+hash(i,x)*48);
            const sy=py+(dy===-1?3+hash(y,i)*7:dy===1?TILE-10+hash(y,i)*7:6+hash(y,i)*48);
            g.circle(sx,sy,2+hash(i,y)*2.4).fill({color:0x8d929c,alpha:.95});}
          // 蘆葦
          for(let i=0;i<3;i++){const rx=px+(dx!==0?(dx<0?12:TILE-12):10+hash(i,x+y)*40),ry=py+(dy!==0?(dy<0?12:TILE-4):14+hash(x,i)*36);
            g.moveTo(rx,ry).lineTo(rx-2,ry-11).moveTo(rx+3,ry).lineTo(rx+5,ry-12).stroke({width:1.8,color:0x5da85e,alpha:.9});}
        };
        bank(-1,0);bank(1,0);bank(0,-1);bank(0,1);
      }
      if(t==='bridge'){
        g.rect(px,py,TILE,TILE).fill(0x1a5c96); // 橋下水
        g.ellipse(px+30,py+30,32,24).fill({color:0x2a7fc4,alpha:.5});
        obj.ellipse(px+32,py+40,30,12).fill({color:0x000000,alpha:.3});
        for(let i=0;i<4;i++){obj.rect(px+3,py+6+i*14,TILE-6,9).fill(0xa87f4e);obj.rect(px+3,py+6+i*14,TILE-6,2.5).fill(0xc49a63);}
        obj.rect(px+1,py,5,TILE).fill(0x543d22);obj.rect(px+TILE-6,py,5,TILE).fill(0x543d22);
        for(let i=0;i<3;i++){obj.circle(px+3.5,py+10+i*20,2.4).fill(0x8a6a42);obj.circle(px+TILE-3.5,py+10+i*20,2.4).fill(0x8a6a42);}
      }
      if(t==='forest'){
        for(let i=0;i<4;i++){const tx=px+11+hash(x*3+i,y)*38,ty=py+20+hash(x,y*3+i)*28,sc=.85+hash(i,x*y+1)*.5;
          obj.ellipse(tx+4,ty+12*sc,14*sc,5*sc).fill({color:0x000000,alpha:.35});
          obj.rect(tx-2,ty+4,4,8).fill(0x5a3d22);
          obj.poly([tx,ty-20*sc,tx-12*sc,ty+7,tx+12*sc,ty+7]).fill(0x123d27);
          obj.poly([tx,ty-26*sc,tx-8*sc,ty-3,tx+8*sc,ty-3]).fill(0x1d5c3a);
          obj.poly([tx,ty-26*sc,tx-4*sc,ty-10,tx+3*sc,ty-10]).fill({color:0x2e7d4f,alpha:.9});}
      }
      if(t==='village'){
        obj.ellipse(px+33,py+52,26,7).fill({color:0x000000,alpha:.35});
        obj.rect(px+13,py+27,34,24).fill(0xe2d2ae);obj.rect(px+13,py+27,34,5).fill(0xcbb98f);
        obj.poly([px+7,py+28,px+30,py+9,px+53,py+28]).fill(0x9e4a3a);
        obj.poly([px+30,py+9,px+53,py+28,px+44,py+28]).fill({color:0x7e382c,alpha:.8});
        obj.rect(px+26,py+37,9,14).fill(0x5a3d22);obj.rect(px+16,py+34,7,7).fill(0xffe9a8);obj.rect(px+38,py+34,7,7).fill(0xffe9a8);
      }
      if(t==='fort'||t==='gate'){
        obj.ellipse(px+33,py+54,27,7).fill({color:0x000000,alpha:.4});
        obj.rect(px+7,py+16,TILE-14,TILE-20).fill(0x8b93a1);
        obj.rect(px+7,py+16,TILE-14,6).fill(0xaeb7c4);
        for(let i=0;i<3;i++)obj.rect(px+9+i*16,py+8,10,10).fill(0x9aa3b1);
        obj.rect(px+24,py+34,12,18).fill(0x3c424d);
        obj.poly([px+30,py-2,px+49,py+6,px+30,py+14]).fill(0xc02b3a);
        obj.rect(px+29,py-2,2.5,20).fill(0x333a44);
      }
      if(t==='wall'){
        obj.ellipse(px+32,py+54,28,6).fill({color:0x000000,alpha:.35});
        obj.rect(px+2,py+12,TILE-4,TILE-14).fill(0x59606c);
        for(let i=0;i<4;i++)obj.rect(px+3+i*14,py+3,10,11).fill(0x707888);
        obj.rect(px+2,py+12,TILE-4,5).fill(0x8b95a5);
        for(let ry=0;ry<3;ry++)for(let rx=0;rx<3;rx++)
          obj.rect(px+5+rx*18+(ry%2)*8,py+22+ry*12,14,9).stroke({width:1.4,color:0x3c424d,alpha:.8});
      }
      if(t==='mountain'){
        obj.ellipse(px+33,py+52,26,7).fill({color:0x000000,alpha:.35});
        obj.poly([px+30,py+6,px+6,py+52,px+54,py+52]).fill(0x7d828e);
        obj.poly([px+30,py+6,px+30,py+52,px+54,py+52]).fill({color:0x5f646e,alpha:.85});
        obj.poly([px+30,py+6,px+20,py+24,px+40,py+24]).fill(0xeef4fa);
      }
    }
    // 彎曲河流緞帶：沿河格中心平滑曲線覆蓋方塊切邊（泥岸→沙岸→水體→亮面）
    const riverPts:{x:number;y:number}[]=[];
    for(let y=0;y<ch.map.height;y++)for(let x=0;x<ch.map.width;x++)
      if(terrId(x,y)==='river'||terrId(x,y)==='bridge')
        riverPts.push({x:MAP_X+x*TILE+TILE/2,y:MAP_Y+y*TILE+TILE/2});
    if(riverPts.length>=2){
      const ribbon=(wdt:number,col:number,al:number)=>{
        g.moveTo(riverPts[0].x,riverPts[0].y-TILE*.7);
        for(let i=0;i<riverPts.length;i++){
          const p=riverPts[i], n=riverPts[Math.min(i+1,riverPts.length-1)];
          const mx=(p.x+n.x)/2+Math.sin(i*1.7)*9, my=(p.y+n.y)/2;
          g.quadraticCurveTo(p.x+Math.sin(i*2.3)*7,p.y,mx,my);
        }
        g.lineTo(riverPts[riverPts.length-1].x,riverPts[riverPts.length-1].y+TILE*.7);
        g.stroke({width:wdt,color:col,alpha:al,cap:'round',join:'round'});
      };
      ribbon(57,0x5f6b43,.72); ribbon(51,0x8a7d58,.62); ribbon(44,0x17598f,.98);
      ribbon(34,0x2273b8,.92); ribbon(20,0x3d97d6,.55);
      // 岸邊泥石散布
      for(let i=0;i<90;i++){
        const p=riverPts[Math.floor(hash(i,31)*riverPts.length)];
        const side=hash(i,32)>.5?1:-1;
        g.circle(p.x+side*(23+hash(i,33)*9),p.y+(hash(i,34)-.5)*52,1.6+hash(i,35)*2.8)
          .fill({color:i%3?0x8d929c:0x6e5638,alpha:.95});
      }
    }
    // 森林樹冠跨格連續色塊（手繪感，壓在物件層下）
    for(let y=0;y<ch.map.height;y++)for(let x=0;x<ch.map.width;x++)if(terrId(x,y)==='forest'){
      const px=MAP_X+x*TILE,py=MAP_Y+y*TILE;
      for(let i=0;i<5;i++)
        g.ellipse(px+8+hash(x*7+i,y)*46,py+10+hash(x,y*7+i)*42,17+hash(i,x+y)*13,12+hash(i,y)*8)
          .fill({color:i%2?0x1c5233:0x27663f,alpha:.5});
    }
    // 平常網格：幾乎透明，僅選取範圍亮青/紅
    for(let x=0;x<=ch.map.width;x++)g.moveTo(MAP_X+x*TILE,MAP_Y).lineTo(MAP_X+x*TILE,MAP_Y+ch.map.height*TILE).stroke({width:1,color:0xffffff,alpha:.035});
    for(let y=0;y<=ch.map.height;y++)g.moveTo(MAP_X,MAP_Y+y*TILE).lineTo(MAP_X+ch.map.width*TILE,MAP_Y+y*TILE).stroke({width:1,color:0xffffff,alpha:.035});
    g.rect(MAP_X-3,MAP_Y-3,ch.map.width*TILE+6,ch.map.height*TILE+6).stroke({width:3,color:0xd4af37,alpha:.72});
    const overlay = this.makePainterlyOverlay();
    this.terrainLayer.addChild(g, obj, ...(overlay ? [overlay] : []));
    this.drawHazardMarkers();
    this.syncProps(this.lastPropState);
  }

  /** W3B-01：全敵危險範圍疊層（紅＝帝國 enemy、紫＝魔王軍 enemy2），獨立於選取移動／攻擊高亮。 */
  setDangerZone(enemy: Set<string>, enemy2: Set<string> = new Set()) {
    this.lastDangerEnemy = new Set(enemy);
    this.lastDangerEnemy2 = new Set(enemy2);
    for (const c of this.dangerLayer.removeChildren()) c.destroy();
    if (enemy.size === 0 && enemy2.size === 0) return;
    const g = new Graphics();
    const paintSet = (tiles: Set<string>, fillCol: number, edgeCol: number) => {
      for (const k of tiles) {
        const [x, y] = k.split(',').map(Number);
        const px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
        g.rect(px + 1, py + 1, TILE - 2, TILE - 2).fill({ color: fillCol, alpha: .24 });
        g.moveTo(px + 6, py + TILE - 6).lineTo(px + TILE - 6, py + 6)
          .stroke({ width: 1.5, color: edgeCol, alpha: .28 });
        if (!tiles.has(`${x},${y - 1}`)) g.moveTo(px, py).lineTo(px + TILE, py).stroke({ width: 2.2, color: edgeCol, alpha: .75 });
        if (!tiles.has(`${x},${y + 1}`)) g.moveTo(px, py + TILE).lineTo(px + TILE, py + TILE).stroke({ width: 2.2, color: edgeCol, alpha: .75 });
        if (!tiles.has(`${x - 1},${y}`)) g.moveTo(px, py).lineTo(px, py + TILE).stroke({ width: 2.2, color: edgeCol, alpha: .75 });
        if (!tiles.has(`${x + 1},${y}`)) g.moveTo(px + TILE, py).lineTo(px + TILE, py + TILE).stroke({ width: 2.2, color: edgeCol, alpha: .75 });
      }
    };
    paintSet(enemy, 0xff3b5c, 0xff708a);
    paintSet(enemy2, 0x9b5cff, 0xc99eff);
    this.dangerLayer.addChild(g);
  }
  clearDangerZone() {
    this.lastDangerEnemy.clear();
    this.lastDangerEnemy2.clear();
    for (const c of this.dangerLayer.removeChildren()) c.destroy();
  }
  /** W3B-01：更新地圖單位頭頂標記（💬 對話、🎁 必掉、☠/❄/⛓ 異常狀態）。 */
  setOverheadBadges(map: Map<string, { talk: boolean; drop: boolean; statuses: string[] }>) {
    this.overheadBadges = map;
    if (this.lastUnits.length) this.syncUnits(this.lastUnits, this.lastSelected, this.lastHp);
  }

  /** 聖火式範圍：移動=連片青藍光面＋發光外框＋淡十字紋；攻擊=淡粉紅面（重疊處呈紫粉）。 */
  setHighlights(move: Set<string>, attack: Set<string>, heal: Set<string> = new Set(), healMarkers: Set<string> = new Set()) {
    this.lastMove = new Set(move); this.lastAttack = new Set(attack); this.lastHeal = new Set(heal); this.lastHealMarkers = new Set(healMarkers);
    for (const c of this.highlightLayer.removeChildren()) c.destroy();
    const g = new Graphics();
    const parse = (set: Set<string>) => [...set].map((k) => k.split(',').map(Number) as [number, number]);
    const atk = parse(attack), mov = parse(move), healTiles = parse(heal);
    // #22-v2 治療面（翠綠，先畫；與攻擊重疊時紅面半透明疊加、綠框仍可辨）
    for (const [x, y] of healTiles) {
      const px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
      g.rect(px, py, TILE, TILE).fill({color: 0x2ee66b, alpha: .36});
      g.rect(px, py, TILE, TILE * .42).fill({color: 0xd8ffe2, alpha: .12});
      const cx = px + TILE / 2, cy = py + TILE / 2;
      g.moveTo(cx - 11, cy).lineTo(cx + 11, cy).moveTo(cx, cy - 11).lineTo(cx, cy + 11)
        .stroke({width: 3, color: 0xeaffef, alpha: .38, cap: 'round'});
    }
    // 攻擊面（先畫，移動面疊上後重疊格自然混色）
    for (const [x, y] of atk)
      g.rect(MAP_X + x * TILE, MAP_Y + y * TILE, TILE, TILE).fill({color: 0xff5a7a, alpha: .34});
    // 移動連片光面（滿格無縫，棋盤微差＋十字紋）
    for (const [x, y] of mov) {
      const px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
      g.rect(px, py, TILE, TILE).fill({color: 0x1e9be0, alpha: (x + y) % 2 ? .40 : .34});
      g.rect(px, py, TILE, TILE * .42).fill({color: 0x9fe8ff, alpha: .10});
      const cx = px + TILE / 2, cy = py + TILE / 2;
      g.moveTo(cx - 15, cy).lineTo(cx + 15, cy).moveTo(cx, cy - 15).lineTo(cx, cy + 15)
        .stroke({width: 2.4, color: 0xd8f6ff, alpha: .30});
      g.circle(cx, cy, 2.2).fill({color: 0xffffff, alpha: .35});
    }
    // 只描外圍邊界（連片感）：鄰格不在集合內才畫邊，寬光暈＋亮芯
    const boundary = (set: Set<string>, glow: number, core: number) => {
      const edges: [number, number, number, number][] = [];
      for (const k of set) {
        const [x, y] = k.split(',').map(Number);
        const px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
        if (!set.has(`${x},${y - 1}`)) edges.push([px, py, px + TILE, py]);
        if (!set.has(`${x},${y + 1}`)) edges.push([px, py + TILE, px + TILE, py + TILE]);
        if (!set.has(`${x - 1},${y}`)) edges.push([px, py, px, py + TILE]);
        if (!set.has(`${x + 1},${y}`)) edges.push([px + TILE, py, px + TILE, py + TILE]);
      }
      for (const [wdt, col, al] of [[8, glow, .20], [3.6, core, .95], [1.4, 0xffffff, .85]] as const)
        for (const [x1, y1, x2, y2] of edges)
          g.moveTo(x1, y1).lineTo(x2, y2).stroke({width: wdt, color: col, alpha: al, cap: 'round'});
    };
    // 細內暈：每格內縮描邊，移動淡藍、攻擊紅、治療綠在厚塗地圖上仍清楚
    const innerGlow = (tiles: [number, number][], color: number, alpha: number) => {
      for (const [x, y] of tiles) {
        const px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
        g.roundRect(px + 4, py + 4, TILE - 8, TILE - 8, 7).stroke({ width: 5, color, alpha: alpha * .28 });
        g.roundRect(px + 6, py + 6, TILE - 12, TILE - 12, 6).stroke({ width: 1.8, color: 0xffffff, alpha: alpha * .72 });
      }
    };
    innerGlow(healTiles, 0x2ee66b, .9);
    // #22-v8 可一鍵治療傷友：醒目翠綠外框＋治療十字光效（壓在範圍面之上、單位之下）
    for (const [x, y] of parse(healMarkers)) {
      const px = MAP_X + x * TILE, py = MAP_Y + y * TILE, cx = px + TILE / 2, cy = py + TILE / 2;
      g.roundRect(px + 2, py + 2, TILE - 4, TILE - 4, 8).stroke({ width: 4.5, color: 0x2ee66b, alpha: .98 });
      g.roundRect(px + 5, py + 5, TILE - 10, TILE - 10, 6).stroke({ width: 1.6, color: 0xeaffef, alpha: .9 });
      g.moveTo(cx - 9, cy - 20).lineTo(cx + 9, cy - 20).moveTo(cx, cy - 29).lineTo(cx, cy - 11)
        .stroke({ width: 5, color: 0x2ee66b, alpha: .95, cap: 'round' });
      g.moveTo(cx - 9, cy - 20).lineTo(cx + 9, cy - 20).moveTo(cx, cy - 29).lineTo(cx, cy - 11)
        .stroke({ width: 2, color: 0xffffff, alpha: .95, cap: 'round' });
    }
    innerGlow(atk, 0xff5a7a, .9);
    innerGlow(mov, 0x7deaff, .82);
    boundary(heal, 0x2ee66b, 0x7dff9e);
    boundary(attack, 0xff5a7a, 0xff8fa8);
    boundary(move, 0x22c8ff, 0x7deaff);
    this.highlightLayer.addChild(g);
    this.redrawPathPreview();
  }

  clearHighlights() {
    this.lastMove.clear(); this.lastAttack.clear(); this.lastHeal.clear(); this.lastHealMarkers.clear();
    for (const c of this.highlightLayer.removeChildren()) c.destroy();
    this.redrawPathPreview();
  }

  setCursor(x: number | null, y = 0) {
    this.cursorPos = x === null ? null : {x, y};
    this.drawCursor();
    this.redrawPathPreview();
  }

  /** 四角 L 型準星（白芯＋深色描邊，update 中呼吸微動）。 */
  private drawCursor() {
    const g = this.cursorG;
    g.clear();
    if (!this.cursorPos) return;
    const {x, y} = this.cursorPos;
    const px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
    const m = 3 + Math.sin(this.time * 5) * 1.6, len = 17;
    const corners: [number, number, number, number][] = [
      [px + m, py + m, 1, 1], [px + TILE - m, py + m, -1, 1],
      [px + m, py + TILE - m, 1, -1], [px + TILE - m, py + TILE - m, -1, -1],
    ];
    for (const [wdt, col, al] of [[7, 0x0a1a2a, .75], [4, 0xffffff, .98]] as const)
      for (const [cx, cy, sx, sy] of corners)
        g.moveTo(cx + sx * len, cy).lineTo(cx, cy).lineTo(cx, cy + sy * len)
          .stroke({width: wdt, color: col, alpha: al, cap: 'round', join: 'round'});
    g.circle(px + TILE / 2, py + TILE / 2, 2.6).fill({color: 0xffffff, alpha: .9});
  }

  /** 移動預覽路徑：選中單位 → 游標格（不在範圍內則最近移動格），在移動範圍內 BFS。 */
  private previewPath(): {x:number;y:number}[] | null {
    if (this.forcedPath) return this.forcedPath;
    const sel = this.lastUnits.find((u) => u.uid === this.lastSelected && u.alive);
    if (!sel || this.lastMove.size === 0) return null;
    let target: {x:number;y:number} | null = null;
    if (this.cursorPos && this.lastMove.has(`${this.cursorPos.x},${this.cursorPos.y}`)) {
      target = this.cursorPos;
    } else {
      let best = Infinity;
      for (const k of this.lastMove) {
        const [x, y] = k.split(',').map(Number);
        const ref = this.cursorPos ?? sel;
        const d = Math.abs(x - ref.x) + Math.abs(y - ref.y);
        if (d < best) { best = d; target = {x, y}; }
      }
    }
    if (!target || (target.x === sel.x && target.y === sel.y)) return null;
    const prev = new Map<string, string>();
    const seen = new Set([`${sel.x},${sel.y}`]);
    const queue = [{x: sel.x, y: sel.y}];
    while (queue.length) {
      const cur = queue.shift()!;
      if (cur.x === target.x && cur.y === target.y) break;
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]] as const) {
        const nx = cur.x + dx, ny = cur.y + dy, k = `${nx},${ny}`;
        if (seen.has(k) || !this.lastMove.has(k)) continue;
        seen.add(k); prev.set(k, `${cur.x},${cur.y}`); queue.push({x: nx, y: ny});
      }
    }
    if (!seen.has(`${target.x},${target.y}`)) return null;
    const path = [target];
    let k = `${target.x},${target.y}`;
    while (prev.has(k)) {
      k = prev.get(k)!;
      const [x, y] = k.split(',').map(Number);
      path.unshift({x, y});
    }
    return path.length > 1 ? path : null;
  }

  /** 白色折線箭頭（光暈底＋白芯＋箭頭＋起點圓點），壓在範圍面之上、單位之下。 */
  private redrawPathPreview() {
    const g = this.pathG;
    g.clear();
    const path = this.previewPath();
    if (!path || path.length < 2) return;
    // 簡化共線點
    const pts = path.filter((p, i) =>
      i === 0 || i === path.length - 1 ||
      !(path[i - 1].x === p.x && p.x === path[i + 1].x) &&
      !(path[i - 1].y === p.y && p.y === path[i + 1].y));
    const xy = pts.map((p) => ({x: MAP_X + p.x * TILE + TILE / 2, y: MAP_Y + p.y * TILE + TILE / 2}));
    for (const [wdt, col, al] of [[11, 0x22c8ff, .35], [6.5, 0x0a3a5a, .55], [4, 0xffffff, .98]] as const) {
      g.moveTo(xy[0].x, xy[0].y);
      for (let i = 1; i < xy.length; i++) g.lineTo(xy[i].x, xy[i].y);
      g.stroke({width: wdt, color: col, alpha: al, cap: 'round', join: 'round'});
    }
    g.circle(xy[0].x, xy[0].y, 6).fill(0xffffff).stroke({width: 2.5, color: 0x22c8ff});
    const a = xy[xy.length - 2], b = xy[xy.length - 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const tip = {x: b.x + Math.cos(ang) * 14, y: b.y + Math.sin(ang) * 14};
    for (const [scale, col, al] of [[1.35, 0x22c8ff, .45], [1, 0xffffff, .98]] as const) {
      const L = 24 * scale, Wd = 13 * scale;
      g.poly([
        tip.x, tip.y,
        b.x - Math.cos(ang) * (L - 14) + Math.cos(ang + Math.PI / 2) * Wd,
        b.y - Math.sin(ang) * (L - 14) + Math.sin(ang + Math.PI / 2) * Wd,
        b.x - Math.cos(ang) * (L - 14) - Math.cos(ang + Math.PI / 2) * Wd,
        b.y - Math.sin(ang) * (L - 14) - Math.sin(ang + Math.PI / 2) * Wd,
      ]).fill({color: col, alpha: al});
    }
  }

  syncUnits(units: Unit[], selectedUid?: string, hpOverride?: Map<string, number>) {
    this.lastUnits=units; this.lastSelected=selectedUid; this.lastHp=hpOverride;
    const seen = new Set<string>();
    for (const u of units) {
      if (!u.alive) continue;
      seen.add(u.uid);
      let c = this.unitSprites.get(u.uid);
      const nextUrl = u.charId === 'granary' || u.charId === 'furnace_core' || u.isStructure
        ? undefined
        : resolveTierAsset('map', u.charId, spriteTierForUnit(u));
      if (c && this.unitSpriteUrls.get(u.uid) !== nextUrl) {
        c.destroy({ children: true });
        this.unitSprites.delete(u.uid);
        this.unitSpriteUrls.delete(u.uid);
        this.floatingUids.delete(u.uid);
        c = undefined;
      }
      if (!c) { c = this.makeUnitSprite(u); this.unitSprites.set(u.uid, c); this.unitSpriteUrls.set(u.uid, nextUrl); this.unitLayer.addChild(c); }
      c.x = MAP_X + u.x * TILE + TILE / 2;
      c.y = MAP_Y + u.y * TILE + TILE / 2;
      c.zIndex = u.y * 10 + u.x * 0.01; // row 由上而下
      const acted = u.acted && u.faction === 'player';
      c.alpha = acted ? 0.82 : 1;
      const spr = (c.getChildByLabel('body') as Container | null)?.getChildByLabel('sprite') as Sprite | null;
      if (spr) spr.tint = acted ? 0x8d939e : 0xffffff; // 新像素小人原色，禁藍灰染色降低辨識度
      // 腳下弧形 HP（青藍=我方 / 翠綠=友軍 / 緋紅=帝國敵 / 幽紫=魔王軍敵2）
      const hp = c.getChildByLabel('hp') as Graphics;
      hp.clear();
      const frac = Math.max(0, Math.min(1, (hpOverride?.get(u.uid) ?? u.hp) / u.maxHp));
      const a0 = Math.PI * 0.14, a1 = Math.PI * 0.86;
      const factionHpCol = u.faction === 'player' ? 0x2ee6ff
        : u.faction === 'ally_npc' ? 0x4cc87a
        : u.faction === 'enemy2' ? 0x8a5cff
        : 0xff5a7a;
      hp.arc(0, 0, 23, a0, a1).stroke({width: 8, color: 0x0a1420, alpha: .72, cap: 'round'});
      if (frac > 0)
        hp.arc(0, 0, 23, a0, a0 + (a1 - a0) * frac)
          .stroke({width: 5, color: factionHpCol, alpha: .98, cap: 'round'});
      // 小型菱形標記：僅 Boss/選中顯示，不遮小人頭部（舊菱形立繪徽章已移除）
      const badge = c.getChildByLabel('badge') as Container | null;
      if (badge) {
        badge.visible = u.isBoss || u.uid === selectedUid;
        badge.scale.set(u.uid === selectedUid ? 1.15 : 1);
        badge.alpha = acted ? .75 : 1;
      }
      const wg = c.getChildByLabel('weapon') as Graphics | null;
      if (wg) this.drawWeaponIcon(wg, u);
      const oh = c.getChildByLabel('overhead') as Graphics | null;
      if (oh) this.drawOverheadBadges(oh, this.overheadBadges.get(u.uid));
      const ring = c.getChildByLabel('ring') as Graphics;
      ring.clear();
      if (u.uid === selectedUid) {
        ring.ellipse(0, 22, 29, 10).stroke({ width: 7, color: 0xd4af37, alpha: .34 })
          .ellipse(0, 22, 27, 9).stroke({ width: 3.2, color: 0xffe27a, alpha: .98 })
          .ellipse(0, 22, 20, 6.5).stroke({ width: 1.6, color: 0xfff6d8, alpha: .92 })
          .poly([0, 8, 27, 21, 0, 34, -27, 21]).stroke({ width: 2.2, color: 0xffe27a, alpha: .9 });
      } else if (u.isBoss) {
        ring.poly([0, 6, 30, 21, 0, 36, -30, 21]).stroke({ width: 2.5, color: 0xc06aff, alpha: .95 })
          .ellipse(0, 21, 25, 8).fill({ color: 0x8e44ad, alpha: .28 });
      } else {
        const ringCol = u.faction === 'player' ? 0x35c4ff
          : u.faction === 'ally_npc' ? 0x4cc87a
          : u.faction === 'enemy2' ? 0xa47bff
          : 0xff5040;
        ring.ellipse(0, 22, 19, 6).stroke({ width: 1.6, color: ringCol, alpha: .62 });
      }
    }
    for (const [uid, c] of this.unitSprites) if (!seen.has(uid)) { c.destroy({children:true}); this.unitSprites.delete(uid); this.unitSpriteUrls.delete(uid); this.floatingUids.delete(uid); }
    this.redrawPathPreview();
    this.unitLayer.children.sort((a, b) => a.y - b.y);
  }

  private makeUnitSprite(u: Unit): Container {
    const c = new Container();
    const s = u.isBoss ? 1.28 : 1; // #26-A2 Boss小人1.28x
    const movType = this.data.classes.get(u.classId)?.movType;
    const isFloating = isFloatingMapUnit(u.charId, movType);
    if (isFloating) this.floatingUids.add(u.uid);
    const shadow = new Graphics();
    shadow.label = 'shadow';
    // W3-04 飛行／浮空單位（天馬／邪眼／妖鳥／魔龍）於腳底呈現半透明懸空地面陰影
    const a1 = isFloating ? .34 : .5, a2 = isFloating ? .28 : .45;
    shadow.ellipse(0, 24, 24 * s, 7).fill({ color: 0x000000, alpha: a1 }).ellipse(0, 24, 15 * s, 4.5).fill({ color: 0x000000, alpha: a2 }); // 接觸陰影貼腳底，禁飄
    c.addChild(shadow);
    const body = new Container(); body.label = 'body';
    if (u.charId === 'granary') {
      const barn = new Graphics();
      barn.label = 'granary-structure';
      // 石造地基＋陰影
      barn.ellipse(0, 16, 26, 9).fill({ color: 0x1c1917, alpha: .88 }).stroke({ width: 1.5, color: 0x78716c });
      barn.rect(-23, 6, 46, 10).fill(0x57534e).stroke({ width: 1.2, color: 0x292524 });
      // 木構穀倉牆體＋樑柱
      barn.rect(-21, -18, 42, 24).fill(0x78502d).stroke({ width: 1.5, color: 0x27170b });
      barn.rect(-21, -18, 5, 24).fill(0x54351c);
      barn.rect(16, -18, 5, 24).fill(0x54351c);
      barn.rect(-7, -8, 14, 14).fill(0x27170b).stroke({ width: 1.2, color: 0xa16207 });
      // 堆疊糧袋
      barn.ellipse(-13, 8, 6, 4).fill(0xd6b47c).stroke({ width: 1, color: 0x78502d });
      barn.ellipse(13, 8, 6, 4).fill(0xd6b47c).stroke({ width: 1, color: 0x78502d });
      // 陶瓦人字屋頂＋金色旗徽
      barn.poly([-27, -17, 0, -37, 27, -17]).fill(0x9a3412).stroke({ width: 1.8, color: 0x431407 });
      barn.poly([-20, -19, 0, -33, 20, -19]).fill({ color: 0xc2410c, alpha: .65 });
      barn.rect(-1.2, -45, 2.4, 10).fill(0xfbbf24);
      barn.poly([1.2, -45, 13, -41, 1.2, -37]).fill(0x2563eb).stroke({ width: 1, color: 0xfde047 });
      body.addChild(barn);
      c.addChild(body);
      const ring = new Graphics(); ring.label = 'ring'; c.addChild(ring);
      const hp = new Graphics(); hp.label = 'hp'; hp.position.set(0, 18); hp.scale.y = .45; c.addChild(hp);
      const overhead = new Graphics(); overhead.label = 'overhead'; overhead.position.set(18, -48); c.addChild(overhead);
      c.addChild(this.makeBadge(u));
      return c;
    }
    if (u.charId === 'furnace_core' || u.isStructure) {
      const core = new Graphics();
      core.label = 'furnace-core';
      // 底座石環與外層熔爐魔陣
      core.ellipse(0, 14, 24, 9).fill({ color: 0x1e1b24, alpha: .95 }).stroke({ width: 2, color: 0xd97706, alpha: .85 });
      core.ellipse(0, 14, 17, 6).fill({ color: 0xf59e0b, alpha: .25 });
      // 暗鐵拘束支架
      core.rect(-21, -26, 5, 40).fill(0x334155).stroke({ width: 1.2, color: 0x0f172a });
      core.rect(16, -26, 5, 40).fill(0x334155).stroke({ width: 1.2, color: 0x0f172a });
      core.moveTo(-22, -24).lineTo(22, -24).stroke({ width: 3.5, color: 0x475569 });
      core.moveTo(-18, -10).lineTo(18, -10).stroke({ width: 2, color: 0x7c2d12, alpha: .7 });
      // 外層光暈與符文環
      core.circle(0, -10, 26).fill({ color: 0xd946ef, alpha: .18 });
      core.circle(0, -10, 20).stroke({ width: 2, color: 0xfbbf24, alpha: .78 });
      core.circle(0, -10, 15).stroke({ width: 1.5, color: 0xf472b6, alpha: .8 });
      // 靈魂結晶菱體
      core.poly([0, -34, 13, -10, 0, 12, -13, -10]).fill(0x9333ea).stroke({ width: 2, color: 0xfef08a, alpha: .95 });
      core.poly([0, -29, 8, -10, 0, 6, -8, -10]).fill(0xf43f5e);
      core.poly([0, -24, 4, -12, 0, -2, -4, -12]).fill(0xfef9c3);
      body.addChild(core);
      c.addChild(body);
      const ring = new Graphics(); ring.label = 'ring'; c.addChild(ring);
      const hp = new Graphics(); hp.label = 'hp'; hp.position.set(0, 16); hp.scale.y = .45; c.addChild(hp);
      const overhead = new Graphics(); overhead.label = 'overhead'; overhead.position.set(18, -46); c.addChild(overhead);
      c.addChild(this.makeBadge(u));
      return c;
    }
    const url = resolveTierAsset('map', u.charId, spriteTierForUnit(u)); // #23-A-Final 澪地圖小人＋兵種別名映射＋T5→T3→T1 靜態降級
    if (url) {
      // PixiJS v8: Texture.from(dataURL) 只查快取、不會載入，會得到空貼圖（單位只剩影子）。
      // 必須用 Assets.load 非同步載入；載入前先顯示後備小人，避免單位消失。
      const spr = new Sprite(Texture.EMPTY);
      spr.label = 'sprite';
      spr.anchor.set(0.5, 0.88); // 底部置中錨點，雙腳/馬蹄落格中下緣
      spr.visible = false;
      // 敵我小人統一像素風3.5頭身填滿畫布，顯示高以敵軍94為基準依身高微調（mapSpriteHeight）
      const targetH = mapSpriteHeight(u.charId, u.classId, u.isBoss, this.data.classes.get(u.classId)?.movType);
      const applySize = () => {
        const tw = spr.texture.width, th = spr.texture.height;
        if (tw > 1 && th > 1) { spr.height = targetH; spr.width = targetH * tw / th; spr.visible = true; }
      };
      spr.y = 24 - 0.12 * targetH; // 腳底 = y+0.12*高 ≈ 格中心+24
      body.addChild(spr);
      const fallback = this.fallbackFigure(u); fallback.label = 'fallback';
      body.addChild(fallback);
      loadTexture(url).then((tex) => {
        if (spr.destroyed) return;
        spr.texture = tex;
        applySize();
        if (spr.visible) fallback.destroy();
      }).catch(() => { /* 載入失敗保留後備小人 */ });
    } else {
      body.addChild(this.fallbackFigure(u));
    }
    c.addChild(body);
    const ring = new Graphics(); ring.label = 'ring'; c.addChild(ring);
    const hp = new Graphics(); hp.label = 'hp'; hp.position.set(0, 14); hp.scale.y = .42; c.addChild(hp);
    const weapon = new Graphics(); weapon.label = 'weapon'; weapon.position.set(-21, -2); c.addChild(weapon);
    const overhead = new Graphics(); overhead.label = 'overhead'; overhead.position.set(18, -56); c.addChild(overhead);
    c.addChild(this.makeBadge(u));
    return c;
  }

  /** W3B-01：單位頭頂 18×18 徽章（💬 對話、🎁 必掉、異常狀態：毒暗綠 0x16a34a 避開 enemy2 紫）。 */
  private drawOverheadBadges(g: Graphics, info?: { talk: boolean; drop: boolean; statuses: string[] }) {
    g.clear();
    if (!info) return;
    let ox = 0;
    const step = 20;
    if (info.talk) {
      g.roundRect(ox - 9, -9, 18, 16, 5).fill({ color: 0x0e2a47, alpha: .95 }).stroke({ width: 1.8, color: 0x56d8ff, alpha: .98 });
      g.poly([ox - 3, 7, ox + 2, 7, ox - 4, 12]).fill(0x56d8ff);
      g.circle(ox - 4, -1, 1.5).fill(0xfff4c2).circle(ox, -1, 1.5).fill(0xfff4c2).circle(ox + 4, -1, 1.5).fill(0xfff4c2);
      ox -= step;
    }
    if (info.drop) {
      g.roundRect(ox - 9, -9, 18, 18, 4).fill({ color: 0x2b1d08, alpha: .95 }).stroke({ width: 1.8, color: 0xffd76a, alpha: .98 });
      g.rect(ox - 5, -2, 10, 8).fill(0xf59e0b);
      g.rect(ox - 6, -5, 12, 3.5).fill(0xffdf78);
      g.rect(ox - 1.2, -5, 2.4, 11).fill(0xfff7d6);
      ox -= step;
    }
    for (const sid of info.statuses.slice(0, 2)) {
      const col = sid === 'poison' ? 0x16a34a : sid === 'freeze' ? 0x38bdf8 : 0xf59e0b;
      g.roundRect(ox - 9, -9, 18, 18, 9).fill({ color: 0x0b1220, alpha: .94 }).stroke({ width: 2, color: col, alpha: .98 });
      if (sid === 'poison') {
        g.circle(ox - 2.5, -1.5, 2.4).fill(col).circle(ox + 3, 2, 2.2).fill(col).circle(ox + 1.5, -4, 1.5).fill(0x86efac);
      } else if (sid === 'freeze') {
        g.moveTo(ox, -5).lineTo(ox, 5).moveTo(ox - 5, 0).lineTo(ox + 5, 0)
          .moveTo(ox - 3.5, -3.5).lineTo(ox + 3.5, 3.5).moveTo(ox + 3.5, -3.5).lineTo(ox - 3.5, 3.5)
          .stroke({ width: 1.6, color: 0xbae6fd });
      } else {
        g.circle(ox, 0, 4.5).stroke({ width: 1.8, color: col }).moveTo(ox - 3.5, 3.5).lineTo(ox + 3.5, -3.5).stroke({ width: 1.8, color: 0xfef3c7 });
      }
      ox -= step;
    }
  }

  /** 小型菱形標記（Boss/選中）：舊菱形立繪徽章 48x60 遮住小人頭部且畫風不搭，已移除；
   * 辨識靠新像素小人造型＋武器圖示＋陣營環，選中另有金環與速查卡立繪。 */
  private makeBadge(u: Unit): Container {
    const badge = new Container();
    badge.label = 'badge';
    badge.position.set(0, -82);
    badge.visible = false;
    const col = u.isBoss ? 0xc06aff : 0xffe27a;
    const g = new Graphics();
    g.poly([0, -8, 6, 0, 0, 8, -6, 0]).fill({ color: col, alpha: .98 })
      .poly([0, -8, 6, 0, 0, 8, -6, 0]).stroke({ width: 1.6, color: 0x0d2138, alpha: .9 })
      .circle(0, 0, 1.8).fill({ color: 0xffffff, alpha: .95 });
    badge.addChild(g);
    return badge;
  }

  /** 武器小圖示（深底圓角方框＋原創線條圖示，依目前裝備武器類型）。 */
  private drawWeaponIcon(g: Graphics, u: Unit) {
    g.clear();
    const item = u.weapons?.[u.equippedWeaponIndex ?? 0] ?? u.inventory[0];
    const def = item ? this.data.weapons.get(item.itemId) : undefined;
    const type = def?.type ?? 'item';
    const col = u.faction === 'player' ? 0x2ee6ff
      : u.faction === 'ally_npc' ? 0x4cc87a
      : u.faction === 'enemy2' ? 0x8a5cff
      : 0xff5a7a;
    g.roundRect(-11, -11, 22, 22, 5).fill({color: 0x0d2138, alpha: .92})
      .stroke({width: 1.8, color: col, alpha: .95});
    const ink = 0xeaf6ff;
    if (type === 'sword') {
      g.moveTo(-6, 6).lineTo(5, -6).stroke({width: 3, color: ink, cap: 'round'});
      g.poly([5, -8, 8, -8, 8, -5]).fill(ink);
      g.moveTo(-7, 2).lineTo(-2, 7).stroke({width: 2.6, color: 0xffd76a, cap: 'round'});
    } else if (type === 'lance') {
      g.moveTo(-7, 7).lineTo(4, -4).stroke({width: 2.8, color: 0xc49a63, cap: 'round'});
      g.poly([3, -8, 8, -8, 8, -3, 4, -3]).fill(ink);
    } else if (type === 'axe') {
      g.moveTo(-5, 7).lineTo(3, -5).stroke({width: 2.8, color: 0xc49a63, cap: 'round'});
      g.arc(2, -4, 6, -1.2, 1.5).stroke({width: 4, color: ink, cap: 'round'});
    } else if (type === 'hammer') {
      g.moveTo(-6, 7).lineTo(2, -2).stroke({width: 2.6, color: 0xc49a63, cap: 'round'});
      g.poly([-1, -6, 6, -1, 2, 3, -5, -2]).fill(0xb8c4d4).stroke({width: 1.4, color: ink});
    } else if (type === 'bow') {
      g.arc(-2, 0, 8, -1.25, 1.25).stroke({width: 2.8, color: 0xc49a63, cap: 'round'});
      g.moveTo(1, -7.5).lineTo(1, 7.5).stroke({width: 1.4, color: ink, alpha: .8});
      g.moveTo(-6, 0).lineTo(6, 0).stroke({width: 2.2, color: ink, cap: 'round'});
      g.poly([6, -3, 9, 0, 6, 3]).fill(ink);
    } else if (type === 'staff') {
      g.moveTo(-4, 8).lineTo(3, -4).stroke({width: 2.8, color: 0xc49a63, cap: 'round'});
      g.circle(4.5, -6, 3.6).fill(0x7dff9a).stroke({width: 1.6, color: ink});
    } else if (type === 'song') {
      g.circle(-3.5, 5, 2.8).fill(0xffd76a).stroke({width: 1.3, color: ink});
      g.moveTo(-1, 5).lineTo(-1, -6).lineTo(6, -8).lineTo(6, 3).stroke({width: 2, color: 0xffd76a, cap: 'round'});
      g.circle(3.5, 3, 2.6).fill(0xffd76a).stroke({width: 1.3, color: ink});
    } else if (def?.magic) {
      g.roundRect(-6, -7, 12, 14, 2).fill(0x7a4fd0).stroke({width: 1.8, color: ink});
      g.moveTo(0, -7).lineTo(0, 7).stroke({width: 1.8, color: ink});
      g.poly([0, -4, 2.4, 0, 0, 4, -2.4, 0]).fill(0xffe27a);
    } else {
      g.roundRect(-4, -2, 8, 9, 3).fill(0x5fd08a).stroke({width: 1.8, color: ink});
      g.rect(-2.5, -7, 5, 5).fill(0xc49a63);
    }
  }

  private fallbackFigure(u: Unit): Graphics {
    const theme = ['kai', 'mio', 'nia'].includes(u.charId) ? 0x1d2f52 : parseInt((u.colorTheme || '#3fa9f5').replace('#', ''), 16); // #23-A 日本學生深藏青校服色
    const g = new Graphics();
    g.poly([-13, 24, -9, -4, 9, -4, 13, 24]).fill(theme);
    g.circle(0, -13, 9.5).fill(0xf6cfb2);
    g.arc(0, -14, 10, Math.PI * 0.95, Math.PI * 2.05).fill(theme);
    return g;
  }


  private tileCenter(u: Unit) { return { x: MAP_X + u.x * TILE + TILE / 2, y: MAP_Y + u.y * TILE + TILE / 2 }; }
  private mapFloat(x: number, y: number, text: string, size: number, color: number) {
    const t = makeText(text, size, color);
    t.anchor.set(.5); t.position.set(x, y); t.scale.set(.3);
    this.fxLayer.addChild(t);
    void tween(780, (k) => {
      t.scale.set(k < .2 ? .3 + k / .2 * .95 : 1.25 - Math.max(0, k - .2) * .3);
      t.y = y - Math.max(0, k - .25) * 46;
      t.alpha = k < .7 ? 1 : 1 - (k - .7) / .3;
    }).then(() => t.destroy());
  }
  private mapSparks(x: number, y: number, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const g = new Graphics().moveTo(0, 0).lineTo(Math.cos(ang) * 11, Math.sin(ang) * 11)
        .stroke({ width: 2.2, color: i % 3 ? color : 0xffffff, alpha: .95 });
      g.position.set(x, y); g.blendMode = 'add'; this.fxLayer.addChild(g);
      const d = 22 + Math.random() * 40;
      void tween(300, (t) => { g.position.set(x + Math.cos(ang) * d * t, y + Math.sin(ang) * d * t + t * t * 22); g.alpha = 1 - t; })
        .then(() => g.destroy());
    }
  }

  /** 地圖簡易戰鬥：一擊快速結算（揮砍/投射/魔法小特效＋跳傷），必殺只簡化提示不播 Cut-in。 */
  async playMapStrike(ev: StrikeEvent, actor: Unit, target: Unit, weapon: WeaponDef | null) {
    const a = this.tileCenter(actor), b = this.tileCenter(target);
    const dir = Math.sign(b.x - a.x) || 1;
    if (ev.skillName) { // 簡化必殺提示
      sfx.cutin();
      this.mapFloat(a.x, a.y - 72, `◆ ${ev.skillName}`, 27, 0xffd23c);
      const ring = new Graphics().ellipse(0, 0, 30, 10).stroke({ width: 3, color: 0xffd23c, alpha: .95 });
      ring.position.set(a.x, a.y + 24); ring.blendMode = 'add'; this.fxLayer.addChild(ring);
      void tween(460, (t) => { ring.scale.set(1 + t * .7); ring.alpha = 1 - t; }).then(() => ring.destroy());
      await wait(340);
    }
    const ranged = weapon?.type === 'bow' || !!weapon?.magic;
    if (ranged) {
      if (weapon?.type==='bow') sfx.bow(); else sfx.weapon(weapon?.type, !!weapon?.magic);
      const color = weapon?.magic ? 0xff8a3c : 0xeaf6ff;
      const g = weapon?.type === 'bow'
        ? new Graphics().poly([13, 0, -11, -3, -7, 0, -11, 3]).fill(0xeaf6ff)
        : new Graphics().circle(0, 0, 5).fill(0xffffff).circle(0, 0, 11).stroke({ width: 3, color, alpha: .95 });
      g.position.set(a.x, a.y - 34); g.scale.x = dir; g.blendMode = 'add'; this.fxLayer.addChild(g);
      await tween(240, (t) => {
        g.position.set(a.x + (b.x - a.x) * t, a.y - 34 + (b.y - a.y) * t - Math.sin(t * Math.PI) * 22);
        if (weapon?.magic) this.mapSparks(g.x, g.y, color, 1);
      });
      g.destroy();
    } else {
      // 近戰：小人朝目標突進一小步＋揮砍弧
      const c = this.unitSprites.get(actor.uid);
      if (actor.classId==='cavalier') sfx.horse();
      sfx.weapon(weapon?.type, !!weapon?.magic);
      if (c) {
        const ox = c.x, oy = c.y;
        const dx = Math.sign(b.x - a.x) * 20, dy = Math.sign(b.y - a.y) * 14;
        await tween(210, (t) => { const k = Math.sin(t * Math.PI); c.x = ox + dx * k; c.y = oy + dy * k; });
        c.x = ox; c.y = oy;
      }
      const arc = new Graphics().arc(0, 0, 34, dir > 0 ? -1.8 : Math.PI - .6, dir > 0 ? .6 : Math.PI + 1.8)
        .stroke({ width: 4.5, color: ev.crit ? 0xffd23c : 0xbfeaff, alpha: .95 });
      arc.position.set(b.x, b.y - 26); arc.blendMode = 'add'; this.fxLayer.addChild(arc);
      void tween(240, (t) => { arc.alpha = 1 - t; arc.rotation = dir * t * .6; }).then(() => arc.destroy());
    }
    if (ev.guardSkillName) {
      sfx.guard();
      this.mapFloat(b.x, b.y - 78, `🛡 ${ev.guardSkillName}`, 22, 0x9fe0ff);
    }
    if (!ev.hit) {
      sfx.miss();
      this.mapFloat(b.x, b.y - 62, 'MISS', 27, 0xbfe6ff);
      const c = this.unitSprites.get(target.uid);
      if (c) { const ox = c.x; void tween(280, (t) => { c.x = ox - dir * Math.sin(t * Math.PI) * 16; }).then(() => { c.x = ox; }); }
    } else {
      if (ev.crit) { sfx.critBoom(); sfx.crit(); this.mapFloat(b.x, b.y - 96, 'CRITICAL', 30, 0xffd23c); }
      else sfx.hit();
      this.mapSparks(b.x, b.y - 30, ev.crit ? 0xffd23c : 0xffe9a8, ev.crit ? 20 : 12);
      this.mapFloat(b.x, b.y - 64, String(ev.damage), ev.crit ? 42 : 34, ev.crit ? 0xffd23c : 0xffffff);
      const c = this.unitSprites.get(target.uid);
      if (c) { const ox = c.x; void tween(300, (t) => { c.x = ox + dir * Math.sin(t * Math.PI) * 12; }).then(() => { c.x = ox; }); }
      if (ev.healed) this.mapFloat(a.x, a.y - 64, `+${ev.healed}`, 27, 0x7dff9a);
    }
    await wait(330);
  }

  /** 地圖簡易治療：聖光粒子＋回復跳字（必殺治療簡化提示）。 */
  async playMapHeal(healer: Unit, target: Unit, amount: number, skillName?: string) {
    const a = this.tileCenter(healer), b = this.tileCenter(target);
    if (skillName) { sfx.cutin(); this.mapFloat(a.x, a.y - 72, `◆ ${skillName}`, 27, 0xffd23c); await wait(340); }
    if (skillName) sfx.holy(); else sfx.heal();
    for (let i = 0; i < 22; i++) {
      const x = b.x + (Math.random() - .5) * 52, y0 = b.y - 96 - Math.random() * 30;
      const g = new Graphics().poly([0, -6, 3, 0, 0, 6, -3, 0]).fill({ color: i % 2 ? 0xffd76a : 0x7dff9a, alpha: .95 });
      g.position.set(x, y0); g.blendMode = 'add'; this.fxLayer.addChild(g);
      void tween(560, (t) => { g.y = y0 + (b.y + 16 - y0) * t; g.alpha = t < .8 ? 1 : 1 - (t - .8) / .2; })
        .then(() => g.destroy());
    }
    await wait(420);
    this.mapFloat(b.x, b.y - 64, `+${amount}`, skillName ? 42 : 34, skillName ? 0xffd23c : 0x7dff9a);
    if (skillName) this.mapFloat(b.x, b.y - 98, 'CRITICAL HEAL', 26, 0xffd23c);
    await wait(360);
  }

  /** W3-02 歌姬「歌唱」聲波環地圖演出：歌姬與目標綻放多層金色同心聲波環＋音符粒子＋再行動浮字（SFX 自動降級）。 */
  async playMapSong(singer: Unit, target: Unit) {
    const a = this.tileCenter(singer), b = this.tileCenter(target);
    sfx.song();
    const spawnWaves = (cx: number, cy: number, delayMs: number, col: number) => {
      for (let i = 0; i < 3; i++) {
        window.setTimeout(() => {
          const ring = new Graphics().ellipse(0, 0, 22, 11).stroke({ width: 3, color: col, alpha: .95 });
          ring.position.set(cx, cy + 12);
          ring.blendMode = 'add';
          this.fxLayer.addChild(ring);
          void tween(520, (t) => {
            ring.scale.set(1 + t * 1.9);
            ring.alpha = (1 - t) * .9;
          }).then(() => ring.destroy());
        }, delayMs + i * 110);
      }
    };
    spawnWaves(a.x, a.y, 0, 0xffd76a);
    spawnWaves(b.x, b.y, 120, 0x7df0ff);
    for (let i = 0; i < 16; i++) {
      const x = b.x + (Math.random() - .5) * 48;
      const y0 = b.y + 10;
      const g = new Graphics().circle(0, 0, 3.4).fill({ color: i % 2 ? 0xffd76a : 0xfff2b2, alpha: .95 });
      g.position.set(x, y0); g.blendMode = 'add'; this.fxLayer.addChild(g);
      const dy = 56 + Math.random() * 34;
      void tween(540, (t) => { g.y = y0 - dy * t; g.alpha = t < .7 ? 1 : 1 - (t - .7) / .3; }).then(() => g.destroy());
    }
    await wait(320);
    this.mapFloat(b.x, b.y - 68, '♪ 再行動！', 30, 0xffd76a);
    await wait(340);
  }

  async animateMove(u: Unit, path: { x: number; y: number }[]) {
    const c = this.unitSprites.get(u.uid);
    if (!c || path.length < 2) return;
    // 移動前先亮白色折線箭頭預覽，再開始走
    this.forcedPath = path;
    this.redrawPathPreview();
    await wait(300);
    this.forcedPath = null;
    this.redrawPathPreview();
    for (let i = 1; i < path.length; i++) {
      const dx = path[i].x - path[i - 1].x;
      const body = c.getChildByLabel('body') as Container | null;
      if (body && dx !== 0) body.scale.x = dx < 0 ? -1 : 1;
      const from = { x: c.x, y: c.y };
      const to = { x: MAP_X + path[i].x * TILE + TILE / 2, y: MAP_Y + path[i].y * TILE + TILE / 2 };
      await tween(130, (t) => { c.x = from.x + (to.x - from.x) * t; c.y = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 5; });
    }
  }

  update(dt: number) {
    this.time += dt;
    // 河流水波微動（#22-v10 沿河道中心線，禁逐格方塊水波）
    const wg=this.waterG; wg.clear();
    const rowsY=new Map<number,number[]>();
    for(const t of this.waterTiles){const a=rowsY.get(t.y)??[];a.push(t.x);rowsY.set(t.y,a);}
    for(const [y,xs] of rowsY){
      const cx=MAP_X+(Math.min(...xs)+Math.max(...xs)+1)*TILE/2, py=MAP_Y+y*TILE;
      for(let i=0;i<2;i++){
        const off=((this.time*16+i*30+hash(y,i)*18)%52);
        wg.moveTo(cx-26,py+6+off).quadraticCurveTo(cx,py+off,cx+27,py+7+off)
          .stroke({width:2.2,color:0xbfe6ee,alpha:.34*(1-off/58)});
      }
      const sx=cx-24+((this.time*24+hash(y,7)*36)%48), sy=py+14+hash(y,11)*32;
      wg.circle(sx,sy,1.9).fill({color:0xe8faff,alpha:.8});
      wg.moveTo(sx-6,sy).lineTo(sx+6,sy).moveTo(sx,sy-4).lineTo(sx,sy+4)
        .stroke({width:1.3,color:0xbfeaff,alpha:.45*(0.55+0.45*Math.sin(this.time*5+y))});
    }
    this.highlightLayer.alpha = .93 + Math.sin(this.time * 4.2) * .07;
    this.pathG.alpha = .9 + Math.sin(this.time * 6) * .1;
    if (this.cursorPos) this.drawCursor();
    for (const [uid, c] of this.unitSprites) {
      const badge = c.getChildByLabel('badge') as Container | null;
      if (badge && badge.visible) badge.y = -82 + Math.sin(this.time * 2.6 + c.x * 0.04) * 2.2;
      const body = c.getChildByLabel('body') as Container | null;
      if (body) {
        if (this.floatingUids.has(uid)) {
          // W3-04 飛行／浮空單位（如天馬 marcus、異形邪眼 evil_eye）輕微待機浮動＋陰影微縮放
          const bob = Math.sin(this.time * 3.2 + c.x * 0.04) * 3.5;
          body.y = -4 + bob;
          body.scale.y = 1;
          const sh = c.getChildByLabel('shadow') as Graphics | null;
          if (sh) sh.scale.set(0.92 - bob * 0.015, 0.92 - bob * 0.015);
        } else {
          body.y = 0; body.scale.y = 1; // 腳底貼地，禁呼吸浮動（我方小人飄感根因）
        }
      }
      const ring = c.getChildByLabel('ring') as Graphics | null;
      if (ring) ring.alpha = 0.82 + Math.sin(this.time * 4) * 0.18;
    }
  }
}

export function tween(ms: number, fn: (t: number) => void): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; fn(1); resolve(); } };
    const start = performance.now();
    const step = (now: number) => {
      if (done) return;
      const t = Math.min(1, (now - start) / ms);
      fn(t);
      if (t < 1) requestAnimationFrame(step); else finish();
    };
    requestAnimationFrame(step);
    // #22-v10 rAF 停滯保底（全螢幕切換/背景分頁）：逾時必 resolve，禁移動動畫鎖死狀態機
    setTimeout(finish, ms + 350);
  });
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const texCache = new Map<string, Promise<Texture>>();
// dataURL 無副檔名，Pixi Assets.load 解析器不可靠（真機回空貼圖）；改用 Image element 載入後建貼圖。
export function loadTexture(url: string): Promise<Texture> {
  let p = texCache.get(url);
  if (!p) {
    p = new Promise<Texture>((resolve, reject) => {
      const img = new Image();
      let settled = false;
      const timer = setTimeout(() => { if (!settled) { settled = true; reject(new Error('image load timeout')); } }, 8000); // 逾時保底禁預載卡死首頁
      img.onload = () => {
        const done = () => { if (!settled) { settled = true; clearTimeout(timer); resolve(Texture.from(img)); } };
        if (img.decode) img.decode().then(done).catch(done); else done();
      }; // #23-B 預載階段decode快取，攻擊瞬間不解碼
      img.onerror = () => { if (!settled) { settled = true; clearTimeout(timer); reject(new Error('image load failed')); } };
      img.src = url;
    });
    p.catch(() => { if (texCache.get(url) === p) texCache.delete(url); });
    texCache.set(url, p);
  }
  return p;
}

export function makeText(text: string, size: number, color = 0xffffff, bold = true): Text {
  return new Text({ text, style: { fontFamily: '"Noto Sans TC", sans-serif', fontSize: size, fill: color, fontWeight: bold ? '800' : '400', stroke: { color: 0x0a1428, width: Math.max(2, size / 9) } } });
}

export type { Application, Sprite };
