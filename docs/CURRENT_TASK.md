# Current Task（目前工單與交接單）

- **目前階段**：Milestone — **Ch.01–Ch.04 正式封板 PASS（`main` 全綠）｜進入 Ch.05 企劃討論與規格總同步**
- **上一階段成果（Ch.04 完整交付＋實機 QA 封板）**：
  - **PR #46（`feat/muse-ch04-art`）**：合併 151 份 Ch.04 外部 WebP 資產（含重裁 `saku`/`mars`/`hayato` 臉部圖）與 4 份對話 JSON。
  - **PR #47（`feat/ch04-assembly-and-2w-bg`）**：完成 Ch.04《黎明堡之夜》完整組裝、13 個新單位註冊、Ch.01–Ch.04 共 5 張原生 `2560×720` 2W 戰鬥全景與 2 張過場 CG 接線（`stage134` 全綠）。
  - **PR #48–#52**：建立並升級 `docs/QA_PLAYTEST_SPEC.md`；確立新三 AI 分工（Antigravity PC 接管本機 GPU 實機 QA）；完成 Ch.04 實機 QA 4 項拋光修復、地圖小人雙軌比例校正（`ren/silas=82px`、`dire_wolf=68px`、騎兵 `104px` 且 Boss 不雙重放大）與全角色 CI 比例守衛（`stage135` 全綠）；**Gemini 總監終審裁定 Ch.01–Ch.04 正式封板 PASS**。
- **本輪目標**：完成 Ch.04 封板後全規格書總同步（含升級 `docs/QA_PLAYTEST_SPEC.md` P1/P1.5/P2 盲區檢查與五大區域人物比例全檢表）及 2 檔輕量技術債清理，完畢後與製作人／總監正式展開 **Ch.05《斷罪的十字路》** 開工前討論（待製作人確認開工指令再啟動 Ch.05 實作）。

---

## 【共用紅線（所有工單必守）】
1. **素材新舊分治（4A）**：Ch.03 起嚴禁將 **>8 KB 之 Base64 圖像字串**寫入 `src/assets/*.ts` 或 JS/TS Bundle（小型內聯 UI SVG 除外），所有新立繪／小人／戰鬥幀／CG／底圖一律走外部 WebP。
2. **向後相容**：保持 Ch.01–Ch.04 舊存檔讀取（`normalizeCampaign()` 缺省補齊）與通關流程完全相容。
3. **小步獨立 PR 與測試防線**：每張工單獨立分支、獨立 PR、附對應 `stage1XX` 測試，並通過 `PR CI Check`（`npm ci && npm test && npm run build`）。
4. **實機 QA 與美術送審標準（自 Ch.05 起全面套用）**：
   - 美術批次（Muse）交付外部 `.webp` 打包檔＋**3 張聯絡表**（`review_01_characters.png` 含**地圖小人同基線合照**、`review_02_battle_bgs.png`、`review_03_sprites_frames.png`）。
   - 實機瀏覽器 QA（Antigravity PC）依 `docs/QA_PLAYTEST_SPEC.md` 執行八大鐵律＋P1/P1.5/P2 分級盲區檢查＋五大區域人物比例全檢，產出 **`chXX_qa_overview.png`** 交 Gemini 總監獨立終審 PASS。

---

## 【待確認與下一階段排程】（未獲製作人指示「開始」前不啟動 Ch.05 實作）

### 【主程任務】（Antigravity PC 版）
- [x] Ch.04 完整實裝與 5 張 2W 戰鬥全景接線（PR #46–#47，`stage134`）
- [x] 本機 GPU 瀏覽器 Ch.01–Ch.04 實機 QA、4 項拋光修復與雙軌地圖小人比例校正（PR #48–#52，`stage135`，655/655 全綠）
- [x] 全規格書總同步 PR（PR #53 已合併：升級 `docs/QA_PLAYTEST_SPEC.md` 9 項盲區檢查＋5 大比例全檢＋修正跨文件衝突與過舊狀態）
- [x] 2 檔輕量技術債小修 PR（`src/core/viewport.ts` 移除重甲 `knight` 戰鬥騎乘誤判＋`mapSpriteHeight` 支援 `movType`；`src/core/detail.ts` 同步巴頓／蕾娜 T5 正式稱號）
- [ ] 待製作人與總監拍板 Ch.05 開工範圍（Ch.05 藍圖、Wave 3 優先引擎項：三方回合／歌姬 `song` 再動／`evil_eye` & `ogre_beast` 排程）後啟動開發

### 【外包任務】（Muse AI Agent 網頁版｜待命，等 Ch.05 藍圖定案再派工）
- [x] Ch.01–Ch.04 全 15 張戰棋地圖小人統一 3.5 頭身重繪補丁（含 `mio`／`elena`／`riku`／`viktor`／`hayato`／`gareth`／`lilith`／`mars`／`saku`＋6 魔王軍）經總監終審 **15/15 PASS** 並入庫
- [ ] 待 Ch.05 藍圖定案後，產出 Ch.05 美術批次（`kotone`/`marcus`/`makoto`/`onizuka`/`barto`＋2W 峽谷戰鬥背景＋過場 CG＋地圖底圖＋Ch.05 對話 JSON）與 3 張送審聯絡表

### 【驗收標準 AC】（Gemini Neon 網頁版 獨立審查）
- [x] Ch.04 全部新角／魔物立繪、地圖小人、戰鬥幀與 5 張 2W 戰鬥背景經總監確認 **PASS**。
- [x] `chapter04.json` 組裝與 `stage134`/`stage135` 全綠，Ch.01–Ch.04 實機 QA 總覽圖經總監終審裁定 **正式封板 PASS**。
- [x] 全規格書總同步 PR（#53）與 2 檔技術債小修 PR 通過 `stage107`/`stage114`/`stage115` 及全量 CI 綠燈合併 `main`。

---

## 【交接備忘 / 已完成歸檔】
- **Wave 1 全部完成（PR #22～#27，`stage117`–`stage122`）**
- **Ch.03 美術與關卡組裝完成（PR #28～#32，`stage123`）**
- **QA 設施與 Ch.01–Ch.03 P0 修復全部完成（PR #36、#43，`stage124`/`stage126`/`stage133`）**
- **Wave 2 核心引擎全部完成（PR #35、#37～#42、#44，`stage127`–`stage132`）**
- **Ch.01–Ch.04 封板 PASS（PR #45–#52，`stage134`–`stage135`）**：
  - [x] 210 份外部 WebP 資產入庫（含重裁 `saku`/`mars`/`hayato` 臉部圖）
  - [x] Ch.01–Ch.04 共 5 張原生 `2560×720` 2W 戰鬥背景與 2 張過場 CG 全線接通
  - [x] 地圖小人比例雙軌制（CI 硬紅線＋同基線並排圖）上線
- **延後排程**：
  - `LEVEL_DESIGN_CH02_14.md` 中 Ch.05–Ch.14 逐章藍圖
  - `#26-A-legacy`（Ch.01–Ch.02 既有 Base64 外部化）
  - Ch.00 序章實作（Ch.05 前後或 Beta 封板前由製作人拍板）
  - 桌機網頁版多視窗適配（`docs/UI_STYLE_GUIDE.md` §5.2）
