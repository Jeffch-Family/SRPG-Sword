# 戰鬥動畫規格（42 具名獨立 8 幀＋必殺幀・T1/T3/T5 進化）

> **最高規格定案（2026-12-26）**：取消前版「零額外幀／共用幀」規格。42 具名（C01–C27＋C29–C43；C28 佐倉 栞非戰鬥除外）**每人獨立 8 幀＋2–3 必殺幀**，T1／T3／T5 三形態進化，分批製作（Ch02 先行：白石 蓮 C04、賽拉斯 C17、黑羽 司 C14）。技能／姿勢／進化重點見 `docs/SKILLS_42.md`；畫風見 `docs/STYLE_LOCK.md`；辨識度見 `docs/CHARACTERS_43.md`。
> 現行實裝：6 人（蒼真／澪／楓／巴頓／蕾娜／莉瑟）＋葛雷姆＋4 雜兵模板已有 8 幀（512×320），`battleScene` 狀態機 idle/charge/dash/attack/skill/hurt/dodge/return 對應下列幀；必殺幀與 T3／T5 形態待分批補齊【需擴充引擎：AnimFrame 新增 ult 幀＋tier 維度】。

## 鐵律

1. **每人獨立幀**：42 具名各自生圖，禁止以他角幀換色／換頭冒充，禁止 Canvas 手繪人形／小兵，禁止靜態立繪平移互撞。
2. **雜兵共用模板**：soldier／brigand／enemy_archer／enemy_mage 等泛用敵軍共用職業模板幀，無專屬幀、無 Cut-in、無專屬技能（僅通用被動，見 SKILLS_42 附錄）。
3. **T1／T3／T5 進化**：T1（Lv.1）→T3（Lv.12）→T5（Lv.32）三形態各一套幀（服裝／武器／特效規模進化）；T2／T4 沿用前階幀＋武器外觀升級。穿越者 T1 必為破損學校衣服（制服或社團服），轉職後漸換大陸裝、保留小印記可選（CHARACTERS_43 服裝鐵律）。晚加入者以入隊階級形態入場；敵方以初登場→再戰→最終戰三形態對應。
4. **分批順序**：Ch02 首批白石 蓮／賽拉斯／黑羽 司（敵方形態）→ 其後依加入／登場章節（清單見 SKILLS_42 文末）；現行 6 人＋葛雷姆先補必殺幀。
5. **驗收**：逐幀量測 opaque bbox／持械比例（WEAPON_STYLE §4.5）、腳底錨點、朝向；實機截圖／錄影驗收，未經使用者回報不得宣稱實機通過。

## 比例與畫布

- 單幀畫布 **512×320 透明**，角色面向右，腳底 y=320，水平置中；留邊供武器弧線（長武器佔高時以 `FRAME_VISUAL_SCALE` 逐幀補償人物體量，禁拉齊 opaque 高縮小人物）。
- 頭身比 **6–6.5 頭身**（依身高微調：158cm 約 −6%、188cm 騎乘魁梧），絕不 Q 版縮水（STYLE_LOCK）。
- 顯示高度以 opaque 高正規化：步兵可視高約 274px（720 高 38%）、騎兵馬蹄至騎士頭頂 378px、Boss 約 1.18× 步兵（`src/core/viewport.ts` 單一來源）。
- 接觸陰影由程式畫（柔邊深色橢圓），素材本身不畫地面陰影／背景／白圈。
- 檔名：`src/assets/sprites/<charId>/<charId>_frame_<n>_<frame>.png`（現行）／內嵌 `src/assets/heroAnim.ts`；新批次比照辦理並記錄 Anchor 路徑。

## 幀數表（每具名角色・每形態）

| 狀態 | 幀 | 幀數 | 單幀時長 | 說明 |
|---|---|---|---|---|
| idle | idle | 1（呼吸以程式微起伏） | — | 待機構，披風／髮梢擺動以程式補間 |
| dash | run1／run2 | 2 交替 | 90–95ms | 步行疾走／騎兵奔騰（騰躍 5–7px、俯仰 ±0.03rad） |
| charge | windup | 1 | 90–150ms | 後仰蓄力／舉弓／舉杖，武器發光點；騎兵四蹄壓低禁人立 |
| attack | strike（騎乘加 strike_low） | 1（+1） | 70ms | 揮砍／突刺／放箭／施法最伸展姿勢含武器軌跡；騎兵對步兵俯刺 strike_low |
| skill | ult_windup／ult_strike／ult_finish | 2–3【需擴充引擎派發】 | 90／70／110ms | 必殺專屬姿勢（各人定義見 SKILLS_42 表 B「獨立動作姿勢」），禁借普攻幀冒充 |
| hurt | hurt（騎兵用 idle 微後仰） | 1 | 80ms | 後仰、武器下垂；騎兵四蹄著地禁抬蹄定格 |
| dodge | dodge（騎兵用 idle 微退） | 1 | 90ms | 後跳閃避衣襬揚起；屈身幀以 FRAME_VISUAL_SCALE 補償體量 |
| return | recovery（騎兵用 idle 煞滑） | 1 | 110ms | 收招回位；騎兵四蹄煞滑 20px／120ms |
| death | hurt（淡出） | 0（程式旋轉淡出） | — | 不另生圖；具名角色先遺言停格再消散 |

合計：基礎 8 幀（idle／run1／run2／windup／strike／recovery／hurt／dodge）＋騎乘 strike_low＋必殺 2–3 幀；× T1／T3／T5 三形態。

## 生圖 Prompt 模板

`full body JRPG battle sprite, 6-6.5 heads tall proportions, {class} {description},
side view facing right, {pose}, Japanese classic heavy war-chronicle 2D animation painterly style,
clear dark outlines, clean cel shading, transparent background, no ground shadow, no text,
512x320 canvas, feet at bottom edge, game asset single frame`

製圖指令須引用：本檔幀規格＋`STYLE_LOCK.md` 畫風段＋`CHARACTERS_43.md` 該角欄位＋`SKILLS_42.md` 該列姿勢／進化重點＋`WEAPON_STYLE.md` 武器段，缺一不可，禁自由發揮風格。

## 遠程甩鏡驗收（距離>=2）

A圖攻擊方全螢幕（自身地形 groundY，橋面 492 鎖定）→ 投射物射出邊緣 →
0.14–0.20s 甩鏡速度線 → B圖防守方胸口命中 hitstop 80–100ms → 傷害數字。
弓／魔法1-2／投擲／治療杖、同地形、反擊追擊往返、遠程必殺皆適用；動畫OFF例外走地圖快速演出。
近戰衝鋒必殺（巴頓／澪等）距>=2 改同屏衝鋒，守方 alpha=1 可見（#25-A2）。
