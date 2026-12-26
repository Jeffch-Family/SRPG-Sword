# 音樂與音效總規格（BGM_TRACKS — 現行 10 首 BGM＋15 章擴充＋SE 跨平台與授權合規）

狀態機：`title` / `prep` / `victory` / `map_player` / `map_enemy` / `battle_player` / `battle_enemy` / `battle_boss` / `battle_heal` / `ally_death`。判定與切曲規則在 `src/audio/bgmLogic.ts`，引擎在 `src/audio/sfx.ts`。
#16 Web Audio 合成 BGM 已刪除，嚴禁退回合成。授權明細見 `public/assets/audio/LICENSES_AUDIO.md`。

## 一、現行已實裝 10 首 BGM 完整總表（補齊原漏列之 5 首）

音樂素材現行試玩來源：魔王魂 https://maou.audio/ （作曲：森田交一）

| 情境鍵 | 用途 | 曲目／來源 | 內嵌模組 | 備註 |
|---|---|---|---|---|
| `title` | 標題畫面 | 魔王魂（見 `LICENSES_AUDIO.md`） | `src/assets/audio.ts` | 原漏列，補齊 |
| `prep` | 據點整備／軍議 | 魔王魂（見 `LICENSES_AUDIO.md`） | `src/assets/audio.ts` | 原漏列，補齊 |
| `victory` | 過關勝利結算 | 魔王魂（見 `LICENSES_AUDIO.md`） | `src/assets/audio.ts` | 原漏列，補齊 |
| `map_player` | 我方階段地圖 | 魔王魂 ファンタジー13（見 `LICENSES_AUDIO.md`） | `src/assets/audio2.ts` | 原漏列，補齊；後續分幕替換見 §二 |
| `battle_player` | 我方進攻戰鬥 | 魔王魂（見 `LICENSES_AUDIO.md`） | `src/assets/audio2.ts` | 原漏列，補齊 |
| `map_enemy` | 敵方階段地圖 | オーケストラ10「エデンの園」 | `src/assets/audio3.ts` | 原曲 0:18–1:04，46s（裁慢前奏 18s） |
| `battle_enemy` | 敵方危機戰 | オーケストラ21「新たな危険」 | `src/assets/audio3.ts` | 原曲 0:16–1:04，48s（裁前奏 16s） |
| `battle_heal` | 治療演出 | オーケストラ15「他が為に」 | `src/assets/audio3.ts` | 原曲 0:00.6–0:45，44.4s |
| `battle_boss` | Boss 戰 | オーケストラ11「魔王の魂」 | `src/assets/audio2.ts` | 保留既有真實曲 |
| `ally_death` | 我方陣亡輓歌 | ピアノ22「悲しみのモノクロ」 | `src/assets/audio4.ts` | 48s 循環（尾 4s crossfade）、-16.5 LUFS |

流程（`ally_death`）：我方具名致命傷→戰 BGM 180ms 淡靜留白→冷灰壓暗 alpha.24→遺言＋哀傷曲→銀白粒消散 650ms；隊友回地圖 600ms 淡出恢復地圖曲；**蒼真（或章節強制敗北主角）**陣亡持續伴隨敗北畫面（已修正舊名「凱」）。敵方具名陣亡不播，只 duck 至 40%。

## 二、全 15 章新增曲目規劃（待補清單）

現行僅單套地圖／戰鬥曲無法撐起三幕 14 章情緒曲線，後續分批補齊下列 8 種情境曲（循環長度目標 **90–120 秒**，降低長戰棋關卡聽覺疲勞）：
1. `story_school`：Ch.00 聖櫻高校夕陽日常與「教室的殘響」回憶插播（鋼琴＋木吉他）。
2. `story_dark`：陰謀揭露／靈魂熔爐真相／奴隸魔紋對峙（低音弦樂懸念）。
3. `map_act2`：第二幕焦土三國志（Ch.05–09）厚重行軍地圖曲。
4. `map_act3`：第三幕北伐與冬季帝都決戰（Ch.10–13）悲壯史詩地圖曲。
5. `battle_rival`：4 大宿敵交鋒與說得專用悲壯決鬥曲。
6. `battle_zero`：Ch.10 初代魔王神無月 零專屬終戰曲。
7. `battle_seraphim`：Ch.14 最終 Boss 教皇塞拉菲姆雙階段管弦合唱曲。
8. `ending_a`／`ending_b`／`ending_c`：三大結局與後日談跑馬燈片尾曲。

## 三、SE 跨平台格式遷移、響度標準與公倉授權合規（P0 定案）

1. **SE 格式遷移定案（解決 iOS Safari 全面無聲地雷）**：
   - 現行 43 個音效採 Ogg Vorbis（`.ogg`），**iOS Safari／Apple WebKit 原生不支援 Ogg Vorbis**。
   - **正式定案**：後續批次與行動端打包前，SE 全面遷移為 **`.m4a`（AAC-LC 96–128kbps）或 `.mp3`（128kbps）** 跨平台通用格式（Web Audio `decodeAudioData` 全瀏覽器支援，同時修正無縫循環點，避免 `<audio loop>` MP3 編碼器靜音停頓）。
   - 現行 `src/assets/audioSe.ts` 中未接線之死檔 `se_chant.ogg` 待下批清理。
2. **響度分級與人耳試聽驗收**：
   - BGM 統一 **`-16.0 LUFS` / `-1.5 dBTP`**（解決現有 -16 與 -16.5 混用）；SE 分級：UI 操作 `-18 LUFS`、一般攻擊／腳步 `-14 LUFS`、必殺／暴擊爆發 `-11 LUFS`。
   - 所有新選與既有音檔（含原標記「僅看波形未實聽」之 6 筆）上架前必須經**人耳試聽驗收**。
3. **Public Repo 授權再配布合規方案與 Credit 規範**：
   - 本專案 Repo 已公開（Public），而魔王魂與効果音ラボ條款明載**「禁止將素材本身再配布」**。
   - **合規處理原則**：① 遊戲內標題畫面「製作名單／Credit」按鈕與片尾明確標示 `音楽：魔王魂（森田交一）／効果音：魔王魂・効果音ラボ`；② 若專案持續維持 Public Repo，正式發布前應將受「禁止再配布」限制的第三方原始／base64 音檔移出公開版本庫（改採 **CC0／CC-BY 授權曲目**、自有原創外包音檔，或置於私有打包環境／編譯期注入），不在公開原始碼中提供第三方音源直接提取。
4. **待補新 SE 鍵清單**：冰結（`se_ice`）、封印鎖鏈（`se_seal`）、鞭擊破空（`se_whip`）、歌姬聲波（`se_song`）、盜取（`se_steal`）、偽神審判鐘聲（`se_bell`）、步兵／重甲腳步、飛馬／飛龍振翅、轉職成功音、開箱開鎖音、武器破損警告音、復活藥水復甦音（`se_revive`）。
