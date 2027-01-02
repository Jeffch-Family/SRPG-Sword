# 《異界流放戰記》（SRPG-Sword）企劃與劇本總庫

本資料夾為《異界流放戰記》正式定案版企劃書、43 人角色總表、程式旗標矩陣與全 14 章（含序章）劇本腳本，可直接供開發端與 AI Agent 讀取實裝。

## 目錄結構

- `docs/ROSTER_ID_MASTER.md`：**唯一權威 ID 與稱號總表（SSOT）**——全 43 名具名角色＋3 名據點先遣穿越者 NPC 的正式 `charId`、舊 ID 遷移對照、9+1 核心保護／18 人經典可戰死分級、復活藥水規則、最終 T5 稱號與角色互稱規範。
- `docs/STORY_BIBLE.md`：世界觀核心（法爾塞利亞大陸）、三方受害者架構、靈魂收割黑幕、5 階等級轉職（Lv.5／12／22／32）、休閒／經典雙模式與復活藥水、序章與班級關係網、三幕 14 章節奏總表與 4 條宿敵線。
- `docs/CHARACTERS_43.md`：43 位具名角色完整名單（穿越者 22 人：大陸民 21 人；可操作 27 人＋據點 NPC 1 人＋敵方專屬 15 人），含全體髮型、髮色、體型身材與視覺記憶點。
- `docs/CLASSES_27.md`：27 名可操作／可說得角色五階職業總表（T1 Lv.1→T5 Lv.32）、自動晉階保底加成、Lv.40 上限、`stealth` 移動類型與全 14 章建議等級曲線。
- `docs/CHARACTER_STATS_43.md`：全 43 位具名角色完整數值表（初始能力、成長率、Wlv、Con/Cha、初始裝備）與 18 種完整職業能力上限總表。
- `docs/ENEMY_UNITS_AND_MONSTERS.md`：敵方普通兵 14 種（男 6：女 3：中性覆面 5，含帝國女修女、帝國女天馬騎士、魔族女暗咒師）與魔物 8 種（無性別 5：偏男 1：女性輪廓 2，含黑翼妖鳥、哀嚎女靈）外型、比例、模板 ID、生圖提示詞與 §6 22 種實裝總表（classId／基準值／成長／MV／trait／AI／武器／掉落／素材路徑、healer AI 規格）唯一權威。
- `docs/LEVEL_DESIGN_CH02_14.md`：Ch.02–Ch.14 全 13 章關卡設計企劃（含 Ch.02–Ch.06 逐格詳細藍圖、全章經驗與金幣預算、寶箱／機制）與 9 種擴充 AI 行為規則總表。
- `docs/UI_STYLE_GUIDE.md`：UI 介面、字體授權、17 武器／狀態／勢力紋章圖示、復活藥水與點名簿 UI、設定選單與製作名單（Credits）及手機安全區規格。
- `docs/BATTLE_QUOTES_27.md`：27 名可操作／可說得角色戰場台詞表（關鍵角色重傷撤退、一般角色雙版本、每人必殺 Cut-in 台詞，對齊現行 `deathQuotes`）。
- `docs/EPILOGUES_28.md`：27 名可操作角色＋佐倉 栞（C28）個別後日談（三結局分歧＋4 組配對後日談）。
- `docs/STORY_FLAGS_AND_ROSTER_CHECK.md`：43 人全章節登場／入隊／退場矩陣，以及 4 條宿敵線說得條件與三大結局分歧 `Flag ID` 判定總表。
- `docs/scripts/`：全主線劇本與 SRPG 關卡事件腳本（Ch.00～Ch.14，無重複覆蓋衝突）：
  - `ch00_prologue.md` — 序章《最後的班會與白光》
  - `ch01_exile_dawn.md` — 第 1 章《邊境要塞突圍》（對齊現行實裝：葛雷姆 Boss、莉瑟增援）
  - `ch02_scorched_earth.md` — 第 2 章《焦土與叛旗》
  - `ch03_blood_mine.md` — 第 3 章《血色礦坑與舊土之怒》
  - `ch04_dawn_and_night.md` — 第 4 章《黎明堡之夜》（奪據點升反抗旗，非正式立國；正式立國於 Ch.09）
  - `ch05_crossroads.md` — 第 5 章《斷罪的十字路》
  - `ch06_truth_of_stigma.md` — 第 6 章《聖痕的真相》
  - `ch07_iron_cavalry.md` — 第 7 章《舊土的鐵騎》（入隊僅藤堂 綾香 C10）
  - `ch08_great_plains.md` — 第 8 章《雙星墜落・大平原會戰》
  - `ch09_fall_and_rise.md` — 第 9 章《黎明堡陷落與反擊》（三方 AI 撞期夾擊、正式立國、破曉之劍重鑄）
  - `ch10_beyond_scorched_earth.md` — 第 10 章《焦土的彼端》
  - `ch11_iron_oath.md` — 第 11 章《鐵血的誓約》
  - `ch12_broken_oath.md` — 第 12 章《碎裂的誓言》
  - `ch13_false_light.md` — 第 13 章《虛偽的聖光》
  - `ch14_dawn_or_home.md` — 第 14 章《破曉之劍，抑或歸鄉之門》（終戰與三大結局）

## 據點功能 NPC 說明

鍛冶徹（鍛造）、九條誠（商店）、小鳥遊葵（倉庫）為**往屆先遣穿越者**出身的據點設施 NPC，**不佔 43 人主線群像與二年 B 班 29 名學生名額**（詳見 `docs/ROSTER_ID_MASTER.md` §四）。43 人結構維持穿越者 22：大陸民 21、可操作／可說得 27＋據點 NPC 1（佐倉 栞）＋敵方專屬 15；莉瑟（C23）與葛雷姆（C36）為現行實裝角色正式編入，取代原菲奧娜與卡爾洛斯。

## 開發文件區

- `docs/GDD.md`：遊戲設計文件（核心玩法與系統總覽）。
- `docs/DATA_SCHEMA.md`：資料表結構與欄位定義。
- `docs/ARCHITECTURE.md`：程式架構與模組劃分。
- `docs/STYLE_LOCK.md`：唯一畫風精簡版（製圖指令引用本檔＋CHARACTERS_43 欄位）。
- `docs/WEAPON_STYLE.md`：武器與法術外觀唯一權威（各武器類型、投射物軌跡／外觀、元素法術／詠唱法陣、特效色、禁用項、Anchor 路徑；不另立 MAGIC_STYLE）。
- `docs/WEAPONS_SPEC.md`：武器數值與取得管道唯一權威（現行 29 把 ID／數值全表、17 種 type、通用武器 5 階 E／D／B／A／S × 10 類矩陣＋C 階變體、專武 13 件含初陽太刀、破曉之劍 Ch.09 重鑄與蒼穹月影薙刀 Ch.13 升級、敵方具名 15 件＋宿敵敵方版 4 件、Ch.01–14 商店／寶箱／掉落／鍛冶取得管道、【需擴充引擎】清單與現行衝突檢查）。
- `docs/ART_STYLE_GUIDE.md`：美術風格補充說明與生成提示詞（與 STYLE_LOCK 衝突時以 STYLE_LOCK 為準）。
- `docs/SKILLS_42.md`：42 具名技能總表（C01–C27＋C29–C43，C28 栞非戰鬥除外；每人 1 招＋Cut-in 台詞、獨立動作姿勢、Canvas／Hex／頓幀／音效、T1→T3→T5 進化重點、通用被動附錄、【需擴充引擎】清單、Ch02 首批清單）。雜兵禁專屬技能／Cut-in。
- `docs/APPEARANCE_EVOLUTION_42.md`：全 42 人造型進化規格（前期 T1／T3／T5、中後期加入階級→T5、終盤 T5、敵方 15 初登場＋覺醒形態、黑羽／霧島敵方版；每階段髮型／外型神態／服裝／武器四要素）。
- `docs/BATTLE_ANIM_SPEC.md`：戰鬥動畫幀規格（最高規格：42 具名每人獨立 8 幀＋2–3 必殺幀、T1／T3／T5 三形態進化、分批 Ch02 先白石 蓮／賽拉斯／黑羽 司；雜兵共用模板）。
- `docs/MAP_BG_SPEC.md`：地圖與背景規格（含 §7 全 15 章地圖底圖規劃與 §8 全 15 章 25 張過場背景 CG 清冊）。
- `docs/ASSETS_NEEDED.md`／`docs/ASSET_MANIFEST.md`：素材需求與清單。
- `docs/BGM_TRACKS.md`：音樂曲目、授權鐵律、§五全 15 章逐章 BGM 分配表與 §六 7 大氣氛音效總表。
- `docs/DESIGN_AUDIT_2026-12-26.md`：早期企劃全盤審查紀錄（歷史歸檔，供追溯缺口修復脈絡）。
- `docs/SPEC_AUTHORITY_INDEX.md`：**單一權威索引＋施工前核對清單＋已知衝突登記**（施工前必讀，`stage107`＋`stage115` 測試雙重鎖定全目錄交叉引用）。
- `docs/CURRENT_TASK.md`：**多 AI 唯一工單與進度交接單**（拆分為 Antigravity 主程任務／Muse 外包任務／Gemini 總監 AC 與交接備忘，搭配根目錄 `AGENTS.md` 使用）。
- `docs/SESSION_PROMPTS.md`：**三 AI 重開 Session 開場指令速查表**（Gemini Neon 網頁版／Antigravity PC 版／Muse 網頁版標準開場模板）。
- `docs/QA_PLAYTEST_SPEC.md`：**實機 QA 驗收與美術審查總覽規範**（三層驗收職責、實機 QA 八大鐵律、五大區域人物比例全檢與 CI 雙軌紅線、P1/P1.5/P2 分級實機盲區檢查、BGM `#dbg-bgm-state` 與 `window.__battlePerf` 查核、每章必拍清單與 3 張美術拼貼聯絡表規範）。

## 協作同步鐵律（2026-12-26 定案）

- **開工前與推送前，先查遠端新 commit 並同步合併**：本專案可能同時由 Muse、Antigravity 或使用者本人經 GitHub 更新。任何批次開工前與 snapshot push 前，必須先查遠端 `main` 最新 commit，與本地逐檔 diff；遠端有新變更時先下載合併到本地（保留本地未推變更、衝突逐項裁決），確認本地已含遠端最新內容後才可推送。
- **嚴禁以舊本地檔覆蓋外部更新**：snapshot push 只推指定檔案，但被推檔案會整檔覆蓋遠端同名檔；未先同步就推送，可能把 Antigravity／使用者剛合併的規格（如 `ENEMY_UNITS_AND_MONSTERS.md` 相關段落）整段洗掉（2026-12-26 已發生一次：`ART_STYLE_GUIDE.md` 與 `ch12` 的女性普通兵標註被稽核推送覆蓋，後由遠端 commit 還原合併）。
- 同步後回報：遠端最新 commit、同步檔案清單、衝突與裁決結果。

## 規格交叉核對鐵律（2026-12-27 定案，防漏讀再發）

- **施工前交叉核對所有相關規格書**：動角色／武器／關卡／美術前，必須同時核對 CHARACTERS_43、APPEARANCE_EVOLUTION_42、SKILLS_42、WEAPONS_SPEC、WEAPON_STYLE、STYLE_LOCK、LEVEL_DESIGN、劇本與實裝 data，禁止只讀單一造型表就施工（2026-12-27 黑羽司聖劍誤畫長槍即此因）。
- **已定案直接做**：規格書已有定案者直接依定案施工，不得列為「待總監裁決」推回。
- **僅三種情況才問總監**：規格互相衝突、規格缺漏、規格明顯錯誤；提問必須附衝突／缺漏的原文出處（檔案＋行號）與建議選項。
- **發現舊表未同步**：以較新定案為準施工，並在同一批次同步修正舊表，於回報註明。
