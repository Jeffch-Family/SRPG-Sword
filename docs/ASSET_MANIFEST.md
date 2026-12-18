# 素材清單（階段 1.5）

盤點結果：原戰鬥角色為半身立繪+菱形遮罩（程式裁切感）→ 已汰換為 AI 生成全身戰鬥立繪去背。
地圖點陣（HD-2D sprite）、半身立繪（對話/頭像/Cut-in）、戰鬥背景（plain/fort）為 AI 生成正式素材，保留。
程式硬畫僅剩：地形格、特效圖形（劍氣/粒子/光柱，ADD 發光）、UI 框體——屬演出層，非角色/背景佔位。

## 全身戰鬥立繪 public/assets/battle/{id}.png（高 640px，透明底）
kai 巴頓 barton 妮雅 nia 米歐 sister_mio 莉瑟 lise / soldier brigand enemy_archer enemy_mage boss_garem
來源：art-src/ 兩張 5 人 sprite sheet（洋紅底），去背裁切；嵌入 src/assets/battle.ts（base64，因 snapshot push 僅文字檔）。
替換：換同名 PNG（建議高 640–900px、透明底、全身、朝右，我方/敵方程式自動翻轉）後重跑嵌入腳本產生 battle.ts。

生圖 Prompt 範本：modern high-detail Japanese fantasy anime, full-body character, battle-ready idle pose facing right, crystal light accents, solid flat magenta background #FF00FF, no text, no ground, no shadow + 角色描述。

## 其他素材
- 半身立繪 public/assets/portraits/*.webp（對話/菱形頭像/Cut-in），嵌入 src/assets/images.ts
- 地圖點陣 public/assets/sprites/*.png，嵌入 src/assets/sprites.ts
- 背景 public/assets/bg/{plain,fort}.webp
- 音訊：Web Audio 原創合成（src/audio/sfx.ts），無外部檔案、無版權音源；日後可換魔王魂/DOVA/効果音ラボ免費素材並在此記錄授權。
