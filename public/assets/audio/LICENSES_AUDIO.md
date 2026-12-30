# Audio Licenses / 音檔授權記錄

音楽：魔王魂（作曲：森田交一）— https://maou.audio/
（舊網址 maoudamashii.jokersounds.com 已轉至 maou.audio；分類頁
https://maou.audio/category/bgm/ 、https://maou.audio/category/se/ ）

Downloaded 2026-12-18 from 魔王魂. No copyrighted game music/SE
(e.g. TearRing Saga) was used or copied; the reference video was used
only as a mood/volume reference.

## 魔王魂 利用規約（2026-12-18 確認，https://maou.audio/rule/ ）

- 全曲無料、商用・非商用問わず無料。YouTube 収益化、TV、ゲーム販売 OK。
- 改変・加工 OK（キー・テンポ・アレンジ・切り貼り自由）。
- 報告・登録不要。クレジット表記は必須ではないが推奨：「音楽：魔王魂」
  （本ゲームは本ファイルに表記）。
- 禁止は3つだけ：①「自分が作った」と偽ること（JASRAC 登録含む）
  ②曲そのものを素材として再配布・販売すること（ゲームへの組み込みは OK）
  ③AI によるアレンジ・AI 学習への利用。
- 本プロジェクトでは曲をゲーム内 BGM/SE として組み込み、ループ用に
  切り貼り・音量調整のみ行った。素材としての再配布はしない。

## 効果音ラボ 規約（2026-12-18 確認，https://soundeffect-lab.info/agreement/ ）

商用無料、クレジット・リンク不要、改変可、再配布禁止・直リンク禁止・
AI 学習禁止。本ゲームは SE をゲーム内に埋め込み（base64 / 同梱ファイル）
再生するのみで、素材単体の再配布・直リンクはしない。

## Processing (all files, ffmpeg)

- BGM: trimmed to a loop segment; tail crossfaded (qsin, 4 s) into head
  for seamless looping, `loudnorm` I=-16 LUFS / TP=-1.5 dBTP,
  MP3 128 kbps 44.1 kHz stereo (embedded base64 copy re-encoded 96 kbps).
- SE: trimmed, 60 ms fade-out, peak-normalized per file,
  Ogg Vorbis q4 44.1 kHz. SE selection by category + spectral analysis
  (dominant frequency / duration); not auditioned by ear — user to confirm.

## BGM

| File | 魔王魂 曲名 | Source page | Direct file | Segment |
|---|---|---|---|---|
| bgm_title.mp3 | オーケストラ06「大聖堂」 | https://maou.audio/bgm_orchestra06/ | 官方 /api/download → /sound/bgm/maou_bgm_orchestra06.mp3 | 0:02–0:50, 44 s loop（2026-12-19 重選替換） |
| bgm_prep.mp3 | オーケストラ25「神々の試練」 | https://maou.audio/bgm_orchestra25/ | 官方 /api/download → /sound/bgm/maou_bgm_orchestra25.mp3 | 0:28–1:20, 48 s loop（2026-12-19 重選替換） |
| bgm_map.mp3 | ファンタジー13「新たな大地」 | https://maou.audio/bgm_fantasy13/ | 官方 /api/download → /sound/bgm/maou_bgm_fantasy13.mp3 | 1:05–1:57, 48 s loop（2026-12-19 重選替換） |
| bgm_battle.mp3 | オーケストラ24「crisis」 | https://maou.audio/bgm_orchestra24/ | 官方 /api/download → /sound/bgm/maou_bgm_orchestra24.mp3 | 0:54–1:46, 48 s loop（2026-12-19 重選替換） |
| bgm_boss.mp3 | オーケストラ11「魔王の魂」 | https://maou.audio/bgm_orchestra11/ | 官方 /api/download → /sound/bgm/maou_bgm_orchestra11.mp3 | 5:15–6:07, 48 s loop（2026-12-19 重選替換，全曲約7分裁高潮段） |
| bgm_victory.mp3 | ファンタジー06「新世界へ」 | https://maou.audio/bgm_fantasy06/ | 官方 /api/download → /sound/bgm/maou_bgm_fantasy06.mp3 | 0:20–1:04, 40 s loop（2026-12-20 上限重置後補下載替換） |
| bgm_map_enemy.mp3 | オーケストラ10「エデンの園」 | https://maou.audio/bgm_orchestra10/ | 官方 /api/download → /sound/bgm/maou_bgm_orchestra10.mp3 | 0:18–1:04, 46 s loop（2026-12-24 #17 下載；裁慢前奏18s） |
| bgm_battle_enemy.mp3 | オーケストラ21「新たな危険」 | https://maou.audio/bgm_orchestra21/ | 官方 /api/download → /sound/bgm/maou_bgm_orchestra21.mp3 | 0:16–1:04, 48 s loop（2026-12-24 #17 下載；裁前奏16s） |
| bgm_battle_heal.mp3 | オーケストラ15「他が為に」 | https://maou.audio/bgm_orchestra15/ | 官方 /api/download → /sound/bgm/maou_bgm_orchestra15.mp3 | 0:00.6–0:45, 44.4 s loop（2026-12-24 #17 下載；裁靜音0.6s） |

音楽素材：魔王魂 https://maou.audio/

## SE

All from 魔王魂 効果音 categories （システム音 / 戦闘効果音 / 魔法 / ワンポイント）.
Source page pattern: https://maou.audio/<slug>/ ,
direct file: https://maou.audio/dl/<slug>/maou_<slug>.mp3

| File | 魔王魂 slug | Category | Trim / peak |
|---|---|---|---|
| se_cursor.ogg | se_system17 | システム音 | 0.25 s, -6 dB |
| se_confirm.ogg | se_system16 | システム音 | 0.47 s, -4 dB |
| se_cancel.ogg | se_system07 | システム音 | 0.60 s, -4 dB |
| se_turn.ogg | se_system13 | システム音 | 0.47 s, -4 dB |
| se_move.ogg | se_system18 | システム音 | 0.29 s, -5 dB |
| se_sword_slash.ogg | se_battle09 | 戦闘効果音 | 0.37 s, -2 dB |
| se_whoosh.ogg | se_magic_wind02 | 魔法（風） | 0.65 s, -3 dB |
| se_clash.ogg | se_battle10 | 戦闘効果音 | 0.57 s, -1.5 dB |
| se_hit.ogg | se_battle06 | 戦闘効果音 | 0.39 s, -1.5 dB |
| se_crit.ogg | se_battle05 | 戦闘効果音 | 1.20 s, -1.5 dB |
| se_miss.ogg | se_battle11 | 戦闘効果音 | 0.21 s, -3 dB |
| se_magic.ogg | se_magical01 | 魔法 | 1.80 s, -2.5 dB |
| se_heal.ogg | se_chime10 | ワンポイント（チャイム） | 1.49 s, -3 dB |
| se_charge.ogg | se_magical25 | 魔法 | 1.60 s, -3 dB |
| se_cutin.ogg | se_system12 | システム音 | 0.94 s, -2 dB |
| se_levelup.ogg | se_jingle12 | ワンポイント（ジングル） | 2.17 s, -2.5 dB |
| se_ding.ogg | se_chime13 | ワンポイント（チャイム） | 0.40 s, -5 dB |
| se_coin.ogg | se_onepoint01 | ワンポイント | 0.80 s, -4 dB |
| se_death.ogg | se_magic_darkness01 | 魔法（闇） | 1.20 s, -2.5 dB |
| se_fanfare.ogg | se_jingle01 | ワンポイント（ジングル） | 4.50 s, -2.5 dB |

Previous OpenGameArt CC0 audio was fully replaced 2026-12-18.

## 階段2.0 必殺 SE 升級（2026-12-18）

- `se_cutin.ogg`：効果音ラボ「きらーん1（目が光る音）」
  https://soundeffect-lab.info/sound/anime/mp3/eye-shine1.mp3
  （分類頁 https://soundeffect-lab.info/sound/anime/ ），裁 1.15 s、
  highpass 900 Hz、loudnorm。規約 https://soundeffect-lab.info/agreement/
  商用無料・クレジット不要・改変可・再配布/直リンク/AI学習禁止；
  本遊戲僅嵌入播放，不直鏈、不再配布素材本身。
- `se_crit.ogg`：効果音ラボ「刀で斬る5（切れ味抜群の刀）」
  https://soundeffect-lab.info/sound/battle/mp3/katana-slash5.mp3
  疊加舊魔王魂 se_battle05 低通尾音與 55 Hz 低頻衝擊，裁 0.9 s。
- `se_charge.ogg`：魔王魂 se_magical24
  https://maou.audio/se_magical24/ ，裁 0.15–1.45 s 疊高四度層，
  能量聚集感（頻譜重心上升挑選，未實際聆聽）。

## 階段2.2 差異化武器/騎兵 SE（2026-12-18）

効果音ラボ（https://soundeffect-lab.info/ ，規約 https://soundeffect-lab.info/agreement/
商用無料・クレジット不要・改変可・再配布/直リンク/AI学習禁止；本遊戲僅嵌入播放）：
- `se_horse.ogg` 馬が走る1（土の上） https://soundeffect-lab.info/sound/animal/mp3/horse-dash1.mp3
- `se_sword.ogg` 剣で斬る1 https://soundeffect-lab.info/sound/battle/mp3/sword-slash1.mp3
- `se_lance.ogg` ナイフで突き刺す1（降調加工為槍刺） https://soundeffect-lab.info/sound/battle/mp3/knife-stab-1.mp3
- `se_axe.ogg` 斧で斬る1 https://soundeffect-lab.info/sound/battle/mp3/ax-slash-1.mp3
- `se_bow_draw.ogg` 弓を引き絞る1 https://soundeffect-lab.info/sound/battle/mp3/bow-draw1.mp3
- `se_bow.ogg` 弓矢を放つ https://soundeffect-lab.info/sound/battle/mp3/arrow-release1.mp3
- `se_arrow_hit.ogg` 弓矢が刺さる https://soundeffect-lab.info/sound/battle/mp3/arrow-pierce1.mp3
- `se_fire.ogg` 火炎魔法1 https://soundeffect-lab.info/sound/battle/mp3/magic-flame1.mp3
- `se_crit_boom.ogg` 必殺技ヒット（低通加工為低頻爆發） https://soundeffect-lab.info/sound/battle/mp3/super-arts-hit1.mp3
加工：ffmpeg 裁切、fade-out、loudnorm、Ogg Vorbis q4；線上版 base64 內嵌。

## SE 全面替換・新增（2026-12-19，効果音ラボ優先）

全 SE 改用効果音ラボ（https://soundeffect-lab.info/ ，規約
https://soundeffect-lab.info/agreement/ 商用無料・クレジット不要・
改変可・再配布/直リンク/AI学習禁止；本遊戲僅嵌入播放）。
加工：ffmpeg 依波形起音點裁切、fade in/out、戰鬥系 lowshelf 140Hz +4dB
與 compressor 厚實化、峰值正規化（-1〜-6 dB，見下表時長）、
Ogg Vorbis q5 44.1kHz；線上版 base64 內嵌於 `src/assets/audioSe.ts`，
與 `public/assets/audio/se_*.ogg` 同名同步。選音依官方名稱/說明與
波形分析（起音/峰值/RMS），未實際聆聽，使用者請依試聽頁把關。

| File | 効果音ラボ 素材名 | 試聽（分類頁） | 裁切/加工 |
|---|---|---|---|
| se_cursor.ogg | カーソル移動5（ゲーム系） | https://soundeffect-lab.info/sound/button/ | 0.18s |
| se_confirm.ogg | 決定ボタンを押す4（成功音） | https://soundeffect-lab.info/sound/button/ | 0.80s |
| se_cancel.ogg | キャンセル2 | https://soundeffect-lab.info/sound/button/ | 0.45s |
| se_move.ogg | カーソル移動1 | https://soundeffect-lab.info/sound/button/ | 0.20s |
| se_sword_slash.ogg | 剣で斬る2 | https://soundeffect-lab.info/sound/battle/ | 0.60s 厚實化 |
| se_whoosh.ogg | 剣の素振り2 | https://soundeffect-lab.info/sound/battle/ | 0.35s |
| se_clash.ogg | 剣で打ち合う3（地面が揺れる衝撃） | https://soundeffect-lab.info/sound/battle/ | 0.90s 厚實化 |
| se_hit.ogg | 打撃3＋必殺技ヒット低通層 | https://soundeffect-lab.info/sound/battle/ | 0.65s 厚實化 |
| se_crit.ogg | 刀で斬る5＋必殺技ヒット層 | https://soundeffect-lab.info/sound/battle/ | 0.75s 厚實化 |
| se_miss.ogg | パンチ素振り | https://soundeffect-lab.info/sound/battle/ | 0.14s |
| se_magic.ogg | 雷魔法3 | https://soundeffect-lab.info/sound/battle/ | 1.20s 厚實化 |
| se_heal.ogg | 回復魔法3（大回復） | https://soundeffect-lab.info/sound/battle/ | 1.80s |
| se_charge.ogg | パワーチャージ | https://soundeffect-lab.info/sound/battle/ | 0.95s 厚實化 |
| se_cutin.ogg | シャキーン3＋きらーん2層 | https://soundeffect-lab.info/sound/anime/ | 1.10s |
| se_levelup.ogg | レベルアップ | https://soundeffect-lab.info/sound/anime/ | 1.60s |
| se_ding.ogg | キラッ1（鉄琴） | https://soundeffect-lab.info/sound/anime/ | 0.55s |
| se_coin.ogg | アイテムを入手1（お金） | https://soundeffect-lab.info/sound/anime/ | 0.90s |
| se_death.ogg | 倒れる＋暗黒魔法低通層 | https://soundeffect-lab.info/sound/battle/ | 0.90s 厚實化 |
| se_turn.ogg | 和太鼓でドン | https://soundeffect-lab.info/sound/anime/ | 1.10s 厚實化 |
| se_fanfare.ogg | ラッパのファンファーレ | https://soundeffect-lab.info/sound/anime/ | 1.70s |
| se_horse.ogg | 馬が走る1（土の上） | https://soundeffect-lab.info/sound/animal/ | 0.88s起 1.40s 厚實化 |
| se_hoofbeat.ogg | 馬が走る2（道路の上） | https://soundeffect-lab.info/sound/animal/ | 1.88s起 1.00s 厚實化・連續節奏用 |
| se_sword.ogg | 剣で斬る1＋打撃3低通層 | https://soundeffect-lab.info/sound/battle/ | 0.70s 厚實化 |
| se_lance.ogg | ナイフで突き刺す3＋刀の素振り2層 | https://soundeffect-lab.info/sound/battle/ | 0.65s 厚實化 |
| se_axe.ogg | 斧で斬る2＋打撃3低通層 | https://soundeffect-lab.info/sound/battle/ | 0.85s 厚實化 |
| se_bow_draw.ogg | 弓を引き絞る2（長め） | https://soundeffect-lab.info/sound/battle/ | 0.90s起 1.10s |
| se_bow.ogg | 弓矢を放つ＋刀の素振り2層 | https://soundeffect-lab.info/sound/battle/ | 0.55s |
| se_arrow_hit.ogg | 弓矢が刺さる＋打撃3低通層 | https://soundeffect-lab.info/sound/battle/ | 0.50s 厚實化 |
| se_fire.ogg | 火炎魔法2（強烈な火炎放射） | https://soundeffect-lab.info/sound/battle/ | 1.10s 厚實化 |
| se_crit_boom.ogg | 必殺技ヒット＋爆発2低通層 | https://soundeffect-lab.info/sound/battle/ | 1.15s 厚實化 |
| se_guard.ogg | 盾で防御＋剣で打ち合う3層 | https://soundeffect-lab.info/sound/battle/ | 0.55s 厚實化 |
| se_chant.ogg | 魔法陣を展開（呪文を詠唱するシーンに） | https://soundeffect-lab.info/sound/battle/ | 1.80s |
| se_magic_burst.ogg | 爆発1＋火炎魔法3層 | https://soundeffect-lab.info/sound/battle/ | 1.50s 厚實化 |
| se_hp_tick_up.ogg | カーソル移動3（+4半音加工） | https://soundeffect-lab.info/sound/button/ | 0.16s |
| se_hp_tick_down.ogg | カーソル移動3（-5半音加工） | https://soundeffect-lab.info/sound/button/ | 0.16s |
| se_exp_tick.ogg | 決定ボタンを押す22（ピコッ、升調加工） | https://soundeffect-lab.info/sound/button/ | 0.20s |
| se_phase_horn.ogg | ドラムロール1（降調加工為低沉鼓滾，自軍階段） | https://soundeffect-lab.info/sound/anime/mp3/drum-roll1.mp3 （分類頁 https://soundeffect-lab.info/sound/anime/ ） | 1.70s |
| se_phase_drum.ogg | 教会の鐘1（降調加工為低沉鐘聲，敵軍階段） | https://soundeffect-lab.info/sound/anime/mp3/church-bell1.mp3 （分類頁 https://soundeffect-lab.info/sound/anime/ ） | 2.20s |

## BGM 重選替換（2026-12-19 完成 5/6，2026-12-20 補齊 6/6）

2026-12-19 依官方下載流程完成重選替換：曲頁取 `data-dl-id` →
POST https://maou.audio/api/download {id, file, ext}（同源 cookie）→
回傳 /sound/bgm/maou_<slug>.mp3 下載。訪客上限 1 日 5 首
（日本時間 0 時重置），title/map/battle/boss/prep 已下載、裁循環段
（尾段 4 s qsin crossfade 入頭）、loudnorm I=-16/TP=-1.5、
128 kbps 同步 `public/assets/audio/bgm_*.mp3`、96 kbps base64 內嵌
`src/assets/audio.ts`（battle/boss/map）與 `audio2.ts`（prep/title/victory）。
選段依波形能量（平均 RMS 高且持續）挑選，未實際聆聽，請使用者試聽把關。

victory 重選曲 ファンタジー06「新世界へ」
（https://maou.audio/bgm_fantasy06/ ）為第 6 首，2026-12-19 API 回 429
limit_reached（used 5/5）暫保留舊曲；2026-12-20 日本時間午夜上限
重置後依同流程下載（used 1/5），裁 0:20–1:04 高能量段、尾段 4 s
qsin crossfade 入頭成 40 s loop、loudnorm I=-16/TP=-1.5、128 kbps
同步 public、96 kbps base64 內嵌 audio2.ts，6 首 BGM 全數替換完成。
選段依波形能量，未實際聆聽，請使用者試聽把關。

## 混音層次調整（2026-12-21，PS1 管弦戰棋方向）

參考感覺：短促俐落、厚實打擊、回合轉場低沉不刺耳；未使用或
模仿任何原作音源，素材仍為上表魔王魂 BGM／効果音ラボ SE。
選音/加工依波形與時長分析，未實際聆聽，請使用者試聽把關。

- 回合切換：`se_phase_horn.ogg`（自軍，ドラムロール1 降調）
  https://soundeffect-lab.info/sound/anime/mp3/drum-roll1.mp3
  裁 1.70s→0.65s、lowpass 3200Hz、尾 fade 0.25s、播放音量 0.70。
  `se_phase_drum.ogg`（敵軍，教会の鐘1 降調）
  https://soundeffect-lab.info/sound/anime/mp3/church-bell1.mp3
  裁 2.20s→0.80s、lowpass 2400Hz、尾 fade 0.35s、播放音量 0.65。
  `se_turn.ogg`（和太鼓でドン，後備）裁 1.10s→0.55s、
  lowpass 2800Hz、播放音量 0.60。不用法螺/喇叭類素材。
- BGM 分模式音量（原統一 0.55）：title 0.50 / prep 0.42 /
  map 0.48 / battle 0.40 / boss 0.44，BGM 退後讓打擊 SE 穿透；
  曲目試聽見上表 BGM Source page。交叉淡出 700ms→450ms。
- Ducking 平滑化：壓低 70ms ramp、命中後 280ms ramp 恢復，
  避免音量瞬跳；必殺仍壓至約 30–32%。
- SE 層次：UI/逐格音退後（cursor 0.38、confirm 0.62、
  cancel 0.50、move 0.35、HP tick 0.40、EXP tick 0.42、
  ding 0.55、coin 0.60），打擊維持突出（hit 0.92–1.0、
  crit 層 0.85）；戰鬥命中移除 impact+hit 同音雙疊，
  格擋時 impact 降至 45% 讓盾音為主。

## #19 魔王魂 魔法 SE（2026-12-24 下載，取代怪異合成掃頻）

音楽素材：魔王魂 https://maou.audio/ （利用規約見上：免費/商用/加工OK、標示推薦）
官方流程：曲頁 data-dl-id → POST /api/download → /sound/se/maou_<slug>.mp3。
加工：ffmpeg 裁切、fade-out、峰值/limiter 控制不破音、Ogg Vorbis q5；
線上版 base64 內嵌 `src/assets/audioSe.ts`，與 public 同名同步。
選音依官方分類/名稱與波形，未實際聆聽，請實機把關。

| File | 魔王魂素材 | Source page | 裁切 |
|---|---|---|---|
| se_magic_cast.ogg | マジカル01（魔法）se_magical01 | https://maou.audio/se_magical01/ | 0–0.85s 詠唱發動，命中/MISS即停 |
| se_magic_fire.ogg | 炎01（魔法）se_magic_fire01 | https://maou.audio/se_magic_fire01/ | 0.35s起1.15s 火系命中轟鳴 |
| se_magic_thunder.ogg | 雷01（魔法）se_magic_thunder01 | https://maou.audio/se_magic_thunder01/ | 0.06s起1.10s 雷系命中 |
| se_magic_dark.ogg | 闇01（魔法）se_magic_darkness01 | https://maou.audio/se_magic_darkness01/ | 0–1.10s 暗系命中 |
| se_magic_wind.ogg | 風01（魔法）se_magic_wind01 | https://maou.audio/se_magic_wind01/ | 3.0s起1.10s 風系命中 |

## #20 我方陣亡哀傷曲＋魔法起手SE更換（2026-12-24）

音楽素材：魔王魂 https://maou.audio/ （免費/商用/加工OK、標示推薦）
官方流程：曲頁 data-dl-id → POST /api/download {id,file,ext} → /sound/...。
選音依官方分類/名稱與波形/頻譜分析，未實際聆聽，請實機把關。

| File | 魔王魂素材 | Source page | 加工 |
|---|---|---|---|
| bgm_ally_death.mp3 | ピアノ22「悲しみのモノクロ」bgm_piano22 | https://maou.audio/bgm_piano22/ | 裁開頭0.5s靜音（首音0.11s入）、48s循環尾4s qsin crossfade、loudnorm I=-16（實測-16.5 LUFS）、public 128kbps 751KB、內嵌96kbps `src/assets/audio4.ts`。僅我方陣亡播放，敵方不播 |
| se_magic_cast.ogg | 炎02（魔法）se_magic_fire02 | https://maou.audio/se_magic_fire02/ | 取代滑稽マジカル01卡通彈跳音；裁0–0.85s低沉火焰凝聚呼嘯（頻譜重心最低、低頻占比最高）、highpass60/lowpass6.5k、limiter、尾fade、Ogg q5 14KB，命中/MISS即停 |

## Q7 iOS 跨平台 MP3 轉碼（2026-12-30）

- 解決 iOS Safari / Apple WebKit 原生不支援 Ogg Vorbis 導致 SE 無聲問題：以 `scripts/convert-se-mp3.mjs`（ffmpeg `libmp3lame` **128 kbps / 44.1 kHz**）將上列全部 **43 個**既有魔王魂／効果音ラボ `se_*.ogg` 轉碼輸出至外部目錄 `public/assets/audio/se_*.mp3`。
- 音源與授權條款完全同上（魔王魂／効果音ラボ，僅供本遊戲內嵌／同梱播放，嚴禁單獨再配布或供 AI 訓練）；執行期由 `src/audio/sfx.ts` 自動偵測格式並透過 Web Audio `GainNode` 控音。

