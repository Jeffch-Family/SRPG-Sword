// Reusable QA overview contact-sheet compositor (Ch.08–14+).
// Usage: node scripts/compose-qa-overview.mjs --chapter chapter08 --config scripts/qa-configs/chapter08.json --qa-dir /tmp/srpg-qa/chapter08 --out /tmp/srpg-qa/chapter08/ch08_qa_overview.png
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--') && i + 1 < argv.length) {
      out[a.slice(2)] = argv[++i];
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const chapterId = args.chapter ?? 'chapter08';
const cfgPath = resolve(args.config ?? `scripts/qa-configs/${chapterId}.json`);
const qaDir = resolve(args['qa-dir'] ?? `/tmp/srpg-qa/${chapterId}`);
const outFile = resolve(args.out ?? join(qaDir, `${chapterId.replace(/^chapter/, 'ch')}_qa_overview.png`));

const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
const telemetryPath = join(qaDir, 'telemetry.json');
const telemetry = existsSync(telemetryPath)
  ? JSON.parse(readFileSync(telemetryPath, 'utf8'))
  : { console_errors: [], page_errors: [], http_errors: [], audio_errors: [], broken_imgs: [], bgm_history: [], battle_perf: [], brightness_samples: [], checks: {} };

const TILE_W = 640;
const TILE_H = 360;
const COLS = 3;
const tiles = cfg.tiles ?? [];
const ROWS = Math.max(1, Math.ceil(tiles.length / COLS));
const GAP = 16;
const PAD = 24;
const HEADER_H = 78;
const FOOTER_H = 140;
const LABEL_H = 28;

const CANVAS_W = PAD * 2 + COLS * TILE_W + (COLS - 1) * GAP;
const CANVAS_H = HEADER_H + PAD + ROWS * (TILE_H + LABEL_H) + (ROWS - 1) * GAP + PAD + FOOTER_H;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const perfStr = (telemetry.battle_perf || [])
  .map((b) => `${b.label}: gate=${b.perf?.gateMs}ms first=${b.perf?.firstFrameMs}ms cached=${b.perf?.gateCached}`)
  .join('  |  ');
const brightStr = (telemetry.brightness_samples || [])
  .map((b) => `${b.label}: min=${b.minAvg} max=${b.maxAvg}`)
  .join('  |  ');
const ch = telemetry.checks || {};
const sr = ch.suspend_reload || {};
const bgmSeq = (telemetry.bgm_history || []).map((b) => `${b.stage}:${b.datasetTrack || b.datasetBgm}`).join(' → ');
const bgmLine1 = bgmSeq.length > 130 ? bgmSeq.slice(0, bgmSeq.lastIndexOf(' → ', 130) > 0 ? bgmSeq.lastIndexOf(' → ', 130) : 130) : bgmSeq;
const bgmLine2 = bgmSeq.length > bgmLine1.length ? bgmSeq.slice(bgmLine1.length).replace(/^\s*→\s*/, '→ ') : '';

const headerSvg = Buffer.from(
  `<svg width="${CANVAS_W}" height="${HEADER_H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="100%" height="100%" fill="#0f172a"/>
    <text x="${PAD}" y="34" font-family="Noto Sans CJK TC, sans-serif" font-size="24" font-weight="700" fill="#f8fafc">《異界流放戰記》${esc(cfg.title ?? chapterId)} — L2 實機 QA 總覽（送總監 L3 終審）</text>
    <text x="${PAD}" y="60" font-family="Noto Sans CJK TC, sans-serif" font-size="14" fill="#cbd5e1">Build: production dist/ (?qa=1) | scripts/qa-playtest.py + compose-qa-overview.mjs</text>
  </svg>`
);

const footerSvg = Buffer.from(
  `<svg width="${CANVAS_W}" height="${FOOTER_H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="100%" height="100%" fill="#0f172a"/>
    <line x1="${PAD}" y1="2" x2="${CANVAS_W - PAD}" y2="2" stroke="#334155" stroke-width="2"/>
    <text x="${PAD}" y="26" font-family="Noto Sans CJK TC, monospace" font-size="14" font-weight="700" fill="#4ade80">Errors: console=${(telemetry.console_errors || []).length}  page=${(telemetry.page_errors || []).length}  HTTP>=400=${(telemetry.http_errors || []).length}  audio=${(telemetry.audio_errors || []).length}  brokenImgs=${(telemetry.broken_imgs || []).length}  |  audioRes=${(telemetry.audio_resources || []).length}</text>
    <text x="${PAD}" y="50" font-family="Noto Sans CJK TC, monospace" font-size="13" fill="#e2e8f0">Checks: shop=${ch.shop_ok ?? ch.shop_has_silver_naginata}  forge=${ch.forge_ok ?? ch.forge_has_silver_naginata}  detail=${ch.detail_ok ?? ch.gaius_detail_ok}  talk=${ch.talk_ok ?? ch.FLAG_RIVAL1_CH08_TALK}  reinforce=${ch.reinforce_ok ?? ch.t3_has_roland}  bowSFX:${ch.bow_has_arrowHit}/${ch.bow_has_clash}  animOff=${ch.battle_melee_off?.ok}  suspend=${sr.resumed_chapter}/staleBridge=${sr.stale_bridge}</text>
    <text x="${PAD}" y="74" font-family="Noto Sans CJK TC, monospace" font-size="13" fill="#cbd5e1">Perf: ${esc(perfStr)}  |  Brightness: ${esc(brightStr)}</text>
    <text x="${PAD}" y="98" font-family="Noto Sans CJK TC, monospace" font-size="12" fill="#94a3b8">BGM: ${esc(bgmLine1)}</text>
    ${bgmLine2 ? `<text x="${PAD}" y="118" font-family="Noto Sans CJK TC, monospace" font-size="12" fill="#94a3b8">${esc(bgmLine2)}</text>` : ''}
  </svg>`
);

const composites = [
  { input: headerSvg, left: 0, top: 0 },
  { input: footerSvg, left: 0, top: CANVAS_H - FOOTER_H },
];

for (let i = 0; i < tiles.length; i++) {
  const row = Math.floor(i / COLS);
  const col = i % COLS;
  const x = PAD + col * (TILE_W + GAP);
  const y = HEADER_H + PAD + row * (TILE_H + LABEL_H + GAP);

  const labelSvg = Buffer.from(
    `<svg width="${TILE_W}" height="${LABEL_H}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" rx="4" fill="#1e293b"/>
      <text x="10" y="19" font-family="Noto Sans CJK TC, sans-serif" font-size="13" font-weight="700" fill="#fde047">${esc(tiles[i].title)}</text>
    </svg>`
  );
  composites.push({ input: labelSvg, left: x, top: y });

  const tilePath = join(qaDir, tiles[i].file);
  const imgBuf = existsSync(tilePath)
    ? await sharp(tilePath)
        .resize(TILE_W, TILE_H, { fit: 'contain', background: { r: 15, g: 23, b: 42, alpha: 1 } })
        .png()
        .toBuffer()
    : await sharp(
        Buffer.from(
          `<svg width="${TILE_W}" height="${TILE_H}" xmlns="http://www.w3.org/2000/svg">
            <rect width="100%" height="100%" fill="#111827"/>
            <text x="50%" y="50%" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#64748b">MISSING: ${esc(tiles[i].file)}</text>
          </svg>`
        )
      )
        .png()
        .toBuffer();
  composites.push({ input: imgBuf, left: x, top: y + LABEL_H });
}

await sharp({
  create: { width: CANVAS_W, height: CANVAS_H, channels: 4, background: { r: 11, g: 17, b: 32, alpha: 1 } },
})
  .composite(composites)
  .png()
  .toFile(outFile);

console.log(`Wrote ${outFile} (${CANVAS_W}x${CANVAS_H})`);
