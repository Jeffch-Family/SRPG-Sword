# Current Task（目前工單與交接單）

- **目前階段**：Milestone — **Ch.05《斷罪的十字路》Step 0 藍圖落盤與 Wave 3A 核心引擎開發（`W3-01`～`W3-04`）**
- **上一階段成果（Ch.01–Ch.04 封板 PASS＋PR #53–#56 全綠合併）**：
  - **PR #46–#52**：完成 Ch.04《黎明堡之夜》完整實裝、151 份外部 WebP 資產、5 張原生 `2560×720` 2W 戰鬥全景、實機 QA 4 項拋光修復與雙軌地圖小人比例守衛（`stage134`–`stage135`）。
  - **PR #53–#56**：完成全規格書總同步（`QA_PLAYTEST_SPEC.md` 9 項盲區檢查＋5 大區域人物比例全檢）、重甲騎乘誤判小修、Ch.01–Ch.04 全 15 張 3.5 頭身地圖小人統一重繪入庫（總監 15/15 PASS）、以及全作 6 級體型比例規格與 Ch.05 邪眼＋魔獸巨人規格鎖定（`main` `6b6b554`，658/658 全綠）。
- **本輪目標**：完成 Step 0（Ch.05 26×18 配置藍圖與基礎資料落盤），並依序交付 **Wave 3A 四張引擎工單（`W3-01`～`W3-04`，對應 `stage136`～`stage139`）**；同步啟動 Muse `feat/muse-ch05-art` 美術批次與 4 份對話 JSON 製作，待總監美術終審 PASS 後合流完成 Ch.05 正式組裝與實機 QA。

---

## 【共用紅線（所有工單必守）】
1. **素材新舊分治（4A）**：Ch.03 起嚴禁將 **>8 KB 之 Base64 圖像字串**寫入 `src/assets/*.ts` 或 JS/TS Bundle（小型內聯 UI SVG 除外），所有新立繪／小人／戰鬥幀／CG／底圖一律走外部 WebP。
2. **向後相容**：保持 Ch.01–Ch.04 舊存檔讀取（`normalizeCampaign()` 缺省補齊）與既有關卡（含 `wall` 不可停留）完全相容零回歸。
3. **小步獨立 PR 與測試防線**：每張工單獨立分支、獨立 PR、附對應 `stage1XX` 測試，並通過 `PR CI Check`（`npm ci && npm test && npm run build`）。
4. **實機 QA 與美術送審標準（自 Ch.05 起全面套用）**：
   - 美術批次（Muse）交付外部 `.webp` 打包檔＋**3 張聯絡表**（`review_01_characters.png` 含**地圖小人同基線合照**、`review_02_battle_bgs.png`、`review_03_sprites_frames.png`）。
   - 實機瀏覽器 QA（Antigravity PC）依 `docs/QA_PLAYTEST_SPEC.md` 執行八大鐵律＋P1/P1.5/P2 分級盲區檢查＋五大區域人物比例全檢，產出 **`chXX_qa_overview.png`** 交 Gemini 總監獨立終審 PASS。

---

## 【本輪工單：Ch.05《斷罪的十字路》與 Wave 3A】

### 【主程任務】（Antigravity PC 版｜逐單獨立分支 PR，CI 全綠合併 `main`）
- [x] **Step 0｜規格與基礎資料落盤（`docs/ch05-blueprint-and-data`）**：
  - 將總監定案之《Ch.05 斷罪的十字路 26×18 詳細配置藍圖》附加至 `docs/LEVEL_DESIGN_CH02_14.md` §六並同步 `docs/SPEC_AUTHORITY_INDEX.md`、`docs/CURRENT_TASK.md`。
  - 基礎資料先行落盤：`data/terrain.json` 新增 `cliff`（`flying: 1`，其餘 `99`，不動既有 `wall`）、`data/items.json` 新增 `angelic_robe`（永久 MaxHP +5）與 `starsteel`（鍛冶素材）、`data/classes.json` 新增 `supply_cart`（無 `mounted` 弱點 trait）、`singer`、`pegasus_knight`、`berserker`、`monster_giant`。
- [x] **`W3-01`｜四陣營回合流與 AI 接線（`feat/w3-01-four-factions`，`stage136`）**：
  - 實作 `player`（藍）→ `ally_npc`（綠）→ `enemy`（帝國・紅）→ `enemy2`（魔王軍・紫）四階段回合狀態機、陣營橫幅與空陣營自動略過（Ch.01–04 零回歸）。
  - 接線 `third_party_hate`（帝國與魔王軍實戰互打＋動態仇恨加成，同時威脅我方與馬車）與 `ally_npc_escort`（3 台 `supply_cart` 遇阻繞行朝南側 `E` 脫出，不主動攻擊）。
- [x] **`W3-02`｜歌姬 `song` 再行動指令（`feat/w3-02-singer-react`，`stage137`）**：
  - 水瀨琴音（`kotone`）相鄰已行動友軍顯示「歌唱」指令；恢復行動權、**每回合每人限 1 次**（禁歌姬套娃）、固定 **15 EXP**、掛接聲波環演出與既有 SFX 自動降級。
- [x] **`W3-03`｜複合勝敗條件、三將撤退與新武器／商店入庫（`feat/w3-03-ch05-rules-weapons`，`stage138`）**：
  - 勝利：≥1 台 `supply_cart` 抵南側 `E` 且剩餘存活馬車皆脫出，**或** `makoto`/`onizuka`/`barto` 三將全撤退；敗北：主角陣亡、3 車全滅、或 `kotone` 入隊前陣亡。
  - 三將撤退：戰鬥結算 `hp <= Math.floor(maxHp * 0.25)`（含單擊歸 0）強制鎖 HP=1 → 播撤退台詞 → 離場並結算一般掉落（不含專武）。
  - 3 車全存獎勵 `angelic_robe`＋`1500G`；實作 `hammer` 對重甲特效／SVG／砸擊演出；入庫 `ogre_smash`、`clear_song`、`dawn_tuning_staff`、`zanbato` 與三將武器；Ch.05 商店上架對齊 `WEAPONS_SPEC.md`（嚴禁 `hammer`/`whip`，`naginata` 維持前 3）。
- [x] **`W3-04`｜飛行移動、6 級體型實戰對接與 Ch.05 骨架（`feat/w3-04-flying-scale-ch05`，`stage139`）**：
  - `flying`（`marcus`/`evil_eye`/`harpy`）無視 `cliff`（`#`）與河川（耗 1），可直取 `(23,2)` 星鋼寶箱。
  - 實戰對接 6 級體型：天馬 `marcus`（地圖 `104px`＋輕微浮動／戰鬥 `356px`）、`ogre_beast`（戰鬥 `1.32×`／`362px`，HUD 頂部留白 ≥ 48px 不裁切血條）、`evil_eye`（戰鬥 `y=290` 懸空＋地圖地面陰影）。
  - 預備 `data/chapters/chapter05.json` 骨架與 `?qa=1` 跳關測試（待 Muse `feat/muse-ch05-art` 總監 PASS 後完成最終組裝）。

### 【外包任務】（Muse AI Agent 網頁版｜獨立分支 `feat/muse-ch05-art` 發 PR，二進位由 Antigravity 代推入庫）
- [x] **7 名新角色／魔物外部 WebP 全套**（立繪 `864×1152`、臉部 `256×256`、3.5–4 頭身地圖小人、戰鬥 8 幀 `512×320`）：
  - 我方：`kotone`（C08 水瀨 琴音）、`marcus`（C21 馬庫斯，天馬騎乘）
  - 敵方 Boss：`makoto`（C29 一條 誠）、`onizuka`（C30 鬼塚 剛）、`barto`（C39 巴爾托，含 `strike.webp` 頂端 1px 細線清理）
  - 魔物／敵兵：`evil_eye`（異形邪眼，懸空 `y=290`）、`ogre_beast`（魔獸巨人，寬體巨獸）；`imperial_cavalier` 共用帝國騎兵模板
- [x] **簡化友軍單位 `supply_cart`（補給馬車）**：地圖小人 `256×240`＋基礎待命／受擊呈現（不主動攻擊，可簡化戰鬥幀）
- [x] **3 張大型場景外部 WebP**：`bg_ch05_map.webp`（`3120×2160`，`26×18` 落格精準）、`bg_ch05_battle_canyon.webp`（原生 `2W` `2560×720`，地平線 `y=562/720`）、`bg_ch05_canyon_crossroads.webp`（`1280×720` 過場 CG）
- [x] **4 份對話 JSON**：`data/dialogues/ch05_opening.json`、`ch05_marcus_kotone.json`、`ch05_boss_retreat.json`、`ch05_ending.json`（含 `bg`/`bgm`/`sfx` Cue，對齊 `docs/scripts/ch05_crossroads.md`，PR #57 合併）
- [x] **必附 3 張送審聯絡表**：`review_01_characters.png`（含基準尺與**地圖小人同基線合照**）、`review_02_battle_bgs.png`（含 `y=78%` 地平虛線）、`review_03_sprites_frames.png`（總監複審 ALL PASS）

### 【驗收標準 AC】（Gemini Neon 網頁版 獨立終審）
- [x] Step 0 與 Wave 3A（`W3-01`～`W3-04`）各 PR 均附對應 `stage136`～`stage139` 測試，且 `npm test`、`npm run build`、`stage107`/`stage114`/`stage115` 與 GitHub Actions CI 全綠。
- [x] Muse `feat/muse-ch05-art` 3 張聯絡表與 v3 修正包經總監核對畫風、武器（鬼塚槌、巴爾托斧、琴音音叉杖、馬庫斯天馬槍）與 6 級比例 **ALL PASS**，83 份外部 WebP 由 Antigravity 代推入庫並完成 `W3-04` 最終組裝。
- [ ] Ch.05 最終組裝後由 Antigravity PC 跑完 `docs/QA_PLAYTEST_SPEC.md` 實機 QA 並交付 `ch05_qa_overview.png`，經總監獨立終審裁定 **PASS**。

---

## 【交接備忘 / 已完成歸檔】
- **Wave 1 全部完成（PR #22～#27，`stage117`–`stage122`）**
- **Ch.03 美術與關卡組裝完成（PR #28～#32，`stage123`）**
- **QA 設施與 Ch.01–Ch.03 P0 修復全部完成（PR #36、#43，`stage124`/`stage126`/`stage133`）**
- **Wave 2 核心引擎全部完成（PR #35、#37～#42、#44，`stage127`–`stage132`）**
- **Ch.01–Ch.04 封板 PASS（PR #45–#56，`stage134`–`stage135`）**：
  - [x] 210 份外部 WebP 資產入庫＋Ch.01–Ch.04 全 15 張 3.5 頭身地圖小人統一重繪 PASS
  - [x] Ch.01–Ch.04 共 5 張原生 `2560×720` 2W 戰鬥背景與 2 張過場 CG 全線接通
  - [x] 全作 6 級體型比例雙軌制（CI 硬紅線＋同基線並排圖）上線
- **延後排程**：
  - `LEVEL_DESIGN_CH02_14.md` 中 Ch.06–Ch.14 逐章藍圖
  - `#26-A-legacy`（Ch.01–Ch.02 既有 Base64 外部化）
  - Ch.00 序章實作（Ch.05 前後或 Beta 封板前由製作人拍板）
  - 桌機網頁版多視窗適配（`docs/UI_STYLE_GUIDE.md` §5.2）
