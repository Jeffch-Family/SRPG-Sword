// #18 全職業戰鬥特效模組：離屏Canvas預繪柔邊漸層紋理快取＋add混合。
// 嚴禁硬邊矩形色塊/廉價粗線：光柱/法陣/月牙/破風環/殘影/火星/煙霧皆柔邊幾何紋理。
import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { tween, wait } from './mapScene';
import { LIGHT_FX, MAGIC_FX, MAGIC_WIDTH_MULT, STAFF_ELEMENT_FX, type MagicVisual } from './skillFx';

const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const easeIn = (t: number) => t * t;
const cache = new Map<string, Texture>();

function canvasTex(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return Texture.WHITE;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  draw(ctx);
  const tex = Texture.from(cv);
  cache.set(key, tex);
  return tex;
}
/** 柔邊光暈圓（徑向漸層，白芯→透明，tint上色）。 */
export const softDiscTex = () => canvasTex('disc', 128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)');
  g.addColorStop(0.7, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
});
/** 羽化光柱（水平漸層：透明→白芯→透明，上下端淡出）。 */
export const beamTex = () => canvasTex('beam', 128, 256, (c) => {
  const g = c.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, 'rgba(255,255,255,.45)');
  g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(0.7, 'rgba(255,255,255,.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 256);
  c.globalCompositeOperation = 'destination-in';
  const v = c.createLinearGradient(0, 0, 0, 256);
  v.addColorStop(0, 'rgba(0,0,0,.25)'); v.addColorStop(0.25, 'rgba(0,0,0,1)');
  v.addColorStop(0.85, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,.55)');
  c.fillStyle = v; c.fillRect(0, 0, 128, 256);
});
/** 柔邊橢圓環（法陣/破風環，縮放成透視橢圓）。 */
export const ringTex = () => canvasTex('ring', 256, 256, (c) => {
  c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 7;
  c.shadowColor = 'rgba(255,255,255,.9)'; c.shadowBlur = 16;
  c.beginPath(); c.arc(128, 128, 104, 0, Math.PI * 2); c.stroke();
  c.lineWidth = 3; c.beginPath(); c.arc(128, 128, 104, 0, Math.PI * 2); c.stroke();
});
/** 雙層月牙刀光（兩端尖銳收束，外柔光＋內白芯一次預繪）。 */
export const crescentTex = () => canvasTex('crescent', 256, 256, (c) => {
  const drawArc = (r: number, lw: number, style: string, blur: number) => {
    c.strokeStyle = style; c.lineWidth = lw; c.lineCap = 'round';
    c.shadowColor = style; c.shadowBlur = blur;
    c.beginPath(); c.arc(58, 128, r, -1.15, 1.15); c.stroke();
  };
  drawArc(96, 30, 'rgba(255,255,255,.28)', 26); // 外層柔光劍氣
  drawArc(96, 13, 'rgba(255,255,255,.75)', 14);
  drawArc(96, 4.5, 'rgba(255,255,255,1)', 6); // 內層純白高光細刃
  // 兩端尖銳收尾
  c.fillStyle = 'rgba(255,255,255,.9)';
  for (const s of [-1, 1]) {
    const a = s * 1.15, x = 58 + Math.cos(a) * 96, y = 128 + Math.sin(a) * 96;
    c.beginPath(); c.moveTo(x, y);
    c.lineTo(x + Math.cos(a + s * 0.5) * 30, y + Math.sin(a + s * 0.5) * 30);
    c.lineTo(x + Math.cos(a - s * 0.22) * 12, y + Math.sin(a - s * 0.22) * 12);
    c.closePath(); c.fill();
  }
});
/** 細長方向性火花/光羽（菱形漸層）。 */
export const shardTex = () => canvasTex('shard', 64, 16, (c) => {
  const g = c.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.beginPath(); c.moveTo(0, 8); c.lineTo(32, 1); c.lineTo(64, 8); c.lineTo(32, 15); c.closePath(); c.fill();
});
export const featherTex = () => canvasTex('feather', 32, 64, (c) => {
  const g = c.createRadialGradient(16, 32, 2, 16, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.6, 'rgba(255,255,255,.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.beginPath(); c.ellipse(16, 32, 9, 29, 0.25, 0, Math.PI * 2); c.fill();
});

export function softSprite(tex: Texture, color: number, x: number, y: number,
  w: number, h: number, alpha = 1): Sprite {
  const s = new Sprite(tex);
  s.anchor.set(0.5); s.position.set(x, y); s.width = w; s.height = h;
  s.tint = color; s.alpha = alpha; s.blendMode = 'add';
  return s;
}
const fadeDestroy = (o: Container, ms: number, fn?: (t: number) => void) =>
  void tween(ms, (t) => { if (!(o as any).destroyed) fn?.(t); }).then(() => { if (!(o as any).destroyed) o.destroy(); }); // #25-A5 已銷毀禁續寫width/position（null orig/set根因）

/** 十字星芒 Lens Flare（杖尖/箭尖/劍尖）：橫豎光束＋光暈芯，銳利綻放後收束。 */
export function starFlare(fx: Container, x: number, y: number, color: number, scale = 1, ms = 450) {
  const g = new Container(); g.position.set(x, y); g.blendMode = 'add';
  const hBeam = softSprite(beamTex(), color, 0, 0, 190 * scale, 26 * scale, 0.95);
  hBeam.rotation = Math.PI / 2;
  const vBeam = softSprite(beamTex(), 0xffffff, 0, 0, 30 * scale, 150 * scale, 0.9);
  const core = softSprite(softDiscTex(), 0xffffff, 0, 0, 74 * scale, 74 * scale, 1);
  const halo = softSprite(softDiscTex(), color, 0, 0, 150 * scale, 150 * scale, 0.55);
  g.addChild(halo, hBeam, vBeam, core); fx.addChild(g);
  fadeDestroy(g, ms, (t) => {
    const k = Math.sin(Math.min(1, t * 1.12) * Math.PI);
    g.scale.set(0.35 + easeOut(Math.min(1, t * 2.6)) * 0.85);
    g.alpha = k; g.rotation = t * 0.22;
  });
  return g;
}
/** 擴散柔光環（聖環/衝擊光環/破風環）：橢圓可調，迅速擴大淡出。 */
export function expandRing(fx: Container, x: number, y: number, color: number,
  rx: number, ry: number, ms = 520, alpha = 0.9) {
  const s = softSprite(ringTex(), color, x, y, rx * 2, ry * 2, alpha);
  fx.addChild(s);
  fadeDestroy(s, ms, (t) => {
    const k = 0.35 + easeOut(t) * 0.95;
    s.width = rx * 2 * k; s.height = ry * 2 * k; s.alpha = alpha * (1 - t);
  });
  return s;
}
/** 雙層反轉法陣（透視橢圓＋符文菱形反向旋轉），rx依體型自適應。 */
export function doubleSeal(fx: Container, x: number, groundY: number, rx: number,
  color: number, coreColor: number, ms = 950) {
  const g = new Container(); g.position.set(x, groundY + 4); g.blendMode = 'add';
  const ry = rx * 0.26;
  const outer = softSprite(ringTex(), color, 0, 0, rx * 2, ry * 2, 0.95);
  const inner = softSprite(ringTex(), coreColor, 0, 0, rx * 1.42, ry * 1.42, 0.9);
  const glow = softSprite(softDiscTex(), color, 0, 0, rx * 2.1, ry * 2.4, 0.34);
  g.addChild(glow, outer, inner);
  const runes: Sprite[] = [];
  for (let i = 0; i < 12; i++) {
    const r = softSprite(shardTex(), i % 2 ? coreColor : color, 0, 0, 26, 9, 0.95);
    runes.push(r); g.addChild(r);
  }
  const runes2: Sprite[] = [];
  for (let i = 0; i < 8; i++) {
    const r = softSprite(shardTex(), coreColor, 0, 0, 18, 7, 0.9);
    runes2.push(r); g.addChild(r);
  }
  g.scale.set(0.35); fx.addChild(g);
  fadeDestroy(g, ms, (t) => {
    const open = easeOut(Math.min(1, t * 3.2));
    g.scale.set(0.35 + open * 0.65);
    g.alpha = t < 0.78 ? 1 : 1 - (t - 0.78) / 0.22;
    runes.forEach((r, i) => { // 外圈順時針
      const a = (i / 12) * Math.PI * 2 + t * 1.9;
      r.position.set(Math.cos(a) * rx * 0.88, Math.sin(a) * ry * 0.88);
      r.rotation = Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx);
    });
    runes2.forEach((r, i) => { // 內圈逆時針
      const a = (i / 8) * Math.PI * 2 - t * 2.6;
      r.position.set(Math.cos(a) * rx * 0.6, Math.sin(a) * ry * 0.6);
      r.rotation = Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx);
    });
  });
  return g;
}
/** 天降神聖光柱 God Ray（寬幅羽化漸層，籠罩目標）。 */
export function godRay(fx: Container, x: number, groundY: number, width: number, color: number, ms = 950) {
  const h = groundY + 90;
  const beam = softSprite(beamTex(), color, x, groundY - h / 2 + 16, width, h, 0);
  const core = softSprite(beamTex(), 0xffffff, x, groundY - h / 2 + 16, width * 0.42, h, 0);
  fx.addChild(beam, core);
  const g = new Container(); // 僅作destroy載體不入場
  fadeDestroy(beam, ms, (t) => {
    const k = Math.sin(Math.min(1, t * 1.08) * Math.PI);
    beam.alpha = 0.62 * k; core.alpha = 0.75 * k;
    beam.width = width * (0.72 + 0.28 * easeOut(Math.min(1, t * 2.4)));
  });
  void wait(ms).then(() => core.destroy());
  return g;
}
/** 螺旋光帶＋光羽星塵上飄（治療段二）。 */
export function spiralFeathers(fx: Container, x: number, groundY: number, rx: number,
  color: number, feathers = 28, ms = 950) {
  for (let band = 0; band < 2; band++) {
    for (let i = 0; i < 16; i++) {
      const s = softSprite(softDiscTex(), band ? 0xffffff : color, x, groundY, 30, 30, 0);
      fx.addChild(s);
      const delay = i * 26;
      void (async () => {
        await wait(delay);
        await tween(ms - delay, (t) => {
          const a = band * Math.PI + t * Math.PI * 3.4;
          const r = rx * (0.72 - t * 0.3);
          s.position.set(x + Math.cos(a) * r, groundY - t * 300);
          s.alpha = 0.5 * Math.sin(Math.min(1, t * 1.15) * Math.PI);
          const sc = 30 * (1 - t * 0.45); s.width = sc; s.height = sc;
        });
        s.destroy();
      })();
    }
  }
  for (let i = 0; i < feathers; i++) {
    const f = softSprite(featherTex(), i % 3 ? color : 0xffffff,
      x + (Math.random() - 0.5) * rx * 1.5, groundY - Math.random() * 60, 17, 34, 0);
    fx.addChild(f);
    const x0 = f.x, y0 = f.y, delay = Math.random() * 300;
    void (async () => {
      await wait(delay);
      await tween(ms - delay, (t) => {
        f.position.set(x0 + Math.sin(t * 6 + i) * 26, y0 - t * (250 + (i % 5) * 26));
        f.rotation = Math.sin(t * 5 + i) * 0.7;
        f.alpha = 0.92 * Math.sin(Math.min(1, t * 1.18) * Math.PI);
      });
      f.destroy();
    })();
  }
}
/** 雙層月牙斬弧（內白芯＋外柔光劍氣，順切線迸金屬火花）。 */
export function crescentSlash(fx: Container, x: number, y: number, facing: number,
  color: number, scale = 1, rot = 0, sparks = 10) {
  const outer = softSprite(crescentTex(), color, x, y, 230 * scale, 230 * scale, 0.95);
  outer.scale.x *= facing; outer.rotation = rot * facing;
  const inner = softSprite(crescentTex(), 0xffffff, x, y, 196 * scale, 196 * scale, 0.95);
  inner.scale.x *= facing; inner.rotation = rot * facing;
  fx.addChild(outer, inner);
  for (const s of [outer, inner]) {
    const w0 = Math.abs(s.width);
    fadeDestroy(s, 240, (t) => {
      s.alpha = 0.95 * (1 - t);
      s.width = w0 * (1 + t * 0.16) * facing; s.height = w0 * (1 + t * 0.16);
      s.rotation = (rot + t * 0.34) * facing;
    });
  }
  directionalSparks(fx, x, y, facing, color, sparks);
}
/** 細長方向性金屬火花（shard紋理放射）。 */
export function directionalSparks(fx: Container, x: number, y: number, dir: number, color: number, n = 10) {
  for (let i = 0; i < n; i++) {
    const ang = (dir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.9;
    const s = softSprite(shardTex(), i % 3 ? color : 0xffffff, x, y, 34 + Math.random() * 26, 7, 0.95);
    s.rotation = ang; fx.addChild(s);
    const dist = 46 + Math.random() * 92;
    fadeDestroy(s, 300 + Math.random() * 150, (t) => {
      s.position.set(x + Math.cos(ang) * dist * easeOut(t), y + Math.sin(ang) * dist * easeOut(t) + t * t * 44);
      s.alpha = 0.95 * (1 - t);
    });
  }
}
/** 音爆穿刺錐＋貫穿背光束（弓命中）：同心收束環＋背後銳利光束。 */
export function sonicCone(fx: Container, x: number, y: number, facing: number, color: number, pierce = false) {
  for (let i = 0; i < 3; i++) {
    const ring = softSprite(ringTex(), i ? color : 0xffffff, x + facing * i * 26, y, 60, 96, 0.9 - i * 0.22);
    fx.addChild(ring);
    const rx0 = 60 + i * 30;
    fadeDestroy(ring, 320, (t) => {
      ring.width = rx0 * (0.4 + easeOut(t) * 1.15);
      ring.height = ring.width * 1.6;
      ring.alpha = (0.9 - i * 0.22) * (1 - t);
    });
  }
  starFlare(fx, x, y, color, 0.72, 280);
  if (pierce) { // 貫穿背光束
    const beam = softSprite(beamTex(), 0xffffff, x + facing * 74, y, 150, 30, 0.95);
    beam.rotation = Math.PI / 2; fx.addChild(beam);
    fadeDestroy(beam, 300, (t) => { beam.alpha = 0.95 * Math.sin(Math.min(1, t * 1.2) * Math.PI); });
  }
  directionalSparks(fx, x, y, facing, color, 12);
  for (let i = 0; i < 4; i++) { // 3~5片飛散箭羽/風片
    const f = softSprite(featherTex(), 0xffd76a, x, y, 13, 27, 0.92);
    fx.addChild(f);
    const ang = (facing > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 2.0;
    const dist = 66 + Math.random() * 76;
    fadeDestroy(f, 440, (t) => {
      f.position.set(x + Math.cos(ang) * dist * easeOut(t), y + Math.sin(ang) * dist * easeOut(t) + t * t * 56);
      f.rotation = ang + t * 4.4; f.alpha = 0.92 * (1 - t);
    });
  }
}
/** 金青十字狙擊準星光紋。 */
export function sniperReticle(fx: Container, x: number, y: number, ms = 180) {
  const ring = softSprite(ringTex(), 0xffd76a, x, y, 120, 120, 0.95);
  fx.addChild(ring);
  fadeDestroy(ring, ms + 140, (t) => {
    const k = 1.35 - easeOut(Math.min(1, t * 2.2)) * 0.5;
    ring.width = 120 * k; ring.height = 120 * k;
    ring.alpha = 0.95 * (t < 0.62 ? 1 : 1 - (t - 0.62) / 0.38);
  });
  starFlare(fx, x, y, 0x7dffd8, 0.62, ms + 120);
}
/** 投射物螺旋風尾一點（飛行中逐幀灑落，亮核＋青白風帶）。 */
/** #19 火球尾流：連續熾橘金漸細火焰尾（柔邊shard三層漸細）＋細碎火星，禁空心圓環泡泡。 */
export function flameTrail(fx: Container, x: number, y: number, facing: number, scale = 1) {
  const layers: [number, number, number, number][] = [
    [0xff5a14, 150, 34, 0.5], [0xff8a3c, 112, 24, 0.62], [0xffe9a8, 72, 14, 0.8],
  ];
  for (const [color, len, h, alpha] of layers) {
    const s = softSprite(shardTex(), color, x - facing * len * scale * 0.42, y, len * scale, h * scale, alpha);
    s.scale.x = facing; fx.addChild(s);
    fadeDestroy(s, 240, (t) => { s.alpha = alpha * (1 - t); s.x -= facing * 26 * t; s.height = h * scale * (1 - t * 0.6); });
  }
  for (let i = 0; i < 2; i++) {
    const sp = softSprite(shardTex(), i ? 0xffd76a : 0xff8a3c,
      x - facing * (30 + Math.random() * 70) * scale, y + (Math.random() - 0.5) * 30 * scale, 22, 5, 0.9);
    sp.rotation = (Math.random() - 0.5) * 0.7; fx.addChild(sp);
    const x0 = sp.x, y0 = sp.y;
    fadeDestroy(sp, 300, (t) => { sp.position.set(x0 - facing * 44 * t, y0 - 16 * t); sp.alpha = 0.9 * (1 - t); });
  }
}
export function trailDot(fx: Container, x: number, y: number, color: number, size = 26, alpha = 0.55) {
  const s = softSprite(softDiscTex(), color, x, y, size, size * 0.72, alpha);
  fx.addChild(s);
  fadeDestroy(s, 260, (t) => { s.alpha = alpha * (1 - t); s.width = size * (1 + t * 0.7); });
}
/** #20 古代魔導大法陣紋理：外環刻度/菱形法印＋內環星芒，離屏預繪柔光（tint上色）。 */
export const runeTex = () => canvasTex('rune', 384, 384, (c) => {
  const cx = 192, cy = 192;
  c.strokeStyle = 'rgba(255,255,255,.95)'; c.shadowColor = 'rgba(255,255,255,.9)'; c.shadowBlur = 10;
  c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, 178, 0, Math.PI * 2); c.stroke();
  c.lineWidth = 1.6; c.beginPath(); c.arc(cx, cy, 160, 0, Math.PI * 2); c.stroke();
  for (let i = 0; i < 36; i++) { // 等距咒文刻度（長短交替）
    const a = (i / 36) * Math.PI * 2, r0 = i % 3 === 0 ? 140 : 150;
    c.lineWidth = i % 3 === 0 ? 3.4 : 2;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    c.lineTo(cx + Math.cos(a) * 158, cy + Math.sin(a) * 158); c.stroke();
  }
  c.fillStyle = 'rgba(255,255,255,.95)';
  for (let i = 0; i < 8; i++) { // 菱形法印
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = cx + Math.cos(a) * 169, y = cy + Math.sin(a) * 169;
    c.save(); c.translate(x, y); c.rotate(a);
    c.beginPath(); c.moveTo(0, -9); c.lineTo(5, 0); c.lineTo(0, 9); c.lineTo(-5, 0); c.closePath(); c.fill(); c.restore();
  }
  // 內圈星芒（雙三角）
  c.lineWidth = 2.6;
  for (const rot of [0, Math.PI]) {
    c.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = rot + (i / 3) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * 118, y = cy + Math.sin(a) * 118;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke();
  }
  c.lineWidth = 1.6; c.beginPath(); c.arc(cx, cy, 92, 0, Math.PI * 2); c.stroke();
});
/** #20 法師背後Rune Halo：直徑260~320雙環（外順時針/內逆時針）add光暈＋緩升火星，置身後層。 */
export function runeHalo(fx: Container, x: number, y: number, visual: MagicVisual, ms = 950, diameter = 290) {
  const g = new Container(); g.position.set(x, y); g.blendMode = 'add';
  const outer = softSprite(runeTex(), visual.color, 0, 0, diameter, diameter, 0);
  const inner = softSprite(runeTex(), visual.coreColor, 0, 0, diameter * 0.68, diameter * 0.68, 0);
  const glow = softSprite(softDiscTex(), visual.color, 0, 0, diameter * 1.15, diameter * 1.15, 0);
  g.addChild(glow, outer, inner); fx.addChild(g);
  for (let i = 0; i < 14; i++) { // 12~16顆緩升熾金火星
    const sp = softSprite(softDiscTex(), i % 3 ? visual.coreColor : 0xffffff,
      x + (Math.random() - 0.5) * diameter * 0.8, y + diameter * 0.32, 15, 15, 0.9);
    fx.addChild(sp);
    const x0 = sp.x, y0 = sp.y;
    void tween(ms, (t) => {
      sp.position.set(x0 + Math.sin(t * 5 + i) * 14, y0 - t * diameter * 0.75);
      sp.alpha = 0.9 * Math.sin(Math.min(1, t * 1.15) * Math.PI);
    }).then(() => sp.destroy());
  }
  fadeDestroy(g, ms + 220, (t) => {
    const k = Math.sin(Math.min(1, t * 1.12) * Math.PI);
    outer.alpha = 0.85 * k; inner.alpha = 0.95 * k; glow.alpha = 0.34 * k;
    outer.rotation = t * 0.55; inner.rotation = -t * 0.85; // 外順內逆
    const sc = 0.82 + easeOut(Math.min(1, t * 2.4)) * 0.18;
    g.scale.set(sc);
  });
  return g;
}
/** 法師詠唱：腳下元素法陣＋上捲氣流＋微粒螺旋收束杖尖＋浮空紋章。回傳清理。 */
export function mageChargeFx(fx: Container, x: number, groundY: number,
  staffX: number, staffY: number, visual: MagicVisual, ms = 460): () => void {
  const staffFx = STAFF_ELEMENT_FX[visual.element]; // #22-v3杖尖元素色，非火系刪火焰殘留
  let alive = true; // #25-A5 clearCharge提早銷毀後tween續寫已銷毀Sprite=莉瑟null orig/set根因
  const seal = doubleSeal(fx, x, groundY, 92, staffFx.color, staffFx.coreColor, ms + 260);
  const parts: Sprite[] = [];
  for (let i = 0; i < 17; i++) { // 14~20顆螺旋收束
    const s = softSprite(softDiscTex(), i % 3 ? staffFx.color : staffFx.coreColor, x, groundY - 60, 24, 24, 0.9);
    fx.addChild(s); parts.push(s);
    const a0 = (i / 17) * Math.PI * 2, r0 = 120 + Math.random() * 70;
    void tween(ms, (t) => { if (!alive || (s as any).destroyed) return;
      const a = a0 + t * 4.6, r = r0 * (1 - easeIn(t));
      s.position.set(staffX + Math.cos(a) * r, staffY + Math.sin(a) * r * 0.72);
      s.alpha = 0.9 * (t < 0.88 ? 1 : 1 - (t - 0.88) / 0.12);
      const sc = 24 * (1 - t * 0.5); s.width = sc; s.height = sc;
    }).then(() => s.destroy());
  }
  for (let i = 0; i < 3; i++) { // 周身細微上捲魔力氣流
    const s = softSprite(beamTex(), staffFx.color, x + (i - 1) * 44, groundY - 110, 34, 230, 0.3);
    fx.addChild(s); parts.push(s);
    void tween(ms + 160, (t) => { if (!alive || (s as any).destroyed) return;
      s.alpha = 0.3 * Math.sin(Math.min(1, t * 1.1) * Math.PI);
      s.rotation = Math.sin(t * 7 + i * 2) * 0.16;
      s.y = groundY - 110 - t * 26;
    }).then(() => s.destroy());
  }
  if (visual.element !== 'fire') { // #22-v10 非火系以不透明高飽和元素光球完整覆蓋精靈原圖橘火
    const veil = new Graphics().circle(0, 0, 34).fill({ color: staffFx.color, alpha: 0.97 })
      .circle(0, 0, 22).fill({ color: staffFx.coreColor, alpha: 0.98 });
    veil.position.set(staffX, staffY); veil.blendMode = 'normal'; veil.label = 'staff-element-veil';
    fx.addChild(veil); parts.push(veil as unknown as Sprite);
    const glow = softSprite(softDiscTex(), staffFx.color, staffX, staffY, 118, 118, 0.72);
    fx.addChild(glow); parts.push(glow);
    for (let i = 0; i < 6; i++) { // 紫白電弧（雷）/元素折線弧光（風暗光同構異色）
      const arc = new Graphics();
      const a0 = (i / 6) * Math.PI * 2;
      let px = staffX + Math.cos(a0) * 12, py = staffY + Math.sin(a0) * 12;
      arc.moveTo(px, py);
      for (let j = 1; j <= 4; j++) {
        const r = 12 + j * 13, a = a0 + (j % 2 ? .38 : -.3);
        px = staffX + Math.cos(a) * r; py = staffY + Math.sin(a) * r * .82;
        arc.lineTo(px, py);
      }
      arc.stroke({ width: i % 2 ? 2.4 : 3.6, color: i % 2 ? staffFx.color : staffFx.coreColor, alpha: .95 });
      arc.blendMode = 'add'; fx.addChild(arc); parts.push(arc as unknown as Sprite);
      void tween(ms, (t) => { if (!alive || (arc as any).destroyed) return; arc.alpha = .95 * Math.sin(Math.min(1, t * 1.25) * Math.PI); }).then(() => arc.destroy());
    }
    void tween(ms, (t) => { if (!alive || (veil as any).destroyed) return; const k = Math.min(1, t * 3); veil.alpha = .97 * k; veil.scale.set(.72 + .38 * k); glow.alpha = .72 * Math.sin(Math.min(1, t * 1.2) * Math.PI); }); // 遮罩全程不透明，禁淡出露橘火
  }
  const emblem = softSprite(shardTex(), staffFx.coreColor, staffX, staffY, 74, 74, 0);
  emblem.rotation = Math.PI / 4; fx.addChild(emblem); parts.push(emblem);
  void tween(ms, (t) => { if (!alive || (emblem as any).destroyed) return; // 蓄能峰值杖前立體旋轉小紋章
    const k = Math.max(0, (t - 0.62) / 0.38);
    emblem.alpha = 0.95 * k; emblem.rotation = Math.PI / 4 + k * 2.4;
    const sc = 40 + k * 44; emblem.width = sc; emblem.height = sc;
  }).then(() => emblem.destroy());
  return () => { alive = false; if (!(seal as any).destroyed) seal.destroy(); for (const p of parts) if (!(p as any).destroyed) p.destroy(); };
}
/** 焦黑/元素引爆法陣預兆（命中前120~160ms）。 */
export function telegraphSeal(fx: Container, x: number, groundY: number, rx: number, color: number, ms: number) {
  return doubleSeal(fx, x, groundY, rx, color, 0xffffff, ms + 420);
}
function smokeRise(fx: Container, x: number, groundY: number, ms = 900) {
  for (let i = 0; i < 10; i++) {
    const s = softSprite(softDiscTex(), 0x3a3a42, x + (Math.random() - 0.5) * 90, groundY - 8, 64, 44, 0.34);
    s.blendMode = 'normal'; fx.addChild(s);
    const x0 = s.x, delay = i * 55;
    void (async () => {
      await wait(delay);
      await tween(ms - delay, (t) => {
        s.position.set(x0 + Math.sin(t * 4 + i) * 18, groundY - 8 - t * 150);
        s.alpha = 0.34 * (1 - t);
        s.width = 64 + t * 70; s.height = 44 + t * 46;
      });
      s.destroy();
    })();
  }
}
/**
 * 四元素差異化爆裂。回傳Promise於「命中瞬間」resolve（預兆段先行），
 * 柱體/煙霧在背景續演，呼叫端據此同步hitstop/傷害。
 */
export async function elementBurst(fx: Container, visual: MagicVisual, x: number, groundY: number,
  facing: number, opts?: { telegraphMs?: number }): Promise<void> {
  const big = visual.tier !== 'basic';
  const scale = visual.tier === 'skill' ? 1.32 : visual.tier === 'advanced' ? 1.16 : 1;
  const widthMult = MAGIC_WIDTH_MULT[visual.tier]; // #20 skill炎柱寬2.1x普攻
  if (visual.element === 'fire') {
    telegraphSeal(fx, x, groundY, 84 * widthMult, 0xff3c14, opts?.telegraphMs ?? 120); // skill雙層灼熱引爆大陣
    await wait(opts?.telegraphMs ?? 120);
    // 三層複合旋渦炎柱：白金熾核＋熾橘螺旋火舌＋外焰
    const layers: Array<[number, number, number]> = [
      [0xff5a14, 150, 0.5], [0xff8a3c, 104, 0.62], [0xffe9a8, 52, 0.85],
    ];
    for (const [color, w, alpha] of layers) {
      const beam = softSprite(beamTex(), color, x, groundY - 190 * scale, w * widthMult, 400 * scale, 0);
      fx.addChild(beam);
      fadeDestroy(beam, 620, (t) => {
        beam.alpha = alpha * Math.sin(Math.min(1, t * 1.18) * Math.PI);
        beam.width = w * widthMult * (1 + Math.sin(t * 16) * 0.14 + t * 0.3);
        beam.rotation = Math.sin(t * 11) * 0.05;
      });
    }
    for (let i = 0; i < (big ? 30 : 20); i++) { // 螺旋火舌＋灼熱大火星（skill火雨餘燼）
      const s = softSprite(softDiscTex(), i % 3 ? 0xff8a3c : 0xffd76a, x, groundY, 34, 34, 0.9);
      fx.addChild(s);
      const a0 = (i / 20) * Math.PI * 2;
      fadeDestroy(s, 640, (t) => {
        const a = a0 + t * 7;
        s.position.set(x + Math.cos(a) * 58 * widthMult * (1 - t * 0.4), groundY - t * 360 * scale); // 3圈螺旋火環隨寬展開
        s.alpha = 0.9 * (1 - t);
      });
      if (visual.tier === 'skill' && i % 2 === 0) { // 火雨餘燼自上降
        const e = softSprite(shardTex(), 0xffa03c, x + (Math.random() - 0.5) * 260, groundY - 380, 30, 8, 0.9);
        e.rotation = 1.1; fx.addChild(e);
        const ex = e.x;
        fadeDestroy(e, 700, (t) => {
          e.position.set(ex - t * 60, groundY - 380 + easeIn(t) * 372);
          e.alpha = 0.9 * (1 - t * 0.6);
        });
      }
    }
    expandRing(fx, x, groundY + 2, 0xff6a1f, 96 * widthMult, 24 * scale, 520); // 地裂光暈
    directionalSparks(fx, x, groundY - 150, facing, 0xffa03c, 14);
    smokeRise(fx, x, groundY, visual.tier === 'skill' ? MAGIC_FX.skillSmokeMs : MAGIC_FX.smokeMs); // 焦煙普0.9/必殺0.95s
    return;
  }
  if (visual.element === 'thunder') {
    // 多段鋸齒主雷柱＋2~3分岔支雷（柔光多層描邊，非粗線）
    const bolt = (x0: number, w: number, color: number, alpha: number) => {
      const g = new Graphics();
      let px = x0, py = -40;
      g.moveTo(px, py);
      const segs = 9;
      for (let i = 1; i <= segs; i++) {
        px = x0 + (i === segs ? 0 : (Math.random() - 0.5) * 74 * (1 - i / segs));
        py = -40 + (groundY + 40) * (i / segs);
        g.lineTo(px, py);
      }
      g.stroke({ width: w, color, alpha });
      g.blendMode = 'add'; fx.addChild(g);
      fadeDestroy(g, 380, (t) => { g.alpha = alpha * (t < 0.3 ? 1 : 1 - (t - 0.3) / 0.7); });
    };
    bolt(x, 17 * scale, visual.color, 0.4);
    bolt(x, 8 * scale, 0xd8c8ff, 0.75);
    bolt(x, 3.2, 0xffffff, 1);
    for (let i = 0; i < 3; i++) bolt(x + (i - 1) * 64 * scale, 4.5, visual.color, 0.65);
    starFlare(fx, x, groundY - 140, visual.color, 1.15 * scale, 360);
    expandRing(fx, x, groundY + 2, visual.color, 92 * scale, 23 * scale, 460);
    directionalSparks(fx, x, groundY - 90, facing, 0xd8c8ff, 16); // 地面殘電火花
    directionalSparks(fx, x, groundY - 90, -facing, 0xffffff, 10);
    return;
  }
  if (visual.element === 'dark') {
    // 向內塌縮紫黑虛空漩渦160ms→向外炸裂水晶碎芒＋濃暗霧
    const cy = groundY - 150;
    for (let i = 0; i < 22; i++) {
      const s = softSprite(softDiscTex(), i % 3 ? visual.color : 0x2a1450, x, cy, 44, 44, 0.85);
      fx.addChild(s);
      const a0 = (i / 22) * Math.PI * 2, r0 = 150 * scale;
      void tween(160, (t) => {
        const a = a0 + t * 5.2, r = r0 * (1 - easeIn(t));
        s.position.set(x + Math.cos(a) * r, cy + Math.sin(a) * r * 0.78);
        s.alpha = 0.85;
      }).then(() => s.destroy());
    }
    await wait(opts?.telegraphMs ?? 160);
    starFlare(fx, x, cy, visual.color, 1.2 * scale, 420);
    for (let i = 0; i < 16; i++) { // 暗紫水晶碎芒
      const s = softSprite(shardTex(), i % 3 ? visual.color : visual.coreColor, x, cy, 62, 13, 0.95);
      const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
      s.rotation = ang; fx.addChild(s);
      const dist = 110 + Math.random() * 110;
      fadeDestroy(s, 520, (t) => {
        s.position.set(x + Math.cos(ang) * dist * easeOut(t), cy + Math.sin(ang) * dist * easeOut(t) + t * t * 60);
        s.alpha = 0.95 * (1 - t); s.rotation = ang + t * 2.2;
      });
    }
    for (let i = 0; i < 8; i++) { // 濃暗霧
      const s = softSprite(softDiscTex(), 0x241448, x + (Math.random() - 0.5) * 130, groundY - 60, 130, 84, 0.5);
      s.blendMode = 'normal'; fx.addChild(s);
      fadeDestroy(s, 820, (t) => { s.alpha = 0.5 * (1 - t); s.width = 130 + t * 90; s.y -= 0.5; });
    }
    expandRing(fx, x, groundY + 2, visual.color, 90 * scale, 22 * scale, 520);
    return;
  }
  if (visual.element === 'light') {
    // #22-v2光魔法：鎖定法陣→3道金白審判光矛斜墜（尖銳尾光）→1.7x審判聖柱（純白熾核+淡金外暈）+菱晶碎片
    telegraphSeal(fx, x, groundY, 104 * scale, 0xffe9a8, 150);
    expandRing(fx, x, groundY - 128 * scale, 0xfff6d8, 72 * scale, 72 * scale, 360, 0.9); // 鎖定光環
    starFlare(fx, x, groundY - 128 * scale, 0xffffff, 0.95 * scale, 340); // 十字鎖印
    for (let i = 0; i < LIGHT_FX.spears; i++) {
      const sx = x + (i - 1) * 118 * scale;
      const spear = new Container();
      const tail = softSprite(beamTex(), i === 1 ? 0xffffff : 0xffe9a8, 0, -118 * scale, 22 * scale, 300 * scale, 0.82);
      const core = softSprite(beamTex(), 0xffffff, 0, 0, 34 * scale, 330 * scale, 0.98);
      const tip = new Graphics().poly([0, 92 * scale, -13 * scale, 28 * scale, 0, 48 * scale, 13 * scale, 28 * scale])
        .fill({ color: 0xffffff, alpha: 0.98 });
      spear.addChild(tail, core, tip);
      spear.position.set(sx, -150);
      spear.rotation = (i - 1) * 0.38; // 交錯斜墜
      spear.blendMode = 'add';
      fx.addChild(spear);
      const delay = i * 55;
      void (async () => {
        await wait(delay);
        await tween(175, (t) => {
          spear.position.set(sx + (x - sx) * easeIn(t), -150 + (groundY - 105 + 150) * easeIn(t));
          spear.alpha = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          if (t > 0.25) trailDot(fx, spear.x - (i - 1) * 26, spear.y - 130 * scale, 0xffe9a8, 34, 0.55);
        });
        spear.destroy({ children: true });
      })();
    }
    await wait(245);
    starFlare(fx, x, groundY - 150, 0xffffff, 1.55 * scale, 460); // 十字光印爆閃
    // 柱寬1.7x：150/96/44 → 255/163/75（淡金外暈/白金中層/純白熾核）
    for (const [color, w, alpha] of [[0xffe9a8, 150, 0.52], [0xfff6d8, 96, 0.76], [0xffffff, 44, 0.98]] as Array<[number, number, number]>) {
      const beam = softSprite(beamTex(), color, x, groundY - 215 * scale, w * LIGHT_FX.pillarWidthMult * scale, 470 * scale, 0);
      fx.addChild(beam);
      fadeDestroy(beam, 620, (t) => { beam.alpha = alpha * Math.sin(Math.min(1, t * 1.12) * Math.PI); });
    }
    for (let i = 0; i < LIGHT_FX.crystalShards; i++) { // 菱形光晶碎片飛散
      const s = softSprite(shardTex(), i % 3 ? 0xffe9a8 : 0xffffff, x, groundY - 130, 62, 13, 0.98);
      const ang = (i / LIGHT_FX.crystalShards) * Math.PI * 2 + (i % 2) * 0.16;
      s.rotation = ang; fx.addChild(s);
      const dist = 120 + Math.random() * 150;
      fadeDestroy(s, 600, (t) => {
        s.position.set(x + Math.cos(ang) * dist * easeOut(t), groundY - 130 + Math.sin(ang) * dist * 0.72 * easeOut(t) + t * t * 82);
        s.alpha = 0.98 * (1 - t); s.rotation = ang + t * 3.1;
      });
    }
    expandRing(fx, x, groundY + 2, 0xffe9a8, 118 * scale, 30 * scale, 560);
    directionalSparks(fx, x, groundY - 120, facing, 0xffffff, 18);
    return;
  }
  // wind：青白雙螺旋風刃龍捲＋風切弧＋飄葉
  for (let band = 0; band < 2; band++) {
    for (let i = 0; i < 18; i++) {
      const s = softSprite(shardTex(), band ? 0xffffff : visual.color, x, groundY, 58, 11, 0);
      fx.addChild(s);
      const delay = i * 20;
      void (async () => {
        await wait(delay);
        await tween(620, (t) => {
          const a = band * Math.PI + t * Math.PI * 5 + i * 0.35;
          const r = (26 + t * 66) * scale;
          s.position.set(x + Math.cos(a) * r, groundY - t * 330 * scale);
          s.rotation = a + Math.PI / 2;
          s.alpha = 0.9 * Math.sin(Math.min(1, t * 1.15) * Math.PI);
        });
        s.destroy();
      })();
    }
  }
  for (let i = 0; i < 10; i++) { // 飄葉
    const leaf = softSprite(featherTex(), 0x9fe8a8, x, groundY - 120, 15, 30, 0.9);
    fx.addChild(leaf);
    const ang = Math.random() * Math.PI * 2, dist = 90 + Math.random() * 130;
    fadeDestroy(leaf, 720, (t) => {
      leaf.position.set(x + Math.cos(ang) * dist * easeOut(t), groundY - 120 + Math.sin(ang) * dist * 0.6 * easeOut(t) + t * t * 90);
      leaf.rotation = t * 6 + i; leaf.alpha = 0.9 * (1 - t);
    });
  }
  expandRing(fx, x, groundY + 2, visual.color, 88 * scale, 22 * scale, 500);
  directionalSparks(fx, x, groundY - 150, facing, visual.color, 10);
}
