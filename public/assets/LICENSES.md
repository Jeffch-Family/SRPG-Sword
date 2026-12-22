# 素材來源記錄

- portraits/*.webp、bg/*.webp：2026-12-18 以 AI 圖像生成原創角色立繪表與背景後裁切，
  角色為原創設計（凱/巴頓/妮雅/蕾娜/莉瑟/葛雷姆與敵方範本），不使用參考圖人物。
  原始生成圖存於本機 art-src/（未推上 repo）。
- 地圖地形、點陣小人、UI：程式繪製（PixiJS Graphics + CSS），無外部素材。
- 音效/BGM：Web Audio 合成，無外部檔案。之後若換免費素材（魔王魂/DOVA-SYNDROME 等），
  逐項在此記錄來源站、作者、曲名、URL、授權與下載日期。

- 地圖點陣角色 sprite sheet: AI 生成原創（2026-12-18），去背裁切後 base64 內嵌 src/assets/sprites.ts，PNG 存 public/assets/sprites/（本機）

- 階段1.7 新增 AI 生成戰鬥背景：public/assets/bg/forest.webp（森林）、bridge.webp（橋樑/河岸），base64 內嵌 src/assets/images.ts（bg_forest/bg_bridge），依地形切換（草原 plain/森林 forest/橋河 bridge/要塞 fort）。
