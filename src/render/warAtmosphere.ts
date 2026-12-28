import { Container, Sprite, Texture } from 'pixi.js';

// #11 活戰場氛圍：柔邊漸層粒子＋遠空流矢＋電影暗角。
// 嚴禁人形小兵/粗黑邊幾何；全部低飽和半透明，不遮主角臉/HUD/傷害數字。
export const WAR_FX_KEY = 'srpg_war_fx_enabled';
export type WarTerrain = 'plain' | 'bridge' | 'forest' | 'fort';

export function warFxEnabled(storage?: Pick<Storage, 'getItem'> | null): boolean {
  try {
    const s = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    return s?.getItem(WAR_FX_KEY) !== 'off';
  } catch { return true; }
}
export function setWarFxEnabled(on: boolean, storage?: Pick<Storage, 'setItem'> | null) {
  try {
    const s = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    s?.setItem(WAR_FX_KEY, on ? 'on' : 'off');
  } catch { /* 隱私模式略過 */ }
}

export function warTerrainOf(terrainId: string): WarTerrain {
  if (terrainId === 'forest') return 'forest';
  if (terrainId === 'bridge' || terrainId === 'river') return 'bridge';
  if (['fort', 'gate', 'wall', 'village', 'throne'].includes(terrainId)) return 'fort';
  return 'plain';
}

export interface WarTerrainConfig {
  terrain: WarTerrain;
  embers: number; smoke: number; wolfSmoke: number; leaves: number; glows: number; wind: number;
  arrows: boolean; // fort 室內停用高空流矢
}
export function warTerrainConfig(terrainId: string, boss = false): WarTerrainConfig {
  const terrain = warTerrainOf(terrainId);
  switch (terrain) {
    case 'plain': return { terrain, embers: boss ? 26 : 23, smoke: 4, wolfSmoke: 2, leaves: 0, glows: 0, wind: 0, arrows: true };
    case 'bridge': return { terrain, embers: 6, smoke: 2, wolfSmoke: 0, leaves: 0, glows: 0, wind: 7, arrows: true };
    case 'forest': return { terrain, embers: 0, smoke: 2, wolfSmoke: 0, leaves: 16, glows: 7, wind: 0, arrows: true };
    case 'fort': return { terrain, embers: boss ? 20 : 13, smoke: 2, wolfSmoke: 0, leaves: 0, glows: 4, wind: 0, arrows: false };
  }
}

/** 推鏡偏移 clamp：四邊永遠被背景覆蓋。zoom<=1 回零。 */
export function clampCameraOffset(zoom: number, focusX: number, focusY: number, w: number, h: number) {
  if (zoom <= 1) return { x: 0, y: 0 };
  const maxX = w * (zoom - 1) / 2, maxY = h * (zoom - 1) / 2;
  const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  return {
    x: clamp((w / 2 - focusX) * (zoom - 1), maxX),
    y: clamp((h / 2 - focusY) * (zoom - 1), maxY),
  };
}
/** 回合橫幅可顯示模式：僅地圖我方(idle)／非我方陣營(enemy)回合，title/prep/dialogue/over 等不誤觸。 */
export function phaseBannerAllowed(mode: string, side: 'player' | 'ally_npc' | 'enemy' | 'enemy2'): boolean {
  return side === 'player' ? mode === 'idle' : mode === 'enemy';
}
/** #12 增援對話結束回地圖後補播當回合玩家橫幅。 */
export function phaseBannerAfterDialogue(hadDialogue: boolean, mode: string): boolean {
  return hadDialogue && phaseBannerAllowed(mode, 'player');
}
/** #25-A2 橫幅顯示前必清的 stage 殘留 class：mode 已是 idle/enemy 時，
 * in-battle/in-dialogue/in-title/in-result 只可能是殘留（其 CSS 以 !important 隱藏橫幅，
 * inline display:flex 蓋不過），顯示前一律移除；不允許顯示的 mode 回空陣列不亂清。 */
export const PHASE_BANNER_RESIDUAL_CLASSES = ['in-battle', 'in-dialogue', 'in-title', 'in-result'] as const;
export function phaseBannerResidualClasses(mode: string, side: 'player' | 'ally_npc' | 'enemy' | 'enemy2'): readonly string[] {
  return phaseBannerAllowed(mode, side) ? PHASE_BANNER_RESIDUAL_CLASSES : [];
}
/** #13 推鏡倍率：一般近戰1.06、衝鋒/必殺1.13（舊1.04被背景1.05 overscan吃掉幾乎無感）。 */
export const CAMERA_ZOOM = { normal: 1.06, big: 1.13, returnMs: 280 } as const;
/** #13 法術環境壓暗：火系暖暗紅橘、暗奧術深藍紫，結束250ms淡回。 */
export const MAGIC_DIM = { fire: { color: 0x401106, alpha: 0.43 }, dark: { color: 0x0d1030, alpha: 0.47 }, fadeOutMs: 250 } as const;
/** #13 橫幅防誤觸：顯示後450ms內點擊不略過（對話連點/回合開始搶點不再吃掉橫幅）。 */
export const PHASE_BANNER_SKIP_GRACE_MS = 450;
export function phaseBannerSkipAllowed(shownAtMs: number, nowMs: number): boolean {
  return nowMs - shownAtMs >= PHASE_BANNER_SKIP_GRACE_MS;
}
export const WAR_FX_VISIBILITY = {
  emberRadius: [3, 6] as const, emberAlpha: [0.65, 0.85] as const,
  smokeAlpha: [0.16, 0.24] as const,
  arrowTrail: [70, 110] as const, arrowAlpha: [0.5, 0.65] as const,
  arrowY: [0.10, 0.35] as const, arrowGapSec: [1.3, 2.0] as const,
  dustDiameter: [36, 68] as const, dustAlpha: 0.55, dustLifeSec: 0.45,
};

let softTex: Texture | null = null;
function softTexture(): Texture {
  if (softTex) return softTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  softTex = Texture.from(c);
  return softTex;
}
let vignetteTex: Texture | null = null;
function vignetteTexture(w: number, h: number): Texture {
  if (vignetteTex) return vignetteTex;
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(256, c.height / 2, Math.min(256, c.height) * 0.52, 256, c.height / 2, 256 * 1.18);
  g.addColorStop(0, 'rgba(2,4,10,0)');
  g.addColorStop(0.72, 'rgba(2,4,10,.10)');
  g.addColorStop(1, 'rgba(2,4,10,.36)'); // 四角上限 .36，sprite alpha 控制 .22/.36
  ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
  vignetteTex = Texture.from(c);
  return vignetteTex;
}

interface P {
  s: Sprite; vx: number; vy: number; life: number; maxLife: number;
  baseAlpha: number; grow: number; spin: number; flicker: number; sway: number; phase: number;
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class WarAtmosphere {
  readonly back = new Container();
  readonly mid = new Container(); // #13 揚塵/焦煙層：角色身後腳底，不被背景蓋也不蓋角色
  readonly front = new Container();
  private particles: P[] = [];
  private dust: P[] = [];
  private arrows: { s: Sprite; t: number; dur: number; x0: number; x1: number; y0: number; arc: number; baseAlpha: number }[] = [];
  private arrowOpeningDone = false;
  private vignette: Sprite;
  private vignetteTarget = 0.132 / 0.36; // #22-v8 預設暗角減40%（.22→.132）
  private arrowTimer = 0.25; // 開場0.6s內保證第一批流矢
  private cfg: WarTerrainConfig = warTerrainConfig('plain');
  private time = 0;
  enabled = true;

  constructor(private w: number, private h: number) {
    this.back.label = 'atmosphereBack';
    this.mid.label = 'atmosphereMid';
    this.front.label = 'atmosphereFront';
    this.vignette = new Sprite(vignetteTexture(w, h));
    this.vignette.width = w; this.vignette.height = h;
    this.vignette.alpha = this.vignetteTarget;
    this.front.addChild(this.vignette);
  }

  /** #15-v2 模式B滑鏡：遠景粒子/暗角維持螢幕空間（揚塵mid維持世界座標跟腳底）。 */
  setScreenOffset(x: number) { this.back.x = x; this.vignette.x = x; }
  setEnabled(on: boolean) {
    this.enabled = on;
    this.back.visible = on;
    this.mid.visible = on;
    this.front.visible = on;
    if (!on) { this.clearArrows(); }
  }
  /** 暗角強度：一般 .132，必殺/Boss .216（#22-v8 減40%輕柔模式）。 */
  setVignette(strength: number) { this.vignetteTarget = Math.max(0, Math.min(0.36, strength)) / 0.36; }

  setTerrain(terrainId: string, boss = false) {
    this.cfg = warTerrainConfig(terrainId, boss);
    for (const p of this.particles) p.s.destroy();
    this.particles = [];
    this.clearArrows();
    this.arrowTimer = 0.25; this.arrowOpeningDone = false;
    const tex = softTexture();
    const add = (tint: number, size: number, alpha: number, vx: number, vy: number,
      opts: Partial<P> & { x?: number; y?: number; blend?: 'add' | 'normal'; sy?: number } = {}) => {
      const s = new Sprite(tex);
      s.anchor.set(0.5); s.tint = tint; s.alpha = alpha;
      s.width = size; s.height = size * (opts.sy ?? 1);
      s.position.set(opts.x ?? rnd(0, this.w), opts.y ?? rnd(0, this.h));
      if (opts.blend) s.blendMode = opts.blend;
      this.back.addChild(s);
      this.particles.push({
        s, vx, vy, life: rnd(0, 6), maxLife: 0, baseAlpha: alpha,
        grow: opts.grow ?? 0, spin: opts.spin ?? 0, flicker: opts.flicker ?? 0,
        sway: opts.sway ?? 0, phase: rnd(0, Math.PI * 2),
      });
    };
    const c = this.cfg;
    // 火星餘燼：暗橘/金紅，斜向緩飄微閃爍（additive 柔光）
    for (let i = 0; i < c.embers; i++)
      add(i % 3 ? 0xff8a3c : 0xffc46a, rnd(12, 24), rnd(0.65, 0.85), rnd(-22, -10), rnd(-28, -14),
        { blend: 'add', flicker: rnd(2, 5), y: rnd(this.h * 0.25, this.h * 0.92) });
    // 低空硝煙霧帶：極淡緩動
    for (let i = 0; i < c.smoke; i++)
      add(0x8a8fa8, rnd(320, 560), c.terrain === 'plain' ? rnd(0.16, 0.24) : rnd(0.08, 0.14), rnd(6, 14), rnd(-2, 2),
        { y: rnd(this.h * 0.55, this.h * 0.88), sy: 0.32 });
    // 遠方狼煙：地平線極細淡垂直緩升
    for (let i = 0; i < c.wolfSmoke; i++)
      add(0x6a7088, rnd(46, 70), rnd(0.12, 0.18), rnd(2, 5), rnd(-9, -6),
        { x: rnd(this.w * 0.12, this.w * 0.88), y: rnd(this.h * 0.3, this.h * 0.55), sy: 3.4 });
    // 落葉：暗綠/秋色細小剪影緩旋（柔邊橢圓，非硬邊幾何）
    for (let i = 0; i < c.leaves; i++)
      add([0x5a7048, 0x8a6a42, 0x6a7a52][i % 3], rnd(9, 16), rnd(0.4, 0.65), rnd(-20, -8), rnd(14, 30),
        { sy: 0.45, spin: rnd(-1.6, 1.6), sway: rnd(14, 30) });
    // 光斑/火把光暈：柔光呼吸
    for (let i = 0; i < c.glows; i++)
      add(c.terrain === 'fort' ? 0xe09a52 : 0xb8c898, rnd(90, 170), c.terrain === 'fort' ? rnd(0.1, 0.18) : rnd(0.05, 0.1),
        rnd(-4, 4), c.terrain === 'fort' ? rnd(-6, -2) : rnd(-3, 3),
        { blend: 'add', flicker: rnd(1.2, 2.6), y: rnd(this.h * 0.2, this.h * 0.75) });
    // 木橋風痕光絲：拉長柔光斜掠
    for (let i = 0; i < c.wind; i++)
      add(0xd8e2ea, rnd(90, 170), rnd(0.1, 0.2), rnd(-90, -50), rnd(6, 14),
        { blend: 'add', sy: 0.06, y: rnd(this.h * 0.15, this.h * 0.7) });
    // 遠處餘燼（bridge 少量）
    if (c.terrain === 'bridge') for (let i = 0; i < 5; i++)
      add(0xd9825a, rnd(4, 8), rnd(0.25, 0.45), rnd(-14, -6), rnd(-16, -8), { blend: 'add', flicker: 3 });
  }

  private clearArrows() { for (const a of this.arrows) a.s.destroy(); this.arrows = []; }

  private spawnArrow() {
    const dir = Math.random() < 0.5 ? 1 : -1;
    const s = new Sprite(softTexture());
    s.anchor.set(0.5); s.tint = 0xf2f6ff; s.blendMode = 'add';
    s.width = rnd(70, 110); s.height = 4.6; // 淡金白拖尾70~110px
    s.tint = 0xffe9b0; s.alpha = rnd(0.5, 0.65);
    const y0 = rnd(this.h * 0.10, this.h * 0.35);
    this.back.addChild(s);
    this.arrows.push({
      s, t: 0, dur: rnd(0.75, 1.05),
      x0: dir > 0 ? -80 : this.w + 80, x1: dir > 0 ? this.w + 80 : -80,
      y0, arc: rnd(26, 54), baseAlpha: s.alpha,
    });
  }

  /** 地面揚塵：柔和灰褐煙團，邊擴大邊淡出（front 層、腳底、不遮數字）。 */
  dustBurst(x: number, y: number, dir: number, n = 3, tint = 0xa89880, life = 0.42, size = 42) {
    if (!this.enabled) return;
    for (let i = 0; i < n; i++) {
      const s = new Sprite(softTexture());
      s.anchor.set(0.5); s.tint = tint; s.alpha = rnd(0.5, 0.62);
      const sz = size * rnd(0.7, 1.3);
      s.width = sz; s.height = sz * 0.55;
      s.position.set(x + rnd(-14, 14), y + rnd(-4, 2));
      this.mid.addChild(s); // 角色身後腳底層
      this.dust.push({
        s, vx: -dir * rnd(18, 52), vy: rnd(-34, -12), life: 0, maxLife: life * rnd(0.85, 1.2),
        baseAlpha: s.alpha, grow: rnd(1.6, 2.6), spin: 0, flicker: 0, sway: 0, phase: 0,
      });
    }
  }
  /** 魔法殘留焦煙：淡黑升煙＋小火星，約 .9s。 */
  magicSmoke(x: number, groundY: number) {
    this.dustBurst(x, groundY - 6, 0, 5, 0x2e2a30, 0.85, 72); // 深灰黑焦煙緩升0.85s
    if (!this.enabled) return;
    for (let i = 0; i < 6; i++) {
      const s = new Sprite(softTexture());
      s.anchor.set(0.5); s.tint = 0xe8a05a; s.blendMode = 'add'; s.alpha = 0.7;
      s.width = s.height = rnd(4, 8);
      s.position.set(x + rnd(-30, 30), groundY - rnd(0, 30));
      this.mid.addChild(s);
      this.dust.push({
        s, vx: rnd(-16, 16), vy: rnd(-70, -36), life: 0, maxLife: rnd(0.5, 0.9),
        baseAlpha: 0.7, grow: 0, spin: 0, flicker: 6, sway: 0, phase: rnd(0, 6),
      });
    }
  }
  /** 重擊碎屑：亮金火花＋暗色碎石微粒（柔邊小點）。 */
  debris(x: number, y: number, dir: number) {
    if (!this.enabled) return;
    for (let i = 0; i < 12; i++) {
      const gold = i % 2 === 0;
      const s = new Sprite(softTexture());
      s.anchor.set(0.5); s.tint = gold ? 0xffd76a : 0x5a5048;
      if (gold) s.blendMode = 'add';
      s.alpha = gold ? 0.85 : 0.55;
      s.width = s.height = rnd(4, gold ? 8 : 11);
      s.position.set(x, y);
      this.front.addChildAt(s, 0);
      this.dust.push({
        s, vx: dir * rnd(30, 150) + rnd(-30, 30), vy: rnd(-130, -20), life: 0, maxLife: rnd(0.35, 0.6),
        baseAlpha: s.alpha, grow: 0, spin: 0, flicker: 0, sway: 0, phase: 0,
      });
    }
  }

  update(dt: number) {
    if (!this.enabled) return;
    this.time += dt;
    // 暗角平滑
    this.vignette.alpha += (this.vignetteTarget - this.vignette.alpha) * Math.min(1, dt * 5);
    for (const p of this.particles) {
      p.life += dt;
      p.s.x += (p.vx + Math.sin(this.time * 1.4 + p.phase) * p.sway * 0.4) * dt;
      p.s.y += p.vy * dt;
      p.s.rotation += p.spin * dt;
      if (p.flicker) p.s.alpha = p.baseAlpha * (0.72 + 0.28 * Math.sin(this.time * p.flicker + p.phase));
      // 環繞重生
      if (p.s.y < -70) { p.s.y = this.h + 40; p.s.x = rnd(0, this.w); }
      if (p.s.y > this.h + 70) { p.s.y = -40; p.s.x = rnd(0, this.w); }
      if (p.s.x < -180) p.s.x = this.w + 120;
      if (p.s.x > this.w + 180) p.s.x = -120;
    }
    // 遠空流矢（戶外限定）
    if (this.cfg.arrows) {
      this.arrowTimer -= dt;
      if (this.arrowTimer <= 0) {
        this.arrowTimer = rnd(1.3, 2.0);
        const n = this.arrowOpeningDone ? (Math.random() < 0.55 ? 2 : 1) : 3; // 開場保證2~3道
        for (let i = 0; i < n; i++) this.spawnArrow();
        this.arrowOpeningDone = true;
      }
    }
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.t += dt / a.dur;
      if (a.t >= 1) { a.s.destroy(); this.arrows.splice(i, 1); continue; }
      const x = a.x0 + (a.x1 - a.x0) * a.t;
      const y = a.y0 - Math.sin(a.t * Math.PI) * a.arc + a.t * 30;
      a.s.position.set(x, y);
      a.s.rotation = Math.atan2((a.t < 0.5 ? -1 : 1) * a.arc * 0.9, (a.x1 - a.x0) * 0.32);
      a.s.alpha = a.baseAlpha * Math.sin(Math.min(1, a.t * 1.15) * Math.PI) + 0.001;
    }
    // 揚塵/焦煙/碎屑
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const p = this.dust[i];
      p.life += dt;
      const k = p.life / p.maxLife;
      if (k >= 1) { p.s.destroy(); this.dust.splice(i, 1); continue; }
      p.s.x += p.vx * dt;
      p.s.y += p.vy * dt;
      p.vy += (p.maxLife > 0.7 ? -12 : 55) * dt; // 焦煙續升、揚塵沉降
      if (p.grow) { const g = 1 + p.grow * dt; p.s.width *= g; p.s.height *= g; }
      p.s.alpha = p.baseAlpha * (1 - k) * (p.flicker ? 0.7 + 0.3 * Math.sin(this.time * p.flicker + p.phase) : 1);
    }
  }
}
