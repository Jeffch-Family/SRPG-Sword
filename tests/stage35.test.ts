import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { baseHitRate, forecast, healAmount } from '../src/core/combat';
import { derivedStats } from '../src/core/detail';
import { equippedWeapon } from '../src/core/grid';
import { applyClearGold, newCampaign } from '../src/core/campaign';
const read = (p: string) => readFileSync(p, 'utf8');

describe('#06 命中 SSOT（詳細頁=速查卡=combat 實算）', () => {
  it('凱 LV4 技巧10/幸運8/魅力9 鐵劍命中=118（對稱 Cha/2），三處同源', () => {
    const data = loadGameData(); const st = createGame(data, 42);
    const kai = st.units.find(u => u.uid === 'kai')!;
    kai.level = 4; kai.stats.skl = 10; kai.stats.lck = 8; kai.stats.cha = 9;
    const w = equippedWeapon(data, kai)!;
    expect(w.name).toBe('鐵劍'); expect(w.hit).toBe(90);
    expect(baseHitRate(w, kai)).toBe(118); // 90+20+4+floor(9/2)
    expect(derivedStats(data, kai).hit).toBe(118);
    // combat 實算：平地打山賊（劍剋斧 +15），扣對方迴避
    const foe = st.units.find(u => u.uid === 'brigand_1') ?? st.units.find(u => u.faction === 'enemy')!;
    kai.x = 1; kai.y = 5; foe.x = 2; foe.y = 5; // 平地/森林依地圖，迴避以 derivedStats 為準
    const f = forecast(data, data.chapter, kai, foe);
    const tri = equippedWeapon(data, foe)?.type === 'axe' ? 15 : 0;
    expect(f.attacker.hit).toBe(Math.max(0, Math.min(100, 118 + tri - derivedStats(data, foe).avoid)));
    // 傷藥（hit100 的 item）永不當武器命中來源：133 路徑封死
    const vulnerary = data.weapons.get('vulnerary')!;
    expect(vulnerary.hit).toBe(100);
    expect(baseHitRate(vulnerary, kai)).toBe(0);
  });
  it('全我方角色 derivedStats.hit == baseHitRate(裝備)；蕾娜 staff 顯示回復', () => {
    const data = loadGameData(); const st = createGame(data, 42);
    for (const u of st.units.filter(x => x.faction === 'player')) {
      expect(derivedStats(data, u).hit).toBe(baseHitRate(equippedWeapon(data, u), u));
    }
    const rena = st.units.find(u => u.charId === 'sister_mio')!;
    expect(equippedWeapon(data, rena)?.type).toBe('staff');
    expect(healAmount(data, rena)).toBeGreaterThan(0);
    const main = read('src/main.ts');
    // 速查卡與詳細頁都讀 derivedStats（同源），詳細頁 staff 列改回復 +N
    // #22四象限：命中/迴避同列，staff改回復+N（同源derivedStats）
    expect(main).toContain("[w?.type === 'staff' ? '治療 / 迴避' : '命中 / 迴避', w?.type === 'staff' ? `+${healAmount(data, u)} / ${d.avoid}`"); // #22-v5
    expect((main + read('src/core/detail.ts')).match(/derivedStats\(data, u\)/g)?.length).toBeGreaterThanOrEqual(2);
    expect(read('src/core/detail.ts')).toContain('combatStatsForWeapon(unit, w, terr)');
    expect(read('src/core/combat.ts')).toContain('atkStats.hit + tri.hit - defStats.avoid');
  });
});

describe('#06 結算金錢同步與 UI 清場/遮罩', () => {
  it('過關獎勵 +2000 立即入帳（5080→7080），main 發獎後 refreshHud', () => {
    const data = loadGameData(); const c = newCampaign(data);
    c.gold = 5080;
    expect(applyClearGold(c, 2000)).toBe(7080);
    expect(c.gold).toBe(7080);
    const main = read('src/main.ts');
    const i = main.indexOf('applyClearGold(campaign, clearGold)');
    expect(i).toBeGreaterThan(-1);
    expect(main.slice(i, i + 200)).toContain('refreshHud()');
  });
  it('勝利/敗北/戰鬥對話/升級遮罩與隱藏 class', () => {
    const html = read('index.html'), main = read('src/main.ts');
    // Boss 對話隱藏 battle-hud、結束恢復
    expect(main).toContain("classList.add('in-boss-talk')");
    expect(main).toContain('hud.style.display = hudPrevDisplay');
    expect(html).toContain('#stage.in-boss-talk #battle-hud');
    // 結算清場
    expect(main).toContain("classList.add('in-result')");
    for (const id of ['#unit-card', '#debug', '#terrain-info', '#weapon-bar', '#party-list', '#sys-bar', '#minimap']) {
      expect(html).toContain(`#stage.in-result ${id}`);
    }
    expect(html).toContain('.lu-panel,.result-panel{');
    expect(main).toContain('result-panel result-victory'); expect(main).toContain('result-panel result-defeat');
    // levelup/result 真全屏遮罩
    expect(html).toContain('#levelup,#result{position:fixed;inset:0');
    expect(html).toContain('background:rgba(2,6,18,.78)');
    expect(html).toContain('#levelup{z-index:35}');
    expect(main).toContain('<div class="lu-panel">');
    expect(main).toContain("el.style.display = 'flex'; // 全屏遮罩容器");
    // 治療 HUD 動態武器名，無寫死治療杖
    expect(main).toContain('healDispatch.staffName');
    expect(main).not.toContain('治療杖　回復');
  });
});
