# 素材清單（現行架構同步版 — 舊階段 1.5/1.6 歸檔備忘）

> **重要狀態更新（2026-12-26 同步）**：
> 本檔原記載之階段 1.5 靜態全身立繪（`battle.ts`、洋紅底 `#FF00FF`、高 640px、水晶光效 Prompt）與階段 1.6 舊比例（32%/36%、`public/assets/anim/`）皆已由新版規格全面取代。最新唯一權威如下：
> - **畫風與比例**：`docs/STYLE_LOCK.md`（立繪 864×1152 透明全身、地圖小人步兵 190×240／寬體 256×240 像素戰棋風、戰鬥精靈 512×320 6–6.5 頭身可視高 274px／38%）。
> - **正式角色 ID**：`docs/ROSTER_ID_MASTER.md`（`souma/kaede/rena/graham` 取代舊 `kai/nia/sister_mio/boss_garem`）。
> - **外部化戰鬥幀路徑（`#26-A`）**：`public/assets/sprites/{charId}/{tier}/{frame}.webp`（詳見 `docs/ARCHITECTURE.md` §8 與 `src/assets/spriteManifest.ts`）。
> - **音訊清單與授權**：`docs/BGM_TRACKS.md` 與 `public/assets/audio/LICENSES_AUDIO.md`（16 首魔王魂 BGM〔10 既有＋6 外部 4A MP3〕＋43 個 `.mp3` SE；Web Audio 合成與 OpenGameArt 舊檔已汰換）。

## 一、現行 Repo 實存資源盤點（`src/assets/` 與 `public/assets/`）

| 位置 | 實際內容 | 狀態 |
|---|---|---|
| `src/assets/portraits/*.webp` | 12 張 864×1152 立繪（`soma/mio/kaede/shiori/barton/rena/lise/graham`＋4 雜兵） | 其中 7 張主角立繪於 `portraits.ts` 被 `HERO_PORTRAITS` 覆寫（為過時舊圖，依 `AGENTS.md` §3.5 禁止誤參考） |
| `src/assets/heroPortraits.ts`／`portraitsCut.ts`／`cutinBarton.ts` | 內嵌新版立繪與 Cut-in 裁切 | 現行使用中 |
| `src/assets/heroAnim.ts`／`anim.ts` | 內嵌戰鬥 8 幀（`lise` 於兩檔重複內嵌，待去重） | 外部 WebP 上傳前的降級備援（`mio` 戰鬥 8 幀已於 PR #71 修正並由 `PUBLIC_SPRITE_OVERRIDES` 保護） |
| `src/assets/backgrounds/*.webp` | 8 張戰鬥／據點／勢力背景 WebP（含 Ch.01 要塞格路由之 `plainFortress`） | 現行使用中 |
| `src/assets/mapBg.ts` | Ch.01 1920×1440 地圖底圖 WebP（base64） | 現行使用中 |
| `src/assets/audio.ts`～`audio4.ts`、`audioSe.ts` | 既有 10 首 BGM＋43 個 SE 文字源（`se_chant.ogg` 未接線，待清理） | 10 首既有 BGM 由 build 解碼；43 個 SE 已透過 `convert-se-mp3.mjs` 轉外部 `.mp3` 並於 PR #84 柔化 10 檔戰鬥打擊音效 |
| `src/assets/battle.ts`、`src/assets/sprites/mio/*.png`（9 檔） | 階段 1.5 舊全身圖與廢棄 `mio` 孤兒 PNG | **已廢棄，待安全清理瘦身** |
| `public/assets/` | 已入庫 **527 份外部 WebP 資產**（Ch.01–Ch.06 立繪／臉裁／3.5 頭身地圖小人〔含 `mio` 修正版〕／8 幀精靈／原生 `2560×720` 2W 戰鬥全景／過場 CG 與地圖底圖）＋ **6 首外部 4A `.mp3` BGM** ＋ **43 個 `.mp3` SE** ＋ `audio/LICENSES_AUDIO.md`（嚴守 4A 新舊分治；自動產生之 `sprites/manifest.json` 嚴禁提交） | 現行外部化管線運作中（Ch.01–Ch.05 封板、Ch.06 待 L3 PASS） |

---

## 二、歷史歸檔（階段 1.5 / 1.6 舊紀錄，僅供追溯，不再作為製圖依據）

## 全身戰鬥立繪 public/assets/battle/{id}.png（高 640px，透明底）
kai 巴頓 barton 妮雅 nia 蕾娜 sister_mio 莉瑟 lise / soldier brigand enemy_archer enemy_mage boss_garem
來源：art-src/ 兩張 5 人 sprite sheet（洋紅底），去背裁切；嵌入 src/assets/battle.ts（base64，因 snapshot push 僅文字檔）。
替換：換同名 PNG（建議高 640–900px、透明底、全身、朝右，我方/敵方程式自動翻轉）後重跑嵌入腳本產生 battle.ts。

生圖 Prompt 範本：modern high-detail Japanese fantasy anime, full-body character, battle-ready idle pose facing right, crystal light accents, solid flat magenta background #FF00FF, no text, no ground, no shadow + 角色描述。

## 其他素材
- 半身立繪 public/assets/portraits/*.webp（對話/菱形頭像/Cut-in），嵌入 src/assets/images.ts
- 地圖點陣 public/assets/sprites/*.png，嵌入 src/assets/sprites.ts
- 背景 public/assets/bg/{plain,fort}.webp
- 音訊：真實音檔（魔王魂 https://maou.audio/ 為指定來源，禁 Web Audio 合成替代，見 docs/BGM_TRACKS.md §四）；授權紀錄見 public/assets/audio/LICENSES_AUDIO.md。

## 階段 1.6（戰鬥小人多幀 + 真實音檔）
- 戰鬥場改小比例多幀 sprite（高約畫面 32%，Boss 36%），大立繪僅頭像/對話/Cut-in。
  10 名角色各 8 幀：idle/run1/run2/windup/strike/recovery/hurt/dodge，
  原圖 public/assets/anim/{id}/{frame}.png，sheet 在 art-src/anim/，
  切幀工具 tools_slice_anim.py，嵌入 src/assets/anim.ts。
- 音訊全面真實音檔：歷史 1.6 曾試用 OpenGameArt CC0，**現行已全面汰換為魔王魂／効果音ラボ真實音檔**（詳見 `docs/BGM_TRACKS.md` 與 `public/assets/audio/LICENSES_AUDIO.md`）。程式合成音訊已移除。
