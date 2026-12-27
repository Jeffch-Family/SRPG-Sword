# Current Task（目前工單與交接單）

- **目前階段**：Milestone — **Ch.03《血色礦坑與舊土之怒》實機封板驗收 ＆ Ch.04 前置規劃**
- **上一階段成果**：Wave 1 核心引擎（W1-01～W1-06）、Ch.03 美術 56 份外部 WebP（總監視覺 PASS）與 Ch.03 全關卡資料／接線（stage123）皆已全綠合併至 main。
- **本輪目標**：完成 Ch.03 線上實機試玩驗收，並由總監開立 Ch.04《黎明堡之夜》逐格藍圖與 Wave 2 首張工單。

---

## 【共用紅線（所有工單必守）】
1. **素材新舊分治（4A）**：Ch.03 起嚴禁將 **>8 KB 之 Base64 圖像字串**寫入 src/assets/*.ts 或 JS/TS Bundle（小型內聯 UI SVG 除外），所有新立繪／小人／戰鬥幀／CG／底圖一律走外部 WebP。
2. **向後相容**：不可破壞 Ch.01–Ch.03 過關流程與舊版 1 存檔讀取（
ormalizeCampaign() 缺省補齊）。
3. **小步獨立 PR**：每張工單獨立分支與 PR，提交前須通過 PR CI Check（
pm ci && npm test && npm run build）。

---

## 【主程任務】（Antigravity PC 版）
- **待總監開立下一輪工單**：
  - [ ] 依 Ch.03 實機試玩回饋進行微調（若有）
  - [ ] 依總監 Ch.04 藍圖展開 Wave 2（Lv.40＋五階自動轉職、鍛冶工坊、擴充 AI、異常狀態框架）

## 【外包任務】（Muse AI Agent 網頁版｜強制分支 eat/muse-* 發 PR）
- **目前待命（等總監開出 Ch.04 藍圖或啟動 #26-A-legacy）**：
  - 候選 A：Ch.04 新角美術（橘隼人／加雷斯／莉莉絲／瑪爾斯／霧島朔）與夜間黎明堡底圖／過場 CG（外部 WebP＋並排對照圖）
  - 候選 B：#26-A-legacy 將 Ch.01–Ch.02 舊內嵌 Base64 抽離成外部 WebP

---

## 【驗收標準 AC】（Gemini Neon 網頁版 獨立審查）
- [ ] GitHub Pages 實機可由 Ch.02 順利推進至 Ch.03 軍議整備與戰場，礦坑底圖、4 新角立繪／小人／戰鬥幀與 3 張過場 CG 皆無破圖。
- [ ] Turn 2 陸／鈴／艾琳娜破牢增援、礦車軌道 0.5 移動耗、2 座寶箱開鎖、4 組礦工牢籠倒數救援與擊破維克托通關皆正常運作。

---

## 【交接備忘 / 已完成歸檔】
- **Wave 1 全部完成（PR #22～#27，stage117～stage122）**：
  - [x] W1-01 Campaign pairSorties＋15 個權威 STORY_FLAG_IDS＋舊存檔遷移
  - [x] W1-02 wind_tome／iron_whip／spiked_iron_whip＋whip SVG＋專武禁賣雙重防呆
  - [x] W1-03 ail 礦車軌道 0.5 移動耗＋地形資訊條顯示
  - [x] W1-04 chests 寶箱＋chest_key 開鎖獎勵＋中斷存檔持久化
  - [x] W1-05 minerCages Turn 6/9/12/15 處決倒數＋救援＋FLAG_RIVAL3_CH03_SAVE_MINERS
  - [x] W1-06 objective_hunter AI 目標鎖定推進＋無目標安全降級
- **Ch.03 美術與關卡組裝完成（PR #28～#31，stage123）**：
  - [x] Muse PR #28：Ch.03 四新角外部 URL 註冊與 ch03_opening/reinforce/boss/ending.json
  - [x] PR #30：總監視覺 PASS，56 份 Ch.03 外部 .webp 入庫 public/assets/
  - [x] PR #31：Ch.03 武器／道具／技能／6 名角色／遺言／商店／chapter03.json／loader.ts／CHAPTER_ORDER／mapScene.ts 全數組裝接線完成
- **延後排程**：
  - LEVEL_DESIGN_CH02_14.md 中 Ch.04–Ch.14 逐章藍圖
  - #26-A-legacy（Ch.01–Ch.02 既有 Base64 外部化）
  - Ch.00 序章實作（Ch.03 完成後或 Beta 封板前）
  - 桌機網頁版多視窗適配（docs/UI_STYLE_GUIDE.md §5.2）