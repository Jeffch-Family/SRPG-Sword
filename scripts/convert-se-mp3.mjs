// Q7 iOS 跨平台音訊轉檔腳本：將 src/assets/audioSe.ts 內全部 43 個 Ogg Vorbis 音效
// 批次轉為 MP3 (128kbps, 44.1kHz) 並輸出至 public/assets/audio/se_*.mp3（4A 外部資產）。
// 執行方式：node scripts/convert-se-mp3.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const seSrc = readFileSync(join(root, 'src/assets/audioSe.ts'), 'utf8');
const outDir = join(root, 'public/assets/audio');
mkdirSync(outDir, { recursive: true });

const entries = [...seSrc.matchAll(/"(se_[a-z0-9_]+\.ogg)":\s*"(data:audio\/ogg;base64,[^"]+)"/g)];
if (entries.length !== 43) {
  throw new Error(`Expected 43 SE entries in src/assets/audioSe.ts, found ${entries.length}`);
}

const tmp = mkdtempSync(join(tmpdir(), 'srpg-se-mp3-'));
let totalBytes = 0;
try {
  for (const [, oggName, dataUrl] of entries) {
    const mp3Name = oggName.replace(/\.ogg$/i, '.mp3');
    const inPath = join(tmp, oggName);
    const outPath = join(outDir, mp3Name);
    writeFileSync(inPath, Buffer.from(dataUrl.split(',')[1], 'base64'));
    execFileSync('ffmpeg', [
      '-y', '-v', 'error',
      '-i', inPath,
      '-vn',
      '-c:a', 'libmp3lame',
      '-b:a', '128k',
      '-ar', '44100',
      outPath,
    ], { stdio: 'inherit' });
    if (!existsSync(outPath) || statSync(outPath).size < 500) {
      throw new Error(`Transcode produced invalid file: ${outPath}`);
    }
    totalBytes += statSync(outPath).size;
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log(`[convert-se-mp3] converted=${entries.length} totalBytes=${totalBytes} (${(totalBytes / 1024).toFixed(1)} KB) -> public/assets/audio/se_*.mp3`);
