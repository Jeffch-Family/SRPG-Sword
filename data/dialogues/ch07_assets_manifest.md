# Ch.07《舊土的鐵騎》資產清冊

基準：遠端 main 4492f52 (#87)。分支 feat/muse-ch07-art（文字 PR）；二進位 WebP 由 ch07-assets.zip 交 Antigravity 代推 public/，勿推 _gen/。

## 角色 33 檔
- imperial_cavalier / ayaka / valhart：各 portraits/<id>.webp 864x1152、face/<id>.webp 256x256、map/<id>.webp（ayaka 190x240；騎乘 256x240，opaque 高 234，腳底 y=240）、sprites/<id>/t1/{idle,run1,run2,windup,strike,recovery,hurt,dodge}.webp 512x320 朝右腳底 y=320，dodge 約 idle 85%。

## 背景 3 檔
- public/assets/bg/bg_ch07_map.webp 3120x2160（26x18，120px/格）
- public/assets/bg/bg_ch07_battle_plains.webp 2560x720，地平線 y=562
- public/assets/bg/bg_ch07_granary_camp.webp 1280x720，葛雷姆卸盔露疤投降 CG

## 對話 5 檔
- data/dialogues/ch07_opening.json / ch07_ayaka_arrive.json / ch07_veterans_talk.json / ch07_boss.json / ch07_ending.json（JSON valid）

## 待主程登記
- loader/spriteManifest：imperial_cavalier（取代 tsukasa 別名）、ayaka、valhart；mapSpriteHeight 騎乘約 104、ayaka 約 82-84。
- bg 鍵：ch07GranaryVillage / ch07WestBridge / ch07SouthHill / ch07GranaryCamp（對話引用，資產對應待裁，見規格缺漏提問單）。

## 已知瑕疵／衝突（待總監裁決，未自判 PASS）
1. valhart：ROSTER 為 foot，工單要求騎乘 8 幀，已依工單騎乘版；裁決 foot 需另產步行版。
2. 地圖落格未逐格精確：河東岸溢入 x8、橋寬於 x6-7、村莊約 (14.5,6) vs (13,7)、糧倉約 (14,10.2) vs (13,9)；大道 y8-9 大致對齊。疊格圖 ch07-review/map_grid_check.png。
3. 檔名衝突：MAP_BG_SPEC 定案 bg_ch07_battle_westland / bg_ch07_westland_plains，工單為 battle_plains / granary_camp，依工單交付。
4. ayaka map 約 3 頭身偏 Q；騎乘 map 比例偏寫實；dodge 放大補高可能膨脹；ayaka idle 翻面左右手相反。
5. 葛雷姆 CG 傷疤偏新鮮、背景偽紋章、右緣極小人影；既有 boss_garem 立繪紫晶角鎧與 STYLE_LOCK 定案不符，CG 依定案銀灰鋼鎧。
6. 對話衝突 Q1-Q5 見 ch07-review/SPEC_GAP_QUESTIONS.md（CURRENT_TASK 無 Ch07 工單、boss 交戰句暫填、veterans 雙人台詞、bg 鍵、ayaka 資產依賴）。
