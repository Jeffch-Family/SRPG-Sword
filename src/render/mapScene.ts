import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import type { GameData, Unit } from '../core/types';
import { terrainAt } from '../core/grid';
import { SPRITES } from '../assets/sprites';

export const TILE = 60;
export const MAP_X = 160;
export const MAP_Y = 0;
export const W = 1280;
export const H = 720;

const TERRAIN_COLORS: Record<string, [number, number]> = {
  plain: [0x3d7a44, 0x356b3b], forest: [0x24543a, 0x1e4630], mountain: [0x6b6f7a, 0x5a5e68],
  river: [0x1d5f9e, 0x18507f], bridge: [0x8a6a42, 0x7a5c38], village: [0x4a7a4e, 0x3f6b43],
  fort: [0x5d6470, 0x4e545f], gate: [0x6a5a48, 0x5a4c3c], wall: [0x4a4f5a, 0x3e434d],
};

function hash(x: number, y: number) { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; }

export class MapScene {
  root = new Container();
  private highlightLayer = new Container();
  private unitLayer = new Container();
  private cursorG = new Graphics();
  private unitSprites = new Map<string, Container>();
  private time = 0;

  private terrainLayer = new Container();
  constructor(private data: GameData) {
    this.root.addChild(this.terrainLayer, this.highlightLayer, this.unitLayer, this.cursorG);
    this.drawTerrain();
  }
  /** 切換章節地圖：重繪地形並清除單位 sprite。 */
  setChapter() {
    this.terrainLayer.removeChildren();
    for (const c of this.unitSprites.values()) c.destroy();
    this.unitSprites.clear();
    this.clearHighlights();
    this.setCursor(null);
    this.drawTerrain();
  }

  private drawTerrain() {
    const g = new Graphics();
    const ch = this.data.chapter;
    for (let y = 0; y < ch.map.height; y++) for (let x = 0; x < ch.map.width; x++) {
      const t = terrainAt(this.data, ch, x, y);
      const [c1, c2] = TERRAIN_COLORS[t.id] ?? TERRAIN_COLORS.plain;
      const px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
      g.rect(px, py, TILE, TILE).fill((x + y) % 2 ? c1 : c2);
      // 質感：上亮下暗漸層感 + 噪點紋理
      g.rect(px, py, TILE, TILE * .42).fill({ color: 0xffffff, alpha: .07 });
      g.rect(px, py + TILE * .72, TILE, TILE * .28).fill({ color: 0x000000, alpha: .13 });
      const r = hash(x, y);
      for (let i = 0; i < 7; i++) {
        const nx = px + 4 + hash(x * 7 + i, y * 3) * 52, ny = py + 4 + hash(x * 3, y * 7 + i) * 52;
        g.circle(nx, ny, 1.3).fill({ color: i % 2 ? 0xffffff : 0x000000, alpha: .10 });
      }
      if (t.id === 'plain' || t.id === 'village') {
        for (let i = 0; i < 6; i++) {
          const gx = px + 6 + hash(x * 11 + i, y) * 48, gy = py + 12 + hash(x, y * 11 + i) * 42;
          g.moveTo(gx, gy).lineTo(gx - 2, gy - 6).moveTo(gx + 3, gy).lineTo(gx + 4, gy - 7)
            .stroke({ width: 1.6, color: 0x8fd06a, alpha: .8 });
        }
        if (r > .82) { g.circle(px + 14 + r * 30, py + 16 + r * 26, 2.6).fill(0xffe9a8); g.circle(px + 14 + r * 30, py + 16 + r * 26, 1.2).fill(0xffb03c); }
      }
      if (t.id === 'plain') { g.circle(px + 12 + r * 36, py + 14 + r * 32, 2.2).fill({ color: 0x9fd68a, alpha: .55 }); }
      if (t.id === 'forest') {
        for (let i = 0; i < 3; i++) {
          const tx = px + 12 + hash(x * 3 + i, y) * 36, ty = py + 16 + hash(x, y * 3 + i) * 30;
          g.ellipse(tx + 3, ty + 9, 12, 4).fill({ color: 0x000000, alpha: .3 });
          g.poly([tx, ty - 17, tx - 10, ty + 6, tx + 10, ty + 6]).fill(0x14402a);
          g.poly([tx, ty - 22, tx - 7, ty - 4, tx + 7, ty - 4]).fill(0x1d5c3a);
          g.rect(tx - 2, ty + 6, 4, 6).fill(0x5a3d22);
        }
      }
      if (t.id === 'river') {
        g.rect(px, py, TILE, 5).fill({ color: 0xbfeaff, alpha: .28 });
        g.rect(px, py + TILE - 7, TILE, 7).fill({ color: 0x06283f, alpha: .35 });
        for (let i = 0; i < 4; i++) g.circle(px + 8 + hash(x * 5 + i, y) * 44, py + 10 + hash(x, y * 5 + i) * 40, 1.6).fill({ color: 0xd8f6ff, alpha: .85 });
        g.moveTo(px + 4, py + 18 + r * 10).quadraticCurveTo(px + 30, py + 8 + r * 10, px + 56, py + 20 + r * 8)
          .stroke({ width: 3, color: 0x7fd4ff, alpha: .65 });
        g.moveTo(px + 4, py + 42).quadraticCurveTo(px + 30, py + 34, px + 56, py + 44)
          .stroke({ width: 2.5, color: 0x5fb8ee, alpha: .5 });
      }
      if (t.id === 'bridge') {
        g.rect(px, py, TILE, TILE).fill(0x6e5233);
        for (let i = 0; i < 4; i++) { g.rect(px + 3, py + 6 + i * 14, TILE - 6, 9).fill(0xa87f4e); g.rect(px + 3, py + 6 + i * 14, TILE - 6, 2.5).fill(0xc49a63); }
        g.rect(px + 1, py, 5, TILE).fill(0x543d22); g.rect(px + TILE - 6, py, 5, TILE).fill(0x543d22);
        for (let i = 0; i < 3; i++) { g.circle(px + 3.5, py + 10 + i * 20, 2.4).fill(0x8a6a42); g.circle(px + TILE - 3.5, py + 10 + i * 20, 2.4).fill(0x8a6a42); }
      }
      if (t.id === 'village') {
        g.rect(px + 13, py + 26, 34, 24).fill(0xd9c9a8);
        g.poly([px + 8, py + 27, px + 30, py + 10, px + 52, py + 27]).fill(0x9e4a3a);
        g.rect(px + 26, py + 36, 9, 14).fill(0x5a3d22);
      }
      if (t.id === 'fort' || t.id === 'gate') {
        g.rect(px + 6, py + 12, TILE - 12, TILE - 16).fill({ color: 0x8b93a1, alpha: .8 });
        g.poly([px + 30, py + 2, px + 48, py + 10, px + 30, py + 18]).fill(0xc02b3a);
        g.rect(px + 29, py + 2, 2.5, 30).fill(0x333a44);
      }
      if (t.id === 'wall') {
        g.rect(px + 2, py + 10, TILE - 4, TILE - 12).fill(0x59606c);
        for (let i = 0; i < 4; i++) g.rect(px + 3 + i * 14, py + 2, 10, 10).fill(0x707888);
        g.rect(px + 2, py + 10, TILE - 4, 5).fill(0x8b95a5);
        for (let ry = 0; ry < 3; ry++) for (let rx = 0; rx < 3; rx++)
          g.rect(px + 5 + rx * 18 + (ry % 2) * 8, py + 20 + ry * 13, 14, 9).stroke({ width: 1.4, color: 0x3c424d, alpha: .8 });
        g.rect(px + 2, py + TILE - 8, TILE - 4, 6).fill({ color: 0x000000, alpha: .3 });
      }
      if (t.id === 'mountain') { g.poly([px + 30, py + 8, px + 8, py + 50, px + 52, py + 50]).fill(0x7d828e); g.poly([px + 30, py + 8, px + 21, py + 24, px + 39, py + 24]).fill(0xeef4fa); }
    }
    // 青色發光格線
    for (let x = 0; x <= ch.map.width; x++) g.moveTo(MAP_X + x * TILE, MAP_Y).lineTo(MAP_X + x * TILE, MAP_Y + ch.map.height * TILE).stroke({ width: 1.4, color: 0x35e0ff, alpha: .34 });
    for (let y = 0; y <= ch.map.height; y++) g.moveTo(MAP_X, MAP_Y + y * TILE).lineTo(MAP_X + ch.map.width * TILE, MAP_Y + y * TILE).stroke({ width: 1.4, color: 0x35e0ff, alpha: .34 });
    // 邊框
    g.rect(MAP_X - 3, MAP_Y - 3, ch.map.width * TILE + 6, ch.map.height * TILE + 6).stroke({ width: 3, color: 0x35c4ff, alpha: .8 });
    this.terrainLayer.addChild(g);
  }

  setHighlights(move: Set<string>, attack: Set<string>) {
    this.highlightLayer.removeChildren();
    const g = new Graphics();
    for (const k of attack) {
      const [x, y] = k.split(',').map(Number);
      g.rect(MAP_X + x * TILE + 2, MAP_Y + y * TILE + 2, TILE - 4, TILE - 4).fill({ color: 0xff3040, alpha: .34 })
        .stroke({ width: 2, color: 0xff6070, alpha: .8 });
    }
    for (const k of move) {
      const [x, y] = k.split(',').map(Number);
      g.rect(MAP_X + x * TILE + 2, MAP_Y + y * TILE + 2, TILE - 4, TILE - 4).fill({ color: 0x22c8ff, alpha: .36 })
        .stroke({ width: 2, color: 0x8df3ff, alpha: .95 });
    }
    this.highlightLayer.addChild(g);
  }

  clearHighlights() { this.highlightLayer.removeChildren(); }

  setCursor(x: number | null, y = 0) {
    this.cursorG.clear();
    if (x === null) return;
    const cx = MAP_X + x * TILE + TILE / 2, cy = MAP_Y + y * TILE + TILE / 2, r = TILE / 2 - 3;
    this.cursorG.poly([cx, cy - r, cx + r, cy, cx, cy + r, cx - r, cy]).stroke({ width: 3.5, color: 0xffffff, alpha: .95 });
    this.cursorG.circle(cx, cy, 3).fill(0xffffff);
  }

  syncUnits(units: Unit[], selectedUid?: string) {
    const seen = new Set<string>();
    for (const u of units) {
      if (!u.alive) continue;
      seen.add(u.uid);
      let c = this.unitSprites.get(u.uid);
      if (!c) { c = this.makeUnitSprite(u); this.unitSprites.set(u.uid, c); this.unitLayer.addChild(c); }
      c.x = MAP_X + u.x * TILE + TILE / 2;
      c.y = MAP_Y + u.y * TILE + TILE / 2;
      const acted = u.acted && u.faction === 'player';
      c.alpha = acted ? 0.82 : 1;
      const spr = (c.getChildByLabel('body') as Container | null)?.getChildByLabel('sprite') as Sprite | null;
      if (spr) spr.tint = acted ? 0x8d939e : 0xffffff;
      const hp = c.getChildByLabel('hp') as Graphics;
      hp.clear();
      hp.rect(-19, 21, 38, 5).fill({ color: 0x000000, alpha: .65 });
      hp.rect(-18, 22, 36 * Math.max(0, u.hp / u.maxHp), 3).fill(u.faction === 'player' ? 0x35c4ff : 0xff5040);
      const ring = c.getChildByLabel('ring') as Graphics;
      ring.clear();
      if (u.uid === selectedUid) {
        ring.poly([0, 8, 27, 21, 0, 34, -27, 21]).stroke({ width: 3, color: 0xffe27a })
          .poly([0, 13, 19, 21, 0, 29, -19, 21]).stroke({ width: 1.6, color: 0x8df3ff, alpha: .9 });
      } else if (u.isBoss) {
        ring.poly([0, 6, 30, 21, 0, 36, -30, 21]).stroke({ width: 2.5, color: 0xc06aff, alpha: .95 })
          .ellipse(0, 21, 25, 8).fill({ color: 0x8e44ad, alpha: .28 });
      } else {
        ring.ellipse(0, 22, 19, 6).stroke({ width: 1.6, color: u.faction === 'player' ? 0x35c4ff : 0xff5040, alpha: .55 });
      }
    }
    for (const [uid, c] of this.unitSprites) if (!seen.has(uid)) { c.destroy(); this.unitSprites.delete(uid); }
    this.unitLayer.children.sort((a, b) => a.y - b.y);
  }

  private makeUnitSprite(u: Unit): Container {
    const c = new Container();
    const s = u.isBoss ? 1.18 : 1;
    const shadow = new Graphics();
    shadow.ellipse(0, 23, 20 * s, 6.5).fill({ color: 0x000000, alpha: .42 });
    c.addChild(shadow);
    const body = new Container(); body.label = 'body';
    const url = SPRITES[u.charId];
    if (url) {
      // PixiJS v8: Texture.from(dataURL) 只查快取、不會載入，會得到空貼圖（單位只剩影子）。
      // 必須用 Assets.load 非同步載入；載入前先顯示後備小人，避免單位消失。
      const spr = new Sprite(Texture.EMPTY);
      spr.label = 'sprite';
      spr.anchor.set(0.5, 1);
      spr.visible = false;
      const targetH = (u.classId === 'cavalier' ? 86 : 80) * s;
      const applySize = () => {
        const tw = spr.texture.width, th = spr.texture.height;
        if (tw > 1 && th > 1) { spr.height = targetH; spr.width = targetH * tw / th; spr.visible = true; }
      };
      spr.y = 26;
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
    const hp = new Graphics(); hp.label = 'hp'; c.addChild(hp);
    const dia = new Graphics();
    dia.poly([-26, 15, -19, 22, -26, 29, -33, 22]).fill(u.faction === 'player' ? 0x1479c9 : 0xc02b3a)
      .stroke({ width: 1.6, color: 0xffffff, alpha: .9 });
    c.addChild(dia);
    return c;
  }

  private fallbackFigure(u: Unit): Graphics {
    const theme = parseInt((u.colorTheme || '#3fa9f5').replace('#', ''), 16);
    const g = new Graphics();
    g.poly([-13, 24, -9, -4, 9, -4, 13, 24]).fill(theme);
    g.circle(0, -13, 9.5).fill(0xf6cfb2);
    g.arc(0, -14, 10, Math.PI * 0.95, Math.PI * 2.05).fill(theme);
    return g;
  }

  async animateMove(u: Unit, path: { x: number; y: number }[]) {
    const c = this.unitSprites.get(u.uid);
    if (!c || path.length < 2) return;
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
    for (const c of this.unitSprites.values()) {
      const body = c.getChildByLabel('body') as Container | null;
      if (body) {
        const ph = this.time * 2.6 + c.x * 0.04 + c.y * 0.03;
        body.y = Math.sin(ph) * 1.8;
        body.scale.y = 1 + Math.sin(ph) * 0.012;
      }
      const ring = c.getChildByLabel('ring') as Graphics | null;
      if (ring) ring.alpha = 0.82 + Math.sin(this.time * 4) * 0.18;
    }
  }
}

export function tween(ms: number, fn: (t: number) => void): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      fn(t);
      if (t < 1) requestAnimationFrame(step); else resolve();
    };
    requestAnimationFrame(step);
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
      img.onload = () => resolve(Texture.from(img));
      img.onerror = () => reject(new Error('image load failed'));
      img.src = url;
    });
    texCache.set(url, p);
  }
  return p;
}

export function makeText(text: string, size: number, color = 0xffffff, bold = true): Text {
  return new Text({ text, style: { fontFamily: '"Noto Sans TC", sans-serif', fontSize: size, fill: color, fontWeight: bold ? '800' : '400', stroke: { color: 0x0a1428, width: Math.max(2, size / 9) } } });
}

export type { Application, Sprite };
