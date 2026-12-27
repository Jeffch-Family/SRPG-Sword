# Current Task（目前工單與交接單）

- **目前階段**：Milestone — **Wave 1（Ch.03《血色礦坑與舊土之怒》引擎與資料前置）**
- **對應定案**：總監 2026-12-27 拍板 **`1A / 2A / 3A / 4A`**（`docs/DATA_SCHEMA.md`、`docs/GDD.md` §2.1、`docs/ARCHITECTURE.md` §8.2 & §12、`docs/LEVEL_DESIGN_CH02_14.md` §四）
- **本輪目標**：依序完成 Wave 1 六張小工單（`W1-01` → `W1-06`），並同步推進 Muse 的 Ch.03 外部 WebP 美術與對話前置。

---

## 【共用紅線（本階段所有工單必守）】
1. **素材新舊分治（4A）**：Ch.03 起嚴禁將 **>8 KB 之 Base64 圖像字串**寫入 `src/assets/*.ts` 或 JS/TS Bundle（小型內聯 UI SVG 除外），所有新立繪／小人／戰鬥幀／CG／底圖一律走外部 WebP。
2. **向後相容**：不可破壞 Ch.01–Ch.02 過關流程與舊版 `v1` 存檔讀取（`normalizeCampaign()` 缺省補齊）。
3. **小步獨立 PR**：每張工單獨立分支與 PR，提交前須通過 TypeScript 編譯、單元測試與建置檢查（`PR CI Check` 全綠）。

---

## 【主程任務】（指派給 Antigravity PC 版｜建議順序：`W1-01` → `W1-06`）
- **允許修改範圍**：`src/core/`、`src/data/loader.ts`、`src/main.ts`、`index.html`、`data/terrain.json`、`data/characters.json`、`data/weapons.json`、`data/shops.json`、`tests/`
- **Wave 1 工單清單**：
  - [ ] **W1-01**（`feat/w1-01-campaign-pair-sorties`）：`Campaign` 新增 `pairSorties?: Record<string, number>` 與 `recordPairSorties`（小寫字母序鍵名、排除陣亡者、防重複累計），對齊 `flags` 讀寫與舊存檔遷移。
  - [ ] **W1-02**（`feat/w1-02-weapons-whip-wind-nosell`）：`whip` / `wind` 武器入庫、補齊 `whip` UI SVG、商店／整備大廳加入專武禁賣防呆（UI 與底層雙重阻擋）。
  - [ ] **W1-03**（`feat/w1-03-terrain-rail`）：新增 `rail` 礦車軌道地形定義、通行／移動消耗與地形資訊欄顯示。
  - [ ] **W1-04**（`feat/w1-04-chests-and-keys`）：關卡 `chests` 物件與 `chest_key` 消耗開鎖、獎勵發放與存檔狀態持久化。
  - [ ] **W1-05**（`feat/w1-05-miner-cage-countdown`）：礦工牢籠回合倒數、救援互動與過關全救自動寫入 `campaign.flags["FLAG_RIVAL3_CH03_SAVE_MINERS"] = true`。
  - [ ] **W1-06**（`feat/w1-06-ai-objective-hunter`）：實作 `objective_hunter` AI（優先鎖定寶箱／牢籠／目標格推進，無目標時安全降級為標準追擊 AI）。
- **禁止碰觸**：不自行產出正式角色立繪／戰鬥幀美術。

## 【外包任務】（指派給 Muse AI Agent 網頁版｜強制分支：`feat/muse-ch03-art` 發 PR）
- **允許修改範圍**：`public/assets/`、`src/assets/`（禁塞 >8 KB Base64）、`data/dialogues/ch03_*.json`
- **任務內容**：
  1. 交叉核對 `STYLE_LOCK.md`、`CHARACTERS_43.md`、`APPEARANCE_EVOLUTION_42.md`、`WEAPON_STYLE.md`、`WEAPONS_SPEC.md` 與既有原六角 Anchor 比例，以外部 WebP 產出 `riku`（結城陸）、`suzu`（朝比奈鈴）、`elena`（艾琳娜）、`viktor`（維克托）立繪／臉部特寫／地圖小人（3.5–4 頭身）／戰鬥幀，並於 PR 附上**與原六角並排對照圖**。
  2. 以外部 WebP 產出 Ch.03 過場背景 CG 3 張（`ch03MineEntrance`、`ch03MineInterior`、`ch03RidgeValhart`）與 24×16 礦坑底圖（`2880×1920`）。
  3. 依 `docs/scripts/ch03_blood_mine.md` 與 `docs/BGM_TRACKS.md` §五產出 Ch.03 對話 JSON（含 `bgm`/`sfx` Cue）。
- **禁止碰觸**：**嚴禁修改** `src/core/`、`src/data/loader.ts`、`src/main.ts`、`index.html`、`tests/stage107*`、`tests/stage115*`。

---

## 【驗收標準 AC】（由 Gemini Neon 網頁版 獨立審查）
- [ ] **Wave 1 核心機制**：`W1-01`～`W1-06` 皆具獨立 PR、對應單元測試與舊存檔回歸驗證，且不破壞 Ch.01–Ch.02 流程。
- [ ] **畫風與設定一致**：Muse 並排對照圖確認新角畫風（低飽和厚塗）、線條粗細、頭身比（3.5–4 頭身）、武器外觀皆與 `CHARACTERS_43.md` / `WEAPONS_SPEC.md` / 原六角一致，且無 >8 KB Base64 寫入 `.ts`。
- [ ] **無越界與 CI 全綠**：Muse PR 無修改核心目錄；所有 PR 的 `PR CI Check`（`npm ci && npm test && npm run build`，含 `stage107` / `stage115`）全數通過。

---

## 【交接備忘 / 上一輪已完成】
- **已完成**：
  - `stage109`～`stage116`（PR #11–#18）：Ch.02 四缺口、`#27` 進戰鬥頓卡根治、全 15 章 BGM／過場 CG 清冊、Ch.03 藍圖、`stage115` 跨文件防線、43 角＋3 NPC 零待確認、標題畫面升級。
  - PR #19–#20：三 AI 協作制度（`AGENTS.md`、`CLAUDE.md`、`docs/CURRENT_TASK.md`、`docs/SESSION_PROMPTS.md`）、`PR CI Check`（`.github/workflows/ci.yml`）與核心保護（`.github/CODEOWNERS`）。
  - 總監 P0 定案（`1A / 2A / 3A / 4A`）：`flags`/`pairSorties` 存檔規格、Ch.00 序章接入流程、引擎三波路線圖與素材新舊分治已入庫。
- **延後排程／待後續開工項目（本輪先不碰）**：
  - `LEVEL_DESIGN_CH02_14.md` 中 Ch.04–Ch.14 逐章藍圖（由 Gemini 總監逐章補齊）。
  - `#26-A-legacy`：Ch.01–Ch.02 既有 Base64 抽離成外部 WebP（主線空檔派給 Muse 獨立 PR）。
  - Ch.00 序章實作（排於 Ch.03 完成後或 Beta 封板前）。
  - 桌機網頁版多視窗適配（已登記於 `docs/UI_STYLE_GUIDE.md` §5.2，待行動端主線穩定後統一處理）。
