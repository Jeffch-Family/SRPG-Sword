# 規格單一權威索引與施工前核對清單（2026-12-27 定案）

> 目的：防止「規格都有、施工只讀一份」再發（黑羽司聖劍誤畫長槍、地圖小人比例、焦土地圖）。
> 本檔是**索引與聯動規則**，不取代各規格書內容；衝突時依下表權威裁決，並同批次修正舊表。

## 一、單一權威表（每領域只認一份）

| 領域 | 唯一權威 | 其他文件角色 |
|---|---|---|
| 文件總目錄與協作鐵律 | `docs/README.md`＋根目錄 `AGENTS.md` | 本檔為權威索引與衝突仲裁；任務交接見 `docs/CURRENT_TASK.md`，重開指令見 `docs/SESSION_PROMPTS.md` |
| 角色 ID／稱號／保護分級 | `docs/ROSTER_ID_MASTER.md` | `docs/CHARACTERS_43.md` 只管辨識外觀 |
| 角色辨識（髮色／體型／記憶點／性別瞳色） | `docs/CHARACTERS_43.md` | `docs/APPEARANCE_EVOLUTION_42.md` 只管各階造型 |
| 角色基礎數值與成長率 | `docs/CHARACTER_STATS_43.md`＋`data/characters.json`（實裝值） | `docs/GDD.md` 管公式；實裝以 `data/` 為準 |
| 職業五階樹與上限 | `docs/CLASSES_27.md`＋`data/classes.json`（實裝值） | 職業可用武器衝突時以 `data/` 為準 |
| 各階造型／武器外觀 | `docs/APPEARANCE_EVOLUTION_42.md` | 武器種類以 `docs/WEAPONS_SPEC.md` 定案為準 |
| 武器數值／種類／取得／鍛冶 | `docs/WEAPONS_SPEC.md`＋`data/weapons.json`＋`data/forge.json`（實裝值） | `docs/WEAPON_STYLE.md` 只管外觀與投射物軌跡 |
| 技能／動作姿勢／戰場遺言 | `docs/SKILLS_42.md`＋`docs/BATTLE_QUOTES_27.md`＋`data/skills.json` | 必殺台詞以 `data/characters.json` `ultStyle` 為準 |
| 畫風／比例／地圖小人 | `docs/STYLE_LOCK.md` | `docs/ART_STYLE_GUIDE.md` 為補充，衝突以 `STYLE_LOCK.md` 為準 |
| 戰鬥演出／投射物 | `docs/BATTLE_ANIM_SPEC.md` | `docs/WEAPON_STYLE.md` 管投射物外觀與色盤 |
| UI 介面／字體／設定與製作名單 | `docs/UI_STYLE_GUIDE.md` | 行動端安全區、點名簿、設定選單與 Credit 規範 |
| 一般兵／魔物（22 種） | `docs/ENEMY_UNITS_AND_MONSTERS.md` | 含性別比例與 §6 實裝數值總表 |
| 關卡編成／勝利條件 | `docs/LEVEL_DESIGN_CH02_14.md`＋`data/chapters/*.json`（實裝） | `docs/scripts/` 只管敘事，衝突列入本表登記 |
| 劇情／世界觀／Flag／後日談 | `docs/STORY_BIBLE.md`＋`docs/STORY_FLAGS_AND_ROSTER_CHECK.md`＋`docs/EPILOGUES_28.md`＋`docs/scripts/` | 已實裝章節以實裝為準 |
| 數值公式與資料格式／支援 | `docs/GDD.md`＋`docs/DATA_SCHEMA.md`＋`data/supports.json`＋程式 | 含新手引導、敗北重試、BEXP、演習與存檔版本遷移契約 |
| 音樂音效來源與全 15 章氣氛表 | `docs/BGM_TRACKS.md`＋`public/assets/audio/LICENSES_AUDIO.md` | 魔王魂唯一指定；§五～八管 16 首 BGM、無縫循環與柔化母帶 |
| 素材路徑／預載／過場 CG 清冊 | `docs/ARCHITECTURE.md`＋`docs/ASSET_MANIFEST.md`＋`docs/ASSETS_NEEDED.md`＋`docs/MAP_BG_SPEC.md` §8 | `docs/DESIGN_AUDIT_2026-12-26.md` 僅作歷史稽核歸檔 |
| 實機 QA 驗收與美術審查拼貼規範 | `docs/QA_PLAYTEST_SPEC.md` | 搭配 `docs/SESSION_PROMPTS.md` §3B 執行每章封板實機測試與 3 張聯絡表送審 |

## 二、施工前核對清單（每批次必填，缺一不可開工）

- [ ] 查遠端 main 最新 commit 並同步（協作同步鐵律）
- [ ] 依上表讀齊相關領域權威文件（角色／造型／技能／武器／畫風／關卡／劇本／data 交叉核對）
- [ ] 列出本批涉及的定案條文（檔案＋行號），已定案直接做
- [ ] 發現衝突／缺漏／明顯錯誤：附原文出處問總監，不得自行選邊或列「待裁決」推回已定案事項
- [ ] 發現舊表未同步：以較新定案施工，同批次修正舊表並註明
- [ ] 改角色先查規格、改後同步規格（STYLE_LOCK §6）
- [ ] 新增一致性斷言到 tests（stage107 起），CI 必須能跑（禁讀本地 art-src 二進位）
- [ ] npm test＋npm run build 全綠才推送，推送前再查遠端

## 三、已知衝突登記（2026-12-27 全採建議後更新）

1. ~~必殺台詞雙版~~ 已解決：characters.json ultStyle 為準，QUOTES/SKILLS 已對齊。
2. ~~性別／年齡／瞳色缺漏~~ 已解決：`CHARACTERS_43.md` §五已 100% 補齊全 43 位具名角色＋3 名據點 NPC 之性別、年齡與瞳色（零待確認）。
3. ~~T2標籤/副武器/職業武器權威~~ 已解決：APPEARANCE §七、WEAPON_STYLE §6、CLASSES 權威順序+troubadour 入庫。
4. ~~Ch.02 勝利三版~~ 已解決：rescue_escape 救蓮脫出或撐10回合，黑羽 Turn5 登場（ch02_tsukasa_arrive 警示＋aggressive 追擊），火地形實裝；脫出即時判定、火焰／脫出區標記、地形條灼傷顯示（stage109 鎖定）。
5. 城門不回血已定案；~~Flag 存檔格式待該章~~ **已定案（2026-12-27 1A）**：`campaign.flags: Record<string, boolean>`（鍵名權威見 `docs/STORY_FLAGS_AND_ROSTER_CHECK.md`）＋ `campaign.pairSorties?: Record<string, number>`（詳見 `docs/DATA_SCHEMA.md`）；data 入庫分批計畫：每章登場前入庫該章角色/職業/技能/遺言並加一致性測試，舊 ID（kai/nia/sister_mio/boss_garem）維持別名至全章遷移完成再淘汰，禁新資產用舊 ID。
6. LEVEL_DESIGN ~~Ch.04–14~~ ~~Ch.05–14~~ ~~Ch.06–14~~ ~~Ch.07–14~~ **Ch.08–14** 逐章藍圖缺失（Ch.03、Ch.04、Ch.05 詳細藍圖、Ch.06 詳細藍圖與 Ch.07 詳細藍圖已補齊於 `LEVEL_DESIGN_CH02_14.md` §四～八；全 15 章過場 CG 清冊已補齊於 `MAP_BG_SPEC.md` §8；全 15 章逐章 BGM 與 7 大氣氛表已補齊於 `BGM_TRACKS.md` §五～七）。
7. **瞳色／外觀敘述不一致（2027-01-02 Batch 2 裁決）**：`APPEARANCE_EVOLUTION_42.md` 瞳色敘述多處與 `CHARACTERS_43.md` 瞳色表不一致，採邊定案為瞳色表＋既有生效圖為準（見 `STYLE_LOCK.md` §10）；APPEARANCE 敘述待文件同步修正，修正前不得以其瞳色敘述推翻瞳色表。膚色／武器持法／服裝文件與既有圖衝突時維持既有圖並列報。
8. **桌機網頁版多視窗適配專項（延後排程）**：已登記於 `docs/UI_STYLE_GUIDE.md` §5.2，待行動端單端主線穩定後再統一處理超寬／4:3 視窗 HUD 邊界、1366×768／1440p 斷點與滑鼠鍵盤操作。

## 四、自動化防線

`tests/stage107_spec_linkage.test.ts` 與 `tests/stage115_docs_crossref_guard.test.ts` 共同鎖定：全 `docs/` 46 份文件（含 `scripts/` 15 章）交叉引用零遺漏、無斷裂 `.md` 檔名、黑羽司聖劍跨文件一致、地圖小人 2.5–3 頭身微 Q（2027-01-02 B 版定案，CI 已於 #98 同步）、Ch.02 焦土標題與勝利資料、角色武器 ID 存在於 `weapons.json`、廢棄地名「霧嶺」不得出現在 `data/src`。新增文件或定案時同步更新索引與斷言，衝突即 CI 紅燈擋部署。
