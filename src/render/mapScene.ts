import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import type { GameData, Unit } from '../core/types';
import { terrainAt } from '../core/grid';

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
      const r = hash(x, y);
      if (t.id === 'plain') { g.circle(px + 12 + r * 36, py + 14 + r * 32, 2.2).fill({ color: 0x9fd68a, alpha: .55 }); }
      if (t.id === 'forest') {
        for (let i = 0; i < 3; i++) {
          const tx = px + 12 + hash(x * 3 + i, y) * 36, ty = py + 16 + hash(x, y * 3 + i) * 30;
          g.poly([tx, ty - 17, tx - 10, ty + 6, tx + 10, ty + 6]).fill(0x14402a);
          g.poly([tx, ty - 22, tx - 7, ty - 4, tx + 7, ty - 4]).fill(0x1d5c3a);
          g.rect(tx - 2, ty + 6, 4, 6).fill(0x5a3d22);
        }
      }
      if (t.id === 'river') {
        g.moveTo(px + 4, py + 18 + r * 10).quadraticCurveTo(px + 30, py + 8 + r * 10, px + 56, py + 20 + r * 8)
          .stroke({ width: 3, color: 0x7fd4ff, alpha: .65 });
        g.moveTo(px + 4, py + 42).quadraticCurveTo(px + 30, py + 34, px + 56, py + 44)
          .stroke({ width: 2.5, color: 0x5fb8ee, alpha: .5 });
      }
      if (t.id === 'bridge') { for (let i = 0; i < 4; i++) g.rect(px + 3, py + 6 + i * 14, TILE - 6, 9).fill(0xa07a4c); }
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
      if (t.id === 'wall') { g.rect(px + 2, py + 8, TILE - 4, TILE - 14).fill(0x646b78); g.rect(px + 2, py + 8, TILE - 4, 8).fill(0x7c8492); }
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
      c.alpha = u.acted && u.faction === 'player' ? 0.55 : 1;
      const hp = c.getChildByLabel('hp') as Graphics;
      hp.clear();
      hp.rect(-19, 21, 38, 5).fill({ color: 0x000000, alpha: .65 });
      hp.rect(-18, 22, 36 * Math.max(0, u.hp / u.maxHp), 3).fill(u.faction === 'player' ? 0x35c4ff : 0xff5040);
      const ring = c.getChildByLabel('ring') as Graphics;
      ring.clear();
      if (u.uid === selectedUid) ring.ellipse(0, 20, 24, 8).stroke({ width: 3, color: 0xffe27a });
      else if (u.isBoss) ring.ellipse(0, 20, 26, 9).stroke({ width: 2.5, color: 0xc06aff, alpha: .9 });
    }
    for (const [uid, c] of this.unitSprites) if (!seen.has(uid)) { c.destroy(); this.unitSprites.delete(uid); }
    this.unitLayer.children.sort((a, b) => a.y - b.y);
  }

  private makeUnitSprite(u: Unit): Container {
    const c = new Container();
    const theme = parseInt((u.colorTheme || '#3fa9f5').replace('#', ''), 16);
    const body = new Graphics();
    const s = u.isBoss ? 1.22 : 1;
    // 陰影
    body.ellipse(0, 21, 18 * s, 6).fill({ color: 0x000000, alpha: .4 });
    if (u.classId === 'cavalier') {
      // 馬
      body.ellipse(0, 12, 21, 10).fill(0x8a6a4a);
      body.poly([14, 6, 24, -6, 28, 2, 18, 12]).fill(0x9a7a56);
      body.rect(-17, 16, 4.5, 11).fill(0x6e5439); body.rect(11, 16, 4.5, 11).fill(0x6e5439);
      body.poly([-20, 6, -27, 18, -17, 15]).fill(0x4a3826);
    }
    // 斗篷/身體
    body.poly([-13 * s, 20, -9 * s, -6, 9 * s, -6, 13 * s, 20]).fill(theme);
    body.poly([-9 * s, -6, 9 * s, -6, 7 * s, 8, -7 * s, 8]).fill({ color: 0xffffff, alpha: .28 });
    // 頭與髮
    body.circle(0, -14 * s, 9.5 * s).fill(0xf6cfb2);
    body.arc(0, -15 * s, 10 * s, Math.PI * 0.95, Math.PI * 2.05).fill(u.faction === 'player' ? theme : 0x3a3f4a);
    body.rect(-10 * s, -17 * s, 20 * s, 5 * s).fill(u.faction === 'player' ? theme : 0x3a3f4a);
    // 武器
    const w = this.data.weapons.get(u.inventory[0]?.itemId);
    const wt = w?.type ?? 'sword';
    if (wt === 'bow') body.arc(15, 0, 13, -1.2, 1.2).stroke({ width: 3, color: 0x8a5a2e });
    else if (wt === 'staff' || wt === 'fire' || wt === 'thunder' || wt === 'wind') {
      body.moveTo(13, 16).lineTo(17, -20).stroke({ width: 3, color: 0x9a7a3a });
      body.circle(17, -23, 5).fill(0x8df3ff);
    } else if (wt === 'axe') { body.moveTo(12, 16).lineTo(18, -14).stroke({ width: 3.5, color: 0x6e4a26 }); body.poly([18, -16, 29, -9, 18, -1]).fill(0xb9c4cf); }
    else if (wt === 'lance') { body.moveTo(12, 18).lineTo(21, -24).stroke({ width: 3, color: 0x8a6a42 }); body.poly([21, -30, 17, -20, 25, -20]).fill(0xdfe9f2); }
    else { body.moveTo(11, 10).lineTo(23, -14).stroke({ width: 3.5, color: 0xe8f2fa }); body.moveTo(9, 6).lineTo(15, 10).stroke({ width: 3, color: 0xc9a24a }); }
    if (u.isBoss) { body.poly([-12, -24, -6, -34, 0, -25, 6, -34, 12, -24]).fill(0x2a2438); }
    c.addChild(body);
    const ring = new Graphics(); ring.label = 'ring'; c.addChild(ring);
    const hp = new Graphics(); hp.label = 'hp'; c.addChild(hp);
    // 職業菱形
    const dia = new Graphics();
    dia.poly([-24, 18, -18, 24, -24, 30, -30, 24]).fill(u.faction === 'player' ? 0x1479c9 : 0xc02b3a)
      .stroke({ width: 1.4, color: 0xffffff, alpha: .85 });
    c.addChild(dia);
    return c;
  }

  async animateMove(u: Unit, path: { x: number; y: number }[]) {
    const c = this.unitSprites.get(u.uid);
    if (!c || path.length < 2) return;
    for (let i = 1; i < path.length; i++) {
      const from = { x: c.x, y: c.y };
      const to = { x: MAP_X + path[i].x * TILE + TILE / 2, y: MAP_Y + path[i].y * TILE + TILE / 2 };
      await tween(130, (t) => { c.x = from.x + (to.x - from.x) * t; c.y = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 5; });
    }
  }

  update(dt: number) {
    this.time += dt;
    for (const c of this.unitSprites.values()) {
      const body = c.children[0] as Container;
      if (body) body.y = Math.sin(this.time * 3 + c.x * 0.05) * 1.6;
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

export async function loadTexture(url: string): Promise<Texture> {
  return Texture.from(url);
}

export function makeText(text: string, size: number, color = 0xffffff, bold = true): Text {
  return new Text({ text, style: { fontFamily: '"Noto Sans TC", sans-serif', fontSize: size, fill: color, fontWeight: bold ? '800' : '400', stroke: { color: 0x0a1428, width: Math.max(2, size / 9) } } });
}

export type { Application, Sprite };
