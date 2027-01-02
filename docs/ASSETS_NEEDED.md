# 素材需求清單（現行狀態與歷史歸檔對照）

> **重要狀態更新（2026-12-26 同步）**：
> 本檔原為階段 0（Aster Tatariqus 風格參考期）撰寫的初期需求單。目前全作 **43 人設定、15 篇劇本大綱、重度戰記低飽和厚塗畫風、864×1152 立繪、190×240／256×240 地圖小人、512×320 逐格戰鬥序列幀（已廢除 1024×1536 立繪、48×48 小人與分件骨骼圖）** 皆已正式定案。
> - **現行製圖與交付唯一權威**：`docs/ROSTER_ID_MASTER.md`、`docs/STYLE_LOCK.md`、`docs/BATTLE_ANIM_SPEC.md`、`docs/WEAPON_STYLE.md`、`docs/MAP_BG_SPEC.md`、`docs/BGM_TRACKS.md`。
> - **音訊授權紀錄實際路徑**：`public/assets/audio/LICENSES_AUDIO.md`（修正舊文 `LICENSES.md` 檔名筆誤）。

## 0. 現行最急需補齊的量產素材缺口（Ch.07–Ch.14）

| 類別 | 待補內容 | 參考規格書 |
|---|---|---|
| **Ch.01–Ch.06 角色與魔物（✅ 已完工封板）** | Ch.02–Ch.04（`ren`/`silas`/`tsukasa`/`riku`/`suzu`/`elena`/`viktor`/`valhart`/`hayato`/`gareth`/`lilith`/`mars`/`saku`＋8 種魔王軍魔物）、Ch.05（`kotone`/`marcus`/`makoto`/`onizuka`/`barto`/`evil_eye`/`ogre_beast`/`supply_cart`）與 Ch.06（`kenta`/`noah`/`dominic`/`aurelia`/`reina`/`imperial_cleric`/`jail_spider`）之外部 WebP 已全數入庫封板 PASS | `STYLE_LOCK.md`、`ENEMY_UNITS_AND_MONSTERS.md` |
| **Ch.01 進階補完（延後）** | 月見里 澪（`mio`）現行戰鬥 8 幀已於 PR #71 修正對齊立繪並受 `PUBLIC_SPRITE_OVERRIDES` 保護；T1 薙刀部道服全套重繪與既有角色必殺幀留待後段排程 | `STYLE_LOCK.md` §5、`BATTLE_ANIM_SPEC.md` |
| **立繪表情差分與 Ch.00 日常服** | `normal/smile/angry/sad` 正式差分（取代 CSS 濾鏡）＋ Ch.00 優先 7 人聖櫻高校完整制服 | `CHARACTERS_43.md` §四 |
| **地圖與戰鬥全景** | Ch.01–Ch.06 地圖底圖、原生 `2560×720` `2W` 戰鬥背景與過場 CG（含 `ch05CanyonCrossroads`/`ch06StigmaPrison`/`ch06SoulFurnace`）皆已 ✅ 入庫；待補 **Ch.07–Ch.14** 地圖底圖、`2W` 戰鬥全景與過場 CG | `MAP_BG_SPEC.md` §6–§8 |
| **新 BGM／跨平台 SE** | 43 個 SE 已 ✅ 遷移 `.mp3`（W3B-04）且 10 檔戰鬥 SE 已柔化（PR #84）；分章／宿敵 BGM 已補齊 6 首外部 4A `.mp3`（6/6 地圖獨立分曲），尚待補 Ch.00/07–14 劇情曲、Ch.14 合體技曲 `finale_dawn_resonance`、4 首一般戰鬥變奏曲、4 個合體技專屬 SFX（`combo_array_resonance`／`barrier_zero_block`／`combo_relay_whoosh`／`finale_dawn_shatter`）與 12 個新玩法 SE | `BGM_TRACKS.md` §二–§八 |
| **UI／圖示／CG** | 剩餘 `ice`/`halberd` 武器 SVG、技能／勢力紋章 SVG、標題主視覺與三大結局 CG | `docs/UI_STYLE_GUIDE.md` |
| **Ch.14 合體技專屬追加美術（+9 圖＋1 2W 背景）** | 專屬 Cut-in 2 張（`cutin_finale_twin.webp`、`cutin_finale_six_stars.webp`）、蒼真＆澪壓軸動作幀各 3 張共 6 張（`finale_charge`／`finale_cross`／`finale_finish`，`512×320` 透明底）、反制結界虛影 1 張（`fx_gen_barrier_spirit.webp`）、專屬 2W 戰鬥背景 1 張（`bg_ch14_battle_dawn_resonance.webp`，`2560×720`）；缺檔自動降級現有 8+5 幀／程序化符文護罩／`ch14BattleFurnaceCore` | `BATTLE_ANIM_SPEC.md`、`MAP_BG_SPEC.md` §6.1 |
| **後續章節敵方女性普通兵與魔物（Ch.08+）** | `demon_shaman`／`harpy`／`imperial_cleric`／`jail_spider` 已上線；待補 `imperial_pegasus`（Ch.08/11）、`banshee`（Ch.10） | `ENEMY_UNITS_AND_MONSTERS.md`、`STYLE_LOCK.md` |
| **外包基準包** | 將原作者本機 `art-src-24e`～`29` 之代表基準縮圖放入共享參考目錄，供外包畫師對齊畫風與頭部安全框 | `STYLE_LOCK.md` §6 |

---

## 以下為階段 0 歷史紀錄（已由上方現行規格取代，僅供追溯）

## 1. 需要你補給我的（有就給，沒有我先用範例設定）

| 項目 | 說明 | 急迫度 |
|---|---|---|
| 主角與主要角色設定 | 名字、年齡感、髮色/瞳色、服裝方向、性格、專屬必殺技名稱與效果。沒有的話我先用範例原創角色（凱/巴頓/妮雅/蕾娜/莉瑟），之後可全換 | 高（決定立繪生成） |
| 第一章劇本 | 開場對話、增援對話、Boss 戰前對話、章末對話。你說之後提供，先用佔位劇本 | 中 |
| 世界觀關鍵字 | 王國名、敵對勢力名、異鄉人之類的核心設定詞（範例先用「異鄉人」） | 中 |
| 想要的必殺演出參考 | 若有特定遊戲的 Cut-in 影片/截圖想參考節奏，可補 | 低 |
| 角色立繪參考圖 | 若你有自己喜歡的角色造型圖想當生成參考（原創角色用），可補；不要用要照抄的原作角色圖 | 低 |

## 2. 我可以自己做的（AI 生成＋加工）

### 2.1 立繪（每名主要角色 1 張，敵方雜兵共用素體換色）
- 規格：1024×1536 PNG、透明底、半身至全身、原創造型、統一水晶光影色調
- 用途：菱形頭像裁切、對話、必殺 Cut-in
- 第一章需求：我方 5 人＋Boss 1 人＋敵方雜兵 4 種

### 2.2 地圖點陣角色
- 規格：48×48 單格（Boss 96×96）、4 方向、待機/移動各 2 幀、PNG sprite sheet
- 製作：AI 生成點陣風 → 降採樣量化 → 手修像素

### 2.3 戰鬥分件圖
- 規格：立繪全身拆件（身體/持武手臂/武器/披風/頭髮），各件 PNG 透明底＋樞軸點座標 JSON
- 敵方雜兵共用素體換色/換武器

### 2.4 地圖與背景
- 地形 tile 64×64：平地/森林/山地/河流/橋/村莊/要塞/城門/城牆
- 戰鬥背景 1920×1080：草原黃昏、森林、要塞大廳（依地形切換）
- 對話背景：邊境村莊、要塞外觀

### 2.5 UI
- 純 CSS/SVG 製作：菱形面板、圓形指令、水晶切面背景、技能菱形圖示（SVG 向量圖示自繪）

## 3. 音樂音效：免費素材來源與授權規劃

原則：只用授權條款明確的來源，每首/每個音效在 `public/assets/audio/LICENSES_AUDIO.md`
記錄來源站、作者、曲名、URL、授權類型、下載日期；不下載來路不明檔案；
商用/再散布條件逐一確認後才放入 repo（Public repo 嚴禁違法再配布第三方禁止再配布音源，合規原則見 `docs/BGM_TRACKS.md` §三）。

| 來源 | 類型 | 授權要點（使用前逐項確認） |
|---|---|---|
| 魔王魂 (maou.audio) | BGM/SE | 免費使用、需依站方規約標示；確認最新利用規約 |
| DOVA-SYNDROME | BGM/SE | 免費、作者別授權，逐曲確認標示要求 |
| 効果音ラボ | SE | 免費、商用可、標示任意（依站方規約） |
| 甘茶の音楽工房 | BGM | 免費、需標示（依站方規約） |
| OpenGameArt / itch.io free assets | BGM/SE/圖塊 | 逐項看 CC0/CC-BY，CC-BY 需標示作者 |

第一章需求：
- BGM：地圖曲（勇壯管弦）、戰鬥曲（短促激烈）、Boss 曲、對話曲（抒情）、勝利小曲
- SE：游標移動、決定、取消、劍揮擊、命中、必殺發動、Cut-in 閃光、魔法詠唱/爆發、
  弓箭、治療、升級、回合切換、角色倒下
- 格式：BGM ogg（串流播放）、SE wav/ogg 短音效；Web Audio 首次觸控解鎖

## 4. 素材到位順序（配合開發階段）
1. 階段 1 前半（core+地圖）：地形 tile、點陣角色、UI CSS —— 可先用色塊佔位開發邏輯
2. 階段 1 後半（戰鬥演出）：立繪、戰鬥分件、戰鬥背景、Cut-in —— 這是畫面精緻度關鍵，優先生成主角與 Boss 打樣確認風格
3. 階段 1 收尾：BGM/SE 挑選與授權記錄、對話背景
