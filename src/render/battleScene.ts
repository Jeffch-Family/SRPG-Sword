import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { GameData, Unit } from '../core/types';
import type { StrikeEvent } from '../core/combat';
import { H, W, makeText, tween, wait } from './mapScene';
import { sfx } from '../audio/sfx';
import { IMAGES } from '../assets/images';

interface Fighter { unit: Unit; root: Container; img: Sprite; homeX: number; facing: 1 | -1 }

export class BattleScene {
  root = new Container();
  private fighters = new Map<string, Fighter>();
  private fx = new Container();
  private textures = new Map<string, Texture>();

  constructor(private data: GameData) { this.root.visible = false; }

  private async tex(url: string): Promise<Texture> {
    if (!this.textures.has(url)) this.textures.set(url, await Assets.load(url));
    return this.textures.get(url)!;
  }

  async show(attacker: Unit, defender: Unit, terrainId: string) {
    this.root.removeChildren();
    this.fighters.clear();
    this.fx = new Container();
    const bgUrl = (terrainId === 'fort' || terrainId === 'gate' || terrainId === 'wall' || terrainId === 'village')
      ? IMAGES['bg_fort'] : IMAGES['bg_plain'];
    const bg = new Sprite(await this.tex(bgUrl));
    bg.width = W; bg.height = H;
    this.root.addChild(bg);
    const shade = new Graphics().rect(0, H - 190, W, 190).fill({ color: 0x05070f, alpha: .28 });
    this.root.addChild(shade);
    await this.addFighter(attacker, 330, 1);
    await this.addFighter(defender, W - 330, -1);
    this.root.addChild(this.fx);
    this.root.visible = true;
    // 入場滑入
    for (const f of this.fighters.values()) {
      const from = f.homeX - f.facing * 260;
      f.root.x = from;
      void tween(380, (t) => { f.root.x = from + (f.homeX - from) * (1 - (1 - t) * (1 - t)); });
    }
    await wait(420);
  }

  private async addFighter(unit: Unit, x: number, facing: 1 | -1) {
    const root = new Container();
    root.x = x; root.y = H - 70;
    const shadow = new Graphics().ellipse(0, 8, 120, 20).fill({ color: 0x000000, alpha: .45 });
    root.addChild(shadow);
    const img = new Sprite(await this.tex(IMAGES[unit.charId]));
    img.anchor.set(0.5, 1);
    const scale = (unit.isBoss ? 500 : 450) / img.texture.height;
    img.scale.set(scale * facing, scale);
    // 菱形/斜切遮罩，藏掉立繪方形背景邊緣
    const mask = new Graphics()
      .poly([-175, -470, 175, -470, 205, -120, 120, 0, -120, 0, -205, -120]).fill(0xffffff);
    img.mask = mask;
    root.addChild(mask, img);
    // 底部水晶光暈
    const theme = parseInt((unit.colorTheme || '#3fa9f5').replace('#', ''), 16);
    const glow = new Graphics().ellipse(0, 2, 150, 24).stroke({ width: 3, color: theme, alpha: .85 });
    root.addChild(glow);
    this.root.addChild(root);
    this.fighters.set(unit.uid, { unit, root, img, homeX: x, facing });
  }

  hide() { this.root.visible = false; }

  async playStrike(ev: StrikeEvent, units: Map<string, Unit>, onHp: () => void) {
    const actor = this.fighters.get(ev.actorUid);
    const target = this.fighters.get(ev.targetUid);
    if (!actor || !target) return;
    const weapon = this.data.weapons.get(units.get(ev.actorUid)?.inventory[0]?.itemId ?? '');
    const isMagic = !!weapon?.magic && weapon.type !== 'staff';
    const isBow = weapon?.type === 'bow';
    if (isMagic) sfx.magic(); else if (isBow) sfx.slash(); else sfx.slash();

    if (!isMagic && !isBow) {
      // 衝刺到對手面前
      const dashX = target.homeX - actor.facing * 235;
      const from = actor.root.x;
      await tween(210, (t) => { actor.root.x = from + (dashX - from) * t * t; actor.root.y = H - 70 - Math.sin(t * Math.PI) * 26; });
      this.slashArc(target, ev.crit);
      await wait(90);
    } else {
      // 遠程：投射物
      await this.projectile(actor, target, isMagic ? 0xff8a3c : 0xdfe9f2);
      if (isMagic) this.burst(target.root.x, H - 300, 0xff8a3c, 26);
    }

    if (!ev.hit) {
      sfx.miss();
      const tx = target.root.x;
      void tween(300, (t) => { target.root.x = tx + target.facing * Math.sin(t * Math.PI) * 55; });
      this.floatText(target.root.x, H - 430, 'MISS', 40, 0xbfe6ff);
      await wait(430);
    } else {
      if (ev.crit) { sfx.crit(); this.shake(); this.floatText(W / 2, 210, 'CRITICAL', 46, 0xffd23c); }
      else sfx.hit();
      this.burst(target.root.x, H - 300, ev.crit ? 0xffd23c : 0x8df3ff, ev.crit ? 34 : 20);
      target.img.tint = 0xff8888;
      const tx = target.root.x;
      void tween(320, (t) => { target.root.x = tx + actor.facing * Math.sin(t * Math.PI) * 34; });
      this.floatText(target.root.x, H - 440, String(ev.damage), ev.crit ? 84 : 64, ev.crit ? 0xffd23c : 0xffffff);
      onHp();
      await wait(520);
      target.img.tint = 0xffffff;
      if (ev.healed) this.floatText(actor.root.x, H - 440, `+${ev.healed}`, 44, 0x7dff9a);
    }

    // 回位
    const from = actor.root.x;
    await tween(240, (t) => { actor.root.x = from + (actor.homeX - from) * t; actor.root.y = H - 70; });
    target.root.x = target.homeX;

    if (ev.targetHpAfter <= 0) {
      sfx.death();
      await tween(600, (t) => { target.root.alpha = 1 - t; target.root.y = H - 70 + t * 26; });
    }
    await wait(160);
  }

  private slashArc(target: Fighter, crit: boolean) {
    const g = new Graphics();
    const cx = target.root.x, cy = H - 310;
    g.arc(cx, cy, crit ? 190 : 150, -2.4, 0.7).stroke({ width: crit ? 15 : 10, color: crit ? 0xffd23c : 0x9feaff, alpha: .95 });
    g.arc(cx, cy, crit ? 160 : 122, -2.2, 0.5).stroke({ width: 5, color: 0xffffff, alpha: .9 });
    this.fx.addChild(g);
    void tween(300, (t) => { g.alpha = 1 - t; g.scale.set(1 + t * .25); g.position.set(cx * -t * .25, cy * -t * .25); })
      .then(() => g.destroy());
  }

  private async projectile(from: Fighter, to: Fighter, color: number) {
    const g = new Graphics().circle(0, 0, 11).fill(color).circle(0, 0, 20).fill({ color, alpha: .3 });
    const x0 = from.root.x + from.facing * 90, y0 = H - 330;
    const x1 = to.root.x, y1 = H - 310;
    g.position.set(x0, y0);
    this.fx.addChild(g);
    await tween(300, (t) => {
      g.position.set(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * 60);
      if (Math.random() < .8) this.spark(g.x, g.y, color);
    });
    g.destroy();
  }

  private spark(x: number, y: number, color: number) {
    const g = new Graphics().circle(0, 0, 3.5).fill({ color, alpha: .9 });
    g.position.set(x, y);
    this.fx.addChild(g);
    void tween(320, (t) => { g.alpha = 1 - t; g.y += 1.4; }).then(() => g.destroy());
  }

  private burst(x: number, y: number, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const g = new Graphics().poly([0, -7, 5, 0, 0, 7, -5, 0]).fill({ color, alpha: .95 });
      g.position.set(x, y);
      const ang = Math.random() * Math.PI * 2, dist = 60 + Math.random() * 170;
      this.fx.addChild(g);
      void tween(480 + Math.random() * 260, (t) => {
        g.position.set(x + Math.cos(ang) * dist * t, y + Math.sin(ang) * dist * t + t * t * 90);
        g.alpha = 1 - t; g.rotation = t * 5;
      }).then(() => g.destroy());
    }
  }

  private floatText(x: number, y: number, text: string, size: number, color: number) {
    const t = makeText(text, size, color);
    t.anchor.set(.5);
    t.position.set(x, y);
    this.fx.addChild(t);
    void tween(850, (k) => { t.y = y - k * 74; t.alpha = k < .65 ? 1 : 1 - (k - .65) / .35; t.scale.set(1 + Math.sin(Math.min(1, k * 3) * Math.PI) * .16); })
      .then(() => t.destroy());
  }

  private shake() {
    const x0 = this.root.x;
    void tween(320, (t) => { this.root.x = x0 + Math.sin(t * 42) * 11 * (1 - t); }).then(() => { this.root.x = x0; });
  }

  update(dt: number) {
    if (!this.root.visible) return;
    const now = performance.now() / 1000;
    for (const f of this.fighters.values()) {
      if (f.root.alpha > 0) f.img.y = Math.sin(now * 2.2 + f.homeX) * 5;
    }
    void dt;
  }
}
