// 總監#09：5v5 厚塗中景小軍團（生圖精靈貼圖，嚴禁 Canvas 2D 手繪人形/馬匹）。
// 傷亡/戰線/齊射/治療邏輯沿用 #08，僅美術與景深演出重製；不觸碰戰鬥數值與切鏡規則。
import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { LEGION_SPRITES } from '../assets/legionSprites';

export const LEGION_STORAGE_KEY = 'srpg_legion_enabled';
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

export function aliveForHp(hp: number, maxHp: number): number {
  if (hp <= 0 || maxHp <= 0) return 0;
  return Math.max(1, Math.min(5, Math.ceil((hp / maxHp) * 5)));
}
export function casualtiesForHit(alive: number, damage: number, hpAfter: number, maxHp: number): number {
  if (alive <= 0 || damage <= 0) return 0;
  if (hpAfter <= 0) return alive;
  const targetAlive = Math.max(1, Math.ceil((hpAfter / Math.max(1, maxHp)) * 5));
  const byBand = Math.max(0, alive - targetAlive);
  if (byBand > 0) return Math.min(alive - 1, byBand);
  return alive > 1 ? 1 : 0;
}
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
export function legionPaletteFor(faction: string, charId: string, classId: string): LegionPalette {
  if (faction === 'player') return 'player';
  if (charId.includes('brigand') || charId.includes('bandit') || classId === 'fighter') return 'brigand';
  return 'empire';
}
export function legionSideVisible(side: 'attacker' | 'defender', dualBg: boolean,
  bgSide: 'attacker' | 'defender'): boolean {
  return !dualBg || side === bgSide;
}

/** #09 十張厚塗精靈（生圖 sprite sheet 切片去背，透明 WebP）。 */
export const LEGION_SPRITE_KEYS = [
  'ally_sword', 'ally_cavalry', 'ally_archer', 'ally_mage', 'ally_cleric',
  'imp_lance', 'imp_cavalry', 'imp_archer', 'imp_mage', 'bandit_axe',
] as const;
export function legionSpriteKey(kind: LegionKind, palette: LegionPalette): string {
  if (palette === 'brigand') return 'bandit_axe';
  if (palette === 'player') {
    switch (kind) {
      case 'cavalry': return 'ally_cavalry';
      case 'archer': return 'ally_archer';
      case 'mage': return 'ally_mage';
      case 'cleric': return 'ally_cleric';
      default: return 'ally_sword';
    }
  }
  switch (kind) {
    case 'cavalry': return 'imp_cavalry';
    case 'archer': return 'imp_archer';
    case 'mage': case 'cleric': return 'imp_mage';
    case 'axe': return 'bandit_axe';
    default: return 'imp_lance';
  }
}

/** 環境色調（主角保持純白 0xffffff，小兵壓暗融入中景）。 */
export const LEGION_TINTS: Record<string, number> = {
  plain: 0xdcc8dc, fort: 0xc8bfd0, forest: 0xc0d4c8, bridge: 0xd6dce4,
};
export function legionTintFor(terrainId: string, brightness: number): number {
  const base = LEGION_TINTS[terrainId] ?? LEGION_TINTS.plain;
  const ch = (shift: number) => Math.round(((base >> shift) & 0xff) * brightness);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/**
 * #09 景深站位：後排3（groundY-26~-18、主角高60~65%、亮度.72~.78）、
 * 前排2（-12~-6、70~75%、.82~.88），depth/jitter 不對稱錯落，非複製方陣。
 */
export const LEGION_FORMATION: { depth: number; dy: number; scale: number; brightness: number; jitter: number }[] = [
  { depth: 196, dy: -26, scale: .60, brightness: .72, jitter: -14 },
  { depth: 142, dy: -21, scale: .63, brightness: .75, jitter: 19 },
  { depth: 238, dy: -18, scale: .65, brightness: .78, jitter: 7 },
  { depth: 96, dy: -12, scale: .70, brightness: .82, jitter: -21 },
  { depth: 164, dy: -6, scale: .75, brightness: .88, jitter: 13 },
];

const textureCache = new Map<string, Promise<Texture>>();
export function legionTexture(key: string): Promise<Texture> {
  let p = textureCache.get(key);
  if (!p) { p = Assets.load(LEGION_SPRITES[key]) as Promise<Texture>; textureCache.set(key, p); }
  return p;
}
export async function preloadLegionTextures(): Promise<void> {
  await Promise.all(LEGION_SPRITE_KEYS.map(k => legionTexture(k).catch(() => null)));
}

export interface LegionSideSpec {
  uid: string; role: 'attacker' | 'defender';
  kind: LegionKind; palette: LegionPalette;
  facing: 1 | -1; homeX: number; groundY: number; hp: number; maxHp: number;
  heroHeight: number; terrainId?: string;
}
interface Soldier {
  root: Container; img: Sprite; shadow: Graphics; slot: number; alive: boolean;
  pose: LegionPose; poseT: number; poseDelay: number; phase: number; breathPeriod: number;
  baseScale: number; tint: number; flashT: number;
  x: number; y: number; tx: number; ty: number; deadT: number; reviveT: number;
}
interface Side { spec: LegionSideSpec; layer: Container; soldiers: Soldier[]; alive: number }
interface MiniFx { g: Container; t: number; ms: number; step: (k: number) => void }

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const DEAD_ROT = 75 * Math.PI / 180; // 陣亡倒地 ±75°

export class LegionLayer {
  root = new Container();
  private sides = new Map<string, Side>();
  private fxs: MiniFx[] = [];
  private time = 0;
  private mode: LegionMode = 'formation';
  private dualBg = false;
  private bgSide: 'attacker' | 'defender' = 'attacker';
  private worldW = 1280;
  private frontlineX = 640;
  private frontPush = 0; private frontPushV = 0;
  private surgeT = 0; private surgeDir = 0;
  private cheerUid = '';
  private chargeT = 0;
  private dialogueHidden = false;
  private fadeInT = 1;

  setup(specs: LegionSideSpec[], opts: { dualBg: boolean; worldW: number; mode: LegionMode }) {
    this.root.removeChildren(); this.sides.clear(); this.fxs = [];
    this.root.visible = !this.dialogueHidden; this.root.alpha = 1; this.fadeInT = 1;
    this.dualBg = opts.dualBg; this.worldW = opts.worldW; this.mode = opts.mode;
    this.bgSide = 'attacker'; this.frontlineX = opts.worldW / 2;
    this.frontPush = 0; this.frontPushV = 0; this.surgeT = 0; this.cheerUid = ''; this.chargeT = 0;
    for (const spec of specs) {
      const layer = new Container(); this.root.addChild(layer);
      const alive = aliveForHp(spec.hp, spec.maxHp);
      const soldiers: Soldier[] = [];
      const key = legionSpriteKey(spec.kind, spec.palette);
      for (let i = 0; i < 5; i++) {
        const f = LEGION_FORMATION[i];
        const root = new Container();
        const shadow = new Graphics()
          .ellipse(0, 2, 44 * f.scale + 14, 7).fill({ color: 0x0a0e16, alpha: .30 })
          .ellipse(0, 1, 30 * f.scale + 8, 5).fill({ color: 0x05070a, alpha: .34 });
        root.addChild(shadow);
        const img = new Sprite(Texture.EMPTY);
        img.anchor.set(.5, 1);
        const tint = legionTintFor(spec.terrainId ?? 'plain', f.brightness);
        img.tint = tint;
        const baseScale = (spec.heroHeight * f.scale) / 260;
        img.scale.set(baseScale * spec.facing, baseScale);
        root.addChild(img); layer.addChild(root);
        void legionTexture(key).then(t => { img.texture = t; }).catch(() => null);
        const s: Soldier = {
          root, img, shadow, slot: i, alive: i < alive, pose: 'idle', poseT: 0,
          poseDelay: (i * 37 + (spec.role === 'attacker' ? 0 : 53)) % 141 / 1000, // 衝鋒延遲 0~140ms
          phase: i * 1.73 + (spec.role === 'attacker' ? .4 : 2.6),
          breathPeriod: 1.4 + ((i * 29 + (spec.role === 'attacker' ? 7 : 17)) % 61) / 100, // 呼吸 1.4~2.0s 獨立相位
          baseScale, tint, flashT: 0,
          x: 0, y: 0, tx: 0, ty: 0, deadT: i < alive ? 0 : 1, reviveT: 0,
        };
        const t = this.targetFor(spec, i);
        s.tx = t.x; s.ty = t.y;
        s.x = spec.homeX - spec.facing * (300 + i * 47); s.y = t.y;
        root.position.set(s.x, s.y);
        root.visible = s.alive;
        soldiers.push(s);
      }
      this.sides.set(spec.uid, { spec, layer, soldiers, alive });
    }
    this.chargeT = .62;
    this.applyVisibility();
  }

  syncAnchors(anchors: { uid: string; homeX: number; groundY: number }[], worldW: number) {
    this.worldW = worldW;
    for (const a of anchors) {
      const side = this.sides.get(a.uid); if (!side) continue;
      side.spec.homeX = a.homeX; side.spec.groundY = a.groundY;
      this.retarget(side);
    }
  }
  setMode(mode: LegionMode) { this.mode = mode; for (const s of this.sides.values()) this.retarget(s); }
  setCameraSide(side: 'attacker' | 'defender') { this.bgSide = side; this.applyVisibility(); }
  /** Boss/劇情對話期間整層隱藏；結束淡入並重新衝鋒就位。 */
  setDialogueHidden(hidden: boolean) {
    this.dialogueHidden = hidden;
    if (hidden) { this.root.visible = false; return; }
    this.root.visible = true; this.fadeInT = 0; this.root.alpha = 0; this.chargeT = .55;
    for (const side of this.sides.values())
      side.soldiers.forEach((s, i) => {
        if (!s.alive) return;
        s.pose = 'charge'; s.poseT = .5; s.poseDelay = (i * 41) % 141 / 1000;
        s.x = s.tx - side.spec.facing * (120 + i * 26);
      });
  }
  private applyVisibility() {
    for (const s of this.sides.values())
      s.layer.visible = legionSideVisible(s.spec.role, this.dualBg, this.bgSide);
  }
  aliveOf(uid: string): number { return this.sides.get(uid)?.alive ?? 0; }

  private targetFor(spec: LegionSideSpec, slot: number): { x: number; y: number } {
    const f = LEGION_FORMATION[slot];
    const y = spec.groundY + f.dy;
    if (this.mode === 'melee' && !this.dualBg) {
      const mine = this.sides.get(spec.uid);
      const foeAlive = [...this.sides.values()].find(s => s.spec.uid !== spec.uid)?.alive ?? 5;
      const flank = mine && mine.alive > foeAlive && (slot === 0 || slot === 2) ? -34 : 0;
      const depth = (slot < 3 ? 118 + slot * 47 : 64 + (slot - 3) * 58) + flank + f.jitter;
      return { x: this.frontlineX - spec.facing * depth, y };
    }
    return { x: spec.homeX - spec.facing * (f.depth + f.jitter), y };
  }
  private retarget(side: Side) {
    for (const s of side.soldiers) { const t = this.targetFor(side.spec, s.slot); s.tx = t.x; s.ty = t.y; }
  }

  surge(uid: string, strong = false) {
    const side = this.sides.get(uid); if (!side) return;
    this.surgeDir = side.spec.facing; this.surgeT = strong ? .85 : .55;
    this.frontPushV += side.spec.facing * (strong ? 150 : 80);
    side.soldiers.forEach((s, i) => {
      if (s.alive) { s.pose = 'charge'; s.poseT = .55; s.poseDelay = (i * 37) % 141 / 1000; }
    });
    this.dust(side, 8);
  }
  volley(uid: string, kind: 'arrow' | 'thrown' | 'magic', color: number, exitScreen: boolean, targetUid?: string) {
    const side = this.sides.get(uid); if (!side) return;
    const foe = targetUid ? this.sides.get(targetUid) : undefined;
    side.soldiers.filter(s => s.alive).forEach((s, i) => {
      const delay = (i * 37) % 81;
      this.after(delay, () => {
        if (!s.alive) return;
        s.pose = 'attack'; s.poseT = .42; s.poseDelay = 0;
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
  incoming(uid: string, kind: 'arrow' | 'thrown' | 'magic', color: number, count = 5) {
    const side = this.sides.get(uid); if (!side) return;
    const dir = -side.spec.facing;
    for (let i = 0; i < count; i++) {
      const x1 = side.spec.homeX + side.spec.facing * (30 + (i % 3) * 52) - side.spec.facing * 40;
      const y1 = side.spec.groundY - 66 - (i % 3) * 24;
      const x0 = dir > 0 ? -60 : this.worldW + 60;
      this.after(i * 34, () => this.miniProjectile(x0, y1 - 30, x1, y1, kind, color, dir as 1 | -1,
        () => { this.miniSparks(x1, y1, color, 5); if (kind === 'magic') this.miniBurst(x1, y1, color); }));
    }
    for (const s of side.soldiers) if (s.alive && Math.random() < .7) { s.pose = 'dodge'; s.poseT = .4; }
  }
  suppressed(uid: string) {
    const side = this.sides.get(uid); if (!side) return;
    for (const s of side.soldiers) if (s.alive) { s.pose = 'charge'; s.poseT = .34; }
    this.after(340, () => { for (const s of side.soldiers) if (s.alive) { s.pose = 'dodge'; s.poseT = .42; } });
  }
  applyHit(uid: string, damage: number, hpAfter: number, maxHp: number,
    opts?: { forcedDeaths?: number; attackerFacing?: number }) {
    const side = this.sides.get(uid); if (!side) return 0;
    const deaths = opts?.forcedDeaths ?? casualtiesForHit(side.alive, damage, hpAfter, maxHp);
    if (damage > 0 && opts?.attackerFacing) this.frontPushV += opts.attackerFacing * 105;
    if (deaths <= 0) return 0;
    const victims = side.soldiers.filter(s => s.alive).slice(-deaths);
    for (const v of victims) {
      v.alive = false; v.pose = 'dead'; v.poseT = 0; v.deadT = 0; v.root.visible = true;
      this.miniSparks(v.x, v.y - 70, 0xffd76a, 7);
      this.smoke(v.x, v.y - 8);
    }
    side.alive = Math.max(0, side.alive - victims.length);
    for (const s of this.sides.values()) this.retarget(s);
    return victims.length;
  }
  /** MISS：0 陣亡，後撤閃避＋銀色格擋閃光。 */
  applyMiss(uid: string) {
    const side = this.sides.get(uid); if (!side) return;
    for (const s of side.soldiers) if (s.alive) {
      s.pose = 'dodge'; s.poseT = .46; s.flashT = .22;
      this.miniSparks(s.x + side.spec.facing * 30, s.y - 78, 0xe8f2ff, 4);
    }
  }
  heal(healerUid: string, targetUid: string, hpBefore: number, hpAfter: number, maxHp: number) {
    const healer = this.sides.get(healerUid); const target = this.sides.get(targetUid);
    if (healer) for (const s of healer.soldiers) if (s.alive) {
      s.pose = 'attack'; s.poseT = .8;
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
  victory(uid: string) {
    this.cheerUid = uid;
    const side = this.sides.get(uid); if (!side) return;
    for (const s of side.soldiers) if (s.alive) { s.pose = 'attack'; s.poseT = 1.4; }
  }

  private after(ms: number, fn: () => void) {
    const g = new Container(); this.root.addChild(g);
    this.fxs.push({ g, t: -ms / 1000, ms: 1, step: () => { fn(); } });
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
  private smoke(x: number, y: number) {
    for (let i = 0; i < 6; i++) {
      const g = new Graphics().circle(0, 0, 6 + Math.random() * 9).fill({ color: 0x9aa4b4, alpha: .4 });
      const x0 = x + (Math.random() - .5) * 44;
      g.position.set(x0, y);
      this.addFx(g, 520, (k) => {
        g.position.set(x0 + (Math.random() - .5) * 6, y - k * 26);
        g.alpha = .4 * (1 - k); g.scale.set(1 + k * 1.4);
      });
    }
  }

  update(dt: number) {
    if (!this.root.visible || this.sides.size === 0) return;
    this.time += dt;
    if (this.fadeInT < 1) { this.fadeInT = Math.min(1, this.fadeInT + dt * 2.2); this.root.alpha = this.fadeInT; }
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
    if (this.mode === 'melee' && !this.cheerUid && Math.random() < dt * 3.2) {
      const all = [...this.sides.values()];
      const side = all[Math.floor(Math.random() * all.length)];
      const alive = side?.soldiers.filter(s => s.alive && s.pose === 'idle');
      const s = alive?.[Math.floor(Math.random() * alive.length)];
      if (s && side) {
        s.pose = 'attack'; s.poseT = .38;
        this.miniSparks(this.frontlineX + (Math.random() - .5) * 60,
          side.spec.groundY - 72 - Math.random() * 30, 0xffe9a8, 4);
      }
    }
    for (const side of this.sides.values()) {
      for (const s of side.soldiers) {
        if (!s.alive && s.pose !== 'dead') { s.root.visible = false; continue; }
        s.root.visible = true;
        if (s.poseDelay > 0) s.poseDelay -= dt;
        const delayed = s.poseDelay > 0;
        const speed = s.pose === 'charge' || this.chargeT > 0 ? 7.5 : 4.6;
        const k = delayed ? 0 : 1 - Math.exp(-speed * dt);
        let tx = s.tx, ty = s.ty;
        if (s.pose === 'charge' && !delayed) tx += side.spec.facing * 30;
        if (s.pose === 'attack' && !delayed) tx += side.spec.facing * (18 + s.slot * 2); // 前撲 18~26px
        if (s.pose === 'dodge') tx -= side.spec.facing * 26; // MISS 後撤
        if (this.surgeT > 0 && side.spec.facing === this.surgeDir && this.mode === 'melee')
          tx += side.spec.facing * 22;
        s.x += (tx - s.x) * k; s.y += (ty - s.y) * k;
        const breathPhase = this.time * Math.PI * 2 / s.breathPeriod + s.phase;
        let bob = Math.sin(breathPhase) * 2.2;
        let rot = 0; let alpha = 1;
        if (s.poseT > 0 && !delayed) s.poseT -= dt;
        else if (!delayed && s.pose !== 'dead' && s.pose !== 'idle') s.pose = 'idle';
        if (s.pose === 'charge' && !delayed) { bob = -Math.abs(Math.sin(this.time * 13 + s.phase)) * 9; rot = side.spec.facing * .12; }
        else if (s.pose === 'attack') {
          const cheer = this.cheerUid === side.spec.uid;
          bob = cheer ? -Math.abs(Math.sin(this.time * 9 + s.phase)) * 14 : -4;
          rot = side.spec.facing * (cheer ? -.08 : .12); // 傾斜 ±.12rad
        } else if (s.pose === 'dodge') { bob = -Math.sin(clamp01(1 - s.poseT / .46) * Math.PI) * 16; rot = -side.spec.facing * .12; }
        else if (s.pose === 'dead') {
          s.deadT = Math.min(1, s.deadT + dt * 2.4);
          const d = easeOut(s.deadT);
          rot = -side.spec.facing * d * DEAD_ROT; // 擊退倒地 ±75°
          alpha = 1 - d * .72;                    // 淡至 .28
          s.root.position.set(s.x - side.spec.facing * d * 38, s.y + d * 4);
          s.img.rotation = rot; s.root.alpha = alpha; s.shadow.alpha = 1 - d * .5;
          continue;
        }
        if (s.reviveT < 1) { s.reviveT = Math.min(1, s.reviveT + dt * 1.8); alpha = .25 + .75 * s.reviveT; }
        if (s.flashT > 0) { s.flashT -= dt; s.img.tint = 0xf4f8ff; } // MISS 銀閃
        else s.img.tint = s.tint;
        s.root.position.set(s.x, s.y + bob);
        s.img.rotation = rot; s.root.alpha = alpha;
        const breathe = 1 + Math.sin(breathPhase) * .012;
        s.img.scale.set(s.baseScale * side.spec.facing, s.baseScale * breathe);
      }
    }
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
