# Ch.06 音訊授權登記草稿（AUDIO_LICENSE_ADDENDUM）

> 草稿用途：供主程合併進 `public/assets/audio/LICENSES_AUDIO.md` 與
> `docs/BGM_TRACKS.md` 總表。本檔不取代既有 LICENSE 檔，外包未改動既有授權檔。
> 音樂素材：魔王魂 https://maou.audio/ （作曲：森田交一）
> 下載日期：2026-12-30。官方流程：曲頁 `data-dl-id` →
> POST https://maou.audio/api/download {id, file, ext}（同源 cookie）→
> 回傳 `/sound/...` 路徑，帶 Referer 下載（無 Referer 回 403）。
> 訪客額度當日已用 2/5（BGM 1＋SE 1，日本時間 0 時重置）。
> **未實聽**：選曲依官方分類／曲名／說明與波形能量分析，未經人耳試聽，
> 請總監依下方曲目頁連結親自試聽把關（BGM_TRACKS §四.5）。

## 魔王魂 利用規約重點（沿用 LICENSES_AUDIO.md 2026-12-18 確認版，https://maou.audio/rule/ ）

- 全曲無料、商用・非商用問わず無料。YouTube 収益化、TV、ゲーム販売 OK。
- 改変・加工 OK（キー・テンポ・アレンジ・切り貼り自由）。
- 報告・登録不要。クレジット表記は必須ではないが推奨：「音楽：魔王魂」。
- 禁止：①冒稱自作（JASRAC 登録含む）②素材本身再配布・販売（遊戲內組込 OK）
  ③AI によるアレンジ・AI 学習への利用。
- 本批次僅作遊戲內 BGM/SE 組込、循環裁切與音量調整，未再配布素材本身。
  公開 repo 再配布合規處理依 BGM_TRACKS §三.3（主程／總監定案）。

## 新增音檔（Ch.06 子任務 E）

| File（交付路徑） | 情境／SE 鍵（待主程登記） | 魔王魂 曲名（原文） | Source page（試聽） | Direct file | 處理 |
|---|---|---|---|---|---|
| `ch06-assets/public/assets/audio/bgm_ch06_prison.mp3` | 建議登記為 Ch.06 監牢地圖／過場曲（對應 BGM_TRACKS §五 Ch.06 `story_dark`／`map_night` 擴充鍵，或新增專屬鍵由主程裁定） | ファンタジー09「闇に眠る場所」 | https://maou.audio/bgm_fantasy09/ | 官方 /api/download → /sound/bgm/maou_bgm_fantasy09.mp3 | 原曲 112.2s（160kbps）；官方說明「ややホラーな探索BGM」、ダンジョン分類。裁 0:50–1:42（52s 高能量段，避尾段靜音），尾 4s qsin crossfade 入頭成 48.0s loop；ffmpeg loudnorm 兩段式 I=-16／TP=-1.5＋微調，實測 **-15.99 LUFS／TP -6.28 dBTP**；MP3 128kbps 44.1kHz stereo，769,088 bytes |
| `ch06-assets/public/assets/audio/se_song.ogg` | `se_song`（BGM_TRACKS §三.4 待補 SE 鍵「歌姬聲波」；待主程於 `src/audio/sfx.ts` SE_FILE 登記 `song: 'se_song.ogg'`，對話 cue `se_song` 即可解析） | マジカル25（魔法）「しゃーーきらきらー」 | https://maou.audio/se_magical25/ | 官方 /api/download → /sound/se/maou_se_magical25.mp3 | 原檔 2.71s；裁 0–1.8s（主體琶音閃爍段，尾音衰減），fade in 10ms／fade out 250ms，峰值正規化至約 -3dB（實測 max -3.3dB）；Ogg Vorbis q5 44.1kHz stereo，38,307 bytes。註：此素材舊版曾作 se_charge（2026-12-19 已被効果音ラボ「パワーチャージ」取代，現行未使用），本次以歌姬聲波用途重新採用，未與現行 SE 重複 |

## 選曲說明（未實聽）

- `bgm_ch06_prison`：自魔王魂 BGM「ダンジョン」場景分類
  （https://maou.audio/bgm/?scene=%E3%83%80%E3%83%B3%E3%82%B8%E3%83%A7%E3%83%B3 ）
  挑選；ファンタジー09「闇に眠る場所」為該分類人気曲，官方說明為
  稍帶恐怖感的探索 BGM，貼合聖痕監牢潛行／靈魂熔爐氛圍。備選（未下載）：
  ファンタジー07「深層で見た太陽」https://maou.audio/bgm_fantasy07/ 、
  オーケストラ16「ピラミッド」https://maou.audio/bgm_orchestra16/ 。
- `se_song`：魔王魂無女聲歌唱類 SE（ボイス分類為人聲喊叫／動物鳴聲），
  楽器音分類亦無豎琴琶音；チャイム系為館內廣播／學校鐘聲、ジングル系為
  當選／車站風格，皆不合歌姬聲波。故選魔法分類マジカル25
  「しゃーーきらきらー」（清亮閃爍琶音感）作歌姬再行動聲波。備選（未下載）：
  マジカル09「詠唱中」https://maou.audio/se_magical09/ 。
  若總監試聽後不合，依 BGM_TRACKS §四.3 停項換曲，**嚴禁合成替代**。

## 待主程登記清單（外包未改 src/）

1. BGM：將 `bgm_ch06_prison.mp3` 入庫（base64 文字源 `src/assets/audio*.ts`
   或外部檔，依現行 #26-B 模式），並於 `bgmLogic.ts` 登記情境鍵／
   `resolveCueBgm` 對應；對話 JSON 目前使用既有安全降級鍵
   `story_dark`／`map_night`／`battle_boss`／`battle_rival`／`victory`
   （未知鍵如 `bgm_ch06_prison` 會被 resolveCueBgm 回 null 不切曲，
   故未直接寫入 JSON）。
2. SE：`sfx.ts` SE_FILE 新增 `song: 'se_song.ogg'`（琴音歌姬再行動時播放）。
3. 背景圖鍵：對話 JSON 使用 `ch06PrisonGate`／`ch06FurnaceCore`，
   待主程於背景登記表新增對應 WebP。
4. 合併本草稿進 `public/assets/audio/LICENSES_AUDIO.md` 與
   `docs/BGM_TRACKS.md` 總表後，本 addendum 可刪除。
