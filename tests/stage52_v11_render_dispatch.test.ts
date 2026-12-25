import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame, applyReinforcements } from '../src/core/state';
import { quickCardHtml, forecastStatsHtml } from '../src/core/detail';
import { healDispatchFor, healAmountForWeapon } from '../src/core/combat';
import { makeItem } from '../src/core/inventory';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('#22-v11 實際渲染 DOM 與派發快照（防測試過、實機漏）', () => {
  it('蒼真/楓/巴頓/蕾娜/莉瑟/葛雷姆速查 DOM：真稱號、平地、底行精簡', () => {
    const data = loadGameData();
    const state = createGame(data, 52);
    state.turn = 3; applyReinforcements(state);
    const expected: Record<string, string> = {
      kai: '異鄉之劍', nia: '弓道部射手', barton: '誓約老騎士',
      sister_mio: '聖光祈禱者', lise: '炎紋魔導士', boss_garem: '鋼鐵守將',
    };
    for (const [id, title] of Object.entries(expected)) {
      const u = state.units.find((x) => x.charId === id)!;
      u.x = 0; u.y = 11; // 平地格
      const html = quickCardHtml(data, u, 'portrait.png');
      expect(html, id).toContain(`<div class="uc-title">稱號「${title}」</div>`);
      expect(html, id).not.toMatch(/稱號「(異鄉義軍|同盟騎士|同盟修女|同盟法師|帝國軍)」/);
      expect(html, id).toContain('uc-faction-row'); // 陣營獨立，不混稱號列
      expect(html, id).toContain('平地｜防+0｜迴+0');
      expect(html, id).not.toContain('草地');
      for (const label of ['耐物', '耐魔', '攻速', '射程']) expect(html).toContain(`<span>${label}</span>`);
    }
    const css = read('index.html');
    expect(css).toContain('#unit-card .uc-terrain-line{box-sizing:border-box!important;width:100%!important;padding-right:64px!important');
    expect(read('src/main.ts')).toContain(`card.innerHTML = quickCardHtml(data, u, portraitUrl(u), portraitStyle(u.charId, 'face'))`);
  });

  it('蕾娜距2遠癒之杖：速查/HUD 派發同為 18 且 healTier ranged', () => {
    const data = loadGameData();
    const state = createGame(data, 52);
    const rena = state.units.find((u) => u.charId === 'sister_mio')!;
    const kai = state.units.find((u) => u.charId === 'kai')!;
    rena.x = 0; rena.y = 11; kai.x = 2; kai.y = 11; kai.hp = 1;
    rena.stats.mag = 9; rena.stats.cha = 10; // 遠癒 12+4+2=18（回復杖為 16）
    rena.weapons = [makeItem(data, 'heal_staff'), makeItem(data, 'physic_staff')];
    rena.items = []; rena.inventory = [...rena.weapons];
    rena.equippedWeaponIndex = 1;
    const staff = data.weapons.get('physic_staff')!;
    expect(healAmountForWeapon(rena, staff)).toBe(18);
    expect(quickCardHtml(data, rena, 'p.png')).toContain('<span>回復</span><b>+18</b>');
    const dispatch = healDispatchFor(rena, kai, staff);
    expect(dispatch).toEqual({ staffId: 'physic_staff', staffName: '遠癒之杖', distance: 2, healPower: 18, healTier: 'ranged' });
    const main = read('src/main.ts');
    expect(main).toContain('const healDispatch = healDispatchFor(healer, target, healStaff);');
    expect(main).toContain('healTier: healDispatch.healTier');
    const battle = read('src/render/battleScene.ts');
    expect(battle).toContain('ranged 真切鏡');
    expect(battle).toContain('healer.root.alpha = 0; target.root.x = W / 2;');
  });

  it('預測 HIT/CRT 100% + Spd 99 滿載結構與防裁切 CSS', () => {
    const html = forecastStatsHtml({ hp: 99, hpAfter: 1, damage: 99, strikes: 2, hit: 100, crit: 100, spd: 99 });
    expect(html).toContain('<span>HIT 100%</span><span>CRT 100%</span><span>Spd 99</span>');
    const css = read('index.html');
    expect(css).toContain('.fc-stats{box-sizing:border-box!important;width:100%!important;padding:0 12%!important}');
    expect(css).toContain('font-variant-numeric:tabular-nums!important');
    expect(read('src/main.ts')).toContain('forecastStatsHtml({');
  });
});
