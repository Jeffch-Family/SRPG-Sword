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
- 第二章等非 chapter01 地圖維持原程式地形繪製，但共用上述範圍/路徑/徽章/準星層。

## 6. 戰鬥背景全景（`#26-A` `2W` 全景規格量化）
- **標準尺寸**：**`2560 × 720`**（2 倍 1280×720 邏輯寬；高解析原稿 `3840 × 1080` WebP quality 84），左右地形連續無縫拼接。
- **地平線與角色站位安全區**：地面立足線固定於 **畫布高度 78%（`y = 562 / 720`）**，左右兩端各保留 12% Pan 安全邊距；攻方起站於全景左段、守方站於全景右段，遠距投射物飛行時鏡頭**跟箭 Pan** 平移全景，反擊平滑回拉；全景缺圖時自動降級現行固定雙人同框，禁單邊甩鏡、禁角色被切出畫面。

## 7. 全 15 章地圖底圖規劃總表（Ch.00–Ch.14 擴充索引）

> 本表將 `MAP_BG_SPEC` 從單章擴充至全作 15 章規格索引；所有底圖依 `格數 × 120px` 產出（2x Retina）並遵循 `STYLE_LOCK.md` 低飽和戰記色調。現行僅 Ch.01 已完工，Ch.02–Ch.14 依製作批次逐章展開精確座標表。

| 章節 | 地圖網格 | 底圖建議像素（120px/格） | 核心地景主題 | 對應戰鬥全景背景需求 | 狀態 |
| :--- | :---: | :---: | :--- | :--- | :---: |
| Ch.00 序章 | —（劇情過場） | — | 聖櫻高校黃昏教室／帝國大聖堂／焦土死地 | 對話背景×3（無戰棋地圖） | 待製 |
| Ch.01 邊境要塞突圍 | 16×12 | 1920×1440 | 草原／森林／河流木橋／村莊／右上石造要塞 | 草原／森林／橋樑／要塞（已內嵌） | ✅ 已完工 |
| Ch.02 焦土與叛旗 | 22×16 | 2640×1920 | 燃燒邊境村落（火地形）／東側高台／北方大路／西側脫出點 | 焦土燃燒村落 `2W` 全景 | 待製（Ch.02 首批） |
| Ch.03 血色礦坑 | 24×16 | 2880×1920 | 地下礦坑／礦車軌道／4 組鐵牢／北側督軍高台 | 昏暗火把礦坑 `2W` 全景 | 規劃中 |
| Ch.04 黎明堡之夜 | 22×18 | 2640×2160 | 夜間黎明堡／中央旗幟廣場／四面城牆與雙城門 | 夜間要塞庭院 `2W` 全景 | 規劃中 |
| Ch.05 斷罪的十字路 | 26×18 | 3120×2160 | 峽谷糧道／岩壁隘口／中央十字交匯點 | 峽谷岩道 `2W` 全景 | 規劃中 |
| Ch.06 聖痕的真相 | 24×18 | 2880×2160 | 室內監牢／結晶管線／鐵柵牢區／熔爐分廠核心室 | 結晶監牢大廳 `2W` 全景 | 規劃中 |
| Ch.07 舊土的鐵騎 | 26×18 | 3120×2160 | 西境平原／中央糧倉村落／雙騎兵大道／西側雙橋 | 西境黃昏平原 `2W` 全景 | 規劃中 |
| Ch.08 大平原會戰 | 30×20 | 3600×2400 | 血色黃昏大平原／西側難民道／散落林地與村落 | 血色黃昏戰場 `2W` 全景 | 規劃中 |
| Ch.09 黎明堡陷落與反擊 | 26×20 | 3120×2400 | 戰火黎明堡／中央指揮塔／東側鍛冶工坊／雙城門 | 烈焰堡壘街道 `2W` 全景 | 規劃中 |
| Ch.10 焦土的彼端 | 26×20 | 3120×2400 | 北方魔域焦土／熔岩裂隙／東西遺民聚落／中央祭壇 | 焦土熔岩祭壇 `2W` 全景 | 規劃中 |
| Ch.11 鐵血的誓約 | 28×20 | 3360×2400 | 帝國西部防線／雙城門要塞牆／兩側炮台高地 | 帝國防線城牆 `2W` 全景 | 規劃中 |
| Ch.12 碎裂的誓言 | 28×18 | 3360×2160 | 冬季帝都白銀城門／中央護城河長橋／兩翼箭塔 | 飛雪白銀長橋 `2W` 全景 | 規劃中 |
| Ch.13 虛偽的聖光 | 26×20 | 3120×2400 | 大聖堂外殿／靈魂防禦陣×4／雙側迴廊／東側換防道 | 大聖堂外殿 `2W` 全景 | 規劃中 |
| Ch.14 終戰 | 26×20 | 3120×2400 | 靈魂熔爐中樞／四角導魂柱／星界結晶迴廊 | 靈魂熔爐中樞 `2W` 全景 | 規劃中 |
