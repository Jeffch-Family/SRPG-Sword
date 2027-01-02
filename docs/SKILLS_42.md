# 《異界流放戰記》42 具名技能總表（SKILLS_42）

> **最高規格定案（2026-12-26，取代前版「零額外幀」）**：42 具名（C01–C27 可操作／可說得＋C29–C43 敵方專屬；C28 佐倉 栞為據點 NPC 非戰鬥，不入表）**每人獨立 8 幀＋必殺幀分級（S 級 4–5／A 級 2–3／雜魚 0，見 BATTLE_ANIM_SPEC 必殺幀分級定案）**，T1／T3／T5 進化分批製作（Ch02 先行：白石 蓮 C04、賽拉斯 C17、黑羽 司 C14）。
> 權威對照：名單／外型 `docs/CHARACTERS_43.md`、職業階級 `docs/CLASSES_27.md`、台詞 `docs/BATTLE_QUOTES_27.md`、武器／法術外觀 `docs/WEAPON_STYLE.md`、幀規格 `docs/BATTLE_ANIM_SPEC.md`、資料欄位 `docs/DATA_SCHEMA.md` §4＋ultStyle 節、現行數值 `data/skills.json`／`data/characters.json`。
> 舊 `SKILLS_27` 不存在（已查無此檔），本表即唯一技能總表，不另立分表。

## 鐵律

1. **雜兵禁專屬**：soldier／brigand／enemy_archer／enemy_mage 等泛用敵軍 `ultStyle.tier=generic`，暴擊僅紅光 150ms＋頓幀 100ms，**無 Cut-in、無專屬技能、無獨立幀**（共用職業模板幀）；僅可配附錄通用被動。
2. **42 具名每人獨立幀**：`idle／run1／run2／windup／strike／recovery／hurt／dodge` 8 幀（騎乘加 `strike_low`）＋必殺幀分級：S 級（蒼真／澪／4 宿敵／神無月 弦／教皇）`ult_windup／ult_strike1／ult_strike2／ult_finish（+ult_pose）` 4–5 幀、A 級其餘具名 2–3 幀、雜魚 0 幀，512×320 透明、朝右、腳底 y=320、6–6.5 頭身（STYLE_LOCK）。禁止以他角幀換色冒充、禁止 Canvas 手繪人形。
3. **T1／T3／T5 進化**：T1（Lv.1）初始形態、T3（Lv.12）轉職形態、T5（Lv.32）最終形態各一套幀（服裝／武器／特效規模進化，見各列「進化重點」）；T2／T4 沿用前階幀＋武器外觀升級。晚加入者以入隊階級形態入場；敵方形態依 BATTLE_ANIM_SPEC／APPEARANCE_EVOLUTION_42／ROSTER_ID_MASTER 定案：僅 C35 神無月 弦、C43 教皇塞拉菲姆具初登場＋覺醒 2 形態，其餘 13 名敵方專屬僅 1 套初登場標準形態（表二B「進化重點」之再戰／最終描述為演出強化參考，不另製形態幀）。S 級 8 人必殺幀須補至 4–5 幀姿勢描述，表一B／二B 現行 2–3 幀為待補齊狀態。
4. **分批製作**：Ch02 首批白石 蓮／賽拉斯／黑羽 司（敵方形態）先行，其後依加入／登場章節順序；現行 6 人（蒼真／澪／楓／巴頓／蕾娜／莉瑟＋葛雷姆）已有 8 幀，補必殺幀與 T3／T5 形態。
5. **數值欄位對齊 DATA_SCHEMA §4**：`id／name／type／trigger／activation.formula(+bonus/rate)／value／weaponCondition／params／cutIn／description`（`weaponCondition` 技能武器條件、`params` 副效果參數，定義見【需擴充引擎】2／6 與 DATA_SCHEMA §4）；發動率公式 `skl／skl_half／level／lck／fixed`，**正式版實作回歸 ×1.0（移除舊試玩 ×1.5 通膨，見 `src/core/skills.ts`）**。現行 6 人 ID 保留；**數學平衡定案**：蒼真裂空連斬總傷 **×1.6** 三段拆分、莉瑟炎紋倍率 **×2.0**／發動 `skl`、楓鷹眼 `crit+30`（未必殺保底 ×1.25）、澪月影・一閃 `damage_multiplier`／`skl`／×2 取代 `vantage`、葛雷姆鋼鐵重壓 `damage_multiplier`／`skl`／×2。
6. **Cut-in 分級**：hero／boss 必殺播 Cut-in（台詞見各列；現行 6 人以 `characters.json ultStyle.quote` 為準，BATTLE_QUOTES_27 長版台詞為備選，同步與否待總監裁決）；敵方 15 人台詞 10–16 字。
7. **Canvas 特效**：離屏幾何／柔邊粒子（`src/render/classFx.ts`），正常混合＋深描邊，禁 add 洗白、禁遮臉、禁通用菱形光彈冒充實體武器（WEAPON_STYLE）。
8. **音效**：一律現有 `sfx` 鍵（魔王魂實檔，禁 Web Audio 合成替代）；新鍵需求列入文末【需擴充引擎】。

## 表一A：27 人技能數值（C01–C27）

| 編號 | 角色 | 技能ID | 技能名 | type | trigger | 發動公式 | value | 效果 | 武器條件 weaponCondition | Cut-in台詞 |
|---|---|---|---|---|---|---|---|---|---|---|
| C01 | 神城 蒼真 | `azure_combo` | 裂空連斬 | combo_split | on_attack | skl | 1.6 | 連續3段斬擊，**總傷×1.6** 後依 30/30/40 拆分跳字（不追加攻擊、耐久-1） | `sword` | 「裂空・連斬！」 |
| C02 | 月見里 澪 | `mio_moon_flash` | 月影・一閃 | damage_multiplier | on_attack | skl | 2 | 薙刀傷害×2，**取代 `vantage` 先制反擊**（澪不再配 vantage，vantage 僅留通用被動表供高速雜兵）【2026-12-26新定案，需擴充引擎入庫】 | `lance（薙刀 tag:naginata）` | 「月影・一閃！」 |
| C03 | 早乙女 楓 | `deadeye` | 鷹眼狙擊 | crit_boost | on_attack | skl_half+10 | 30 | **必殺率+30**（必殺傷害×3；發動卻未暴擊時保底傷害 **×1.25**） | `bow` | 「鷹眼・貫穿！」 |
| C04 | 白石 蓮 | `ren_holy_light` | 聖光撫傷 | heal_multiplier | on_heal | skl+5 | 1.6 | 治療量×1.6並解除異常狀態【淨化需擴充引擎】 | `staff` | 「聖光啊，撫平所有傷痛！」 |
| C05 | 結城 陸 | `riku_iron_wall` | 鐵壁反震 | guard | on_defend | level+10 | 0.5 | 受擊傷害減半並反震攻擊者【反傷需擴充引擎】 | `axe／lance` | 「鐵壁不倒，給我滾回去！」 |
| C06 | 朝比奈 鈴 | `suzu_storm` | 嵐風撕裂 | damage_multiplier | on_attack | skl_half | 2 | 風魔法傷害×2 | `wind／thunder` | 「嵐風咆哮，撕碎他們！」 |
| C07 | 橘 隼人 | `hayato_gale_lance` | 疾風騎槍 | damage_multiplier | on_attack | skl | 1.8 | 騎槍傷害×1.8 | `lance` | 「疾風騎槍，一線突破！」 |
| C08 | 水瀨 琴音 | `kotone_dawn_song` | 黎明之歌 | re_act【需擴充引擎】 | on_action | fixed 100 | 1 | 歌唱使相鄰已行動隊友再行動（預設 `cutIn: false` 避免每回合強播特寫，首用或高階歌譜可選開啟） | `song` | 「黎明之歌，再起吧！」 |
| C09 | 篠原 健太 | `kenta_longshot`（+`longshot_range` 被動） | 三百步狙擊 | crit_boost | on_attack | skl_half+5 | 30 | 主動必殺率+30；搭配常駐被動 `longshot_range`（`trigger: always`）裝備弓時射程+1（選目標前即生效，解決 `on_attack` 無法回溯加射程悖論） | `bow` | 「三百步外，必中無疑！」 |
| C10 | 藤堂 綾香 | `ayaka_hellfire` | 焚天業火 | damage_multiplier | on_attack | skl_half | 2.2 | 火魔法傷害×2.2並濺射相鄰格【範圍需擴充引擎】 | `fire` | 「焚天業火，燒盡虛偽！」 |
| C11 | 高橋 誠司 | `seiji_mountain_axe` | 霸斧開山 | damage_multiplier | on_attack | skl | 2 | 斧傷害×2 | `axe` | 「霸斧開山，誰敢擋我！」 |
| C12 | 神崎 凜 | `rin_shadow_sew` | 影縫一閃 | crit_boost | on_attack | skl | 35 | 必殺率+35並無視部分防禦【破防需擴充引擎】 | `sword` | 「影縫一閃，無聲無息。」 |
| C13 | 霧島 朔 | `saku_abyss_drain` | 深淵吞噬 | heal_on_hit | on_attack | skl | 0.5 | 暗魔法傷害並回復造成傷害50% | `dark` | 「深淵啊，吞噬這偽光！」 |
| C14 | 黑羽 司 | `tsukasa_dawn_lance` | 黎明聖騎貫穿 | damage_multiplier | on_attack | skl | 2 | 騎乘衝鋒傷害×2（雙支援 `sword／lance`：Ch.02/08/12 敵方聖劍與說得後入隊光槍皆可觸發） | `sword／lance` | 「黎明聖騎，貫穿黑暗！」 |
| C15 | 巴頓 | `barton_charge（+aegis_guard）` | 破陣衝鋒 | damage_multiplier | on_attack | skl | 2 | 騎槍衝鋒傷害×2；被動盾之守護減傷【現行】 | `lance` | 「騎士突擊・破陣！」 |
| C16 | 蕾娜 | `mio_holy（+miracle）` | 聖光奇蹟 | heal_multiplier／damage_multiplier | on_heal／on_attack | skl+5 | 1.8（治）／1.6（光） | 持杖治療量×1.8；持光魔法（含專武☆聖光修女杖）攻擊時傷害×1.6；被動祈禱（miracle）致命留HP1，每場戰鬥一次 | `staff／light` | 「聖輝降臨，驅散邪惡！」（現行短版：聖光啊，降下審判！） |
| C17 | 賽拉斯 | `silas_forest_arrow`（+`terrain_affinity` 被動） | 林間無聲箭 | crit_boost | on_attack | skl_half+10 | 35 | 主動必殺率+35；森林地形命中／迴避+10 由獨立常駐被動 `terrain_affinity`（`trigger: always`）提供，不與 `on_attack` 混寫 | `bow` | 「林間一箭，無聲奪命。」 |
| C18 | 艾琳娜 | `elena_old_lance` | 舊土長槍 | damage_multiplier | on_attack | skl | 1.8 | 槍傷害×1.8，對騎兵追加特效（`params.effectiveAgainst: ["mounted"]`） | `lance` | 「舊土長槍，絕不退讓！」 |
| C19 | 加雷斯 | `gareth_heavy_charge` | 重騎碾陣 | damage_multiplier | on_attack | skl | 2 | 重騎衝鋒傷害×2並擊退【擊退需擴充引擎】 | `lance／axe` | 「重騎衝鋒，碾碎敵陣！」 |
| C20 | 莉莉絲 | `lilith_herb_light` | 草藥之光 | heal_multiplier | on_heal | skl+10 | 1.5 | 範圍回復×1.5【範圍治療需擴充引擎】 | `staff` | 「草藥之光，喚回生機！」 |
| C21 | 馬庫斯 | `marcus_silver_dive` | 銀翼俯衝 | damage_multiplier | on_attack | skl | 2 | 飛馬俯衝槍傷害×2 | `lance` | 「銀翼俯衝，槍破長空！」 |
| C22 | 諾亞 | `noah_alley_flash` | 暗巷一閃 | steal【需擴充引擎】 | on_attack | skl | 1 | 盜取金錢/道具並造成傷害 | `sword` | 「暗巷一閃，錢袋到手！」 |
| C23 | 莉瑟 | `flame_burst` | 炎紋爆裂 | damage_multiplier | on_attack | skl | 2 | 火魔法傷害**×2.0**（平衡定案，避免與主角期望增傷差 5.6 倍） | `fire` | 「炎紋啊，爆裂吧！」 |
| C24 | 羅蘭 | `roland_dragon_strike` | 龍翼重擊 | damage_multiplier | on_attack | skl | 2.2 | 飛龍重斧傷害×2.2 | `axe` | 「龍翼重擊，山崩地裂！」 |
| C25 | 凱恩 | `kane_iaido` | 一刀兩斷 | crit_boost | on_attack | skl | 40 | 必殺率+40 | `sword` | 「一刀兩斷，劍聖無雙！」 |
| C26 | 瓦爾哈特 | `valhart_general_slash`（+`morale_aura` 光環） | 大將軍斬 | damage_multiplier | on_attack | skl | 2.2 | 主動巨劍傷害×2.2；周圍 2 格友軍命中+10 由獨立常駐光環 `morale_aura`（`trigger: always`）提供 | `sword` | 「舊土大將軍，斬盡來敵！」 |
| C27 | 奧蕾莉亞 | `aurelia_dawn_light` | 黎明聖光 | damage_multiplier | on_attack | skl_half | 2.2 | 光魔法傷害×2.2（天降審判光矛） | `light` | 「黎明聖光，照破偽神！」 |

## 表一B：27 人演出規格（姿勢／Canvas／Hex／頓幀／音效／進化）

| 編號 | 角色 | 獨立動作姿勢描述（8幀＋S級4–5／A級2–3必殺幀） | Canvas規格 | Hex主/輔 | 頓幀ms | 音效 | T1→T3→T5進化重點 |
|---|---|---|---|---|---|---|---|
| C01 | 神城 蒼真 | 學蘭單護肩低重心劍道構；run前傾疾走、windup高舉過頭、strike斜劈；必殺幀3：逆斜/順斜/騰空垂直裂空各一姿 | 蒼藍銀白雙弧月牙+十字橫弧、2層殘影、地面氣環；crescentSlash×3 | `#54c8ff/#ffffff` | 40/45/95 | swordGlint+whoosh+heavySlash | T1破學蘭木劍感→T3異鄉劍長輕鎧+星鋼刀紋→T5創國劍王白金披風+破曉之劍晨曦金紋，弧光逐階放大 |
| C02 | 月見里 澪 | 高馬尾薙刀部道服（白道服深藍袴）薙刀構；run碎步、windup旋身蓄力、strike斜斬；必殺幀3：月下收刀/殘影突進/巨型斜斬定格 | 壓暗0.55+月暈440px+櫻花瓣18+3殘影+2.6x巨型新月斜斬-0.5rad（#25-A2） | `#9fd0ff/#ffffff` | 140 | charge+whoosh+heavySlash | T1薙刀部道服+破損校服外套（現行Ch.01立繪過渡版待重繪）→T3戰地巫女紅白束袖首次登場→T5蒼穹聖女白藍神官裙+月紋薙刀，月暈逐階擴大 |
| C03 | 早乙女 楓 | 破學生服紅圍巾弓道構；run輕盈跳步、windup拉滿弓弦側身、strike放箭後仰；必殺幀2：鷹眼瞄準特寫姿/貫穿放箭 | 簡潔箭矢×1.18高速平射微弧（必殺弧0直線）+翠綠尾流+箭尖星芒（WEAPON_STYLE §3） | `#3fe08a/#eafff2` | 90 | bowDraw+bowString+arrowRelease+arrowPierce | T1破學生服單肩甲→T3狙擊手輕皮甲+短弓→T5蒼穹神射手銀綠翼紋弓，尾流逐階加長 |
| C04 | 白石 蓮 | 奶茶金微捲、寬大白袍下露校服褲；run小跑抱杖、windup雙手舉杖祈禱、strike杖尖聖芒；必殺幀2：跪禱/聖光柱下雙手張開 | 暖金柔暗幕+羽毛螺旋+聖光柱+淨化白金光粒（治癒色，禁戰爭噪音） | `#ffd76a/#fff6d8` | 0（治療無頓幀） | harpArp+heal+windChime | T1見習司祭寬袍+鎖痕→T3祭司白金法衣→T5淨光大聖司聖冠+大聖杖，光柱逐階加寬【Ch02首批】 |
| C05 | 結城 陸 | 橄欖球體型扛厚重方盾；run沉重踏步、windup盾面壓低、strike盾擊前頂；必殺幀2：盾牆架勢/反震衝撞 | 藍金盾弧光罩+衝擊波環+碎石火花 | `#54c8ff/#ffd76a` | 100 | guard+clash+impact | T1礦坑方盾撕袖校服→T3鐵衛士重鎧大盾→T5鋼鐵霸鎧全身板甲+塔盾背負，盾光逐階擴大 |
| C06 | 朝比奈 鈴 | 雙馬尾過長斗篷下露校服；run斗篷翻飛、windup雙手旋杖、strike前指釋放；必殺幀2：風眼旋身/雙手推嵐 | 青綠氣旋彈+螺旋風尾+風刃切割（風元素色） | `#4fe8c0/#eafff8` | 90 | magicCast+elementHit | T1自製風靈木杖→T3疾風賢者青綠法袍→T5蒼穹大賢者風紋大斗篷，氣旋逐階加大 |
| C07 | 橘 隼人 | 橘銅髮輕騎翻領披風；run馬匹疾馳披風揚、windup壓槍、strike_low俯刺；必殺幀2：人馬合一壓低/一線貫穿 | 速度線+馬蹄煙塵+槍尖風壓錐（同巴頓跑道規格） | `#ffb03c/#ffffff` | 80 | horse+hoofbeat+lance | T1輕騎半身鎧露校服下襬→T3騎士銀鎧→T5蒼穹疾風騎將金紋重騎，披風逐階加長 |
| C08 | 水瀨 琴音 | 酒紅長髮合唱長裙音叉杖；run提裙小跑、windup閉目舉杖、strike歌唱張臂；必殺幀2：高音仰首/光羽環繞 | 金色音符光粒+同心聲波環+羽毛（Canvas音符幾何，禁手繪人形） | `#ffd76a/#ffc8dd` | 0 | harpArp+windChime+holy | T1改裝合唱裙→T3聖歌巫女白金禮裙→T5蒼穹聖歌姬翼飾頭冠，聲波環逐階擴大 |
| C09 | 篠原 健太 | 頭帶和弓改良長弓定點構；run低姿移動、windup半跪拉弓、strike放箭；必殺幀2：屏息瞄準/長弓滿月 | 高速平射微弧箭（普攻弧高 14–18px，必殺弧0直線，對齊 `WEAPON_STYLE.md` §3）+細光拖尾+落點星芒 | `#c8a86a/#ffffff` | 90 | bowDraw+arrowRelease+arrowPierce | T1捲袖校服護臂→T3狙擊手迷彩斗篷→T5遠雷神射將和弓改良長弓加長，尾流逐階加長 |
| C10 | 藤堂 綾香 | 暗酒紅鮑伯黑紅法袍露百褶裙；run袍角翻飛、windup舉書詠唱、strike揮杖引爆；必殺幀2：業火纏身/雙手壓爆 | 火流星+2.1x炎柱+焦煙+咒文捲軸Rune Halo | `#ff6a1f/#ffe9a8` | 110 | chant+magicCast+elementHit | T1烈焰術士黑紅袍→T3炎魔導士火焰紋鎧→T5焚天大賢者業火大斗篷，炎柱逐階加粗 |
| C11 | 高橋 誠司 | 漂淺金背頭無袖皮鎧雙手戰斧；run大步衝鋒、windup斧高舉過頭、strike劈砍落地；必殺幀2：躍起舉斧/開山劈地 | 斧弧金光+地面裂紋衝擊波+碎石 | `#ffb03c/#ff5a3c` | 120 | whoosh+heavySlash+impact | T1撕袖校服敞穿→T3狂戰士半身重鎧→T5霸斧王獸紋重鎧，斧面逐階加大 |
| C12 | 神崎 凜 | 銀灰挑染遮眼短髮雙短刃；run低伏疾行、windup反握蓄勢、strike交錯斬；必殺幀3：消失殘影/影縫刺擊/背後現身 | 暗紫殘影+影線縫合光痕+無聲閃爍 | `#8a5cff/#d8c8ff` | 100 | whoosh+swordGlint+crit | T1貼身黑衣罩破校服→T3密探夜行鎧→T5影縫夜行者影紋斗篷，殘影逐階加深 |
| C13 | 霧島 朔 | 銀灰遮眼長瀏海繃帶雙臂暗紫斗篷；run佝僂飄移、windup繃帶散開舉手、strike暗焰釋放；必殺幀2：深淵張口姿/吞噬收束 | 幽紫暗焰球+暗影尾+虛空收縮暗霧（暗元素色） | `#8a5cff/#d8c8ff` | 110 | magicCast+elementHit+chant | T1破斗篷露破損學蘭→T3暗黑賢者暗紋法袍→T5終焉大賢者深淵大斗篷，暗霧逐階擴大 |
| C14 | 黑羽 司 | 黑髮銀挑染白金聖鎧露破損學蘭下襬、頸魔紋發光；run聖騎疾馳、windup舉聖劍、strike騎乘揮斬（敵方聖劍版；入隊聖槍版strike_low俯刺）；必殺幀3：魔紋爆發/聖劍蓄勢/貫穿定格 | 白金聖劍光刃+速度線+馬蹄煙塵+魔紋銀光粒子 | `#ffffff/#ffd76a` | 100 | horse+hoofbeat+lance+holy | T1輕騎校服下襬明顯→T3聖騎士白金全鎧→T5黎明聖騎王翼盔黎明聖槍，魔紋光逐階轉金【Ch02首批・敵方形態先行】 |
| C15 | 巴頓 | 鐵灰長髮絡腮鬍銀鎧騎乘；run馬匹奔騰、windup四蹄壓低、strike_low俯刺；必殺幀2：貼右緣起跑/破陣貫穿（#25-A2同屏跑道） | 金紅速度線錐+馬蹄煙塵+衝擊波環 | `#ffb03c/#ff5a3c` | 90 | horse+hoofbeat+lance+impact | T1見習騎士→T3退役騎士銀鎧（現行）→T5曉之鐵騎統領金紋重鎧，衝鋒尾流逐階加長 |
| C16 | 蕾娜 | 金長髮藍白修女袍；run提袍小跑、windup高舉法杖祈禱／詠唱、strike聖芒或審判光矛釋放（支援治癒與光魔法雙施法幀，禁近戰揮擊）；必殺幀2：祈禱仰首/聖光柱張臂 | 暖金暗幕+雙層聖陣+天降光柱+螺旋光羽（光攻時切換白金審判光矛） | `#ffd76a/#fff6d8` | 0（治）／100（光） | harpArp+holy+heal | T1見習修女→T3祭司白金法衣→T5聖光修女長聖冠，光柱逐階加寬 |
| C17 | 賽拉斯 | 苔綠不對稱短髮遮右眼深綠斗篷反曲弓；run林間低姿、windup半跪拉弓、strike無聲放箭；必殺幀2：兜帽瞄準/箭出無聲 | 高速平射微弧箭（必殺弧0直線）+落葉粒子+細拖尾（森林氛圍連動） | `#5a8a4a/#eafff2` | 80 | bowDraw+arrowRelease | T1邊境獵人破斗篷→T3狙擊手林紋輕鎧→T5林影神射手鷹羽斗篷，落葉量逐階增加【Ch02首批】 |
| C18 | 艾琳娜 | 麥穗金長麻花辮藍銀長槍；run持槍疾走、windup收槍蓄勢、strike突刺；必殺幀2：舊土旗影姿/長槍貫穿 | 藍銀槍光+旗幟光紋+突刺風壓 | `#54c8ff/#c8d4e2` | 90 | lance+whoosh+impact | T1舊土長槍手殘破肩甲→T3重甲女槍將藍銀全覆重甲塔盾→T5藍銀霸鎧槍將，槍纓逐階加長 |
| C19 | 加雷斯 | 鋼藍灰後梳短鬚藍銀重鎧騎乘；run重馬踏地、windup壓槍、strike_low碾壓俯刺；必殺幀2：重騎蓄勢/碾陣衝撞 | 塵浪+地面震波+速度線（重型版） | `#8aa8c8/#ffffff` | 110 | horse+hoofbeat+impact | T1見習騎士→T3重騎士藍銀重鎧→T5舊土重騎元帥塔盾重騎，塵浪逐階擴大 |
| C20 | 莉莉絲 | 草綠微捲髮藥袋布袍提燈杖；run抱燈小跑、windup舉燈祈禱、strike燈光擴散；必殺幀2：提燈仰首/草藥光環 | 草綠暖光環+藥草光粒+提燈光暈 | `#7dff9a/#fff2c8` | 0 | windChime+heal+harpArp | T1邊境草藥醫布袍→T3騎乘醫官騎藥馬綠白醫官服→T5生命藥聖司草藥聖冠，光環逐階擴大 |
| C21 | 馬庫斯 | 沙棕亂髮銀白羽甲飛馬；run展翼滑翔、windup拉升蓄勢、strike俯衝刺擊；必殺幀2：高空盤旋/俯衝貫穿 | 銀白羽翼光痕+俯衝速度線+雲氣 | `#e8f2ff/#54c8ff` | 90 | whoosh+lance+windChime | T1馭風見習→T3銀翼騎士羽甲→T5銀翼天騎將銀翼全鎧，翼展逐階加大 |
| C22 | 諾亞 | 暗銀灰亂髮蒙面圍巾開鎖腰帶；run貼牆疾行、windup反握短刃、strike掠奪斬；必殺幀2：暗巷消失/錢袋到手揚手 | 灰銀殘影+金幣光粒飛散 | `#aab4c2/#ffd76a` | 70 | whoosh+coin+swordGlint | T1舊土潛行者圍巾→T3密探夜行裝→T5暗影俠盜影紋斗篷，殘影逐階加深 |
| C23 | 莉瑟 | 白皙膚色紫紅長髮酒紅魔導袍火焰杖；run袍角翻飛、windup舉杖詠唱、strike揮杖引爆；必殺幀2：炎紋浮現/雙層法陣爆裂 | 雙層炎陣+螺旋炎柱+咒文捲軸（火元素色） | `#ff6a1f/#ffe9a8` | 110 | chant+magicCast+elementHit | T1見習法師→T3炎紋賢者酒紅金邊袍→T5炎紋大賢者炎紋大斗篷，炎柱逐階加粗 |
| C24 | 羅蘭 | 炭黑低馬尾暗鱗護甲雙足飛龍；run飛龍展翼、windup拉升舉斧、strike俯衝劈砍；必殺幀2：龍翼遮天/重擊落地 | 暗鱗翼影+斧弧+地面衝擊波碎石 | `#5a6a8a/#ffb03c` | 120 | whoosh+heavySlash+impact | T1馭風見習→T3飛龍騎士龍鱗鎧→T5黑鱗龍騎將黑金龍鎧，龍翼逐階加大 |
| C25 | 凱恩 | 灰白浪人長髮深色長外套無鞘大劍；run沉穩踏步、windup收刀蓄勢、strike居合斬；必殺幀2：靜止蓄勢/一閃收刀 | 單道銳利銀白斬線+瞬間閃光（極簡） | `#e8f2ff/#8aa8c8` | 130 | swordGlint+heavySlash+crit | T1見習劍士→T3決鬥士浪人外套→T5劍聖白髮劍紋羽織，斬線逐階加長 |
| C26 | 瓦爾哈特 | 獅鬃長髮暗紅戰損披風雙手巨劍；run披風揚起大步、windup巨劍高舉、strike橫掃；必殺幀2：將軍怒吼姿/橫掃千軍 | 暗紅巨劍弧+士氣金光環+塵浪 | `#b03a3a/#ffd76a` | 120 | heavySlash+impact+fanfare | T1見習劍士→T3決鬥士暗紅披風重鎧→T5舊土劍王金紋王鎧，劍弧逐階加大 |
| C27 | 奧蕾莉亞 | 白金波浪長髮荊棘金冠白金禮服水晶杖；run禮服飄移、windup舉杖詠唱、strike光矛降下；必殺幀2：聖女祈禱/黎明光柱 | 天降審判光矛×3+白金光柱+稜鏡碎片（光元素色） | `#ffe9a8/#ffffff` | 110 | chant+magicCast+holy | T1見習修女→T3祭司白金禮服→T5黎明大聖女翼飾聖冠，光矛逐階增加 |

## 表二A：15 敵技能數值（C29–C43，每人 1 招）

| 編號 | 角色 | 技能ID | 技能名 | type | trigger | 發動公式 | value | 效果 | 武器條件 weaponCondition | Cut-in台詞 |
|---|---|---|---|---|---|---|---|---|---|---|
| C29 | 一條 誠 | `ichijo_silver_flash` | 銀劍一閃 | crit_boost | on_attack | skl | 40 | 必殺率+40 | `sword` | 「優等生的劍，不容敗北！」 |
| C30 | 鬼塚 剛 | `onizuka_crush` | 狂槌碎骨 | damage_multiplier | on_attack | skl | 2.2 | 狼牙槌傷害×2.2 | `hammer` | 「弱者就給我跪下求饒吧！」 |
| C31 | 冰室 玲奈 | `himuro_freeze` | 冰結絕對零度 | damage_multiplier | on_attack | skl_half | 2 | 冰魔法傷害×2並凍結【異常需擴充引擎】 | `ice` | 「凍結吧，連同我的眼淚。」 |
| C32 | 桐生 翼 | `kiryu_sky_lance` | 蒼穹戟墜 | damage_multiplier | on_attack | skl | 2 | 空騎戰戟俯衝傷害×2 | `halberd` | 「為了黑羽大人，墜落吧！」 |
| C33 | 鷹宮 沙耶 | `takamiya_soul_whip` | 鎖魂審判 | seal【需擴充引擎】 | on_attack | skl | 1 | 鎖魂鞭封印技能並造成傷害 | `whip` | 「異端啊，在鞭下懺悔吧！」 |
| C34 | 真田 炎 | `sanada_ash_burst` | 焦土爆炎 | damage_multiplier | on_attack | skl_half | 2.4 | 爆炎傷害×2.4並濺射【範圍需擴充引擎】 | `fire` | 「燒吧，把帝都燒成灰燼！」 |
| C35 | 神無月 弦 | `kannazuki_dark_blade` | 暗黑劍技・終焉一閃 | combo_split | on_attack | skl | **1.5** | 暗黑巨劍3段連斬，**總傷害×1.5** 後依 30/30/40 拆分（修復原×1.0 零增傷缺陷） | `sword` | 「百年的恨，斬斷這偽神！」 |
| C36 | 葛雷姆 | `garem_crush`（+`aegis_guard`被動） | 鋼鐵重壓 | damage_multiplier | on_attack | skl | 2 | **鋼槍**衝壓傷害**×2**（對齊 `data/characters.json` 與 `WEAPONS_SPEC` 持槍定案）；被動盾之守護受擊減傷保留，必殺演出暗紅霸氣環+踏步突刺震波 | **`lance`** | 「鋼鐵守將在此，一步不退！」 |
| C37 | 維克托 | `viktor_iron_whip` | 鐵鞭壓榨 | heal_on_hit | on_attack | skl | 0.3 | 鐵鞭傷害並回復造成傷害30% | `whip` | 「礦坑的奴隸，不許抬頭！」 |
| C38 | 瑪爾斯 | `mars_siege_lance` | 破城戟擊 | damage_multiplier | on_attack | skl | 2.2 | 破城戟傷害×2.2並擊退【擊退需擴充引擎】 | `halberd` | 「為朔大人，碾碎一切阻礙！」 |
| C39 | 巴爾托 | `balto_beast_axe` | 獸王巨斧 | damage_multiplier | on_attack | skl | 2.4 | 巨斧傷害×2.4 | `axe` | 「人類的血，祭我族亡魂！」 |
| C40 | 多米尼克 | `dominic_soul_cross` | 鎖魂十字 | seal【需擴充引擎】 | on_attack | skl_half | 1 | 鎖魂魔典（暗魔法）造成傷害、封印目標技能與魔法 2 回合，並將造成傷害 30% 轉為自身 HP 回復（取代不存在的 MP 吸魔，並與輔助回復杖分離） | **`dark`** | 「靈魂啊，獻給偉大神明！」 |
| C41 | 蓋烏斯 | `gaius_imperial_lance` | 帝國重槍 | damage_multiplier | on_attack | skl | 2 | 重戰槍傷害×2 | `lance` | 「帝國的盾，由我一人扛！」 |
| C42 | 塞蓮 | `seren_dark_dragon` | 暗龍俯衝 | damage_multiplier | on_attack | skl | 2.2 | 暗黑飛龍魔槍俯衝傷害×2.2 | `lance` | 「暗黑之翼，撕裂黎明吧！」 |
| C43 | 教皇塞拉菲姆 | `seraphim_false_judgment` | 偽神審判 | damage_multiplier | on_attack | skl_half | 2.5 | 偽神光魔法傷害×2.5，範圍審判光柱【範圍需擴充引擎】 | `light` | 「吾即神明，跪下受審判！」 |

## 表二B：15 敵演出規格

| 編號 | 角色 | 獨立動作姿勢描述（8幀＋S級4–5／A級2–3必殺幀） | Canvas規格 | Hex主/輔 | 頓幀ms | 音效 | T1→T3→T5進化重點 |
|---|---|---|---|---|---|---|---|
| C29 | 一條 誠 | 銀藍中分白校官服露破損學蘭細長銀劍；run菁英疾走、windup收劍蓄勢、strike一閃；必殺幀2：眼鏡反光姿/銀劍貫穿 | 銀白單斬線+冷光閃爍 | `#c8d8f0/#ffffff` | 110 | swordGlint+heavySlash | 初登場校官服→再戰帝國劍聖鎧→最終戰破損校服+銀劍斷紋，斬線逐階加長 |
| C30 | 鬼塚 剛 | 染紅寸頭撕袖校服尖刺肩甲狼牙槌；run蠻力衝鋒、windup槌高舉、strike砸地；必殺幀2：咆哮舉槌/碎骨砸擊 | 紅黑衝擊波+碎石+塵浪 | `#d81f2a/#5a5048` | 120 | heavySlash+impact+critBoom | 初登場撕袖校服→再戰尖刺重鎧→最終狂戰魔紋鎧，衝擊波逐階擴大 |
| C31 | 冰室 玲奈 | 冰銀黑長直深藍鑲金法袍露百褶裙寒冰權杖；run袍角飄移、windup舉杖詠唱、strike冰晶釋放；必殺幀2：淚光詠唱/絕對零度張臂 | 冰晶簇生+霜霧+冰藍法陣【冰元素需擴充引擎】 | `#9fd8ff/#ffffff` | 110 | chant+magicCast+elementHit | 初登場帝國法袍→再戰冰結魔導將鎧→最終冰晶禮服，冰簇逐階加大 |
| C32 | 桐生 翼 | 亞麻金短髮金邊翼甲露破損學蘭長柄戰戟飛馬；run展翼、windup拉升、strike俯衝；必殺幀2：盤旋鎖定/戟墜貫穿 | 金邊翼光痕+俯衝速度線 | `#ffd76a/#ffffff` | 90 | whoosh+lance | 初登場翼甲露校服→再戰空騎隊長鎧→最終破翼戰損鎧，翼光逐階加長 |
| C33 | 鷹宮 沙耶 | 暗紫及肩直髮側邊小辮、學生圓框眼鏡、黑金審判外袍罩破損校服百褶裙（同班少女、去成人化）、鎖魂鞭（whip 1–2格）；run袍角翻飛、windup揚鞭成弧、strike弧線抽擊纏繞（禁劍氣）；必殺幀2：推眼鏡審判姿/鎖魂鞭陣 | 紫金鎖鏈光紋+封印法陣 | `#8a5cff/#d8a83c` | 100 | whoosh+magicCast+guard | 初登場審判外袍罩破損校服（少女身形）→再戰神權審判官裝束（仍露校服領結）→最終鎖魂審判裝束，鎖鏈逐階增加 |
| C34 | 真田 炎 | 焦紅刺髮焦黑校服火鎖鏈燒傷雙手；run佝僂疾行、windup鎖鏈纏臂蓄炎、strike雙手爆炎；必殺幀2：自燃蓄勢/焦土爆發 | 焦紅爆炎柱+火鎖鏈光痕+焦煙 | `#ff5a1f/#2e2a30` | 120 | chant+magicCast+elementHit | 初登場焦黑校服→再戰魔王軍爆炎鎧→最終全身焦紋魔化，炎柱逐階加粗 |
| C35 | 神無月 弦 | 雪白及腰長髮裂開百年制服雙手暗黑巨劍；run飄移無聲、windup巨劍拖地蓄勢、strike暗黑橫斬；必殺幀3：暗黑劍氣凝聚/終焉一閃/收劍背影 | 漆黑劍氣巨弧+紫黑殘影+空間裂紋光痕（暗黑劍技專屬） | `#1a0a2e/#8a5cff` | 140 | swordGlint+heavySlash+critBoom | 初登場百年殘破制服→再戰魔化黑鎧→最終初代魔王全形態黑翼，劍氣逐階巨大化 |
| C36 | 葛雷姆 | 鋼盔覆面全身鋼鎧**鋼槍**盾；run重踏、windup舉槍蓄勢、strike踏步突刺；必殺幀2：霸氣環爆發/重裝槍壓 | 暗紅壓暗0.55+赤紅霸氣環+暗紅震波碎石（BOSS_ULT_FX） | `#d81f2a/#d8a83c` | 150 | charge+lance+impact | Ch01鋼鐵守將（單形態定案，與 `APPEARANCE_EVOLUTION_42` 一致） |
| C37 | 維克托 | 禿頂濃眉重鐵護胸帶刺鐵鞭（whip 1–2格）；run沉重踏步、windup揚鞭成弧、strike弧線抽擊（禁劍氣）；必殺幀2：獰笑揚鞭/壓榨鞭陣 | 鐵鞭光痕+火花+暗紅光粒回吸 | `#8a6a42/#d81f2a` | 90 | whoosh+impact+hit | 初登場礦坑督軍護胸→再戰重鐵全鎧→最終礦坑暴君形態，鞭痕逐階加長 |
| C38 | 瑪爾斯 | 漆黑角盔重鎧巨型破城戟；run鐵塔踏步、windup舉戟、strike破城重擊；必殺幀2：角盔怒目姿/破城一擊 | 暗鐵戟光+地面裂紋震波+塵浪 | `#3a3f4a/#8a5cff` | 130 | heavySlash+impact+critBoom | 初登場重裝魔騎士→再戰魔紋重鎧→最終深淵守護形態，震波逐階擴大 |
| C39 | 巴爾托 | 赤紅長鬃雙角骨甲肩盾雙手巨斧；run獸性衝鋒、windup斧高舉咆哮、strike劈砍；必殺幀2：仰天咆哮/獸王劈地 | 赤紅斧弧+骨甲火花+衝擊波 | `#d81f2a/#e8dcc8` | 130 | heavySlash+impact+critBoom | 初登場骨甲狂戰將→再戰魔族重鎧→最終獸王全形態，斧弧逐階加大 |
| C40 | 多米尼克 | 雪白長髮紅金主教帽深紅法衣、手持鎖魂魔典（暗書）＋腰佩輔助杖；run佝僂飄移、windup舉書詠唱、strike十字暗光印；必殺幀2：狂熱祈禱/鎖魂十字陣 | 深紅十字光印+鎖鏈光紋+靈魂光粒回吸 | `#b03a3a/#ffd76a` | 110 | chant+magicCast+holy | 單形態定案（Ch.06/13 紅衣典獄長／主教） |
| C41 | 蓋烏斯 | 銀白平頭刀疤漆黑金紋大元帥鎧重戰槍；run沉穩踏步、windup收槍、strike重槍突刺；必殺幀2：元帥架槍/帝國一槍 | 黑金槍光+軍旗光紋+突刺風壓 | `#2a2f3a/#d8a83c` | 110 | lance+impact+fanfare | 初登場大元帥鎧→再戰決戰重鎧→最終帝國之盾形態，槍光逐階加長 |
| C42 | 塞蓮 | 暗青綠長髮紫黑龍鱗輕甲魔槍暗黑飛龍；run飛龍展翼、windup拉升、strike俯衝刺擊；必殺幀2：暗翼遮月/俯衝貫穿 | 紫黑翼影+魔槍光痕+暗霧尾流 | `#4a2a6a/#8a5cff` | 110 | whoosh+lance+magicCast | 初登場暗黑飛龍將→再戰龍鱗全鎧→最終暗龍全形態，翼展逐階加大 |
| C43 | 教皇塞拉菲姆 | 金白拖地長髮浮空白金翼禮袍星界靈魂核心；run浮空飄移、windup張臂詠唱、strike審判光柱降下；必殺幀3：偽神降臨姿/靈魂核心爆發/審判光柱全屏 | 刺眼白金審判光柱群+靈魂鎖鏈+星界核心光環（偽神審判專屬，閃光峰值防過曝） | `#ffffff/#ffd76a` | 150 | chant+holy+critBoom+fanfare | 初登場偽神教皇浮空姿→再戰靈魂核心外露→最終偽神全形態光翼全開，光柱逐階增加 |

## 附錄：通用被動（8 種，雜兵僅可配此表，禁專屬化）

| ID | 名稱 | type | trigger | 公式 | value | 效果 | 適用 |
|---|---|---|---|---|---|---|---|
| `aegis_guard` | 盾之守護 | guard | on_defend | level+5 | 0.5 | 受擊傷害減半【現行】 | 巴頓／葛雷姆／重甲雜兵 |
| `miracle` | 祈禱 | guard | on_defend | lck | 0 | 致命傷害以 HP1 存活（每場戰鬥一次）【現行】 | 蕾娜／修女系 |
| `life_drain` | 吸血劍 | heal_on_hit | on_attack | skl | 0.5 | 回復造成傷害 50%【現行】 | 暗系／魔劍雜兵 |
| `vantage` | 先制反擊 | negate_counter | on_defend | fixed 100（條件 HP≤50%） | 1 | **修訂定案**：自身 HP ≤ 50% 受攻擊時（且在反擊射程內），**先於敵方第一擊發動反擊**（修復原「先於追擊」與標準順序重疊之無效缺陷）【需擴充引擎】 | 高速雜兵／精銳劍客（澪已改配 `mio_moon_flash`） |
| `longshot_range` | 遠程狙擊 | passive【需擴充引擎】 | always | fixed 100 | 1 | 裝備弓類武器時最大射程 +1（選目標階段即生效） | 篠原 健太 C09 專用被動 |
| `canto` | 再移動 | passive【職業】 | on_action | fixed 100 | 1 | 騎乘行動後以剩餘移動力再移動【現行】 | 騎兵職業 |
| `guardian_charm` | 護身符 | item_passive | on_defend | fixed 100 | 1 | 致命傷留 HP1 並碎裂消耗【現行道具】 | 全員道具欄 |
| `terrain_affinity` | 地形適應 | passive【需擴充引擎】 | always | fixed 100 | 10 | 指定地形命中／迴避 +10 | 賽拉斯／獵人雜兵 |
| `morale_aura` | 士氣光環 | aura【需擴充引擎】 | always | fixed 100 | 10 | 周圍 2 格友軍命中 +10 | 瓦爾哈特／隊長雜兵 |

## 【需擴充引擎】清單（2026-12-26 補齊定案）

> 本節為引擎擴充的完整規格：每項寫明資料欄位、參數名與預設值，實作時照表入庫、不得自創同義欄位。欄位定義同步 `docs/DATA_SCHEMA.md` §3／§4；武器外觀／軌跡同步 `docs/WEAPON_STYLE.md`；職業路線同步 `docs/CLASSES_27.md`。

### 1. 技能數值新定案入庫（取代前版現行值）

| 角色 | 技能ID | type | 發動公式 | value | 入庫要點 |
| :--- | :--- | :--- | :--- | :---: | :--- |
| 神城 蒼真 C01 | `azure_combo` | combo_split | skl | **1.6** | 總傷×1.6 後三段拆分：`params.segmentRatios=[0.3,0.3,0.4]`、`params.totalMultiplier=1.6`（=value）；單一事件、耐久-1、不追加攻擊 |
| 莉瑟 C23 | `flame_burst` | damage_multiplier | **skl** | **2.0** | 僅 fire 武器觸發（weaponCondition），與澪／巴頓齊平 |
| 早乙女 楓 C03 | `deadeye` | crit_boost | skl_half+10 | **30** | crit+30、必殺傷害×3、未必殺保底傷害 ×1.25 |
| 月見里 澪 C02 | `mio_moon_flash`（新增） | damage_multiplier | skl | **2** | **取代 `vantage`**：澪 `skillIds` 移除 vantage、加入 mio_moon_flash，綁既有月影・一閃演出（`skillMioMoon`）；vantage 保留於通用被動表供高速雜兵 |
| 葛雷姆 C36 | `garem_crush`（新增） | damage_multiplier | skl | **2** | 鋼鐵重壓為主技能；`aegis_guard` 保留為被動（每擊攻擊技能與被動分開判定，不互斥） |

### 2. 技能武器條件 `weaponCondition`

- 欄位：`weaponCondition: { weaponTypes: string[], weaponTags?: string[], requireEquipped: true }`，寫入 `data/skills.json` 每條技能；各技能條件見表一A／表二A「武器條件」欄。
- 語意：攻擊／治療判定當下，裝備中武器的 `type` 須在 `weaponTypes` 內（有 `weaponTags` 時武器 `tags` 亦須全含，如澪薙刀 `type:lance`＋`tags:[naginata]`，普通長槍不得觸發月影・一閃）；不符合時**不擲發動率、不消耗、不播 Cut-in**，且不佔「每擊最多一個攻擊技能」的名額（續判下一技能）。
- 被動／光環／地形類（aegis_guard、miracle、terrain_affinity、morale_aura、canto）`weaponCondition` 省略＝無條件；`guard` 類主技能（陸鐵壁反震）仍受武器條件限制。
- 驗證：loader 檢查 `weaponTypes` 皆為合法武器種（§4 清單）、`weaponTags` 引用的 tag 至少有一把武器持有；AI 評估技能價值時須先過武器條件。

### 3. 21 人職業路線入庫（`promotionRoute`）

現行已入庫 6 人（蒼真／澪／楓／巴頓／蕾娜／莉瑟）不重複；以下 **21 人**路線須寫入 `data/characters.json`（名單／階級名／可用武器／MV 以 CLASSES_27 總表為準，T5 為去同質化後個性化稱號）：

白石 蓮 C04、結城 陸 C05、朝比奈 鈴 C06、橘 隼人 C07、水瀨 琴音 C08、篠原 健太 C09、藤堂 綾香 C10、高橋 誠司 C11、神崎 凜 C12、霧島 朔 C13、黑羽 司 C14、賽拉斯 C17、艾琳娜 C18、加雷斯 C19、莉莉絲 C20、馬庫斯 C21、諾亞 C22、羅蘭 C24、凱恩 C25、瓦爾哈特 C26、奧蕾莉亞 C27。

- 欄位：`promotionRoute: [{ tier:1..5, levelReq:1/5/12/22/32, className, usableWeapons:[type...], mov, movType }]`（五階齊全，晚加入者亦補齊加入前階級供回憶／敵方版引用）、`joinTier`、`joinLevel`（CLASSES_27「加入」欄）、`skillIds`、`ultStyle{tier,cutin,quote,themeColor,accentColor,fxPreset}`。
- 轉職不重置等級；階級由等級門檻推導（巴頓／蕾娜／莉瑟名義階級例外維持現況，見 CLASSES_27）。
- 驗證：loader 逐人核對五階齊全、`levelReq` 遞增、`usableWeapons` 合法武器種、技能 `weaponCondition` 與至少一階 `usableWeapons` 有交集（否則技能永不觸發，報錯）。

### 4. 新武器種（歌／鞭／槌／戟／冰）

武器 `type` 合法值擴充為：`sword|lance|axe|bow|fire|thunder|wind|ice|light|dark|staff|song|whip|hammer|halberd|monster|item`（DATA_SCHEMA §3 同步）。

| type | 射程 range | 結算 | 特效 effectiveAgainst | 相剋 | 持械者 | 引擎要點 |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `song` 歌 | [1,1]（友軍） | 不進傷害結算 | [] | 中立 | 水瀨 琴音 C08 | 目標選擇限相鄰友軍、行動後目標再行動（re_act）；耐久消耗 1；AI 不得對敵使用 |
| `whip` 鞭 | **[1,2]** | 物理 str/def | **[]（無對騎兵特效，定案）** | 中立（不入劍槍斧三角） | 鷹宮 沙耶 C33、維克托 C37 | 1–2 格皆可攻擊與反擊；軌跡弧線抽擊、禁與劍共用斬擊圖形（WEAPON_STYLE §2／§3）；沙耶造型為同班少女、去成人化 |
| `hammer` 槌 | [1,1] | 物理 | [armored] 對重甲 | 中立 | 鬼塚 剛 C30 | 砸擊震波演出，禁借斧弧光 |
| `halberd` 戟 | [1,1] | 物理 | [mounted] 對騎兵 | 槍系（剋劍） | 桐生 翼 C32、瑪爾斯 C38 | 劈刺二段演出，武器圖須見斧刃與倒鉤 |
| `ice` 冰 | [1,2] | 魔法 mag/res | [] | 理魔法群（炎／雷／風／冰） | 冰室 玲奈 C31 | `ELEMENT_STYLE` 新增 ice（冰藍／霜霧／冰簇，WEAPON_STYLE §4）；命中附凍結（§6） |

### 5. 說得 tier 切換（敵方版 → 入隊版）

說得成立當下，同一角色由敵方形態切換為入隊形態，欄位一律以 `recruit` 物件宣告、不得在章節腳本散寫：

`recruit: { recruitTier, enemyUltTier:"boss", joinUltTier:"hero", keepLevel:true, keepHpRatio:true }`

| 角色 | 說得章 | 敵方形態 | 入隊 tier | 切換要點 |
| :--- | :---: | :--- | :---: | :--- |
| 霧島 朔 C13 | Ch.10 | 深淵魔導將（T4） | T4・Lv.24 | faction enemy→player、ultStyle.tier boss→hero、立繪／幀組切收斂版（繃帶暗光退去）、skillIds 切 `saku_abyss_drain` |
| 瓦爾哈特 C26 | Ch.11 | 舊土大將軍（T4） | T4・Lv.26 | 同上；士氣光環由敵方光環切友軍光環（auraTargets ally） |
| 黑羽 司 C14 | Ch.12 | 魔紋暴走聖騎（T5 對應） | T5・Lv.32 | 魔紋光轉金、立繪／幀組切黎明聖騎王版、Cut-in 由暗紅黑金切 hero 版 |
| 奧蕾莉亞 C27 | Ch.13 | 傀儡聖女（T5 對應） | T5・Lv.32 | 荊棘金冠→光環冠、鎖鏈化金環、ultStyle.tier boss→hero |

- 通則：等級與 HP 比例保留（`keepLevel/keepHpRatio` 預設 true）、裝備保留說得當下持有武器（武器條件照常判定）、`promotionRoute` 以入隊 tier 為當前階級續接升級、說得失敗／未說得時敵方形態不變；預測面板與 AI 在說得前後須以當下 faction 計算。

### 6. 副效果參數表（`params`，逐項定名與預設值）

技能副效果一律寫入 `skills.json` 的 `params` 物件；未寫的參數取下表預設值，引擎不得硬編碼其他數值。

| 參數名 | 預設值 | 適用技能（角色） | 語意 |
| :--- | :---: | :--- | :--- |
| `totalMultiplier` | =value | combo_split（蒼真 1.6／神無月 1.5） | 連段總傷倍率，拆分前先乘 |
| `segmentRatios` | [0.3,0.3,0.4] | combo_split | 各段佔總傷比例，總和須為 1 |
| `critBonus` | =value | crit_boost（楓 30） | 必殺率加成（百分點） |
| `critDamageMultiplier` | 3 | crit_boost 全體 | 必殺傷害倍率 |
| `damageMultiplier` | =value | damage_multiplier（澪 2／莉瑟 2.0／葛雷姆 2 等） | 該擊傷害倍率 |
| `guardReductionRatio` | =value（0.5） | guard（陸／巴頓／葛雷姆被動） | 受擊傷害減免比例 |
| `healMultiplier` | =value | heal_multiplier（蓮／蕾娜／莉莉絲） | 治療量倍率 |
| `healOnHitRatio` | =value（朔 0.5／維克托 0.3） | heal_on_hit | 回復＝造成傷害×此比例 |
| `splashRatio` | 0.5 | 綾香／真田／教皇 | 濺射傷害＝主目標傷害×此比例（不觸發技能／必殺） |
| `splashRadius` | 1（教皇 2） | 同上 | 濺射範圍（曼哈頓距離格數） |
| `splashShape` | "adjacent4" | 同上 | 濺射形狀：adjacent4＝上下左右；教皇 "diamond"＝菱形全格 |
| `sealTurns` | 2 | 沙耶／多米尼克 | 封印持續回合（自下一敵方回合起算） |
| `sealScope` | "skill"（沙耶）／"skill_and_magic"（多米尼克） | 同上 | 封印範圍：skill＝封技能、magic＝封魔法武器、skill_and_magic＝兩者 |
| `knockbackTiles` | 1 | 加雷斯／瑪爾斯 | 擊退格數 |
| `knockbackDirection` | "away_from_attacker" | 同上 | 擊退方向（遠離攻擊者直線） |
| `knockbackCollisionDamage` | 0 | 同上 | 撞牆／撞單位追加傷害（0＝僅停步，不穿格） |
| `freezeTurns` | 1 | 冰室玲奈 | 凍結持續回合（凍結者跳過行動） |
| `freezeBreakOnDamage` | true | 冰室玲奈 | 受傷害時解除凍結 |
| `cleanseStatuses` | ["all"] | 白石 蓮 | 淨化解除的異常狀態清單（all＝全部） |
| `reflectRatio` | 0.5 | 結城 陸 | 反震傷害＝實際承受傷害×此比例 |
| `rangeBonus` | 1 | 篠原 健太（`longshot_range` 常駐被動） | 裝備弓類時最大射程加成格數（常駐生效，非 `on_attack`） |
| `effectiveAgainst` | ["mounted"] | 艾琳娜（`elena_old_lance`） | 技能觸發時附加對指定 traits 特效（武器威力×2） |
| `defenseIgnoreRatio` | 0.5 | 神崎 凜 | 無視對方防禦比例 |
| `terrainTypes` | ["forest"] | 賽拉斯 | 地形適應生效地形清單 |
| `terrainHitBonus`／`terrainAvoidBonus` | 10／10 | 賽拉斯 | 指定地形命中／迴避加成 |
| `healRadius` | 1 | 莉莉絲 | 範圍治療半徑（曼哈頓距離） |
| `healSplashRatio` | 0.5 | 莉莉絲 | 周圍友軍回復＝主目標回復×此比例 |
| `stealMode` | "gold_or_item" | 諾亞 | 盜取模式（有道具先偷道具，否則偷金錢） |
| `stealGold` | 500 | 諾亞 | 盜取金錢額（目標金錢不足時取其全額） |
| `auraRadius` | 2 | 瓦爾哈特 | 光環半徑（曼哈頓距離） |
| `auraHitBonus` | 10 | 瓦爾哈特 | 光環內友軍命中加成 |
| `auraTargets` | "ally" | 瓦爾哈特 | 光環對象（說得切換見 §5） |
| `reActRange` | 1 | 水瀨 琴音 | 再行動目標距離（相鄰） |
| `reActTargets` | 1 | 水瀨 琴音 | 單次歌唱再行動人數 |
| `reActOncePerTurn` | true | 水瀨 琴音 | 同一單位每回合至多被再行動一次 |

### 7. 新 type 與狀態系統

`re_act`（琴音再動）、`steal`（諾亞盜取）、`seal`（沙耶／多米尼克封印）、`aura`（士氣光環）、`passive` 地形適應——`skills.json`／`combat.ts` 判定與 AI 評估；異常狀態系統（凍結／封印的回合遞減、圖示、預測面板顯示）與淨化（蓮）共用同一狀態清單。

### 8. 範圍／位移／破防／反傷／射程結算

濺射（`splash*`）、範圍治療（`healRadius/healSplashRatio`）、擊退（`knockback*`，含地形／單位阻擋停步）、無視防禦（`defenseIgnoreRatio`）、反震（`reflectRatio`）、射程+1（`rangeBonus`）——`resolveCombat` 事件與站位結算，預測面板須顯示濺射／擊退落點（技能發動本身不預告，副效果落點以發動後演出呈現）。

### 6-2. 戰鬥結算、狀態異常與副效果邊界規則定案（補齊所有規則盲區）

1. **技能倍率與必殺軟上限加成（不累乘）**：`src/core/combat.ts` 採「單獨取倍率；傷害技能(>1)與必殺同時觸發時採 `Math.min(3.5, Math.max(skillMult, critMult) + 0.5)`（具名上限 **×3.5**，絕不相乘成 ×6）」；`crit_boost` 類發動卻未暴擊時保底 **×1.25**；雜兵暴擊倍率定案 **×2**（防經典模式無預警 RNG 秒殺）。
2. **發動率正式版回歸 ×1.0**：`src/core/skills.ts` 已移除舊試玩期 `×1.5` 通膨，預設 `rateMult = 1.0`（保留可選參數供休閒模式擴充）。
3. **毒（Poison）狀態規格**：每回合於「中毒方回合開始」扣除 **最大 HP 的 10%（下限 3 點、上限 10 點）**，持續 **3 回合**，**不可致命（最低扣至 HP 1）**；可由解毒藥／淨化杖／白石 蓮技能解除。
4. **異常狀態疊加、遞減與 Boss 抗性**：
   - **遞減時序**：所有狀態（毒／凍結／封印）於**受影響方回合結束時**剩餘回合 -1。
   - **重複命中**：同狀態重複套用採「刷新至較長剩餘回合」（不疊加層數／不累加回合）。
   - **Boss 抗性**：具名 Boss（`isBoss: true`）對**凍結（`freeze`）具完全免疫**（防止每回合無限凍殺教皇或主線 Boss）；對**封印（`seal`）縮減為 1 回合且冷卻 2 回合內不可再封**；對毒有效但每回合上限 5 點。封印 `skill_and_magic` 時禁止使用魔法武器反擊。
5. **濺射／反震／擊退／盜取邊界**：
   - **濺射（`splash`）**：僅波及敵對陣營（不傷友軍與中立 NPC）；**不可致命（副目標最低扣至 HP 1）**；不觸發副目標祈禱／護身符、不額外疊加擊殺 EXP。
   - **反震（`reflect`）**：僅對**射程 1 近戰攻擊**有效（無法反震遠程弓／魔法）；反震傷害不可致命（最低至 HP 1），避免防禦反殺觸發死鎖。
   - **擊退（`knockback`）**：僅於攻擊命中且目標存活時觸發；`isBoss: true` 或 `ai: "guard"` 守門／守點單位**免疫擊退**（防止推出城門或推入不可通行格）；目標後方為牆／水／其他單位時停於原地不穿格。
   - **盜取（`steal`）**：限攻擊命中時觸發；**不可偷取敵方裝備中武器、專武（`exclusiveCharId`）、魔物兵器（`monster`）或劇情道具**，僅可偷取敵方背包內未裝備消耗品或金錢；若諾亞背包滿格則自動送入倉庫（convoy）；**每個敵方單位整場戰鬥最多被成功盜取 1 次**（防止反覆刷 500 Gold）。
6. **歌唱再動 EXP 公式**：水瀨 琴音執行 `re_act` 成功時固定獲得 **15 EXP**（不因等級差衰減，比照治療行動）。

### 9. 必殺幀派發與形態切換（鍵名對齊 `src/assets/spriteManifest.ts`）

`AnimFrame` 新增 **`ult_pose／ult_windup／ult_strike1／ult_strike2／ult_finish`**（統一鍵名，**廢除舊 `ult_strike` 單數命名**；S 級 4–5 幀、A 級用 `ult_windup／ult_strike1／ult_finish` 2–3 幀，不足自動由 `detectUltTier` 5→0 降級回退），`battleScene` 必殺路徑改播專屬幀；T1／T3／T5 形態依階級切換幀組，說得切換（§5）同步切幀組與立繪。
> 註：表一B／表二B 內 S 級角色（蒼真／澪／4 宿敵／神無月 弦／教皇）規格統一為 **4–5 張必殺幀**（`ult_windup/ult_strike1/ult_strike2/ult_finish(+ult_pose)`）；表中簡寫 2–3 幀者為首批 MVP 最低交付線，補齊第 4–5 幀後引擎自動升級。

### 10. 42 人資料入庫

新技能寫入 `data/skills.json`（含 `weaponCondition`／`params`）、角色 `skillIds`／`ultStyle`／`promotionRoute`（§3）寫入 `data/characters.json`，loader 引用驗證；葛雷姆 Cut-in 台詞現行長版與本表版同步裁決。

### 11. 音效新鍵（魔王魂實檔）

冰結、封印鎖鏈、鞭擊破空（whip crack）、歌姬歌聲、盜取、偽神審判鐘聲，以及 **Ch.14 專屬合體技 4 鍵**：`combo_array_resonance`（陣型共鳴水晶長鳴）、`barrier_zero_block`（結界彈反重鐘）、`combo_relay_whoosh`（慢放低沉破空）、`finale_dawn_shatter`（壓軸星界碎裂爆響）——無檔時停該項回報路徑／格式，禁 Web Audio 合成替代。


## Ch02 首批清單（分批第一批）

| 角色 | 形態 | 幀數 | 技能 | 備註 |
|---|---|---|---|---|
| 白石 蓮 C04 | T2 入隊形態（T1 校服版供 Ch00 回憶） | 8＋2 必殺 | `ren_holy_light` | 破校服褲＋寬白袍＋鎖痕，治療祈禱姿禁攻擊幀 |
| 賽拉斯 C17 | T2 入隊形態 | 8＋2 必殺 | `silas_forest_arrow` | 深綠斗篷兜帽＋反曲弓，高台掩護位 |
| 黑羽 司 C14 | 敵方聖騎形態（T5 對應） | 8＋3 必殺 | `tsukasa_dawn_lance` | 白金聖鎧露破損學蘭下襬＋頸魔紋，撤退戰 Boss 規格 |
| 現行 6 人＋葛雷姆 | 補必殺幀 | 各 +2–3 | 現行 ID 不變 | 8 幀已實裝，僅補 ult 幀與 T3／T5 形態規劃 |

其後批次依加入／登場章節：Ch03 陸／鈴／艾琳娜／維克托 → Ch04 隼人／加雷斯／莉莉絲／瑪爾斯 → Ch05 琴音／馬庫斯／一條／鬼塚／巴爾托 → Ch06 健太／諾亞／冰室／多米尼克 → Ch07 綾香 → Ch08 羅蘭／桐生／真田／蓋烏斯 → Ch09 誠司／凱恩／鷹宮／塞蓮 → Ch10 霧島（說得）／神無月 → Ch11 凜／瓦爾哈特（說得）→ Ch13 奧蕾莉亞（說得）／教皇。
