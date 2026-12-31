// L1 實圖像素量測 CI 腳本（Q8 定案 / W4-04）：
// 解碼 public/assets/map/*.webp 與 public/assets/sprites/*/t1/idle.webp 非透明邊界（alpha > 10），
// 驗證 3.5 頭身／小型魔物 64–72px 紅線與 Ch.06 2W 戰鬥背景無殘留聯絡表紅線。
import { readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(process.cwd());
const MAP_DIR = join(ROOT, 'public/assets/map');
const SPRITES_DIR = join(ROOT, 'public/assets/sprites');
const CH06_BG = join(ROOT, 'public/assets/bg/bg_ch06_battle_prison.webp');
const CH07_BG = join(ROOT, 'public/assets/bg/bg_ch07_battle_plains.webp');

const SMALL_MONSTER_IDS = new Set(['jail_spider']);
const CH06_HUMANOID_IDS = ['kenta', 'noah', 'aurelia', 'reina', 'dominic', 'imperial_cleric'];
const CH07_CHAR_IDS = ['ayaka', 'valhart', 'imperial_cavalier'];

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

const errors = [];
let mapChecked = 0;
let idleChecked = 0;

if (existsSync(MAP_DIR)) {
  const mapFiles = readdirSync(MAP_DIR).filter((f) => f.endsWith('.webp')).sort();
  for (const file of mapFiles) {
    const id = file.replace(/\.webp$/, '');
    const m = await measureOpaque(join(MAP_DIR, file));
    mapChecked++;
    if (m.opaqueH <= 0) {
      errors.push(`map/${file}: empty opaque bounds (${m.width}x${m.height})`);
      continue;
    }
    if (SMALL_MONSTER_IDS.has(id) && (m.opaqueH < 64 || m.opaqueH > 72)) {
      errors.push(`map/${file}: small monster opaqueH=${m.opaqueH}px outside [64, 72]`);
    }
    if (CH06_HUMANOID_IDS.includes(id)) {
      if (m.opaqueH < 70 || m.opaqueH > 240) {
        errors.push(`map/${file}: Ch.06 humanoid opaqueH=${m.opaqueH}px outside [70, 240]`);
      }
      if (m.width > 256 || m.height > 240) {
        errors.push(`map/${file}: canvas ${m.width}x${m.height} exceeds 256x240`);
      }
    }
    if (CH07_CHAR_IDS.includes(id)) {
      if (m.opaqueH < 70 || m.opaqueH > 240) {
        errors.push(`map/${file}: Ch.07 char opaqueH=${m.opaqueH}px outside [70, 240]`);
      }
      if (m.width > 256 || m.height > 240) {
        errors.push(`map/${file}: canvas ${m.width}x${m.height} exceeds 256x240`);
      }
    }
  }
}

if (existsSync(SPRITES_DIR)) {
  const chars = readdirSync(SPRITES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  for (const charId of chars) {
    const idlePath = join(SPRITES_DIR, charId, 't1', 'idle.webp');
    if (!existsSync(idlePath)) continue;
    const m = await measureOpaque(idlePath);
    idleChecked++;
    if (m.opaqueH <= 0) {
      errors.push(`sprites/${charId}/t1/idle.webp: empty opaque bounds`);
    }
  }
}

for (const [label, bgPath] of [['bg_ch06_battle_prison.webp', CH06_BG], ['bg_ch07_battle_plains.webp', CH07_BG]]) {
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

console.log(`[check:sprites] checked map=${mapChecked} idle=${idleChecked} errors=${errors.length}`);
if (errors.length > 0) {
  for (const e of errors) console.error(`  FAIL: ${e}`);
  process.exit(1);
}
console.log('[check:sprites] PASS');
