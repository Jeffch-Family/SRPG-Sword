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

## #20 ally_death 我方陣亡哀傷輓歌（第7情境，僅我方）

| 情境 | 曲目 | 來源 | 循環段 |
|---|---|---|---|
| ally_death 我方陣亡 | ピアノ22「悲しみのモノクロ」 | https://maou.audio/bgm_piano22/ | 裁開頭0.5s、48s循環（尾4s crossfade）、-16.5 LUFS |

流程：我方具名致命傷→戰BGM 180ms淡靜留白→冷灰壓暗alpha.24→遺言+哀傷曲→銀白粒消散650ms；
隊友回地圖600ms淡出恢復地圖曲；凱陣亡持續伴隨敗北畫面。敵方具名陣亡不播，只duck至40%。
內嵌 `src/assets/audio4.ts`（96kbps），public `bgm_ally_death.mp3`（128kbps）。
魔法起手SE同步更換：炎02（se_magic_fire02）裁0.85s火焰呼嘯，取代マジカル01卡通彈跳音。
