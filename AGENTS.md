# Project Rules & Multi-AI Workflow（《異界流放戰記》SRPG-Sword）

> 本檔為所有 AI Agent（Antigravity PC 版、Muse 網頁版、Claude 等）開新 Session 時的唯一常駐憲法。
> 開工前必讀本檔、`docs/SPEC_AUTHORITY_INDEX.md` 與 `docs/CURRENT_TASK.md`。

## 1. 專案技術棧與 CI
- **技術棧**：Vite 6 + TypeScript 5.7 + PixiJS v8 + Vitest；UI 採 HTML/CSS 疊加（`index.html` + `src/main.ts`）。
- **自動化部署與防線**：Push 至 `main` 由 `.github/workflows/pages.yml` 自動執行 `npm ci && npm test && npm run build` 並發布至 GitHub Pages。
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

## 4. 六大開發鐵律

1. **協作同步鐵律（防覆蓋）**
   - 任何批次開工前與推送前，**必先拉取／比對遠端 `main` 最新 commit**；嚴禁以舊本地檔或 snapshot push 整檔覆蓋遠端變更。
   - 外包（Muse）一律從最新 `main` 切出 `feat/muse-xxx` 發 PR，由主程檢查 Files Changed 與 CI 後再合併。
2. **規格交叉核對鐵律（防畫錯／做錯）**
   - 動角色、武器、關卡、美術前，必須先讀 `docs/SPEC_AUTHORITY_INDEX.md` 施工前核對清單，同時核對 `CHARACTERS_43.md`、`APPEARANCE_EVOLUTION_42.md`、`SKILLS_42.md`、`WEAPONS_SPEC.md`、`WEAPON_STYLE.md`、`STYLE_LOCK.md`、`LEVEL_DESIGN_CH02_14.md` 與 `data/`。
   - **已定案直接施工**，禁止把已定案事項推回「待總監裁決」。
3. **規格缺漏提問單鐵律（禁止腦補設定）**
   - 僅三種情況停下詢問總監：**規格衝突、規格／劇情缺漏、明顯錯誤**。
   - 嚴禁自行腦補劇情、私改核心介面或擅選一邊；必須輸出標準【規格缺漏提問單】（附檔案＋行號、影響範圍、2 個建議選項與推薦項），由總監（Gemini 網頁版）與使用者拍板後，交由主程落盤入庫。
4. **畫風鎖定與並排對照鐵律（防畫風漂移）**
   - 正式角色／場景美術固定由單一畫師管道（Muse）產出。
   - 生圖必同時綁定 `docs/STYLE_LOCK.md`（低飽和重度戰記厚塗、地圖小人 3.5–4 頭身）＋**已驗收原六角／Ch.02 成品圖作為風格基準（Anchor）**。
   - Ch.03 起嚴守 **4A 素材新舊分治**（嚴禁新增 >8 KB Base64 寫入 `src/assets/*.ts`，一律外部 `public/assets/**/*.webp`）；交件 PR 必附 **3 張送審聯絡表**（`review_01_characters.png` 含新角與既定原六角〔如蒼真／澪／巴頓〕並排立繪及**地圖小人同基線合照**、`review_02_battle_bgs.png`、`review_03_sprites_frames.png`，詳見 `docs/QA_PLAYTEST_SPEC.md` §四），供總監（Gemini 網頁版）審核畫風、比例、線條與武器無誤後方可合併。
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
