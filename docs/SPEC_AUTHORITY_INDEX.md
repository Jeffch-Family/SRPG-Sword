# 規格單一權威索引與施工前核對清單（2026-12-27 定案）

> 目的：防止「規格都有、施工只讀一份」再發（黑羽司聖劍誤畫長槍、地圖小人比例、焦土地圖）。
> 本檔是**索引與聯動規則**，不取代各規格書內容；衝突時依下表權威裁決，並同批次修正舊表。

## 一、單一權威表（每領域只認一份）

| 領域 | 唯一權威 | 其他文件角色 |
|---|---|---|
| 角色 ID／稱號／保護分級 | `docs/ROSTER_ID_MASTER.md` | CHARACTERS_43 只管辨識外觀 |
| 角色辨識（髮色／體型／記憶點） | `docs/CHARACTERS_43.md` | APPEARANCE 只管各階造型 |
| 各階造型／武器外觀 | `docs/APPEARANCE_EVOLUTION_42.md` | 武器種類以 WEAPONS_SPEC 定案為準 |
| 武器數值／種類／取得 | `docs/WEAPONS_SPEC.md`＋`data/weapons.json`（實裝值） | WEAPON_STYLE 只管外觀軌跡 |
| 技能／動作姿勢 | `docs/SKILLS_42.md`＋`data/skills.json` | 台詞以 characters.json ultStyle 為準 |
| 畫風／比例／地圖小人 | `docs/STYLE_LOCK.md` | ART_STYLE_GUIDE 為補充，衝突以 STYLE_LOCK 為準 |
| 戰鬥演出／投射物 | `docs/BATTLE_ANIM_SPEC.md` | — |
| 一般兵／魔物 | `docs/ENEMY_UNITS_AND_MONSTERS.md` | — |
| 關卡編成／勝利條件 | `docs/LEVEL_DESIGN_CH02_14.md`＋`data/chapters/*.json`（實裝） | 劇本 scripts 只管敘事，衝突列入待裁決登記 |
| 劇情／世界觀 | `docs/STORY_BIBLE.md`＋`docs/scripts/` | 已實裝章節以實裝為準 |
| 數值公式 | `docs/GDD.md`＋`docs/DATA_SCHEMA.md`＋程式 | CHARACTER_STATS_43 為企劃值，實裝以 data 為準 |
| 音樂音效來源 | `docs/BGM_TRACKS.md`（魔王魂唯一指定） | — |
| 素材路徑／預載 | `docs/ARCHITECTURE.md`＋`docs/ASSET_MANIFEST.md` | — |

## 二、施工前核對清單（每批次必填，缺一不可開工）

- [ ] 查遠端 main 最新 commit 並同步（協作同步鐵律）
- [ ] 依上表讀齊相關領域權威文件（角色／造型／技能／武器／畫風／關卡／劇本／data 交叉核對）
- [ ] 列出本批涉及的定案條文（檔案＋行號），已定案直接做
- [ ] 發現衝突／缺漏／明顯錯誤：附原文出處問總監，不得自行選邊或列「待裁決」推回已定案事項
- [ ] 發現舊表未同步：以較新定案施工，同批次修正舊表並註明
- [ ] 改角色先查規格、改後同步規格（STYLE_LOCK §6）
- [ ] 新增一致性斷言到 tests（stage107 起），CI 必須能跑（禁讀本地 art-src 二進位）
- [ ] npm test＋npm run build 全綠才推送，推送前再查遠端

## 三、已知衝突登記（待總監裁決，勿擅自定案）

1. 必殺台詞雙版（楓／巴頓／蕾娜／莉瑟）：BATTLE_QUOTES_27 vs SKILLS_42 vs characters.json。
2. 性別／年齡欄全員缺（教皇、葛雷姆、瑪爾斯、栞瞳色等）。
3. T2 入隊造型標 T1、副武器有欄無造型、職業可用武器三套權威。
4. Ch.02 勝利條件三版（劇本脫出救援／LEVEL 擊破隊長／data defeat_boss+生存10）。
5. 城門 healPercent 20 是否設計、Flag 存檔格式、data 入庫範圍與舊 ID 遷移。
6. LEVEL_DESIGN Ch.03–14 逐章藍圖缺失。

## 四、自動化防線

`tests/stage107_spec_linkage.test.ts` 鎖定：本索引存在且被 README 引用、黑羽司聖劍跨文件一致、
地圖小人 3.5–4 頭身、Ch.02 焦土標題與勝利資料、角色武器 ID 存在於 weapons.json、
廢棄地名「霧嶺」不得出現在 data/src。新增定案時同步加斷言，衝突即 CI 紅燈擋部署。
