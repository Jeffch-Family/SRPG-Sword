import { defineConfig } from 'vite';
// #23-A 資產瘦身：立繪走標準 import 外置為 .webp 資產，禁止大型資產 inline 進主 JS。
export default defineConfig({
  base: './',
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  build: { assetsInlineLimit: 4096 },
});
