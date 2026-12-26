# 素材來源與授權總記錄（2026-12-26 同步版）

- **角色立繪與 Cut-in**（`src/assets/portraits/*.webp`、`src/assets/heroPortraits.ts`、`portraitsCut.ts`、`cutinBarton.ts`）：2026-12-18～2026-12-26 以 AI 圖像生成原創角色（蒼真／澪／楓／巴頓／蕾娜／莉瑟／栞／葛雷姆與敵方範本），經人工修圖與去背，不使用參考圖原作人物。原始生成圖存於作者本機 `art-src-*`（未推上 repo）。
- **地圖點陣小人與戰鬥序列幀**（`src/assets/sprites.ts`、`heroAnim.ts`、`anim.ts`、`#26-A` 外部化目標 `public/assets/sprites/{charId}/{tier}/*.webp`）：AI 原創生成並經人工去背／比例校正。
- **地圖底圖與戰鬥／據點背景**（`src/assets/mapBg.ts`、`src/assets/backgrounds/*.webp`、`src/assets/images.ts`）：Ch.01 地圖底圖為 PIL 程式精繪；戰鬥／據點／勢力背景（8 張 WebP 及階段 1.7 背景）為 AI 原創生成。
- **UI 與特效圖形**：PixiJS Graphics／Canvas／HTML+CSS／SVG 程式繪製，無外部侵權圖庫。
- **音樂與音效（BGM／SE）**：**已全面改採真實外部音源**（現行內嵌於 `src/assets/audio.ts`～`audio4.ts` 與 `audioSe.ts`，原階段 1 的 Web Audio 合成 BGM 已移除）。完整曲目、音效來源（魔王魂／効果音ラボ等）、URL 與授權條款請見同目錄下 **[audio/LICENSES_AUDIO.md](audio/LICENSES_AUDIO.md)**；Public Repo 再配布合規與跨平台格式遷移定案見 `docs/BGM_TRACKS.md` §三。
