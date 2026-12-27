# Current Task（目前工單與交接單）

- **目前階段**：Milestone — **Ch.04《黎明堡之夜》藍圖定稿 ＆ Wave 2 核心引擎開發**
- **上一階段成果**：Wave 1（W1-01～W1-06）、Ch.03 美術 56 份外部 WebP 與 Ch.03 全關卡組裝（PR #22～#31，`stage117`–`stage123`）皆已全綠合併至 `main`；Muse 網頁版現正進行 Ch.01–Ch.03 線上全流程實機 QA。
- **本輪目標**：完成 Ch.04 逐格藍圖校對寫入（階段一），待總監確認後依序實作 Wave 2 六張引擎工單（`W2-01` → `W2-06`），為 Ch.04 關卡組裝鋪路。

---

## 【共用紅線（所有工單必守）】
1. **素材新舊分治（4A）**：Ch.03 起嚴禁將 **>8 KB 之 Base64 圖像字串**寫入 `src/assets/*.ts` 或 JS/TS Bundle（小型內聯 UI SVG 除外），所有新立繪／小人／戰鬥幀／CG／底圖一律走外部 WebP。
2. **向後相容**：保持 Ch.01–Ch.03 舊存檔讀取（`normalizeCampaign()` 缺省補齊）與通關流程完全相容。
3. **小步獨立 PR 與測試防線**：每張工單獨立分支、獨立 PR、附對應 `stage12X` 測試，並通過 `PR CI Check`（`npm ci && npm test && npm run build`）。
4. **QA 期間不更動線上 `main`**：Muse 進行線上 GitHub Pages 實機 QA 期間，已完成的 PR 先行保持綠燈暫緩合併，待 QA 結束後批次合併。

---

## 【主程任務 — Wave 2 引擎工單】（Antigravity PC 版｜階段二依序實作）

- **建議順序**：`W2-01` → `W2-02` → `W2-03` → `W2-04` → `W2-05` → `W2-06`
- [ ] **W2-01（`feat/w2-01-level40-auto-promo-caps`）**：等級上限擴充至 Lv.40、Lv.5/12/22/32 自動五階轉職（T1→T5 紅利與技能／武器解鎖）、`statCaps` 屬性上限夾限。（註：`src/core/growth.ts` 已有 `LEVEL_CAP = 40`、`AUTO_PROMOTION_LEVELS` 與 `effectiveStatCaps` 基礎，本單補齊實戰夾限驗證、轉職演出／武器解鎖接線與 `stage12X` 測試）
- [ ] **W2-02（`feat/w2-02-forge-system`）**：鍛冶工坊系統（武器 `forgeLevel?: number` 0～3、強化加成計算、Ch.04 整備大廳解鎖、存檔持久化，並預留 `WEAPONS_SPEC.md` 專武合成／主幹升級介面）。
- [ ] **W2-03（`feat/w2-03-status-effects`）**：異常狀態統一框架（`poison` / `freeze` / `seal` 生效、回合遞減自動解除、`antidote` 解毒道具清除與 UI 圖示）。（註：核心純邏輯 `src/core/status.ts`＋`stage125` 已於 PR #34 完成，本單接線回合結算、道具清除與 UI 顯示）
- [ ] **W2-04（`feat/w2-04-drop-table`）**：敵軍 `dropTable` 擊殺掉落系統（必掉／機率掉落、背包滿自動進隊伍倉庫、敵軍詳情顯示必掉標記）。
- [ ] **W2-05（`feat/w2-05-stealth-movement`）**：`stealth` 潛行移動類型（地形消耗表與通行規則、尋路高亮與詳情頁支援；註：`data/terrain.json` 已含 `stealth` 欄位，本單補齊型別／尋路／詳情顯示與測試）。
- [ ] **W2-06（`feat/w2-06-ai-wave2-behaviors`）**：擴充 AI 行為（`cavalry_hit_run` 再移動撤退、`ally_npc_escort` 護衛撤離、`third_party_hate` 第三方仇恨）。

---

## 【外包任務】（Muse AI Agent 網頁版｜強制分支 `feat/muse-*` 發 PR）
- **進行中**：Ch.01–Ch.03 GitHub Pages 線上實機全流程 QA（動畫 ON、逐章截圖與 Console/Network 檢查，見 `docs/SESSION_PROMPTS.md` §3B）。
- **QA 後待命**：
  - 候選 A：Ch.04 新角美術（`hayato`／`gareth`／`lilith`／`mars`／`saku`、`demon_shaman`、`harpy` 等）與夜間黎明堡底圖 `bg_ch04_map.webp`／過場 CG `bg_ch04_fort_night.webp`（外部 WebP＋並排對照圖）。
  - 候選 B：`#26-A-legacy` 將 Ch.01–Ch.02 舊內嵌 Base64 抽離成外部 WebP。

---

## 【驗收標準 AC】（Gemini Neon 網頁版 獨立審查）
- [ ] `docs/LEVEL_DESIGN_CH02_14.md` §五 Ch.04 藍圖之角色 ID、魔王軍敵兵 ID、武器／道具 ID、BGM、CG 與不回血城門規則完全對齊專案權威規格。
- [ ] Wave 2 各工單（`W2-01`～`W2-06`）皆為獨立分支 PR、附 `stage12X` 測試、`PR CI Check` 全綠，且不破壞 Ch.01–Ch.03 既有流程與存檔。
- [ ] 線上實機 QA 報告經總監複核，阻斷型異常全數收斂後才進入 Ch.04 關卡組裝。

---

## 【待合併綠燈 PR（QA 期間暫緩合併）】
- PR #33（`feat/defeat-retry-flow`）：`GDD.md` §8.2 三鈕敗北重試流程（`stage124`，CI 全綠）
- PR #34（`feat/w2-status-effects-core`）：Wave 2 異常狀態核心純邏輯 `src/core/status.ts`（`stage125`，CI 全綠）
- PR #35（`docs/ch04-blueprint-and-w2`）：Ch.04 逐格藍圖與 Wave 2 工單排程（純文件，待確認合併）

---

## 【交接備忘 / 已完成歸檔】
- **Wave 1 全部完成（PR #22～#27，`stage117`–`stage122`）**：
  - [x] W1-01 Campaign `pairSorties`＋15 個權威 `STORY_FLAG_IDS`＋舊存檔遷移
  - [x] W1-02 `wind_tome`／`iron_whip`／`spiked_iron_whip`＋`whip` SVG＋專武禁賣雙重防呆
  - [x] W1-03 `rail` 礦車軌道 0.5 移動耗＋地形資訊條顯示
  - [x] W1-04 `chests` 寶箱＋`chest_key` 開鎖獎勵＋中斷存檔持久化
  - [x] W1-05 `minerCages` Turn 6/9/12/15 處決倒數＋救援＋`FLAG_RIVAL3_CH03_SAVE_MINERS`
  - [x] W1-06 `objective_hunter` AI 目標鎖定推進＋無目標安全降級
- **Ch.03 美術與關卡組裝完成（PR #28～#32，`stage123`）**：
  - [x] Muse PR #28：Ch.03 四新角外部 URL 註冊與 `ch03_opening/reinforce/boss/ending.json`
  - [x] PR #29／#32：`docs/SESSION_PROMPTS.md` 補齊 Gemini GitHub 匯入模式與 §3B Muse QA 驗收模板
  - [x] PR #30：總監視覺 PASS，56 份 Ch.03 外部 `.webp` 入庫 `public/assets/`
  - [x] PR #31：Ch.03 武器／道具／技能／6 名角色／遺言／商店／`chapter03.json`／`loader.ts`／`CHAPTER_ORDER`／`mapScene.ts` 全數組裝接線完成
- **延後排程**：
  - `LEVEL_DESIGN_CH02_14.md` 中 Ch.05–Ch.14 逐章藍圖
  - `#26-A-legacy`（Ch.01–Ch.02 既有 Base64 外部化）
  - Ch.00 序章實作（Ch.03 完成後或 Beta 封板前）
  - 桌機網頁版多視窗適配（`docs/UI_STYLE_GUIDE.md` §5.2）
