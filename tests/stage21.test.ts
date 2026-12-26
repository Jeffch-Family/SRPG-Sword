import { describe, it, expect } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { forecast } from '../src/core/combat';
import { equippedWeapon } from '../src/core/grid';
import {
  forecastWeaponOptions, equipWeaponAt, terrainBgGroup, shouldDualBackground, parseBattleAnim,
} from '../src/core/advanced';
import { addToBag, makeItem } from '../src/core/inventory';

function setup() {
  const data = loadGameData();
  const state = createGame(data, 42);
  const byUid = (uid: string) => state.units.find((x) => x.uid === uid)!;
  return { data, state, byUid, chapter: data.chapter };
}

describe('階段2.1 戰前切換武器', () => {
  it('巴頓背包槍+劍皆可選，切換後裝備同步且預測即時更新', () => {
    const { data, byUid, chapter } = setup();
    const barton = byUid('barton'); const soldier = byUid('soldier_1');
    barton.x = 5; barton.y = 5; soldier.x = 6; soldier.y = 5;
    addToBag(data, barton, makeItem(data, 'iron_sword')); // #22-Hotfix開局只鐵槍+飛投，雙修切劍以手動配給驗證
    const opts = forecastWeaponOptions(data, barton, 1);
    expect(opts.map((o) => o.weapon.id)).toEqual(['iron_lance', 'javelin', 'iron_sword']); // #22-Hotfix開局鐵槍+飛投，手動補鐵劍驗雙修
    expect(opts[0].equipped).toBe(true);
    const before = forecast(data, chapter, barton, soldier);
    expect(equipWeaponAt(barton, opts[2].index)).toBe(true);
    expect(equippedWeapon(data, barton)?.id).toBe('iron_sword');
    expect(barton.inventory.map((i) => i.itemId)).toEqual(['iron_lance', 'javelin', 'iron_sword']); // #22-v4 切換不重排槽位
expect(barton.equippedWeaponIndex).toBe(2);
    const after = forecast(data, chapter, barton, soldier);
    // 劍 vs 槍相剋不利，槍 vs 槍無相剋：命中/傷害/相剋明細應改變
    expect(after.attacker.mods?.triangleHit).toBe(-15);
    expect(before.attacker.mods?.triangleHit).toBe(0);
    expect(after.attacker.hit).not.toBe(before.attacker.hit);
  });

  it('射程外武器標記不可選、道具與治療杖不列入', () => {
    const { data, byUid } = setup();
    const kai = byUid('kai'); // 鐵劍 + 傷藥
    kai.inventory.push({ itemId: 'steel_sword', uses: 30 }, { itemId: 'javelin', uses: 20 });
    const dist1 = forecastWeaponOptions(data, kai, 1);
    expect(dist1.map((o) => o.weapon.id)).not.toContain('vulnerary');
    const dist2 = forecastWeaponOptions(data, kai, 2);
    expect(dist2.find((o) => o.weapon.id === 'iron_sword')?.inRange).toBe(false);
    expect(dist2.find((o) => o.weapon.id === 'javelin')).toMatchObject({ locked: true, lockReason: '武器種不符', inRange: false }); // #22鎖定灰顯不排除
    const mio = byUid('sister_mio');
    expect(forecastWeaponOptions(data, mio, 1)).toEqual([]);
  });
});

describe('階段2.1 雙背景與動畫開關', () => {
  it('地形背景分組與雙背景條件', () => {
    expect(terrainBgGroup('forest')).toBe('forest');
    expect(terrainBgGroup('river')).toBe('bridge');
    expect(terrainBgGroup('gate')).toBe('fort');
    expect(terrainBgGroup('plain')).toBe('plain');
    expect(shouldDualBackground(2, 'plain', 'forest')).toBe(false);
    expect(shouldDualBackground(2, 'plain', 'village')).toBe(false);
    expect(shouldDualBackground(1, 'plain', 'forest')).toBe(false);
    expect(shouldDualBackground(3, 'fort', 'wall')).toBe(false); // #23-A-Polish 同背景群雙人同框不切鏡
    expect(shouldDualBackground(2, 'plain', 'plain')).toBe(false); // #23-A-Polish 同地形不閃現
  });

  it('戰鬥動畫開關解析（預設 ON，off 才關）', () => {
    expect(parseBattleAnim(null)).toBe(true);
    expect(parseBattleAnim('on')).toBe(true);
    expect(parseBattleAnim('off')).toBe(false);
  });
});
