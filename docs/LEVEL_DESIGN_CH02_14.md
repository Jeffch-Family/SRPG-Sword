# 《異界流放戰記》Ch.02–Ch.14 全章節關卡數值、經濟與 AI 設計企劃書（LEVEL_DESIGN_CH02_14）

> **本檔地位**：補齊 `docs/scripts/ch02–ch14` 僅有定性簡表的缺口，提供 **Ch.02–Ch.14 統一經驗／金幣預算、敵軍階級配置、寶箱／村莊互動點，以及完整敵我／第三方 AI 行為規格書**，作為各章 `data/chapters/chapterXX.json` 實裝的直接依據。

---

## 一、全作 AI 行為規則總表（擴充現行 `src/core/ai.ts`）

現行已實裝 `aggressive`／`stationary`／`guard`／`healer`／`cavalry_hit_run`／`objective_hunter`／`third_party_hate`／`ally_npc_escort` 共 8 種 AI（僅 `boss_phase` 完整雙階段狀態機留待 Wave 4B/5 擴充）：

| AI 標籤 | 移動與攻擊決策規則 | 適用單位／章節 |
| :--- | :--- | :--- |
| `aggressive` | 每回合朝最近／仇恨最高敵方移動並攻擊；優先選擇可擊殺＞無反擊＞造成最高傷目標 | 一般突擊敵軍 |
| `stationary` | 僅當目標進入「移動＋射程」覆蓋區時啟動攻擊，否則原地待機 | 伏擊弓手／法師／哨兵 |
| `guard` | 原地不移動（免疫擊退），僅攻擊射程內目標；若 HP ≤ 35% 且背包有傷藥／特效藥則優先吃藥回血 | 守門 Boss（葛雷姆／蓋烏斯等） |
| `healer` | 每回合優先移動至距離受傷友軍（**HP < 80%**，`W4-01` 已實裝）杖射程內施放治療；無傷員時跟隨高階主力保持 2 格安全位，不主動衝前排 | 敵方神官（帝國女修女，Ch.06/09/11/12/13/14） |
| `cavalry_hit_run` | 騎兵／飛行專屬：攻擊後利用 Canto 剩餘移動力退回友軍陣線或地形加成格（優先遠離剋制武器射程） | Ch.07 舊土騎兵、飛馬／飛龍敵軍 |
| `objective_hunter` | 優先鎖定關卡建築／護送目標（糧倉、鍛冶工坊、礦工牢區、Ch.08 清鄉收割隊鎖定難民、Ch.10 焦土隊鎖定遺民），僅被我方阻擋時才攻擊我方 | Ch.03/07/08/09/10 特殊敵軍 |
| `third_party_hate` | 三方混戰仇恨表：基礎對 `player=100`、對敵對第三方 `=60~70`；本回合遭第三方攻擊時對該方 `+80`（持續 3 回合）；黑羽 司與霧島 朔本人強制避開難民格 | Ch.05/08/09 三方混戰 |
| `boss_phase` | 達撤退 HP 門檻（25%–40%）立即觸發撤退事件；宿敵決戰達停攻門檻（15%–20%）停止主動攻擊等待對話；Ch.14 教皇 HP ≤ 50% 切換 Phase 2 每 3 回合施放全圖 AoE | 全作具名 Boss 與宿敵 |
| `ally_npc_escort` | `ally_npc` 友軍專用：逃難型（Ch.06 俘虜／Ch.08 難民）每回合朝撤離點全力移動；護衛型（Ch.02 蓮／賽拉斯未對話前、Ch.07 民兵）向最近我方單位靠攏或原地防守 | 全作友軍／難民 NPC |

> **敵軍武器切換與吃藥規則**：攜帶多武器敵軍（如多米尼克暗書＋杖、重騎長槍＋投槍）依交戰距離自動切換射程吻合且預期傷害最高者；非 `objective_hunter` 具名 Boss 於 HP ≤ 35% 且持傷藥／特效藥時最多自療 1 次。
> **關卡互動格可達性設計鐵律（`stage150` BFS 自動守衛）**：所有寶箱、礦工牢籠、鐵柵門、村莊、脫出格、Boss 與熔爐核心於藍圖階段皆須確保非封閉牆體包死且自出擊區 BFS 可達（已修正 Ch.03 `(22,1)`、Ch.05 `(2,2)`、Ch.06 `y=5` 門洞）。
> **泛用敵兵與魔物性別／模板對應（對齊 `docs/ENEMY_UNITS_AND_MONSTERS.md`）**：全 14 種一般兵維持 **6 男：3 女：5 中性覆面**、8 種魔物維持 **5 無性別：1 偏男：2 女性輪廓**——Ch.04/05/08/10 魔王軍咒術師／暗黑魔導兵採**魔族女暗咒師（`demon_shaman`）**、Ch.04/05/08 飛行魔物含**黑翼妖鳥（`harpy`）**、Ch.06/09/11/12/13 帝國神官採**帝國女修女／聖堂司祭（`imperial_cleric`）**、Ch.08/11 桐生 翼空騎直屬採**帝國女天馬騎士（`imperial_pegasus`）**、Ch.10 祭壇亡靈含**哀嚎女靈（`banshee`）**。

---

## 二、Ch.02–Ch.14 經驗、金幣與關卡結構總預算表

> 設計基準：每章讓出擊主力（`maxDeploy` 人）平均提升 **+2 級**（Ch.10–13 宿敵決戰章 **+3 級**），符合 `CLASSES_27.md` §三 Lv.1 → Lv.32 曲線；金幣收入須足以支撐主幹武器換代、鍛冶與經典模式偶發購買 1 瓶復活藥水（3500g），但無法無腦全隊買滿頂級裝。**Q3 經濟校準註記（W3B-02）**：Ch.02–Ch.05 雜兵掉金總額已壓低校準至 **`18,000–24,000G`** 預算帶。

| 章節 | 網格 | 出擊上限 | 敵軍總數（初始＋援軍） | 敵等級帶 | 通關獎勵 `clearGold` | 敵掉落＋寶箱金估算 | 關卡核心機制與地形亮點 | 實裝狀態 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :---: |
| **Ch.02 焦土與叛旗** | 22×16 | 7 | 14＋6（含黑羽隊） | Lv.4–6（黑羽 Lv.12） | 3000 | 1800 | 燃燒村莊（火格每回合 -3 HP）、Turn 1 蓮＆賽拉斯參戰、Turn 5 黑羽司壓陣撤退／守 10 回合 | **✅ 已實裝封板 PASS** |
| **Ch.03 血色礦坑** | 24×16 | 8 | 16＋4 | Lv.6–9（維克托 Lv.9） | 3500 | 2000 | 礦車軌道（移動耗減半）、4 組礦工（Turn 6/9/12/15 處決）、2 寶箱（破甲劍／炎紋原石） | **✅ 已實裝封板 PASS** |
| **Ch.04 黎明堡之夜** | 22×18 | 9 | 18＋7 | Lv.8–11（瑪爾斯 Lv.11） | 4000 | 2200 | 守衛中央旗幟 10 回合、雙城門堵口、2 寶箱（☆鷹眼短弓／特效藥）、Ch.04 整備開放鍛冶 | **✅ 已實裝封板 PASS** |
| **Ch.05 斷罪的十字路** | 26×18 | 10 | 22＋6（三方） | Lv.10–14 | 4500 | 2500 | 首度四陣營三方 AI 混戰、護送琴音與 3 台補給馬車、峽谷岩壁 `cliff`（含 `evil_eye` 邪眼＋`ogre_beast` 魔獸巨人）＋星鋼寶箱 | **✅ 已實裝封板並串接主線** |
| **Ch.06 聖痕的真相** | 24×18 | 10 | 19＋10 | Lv.12–15 | 5000 | 2800 | 前 2 回合潛行警戒、鐵柵開鎖救 6 俘虜（不鎖敗北）、熔爐核心超載倒數（Turn 18）、☆月影薙刀寶箱 | **✅ 已實裝封板並串接主線** |
| **Ch.07 舊土的鐵騎** | 26×18 | 11 | 15＋5 | Lv.14–17 | 5500 | 3000 | 雙騎兵大道防線＋守糧倉（HP 80）、Turn 3 救援綾香、戰後葛雷姆投降回收伏筆 | **✅ 已實裝封板並串接主線** |
| **Ch.08 大平原會戰** | 30×20 | 12 | 26＋5（三方） | Lv.16–19 | 6000 | 3500 | 大型三方絞肉機＋護送 6 組難民（收割小隊威脅）、Turn 3 羅蘭飛龍馳援、雙宿敵接觸 | **✅ 已實裝封板並串接主線** |
| **Ch.09 黎明堡陷落與反擊** | 26×20 | 12 | 19＋7（三方） | Lv.18–21 | 7000 | 3800 | 奪回指揮塔＋守鍛冶工坊（HP 60）、Turn 4 誠司＆凱恩馳援、重鑄☆破曉之劍與正式立國 | 規劃定案 |
| **Ch.10 焦土的彼端** | 26×20 | 12 | 20＋9 | Lv.21–26 | 8000 | 4200 | 焦土灼傷地形、東西遺民聚落救援、霧島朔說得終局、初代魔王神無月弦交付百年反制星晶 | 規劃定案 |
| **Ch.11 鐵血的誓約** | 28×20 | 13 | 27＋6（第三方舊土） | Lv.24–27 | 8500 | 4500 | 雙城門＋兩側炮台高地（射程 +1）、瓦爾哈特 HP 15% 停攻決斷、Turn 20 擊破蓋烏斯 | 規劃定案 |
| **Ch.12 碎裂的誓言** | 28×18 | 12 | 18＋6 | Lv.27–32 | 9000 | 4800 | 白銀長橋決戰、Turn 4 佐倉栞舉點名簿現身、黑羽司 Phase 2 過載與說得解咒 | 規劃定案 |
| **Ch.13 虛偽的聖光** | 26×20 | 13 | 22＋6 | Lv.29–32 | 10000 | 5000 | 4 座防禦陣眼（減傷解除）、Ch.09 密信決定東側換防通道、奧蕾莉亞說得、4 座 S 階寶箱、戰後升級☆蒼穹月影薙刀 | 規劃定案 |
| **Ch.14 終戰** | 26×20 | 27（外環13＋中樞14） | 11＋召喚 | Lv.32–35 | —（結局） | — | 4 座導魂柱（HP 80）＋教皇尤特納式三階段（假死鎖 HP=1＋百年反制星晶 0 傷硬吃＋金色合體技處決）＋新三結局抉擇（不回去版） | 規劃定案 |

---

## 三、Ch.02《焦土與叛旗》詳細配置藍圖（對應 `data/chapters/chapter02.json`）

- **地圖尺寸**：`22 × 16`（西側 `x=0..3` 為撤退點與我方進場區；中央 `x=8..13, y=5..10` 為焦土燃燒村莊與林地；東側 `x=15..18, y=5..8` 為賽拉斯高台與蓮被困點；北方 `x=10..12, y=0..2` 為黑羽 司大路進場口）。
- **我方初始出擊（`maxDeploy: 7`）**：蒼真（`kai`）、澪（`mio`）、楓（`nia`）、巴頓（`barton`）、蕾娜（`sister_mio`）、莉瑟（`lise`），預留第 7 格。
- **關鍵回合事件**：
  - **Turn 1 開場增援／我方入列**：白石 蓮（`ren`，Lv.6 見習司祭）與賽拉斯（`silas`，Lv.6 邊境弓手）於東側村口高台加入我方陣列（對齊 `ch02_reinforce` 對話）。
  - **Turn 5 強敵登場**：宿敵 #1 黑羽 司（`tsukasa`，Lv.12 聖騎士、`isBoss: true`、裝備☆帝國聖劍）率精銳帝國騎士隊自北方大路進場（觸發 `ch02_tsukasa_arrive` 警示對話，黑羽司採 aggressive 主動追擊；西側 x ≤ 1 標記脫出區、火焰格具視覺標記）；勝利條件定案（2026-12-27 B組）：救出白石 蓮後全軍撤至西側脫出點（x≤1），或撐滿 10 回合；黑羽司 HP≤30% 撤退不直接勝利、勿近身。

---

## 四、Ch.03《血色礦坑與舊土之怒》詳細配置藍圖（已實裝於 `data/chapters/chapter03.json`・封板 PASS）

> 對齊權威：`docs/scripts/ch03_blood_mine.md`、`docs/CHARACTER_STATS_43.md`、`docs/WEAPONS_SPEC.md`、`docs/ENEMY_UNITS_AND_MONSTERS.md`、`docs/BGM_TRACKS.md` §五、`docs/MAP_BG_SPEC.md` §8。

### 4.1 關卡基本參數與勝敗條件
- **章節 ID／標題**：`chapter03`｜`第三章 血色礦坑與舊土之怒`
- **地圖尺寸**：**`24 × 16`**（地下礦坑圖；2x 底圖 `2880×1920`）
- **出擊上限**：`maxDeploy: 8`（強制出擊：`souma`／舊 `kai`、`mio`；建議陣容含巴頓、楓、蕾娜、莉瑟、蓮、賽拉斯）
- **通關獎勵**：`clearGold: 3500`（敵掉落＋寶箱估值約 2000G）
- **勝利條件**：擊破北側督軍高台 Boss **維克托（`viktor`，C37）**（無撤退門檻，HP 歸零戰死）
- **敗北條件**：`kai`（`souma`）或 `mio` 任一重傷撤退；**或 4 組礦工俘虜全數被處決**
- **關鍵 Flag**：`FLAG_RIVAL3_CH03_SAVE_MINERS` — 4 組礦工全數生還救出時寫入 `campaign.flags`（宿敵 #3 瓦爾哈特後續說得前置條件）
- **過場與音訊配置**：
  - 過場背景 CG：`ch03MineEntrance`（開頭抵達礦口）→ `ch03MineInterior`（軍議與劫牢）→ `ch03RidgeValhart`（戰後瓦爾哈特山脊俯瞰）
  - BGM：`opening: "story_dark"`、`map: "map_underground"`、`mapEnemy: "map_enemy"`、`battle: "battle_player"`、`boss: "battle_boss"`

### 4.2 24×16 網格地形藍圖（ASCII 座標 `x=0..23, y=0..15`）
圖例：`w` 塌方石壁（不可通行）、`p` 礦道平地、`r` 礦車軌道（步兵／重甲移動耗減半＝1 格消耗 0.5 或定案步兵 1／重甲 1，`terrain.json` 新增 `rail`）、`t` 高台／據點（物防+2、魔防+1、迴避+20、回復+20%）、`c` 礦工牢籠（需接觸／開鎖解放）、`b` 寶箱格（需 `chest_key` 或盜賊開鎖）

```text
y=00: wwwwwwwwttttttttwwwwwwww
y=01: wwwwwppppttttppppwwwwwbw
y=02: wwcpppppppppppppppppcppw
y=03: wwpppwwrrrrrrrrrrwwpppww
y=04: wppppwwrpppppppprwwppppw
y=05: wppppppprppwwpprpppppppw
y=06: wppwwppprppwwpprpppwwppw
y=07: wppwwppprppppppprppwwppw
y=08: wppppppprrrpprrrpppppppw
y=09: wppcppppprppppprppppcppw
y=10: wpppwwwpprppppprpwwwpppw
y=11: wppppppppppppppppppppppw
y=12: wwpppwwppppppppppwwbppww
y=13: wwwppwwppppppppppwwppwww
y=14: wwwwwwppppppppppppwwwwww
y=15: wwwwwwwwwppppppwwwwwwwww
```
- **我方初始出擊格（南側坑道入口 `deploySlots` 8 格）**：`(9,14), (10,14), (11,14), (12,14), (13,14), (14,14), (10,15), (13,15)`
- **Turn 2 破牢入隊座標（中央牢區北口）**：
  - `riku`（C05 結城 陸，Lv.8 `knight`，`steel_axe`／`iron_lance`／`vulnerary`）：`(11, 7)`
  - `suzu`（C06 朝比奈 鈴，Lv.8 `mage`，`wind_tome`／`thunder_tome`／`vulnerary`）：`(12, 7)`
  - `elena`（C18 艾琳娜，Lv.8 `soldier`，`steel_lance`／`javelin`／`vulnerary`）：`(11, 8)`
- **4 組礦工牢籠座標與處決倒數時序**：
  1. `miner_1`（西南牢籠 `(3, 9)`）— **Turn 6** 處決倒數（離我方最近，優先搶救）
  2. `miner_2`（東南牢籠 `(20, 9)`）— **Turn 9** 處決倒數（可利用 `y=8` 礦車軌道高速馳援）
  3. `miner_3`（西北牢籠 `(2, 2)`）— **Turn 12** 處決倒數
  4. `miner_4`（東北牢籠 `(20, 2)`）— **Turn 15** 處決倒數
- **2 座寶箱座標（`chests`）**：
  - 東南暗室 `(19, 12)`：**`armor_slayer`（破甲劍）** — 對抗礦坑重甲兵與督軍維克托關鍵兵器
  - 東北高台側 `(22, 1)`：**`flame_gem`（炎紋原石）** — Ch.04 鍛冶合成莉瑟專武☆炎紋法杖必備素材

### 4.3 敵軍編成（初始 16＋援軍 4＝共 20 名）

| 編號 | 單位類型（`characterId`） | Lv | 座標 `(x,y)` | AI | 裝備 | 掉落／金幣 |
|---:|---|---:|---|---|---|---|
| 1–2 | 帝國槍兵（`soldier`）×2 | 6 | `(8,11)`, `(15,11)` | `aggressive` | `iron_lance` | 各 180G |
| 3 | 帝國槍兵（`soldier`） | 7 | `(11,10)` | `aggressive` | `javelin` | 200G |
| 4–5 | 帝國槍兵（`soldier`）×2 | 7 | `(5,8)`, `(18,8)` | `stationary` | `steel_lance` | 各 200G |
| 6–8 | 帝國弓兵（`enemy_archer`）×3 | 6–7 | `(6,10)`, `(17,10)`, `(14,4)` | `stationary` | `iron_bow`×2、`steel_bow`×1 | 各 200G |
| 9–11 | 帝國魔導兵（`enemy_mage`）×3 | 7 | `(9,6)`, `(14,6)`, `(11,3)` | `stationary`／`aggressive` | `fire_tome`×2、`thunder_tome`×1 | 各 220G |
| 12–14 | 帝國重甲兵（`imperial_knight`）×3 | 7–8 | `(4,9)`, `(19,9)`, `(12,2)` | `guard` | `steel_lance`×2、`iron_hammer`×1 | 各 260G（`(4,9)` 掉 `chest_key`） |
| 15 | 處刑手（`brigand`／`imperial_axe`） | 8 | `(16,3)` | `objective_hunter` | `steel_axe` | 300G |
| 16 | **Boss 維克托（`viktor`，C37）** | **9** | **`(11,1)`** | `guard` | `spiked_iron_whip`（1–2 格） | 1500G＋掉落 `iron_whip` |
| 援 1–2 | Turn 4 東側坑道槍兵（`soldier`）×2 | 7 | `(22,5)`, `(22,7)` | `aggressive` | `steel_lance`, `javelin` | 各 200G |
| 援 3–4 | Turn 7 西側坑道魔導兵（`enemy_mage`）×2 | 7 | `(1,5)`, `(1,7)` | `aggressive` | `fire_tome`, `thunder_tome` | 各 220G |

### 4.4 Ch.03 軍需商店與實裝前置清單
- **Ch.03 商店上架（`data/shops.json` 新增 `chapter03`）**：
  - 武器屋：`iron_sword`, `steel_sword`, `iron_lance`, `steel_lance`, `javelin`, `iron_axe`, **`steel_axe`**（結城陸補齊）, `iron_bow`, **`steel_bow`**, `fire_tome`, **`wind_tome`**（朝比奈鈴補齊）, `heal_staff`
  - 道具屋：`vulnerary`, **`chest_key`**, **`revive_potion`**（`classicOnly`，`stockLimits: { revive_potion: 1 }`）
- **實裝 `chapter03.json` 前須補齊之引擎／資料項目**：
  1. **資料入庫**：`data/characters.json` 補 `riku`、`suzu`、`elena`、`viktor`、`valhart`（過場用）、`imperial_knight`；`data/weapons.json` 補 `steel_axe`、`wind_tome`、`armor_slayer`、`spiked_iron_whip`、`iron_whip`、`iron_hammer`；`data/items.json` 補 `flame_gem`；`data/terrain.json` 補 `rail`（礦車軌道）。
  2. **引擎擴充**：寶箱開鎖互動（`chests`＋消耗 `chest_key`）、礦工牢籠接觸救援與 Turn 6/9/12/15 處決倒數計時器、`whip` 武器類別、`campaign.flags` 寫入 `FLAG_RIVAL3_CH03_SAVE_MINERS`。
  3. **對話檔**：`ch03_opening.json`（含 `bg: "ch03MineEntrance"`→`"ch03MineInterior"`）、`ch03_prison_break.json`（Turn 2 陸／鈴／艾琳娜入隊＋維克托喊話）、`ch03_boss.json`、`ch03_ending.json`（含 `bg: "ch03RidgeValhart"` 瓦爾哈特暗線）。

---

## 五、Ch.04《黎明堡之夜》詳細配置藍圖（已實裝於 `data/chapters/chapter04.json`・封板 PASS）

> 對齊權威：`docs/scripts/ch04_dawn_and_night.md`、`docs/ROSTER_ID_MASTER.md`、`docs/CHARACTER_STATS_43.md`、`docs/WEAPONS_SPEC.md`、`docs/ENEMY_UNITS_AND_MONSTERS.md` §6、`docs/BGM_TRACKS.md` §五、`docs/MAP_BG_SPEC.md` §8、`docs/SPEC_AUTHORITY_INDEX.md` §三.5、`data/terrain.json`、`data/items.json`。

### 5.1 關卡基本參數與勝敗條件
- **章節 ID／標題**：`chapter04`｜`第四章 黎明堡之夜`
- **地圖尺寸與底圖**：**`22 × 18`**（`x: 0..21`, `y: 0..17`）｜2x 夜間黎明堡全景底圖 `public/assets/bg/bg_ch04_map.webp`（`2640×2160`）
- **出擊上限**：`maxDeploy: 9`
  - **強制出擊**：`souma`（舊別名 `kai`）、`mio`、`ren`（白石 蓮，確保宿敵接觸雙保險）
  - **開場入隊（3 名，均 Lv.10 T2）**：`hayato`（C07 橘 隼人，`cavalier`，`mounted`，入隊自帶 `steel_lance`）、`gareth`（C19 加雷斯，舊王國重騎士，`mounted`，入隊自帶 `steel_lance`）、`lilith`（C20 莉莉絲，邊境草藥醫，`foot`，入隊自帶 `mend_staff`）
- **通關獎勵**：`clearGold: 4000`（敵掉落＋寶箱估值約 2200G）；奪堡後劇情贈送巴頓（`barton`）專武 **`frontier_lance`**（☆邊境騎槍）
- **勝利條件**：守衛中央旗幟格 `(10, 5)` 撐滿 **10 回合**；或提前將 Boss **瑪爾斯（`mars`，C38）** 逼至撤退門檻（HP ≤ 30% 鎖 1 撤退，Ch.10 再登場）
- **敗北條件**：`souma`（`kai`）或 `mio` 任一重傷撤退；**或任一敵軍踩踏／佔領中央旗幟格 `(10, 5)`**
- **關鍵 Flag 與宿敵接觸規則**：
  - `FLAG_RIVAL2_CH04_REN_TALK`：白石 蓮（`ren`）與宿敵 #2 霧島 朔（`saku`，C13）相鄰執行「對話」或雙方首度交戰（雙保險），觸發專屬對話並寫入 `campaign.flags["FLAG_RIVAL2_CH04_REN_TALK"] = true`；對話後不立刻離場，統一維持 **HP ≤ 40% 撤退** 門檻（不掉落）。
- **過場與音訊配置**：
  - 過場背景 CG：`ch04FortNight`（`public/assets/bg/bg_ch04_fort_night.webp`）
  - BGM（`docs/BGM_TRACKS.md` §五）：`opening: "prep"` → `"story_dark"`、`map: "map_night"`（`night_stealth` 氣氛）、`mapEnemy: "map_enemy"`、`battle: "battle_player"`／`"battle_enemy"`、`boss: "battle_boss"`（瑪爾斯）／`"battle_rival"`（霧島朔）

### 5.2 22×18 網格地形藍圖（ASCII 座標 `x=0..21, y=0..17`）
圖例：`#` 城牆（`wall`，不可通行）、`.` 平地（`plain`）、`=` 城門（`gate`，依 `SPEC_AUTHORITY_INDEX.md` §三.5 與 `data/terrain.json` 定案：**不回血**，`defBonus: 2`、`resBonus: 1`、`avoidBonus: 20`、`healPercent: 0`）、`F` 中央守旗目標格（`(10, 5)`，底層 `fort` 據點加成並掛守旗失敗判定）、`C` 寶箱格（底層 `plain`＋`chests` 物件）、`P` 石柱（可通行掩體，實裝對應 `fort` 不回血變體或新增 `pillar`）、`T` 林地（`forest`）、`R` 道路（`plain` 視覺路格）、`~` 護城河（`river`，僅 `flying` 可飛越）

```text
     0123456789012345678901
00:  ####~~~~######~~~~####
01:  ##..####......####..##
02:  ##..#..#..PP..#..#..##
03:  ##..#C.#......#.C#..##
04:  ##..#............#..##
05:  ##..##....F.....##..##
06:  ##..#............#..##
07:  ##..#..P......P..#..##
08:  ##..#............#..##
09:  ##..#..P......P..#..##
10:  ##..#............#..##
11:  ##..#............#..##
12:  ####==##########==####
13:  ~~..RR..........RR..~~
14:  T...RR...TTTT...RR...T
15:  TT..RR....TT....RR..TT
16:  T...RRRRRRRRRRRRRR...T
17:  TT......RRRRRR......TT
```

- **雙城門座標（`gate` 不回血）**：西門 `(4, 12)`、`(5, 12)`；東門 `(16, 12)`、`(17, 12)`。
- **我方初始出擊格（`deploySlots` 9 格）**：
  - `(10, 6)`（主角 `souma`/`kai` 固定）、`(6, 10)`、`(5, 11)`、`(7, 9)`（石柱掩體格）、`(15, 10)`、`(16, 11)`、`(14, 9)`（石柱掩體格）、`(10, 8)`、`(11, 8)`。
- **寶箱座標（`chests` 2 座）**：
  - 西北軍械庫 `(5, 3)` → **`hawkeye_bow`**（☆鷹眼短弓，早乙女 楓 `nia`/`kaede` 專武，`WEAPONS_SPEC.md`）
  - 東北補給庫 `(16, 3)` → **`elixir`**（特效藥，`healAmount: 30`，`WEAPONS_SPEC.md`）

### 5.3 魔王軍夜襲敵軍編成（初始 18＋援軍 7＝共 25 名）

> **陣營與 ID 權威校對註記**：依 `docs/scripts/ch04_dawn_and_night.md` 與 `docs/ENEMY_UNITS_AND_MONSTERS.md` §6，本關敵軍為**魔王軍夜襲部隊**（非帝國軍），並首波實裝女性兵種 **`demon_shaman`（魔族女暗咒師）** 與女性輪廓飛行魔物 **`harpy`（黑翼妖鳥）**。Wave 3 武器（`halberd`/`dark`）入庫前，過渡期依 `ENEMY_UNITS_AND_MONSTERS.md` §6 以 `steel_lance`/`thunder_tome` 佔位並標記 TODO。

| 編號 | 敵軍單位（權威 ID） | Lv | 座標 `(x,y)` | AI | 裝備（過渡佔位註記） | 備註／掉落 |
|---:|---|---:|---|---|---|---|
| 1 | **Boss 瑪爾斯（`mars`，C38）** | **11** | `(10, 17)` | `boss_phase`（前 7 回合 `guard`，Turn 8 轉 `aggressive`） | `siege_halberd`（Wave 3 前過渡 `steel_lance`） | HP ≤ 30% 鎖 1 撤退並提前勝利；不掉落 |
| 2 | **宿敵 霧島 朔（`saku`，C13）** | **10** | `(18, 15)` | `boss_phase`（步兵暗法，非騎兵；接觸 `ren` 降追擊傾度） | `abyss_grimoire_corrupt`（Wave 3 前過渡 `thunder_tome`） | HP ≤ 40% 撤退；`ren` 接觸寫入 `FLAG_RIVAL2_CH04_REN_TALK`；不掉落（1A 定案開場配置） |
| 3–4 | 西線先鋒：魔族戰士（`demon_warrior`）、骸骨兵（`skeleton`） | 8 | `(4, 13)`, `(5, 13)` | `objective_hunter` | `steel_axe`、`bone_scimitar` | 鎖定西門→中央旗幟 |
| 5–7 | 西線壓陣：魔族戰士（`demon_warrior`）、魔王軍弓斥候（`demon_archer`）、魔族女暗咒師（`demon_shaman`） | 8–9 | `(4, 14)`, `(3, 15)`, `(6, 15)` | `aggressive` | `iron_axe`＋`hand_axe`、`steel_bow`、`dark_tome`（過渡 `thunder_tome`） | 首波實裝 `demon_shaman` |
| 8 | 西線破門：重裝魔騎士（`demon_dark_knight`） | 9 | `(5, 16)` | `objective_hunter` | `iron_halberd`（過渡 `steel_lance`） | **必掉 `chest_key`**（`dropTable`） |
| 9–10 | 東線先鋒：魔族戰士（`demon_warrior`）、骸骨兵（`skeleton`） | 8 | `(16, 13)`, `(17, 13)` | `objective_hunter` | `steel_axe`、`bone_scimitar` | 鎖定東門→中央旗幟 |
| 11–13 | 東線壓陣：魔族戰士（`demon_warrior`）、魔王軍弓斥候（`demon_archer`）、魔族女暗咒師（`demon_shaman`） | 8–9 | `(17, 14)`, `(18, 14)`, `(15, 15)` | `aggressive` | `iron_axe`＋`hand_axe`、`steel_bow`、`dark_tome`（過渡 `thunder_tome`） | 首波實裝 `demon_shaman` |
| 14 | 東線破門：重裝魔騎士（`demon_dark_knight`） | 9 | `(16, 16)` | `objective_hunter` | `iron_halberd`（過渡 `steel_lance`） | **必掉 `chest_key`**（`dropTable`） |
| 15–16 | 中路飛行游擊：黑翼妖鳥（`harpy`）×2 | 9 | `(8, 16)`, `(13, 16)` | `cavalry_hit_run` | `harpy_talon`（過渡 `wolf_claw`） | 首波實裝 `harpy`；可越河翻牆奇襲 |
| 17 | 西側潛行夜襲：焦土魔狼（`dire_wolf`） | 8 | `(2, 16)` | `objective_hunter` | `wolf_claw` | `stealth` 移動類型（2A 定案，穿越西林直撲側翼） |
| 18 | 瑪爾斯護衛：魔族女暗咒師（`demon_shaman`） | 9 | `(11, 17)` | `stationary` | `dark_tome`（過渡 `thunder_tome`） | 魔王軍無帝國修女，由暗咒師壓陣支援 |
| 援 1–2 | Turn 4 敵方階段：黑翼妖鳥（`harpy`）、飛翼魔龍（`dark_wyvern`） | 9–10 | `(1, 15)`, `(20, 15)` | `cavalry_hit_run` | `harpy_talon`（過渡 `wolf_claw`）、`dark_flame_breath` | `dark_wyvern` 低機率掉落 `silver_bow`（對齊 `WEAPONS_SPEC.md`） |
| 援 3 | Turn 4 敵方階段：焦土魔狼・毒牙（`dire_wolf`） | 9 | `(19, 16)` | `objective_hunter` | `wolf_claw`（命中附毒，接 `W2-03` 異常框架） | `stealth` 滲透東側林地（2A 定案） |
| 援 4–5 | Turn 7 敵方階段：重裝魔騎士（`demon_dark_knight`）×2 | 10 | `(9, 17)`, `(12, 17)` | `objective_hunter` | `iron_halberd`（過渡 `steel_lance`） | 總攻破門梯隊 |
| 援 6–7 | Turn 7 敵方階段：魔族女暗咒師（`demon_shaman`）、魔王軍弓斥候（`demon_archer`） | 9–10 | `(8, 17)`, `(13, 17)` | `aggressive` | `dark_tome`（過渡 `thunder_tome`）、`steel_bow` | 總攻遠程火力支援 |

> **總監拍板定案（1A / 2A）**：
> 1. **1A**：霧島 朔（`saku`）開場配置於 `(18, 15)`，自首回合即給予宿敵壓迫感並利於規劃白石蓮接觸路線。
> 2. **2A**：`(2, 16)` 與 Turn 4 `(19, 16)` 兩名 `stealth` 滲透單位定案採魔王軍 `dire_wolf`（Turn 4 附毒攻擊），並提前於 Ch.04 商店上架 `antidote`（解毒藥）。

### 5.4 Ch.04 整備大廳（商店、鍛冶工坊與實裝前置）
- **Ch.04 商店上架（`data/shops.json` 新增 `chapter04`，對齊 `WEAPONS_SPEC.md` L72/L312–314/L407、`stage56` 薙刀前 3 規則與總監 2A 定案）**：
  - **武器屋（`armory`）**：`steel_sword`, `steel_lance`, **`naginata`**（前 3 位鎖定）, `steel_axe`, `steel_bow`, **`long_bow`**, `wind_tome`, **`blaze_tome`**, **`gale_tome`**, **`holy_tome`**, `heal_staff`, **`mend_staff`**, **`physic_staff`**。
  - **禁止上架**：`whip` 屬敵方專屬武器，依 `WEAPONS_SPEC.md` L72 **嚴禁進入我方商店**。
  - **道具屋（`items`）**：`vulnerary`, **`antidote`**（2A 拍板提前於 Ch.04 上架以因應 Turn 4 毒襲）, `chest_key`（`stockLimits: { chest_key: 2 }`）, `revive_potion`（`classicOnly`, `stockLimits: { revive_potion: 1 }`）。
  - **高階消耗品時序註記**：`elixir`（特效藥）於本關 `(16, 3)` 寶箱搶先獲得，依 `WEAPONS_SPEC.md` L312 排定 **Ch.05** 上架商店；`antidote`（解毒藥）依總監 2A 定案由原 Ch.06 提前至 **Ch.04** 上架。
- **鍛冶工坊（Ch.04 正式解鎖）**：
  - 開放武器強化 `+1`～`+3`（`W2-02` `forgeLevel` 系統）。
  - 銜接 `WEAPONS_SPEC.md` §6.3 既定 Ch.04 項目：專武合成 **☆炎紋法杖（`flamecrest_staff`）**＝`flame_gem`（Ch.03 寶箱取得，原規格稱 `flamecrest_ore`）×1＋`blaze_tome`×1＋1000G、主幹鐵→鋼升級鍛冶、通用武器修復。
- **實裝進度（✅ 已完成並封板 PASS）**：Wave 2（`W2-01`～`W2-06`）與上述 13 個新單位、5 張原生 2W 戰鬥背景及 `chapter04.json` 已全數實裝入庫並通過 `stage134`／`stage135` 與總監實機終審 PASS。

---

## 六、Ch.05《斷罪的十字路》詳細配置藍圖（規劃定案・對齊 Wave 3A）

> 對齊權威：`docs/scripts/ch05_crossroads.md`、`docs/ROSTER_ID_MASTER.md`、`docs/CHARACTER_STATS_43.md`、`docs/WEAPONS_SPEC.md`、`docs/ENEMY_UNITS_AND_MONSTERS.md` §6、`docs/BGM_TRACKS.md` §五、`docs/MAP_BG_SPEC.md` §8、`data/terrain.json`、`data/items.json`、`data/classes.json`。

### 6.1 關卡基本參數與勝敗條件
- **章節 ID／標題**：`chapter05`｜`第五章 斷罪的十字路`
- **地圖尺寸與底圖**：**`26 × 18`**（`x: 0..25`, `y: 0..17`）｜2x 峽谷全景底圖 `public/assets/bg/bg_ch05_map.webp`（`3120×2160`）
- **四陣營回合順序**：`player`（我方・藍）→ `ally_npc`（友軍補給隊・綠）→ `enemy`（神聖帝國軍・紅）→ `enemy2`（魔王軍・紫）
- **出擊上限**：`maxDeploy: 10`（**強制出擊**：蒼真 `kai`、澪 `mio`，其餘 8 格自由編成）
- **通關獎勵與額外獎勵**：`clearGold: 4500`；**3 台補給馬車全數存活脫出**時額外發放 **`angelic_robe`（天使之衣，永久最大 HP +5）＋ 1500G**
- **勝利條件**（採總監防拖台錢定案，微調自劇本摘要）：
  1. ≥1 台 `supply_cart` 抵達南側脫出區 `E`（`x=11..14, y=16..17`），且場上所有其餘存活 `supply_cart` 皆已脫出；**或**
  2. 敵方三指揮官（帝國 `makoto`、`onizuka` ＋ 魔王軍 `barto`）全數觸發 HP ≤ 25% 撤退離場。
- **敗北條件**：蒼真（`kai`）或澪（`mio`）重傷撤退；3 台 `supply_cart` 全滅；或水瀨 琴音（`kotone`）入隊前陣亡。
- **三將撤退規則（防卡關，對齊 `WEAPONS_SPEC.md` 本關不掉專武）**：`makoto`／`onizuka`／`barto` 戰鬥結算後若 `hp <= Math.floor(maxHp * 0.25)`（含單擊歸 0），強制鎖 `hp = 1` → 播放撤退台詞（`ch05_boss_retreat.json`）→ 結算過場金幣與一般掉落（不含專武）→ 移出戰場（計為撤退）。
- **場景與音訊配置**：
  - 戰鬥全景：`public/assets/bg/bg_ch05_battle_canyon.webp`（原生 `2W` `2560×720`，地平線 `y = 562/720`）
  - 過場背景 CG：`ch05CanyonCrossroads`（`public/assets/bg/bg_ch05_canyon_crossroads.webp`）
  - BGM：沿用 `resolveCueBgm()` 自動降級（`map_act2`、`battle_player`、`battle_boss` 等，嚴守 4A 音訊規範）

### 6.2 26×18 網格地形藍圖（ASCII 座標 `x=0..25, y=0..17`）
圖例：`#` 峽谷岩壁（`cliff`，新增獨立地形：`flying: 1`，其餘移動類型 `99`，`def: 0, avoid: 0`；既有 `wall` 維持 `flying: 99` 不動以確保 Ch.01–04 零回歸）、`.` 平地（`plain`）、`^` 山地高地掩體（`mountain`，`flying: 1`）、`T` 林地（`forest`）；圖中 `E`（南側脫出區）與 `C`（寶箱）底層皆為 `plain`，由 `chapter05.json` 之 `escapeTiles` 與 `chests` 定義。

```text
   01234567890123456789012345
00 ########..........########
01 ######..^........^..######
02 ##C.##..T........T..##.C##
03 ###.....^........^....####
04 ###..T..............T..###
05 ##..^....T......T....^..##
06 #........................#
07 .....T...^......^...T.....
08 ..........................
09 ..........................
10 .....T...^......^...T.....
11 #........................#
12 ##..^....T......T....^..##
13 ###..T..............T..###
14 ####....^........^....####
15 #####...T........T...#####
16 ######.....EEEE.....######
17 ########...EEEE...########
```

- **我方 `deploySlots`（10 格）**：`(12,1)`, `(13,1)`, `(10,2)`, `(11,2)`, `(12,2)`, `(13,2)`, `(14,2)`, `(15,2)`, `(11,3)`, `(14,3)`
- **南側脫出區 `escapeTiles`（8 格）**：`(11,16)`..`(14,16)`, `(11,17)`..`(14,17)`
- **友軍初始（`ally_npc`）**：
  - `kotone`（C08 水瀨 琴音，Lv.12 `singer`，裝備 `["dawn_tuning_staff", "clear_song", "mend_staff"]`）：`(12,8)`（我方相鄰對話轉為 `player`；過關存活亦自動入隊）
  - `supply_cart`×3（補給馬車，專屬兵種 `supply_cart`，`movType: "mounted"` 不掛騎兵弱點 trait，**`baseMov: 2`**〔2026-12-28 Q1 平衡熱修由 4 下調至 2，確保 Turn 1–4 觸發三方混戰護送壓力，且 `kotone` 鎖定不自動脫出〕，`HP 36 / Def 8 / Res 6 / Spd 4 / Lck 8 / Con 10`，武器 `[]` 純移動不反擊，AI `ally_npc_escort` 遇阻繞行朝 `E` 脫出）：`(13,8)`, `(12,9)`, `(13,9)`
- **我方增援**：Turn 2 玩家回合初 `marcus`（C21 馬庫斯，Lv.12 `pegasus_knight`，`flying`，裝備 `["silver_lance", "javelin", "vulnerary", "chest_key"]`）於 `(12,15)` 登場入隊
- **寶箱座標（`chests` 2 座）**：
  - 東北岩壁內側 `(23,2)` → **`starsteel`（星鋼）** ×1（供 `flying` 飛越 `#` 岩壁直取）
  - 西北岩壁內側 `(2,2)` → **`elixir`（特效藥）** ×1

### 6.3 三方混戰敵軍編成（帝國 `enemy` ＋ 魔王軍 `enemy2` ＋ 增援）

#### 西側 `enemy`（神聖帝國軍，AI `third_party_hate`）
| 編號 | 單位（權威 ID） | Lv | 座標 `(x,y)` | AI | 裝備 | 金幣／掉落／備註 |
|---:|---|---:|---|---|---|---|
| 1 | **Boss 一條 誠（`makoto`，C29）** | **14** | `(2,8)` | `third_party_hate` | `silver_flash_rapier` | HP ≤ 25% 鎖 1 撤退；500G＋掉落 `elixir`（不掉專武） |
| 2 | **Boss 鬼塚 剛（`onizuka`，C30）** | **14** | `(2,9)` | `third_party_hate` | `fang_war_hammer`（`hammer` 類，對重甲特效） | HP ≤ 25% 鎖 1 撤退；500G（不掉專武） |
| 3–4 | 帝國重甲兵（`imperial_knight`）×2 | 12 | `(4,8)`, `(4,9)` | `third_party_hate` | `(4,8)`: `iron_hammer`, `steel_lance`；`(4,9)`: `steel_lance` | 150G（不掉槌）／120G |
| 5–6 | 帝國槍兵（`soldier`）×2 | 11 | `(4,7)`, `(4,10)` | `third_party_hate` | `steel_lance`、`iron_lance` | 各 100G |
| 7 | 帝國弓兵（`enemy_archer`） | 11 | `(3,6)` | `third_party_hate` | `steel_bow` | 100G |
| 8 | 帝國法師（`enemy_mage`） | 11 | `(3,11)` | `third_party_hate` | `thunder_tome`（或 `thunder_bolt`） | 120G |
| 9 | 帝國騎兵（`imperial_cavalier`） | 12 | `(3,9)` | `third_party_hate` | `steel_lance` | 140G |
| 援 1–2 | Turn 5 `enemy` 初：`soldier`、`enemy_archer` | 11 | `(0,8)`, `(0,9)` | `third_party_hate` | `steel_lance`、`steel_bow` | 各 100G |

#### 東側 `enemy2`（魔王軍，AI `third_party_hate`）
| 編號 | 單位（權威 ID） | Lv | 座標 `(x,y)` | AI | 裝備 | 金幣／掉落／備註 |
|---:|---|---:|---|---|---|---|
| 1 | **Boss 巴爾托（`barto`，C39）** | **14** | `(23,8)` | `third_party_hate` | `beast_king_axe` | HP ≤ 25% 鎖 1 撤退；500G（不掉專武） |
| 2 | 魔獸巨人（`ogre_beast`） | 13 | `(21,8)` | `third_party_hate` | `ogre_smash`（`monster` 專屬，禁共用 `wolf_claw`） | 300G＋掉落 `vulnerary`；戰鬥 `1.32×`（`362px`） |
| 3–4 | 異形邪眼（`evil_eye`）×2 | 12 | `(21,6)`, `(21,11)` | `third_party_hate` | `evil_eye_ray`（1–2 格暗） | 各 180G；`(21,6)` 掉 `antidote`；`flying` 懸空 `y=290` |
| 5–6 | 黑翼妖鳥（`harpy`）×2 | 12 | `(23,9)`, `(22,10)` | `third_party_hate` | `harpy_talon` | 各 130G；複用 Ch.04 資產、`flying` |
| 7–8 | 魔族戰士（`demon_warrior`）×2 | 12 | `(20,7)`, `(20,10)` | `third_party_hate` | `steel_axe`、`iron_axe` | 各 120G |
| 9 | 魔族女暗咒師（`demon_shaman`） | 12 | `(20,9)` | `third_party_hate` | 暗法書（對齊 Ch.04 `demon_shaman` 裝備） | 140G |
| 援 3–4 | Turn 6 `enemy2` 初：`demon_warrior`、`evil_eye` | 12 | `(25,8)`, `(25,9)` | `third_party_hate` | `steel_axe`、`evil_eye_ray` | 120G／180G |

### 6.4 Ch.05 軍需商店、對話檔與實裝定案摘要
- **Ch.05 商店上架（`data/shops.json` 新增 `chapter05`，對齊 `WEAPONS_SPEC.md` 與 `stage56` 薙刀前 3 規則；嚴禁上架 `hammer` 與 `whip`）**：
  - `armory`：`["steel_sword", "steel_lance", "naginata", "zanbato", "steel_axe", "steel_bow", "javelin", "thunder_bolt", "holy_radiance", "clear_song", "heal_staff", "mend_staff", "physic_staff"]`
  - `itemShop`：`["vulnerary", "elixir", "antidote", "chest_key", "revive_potion"]`（`revive_potion` 維持 `classicOnly`）
  - `stockLimits`：`{ "zanbato": 1, "clear_song": 1, "holy_radiance": 1, "thunder_bolt": 2, "elixir": 1, "chest_key": 2, "revive_potion": 1 }`
- **對話 JSON 清單**：`ch05_opening.json`、`ch05_marcus_kotone.json`、`ch05_boss_retreat.json`、`ch05_ending.json`
- **3 項實裝邊界定案（Step 0 落盤）**：
  1. `data/terrain.json` 新增 `cliff`（`flying: 1`，其餘 `99`），不動既有 `wall`。
  2. `data/classes.json` 新增 `supply_cart`（無 `mounted` 弱點 trait、`movType: "mounted"`、`baseMov: 2`〔Q1 平衡熱修定案〕）、`singer`、`pegasus_knight`、`berserker`、`monster_giant`。
  3. `data/items.json` 新增 `angelic_robe`（永久最大 HP +5）與 `starsteel`（鍛冶素材）。

---

## 七、Ch.06《聖痕的真相》24×18 詳細配置藍圖（對應 `data/chapters/chapter06.json`）

> 對齊權威：`docs/scripts/ch06_truth_of_stigma.md`、`docs/ROSTER_ID_MASTER.md`、`docs/CHARACTERS_43.md`、`docs/CHARACTER_STATS_43.md`、`docs/WEAPONS_SPEC.md`、`docs/SKILLS_42.md`、`docs/ENEMY_UNITS_AND_MONSTERS.md`、`data/terrain.json`。

### 7.1 關卡基本參數與勝敗條件
- **章節 ID／標題**：`chapter06`｜`第六章 聖痕的真相`
- **地圖尺寸**：**`24 × 18`**（`x: 0..23`, `y: 0..17`）
- **出擊上限**：`maxDeploy: 10`
  - **強制出擊**：`kai`（`souma`）`(11,14)`、`mio` `(12,14)`、`elena` `(10,15)`
  - **自由配置（7 格）**：`(9,15)`, `(11,15)`, `(12,15)`, `(13,15)`, `(14,15)`, `(9,16)`, `(14,16)`
- **通關獎勵**：`clearGold: 5000`（敵掉落＋寶箱估值約 2800G）
- **勝利條件**：破壞北側熔爐核心 `F` `(11,2)`（HP 歸 0）。
- **敗北條件**：主角陣亡，或 **Turn 18 敵方階段結束時**熔爐核心仍未被破壞。

### 7.2 24×18 網格地形藍圖（ASCII 座標 `x=0..23, y=0..17`）
圖例：`#` 石牆（不可通行）、`.` 石磚地板、`=` 鐵橋／高架走道、`P` 石柱、`D` 鐵柵門（開鎖或破壞後轉 `.`）、`T` 寶箱、`S` 樓梯（援軍點）、`F` 熔爐核心、`E` 俘虜脫出點。

```text
    012345678901234567890123
00: ########################
01: ###########..###########
02: #########..F...#########
03: ####.###........###.####
04: #..#.#...P....P...#.#..#
05: #T..D..............D..T#
06: #..###....====....###..#
07: ####..P..======..P..####
08: #..D................D..#
09: #..#...P........P...#..#
10: #..#................#..#
11: ####D####......####D####
12: #S......#......#......S#
13: #.......=......=.......#
14: #########......#########
15: #######..........#######
16: ######....EEEE....######
17: ########################
```

### 7.3 友軍／俘虜、敵軍配置與援軍
- **友軍／俘虜（共 6 名，皆計入 6 人存活判定）**：
  - 西側牢房：`kenta` `(1,8)`（開鎖後我方相鄰「交談」轉我方控制）、通用俘虜 A `(2,9)`、通用俘虜 B `(1,10)`
  - 東側牢房：`noah` `(22,8)`（開鎖後我方相鄰「交談」轉我方控制）、通用俘虜 C `(21,9)`、通用俘虜 D `(22,10)`
- **敵軍初始配置與掉落**：
  - **南段巡邏**：帝國步兵 ×2 @ `(10,12)`［鐵槍，掉 `door_key`］、`(13,12)`［鋼劍］，AI `patrol`
  - **南側暗室**：`jail_spider` ×2 @ `(5,12)`, `(18,12)`［毒牙］，AI `guard`
  - **中段大廳**：帝國重甲 ×2 @ `(8,9)`［鋼槍］、`(15,9)`［投槍，掉 `door_key`］，AI `guard`；帝國弓手 ×2 @ `(11,8)`, `(12,8)`［鋼弓］，AI `guard`
  - **中段後援**：`imperial_cleric` @ `(11,6)`［回復杖 `heal_staff`，掉傷藥］，AI `healer`
  - **北段側翼**：`aurelia` @ `(8,4)`［對齊規格，**HP ≤ 40% 撤退不掉落**］、`reina` @ `(15,4)`［對齊規格，**HP ≤ 25% 撤退**，掉 `chest_key`］，AI `guard`（警報後轉主動）
  - **北段支援**：`imperial_cleric` @ `(13,3)`［中級回復杖 `mend_staff`］，AI `healer`
  - **熔爐核心室**：`dominic`（Boss，C40 多米尼克）@ `(11,3)`［**`soul_cross_grimoire`（鎖魂魔典・暗魔法）＋ `mend_staff`/`great_mend_staff`（回復杖）**，掉力量之滴或秘傳書，**HP ≤ 30% 撤退**］，AI `boss_guard`
- **敵方援軍**：
  - Turn 6 敵方階段（或警報觸發後 +3 回合）：`(1,12)` 與 `(22,12)` 各生 `jail_spider` ×1 + 帝國步兵 ×1（共 4 隻）
  - Turn 10 敵方階段：`(1,12)` 與 `(22,12)` 各生帝國弓手 ×1 + 帝國重甲 ×1（共 4 隻）

> **SSOT 校對修正註記**：依 `CHARACTERS_43.md`、`CHARACTER_STATS_43.md`、`SKILLS_42.md`、`ROSTER_ID_MASTER.md` 與 `docs/scripts/ch06_truth_of_stigma.md`，`dominic`（C40 多米尼克）裝備修正為暗魔法 **`soul_cross_grimoire`（鎖魂魔典）＋回復杖 `mend_staff`/`great_mend_staff`**（修正草案筆誤「鋼戰斧／投斧」）；三名撤退型敵將門檻同步對齊權威：`dominic` HP ≤ 30%、`reina` HP ≤ 25%（掉 `chest_key`）、`aurelia` HP ≤ 40%（不掉落）。

### 7.4 四項新機制實作邊界
1. **前 2 回合潛行警戒線**：
   - 警戒區 `y <= 11`。Turn 1–2 中北段敵軍（`y <= 10`）待機，僅南段巡邏兵於 `y=12–13` 警戒。
   - 解除條件（任一）：我方踏入 `y <= 11`／發動攻擊／開鎖或破門／Turn 2 敵方階段結束自動換班發現。
   - 解除後：播警報提示，中段敵軍轉 `aggressive`。
2. **鐵柵開鎖與 6 名俘虜脫出／存活判定**：
   - 鐵柵 `D`：盜賊或持 `door_key` 相鄰可開鎖（消耗鑰匙），或物理破壞（`HP 25 / DEF 8 / 無法反擊`）。
   - 開鎖後 4 名通用俘虜轉 `ally` 並啟用 `escape` AI（`MOV 4`，朝 `E` 點 `(10..13, 16)` 撤離不攻擊）；`kenta`／`noah` 未交談前原地防禦，交談後入隊。
   - 結算：脫出離場或過關存活皆計生還。`6/6` 滿額 BEXP + 能力道具；`4–5` 人標準 BEXP；`≤3` 人無額外獎勵（全滅不 Game Over）。
3. **熔爐核心與 Turn 18 超載倒數**：
   - 熔爐核心 `F` @ `(11,2)`：`HP 60 / DEF 10 / RES 8 / 無法反擊 / 免疫暴擊與異常`。
   - HUD 常駐顯示「熔爐超載倒數：剩餘 X 回合」，**Turn 15 起紅字閃爍**。
4. **寶箱與 Ch.06 商店**：
   - 西寶箱 `(1,5)`：**`moonshadow_naginata`（☆月影薙刀）**（對齊 `WEAPONS_SPEC.md`）。
   - 東寶箱 `(22,5)`：**`angelic_robe`（天使之衣，HP+5）+ 2000G**。
   - Ch.06 商店上架：鋼劍／鋼槍／鋼斧／鋼弓／傷藥（不限購）；投槍 ×2、手斧 ×2、回復杖 `heal_staff` ×2、`door_key` ×2、`chest_key` ×1、特效藥 ×2。

### 7.5 Q5 定案：`FLAG_RIVAL4_CH06_MIO_CLASH` 雙保險
- **路徑 A**：`mio` 與 `aurelia` 相鄰（曼哈頓距離 = 1）顯示「交談」，觸發 `ch06_mio_aurelia.json` 並設旗標為 `true`。
- **路徑 B**：若旗標尚未為 `true`，任一方對另一方開戰時於進戰前自動播放 `ch06_mio_aurelia.json` 並設為 `true`（互斥，不重複觸發）。

---

## 八、Ch.07《舊土的鐵騎》26×18 詳細配置藍圖（藍圖定案・對齊 Wave 5A）

> 對齊權威：`docs/scripts/ch07_iron_cavalry.md`、`docs/ROSTER_ID_MASTER.md`、`docs/CHARACTERS_43.md`、`docs/CHARACTER_STATS_43.md`、`docs/WEAPONS_SPEC.md`、`docs/SKILLS_42.md`、`docs/ENEMY_UNITS_AND_MONSTERS.md`、`data/terrain.json`、`data/items.json`。

### 8.1 關卡基本參數與勝敗條件
- **章節 ID／標題**：`chapter07`｜`第七章 舊土的鐵騎`
- **地圖尺寸**：**`26 × 18`**（`x: 0..25`, `y: 0..17`）｜外部底圖 `public/assets/bg/bg_ch07_map.webp`（`3120×2160`）
- **出擊上限**：`maxDeploy: 11`
  - **強制出擊（4 格）**：`kai`（`souma`）`(12,8)`、`mio` `(12,9)`、`barton` `(14,8)`、`elena` `(14,9)`
  - **自由出擊（7 格）**：`(11,8)`、`(11,9)`、`(12,7)`、`(12,10)`、`(13,10)`、`(15,8)`、`(15,9)`
- **通關獎勵**：`clearGold: 5500`（敵掉落估算約 2,670G）
- **勝利條件（複合）**：擊退瓦爾哈特（`valhart` HP ≤ 35% 鎖 1 撤退離場）**且**守護西境糧倉 `granary` 存活（HP > 0）。
- **敗北條件**：`kai`（`souma`）或 `mio` 重傷撤退；**或 `barton` 與 `elena` 兩人同時重傷撤退**；**或糧倉 `granary` HP 歸零**。
- **關鍵 Flag（`FLAG_RIVAL3_CH07_VETERANS` 雙保險）**：
  - 前提：`barton` 與 `elena` **兩人皆存活**（`faction === 'player' && alive`）。
  - 路徑 A：任一人與 `valhart` 相鄰（曼哈頓距離 = 1）執行「對話」，觸發 `ch07_veterans_talk.json`（全播三句）並寫入 `FLAG_RIVAL3_CH07_VETERANS = true`。
  - 路徑 B：若旗標尚未為 `true`，任一方對另一方開戰時於進戰前自動觸發（互斥不重複）。
- **綾香（`ayaka`，C10）Turn 3 防呆脫逃規則**：
  - Turn 3 自南側 `(13,16)` 以 `ally_npc` 登場，由 `kai` 相鄰「對話」招募入隊。
  - 未入隊前（`ally_npc`）若遭帝國斥候弓兵擊倒，改判為「重傷脫逃」（鎖 `HP = 1` 離場、標記 `escaped`/`retreated`）：**不觸發 Game Over、不進經典 `deadUnits`、不鎖主線帳本伏筆**；入隊轉為 `player` 後恢復正常單位規則。
- **葛雷姆（C36）卸盔過場定案**：戰後回收伏筆採 `bg_ch07_granary_camp.webp` ＋既有 `boss_garem` 頭像／旁白，不另繪單獨立繪。

### 8.2 26×18 網格地形藍圖（ASCII 座標 `x=0..25, y=0..17`）
圖例：`.` 平地（`plain`）、`=` 道路（映射 `plain`）、`~` 河流（`river`）、`B` 橋樑（`bridge`）、`T` 森林（`forest`）、`^` 丘陵（映射 `mountain`）、`F` 要塞（`fort`）、`#` 牆壁（`wall`，不可通行）、`V` 村莊（`village`）、`G` 糧倉（映射 `plain`，由 `granary` 建築單位承載數值防禦）。

```text
   01234567890123456789012345
00 ..T...~~..^^TT...TT^^...T.
01 .T.T..~~.^T.T.....T.T^..TT
02 ..T...~~..T.........T....T
03 ...F..~~......T..T........
04 ====..BB====..............
05 ====..BB===.=.............
06 ......~~....=...T.........
07 ..T...~~...#=V#...........
08 ......~~...=..============
09 ..F...~~...=.G============
10 ......~~...=..#...........
11 ..T...~~...#..#...........
12 ====..BB====..............
13 ====..BB====..............
14 ...F..~~.....T....T.......
15 ..T...~~..T........^T...T.
16 .T.T..~~.^T..^..^..^^T..TT
17 ..T...~~..^^^....^^^....T.
```

- **糧倉 `granary`**：`(13,9)`，`HP 80 / DEF 10 / RES 8 / MOV 0`（`isStructure`：不可移動、不可反擊、免疫暴擊與異常、**且不可受杖治療與地形回復**）。
- **必殺斧村莊格 `V`**：`(13,7)`，我方任一單位踏上／拜訪**免鑰匙一次領取** `killer_axe`。

### 8.3 初始 15 名舊土敵軍與援軍時序

| 分區 | 單位類型（`characterId`） | Lv | 座標 `(x,y)` | AI | 裝備 | 金幣／掉落／備註 |
| :--- | :--- |---:|---|---|---|---|
| 西側橋頭 | **Boss 瓦爾哈特（`valhart`，C26）** | **17** | `(2,9)` | `guard`（Turn 5 轉 `aggressive`） | `oldland_greatsword`, `silver_lance` | 500G；**騎乘版**（`great_knight`／`mounted`／`mapSpriteHeight=104`）；前 4 回合待機，**HP≤35% 鎖 1 撤退保護** |
| 西側橋頭 | 舊土重騎 A（`imperial_cavalier`） | 15 | `(4,4)` | `guard_bridge` | `silver_lance` | 200G；**必掉 `silver_lance`** |
| 西側橋頭 | 舊土重騎 B（`imperial_cavalier`） | 15 | `(4,12)` | `guard_bridge` | `steel_lance` | 180G |
| 西側橋頭 | 舊土神官（`imperial_cleric`） | 14 | `(3,8)` | `healer` | `mend_staff` | 160G |
| 東側大道 | 舊土輕騎 A（`imperial_cavalier`） | 14 | `(21,8)` | `cavalry_hit_run` | `steel_lance` | 160G |
| 東側大道 | 舊土輕騎 B（`imperial_cavalier`） | 14 | `(21,9)` | `cavalry_hit_run` | `steel_sword` | 160G |
| 東側大道 | 舊土輕騎 C（`imperial_cavalier`） | 14 | `(23,8)` | `cavalry_hit_run` | `javelin` | 160G |
| 東側大道 | 舊土重騎 C（`imperial_cavalier`） | 15 | `(23,9)` | `objective_hunter` | `steel_axe` | 180G |
| 東側大道 | 舊土魔導師（`enemy_mage`） | 14 | `(24,9)` | `aggressive` | `silver_thunder` | 170G |
| 北側伏擊 | 舊土斧戰士 A（`brigand`） | 14 | `(17,2)` | `objective_hunter` | `steel_axe` | 150G |
| 北側伏擊 | 舊土弓箭手 A（`enemy_archer`） | 14 | `(19,3)` | `aggressive` | `steel_bow` | 150G |
| 北側伏擊 | 舊土輕騎 D（`imperial_cavalier`） | 14 | `(22,4)` | `cavalry_hit_run` | `steel_lance` | 160G |
| 南側伏擊 | 舊土斧戰士 B（`brigand`） | 14 | `(18,14)` | `objective_hunter` | `steel_axe` | 150G |
| 南側伏擊 | 舊土弓箭手 B（`enemy_archer`） | 14 | `(20,15)` | `aggressive` | `steel_bow` | 150G |
| 南側伏擊 | 舊土重騎 D（`imperial_cavalier`） | 15 | `(22,13)` | `cavalry_hit_run` | `steel_lance` | 180G |

- **援軍時序**：
  - **Turn 3（`player`）**：`ayaka`（`ally_npc`，Lv.14，`azure_flame_tome`，`escapeBeforeRecruit: true`）於 `(13,16)`；`enemy2` 帝國斥候弓兵 ×2（Lv.13，`steel_bow`，`aggressive`，各 120G）於 `(10,16)`、`(16,16)`。
  - **Turn 5（`enemy`）**：舊土輕騎 ×3（Lv.14，`steel_lance`／`steel_sword`／`javelin`，`cavalry_hit_run`，各 140G）於 `(25,7)`、`(25,8)`、`(25,9)`。
  - **Turn 9 條件援軍（`player`）**：僅當 `granary` HP `< 40` 時觸發，`ally_npc` 民兵 `militia` ×3（Lv.12，`iron_lance`／`iron_axe`／`iron_lance`，`guard` 原地守糧）於 `(11,10)`、`(12,11)`、`(13,10)`（詳見 SSOT 註記 1）。

### 8.4 Ch.07 商店、鍛冶與 SSOT 實裝校對註記
- **Ch.07 商店上架（`data/shops.json`）**：
  - 武器屋（`armory`，`naginata` 排第 3 格 `< 3`，遵守 `stage56` 紅線，**嚴禁上架 `hammer`/`whip`/`ice`**）：`["silver_sword", "silver_lance", "naginata", "silver_axe", "silver_bow", "silver_thunder", "killer_lance", "mend_staff"]`。
  - 道具屋（`itemShop`）：`["vulnerary", "elixir", "antidote", "chest_key", "revive_potion"]`。
  - 限量（`stockLimits`）：`silver_sword: 3`、`silver_lance: 3`、`naginata: 3`、`silver_axe: 3`、`silver_bow: 3`、`silver_thunder: 2`、`killer_lance: 1`、`mend_staff: 3`、`elixir: 5`、`revive_potion: 1`。
- **鍛冶新增配方（`data/forge.json`）**：`upgrade_steel_to_silver_axe`（`steel_axe`×1＋`silver_ingot`×2＋725G → `silver_axe`，`chapterReq: 6`）。
- **SSOT 實裝校對註記**：
  1. **Turn 9 民兵座標校正**：ASCII 第 10 列 `(14,10)` 為 `#` 牆格（不可通行），民兵 #3 實裝對齊相鄰可通行格 **`(13,10)`**（並於 `applyReinforcements` 提供佔格時 BFS 找最近空地後備），確保 `stage150` 型全圖 BFS 可達性 100% 通過。
  2. **商店品項對齊**：原草案 `concoction` 統一對齊 `data/items.json` 既有 **`elixir`**（`healAmount: 30`，限量 ×5）；`silver_thunder`（銀雷之書，原企劃名 `silver_thunder_tome`）數值對齊 `docs/WEAPONS_SPEC.md`（威 11／命 80／必 10／重 6／射程 1–2／耐久 25／價 2400／reqWlv 8）。
- **3 項實裝邊界定案**：
  1. `imperial_cavalier`：正式 WebP 已由 Muse 補繪入庫並解除 `tsukasa` 權宜別名（`mapSpriteHeight=104`）；`militia` 共用步兵模板（`soldier`），`granary` 採程式繪製插畫物件。
  2. 必殺斧領取：踏上／拜訪 `(13,7)` 村莊格免鑰匙一次領取 `killer_axe`。
  3. 葛雷姆（C36）卸盔過場：採 `bg_ch07_granary_camp.webp` ＋既有 `boss_garem` 頭像／旁白，不另繪單獨立繪。

---

## 九、Ch.08《雙星墜落・大平原會戰》30×20 詳細配置藍圖（藍圖定案・對齊 Wave 5B）

> 對齊權威：`docs/scripts/ch08_great_plains.md`、`docs/ROSTER_ID_MASTER.md`、`docs/CHARACTERS_43.md`、`docs/CHARACTER_STATS_43.md`、`docs/WEAPONS_SPEC.md`、`docs/SKILLS_42.md`、`docs/STORY_FLAGS_AND_ROSTER_CHECK.md`、`docs/ENEMY_UNITS_AND_MONSTERS.md`、`data/terrain.json`。

### 9.1 關卡基本參數與勝敗條件
- **章節 ID／標題**：`chapter08`｜`第八章 雙星墜落・大平原會戰`
- **地圖尺寸**：**`30 × 20`**（`x: 0..29`, `y: 0..19`）｜外部底圖 `public/assets/bg/bg_ch08_map.webp`（`3600×2400`）
- **出擊上限**：`maxDeploy: 12`
  - **強制出擊（3 格）**：`kai`（`souma`）`(10,9)`、`mio` `(10,10)`、`ren` `(11,9)`
  - **自由出擊（9 格）**：`(9,8)`、`(9,11)`、`(10,8)`、`(10,11)`、`(11,8)`、`(11,10)`、`(11,11)`、`(12,9)`、`(12,10)`
- **6 組難民（`ally_npc`，`classId: "refugee"`，圖資複用 `captive`，AI `ally_npc_escort` 朝西側撤離）**：`(6,8)`、`(7,9)`、`(7,10)`、`(6,11)`、`(8,9)`、`(8,10)`
- **西側撤離格（`escapeTiles`）**：`(0,8)`、`(0,9)`、`(0,10)`、`(0,11)`
- **通關獎勵**：`clearGold: 6000`（敵掉落估算約 3,150G）
- **勝利條件（複合）**：**`≥1 組難民撤離`** **AND** **`擊破／擊退任一翼主將（["tsukasa", "gaius", "saku", "homura", "barto"] 任 1 人）`**。
- **全存活額外獎勵**：6 組難民全數存活（無任何難民陣亡）於過關結算頒發蒼真專武 **`first_sun_tachi`（☆初陽太刀）**。
- **敗北條件**：`kai`（`souma`）或 `mio` 重傷撤退；**或 6 組難民全滅**（敗北優先於勝利）。
- **具名敵將撤退保護與戰死定案**：
  - **HP 歸零擊退撤退保護（`retreatOnZero: true`）**：`tsukasa`（黑羽 司）、`gaius`（蓋烏斯）、`makoto`（備註同級規則）、`tsubasa`（桐生 翼，取代原 `(24,3)` 帝國天馬）、`saku`（霧島 朔）、`homura`（真田 炎）。致命傷鎖 `HP = 1` 後離場（`retreated = true`），不戰死。
  - **戰死定案**：**`barto`（巴爾托）不開撤退保護**，於 Ch.08 戰死並必掉 **`beast_bone_axe`（獸骨巨斧）**。
- **雙宿敵關鍵 Flag（雙保險，互斥不重複）**：
  - `FLAG_RIVAL1_CH08_TALK`：`kai`（蒼真）與 `tsukasa`（黑羽 司）相鄰「對話」或雙方交戰自動觸發（對應 `ch08_kai_tsukasa_talk.json`）。
  - `FLAG_RIVAL2_CH08_REN_TALK`：`ren`（白石 蓮）與 `saku`（霧島 朔）相鄰「對話」或雙方交戰自動觸發（對應 `ch08_ren_saku_talk.json`）。
  - **難民避讓**：`tsukasa` 與 `saku` 於全 AI 模式下強制避開 `ally`／`refugee`。

### 9.2 30×20 網格地形藍圖（ASCII 座標 `x=0..29, y=0..19`）
圖例：`.` 平地（`plain`）、`f` 森林（`forest`）、`r` 道路（映射 `plain`）、`m` 山地（`mountain`）、`F` 要塞（`fort`）、`C` 寶箱（映射 `plain`＋`chests`）、`S` 前線軍需站／村莊（映射 `village`＋`villages`）。

```text
    012345678901234567890123456789
00: mmff........ff....FF..ff....mm
01: mff....f..........F...f....FFm
02: ff....ff....C............f...F
03: ......f....ff.......ff.......f
04: ...f...............f..f.......
05: ..ff......F..................f
06: ..........f....ff.............
07: ...ff...................ff....
08: rrrrrr........................
09: rrrrrrrrrrrrrrrrrrrrrrrrrrrrrr
10: rrrrrrrrrrrrrrrrrrrrrrrrrrrrrr
11: rrrrrr........................
12: ...ff...................ff....
13: ..........f....ff.............
14: ..ffS.....F..................f
15: ...f...............f..f.......
16: ......f....ff.......ff.......f
17: ff....ff.....C...........f...F
18: mff....f..........F...f....FFm
19: mmff........ff....FF..ff....mm
```

- **寶箱（`chests`）**：`(12,2)` → **`starsteel`（星鋼）**；`(13,17)` → **`brave_bow`（勇者之弓）**。
- **前線軍需站（`villages`，選項 A 定案）**：`(4,14)` → 免鑰匙一次領取 **`elixir`（特效藥）**，不另開戰場商店彈窗。

### 9.3 初始 26 名敵軍與 5 名援軍明細表

#### 初始敵軍（帝國 `enemy` 14 ＋ 魔軍 `enemy2` 12＝共 26 名，皆支援三方仇恨 `third_party_hate`）

| # | `characterId` | 陣營 | Lv | `(x,y)` | 初始 AI | `activateTurn` / `activateAi` | 裝備 | `gold` / `dropTable` | 備註 |
| :-: | :--- | :---: | :-: | :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `tsukasa` | `enemy` | 15 | `(26,2)` | `guard` | T9 / `aggressive` | `steel_sword`, `vulnerary` | `gold: 0` | **帝國翼主將**；HP 歸零撤退保護 |
| 2 | `gaius` | `enemy` | 16 | `(22,1)` | `guard` | T9 / `aggressive` | `imperial_heavy_lance`, `elixir` | `gold: 0` | **帝國翼主將**（`marshal`）；HP 歸零撤退保護 |
| 3 | `imperial_cavalier` | `enemy` | 12 | `(17,6)` | `objective_hunter` | T1 / `objective_hunter` | `steel_lance` | `gold: 150` | **★追擊難民（帝國 1/2）** |
| 4 | `imperial_cavalier` | `enemy` | 12 | `(19,6)` | `objective_hunter` | T1 / `objective_hunter` | `steel_halberd` | `gold: 150` | **★追擊難民（帝國 2/2）** |
| 5 | `soldier` | `enemy` | 11 | `(18,5)` | `aggressive` | T1 / `aggressive` | `steel_lance` | `gold: 100` | 前鋒 |
| 6 | `soldier` | `enemy` | 11 | `(20,5)` | `aggressive` | T1 / `aggressive` | `steel_halberd` | `gold: 100` | 前鋒 |
| 7 | `enemy_archer` | `enemy` | 11 | `(19,4)` | `aggressive` | T1 / `aggressive` | `steel_bow` | `gold: 100` | 前鋒 |
| 8 | `enemy_mage` | `enemy` | 12 | `(21,5)` | `aggressive` | T1 / `aggressive` | `silver_wind_tome` | 必掉 `silver_wind_tome` | 前鋒（銀嵐之書唯一取得管道） |
| 9 | `imperial_pegasus` | `enemy` | 12 | `(15,2)` | `guard` | T3 / `cavalry_hit_run` | `steel_lance` | `gold: 150` | 收縮第 1 波 |
| 10 | `tsubasa` | `enemy` | 14 | `(24,3)` | `guard` | T3 / `cavalry_hit_run` | `steel_halberd`, `vulnerary` | `gold: 0` | 具名副將（取代原天馬）；HP 歸零撤退保護 |
| 11 | `imperial_cleric` | `enemy` | 11 | `(23,2)` | `guard` | T3 / `healer` | `mend_staff`, `radiance_tome` | 必掉 `radiance_tome` | 收縮第 1 波（輝耀之書唯一取得管道） |
| 12 | `imperial_cavalier` | `enemy` | 13 | `(25,4)` | `guard` | T6 / `cavalry_hit_run` | `steel_lance` | `gold: 150` | 收縮第 2 波 |
| 13 | `soldier` | `enemy` | 12 | `(24,5)` | `guard` | T6 / `aggressive` | `steel_halberd` | `gold: 120` | 收縮第 2 波 |
| 14 | `enemy_archer` | `enemy` | 12 | `(27,3)` | `guard` | T6 / `aggressive` | `steel_bow` | `gold: 120` | 收縮第 2 波 |
| 15 | `saku` | `enemy2` | 15 | `(26,17)` | `guard` | T9 / `aggressive` | `steel_sword`, `vulnerary` | `gold: 0` | **魔軍翼主將**；HP 歸零撤退保護 |
| 16 | `homura` | `enemy2` | 16 | `(22,18)` | `guard` | T9 / `aggressive` | `scorched_fire_chain`, `elixir` | `gold: 0` | **魔軍翼主將**；HP 歸零撤退保護 |
| 17 | `barto` | `enemy2` | 15 | `(24,16)` | `guard` | T9 / `aggressive` | `beast_bone_axe` | 必掉 `beast_bone_axe` | **魔軍翼主將**；**Ch.08 戰死**（無撤退保護） |
| 18 | `demon_warrior` | `enemy2` | 12 | `(17,13)` | `aggressive` | T1 / `aggressive` | `steel_axe` | `gold: 120` | 前鋒 |
| 19 | `demon_warrior` | `enemy2` | 12 | `(19,13)` | `aggressive` | T1 / `aggressive` | `steel_axe` | `gold: 120` | 前鋒 |
| 20 | `demon_dark_knight` | `enemy2` | 12 | `(18,14)` | `objective_hunter` | T1 / `objective_hunter` | `steel_lance` | `gold: 150` | **★追擊難民（魔軍 1/2）** |
| 21 | `demon_archer` | `enemy2` | 11 | `(19,15)` | `aggressive` | T1 / `aggressive` | `steel_bow` | `gold: 100` | 前鋒 |
| 22 | `demon_shaman` | `enemy2` | 12 | `(21,14)` | `aggressive` | T1 / `aggressive` | `fire_tome` | `gold: 120` | 前鋒 |
| 23 | `dark_wyvern` | `enemy2` | 13 | `(16,17)` | `guard` | T3 / `objective_hunter` | `steel_axe` | `gold: 180` | **★追擊難民（魔軍 2/2）**；收縮第 1 波 |
| 24 | `demon_dark_knight` | `enemy2` | 13 | `(23,15)` | `guard` | T3 / `cavalry_hit_run` | `steel_lance` | `gold: 150` | 收縮第 1 波 |
| 25 | `demon_warrior` | `enemy2` | 13 | `(25,15)` | `guard` | T6 / `aggressive` | `steel_axe` | `gold: 130` | 收縮第 2 波 |
| 26 | `demon_shaman` | `enemy2` | 13 | `(27,16)` | `guard` | T6 / `aggressive` | `fire_tome` | `gold: 130` | 收縮第 2 波 |

#### 援軍時序（我方 1 ＋ 帝國 3 ＋ 魔軍 2＝共 6 名／敵援 5 名）

| 回合 | `characterId` | 陣營 | Lv | `(x,y)` | AI | 裝備 | `gold` | 備註 |
| :-: | :--- | :---: | :-: | :---: | :--- | :--- | :--- | :--- |
| **Turn 3** | `roland` | `player` | 12 | `(2,3)` | — | `sky_halberd`, `vulnerary` | — | 龍騎士（`wyvern_rider`）入隊（待接 `ch08_roland_arrive.json`） |
| **Turn 6** | `imperial_cavalier` | `enemy` | 13 | `(28,2)` | `cavalry_hit_run` | `steel_lance` | `150` | 帝國增援 1/3 |
| **Turn 6** | `imperial_pegasus` | `enemy` | 13 | `(28,4)` | `cavalry_hit_run` | `steel_halberd` | `150` | 帝國增援 2/3 |
| **Turn 6** | `enemy_mage` | `enemy` | 13 | `(27,1)` | `aggressive` | `fire_tome` | `150` | 帝國增援 3/3 |
| **Turn 7** | `dark_wyvern` | `enemy2` | 13 | `(28,16)` | `aggressive` | `steel_axe` | `180` | 魔軍增援 1/2 |
| **Turn 7** | `demon_dark_knight` | `enemy2` | 13 | `(28,18)` | `cavalry_hit_run` | `steel_lance` | `160` | 魔軍增援 2/2 |

### 9.4 Ch.08 商店、鍛冶與 4 項 SSOT 拍板結論（全採選項 A）
- **Ch.08 商店（`data/shops.json`）**：
  - `armory`（`naginata` 排第 2 格 `< 3`，嚴禁 `hammer`/`whip`/`ice`）：`["silver_naginata", "naginata", "steel_halberd", "steel_sword", "steel_lance", "steel_axe", "steel_bow", "fire_tome", "mend_staff"]`。
  - `itemShop`：`["vulnerary", "elixir", "chest_key", "revive_potion"]`（`revive_potion` 維持 `classicOnly`）。
  - `stockLimits`：`silver_naginata: 2`、`naginata: 3`、`steel_halberd: 2`、`steel_sword: 3`、`steel_lance: 3`、`steel_axe: 3`、`steel_bow: 2`、`fire_tome: 2`、`mend_staff: 2`、`vulnerary: 5`、`elixir: 2`、`chest_key: 2`、`revive_potion: 1`。
  - `silver_wind_tome` 與 `radiance_tome` 不上商店，改由本章 #8 與 #11 敵軍必掉。
- **鍛冶配方（`data/forge.json`）**：`craft_silver_naginata`（`naginata`×1＋`silver_ingot`×2＋1200G → `silver_naginata`，`chapterReq: 8`）與 `steel_halberd` 分解（`steel_ingot`×2）。
- **`marshal`（蓋烏斯）定案**：步行重甲大元帥（`movType: "armored"`、`baseMov: 5`、`usableWeapons: ["lance", "sword"]`、`traits: ["armored"]`、畫幅 `190×240`／`mapSpriteHeight: 84`）。
- **`halberd`（Q2 選項 A）**：`sky_halberd` 與 `steel_halberd` 歸類 `type: "lance"`＋`tags: ["halberd"]`，保留對騎兵特效 `effectiveAgainst: ["mounted"]`；`sky_halberd` 無 `exclusiveCharId`，供羅蘭與桐生翼裝備。
- **L3 封板紅線**：`ch08_qa_overview.png` 通過總監 L3 終審 PASS 前，**嚴禁將 `chapter08` 串接進 `CHAPTER_ORDER`，也勿更動 `index.html` 副標 `Ch.01–07`**。
