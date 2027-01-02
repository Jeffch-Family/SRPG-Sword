# Current Task（目前工單與交接單）

- **目前階段**：Milestone — **Ch.01–Ch.08 封板串接主線（副標 `Ch.01–08`｜`JS err=0`）｜Wave 5B 完工｜全作 50/50 B 版統一｜下一階段：Ch.09《黎明堡陷落與反擊》盤點與藍圖定案**
- **上一階段成果（Ch.01–Ch.08 封板串接主線＋Wave 3B/4A/5A/5B＋全作 50/50 B 版統一）**：
  - **PR #70–#72**：Act 1（Ch.01–Ch.05）串接主線 `CHAPTER_ORDER`、W3B-01 完工、`mio` 戰鬥 8 幀修正受 `PUBLIC_SPRITE_OVERRIDES` 保護、`AGENTS.md` §3.5 資產真值表補齊。
  - **PR #74–#77（Wave 3B）**：`W3B-02`（成長／BEXP／演習／`data/forge.json`／經濟與 Wlv 校準）、`W3B-03`（點名簿＋宿敵命運線／擊破星／28 組固定 3 格支援／室內騎兵懲罰）、`W3B-04`（iOS `GainNode`／43 個 SE `.mp3`／切頁靜音／設定滑桿與標題 Credits）。
  - **PR #78–#83（Wave 4A＋Ch.06 L1.5/L2 QA）**：Ch.06 外部美術與對話入庫、`W4-01`–`W4-04`、`scripts/check-sprite-metrics.mjs` L1 像素 CI、L1.5 BFS 可達性修復（`stage150`）、`propLayer` 插畫互動物件與貼圖快取毒化修正，獲總監 L3 條件式 ALL PASS。
  - **PR #84–#85（4 項實機視聽與地圖修正＋全文件同步）**：Ch.01 要塞底圖保護與 `plainFortress` 路由、6/6 章節獨立 BGM＋雙槽無縫循環、零黑幀轉場與 `keepAtmo` 連戰防崩潰、武器打擊音效分流與 10 檔戰鬥 SE 柔化重壓製；17 份權威文件 P0–P2 全同步。
  - **Ch.06 封板與完售收尾（PR #86 `44742c0` `stage152`＋PR #87 `4492f52` `stage153`）**：補齊 `public/favicon.svg`／`public/favicon.ico`（消除 3 筆 `/favicon.ico` 404 → **`JS err=0`**）、修正 `844×390` 頂欄 `#gold-bar`／`#party-toggle`／`#turn-banner` 重疊、串接 `chapter06` 至 `CHAPTER_ORDER`、補齊 `CHAPTER_PAR_TURNS.chapter06 = 14` 並將標題副標更新為 `Ch.01–06`；並補齊時光回溯還原鐵柵門／潛行警戒／地形／已觸發增援、奧蕾莉亞 `💬` 頭頂浮標與目標欄提示、Ch.06 邊境演習預設，以及根目錄 `README.md` 與 `public/manifest.json` 同步。
  - **Ch.07 封板與 L2/L3 終審 PASS（PR #88–#97）**：
    - Wave 5A（Step 0 **#88** `b4147d5` → `W5-01` **#90** `43bb714` → `W5-02` **#91** `edb49b2` → `W5-03` **#92** `2612a96` → `W5-04` **#93** `080b344`）＋ Muse **PR #89** `9dfbb9c`（5 份對話 JSON）＋ 36 份外部 WebP 接線 **PR #94** `c5b3332`。
    - L2 實機 QA 熱修：**PR #95** `536e841`（清場 `#forecast`/`#unit-detail`/`#confirm-modal` 殘留浮層）、**PR #96** `dc3bfe6`（修正 `BattleScene.hide()` 銷毀 `bgLayer` 後 `relayout()` crash，並於結算畫面恢復 `bgm_victory.mp3`）。
    - **L2 實機 QA 指標（`?qa=1` 正式建置，A–J 全過）**：`console_errors=0`、`page_errors=0`、`HTTP>=400=0`、`broken_imgs=0`、`audio_errors=0`、`min_brightness_overall=70.8`（0 黑屏）；`__battlePerf` 近戰 `gateMs=0 / firstFrameMs=9 / gateCached=true`、遠程弓 `gateMs=0 / firstFrameMs=2 / gateCached=true`（`arrowHit=true`、`clash=false`）；**148 檔／764 測試全綠**（封板 PR #97 `42ba7a0` 同步驗證）。
    - **總監 L3 終審裁決（2027-01-02）：Ch.07 正式 PASS**，核准串接 `chapter07` 至 `CHAPTER_ORDER`、標題副標更新為 **`Ch.01–07`**，並順手將 `ch07GranaryVillage` 改指 `bg_ch07_battle_plains.webp`（避免 A1 開場提前露出跪地葛雷姆）。4 項次要視覺備註（A1 複用營地背景、H1 既有戴盔頭像、D 徽章間距略緊、I3 手機 `?qa=1` `DEBUG` 鈕重疊）均不擋關。
  - **Ch.08 封板與 L2/L3 終審 PASS（PR #106–#113＋Ch.08 封板 PR）**：
    - Wave 5B（Step 0 **#106** `9bb3c8d` → `W5B-01` **#107** `256f018` → `W5B-02` **#108** `ff9d52a` → `W5B-03` **#110** `38adb67` → `W5B-04` **#111** `8eda5a7`）＋ Muse **PR #109** `b0c2187`（5 份對話）＋ **PR #112** `d1f9a4f`（64 檔 WebP、Batch 5B 舊內嵌退場達成 **50/50 B 版統一**、5 份對話接線、L1 CI 擴充）。
    - L2 實機 QA 熱修：**PR #113** `2d8a01b`（`gaius.wlv` `12 → 14` 合法裝備 `imperial_heavy_lance`，並於 `stage163` 新增全場非難民單位裝備合法性守衛）。
    - **L2 實機 QA 指標（`?qa=1` 正式建置，A–J 全過）**：`console_errors=0`、`page_errors=0`、`HTTP>=400=0`、`broken_imgs=0`、`audio_errors=0`（載入 `52` 筆音訊）；`__battlePerf` 近戰 `gateMs=0 / firstFrameMs=5`、遠程弓 `gateMs=0 / firstFrameMs=3`（`arrowHit=true`、`clash=false`）、動畫 OFF `gateMs=0 / firstFrameMs=1`；亮度 `minAvg=72.56–97.76`（0 黑幀）；`FLAG_RIVAL1_CH08_TALK=true`、`visitedVillages=["ch08_supply_station"]`、Turn 3 `roland` 登場、中斷存檔重載無殘留；**154 檔／795 測試全綠**。
    - **總監 L3 終審裁決（2027-01-02）：Ch.08 正式 PASS**，封板 PR #114 `473d67c` 順修 3 項純資料細節（`ch08_opening.json` 移除變數名、`ch08_roland_arrive.json` 移除 `Turn 3 援軍事件——`、`refugee` `baseMov`／`baseStats.mov` `4 → 2` 拉高護送張力至 Turn 3–4），並正式串接 `chapter08` 至 `CHAPTER_ORDER`、標題副標更新為 **`Ch.01–08`**。
  - **QA 工具化與全章 L1 守衛（PR B）**：入倉共用 Playwright 腳本 `scripts/qa-playtest.py`（支援 `--chapter`／`--only=` 單格重拍與 ~20 行摘要）、`scripts/compose-qa-overview.mjs` 與範例 `scripts/qa-configs/chapter08.json`；新增 `tests/stage164_global_l1_guards_and_qa_tooling.test.ts`（全章裝備合法性守衛＋全對話 `speaker`/`bg`/`bgm`/`sfx` 守衛，凍結 4 筆歷史例外不強改舊劇情）；修訂 `docs/QA_PLAYTEST_SPEC.md` 納入零讀圖原則、單格重拍、工作階段拆分與 `--reporter=dot` 降噪紅線。
- **目前待辦／低優先追蹤清單**：
  - **本輪總監拍板裁決（2026-12-31 定案，Q1–Q3 皆選項 A）**：
    - ① `valhart` 維持騎乘版（`great_knight` / `movType: mounted` / `mov: 7` / `mapSpriteHeight: 104` / `RIDER_HEAD_HEIGHT: 292`），已同步更新 `ROSTER_ID_MASTER.md`、`CHARACTERS_43.md`、`APPEARANCE_EVOLUTION_42.md` 與 `LEVEL_DESIGN_CH02_14.md`。
    - ② 背景檔名以 `bg_ch07_battle_plains.webp`、`bg_ch07_granary_camp.webp` 為準（已同步 `MAP_BG_SPEC.md`），並登記 4 個對話 `bg` 鍵複用（`ch07GranaryCamp` → `bg_ch07_granary_camp.webp`；`ch07GranaryVillage`〔封板 PR 微調〕／`ch07WestBridge`／`ch07SouthHill` → `bg_ch07_battle_plains.webp`）。
    - ③ 正式解除 `imperial_cavalier -> tsukasa` 權宜別名，登記 `imperial_cavalier`（`104`）、`ayaka`（`82`）、`valhart`（`104`）並納入 `scripts/check-sprite-metrics.mjs` L1 像素 CI。
    - ④ **Q1–Q3 選項 A 對話定案**：核可瓦爾哈特交戰台詞（`ch07_boss.json`）、`ch07_veterans_talk.json` 全播三句（巴頓／艾琳娜／瓦爾哈特，已對齊 `triggerVeteransValhartFlag` 鍵名）、5 份正式檔名落盤：`data/dialogues/ch07_opening.json`、`ch07_ayaka_arrive.json`、`ch07_veterans_talk.json`、`ch07_boss.json`、`ch07_ending.json`。
  - **全作 B 版日系美術規格升級（2027-01-02 總監拍板，雙軌並行）**：
    - 自 Ch.08 起全面採用 **B 版規格**，立繪／頭像定案「**日系賽璐璐＋輕厚塗**」（基準：`ayaka` 與試畫 B 版 `valhart`，俐落輪廓、披風紅飽和度與鎧甲高光略壓 10%）；地圖小人全面升級為 **`2.5–3 頭身微 Q 日系戰棋比例`**（騎乘坐騎同步微 Q 化，步行 `190×240`／騎乘 `256×240`、腳底／蹄底貼齊 `y=240` 且武器不低於 `y=240`、騎乘實體居中保留左右安全邊距）；`mapSpriteHeight`（步行 `81–84`、騎乘 `104`）維持不變。
    - **Ch.01–07 既有 49 組角色分 5 批全面翻新**（僅覆蓋 `portraits/`、`face/`、`map/`，不動 8 幀戰鬥精靈與程式邏輯），與 Ch.08+ 開發雙軌並行、互不阻塞。
      - **[x] Batch 1（10 組、30 檔 WebP，總監 PASS 入庫，PR #99 `0b2a328`；補裁置中 `face/` 已覆蓋）**：`valhart`、`imperial_cavalier`、`kai`、`mio`、`shiori`、`barton`、`elena`、`saku`、`ren`、`tsukasa`；已於 `NEW_PORTRAITS` 解除 `kai`/`mio`/`barton`/`shiori` 舊內嵌覆寫、於 `scripts/extract-assets.mjs` 加入 `PUBLIC_{MAP,FACE,PORTRAIT}_OVERRIDES` 防 build 舊 base64 覆蓋，並於 `NON_BATTLE_MAP_CHARS` 登記 `shiori` 地圖小人。
      - **[x] Batch 2（10 組、30 檔 WebP，總監 PASS 入庫，PR #100 `2349901`；補裁置中 `face/` 已覆蓋）**：`marcus`、`kotone`、`hayato`、`kenta`、`noah`、`aurelia`、`reina`、`dominic`、`riku`、`suzu`（無 `heroPortraits.ts` 與舊 base64 重疊）。
      - **[x] Batch 3（10 組、30 檔 WebP，總監 PASS 入庫，PR #103 `d336f8a`）**：`barto`、`boss_garem`、`gareth`、`lilith`、`makoto`、`mars`、`nia`、`onizuka`、`sister_mio`、`viktor`；已解除 `nia`/`sister_mio`/`boss_garem` 舊內嵌／`grahamPortrait` 覆寫並加入 `PUBLIC_{MAP,FACE,PORTRAIT}_OVERRIDES`（累計 **Batch 1–3 共 30 組、90 檔 WebP** 已入庫；僅 `lise` 仍暫留 `HERO_PORTRAITS`）。
      - **`face/*.webp`（`256×256`）硬性置中規範（2027-01-02 總監補充，PR #102 `7af4e61`）**：已寫入 `STYLE_LOCK.md`／`ART_STYLE_GUIDE.md`／`QA_PLAYTEST_SPEC.md`（由 `864×1152` 立繪裁切、`x ≈ 128 ±8px`、下緣貼齊 `y=256`、禁單側留白偏邊與硬平移懸空切邊），並於 `scripts/check-sprite-metrics.mjs` 加上 `256×256`/`y=256` 檢查與非阻斷重心 warning 遙測；Batch 1–3 全數 30 張補裁置中 `face/*.webp` 已覆蓋入庫。
      - **[x] Batch 4（10 組、30 檔 WebP，總監 PASS 入庫，PR #104 `ccc9ce6`）**：`soldier`、`enemy_archer`、`enemy_mage`、`brigand`、`imperial_cleric`、`demon_warrior`、`demon_shaman`、`demon_archer`、`demon_dark_knight`、`harpy`；已將 `soldier`/`enemy_archer`/`enemy_mage`/`brigand` 由舊 Vite 靜態 import 改指外部 `assets/portraits/<id>.webp` 並加入 `PUBLIC_{MAP,FACE,PORTRAIT}_OVERRIDES`（累計 **Batch 1–4 共 40 組、120 檔 WebP** 已入庫；僅 `lise` 仍暫留 `HERO_PORTRAITS`）。
      - **[x] Batch 5（6 組魔物、18 檔 WebP，總監 PASS 入庫）**：`dark_wyvern`、`dire_wolf`、`evil_eye`、`jail_spider`、`ogre_beast`、`skeleton`（無舊 base64 重疊；`evil_eye` 浮空陰影 `190×240 / opaqueH=234px`、`jail_spider` `256×240 / opaqueH=70px` 雙通過 L1 實圖量測 CI；累計 **Batch 1–5 共 46 組、138 檔 WebP**，加原 B 版基準 `ayaka` 與補給馬車物件 `supply_cart` 共 `48/50`）。
      - **[x] Batch 5B（2 組、6 檔 WebP，總監 PASS 入庫；達成全作 `50/50` B 版統一）**：`lise`（Ch.01 莉瑟）與 `silas`（Ch.02 賽拉斯）；已解除 `HERO_PORTRAITS.lise`／`ch02Art.ts` 舊內嵌覆寫並補入 `PUBLIC_{MAP,FACE,PORTRAIT}_OVERRIDES`（不動 8 幀戰鬥精靈）。
  - **已紀錄低優先修繕點（另開工單處理，不擋主線）**：① `dominic`（男祭司）詳情頁轉職線誤套女性「修女」標籤且 `☆☆鎖魂魔典 E` 徽章略擠；② 瓦爾哈特詳情 `☆☆舊土巨劍 E40/40` 徽章間距略緊；③ 5 首新 魔王魂 BGM 待製作人／總監實聽確認。

---

## 【本輪工單：Ch.08《雙星墜落・大平原會戰》與 Wave 5B（已封板 PASS）】

> **總監核發 4 項 SSOT 拍板（2027-01-02，全採選項 A）＋ `tsubasa (24,3)` 補充裁決**：
> 1. **`chapter08` 商店**：`armory` 前 3 格含 `naginata`（`["silver_naginata"(2), "naginata"(3), "steel_halberd"(2), "steel_sword"(3), "steel_lance"(3), "steel_axe"(3), "steel_bow"(2), "fire_tome"(2), "mend_staff"(2)]`，嚴禁 `hammer`/`whip`/`ice`）；道具屋 `vulnerary`(5)、`elixir`(2)、`chest_key`(2)、`revive_potion`(1, `classicOnly`)；`silver_wind_tome` 與 `radiance_tome` 改由敵軍 #8、#11 必掉。
> 2. **戰場 `(4,14)`**：採既有 `villages` 機制實裝為「前線軍需站」，踏上免鑰匙一次領取 `elixir`。
> 3. **`marshal`（蓋烏斯）**：步行重甲大元帥（`movType: "armored"`、`baseMov: 5`、`usableWeapons: ["lance", "sword"]`、`traits: ["armored"]`、畫幅 `190×240`／`mapSpriteHeight: 84`）。
> 4. **撤退保護與複合勝利**：`tsukasa`/`gaius`/`makoto`/`tsubasa`/`saku`/`homura` 一律開 HP 歸零擊退撤退保護；`barto` 鎖定 **Ch.08 戰死（無撤退保護，必掉 `beast_bone_axe`）**；`tsubasa (24,3)` 取代原帝國收縮第 1 波 `imperial_pegasus (24,3)`；複合勝利＝`≥1 組難民撤離 AND 擊破任一翼主將（tsukasa/gaius/saku/homura/barto）`；6 組難民全存活獎勵 `first_sun_tachi`；難民全滅敗北。

### 【主程任務】（Antigravity｜逐單獨立分支 PR，CI 雙綠 squash merge 進 `main`；**已通過 L3 終審並封板串接 `CHAPTER_ORDER`／`Ch.01–08`**）
- [x] **Step 0｜Ch.08 30×20 藍圖與工單落盤（`docs/ch08-blueprint-and-workorders`）**：寫入 `docs/LEVEL_DESIGN_CH02_14.md` §九、更新 §二狀態、`docs/SPEC_AUTHORITY_INDEX.md`、`docs/WEAPONS_SPEC.md` 與 `docs/CURRENT_TASK.md`（基準確認：150 檔／777 測試全綠、`check:sprites` PASS）。
- [x] **`W5B-01`｜Ch.08 基礎資料（`wyvern_rider` 等 4 新職、9 把新武器／`halberd` tags、`silver_naginata` 鍛冶、`chapter08` 商店）**（PR #107 `256f018`，`stage160`）
- [x] **`W5B-02`｜Ch.08 專屬規則（雙宿敵全 AI 避開難民、HP 歸零擊退撤退保護、`FLAG_RIVAL1_CH08_TALK`／`FLAG_RIVAL2_CH08_REN_TALK` 雙保險）**（PR #108 `ff9d52a`，`stage161`）
- [x] **`W5B-03`｜護送 6 組難民複合勝敗、追擊難民 `objective_hunter`、Turn 3/6/9 收縮、6/6 全存活獎勵（☆初陽太刀）與 Turn 3/6/7 援軍**（PR #110 `38adb67`，`stage162`）
- [x] **`W5B-04`｜Ch.08 角色／技能／資產登記、`data/chapters/chapter08.json` 組裝、`?qa=1` Lv.17、L1.5 BFS/平衡 CI、L2/L3 終審封板**（PR #111 `8eda5a7`、`stage163`、PR #112 `d1f9a4f` 64 檔 WebP 與 5 對話接線、PR #113 `2d8a01b` `gaius.wlv=14` 熱修；**封板 PR 順修 3 項 JSON 並正式串接 `CHAPTER_ORDER` 與 `Ch.01–08` 副標**）

### 【平行外包任務】（Muse AI Agent 網頁版｜`feat/muse-ch08-art`，PR #109 `b0c2187`＋64 檔 WebP 總監終審 PASS 已入庫）
- [x] **Batch 5B 舊主角補完（2 組、6 檔 WebP）**：`lise`、`silas`（各 `face`/`map`/`portraits`）。
- [x] **Ch.08 新角色／單位（5 組，55 檔 WebP，各含 `face`/`map`/`portraits`＋`sprites/<id>/t1/` 8 幀）**：`roland`（飛龍騎 `wyvern_rider`）、`tsubasa`（桐生 翼，天馬騎）、`gaius`（蓋烏斯，步行重甲大元帥 `marshal` `190×240`）、`homura`（真田 炎）、`imperial_pegasus`（帝國天馬騎士）；難民 `refugee` 複用 `captive` 不出圖。
- [x] **Ch.08 大型背景（3 檔 WebP）**：`public/assets/bg/bg_ch08_map.webp`、`bg_ch08_battle_plains.webp`、`bg_ch08_great_plains_cg.webp`。
- [x] **Ch.08 對話 JSON（5 檔，`data/dialogues/`）**：`ch08_opening.json`（已對齊 `#106` 複合勝利摘要）、`ch08_roland_arrive.json`、`ch08_kai_tsukasa_talk.json`（`FLAG_RIVAL1_CH08_TALK`，含 `tsubasa` 插話）、`ch08_ren_saku_talk.json`（`FLAG_RIVAL2_CH08_REN_TALK`）、`ch08_ending.json`（含難民全存活頒發 `first_sun_tachi` 分支）。
- [x] **3 張送審聯絡表**：`review_01_characters.png`、`review_02_battle_bgs.png`、`review_03_sprites_frames.png`（總監 L3 美術終審 PASS）。

---

## 【本輪工單：Ch.07《舊土的鐵騎》與 Wave 5A】

### 【主程任務】（Antigravity｜逐單獨立分支 PR，CI 全綠 squash merge 進 `main`）
- [x] **Step 0｜Ch.07 26×18 藍圖與工單落盤（`docs/ch07-blueprint-and-workorders`，PR #88 `b4147d5`）**：
  - 將總監定案之《Ch.07 舊土的鐵騎 26×18 詳細配置藍圖》附加至 `docs/LEVEL_DESIGN_CH02_14.md` §八，並同步 §二狀態、`docs/SPEC_AUTHORITY_INDEX.md`、`docs/WEAPONS_SPEC.md` 與 `docs/CURRENT_TASK.md`。
  - SSOT 校對註記：① 第 10 列 `(14,10)` 為 `#` 牆格，Turn 9 民兵援軍 #3 對齊可通行格 `(13,10)`（佔格時 BFS 找最近空地）；② `concoction` 統一對齊 `data/items.json` 既有 `elixir`（`healAmount: 30`，×5），`silver_thunder` 為實裝鍵（原企劃名 `silver_thunder_tome`），`armory` 維持 `naginata` 排前 3 格且嚴禁 `hammer`/`whip`/`ice`。
- [x] **`W5-01`｜護糧複合勝敗、Turn 9 條件民兵援軍與村莊格免鑰匙領取（`feat/w5-01-granary-defend-village`，PR #90 `43bb714`，`stage154`）**：
  - 糧倉 `granary`（HP 80 / DEF 10 / RES 8 / MOV 0，`isStructure`、`cannotCounter`、`immuneToCrit`、`immuneToStatus`、**`cannotHeal` 不可受杖治療／地形回復**）；`defeat_boss_and_protect` 複合勝利、`barton+elena` 同時撤退／糧倉歸零敗北。
  - 支援事件條件 `unit_hp_below`（Turn 9 糧倉 HP < 40 觸發 3 名 `militia` 援軍於 `(11,10)`、`(12,11)`、`(13,10)` 含佔格空位 BFS）＋ `objective_hunter` 鎖定並攻擊敵對建築；村莊格免鑰匙一次領取（`(13,7)` `killer_axe`）與回溯還原。
- [x] **`W5-02`｜綾香防呆脫逃規則與 `FLAG_RIVAL3_CH07_VETERANS` 雙保險（`feat/w5-02-ayaka-escape-veterans-flag`，PR #91 `edb49b2`，`stage155`）**：
  - 綾香 Turn 3 未入隊前（`ally_npc`）遭擊倒時改判重傷脫逃（`escapeBeforeRecruit`：鎖 HP=1 離場、不 Game Over、不進經典 `deadUnits`、不鎖主線帳本），入隊後恢復正常單位規則。
  - `FLAG_RIVAL3_CH07_VETERANS` 雙保險：`barton` 與 `elena` 皆存活下，任一人與 `valhart` 相鄰「對話」或開戰前互斥觸發；補齊綾香／瓦爾哈特頭頂 `💬` 浮標與目標欄提示。
- [x] **`W5-03`｜瓦爾哈特待機相位／HP≤35% 撤退、6 把新武器、Ch.07 商店與銀斧鍛冶（`feat/w5-03-valhart-phase-weapons-shop-forge`，PR #92 `2612a96`，`stage156`）**：
  - 瓦爾哈特前 4 回合 `guard` 待機、Turn 5 轉 `aggressive`（`activateTurn`/`activateAi`），HP≤35% 鎖 1 撤退保護；`guard_bridge` AI 守橋。
  - 入庫 6 把新武器（`azure_flame_tome`、`oldland_greatsword`、`silver_axe`、`silver_thunder`、`killer_lance`、`killer_axe`）；新增 `data/shops.json` `chapter07`（`naginata` 排前 3、禁 `hammer`/`whip`/`ice`）與 `data/forge.json` `upgrade_steel_to_silver_axe`。
- [x] **`W5-04`｜Ch.07 資產登記、糧倉繪製、`chapter07.json` 組裝、`?qa=1` Lv.15 與 L1.5 BFS/平衡 CI（`feat/w5-04-ch07-assembly-l15-qa`，PR #93 `080b344`，`stage157`）**：
  - 登記 `ayaka`、`valhart`、`imperial_cavalier`（已解除 `tsukasa` 別名）、`granary`、`militia`、`ch07Map`/`ch07BattlePlains`/`ch07GranaryCamp` 與 4 個對話 `bg` 鍵、`granary-structure` 程式插畫繪製。
  - 組裝 `data/chapters/chapter07.json`、`QA_CHAPTER_TARGET_LEVEL.chapter07 = 15`、`CHAPTER_PAR_TURNS.chapter07 = 14`、5 份對話 JSON 接線、全圖 BFS 可達性與 L1.5 平衡 CI（嚴禁提前串接 `CHAPTER_ORDER`）。

### 【平行外包任務】（Muse AI Agent 網頁版｜`feat/muse-ch07-art` PR #89 `9dfbb9c`＋36 張 WebP 已通過總監 PASS 並入庫）
- [x] **角色補繪外部 WebP 全套（33 檔）**：`ayaka`（C10 藤堂 綾香）、`valhart`（C26 瓦爾哈特，騎乘版）、`imperial_cavalier`（通用輕騎兵正式版，已解除 `tsukasa` 別名）。
- [x] **3 張大型場景外部 WebP**：`bg_ch07_map.webp`（`3120×2160`）、`bg_ch07_battle_plains.webp`（原生 `2W` `2560×720`，`y=562` 零紅線）、`bg_ch07_granary_camp.webp`（`1280×720` 過場 CG，兼供葛雷姆 C36 卸盔過場）。
- [x] **5 份對話 JSON（總監 Q1–Q3 皆選項 A 核可）**：`data/dialogues/ch07_opening.json`、`ch07_ayaka_arrive.json`、`ch07_veterans_talk.json`（全播三句）、`ch07_boss.json`（核可瓦爾哈特交戰台詞）、`ch07_ending.json`。
- [x] **3 張送審聯絡表**：總監終審全數 PASS（免重繪）。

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
- [x] Ch.05 最終組裝後由 Antigravity PC 跑完 `docs/QA_PLAYTEST_SPEC.md` 實機 QA 並交付 `ch05_qa_overview.png`，經總監獨立終審裁定 **10/10 視覺 ALL PASS**（PR #64–#66 合併，CI 131 檔 / 681 測試全綠；`mars/t1/idle.webp` 紫邊修圖亦獲 PASS 入庫）。

---

## 【2026-12-28 總監定案（Q1–Q8）與 Wave 3B 工單】

### 步驟 1｜Ch.05 封板與主線串接
- [x] **Q8｜純文件規格總校正 PR**：落盤 Q1–Q8 拍板、清掉 10 處規格衝突、鎖定 6 核心主角美術紅線、`docs/QA_PLAYTEST_SPEC.md` 增列 **L1.5 平衡與經濟自動快檢** 與 **L1 實圖像素量測 CI**。
- [x] **Q1｜Ch.05 平衡熱修 ＋ 串接主線 `CHAPTER_ORDER`**（`stage141`）：`supply_cart` 改 `baseMov = 2`、鎖定 `kotone` 不自動脫出、`?qa=1` 跳關自動升至該章標準等級（Ch.05 基準 Lv.11），CI 全綠後正式將 `chapter05` 接進主線 `CHAPTER_ORDER`。

### 步驟 2｜Wave 3B 核心引擎與系統補完（每單獨立 PR＋單元測試，維持 CI 全綠）
- [x] **`W3B-01`｜Q4 戰場核心 UX 補完（最高優先，零新美術）**：頂部目標條＋`update_objective` 變更橫幅、全敵危險範圍、戰場交換（Trade）、結束回合防誤觸、每章 3 次時光回溯、地圖頭頂 `💬/🎁/毒改暗綠`、戰前預測補技能%／致死紅警／鎖 1 提示、行動端熱區 `>= 44×44px`（含整備頁 `844×390`）、魔物詳情卡隱藏 5 階人類進度條。
- [x] **`W3B-02`｜Q2 成長／演習／BEXP ＋ Q3 完整鍛冶／經濟重校**：上調基礎 EXP、修 `state.ts` 敵軍跨等重複疊加職業成長 Bug、導入過關 BEXP 與限量邊境演習關；落地 `data/forge.json`（武器修復／`flame_gem`・`starsteel` 合成／分解／`+2/+3` 綁素材）、壓低 Ch.02–05 雜兵掉金回 `18,000–24,000G`、重校 Wlv 門檻。
- [x] **`W3B-03`｜Q5 點名簿 UI ＋ Q6 武器擊破星與固定支援**：實裝據點《佐倉栞的點名簿＋宿敵命運線》UI；接通 `winPoints` 武器擊破星（★1–★3）、25–30 條固定劇情 3 格支援補正（無農度）、室內格騎兵移動懲罰；同步對齊 Ch.09/10/11–13 宿敵規則與 Ch.11x 必做外傳／Ch.14 雙軍 27 人排程。
- [x] **`W3B-04`｜Q7 iOS 跨平台音訊與授權頁**：改用 Web Audio `GainNode` 控音、全 43 個 SE 轉 `.m4a`/`.mp3`、補 `visibilitychange` 切頁靜音、設定頁音量滑桿與標題頁 Credits 彈窗。

### 步驟 3｜Act 2 開幕 — Ch.06《聖痕的真相》Wave 4A 工單（於 `W3B-02`～`W3B-04` 後無縫銜接）
- [x] **`W4-01`｜`healer` 敵方補師 AI**：實作敵方補師行為（優先治療射程內 HP% 最低且 `< 80%` 友軍；無傷患則站主力後方 2 格安全位）＋ Vitest 單元測試。
- [x] **`W4-02`｜潛行警戒、鐵柵開鎖／破壞與俘虜脫出**：實作 `stealthTurns` / `alertLineY`（`y <= 11`，Turn 1–2）、鐵柵 `D` 開鎖與破壞（`HP 25 / DEF 8 / 無法反擊`）、俘虜 `escape` AI 尋路至 `E` 點 `(10..13,16)` 離場與 6 人存活分級 BEXP 結算（全滅不 Game Over）。
- [x] **`W4-03`｜熔爐核心、超載倒數與雙保險旗標**：實作可破壞熔爐核心物件 `F` `(11,2)`（`HP 60 / DEF 10 / RES 8 / 無法反擊 / 免疫暴擊與異常`）、`turnLimit: 18` 超載倒數 HUD（Turn 15 起紅字閃爍）／敗北判定、以及 `FLAG_RIVAL4_CH06_MIO_CLASH` 雙保險觸發器（`ch06_mio_aurelia.json`）。
- [x] **`W4-04`｜L1 實圖像素量測 CI 與 `chapter06.json` 骨架**：實作 Q8 定案之「L1 實圖像素量測 CI 腳本」（量測 `public/assets/map/*.webp` 與 `sprites/*/*/idle.webp` 非透明邊界高度，驗證 3.5 頭身與小型魔物 `64–72px` 紅線並掛入 `.github/workflows/ci.yml`）；建立 `data/chapters/chapter06.json` 骨架與 `?qa=1` 跳關測試（**依 `QA_PLAYTEST_SPEC.md` 與 Ch.05 封板慣例：待 Muse Ch.06 美術與實機 QA 經總監 PASS 後再正式串接主線 `CHAPTER_ORDER`**）。
- [x] **平行外包｜Muse Ch.06 批次（`feat/muse-ch06-art`）**：5 名具名角色（`kenta`、`noah`、`dominic`、`aurelia`、`reina`）＋ 2 模板（`imperial_cleric`、`jail_spider`）＋ 峽谷／地牢大型背景 ＋ 4 份對話 JSON（含 `ch06_mio_aurelia.json`）＋ 3 張送審聯絡表 ＋ 高優先度音訊補齊。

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
  - `LEVEL_DESIGN_CH02_14.md` 中 Ch.07–Ch.14 逐章藍圖
  - `#26-A-legacy`（Ch.01–Ch.02 既有 Base64 外部化）
  - Ch.00 序章實作（Ch.05 前後或 Beta 封板前由製作人拍板）
  - 桌機網頁版多視窗適配（`docs/UI_STYLE_GUIDE.md` §5.2）
