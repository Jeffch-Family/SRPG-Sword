# BGM 6 情境（#17 全真實魔王魂管弦）

狀態機：`map_player` / `map_enemy` / `battle_player` / `battle_enemy` / `battle_boss` / `battle_heal`
（另有 title/prep/victory）。判定與切曲規則在 `src/audio/bgmLogic.ts`，引擎在 `src/audio/sfx.ts`。
#16 Web Audio 合成 BGM 已刪除，嚴禁退回合成。

音樂素材：魔王魂 https://maou.audio/ （作曲：森田交一）

| 情境 | 曲目 | 來源 | 循環段 |
|---|---|---|---|
| map_enemy 敵方地圖 | オーケストラ10「エデンの園」 | https://maou.audio/bgm_orchestra10/ | 原曲0:18–1:04，46s（裁慢前奏18s） |
| battle_enemy 敵方危機戰 | オーケストラ21「新たな危険」 | https://maou.audio/bgm_orchestra21/ | 原曲0:16–1:04，48s（裁前奏16s，第1拍即緊迫） |
| battle_heal 治療 | オーケストラ15「他が為に」 | https://maou.audio/bgm_orchestra15/ | 原曲0:00.6–0:45，44.4s（裁靜音0.6s） |
| battle_boss | オーケストラ11「魔王の魂」 | https://maou.audio/bgm_orchestra11/ | #16 前既有真實曲，保留 |

加工：尾段 qsin 4s crossfade 入頭段無縫循環、`loudnorm` I=-16 LUFS / TP=-1.5 dBTP、
public/ MP3 128kbps、base64 內嵌版 96kbps（`src/assets/audio3.ts`；snapshot push 不含
public 二進位，線上以內嵌版播放）。授權記錄見 `public/assets/audio/LICENSES_AUDIO.md`。
