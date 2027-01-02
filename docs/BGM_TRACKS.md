# 音樂與音效總規格（BGM_TRACKS — 現行 16 首 BGM＋15 章擴充＋SE 跨平台與授權合規）

狀態機：`title` / `prep` / `victory` / `map_player` / `map_enemy` / `battle_player` / `battle_enemy` / `battle_boss` / `battle_heal` / `ally_death`（＋6 首外部 4A 分章／宿敵曲）。判定與切曲規則在 `src/audio/bgmLogic.ts`，引擎在 `src/audio/sfx.ts`。
#16 Web Audio 合成 BGM 已刪除，嚴禁退回合成。授權明細見 `public/assets/audio/LICENSES_AUDIO.md`。

## 一、現行已實裝 16 首 BGM 完整總表（10 首既有＋6 首外部 4A）

音樂素材現行試玩來源：魔王魂 https://maou.audio/ （作曲：森田交一）

| 情境鍵 | 用途 | 曲目／來源 | 模組／外部檔 | 備註 |
|---|---|---|---|---|
| `title` | 標題畫面 | 魔王魂（見 `LICENSES_AUDIO.md`） | `src/assets/audio.ts` | 原漏列，補齊 |
| `prep` | 據點整備／軍議 | 魔王魂（見 `LICENSES_AUDIO.md`） | `src/assets/audio.ts` | 原漏列，補齊 |
| `victory` | 過關勝利結算 | 魔王魂（見 `LICENSES_AUDIO.md`） | `src/assets/audio.ts` | 原漏列，補齊 |
| `map_player` | Ch.01 我方階段地圖 | 魔王魂 ファンタジー13（見 `LICENSES_AUDIO.md`） | `src/assets/audio2.ts` | 原漏列，補齊；Ch.02–06 已分曲 |
| `battle_player` | 我方進攻戰鬥 | 魔王魂（見 `LICENSES_AUDIO.md`） | `src/assets/audio2.ts` | 原漏列，補齊 |
| `map_enemy` | 敵方階段地圖 | オーケストラ10「エデンの園」 | `src/assets/audio3.ts` | 原曲 0:18–1:04，46s（裁慢前奏 18s） |
| `battle_enemy` | 敵方危機戰／Ch.02・06 戰鬥 | オーケストラ21「新たな危険」 | `src/assets/audio3.ts` | 原曲 0:16–1:04，48s（裁前奏 16s） |
| `battle_heal` | 治療演出 | オーケストラ15「他が為に」 | `src/assets/audio3.ts` | 原曲 0:00.6–0:45，44.4s |
| `battle_boss` | Boss 戰 | オーケストラ11「魔王の魂」 | `src/assets/audio2.ts` | 保留既有真實曲 |
| `ally_death` | 我方陣亡輓歌 | ピアノ22「悲しみのモノクロ」 | `src/assets/audio4.ts` | 48s 循環（尾 4s crossfade）、-16.5 LUFS |
| `map_urgent` | Ch.02 焦土撤退地圖 | オーケストラ18「堕とされた楽園」 | `public/assets/audio/bgm_map_urgent.mp3` | 4A 外部 48.039s／-16.08 LUFS（未實聽） |
| `map_underground` | Ch.03 血色礦坑地圖 | オーケストラ19「End of war」 | `public/assets/audio/bgm_map_underground.mp3` | 4A 外部 48.039s／-15.67 LUFS（未實聽） |
| `map_night` | Ch.04 黎明堡夜戰地圖 | オーケストラ22「天使が招いた輪廻」 | `public/assets/audio/bgm_map_night.mp3` | 4A 外部 48.039s／-15.94 LUFS（未實聽） |
| `map_act2` | Ch.05 第二幕行軍地圖 | オーケストラ20「裸足の勇者」 | `public/assets/audio/bgm_map_act2.mp3` | 4A 外部 48.039s／-16.21 LUFS（未實聽） |
| `map_prison` | Ch.06 結晶監牢地圖 | ファンタジー09「闇に眠る場所」 | `public/assets/audio/bgm_ch06_prison.mp3` | 4A 外部（見 `LICENSES_AUDIO.md`） |
| `battle_rival` | 宿敵交戰／Ch.03–04 戰鬥 | ファンタジー15「駆け抜ける戦場の嵐」 | `public/assets/audio/bgm_battle_rival.mp3` | 4A 外部 48.039s／-15.91 LUFS（未實聽） |

流程（`ally_death`）：我方具名致命傷→戰 BGM 180ms 淡靜留白→冷灰壓暗 alpha.24→遺言＋哀傷曲→銀白粒消散 650ms；隊友回地圖 600ms 淡出恢復地圖曲；**蒼真（或章節強制敗北主角）**陣亡持續伴隨敗北畫面（已修正舊名「凱」）。敵方具名陣亡不播，只 duck 至 40%。

## 二、全 15 章新增曲目規劃（待補清單）

現行僅單套地圖／戰鬥曲無法撐起三幕 14 章情緒曲線，後續分批補齊下列情境曲（循環長度目標 **90–120 秒**，或無縫 48 秒母帶循環降低聽覺疲勞）：
- **✅ 已補齊入庫（2026-12-30，外部 4A `public/assets/audio/*.mp3` + Web Audio `AudioBufferSourceNode` 零接縫循環）**：
  - `map_urgent` → `bgm_map_urgent.mp3`（オーケストラ18「堕とされた楽園」，Ch.02 焦土撤退地圖）
  - `map_underground` → `bgm_map_underground.mp3`（オーケストラ19「End of war」，Ch.03 血色礦坑地圖）
  - `map_night` → `bgm_map_night.mp3`（オーケストラ22「天使が招いた輪廻」，Ch.04 夜戰守城地圖）
  - `map_act2` → `bgm_map_act2.mp3`（オーケストラ20「裸足の勇者」，Ch.05 第二幕行軍地圖）
  - `map_prison`／`bgm_ch06_prison` → `bgm_ch06_prison.mp3`（ファンタジー09「闇に眠る場所」，Ch.06 結晶監牢地圖）
  - `battle_rival` → `bgm_battle_rival.mp3`（ファンタジー15「駆け抜ける戦場の嵐」，宿敵交戰與 Ch.03–04 戰鬥）
- **尚待後續單日配額重置補齊**：
1. `story_school`：Ch.00 聖櫻高校夕陽日常與「教室的殘響」回憶插播（鋼琴＋木吉他）。
2. `story_dark`：陰謀揭露／靈魂熔爐真相／奴隸魔紋對峙（低音弦樂懸念）。
3. `map_act3`：第三幕北伐與冬季帝都決戰（Ch.10–13）悲壯史詩地圖曲。
4. `battle_zero`：Ch.10 初代魔王神無月 弦專屬終戰曲。
5. `battle_seraphim`：Ch.14 最終 Boss 教皇塞拉菲姆三階段管弦合唱曲。
6. `finale_dawn_resonance`：Ch.14 專屬合體技高昂管弦＋合唱終結曲（按下金色指令即 300ms 切入，跨 `2.2s` 全白閃屏延續至地圖教皇消散完畢才淡出）。
7. `ending_a`／`ending_b`／`ending_c`：三大結局與後日談跑馬燈片尾曲——其中 **`ending_b` 定調為「蒼涼民謠／弦樂黃昏卸甲曲」**（對應結局 B《無王之土》舊土荒原黃昏炊煙，不再為校園風；實裝 `.mp3` 前維持 `bgmLogic.ts` fallback `'ally_death'`）。
8. 額外分章一般戰鬥變奏曲（4 首，目前 Ch.01–06 已依章節分派 `bgm_battle`／`bgm_battle_enemy`／`bgm_battle_rival`）。

## 三、SE 跨平台格式遷移、響度標準與公倉授權合規（P0 定案）

1. **SE 格式遷移定案（✅ 已於 W3B-04 完工，解決 iOS Safari 全面無聲地雷）**：
   - 現行 43 個音效原採 Ogg Vorbis（`.ogg`），**iOS Safari／Apple WebKit 原生不支援 Ogg Vorbis**。
   - **已實裝方案**：透過 `scripts/convert-se-mp3.mjs` 全量轉檔為外部 **`public/assets/audio/se_*.mp3`**（43 檔），並全面改採 Web Audio **`GainNode`** 獨立控音（解決 iOS `HTMLAudioElement.volume` 唯讀問題）＋`visibilitychange` 切頁靜音＋設定選單音量滑桿與標題頁 Credits 彈窗。
   - 現行 `src/assets/audioSe.ts` 中未接線之死檔 `se_chant.ogg` 待下批清理。
2. **響度分級與人耳試聽驗收**：
   - BGM 統一 **`-16.0 LUFS` / `-1.5 dBTP`**（解決現有 -16 與 -16.5 混用）；SE 分級：UI 操作 `-18 LUFS`、一般攻擊／腳步 `-14 LUFS`、必殺／暴擊爆發 `-11 LUFS`（母帶峰值紅線 `≤ -2.3 dB`，詳見 §八）。
   - 所有新選與既有音檔（含標記「僅依曲名／波形挑選、未實聽」之項目）上架前必須經**人耳試聽驗收**。
3. **Public Repo 授權再配布合規方案與 Credit 規範**：
   - 本專案 Repo 已公開（Public），而魔王魂與効果音ラボ條款明載**「禁止將素材本身再配布」**。
   - **合規處理原則**：① 遊戲內標題畫面「製作名單／Credit」按鈕與片尾明確標示 `音楽：魔王魂（森田交一）／効果音：魔王魂・効果音ラボ`；② 若專案持續維持 Public Repo，正式發布前應將受「禁止再配布」限制的第三方原始／base64 音檔移出公開版本庫（改採 **CC0／CC-BY 授權曲目**、自有原創外包音檔，或置於私有打包環境／編譯期注入），不在公開原始碼中提供第三方音源直接提取。
4. **待補新 SE 鍵清單**：冰結（`se_ice`）、封印鎖鏈（`se_seal`）、鞭擊破空（`se_whip`）、歌姬聲波（`se_song`）、盜取（`se_steal`）、偽神審判鐘聲（`se_bell`）、步兵／重甲腳步、飛馬／飛龍振翅、轉職成功音、開箱開鎖音、武器破損警告音、復活藥水復甦音（`se_revive`），以及 **Ch.14 合體技專屬 4 鍵**：`combo_array_resonance`（陣型共鳴水晶長鳴）、`barrier_zero_block`（結界彈反重鐘）、`combo_relay_whoosh`（慢放低沉破空）、`finale_dawn_shatter`（壓軸星界碎裂爆響）。

## 四、新音樂／音效來源鐵律（2026-12-26 總監定案，Ch.02–14 強制）

1. **唯一指定來源**：所有新增／替換的 BGM 與 SE，一律先至 **魔王魂 https://maou.audio/**（作曲：森田交一）挑選真實音檔；魔王魂無合適素材時才可評估其他免費授權來源（如効果音ラボ、DOVA-SYNDROME），並須在授權紀錄註明改用原因。
2. **禁止合成替代**：嚴禁以 Web Audio 合成（oscillator／noise buffer 拼湊旋律或音效）替代真實音檔，含「暫時佔位」「先合成之後再換」；合成 BGM 已於 #16 刪除，不得退回。戰場環境底噪（`warAmbience`）為既有低音量氛圍層，不在此限，但不得擴充為旋律／打擊音效來源。
3. **下載不可用時停項回報**：若魔王魂音檔無法下載（站台限制、格式不符、需人工操作），停下該音訊項目，回報預期檔名／路徑／格式／曲目名與試聽連結，由總監提供檔案；不得自行合成、不得用其他作品原曲、不得靜默跳過假裝完成。
4. **授權紀錄必填**：每首新 BGM／每個新 SE 入庫同批更新 `public/assets/audio/LICENSES_AUDIO.md` 與本檔總表，至少記錄：情境鍵／SE 鍵、曲名（原文）、來源站與曲目頁 URL、作者、授權條款重點（商用／改編／再配布限制）、下載日期、裁切／循環／響度處理（LUFS）。無授權紀錄的音檔不得推送。
5. **試聽驗收**：新曲／新 SE 交付時附曲名、來源與試聽連結供總監親自試聽把關；未實聽者明標「僅看波形／規格未實聽」，不得宣稱已驗收。響度依 §三標準（BGM -16.0 LUFS／-1.5 dBTP，SE 分級）。
6. **標題畫面不顯示音樂來源**：依總監既定指示，標題畫面不放音樂來源 credit；授權標示於製作名單／片尾與授權紀錄檔（見 §三.3 合規原則），公開 repo 再配布限制處理依 §三.3。
7. **入庫路徑（對齊 4A 新舊分治）**：既有 10 首 BGM 與 SE base64 源維持存於 `src/assets/audio*.ts`／`audioSe.ts`，build 由 `scripts/extract-assets.mjs` 解碼至 `assets/audio/*`；**所有新增 BGM 一律直接置於外部 `public/assets/audio/*.mp3`（嚴禁寫入 >8 KB base64 至 `.ts`）**；SE 改動後必跑 `node scripts/convert-se-mp3.mjs` 同步全 43 個 `.mp3`；runtime 禁 import base64 源，缺檔靜默降級不中斷。

## 五、Ch.00～Ch.14 全 15 章逐章 BGM 分配表（2026-12-27 定案，告別全篇同曲）

> 原則：依章節情緒與三幕遞進分派專屬情境鍵；擴充曲目未下載入庫前，由 `src/audio/bgmLogic.ts` 的 `resolveCueBgm()` 自動降級至最貼近氣氛的既有真實曲目（絕不靜默、不退回合成、不讓焦土撤退關播明朗冒險曲）。

| 章節 | 氣氛定調 | 過場／軍議 BGM | 我方地圖 BGM | 敵方地圖 BGM | 一般戰鬥 BGM | Boss／宿敵／高潮 BGM |
|---|---|---|---|---|---|---|
| **Ch.00 序章《最後的班會與白光》** | 校園夕陽 → 白光殘酷分流 | `story_school` → `story_dark` | —（純劇情） | — | — | — |
| **Ch.01 邊境要塞突圍**（已封存） | 破曉起義・明朗冒險 | `prep` | `map_player`（`bgm_map.mp3`） | `map_enemy` | `battle_player`（`bgm_battle.mp3`）／`battle_enemy` | `battle_boss`（葛雷姆） |
| **Ch.02 焦土與叛旗** | 火海焚村・緊急救人撤退 | `story_dark` → `map_urgent` | `map_urgent`（`bgm_map_urgent.mp3`） | `map_enemy` | `battle_enemy`（`bgm_battle_enemy.mp3`） | `battle_rival`（黑羽司 Turn 5 追擊） |
| **Ch.03 血色礦坑** | 地下礦道・礦工處決倒數 | `story_dark` | `map_underground`（`bgm_map_underground.mp3`） | `map_enemy` | `battle_rival`（`bgm_battle_rival.mp3`） | `battle_boss`（維克托） |
| **Ch.04 黎明堡之夜** | 夜戰守城・宿敵 #2 初現 | `prep` → `story_dark` | `map_night`（`bgm_map_night.mp3`） | `map_enemy` | `battle_rival`（`bgm_battle_rival.mp3`） | `battle_boss`（瑪爾斯）／`battle_rival`（霧島朔） |
| **Ch.05 斷罪的十字路** | 第二幕開幕・三方混戰護送 | `prep` | `map_act2`（`bgm_map_act2.mp3`） | `map_enemy` | `battle_player`（`bgm_battle.mp3`）／`battle_enemy` | `battle_boss` |
| **Ch.06 聖痕的真相** | 潛行救俘 → 靈魂熔爐超載 | `story_dark` | `map_prison`（`bgm_ch06_prison.mp3`） | `map_enemy` | `battle_enemy`（`bgm_battle_enemy.mp3`） | `battle_boss`／`battle_rival`（奧蕾莉亞） |
| **Ch.07 舊土的鐵騎** | 騎兵大道防線・舊土覺醒 | `prep` | `map_act2` | `map_enemy` | `battle_player`／`battle_enemy` | `battle_boss`（葛雷姆伏筆回收） |
| **Ch.08 雙星墜落・大平原會戰** | 血色黃昏大型會戰・雙宿敵 | `story_dark` | `map_act2` | `map_enemy` | `battle_player`／`battle_enemy` | `battle_rival`（黑羽司＆霧島朔） |
| **Ch.09 黎明堡陷落與反擊** | 基地陷落救援 → 立國反擊 | `map_urgent` → `victory` | `map_urgent` → `map_act2` | `map_enemy` | `battle_player`／`battle_enemy` | `battle_boss` |
| **Ch.10 焦土的彼端** | 第三幕北伐・霧島朔終局＋初代魔王 | `story_dark` | `map_act3` | `map_enemy` | `battle_player`／`battle_enemy` | `battle_rival`（朔）→ `battle_zero`（神無月弦） |
| **Ch.11 鐵血的誓約** | 冬季要塞炮台・宿敵 #3 決斷 | `prep` | `map_act3` | `map_enemy` | `battle_player`／`battle_enemy` | `battle_rival`（瓦爾哈特）／`battle_boss`（蓋烏斯） |
| **Ch.12 碎裂的誓言** | 白銀長橋決戰・點名簿解咒 | `story_dark` → `story_school`（栞現身） | `map_act3` | `map_enemy` | `battle_player`／`battle_enemy` | `battle_rival`（黑羽司過載＆說得） |
| **Ch.13 虛偽的聖光** | 帝都聖堂・宿敵 #4 奧蕾莉亞 | `story_dark` | `map_act3` | `map_enemy` | `battle_player`／`battle_enemy` | `battle_rival`（奧蕾莉亞） |
| **Ch.14 破曉之劍，抑或歸鄉之門** | 熔爐中樞終戰・三階段合體技・新三結局 | `story_dark` → `ending_a/b/c` | `map_finale` | `map_enemy` | `battle_player`／`battle_enemy` | `battle_seraphim`（三階段）＋`finale_dawn_resonance`（合體技處決） |

> 新增 4 首特化地圖情境鍵（與 §二 原 8 組共 12 組擴充曲）：`map_urgent`（焦土撤退／倒數危機）、`map_underground`（血色礦坑地下壓迫）、`map_night`（夜戰守城／潛行滲透）、`map_finale`（終章神殿決戰）。

## 六、7 大氣氛 → BGM＋環境音＋過場音效（SE Cue）與選曲指引

| 氣氛代號 | 適用橋段 | 目標 BGM（未補檔自動降級） | 建議環境音層 | 過場／事件 SE Cue（`DialogueLine.sfx`） | 魔王魂／効果音ラボ優先挑選分類 |
|---|---|---|---|---|---|
| `school` | Ch.00 聖櫻高校、Ch.12 栞舉點名簿回憶 | `story_school`（降級 `battle_heal`） | 夕陽微風／教室安靜底噪 | 學校鐘聲（`se_bell`）、白光轉移（`se_magic_burst`） | 魔王魂：ピアノ／アコースティック |
| `scorched_escape` | Ch.02 焦土焚村、Ch.09 陷落救援、Ch.10 焦土 | `map_urgent`（降級 `map_enemy`） | 火焰燃燒劈啪＋遠方號角 | 警戒號角（`phaseHorn`）、火焰灼燒（`fire`）、馬蹄急奔（`hoofbeat`） | 魔王魂：オーケストラ／バトル；効果音ラボ：火・警報 |
| `dark_conspiracy` | Ch.01 地窖方尖碑、Ch.06 靈魂熔爐、魔紋發作 | `story_dark`（降級 `map_enemy`） | 低頻符文嗡鳴 | 暗黑魔紋（`magicDark`）、封印鎖鏈（`se_seal`） | 魔王魂：オーケストラ暗調／ダンジョン |
| `night_stealth` | Ch.04 黎明堡之夜、Ch.06 前 2 回合潛行 | `map_night`（降級 `map_enemy`） | 夜風蟲鳴 | 輕步潛行（`move`）、開鎖開柵（`se_unlock`）、警戒鼓（`phaseDrum`） | 魔王魂：ダンジョン／ミステリー；効果音ラボ：金屬開鎖 |
| `underground_mine` | Ch.03 血色礦坑、礦工處決倒數 | `map_underground`（降級 `map_enemy`） | 洞窟回音／礦車鐵軌 | 金屬撞擊（`clash`）、重步（`se_heavy_step`）、警報號角（`phaseHorn`） | 魔王魂：ダンジョン；効果音ラボ：洞窟・金屬 |
| `epic_rival` | Ch.08 大平原、Ch.10–13 四大宿敵對決與說得 | `map_act2/3`＋`battle_rival`（降級 `battle_boss`） | `warAmbience` 戰場低噪 | 馬蹄衝鋒（`hoofbeat`）、戰鼓（`phaseDrum`）、解咒碎鏈（`se_seal`／`ding`） | 魔王魂：オーケストラ／戦闘曲（疾走・悲壯） |
| `sacred_finale` | Ch.10 神無月弦、Ch.14 教皇偽神審判＋合體技、新三結局 | `map_finale`＋`battle_zero/seraphim`＋`finale_dawn_resonance`＋`ending_a/b/c`（降級 `battle_boss`／`victory`） | 聖堂共鳴 | 聖堂巨鐘（`se_bell`）、`combo_array_resonance`、`barrier_zero_block`、`combo_relay_whoosh`、`finale_dawn_shatter`、光塵消散（`magicBurst`） | 魔王魂：オーケストラ合唱／ピアノ終曲／民謠弦樂（`ending_b`） |

## 七、對話行音訊 Cue 規格（`DialogueLine.bgm`／`DialogueLine.sfx`）

- `data/dialogues/*.json` 每一行除 `bg`（切場景圖）外，支援可選欄位：
  - `bgm?: string`：切換過場背景音樂（支援全部 10 首既有鍵與 14 個擴充鍵，由 `resolveCueBgm()` 安全解析並自動降級，不卡頓、不報錯）。
  - `sfx?: string`：該台詞出現當下播放一次演出音效（由 `playCueSfx()` 解析 `SE_FILE` 鍵名或 `se_*` 別名，缺檔靜默略過）。
- 實裝範例：`data/dialogues/ch02_opening.json`（景 1 `story_dark` → 景 2 焦土火海 `map_urgent`＋`phaseHorn`）與 `data/dialogues/ch02_tsukasa_arrive.json`（黑羽司登場 `battle_rival`＋`hoofbeat`）。

## 八、無縫循環、防掉音與武器打擊音效母帶規範（2026-12-30 PR #84 實戰鐵律）

1. **Gapless 無縫循環引擎（`src/audio/sfx.ts`＋`src/audio/bgmLogic.ts`）**：
   - BGM 優先採 Web Audio `AudioBufferSourceNode` 雙槽無縫循環（保留 `HTMLAudioElement` 降級備援），播放前透過 `findSeamlessLoopBounds()` 偵測並去除 MP3 encoder 首尾靜音 padding（首 ≤ 0.16s、尾 ≤ 0.08s，門檻 0.004）且吸附最近零交越點（zero-crossing），根除 `<audio loop>` 接縫頓卡與爆音。
2. **非同步切曲防掉音競態守衛**：
   - 以 `bgmGen` 世代計數防止解碼競態導致舊曲覆蓋新曲；每次切曲強制清理殘留 `duckHeld`／`allyDeathTimer` 並執行 `setBgmVol(1, 30)` 復位音量，杜絕戰後或陣亡後回地圖靜音。
   - 切曲同步寫入 `document.body.dataset.bgm`（情境鍵）與 `document.body.dataset.bgmTrack`（實際 MP3 檔名），並支援 `setBgmChapter()`／`preloadBgmTrack()`。
3. **SE 母帶壓製與 Web Audio 柔化總線紅線**：
   - 重壓縮／母帶處理任何 SE 時，**嚴禁開啟 `ffmpeg alimiter` 自動增益**（強制指定 `alimiter=limit=0.72:level=disabled`），所有戰鬥打擊 SE 峰值須鎖定 **`≤ -2.3 dB`**；改檔後必跑 `node scripts/convert-se-mp3.mjs` 重新產出全部 43 檔 `.mp3`。
   - Web Audio SE 總線常駐去刺耳柔化鏈：`BiquadFilterNode` peaking `4.5kHz -4.5dB` → highshelf `6.5kHz -4.0dB` → `DynamicsCompressorNode` 軟限制器。
4. **武器打擊音效分流紅線（`BattleScene.onHit()`）**：
   - 依實際武器推導 `hitKind`（`bow` / `magic` / `hammer` / `axe` / `lance` / `sword`）：**弓箭與魔法嚴禁播放 `sfx.clash()` 或 `sfx.impact()`**；槌／斧／槍略過金屬 `clash`；劍擊使用已柔化之 `clash`＋`impact`。
   - 將 `ev.effective` 特效提示與格擋盾擊音效（`if (guarded)`）完全解耦，避免特效武器誤播格擋金屬音。
5. **魔王魂下載配額與試聽標記實務**：
   - 魔王魂免費訪客每日每 IP 上限 **5 首下載（JST 00:00 重置，嚴禁繞過限制）**。
   - 尚未經人耳實聽之新下載曲目一律明標「未實聽（僅依曲名／波形挑選）」並附官方 `maou.audio` 試聽頁 URL。
