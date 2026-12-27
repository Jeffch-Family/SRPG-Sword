# Current Task（目前工單與交接單）

- **目前階段**：Milestone — **Ch.04《黎明堡之夜》美術製作與關卡組裝準備**
- **上一階段成果**：
  - Ch.01–Ch.03 實機 QA 全 7 項 P0 Hotfix（PR #43，`stage133`）、`?qa=1` 隱藏測試模式（PR #36，`stage126`）、敗北三鈕重試流程（`stage124`）、Ch.04 藍圖與 1A/2A 總監定案（PR #35）皆已合入 `main`。
  - **Wave 2 核心引擎 6 張工單（`W2-01`～`W2-06`，`stage127`–`stage132`）全部完成並合入 `main`**。
- **本輪目標**：派工 Muse 產出 Ch.04 美術（外部 WebP＋並排畫風對照圖）與劇本對話 JSON，待總監視覺驗收 PASS 後進行 `chapter04.json` 關卡組裝與實機驗收。

---

## 【共用紅線（所有工單必守）】
1. **素材新舊分治（4A）**：Ch.03 起嚴禁將 **>8 KB 之 Base64 圖像字串**寫入 `src/assets/*.ts` 或 JS/TS Bundle（小型內聯 UI SVG 除外），所有新立繪／小人／戰鬥幀／CG／底圖一律走外部 WebP。
2. **向後相容**：保持 Ch.01–Ch.03 舊存檔讀取（`normalizeCampaign()` 缺省補齊）與通關流程完全相容。
3. **小步獨立 PR 與測試防線**：每張工單獨立分支、獨立 PR、附對應 `stage1XX` 測試，並通過 `PR CI Check`（`npm ci && npm test && npm run build`）。
4. **QA 截圖必打包**：跑實機 QA 時每張截圖須實體存成 PNG 並打包成 `qa_screenshots.zip` 提供下載（詳見 `docs/SESSION_PROMPTS.md` §3B）。

---

## 【外包任務】（Muse AI Agent 網頁版｜強制分支 `feat/muse-ch04-art` 發 PR）
- **本輪主線：Ch.04《黎明堡之夜》美術批次與 4 份劇本對話 JSON**
  - **禁止修改**：`src/core/`、`src/data/loader.ts`、`src/main.ts`、`tests/`（僅新增／更新 Ch.04 外部素材註冊與 `data/dialogues/ch04_*.json`）。
  - **新角色與魔物外部 WebP（對齊 `docs/CHARACTERS_43.md`、`docs/ENEMY_UNITS_AND_MONSTERS.md`、`docs/STYLE_LOCK.md`）**：
    - 我方 3 新角：`hayato`（橘 隼人，輕騎兵）、`gareth`（加雷斯，舊王國重騎士）、`lilith`（莉莉絲，邊境草藥醫）
    - 敵方具名 2 角：`mars`（瑪爾斯，重裝魔騎士）、`saku`（霧島 朔，宿敵 #2 步兵暗法）
    - 魔王軍首波女性兵與魔物：`demon_shaman`（魔族女暗咒師）、`harpy`（黑翼妖鳥），以及 `demon_warrior`、`demon_archer`、`demon_dark_knight`、`dark_wyvern`、`dire_wolf`、`skeleton`
  - **場景底圖、過場 CG 與高配 `2W` 戰鬥全景（外部 WebP，對齊 `docs/MAP_BG_SPEC.md` §6.1）**：
    - **補齊 Ch.02–Ch.03 高配 `2W` 戰鬥背景缺口**：
      - `public/assets/bg/bg_ch02_battle_scorched.webp`（`2560×720`，Ch.02 焦土火燒村落 2W 戰鬥全景，取代過場 CG 暫代）
      - `public/assets/bg/bg_ch03_battle_mine.webp`（`2560×720`，Ch.03 地下血色礦坑＋礦車軌道 2W 戰鬥全景，取代過場 CG 暫代）
    - **Ch.04 全套高配背景**：
      - `public/assets/bg/bg_ch04_map.webp`（`2640×2160`，22×18 夜間黎明堡、中央旗幟、雙城門與石柱）
      - `public/assets/bg/bg_ch04_fort_night.webp`（`1280×720`，`ch04FortNight` 過場 CG）
      - `public/assets/bg/bg_ch04_battle_night.webp`（`2560×720`，Ch.04 夜間黎明堡庭院＋火盆 2W 戰鬥全景）
    - **Ch.01 選配高配補齊（若同批有餘裕）**：`bg_ch01_battle_plain.webp`、`bg_ch01_battle_forest.webp`（`2560×720` 原生 2W）與 `bg_ch01_cellar_obelisk.webp`（`1280×720` Ch.01 戰後收魂方尖碑過場 CG）
  - **Ch.04 劇本對話 JSON（對齊 `docs/scripts/ch04_dawn_and_night.md`）**：
    - `data/dialogues/ch04_opening.json`、`ch04_saku_ren_talk.json`、`ch04_boss.json`、`ch04_ending.json`
  - **交付驗收圖**：產出與 Ch.01–Ch.03 既有角色並排之**畫風對照圖**，並打包所有外部 `.webp` 為 `ch04-assets.zip` 供總監（Gemini 網頁版）視覺審查。

## 【主程任務】（Antigravity PC 版）
- **待 Muse 完成 Ch.04 美術 PR 與總監視覺 PASS 後**：
  - [ ] 審查並合併 Muse 的 `feat/muse-ch04-art` PR，入庫經總監核准之 Ch.04 外部 `.webp`
  - [ ] 組裝 `data/chapters/chapter04.json`（對齊 `docs/LEVEL_DESIGN_CH02_14.md` §五＋總監 1A/2A 定案）與 `data/shops.json`（含 `antidote` 與 `naginata` 前 3 位）、`data/characters.json`、`data/weapons.json`、`CHAPTER_ORDER`、`mapScene.ts` `drawChapter04Bg()` 及回歸測試

---

## 【驗收標準 AC】（Gemini Neon 網頁版 獨立審查）
- [ ] Ch.04 全部新角／魔物立繪、地圖小人、戰鬥幀與夜間黎明堡底圖／CG 畫風對照圖經總監確認 **PASS**（零 >8 KB Base64 寫入 `.ts`）。
- [ ] `chapter04.json` 組裝完成後，守旗 10 回合／瑪爾斯 HP ≤ 30% 撤退／霧島朔與白石蓮接觸寫入 `FLAG_RIVAL2_CH04_REN_TALK`／鍛冶工坊解鎖／`antidote` 上架皆通過自動化測試與 `?qa=1` 實機驗證。

---

## 【交接備忘 / 已完成歸檔】
- **Wave 1 全部完成（PR #22～#27，`stage117`–`stage122`）**
- **Ch.03 美術與關卡組裝完成（PR #28～#32，`stage123`）**
- **QA 設施與 Ch.01–Ch.03 P0 修復全部完成（PR #36、#43，`stage124`/`stage126`/`stage133`）**：
  - [x] `?qa=1` 隱藏實機測試模式（鎖血不死＋跨章跳轉）
  - [x] `GDD.md` §8.2 敗北三鈕重試流程（回戰前整備快照／讀檔／回標題）
  - [x] Ch.01–Ch.03 實機 QA 7 項 P0 Hotfix（中斷存檔重建、首擊必殺預測不計反擊、澪資產提取與延遲回寫＋投槍縮放、`imperial_knight` 精靈映射與切章清層、Ch.02/03 戰鬥底圖與地形條／分頁標題同步、出擊名單捲動與 Ch.02 鏡頭底色、Ch.02 白石蓮開局移至 `(20,6)`）
  - [x] `docs/SESSION_PROMPTS.md` §3B 補齊 `?qa=1` 與 `qa_screenshots.zip` 截圖防呆規則
- **Wave 2 核心引擎全部完成（PR #35、#37～#42＋整合 PR，`stage127`–`stage132`）**：
  - [x] W2-01 Lv.40 上限＋Lv.5/12/22/32 自動五階轉職解鎖（澪 T3）與 `statCaps` 夾限
  - [x] W2-02 鍛冶工坊系統（+1～+3 強化、Ch.04 解鎖、戰鬥同源套用與存檔持久化）
  - [x] W2-03 異常狀態統一框架（`poison`/`freeze`/`seal`、`antidote` 解毒藥、戰場解毒與 UI 徽章）
  - [x] W2-04 敵軍 `dropTable` 擊殺掉落系統（必掉／機率、背包滿自動進倉庫、必掉標記）
  - [x] W2-05 `stealth` 潛行移動類型（地形耗、尋路高亮與詳情頁「潛行・潛行系」徽章）
  - [x] W2-06 擴充 AI 行為（`cavalry_hit_run` Canto 撤退、`ally_npc_escort`、`third_party_hate`）
- **延後排程**：
  - `LEVEL_DESIGN_CH02_14.md` 中 Ch.05–Ch.14 逐章藍圖
  - `#26-A-legacy`（Ch.01–Ch.02 既有 Base64 外部化）
  - Ch.00 序章實作（Ch.03 完成後或 Beta 封板前）
  - 桌機網頁版多視窗適配（`docs/UI_STYLE_GUIDE.md` §5.2）
