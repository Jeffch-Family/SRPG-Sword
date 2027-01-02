# Project Rules & Multi-AI Workflow（《異界流放戰記》SRPG-Sword）

> 本檔為所有 AI Agent（Antigravity PC 版、Muse 網頁版、Claude 等）開新 Session 時的唯一常駐憲法。
> 開工前必讀本檔、`docs/SPEC_AUTHORITY_INDEX.md` 與 `docs/CURRENT_TASK.md`。

## 1. 專案技術棧與 CI
- **技術棧**：Vite 6 + TypeScript 5.7 + PixiJS v8 + Vitest；UI 採 HTML/CSS 疊加（`index.html` + `src/main.ts`）。
- **自動化部署與防線**：Push 至 `main` 由 Cloudflare Pages 執行正式部署，GitHub Actions `verify` 執行 `npm ci && npm test && npm run build` 與 L1 實圖像素量測 CI（`scripts/check-sprite-metrics.mjs`）；**任何 PR 合併進 `main` 前必等 `verify` 與 `Cloudflare Pages` 雙綠**（舊 `.github/workflows/pages.yml` 僅保留歷史相容）。
- **永久一致防線**：`tests/stage107_spec_linkage.test.ts` 與 `tests/stage115_docs_crossref_guard.test.ts` 鎖定跨文件規格與全目錄 `.md` 交叉引用。

## 2. 三權分立分工

| 角色 | 負責工具 | 權責 | Git 權限 |
|---|---|---|---|
| **主程架構師＋Git 守門員＋實機 QA 主跑** | Antigravity PC 版 | 核心引擎、資料載入、狀態機組裝、單元測試、審查並合併 PR、本機帶 GPU 瀏覽器實機 QA（合成 `chXX_qa_overview.png` 送審）、將總監定案寫入 `docs/` | `feat/core-*` → PR／合併 `main` |
| **外包執行員＋美術批次工廠** | Muse AI Agent 網頁版 | 美術立繪／小人／戰鬥幀／過場 CG（外部 WebP 4A 鐵律）、3 張送審聯絡表（含地圖小人同基線合照）、對話 JSON 批次填表（不再開圖形瀏覽器跑 QA） | **強制獨立分支 `feat/muse-*` 發 PR，嚴禁直推 `main`** |
| **遊戲總監＋獨立審查官** | Gemini Neon 網頁版 | 補齊 Ch.05–14 關卡藍圖、開立 `CURRENT_TASK.md` 工單、多模態終審實機 QA 總覽圖／3 張美術聯絡表／Diff 並喊 PASS、裁決規格缺漏 | **唯讀不碰 Git、不寫程式碼** |

## 3. 目錄權限邊界（嚴格遵守）

- **主程核心保護區（僅限主程修改，外包嚴禁碰觸）**：
  - `src/core/`（戰鬥、網格、AI、狀態機、存檔、成長、整備、技能等純邏輯）
  - `src/data/loader.ts`
  - `src/main.ts`、`index.html`
  - `.github/`、`package.json`、`vite.config.ts`
  - `tests/stage107*`、`tests/stage115*`（一致性防線僅由主程擴充，嚴禁外包弱化或刪除斷言）
- **外包可操作區（須符合 `CURRENT_TASK.md` 本輪授權）**：
  - `src/assets/`、`public/assets/`、`scripts/`
  - `data/dialogues/`（依已定案劇本填寫，含 `bgm`/`sfx` Cue）
  - 工單明確開放時才可碰觸：`src/render/`、`src/audio/`、`data/chapters/`
- **規格與交接區**：
  - `docs/`（所有權威規則以 `docs/SPEC_AUTHORITY_INDEX.md` 為準；進度接力統一寫在 `docs/CURRENT_TASK.md`）

## 3.5 現行生效資產真實位置表（防誤看／誤蓋舊圖）

> 本作歷經「Base64 內嵌 → 外部 WebP」轉型，部分角色同時留存歷史廢棄檔。查外觀或改圖前必依下表定位**現行真正生效的圖檔**：

| 資產類型 | 現行生效來源（唯一權威） | 防覆蓋／歷史舊檔備註 |
| :--- | :--- | :--- |
| **立繪（Portraits）** | Batch 1 已翻新（`kai`/`mio`/`barton`/`shiori`/`ren`/`tsukasa`/`valhart`/`imperial_cavalier`/`elena`/`saku`）及 Ch.02+ 外部角色：`public/assets/portraits/<id>.webp`（由 `NEW_PORTRAITS` 與 `PUBLIC_PORTRAIT_OVERRIDES` 優先保護）；尚未翻新之 `nia`/`sister_mio`/`lise` 暫由 `src/assets/heroPortraits.ts` 覆寫 | `src/assets/portraits/mio.webp` 等為過時舊圖，**嚴禁當現行外觀參考** |
| **頭像（Face Crops）** | `public/assets/face/<id>.webp` | Batch 1 重疊 6 角由 `PUBLIC_FACE_OVERRIDES` 保護不被舊 `faceCropData.ts`/`ch02Art.ts` base64 覆寫；Ch.03+ 直接入倉 |
| **地圖小人（Map Sprites）** | `public/assets/map/<id>.webp` | Batch 1（`mio`/`kai`/`barton`/`ren`/`tsukasa`）由 `scripts/extract-assets.mjs` 之 `PUBLIC_MAP_OVERRIDES` 保護不被舊 base64 覆寫；`shiori` 登記於 `NON_BATTLE_MAP_CHARS`；CI 由 `scripts/check-sprite-metrics.mjs` 執行 L1 實圖像素量測 |
| **戰鬥精靈（Battle Sprites）** | `public/assets/sprites/<id>/t1/<frame>.webp` | `mio` 與 Ch.03+ 全外部化，由 `scripts/extract-assets.mjs` 之 `PUBLIC_SPRITE_OVERRIDES` 保護不被舊 `HERO_ANIM` base64 或 `.png` 覆寫；改圖後必跑 `npm test && npm run check:sprites && npm run build` 核對 `public/` 與 `dist/` |
| **場景背景／CG 與 4A 外部音訊** | `public/assets/bg/*.webp`、`public/assets/audio/*.mp3`（6 新 BGM＋43 SE `.mp3`；舊 10 BGM 仍由 build 解碼） | 音訊授權紀錄位於 `public/assets/audio/LICENSES_AUDIO.md`；改動 SE 後必跑 `node scripts/convert-se-mp3.mjs`；新 BGM 禁寫入 >8 KB base64 至 `.ts` |

- **派工與查圖鐵律**：查角色現行外觀一律先看上表生效圖檔（勿依檔名猜測）；派工給 Muse 網頁版時，於指令開頭固定要求先同步遠端 `main`，並讀取 `AGENTS.md`、`docs/STYLE_LOCK.md`、`docs/CHARACTERS_43.md`、`docs/CURRENT_TASK.md` 與現行生效基準圖。
- **Ch.01–07 舊角 5 批 B 版翻新對接規則**：Ch.03–07 直接覆蓋 `public/assets/{portraits,face,map}/` 並跑 `npm run check:sprites` 驗證即可；Ch.01–02 舊 15 角隨翻新批次入庫時，由主程同步加入 `scripts/extract-assets.mjs` 外部優先白名單並將 `src/assets/portraits.ts` 改指 `assets/portraits/<id>.webp`，嚴防舊 base64 覆蓋。**入庫陷阱（2027-01-02 Batch 1 經驗）**：`nia`／`sister_mio`／`lise` 等尚未翻新之 Ch.01 組立繪仍由 `src/assets/heroPortraits.ts` 內嵌版優先覆寫，只推 `public/assets/portraits/` 新圖不會生效，代推時須同步移除／更新該覆寫並依本表核實生效來源；新作 map（如 Batch 1 `shiori`）須確認 loader 登記（如 `NON_BATTLE_MAP_CHARS`）後才算入庫完成。

## 4. 六大開發鐵律

1. **協作同步鐵律（防覆蓋與 Build 產物防汙染）**
   - 任何批次開工前與推送前，**必先拉取／比對遠端 `main` 最新 commit**；嚴禁以舊本地檔或 snapshot push 整檔覆蓋遠端變更。
   - 外包（Muse）一律從最新 `main` 切出 `feat/muse-xxx` 發 PR，由主程檢查 Files Changed、`verify` 與 `Cloudflare Pages` 雙綠後再合併；建立 PR 明確帶 `--base main --head <branch>`。
   - **Build 產物防汙染守則**：`npm run build` 後會異動 `public/assets/sprites/manifest.json` 並解出未追蹤舊音圖（`.ogg`／`.webp`／舊 `bgm_*.mp3`）；提交前一律 `git checkout -- public/assets/sprites/manifest.json` 且只明確 `git add` 目標檔案，**嚴禁提交自動產生之 manifest 或解包暫存檔**。
2. **規格交叉核對鐵律（防畫錯／做錯）**
   - 動角色、武器、關卡、美術前，必須先讀 `docs/SPEC_AUTHORITY_INDEX.md` 施工前核對清單，同時核對 `CHARACTERS_43.md`、`APPEARANCE_EVOLUTION_42.md`、`SKILLS_42.md`、`WEAPONS_SPEC.md`、`WEAPON_STYLE.md`、`STYLE_LOCK.md`、`LEVEL_DESIGN_CH02_14.md` 與 `data/`。
   - **已定案直接施工**，禁止把已定案事項推回「待總監裁決」。
3. **規格缺漏提問單鐵律（禁止腦補設定）**
   - 僅三種情況停下詢問總監：**規格衝突、規格／劇情缺漏、明顯錯誤**。
   - 嚴禁自行腦補劇情、私改核心介面或擅選一邊；必須輸出標準【規格缺漏提問單】（附檔案＋行號、影響範圍、2 個建議選項與推薦項），由總監（Gemini 網頁版）與使用者拍板後，交由主程落盤入庫。
4. **畫風鎖定與並排對照鐵律（防畫風漂移）**
   - 正式角色／場景美術固定由單一畫師管道（Muse）產出。
   - 生圖必同時綁定 `docs/STYLE_LOCK.md`（**B 版日系賽璐璐＋輕厚塗、地圖小人 `2.5–3 頭身微 Q 日系戰棋比例`**，步行 `190×240`／騎乘 `256×240`、腳底／蹄底貼齊 `y=240`）＋**`ayaka` 與試畫 B 版 `valhart`（及已翻新基準角）作為風格基準（Anchor）**。
   - Ch.03 起嚴守 **4A 素材新舊分治**（嚴禁新增 >8 KB Base64 寫入 `src/assets/*.ts`，一律外部 `public/assets/**/*.webp`）；交件 PR 必附 **3 張送審聯絡表**（`review_01_characters.png` 含新角與既定基準角〔如 `ayaka`／B 版 `valhart`／蒼真／澪／巴頓〕並排立繪及**地圖小人同基線合照**、`review_02_battle_bgs.png`、`review_03_sprites_frames.png`，詳見 `docs/QA_PLAYTEST_SPEC.md` §五），供總監（Gemini 網頁版）審核畫風、比例、線條與武器無誤後方可合併。
5. **測試、素材與授權 CI 鐵律**
   - 單元測試嚴禁讀取本地 `art-src` 等未入倉二進位檔（否則會擋 GitHub Pages 部署）。
   - 新增任何 `docs/*.md` 時，**必須同步登記於 `docs/README.md` 與 `docs/SPEC_AUTHORITY_INDEX.md`**，否則 `stage115` CI 紅燈。
   - 新增音樂／音效僅限**魔王魂（maou.audio）**來源，禁合成替代，並同步更新 `public/assets/audio/LICENSES_AUDIO.md`。
6. **小步驗證才交件**
   - 只執行 `docs/CURRENT_TASK.md` 分配給自己角色的任務，禁止順手重構無關檔案。
   - 交件前必須確保 `npm test` 與 `npm run build` 全綠。

## 5. QA 測試強制規範

- 凡執行任何章節測試、實機 QA、截圖驗收或回歸檢查前，**必須先完整讀取 `docs/QA_PLAYTEST_SPEC.md`**，並嚴格遵守八大鐵律與 A–J 必拍清單。
- 轉派任務給 Browser Subagent 時，派工指令必須明確寫出「本次只測第 X 章」、維持「動畫 ON（收尾才抽測 OFF）」與字母檔名（`qa_a_`～`qa_j_`），嚴禁簡寫省略步驟。
