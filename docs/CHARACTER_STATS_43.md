# 《異界流放戰記》43 人完整數值平衡與職業能力上限總表（CHARACTER_STATS_43）

> **本檔地位**：全 43 位具名角色（C01–C27 可操作／說得＋C28 佐倉 栞＋C29–C43 敵方專屬 Boss）之**初始能力、成長率、Wlv／WlvGrowth、Con／Cha、初始持有物、對應 `classId`**，以及全作擴充職業（含飛行／潛行／歌姬／暗法／狂戰士／重騎／教皇等）之 `statCaps` 與 `growthBonuses` 唯一數值企劃表。
> **現行對齊原則**：已實裝之 Ch.01 角色（蒼真 `kai`、澪 `mio`、楓 `nia`、巴頓 `barton`、蕾娜 `sister_mio`、莉瑟 `lise`、葛雷姆 `boss_garem`）數值完全沿用現行 `data/characters.json` 為基準錨點；其餘 35 人依加入章節建議等級（`CLASSES_27.md` §三）與「五階自動轉職保底加成（`CLASSES_27.md` §一之三）」精算對齊，避免早加入過弱或晚加入碾壓。

---

## 一、擴充職業表（`data/classes.json` 完整規格，含新增 8 種高階／特化職業）

> 現行已有 9 種：`lord`、`cavalier`、`archer`、`cleric`、`mage`、`soldier`、`fighter`、`knight`、`mentor`。下方補齊全作 43 人所需之 9 種擴充職業（共 18 種）：

| `classId` | 名稱 | `movType` | MV | `usableWeapons` | `traits` | `statCaps`（HP/Str/Mag/Skl/Spd/Lck/Def/Res/Cha/Con） | `growthBonuses`（核心項） |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `pegasus_knight` | 天馬騎士 | `flying` | 7 | `lance`, `sword` | `flying` | 54/24/20/28/30/30/22/28/28/16 | HP+10 Spd+10 Res+10 Skl+5 |
| `wyvern_rider` | 飛龍騎士 | `flying` | 7 | `axe`, `lance` | `flying`, `dragon` | 64/30/16/25/25/26/28/20/24/22 | HP+15 Str+10 Def+10 Con+5 |
| `rogue` | 潛行密探 | `stealth` | 6 | `sword` | — | 52/23/18/30/30/30/20/22/26/15 | HP+5 Skl+10 Spd+10 Lck+5 |
| `singer` | 聖歌巫女 | `foot` | 5 | `song`, `staff` | — | 48/14/24/24/28/30/18/28/30/12 | HP+5 Spd+5 Lck+10 Cha+10 Res+5 |
| `dark_mage` | 深淵術師 | `foot` | 5 | `dark`, `staff` | — | 54/16/30/26/24/24/22/28/24/16 | HP+5 Mag+10 Res+10 Skl+5 |
| `berserker` | 狂戰士 | `foot` | 5 | `axe`, `hammer` | — | 66/30/12/24/26/26/22/18/22/22 | HP+15 Str+15 Spd+5 Con+5 |
| `great_knight` | 重裝騎士 | `mounted` | 7 | `lance`, `axe`, `sword` | `mounted`, `armored` | 64/28/16/24/22/26/30/22/26/22 | HP+15 Str+5 Def+15 Con+5 |
| `swordmaster` | 劍豪／決鬥士 | `foot` | 5 | `sword` | — | 56/26/18/30/30/28/22/22/26/17 | HP+10 Skl+10 Spd+10 Str+5 |
| `saint` | 聖女／大教皇 | `foot` | 5 | `light`, `staff`, `dark` | — | 60/16/30/28/26/30/22/30/30/15 | HP+10 Mag+10 Res+10 Cha+10 |

> **五階上限放寬規則（`src/core/growth.ts` `effectiveStatCaps`）**：T1–T3 套用基礎 `statCaps`；達 **T4（Lv.22+）** 全能力上限 +2（HP +4）；達 **T5（Lv.32+）** 全能力上限 +4（HP +8）。職業 `growthBonuses` 全面壓回 +5%～+15% 區間，避免雙重疊加導致 Lv.20 全面撞牆。

---

## 二、27 名可操作／可說得角色數值總表（C01–C27）

> 表格格式：`初始屬性` 依序為 **HP / Str / Mag / Skl / Spd / Lck / Def / Res / Cha / Con**；`成長率%` 依序為 **HP / Str / Mag / Skl / Spd / Lck / Def / Res / Cha / Con**（未計職業 `growthBonuses`）。

| 編號 | `charId`（舊ID） | 姓名 | `classId` | 加入 Lv | Wlv／成長 | 初始屬性（HP/Str/Mag/Skl/Spd/Lck/Def/Res/Cha/Con） | 成長率%（HP/Str/Mag/Skl/Spd/Lck/Def/Res/Cha/Con） | 初始持有物 |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| C01 | `souma`（`kai`） | 神城 蒼真 | `lord` | 3 | 5 / 55 | 24/8/2/9/10/7/6/3/8/7 | 80/55/20/60/65/50/40/30/45/10 | `iron_sword`, `vulnerary`, `guardian_charm` |
| C02 | `mio` | 月見里 澪 | `soldier` | 3 | 5 / 55 | 23/8/4/10/10/8/6/6/9/6 | 75/50/35/60/60/55/40/45/50/10 | `naginata`, `vulnerary` |
| C03 | `kaede`（`nia`） | 早乙女 楓 | `archer` | 3 | 5 / 50 | 20/7/1/11/11/8/4/4/7/5 | 70/50/15/70/70/55/30/35/40/5 | `iron_bow` |
| C04 | `ren` | 白石 蓮 | `cleric` | 6 | 5 / 50 | 23/3/10/9/9/10/4/10/11/5 | 60/15/60/50/45/60/25/60/55/5 | `heal_staff`, `flash_light`, `vulnerary` |
| C05 | `riku` | 結城 陸 | `knight` | 8 | 6 / 45 | 34/12/1/8/7/6/14/4/7/12 | 95/55/5/40/30/35/65/20/35/15 | `steel_axe`, `iron_lance`, `vulnerary` |
| C06 | `suzu` | 朝比奈 鈴 | `mage` | 8 | 6 / 50 | 24/2/12/11/13/9/5/10/8/5 | 55/10/60/55/65/50/20/55/45/5 | `wind_tome`, `thunder_tome`, `vulnerary` |
| C07 | `hayato` | 橘 隼人 | `cavalier` | 10 | 7 / 50 | 31/12/2/11/14/8/9/5/9/9 | 75/50/10/55/65/45/40/25/45/10 | `steel_lance`, `iron_sword`, `vulnerary` |
| C08 | `kotone` | 水瀨 琴音 | `singer` | 12 | 7 / 45 | 26/2/9/10/15/14/5/12/16/4 | 55/10/45/45/65/70/20/55/70/5 | `dawn_tuning_staff`, `heal_staff`, `vulnerary` |
| C09 | `kenta` | 篠原 健太 | `archer` | 14 | 8 / 50 | 32/14/2/17/13/10/9/6/10/8 | 70/55/10/65/50/45/35/25/40/10 | `long_bow`, `steel_bow`, `vulnerary` |
| C10 | `ayaka` | 藤堂 綾香 | `mage` | 16 | 9 / 55 | 31/3/18/14/14/9/7/13/11/6 | 60/10/70/50/50/40/25/55/45/5 | `azure_flame_tome`, `elixir` |
| C11 | `seiji` | 高橋 誠司 | `berserker` | 21 | 10 / 50 | 45/21/1/14/15/10/13/6/10/13 | 90/65/5/45/50/40/40/20/40/15 | `silver_axe`, `hand_axe`, `elixir` |
| C12 | `rin` | 神崎 凜 | `rogue` | 26 | 11 / 55 | 38/17/5/23/25/15/11/12/12/6 | 65/45/15/70/75/55/25/35/40/5 | `silver_sword`, `poison_dagger`, `elixir` |
| C13 | `saku` | 霧島 朔 | `dark_mage` | 24 | 12 / 55 | 40/4/23/18/17/10/11/19/11/7 | 65/10/70/55/50/35/30/60/40/8 | `abyss_grimoire`, `mend_staff`, `elixir` |
| C14 | `tsukasa` | 黑羽 司 | `cavalier` | 32 | 14 / 60 | 52/24/12/23/24/16/20/16/22/12 | 80/55/30/60/60/45/45/40/55/10 | `dawn_holy_lance`, `silver_sword`, `elixir` |
| C15 | `barton` | 巴頓 | `cavalier` | 4 | 7 / 40 | 28/10/1/7/8/5/9/2/6/10 | 85/50/10/45/45/35/55/25/30/15 | `iron_lance`, `javelin` |
| C16 | `rena`（`sister_mio`） | 蕾娜 | `cleric` | 3 | 5 / 45 | 19/2/9/6/9/10/3/10/10/4 | 65/15/65/45/55/70/25/65/55/5 | `heal_staff`, `vulnerary` |
| C17 | `silas` | 賽拉斯 | `archer` | 6 | 5 / 50 | 25/9/2/12/11/8/6/4/7/7 | 70/50/10/65/55/45/35/25/35/10 | `steel_bow`, `vulnerary` |
| C18 | `elena` | 艾琳娜 | `soldier`→T3 `knight`（重甲女槍將，MV4 armored） | 8 | 6 / 50 | 29/11/2/11/11/8/10/5/10/8 | 80/50/15/55/55/45/45/30/50/10 | `steel_lance`, `javelin`, `vulnerary` |
| C19 | `gareth` | 加雷斯 | `great_knight` | 10 | 7 / 45 | 36/13/1/9/8/7/14/5/9/12 | 90/55/5/45/30/35/60/25/45/15 | `steel_lance`, `steel_axe`, `vulnerary` |
| C20 | `lilith` | 莉莉絲 | `cleric`→T3 `troubadour`（騎乘醫官，MV7 mounted） | 10 | 7 / 50 | 25/2/12/11/11/12/5/13/12/5 | 55/10/55/50/50/60/20/65/55/5 | `mend_staff`, `vulnerary` |
| C21 | `marcus` | 馬庫斯 | `pegasus_knight` | 12 | 8 / 50 | 30/12/3/13/16/11/9/12/11/8 | 70/45/15/55/65/50/35/50/45/8 | `silver_lance`, `iron_sword`, `vulnerary` |
| C22 | `noah` | 諾亞 | `rogue` | 14 | 8 / 50 | 30/11/3/16/18/14/8/7/10/7 | 65/40/10/60/70/65/30/30/45/8 | `steel_sword`, `vulnerary` |
| C23 | `lise` | 莉瑟 | `mage` | 4 | 6 / 50 | 21/2/11/8/9/6/4/7/7/4 | 70/10/70/55/60/40/30/50/40/5 | `fire_tome` |
| C24 | `roland` | 羅蘭 | `wyvern_rider` | 19 | 10 / 50 | 44/19/2/15/15/9/17/7/11/13 | 85/60/10/50/50/35/55/25/40/12 | `silver_axe`, `javelin`, `elixir` |
| C25 | `kain` | 凱恩 | `swordmaster` | 21 | 11 / 55 | 41/18/4/22/22/13/13/10/13/9 | 75/50/15/65/65/45/35/30/45/8 | `silver_sword`, `starsteel_katana`, `elixir` |
| C26 | `valhart` | 瓦爾哈特 | `lord` | 26 | 13 / 55 | 50/24/4/20/18/14/21/12/20/14 | 85/60/10/55/45/40/55/30/55/12 | `oldland_greatsword`, `silver_axe`, `elixir` |
| C27 | `aurelia` | 奧蕾莉亞 | `saint` | 32 | 14 / 60 | 44/5/27/23/22/19/13/27/25/6 | 60/10/65/55/55/55/25/65/65/5 | `soul_crystal_staff`, `great_mend_staff`, `elixir` |

> **C28 佐倉 栞（`shiori`）**：據點軍議官 NPC（不出戰、`faction: "npc"`，不適用戰鬥成長與轉職）。

---

## 三、15 名敵方專屬 Boss 數值總表（C29–C43）

> 多章登場者列出「初登場 Lv／最終戰 Lv」，數值採**最終戰基準**（初登場由章節 `level` 向下縮放或單獨覆寫）。

| 編號 | `charId` | 姓名 | `classId` | 登場 Lv | 基準屬性（HP/Str/Mag/Skl/Spd/Lck/Def/Res/Cha/Con） | 主武器／副備 |
| :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| C29 | `makoto` | 一條 誠 | `swordmaster` | 13 / 19 / 29 | 48/21/4/25/25/14/15/12/15/9 | `silver_flash_rapier` |
| C30 | `onizuka` | 鬼塚 剛 | `berserker` | 13 / 21 | 52/22/1/14/13/8/15/6/8/15 | `fang_war_hammer` |
| C31 | `reina` | 冰室 玲奈 | `mage` | 15 / 28 | 42/4/22/19/18/12/10/20/16/6 | `frost_scepter` |
| C32 | `tsubasa` | 桐生 翼 | `pegasus_knight` | 19 / 26 | 44/19/4/20/23/14/14/16/14/9 | `sky_halberd` |
| C33 | `saya` | 鷹宮 沙耶 | `rogue` | 21 / 31 | 44/17/10/23/24/13/13/19/12/6 | `soul_chain_whip` |
| C34 | `homura` | 真田 炎 | `mage` | 19 / 24 | 44/5/23/17/17/8/11/16/10/7 | `scorched_fire_chain` |
| C35 | `kannazuki` | 神無月 零 | `lord` | 26（Ch.10） | 64/25/14/23/22/14/20/18/20/13 | `dark_greatsword` |
| C36 | `graham`（`boss_garem`） | 葛雷姆 | `knight` | 6（Ch.01） | 34/12/1/7/4/3/10/8/5/13 | `steel_lance`, `vulnerary`（防 10＋城門 2＝12、魔防 8＋城門 resBonus 1＝9（2026-12-26 調整），對齊現行平衡） |
| C37 | `viktor` | 維克托 | `knight` | 9（Ch.03） | 38/13/2/9/8/6/12/5/7/12 | `spiked_iron_whip` |
| C38 | `mars` | 瑪爾斯 | `great_knight` | 11 / 24 | 54/22/3/17/14/11/22/10/14/15 | `siege_halberd` |
| C39 | `barto` | 巴爾托 | `berserker` | 13 / 19 | 56/23/2/15/14/9/16/7/11/16 | `beast_king_axe` |
| C40 | `dominic` | 多米尼克 | `dark_mage` | 15 / 31 | 48/5/25/20/18/14/14/24/16/7 | `soul_cross_grimoire`, `great_mend_staff` |
| C41 | `gaius` | 蓋烏斯 | `great_knight` | 19 / 27 | 58/24/4/20/17/14/24/14/20/15 | `imperial_heavy_lance` |
| C42 | `serene` | 塞蓮 | `wyvern_rider` | 21 / 24 | 48/21/6/19/21/12/17/14/14/11 | `dark_dragon_lance` |
| C43 | `seraphim` | 教皇塞拉菲姆 | `saint` | 35（Ch.14） | 80/10/29/26/24/22/20/28/28/10 | `astral_soul_core`（Phase 2 攻 +8） |
