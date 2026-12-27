# Ch.05 素材清冊（feat/muse-ch05-art，基於 main 6b6b554）

二進位 WebP 由 Antigravity 代推：解壓 ch05-assets.zip 後將 `public/` 覆蓋至 repo 根目錄。文字檔（4 份對話 JSON＋本清冊）經分支 PR 推送；未改引擎程式碼、未直推 main、無 Base64 入 .ts。

## 7 新單位 kotone/marcus/makoto/onizuka/barto/evil_eye/ogre_beast
- `public/assets/portraits/{id}.webp` 864×1152 透明立繪
- `public/assets/face/{id}.webp` 256×256 臉裁（marcus 手工校準；evil_eye 為眼球特寫）
- `public/assets/map/{id}.webp` 3.5 頭身小人：kotone/makoto/evil_eye 190×240，其餘 256×240；marcus 天馬 104px 顯示級、ogre_beast 94px 級、evil_eye 帶半透明橢圓地面陰影
- `public/assets/sprites/{id}/t1/{idle,run1,run2,windup,strike,recovery,hurt,dodge}.webp` 512×320 朝右；marcus/evil_eye 浮空 y=290
- 待總監審：barto 立繪斧刃右緣原圖裁切、evil_eye/ogre_beast 小人由立繪縮製（非專屬 3.5 頭身重繪）、evil_eye strike 光束至格緣、marcus strike 槍尖跨格已切齊

## supply_cart
- `public/assets/map/supply_cart.webp` 256×240；`sprites/supply_cart/t1/{idle,hurt}.webp` 靜態受擊圖（免 8 幀，idle/hurt 同圖）

## 背景
- `bg_ch05_map.webp` 3120×2160（26×18，北入口/中央十字/西帝國峽谷/東魔王軍峽谷/南脫出/東北岩窟；AI 斜俯視，落格精度未驗，套用前疊格檢查，寶箱點 (23,2) 需主程對齊）
- `bg_ch05_battle_canyon.webp` 2560×720 2W，地平 y=562/720
- `bg_ch05_canyon_crossroads.webp` 1280×720 過場 CG（ch05CanyonCrossroads）

## 對話
- ch05_opening / ch05_marcus_kotone / ch05_boss_retreat / ch05_ending（含 bg/bgm/sfx Cue；loader/backgrounds/spriteManifest 註冊待主程，避免以舊本地 src/assets 覆蓋遠端）

## 聯絡表（zip 外另附，zip 內 review/ 亦含）
- review_01_characters.png / review_02_map_sprites.png / review_03_backgrounds.png（戰鬥背景標 y=562/720 紅虛線，僅預覽）
