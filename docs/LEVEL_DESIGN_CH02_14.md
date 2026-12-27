# 《異界流放戰記》Ch.02–Ch.14 全章節關卡數值、經濟與 AI 設計企劃書（LEVEL_DESIGN_CH02_14）

> **本檔地位**：補齊 `docs/scripts/ch02–ch14` 僅有定性簡表的缺口，提供 **Ch.02–Ch.14 統一經驗／金幣預算、敵軍階級配置、寶箱／村莊互動點，以及完整敵我／第三方 AI 行為規格書**，作為各章 `data/chapters/chapterXX.json` 實裝的直接依據。

---

## 一、全作 AI 行為規則總表（擴充現行 `src/core/ai.ts`）

現行僅有 `aggressive`／`stationary`／`guard` 三種基礎標籤；全 14 章需擴充以下 7 種標準化 AI 模組：

| AI 標籤 | 移動與攻擊決策規則 | 適用單位／章節 |
| :--- | :--- | :--- |
| `aggressive` | 每回合朝最近／仇恨最高敵方移動並攻擊；優先選擇可擊殺＞無反擊＞造成最高傷目標 | 一般突擊敵軍 |
| `stationary` | 僅當目標進入「移動＋射程」覆蓋區時啟動攻擊，否則原地待機 | 伏擊弓手／法師／哨兵 |
| `guard` | 原地不移動（免疫擊退），僅攻擊射程內目標；若 HP ≤ 35% 且背包有傷藥／特效藥則優先吃藥回血 | 守門 Boss（葛雷姆／蓋烏斯等） |
| `healer` | 每回合優先移動至距離受傷友軍（HP < 75%）杖射程內施放治療；無傷員時跟隨高階主力保持 2 格距離，不主動衝前排 | 敵方神官（帝國女修女，Ch.06/09/11/12/13/14） |
| `cavalry_hit_run` | 騎兵／飛行專屬：攻擊後利用 Canto 剩餘移動力退回友軍陣線或地形加成格（優先遠離剋制武器射程） | Ch.07 舊土騎兵、飛馬／飛龍敵軍 |
| `objective_hunter` | 優先鎖定關卡建築／護送目標（糧倉、鍛冶工坊、礦工牢區、Ch.08 清鄉收割隊鎖定難民、Ch.10 焦土隊鎖定遺民），僅被我方阻擋時才攻擊我方 | Ch.03/07/08/09/10 特殊敵軍 |
| `third_party_hate` | 三方混戰仇恨表：基礎對 `player=100`、對敵對第三方 `=60~70`；本回合遭第三方攻擊時對該方 `+80`（持續 3 回合）；黑羽 司與霧島 朔本人強制避開難民格 | Ch.05/08/09 三方混戰 |
| `boss_phase` | 達撤退 HP 門檻（25%–40%）立即觸發撤退事件；宿敵決戰達停攻門檻（15%–20%）停止主動攻擊等待對話；Ch.14 教皇 HP ≤ 50% 切換 Phase 2 每 3 回合施放全圖 AoE | 全作具名 Boss 與宿敵 |
| `ally_npc_escort` | `ally_npc` 友軍專用：逃難型（Ch.06 俘虜／Ch.08 難民）每回合朝撤離點全力移動；護衛型（Ch.02 蓮／賽拉斯未對話前、Ch.07 民兵）向最近我方單位靠攏或原地防守 | 全作友軍／難民 NPC |

> **敵軍武器切換與吃藥規則**：攜帶多武器敵軍（如多米尼克暗書＋杖、重騎長槍＋投槍）依交戰距離自動切換射程吻合且預期傷害最高者；非 `objective_hunter` 具名 Boss 於 HP ≤ 35% 且持傷藥／特效藥時最多自療 1 次。
> **泛用敵兵與魔物性別／模板對應（對齊 `docs/ENEMY_UNITS_AND_MONSTERS.md`）**：全 14 種一般兵維持 **6 男：3 女：5 中性覆面**、8 種魔物維持 **5 無性別：1 偏男：2 女性輪廓**——Ch.04/05/08/10 魔王軍咒術師／暗黑魔導兵採**魔族女暗咒師（`demon_shaman`）**、Ch.04/05/08 飛行魔物含**黑翼妖鳥（`harpy`）**、Ch.06/09/11/12/13 帝國神官採**帝國女修女／聖堂司祭（`imperial_cleric`）**、Ch.08/11 桐生 翼空騎直屬採**帝國女天馬騎士（`imperial_pegasus`）**、Ch.10 祭壇亡靈含**哀嚎女靈（`banshee`）**。

---

## 二、Ch.02–Ch.14 經驗、金幣與關卡結構總預算表

> 設計基準：每章讓出擊主力（`maxDeploy` 人）平均提升 **+2 級**（Ch.10–13 宿敵決戰章 **+3 級**），符合 `CLASSES_27.md` §三 Lv.1 → Lv.32 曲線；金幣收入須足以支撐主幹武器換代、鍛冶與經典模式偶發購買 1 瓶復活藥水（3500g），但無法無腦全隊買滿頂級裝。

| 章節 | 網格 | 出擊上限 | 敵軍總數（初始＋援軍） | 敵等級帶 | 通關獎勵 `clearGold` | 敵掉落＋寶箱金估算 | 關卡核心機制與地形亮點 | 實裝狀態 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :---: |
| **Ch.02 焦土與叛旗** | 22×16 | 7 | 14＋6（含黑羽隊） | Lv.4–6（黑羽 Lv.12） | 3000 | 1800 | 燃燒村莊（火格每回合 -3 HP）、Turn 1 蓮＆賽拉斯參戰、Turn 5 黑羽司壓陣撤退／守 10 回合 | **Phase 3 實裝中** |
| **Ch.03 血色礦坑** | 24×16 | 8 | 16＋4 | Lv.6–9（維克托 Lv.9） | 3500 | 2000 | 礦車軌道（移動耗減半）、4 組礦工（Turn 6/9/12/15 處決）、2 寶箱（破甲劍／炎紋原石） | 規劃定案 |
| **Ch.04 黎明堡之夜** | 22×18 | 9 | 18＋7 | Lv.8–11（瑪爾斯 Lv.11） | 4000 | 2200 | 守衛中央旗幟 10 回合、雙城門堵口、2 寶箱（☆鷹眼短弓／特效藥）、章後開放鍛冶 | 規劃定案 |
| **Ch.05 斷罪的十字路** | 26×18 | 10 | 22＋6（三方） | Lv.10–13 | 4500 | 2500 | 首度三方 AI 混戰、護送琴音與補給隊、峽谷隘口＋星鋼寶箱 | 規劃定案 |
| **Ch.06 聖痕的真相** | 24×18 | 10 | 19＋10 | Lv.12–15 | 5000 | 2800 | 前 2 回合潛行警戒、鐵柵開鎖救 6 俘虜、熔爐核心超載倒數（Turn 18）、☆月影薙刀寶箱 | 規劃定案 |
| **Ch.07 舊土的鐵騎** | 26×18 | 11 | 15＋5 | Lv.14–17 | 5500 | 3000 | 雙騎兵大道防線＋守糧倉（HP 80）、Turn 3 救援綾香、戰後葛雷姆投降回收伏筆 | 規劃定案 |
| **Ch.08 大平原會戰** | 30×20 | 12 | 26＋5（三方） | Lv.16–19 | 6000 | 3500 | 大型三方絞肉機＋護送 6 組難民（收割小隊威脅）、Turn 3 羅蘭飛龍馳援、雙宿敵接觸 | 規劃定案 |
| **Ch.09 黎明堡陷落與反擊** | 26×20 | 12 | 19＋7（三方） | Lv.18–21 | 7000 | 3800 | 奪回指揮塔＋守鍛冶工坊（HP 60）、Turn 4 誠司＆凱恩馳援、重鑄☆破曉之劍與正式立國 | 規劃定案 |
| **Ch.10 焦土的彼端** | 26×20 | 12 | 20＋9 | Lv.21–26 | 8000 | 4200 | 焦土灼傷地形、東西遺民聚落救援、霧島朔說得終局、初代魔王神無月零交出反制結界 | 規劃定案 |
| **Ch.11 鐵血的誓約** | 28×20 | 13 | 27＋6（第三方舊土） | Lv.24–27 | 8500 | 4500 | 雙城門＋兩側炮台高地（射程 +1）、瓦爾哈特 HP 15% 停攻決斷、Turn 20 擊破蓋烏斯 | 規劃定案 |
| **Ch.12 碎裂的誓言** | 28×18 | 12 | 18＋6 | Lv.27–32 | 9000 | 4800 | 白銀長橋決戰、Turn 4 佐倉栞舉點名簿現身、黑羽司 Phase 2 過載與說得解咒 | 規劃定案 |
| **Ch.13 虛偽的聖光** | 26×20 | 13 | 22＋6 | Lv.29–32 | 10000 | 5000 | 4 座防禦陣眼（減傷解除）、Ch.09 密信決定東側換防通道、奧蕾莉亞說得、4 座 S 階寶箱 | 規劃定案 |
| **Ch.14 終戰** | 26×20 | 14 | 11＋召喚 | Lv.32–35 | —（結局） | — | 4 座導魂柱（HP 80）＋教皇雙階段＋Phase 2 全圖偽神審判（反制結界減傷 60%）＋三結局抉擇 | 規劃定案 |

---

## 三、Ch.02《焦土與叛旗》詳細配置藍圖（對應 `data/chapters/chapter02.json`）

- **地圖尺寸**：`22 × 16`（西側 `x=0..3` 為撤退點與我方進場區；中央 `x=8..13, y=5..10` 為焦土燃燒村莊與林地；東側 `x=15..18, y=5..8` 為賽拉斯高台與蓮被困點；北方 `x=10..12, y=0..2` 為黑羽 司大路進場口）。
- **我方初始出擊（`maxDeploy: 7`）**：蒼真（`kai`）、澪（`mio`）、楓（`nia`）、巴頓（`barton`）、蕾娜（`sister_mio`）、莉瑟（`lise`），預留第 7 格。
- **關鍵回合事件**：
  - **Turn 1 開場增援／我方入列**：白石 蓮（`ren`，Lv.6 見習司祭）與賽拉斯（`silas`，Lv.6 邊境弓手）於東側村口高台加入我方陣列（對齊 `ch02_reinforce` 對話）。
  - **Turn 5 強敵登場**：宿敵 #1 黑羽 司（`tsukasa`，Lv.12 聖騎士、`isBoss: true`、裝備☆帝國聖劍）率精銳帝國騎士隊自北方大路進場（觸發 `ch02_tsukasa_arrive` 警示對話，黑羽司採 aggressive 主動追擊；西側 x ≤ 1 標記脫出區、火焰格具視覺標記）；勝利條件定案（2026-12-27 B組）：救出白石 蓮後全軍撤至西側脫出點（x≤1），或撐滿 10 回合；黑羽司 HP≤30% 撤退不直接勝利、勿近身。

---

## 四、Ch.03《血色礦坑與舊土之怒》詳細配置藍圖（對應未來 `data/chapters/chapter03.json`）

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
y=02: wwcpppppppppppppppppcwww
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

## 五、Ch.04《黎明堡之夜》詳細配置藍圖（對應未來 `data/chapters/chapter04.json`）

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
| 2 | **宿敵 霧島 朔（`saku`，C13）** | **10** | `(18, 15)`\* | `boss_phase`（步兵暗法，非騎兵；接觸 `ren` 降追擊傾度） | `abyss_grimoire_corrupt`（Wave 3 前過渡 `thunder_tome`） | HP ≤ 40% 撤退；`ren` 接觸寫入 `FLAG_RIVAL2_CH04_REN_TALK`；不掉落 |
| 3–4 | 西線先鋒：魔族戰士（`demon_warrior`）、骸骨兵（`skeleton`） | 8 | `(4, 13)`, `(5, 13)` | `objective_hunter` | `steel_axe`、`bone_scimitar` | 鎖定西門→中央旗幟 |
| 5–7 | 西線壓陣：魔族戰士（`demon_warrior`）、魔王軍弓斥候（`demon_archer`）、魔族女暗咒師（`demon_shaman`） | 8–9 | `(4, 14)`, `(3, 15)`, `(6, 15)` | `aggressive` | `iron_axe`＋`hand_axe`、`steel_bow`、`dark_tome`（過渡 `thunder_tome`） | 首波實裝 `demon_shaman` |
| 8 | 西線破門：重裝魔騎士（`demon_dark_knight`） | 9 | `(5, 16)` | `objective_hunter` | `iron_halberd`（過渡 `steel_lance`） | **必掉 `chest_key`**（`dropTable`） |
| 9–10 | 東線先鋒：魔族戰士（`demon_warrior`）、骸骨兵（`skeleton`） | 8 | `(16, 13)`, `(17, 13)` | `objective_hunter` | `steel_axe`、`bone_scimitar` | 鎖定東門→中央旗幟 |
| 11–13 | 東線壓陣：魔族戰士（`demon_warrior`）、魔王軍弓斥候（`demon_archer`）、魔族女暗咒師（`demon_shaman`） | 8–9 | `(17, 14)`, `(18, 14)`, `(15, 15)` | `aggressive` | `iron_axe`＋`hand_axe`、`steel_bow`、`dark_tome`（過渡 `thunder_tome`） | 首波實裝 `demon_shaman` |
| 14 | 東線破門：重裝魔騎士（`demon_dark_knight`） | 9 | `(16, 16)` | `objective_hunter` | `iron_halberd`（過渡 `steel_lance`） | **必掉 `chest_key`**（`dropTable`） |
| 15–16 | 中路飛行游擊：黑翼妖鳥（`harpy`）×2 | 9 | `(8, 16)`, `(13, 16)` | `cavalry_hit_run` | `harpy_talon`（過渡 `wolf_claw`） | 首波實裝 `harpy`；可越河翻牆奇襲 |
| 17 | 西側潛行夜襲：焦土魔狼（`dire_wolf`）\* | 8 | `(2, 16)` | `objective_hunter` | `wolf_claw` | `stealth` 移動類型（穿越西林直撲側翼） |
| 18 | 瑪爾斯護衛：魔族女暗咒師（`demon_shaman`） | 9 | `(11, 17)` | `stationary` | `dark_tome`（過渡 `thunder_tome`） | 魔王軍無帝國修女，由暗咒師壓陣支援 |
| 援 1–2 | Turn 4 敵方階段：黑翼妖鳥（`harpy`）、飛翼魔龍（`dark_wyvern`） | 9–10 | `(1, 15)`, `(20, 15)` | `cavalry_hit_run` | `harpy_talon`（過渡 `wolf_claw`）、`dark_flame_breath` | `dark_wyvern` 低機率掉落 `silver_bow`（對齊 `WEAPONS_SPEC.md`） |
| 援 3 | Turn 4 敵方階段：焦土魔狼・毒牙（`dire_wolf`）\* | 9 | `(19, 16)` | `objective_hunter` | `wolf_claw`（命中附毒，接 `W2-03` 異常框架） | `stealth` 滲透東側林地 |
| 援 4–5 | Turn 7 敵方階段：重裝魔騎士（`demon_dark_knight`）×2 | 10 | `(9, 17)`, `(12, 17)` | `objective_hunter` | `iron_halberd`（過渡 `steel_lance`） | 總攻破門梯隊 |
| 援 6–7 | Turn 7 敵方階段：魔族女暗咒師（`demon_shaman`）、魔王軍弓斥候（`demon_archer`） | 9–10 | `(8, 17)`, `(13, 17)` | `aggressive` | `dark_tome`（過渡 `thunder_tome`）、`steel_bow` | 總攻遠程火力支援 |

> \* **待總監複核細節（2 項）**：
> 1. 霧島 朔（`saku`）於本表依 22×18 藍圖設為初始 `(18, 15)` 登場；`docs/scripts/ch04_dawn_and_night.md` 原文為 Turn 3 北方增援登場。實裝 `chapter04.json` 前確認採「初始 `(18, 15)`」或改「Turn 3 增援」。
> 2. 兩名 `stealth` 滲透單位（`(2, 16)`、`(19, 16)`）依 `ENEMY_UNITS_AND_MONSTERS.md` 採魔王軍 `dire_wolf`（野獸附毒／潛行），避免於魔王軍夜襲混入帝國盜賊；若需改為持 `poison_dagger` 之獨立魔族斥候兵種，須另於 `ENEMY_UNITS_AND_MONSTERS.md` 登記新兵種 ID。

### 5.4 Ch.04 整備大廳（商店、鍛冶工坊與實裝前置）
- **Ch.04 商店上架（`data/shops.json` 新增 `chapter04`，對齊 `WEAPONS_SPEC.md` L72/L312–314/L407 與 `stage56` 薙刀前 3 規則）**：
  - **武器屋（`armory`）**：`steel_sword`, `steel_lance`, **`naginata`**（前 3 位鎖定）, `steel_axe`, `steel_bow`, **`long_bow`**, `wind_tome`, **`blaze_tome`**, **`gale_tome`**, **`holy_tome`**, `heal_staff`, **`mend_staff`**, **`physic_staff`**。
  - **禁止上架**：`whip` 屬敵方專屬武器，依 `WEAPONS_SPEC.md` L72 **嚴禁進入我方商店**。
  - **道具屋（`items`）**：`vulnerary`, `chest_key`（`stockLimits: { chest_key: 2 }`）, `revive_potion`（`classicOnly`, `stockLimits: { revive_potion: 1 }`）。
  - **高階消耗品時序註記**：`elixir`（特效藥）於本關 `(16, 3)` 寶箱搶先獲得，依 `WEAPONS_SPEC.md` L312 排定 **Ch.05** 上架商店；`antidote`（解毒藥）依 L314 排定 **Ch.06** 上架（若確認本關 Turn 4 敵軍具毒攻擊，可由總監核定於 Ch.04 提前開放 `antidote` 上架）。
- **鍛冶工坊（Ch.04 正式解鎖）**：
  - 開放武器強化 `+1`～`+3`（`W2-02` `forgeLevel` 系統）。
  - 銜接 `WEAPONS_SPEC.md` §6.3 既定 Ch.04 項目：專武合成 **☆炎紋法杖（`flamecrest_staff`）**＝`flame_gem`（Ch.03 寶箱取得，原規格稱 `flamecrest_ore`）×1＋`blaze_tome`×1＋1000G、主幹鐵→鋼升級鍛冶、通用武器修復。
- **實裝 `chapter04.json` 前置引擎／資料工單**：完成 Wave 2（`W2-01`～`W2-06`），並於資料組裝批補齊 `hayato`、`gareth`、`lilith`、`mars`、`saku`、`demon_warrior`、`demon_archer`、`demon_shaman`、`demon_dark_knight`、`harpy`、`dark_wyvern`、`dire_wolf`、`skeleton` 與新武器／道具入庫。
