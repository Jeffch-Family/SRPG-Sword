import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { GameData, Unit } from '../core/types';
import type { StrikeEvent } from '../core/combat';
import { H, W, loadTexture, makeText, tween, wait } from './mapScene';
import { sfx } from '../audio/sfx';
import { IMAGES } from '../assets/images';
import { SPRITES } from '../assets/sprites';
import { ANIM, type AnimFrame } from '../assets/anim';

// 階段1.6：戰鬥場只用小比例多幀 sprite（高約畫面 32%，Boss 36%），
// 大立繪僅用於頭像/對話/Cut-in，禁止靜態立繪平移互撞。
const GROUND = 612;
const FIGHTER_H = 232; // 232/720 = 32%
const BOSS_H = 262;

interface Fighter {
  unit: Unit; root: Container; img: Sprite; homeX: number; facing: 1 | -1;
  height: number; dead: boolean; frames: Partial<Record<AnimFrame, Texture>>;
  frame: AnimFrame; runClock: number;
}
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
  private shakeX = 0; private shakeY = 0;
  constructor(private data: GameData) { this.root.visible = false; }

  private async tex(url: string): Promise<Texture> {
    if (!this.textures.has(url)) this.textures.set(url, await loadTexture(url));
    return this.textures.get(url)!;
  }

  private setFrame(f: Fighter, name: AnimFrame) {
    const t = f.frames[name] ?? f.frames.idle;
    if (!t) return;
    f.frame = name;
    f.img.texture = t;
    const s = f.height / t.height;
    f.img.scale.set(s * f.facing, s);
  }

  async show(attacker: Unit, defender: Unit, terrainId: string) {
    this.root.removeChildren();
    this.root.position.set(0, 0); this.root.scale.set(1); this.root.alpha = 1;
    this.fighters.clear();
    this.bgLayer = new Container(); this.fx = new Container();
    const bgUrl = terrainId === 'forest' ? (IMAGES['bg_forest'] ?? IMAGES['bg_plain'])
      : (terrainId === 'bridge' || terrainId === 'river') ? (IMAGES['bg_bridge'] ?? IMAGES['bg_plain'])
      : (terrainId === 'fort' || terrainId === 'gate' || terrainId === 'wall' || terrainId === 'village')
        ? IMAGES['bg_fort'] : IMAGES['bg_plain'];
    const bg = new Sprite(await this.tex(bgUrl));
    bg.anchor.set(0.5); bg.position.set(W / 2, H / 2);
    bg.width = W * 1.06; bg.height = H * 1.06; bg.label = 'bg';
    this.bgLayer.addChild(bg);
    const shade = new Graphics().rect(0, GROUND - 26, W, H - GROUND + 26).fill({ color: 0x05070f, alpha: .28 });
    this.bgLayer.addChild(shade);
    this.root.addChild(this.bgLayer);
    // 拉開對峙距離：左 300 / 右 980，中央留戰場空間
    await this.addFighter(attacker, 300, 1);
    await this.addFighter(defender, W - 300, -1);
    this.root.addChild(this.fx);
    this.root.visible = true;
    // 入場：跑步幀交替衝入站位
    const jobs: Promise<void>[] = [];
    for (const f of this.fighters.values()) {
      const from = f.homeX - f.facing * 430;
      f.root.x = from;
      jobs.push(this.runTo(f, f.homeX, 460));
    }
    await Promise.all(jobs);
    await wait(160);
  }

  private async addFighter(unit: Unit, x: number, facing: 1 | -1) {
    const root = new Container(); root.x = x; root.y = GROUND;
    const shadow = new Graphics().ellipse(0, 6, 62, 11).fill({ color: 0x000000, alpha: .45 });
    shadow.label = 'shadow'; root.addChild(shadow);
    const frames: Partial<Record<AnimFrame, Texture>> = {};
    const sheet = ANIM[unit.charId];
    if (sheet) {
      for (const [k, url] of Object.entries(sheet)) frames[k as AnimFrame] = await this.tex(url!);
    } else {
      frames.idle = await this.tex(SPRITES[unit.charId] ?? IMAGES[unit.charId]);
    }
    const img = new Sprite(frames.idle);
    img.anchor.set(0.5, 1);
    root.addChild(img);
    const theme = parseInt((unit.colorTheme || '#3fa9f5').replace('#', ''), 16);
    const glow = new Graphics().ellipse(0, 4, 72, 13).stroke({ width: 2, color: theme, alpha: .85 });
    glow.label = 'glow'; root.addChild(glow);
    this.root.addChild(root);
    const f: Fighter = { unit, root, img, homeX: x, facing, height: unit.isBoss ? BOSS_H : FIGHTER_H, dead: false, frames, frame: 'idle', runClock: 0 };
    this.setFrame(f, 'idle');
    this.fighters.set(unit.uid, f);
  }

  hide() { this.root.visible = false; }

  /** 跑步移動：run1/run2 交替 + 前傾，腳步節奏約 95ms/幀 */
  private async runTo(f: Fighter, destX: number, ms: number) {
    const from = f.root.x;
    let last = -1;
    await tween(ms, (t) => {
      f.root.x = from + (destX - from) * easeIn(Math.min(1, t * 1.06));
      f.root.y = GROUND - Math.abs(Math.sin(t * Math.PI * Math.max(2, ms / 190))) * 7;
      const step = Math.floor(t * ms / 95) % 2;
      if (step !== last) { last = step; this.setFrame(f, step ? 'run2' : 'run1'); }
      f.img.rotation = f.facing * 0.05;
    });
    f.root.x = destX; f.root.y = GROUND; f.img.rotation = 0;
    this.setFrame(f, 'idle');
  }

  async playStrike(ev: StrikeEvent, units: Map<string, Unit>, onHp: () => void) {
    const actor = this.fighters.get(ev.actorUid);
    const target = this.fighters.get(ev.targetUid);
    if (!actor || !target) return;
    this.busy = true;
    const weapon = this.data.weapons.get(units.get(ev.actorUid)?.inventory[0]?.itemId ?? '');
    const isMagic = !!weapon?.magic && weapon.type !== 'staff';
    const isBow = weapon?.type === 'bow';
    const isHeal = weapon?.type === 'staff';
    const big = ev.crit || !!ev.skillName;
    const chestY = GROUND - 150;

    if (ev.skillName) { sfx.charge(); await this.chargeUp(actor); }

    if (!isMagic && !isBow && !isHeal) {
      // 近戰：蓄力幀 → 跑步衝刺 → 揮斬幀命中 → 收刀幀
      this.setFrame(actor, 'windup');
      await tween(170, (t) => { actor.root.x = actor.homeX - actor.facing * 22 * easeOut(t); });
      sfx.whoosh();
      const dashX = target.homeX - actor.facing * 118;
      await this.runTo(actor, dashX, big ? 300 : 340);
      this.setFrame(actor, 'windup');
      await wait(90);
      this.setFrame(actor, 'strike');
      sfx.slash();
      this.slashArc(target.root.x - actor.facing * 26, chestY, actor.facing, big);
      if (ev.hit) {
        await wait(80); // Hitstop 頓幀
        this.onHit(actor, target, ev, big, onHp);
      } else {
        await wait(60);
        this.onMiss(target);
      }
      await wait(big ? 430 : 360);
      this.setFrame(actor, 'recovery');
      await wait(150);
      // 跑回原位（背向移動仍用跑步幀，翻轉朝向）
      actor.facing = (actor.facing * -1) as 1 | -1;
      await this.runTo(actor, actor.homeX, 360);
      actor.facing = (actor.facing * -1) as 1 | -1;
      this.setFrame(actor, 'idle');
    } else {
      // 遠程：拉弓/詠唱幀 → 釋放幀 → 小投射物
      this.setFrame(actor, 'windup');
      if (isMagic || isHeal) sfx.magic();
      await wait(isMagic ? 300 : 240);
      this.setFrame(actor, 'strike');
      if (isBow) sfx.whoosh();
      await this.projectile(actor, target, isMagic ? 0xff8a3c : isHeal ? 0x7dff9a : 0xeaf6ff, isBow);
      if (isHeal) {
        this.sparks(actor.root.x, chestY, 0x7dff9a, 12);
        if (ev.healed) this.floatText(actor.root.x, GROUND - 270, `+${ev.healed}`, 44, 0x7dff9a);
        onHp();
      } else if (ev.hit) {
        await wait(80);
        this.onHit(actor, target, ev, big, onHp);
        if (isMagic) this.sparks(target.root.x, chestY, 0xff8a3c, big ? 26 : 16);
      } else this.onMiss(target);
      await wait(420);
      this.setFrame(actor, 'recovery');
      await wait(140);
      this.setFrame(actor, 'idle');
    }

    target.root.x = target.homeX; target.root.y = GROUND;
    if (!target.dead) this.setFrame(target, 'idle');

    if (ev.targetHpAfter <= 0 && !target.dead) {
      target.dead = true;
      sfx.death();
      this.setFrame(target, 'hurt');
      this.sparks(target.root.x, chestY, 0xc06aff, 18);
      await tween(650, (t) => {
        target.root.alpha = 1 - t;
        target.root.y = GROUND + t * 16;
        target.img.rotation = target.facing * t * 0.5;
        target.img.tint = 0x9999aa;
      });
    }
    this.busy = false;
    await wait(140);
  }


  /** 牧師治療杖演出：右側牧師舉杖詠唱→聖光粒子降落左側隊友→HP回升（onHp 時機） */
  async playHeal(targetUid: string, healerUid: string, amount: number, onHp: () => void) {
    const target = this.fighters.get(targetUid);
    const healer = this.fighters.get(healerUid);
    if (!target || !healer) return;
    this.busy = true;
    this.setFrame(healer, 'windup');
    sfx.charge();
    // 詠唱光塵上升
    for (let i = 0; i < 14; i++) this.risingSpark(healer.root.x + (Math.random() - .5) * 90, GROUND);
    await wait(520);
    this.setFrame(healer, 'strike');
    sfx.heal();
    // 金/翠綠聖光粒子自上方降落在隊友身上
    for (let i = 0; i < 42; i++) {
      const x = target.root.x + (Math.random() - .5) * 130;
      const y0 = GROUND - 330 - Math.random() * 90;
      const g = new Graphics().poly([0, -7, 3.5, 0, 0, 7, -3.5, 0])
        .fill({ color: i % 2 ? 0xffd76a : 0x7dff9a, alpha: .95 });
      g.position.set(x, y0); g.blendMode = 'add'; this.fx.addChild(g);
      const delay = Math.random() * 380;
      void (async () => {
        await wait(delay);
        await tween(620, (t) => {
          g.y = y0 + (GROUND - 30 - y0) * easeIn(t);
          g.x = x + Math.sin(t * 9 + i) * 7;
          g.alpha = t < .8 ? 1 : 1 - (t - .8) / .2;
          g.scale.set(1 + t * .6);
        });
        g.destroy();
      })();
    }
    // 聖光柱（細，不蓋住角色）
    const beam = new Graphics().rect(-16, -300, 32, 300).fill({ color: 0xfff2b0, alpha: .28 });
    beam.position.set(target.root.x, GROUND - 8); beam.blendMode = 'add'; this.fx.addChild(beam);
    const ring = new Graphics().ellipse(0, 0, 58, 14).stroke({ width: 3, color: 0x7dff9a, alpha: .95 });
    ring.position.set(target.root.x, GROUND + 2); ring.blendMode = 'add'; this.fx.addChild(ring);
    void tween(1050, (t) => {
      beam.alpha = Math.sin(Math.min(1, t * 1.15) * Math.PI);
      ring.scale.set(1 + t * .55, 1 + t * .3); ring.alpha = 1 - t;
    }).then(() => { beam.destroy(); ring.destroy(); });
    await wait(560);
    onHp(); // HP 條平滑回升時機
    this.floatText(target.root.x, GROUND - 285, `+${amount}`, 58, 0x7dff9a);
    await wait(760);
    this.setFrame(healer, 'recovery');
    await wait(220);
    this.setFrame(healer, 'idle');
    this.setFrame(target, 'idle');
    this.busy = false;
    await wait(160);
  }

  private onHit(actor: Fighter, target: Fighter, ev: StrikeEvent, big: boolean, onHp: () => void) {
    sfx.clash(); sfx.impact(big);
    if (ev.crit) { sfx.crit(); this.floatText(W / 2, 170, 'CRITICAL', 52, 0xffd23c); }
    else sfx.hit();
    this.shake(big ? 7 : 4, big ? 300 : 220);
    this.sparks(target.root.x - actor.facing * 20, GROUND - 150, ev.crit ? 0xffd23c : 0xffe9a8, big ? 26 : 15);
    this.setFrame(target, 'hurt');
    const tx = target.root.x;
    void tween(380, (t) => {
      target.img.tint = t < 0.16 ? 0xffdddd : 0xffffff;
      target.root.x = tx + actor.facing * Math.sin(Math.min(1, t * 1.2) * Math.PI) * (big ? 42 : 28);
      target.img.rotation = actor.facing * Math.sin(t * Math.PI) * 0.07;
    }).then(() => { target.img.tint = 0xffffff; target.img.rotation = 0; target.root.x = target.homeX; });
    this.floatText(target.root.x, GROUND - 285, String(ev.damage), ev.crit ? 84 : 62, ev.crit ? 0xffd23c : 0xffffff);
    onHp();
    if (ev.healed) this.floatText(actor.root.x, GROUND - 270, `+${ev.healed}`, 44, 0x7dff9a);
  }

  private onMiss(target: Fighter) {
    sfx.miss();
    this.setFrame(target, 'dodge');
    const tx = target.root.x;
    void tween(360, (t) => {
      target.root.x = tx - target.facing * Math.sin(t * Math.PI) * 64;
      target.root.y = GROUND - Math.sin(t * Math.PI) * 30;
    }).then(() => { target.root.x = target.homeX; target.root.y = GROUND; if (!target.dead) this.setFrame(target, 'idle'); });
    this.floatText(target.root.x, GROUND - 275, 'MISS', 40, 0xbfe6ff);
  }

  private async chargeUp(actor: Fighter) {
    this.setFrame(actor, 'windup');
    const cx = actor.root.x;
    const ring = new Graphics().ellipse(0, 0, 66, 15).stroke({ width: 2.5, color: 0x7df0ff, alpha: .95 });
    ring.position.set(cx, GROUND + 2); ring.blendMode = 'add';
    this.fx.addChild(ring);
    for (let i = 0; i < 12; i++) this.risingSpark(cx + (Math.random() - .5) * 110, GROUND);
    await tween(420, (t) => { ring.scale.set(1 + Math.sin(t * Math.PI) * .25, 1); ring.alpha = t < .8 ? 1 : 1 - (t - .8) / .2; });
    ring.destroy();
  }

  private risingSpark(x: number, y: number) {
    const g = new Graphics().poly([0, -5, 3, 0, 0, 5, -3, 0]).fill({ color: 0x9feaff, alpha: .9 });
    g.position.set(x, y); g.blendMode = 'add'; this.fx.addChild(g);
    void tween(460, (t) => { g.y = y - t * 150; g.alpha = 1 - t; }).then(() => g.destroy());
  }

  /** 精準小範圍斬擊光弧，貼合武器軌跡（半徑約 72，非巨大圓圈） */
  private slashArc(x: number, y: number, facing: number, big: boolean) {
    const g = new Graphics();
    const r = big ? 88 : 72;
    g.arc(0, 0, r, facing > 0 ? -1.9 : Math.PI - 0.5, facing > 0 ? 0.5 : Math.PI + 1.9)
      .stroke({ width: big ? 7 : 5, color: big ? 0xffd23c : 0xbfeaff, alpha: .95 });
    g.arc(0, 0, r * 0.86, facing > 0 ? -1.7 : Math.PI - 0.4, facing > 0 ? 0.4 : Math.PI + 1.7)
      .stroke({ width: 2.5, color: 0xffffff, alpha: .95 });
    g.position.set(x, y); g.blendMode = 'add'; this.fx.addChild(g);
    void tween(220, (t) => { g.alpha = 1 - t; g.rotation = facing * t * 0.5; g.scale.set(1 + t * .12); }).then(() => g.destroy());
  }

  private async projectile(from: Fighter, to: Fighter, color: number, isBow: boolean) {
    const g = new Graphics();
    if (isBow) g.poly([14, 0, -12, -3, -8, 0, -12, 3]).fill(0xeaf6ff);
    else g.circle(0, 0, 8).fill(0xffffff).circle(0, 0, 14).fill({ color, alpha: .5 });
    const x0 = from.root.x + from.facing * 52, y0 = GROUND - 158;
    const x1 = to.root.x - from.facing * 18, y1 = GROUND - 150;
    g.position.set(x0, y0); g.scale.x = from.facing;
    g.blendMode = 'add'; this.fx.addChild(g);
    await tween(280, (t) => {
      g.position.set(x0 + (x1 - x0) * easeIn(t), y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * (isBow ? 26 : 12));
      if (!isBow && Math.random() < .7) this.sparks(g.x, g.y, color, 1);
    });
    g.destroy();
  }

  /** 細碎金屬火花：短線段放射，非大圓 */
  private sparks(x: number, y: number, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const len = 7 + Math.random() * 13;
      const g = new Graphics().moveTo(0, 0).lineTo(Math.cos(ang) * len, Math.sin(ang) * len)
        .stroke({ width: 2, color: i % 3 === 0 ? 0xffffff : color, alpha: .95 });
      g.position.set(x, y); g.blendMode = 'add'; this.fx.addChild(g);
      const dist = 26 + Math.random() * 62;
      void tween(300 + Math.random() * 160, (t) => {
        g.position.set(x + Math.cos(ang) * dist * easeOut(t), y + Math.sin(ang) * dist * easeOut(t) + t * t * 46);
        g.alpha = 1 - t;
      }).then(() => g.destroy());
    }
  }

  private floatText(x: number, y: number, text: string, size: number, color: number) {
    const t = makeText(text, size, color);
    t.style.stroke = { color: 0x101828, width: Math.max(4, size / 9) };
    t.style.dropShadow = { color: 0x000000, alpha: .65, blur: 4, distance: 3, angle: Math.PI / 3 };
    t.anchor.set(.5); t.position.set(x, y); t.scale.set(0.2);
    this.fx.addChild(t);
    void tween(900, (k) => {
      const pop = k < .2 ? easeOut(k / .2) * 1.3 : 1.3 - easeOut(Math.min(1, (k - .2) / .25)) * .3;
      t.scale.set(pop);
      t.y = y - Math.max(0, k - .25) * 84;
      t.alpha = k < .7 ? 1 : 1 - (k - .7) / .3;
    }).then(() => t.destroy());
  }

  private shake(amount = 4, ms = 220) {
    void tween(ms, (t) => {
      this.shakeX = Math.sin(t * 55) * amount * (1 - t);
      this.shakeY = Math.cos(t * 47) * amount * 0.5 * (1 - t);
      this.root.position.set(this.shakeX, this.shakeY);
    }).then(() => { this.shakeX = 0; this.shakeY = 0; this.root.position.set(0, 0); });
  }

  update(dt: number) {
    if (!this.root.visible) return;
    this.time += dt;
    const bg = this.bgLayer.getChildByLabel('bg') as Sprite | null;
    if (bg) bg.x = W / 2 + Math.sin(this.time * 0.14) * 10;
    for (const f of this.fighters.values()) {
      if (f.dead || f.root.alpha <= 0) continue;
      if (!this.busy && f.frame === 'idle') {
        // 待機呼吸：輕微上下與披風感縮放（幀本身已是待機姿勢）
        const ph = this.time * 2.6 + f.homeX * 0.01;
        f.img.y = Math.sin(ph) * 2.5;
        const s = f.height / f.img.texture.height;
        f.img.scale.set(s * f.facing * (1 - Math.sin(ph) * 0.006), s * (1 + Math.sin(ph) * 0.01));
        const glow = f.root.getChildByLabel('glow') as Graphics | null;
        if (glow) glow.alpha = 0.6 + Math.sin(this.time * 3.2 + f.homeX) * 0.25;
      }
    }
  }
}
