# 第一章地圖底圖規格（MAP_BG_SPEC）

## 1. 精確尺寸與顯示對齊

| 項目 | 值 |
|---|---|
| 底圖像素 | **1920 × 1440**（4:3） |
| 網格 | **16 列 × 12 行**，每格底圖 **120 × 120 px** |
| 遊戲邏輯 | `TILE = 60`，地圖顯示 **960 × 720**，左上角 `(MAP_X, MAP_Y=0)` |
| 縮放 | 底圖以 0.5 倍顯示（2x 解析度，手機/Retina 清晰） |
| 格座標換算 | 格 `(x,y)` 中心 = 底圖 `((x+0.5)*120, (y+0.5)*120)`；邏輯座標 `(MAP_X + x*60 + 30, y*60 + 30)` |
| 觸控座標 | 不變：`gx = floor((px - MAP_X) / TILE)`（main.ts 既有邏輯，未更動） |
| 滿版兩側延伸 | 邏輯寬 > 960 時（20:9 / 21:9），`MAP_X` 置中，兩側由 mapScene 程式繪製草原斑塊＋遠樹延伸，無黑邊；底圖本身只覆蓋 16×12 格範圍 |
| 疊加層 | 底圖之上只疊：淡格線（白 alpha .07）＋邊框、河流水波微動、移動/攻擊範圍面、白色路徑箭頭、單位（含徽章）、四角 L 準星。底圖內**無**格線、文字、單位、UI |

目前內嵌圖：`src/assets/mapBg.ts`（WebP quality 84，212,464 bytes，base64 約 283 KB）。
原圖存本機 `art-src/map/chapter01_bg.png`（1920×1440）與 `.webp`。
繪製方式：程式精繪（PIL，2880×2160 超取樣後縮至 1920×1440），依
`data/chapters/chapter01.json` 的 terrain grid 逐格定位，保證對齊。
（曾嘗試 AI 生圖，工具內部錯誤未產出；下方 prompt 可供日後以 AI 圖替換。）

## 2. 16×12 網格對齊說明（以 chapter01.json 為準）

```
y\x 0123456789abcdef
 0  ppppppppppwwwwww
 1  ppffppppppwtttgw
 2  pffpppppppwtttpw
 3  ppppffppppwwwwpw
 4  pppprrpppppppppp
 5  ppffrrppffpppppp
 6  ppffrrppffppffpp
 7  pppprbppppppffpp
 8  ppppprrppppppppp
 9  pvppprrppffppppp
10  ppppprrppppppppp
11  pppppppppppppppp
```
`p`=plain `f`=forest `r`=river `b`=bridge `v`=village `t`=fort `g`=gate `w`=wall

關鍵地物（格座標，底圖內位置）：
- **河流**：x≈4–5（y4–6）→ x4（y7）→ x5–6（y8–10）斜向彎曲緞帶，寬約 1.4 格，
  泥岸→沙岸→深水→亮面多層，岸邊碎石、蘆葦、水波紋；源頭約 (4.5,3.4)、尾端約 (5.5,10.6)，
  不侵入 y0–3 與 y11。
- **橋 (4-5,6-7) 雙排**：木板橋面東西向橫跨整條河（視覺橋身約 x3.86–6.14，中心對齊橋格），
  雙側欄杆＋橋柱、石砌橋墩、橋下陰影與水花。
- **森林**（20 格）：(2,1)(3,1)(1,2)(2,2)(4,3)(5,3)(2,5)(3,5)(8,5)(9,5)(2,6)(3,6)
  (8,6)(9,6)(12,6)(13,6)(12,7)(13,7)(9,9)(10,9)；每格 6 棵闊葉/針葉混植，
  樹冠可微溢格邊（≤0.3 格）形成連續林相，地面有林下陰影與蕨類。
- **村莊 (1,9)**：紅瓦木構小屋（暖窗、煙囪炊煙）、籬笆、菜園、乾草堆、木桶。
- **小徑**：村莊 (1,9) → 橋 (4-5,6-7) 雙排 → 東北平原 → 要塞南側走廊 (14,3) → 城門石階。
- **要塞**（右上 x10–15, y0–3）：
  - 城牆 `w` 圍成周邊：y0 全列、x10 與 x15（y1–3）、y3 的 x10–13；x14,y3 為走廊缺口。
  - 牆體有厚度：牆頂步道＋垛口（merlons）、內/外牆面分色、南牆高立面＋扶壁＋箭孔、
    石塊砌紋、苔蘚、紅底星紋菱形旗幟（原創圖騰）、火把。
  - 四角圓塔（錐形石板藍屋頂、旗幟、箭孔、落地陰影）。
  - 內部 `t`（x11–13, y1–2）：石砌主堡（陡屋頂、老虎窗、旗幟、拱門）＋石板庭院
    （水井、木箱、牆邊石階）。
  - **城門 `g` 在 (14,1)**（注意：JSON 實際值，非 (13,1)）：雙小塔夾拱洞、
    鐵柵（portcullis）、旗幟、向南石階接走廊 (14,2)–(14,3) 與城外小徑。
- 其餘為自然草地：大面積明暗斑塊、筆觸草紋、野花、灌木、岩石；光源左上、陰影右下。
- **Ch.01 要塞底圖保護與戰鬥背景分流（PR #84 定案）**：
  - `makePainterlyOverlay()` 必須對要塞區域（`x=10..15, y=0..3`）採 `evenodd` 裁切，並跳過 `isProtectedFeature` 地標格；嚴禁在西北塔樓上疊畫重複泥路，或以不透明 `gate-slab` 色塊覆蓋城堡拱門（僅保留半透明石階高光標示）。
  - Ch.01 `fort`／`gate`／`wall`／`village` 格戰鬥背景正式路由至 `BACKGROUNDS.plainFortress`（石造邊境要塞），與平原草地背景明確分離。

驗證方式：底圖疊 120px 間隔格線逐格核對上表地物落格（本次已目視核對通過）。

## 3. 替換底圖：外部檔優先（assets/maps/chapter01_bg.png）

載入順序（`src/render/mapScene.ts` `drawChapter01Bg`）：
1. 先顯示內嵌 WebP（`src/assets/mapBg.ts`），保證線上一定有圖。
2. 同時嘗試載入 **`assets/maps/chapter01_bg.png`**；成功後換上該圖（外部檔優先），
   失敗（404 等）則維持內嵌圖，不影響遊戲（主控台可能出現一筆 404，屬預期）。

放置方式（Vite `public/` 靜態目錄）：
```
public/assets/maps/chapter01_bg.png   →  部署後 URL: assets/maps/chapter01_bg.png
```
替換圖要求：
- **1920 × 1440**（最低 960 × 720；比例必須 4:3，否則會被拉伸至 960×720 顯示）。
- 內容逐格對齊第 2 節網格；無格線、無文字、無單位、無 UI、無邊框，滿版出血。
- PNG 或改名同路徑的 JPEG/WebP 皆可（瀏覽器依內容解碼，不看副檔名），
  建議 WebP/JPEG 壓至 < 600 KB。

⚠️ **snapshot push 限制**：目前推送僅支援 UTF-8 文字檔，二進位 PNG 無法隨 snapshot 上線。
因此外部檔只在「本機 dev / 完整檔案部署」時生效；線上版本靠內嵌 base64 WebP。
若要讓新圖隨 snapshot 上線，須重新內嵌：
```bash
python3 -c "from PIL import Image; Image.open('chapter01_bg.png').convert('RGB').save('chapter01_bg.webp',quality=84,method=6)"
# 再將 webp base64 寫入 src/assets/mapBg.ts 的 CHAPTER01_MAP_BG（格式見該檔）
```

## 4. 生圖 Prompt（AI 替換圖用，已驗證版面描述）

> Single seamless hand-painted top-down 2D tactical RPG battle map background, exactly 4:3
> landscape, orthographic bird's-eye view with slight oblique height on buildings and walls,
> NO grid lines, NO text, NO characters, NO units, NO UI, NO border, edge-to-edge painting.
> The map is a strict invisible 16 columns x 12 rows grid; every feature must stay inside its
> assigned cells so gameplay tiles align. Layout by grid coordinates (x 0-15 left to right,
> y 0-11 top to bottom): lush natural green grassland with painterly brush strokes, small dirt
> path, scattered wildflowers and bushes everywhere else. A blue river with muddy stone banks,
> reeds and white water ripples flows diagonally: it enters around x=4-5 at y=4, runs through
> x=4-5 at y=5-6, x=4 at y=7, then bends to x=5-6 at y=8-10 and ends near the bottom around
> y=10; it must NOT touch the top rows y=0-3 or bottom row y=11. One wooden plank bridge with
> rails and stone abutments crosses the river exactly at cells (4-5,6-7), deck running east-west.
> Dense dark-green forest tree clusters with individual canopies, trunks and soft shadows
> exactly at cells: (2,1),(3,1),(1,2),(2,2),(4,3),(5,3),(2,5),(3,5),(8,5),(9,5),(2,6),(3,6),
> (8,6),(9,6),(12,6),(13,6),(12,7),(13,7),(9,9),(10,9) and nowhere else as dense forest.
> One small village cottage with red-brown roof, timber walls, warm windows, fence and garden
> exactly at cell (1,9). A winding light-brown dirt path connects village (1,9) eastward to
> bridge (4-5,6-7), continues east and northeast across the plain to the fortress gate approach at
> (14,3)-(14,2). Top-right fortress occupying x=10-15, y=0-3: thick grey stone curtain walls
> with visible wall thickness, top walkway, crenellated battlements/merlons, corner round
> towers with conical slate-blue roofs at the four corners, stone-block texture, moss, long
> soft shadows; stone-paved inner courtyard and a keep building in the interior cells
> x=11-13, y=1-2; a prominent arched gatehouse with dark arch tunnel, portcullis, twin small
> towers, banners and stone steps exactly at cell (14,1), opening south to a narrow paved
> corridor at (14,2)-(14,3); wall cells form the full perimeter x=10-15 at y=0, x=10 and x=15
> at y=1-3, x=10-13 at y=3. Warm late-afternoon sunlight from upper-left, soft shadows to
> lower-right, muted desaturated heavy war-chronicle painterly background（對齊 `STYLE_LOCK.md` §1 低飽和戰記色調，已移除舊版高飽和 anime 措辭）, high detail, crisp readable
> terrain shapes, no checkerboard pattern, no square tiles visible.

尺寸指定 `1920x1440`。AI 圖通常無法精確落格，產出後必須疊格線核對第 2 節，
偏差大時以程式繪製版為準或局部修圖後再替換。

## 5. 地圖上層（聖火式，原創實作於 mapScene.ts）

- **移動範圍**：連片青藍光面（滿格無縫、棋盤微差、上緣高光）＋淡十字紋＋
  僅外圍邊界的發光框（寬光暈＋亮芯＋白線），整體呼吸脈動。
- **攻擊範圍**：淡粉紅面＋粉紅外框；與移動重疊格自然混成紫粉。
- **路徑箭頭**：白色折線＋青光暈＋箭頭＋起點圓點。選中單位時預覽
  「單位 → 游標格」（游標不在移動範圍時指向最近移動格，範圍內 BFS）；
  `animateMove` 實際移動前先亮箭頭 300ms（敵我皆然，路徑為真實 path）。
  注意：預覽 BFS 為無權重最短路，可能與 main 的地形代價路徑略有不同，僅作預覽。
- **單位標記（已對齊 `STYLE_LOCK.md` §2・2026-12-26 定案）**：**已正式移除 48×60 菱形立繪頭像徽章**（避免遮擋小人頭部與畫風不搭）；改以小人本身造型＋腳下陣營環（青=我方／紅=敵方／綠=友軍 NPC）＋左側武器小圖示＋腳下弧形 HP 呈現，僅 Boss 與選中單位於頭頂上方保留 **12×16 小型菱形標記**。
- **游標**：四角 L 型準星（白芯＋深描邊，呼吸微動）＋中心點，取代舊菱形框。
- **地圖互動物件層（`propLayer`／`syncProps()`，PR #83 定案）**：寶箱、礦工牢籠、鐵柵門、翡翠脫出箭頭、戰旗、枕木鐵軌網（`drawRailNetwork()`）與發光熔爐核心（`furnace-core`）一律繪於獨立 `propLayer`，並透過 `tileToLogical()` 精準落格；**PixiJS v8 防呆紅線**：禁止多個物件共用未重置路徑的 `Graphics` 實例繪製（防 path bleed 串線汙染）。
- Ch.01–Ch.06 皆已啟用專屬高解析地圖底圖（Ch.02–Ch.06 走外部 WebP，Ch.06 由 `drawChapter06Bg()` 載入，共用上述範圍/路徑/徽章/準星/物件層）；尚未製圖之後續章節自動回退程式地形繪製。

## 6. 戰鬥背景全景（`#26-A` 高配 `2W` 全景規格定案・2026-12-27 強制升級）
- **標準尺寸**：**`2560 × 720`**（2 倍 1280×720 邏輯寬；高解析原稿 `3840 × 1080` WebP quality 84），左右地形連續無縫拼接，外部路徑一律置於 `public/assets/bg/bg_chXX_battle_<theme>.webp`（嚴禁 >8 KB Base64 寫入 `.ts`）。
- **高配鐵律（每章新地景必配專屬 `2W` 戰鬥背景）**：
  1. **場景 100% 吻合地圖地形**：凡章節出現新大場景或核心特殊地形（例：Ch.02 焦土燃燒村落必配**火燒村落 2W 戰場**、Ch.03 地下礦坑必配**昏暗火把礦道與軌道 2W 戰場**、Ch.04 黎明堡之夜必配**月夜火盆要塞庭院 2W 戰場**），**嚴禁**沿用 Ch.01 陽光草原／要塞圖敷衍。
  2. **戰鬥背景與過場 CG 分離**：正式高配版須獨立繪製 `2560×720` 原生 `2W` 戰鬥橫景（地面立足線水平穩定、無過場對話構圖遮擋），不得長期拿 `1280×720` 劇情過場 CG 鏡像代打（僅於新圖尚未交付前作過渡降級）。
  3. **地平線與角色站位安全區**：地面立足線固定於 **畫布高度 78%（`y = 562 / 720`）**，左右兩端各保留 12% Pan 安全邊距；攻方起站於全景左段、守方站於全景右段，遠距投射物飛行時鏡頭**跟箭 Pan** 平移全景，反擊平滑回拉；缺圖時自動降級，禁單邊甩鏡、禁角色被切出畫面。

### 6.1 全 14 章高配 `2W` 戰鬥背景專屬檔名清冊與 Ch.01–Ch.06 狀態

| 章節 | `BACKGROUNDS` 建議鍵名 | 外部檔名（`public/assets/bg/`） | 規格尺寸 | 適用地形與畫面要求 | 現況／盤點狀態 |
| :--- | :--- | :--- | :---: | :--- | :---: |
| Ch.01 | `bridgeBattle` | `bg_bridge_battle.webp` | 2560×720 | 河流木橋戰鬥全景 | ✅ 原生 2W 完工 |
| Ch.01 | `ch01BattlePlain`／`ch01BattleForest`／`plainFortress` | `bg_ch01_battle_plain.webp`、`bg_ch01_battle_forest.webp`、（內嵌 `plainFortress`） | 2560×720 | 邊境要塞平原／森林原生 2W 升級；`fort`/`gate`/`wall`/`village` 路由至 `plainFortress`（PR #84） | ✅ 已完工並已接線 |
| **Ch.02** | **`ch02BattleScorched`** | **`bg_ch02_battle_scorched.webp`** | **2560×720** | **焦土燃燒村落（火燒木屋、焦黑泥路、火星濃煙與赤色暮光）；供 Ch.02 火焰／村莊／平地格專用** | **✅ 原生 2W 完工並已接線（封板 PASS）** |
| **Ch.03** | **`ch03BattleMine`** | **`bg_ch03_battle_mine.webp`** | **2560×720** | **地下血色礦坑（昏暗火把坑道、礦車鐵軌、木撐架與遠處鐵牢）；供 Ch.03 全礦坑格專用** | **✅ 原生 2W 完工並已接線（封板 PASS）** |
| **Ch.04** | **`ch04BattleNight`** | **`bg_ch04_battle_night.webp`** | **2560×720** | **夜間黎明堡石造庭院（月光、燃燒火盆、城牆石柱與反抗軍旗）；供 Ch.04 夜間守城專用** | **✅ 原生 2W 完工並已接線（封板 PASS）** |
| **Ch.05** | **`ch05BattleCanyon`** | **`bg_ch05_battle_canyon.webp`** | **2560×720** | **荒岩峽谷十字糧道、高崖隘口與揚塵** | **✅ 原生 2W 完工並已接線（封板 PASS）** |
| **Ch.06** | **`ch06BattlePrison`**／`ch06BattleFurnace` | **`bg_ch06_battle_prison.webp`**、`bg_ch06_battle_furnace.webp` | **2560×720** | **冰冷結晶監牢走廊（已實裝）／幽紫靈魂熔爐分廠核心室** | **✅ `prison` 已完工接線（封板 PASS）** |
| Ch.07 | `ch07BattlePlains` | `bg_ch07_battle_plains.webp` | 2560×720 | 西境黃昏平原、糧倉村落與騎兵大道（總監拍板定案檔名；`ch07WestBridge`／`ch07SouthHill` 對話鍵複用） | ✅ 原生 2W 完工並已接線（封板 PASS） |
| Ch.08 | `ch08BattlePlains` | `bg_ch08_battle_plains.webp` | 2560×720 | 血色殘陽大平原會戰、遍野戰旗與硝煙 | ✅ 原生 2W 完工並已接線（封板 PASS） |
| Ch.09 | `ch09BattleBurningFort` | `bg_ch09_battle_burning_fort.webp` | 2560×720 | 戰火燃燒的黎明堡城街與鍛冶工坊爐火 | 規劃定案（Ch.09 批次） |
| Ch.10 | `ch10BattleScorchedAltar` | `bg_ch10_battle_scorched_altar.webp` | 2560×720 | 北方魔域焦黑熔岩裂隙與古老魔王祭壇 | 規劃定案（Ch.10 批次） |
| Ch.11 | `ch11BattleWinterFort` | `bg_ch11_battle_winter_fort.webp` | 2560×720 | 飄雪黑鐵帝國雙城門防線與高地炮台 | 規劃定案（Ch.11 批次） |
| Ch.12 | `ch12BattleSilverBridge` | `bg_ch12_battle_silver_bridge.webp` | 2560×720 | 飛雪帝都白銀長橋、冰霧護城河與巨型城門 | 規劃定案（Ch.12 批次） |
| Ch.13 | `ch13BattleCathedral` | `bg_ch13_battle_cathedral.webp` | 2560×720 | 大聖堂外殿彩繪高窗、大理石迴廊與破碎聖陣 | 規劃定案（Ch.13 批次） |
| Ch.14 | `ch14BattleFurnaceCore` | `bg_ch14_battle_furnace_core.webp` | 2560×720 | 靈魂熔爐中樞、四座導魂柱與深空星界裂隙 | 規劃定案（Ch.14 批次） |
| Ch.14 | `ch14BattleDawnResonance` | `bg_ch14_battle_dawn_resonance.webp` | 2560×720 | 星界破曉・共鳴領域（崩碎大聖堂穹頂、深靛星海、地平線破曉晨金、蒼藍星紋祭壇與上浮星屑；立足線 `y = 562 / 720`、左右 12% Pan 安全邊距；未製圖前降級 `ch14BattleFurnaceCore`） | 規劃定案（Ch.14 合體技專屬） |

## 7. 全 15 章地圖底圖規劃總表（Ch.00–Ch.14 擴充索引）

> 本表將 `MAP_BG_SPEC` 從單章擴充至全作 15 章規格索引；所有底圖依 `格數 × 120px` 產出（2x Retina）並遵循 `STYLE_LOCK.md` 低飽和戰記色調。截至 Ch.06 封板 PASS，Ch.01–Ch.06 地圖底圖與原生 2W 戰鬥全景皆已完工上線；Ch.07–Ch.14 依製作批次逐章展開精確座標表。

| 章節 | 地圖網格 | 底圖建議像素（120px/格） | 核心地景主題 | 對應戰鬥全景背景需求 | 狀態 |
| :--- | :---: | :---: | :--- | :--- | :---: |
| Ch.00 序章 | —（劇情過場） | — | 聖櫻高校黃昏教室／帝國大聖堂／焦土死地 | 對話背景×3（無戰棋地圖） | 待製 |
| Ch.01 邊境要塞突圍 | 16×12 | 1920×1440 | 草原／森林／河流木橋／村莊／右上石造要塞 | 草原／森林／橋樑／要塞（已內嵌／`plainFortress`） | ✅ 已完工 |
| Ch.02 焦土與叛旗 | 22×16 | 2640×1920 | 燃燒邊境村落（火地形）／東側高台／北方大路／西側脫出點 | `bg_ch02_battle_scorched.webp`（焦土火燒村落 `2W` 全景） | ✅ 已完工（封板 PASS） |
| Ch.03 血色礦坑 | 24×16 | 2880×1920 | 地下礦坑／礦車軌道／4 組鐵牢／北側督軍高台 | `bg_ch03_battle_mine.webp`（昏暗火把礦坑 `2W` 全景） | ✅ 已完工（封板 PASS） |
| Ch.04 黎明堡之夜 | 22×18 | 2640×2160 | 夜間黎明堡／中央旗幟廣場／四面城牆與雙城門 | `bg_ch04_battle_night.webp`（夜間要塞庭院 `2W` 全景） | ✅ 已完工（封板 PASS） |
| Ch.05 斷罪的十字路 | 26×18 | 3120×2160 | 峽谷糧道／岩壁隘口／中央十字交匯點 | `bg_ch05_battle_canyon.webp`（峽谷岩道 `2W` 全景） | ✅ 已完工（封板 PASS） |
| Ch.06 聖痕的真相 | 24×18 | 2880×2160 | 室內監牢／結晶管線／鐵柵牢區／熔爐分廠核心室 | `bg_ch06_battle_prison.webp`（結晶監牢大廳 `2W` 全景） | ✅ 已完工（封板 PASS） |
| Ch.07 舊土的鐵騎 | 26×18 | 3120×2160 | 西境平原／中央糧倉村落／雙騎兵大道／西側雙橋 | `bg_ch07_battle_plains.webp`（西境黃昏平原 `2W` 全景） | ✅ 已完工（封板 PASS） |
| Ch.08 大平原會戰 | 30×20 | 3600×2400 | 血色黃昏大平原／西側難民道／散落林地與村落 | `bg_ch08_map.webp` / `bg_ch08_battle_plains.webp`（血色黃昏戰場 `2W` 全景） | ✅ 已完工（封板 PASS） |
| Ch.09 黎明堡陷落與反擊 | 26×20 | 3120×2400 | 戰火黎明堡／中央指揮塔／東側鍛冶工坊／雙城門 | 烈焰堡壘街道 `2W` 全景 | 規劃中 |
| Ch.10 焦土的彼端 | 26×20 | 3120×2400 | 北方魔域焦土／熔岩裂隙／東西遺民聚落／中央祭壇 | 焦土熔岩祭壇 `2W` 全景 | 規劃中 |
| Ch.11 鐵血的誓約 | 28×20 | 3360×2400 | 帝國西部防線／雙城門要塞牆／兩側炮台高地 | 帝國防線城牆 `2W` 全景 | 規劃中 |
| Ch.12 碎裂的誓言 | 28×18 | 3360×2160 | 冬季帝都白銀城門／中央護城河長橋／兩翼箭塔 | 飛雪白銀長橋 `2W` 全景 | 規劃中 |
| Ch.13 虛偽的聖光 | 26×20 | 3120×2400 | 大聖堂外殿／靈魂防禦陣×4／雙側迴廊／東側換防道 | 大聖堂外殿 `2W` 全景 | 規劃中 |
| Ch.14 終戰 | 26×20 | 3120×2400 | 靈魂熔爐中樞／四角導魂柱／星界結晶迴廊 | 靈魂熔爐中樞＋星界破曉・共鳴領域 `2W` 全景 | 規劃中 |

## 8. 全 15 章過場背景 CG 清冊（Ch.00–Ch.14，`DialogueLine.bg` 唯一索引）

> **目的**：消除跨章「空降下一章」斷層，統一管理全作所有章間過場、章內關鍵轉折與三結局之 `1280×720` WebP 背景 CG（風格遵循 `STYLE_LOCK.md` §1，音訊氣氛對齊 `BGM_TRACKS.md` §五～六）。
> **路徑規則**：新增過場背景一律走外部路徑 `assets/bg/<檔名>.webp`（透過 `scripts/extract-assets.mjs` 或 `public/assets/bg/` 交付），並於 `src/assets/backgrounds.ts` 註冊 `BACKGROUNDS` 鍵名與 `storyBgFor()` 降級後備圖。

| 序號 | `BACKGROUNDS` 鍵名 | 外部檔名（`assets/bg/`） | 適用章節與過場段落 | 畫面構圖與光影重點 | 搭配氣氛／BGM（`BGM_TRACKS`） | 狀態 |
|---:|---|---|---|---|---|:---:|
| 1 | `ch00ClassroomSunset` | `bg_ch00_classroom_sunset.webp` | Ch.00 鏡頭一（日常）／Ch.12 栞回憶插播 | 聖櫻高校二年 B 班黃昏教室、斜照橙紅夕陽、黑板與點名簿 | `school` / `story_school` | 待製 |
| 2 | `ch00CathedralSummon` | `bg_ch00_cathedral_summon.webp` | Ch.00 鏡頭二～三（白光降臨與數值鑑別） | 帝國大聖堂穹頂白金聖陣、冰冷高台與教皇逆光剪影 | `dark_conspiracy` / `story_dark` | 待製 |
| 3 | `ch00WastelandExile` | `bg_ch00_wasteland_exile.webp` | Ch.00 鏡頭四（焦土求生接 Ch.01） | 荒涼焦土峽谷、暮色灰雲與倒伏枯木（流放起點） | `dark_conspiracy` / `story_dark` | 待製 |
| 4 | `plainFortress` | （內嵌 `bg_plain_fortress.webp`） | Ch.01 開場／戰後要塞升旗／Ch.01 要塞格戰鬥 | 黎明邊境要塞平原、微亮晨光與要塞石牆 | `prep` / `map_player` | ✅ 已有 |
| 5 | `ch01CellarObelisk` | `bg_ch01_cellar_obelisk.webp` | Ch.01 戰後彩蛋／Ch.06 回憶（收魂方尖碑） | 陰暗要塞石窖、發著冷紫幽光的小型收魂方尖碑 | `dark_conspiracy` / `story_dark` | ✅ 已有 |
| 6 | `ch02MarchSmoke` | `bg_ch02_march_smoke.webp` | Ch.01→Ch.02 過場前半（北上山道遠眺黑煙） | 北上荒野山道行軍、遠方地平線升起刺目黑煙與火光 | `dark_conspiracy` / `story_dark` | ✅ 已有 |
| 7 | `ch02BurningVillage` | `bg_ch02_burning_village.webp` | Ch.02 過場後半／軍議／Turn 5 黑羽司／戰後 | 焦土燃燒邊境村落、殘破木屋烈焰與赤色暮光 | `scorched_escape` / `map_urgent` | ✅ 已有 |
| 8 | `ch03MineEntrance` | `bg_ch03_mine_entrance.webp` | Ch.02→Ch.03 過場（抵達血色礦坑外圍） | 鏽紅礦山崖壁、木架坑口與火把巡哨鐵柵 | `underground_mine` / `story_dark` | ✅ 已有 |
| 9 | `ch03MineInterior` | `bg_ch03_mine_interior.webp` | Ch.03 軍議／Turn 2 劫牢／戰後清點 | 昏暗地下礦道、礦車鐵軌、鐵牢與魔力汲取晶石 | `underground_mine` / `map_underground` | ✅ 已有 |
| 10 | `ch03RidgeValhart` | `bg_ch03_ridge_valhart.webp` | Ch.03 戰後暗線（瓦爾哈特俯瞰山脊） | 黃昏山脊逆光、遠方礦坑微光與舊土殘旗 | `dark_conspiracy` / `story_dark` | ✅ 已有 |
| 11 | `ch04FortNight` | `bg_ch04_fort_night.webp` | Ch.03→Ch.04 過場／黎明堡之夜／第一幕收尾 | 月下石造黎明堡中庭、火盆燃燒與高懸反抗軍旗 | `night_stealth` / `map_night` | ✅ 已有 |
| 12 | `ch05CanyonCrossroads` | `bg_ch05_canyon_crossroads.webp` | Ch.04→Ch.05 過場／第二幕開幕三方混戰 | 荒岩峽谷十字糧道、兩側高崖與三方煙塵 | `epic_rival` / `map_act2` | ✅ 已有 |
| 13 | `ch06StigmaPrison` | `bg_ch06_stigma_prison.webp` | Ch.05→Ch.06 過場／潛行滲透／聖痕監牢 | 冰冷灰白帝國監牢走廊、鐵柵與淡紫結晶管線 | `night_stealth` / `map_prison` | ✅ 已有 |
| 14 | `ch06SoulFurnace` | `bg_ch06_soul_furnace.webp` | Ch.06 熔爐核心真相／超載脫逃 | 巨大幽紫靈魂熔爐分廠核心室、發光收魂導管 | `dark_conspiracy` / `story_dark` | ✅ 已有 |
| 15 | `ch07GranaryCamp`（`ch07GranaryVillage`／`ch07WestBridge`／`ch07SouthHill` 複用 `bg_ch07_battle_plains.webp`） | `bg_ch07_granary_camp.webp` | Ch.06→Ch.07 過場／舊土防線／葛雷姆回收（封板 PR 微調開場村落鍵避免劇透跪地葛雷姆） | 西境廣闊金黃黃昏草原、糧倉木屋與葛雷姆卸盔過場 | `epic_rival` / `map_act2` | ✅ 已有 |
| 16 | `ch08GreatPlainsCg` | `bg_ch08_great_plains_cg.webp` | Ch.07→Ch.08 過場／大平原會戰／雙宿敵／戰後低谷 | 法爾大平原血色殘陽、遍野戰旗與硝煙 | `epic_rival` / `battle_rival` | ✅ 已完工接線 |
| 17 | `ch09BurningDawnfort` | `bg_ch09_burning_dawnfort.webp` | Ch.08→Ch.09 過場（回援陷落黎明堡）／鍛冶重鑄 | 火海中的黎明堡城街、鍛冶工坊熾熱爐火與晨曦破雲 | `scorched_escape` / `map_urgent` | 待製 |
| 18 | `ch10DemonScorched` | `bg_ch10_demon_scorched.webp` | Ch.09→Ch.10 過場（北伐魔域焦土）／霧島朔終局 | 焦黑熔岩裂隙與灰暗天幕、遠方古老祭壇 | `scorched_escape` / `map_act3` | 待製 |
| 19 | `ch10ZeroAltar` | `bg_ch10_zero_altar.webp` | Ch.10 初代魔王神無月弦對峙與百年反制星晶交付（鍵名保留相容） | 崩毀百年魔王祭壇、星塵光粒與古舊破損制服殘片 | `sacred_finale` / `battle_zero` | 待製 |
| 20 | `ch11WinterFortress` | `bg_ch11_winter_fortress.webp` | Ch.10→Ch.11 過場／冬季帝國西線要塞／瓦爾哈特決斷 | 飄雪黑鐵帝國雙城門要塞與高地炮台 | `epic_rival` / `map_act3` | 待製 |
| 21 | `ch12SilverBridge` | `bg_ch12_silver_bridge.webp` | Ch.11→Ch.12 過場／白銀長橋決戰／栞舉點名簿解咒 | 飛雪中的帝都白銀長橋、護城河冰霧與宏偉城門 | `epic_rival` / `battle_rival` | 待製 |
| 22 | `ch13CathedralOuter` | `bg_ch13_cathedral_outer.webp` | Ch.12→Ch.13 過場／大聖堂外殿／奧蕾莉亞說得 | 彩繪玻璃高窗聖堂迴廊、破碎聖光防禦陣 | `epic_rival` / `battle_rival` | 待製 |
| 23 | `ch14FurnaceCore` | `bg_ch14_furnace_core.webp` | Ch.13→Ch.14 過場／靈魂熔爐中樞終戰／星界裂隙 | 宏偉星界結晶中樞、四座巨型導魂柱與深空星門 | `sacred_finale` / `battle_seraphim` | 待製 |
| 24 | `ch14EndingDawn` | `bg_ch14_ending_dawn.webp` | Ch.14 結局 A（破曉鐵王）／結局 C（破曉憲章） | 朝陽普照黎明堡、共治聯邦與櫻花原野（鐵王孤高背影／四方共治慶典） | `sacred_finale` / `ending_a`／`ending_c` | 待製 |
| 25 | `ch14EndingHome` | `bg_ch14_ending_home.webp` | Ch.14 結局 B（無王之土）（保留鍵名作敘事誤導與 `stage114` 相容） | 法爾舊土荒原黃昏炊煙、卸甲旅人背影與遠方自治村落燈火 | `sacred_finale` / `ending_b` | 待製 |

> 註：共用據點背景 `sortieMarch`（`bg_sortie_march.webp`）與 `campHall`（`bg_camp_hall.webp`）維持現行軍議後備；分批製作時按「登場章節前補齊該章 2–3 張過場 CG」執行，未製圖期間由 `storyBgFor()` 安全降級不破圖。
