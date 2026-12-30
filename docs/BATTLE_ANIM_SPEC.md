# 戰鬥動畫規格（42 具名獨立 8 幀＋必殺幀・T1/T3/T5 進化）

> **最高規格定案（2026-12-26）**：取消前版「零額外幀／共用幀」規格。42 具名（C01–C27＋C29–C43；C28 佐倉 栞非戰鬥除外）**每人獨立 8 幀＋必殺幀分級（S 級 4–5 幀／A 級 2–3 幀／雜魚 0 幀）**，T1／T3／T5 三形態進化，分批製作（Ch02 先行：白石 蓮 C04、賽拉斯 C17、黑羽 司 C14）。技能／姿勢／進化重點見 `docs/SKILLS_42.md`；畫風見 `docs/STYLE_LOCK.md`；辨識度見 `docs/CHARACTERS_43.md`。
> 現行實裝：**Ch.01–Ch.06 全出場具名角色與魔物模板**（含 `mio` 修正版外部精靈、`marcus`、`ogre_beast`、`evil_eye`、`dominic`、`aurelia`、`reina`、`kenta`、`noah`、`imperial_cleric`、`jail_spider` 等）皆已有外部 8 幀（`512×320`），`battleScene` 狀態機 `idle/charge/dash/attack/skill/hurt/dodge/return` 對應下列幀；必殺幀與 T3／T5 形態待分批補齊【需擴充引擎：AnimFrame 新增 ult 幀＋tier 維度】。

## 鐵律

1. **每人獨立幀**：42 具名各自生圖，禁止以他角幀換色／換頭冒充，禁止 Canvas 手繪人形／小兵，禁止靜態立繪平移互撞。
2. **雜兵共用模板**：`soldier`／`brigand`／`enemy_archer`／`enemy_mage` 等全 14 種敵方一般兵（含帝國女修女 `imperial_cleric`、帝國女天馬騎士 `imperial_pegasus`、魔族女暗咒師 `demon_shaman`）與 8 種魔物（含黑翼妖鳥 `harpy`、哀嚎女靈 `banshee`）共用職業模板 8 幀，無專屬必殺幀、無 Cut-in、無專屬技能（僅通用被動，見 `SKILLS_42` 附錄與 `docs/ENEMY_UNITS_AND_MONSTERS.md`）。
3. **T1／T3／T5 進化與分級產圖（對齊 `STYLE_LOCK.md` §8／`APPEARANCE_EVOLUTION_42.md`）**：
   - **我方核心主角群（2026-12-28 Q8 定案鎖定 6 人）**：僅 **神城 蒼真（C01）、月見里 澪（C02）、早乙女 楓（C03）、白石 蓮（C04）、巴頓（C15）、蕾娜（C16）** 完整獨立繪製 T1（Lv.1）→T3（Lv.12）→T5（Lv.32）三形態；其餘我方角色一律單一登場形態＋職業徽章／武器特效區分（四表情差分鎖定核心 10–12 人），嚴控總工期與資源體積。T2／T4 沿用前階幀＋武器外觀升級。
   - **敵方 15 人形態定案**：僅雙階段終極 Boss（**C35 神無月 零、C43 教皇塞拉菲姆**）具「初登場＋覺醒」**2 套形態**；其餘 13 名敵方專屬 Boss（C29–C34、C36–C42）統一為 **1 套初登場標準形態**（與 `APPEARANCE_EVOLUTION_42.md` §四完全一致，取消舊版「全敵方三形態」虛胖要求）。
   - 穿越者 T1 必為破損學校衣服（制服或社團服），轉職後漸換大陸裝、保留小印記可選（`CHARACTERS_43.md` 服裝鐵律）。
4. **分批順序**：Ch02 首批白石 蓮／賽拉斯／黑羽 司（敵方形態）→ 其後依加入／登場章節（清單見 SKILLS_42 文末）；現行 6 人＋葛雷姆先補必殺幀。
5. **驗收**：逐幀量測 opaque bbox／持械比例（WEAPON_STYLE §4.5）、腳底錨點、朝向；實機截圖／錄影驗收，未經使用者回報不得宣稱實機通過。

## 比例與畫布

- 單幀畫布 **512×320 透明**，角色面向右，腳底 y=320，水平置中；留邊供武器弧線（長武器佔高時以 `FRAME_VISUAL_SCALE` 逐幀補償人物體量，禁拉齊 opaque 高縮小人物）。
- 頭身比 **6–6.5 頭身**（依身高微調：158cm 約 −6%、188cm 騎乘魁梧），絕不 Q 版縮水（STYLE_LOCK）。
- 顯示高度以 opaque 高正規化：步兵可視高約 274px（720 高 38%）、騎兵馬蹄至騎士頭頂 378px、Boss 約 1.18× 步兵（`src/core/viewport.ts` 單一來源）。
- 接觸陰影由程式畫（柔邊深色橢圓），素材本身不畫地面陰影／背景／白圈。
- **正式外部化路徑（唯一標準，對齊 `ARCHITECTURE.md` §8.2 與 `src/assets/spriteManifest.ts`）**：`public/assets/sprites/{charId}/{tier}/{frame}.webp`（`tier`＝`t1`／`t3`／`t5`；`charId` 依 `docs/ROSTER_ID_MASTER.md` 統一正式 ID；現行 Ch.01 試玩版內嵌 `src/assets/heroAnim.ts` 為降級備援，舊 `src/assets/sprites/<id>/<id>_frame_*.png` 路徑已廢棄）。

## 幀數表（每具名角色・每形態）

| 狀態 | 幀 | 幀數 | 單幀時長 | 說明 |
|---|---|---|---|---|
| idle | idle | 1（呼吸以程式微起伏） | — | 待機構，披風／髮梢擺動以程式補間 |
| dash | run1／run2 | 2 交替 | 90–95ms | 步行疾走／騎兵奔騰（騰躍 5–7px、俯仰 ±0.03rad） |
| charge | windup | 1 | 130–160ms | 後仰蓄力／舉弓／舉杖，武器發光點；騎兵四蹄壓低禁人立 |
| attack | strike（騎乘加 strike_low） | 1（+1） | 40ms 切入 | 揮砍／突刺／放箭／施法最伸展姿勢含武器軌跡；騎兵對步兵俯刺 strike_low |
| skill（S 級） | `ult_windup`／`ult_strike1`／`ult_strike2`／`ult_finish`（+`ult_pose`） | 4–5【需擴充引擎派發】 | 90／70／70／110ms（`ult_pose` 120ms） | 招牌核心專屬多段必殺姿勢，禁借普攻幀冒充 |
| skill（A 級） | `ult_windup`／**`ult_strike1`**／`ult_finish` | 2–3【需擴充引擎派發】 | 90／70／110ms | 一般具名必殺專屬姿勢（**鍵名統一用 `ult_strike1` 對齊 `src/assets/spriteManifest.ts`，廢除 `ult_strike` 單數命名**） |
| skill（雜魚） | — | 0 | — | 無專屬必殺幀、無 Cut-in，僅紅光閃爍＋頓幀（#25-A 三級分層） |
| hurt | hurt（騎兵用 idle 微後仰） | 1 | 80ms | 後仰、武器下垂；騎兵四蹄著地禁抬蹄定格 |
| dodge | dodge（騎兵用 idle 微退） | 1 | 90ms | 後跳閃避衣襬揚起；屈身幀以 FRAME_VISUAL_SCALE 補償體量 |
| return | recovery（現行騎兵依 `#26-A6` 以四蹄 `idle` 煞滑回位，禁人立幀） | 1 | Ease-Out 急退緩停 | 收招回位；步兵播 `recovery`，騎兵依防呆鐵律 #4 以四蹄 `idle` 煞滑回起跑點（待未來重繪四蹄轉身版 `recovery` 再啟用） |
| death | hurt（淡出） | 0（程式旋轉淡出） | — | 不另生圖；具名角色先遺言停格再消散 |

合計：基礎 8 幀（idle／run1／run2／windup／strike／recovery／hurt／dodge）＋騎乘 strike_low＋必殺幀（S 級 4–5／A 級 2–3／雜魚 0）；× T1／T3／T5 三形態。

### 必殺幀分級定案（#25-DOC 最終版・2026-12-26）
- **S 級（4–5 幀）**：招牌核心 8 人——神城 蒼真 C01、月見里 澪 C02、4 大宿敵（黑羽 司 C14、霧島 朔 C13、瓦爾哈特 C26、奧蕾莉亞 C27）、初代魔王神無月 零 C35、教皇塞拉菲姆 C43。幀組 `ult_windup→ult_strike1→ult_strike2→ult_finish`，可加 `ult_pose` 定格第 5 幀；多段複合特效＋強化 Cut-in（壓暗 0.55）。
- **A 級（2–3 幀）**：其餘 34 名具名角色（我方／可說得與敵方幹部），幀組統一命名為 `ult_windup`／**`ult_strike1`**／`ult_finish`（對齊 `src/assets/spriteManifest.ts` `ULT_FRAMES` 鍵名）。
- **雜魚（0 幀）**：無名小兵無專屬必殺幀、無 Cut-in，暴擊僅武器紅光 150ms＋頓幀 100ms。
- **引擎自動偵測與降級**：引擎依角色實際存在的 `ult_*` 幀數自動判定演出段數（5→4→3→2→0），缺幀自動降級回退（缺 ult_finish 用 recovery、缺 ult_strike2 跳至 finish、全缺以 windup／strike＋程式特效演出），嚴禁破圖／隱形／報錯；補圖後自動升級、無需改程式。

## 生圖 Prompt 模板

`full body JRPG battle sprite, 6-6.5 heads tall proportions, {class} {description},
side view facing right, {pose}, Japanese classic heavy war-chronicle 2D animation painterly style,
clear dark outlines, clean cel shading, transparent background, no ground shadow, no text,
512x320 canvas, feet at bottom edge, game asset single frame`

製圖指令須引用：本檔幀規格＋`STYLE_LOCK.md` 畫風段＋`CHARACTERS_43.md` 該角欄位＋`SKILLS_42.md` 該列姿勢／進化重點＋`WEAPON_STYLE.md` 武器段，缺一不可，禁自由發揮風格。

## 幀數定案與引擎節奏（#25-DOC・2026-12-26 對標《尤特納》實務）

### 幀數定案（兼顧 42 人三形態產能）
- 步兵／弓手／法師：鎖定**基礎 8 幀＋必殺幀分級（S 級 4–5 共 12–13 幀／A 級 2–3 共 10–11 幀／雜魚 0）**，不強求拉高至 15～18 幀；流暢度靠下方不等速播幀＋程式特效補足。
- 騎兵系（巴頓等）例外補強：除 `strike_low`（俯刺）外，衝刺循環擴充為 **4 幀馬蹄奔跑循環（`run1`–`run4`）**（#26-A 定案，引擎自動偵測、缺圖降級 2 幀）；收招回位現行統一依 `#26-A6` 鐵律 #4 採四蹄 `idle` 煞滑回位（禁人立 `recovery` 幀穿幫）。
- **實圖高度量測 CI（2026-12-28 Q8 定案）**：各角 `SPRITE_OPAQUE_HEIGHT`／`RIDER_HEAD_HEIGHT` 改由 CI 腳本自動掃描 `public/assets/sprites/**` 實圖像素生成／校驗，取代人工手填 `viewport.ts` 防遺漏爆高。

### 不等速播幀（Variable Timing）
1. `windup` 蓄勢拉長至 **130–160ms** 製造張力；
2. `strike` 瞬間極速切入（**40ms**），疊加 **2–3 層半透明殘影＋程式弧形刀光**；
3. 命中頓幀（Hit-stop）**90–140ms**（依必殺分級：一般具名取低段、招牌核心／Boss 取高段）；
4. `recovery` 搭配急退緩停（Ease-Out）滑步回位。

### 強制攻擊回位狀態機
- 所有近戰與騎兵攻擊（**含追擊第二擊**）皆須完整執行「起跑衝鋒 → 命中 → 退回原待機點（起跑 X 座標）」；確認攻擊方 X 座標回到待機點後，始得進入防守方反擊或 EXP 結算。嚴禁貼臉硬吃反擊、原地砍空氣（#25-A5 定案，homeX 恆為起跑點、禁改中場）。

### 特殊兵種與動作幀規格補齊（飛行／歌姬／光魔法／格擋／超大型 Phase 2）
- **飛行／浮空單位（具名：C21 馬庫斯、C24 羅蘭、C32 桐生 翼、C42 塞蓮；雜兵／魔物：帝國女天馬騎士、魔王軍飛龍騎士、飛翼魔龍、異形邪眼、黑翼妖鳥、哀嚎女靈）**：畫布維持 `512×320`（翼展超出時由 `FRAME_VISUAL_SCALE` 放寬不裁切翼尖），人物與坐騎／浮空體**懸空起算 y=290（預留 30px 底部氣流陰影空間）**；`idle` 浮空振翅呼吸、`run1–run2` 壓低身位疾飛、`windup` 拉升揚翼蓄勢、`strike` 斜下俯衝突刺／劈砍、`recovery` 拉升回位、`hurt/dodge` 翻身閃避。
- **歌姬再動（C08 水瀨 琴音）**：無攻擊進戰動作；`windup` 閉目舉起音叉法杖、`strike` 張臂歌唱並釋放同心金色聲波環與音符光粒（與治療光柱區隔）。
- **修女光魔法雙施法（C16 蕾娜）**：保留治癒祈禱幀，同時允許裝備光魔法（如☆聖光修女杖）時共用詠唱施法姿勢（高舉法杖釋放白金審判光矛，禁近戰物理揮擊）。
- **格擋（`guard`）與異常狀態表現**：格擋觸發（`aegis_guard`／`riku_iron_wall`）使用 `windup` 舉盾構或專屬盾光護罩疊加（不另加必繪格擋幀）；凍結／封印採程式冰霜濾鏡＋鎖鏈光環覆蓋於 `idle` 幀，無需為 42 人另繪異常幀。
- **教皇塞拉菲姆 Phase 2（星界聚合體）**：專屬超大畫布例外規格 **`640×400`**（六翼浮空展開、腳底中心錨點對齊），與常規 `512×320` 分離載入。
- **初代魔王神無月 零覺醒形態（Ch.10 黑霧魔翼全開）**：初登場採標準立姿 Boss（`323px`／`1.18×`）；覺醒魔翼形態採 **`1.30×`（約 `356px`）**，必要時放寬畫布防魔翼裁切。

### 全作 6 級體型比例總表（2026-12-28 定案｜地圖小人＋戰鬥畫面唯一權威，對齊 `src/core/viewport.ts`）

| 體型分級 | 代表單位／職業 | 地圖小人畫布／顯示高 | 戰鬥可視高（對步兵 `274px`） |
| :--- | :--- | :---: | :---: |
| **1. 四足小型野獸** | `dire_wolf`（焦土魔狼）、`jail_spider`（監牢魔蛛） | `256×240` ／ **`64–72px`**（預設 `68px`） | **`0.82×`（約 `225px`）** |
| **2. 一般步兵／無坐騎飛行** | 人類步兵、雜兵、`harpy`、`evil_eye`、`banshee`、`skeleton` | `190×240` ／ **`77–84px`**（立姿 Boss `98–108px`） | **`1.00×`（`274px`）**（立姿 Boss `1.18×` / `323px`） |
| **3. 大型步行巨獸** | `ogre_beast`（魔獸巨人，`monster_giant`，Ch.05 起） | `256×240` ／ **`107px`**（`MAP_GIANT_H`，略高於騎兵 `104px`） | **`1.32×`（約 `362px`）** |
| **4. 飛行坐騎（天馬）／覺醒魔王** | 馬庫斯、桐生翼、帝國女天馬（`pegasus_knight`）；神無月零覺醒（`kannazuki_awake`） | `256×240` ／ **`104px`**（Boss 禁雙重放大） | **`1.30×`（約 `356px`）**（飛行系懸空 `y=290`） |
| **5. 騎兵／飛龍騎士／飛翼魔龍** | `mounted` 騎兵、羅蘭／塞蓮／魔王軍飛龍騎（`wyvern_rider`）、`dark_wyvern`（`monster_dragon`） | `256×240` ／ **`104px`**（野生 `dark_wyvern` `88–96px`，預設 `92px`） | **`1.35–1.38×`（`370–378px`）**（飛行系懸空 `y=290`） |
| **6. 終極超大 Boss** | 教皇塞拉菲姆 Phase 2（星界聚合體，Ch.14） | `256×240` ／ **`104px`** | **`640×400` 專屬畫布（約 `1.45×`）** |

## 2 格以上遠距離戰鬥與投射物分流（`#26-A` `2W` 全景 Pan 定案，統一取代舊雙人同框／雙切鏡）

- **舞台鏡頭與站位（唯一現行規格）**：
  - **正式模式（`2W` 全景 Pan，對齊 `MAP_BG_SPEC.md` §6 與 `src/core/viewport.ts` `#26-A`）**：採用**單張 2 倍寬連續全景戰鬥背景**，投射物飛行時鏡頭跟隨投射物**平滑橫移（Pan）**至受擊方，反擊時平滑回拉；**嚴禁舊版 `dualBg` 瞬切甩鏡**。
  - **降級模式（全景缺圖備援）**：當該地形尚未製作 `2W` 全景圖時，自動降級為「固定雙人同框舞台（左 12%–16%／右 84%–88%）」，投射物完整橫跨單屏命中。近戰衝鋒必殺（巴頓／澪等）距 ≥2 亦採連續跑道衝鋒，守方全程可見。動畫 OFF 例外走地圖快速演出。
- **弓箭普攻**：**14–18px** 高速淺拋物線、飛行 **170–190ms**，箭身角度嚴格貼合飛行切線（微仰離弦→平飛→微俯釘入），淡白破空尾跡。
- **弓箭必殺**：**0px** 完全筆直雷射級貫穿、飛行 **100–120ms**、雙層破空氣環，與普攻拉開威力落差。
- **手斧／投擲斧**：寫實雙刃鐵斧＋暗木柄（深鐵灰斧刃、高速旋轉 2.5 圈、斧刃外緣淡銀動態殘影弧線；以 `src/render/battleScene.ts` 離屏程式幾何繪製單一來源為主，對齊 `WEAPON_STYLE.md` §3／§5，取消 4 幀外繪精靈雙頭規格），**嚴禁發光幾何多邊形／實心白色方塊**（#25-A5 白塊穿幫根治）。
- 其餘投射物（飛投槍／魔法／治療）軌跡依 `docs/WEAPON_STYLE.md` 分流，禁共用弓箭參數。
- **飛投槍尾跡（#27）**：物理投擲尾跡一律銀白／淡藍破風氣流（`0xbfe3ff` 線／環／錐），**禁橘紅火焰尾、禁 `flameTrail`**，與火系魔法（橘紅 `0xff6a1f`）明確區隔；投擲判定 `thrown` 優先於元素火焰尾。
- **背景首幀滿版（#27）**：進戰鬥第一幀背景須 100% 滿版，鏡頭模式更新後立即 `applyCamera()`，禁沿用上一場 Pan 偏移露深藍空白。
- **戰鬥 HUD 名稱去重（#27）**：名稱與職階相同時只顯示單一稱謂（如「帝國槍兵」，禁「帝國槍兵・帝國槍兵」），由 `battleHudName()`（`src/core/detail.ts`）單一來源派生，攻擊／治療 HUD 共用。

## 封板補丁演出（弓拉弦／騎兵煞車）
- **弓手拉弦**：放箭前 **+120ms 弦力抖動**（`ARCHER_FX.drawTrembleMs`，振幅 2.5px 漸衰）＋**箭尖聚光**星芒/收束環，普攻與必殺共用 `bowDrawTremble`；放箭瞬間**後座** 10px 後挫回正（`bowRecoil`，不阻塞飛行）。
- **騎兵命中/煞車**：命中與 `mountedBrake` 皆揚**煞車土煙**（馬蹄前後雙團）＋地面**錐形衝擊波**（`sonicCone` 土色）；騎兵命中頓幀 **100ms**；`run1–run4` 四幀馬蹄循環每幀 **75ms**（引擎自動偵測，缺圖降級 2 幀）。

## 站位安全線・HUD・擊殺回鏡（#26-A2 定案）
- **groundY 安全線與地平線區分**：`2560×720` 2W 背景美術繪製線 `y = 562/720`（`78%`）為**遠景地平線／可站立地板上緣**；實際戰鬥單位腳底立足於前景地板 **`groundY`**（一般地形下移 40px：平原 648/656、森林 642/650、要塞 632/640；**橋/河統一標準 648/656**，#26-A3 低視角全景橋面鋪滿 68%~92%+）。單一來源 `src/core/viewport.ts` `groundYsForTerrain/groundYForSide`，陰影/特效/腳底共用錨點。
- **Top Safe-Zone Clamp**：戰鬥精靈畫布頂不得進入 HUD 區，安全線 `BATTLE_TOP_SAFE_Y=132`（邏輯座標，720 高）；`topSafeClampGroundY(groundY, canvasHeight)` 於進場派發，越界整體下移防擋頭，腳底錨點不變形。
- **HUD 緊湊**：戰鬥 HUD 頭像 9.2→6.2cqw、姓名/HP/meta 字級與 HP 條高同步縮減（index.html #26-A2 覆寫層），HUD 底緣讓出 Top Safe-Zone。
- **遠程擊殺回鏡結算**：Pan 遠程（距>=2）擊殺消散後，鏡頭 **300ms**（`RANGED_KILL_RETURN_MS`）平滑回拉至擊殺者側，再進 EXP 結算；禁停守方空場、禁瞬移。非擊殺/近戰維持原結算鏡頭。

## 防呆鐵律（#26-A6 定案，違者視同演出 Bug）

1. **1–2 格投擲武器距 ≥2 強制投擲 Pan、禁貼臉**：通用判定（`resolveThrownWeapon`／`thrownStrikePlan`，`src/render/skillFx.ts`）——`range` 含 1 且 max ≥2、非魔法、`axe`→飛斧／`lance`→飛槍（飛投槍、手斧及未來同型武器免加 id 名單）。距離 ≥2 時**普攻／反擊／追擊／必殺**一律原地實體投擲＋`2W` 全景 Pan 鏡頭跟隨投射物至守方（反擊回拉），**嚴禁**因武器 `type=lance` 或職業 `cavalier/knight` 落入騎士衝鋒、或步兵落入劍士突進貼臉（#26-A6 巴頓飛投槍必殺貼臉根因）。必殺走 `skillThrown`（巴頓飛槍貫穿投擲：出手破風環＋貫穿錐＋Pan 跟鏡；手斧旋轉斧頭 `spinTurns=2.5`），距 1 投擲武器維持近戰演出。Boss／專屬必殺分支亦不得凌駕 thrown 判定。
2. **連斬不飄 0**：`splitDamage(total, parts)` 總傷 >0 時每段必 ≥1、總和恆等於結算傷害；小總傷合併段數（1→`[1]`、2→`[1,1]`、3→`[1,1,1]`、12→`[3,3,6]`），合併時前段只揮斬不跳傷害數字、傷害集中後段。嚴禁顯示 0 傷段、嚴禁保底灌水改變總和。
3. **Cut-in 台詞防裁切＋去重**：台詞（`.ci-name`）單行 `nowrap`＋auto-fit 字級（`clamp(16px, min(4.4cqw, calc(90cqw/15)), 54px)`、`max-width:90cqw`），最長台詞亦不得折行／裁切；新台詞先縮短至單行可容（例葛雷姆「鋼鐵守將在此，一步不退！」）。有 Cut-in 的必殺**禁再跳金色台詞橫幅（chant banner）重複同句**（`shouldShowChantBanner`：僅無 Cut-in 才顯示；莉瑟炎紋 Cut-in 與 chant 同句為根因），雜魚／無 Cut-in 法師維持 chant 橫幅。
4. **騎兵 recovery 回位銜接**：巴頓等騎兵近戰／必殺／投擲收招一律四蹄 `idle`（禁 `recovery` 人立幀）→煞滑→`hopBack` 回 `homeX`（擊殺／未擊殺皆回，`mountedRecoveryPlan` 判定、`finishStrike` 狀態機兜底），確認回位後才進反擊／EXP 結算。
5. **立繪／精靈／武器統一**：同一角色立繪、戰鬥精靈、地圖小人的性別、髮型髮色、盔甲色系、頭盔造型、武器種類與持握方式必須一致（對 `CHARACTERS_43.md`／`STYLE_LOCK.md`／`WEAPON_STYLE.md`）；投射物外觀與實際裝備武器一致（飛投槍＝粗深木桿＋銀灰菱形長槍頭＋紅藍槍纓＋粗錐形破風、全長約弓箭 1.6–1.8 倍；手斧＝雙刃鐵斧旋轉），禁通用光彈／錯武器冒充。改任一處須同步檢查其餘三處並更新規格書。
6. **新地景必配專屬高配 `2W` 戰鬥背景（2026-12-27 定案，對齊 `MAP_BG_SPEC.md` §6.1）**：凡章節引入新大場景或核心地形（如 Ch.02 焦土火燒村落、Ch.03 地下血色礦坑、Ch.04 夜間黎明堡庭院等），必須獨立製作 `2560×720` 原生 `2W` 戰鬥全景外部 WebP（`bg_chXX_battle_<theme>.webp`，地平立足線固定 `y = 562/720`），**嚴禁**沿用 Ch.01 平原圖敷衍或長期以 `1280×720` 劇情過場 CG 鏡像充數。
7. **武器命中音效分流鐵律（PR #84 定案，對齊 `BGM_TRACKS.md` §八）**：`BattleScene.onHit()` 依 `bow`／`magic`／`hammer`／`axe`／`lance`／`sword` 分流；**弓箭與魔法嚴禁播放 `sfx.clash()` 或 `sfx.impact()`**；槌／斧／槍略過金屬 `clash`；且 `ev.effective` 特效標記與格擋盾擊音（`if (guarded)`）必須完全解耦。
8. **零黑幀轉場與連續戰氛圍容器保護（PR #83–#84 定案，對齊 `ARCHITECTURE.md` §10）**：進戰須先預定 `panMode`/`modeB` 鏡位並確認 `bg` 非空後才隱藏地圖；離戰必先顯示地圖再隱藏戰鬥場；清理戰鬥子節點必以 `keepAtmo` 白名單跳過 `this.atmosphere.back/mid/front`，杜絕連續第 2 場戰鬥崩潰。
