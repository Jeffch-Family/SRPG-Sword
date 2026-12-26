import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame, applyReinforcements } from '../src/core/state';
import { completeCantoMove, movementRange, terrainAt } from '../src/core/grid';
import { forecast, getEffectiveSpeed, healAmount, healAmountForWeapon, resolveCombat } from '../src/core/combat';
import { derivedStats, epithetForUnit, quickCardTerrainName } from '../src/core/detail';
import { compareWeapons } from '../src/core/advanced';
import { battleBgGrade, healDisplay, partyDrawerModel } from '../src/core/viewport';
import { makeItem } from '../src/core/inventory';
import { Rng } from '../src/core/rng';
import { resolveHealTier } from '../src/render/skillFx';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
function setup() {
  const data = loadGameData();
  const state = createGame(data, 51);
  const by = (id: string) => state.units.find((u) => u.charId === id)!;
  return { data, state, by };
}
function giveWeapons(data: any, u: any, ids: string[], equipped = 0) {
  u.weapons = ids.map((id) => makeItem(data, id));
  u.inventory = [...u.weapons, ...u.items];
  u.equippedWeaponIndex = equipped;
}

describe('#22-v10 巴頓再移動 Canto', () => {
  it('擊殺進再移動→實際移新格→acted/idle/藍格清空來源/待行減1，finally 防卡死', () => {
    const { data, state, by } = setup();
    const barton = by('barton');
    barton.x = 2; barton.y = 11; barton.acted = false;
    const pendingBefore = partyDrawerModel(state.units).pending;
    const tiles = movementRange(data, data.chapter, state.units, barton, 7);
    const dest = tiles.get('3,11')!;
    expect(dest).toBeTruthy();
    const result = completeCantoMove(barton, dest);
    expect([barton.x, barton.y]).toEqual([3, 11]);
    expect(barton.acted).toBe(true);
    expect(result).toEqual({ acted: true, mode: 'idle' });
    expect(partyDrawerModel(state.units).pending).toBe(pendingBefore - 1);
    const main = read('src/main.ts');
    expect(main).toContain('completeCantoMove(unit, tile);');
    expect(main).toContain('} finally {');
    expect(main).toContain('moveTiles = new Map(); remainingMov = 0;');
    expect(main).toContain('mapScene.clearHighlights();');
    expect(read('src/render/mapScene.ts')).toContain('rAF 停滯保底');
  });
});

describe('#22-v10 河道木橋與戰鬥暮色', () => {
  it('河道貫通上緣至底緣、橋格保留、單條緞帶無逐格亮藍磚', () => {
    const { data } = setup();
    for (let y = 0; y < 12; y++) {
      const ids = [terrainAt(data, data.chapter, 4, y).id, terrainAt(data, data.chapter, 5, y).id];
      expect(ids, `row ${y}`).toEqual(y === 6 || y === 7 ? ['bridge', 'bridge'] : ['river', 'river']);
    }
    const map = read('src/render/mapScene.ts');
    expect(map).toContain('單一條完整貫通厚塗河道');
    expect(map).toContain('草地覆蓋帶：徹底抹除底圖殘留舊灰河彎');
    expect(map).toContain('上游貫通地圖上緣');
    expect(map).toContain('下游銜接地圖底緣');
    expect(map).toContain('木橋一體橋面');
    expect(map).toContain('無 2x2 四格十字中縫');
    expect(map).not.toContain("wg.addColorStop(0, '#2a7fc4')");
  });

  it('木橋/森林暖紫暮霞天空漸層夠強且不抹黑，覆層覆蓋2W全景不切換', () => {
    const bridge = battleBgGrade('bridge'), forest = battleBgGrade('forest');
    expect(bridge.skyAlpha).toBeLessThanOrEqual(0.1); // #23-A-Fix 新背景停用暮霞覆層
    expect(forest.skyAlpha).toBeLessThanOrEqual(0.1);
    expect(bridge.brightness).toBeGreaterThanOrEqual(0.65);
    expect(forest.brightness).toBeGreaterThanOrEqual(0.65);
    const battle = read('src/render/battleScene.ts');
    expect(battle).toContain('天空暮霞漸層覆層'); expect(battle).toContain('覆蓋全景2W'); // #26-A 單張2W全景覆層
    expect(battle).toContain('dusk.rect(-W * .6'); expect(battle).toContain("bgR.label = 'bg-mirror'");
    expect(battle).not.toContain('this.dualBg'); // 無每端背景切換
    expect(battle).toContain('wrap.addChild(dusk);');
    expect(battle).toContain('bg.tint = grade.tint;');
  });
});

describe('#22-v10 稱號/治療/攻速一致性', () => {
  it('速查稱號=詳細稱號來源，絕不含陣營名', () => {
    const { data, state, by } = setup();
    state.turn = 3; applyReinforcements(state);
    const expected: Record<string, string> = {
      kai: '異鄉之劍', barton: '誓約老騎士', nia: '弓道部射手',
      sister_mio: '聖光祈禱者', lise: '炎紋魔導士',
    };
    for (const [id, title] of Object.entries(expected)) {
      const u = by(id);
      expect(epithetForUnit(data, u), id).toBe(title);
      expect(epithetForUnit(data, u)).toBe(data.characters.get(id)!.title);
      expect(['異鄉義軍', '同盟騎士', '同盟修女', '同盟法師']).not.toContain(epithetForUnit(data, u));
      // 即使舊存檔 title 被陣營污染，定義來源仍導正
      expect(epithetForUnit(data, { ...u, title: '異鄉義軍' })).toBe(title);
    }
    expect(read('src/main.ts')).toContain(`quickCardHtml(data, u, portraitUrl(u), portraitStyle(u.charId, 'face'))`);
    expect(read('src/core/detail.ts')).toContain('稱號「${epithet}」');
  });

  it('遠癒之杖 HUD=確認=實補同公式，距>=2 ranged', () => {
    const { data, state, by } = setup();
    const rena = by('sister_mio'); const kai = by('kai');
    rena.wlv = 8; rena.skillIds = []; rena.stats.mag = 7; rena.stats.cha = 10; // 遠癒12+3+2=17
    rena.x = 2; rena.y = 11; kai.x = 5; kai.y = 11; kai.hp = 1;
    giveWeapons(data, rena, ['heal_staff', 'physic_staff'], 1);
    const staff = data.weapons.get('physic_staff')!;
    const confirmPower = healAmountForWeapon(rena, staff);
    expect(confirmPower).toBe(17);
    expect(healAmount(data, rena)).toBe(17);
    const result = resolveCombat(data, data.chapter, rena, kai, new Rng(51));
    expect(result.events[0].healed).toBe(17);
    expect(healDisplay(Math.max(17, confirmPower), 17).hudAmount).toBe(17);
    expect(resolveHealTier({ distance: 3, weaponId: 'physic_staff', weaponName: '遠癒之杖' })).toBe('ranged');
    const main = read('src/main.ts');
    expect(main).toContain('const healStaff = equippedWeapon(data, healer);');
    expect(main).toContain('const healDispatch = healDispatchFor(healer, target, healStaff);');
    expect(main).toContain('healTier: healDispatch.healTier');
    void state;
  });

  it('閃光速查攻速=預測頂卡 Spd=比較條攻速（getEffectiveSpeed 唯一來源）', () => {
    const { data, state, by } = setup();
    const rena = by('sister_mio');
    const enemy = state.units.find((u) => u.faction === 'enemy' && !u.isBoss)!;
    rena.wlv = 8; rena.x = 2; rena.y = 11; enemy.x = 4; enemy.y = 11;
    giveWeapons(data, rena, ['physic_staff', 'flash_light'], 1);
    const flash = data.weapons.get('flash_light')!;
    const quick = derivedStats(data, rena).atkSpeed;
    const fc = forecast(data, data.chapter, rena, enemy);
    const rows = compareWeapons(data, rena, data.weapons.get('physic_staff')!, flash, enemy);
    const compare = Number(rows.find((r) => r.label === '攻速')!.next);
    expect(quick).toBe(getEffectiveSpeed(rena, flash));
    expect(fc.attackerAS).toBe(quick);
    expect(compare).toBe(quick);
    expect(read('src/main.ts')).toContain('spd: getEffectiveSpeed(u, uw)');
  });

  it('速查地形平地不含草地；非火杖尖不透明元素球覆蓋橘火', () => {
    expect(quickCardTerrainName('草地')).toBe('平地');
    expect(quickCardTerrainName('平地')).toBe('平地');
    const main = read('src/main.ts');
    expect(read('src/core/detail.ts')).toContain('${quickCardTerrainName(terr.name)}｜防${sgn(terr.defBonus)}｜迴${sgn(terr.avoidBonus)}');
    const fx = read('src/render/classFx.ts');
    expect(fx).toContain("veil.label = 'staff-element-veil';");
    expect(fx).toContain('遮罩全程不透明，禁淡出露橘火');
    expect(read('src/render/battleScene.ts')).toContain("orb.label = 'staff-element-orb';");
  });
});
