import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { GameData, Unit } from '../core/types';
import type { StrikeEvent } from '../core/combat';
import { H, W, loadTexture, makeText, tween, wait } from './mapScene';
import { sfx } from '../audio/sfx';
import { IMAGES } from '../assets/images';
import { BATTLE } from '../assets/battle';

interface Fighter { unit: Unit; root: Container; img: Sprite; homeX: number; facing: 1 | -1; baseScale: number; dead: boolean }

const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const easeIn = (t: number) => t * t;

export class BattleScene {
  root = new Container();
  private fighters = new Map<string, Fighter>();
  private fx = new Container();
  private bgLayer = new Container();
  private textures = new Map<string, Texture>();
  private time = 0;
  private busy = false;
  private camScale = 1; private camX = W/2; private shakeX = 0; private shakeY = 0;
  private applyCam(){ this.root.scale.set(this.camScale); this.root.position.set(W/2 - this.camX*this.camScale + this.shakeX, H - H*this.camScale + this.shakeY); }
  private async zoomTo(focusX:number, scale:number, ms:number){ const s0=this.camScale,x0=this.camX; await tween(ms,(t)=>{ const e=easeOut(t); this.camScale=s0+(scale-s0)*e; this.camX=x0+(focusX-x0)*e; this.applyCam(); }); }

  constructor(private data: GameData) { this.root.visible = false; }

  private async tex(url: string): Promise<Texture> {
    if (!this.textures.has(url)) this.textures.set(url, await loadTexture(url));
    return this.textures.get(url)!;
  }

  async show(attacker: Unit, defender: Unit, terrainId: string) {
    this.root.removeChildren();
    this.camScale=1; this.camX=W/2; this.shakeX=0; this.shakeY=0; this.applyCam(); this.root.alpha = 1;
    this.fighters.clear();
    this.bgLayer = new Container();
    this.fx = new Container();
    const bgUrl = (terrainId === 'fort' || terrainId === 'gate' || terrainId === 'wall' || terrainId === 'village')
      ? IMAGES['bg_fort'] : IMAGES['bg_plain'];
    const bg = new Sprite(await this.tex(bgUrl));
    bg.anchor.set(0.5); bg.position.set(W / 2, H / 2);
    bg.width = W * 1.12; bg.height = H * 1.12;
    bg.label = 'bg';
    this.bgLayer.addChild(bg);
    // 光影：斜射光束 + 地面暗角
    const rays = new Graphics();
    for (let i = 0; i < 5; i++) {
      const x = 120 + i * 260;
      rays.poly([x, -40, x + 90, -40, x - 160, H, x - 280, H]).fill({ color: 0xfff2c8, alpha: 0.055 });
    }
    rays.label = 'rays';
    this.bgLayer.addChild(rays);
    this.root.addChild(this.bgLayer);
    const shade = new Graphics().rect(0, H - 200, W, 200).fill({ color: 0x05070f, alpha: .30 });
    this.root.addChild(shade);
    await this.addFighter(attacker, 320, 1);
    await this.addFighter(defender, W - 320, -1);
    this.root.addChild(this.fx);
    this.root.visible = true;
    // 入場：高速滑入 + 落地衝擊波
    const jobs: Promise<void>[] = [];
    for (const f of this.fighters.values()) {
      const from = f.homeX - f.facing * 520;
      f.root.x = from; f.root.y = H - 70 - 60;
      jobs.push(tween(420, (t) => {
        f.root.x = from + (f.homeX - from) * easeOut(t);
        f.root.y = H - 70 - Math.sin(t * Math.PI) * 70 - (1 - t) * 20;
        f.img.rotation = f.facing * (1 - t) * 0.10;
      }).then(() => { f.img.rotation = 0; this.shockwave(f.homeX, H - 62, 0x8df3ff, 130); this.dust(f.homeX, H - 66, 14); }));
    }
    await Promise.all(jobs);
    await wait(140);
  }

  private async addFighter(unit: Unit, x: number, facing: 1 | -1) {
    const root = new Container();
    root.x = x; root.y = H - 70;
    const shadow = new Graphics().ellipse(0, 10, 125, 21).fill({ color: 0x000000, alpha: .48 });
    shadow.label = 'shadow';
    root.addChild(shadow);
    const img = new Sprite(await this.tex(BATTLE[unit.charId] ?? IMAGES[unit.charId]));
    img.anchor.set(0.5, 1);
    const scale = (unit.isBoss ? 565 : 500) / img.texture.height;
    img.scale.set(scale * facing, scale);
    root.addChild(img);
    const theme = parseInt((unit.colorTheme || '#3fa9f5').replace('#', ''), 16);
    const glow = new Graphics().ellipse(0, 3, 155, 25).stroke({ width: 3.5, color: theme, alpha: .9 });
    glow.label = 'glow';
    root.addChild(glow);
    this.root.addChild(root);
    this.fighters.set(unit.uid, { unit, root, img, homeX: x, facing, baseScale: scale, dead: false });
  }

  hide() { this.root.visible = false; }

  async playStrike(ev: StrikeEvent, units: Map<string, Unit>, onHp: () => void) {
    const actor = this.fighters.get(ev.actorUid);
    const target = this.fighters.get(ev.targetUid);
    if (!actor || !target) return;
    this.busy = true;
    const weapon = this.data.weapons.get(units.get(ev.actorUid)?.inventory[0]?.itemId ?? '');
    const isMagic = !!weapon?.magic && weapon.type !== 'staff';
    const isBow = weapon?.type === 'bow';
    const big = ev.crit || !!ev.skillName;
    if (isMagic) sfx.magic(); else sfx.slash();

    // 必殺蓄力：魔法陣 + 光柱 + 畫面暗化聚焦
    if (ev.skillName) { sfx.charge(); await this.chargeUp(actor); }

    if (!isMagic && !isBow) {
      // 蓄勢後退 → 高速衝刺（殘影）→ 跳躍斬擊
      sfx.whoosh(); void this.zoomTo(target.homeX - actor.facing*120, big?1.22:1.13, 260);
      const home = actor.root.x;
      await tween(150, (t) => { actor.root.x = home - actor.facing * 46 * easeOut(t); actor.img.rotation = -actor.facing * 0.07 * t; });
      const dashX = target.homeX - actor.facing * 225;
      const from = actor.root.x;
      let ghostAt = 0;
      await tween(big ? 240 : 200, (t) => {
        actor.root.x = from + (dashX - from) * easeIn(t);
        actor.root.y = H - 70 - Math.sin(t * Math.PI) * (big ? 120 : 78);
        actor.img.rotation = actor.facing * Math.sin(t * Math.PI) * 0.16;
        if (t - ghostAt > 0.14) { ghostAt = t; this.afterimage(actor); }
      });
      actor.img.rotation = actor.facing * 0.22;
      this.slashArc(target, big, actor.facing);
      this.slashArc(target, big, actor.facing, 0.55);
      await wait(ev.hit ? (big?100:70) : 70); // Hitstop 頓幀
      actor.img.rotation = 0;
    } else {
      // 遠程：拉弓/詠唱後仰 → 投射物拖尾
      await tween(170, (t) => { actor.img.rotation = -actor.facing * 0.09 * Math.sin(t * Math.PI); actor.root.x = actor.homeX - actor.facing * 26 * Math.sin(t * Math.PI); });
      actor.img.rotation = 0; actor.root.x = actor.homeX;
      void this.zoomTo(target.homeX, big?1.18:1.1, 300);
      await this.projectile(actor, target, isMagic ? 0xff8a3c : 0xeaf6ff, big);
      if (ev.hit) await wait(big?100:70); // Hitstop
      if (isMagic) { this.burst(target.root.x, H - 310, 0xff8a3c, big ? 52 : 34); this.shockwave(target.root.x, H - 300, 0xffb03c, 170); }
    }

    if (!ev.hit) {
      sfx.miss();
      const tx = target.root.x;
      void tween(340, (t) => {
        target.root.x = tx + target.facing * Math.sin(t * Math.PI) * 95;
        target.root.y = H - 70 - Math.sin(t * Math.PI) * 46;
        target.img.rotation = target.facing * Math.sin(t * Math.PI) * 0.14;
      }).then(() => { target.img.rotation = 0; target.root.y = H - 70; });
      this.floatText(target.root.x, H - 450, 'MISS', 46, 0xbfe6ff);
      await wait(460);
    } else {
      sfx.clash(); sfx.impact(big);
      if (ev.crit) { sfx.crit(); this.floatText(W / 2, 196, 'CRITICAL', 58, 0xffd23c); }
      else sfx.hit();
      this.shake(big ? 17 : 9, big ? 460 : 300);
      this.hitFlash();
      this.burst(target.root.x, H - 310, ev.crit ? 0xffd23c : ev.skillName ? 0x7df0ff : 0xffffff, big ? 56 : 30);
      this.shockwave(target.root.x, H - 300, big ? 0xffd23c : 0x8df3ff, big ? 240 : 160);
      this.shockwave(target.root.x, H - 64, 0xffffff, big ? 210 : 140);
      this.dust(target.root.x, H - 66, big ? 24 : 14);
      if (ev.skillName) this.lightPillar(target.root.x, 0x7df0ff);
      // 受擊：白閃→紅閃、後退、震動、傾斜
      const tx = target.root.x;
      const flash = tween(420, (t) => {
        target.img.tint = t < 0.18 ? 0xffffff : (Math.floor(t * 14) % 2 ? 0xff6666 : 0xffbbbb);
        target.root.x = tx + actor.facing * Math.sin(Math.min(1, t * 1.15) * Math.PI) * (big ? 74 : 46)
          + Math.sin(t * 70) * 5 * (1 - t);
        target.img.rotation = actor.facing * Math.sin(t * Math.PI) * 0.13;
      }).then(() => { target.img.tint = 0xffffff; target.img.rotation = 0; });
      this.floatText(target.root.x, H - 460, String(ev.damage), ev.crit ? 98 : 74, ev.crit ? 0xffd23c : 0xffffff);
      onHp();
      await wait(big ? 640 : 500);
      await flash;
      if (ev.healed) { this.floatText(actor.root.x, H - 450, `+${ev.healed}`, 50, 0x7dff9a); this.burst(actor.root.x, H - 320, 0x7dff9a, 22); }
    }

    void this.zoomTo(W/2, 1, 380);
    // 回位（跳回）
    const from = actor.root.x;
    if (Math.abs(from - actor.homeX) > 4) {
      await tween(300, (t) => {
        actor.root.x = from + (actor.homeX - from) * easeOut(t);
        actor.root.y = H - 70 - Math.sin(t * Math.PI) * 64;
        actor.img.rotation = -actor.facing * Math.sin(t * Math.PI) * 0.10;
      });
      actor.img.rotation = 0;
    }
    actor.root.y = H - 70;
    target.root.x = target.homeX; target.root.y = H - 70;

    if (ev.targetHpAfter <= 0 && !target.dead) {
      target.dead = true;
      sfx.death();
      this.burst(target.root.x, H - 300, 0xc06aff, 44);
      this.shockwave(target.root.x, H - 64, 0xc06aff, 220);
      await tween(700, (t) => {
        target.root.alpha = 1 - t;
        target.root.y = H - 70 + t * 34;
        target.img.rotation = target.facing * t * 0.35;
        target.img.tint = 0x888899;
      });
    }
    this.busy = false;
    await wait(150);
  }

  private async chargeUp(actor: Fighter) {
    const cx = actor.root.x, cy = H - 66;
    const ring = new Graphics();
    ring.ellipse(0, 0, 150, 34).stroke({ width: 5, color: 0x7df0ff, alpha: .95 });
    ring.ellipse(0, 0, 108, 24).stroke({ width: 3, color: 0xffffff, alpha: .9 });
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      ring.poly([Math.cos(a) * 150, Math.sin(a) * 34 - 12, Math.cos(a) * 150 + 10, Math.sin(a) * 34, Math.cos(a) * 150, Math.sin(a) * 34 + 12, Math.cos(a) * 150 - 10, Math.sin(a) * 34]).fill(0x7df0ff);
    }
    ring.position.set(cx, cy);
    ring.blendMode='add'; this.fx.addChild(ring);
    this.lightPillar(cx, 0x7df0ff, 520);
    for (let i = 0; i < 26; i++) this.risingSpark(cx + (Math.random() - .5) * 240, cy);
    await tween(520, (t) => {
      ring.rotation = t * 1.4;
      ring.scale.set(1 + Math.sin(t * Math.PI) * 0.18);
      ring.alpha = t < .8 ? 1 : 1 - (t - .8) / .2;
      actor.img.y = -Math.sin(t * Math.PI) * 16;
    });
    actor.img.y = 0;
    ring.destroy();
  }

  private lightPillar(x: number, color: number, ms = 460) {
    const g = new Graphics();
    g.poly([-46, 0, 46, 0, 20, -560, -20, -560]).fill({ color, alpha: .38 });
    g.poly([-16, 0, 16, 0, 7, -560, -7, -560]).fill({ color: 0xffffff, alpha: .55 });
    g.position.set(x, H - 60);
    g.blendMode='add'; this.fx.addChild(g);
    void tween(ms, (t) => { g.alpha = 1 - t; g.scale.x = 1 + t * 1.6; }).then(() => g.destroy());
  }

  private risingSpark(x: number, y: number) {
    const g = new Graphics().poly([0, -8, 5, 0, 0, 8, -5, 0]).fill({ color: 0x9feaff, alpha: .95 });
    g.position.set(x, y);
    g.blendMode='add'; this.fx.addChild(g);
    const drift = (Math.random() - .5) * 60;
    void tween(520 + Math.random() * 260, (t) => {
      g.position.set(x + drift * t, y - t * (240 + Math.random() * 0));
      g.alpha = 1 - t; g.rotation = t * 6;
    }).then(() => g.destroy());
  }

  private afterimage(f: Fighter) {
    const ghost = new Sprite(f.img.texture);
    ghost.anchor.set(0.5, 1);
    ghost.scale.copyFrom(f.img.scale);
    ghost.position.set(f.root.x, f.root.y + f.img.y);
    ghost.rotation = f.img.rotation;
    ghost.tint = 0x7df0ff; ghost.alpha = 0.42;
    ghost.blendMode = 'add';
    this.fx.addChild(ghost);
    void tween(300, (t) => { ghost.alpha = 0.42 * (1 - t); }).then(() => ghost.destroy());
  }

  private slashArc(target: Fighter, big: boolean, facing: number, delayScale = 1) {
    const g = new Graphics();
    const cx = target.root.x, cy = H - 320;
    const r = (big ? 215 : 168) * delayScale;
    g.arc(0, 0, r, facing > 0 ? -2.5 : Math.PI - 0.7, facing > 0 ? 0.7 : Math.PI + 2.5)
      .stroke({ width: big ? 20 : 13, color: big ? 0xffd23c : 0x9feaff, alpha: .95 });
    g.arc(0, 0, r * 0.82, facing > 0 ? -2.3 : Math.PI - 0.5, facing > 0 ? 0.5 : Math.PI + 2.3)
      .stroke({ width: 6, color: 0xffffff, alpha: .95 });
    g.position.set(cx, cy);
    g.blendMode='add'; this.fx.addChild(g);
    void tween(340, (t) => {
      g.alpha = 1 - t;
      g.scale.set(1 + t * .38);
      g.rotation = facing * t * 0.55;
    }).then(() => g.destroy());
    // 斬擊十字閃光
    const flash = new Graphics();
    flash.poly([-130, 0, 0, -13, 130, 0, 0, 13]).fill({ color: 0xffffff, alpha: .9 });
    flash.poly([0, -130, 13, 0, 0, 130, -13, 0]).fill({ color: big ? 0xffd23c : 0x9feaff, alpha: .75 });
    flash.position.set(cx, cy); flash.rotation = -0.6 * facing;
    flash.blendMode='add'; this.fx.addChild(flash);
    void tween(260, (t) => { flash.alpha = 1 - t; flash.scale.set(1 + t * .7); }).then(() => flash.destroy());
  }

  private async projectile(from: Fighter, to: Fighter, color: number, big: boolean) {
    const g = new Graphics();
    g.circle(0, 0, big ? 17 : 12).fill(0xffffff)
      .circle(0, 0, big ? 26 : 19).fill({ color, alpha: .55 })
      .circle(0, 0, big ? 44 : 32).fill({ color, alpha: .20 });
    const x0 = from.root.x + from.facing * 105, y0 = H - 345;
    const x1 = to.root.x, y1 = H - 320;
    g.position.set(x0, y0);
    g.blendMode='add'; this.fx.addChild(g);
    await tween(big ? 360 : 300, (t) => {
      g.position.set(x0 + (x1 - x0) * easeIn(t), y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * 85);
      g.scale.set(1 + Math.sin(t * Math.PI) * .5);
      this.spark(g.x, g.y, color);
      if (big) this.spark(g.x + (Math.random() - .5) * 30, g.y + (Math.random() - .5) * 30, 0xffffff);
    });
    g.destroy();
  }

  private spark(x: number, y: number, color: number) {
    const g = new Graphics().circle(0, 0, 4).fill({ color, alpha: .9 });
    g.position.set(x, y);
    g.blendMode='add'; this.fx.addChild(g);
    void tween(340, (t) => { g.alpha = 1 - t; g.y += 1.6; g.scale.set(1 - t * .6); }).then(() => g.destroy());
  }

  private burst(x: number, y: number, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const g = new Graphics().poly([0, -9, 6, 0, 0, 9, -6, 0]).fill({ color: i % 4 === 0 ? 0xffffff : color, alpha: .96 });
      g.position.set(x, y);
      const ang = Math.random() * Math.PI * 2, dist = 70 + Math.random() * 230;
      g.blendMode='add'; this.fx.addChild(g);
      void tween(520 + Math.random() * 300, (t) => {
        g.position.set(x + Math.cos(ang) * dist * easeOut(t), y + Math.sin(ang) * dist * easeOut(t) + t * t * 120);
        g.alpha = 1 - t; g.rotation = t * 7;
      }).then(() => g.destroy());
    }
  }

  private shockwave(x: number, y: number, color: number, maxR: number) {
    const g = new Graphics().ellipse(0, 0, 1, 0.32).stroke({ width: 6, color, alpha: .9 });
    g.position.set(x, y);
    g.blendMode='add'; this.fx.addChild(g);
    void tween(480, (t) => {
      const r = 12 + maxR * easeOut(t);
      g.scale.set(r, r);
      g.alpha = (1 - t) * .9;
    }).then(() => g.destroy());
  }

  private dust(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const g = new Graphics().circle(0, 0, 7 + Math.random() * 12).fill({ color: 0xd8c9a8, alpha: .35 });
      const dir = Math.random() < .5 ? -1 : 1;
      g.position.set(x + dir * Math.random() * 40, y);
      g.blendMode='add'; this.fx.addChild(g);
      void tween(560 + Math.random() * 240, (t) => {
        g.position.x += dir * 2.6; g.position.y -= 0.7;
        g.scale.set(1 + t * 1.8); g.alpha = .35 * (1 - t);
      }).then(() => g.destroy());
    }
  }

  private hitFlash() {
    const g = new Graphics().rect(0, 0, W, H).fill({ color: 0xffffff, alpha: .32 });
    g.blendMode='add'; this.fx.addChild(g);
    void tween(180, (t) => { g.alpha = .32 * (1 - t); }).then(() => g.destroy());
  }

  private floatText(x: number, y: number, text: string, size: number, color: number) {
    const t = makeText(text, size, color);
    t.style.stroke = { color: 0x101828, width: Math.max(4, size/9) };
    t.style.dropShadow = { color: 0x000000, alpha: .65, blur: 4, distance: 3, angle: Math.PI/3 };
    t.anchor.set(.5);
    t.position.set(x, y);
    t.scale.set(0.2);
    this.fx.addChild(t);
    void tween(950, (k) => {
      // 彈跳放大 → 回穩 → 上浮淡出
      const pop = k < .22 ? easeOut(k / .22) * 1.35 : 1.35 - easeOut(Math.min(1, (k - .22) / .25)) * .35;
      t.scale.set(pop);
      t.y = y - Math.max(0, k - .25) * 105;
      t.alpha = k < .7 ? 1 : 1 - (k - .7) / .3;
    }).then(() => t.destroy());
  }

  private shake(amount = 10, ms = 320) {
    void tween(ms, (t) => { this.shakeX = Math.sin(t*55)*amount*(1-t); this.shakeY = Math.cos(t*47)*amount*0.55*(1-t); this.applyCam(); }).then(()=>{ this.shakeX=0; this.shakeY=0; this.applyCam(); });
  }

  update(dt: number) {
    if (!this.root.visible) return;
    this.time += dt;
    const now = this.time;
    // 背景視差緩慢漂移 + 光束呼吸
    const bg = this.bgLayer.getChildByLabel('bg') as Sprite | null;
    if (bg) { bg.x = W / 2 + Math.sin(now * 0.16) * 16; bg.y = H / 2 + Math.cos(now * 0.11) * 8; }
    const rays = this.bgLayer.getChildByLabel('rays') as Graphics | null;
    if (rays) rays.alpha = 0.75 + Math.sin(now * 0.7) * 0.25;
    // 環境光塵
    if (Math.random() < dt * 7) this.spark(Math.random() * W, H - Math.random() * 260, 0xbfeaff);
    for (const f of this.fighters.values()) {
      if (f.dead || f.root.alpha <= 0) continue;
      if (!this.busy) {
        // 待機：呼吸起伏 + 微微搖擺 + 影子/光暈脈動，明顯活著
        const ph = now * 2.4 + f.homeX * 0.01;
        f.img.y = Math.sin(ph) * 7;
        f.img.rotation = Math.sin(ph * 0.7) * 0.018 * f.facing;
        const sy = f.baseScale * (1 + Math.sin(ph) * 0.014);
        f.img.scale.set(f.baseScale * f.facing * (1 - Math.sin(ph) * 0.008), sy);
        const glow = f.root.getChildByLabel('glow') as Graphics | null;
        if (glow) { glow.alpha = 0.65 + Math.sin(now * 3.2 + f.homeX) * 0.3; glow.scale.set(1 + Math.sin(now * 3.2) * 0.05, 1); }
        const shadow = f.root.getChildByLabel('shadow') as Graphics | null;
        if (shadow) shadow.scale.set(1 - Math.sin(ph) * 0.05, 1);
      }
    }
  }
}
