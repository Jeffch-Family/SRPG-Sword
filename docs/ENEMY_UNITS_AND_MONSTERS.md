# 《異界流放戰記》（SRPG-Sword）敵方普通兵（14 種）與魔物（8 種）外型與性別比例規格書

> **本檔地位**：全作泛用敵軍（非具名普通兵與魔物）的**唯一外型、性別分布、模板 ID、動畫規則與生圖提示詞權威規格書**。
> **核心設計原則**：
> 1. **主線 43 名具名角色鎖定不動**（穿越者 22：大陸民 21；敵方具名含 4 宿敵共 19 人＝15 男 4 女），不破壞既有劇本、點名簿與測試。
> 2. **零新增關卡難度膨脹**：將各章原本尚未定性別與外觀的既有雜兵與魔物空位，系統化升級為 **3 種女性普通兵＋2 種暗黑戰記風女性輪廓魔物**，顯著提升 Ch.04–Ch.14 戰場視覺多樣性與陣營辨識度。
> 3. **嚴守畫風鐵律（對齊 `docs/STYLE_LOCK.md`）**：日系經典重度戰記 2D 動畫厚塗，**嚴禁暴露賣肉手遊風、嚴禁「魔物娘萌化／粉紅魅魔」**；女性魔物走詭譎、饑荒與悲劇美感，直接呼應「百年收魂黑幕」。

---

> **實裝狀態（2026-12-26 單位總表定案）**：22 種 classId／基準值／成長／MV／trait／AI／武器／掉落／素材路徑已補齊於 §6，孤兒魔物編成位置與魔物從屬（被驅趕／召喚的野生凶獸與怨靈）已定案；仍待引擎項目（dark／魔物武器入庫、dropTable 等；healer AI 已實裝）見 §6.5，未實裝前不得宣稱可直接入章。性別比例為模板種類比（非戰場人數比）；敵方具名 15 男 4 女含教皇計入男性之假設（教皇性別未明文定案）。

## 一、全作敵軍性別與中性比例總覽

| 類別 | 男性 | 女性 | 中性（覆面全甲／無性別怪物） | 合計 | 比例摘要 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **敵方具名角色（含 4 宿敵）** | 15 人 | 4 人（奧蕾莉亞、冰室玲奈、鷹宮沙耶、塞蓮） | 0 | 19 人 | 79% 男：21% 女（純敵方專屬 15 人為 12 男：3 女） |
| **敵方一般兵（普通兵模板）** | **6 種** | **3 種** | **5 種（覆面全甲／蒙面）** | **14 種** | **43% 男：21% 女：36% 中性** |
| **魔王軍／焦土魔物** | **1 種（偏男巨獸）** | **2 種（女性輪廓暗黑魔物）** | **5 種（無性別野獸／骸骨／異形）** | **8 種** | **12.5% 偏男：25% 女：62.5% 無性別** |

---

## 二、敵方一般兵完整 14 種模板規格（男 6 ： 女 3 ： 中性 5）

> **共用規則**：所有普通兵皆為**無專屬必殺幀（0 幀）、無 Cut-in、無專屬技能**之共用職業模板（基礎 8 幀 `512×320`，詳見 `docs/BATTLE_ANIM_SPEC.md`）。

### 2.1 神聖帝國與邊境山賊（9 種：男 5、女 2、中性 2）

| 模板 ID | 中文名稱 | 性別分類 | 實裝狀態 | 主要登場章節 | 武器／移動類型 | 立繪與戰鬥精靈視覺規格 |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| `soldier` | 帝國槍兵 | 男性 | **已實裝** | Ch.01–13 | `lance`／步兵 | 銀灰鋼盔露臉胡渣男兵、紅底金徽罩袍、鋼槍＋紋章盾（無紅羽飾），對應 `imperial_spearman.webp` |
| `enemy_archer` | 帝國弓兵 | 男性 | **已實裝** | Ch.01–13 | `bow`／步兵 | 暗棕短髮男兵、圓頂鐵盔、暗紅破舊披肩、皮鱗甲與長弓箭袋，對應 `imperial_archer.webp` |
| `enemy_mage` | 帝國魔導兵 | 男性 | **已實裝** | Ch.01–13 | `fire`/`dark`/`ice`／步兵 | **銀灰短髮男性法師**、暗紅兜帽長袍、單側肩甲、紫晶法杖，對應 `imperial_mage.webp`（修正舊文「黑髮」筆誤） |
| `brigand` | 山賊斧兵 | 男性 | **已實裝** | Ch.01–03 | `axe`／步兵 | 粗獷棕髮頭巾男賊、單側舊鐵肩甲、破皮甲與雙刃手斧，對應 `bandit_axe.webp` |
| `imperial_cavalier` | 帝國／舊土輕騎兵 | 男性 | 待製作 | Ch.02/07/08/11/13 | `lance`/`sword`／騎兵 | 露臉青年騎兵、低飽和銀灰半甲配深紅（舊土版改藍銀）披風、側面戰馬剪影（地圖小人 1.28×） |
| **`imperial_cleric`** | **帝國女修女／聖堂司祭** | **女性** | **規劃定案** | **Ch.06/09/11/12/13** | `staff`（`healer` AI）／步兵 | **白紅神權修道長袍**（暗金滾邊）、低垂兜帽配半透明銀灰薄紗或俐落低盤髮、冷峻虔誠神情、聖紋回復杖；色調冷硬莊嚴，與我方蕾娜柔和藍白形成神權對比 |
| **`imperial_pegasus`** | **帝國女天馬騎士** | **女性** | **規劃定案** | **Ch.08/11**（桐生翼空騎隊） | `lance`（固定槍系，禁 halberd，見 §6.1）／飛行（飛馬） | **銀白金邊半身翼甲**、深藍戰裙與飛行長靴、俐落短髮或高馬尾（露臉辨識）、輕盾長槍＋白銀飛馬坐騎（懸空基準 `y=290`）；與我方男天馬馬庫斯形成對比 |
| `imperial_knight` | 帝國重甲守衛／神權護衛 | 中性（覆面） | **已實裝（Ch.03）** | Ch.06/09/11/13 | `lance`/`hammer`／重甲 | 全覆面鋼盔重鎧＋厚重塔盾，不露臉部與性別特徵，純重甲牆輪廓 |
| `imperial_paladin` | 帝國聖騎士 | 中性（覆面） | 待製作 | Ch.02/08/12 | `lance`/`sword`／騎兵 | 全覆白金騎士面甲重鎧＋長披風＋重甲戰馬，精銳威壓不露臉 |

### 2.2 魔王軍普通兵（5 種：男 1、女 1、中性 3）

| 模板 ID | 中文名稱 | 性別分類 | 實裝狀態 | 主要登場章節 | 武器／移動類型 | 立繪與戰鬥精靈視覺規格 |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| `demon_warrior` | 魔族戰士（步兵） | 男性 | **已實裝（Ch.04）** | Ch.04/05/08/09/10 | `axe`/`sword`／步兵 | 北方原生魔族男戰士：粗獷魁梧體格、額側彎角、暗紅／灰褐膚色、骨甲與粗鍛重刃 |
| **`demon_shaman`** | **魔族女暗咒師**（咒術師／暗黑魔導兵） | **女性** | **已實裝（Ch.04）** | **Ch.04/05/08/10** | `dark`／步兵 | **北方魔族原生女性**：修長冷峻體態、額側細長彎角、冷白／淺灰膚色、深暗紫配墨綠殘破祭司長袍、獸骨肩飾與暗焰咒典／骨杖；打破魔王軍除塞蓮外全為壯漢之單調感 |
| `demon_archer` | 魔王軍弓斥候 | 中性（蒙面） | **已實裝（Ch.04）** | Ch.04/05/08 | `bow`／步兵 | 深垂殘破兜帽＋暗灰蒙面圍巾＋骨木獵弓，完全遮蔽面容與性別 |
| `demon_dark_knight` | 魔王軍重裝魔騎士 | 中性（覆面） | **已實裝（Ch.04）** | Ch.04/10 | `halberd`/`lance`／重甲 | 漆黑覆面角盔全甲＋暗紫戰損披風（與瑪爾斯同系譜），不露臉 |
| `demon_wyvern_rider` | 魔王軍飛龍騎士 | 中性（覆面） | 待製作 | Ch.09/10 | `lance`/`axe`／飛行（飛龍） | 紫黑龍鱗全覆龍盔輕重甲＋暗黑雙足飛龍（懸空基準 `y=290`），不露臉 |

---

## 三、魔王軍與焦土魔物完整 8 種規格（無性別 5 ： 偏男 1 ： 女性輪廓 2）

> **世界觀定位（對齊 `docs/STORY_BIBLE.md` §七-3）**：魔物為焦土與魔域的野生凶獸、死靈與異形，與具智慧的北方「魔族」不同；部分怨靈系魔物（如哀嚎女靈）為百年收魂方尖碑殘留怨念凝結而成。

| 模板 ID | 中文名稱 | 歸屬系別 | 性別／輪廓分類 | 登場章節 | 對應兵器 ID（`WEAPONS_SPEC`） | 視覺與動畫規格（嚴禁可愛化／暴露賣肉） |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| `dire_wolf` | 焦土魔狼 | 魔獸系 | 無性別（野獸） | Ch.00/04/08 | `wolf_claw`（魔狼利爪，物理） | 枯瘦灰黑毛皮、外露骨刺與暗紅雙眼之四足凶狼 |
| `evil_eye` | 異形邪眼 | 異形邪眼系 | 無性別（異形） | Ch.05/08/10 | `evil_eye_ray`（邪眼射線，暗魔法） | 懸空浮游巨眼、暗紫筋膜與腐蝕觸手、幽紫射線（懸空 `y=290`） |
| `dark_wyvern` | 飛翼魔龍 | 飛翼魔龍系 | 無性別（魔獸） | Ch.04/05/08 | `dark_flame_breath`（暗炎吐息，暗魔法） | 無騎手之野生黑曜鱗魔龍、破損膜翼與紫黑龍炎（懸空 `y=290`） |
| `skeleton` | 骸骨兵 | 死靈系 | 無性別（骸骨） | Ch.04/10 | `bone_scimitar`（骸骨彎刀，劍） | 腐朽骨殖、鏽蝕殘甲、破布斗篷與幽火眼眶 |
| `jail_spider` | 監牢魔蛛 | 魔獸系 | 無性別（蟲獸） | Ch.06 | `spider_fang`（魔蛛毒牙，物理＋毒） | 暗紅甲殼多足巨蛛、滲毒顎牙，棲息於聖痕監牢地下管線 |
| `ogre_beast` | 魔獸巨人 | 魔獸巨人系 | 偏男性體格 | Ch.05/08 | `ogre_smash`（巨人重擊，見 §6.2） | 佝僂巨型粗糙獸皮與疤痕肌肉巨獸，單純蠻力壓迫 |
| **`harpy`** | **黑翼妖鳥（Harpy）** | **飛翼魔物（女性輪廓）** | **女性輪廓魔物** | **Ch.04/05/08**（飛行魔物主力之一） | `harpy_talon`（妖鳥裂爪，物理；過渡共用 `wolf_claw`） | **蒼白冷峻女性上半身輪廓＋殘破灰褐裹布（禁暴露泳裝／賣肉）＋巨大墨黑腐羽雙翼＋銳利禽爪雙足**；眼神冰冷帶饑荒狂氣，懸空振翅 `y=290` 俯衝撕裂 |
| **`banshee`** | **哀嚎女靈（Banshee）** | **死靈系（女性輪廓）** | **女性輪廓魔物** | **Ch.10**（魔域祭壇亡靈） | `undead_claw`（亡靈咒爪，暗魔法） | **百年收魂方尖碑吞噬的無名亡魂殘影**：半透明灰白枯瘦女性身形、破碎古王國長裙下襬化作黑煙消散、漂浮枯白長髮、空洞幽紫微光雙眼、雙手纏繞收魂怨焰（懸空 `y=290`） |

---

## 四、可複用英文生圖提示詞（對齊 `docs/ART_STYLE_GUIDE.md` §3 Master Prompt）

> 生成任何敵方女性普通兵或女性魔物時，須先接 `ART_STYLE_GUIDE.md` §3 的 **Master Prompt** 與 **Negative Prompt**，並額外加上 `no fanservice, no revealing outfit, modest battle-worn attire`。

### 4.1 帝國女修女／聖堂司祭（`imperial_cleric`）
```
solemn female imperial church cleric, white and dark crimson clerical robe with aged gold trim,
low hood with sheer silver veil, composed stern expression, ornate healing staff,
authentic medieval dark-fantasy nun armor-cloth, no fanservice, no revealing outfit
```

### 4.2 帝國女天馬騎士（`imperial_pegasus`）
```
disciplined female imperial pegasus knight riding an armored white pegasus,
desaturated silver-white half-plate armor with aged gold trim, dark navy battle skirt and riding boots,
short hair or high ponytail, steel lance and light crest shield, airborne battle-ready stance, no fanservice
```

### 4.3 魔族女暗咒師（`demon_shaman`）
```
cold slender female demon-kin dark shaman, small curved dark horns on forehead, pale ash skin,
tattered deep violet and dark moss ritual robes, bone shoulder ornaments, gnarled dark-magic staff and grimoire,
somber tragic war-chronicle expression, no fanservice, no cute monster-girl style
```

### 4.4 黑翼妖鳥（`harpy`）
```
dark-fantasy war-chronicle harpy monster, gaunt pale female upper silhouette wrapped in weathered tattered dark cloth,
massive decayed black-feathered wings and razor bird talons, fierce hollow cold gaze,
eerie realistic painterly monster illustration, no fanservice, no cute anime monster-girl, modest tattered shroud
```

### 4.5 哀嚎女靈（`banshee`）
```
tragic dark-fantasy banshee wraith monster, translucent pale spectral female silhouette emerging from violet mist,
shredded ancient medieval gown dissolving into dark smoke, floating bleached white hair,
hollow glowing violet eyes, cursed spectral claws wreathed in soul-harvest flames, eerie somber painterly horror, no fanservice
```

---

## 五、分批製圖排程（不影響 Ch.01–Ch.02 進度）

1. **Ch.01–Ch.02（現階段）**：維持已實裝 4 種雜兵（槍兵／弓兵／魔導兵／山賊）＋待補輕騎兵／聖騎士，**零額外阻擋**。
2. **Ch.04（第一批上線）**：同步實裝 **`demon_shaman`（魔族女暗咒師）** 與 **`harpy`（黑翼妖鳥）**，於《黎明堡之夜》首次呈現魔王軍女性兵與女性魔物。
3. **Ch.06（第二批上線）**：實裝 **`imperial_cleric`（帝國女修女／神官）**，配合聖痕監牢神權編制。
4. **Ch.08／Ch.11（第三批上線）**：實裝 **`imperial_pegasus`（帝國女天馬騎士）**，配合桐生 翼空騎士團。
5. **Ch.10（第四批上線）**：實裝 **`banshee`（哀嚎女靈）**，配合北方魔域祭壇收魂怨靈演出。

---

## 六、22 種單位實裝總表（2026-12-26 定案，Ch.02 起逐章入庫依據）

> **地位**：本節為 14 一般兵＋8 魔物的**可實裝數值權威**，取代上文「實裝缺口警告」中「缺總表」部分（警告其餘項見 §6.5）。
> **縮放規則**：表列「基準值」為模板 `baseStats`（含基準 Lv）；章節部署以 `level` 覆寫時，依 `growthRates` 期望值補強（現行引擎規則，見 `DATA_SCHEMA.md`），**不逐章手寫數值**。成長率為角色成長，實際再疊職業 `growthBonuses`（新 classId 入庫時比照同系職業，見 §6.4）。
> **掉落**：`gold` 為擊敗掉落金（章節部署欄位，現行支援）；道具掉落率為 `dropTable`【需擴充引擎】，未實裝前以章節指定掉落者（`dropItem` 固定掉落）代替，不得全員機率掉落洗經濟。
> **素材路徑與 6 級體型規範（對齊 `BATTLE_ANIM_SPEC.md` 與 `viewport.ts`）**：立繪 `public/assets/portraits/{id}.webp`（864×1152）、地圖小人 `public/assets/map/{id}.webp`（3.5 頭身像素戰棋風：四足魔狼／魔蛛 `68px`、步兵／無坐騎飛行 `81px`、飛翼魔龍 `92px`、魔獸巨人 `94px`、騎兵／天馬騎／飛龍騎／Boss `104px`）、戰鬥幀 `public/assets/sprites/{id}/t1/{frame}.webp`（512×320 基礎 8 幀；戰鬥可視高：四足 `0.82×`／步兵＆無坐騎魔物 `1.00×`／天馬騎 `1.30×`／魔獸巨人 `1.32×`／飛翼魔龍＆飛龍騎 `1.35–1.36×`／騎兵 `1.38×`；雜兵 0 必殺幀、無 Cut-in）。

### 6.1 一般兵 14 種

基準值格式：`Lv／HP・力・魔・技・速・運・防・魔防・魅・體`；成長格式同序（%）。

| 模板 ID | classId | MV／移動 | trait | 基準值 | 成長率 | AI | 武器（依章節換代） | 掉落 |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| `soldier` 帝國槍兵 | `soldier`（現行） | 5／foot | — | 2／22・7・0・5・5・2・5・1・2・7 | 70・40・5・35・35・20・35・15・15・10 | aggressive／guard | iron_lance→steel_lance→silver_lance；精銳加 javelin | gold 60–120 |
| `enemy_archer` 帝國弓兵 | `archer`（現行） | 5／foot | — | 3／20・7・0・8・7・3・4・2・2・5 | 65・45・5・55・50・25・25・20・15・5 | stationary | iron_bow→steel_bow→silver_bow；哨塔 long_bow | gold 60–120 |
| `enemy_mage` 帝國魔導兵 | `mage`（現行） | 5／foot | — | 3／19・1・8・6・7・2・3・6・3・4 | 60・5・55・40・45・20・20・40・20・5 | stationary | fire_tome→thunder_tome→thunder_bolt；Ch.06+ 可配 ice_tome【需擴充引擎：ice】 | gold 80–150；10% vulnerary |
| `brigand` 山賊斧兵 | `fighter`（現行） | 5／foot | — | 2／26・9・0・4・6・1・4・0・1・9 | 85・55・5・30・40・15・30・10・10・15 | aggressive | iron_axe＋hand_axe | gold 80–160 |
| `imperial_cavalier` 輕騎兵 | `cavalier`（現行） | 7／mounted | mounted | 4／24・8・0・6・8・3・6・2・3・8 | 75・45・5・40・45・25・35・20・20・10 | cavalry_hit_run【需擴充引擎】，未實裝前 aggressive | iron_lance＋javelin→steel_lance | gold 120–220 |
| `imperial_cleric` 女修女 | `cleric`（現行） | 5／foot | — | 6／20・2・9・6・8・6・4・9・6・4 | 60・5・55・40・45・45・25・55・30・5 | healer【已實裝，見 §6.3】 | heal_staff→physic_staff；不配攻擊武器（被近身只逃／吃藥） | gold 150–250；固定掉落者掉 heal_staff |
| `imperial_pegasus` 女天馬騎士 | `pegasus_knight`【新】 | 7／flying | flying | 8／22・8・2・9・11・5・5・7・4・6 | 65・40・15・55・60・35・30・40・25・5 | cavalry_hit_run【需擴充引擎】 | **固定槍系**：steel_lance＋javelin→silver_lance；**禁用 halberd**（戟保留桐生翼等具名精銳） | gold 180–300 |
| `imperial_knight` 重甲守衛 | `knight`（現行） | 4／armored | armored | 6／28・10・0・5・3・2・12・3・2・12 | 85・50・5・30・20・15・55・20・15・15 | guard | steel_lance；Ch.09+ 可配 iron_hammer【需擴充引擎：hammer】 | gold 150–280 |
| `imperial_paladin` 聖騎士 | `paladin`【新】 | 7／mounted | mounted | 10／30・12・3・9・8・4・11・6・5・11 | 80・50・15・45・40・25・50・35・30・10 | cavalry_hit_run／guard（守門型） | silver_lance＋javelin；與輕騎差異：MV 同 7 但防／魔防／HP 明顯更高、登場章更晚、AI 偏守陣不深追 | gold 300–500；固定掉落者掉 silver_lance |
| `demon_warrior` 魔族戰士 | `demon_fighter`【新】 | 5／foot | demon | 8／30・12・0・6・7・2・7・2・2・10 | 90・60・5・35・40・15・40・15・10・15 | aggressive | steel_axe（規劃）／iron_axe＋hand_axe；Ch.09+ silver 系 | gold 150–280 |
| `demon_shaman` 女暗咒師 | `dark_shaman`【新】 | 5／foot | demon | 8／21・2・11・8・8・3・4・9・4・4 | 60・5・65・50・45・25・25・50・25・5 | stationary | dark_tome【需擴充引擎：dark 入庫】→上位暗書；未入庫前過渡用 thunder_tome 佔位並標 TODO，禁正式章節用佔位 | gold 180–320；10% mana_potion（規劃） |
| `demon_archer` 魔王軍弓斥候 | `archer`（現行） | 5／foot | demon | 8／22・9・0・10・9・3・5・3・2・5 | 65・50・5・60・55・20・30・25・10・5 | stationary | steel_bow→silver_bow；登場擴至 Ch.05／08 魔王軍斥候編成（原僅 Ch.04，使用率過低） | gold 120–220 |
| `demon_dark_knight` 重裝魔騎士 | `dark_knight`【新】 | 4／armored | armored、demon | 12／34・14・2・7・4・2・14・5・3・13 | 90・55・10・35・25・15・60・25・15・15 | guard | iron_halberd【需擴充引擎：halberd】＋javelin；未實裝前 steel_lance 佔位 | gold 300–500 |
| `demon_wyvern_rider` 飛龍騎士 | `wyvern_rider`【新】 | 7／flying | flying、mounted、demon | 12／28・13・0・8・9・3・9・3・3・9 | 80・55・5・45・45・20・45・20・15・10 | cavalry_hit_run【需擴充引擎】 | steel_lance＋hand_axe→silver_lance | gold 280–450 |

### 6.2 魔物 8 種

魔物共用規則：武器耐久 99 不可奪取／不可掉落武器本體；`cha` 固定低值（不受魅力公式加成放大）；無技能、無 Cut-in；掉落以素材金為主。**從屬定案**：魔物非魔族士兵，屬「被驅趕／被召喚的野生凶獸與怨靈」——AI 只攻我方與第三方敵對單位，不治療、不吃藥、不撤退；祭壇／監牢型以 guard 守點。

| 模板 ID | classId | MV／移動 | trait | 基準值 | 成長率 | AI | 武器 | 掉落／編成位置 |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| `dire_wolf` 焦土魔狼 | `monster_beast`【新】 | 6／foot | beast | 4／24・10・0・7・11・1・4・1・0・8 | 80・55・0・45・60・10・30・10・0・10 | aggressive（群體索敵最近者） | wolf_claw（現行） | gold 60–120；Ch.04 黎明堡外圍夜襲、Ch.08 平原焦土獸群（原 Ch.00 僅劇情演出不入戰） |
| `evil_eye` 異形邪眼 | `monster_flying`【新】 | 5／flying | flying、demon | 10／22・2・12・9・7・2・5・10・0・3 | 60・5・65・55・40・15・30・55・0・0 | stationary | evil_eye_ray（現行，射程 1–2 暗魔法） | gold 200–350；Ch.05 峽谷浮游哨、Ch.08／10 魔域外圍 |
| `dark_wyvern` 飛翼魔龍 | `monster_dragon`【新】 | 7／flying | flying、dragon、beast | 10／32・13・6・7・8・2・9・5・0・12 | 85・55・30・40・40・10・45・30・0・15 | aggressive | dark_flame_breath（現行，1–2） | gold 300–500；Ch.04／08／10（**修正原表 Ch.05 多報**：Ch.05 三方戰不放野生魔龍，避免仇恨邏輯混亂） |
| `skeleton` 骸骨兵 | `monster_undead`【新】 | 5／foot | undead | 8／24・10・0・6・5・0・6・2・0・6 | 70・50・0・35・30・0・40・15・0・5 | aggressive | bone_scimitar（現行，劍系） | gold 80–150；Ch.04 黎明堡地下墓室增援、Ch.10 祭壇亡靈前衛 |
| `jail_spider` 監牢魔蛛 | `monster_beast`【新】 | 6／foot（牆面／管線地形減耗【需擴充引擎】，未實裝前 foot） | beast | 12／26・11・0・9・10・1・6・3・0・7 | 75・50・0・55・55・10・35・20・0・10 | stationary（伏擊：目標進 3 格內啟動） | spider_fang【需擴充引擎：入庫＋毒異常】，未實裝前 wolf_claw 佔位標 TODO | gold 150–250；Ch.06 監牢地下管線固定 2 隻守寶箱 |
| `ogre_beast` 魔獸巨人 | `monster_giant`【新】 | 4／foot | beast | 10／42・16・0・4・3・0・10・2・0・16 | 100・65・0・25・15・0・50・10・0・20 | aggressive（遲緩：每回合只朝最近目標移動，不繞路） | **`ogre_smash` 巨人重擊【新武器，見 WEAPONS_SPEC】**：monster、高威低命、1 格；**禁用 wolf_claw 共用** | gold 350–600；Ch.05 峽谷堵口 1 隻、Ch.08 收割隊驅趕巨獸 1 隻 |
| `harpy` 黑翼妖鳥 | `monster_flying`【新】 | 7／flying | flying、beast | 8／23・11・0・10・13・2・4・5・0・5 | 65・50・0・60・70・15・25・35・0・5 | cavalry_hit_run【需擴充引擎】，未實裝前 aggressive | harpy_talon【需擴充引擎：入庫】，過渡 wolf_claw | gold 180–300；Ch.04／05／08 飛行魔物主力 |
| `banshee` 哀嚎女靈 | `monster_undead`【新】 | 6／flying（漂浮，無視地形） | undead、flying | 14／24・2・14・10・9・3・3・12・0・2 | 55・0・70・55・50・20・15・60・0・0 | stationary（守祭壇，射程內才攻） | undead_claw【需擴充引擎：入庫】，1–2 暗魔法 | gold 300–500；Ch.10 魔域祭壇 2 隻守導魂柱 |

### 6.3 healer AI 實裝規格（`imperial_cleric` 前置，Ch.06 前必須完成）

`healer` 已於 2026-12-26 實裝（stage98 測試）；實裝規格如下：

1. **選目標**：友軍（同 faction，含 Boss）HP < 75% 者中，優先序 Boss／具名 ＞ HP 比例最低 ＞ 距離最近；自身 HP < 40% 且持傷藥時先自療（每場最多 1 次，比照具名 Boss 吃藥規則）。
2. **移動**：移動至杖射程內可治療格；多格可選時取「距我方最近單位最遠＋地形迴避最高」格，避免送頭；physic_staff（1–5）優先保持 3–5 格距離。
3. **無傷員時**：跟隨最近具名／精銳友軍保持 2 格距離，不進我方移動＋射程覆蓋區（無法完全避開時取覆蓋最少格），不主動攻擊。
4. **禁則**：不治療魔物（§6.2 從屬定案）；不跨越我方單位；治療後不 Canto。
5. **測試要求**：新增單元測試覆蓋「移動治療傷兵」「優先 Boss」「無傷員跟隨不送頭」「不治魔物」四情境後，女修女方可進正式章節編成。

### 6.4 新 classId 入庫清單（實裝時同步 `data/classes.json`＋`DATA_SCHEMA.md`）

`pegasus_knight`（flying，MV7，lance）、`paladin`（mounted，MV7，lance/sword）、`demon_fighter`（foot，MV5，axe/sword）、`dark_shaman`（foot，MV5，dark）、`dark_knight`（armored，MV4，halberd/lance）、`wyvern_rider`（flying，MV7，lance/axe）、`monster_beast`／`monster_stealth`（Ch.04 `dire_wolf` 潛行實裝，總監 2A 定案）／`monster_flying`／`monster_dragon`／`monster_undead`／`monster_giant`（monster 武器專用，usableWeapons:["monster"]，skeleton 例外 sword）。職業成長加成比照同系現行職業（騎兵系比照 cavalier、飛行比照 archer 速技向、重甲比照 knight、魔物系 growthBonuses 全 0——魔物強度全由模板成長＋章節等級控制，避免雙重疊加）；statCaps 比照同系，魔物 HP 上限 giant 70、dragon 65、其餘 55。

### 6.5 仍待引擎／裁決（本節未解，勿假裝已實裝）

- **Wave 2 已實裝（✅）**：`healer`／`cavalry_hit_run` AI、`dropTable` 掉落、毒異常狀態（含 `wolf_claw_poison`）、`harpy_talon`、`iron_hammer` 與 Ch.03–Ch.04 9 種模板（`imperial_knight`／`demon_warrior`／`demon_shaman`／`demon_archer`／`demon_dark_knight`／`dire_wolf`／`dark_wyvern`／`skeleton`／`harpy`）。
- **仍待 Wave 3 擴充**：武器入庫與相剋／特效程式支援（`dark_tome` 系、`undead_claw`、`spider_fang`、`ogre_smash`、`ice`／`hammer`／`halberd` 完整相剋與特效）；其餘 Ch.05+ 模板（`evil_eye`／`ogre_beast`／`imperial_cleric`／`imperial_pegasus`／`banshee` 等）隨登場章節批次製作。
- 具名女性職能補位已定案：艾琳娜 T3 重甲女槍將、莉莉絲 T3 騎乘醫官（同步 CHARACTERS_43／CLASSES_27／APPEARANCE_EVOLUTION_42／SKILLS_42／CHARACTER_STATS_43）。
- 本節數值為首版定案，Ch.04 首批實裝（demon_shaman／harpy）後須以實機期望傷害回測微調，調整須回寫本節，不得只改 data。
