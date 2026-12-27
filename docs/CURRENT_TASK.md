# Current Task（目前工單與交接單）

- **目前階段**：Milestone — Ch.03《血色礦坑與舊土之怒》實作前置（可依總監裁決改先做 Ch.02 封板實機驗收）
- **對應藍圖**：`docs/LEVEL_DESIGN_CH02_14.md` §四、`docs/scripts/ch03_blood_mine.md`、`docs/MAP_BG_SPEC.md` §8、`docs/BGM_TRACKS.md` §五
- **本輪目標**：完成 Ch.03 核心機制／資料入庫與首批美術／對話前置，讓專案能從 Ch.02 順利銜接進入 Ch.03。

---

## 【主程任務】（指派給 Antigravity PC 版｜分支：`feat/core-ch03-prep`）
- **允許修改範圍**：`src/core/`、`src/data/loader.ts`、`src/main.ts`、`data/terrain.json`、`data/characters.json`、`data/weapons.json`、`data/shops.json`、`tests/`
- **任務內容**：
  1. 依 `LEVEL_DESIGN_CH02_14.md` §四 擴充 Ch.03 必備核心機制：`terrain.json` 新增 `rail`（礦車軌道）、4 組礦工牢籠處決倒數與全救 Flag（`FLAG_RIVAL3_CH03_SAVE_MINERS`）、寶箱開鎖（`chest_key`）。
  2. 入庫 Ch.03 新增具名角色（`riku`、`suzu`、`elena`、`viktor`）、對應武器（含 `spiked_iron_whip`、`iron_whip`、`armor_slayer`、`flame_gem`）與 Ch.03 軍需商店（`data/shops.json`）。
  3. 補齊 `tests/stage117_ch03_core.test.ts` 一致性與機制測試，並審查合併外包 PR。
- **禁止碰觸**：不自行產出正式角色立繪／戰鬥幀美術。

## 【外包任務】（指派給 Muse AI Agent 網頁版｜強制分支：`feat/muse-ch03-art` 發 PR）
- **允許修改範圍**：`src/assets/`、`public/assets/`、`data/dialogues/ch03_*.json`
- **任務內容**：
  1. 交叉核對 `STYLE_LOCK.md`、`CHARACTERS_43.md`、`APPEARANCE_EVOLUTION_42.md`、`WEAPON_STYLE.md`、`WEAPONS_SPEC.md` 與既有原六角 Anchor 比例，產出 `riku`（結城陸）、`suzu`（朝比奈鈴）、`elena`（艾琳娜）、`viktor`（維克托）立繪／臉部特寫／地圖小人（3.5–4 頭身）／戰鬥幀，並於 PR 附上**與原六角並排對照圖**。
  2. 產出 Ch.03 過場背景 CG 3 張（`ch03MineEntrance`、`ch03MineInterior`、`ch03RidgeValhart`）與 24×16 礦坑底圖（`2880×1920`）。
  3. 依 `docs/scripts/ch03_blood_mine.md` 與 `docs/BGM_TRACKS.md` §五產出 Ch.03 對話 JSON（含 `bgm`/`sfx` Cue）。
- **禁止碰觸**：**嚴禁修改** `src/core/`、`src/data/loader.ts`、`src/main.ts`、`index.html`、`tests/stage107*`、`tests/stage115*`。

---

## 【驗收標準 AC】（由 Gemini Neon 網頁版 獨立審查）
- [ ] **畫風與設定一致**：並排對照圖確認新角畫風（低飽和厚塗）、線條粗細、頭身比（3.5–4 頭身）、武器外觀皆與 `CHARACTERS_43.md` / `WEAPONS_SPEC.md` / 原六角一致。
- [ ] **玩法與劇情一致**：礦工牢籠倒數（Turn 6/9/12/15）、全救 Flag、Turn 2 破牢入隊、寶箱與 Boss 維克托擊破勝利條件完全對齊 `LEVEL_DESIGN_CH02_14.md` §四。
- [ ] **無越界與 CI 全綠**：Muse PR 無修改核心目錄；GitHub Actions `npm ci && npm test && npm run build`（含 `stage107`、`stage115`）全數通過。

---

## 【交接備忘 / 上一輪已完成（截至 `cc79414`）】
- **已完成（`stage109`～`stage116`，PR #11–#18）**：
  - Ch.02 四缺口收尾（救蓮脫出即時判定、火焰／脫出區標記、黑羽司 Turn 5 登場與追擊、`stage109`）。
  - `#27` 進戰鬥頓卡根治（Gate 只等 idle）、木橋首幀鏡頭、飛投槍銀白尾跡、HUD 去重（`stage111`–`stage112`）。
  - 全 15 章逐章 BGM 分配表、7 大氣氛音效表與對話 `bgm`/`sfx` Cue 接線（`stage113`）。
  - 全 15 章 25 張過場背景 CG 清冊（`MAP_BG_SPEC.md` §8）與 Ch.03 詳細藍圖（`LEVEL_DESIGN_CH02_14.md` §四、`stage114`）。
  - 全 43 份文件交叉引用永久防線（`stage115`）與全 43 角＋3 NPC 性別／年齡／瞳色 100% 補齊零待確認。
  - 標題畫面升級（手機矮螢幕防裁切、3 格選檔、模式早綁定、`stage116`）。
- **延後排程／待後續開工項目（本輪先不碰）**：
  - `LEVEL_DESIGN_CH02_14.md` 中 Ch.04–Ch.14 逐章藍圖（由 Gemini 總監逐章補齊）。
  - `#26-A` 內嵌 Base64 戰鬥幀全面外部化為 WebP（可獨立切一輪給 Muse 背景跑）。
  - 桌機網頁版多視窗適配（已登記於 `docs/UI_STYLE_GUIDE.md` §5.2，待行動端主線穩定後統一處理）。
