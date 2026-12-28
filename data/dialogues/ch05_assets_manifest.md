# Ch.05 素材清冊 v2（依遠端 main 6b6b554 最新規範重做）
- 規範來源：STYLE_LOCK / ART_STYLE_GUIDE / BATTLE_ANIM_SPEC（6級體型表）/ MAP_BG_SPEC §6.1 / ENEMY_UNITS_AND_MONSTERS / CHARACTERS_43 / scripts/ch05_crossroads / QA_PLAYTEST_SPEC §五聯絡表 / CURRENT_TASK / AGENTS（遠端版）
- 7單位 kotone/marcus/makoto/onizuka/barto/evil_eye/ogre_beast：portraits 864x1152、face 256（重裁置中）、map 3.5頭身（evil_eye/ogre/barto 重繪非縮圖）、sprites t1 8幀 512x320（全員重生，dodge屈身矮於idle，marcus/evil_eye懸空y=290）
- supply_cart map 256x240 + idle/hurt 靜態圖
- bg_ch05_map 3120x2160 / bg_ch05_battle_canyon 2560x720 y=562 / bg_ch05_canyon_crossroads 1280x720
- review/ 三張聯絡表依 QA_PLAYTEST_SPEC §五命名與內容
待總監裁決：地圖寶箱格(23,2)實圖為峭壁不可辨（局部重繪岩台 vs 改點）；boss_retreat 三人同檔連播需主程拆分/條件觸發；結尾補給全存為全存彩蛋台詞，條件分支待主程；loader/backgrounds/spriteManifest 註冊待主程。
