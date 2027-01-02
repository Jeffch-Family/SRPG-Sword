# 系統架構

## 1. 技術選型

| 方案 | 優點 | 缺點 | 結論 |
|---|---|---|---|
| Vite + TS + 原生 Canvas | 零依賴、完全掌控 | 點陣動畫、粒子、濾鏡、鏡頭、資源載入全要自己寫，SRPG 畫面密度高，容易做得 low | 不採用（與三消專案不同，這裡演出量大） |
| **Vite + TS + PixiJS v8** | WebGL 渲染、Sprite/AnimatedSprite、粒子、濾鏡（發光/模糊）、鏡頭容器、資源載入器成熟；體積小、文件好 | UI 要自己組（但我們本來就用 HTML/CSS 疊加） | **定案建議** |
| Phaser 3 | 場景/物理/輸入全包 | 物理與場景系統用不到、體積大、與資料驅動 core 的邊界較糊 | 不採用 |
| Three.js（真 3D 戰鬥） | 最接近參考圖戰鬥畫面 | 3D 角色模型/動畫製作成本極高，Vertical Slice 做不完 | 第二階段評估，架構預留介面 |

定案：**Vite + TypeScript + PixiJS v8**，UI 層（菱形面板、數值卡、圓形指令、對話框）
用 HTML/CSS 疊加在 Canvas 上（文字清晰、菱形 clip-path 好做、方便之後做整備介面）。
延續三消專案經驗：DPR 處理、PointerEvent、`touch-action: none`、Web Audio 首次觸控解鎖。

## 2. 模組劃分

```
src/
  core/        純邏輯，零渲染依賴，可單元測試
    types.ts       資料型別（對應 data/*.json schema）
    rng.ts         可注入 seed 的亂數（測試可重現戰鬥）
    grid.ts        地圖格、地形、移動範圍（Dijkstra）、攻擊範圍、路徑、再移動
    combat.ts      戰前預測計算、2RN 命中、戰鬥結算事件流（命中/必殺/技能/追擊）
    skills.ts      技能發動判定與效果套用
    growth.ts      經驗、升級、成長率擲骰（Lv.40 上限、Lv.5/12/22/32 自動五階轉職與 statCaps 夾限，W2-01 已實裝）
    ai.ts          敵我 AI（aggressive/stationary/guard/healer/objective_hunter/cavalry_hit_run/ally_npc_escort/third_party_hate，Wave 1–2 已實裝）
    state.ts       遊戲狀態（單位、回合、階段、寶箱／牢籠／守旗／撤退／掉落）與指令套用
    campaign.ts    章節推進、隊伍持久化、flags／pairSorties、出擊編成與復活狀態
    inventory.ts   4 武器＋4 道具分欄、輸送隊倉庫、裝備檢核
    shop.ts        商店購買、耐久折價販賣、專武禁賣與每章限購（W1-02 已實裝）
    forge.ts       鍛冶工坊（data/forge.json：+1～+3 綁礦石／合成／分解／修復／唯一鎖，W2-02／W3B-02 已實裝）
    bexp.ts        過關獎勵經驗池（BEXP：速攻／全員生還／救援副目標累計與分配，W3B-02 已實裝）
    skirmish.ts    限量邊境演習／遭遇戰（每章 1–2 次、重用既有地圖與敵模、建議等級+2 衰減，W3B-02 已實裝）
    battleUx.ts    戰場 UX（動態目標條、危險範圍、交換、回合確認、3 次時光回溯，W3B-01 已實裝）
    roster.ts      《佐倉栞的點名簿＋宿敵命運線》與 Ch.11–13 破印／封刃指令資料（W3B-03 已實裝）
    starsSupport.ts TRS 武器擊破星（winPoints ★1–★3）與 28 組固定 3 格支援補正（W3B-03 已實裝）
    settings.ts    設定選單持久化（BGM/SE 音量、靜音）與標題 Credits 授權資料（W3B-04 已實裝）
    drops.ts       敵軍掉落表（dropTable）判定與背包／倉庫分派（W2-04 已實裝）
    status.ts      異常狀態統一框架（poison/freeze/seal、回合遞減與 Boss 抗性，W2-03 已實裝）
    qaMode.ts      `?qa=1` 實機測試隱藏工具條（不死／全補／立即過關／跳章／`moveUnit`）
    save.ts        3 格章節存檔與戰場中斷存檔（localStorage）
    prepHall.ts    據點大廳整備（軍議／點名簿／編成／BEXP／演習／倉庫／商店／鍛冶／復活）
    detail.ts      詳細面板數值計算與 5 階轉職路線推導
    advanced.ts    遠程鏡頭、投射物與進階演出純邏輯
    viewport.ts    舞台比例、地圖小人顯示高與軌跡單一來源
    bossTalk.ts / deathQuotes.ts / expBar.ts  Boss 對話、遺言與經驗條純邏輯
  data/
    loader.ts      載入並驗證 JSON（缺欄位/引用錯誤報錯）
  render/      PixiJS v8 呈現
    mapScene.ts    地圖底圖、青/紅格線、像素小人、路徑箭頭、準星、鏡頭、`propLayer` 互動物件
    battleScene.ts 戰鬥場景、`2W` 全景 Pan、逐幀序列動畫、投射物、Cut-in、章節預熱與武器音效分流
    skillFx.ts / classFx.ts / warAtmosphere.ts  技能／元素特效、職業光效與戰場氛圍
  audio/
    bgmLogic.ts / sfx.ts / warAmbience.ts  16 首真實 BGM 狀態機／無縫循環、GainNode 柔化總線、43 個 MP3 SE 與環境音
  assets/      外部化預載（spriteManifest.ts / chapterPreloader.ts）與過渡內嵌資源
  main.ts      狀態機組裝、HTML/CSS UI（配合 index.html 面板層）與章節載入
scripts/       extract-assets.mjs / check-sprite-metrics.mjs（L1 實圖像素量測 CI）/ convert-se-mp3.mjs
tests/         Vitest 單元測試（stage01～stage153，144 檔 / 747 項測試）
data/          JSON 設定（characters/classes/weapons/items/skills/forge/supports/shops/terrain/deathQuotes/chapters/dialogues）
public/assets/ 外部化 WebP（527+ 檔：立繪/臉裁/地圖小人/8幀/2W背景/CG）、4A 音訊（6 新 BGM + 43 MP3 SE + `audio/LICENSES_AUDIO.md`）
```

關鍵原則（延續三消專案驗證過的做法）：
- **邏輯與呈現分離**：core 輸出「事件流」（如 `strike {hit, crit, skill, damage}`），
  render/ui 只負責把事件演完；戰鬥結果在 core 一次算完，動畫跳過不影響結果。
- **資料驅動**：新增角色/武器/技能/章節只改 JSON，不改程式。
- **先 core + tests，再接畫面**。

## 3. 狀態機

```
TITLE ─▶ DIALOGUE（章前）─▶ MAP（我方階段）
                                │ 選角色
                                ▼
                           MOVE_SELECT ─▶ COMMAND（攻擊/技能/道具/待機）
                                │              │ 攻擊
                                │              ▼
                                │         TARGET_SELECT ─▶ FORECAST（菱形預測面板）
                                │                              │ 確認
                                │                              ▼
                                │                           BATTLE（實機戰鬥）─▶ LEVELUP? ─▶ MAP
                                ▼ 結束回合
                           ENEMY_PHASE（AI，逐單位走同一套 BATTLE 流程，可加速/跳過）
                                ▼
                           TURN_START（地形回復/增援/勝敗檢查）─▶ MAP 或 CHAPTER_CLEAR / GAME_OVER
```

每個狀態明確定義：可接受的輸入、進入/離開動作、UI 顯示哪些面板。
取消操作（右鍵/X/取消鈕）逐層退回（預測→選目標→指令→移動→未選取）。

## 4. 存檔
- localStorage，版本號欄位（`SAVE_VERSION = 1`）；存：章節進度、角色等級/經驗/能力值、持有武器與耐久、`forgeLevel`、金錢、`flags`、`pairSorties`、`bonusExp`、`skirmishClears`、`craftedUniqueRecipes`。
- 章節中斷存檔（suspend）：**已完整實裝**（存完整地圖狀態、單位、回合、事件旗標與地形還原，由每章 L2 QA 壓測）。

## 5. 多章節擴充方式
- `data/chapters/chapter01.json`、`chapter02.json`… 每章獨立：地圖、地形配置、出場單位、事件、勝敗條件。
- `data/dialogues/chapter01.json` 對話腳本與章節同名配對。
- 角色/職業/武器/技能為全域資料庫，章節只引用 id；新角色加入 = characters.json 加一筆＋章節出場清單加 id。
- 事件系統先做三種觸發：回合開始、單位進入區域、Boss 擊敗（增援/對話/勝利），
  以 JSON 宣告，不寫死在程式。

## 6. 美術管線（精美不 low 的做法）

### 6.1 半身／全身立繪（對話／Cut-in 共用）
- 規格定案：**864×1152** 透明底全身立繪（見 `docs/STYLE_LOCK.md` §2），頭像與 Cut-in 依 `CHARACTER_PORTRAIT_ANCHOR` 逐人校準裁切（取代舊版 1024×1536 草案）。

### 6.2 地圖像素小人
- 規格定案：**步兵 190×240／寬體敵軍與騎兵 256×240**、3.5–4 頭身粗深描邊戰棋風（取代舊版 48×48 4 方向草案）；Boss 邏輯佔格 **1×1**，顯示高 ×1.28。

### 6.3 戰鬥動態角色（正式定案：逐幀序列 WebP）
- 早期 Vertical Slice 曾評估「立繪分件骨骼式」，**已於階段 1.6 起正式改採「512×320 逐幀序列圖（基礎 8 幀＋S 級 4–5／A 級 2–3 必殺幀，配不等速播幀與離屏幾何特效）」**，完整規格見 `docs/BATTLE_ANIM_SPEC.md` 與下方 §8 外部化架構。

### 6.4 地圖與背景
- 地圖底圖：採整張高解析 2x 繪製底圖（如 Ch.01 `1920×1440`，每格 `120×120`，詳見 `docs/MAP_BG_SPEC.md`），取代早期 64×64 拼塊草案。
- 戰鬥背景：升級為 **`2560×720`（高解析 3840×1080）`2W` 連續全景圖**配跟箭平滑 Pan。

## 7. 部署與階段狀態
- **公開發布與 CI 雙綠守則**：本專案為 **Public Repo**，正式線上部署已切換至 **Cloudflare Pages**（`https://srpg-sword.pages.dev/`）；每次 PR 合併進 `main` 前**必等 GitHub Actions `verify` 與 `Cloudflare Pages` 雙綠**（舊 GitHub Pages workflow 僅作歷史保留）。`vite.config.ts` 使用 `base: './'`，同步相容本機 `npm run preview` 與日後 Capacitor Android 打包。
- **已完成系統**：**Ch.01–Ch.08 封板 PASS 並串接主線 `CHAPTER_ORDER`**；Wave 1–2、Wave 3A（Ch.05）、Wave 3B（`W3B-01`–`W3B-04`）、Wave 4A（`W4-01`–`W4-04`）、Wave 5A（`W5-01`–`W5-04`）與 Wave 5B（`W5B-01`–`W5B-04`）已全數落地，核心功能細節統一收錄於 `docs/GDD.md`，本檔不再重複抄寫。

## 8. 素材載入架構演進藍圖（#25-DOC・2026-12-26）

### 8.1 現況與問題
- 現行戰鬥幀以 Base64 內嵌於 `.ts` 模組（如 `src/assets/anim.ts`、`heroAnim.ts`、`battle.ts` 等），開局 `Promise.all`＋`img.decode()` 預載（此快取機制已驗收，遷移時保留等效預載語意）。
- 全 42 人 × T1／T3／T5 三形態 × 10–11 幀實裝後，JS Bundle 將過大，行動端有載入緩慢／閃退風險，必須在擴充前抽離。

### 8.2 素材外部化規則：新舊分治（2026-12-27 定案 4A，取代原第 2 章前全面遷移條文）
- **新舊分治原則**：從 **Ch.03** 起，所有新增之角色立繪、地圖小人、戰鬥動畫幀、過場 CG 及大型地圖底圖，**一律採外部 WebP 靜態資源載入**（目錄慣例沿用 `assets/sprites/{charId}/{tier}/`、`assets/bg/` 等），**嚴禁再將大於 8 KB 之 Base64 圖像字串寫入 `src/assets/*.ts` 或 JS/TS Bundle**（小型內聯 UI SVG 除外）。
- **既有舊資產排程（`#26-A-legacy`）**：Ch.01–Ch.02 既有內嵌 Base64 抽離另立獨立工單 `#26-A-legacy`，於主線空檔批次處理，不卡 Ch.03 開發。
- **動態預載與驗證**：進入章節前僅預載該章出場角色／形態所需幀（保留 decode 完成才進戰鬥的保證）；遷移與新增外部資源須驗證尺寸／透明邊一致、線上路徑實際可載入且無破圖。

### 8.3 引擎擴充相容原則（ult／tier 降級回退）
- 引擎升級支援 `ult_*` 必殺幀與 `tier` 維度時，**自動偵測該角色實際存在的 ult 幀數**（S 級 4–5／A 級 2–3／雜魚 0，規格見 BATTLE_ANIM_SPEC 必殺幀分級定案）決定演出段數；幀數不足時**自動無縫降級**（5→4→3→2→0：缺 ult_finish 用 recovery、缺 ult_strike2 跳至 finish、全缺回退基礎 8 幀以 windup／strike＋程式特效演出、進階形態以現有形態幀演出），嚴禁破圖、隱形或報錯；補圖後自動升級、無需改程式。

### 8.4 #26-A 實裝狀態（2026-12-26）
- 路徑慣例與偵測純函數：`src/assets/spriteManifest.ts`（`externalSpriteUrl`／`CHAPTER_SPRITES`／`detectUltTier` 5→0／`runCycleFrames`／`tierFallbackChain`）。
- 章節預載器：`src/assets/chapterPreloader.ts`（外部 WebP 優先探測、缺檔降級內嵌 base64、換章 `releaseChapterAssets` 釋放快取；探測逾時 2.5s 不卡章節）。
- **部署限制（實測）**：snapshot push 僅 UTF-8，binary `.webp` 無法由 Muse 推送（`public/assets/anim/...` 遠端 404 為證）。外部幀已抽離至 `public/assets/sprites/{charId}/t1/*.webp`（89 檔）並打包供使用者經 GitHub 網頁上傳；上傳前引擎自動降級內嵌、遊戲不中斷。上傳驗證線上可載後，下一批移除內嵌 base64 完成 Bundle 瘦身。

### 8.5 #26-B 實裝狀態（2026-12-26，方案2音檔+精靈一起移除）
- 線上實測外部二進位全 404（snapshot 僅推文字），故不靠上傳 binary：`scripts/extract-assets.mjs` 於 build 時（vite plugin buildStart/closeBundle）由 base64 文字源 `src/assets/audio*.ts`、`anim.ts`、`heroAnim.ts`、`sprites.ts` 解碼產生 `assets/audio/*`（53）、`assets/sprites/{charId}/t1/*.webp`（91）、`assets/map/*.webp`（11）進 dist。
- runtime 一律外部 URL（`src/assets/externalAssets.ts`、`audioSrcFor`），**禁止 import base64 源**；主 JS 13,154,100 -> 1,783,680 B。立繪 heroPortraits/mapBg 內嵌保留。
- 缺檔降級：音檔靜默跳過、戰鬥幀退 idle/地圖小人/立繪、地圖小人退後備圖形、章節預載 missing 計數，皆不中斷遊戲。

## 9. 戰鬥演出防呆鐵律架構（#26-A6 定案）

- **判定單一來源（純函式）**：演出分流判定一律抽純函式放 `src/render/skillFx.ts` 並以測試覆蓋，`battleScene.ts` 只負責派發與繪製，禁在派發處重寫一份條件。現行防呆純函式：`resolveThrownWeapon`／`thrownStrikePlan`／`resolveSkillKind`（投擲強制）、`splitDamage`（連斬拆傷）、`shouldShowCutIn`／`shouldShowChantBanner`（Cut-in 與 chant 去重）、`mountedRecoveryPlan`（騎兵 recovery 回位）、`THROWN_LANCE_FX`（飛投槍投射物規格常數）。
- **1–2 格投擲距 ≥2 強制投擲 Pan、禁貼臉**：通用判定以武器資料判定（`range` 含 1 且 max ≥2、非魔法、`axe`／`lance`），**禁止**維護武器 id 白名單作為唯一判定（新投擲武器加進 `data/weapons.json` 即自動生效）；普攻／反擊／追擊／必殺共用同一 `StrikeEvent` 派發（`playStrike` 強制 `isRanged`、`playSkillStrike` kind=`thrown`→`skillThrown`），Boss／專屬分支不得凌駕。距離是唯一開關：距 1 近戰、距 ≥2 投擲＋Pan 跟鏡。
- **連斬不飄 0**：`splitDamage` 拆傷函式保證總傷 >0 時無 0 段且總和不變（小總傷合併段數）；呼叫端以段索引映射揮斬次序，合併段不跳數字。任何多段傷害演出（連斬／連射）新增時比照辦理，禁各段獨立四捨五入造成 0 段或總和漂移。
- **Cut-in 台詞防裁切去重**：台詞 CSS 單行 `nowrap`＋auto-fit 為最終覆寫層（`index.html` #26-A6 層，後加覆寫層不得移除）；chant 橫幅顯示與否由 `shouldShowChantBanner(def, ev.cutIn)` 決定並傳入 `skillCharge`，禁在法師分支無條件顯示。台詞文案單一來源 `ultStyle.quote`。
- **立繪／精靈／武器統一（資料面）**：角色外觀以 `CHARACTERS_43.md`＋`STYLE_LOCK.md` 為權威、武器外觀以 `WEAPON_STYLE.md`＋`data/weapons.json`（`type`／`range`／`magic`）為權威；投射物圖形由裝備武器資料驅動（`resolveThrownWeapon` 結果決定飛槍／飛斧圖形），禁依角色寫死投射物、禁立繪持槍精靈持斧之類不一致。新增武器／角色時同步檢查立繪、戰鬥精靈、地圖小人、投射物四處。
- **回歸測試**：上述鐵律由 `tests/stage100_26a6.test.ts` 覆蓋（純函式斷言＋實際派發接線字串斷言＋規格書關鍵句斷言）；改判定或規格時同步更新測試，`npm test`＋`npm run build` 全綠才可推送。

## 10. 進戰鬥零頓卡與 Ready Gate 鐵律（#26-A7 定案）

- **預載必須入實際快取**：章節預載須把背景＋雙方精靈幀載入戰鬥場 Pixi 貼圖快取並 `img.decode()`，且以 `renderer.texture.initSource` 分批 GPU 預上傳（`battleScene.preload`＋`warmupGpu`）；僅 probe 探測存在不算預載。`chapterPreloader` probe 不得與戰鬥預載並行重複 decode 同一批圖，排在預載完成後。
- **Ready Gate 全入口**：普攻／反擊／追擊／遠程／治療／Boss 戰共用 `battleScene.show`；背景先上舞台（root 可見）→精靈就緒→`onReady` 才藏地圖並畫頂部 HUD。HUD 永遠只疊戰鬥背景，禁疊戰棋地圖或黑屏；地圖 `root.visible=false` 只能在 `onReady` 執行。
- **有界等待（#27 ef2b4c9 修訂，取代 800+250ms）**：Gate 只等戰鬥背景＋雙方 `idle` 幀，快取命中 0ms、未命中上限 **150ms** 先上首幀，其餘幀背景補入、雙方 `addFighter` 並行；禁等雙方全幀（16+ 張）阻塞首幀，禁 gate 後無上限 await。開機預載 ch01 後續預載 ch02 素材＋焦土背景（`preloadChapterAssets('ch02')`），新章節比照預載下一章。
- **效能打點**：進戰鬥以 `performance.now()` 記錄 `window.__battlePerf {gateMs, firstFrameMs, gateCached}` 並 `console.info('[battle-perf]')`；驗收以實機 console 為準，目標 Gate ≤150ms，未實測不得宣稱達成。
- **背景首幀滿版**：鏡頭模式定案後立即 `applyCamera()`，禁沿用上一場 Pan 偏移造成首幀背景未滿版露深藍空白（木橋戰根因）；任何轉場瞬間背景須 100% 覆蓋。
- **音訊預熱**：首觸解鎖時預載 SE＋戰鬥 BGM 並保留元素引用防 GC；`AudioContext` 首觸預建，首戰切曲／環境音不臨時下載解碼建 ctx。
- **戰鬥中禁重建地圖 DOM**：`refreshHud` 於戰鬥覆蓋層隱藏期間直接返回，離場統一刷新；逐擊只更新戰鬥 HUD。
- **頭像臉部特寫用實體裁切圖**：`object-view-box` 實機未生效，軍議／隊伍側欄改用逐人錨點裁切的 256×256 臉圖（`assets/face/{charId}.webp`，build 由 `faceCropData.ts` 解碼，runtime 禁 import base64 源），64px 方框、取消菱形 clip-path。
- **新音樂／音效來源鐵律**：新增／替換 BGM 與 SE 一律先至魔王魂 https://maou.audio/ 找真實音檔，**禁止 Web Audio 合成替代**（含佔位）；下載不可用停項回報預期路徑／格式／曲名／試聽連結由總監供檔。每首入庫同批更新 `public/assets/audio/LICENSES_AUDIO.md` 與 `docs/BGM_TRACKS.md` §四授權紀錄（曲名／來源 URL／作者／條款／下載日／裁切響度），無紀錄不得推送；標題畫面不顯示音樂來源。
- **實戰四大防踩坑架構鐵律（PR #83–#84 沉澱）**：
  1. **貼圖快取毒化防護**：`mapScene.loadTexture` 與 `battleScene.texPromises` 於失敗或逾時時必須 `clearTimeout` 並 `delete(url)`，嚴禁永久快取 rejected Promise。
  2. **分批預載＋章節級 GPU 預熱**：`BattleScene.preload()` 先載入背景、再以每批 12 張併發載入精靈防瀏覽器逾時；進章時由 `BattleScene.preloadChapter()` 預先上傳本章背景與出場單位 `idle` 至 GPU。
  3. **零黑畫面轉場序**：進戰前必先預定 `panMode`/`modeB` 鏡頭並確認 `bg` 非 `Texture.EMPTY`（缺圖即補底）才隱藏地圖；離戰時**必先 `mapScene.root.visible = true` 再呼叫 `battleScene.hide()`**。
  4. **可重用渲染層白名單保護**：清理戰鬥場舊子節點時，必須以 `keepAtmo` 白名單跳過 `this.atmosphere.back`／`mid`／`front`，杜絕連續開戰第 2 場時崩潰。

## 11. 效能、記憶體與資源釋放預算（商業發布基準）

- **幀率目標**：桌機端穩定 **60 FPS**；主流行動端瀏覽器（橫式 16:9／20:9）地圖操作與戰鬥演出穩定 **≥ 30 FPS**（目標 60 FPS），進戰鬥 Ready Gate **≤ 150ms**。
- **單章資源常駐上限**：嚴禁一次預載全 43 人資源；換章進入新章節時須呼叫 `releaseChapterAssets(currentChapter)` 釋放非本章精靈快取，並僅預載本章與下一章關鍵素材。
- **主 Bundle 瘦身紅線**：Runtime 禁止 import base64 音檔／精靈／臉部裁切文字源（一律由 `scripts/extract-assets.mjs` 於 build 時期解碼至 `dist/assets/`），防止首屏下載膨脹。
- **可觀測性**：戰鬥切換透過 `window.__battlePerf` 持續監測 `gateMs`／`firstFrameMs`／`gateCached`；CI 每次提交皆須通過 `npm test`＋`npm run build` 零錯誤。

## 12. 引擎擴充三波路線圖（2026-12-27 定案 3A）

將散落於 `docs/DATA_SCHEMA.md`、`docs/WEAPONS_SPEC.md`、`docs/SKILLS_42.md`、`docs/ENEMY_UNITS_AND_MONSTERS.md` 與 `docs/BATTLE_ANIM_SPEC.md` 的 `【需擴充引擎】` 項目統一收斂為三波實作排期：

- **Wave 1（✅ 已完成，PR #22–#27，stage117–stage122）**：`rail` 礦車軌道、礦工牢籠回合倒數與全救 Flag、寶箱開鎖（`chests` + `chest_key`）、`objective_hunter` AI、專武禁賣防呆、`whip`（鞭）與 `wind`（風）武器入庫、5 類新武器 SVG 先補 `whip`（同步完成 `campaign.pairSorties` 紀錄與 `flags` 對齊）。
- **Wave 2（✅ 已完成，PR #35–#44，stage127–stage132）**：Lv.40 上限＋Lv.5/12/22/32 自動五階轉職＋`statCaps` 夾限、鍛冶工坊（Ch.04）、`cavalry_hit_run` / `ally_npc_escort` / `third_party_hate` AI、異常狀態統一框架（毒／凍結／封印）、`dropTable` 掉落、`stealth` 移動類型。
- **Wave 3A（✅ 已完成，Ch.05 封板串接主線，stage136–stage141）**：四陣營回合流與三方混戰 AI、歌姬 `song` 再行動、`hammer` 武器與複合勝敗／三將撤退、`flying` 飛行移動與 6 級體型比例。
- **Wave 3B（✅ 已完成，PR #74–#77，stage142–stage145）**：戰場 UX（目標條／危險範圍／交換／防誤觸／3 次時光回溯）、Q2 成長／BEXP／邊境演習與 Q3 完整鍛冶經濟（`data/forge.json`）、Q5 點名簿＋宿敵命運線 UI 與 Q6 擊破星／28 組固定 3 格支援／室內騎兵懲罰、Q7 iOS `GainNode` 控音／43 SE MP3／Credits。
- **Wave 4A（✅ 已完成，Ch.06 封板串接主線，stage146–stage153）**：`healer` AI 升級、潛行警戒／鐵柵開鎖破壞／俘虜脫出、熔爐核心超載倒數、`scripts/check-sprite-metrics.mjs` L1 實圖像素量測 CI、L1.5 BFS 可達性守衛、Ch.01–06 分章無縫 BGM 與柔化打擊音效分流、favicon 消除 404 與 `844×390` 頂欄零重疊、回溯還原鐵柵與潛行、奧蕾莉亞 `💬` 浮標與 Ch.06 邊境演習預設。
- **Wave 4B / Wave 5（待續，Ch.07–Ch.14）**：Ch.07–14 關卡藍圖與組裝、宿敵說得 `recruit.weaponSwap`＋`boss_phase` 雙階段 Boss、武器 `tags`/`statBonuses` 與 `ice`/`halberd`、`AnimFrame` 必殺幀與 `t1/t3/t5` 形態維度。
