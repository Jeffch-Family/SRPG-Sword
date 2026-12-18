# 蒼晶戰記（暫名）— 現代化日系戰棋 SRPG

致敬 PS1 經典戰棋《優特娜英雄戰記》(TearRing Saga) 核心玩法的原創 SRPG：
戰棋地圖移動與地形、實機戰鬥畫面、角色隨機發動的專屬必殺技。
所有角色、劇情、美術皆為原創重繪，不使用原作角色名稱與造型。

## 目前階段

**階段 0：架構與資料結構規劃（本文件集）** — 待確認後才開始寫程式。

| 階段 | 內容 | 狀態 |
|---|---|---|
| 0 | GDD、系統架構、Data Schema、範例 JSON、素材清單 | ✅ 本次交付，待確認 |
| 1 | 第一章 Vertical Slice：戰棋地圖＋戰前預測＋實機戰鬥＋隨機必殺 Cut-in | 待確認後啟動 |
| 2 | 劇情對話系統、章節間整備（商店/編成）、存檔讀檔 | 規劃中 |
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
