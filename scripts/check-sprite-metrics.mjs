// L1 實圖像素量測 CI 腳本（Q8 定案 / W4-04 / 2027-01-02 B 版升級）：
// 解碼 public/assets/map/*.webp 與 public/assets/sprites/*/t1/idle.webp 非透明邊界（alpha > 10），
// 驗證 2.5–3 頭身微 Q 日系戰棋比例（畫布上限 190×240／256×240、基線 y=240）、小型魔物 64–72px 紅線，
// 以及 Ch.06/Ch.07 2W 戰鬥背景無殘留聯絡表紅線。
import { readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(process.cwd());
const MAP_DIR = join(ROOT, 'public/assets/map');
const FACE_DIR = join(ROOT, 'public/assets/face');
const SPRITES_DIR = join(ROOT, 'public/assets/sprites');
const CH06_BG = join(ROOT, 'public/assets/bg/bg_ch06_battle_prison.webp');
const CH07_BG = join(ROOT, 'public/assets/bg/bg_ch07_battle_plains.webp');
const CH08_BG = join(ROOT, 'public/assets/bg/bg_ch08_battle_plains.webp');

const SMALL_MONSTER_IDS = new Set(['jail_spider']);
const CH06_HUMANOID_IDS = ['kenta', 'noah', 'aurelia', 'reina', 'dominic', 'imperial_cleric'];
const CH07_CHAR_IDS = ['ayaka', 'valhart', 'imperial_cavalier'];
const CH08_CHAR_IDS = ['roland', 'tsubasa', 'gaius', 'homura', 'imperial_pegasus'];

async function measureOpaque(filePath) {
  const { data, info } = await sharp(filePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let minX = info.width;
  let minY = info.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const a = data[(y * info.width + x) * 4 + 3];
      if (a > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const opaqueW = maxX >= minX ? maxX - minX + 1 : 0;
  const opaqueH = maxY >= minY ? maxY - minY + 1 : 0;
  return { width: info.width, height: info.height, opaqueW, opaqueH, minX, minY, maxX, maxY, data };
}

const PORTRAITS_DIR = join(ROOT, 'public/assets/portraits');
const UPGRADE_TIERS = ['t3', 't5'];
const errors = [];
const faceWarnings = [];
let mapChecked = 0;
let faceChecked = 0;
let portraitVariantsChecked = 0;
let idleChecked = 0;

if (existsSync(MAP_DIR)) {
  const mapEntries = [
    ...readdirSync(MAP_DIR).filter((f) => f.endsWith('.webp')).sort().map((f) => ({ rel: f, full: join(MAP_DIR, f), tier: 't1' })),
    ...UPGRADE_TIERS.flatMap((tier) => {
      const dir = join(MAP_DIR, tier);
      if (!existsSync(dir)) return [];
      return readdirSync(dir).filter((f) => f.endsWith('.webp')).sort().map((f) => ({ rel: `${tier}/${f}`, full: join(dir, f), tier }));
    }),
  ];
  for (const { rel, full, tier } of mapEntries) {
    const id = rel.replace(/^(?:t3|t5)\//, '').replace(/\.webp$/, '');
    const m = await measureOpaque(full);
    mapChecked++;
    if (m.opaqueH <= 0) {
      errors.push(`map/${rel}: empty opaque bounds (${m.width}x${m.height})`);
      continue;
    }
    if (m.width > 256 || m.height > 240) {
      errors.push(`map/${rel}: canvas ${m.width}x${m.height} exceeds 256x240`);
    }
    if (m.width === 256 && (m.minX === 0 || m.maxX === m.width - 1)) {
      console.warn(`[check:sprites] warn: map/${rel} (256w) touches canvas edge (minX=${m.minX}, maxX=${m.maxX}) — verify mounted side margin on B-refresh`);
    }
    if (tier === 't1' && SMALL_MONSTER_IDS.has(id) && (m.opaqueH < 64 || m.opaqueH > 72)) {
      errors.push(`map/${rel}: small monster opaqueH=${m.opaqueH}px outside [64, 72]`);
    }
    if (tier === 't1' && CH06_HUMANOID_IDS.includes(id) && (m.opaqueH < 70 || m.opaqueH > 240)) {
      errors.push(`map/${rel}: Ch.06 humanoid opaqueH=${m.opaqueH}px outside [70, 240]`);
    }
    if (tier === 't1' && CH07_CHAR_IDS.includes(id) && (m.opaqueH < 70 || m.opaqueH > 240)) {
      errors.push(`map/${rel}: Ch.07 char opaqueH=${m.opaqueH}px outside [70, 240]`);
    }
    if (tier === 't1' && CH08_CHAR_IDS.includes(id) && (m.opaqueH < 70 || m.opaqueH > 240)) {
      errors.push(`map/${rel}: Ch.08 char opaqueH=${m.opaqueH}px outside [70, 240]`);
    }
  }
}

if (existsSync(FACE_DIR)) {
  const faceEntries = [
    ...readdirSync(FACE_DIR).filter((f) => f.endsWith('.webp')).sort().map((f) => ({ rel: f, full: join(FACE_DIR, f) })),
    ...UPGRADE_TIERS.flatMap((tier) => {
      const dir = join(FACE_DIR, tier);
      if (!existsSync(dir)) return [];
      return readdirSync(dir).filter((f) => f.endsWith('.webp')).sort().map((f) => ({ rel: `${tier}/${f}`, full: join(dir, f) }));
    }),
  ];
  for (const { rel, full } of faceEntries) {
    const m = await measureOpaque(full);
    faceChecked++;
    if (m.opaqueH <= 0) {
      errors.push(`face/${rel}: empty opaque bounds (${m.width}x${m.height})`);
      continue;
    }
    if (m.width !== 256 || m.height !== 256) {
      errors.push(`face/${rel}: expected 256x256, got ${m.width}x${m.height}`);
      continue;
    }
    if (m.maxY < 252) {
      errors.push(`face/${rel}: bottom edge not flush to y=256 (maxY=${m.maxY})`);
    }
    const headLimit = Math.floor(m.height * 0.65);
    let sumX = 0;
    let cnt = 0;
    for (let y = 0; y < headLimit; y++) {
      for (let x = 0; x < m.width; x++) {
        if (m.data[(y * m.width + x) * 4 + 3] > 10) {
          sumX += x;
          cnt++;
        }
      }
    }
    const headCx = cnt > 0 ? sumX / cnt : 128;
    const leftGap = m.minX;
    const rightGap = m.width - 1 - m.maxX;
    if (Math.abs(headCx - 128) > 24 || Math.abs(leftGap - rightGap) > 36) {
      faceWarnings.push(`${rel}(cx=${headCx.toFixed(1)},L=${leftGap},R=${rightGap})`);
    }
  }
}

for (const tier of UPGRADE_TIERS) {
  const pDir = join(PORTRAITS_DIR, tier);
  if (!existsSync(pDir)) continue;
  for (const file of readdirSync(pDir).filter((f) => f.endsWith('.webp')).sort()) {
    const m = await measureOpaque(join(pDir, file));
    portraitVariantsChecked++;
    if (m.opaqueH <= 0) {
      errors.push(`portraits/${tier}/${file}: empty opaque bounds (${m.width}x${m.height})`);
    }
  }
}

if (existsSync(SPRITES_DIR)) {
  const chars = readdirSync(SPRITES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  for (const charId of chars) {
    for (const tier of ['t1', ...UPGRADE_TIERS]) {
      const idlePath = join(SPRITES_DIR, charId, tier, 'idle.webp');
      if (!existsSync(idlePath)) continue;
      const m = await measureOpaque(idlePath);
      idleChecked++;
      if (m.opaqueH <= 0) {
        errors.push(`sprites/${charId}/${tier}/idle.webp: empty opaque bounds`);
      }
    }
  }
}

for (const [label, bgPath] of [['bg_ch06_battle_prison.webp', CH06_BG], ['bg_ch07_battle_plains.webp', CH07_BG], ['bg_ch08_battle_plains.webp', CH08_BG]]) {
  if (!existsSync(bgPath)) continue;
  const bg = await sharp(bgPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (bg.info.width !== 2560 || bg.info.height !== 720) {
    errors.push(`${label}: expected 2560x720, got ${bg.info.width}x${bg.info.height}`);
  }
  let redAtY562 = 0;
  if (bg.info.height > 562) {
    for (let x = 0; x < bg.info.width; x++) {
      const i = (562 * bg.info.width + x) * 4;
      const r = bg.data[i];
      const g = bg.data[i + 1];
      const b = bg.data[i + 2];
      if (r > 180 && g < 70 && b < 70) redAtY562++;
    }
  }
  if (redAtY562 > 0) {
    errors.push(`${label}: found ${redAtY562} saturated red pixels on y=562`);
  }
}

if (faceWarnings.length > 0) {
  console.warn(`[check:sprites] warn: face centering candidates (${faceWarnings.length}): ${faceWarnings.join(', ')}`);
}
console.log(`[check:sprites] checked map=${mapChecked} face=${faceChecked} idle=${idleChecked} variants=${portraitVariantsChecked} errors=${errors.length} faceWarnings=${faceWarnings.length}`);
if (errors.length > 0) {
  for (const e of errors) console.error(`  FAIL: ${e}`);
  process.exit(1);
}
console.log('[check:sprites] PASS');
