# 美術聖經（Art Style Guide）

> 供 #23 生成新立繪、轉職外觀與據點大廳 UI 嚴格遵守。故事設定見 `docs/STORY_BIBLE.md`。

## 1. 核心畫風鎖定

> 唯一權威見 `docs/STYLE_LOCK.md`，本節與其一致，衝突時以 STYLE_LOCK 為準。
- **日系經典重度戰記 2D 動畫厚塗**：清晰深色輪廓線、柔和賽璐珞＋厚塗光影、沉穩戰場色調。
- **明確禁止**歐美無輪廓線暗黑寫實油畫、Q 版大頭萌系、暴露亮色手遊風、亮色高飽和賽璐璐平塗。
- 角色與背景光影一致：單一主光源、邊緣輪廓光克制、暗部保留筆觸層次；金屬用低飽和鋼灰與舊金，布料用沉色（深藍、酒紅、墨綠、灰褐）。
- 禁止程式手繪人形／小兵混入厚塗風（既有鐵律）；無法生成同水準素材時停下回報，不以程式圖形冒充。

## 2. 四類造型規則

### 2.1 異鄉學生（日本穿越者）
- 男學蘭／女深藍西裝校服為底，外搭**不對稱單側異界金屬肩甲、雕紋護腕、戰損繃帶與皮帶佩兵**。
- 隨 5 階轉職逐步增加鎧甲與披風比例；高階可選保留校服小印記（領結／校徽／布條）作異鄉人印記，非強制。
- 武器與校服形成反差：武士刀、薙刀、弓道弓等日系兵器可與異界甲冑混搭，但材質需做舊。
- **校服保留與戰場磨損（2026-12-26 拍板）**：穿越者學生一律保留現代校服元素（學蘭／西裝校服、領結、百褶裙等異鄉人印記），並帶戰場磨損破損（撕裂、泥污、補丁、繃帶）；隨 5 階轉職逐步換上異世界裝備（甲冑、披風、異界服飾比例增加），轉職後可自由換大陸民衣服、沒有絕對，小印記可選。**月見里 澪 T1 改定案為「薙刀部道服（白道服＋深藍袴）外搭破損深藍校服外套、深紅領結保留」**（巫女紅白束袖延至 T3 戰地巫女才登場，對齊 `STYLE_LOCK.md` §5 與 `APPEARANCE_EVOLUTION_42.md` C02）；理由全班突然被召喚，初期必學校衣服（制服或社團服如弓道服劍道服薙刀道服）＋破損；22名穿越者初期皆校服＋破損明顯；蒼真學蘭、楓破損學生服＋單側肩甲＋鮮紅圍巾維持明顯破損。莉瑟膚色定案正常白皙自然膚色（取消深色皮膚），深紫紅髮＋深酒紅低飽和魔導袍三色分離。

### 2.2 據點女老師（佐倉 栞）
- 唯一維持柔和現代日常便服：粉暖外套、白內搭、小吊墜、溫柔關懷神情。
- 與戰場鎧甲形成心靈避風港反差；不穿甲、不持武器、不上戰場。

### 2.3 異界大陸民
- 正統中世紀奇幻歐式板甲、教會修道袍與古魔導長袍。
- 絕不混入現代服飾（無校服、無現代外套、無現代配件）。

### 2.4 魔王軍魔物與泛用敵兵性別分流
- **魔物總則**：腐朽骨質、黑曜鱗甲、幽紫魔焰與詭異光眼的寫實暗黑厚塗怪物，嚴禁可愛化／賣肉手遊風。
- **無性別／野獸四系**：死靈（骨／破布／幽火）、魔獸巨人（粗糙獸皮與肌肉）、飛翼魔龍（膜翼／鱗／角）、異形邪眼（浮游眼球／觸手／黏液光澤），另含焦土魔狼與監牢魔蛛。
- **女性輪廓暗黑魔物（2 種，走詭譎悲劇感）**：**黑翼妖鳥（Harpy）**（蒼白冷峻女性輪廓＋墨黑腐羽巨翼＋禽爪，對應飛行魔物）與**哀嚎女靈（Banshee）**（百年收魂怨念殘影、破碎古裝與幽紫鬼火，對應 Ch.10 魔域亡靈）。
- **敵方女性普通兵（3 種）**：**帝國女修女／聖堂司祭**（白紅修道袍）、**帝國女天馬騎士**（銀白金邊翼甲）、**魔族女暗咒師**（微角、冷白膚、暗紫破舊祭袍）。全 14 種普通兵（6 男：3 女：5 中性覆面）與 8 種魔物詳細規格與英文提示詞見 `docs/ENEMY_UNITS_AND_MONSTERS.md`。

## 3. 可複用英文生圖提示詞

### Master Prompt（風格前綴，角色描述接在其後）
```
Japanese classic heavy war-chronicle 2D animation, cel-shaded painterly rendering, clear dark outlines,
muted desaturated steel and aged gold, battle-worn textures, somber medieval atmosphere,
detailed Japanese dark-fantasy character illustration, dramatic rim light, cinematic composition,
soft cel shading with painterly light and shadow, no text, no watermark
```

### 學生角色追加
```
Japanese high-school uniform under asymmetric single-shoulder medieval metal pauldron,
engraved vambrace, worn bandages, leather belt with sheathed weapon, optional school keepsake (ribbon / badge / cloth strip)
```

### 佐倉栞追加
```
gentle female high-school teacher in soft modern casual clothes, warm pink cardigan, white inner top,
small pendant necklace, caring expression, warm indoor light, no armor, no weapon
```

### 大陸民追加
```
authentic medieval European plate armor / church robes / ancient mage robes, heraldic cloth, aged leather and steel
```

### 魔物追加
```
decayed bone, obsidian scales, violet demonic flames, eerie glowing eyes, realistic dark-fantasy monster painting
```
> 敵方女性普通兵（帝國女修女／女天馬騎士／魔族女暗咒師）與女性輪廓暗黑魔物（黑翼妖鳥 Harpy／哀嚎女靈 Banshee）專用英文提示詞見 `docs/ENEMY_UNITS_AND_MONSTERS.md` §四（一律追加 `no fanservice, no revealing outfit`）。

### Negative Prompt
```
flat cel-shading, bright glossy anime colors, chibi, cute mascot style, vector illustration,
coloring book, plastic 3D render, oversaturated neon, modern streetwear (except the teacher and school uniforms),
text, watermark, logo, deformed hands, extra fingers, duplicate character
```

## 4. 據點大廳 UI 方向（未來實作）

- 木質歐式營帳背景（厚塗、暖燭光、木樑與帆布紋理）＋左側深色金屬邊框選單：**編成／管理／轉職／會話**。
- 佐倉栞立繪常駐右側（現代便服，與營帳形成避風港反差）；選單圖示一律離屏 Canvas／SVG／`src/assets/` 內嵌，嚴禁僅存 `public/` 導致線上破圖。
- 字體與面板延續現行深靛藍玻璃＋金線語言，但底圖改暖木色，避免與戰場冷藍混淆。

## 5. 詳細頁 5 階轉職歷程條

- 位置：角色詳細頁下層全寬紋章軌，5 格依 `PROMOTION_ROUTES` 顯示實際職業名，當前階段金色點亮、已過階段銀藍、未解鎖暗灰鎖定；禁止任何佔位階級名。
- 解鎖等級標註：Lv.1／5／12／22／32；等級不歸零。
- 蒼真／澪特殊線顯示專屬職業名（見故事聖經 §4），一般角色顯示共通路線名；大陸民首階使用見習職業變體。
- 紋章軌上方徽章列全域使用中文標籤「兵種／武器／特技」；兵種保留步兵／騎兵／飛行／重甲移動分類，左側加職業 SVG，並以劍冷鋼藍、弓翠林綠、槍騎珀金棕、魔導靛紫、治癒暖聖金、重甲鐵灰、飛行天青微光底色區分。

## 6. 圖示與紋理部署原則（對齊 `ARCHITECTURE.md` §8）

- **UI 圖示／魔法特效紋理**：維持離屏 Canvas／SVG 或 `src/assets/` 內嵌，確保首包立即可用。
- **角色大量戰鬥序列幀（#26-A 外部化演進）**：全面外部化為 `public/assets/sprites/{charId}/{tier}/{frame}.webp`（按章節動態預載＋缺檔自動降級內嵌 base64，詳見 `ARCHITECTURE.md` §8.2–8.4）；外部二進位 `.webp` 須透過正式 git push 或 GitHub 網頁上傳至 `public/assets/sprites/`，**切勿僅靠文字型 snapshot 推送卻以為已上線**。

## 召喚前日常造型（2026-12-26）
聖櫻高校日常：男學蘭金校徽釦、女西裝外套深紅領結百褶裙，禁肩甲破損武器，社團小物可；異變角色用異變前原色，神無月零除外。詳見 `CHARACTERS_43.md` 四。

## 7. 地圖小人比例・立繪精靈一致・三形態分級產圖（#25-DOC・2026-12-26）

### 7.1 戰棋地圖小人比例鎖定
- 統一 **3.5–4 頭身紮實比例**（對標《尤特納》，不跨格互擋、敵我同風格同體量；細節與顯示高單一來源見 `docs/STYLE_LOCK.md` §2）。
- 騎兵單位須具備一眼可辨之**馬匹側面剪影**（馬頭／馬身／四蹄／騎士分明），不得縮成步兵加馬頭的糊團。

### 7.2 立繪與戰鬥精靈一致性鐵律
- 敵將與雜兵戰鬥精靈之**性別、盔甲色系與頭盔造型必須與立繪及 `docs/CHARACTERS_43.md`、`docs/ENEMY_UNITS_AND_MONSTERS.md` 一致**，製圖前先對表、交付時並排目視核對。
- 例：葛雷姆為銀灰全身鋼鎧＋覆面鋼盔之鋼鐵守將；帝國魔導兵為**銀灰短髮男性法師**（對齊現行實裝立繪 `imperial_mage.webp`）；帝國女修女、女天馬騎士與魔族女暗咒師須維持明確女性特徵且禁暴露賣肉。性別／盔甲／頭盔任一不符即退回重繪，不得以換色冒充。

### 7.3 T1／T3／T5 三形態分級減壓策略
- **核心主角群（6–8 人）**：完整獨立繪製 T1／T3／T5 三形態＋必殺 3 幀。
- **其餘配角與敵將**：優先實裝登場形態；進階形態採「同職業骨架微調（披風／鎧甲配色／武器光效）」控管 14 章總工期，待章節進度需要再升級為獨立繪製。造型規格本身仍以 `docs/APPEARANCE_EVOLUTION_42.md` 為準，本節僅定產圖優先序。

## 8. 小人分級・站位安全線・擊殺回鏡（#26-A2 定案）
- **地圖小人分級**：步兵顯示高微縮約 **13.5%**（基準 94→**81**，我方依身高 77–83），不跨格互擋；**騎兵/Boss 1.28x 步兵（104）**，馬匹側面剪影與 Boss 輪廓一眼可辨。單一來源 `src/core/viewport.ts` `MAP_SPRITE_H/mapSpriteHeight`（`MAP_INFANTRY_H=81`、`MAP_CAVALRY_H=104`、`MAP_BOSS_SCALE=1.28`）。
- **groundY 安全線**：戰鬥地面線一般地形降 40px、橋/河統一 648/656（#26-A3 低視角2倍寬木橋全景，橋面68%~92%+）；Top Safe-Zone 安全線 y=132，精靈畫布頂 clamp 防 HUD 擋頭（詳 `docs/BATTLE_ANIM_SPEC.md` #26-A2 節）。
- **擊殺回鏡**：遠程擊殺消散後 300ms 回鏡至擊殺者側再結算，構圖不留空場。
- **素材載入（#26-B）**：音檔/戰鬥幀/地圖小人 runtime 走外部檔（`assets/audio/`、`assets/sprites/{charId}/t1/`、`assets/map/`），build 時 `scripts/extract-assets.mjs` 由 base64 文字源解碼產生；runtime 禁 import base64 源，缺檔靜默/退 idle 降級不中斷。
