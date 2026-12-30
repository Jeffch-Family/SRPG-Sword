# Ch.06《聖痕的真相》素材清冊（基於遠端 main 0ee51a5 #73 Ch06藍圖；總監 2026-12-30 驗收全數 PASS）
- 規範:AGENTS/STYLE_LOCK/CHARACTERS_43/APPEARANCE_EVOLUTION_42/ENEMY_UNITS_AND_MONSTERS/WEAPONS_SPEC/MAP_BG_SPEC/scripts/ch06_truth_of_stigma/QA_PLAYTEST_SPEC§五。Q8紅線:新角僅t1單形態,無t2/t3。
- 7組 kenta/noah/aurelia/reina/dominic/imperial_cleric/jail_spider:portraits864x1152、face256、map190x240(dominic/jail_spider256x240)、sprites/<id>/t1八幀512x320朝右腳底320,dodge約idle85%。jail_spider map opaque高68px(64-72 CI區間)。
- 返修3項已 PASS 並換入最終 zip:map/kenta.webp、map/noah.webp 重繪高清厚塗3.5頭身腳底y240;face/imperial_cleric.webp 清除左緣杖頂雜點並置中;bg/bg_ch06_map.webp 2880x2160 厚塗完稿,24x18每格120px逐格對齊ASCII(F(11,2) T(1,5)(22,5) D x6 P x6 S(1,12)(22,12) E(10..13,16) 鐵橋12格)。
- 場景:bg_ch06_battle_prison2560x720地平線y562、bg_ch06_furnace_core1280x720 CG。正式檔 bg_ch06_battle_prison.webp 已核查無聯絡表紅線與字樣(2560x720、y562列與全圖飽和紅像素皆0、目視無文字);紅線僅存在於送審聯絡表。
- 對話4份:ch06_opening/ch06_boss/ch06_mio_aurelia/ch06_ending(劇本原文為主)。栞幕後不公開姓名採speaker null旁白「軍議導師」。
- 音訊(魔王魂真實檔,未實聽待總監試聽):bgm_ch06_prison.mp3=ファンタジー09「闇に眠る場所」48s loop -15.99LUFS;se_song.ogg=マジカル25。授權草稿ch06_audio_license_addendum.md待主程合併LICENSES_AUDIO/BGM_TRACKS。
- 入庫分工:本 PR 僅文字檔(對話4份+本清冊+授權草稿);二進位80 WebP+2音檔在 ch06-assets.zip 的 public/ 下,由 Antigravity 代推入庫(zip內 _gen/ 與根目錄 AUDIO_LICENSE_ADDENDUM.md 為工作檔,勿入庫)。待主程 Wave 4A:loader/spriteManifest/backgrounds登記、bg鍵ch06PrisonGate/ch06FurnaceCore、bgm情境鍵、sfx song鍵、mapSpriteHeight(jail_spider68/dominic Boss1.28x)。
- 規格衝突採規格書:imperial_cleric白紅(非工單白金邊)、jail_spider暗紫+暗紅紋折衷、dominic魔典+輔助杖+鑰匙、瞳色採CHARACTERS_43瞳色表。
