# BGM 6 情境與熱替換（#16）

狀態機：`map_player` / `map_enemy` / `battle_player` / `battle_enemy` / `battle_boss` / `battle_heal`
（另有 title/prep/victory）。判定與切曲規則在 `src/audio/bgmLogic.ts`，引擎在 `src/audio/sfx.ts`。

## 熱替換外部 MP3/OGG
把自挑音檔放到下列路徑（repo 內 `public/` 下），引擎啟動探測到檔案即改播檔案，
不存在則用 Web Audio 合成版，不需改程式：

- 敵方地圖：`public/assets/audio/bgm_map_enemy.mp3`（線上路徑 `assets/audio/bgm_map_enemy.mp3`）
- 敵方危機戰：`public/assets/audio/bgm_battle_enemy.mp3`
- 治療：`public/assets/audio/bgm_battle_heal.mp3`

注意：GitHub snapshot push 不含 public/ 二進位，外部音檔需經 GitHub 網頁上傳或 git push 放入 repo。

## 合成版規格
- `map_enemy`：96 BPM D 小調，低音銅管長音＋定音鼓 1/3 拍＋低弦顫音。
- `battle_enemy`：150 BPM D 弗里吉亞，斷奏弦樂刺音＋16 分低音 ostinato＋切分定音鼓/軍鼓滾奏。
- `battle_heal`：72 BPM C major7，柔和 pad＋琶音。
多聲部三角/正弦疊加，經低通 3.6kHz＋動態壓縮，無方波。
