# Ch.03 素材清冊（feat/muse-ch03-art，基於 main bf3f613）

二進位 WebP 由 Antigravity 代推：解壓後將 `public/` 覆蓋至 repo 根目錄即可。
文字檔（對話 JSON、src/assets 註冊、測試斷言）已由 Muse 分支 PR 推送。

## 角色（riku 結城陸 C05／suzu 朝比奈鈴 C06／elena 艾琳娜 C18／viktor 維克托 C37）
- `public/assets/portraits/{id}.webp` 864×1152 透明全身立繪
- `public/assets/face/{id}.webp` 256×256 臉部特寫
- `public/assets/map/{id}.webp` 190×240（viktor 256×240）3.5–4 頭身地圖小人
- `public/assets/sprites/{id}/t1/{idle,run1,run2,windup,strike,recovery,hurt,dodge,ult_windup,ult_strike1}.webp` 512×320 朝右
  - ult 幀暫複用 windup/strike（A 級 2 幀），後續可補專屬必殺幀

## 背景
- `public/assets/bg/bg_ch03_mine_entrance.webp` 1280×720（ch03MineEntrance）
- `public/assets/bg/bg_ch03_mine_interior.webp` 1280×720（ch03MineInterior）
- `public/assets/bg/bg_ch03_ridge_valhart.webp` 1280×720（ch03RidgeValhart；殘旗紋章為 AI 自創，待總監確認）
- `public/assets/bg/bg_ch03_map.webp` 2880×1920 礦坑底圖（ch03MapMine；AI 斜俯視，24×16 落格精度未驗，套用前需疊格檢查）

## 對話（PR 文字檔）
- `data/dialogues/ch03_opening.json` / `ch03_reinforce.json` / `ch03_boss.json` / `ch03_ending.json`（含 bg/bgm/sfx Cue；loader 註冊待主程 W1 工單）

## 註冊（PR 文字檔，src/assets/）
- portraits.ts：NEW_PORTRAITS + 錨點；faceCrops.ts；externalAssets.ts BATTLE/HERO_CHARS；spriteManifest.ts ch03；backgrounds.ts ch03 keys
