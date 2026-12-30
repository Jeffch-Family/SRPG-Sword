# Data Schema — JSON 資料結構

所有遊戲內容資料驅動：改 JSON 即可擴充，不改程式。id 一律小寫英文＋底線，
引用關係由 loader 驗證（引用不存在的 id 直接報錯）。

## 1. data/characters.json — 角色（對齊現行實作與 `ROSTER_ID_MASTER.md`）
```jsonc
{
  "id": "souma",                  // 唯一正式 id（現行試玩版過渡用 "kai"，對照見 ROSTER_ID_MASTER.md）
  "name": "蒼真",                 // 短顯示名
  "fullName": "神城 蒼真",        // 全名（詳細頁與軍議顯示，現行已用）
  "title": "異鄉之劍",            // 稱號（狀態欄/對話顯示）
  "classId": "lord",              // 職業 → classes.json
  "faction": "player",            // player | enemy | enemy2 | npc（佐倉栞應為 npc，現行過渡作 player）
  "level": 3,
  "baseStats": {                  // 初始能力值（含體格 con 與魅力 cha，供 §8 公式計算）
    "hp": 24, "str": 8, "mag": 2, "skl": 9, "spd": 10,
    "lck": 7, "def": 6, "res": 3, "mov": 5, "con": 8, "cha": 10
  },
  "growthRates": {                // 成長率 %（實際成長率＝角色 growthRates + 職業 classDef.growthBonuses）
    "hp": 80, "str": 55, "mag": 20, "skl": 60, "spd": 65,
    "lck": 50, "def": 40, "res": 30, "con": 10, "cha": 45
  },
  "wlv": 4, "wlvGrowth": 35,      // 武器等級（實際裝備門檻判定，與 weapons.json reqWlv 比較；舊 weaponRanks 僅備查、程式不讀）
  "weaponTypes": ["sword"],       // 角色可用武器種（現行實作欄位）
  "traits": [],                   // 單位特性（mounted | flying | armored | undead | demon | beast | dragon）
  "skillIds": ["azure_combo"],    // 技能 → skills.json
  "inventory": ["iron_sword", "vulnerary"],  // 初始持有 → weapons.json / items.json
  "portrait": "assets/portraits/soma.webp",  // 864×1152 全身立繪
  "mapSprite": "assets/sprites/souma/map.webp",
  "colorTheme": "#3fa9f5",        // 代表色（UI 光暈/Cut-in 色帶）
  "isLord": true,                 // 主角旗標（倒下即觸發章節敗北）
  "isProtected": true,            // 【需擴充引擎】核心保護 9+1 名單旗標（經典模式 HP 歸零重傷撤退不死；非保護 18 人為 false）
  "promotionStage": 0,            // 現行初始階級索引（0–4）
  "promotionLine": ["異界學生", "反抗劍士", "異鄉劍長", "解放將軍", "創國劍王"], // 現行字串陣列
  "promotionRoute": "souma",      // 現行程式為字串鍵（對應 detail.ts PROMOTION_ROUTES）；未來重構目標為物件陣列 [{tier, levelReq, className, usableWeapons, mov, movType}]
  "joinTier": 1, "joinLevel": 3,  // 加入階級／等級（CLASSES_27「加入」欄）
  "recruit": {                    // 說得切換（僅 4 名宿敵；規格見 SKILLS_42【需擴充引擎】5）
    "recruitTier": 4, "enemyUltTier": "boss", "joinUltTier": "hero",
    "keepLevel": true, "keepHpRatio": true,
    "weaponSwap": { "from": "imperial_holy_sword", "to": "dawn_holy_lance" }
  }
}
```
敵方雜兵可只定義範本（`faction: "enemy"`），章節出場時以 `level` 與持有武器覆寫。

## 2. data/classes.json — 職業
```jsonc
{
  "id": "cavalier", "name": "騎士",
  "movType": "mounted",           // foot | mounted | flying | armored | stealth（潛行新增，見 CLASSES_27 §一之三）
  "baseMov": 7,
  "usableWeapons": ["sword", "lance"],
  "traits": ["mounted"],          // 職業自帶特性（特效武器判定）
  "growthBonuses": { "hp": 10, "str": 5, "spd": 5, "def": 5 }, // 現行已實裝：疊加至角色成長率
  "statCaps": { "hp": 60, "str": 25, "mag": 20, "skl": 26, "spd": 27, "lck": 30, "def": 25, "res": 25, "con": 18, "cha": 25 }
  // 舊 promotion 欄位已廢棄；現行 5 階等級自動轉職（Lv.5／12／22／32，保底加成見 CLASSES_27 §一之三，等級上限 Lv.40）
}
```

## 3. data/weapons.json — 武器與道具
武器數值、階級、專武與取得管道權威見 `docs/WEAPONS_SPEC.md`（現行 29 把 ID／數值不動；
5 階 E／D／B／A／S 對應 `WLV_CAP = 20` 與重校門檻 `reqWlv` `{ E: 1, D: 4, C: 6, B: 8, A: 14, S: 18 }`（由 `effectiveReqWlv()` 統一判定；C 階變體 `reqWlv` 5–6，裝備門檻以 `reqWlv` 為準、`rankReq` 為顯示階級）。
下例數值為格式示意，非權威值（現行鐵劍 might 7／weight 3，見 WEAPONS_SPEC §1／§8）。
```jsonc
{
  "id": "iron_sword", "name": "鐵劍", "type": "sword",   // 共17種：sword|lance|axe|bow|fire|thunder|wind|ice|light|dark|staff|song|whip|hammer|halberd|monster|item（歌/鞭/槌/戟/冰定案見 SKILLS_42【需擴充引擎】4、WEAPON_STYLE §2、WEAPONS_SPEC §0.3）
  "might": 5, "hit": 90, "crit": 0, "weight": 4,
  "range": [1, 1],                // [最小, 最大] 射程
  "uses": 40,                     // 耐久
  "rankReq": "E",                 // 顯示階級 E/D/C/B/A/S（可省略，入庫時依 reqWlv 補齊，WEAPONS_SPEC §0.1）
  "reqWlv": 1,                    // 裝備門檻（實際判定欄位，canEquip）
  "price": 460,                   // 商店售價；專武/敵方具名/魔物為 0 且不上架
  "effectiveAgainst": ["flying"], // 特效對象 traits（可省略）；鞭 whip 定案 []（無對騎兵特效）、槌 hammer ["armored"]、戟 halberd ["mounted"]、風 wind ["flying"]、光 light ["undead","demon"]
  "tags": [],                     // 【需擴充引擎】武器標籤（可省略），如薙刀 type:"lance" + tags:["naginata"]，供技能 weaponCondition 判定
  "exclusiveCharId": "kai",       // 專武綁定（可省略）；名稱冠☆、不可賣出/丟棄、耐久歸零破損不消失【後二者需擴充引擎】
  "statBonuses": { "str": 2 },    // 【需擴充引擎】專武屬性加成（可省略），裝備中生效
  "element": "fire",              // 魔法元素（可省略，預設同 type）；ice 歸理魔法群【需擴充引擎】
  "magic": false,                 // true 時用魔力/魔防計算
  "damageType": "physical",       // physical | magical | heal（現行 weapons.json 已用）
  "healAmount": 0,                // 杖/傷藥用
  "note": ""                      // 說明註記（現行 weapons.json 已用）
}
```

### 3.2 data/items.json — 獨立道具表（現行已存在，`loader.ts` 併入 weapons Map）
```jsonc
[
  { "id": "vulnerary", "name": "傷藥", "type": "item", "uses": 3, "price": 300, "healAmount": 10 },
  { "id": "guardian_charm", "name": "護身符", "type": "item", "uses": 1, "price": 2000, "passive": "guardian_charm" },
  { "id": "chest_key", "name": "寶箱鑰匙", "type": "item", "uses": 2, "price": 300, "effect": "unlock" },
  { "id": "revive_potion", "name": "復活藥水", "type": "item", "uses": 1, "price": 3500, "effect": "revive_ally", "prepOnly": true, "classicOnly": true }
]
```
> 背包分欄（`src/core/inventory.ts`）須依 `type === 'item'` 判定道具欄（上限 4）與武器欄（上限 4），取代舊正則 `ITEM_ID_HINT`。

### 3.3 data/deathQuotes.json — 戰敗／撤退遺言表（現行已存在）
```jsonc
{
  "souma": { "retreat": "……可惡，我竟然會倒在這裡……" },
  "kaede": { "retreat": "唔……拉不開弓了……", "death": "……弓弦斷了啊……" }
}
```
（完整 27 我方＋15 敵方台詞見 `docs/BATTLE_QUOTES_27.md`。）
武器系統已實裝與規劃欄位（對齊 `WEAPONS_SPEC.md` §6–§7）：
- `data/forge.json`（**已實裝**，`src/core/forge.ts`）：包含 `upgradeRequirements`（`+1` 400G、`+2` 800G＋`iron_ore`×1、`+3` 1400G＋`steel_ingot`×1）、`recipes`（10 條配方，含 `inputs`／`altInputs?`／`gold`／`chapterReq`／`unique?`）、`dismantle`（4 條敵武分解對照）、`repair`（通用折價與專武／S 階修復，前期可用 `steel_ingot`＋600G）；素材為 item 類品項（鐵礦石／鋼錠／銀錠／秘銀錠／星鋼／炎紋原石／龍鱗／魔力結晶）。
- `data/supports.json`（**已實裝**，`src/core/starsSupport.ts`）：28 組固定劇情 3 格支援對照，欄位為 `{ id, pair: [string, string], title, bonuses: { atk?, def?, hit?, avoid?, crit? } }`（零農度，3 格內即時生效，單人累計上限 `atk/def +3、hit/avoid +20、crit +15`）。
- 章節 `chests: [{x, y, itemId?, gold?}]` 寶箱（Wave 1 已實裝）、單位／角色 `dropTable: [{itemId, chance}]` 敵掉落（Wave 2 `W2-04` 已實裝，必掉 `chance: 1`，背包滿自動入倉庫）、村莊獎勵；`data/terrain.json` 已實裝 **17 種地形**（新增 `cliff`、`indoor`、`stairs`、`iron_gate`，含 `indoor?: boolean` 標記騎兵移動懲罰）。
- 角色 `recruit.weaponSwap: { from, to }` 說得時敵方版武器替換入隊版（四宿敵，WEAPONS_SPEC §5.2，留待 Wave 4B/5 接線）。
- 道具實例破損狀態（專武／S 階耐久歸零保留待修復，**已實裝**）；賣出價為售價 50%（**已實裝**）。

## 4. data/skills.json — 隨機必殺技
```jsonc
{
  "id": "azure_combo", "name": "裂空連斬",
  "type": "combo_split",          // combo_split（單擊拆段、不追加攻擊）| damage_multiplier | crit_boost | guard | heal_multiplier | heal_on_hit | negate_counter | miracle | re_act | steal | seal | aura | passive
  "trigger": "on_attack",         // on_attack | on_defend | on_heal | on_action | always
  "activation": { "formula": "skl" },   // 發動率公式，見下方
  "value": 1.3,                   // 效果參數（總傷倍率/倍率/減傷率…；2026-12-26新定案見 SKILLS_42【需擴充引擎】1）
  "weaponCondition": {            // 技能武器條件（可省略＝無條件，被動/光環/地形類省略）
    "weaponTypes": ["sword"],     // 裝備武器 type 須在此清單內才判定；不符合不擲發動率、不佔每擊名額
    "weaponTags": [],             // 武器 tags 須全含（如澪月影・一閃 weaponTypes:["lance"] + weaponTags:["naginata"]）
    "requireEquipped": true
  },
  "params": {                     // 副效果參數（可省略，省略取 SKILLS_42 副效果參數表預設值）
    "totalMultiplier": 1.3, "segmentRatios": [0.3, 0.3, 0.4]
    // 其餘：splashRatio/splashRadius/splashShape、sealTurns/sealScope、knockbackTiles/knockbackDirection/knockbackCollisionDamage、
    // freezeTurns/freezeBreakOnDamage、cleanseStatuses、reflectRatio、rangeBonus、defenseIgnoreRatio、
    // terrainTypes/terrainHitBonus/terrainAvoidBonus、healRadius/healSplashRatio、stealMode/stealGold、
    // auraRadius/auraHitBonus/auraTargets、reActRange/reActTargets/reActOncePerTurn、critBonus/critDamageMultiplier 等
  },
  "cutIn": true,                  // 是否播放 Cut-in 特寫
  "description": "發動時該擊拆為多段演出（總傷害拆分跳字，不追加攻擊）"
}
```
發動率公式（`activation.formula`）：
| formula | 發動率% |
|---|---|
| `skl` | 技巧 |
| `skl_half` | 技巧 ÷ 2 |
| `level` | 等級 |
| `lck` | 幸運 |
| `fixed` | `activation.rate` 固定值 |
可加 `activation.bonus` 固定加成。最終發動率＝夾 0–100 的 `floor((公式值＋bonus) × 1.0)`（正式版 ×1.0，`src/core/skills.ts`；`fixed` 亦同，100 仍為 100）。判定：擲 0–99 < 最終發動率即發動。
每擊最多發動一個攻擊技能（依 skillIds 順序判定，先中先發；`weaponCondition` 不符合者跳過且不佔名額）。副效果參數名與預設值以 SKILLS_42【需擴充引擎】6 副效果參數表為唯一權威，本檔不重複數值。

## 5. data/terrain.json — 地形（現行共 17 種）
```jsonc
{
  "id": "forest", "name": "森林",
  "moveCost": { "foot": 2, "mounted": 3, "flying": 1, "armored": 2, "stealth": 1 },  // 99 = 不可進入（含 ford/cliff/indoor/stairs/iron_gate）
  "avoidBonus": 20, "defBonus": 1, "resBonus": 0, // defBonus 僅套用於物防，魔防另讀 resBonus（預設 0；要塞與城門 resBonus +1），確保法師可制裁蹲要塞／城門重甲
  "healPercent": 0,               // 回合開始回復 %（要塞/村莊 20）
  "indoor": false,                // 可選：true 時騎兵（mounted）每格移動消耗至少 2（INDOOR_CAVALRY_MIN_COST）
  "tile": "assets/tiles/forest.png"
}
```

## 6. data/chapters/chapter01.json — 章節地圖
```jsonc
{
  "id": "chapter01", "title": "第一章 異鄉人的黎明（暫）",
  "map": {
    "width": 16, "height": 12,
    "terrain": ["ppppffffpppppppp", "..."],   // 每列字串，一字一格，對應 legend
    "legend": { "p": "plain", "f": "forest", "r": "river", "b": "bridge",
                "v": "village", "t": "fort", "m": "mountain", "g": "gate", "w": "wall" }
  },
  "playerDeploy": [ { "characterId": "kai", "x": 2, "y": 9 } ],
  "allyNpcs": [],                 // 可選：友軍／護送 NPC（如補給馬車、俘虜）
  "enemies": [
    { "characterId": "soldier", "x": 8, "y": 5, "ai": "aggressive", "inventory": ["iron_lance"] },
    { "characterId": "boss_garem", "x": 13, "y": 2, "ai": "guard", "isBoss": true }
  ],
  "victory": { "type": "defeat_boss" },       // defeat_boss（可搭 surviveTurns 雙條件）| rout | seize | survive_turns | escape | rescue_escape | destroy_core
  "defeat": { "type": "lord_falls", "charIds": ["souma", "mio"], "defendTile": { "x": 10, "y": 5 } }, // 現行支援 charIds 陣列與守點失敗 defendTile（Ch.04）
  "chests": [ { "x": 12, "y": 1, "itemId": "rusty_sword" } ],      // Wave 1 已實裝寶箱座標（另支援 minerCages / ironGates / stealthConfig / captiveConfig / allRescuedFlag / objectiveTiles / escapeTiles）
  "turnLimit": 18, "turnWarningStart": 15,    // 可選：超載／限時倒數回合與紅字警示起始回合（Ch.06）
  "indoor": false,                            // 可選：室內章節騎兵移動懲罰
  "isSkirmish": false, "skirmishBaseChapterId": "chapter01", "skirmishRecommendedLevel": 3, // 可選：限量邊境演習欄位（W3B-02）
  // 敵掉落已於 Wave 2（W2-04）實裝：dropTable: [{ itemId, chance }]（必掉 chance: 1，背包滿自動入倉庫）
  // Unit 擴充欄位（W3B-03 / Wave 4A）：isStructure、cannotCounter、immuneToCrit、immuneToStatus、selfBurnPercent、nonLethalLock、alertAi、captiveGroup、retreatHpPercent、statuses: [{id:'poison'|'freeze'|'seal', turns, sealScope?}]、promotionUnlocks
  "events": [
    { "trigger": "turn_start", "turn": 3, "action": "reinforcement",
      "units": [ { "characterId": "lise", "x": 1, "y": 10, "faction": "player" } ],
      "dialogueId": "ch01_reinforce" }
  ],
  "bgm": { "map": "assets/bgm/map01.ogg", "battle": "assets/bgm/battle01.ogg" }
}
```
AI 類型：`aggressive`（主動索敵）、`stationary`（進入射程才動）、`guard`（不移動、只反擊）、`healer`（移動治療，HP < 80% 優先治療並維持主力後方 2 格安全位，`W4-01` 已升級）、`objective_hunter`（Wave 1 已實裝）、`cavalry_hit_run`／`ally_npc_escort`／`third_party_hate`（Wave 2 `W2-06` 已實裝，規格見 `LEVEL_DESIGN_CH02_14.md` §一）；僅 `boss_phase` 雙階段完整狀態機留待 Wave 4B/5 擴充。一般兵／魔物 22 種模板數值、classId、掉落與素材路徑權威見 `ENEMY_UNITS_AND_MONSTERS.md` §6。

## 7. data/dialogues/chapter01.json — 對話腳本
```jsonc
{
  "id": "ch01_opening",
  "lines": [
    { "speaker": "kai", "expression": "normal", "bg": "plainFortress", "bgm": "prep", "text": "（佔位劇本）要塞就在前方。" },
    { "speaker": null, "sfx": "phaseHorn", "text": "旁白：黎明時分，異鄉人一行抵達邊境。" }
  ]
}
```
speaker 為 null 是旁白；expression 對應立繪差分；可選 `bg`（場景背景 key，延續至下一次切換）、`bgm`（氣氛配樂 key，支援 `BGM_TRACKS.md` §五～七 15 章擴充鍵並自動降級）、`sfx`（該行觸發一次演出音效 key，缺檔靜默略過）。

## 8. 戰鬥公式（core/combat.ts 實作，數值皆可由 JSON 參數調整）
```
攻速 AS      = 速度 − max(0, 武器重量 − 體格Con)
攻擊力       = 力量(或魔力) + 武器威力 + 相剋傷害修正(±1) + 支援攻補正   [特效武器威力×2]
傷害         = max(0, 攻擊力 − 對方防禦(或魔防) − 對方支援防補正 − 地形防禦[物理用 defBonus / 魔法用 resBonus 預設 0，要塞與城門 +1])
命中%        = 武器命中 + 技巧×2 + 幸運÷2 + 魅力÷2 + 相剋命中修正(±15；魔法三剋同±15/傷害±2) + 武器擊破星/支援命中
               − (對方攻速×2 + 幸運 + 魅力÷2 + 地形迴避 + 對方支援迴避) → 夾 0–100，2RN判定（#24-A）
必殺%        = 武器必殺 + 技巧÷2 + 魅力÷2 + 武器擊破星/支援必殺 − (對方幸運 + 魅力÷2) → 夾 0–100，具名必殺傷害×3（雜兵×2，單擲）
擊破星補正   = winPoints ≥ 5 → ★1(+5/+5)、≥ 15 → ★2(+10/+10)、≥ 30 → ★3(+15/+20)（命中/必殺，src/core/starsSupport.ts）
支援補正     = data/supports.json 固定劇情 3 格內生效，單人累計上限 atk/def +3、hit/avoid +20、crit +15
倍率軟上限   = 單擊同時觸發增傷技能(>1)與必殺時，倍率採 Math.min(3.5, Math.max(skillMult, critMult) + 0.5)（不累乘成×6）；crit_boost 類發動卻未暴擊時保底 ×1.25
追擊         = AS 差 ≥ 4 者追加一擊
順序         = 攻擊方 → 反擊(射程內) → 追擊；vantage（HP≤50% 受攻）先於敵方首擊反擊
技能         = 每擊判定一次，發動率見第 4 節（正式版已回歸 ×1.0）
治療         = 杖 healAmount + floor(魔力/2) + floor(魅力/4)；heal_multiplier 技能倍率乘後向上取整，每擊最多一個治療技能、倍率不疊加，實際回復 = min(治療量, 目標 maxHp − 目前 HP)，不超過 maxHp
經驗         = 命中 clamp(2..22, 14 + (敵等級−我等級)×2) / 未命中 1 / 擊殺 max(5, 45 + (敵等級−我等級)×4) + (Boss ? 60 : 0)（演習關高於建議等級+2 啟動自然衰減）/ 治療 15 / 歌唱再動 15
升級         = 經驗 ≥ 100，各能力依（角色＋職業微調成長率）擲骰 +1 並受階級放寬後 statCaps（T4 +2/+4HP、T5 +4/+8HP）夾限；Lv.5/12/22/32 自動晉階並套用保底加成，等級上限 Lv.40
敵軍跨等縮放 = 敵軍高於基礎等級生成時依角色最終成長率期望補強，不重複疊加職業 growthBonuses（W3B-02 修正）
```
戰前預測面板顯示：雙方 Lv、HP（目前→預估扣血後）、傷害×打擊次數、HIT%、CRT%（含技能發動率、致死紅警與鎖 1 提示）；
技能實際發動仍於戰鬥中擲骰。預估 HP 以「全命中、無必殺、無技能」計算。

## 9. 補充定案

- **騎兵再移動（canto）**：`movType: "mounted"` 職業行動後可用剩餘移動力再移動；
  剩餘移動力 = `mov` − 已走路徑成本（core `pathCost`），再移動範圍以
  `movementRange(data, chapter, units, unit, remaining)` 計算；若地形或章節標記 `indoor: true`，每格移動消耗至少 `2`。
- **Boss 佔格 1×1**：`isBoss` 僅影響勝敗判定與經驗獎勵，佔格與一般單位同為單格。
- **Debug 工具**：core 支援 `resolveCombat(..., { forceSkill: true })`（攻擊技能必發動）
  與 `forceLevelUp(unit, rng)`（直接升級），供開發版 Debug UI 使用。
- **部署**：本機優先，`vite.config.ts` `base: './'`；正式線上部署採 Cloudflare Pages（GitHub Actions `verify`＋Cloudflare Pages 雙綠合併守則）。

## 第二階段與正式版資料格式補充
- `data/shops.json`：`[{chapterId, armory: [weaponId], itemShop: [itemId], stockLimits?: { revive_potion: 1 }}]`，武器定價在 `weapons.json` 的 `price` 欄位；Ch.01–14 上架節奏見 `docs/WEAPONS_SPEC.md` §6 表四（專武／敵方具名不上架；`revive_potion` 限經典模式每章限購 1 瓶）。初始金錢 `STARTING_GOLD = 3000`（`campaign.ts`）。
- 章節新增欄位：`deploySlots: [{x,y}]`（綠色出擊格）、`maxDeploy`、`clearGold`、`dialogues: {opening, boss, ending}`（對話 id）；敵人部署可加 `gold`（擊敗掉落）、`level`（高於基礎時依成長率期望補強）。
- 對話檔 `data/dialogues/*.json`：`{id, lines: [{speaker, side, expression, bg?, bgm?, sfx?, text}]}`，speaker 為 characterId 或 null（旁白），`bg`/`bgm`/`sfx` 皆為可選過場切換與氣氛音效欄位（詳見 `docs/BGM_TRACKS.md` §五～七）。
- 道具實例（程式內/存檔）：`{itemId, uses, forgeLevel?}`（`forgeLevel` 為 0–3 鍛冶強化等級，Wave 2 `W2-02` 實裝），同一武器多把各自耐久；武器欄上限 4（`weapons[]`）＋道具欄上限 4（`items[]`），以 `equippedWeaponIndex` 指定裝備中武器。
- 存檔格式：`{version, savedAt, mode: "casual"|"classic", campaign: {chapterId, gold, flags: Record<string,boolean>, pairSorties?: Record<string,number>, pairSortiesRecordedChapters?: string[], bonusExp?: number, skirmishClears?: Record<string,number>, craftedUniqueRecipes?: string[], shopPurchased?: Record<string,Record<string,number>>, deadUnits: string[], party: [{charId, level, exp, stats, maxHp, wlv, winPoints, traits, weapons, items, equippedWeaponIndex}], convoy, recruited}}`；
  （經典模式戰死成員記於 `deadUnits`，其裝備自動轉移至 `convoy`；使用 `revive_potion` 後自 `deadUnits` 移除並歸隊。）
  中斷存檔另含 `turn, phase, units[], eventsDone, bossDialogueDone, goldEarned`。
- **Flag 與配對出擊計數存檔規格（2026-12-27 定案 1A）**：
  - **`campaign.flags: Record<string, boolean>`**：專管所有主線、宿敵與多結局布林旗標；鍵名唯一權威見 `docs/STORY_FLAGS_AND_ROSTER_CHECK.md`，未登記鍵名不得寫入存檔。
  - **`campaign.pairSorties?: Record<string, number>`**：驅動 4 組配對後日談（見 `docs/GDD.md` §8.3），舊存檔缺省時視為 `{}`。鍵名強制為兩名角色 ID 轉小寫後依英文字母序以 `+` 串接（例：`"kai+mio"`）。每章過關結算時，針對該章實際出擊且存活之名單兩兩組合自動 `+1`（經典模式於該章陣亡者不計入；重玩／讀檔不重複累計，由 `pairSortiesRecordedChapters` 鎖定）。

## ultStyle 必殺風格（#25-A）
`data/characters.json` 每位角色 `ultStyle: {tier, cutin, quote, themeColor, accentColor, fxPreset, cutinOffsetY}`：
- `tier`: `generic`（雜魚，暴擊無 Cut-in，紅光150ms+頓幀100ms）｜`hero`（我方具名，專屬 Cut-in）｜`boss`（敵方具名，暗紅黑金 Cut-in+重裝必殺）
- `cutin`: 僅 hero/boss 為 true；`quote` 必殺台詞；`themeColor/accentColor` 代表/輔色；`fxPreset` 特效模板代號；`cutinOffsetY` Cut-in 橫條 Y 微調（%）。
- 渲染讀取：`ultStyleOf/shouldShowCutIn`（skillFx），禁止在 battleScene 散落 if/else 寫死角色參數。

## 存檔版本遷移契約（Save Schema Versioning & Migration）
- 存檔外層固定攜帶整數 `version`（現行 `SAVE_VERSION = 1`）；Ch.03 `flags`／`pairSorties`／`pairSortiesRecordedChapters`、Ch.04 `ItemInstance.forgeLevel`（0–3）與 W3B-02 `bonusExp`／`skirmishClears`／`craftedUniqueRecipes` 皆採可選擴充欄位設計，維持 `v1` 無痛相容；未來新增破壞性必填結構時再遞增 `version` 並補上版本遷移器。
- **向後相容鐵律**：`normalizeCampaign()` 與 `restoreSuspend()` 必須能無損讀取早期 `v1` 缺欄位存檔（及日後各歷史 `version` 遷移後存檔），缺欄位一律補齊預設值（`mode ?? 'casual'`、`deadUnits ?? []`、`flags ?? {}`、`pairSorties ?? {}`、`pairSortiesRecordedChapters ?? []`、`bonusExp ?? 0`、`skirmishClears ?? {}`、`craftedUniqueRecipes ?? []`、`shopPurchased ?? {}`、`forgeLevel ?? 0`），舊角色 ID（`kai`/`nia`/`sister_mio`/`boss_garem`）保留讀取映射不遺失進度。
- **壞檔保護**：`localStorage` 解析失敗（JSON 損毀或版本過高）時不得造成標題畫面白屏，必須捕捉異常、標示「損毀存檔」並允許覆寫或開新局。
