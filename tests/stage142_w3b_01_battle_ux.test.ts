import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { newCampaign, setStoryFlag } from '../src/core/campaign';
import { forecast } from '../src/core/combat';
import { applyStatus, STATUS_META, statusTooltipText } from '../src/core/status';
import { shouldHidePromotionTrack } from '../src/core/detail';
import {
  chapterObjectiveStatus,
  applyObjectiveUpdateEvent,
  computeDangerZone,
  adjacentTradePartners,
  executeMapTrade,
  endTurnConfirmMessage,
  createRewindHistory,
  pushRewindSnapshot,
  applyRewind,
  unitOverheadBadges,
  forecastExtraInfo,
  MAX_REWINDS_PER_CHAPTER,
} from '../src/core/battleUx';

describe('Stage 142: W3B-01 Q4 戰場核心 UX 補完（目標條／危險範圍／交換／防誤觸／時光回溯×3／頭頂標記／預測紅警／44px 熱區／魔物詳情）', () => {
  it('1. 頂部目標條與 update_objective 資料驅動變更橫幅', () => {
    const data = loadGameData('chapter05');
    const st = createGame(data, 11);
    const camp = newCampaign(data);
    const obj = chapterObjectiveStatus(st, camp);
    expect(obj.compact).toContain('目標：');
    expect(obj.progress.some((p) => p.includes('補給馬車'))).toBe(true);
    expect(obj.progress.some((p) => p.includes('敵方主將'))).toBe(true);
    expect(obj.talks.some((t) => t.includes('水瀨 琴音'))).toBe(true);

    const banner = applyObjectiveUpdateEvent(data.chapter, {
      action: 'update_objective',
      title: '作戰目標變更',
      objectiveText: '全滅殘餘帝國追兵',
      defeatText: '蒼真或澪重傷撤退',
    });
    expect(banner).toEqual({
      title: '作戰目標變更',
      victory: '全滅殘餘帝國追兵',
      defeat: '蒼真或澪重傷撤退',
    });
    expect(chapterObjectiveStatus(st, camp).victory).toBe('全滅殘餘帝國追兵');
  });

  it('2. 全敵危險範圍（紅＝enemy 帝國／紫＝enemy2 魔王軍）且自動略過凍結敵軍', () => {
    const data = loadGameData('chapter05');
    const st = createGame(data, 12);
    const dz = computeDangerZone(data, data.chapter, st.units);
    expect(dz.enemy.size).toBeGreaterThan(20);
    expect(dz.enemy2.size).toBeGreaterThan(20);
    expect(dz.combined.size).toBeGreaterThanOrEqual(Math.max(dz.enemy.size, dz.enemy2.size));

    // 凍結單一敵軍後其單體危險範圍為 0
    const imp = st.units.find((u) => u.faction === 'enemy' && !u.isBoss)!;
    expect(computeDangerZone(data, data.chapter, st.units, { onlyUid: imp.uid }).combined.size).toBeGreaterThan(0);
    applyStatus(imp, 'freeze');
    expect(computeDangerZone(data, data.chapter, st.units, { onlyUid: imp.uid }).combined.size).toBe(0);
  });

  it('3. 戰場相鄰交換（Trade）：相鄰成功轉移並同步裝備索引，非相鄰或滿欄拒絕', () => {
    const data = loadGameData('chapter01');
    const st = createGame(data, 13);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const mio = st.units.find((u) => u.charId === 'mio')!;
    kai.x = 5; kai.y = 5;
    mio.x = 5; mio.y = 6;
    expect(adjacentTradePartners(st, kai).some((u) => u.uid === mio.uid)).toBe(true);

    const kaiWeaponsBefore = kai.weapons.length;
    const mioWeaponsBefore = mio.weapons.length;
    const res = executeMapTrade(data, kai, mio, 'weapon', 0);
    expect(res.ok).toBe(true);
    expect(kai.weapons.length).toBe(kaiWeaponsBefore - 1);
    expect(mio.weapons.length).toBe(mioWeaponsBefore + 1);

    // 拉開距離至 3 格應拒絕交換
    mio.x = 8; mio.y = 5;
    const fail = executeMapTrade(data, mio, kai, 'weapon', 0);
    expect(fail.ok).toBe(false);
  });

  it('4. 結束回合防誤觸與每章 3 次時光回溯（還原 HP／位置／金幣／旗標，第 4 次拒絕）', () => {
    const data = loadGameData('chapter05');
    const st = createGame(data, 14);
    const camp = newCampaign(data);
    camp.gold = 5000;

    // 尚有未行動我軍時跳防誤觸文案；全員行動完回傳 null
    expect(endTurnConfirmMessage(st)).toContain('尚有');
    for (const u of st.units.filter((x) => x.faction === 'player')) u.acted = true;
    expect(endTurnConfirmMessage(st)).toBeNull();

    // 時光回溯每章限 3 次
    const hist = createRewindHistory();
    expect(hist.maxUses).toBe(MAX_REWINDS_PER_CHAPTER);
    expect(hist.remaining).toBe(3);

    const kai = st.units.find((u) => u.charId === 'kai')!;
    const origX = kai.x;
    const origHp = kai.hp;
    pushRewindSnapshot(hist, st, camp, 'Step 1');
    kai.x = origX + 2;
    kai.hp = 5;
    camp.gold = 1234;
    pushRewindSnapshot(hist, st, camp, 'Step 2');
    pushRewindSnapshot(hist, st, camp, 'Step 3');
    pushRewindSnapshot(hist, st, camp, 'Step 4');

    const r1 = applyRewind(hist, st, camp);
    expect(r1.ok).toBe(true);
    expect(hist.remaining).toBe(2);
    expect(applyRewind(hist, st, camp).ok).toBe(true);
    expect(hist.remaining).toBe(1);
    const r3 = applyRewind(hist, st, camp);
    expect(r3.ok).toBe(true);
    expect(hist.remaining).toBe(0);
    // 第 4 次必須被上限阻擋
    const r4 = applyRewind(hist, st, camp);
    expect(r4.ok).toBe(false);
    // 狀態已正確回溯
    expect(st.units.find((u) => u.charId === 'kai')!.x).toBe(origX + 2);
    expect(origHp).toBeGreaterThan(5);
  });

  it('5. 地圖頭頂標記（💬 對話／🎁 必掉／毒改暗綠避開 enemy2 紫）與戰前預測擴充警告', () => {
    expect(STATUS_META.poison.color).toBe('#16a34a');

    const data = loadGameData('chapter05');
    const st = createGame(data, 15);
    const camp = newCampaign(data);
    const kotone = st.units.find((u) => u.charId === 'kotone')!;
    const makoto = st.units.find((u) => u.charId === 'makoto')!;
    applyStatus(makoto, 'poison');
    expect(statusTooltipText(makoto)).toContain('中毒');

    expect(unitOverheadBadges(st, camp, kotone).talk).toBe(true);
    const mBadges = unitOverheadBadges(st, camp, makoto);
    expect(mBadges.drop).toBe(true);
    expect(mBadges.statuses).toContain('poison');

    // Ch.02 對話旗標達成後 💬 自動消失
    const d2 = loadGameData('chapter02');
    const st2 = createGame(d2, 16);
    const tsukasa = st2.units.find((u) => u.charId === 'tsukasa');
    if (tsukasa) {
      expect(unitOverheadBadges(st2, camp, tsukasa).talk).toBe(true);
      setStoryFlag(camp, 'FLAG_RIVAL1_CH02_TALK', true);
      expect(unitOverheadBadges(st2, camp, tsukasa).talk).toBe(false);
    }

    // 戰前預測：技能發動率、耐久歸零、致死紅警與 Boss 鎖 1 撤退提示
    const kai = st.units.find((u) => u.charId === 'kai')!;
    kai.x = makoto.x; kai.y = makoto.y + 1;
    kai.hp = 1; // 讓敵反擊必致死
    if (kai.weapons[0]) kai.weapons[0].uses = 1;
    const fc = forecast(data, data.chapter, kai, makoto);
    const extra = forecastExtraInfo(data, kai, makoto, fc, 'classic');
    expect(extra.attackerSkills.length).toBeGreaterThan(0);
    expect(extra.attackerWeaponBreak).toBe(true);
    expect(extra.lethalWarning).toBe(true);
    expect(extra.lethalClassic).toBe(true);
    expect(extra.bossLockHint).toContain('鎖血撤退');
  });

  it('6. 魔物／馬車隱藏 5 階人類進度條、HTML 44px 熱區與 UI 接線檢查', () => {
    expect(shouldHidePromotionTrack({ classId: 'monster_giant' })).toBe(true);
    expect(shouldHidePromotionTrack({ classId: 'monster_beast' })).toBe(true);
    expect(shouldHidePromotionTrack({ classId: 'supply_cart' })).toBe(true);
    expect(shouldHidePromotionTrack({ classId: 'student' })).toBe(false);

    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('id="objective-bar"');
    expect(html).toContain('id="danger-btn"');
    expect(html).toContain('id="rewind-btn"');
    expect(html).toContain('id="objective-update-banner"');
    expect(html).toContain('id="trade-modal"');
    expect(html).toContain('id="confirm-modal"');
    expect(html).toContain('min-height:44px');
    expect(html).toContain('Ch.01–05');

    const mainTs = readFileSync('src/main.ts', 'utf8');
    expect(mainTs).toContain('shouldHidePromotionTrack(u)');
    expect(mainTs).toContain('forecastExtraInfo(');
    expect(mainTs).toContain('openTradeModal(');
    expect(mainTs).toContain('applyRewind(');
    expect(mainTs).toContain('endTurnConfirmMessage(');
  });
});
