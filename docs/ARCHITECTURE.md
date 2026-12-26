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
    grid.ts        地圖格、地形、移動範圍（Dijkstra）、攻擊範圍、路徑
    combat.ts      戰前預測計算、戰鬥結算事件流（命中/必殺/技能/追擊）
    skills.ts      技能發動判定與效果套用
    growth.ts      經驗、升級、成長率擲骰
    ai.ts          敵 AI（主動/待機/守衛：目標選擇與移動決策）
    state.ts       遊戲狀態（單位、回合、階段）與指令套用
  data/
    loader.ts      載入並驗證 JSON（缺欄位/引用錯誤要報錯，不要默默壞掉）
  render/      PixiJS 呈現
    mapScene.ts    地圖、地形圖塊、青/紅格線、點陣角色、游標、鏡頭
    battleScene.ts 戰鬥場景、動態角色、劍氣粒子、傷害數字、Cut-in
    effects.ts     水晶碎片、發光、震動、轉場 wipe
  ui/          HTML/CSS 疊加
    hud.ts         左側頭像列表、右上數值卡、地形資訊
    forecast.ts    戰前菱形對決面板
    commands.ts    右下圓形指令按鈕
    dialogue.ts    對話框、角色立繪進出
    levelup.ts     升級菱形面板
  audio/
    bgm.ts / sfx.ts  Web Audio 播放、淡入淡出、首次觸控 resume
  main.ts      狀態機組裝、章節載入
tests/         core 單元測試（移動範圍、預測公式、技能發動、成長、AI）
data/          JSON 設定（見 DATA_SCHEMA.md）
public/assets/ 立繪、點陣圖、背景、音樂音效（授權記錄見 ASSETS_NEEDED.md）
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
- localStorage，版本號欄位；存：章節進度、角色等級/經驗/能力值、持有武器與耐久、金錢。
- 章節中斷存檔（suspend）：存完整地圖狀態，第二階段做；Vertical Slice 先做章節開始存檔點。

## 5. 多章節擴充方式
- `data/chapters/chapter01.json`、`chapter02.json`… 每章獨立：地圖、地形配置、出場單位、事件、勝敗條件。
- `data/dialogues/chapter01.json` 對話腳本與章節同名配對。
- 角色/職業/武器/技能為全域資料庫，章節只引用 id；新角色加入 = characters.json 加一筆＋章節出場清單加 id。
- 事件系統先做三種觸發：回合開始、單位進入區域、Boss 擊敗（增援/對話/勝利），
  以 JSON 宣告，不寫死在程式。

## 6. 美術管線（精美不 low 的做法）

### 6.1 半身立繪（菱形頭像/對話/Cut-in 共用一張）
1. AI 生成原創角色立繪（依角色設定文字＋風格參考圖做風格引導，不生成參考圖角色本人）。
2. 人工挑圖 → 去背（rembg/手動修邊）→ 統一色調與光影（同一套 LUT/曲線）→ 裁切三種用途：
   全身/半身（對話、Cut-in）、頭部特寫（菱形頭像，CSS clip-path 菱形裁切）。
3. 規格：立繪 1024×1536 PNG 透明底；頭像由立繪裁切，不另畫，確保一致。
4. 表情差分：Vertical Slice 每人 1 張（一般），第二階段加笑/怒/悲差分（AI 局部重繪）。

### 6.2 地圖點陣角色（HD-2D 風格）
- 規格：48×48 單格（顯示放大 2–3 倍、nearest-neighbor 保持銳利），每角色 4 方向×待機2幀＋移動2幀。
- 製作：AI 生成點陣風格圖 → 降採樣/量化色板 → 手動修像素；或以立繪主色手繪簡化版。
  Boss 佔格定案為 **1×1**（邏輯單格），美術可放大顯示但不佔多格。
- 待機呼吸動畫（上下 1px＋陰影縮放）與選中光圈，低成本提升精緻感。

### 6.3 戰鬥動態角色（取捨結論）
| 方式 | 成本 | 效果 | 結論 |
|---|---|---|---|
| 逐格手繪動畫 | 極高 | 最好 | 不採用 |
| **分件骨骼式（立繪拆件＋程式驅動）** | 中 | 衝刺、揮斬、受擊、詠唱、必殺姿勢可做，配劍氣粒子與鏡頭運動很有感 | **Vertical Slice 採用** |
| Spine/DragonBones | 中高（工具與綁骨時間） | 流暢 | 第二階段評估，介面相容 |
| 3D 模型 | 極高 | 最接近參考圖 | 不採用 |

做法：戰鬥角色用立繪全身圖分件（身體/持武手臂/武器/披風/頭髮），
以 PixiJS 容器層級＋補間動畫驅動；攻擊時整體衝刺＋武器弧線光效＋粒子＋殘影，
必殺時 Cut-in 特寫＋全屏光效。敵方雜兵共用素體換色/換武器，Boss 專屬。

### 6.4 地圖與背景
- 地形圖塊：AI 生成俯視地形素材 → 切 64×64 tile → 統一色調；森林/村莊/要塞以物件層疊加。
- 戰鬥背景：AI 生成橫式場景圖（草原黃昏/森林/要塞大廳）1920×1080，微視差捲動＋光點粒子。
- UI 素材：純 CSS/SVG（菱形 clip-path、漸層、發光 box-shadow、水晶切面 SVG 背景），不依賴圖片，銳利不糊。

## 7. 部署
- **private repo 注意**：GitHub Pages 免費方案不支援 private repo 發布網站。
  選項：(a) repo 改 public 後用 Pages（同三消專案做法，workflow 需使用者手動新增，
  GitHub App 無 workflows 權限）；(b) 本機 `npm run dev` 試玩；(c) 之後 Capacitor 打包 APK 直接裝手機。
- Vertical Slice 定案：**本機優先**試玩（`npm install && npm run dev`），`vite.config.ts` 用 `base: './'`，確定要分享再決定是否改 public。
- **Debug 工具**：開發版 UI 提供強制技能發動/強制升級等開關，core 以 `forceSkill`、`forceLevelUp` 支援，不影響正式流程。
- **騎兵再移動**：mounted 職業行動後以剩餘移動力再移動，core 以 `movementRange(..., movePoints)` + `pathCost` + `canCanto` 支援。
- 階段 1 進行中：core 純邏輯與 tests 已完成，render/ui 依 core API 介接。

## 第二階段系統（2026-12-18 完成）

### 劇情對話系統
- 全屏背景＋左右雙人立繪（說話者高亮、非說話者微暗）＋底部半透明文字框（打字機效果，點擊先顯示全文再下一句）。
- 右上功能列：LOG（回看）、AUTO（自動播放）、FAST（倍速打字/自動間隔）、SKIP（跳過整段）。
- 觸發點由章節 JSON `dialogues: {opening, boss, ending}` 與事件 `dialogueId` 驅動：章節開場、回合事件（增援）、Boss 首次交戰前、章節過關。
- 對話行格式：`{speaker, side: left|right, expression: normal|smile|angry|sad, text}`；表情差分目前以 CSS 濾鏡微調同一立繪，正式差分圖到位後換圖即可。

### 章節間整備
- 出擊編成：選擇出擊成員（主角強制出擊，上限 `maxDeploy`）、小地圖顯示地形/敵軍/綠色出擊格，點成員後點綠格換位、點已站位者交換。
- 道具管理：成員道具欄上限 5、第一件為裝備（點道具兩下裝備）、角色間給予、輸送隊倉庫存取（上限 100），顯示耐久與可否裝備（職業可用武器）。
- 商店：武器屋/道具屋清單依 `data/shops.json` 章節設定；金錢（Gold）擊敗敵人掉落（章節敵人 `gold` 欄位）＋過關獎勵（`clearGold`）；購買送入倉庫、販賣依剩餘耐久折價（定價×耐久比例÷2）。

### 存檔 / 中斷存檔
- `localStorage` 3 格章節存檔：章節進度、角色等級/經驗/能力、道具與耐久、倉庫、金錢、存檔時間，含 `version`（目前 1，版本不符視為無存檔，未來在此遷移）。
- 標題畫面：新遊戲 / 繼續遊戲（讀檔，整備存檔頁籤可換格）/ 繼續中斷戰鬥。
- 戰場中斷存檔（Suspend）：戰鬥中隨時暫存，完整還原回合、階段、單位位置/HP/已行動/道具耐久、事件觸發與 Boss 對話狀態；勝敗後自動清除。

### 完整流程
標題 → 開場對話 → 出擊整備（編成/道具/商店/存檔）→ 戰鬥（增援對話、Boss 戰前對話）→ 過關結算＋章末對話 → 存檔 → 第二章整備（第二章為佔位地圖/敵人/對話/商店，可進入戰鬥）。

### 音樂與音效（取捨說明）
不複製《優特娜英雄戰記》原作版權音樂/音效。改為原創合成編曲致敬 PS1 SRPG 手法：
弦樂群和聲、豎琴琶音、銅管主旋律、軍鼓/定音鼓、合成殘響；標題/整備/地圖/戰鬥四套 BGM，
劍擊/命中/必殺/魔法/治療/Cut-in/升級/金幣/勝利號角音效重做。之後若換免費素材，需記錄授權（見 ASSETS_NEEDED）。

## 8. 素材載入架構演進藍圖（#25-DOC・2026-12-26）

### 8.1 現況與問題
- 現行戰鬥幀以 Base64 內嵌於 `.ts` 模組（如 `src/assets/anim.ts`、`heroAnim.ts`、`battle.ts` 等），開局 `Promise.all`＋`img.decode()` 預載（此快取機制已驗收，遷移時保留等效預載語意）。
- 全 42 人 × T1／T3／T5 三形態 × 10–11 幀實裝後，JS Bundle 將過大，行動端有載入緩慢／閃退風險，必須在擴充前抽離。

### 8.2 第 2 章前遷移計畫（`#26-A`）
- 將內嵌 Base64 戰鬥幀全面抽離為外部 `.webp` 檔案，目錄結構：`assets/sprites/{charId}/{tier}/`（tier = t1／t3／t5；幀檔名沿用幀名，如 `idle.webp`、`windup.webp`、`ult_strike.webp`）。
- 改採**按章節動態預載（Lazy Load）**：進入章節前僅預載該章出場角色／形態所需幀（保留 decode 完成才進戰鬥的保證），其餘章節素材不進首包。
- 遷移須逐批驗證：抽離前後幀數／尺寸／透明邊一致、線上路徑實際可載入（snapshot 推送二進位限制須先確認部署路徑，嚴禁僅存 `public/` 導致線上破圖的舊坑重演）、Bundle 體積前後對照回報。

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
