# 戰鬥動畫規格（5.5–6 頭身生圖規格 + 幀數表）

> 2026-12-21 已實際生成並替換全 10 角色（凱/妮雅/士兵/巴頓/山賊/敵弓/敵魔/莉瑟/米歐/Boss）
> 5.5–6 頭身 8 幀 sheet（art-src/anim6/），切幀至 public/assets/anim/ 並內嵌 src/assets/anim.ts；
> `battleScene` 狀態機 idle/charge/dash/attack/skill/hurt/dodge/return 已對應下列幀。實機比例待驗收。

## 比例與畫布
- 頭身比 **5.5–6 頭身**（騎兵含馬：騎手 5.5 頭身，馬體長約騎手身高 1.15 倍）。
- 單幀畫布 512×512 透明 PNG，角色面向右，腳底錨點 (256, 470) 置中，留邊 ≥24px 供武器弧線。
- 顯示高度：步兵 232px（720 高 32%）、騎兵 297px（+28%）、Boss 262px。
- 接觸陰影由程式畫（柔邊深色橢圓），素材本身不畫地面陰影/背景/白圈。
- 檔名：`public/assets/anim/{charId}/{frame}.png`，線上版 base64 內嵌 `src/assets/anim.ts`。

## 幀數表（每角色）
| 狀態 | 幀 | 幀數 | 單幀時長 | 說明 |
|---|---|---|---|---|
| idle | idle | 2（呼吸） | 420ms | 微起伏，披風/髮梢擺動 |
| charge | windup | 2 | 90ms | 後仰蓄力/舉弓/舉杖，武器發光點 |
| dash | run1/run2 | 4（步）/6（馬） | 95ms | 腳步循環，騎兵馬蹄+鬃毛，身體前傾 |
| attack | strike | 3 | 70ms | 揮砍/突刺/放箭/施法最伸展姿勢含武器軌跡 |
| skill | windup+strike | 2+3 | 90/70ms | 必殺專用伸展姿勢（連斬三段各一幀） |
| hurt | hurt | 2 | 80ms | 後仰、武器下垂 |
| dodge | dodge | 2 | 90ms | 後跳閃避，衣襬揚起 |
| return | recovery | 2 | 110ms | 收招回位 |
| death | hurt（淡出） | 1 | — | 程式旋轉淡出，不另生圖 |

## 生圖 Prompt 模板
`full body JRPG battle sprite, 5.5-6 heads tall proportions, {class} {description},
side view facing right, {pose}, modern high-detail anime style, clean cel shading,
transparent background, no ground shadow, no text, game asset sheet single frame`

## 遠程甩鏡驗收（距離>=2）
A圖攻擊方全螢幕（自身地形 groundY，橋面 472 鎖定）→ 投射物射出邊緣 →
0.14–0.20s 甩鏡速度線 → B圖防守方胸口命中 hitstop 80–100ms → 傷害數字。
弓/魔法1-2/投擲/治療杖、同地形、反擊追擊往返、遠程必殺皆適用；動畫OFF例外走地圖快速演出。
