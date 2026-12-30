# 異界流放戰記

致敬 PS1 經典戰棋《優特娜英雄戰記》(TearRing Saga) 核心玩法的原創 SRPG：
戰棋地圖移動與地形、實機戰鬥畫面、角色隨機發動的專屬必殺技。
所有角色、劇情、美術皆為原創重繪，不使用原作角色名稱與造型。

## 目前階段

**Ch.01–Ch.06 全線封板並串接主線 `CHAPTER_ORDER`、`Wave 3B` 與 `Wave 4A` 全數完工** — 已完成 Ch.01–Ch.06 關卡、四陣營回合流、歌姬再動、飛行與 6 級體型比例、BEXP／邊境演習／完整鍛冶、點名簿與宿敵命運線、武器擊破星與固定支援、iOS Web Audio `GainNode`／Credits、以及 L1 實圖像素與 L1.5 BFS 可達性 CI 防線。正式試玩：https://srpg-sword.pages.dev/ （橫式 16:9）

| 階段 | 內容 | 狀態 |
|---|---|---|
| 0 | GDD、系統架構、Data Schema、範例 JSON、素材清單 | ✅ 完成 |
| 1 | 第一章 Vertical Slice：戰棋地圖＋戰前預測＋實機戰鬥＋隨機必殺 Cut-in | ✅ 完成並驗收 |
| 2 | 劇情對話（LOG/AUTO/FAST/SKIP）、整備（編成換位/倉庫/商店/鍛冶）、3 格存檔＋中斷存檔、雙模式與復活藥水 | ✅ 完成 |
| 3 | Act 1（Ch.01–Ch.05）全線封板、四陣營混戰／護送／歌姬再動／飛行與 6 級體型比例、`Wave 3B`（`W3B-01`–`W3B-04`） | ✅ 完成 |
| 4 | Act 2 開幕 Ch.06《聖痕的真相》封板（`Wave 4A`：`W4-01`–`W4-04`＋L1/L1.5 CI、無縫分章 BGM、柔化打擊音效） | ✅ 完成 |
| 5 | Ch.07–Ch.14 主線擴充、Capacitor 打包 Android | 規劃中 |

## 文件導覽

完整企劃與 15 篇主線劇本總索引見 **[docs/README.md](docs/README.md)**；核心文件如下：

- **[AGENTS.md](AGENTS.md)**：三 AI 分工權限邊界、開發鐵律與**現行生效資產真實位置表（§3.5）**
- **[docs/SPEC_AUTHORITY_INDEX.md](docs/SPEC_AUTHORITY_INDEX.md)**／**[docs/CURRENT_TASK.md](docs/CURRENT_TASK.md)**：規格權威總索引與目前工單／交接進度
- **[docs/QA_PLAYTEST_SPEC.md](docs/QA_PLAYTEST_SPEC.md)**：實機 QA 驗收、L1/L1.5 自動防線與美術 3 張聯絡表交付規範
- **[docs/ROSTER_ID_MASTER.md](docs/ROSTER_ID_MASTER.md)**：43 人＋3 據點 NPC 唯一權威 `charId`、保護分級、T5 稱號與互稱對照表（SSOT）
- **[docs/GDD.md](docs/GDD.md)**：全作核心玩法、五階轉職、雙模式與復活藥水、戰鬥與整備系統企劃
- **[docs/STORY_BIBLE.md](docs/STORY_BIBLE.md)**：世界觀聖經、三幕 14 章主線節奏與 4 條宿敵線
- **[docs/STORY_FLAGS_AND_ROSTER_CHECK.md](docs/STORY_FLAGS_AND_ROSTER_CHECK.md)**：43 人出場矩陣、宿敵 Flag 與三大結局判定
- **[docs/CLASSES_27.md](docs/CLASSES_27.md)**／**[docs/SKILLS_42.md](docs/SKILLS_42.md)**／**[docs/WEAPONS_SPEC.md](docs/WEAPONS_SPEC.md)**：職業、技能與武器數值權威表
- **[docs/STYLE_LOCK.md](docs/STYLE_LOCK.md)**／**[docs/BATTLE_ANIM_SPEC.md](docs/BATTLE_ANIM_SPEC.md)**／**[docs/MAP_BG_SPEC.md](docs/MAP_BG_SPEC.md)**／**[docs/BGM_TRACKS.md](docs/BGM_TRACKS.md)**：畫風鎖定、戰鬥動畫、地圖與音訊規格
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**／**[docs/DATA_SCHEMA.md](docs/DATA_SCHEMA.md)**：技術架構、JSON Schema 與戰鬥公式
- `data/`：現行實裝 JSON（角色／職業／武器／技能／道具／地形／章節／對話）

## 核心體驗（一句話）

在菱形幾何與水晶光影的現代 UI 中指揮原創角色走位、看戰前預測下注，
然後切進實機戰鬥畫面，看角色隨機爆發專屬必殺技 Cut-in 逆轉戰局。

## 重要備註

- **美術規範**：已由早期 Aster Tatariqus 參考過渡並正式定案為低飽和重度戰記厚塗風格，唯一權威見 [docs/STYLE_LOCK.md](docs/STYLE_LOCK.md)（所有角色與美術皆原創）。
- **部署與公開試玩**：Push 至 `main` 由 Cloudflare Pages 執行正式部署（`https://srpg-sword.pages.dev/`），並由 GitHub Actions `verify` 執行測試／實圖像素 CI／build 雙防線（舊 `.github/workflows/pages.yml` 僅保留歷史相容）；`vite.config.ts` 使用 `base: './'`，亦支援本機 `npm run dev` 與日後 Capacitor 打包。
- **音樂與音效授權**：現有試玩音檔與授權紀錄見 `public/assets/audio/LICENSES_AUDIO.md`；公倉再配布合規與跨平台格式遷移規劃見 [docs/BGM_TRACKS.md](docs/BGM_TRACKS.md)。

## 本機試玩

```bash
npm install
npm run dev
```

`npm test` 可執行 `tests/` 單元測試驗證核心戰鬥與流程邏輯。

## 已定案補充

- **騎兵再移動（canto）**：cavalier 等 mounted 職業行動（攻擊/待機）後，可用剩餘移動力再移動。
- **Boss 佔格 1×1**：Boss 與一般單位同為單格（立繪/點陣圖可較大，但邏輯佔格 1 格）。
- **Debug 工具**：開發版提供強制技能發動、強制升級等除錯功能（core 已支援 `forceSkill` / `forceLevelUp`）。
