import { describe, it, expect } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { movementRange, terrainAt, keyOf } from '../src/core/grid';
import { decideAi } from '../src/core/ai';
import { attackSpeed, forecast } from '../src/core/combat';
import { derivedStats } from '../src/core/detail';
import { gainExp } from '../src/core/growth';
import { Rng } from '../src/core/rng';

describe('stage2.5 橋通行 + 完整素質', () => {
  it('chapter01 橋兩格皆 bridge，河不可入、玩家可跨橋到東岸', () => {
    const data = loadGameData('chapter01'); const st = createGame(data);
    expect(terrainAt(data, data.chapter, 4, 7).id).toBe('bridge');
    expect(terrainAt(data, data.chapter, 5, 7).id).toBe('bridge');
    expect(terrainAt(data, data.chapter, 4, 6).id).toBe('bridge'); // 雙排橋上排
    expect(terrainAt(data, data.chapter, 5, 6).id).toBe('bridge');
    expect(terrainAt(data, data.chapter, 4, 5).id).toBe('river');
    const kai = st.units.find(u => u.charId === 'kai')!;
    kai.x = 3; kai.y = 7;
    // 清空東岸堵橋敵人以驗證地形本身
    st.units.forEach(u => { if (u.faction === 'enemy') u.alive = false; });
    const range = movementRange(data, data.chapter, st.units, kai);
    expect(range.has(keyOf(4, 7))).toBe(true);
    expect(range.has(keyOf(5, 7))).toBe(true);
    expect(range.has(keyOf(6, 7))).toBe(true); // 東岸
    expect(range.get(keyOf(6, 7))!.path).toEqual([{x:3,y:7},{x:4,y:7},{x:5,y:7},{x:6,y:7}]);
    expect(range.has(keyOf(4, 6))).toBe(true); // 上排橋
    expect(range.has(keyOf(4, 5))).toBe(false); // 河
    expect(range.has(keyOf(5, 8))).toBe(false);
  });
  it('AI 可經橋向西岸玩家移動', () => {
    const data = loadGameData('chapter01'); const st = createGame(data);
    const kai = st.units.find(u => u.charId === 'kai')!; kai.x = 2; kai.y = 7;
    st.units.forEach(u => { if (u.uid !== kai.uid && u.faction === 'player') u.alive = false; });
    const brigand = st.units.find(u => u.charId === 'brigand')!;
    brigand.x = 7; brigand.y = 7; brigand.ai = 'aggressive';
    st.units.forEach(u => { if (u.faction === 'enemy' && u.uid !== brigand.uid) u.alive = false; });
    const d = decideAi(data, data.chapter, st.units, brigand);
    expect(d.moveTo.x).toBeLessThanOrEqual(5); // 已跨/上橋
    expect(d.path.some(p => p.x === 5 && p.y === 7)).toBe(true);
  });
  it('魅力/體格/幸運反映衍生與預測，敵我一致', () => {
    const data = loadGameData(); const st = createGame(data);
    const kai = st.units.find(u => u.charId === 'kai')!;
    const enemy = st.units.find(u => u.faction === 'enemy')!;
    for (const u of [kai, enemy]) {
      expect(u.stats.cha).toBeGreaterThanOrEqual(0);
      expect(u.stats.con).toBeGreaterThan(0);
      const d = derivedStats(data, u);
      expect(d.critAvoid).toBe(u.stats.lck + Math.floor(u.stats.cha / 2));
      expect(d.range).toMatch(/^\d(~[1-9])?$/); // #22射程格式 1 / 1~2 / 2~3 / 1~5
    }
    const w = data.weapons.get('iron_axe')!;
    const before = attackSpeed(kai, w);
    kai.stats.con += 5;
    expect(attackSpeed(kai, w)).toBeGreaterThanOrEqual(before);
    kai.x = 5; kai.y = 11; enemy.x = 6; enemy.y = 11;
    const hit0 = forecast(data, data.chapter, kai, enemy).attacker.hit;
    kai.stats.cha += 10;
    expect(forecast(data, data.chapter, kai, enemy).attacker.hit).toBeGreaterThanOrEqual(hit0);
  });
  it('升級成長含魅力/體格', () => {
    const data = loadGameData(); const st = createGame(data);
    const kai = st.units.find(u => u.charId === 'kai')!;
    kai.growthRates = { ...kai.growthRates, cha: 100, con: 100 };
    const cha0 = kai.stats.cha, con0 = kai.stats.con;
    gainExp(kai, 100, new Rng(1));
    expect(kai.stats.cha).toBe(cha0 + 1);
    expect(kai.stats.con).toBe(con0 + 1);
  });
});
