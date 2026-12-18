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

今回は魔王魂のみ使用（効果音ラボ未使用）。参考として確認済み：
商用無料、クレジット・リンク不要、改変可、再配布禁止・直リンク禁止・
AI 学習禁止。将来 SE を差し替える場合の候補。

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
| bgm_title.mp3 | ファンタジー01「Vast world」 | https://maou.audio/bgm_fantasy01/ | https://maou.audio/dl/bgm_fantasy01/maou_bgm_fantasy01.mp3 | 0:06–1:02, 52 s loop |
| bgm_prep.mp3 | ファンタジー12「戦術的構想」 | https://maou.audio/bgm_fantasy12/ | https://maou.audio/dl/bgm_fantasy12/maou_bgm_fantasy12.mp3 | 0:06–0:58, 48 s loop |
| bgm_map.mp3 | オーケストラ20「裸足の勇者」 | https://maou.audio/bgm_orchestra20/ | https://maou.audio/dl/bgm_orchestra20/maou_bgm_orchestra20.mp3 | 0:04–0:56, 48 s loop（2026-12-18 替換原オーケストラ17「進撃」，更明快行軍感） |
| bgm_battle.mp3 | ファンタジー15「駆け抜ける戦場の嵐」 | https://maou.audio/bgm_fantasy15/ | https://maou.audio/dl/bgm_fantasy15/maou_bgm_fantasy15.mp3 | 0:04–0:56, 48 s loop |
| bgm_boss.mp3 | オーケストラ12「魔法大戦」 | https://maou.audio/bgm_orchestra12/ | https://maou.audio/dl/bgm_orchestra12/maou_bgm_orchestra12.mp3 | 0:06–1:02, 52 s loop |
| bgm_victory.mp3 | オーケストラ23「be proudly」 | https://maou.audio/bgm_orchestra23/ | https://maou.audio/dl/bgm_orchestra23/maou_bgm_orchestra23.mp3 | 0:00–0:40, 36 s loop |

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
