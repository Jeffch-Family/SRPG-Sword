# 蒼晶戰記（暫名）— 現代化日系戰棋 SRPG

致敬 PS1 經典戰棋《優特娜英雄戰記》(TearRing Saga) 核心玩法的原創 SRPG：
戰棋地圖移動與地形、實機戰鬥畫面、角色隨機發動的專屬必殺技。
所有角色、劇情、美術皆為原創重繪，不使用原作角色名稱與造型。

## 目前階段

**階段 2 完成** — 對話系統、章節間整備（編成/道具倉庫/商店）、存檔/中斷存檔、完整流程串接至第二章整備（佔位），音效/BGM 全面重做。試玩：https://jeffch-family.github.io/SRPG-Sword/ （橫式 16:9）

| 階段 | 內容 | 狀態 |
|---|---|---|
| 0 | GDD、系統架構、Data Schema、範例 JSON、素材清單 | ✅ 本次交付，待確認 |
| 1 | 第一章 Vertical Slice：戰棋地圖＋戰前預測＋實機戰鬥＋隨機必殺 Cut-in | ✅ 完成並驗收 |
| 2 | 劇情對話（LOG/AUTO/FAST/SKIP）、整備（編成換位/道具倉庫/商店金錢）、3 格存檔＋中斷存檔、流程串接第二章佔位、音效重做 | ✅ 完成 |
| 3 | 多章節擴充、轉職、支援對話、競技場等系統 | 規劃中 |
| 4 | Capacitor 打包 Android、正式美術與音樂替換 | 規劃中 |

## 文件導覽

- [docs/GDD.md](docs/GDD.md)：第一章 Vertical Slice 玩法企劃
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)：技術選型、模組劃分、狀態機、美術管線
- [docs/DATA_SCHEMA.md](docs/DATA_SCHEMA.md)：JSON 資料結構與戰鬥公式
- [docs/ASSETS_NEEDED.md](docs/ASSETS_NEEDED.md)：素材需求清單（需要你補的參考圖與設定在這裡）
- `data/`：範例 JSON（角色/職業/武器/技能/地形/第一章地圖/對話）

## 核心體驗（一句話）

在菱形幾何與水晶光影的現代 UI 中指揮原創角色走位、看戰前預測下注，
然後切進實機戰鬥畫面，看角色隨機爆發專屬必殺技 Cut-in 逆轉戰局。

## 重要備註

- **美術參考**：已收到 9 張參考圖（Aster Tatariqus 風格），觀察整理在
  [docs/GDD.md](docs/GDD.md) 的「美術與 UI 參考觀察」章節。
  只參考風格與佈局（菱形頭像、青色發光格線、水晶幾何），角色一律原創，不照抄。
- **Repo 為 private**：GitHub Pages 免費方案不支援 private repo 發布，
  試玩部署方式見 ARCHITECTURE.md 的部署章節（改 public / 本機執行 / 之後 Capacitor）。
- 音樂音效採免費素材並逐一記錄授權，規劃見 ASSETS_NEEDED.md，不使用來路不明檔案。

## 本機試玩

```bash
npm install
npm run dev
```

部署以本機優先（private repo 無免費 GitHub Pages），`vite.config.ts` 使用 `base: './'`，
之後改 public / Capacitor 打包皆可直接沿用。`npm test` 跑 core 單元測試。

## 已定案補充

- **騎兵再移動（canto）**：cavalier 等 mounted 職業行動（攻擊/待機）後，可用剩餘移動力再移動。
- **Boss 佔格 1×1**：Boss 與一般單位同為單格（立繪/點陣圖可較大，但邏輯佔格 1 格）。
- **Debug 工具**：開發版提供強制技能發動、強制升級等除錯功能（core 已支援 `forceSkill` / `forceLevelUp`）。
