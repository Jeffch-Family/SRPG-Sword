# Ch.08《雙星墜落・大平原會戰》資產清冊（最終組裝：64 WebP 已核對，zip 交 Antigravity 代推 public/；本 PR 僅文字檔）

基準：施工基準遠端 main `8e8cddc`（#105）；最終組裝發 PR 時 main 已推進至 `256f018`（#106 Ch.08 藍圖/SSOT/Wave 5B 工單、#107 Ch.08 職業/武器），本 PR 分支 `feat/muse-ch08-art` 切自最新 main `256f018`。PR #101 docs-only 仍 open、base 已落後，未合併。
劇本：`docs/scripts/ch08_great_plains.md`（本地與遠端 SHA 一致 `442669a`）。**注意：施工時遠端 `docs/CURRENT_TASK.md` 尚無 Ch.08 工單**，本批依總監工單（協調者轉達）施工；#106 已補 Ch.08 藍圖與 Wave 5B 工單，請主程核對本清冊與 #106 SSOT 裁定是否一致。
規格：B 版日系賽璐璐＋輕厚塗（STYLE_LOCK／AGENTS §3.5、§4）；地圖小人 2.5–3 頭身微 Q，步行 `190×240`／騎乘・飛行 `256×240`、腳底／蹄底貼齊 `y=240`；立繪 `864×1152`；`face/` `256×256` 由立繪裁切、臉部水平置中 `x≈128±8px`、下緣貼齊 `y=256`；戰鬥幀 `sprites/<id>/t1/{idle,run1,run2,windup,strike,recovery,hurt,dodge}.webp` `512×320` 朝右、腳底 `y=320`。
二進位 WebP 共 **64 檔**（Batch5B lise/silas 6＋roland/tsubasa/gaius/homura/imperial_pegasus 各 11＝55＋bg 3），由 `ch08-assets.zip`（僅 `public/` 64 WebP）交 Antigravity 代推 `public/`（Muse connector 僅推文字）；勿推 `_gen/`／`gen/` 暫存。最終組裝已以 Pillow 全數核對尺寸/透明：portraits 864×1152、face 256×256、map 步行 190×240（lise/silas/gaius/homura）／飛行 256×240（roland/tsubasa/imperial_pegasus）、sprites 512×320×40、bg map 3600×2400／battle 2560×720／cg 1280×720，64/64 齊全無錯尺寸，角色類皆 RGBA 透明、bg 為 RGB。送審聯絡表 3 張（review_01_characters／review_02_battle_bgs／review_03_sprites_frames）全覆蓋 64 檔，每格標檔名＋解析度。

## Batch 5B 補繪 6 檔（僅覆蓋 portraits/face/map，不動 8 幀戰鬥精靈）

| id | 檔（`public/assets/` 下） | 規格 |
| :--- | :--- | :--- |
| `lise`（C23 莉瑟） | `portraits/lise.webp`、`face/lise.webp`、`map/lise.webp` | 864×1152／256×256 置中／190×240 步行 |
| `silas`（C17 賽拉斯） | `portraits/silas.webp`、`face/silas.webp`、`map/silas.webp` | 864×1152／256×256 置中／190×240 步行 |

## Ch.08 新角／模板 5 組 55 檔（每組 11 檔：portraits 1＋face 1＋map 1＋sprites t1 8）

| id | 定位 | map 規格 | 檔清單（`public/assets/` 下） |
| :--- | :--- | :--- | :--- |
| `roland` | C24 羅蘭，飛龍騎士 T3 入隊（flying，axe/lance） | 256×240 飛行 | `portraits/roland.webp`、`face/roland.webp`、`map/roland.webp`、`sprites/roland/t1/{idle,run1,run2,windup,strike,recovery,hurt,dodge}.webp` |
| `tsubasa` | C32 桐生 翼，帝國空騎士隊長 Boss（halberd，飛馬） | 256×240 飛行 | `portraits/tsubasa.webp`、`face/tsubasa.webp`、`map/tsubasa.webp`、`sprites/tsubasa/t1/{idle,run1,run2,windup,strike,recovery,hurt,dodge}.webp` |
| `gaius` | C41 蓋烏斯，帝國大元帥 Boss（lance；**步行定案**） | 190×240 步行，顯示高 84px | `portraits/gaius.webp`、`face/gaius.webp`、`map/gaius.webp`、`sprites/gaius/t1/{idle,run1,run2,windup,strike,recovery,hurt,dodge}.webp` |
| `homura` | C34 真田 炎，焦土爆炎魔導 Boss（fire，步行） | 190×240 步行 | `portraits/homura.webp`、`face/homura.webp`、`map/homura.webp`、`sprites/homura/t1/{idle,run1,run2,windup,strike,recovery,hurt,dodge}.webp` |
| `imperial_pegasus` | 帝國女天馬騎士通用模板（Turn 6 空騎支援 ×2；**ROSTER 無此 id，見待登記**） | 256×240 飛行 | `portraits/imperial_pegasus.webp`、`face/imperial_pegasus.webp`、`map/imperial_pegasus.webp`、`sprites/imperial_pegasus/t1/{idle,run1,run2,windup,strike,recovery,hurt,dodge}.webp` |

## 背景 3 檔

| 檔（`public/assets/bg/` 下） | 規格 | 對話 bg 鍵（本批引用，待主程登記） |
| :--- | :--- | :--- |
| `bg_ch08_map.webp` | 3600×2400（30×20，120px/格，西側難民道／中央平原／南北兩翼） | （地圖底圖鍵待主程登記，慣例 `ch08Map`） |
| `bg_ch08_battle_plains.webp` | 2560×720 原生 2W，地平線 y=562 | `ch08BattlePlains` |
| `bg_ch08_great_plains_cg.webp` | 1280×720 過場 CG（血色黃昏大平原） | `ch08GreatPlainsCg` |

⚠️ **檔名／鍵名與 `docs/MAP_BG_SPEC.md` 定案衝突**：規格定案為戰鬥背景鍵 `ch08BattleBloodyPlains`／檔 `bg_ch08_battle_bloody_plains.webp`、過場鍵 `ch08BloodyPlains`／檔 `bg_ch08_bloody_plains.webp`（MAP_BG_SPEC 戰鬥背景表 Ch.08 列、過場表 #16）。本批依工單檔名交付，請主程裁定：①同步修訂 MAP_BG_SPEC 改採工單名，或②登記別名鍵指向工單檔。對話 JSON 現引用 `ch08BattlePlains`／`ch08GreatPlainsCg`。

## 對話 5 檔（`data/dialogues/`，JSON valid，schema 對齊 ch07）

- `ch08_opening.json`（軍議提示＋三方包圍網＋難民掩護；bg `ch08GreatPlainsCg`→`ch08BattlePlains`，bgm `story_dark`/`epic_rival`，sfx `phaseHorn`/`clash`）
- `ch08_roland_arrive.json`（Turn 3 羅蘭增援，劇本原文台詞；bgm `map_urgent`，sfx `wind`）
- `ch08_kai_tsukasa_talk.json`（`FLAG_RIVAL1_CH08_TALK`，含 tsubasa 插話，劇本原文三句；bgm `battle_rival`，sfx `clash`）
- `ch08_ren_saku_talk.json`（`FLAG_RIVAL2_CH08_REN_TALK`，劇本原文兩句；bgm `battle_rival`，sfx `magicBurst`）
- `ch08_ending.json`（突破包圍＋難民全員存活☆初陽太刀分支＋回援黎明堡銜接 Ch.09；bgm `victory`/`story_dark`，sfx `phaseHorn`）
- speaker 皆既有 id（`kai`/`tsukasa`/`tsubasa`/`ren`/`saku`/`roland`）；bgm/sfx 皆既有鍵，本批**零新音訊**（無新魔王魂檔、無授權登記需求）。

## 待主程登記／接線

1. **loader／spriteManifest**：登記新 id `roland`、`tsubasa`、`gaius`、`homura`、`imperial_pegasus`（portraits/face/map/sprites 路徑）；`mapSpriteHeight`：飛行 `roland`/`tsubasa`/`imperial_pegasus` = 104，步行 `lise`/`silas`/`homura` = 82，`gaius` 步行定案 = 84（Boss 禁雙重放大）；納入 `scripts/check-sprite-metrics.mjs` L1 CI。
2. **Batch 5B 覆寫解除**：`lise` 自 `src/assets/heroPortraits.ts`（`HERO_PORTRAITS`）解除覆寫、`silas` 自 `src/assets/ch02Art.ts` 舊 base64 退場；`src/assets/portraits.ts` `NEW_PORTRAITS` 改指外部 `assets/portraits/{lise,silas}.webp`；`scripts/extract-assets.mjs` `PUBLIC_{MAP,FACE,PORTRAIT}_OVERRIDES` 補入 `'lise'`、`'silas'` 白名單，防 build 舊 base64／`faceCropData.ts` 覆蓋（AGENTS §3.5）。
3. **bg 鍵**：登記 `ch08BattlePlains`→`bg_ch08_battle_plains.webp`、`ch08GreatPlainsCg`→`bg_ch08_great_plains_cg.webp` 及地圖底圖鍵→`bg_ch08_map.webp`；並處理上列 MAP_BG_SPEC 命名衝突（修規格或別名）。
4. **bgm／sfx**：對話引用皆既有鍵（`story_dark`/`epic_rival`/`map_urgent`/`battle_rival`/`victory`；`phaseHorn`/`clash`/`wind`/`magicBurst`），僅需確認 Cue 表涵蓋，無新音檔。
5. **對話／章節接線**：5 份 JSON 登記至 loader、`chapter08.json` 組裝、`FLAG_RIVAL1_CH08_TALK`／`FLAG_RIVAL2_CH08_REN_TALK` 雙保險觸發器、難民全員存活→`first_sun_tachi`（☆初陽太刀，WEAPONS_SPEC §4）獎勵分支判定（對話內以【難民全員存活時】旁白行標示，條件播放邏輯待主程）。
6. **manifest.json 不提交**：`npm run build` 後 `public/assets/sprites/manifest.json` 異動與解包暫存檔一律還原／不 add（AGENTS §4.1 防汙染守則）；只明確 add 目標檔。

## 規格衝突／缺漏（待總監／主程裁決，未自判 PASS）

1. 施工基準 `8e8cddc` 時 `docs/CURRENT_TASK.md` 無 Ch.08 工單；#106（`9bb3c8d`）已補藍圖/工單——請主程核對本批與 #106 SSOT 是否一致，Batch 5B 確認狀態一併落盤。
2. 背景檔名／bg 鍵與 MAP_BG_SPEC 定案衝突（見上 ⚠️）。
3. `gaius` movType **已定案步行**：map 190×240、顯示高 84px（本批交付即步行版）；ROSTER 敵方表無移動類型欄、CHARACTERS 僅「重戰槍」，請主程將步行定案回寫規格表。
4. `imperial_pegasus` 無 ROSTER／CHARACTERS／APPEARANCE 列（僅劇本「帝國女天馬騎士×2」），造型無權威規格，依帝國空騎慣例（金邊白翼甲）施工待總監確認；亦請主程確認 id 命名是否入 ROSTER 通用模板表。
5. 瞳色表（CHARACTERS_43 §五）與 APPEARANCE 敘述不一致：roland 冷金褐 vs 深棕、tsubasa 淡琥珀灰 vs 淺金、homura 狂亂赤橘 vs 焦紅、lise 緋紅琥珀 vs 紫紅、silas 深苔綠灰 vs 深綠（gaius 鋼灰一致）。依 PR #101 採邊原則以瞳色表為準，APPEARANCE 待文件同步（#101 未合併）。
6. 劇本無 gaius／homura／tsubasa（插話外）／makoto／barto 台詞，opening／ending 無具名角色台詞——對話以劇本旁白事實填寫，未腦補台詞；若需 Boss 交戰句請總監補劇本。
7. ☆初陽太刀全存活分支不在劇本檔，依 WEAPONS_SPEC §4／取得表（Ch.08 難民全存活獎勵、鍛冶徹鍛成）寫入 ending 旁白；分支播放機制（條件行／獨立 JSON）待主程定。
8. 劇本敵編成含 makoto（C29）、barto（C39）既有資產沿用，本批不重繪；聖騎士／槍兵／弓兵／咒術師／魔族步兵／清鄉騎兵／失控魔物／飛行魔物模板沿用既有（imperial_cavalier 等），清鄉騎兵與失控魔物是否需專屬模板未定。
