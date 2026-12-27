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
