// #26-B 素材外部化：base64 文字源（src/assets/audio*.ts / anim.ts / heroAnim.ts / sprites.ts）
// 僅作 build 素材源，runtime 禁止 import（不進 JS bundle）。
// snapshot push 只能推 UTF-8 文字、二進位無法上傳 repo，故 build 時在此解碼產生外部檔：
//   <out>/assets/audio/{file}、<out>/assets/sprites/{charId}/t1/{frame}.webp、<out>/assets/map/{charId}.webp
// vite.config.ts plugin 於 buildStart 寫 public/（dev 用）、closeBundle 寫 dist/（部署用）。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const decode = (dataUrl) => Buffer.from(dataUrl.split(',')[1], 'base64');

/** 解析 `"key": "data:..."` 平面表（音檔 / 地圖小人）。 */
function flatTable(src) {
  const out = {};
  for (const m of src.matchAll(/"([a-z0-9_.]+)":\s*"(data:[^"]+)"/g)) out[m[1]] = m[2];
  return out;
}
/** 解析 `"char": { "frame": "data:...", ... }` 巢狀表（戰鬥幀）。 */
function nestedTable(src) {
  const out = {};
  for (const m of src.matchAll(/"([a-z_]+)":\s*\{([^{}]*)\}/g)) {
    const frames = flatTable(m[2]);
    if (Object.keys(frames).length) out[m[1]] = frames;
  }
  return out;
}

export function collectAssets() {
  const audio = {};
  for (const f of ['audio.ts', 'audio2.ts', 'audio3.ts', 'audio4.ts', 'audioSe.ts'])
    Object.assign(audio, flatTable(read(`src/assets/${f}`)));
  const anim = nestedTable(read('src/assets/anim.ts'));
  const heroSrc = read('src/assets/heroAnim.ts');
  const heroAnim = nestedTable(heroSrc.slice(0, heroSrc.indexOf('HERO_MAP_SPRITES')));
  for (const [id, frames] of Object.entries(heroAnim)) anim[id] = frames; // 英雄幀覆蓋（含莉瑟）
  // 巴頓額外幀：strike_low 為 windup 別名、run3/run4 獨立賦值
  for (const m of heroSrc.matchAll(/HERO_ANIM\.(\w+)\.(\w+)\s*=\s*"(data:[^"]+)"/g))
    (anim[m[1]] ??= {})[m[2]] = m[3];
  if (anim.barton?.windup && !anim.barton.strike_low) anim.barton.strike_low = anim.barton.windup;
  const map = flatTable(read('src/assets/sprites.ts'));
  const bg = flatTable(read('src/assets/bgBridge.ts')); // #26-A3 木橋全景
  const face = flatTable(read('src/assets/faceCropData.ts')); // #26-A7 臉裁切圖
  const ch02 = read('src/assets/ch02Art.ts'); const sec=(n)=>{const i=ch02.indexOf(n); const j=ch02.indexOf('export const',i+1); return ch02.slice(i,j<0?undefined:j);};
  Object.assign(anim, nestedTable(sec('CH02_ANIM'))); Object.assign(map, flatTable(sec('CH02_MAP')));
  Object.assign(face, flatTable(sec('CH02_FACE'))); Object.assign(bg, flatTable(sec('CH02_BG')));
  const portrait = flatTable(sec('CH02_PORTRAIT'));
  Object.assign(map, flatTable(heroSrc.slice(heroSrc.indexOf('HERO_MAP_SPRITES'))));
  return { audio, anim, map, bg, face, portrait };
}

export function extractAssets(outDir) {
  const { audio, anim, map, bg, face, portrait } = collectAssets();
  let written = 0;
  const put = (rel, dataUrl) => {
    const p = join(root, outDir, rel);
    mkdirSync(dirname(p), { recursive: true });
    const buf = decode(dataUrl);
    if (!existsSync(p) || !readFileSync(p).equals(buf)) { writeFileSync(p, buf); written++; }
  };
  const putRaw = (rel, buf) => {
    const p = join(root, outDir, rel);
    mkdirSync(dirname(p), { recursive: true });
    if (!existsSync(p) || !readFileSync(p).equals(buf)) { writeFileSync(p, buf); written++; }
  };
  for (const [file, url] of Object.entries(audio)) put(`assets/audio/${file}`, url);
  const PUBLIC_SPRITE_OVERRIDES = new Set(['mio']); // 4A 外部獨立重繪戰鬥幀優先，禁被舊 heroAnim base64 覆蓋
  const manifest = {};
  for (const [charId, frames] of Object.entries(anim)) {
    manifest[charId] = Object.keys(frames).sort();
    for (const [frame, url] of Object.entries(frames)) {
      if (PUBLIC_SPRITE_OVERRIDES.has(charId) && existsSync(join(root, 'public/assets/sprites', charId, 't1', `${frame}.webp`))) continue;
      put(`assets/sprites/${charId}/t1/${frame}.webp`, url);
    }
  }
  const PUBLIC_MAP_OVERRIDES = new Set(['mio', 'kai', 'barton', 'ren', 'tsukasa', 'boss_garem', 'nia', 'sister_mio', 'soldier', 'enemy_archer', 'enemy_mage', 'brigand', 'lise', 'silas']); // 4A / B 版翻新 Batch 1, 3, 4 & 5B 外部 WebP 優先，禁被舊 base64 / .png 覆蓋
  for (const [charId, url] of Object.entries(map)) {
    const pubMapPath = join(root, 'public/assets/map', `${charId}.webp`);
    if (PUBLIC_MAP_OVERRIDES.has(charId) && existsSync(pubMapPath)) {
      if (outDir !== 'public') putRaw(`assets/map/${charId}.webp`, readFileSync(pubMapPath));
      continue;
    }
    put(`assets/map/${charId}.webp`, url);
  }
  // 澪（mio）戰鬥 8 幀與地圖小人位於 src/assets/sprites/mio/*.png，補齊同步輸出至外部目錄（同時輸出 .png 與 .webp 供相容路徑載入）
  const mioFrames = [
    ['idle', 'mio_frame_0_idle.png'],
    ['run1', 'mio_frame_1_run1.png'],
    ['run2', 'mio_frame_2_run2.png'],
    ['windup', 'mio_frame_3_windup.png'],
    ['strike', 'mio_frame_4_strike.png'],
    ['recovery', 'mio_frame_5_recovery.png'],
    ['hurt', 'mio_frame_6_hurt.png'],
    ['dodge', 'mio_frame_7_dodge.png'],
  ];
  const mioManifest = [];
  for (const [frame, file] of mioFrames) {
    const pubWebp = join(root, 'public/assets/sprites/mio/t1', `${frame}.webp`);
    const srcPath = join(root, 'src/assets/sprites/mio', file);
    if (existsSync(pubWebp)) {
      if (outDir !== 'public') putRaw(`assets/sprites/mio/t1/${frame}.webp`, readFileSync(pubWebp));
      if (existsSync(srcPath)) putRaw(`assets/sprites/mio/t1/${frame}.png`, readFileSync(srcPath));
      mioManifest.push(frame);
      continue;
    }
    if (!existsSync(srcPath)) continue;
    const buf = readFileSync(srcPath);
    putRaw(`assets/sprites/mio/t1/${frame}.png`, buf);
    putRaw(`assets/sprites/mio/t1/${frame}.webp`, buf);
    mioManifest.push(frame);
  }
  if (mioManifest.length) manifest.mio = mioManifest.sort();
  const mioPublicWebp = join(root, 'public/assets/map/mio.webp');
  const mioMapSrc = join(root, 'src/assets/sprites/mio/mio_map_sprite.png');
  if (existsSync(mioPublicWebp)) {
    if (outDir !== 'public') putRaw('assets/map/mio.webp', readFileSync(mioPublicWebp));
  } else if (existsSync(mioMapSrc)) {
    const buf = readFileSync(mioMapSrc);
    putRaw('assets/map/mio.png', buf);
    putRaw('assets/map/mio.webp', buf);
  }
  for (const [file, url] of Object.entries(bg)) put(`assets/bg/${file}`, url); // #26-A3
  const PUBLIC_FACE_OVERRIDES = new Set(['kai', 'mio', 'shiori', 'barton', 'ren', 'tsukasa', 'boss_garem', 'nia', 'sister_mio', 'soldier', 'enemy_archer', 'enemy_mage', 'brigand', 'lise', 'silas']); // B 版翻新 Batch 1, 3, 4 & 5B 外部頭像優先
  for (const [charId, url] of Object.entries(face)) {
    const pubFacePath = join(root, 'public/assets/face', `${charId}.webp`);
    if (PUBLIC_FACE_OVERRIDES.has(charId) && existsSync(pubFacePath)) {
      if (outDir !== 'public') putRaw(`assets/face/${charId}.webp`, readFileSync(pubFacePath));
      continue;
    }
    put(`assets/face/${charId}.webp`, url); // #26-A7
  }
  const PUBLIC_PORTRAIT_OVERRIDES = new Set(['kai', 'mio', 'shiori', 'barton', 'ren', 'tsukasa', 'boss_garem', 'nia', 'sister_mio', 'soldier', 'enemy_archer', 'enemy_mage', 'brigand', 'lise', 'silas']); // B 版翻新 Batch 1, 3, 4 & 5B 外部立繪優先
  for (const [charId, url] of Object.entries(portrait)) {
    const pubPortraitPath = join(root, 'public/assets/portraits', `${charId}.webp`);
    if (PUBLIC_PORTRAIT_OVERRIDES.has(charId) && existsSync(pubPortraitPath)) {
      if (outDir !== 'public') putRaw(`assets/portraits/${charId}.webp`, readFileSync(pubPortraitPath));
      continue;
    }
    put(`assets/portraits/${charId}.webp`, url); // Track B
  }
  const manifestPath = join(root, outDir, 'assets/sprites/manifest.json');
  mkdirSync(dirname(manifestPath), { recursive: true });
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 1) + '\n');
  return { audio: Object.keys(audio).length, animChars: Object.keys(anim).length,
    animFrames: Object.values(anim).reduce((n, f) => n + Object.keys(f).length, 0),
    map: Object.keys(map).length, written };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] ?? 'public';
  const r = extractAssets(out);
  console.log(`[extract-assets] -> ${out}: audio=${r.audio} anim=${r.animChars}chars/${r.animFrames}frames map=${r.map} written=${r.written}`);
}
