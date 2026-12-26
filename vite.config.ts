import { defineConfig, type Plugin } from 'vite';
// @ts-expect-error 無 @types/node（build 期 Node 執行）
import { execFileSync } from 'node:child_process';
declare const process: { execPath: string };

// #26-B 素材外部化：build/dev 前由 base64 文字源解碼產生外部音檔/精靈，
// runtime 只讀外部 URL，主 JS 不再內嵌 base64（13.15MB -> 約1.9MB）。
// closeBundle 再寫一份進 dist，確保部署產物含外部檔（public 複製時序無關）。
function extractAssetsPlugin(): Plugin {
  let command = 'serve';
  const run = (out: string) => execFileSync(process.execPath, ['scripts/extract-assets.mjs', out], { stdio: 'inherit' });
  return {
    name: 'srpg-extract-assets',
    configResolved(cfg) { command = cfg.command; },
    buildStart() { run('public'); },
    closeBundle() { if (command === 'build') run('dist'); },
  };
}

// #23-A 資產瘦身：立繪走標準 import 外置為 .webp 資產，禁止大型資產 inline 進主 JS。
export default defineConfig({
  base: './',
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  build: { assetsInlineLimit: 4096 },
  plugins: [extractAssetsPlugin()],
});
