# Current Task（目前工單與交接單）

- **目前階段**：Milestone — **Ch.04《黎明堡之夜》完整實裝完成，準備進入 Ch.04 實機 QA 驗收**
- **上一階段成果**：
  - **PR #46（`feat/muse-ch04-art`）已通過總監 PASS、補齊重裁臉部圖（`saku`/`mars`/`hayato`）並合併 151 份外部 WebP 資產與 4 份 Ch.04 對話 JSON 至 `main`**。
  - **Ch.04 完整關卡組裝＋Ch.01–Ch.04 5 張原生 `2560×720` 2W 戰鬥全景＋2 張過場 CG 接線完成（`stage134` 全綠）**。
- **本輪目標**：派工 Muse 以 `?qa=1` 進行 Ch.04《黎明堡之夜》（含 Ch.01–Ch.04 2W 戰鬥背景與鍛冶工坊）實機試玩驗收並打包 `qa_screenshots.zip` 交總監終審。

---

## 【共用紅線（所有工單必守）】
1. **素材新舊分治（4A）**：Ch.03 起嚴禁將 **>8 KB 之 Base64 圖像字串**寫入 `src/assets/*.ts` 或 JS/TS Bundle（小型內聯 UI SVG 除外），所有新立繪／小人／戰鬥幀／CG／底圖一律走外部 WebP。
2. **向後相容**：保持 Ch.01–Ch.04 舊存檔讀取（`normalizeCampaign()` 缺省補齊）與通關流程完全相容。
3. **小步獨立 PR 與測試防線**：每張工單獨立分支、獨立 PR、附對應 `stage1XX` 測試，並通過 `PR CI Check`（`npm ci && npm test && npm run build`）。
4. **QA 截圖必打包**：跑實機 QA 時每張截圖須實體存成 PNG 並打包成 `qa_screenshots.zip` 提供下載（詳見 `docs/SESSION_PROMPTS.md` §3B）。

---

## 【外包任務】（Muse AI Agent 網頁版｜實機 QA 驗收，免開分支／免改程式）
- **本輪主線：Ch.04《黎明堡之夜》＋ Ch.01–Ch.04 高配 2W 戰鬥背景實機 QA**
  - 開啟 `https://jeffch-family.github.io/SRPG-Sword/?qa=1`，維持戰鬥動畫 **ON**。
  - 逐項驗證並實體存檔打包 `qa_screenshots.zip`：
    1. Ch.01／Ch.02／Ch.03／Ch.04 各切入 1 場戰鬥，確認 5 張原生 `2560×720` 2W 戰鬥背景（平原／森林／焦土焚村／地下礦坑／夜間黎明堡）皆正確顯示無黑屏／鏡像接縫。
    2. 點擊 QA 列 `Ch.04` 跳轉整備大廳，驗證「鍛冶工坊（+1 強化）」、商店 `antidote`（解毒藥）與無 `whip`、新角 `hayato`/`gareth`/`lilith` 與重裁臉部頭像顯示。
    3. 進入 Ch.04 夜間黎明堡戰場，確認 `bg_ch04_map.webp` 對齊、霧島朔 `(18,15)`、白石蓮與霧島朔接觸對話、魔王軍 `demon_shaman`/`harpy`/`dire_wolf` 實戰畫面與通關結算。

## 【主程任務】（Antigravity PC 版）
- [x] 審查並合併 Muse 的 `feat/muse-ch04-art` PR（#46），修正 `saku`/`mars`/`hayato` 臉部裁切並入庫全部 151 份外部 `.webp`
- [x] 註冊 13 個 Ch.04 新單位外部素材（`externalAssets.ts`、`faceCrops.ts`、`portraits.ts`、`spriteManifest.ts`、`chapterPreloader.ts`）
- [x] 接線 5 張原生 `2560×720` 2W 戰鬥背景（`battleScene.ts`、`backgrounds.ts`）與 `ch01CellarObelisk` / `ch04FortNight` 過場 CG
- [x] 組裝完整可玩 `data/chapters/chapter04.json`（對齊 `LEVEL_DESIGN_CH02_14.md` §五＋1A/2A 定案）、`data/characters.json`、`data/classes.json`、`data/weapons.json`、`data/items.json`、`data/skills.json`、`data/shops.json`、`data/deathQuotes.json`、`CHAPTER_ORDER`、`mapScene.ts` `drawChapter04Bg()`、`?qa=1` Ch.04 跳章與 `stage134` 回歸測試
- [ ] 待 Muse 完成 Ch.04 實機 QA 與總監審查後，依回饋收尾或啟動 Ch.05 藍圖與 Wave 3 排程

---

## 【驗收標準 AC】（Gemini Neon 網頁版 獨立審查）
- [x] Ch.04 全部新角／魔物立繪、地圖小人、戰鬥幀與 5 張 2W 戰鬥背景經總監確認 **PASS**（零 >8 KB Base64 寫入 `.ts`）。
- [x] `chapter04.json` 組裝完成，自動化測試（`stage134`）驗證守旗 10 回合／瑪爾斯 HP ≤ 30% 撤退／霧島朔 `(18,15)` 與白石蓮接觸寫入 `FLAG_RIVAL2_CH04_REN_TALK`／`dire_wolf` stealth＋毒襲／鍛冶工坊解鎖／`antidote` 上架全綠。
- [ ] `?qa=1` 實機試玩截圖包 `qa_screenshots.zip` 經總監審查 PASS。

---

## 【交接備忘 / 已完成歸檔】
- **Wave 1 全部完成（PR #22～#27，`stage117`–`stage122`）**
- **Ch.03 美術與關卡組裝完成（PR #28～#32，`stage123`）**
- **QA 設施與 Ch.01–Ch.03 P0 修復全部完成（PR #36、#43，`stage124`/`stage126`/`stage133`）**
- **Wave 2 核心引擎全部完成（PR #35、#37～#42、#44，`stage127`–`stage132`）**
- **高配 2W 戰鬥背景規格定案與 Ch.04 完整實裝（PR #45、#46、#47，`stage134`）**：
  - [x] 151 份外部 WebP 資產入庫（含重裁 `saku`/`mars`/`hayato` 臉部圖）
  - [x] Ch.01–Ch.04 共 5 張原生 `2560×720` 2W 戰鬥背景與 2 張過場 CG 全線接通
  - [x] Ch.04《黎明堡之夜》完整可玩（`chapter04.json`＋13 新單位＋鍛冶解鎖＋商店 `antidote`＋`?qa=1` Ch.04 跳章）
- **延後排程**：
  - `LEVEL_DESIGN_CH02_14.md` 中 Ch.05–Ch.14 逐章藍圖
  - `#26-A-legacy`（Ch.01–Ch.02 既有 Base64 外部化）
  - Ch.00 序章實作（Ch.03 完成後或 Beta 封板前）
  - 桌機網頁版多視窗適配（`docs/UI_STYLE_GUIDE.md` §5.2）
