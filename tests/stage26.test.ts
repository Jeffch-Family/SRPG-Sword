import { describe, it, expect } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { movementRange, terrainAt, keyOf } from '../src/core/grid';

describe('stage2.6 雙排橋', () => {
  it('敵佔橋東出口一格，主角仍由另一排過橋到東岸', () => {
    const data = loadGameData('chapter01'); const st = createGame(data);
    for (const [x,y] of [[4,6],[5,6],[4,7],[5,7]] as const)
      expect(terrainAt(data, data.chapter, x, y).id).toBe('bridge');
    const kai = st.units.find(u => u.charId === 'kai')!;
    kai.x = 3; kai.y = 7;
    const enemy = st.units.find(u => u.faction === 'enemy')!;
    enemy.x = 6; enemy.y = 7; // 堵住下排東出口（截圖情境）
    st.units.forEach(u => { if (u.faction === 'enemy' && u.uid !== enemy.uid) u.alive = false; });
    const range = movementRange(data, data.chapter, st.units, kai);
    expect(range.has(keyOf(6, 7))).toBe(false); // 敵佔格不可停
    expect(range.has(keyOf(4, 6))).toBe(true);
    expect(range.has(keyOf(5, 6))).toBe(true);
    expect(range.has(keyOf(6, 6))).toBe(true); // 東岸
    expect(range.has(keyOf(7, 6))).toBe(true);
    const path = range.get(keyOf(6, 6))!.path;
    expect(path.some(p => p.y === 6 && (p.x === 4 || p.x === 5))).toBe(true); // 路徑走上排橋
    expect(path.some(p => p.x === 6 && p.y === 7)).toBe(false);
  });
  it('敵佔上排橋格時下排仍可過', () => {
    const data = loadGameData('chapter01'); const st = createGame(data);
    const kai = st.units.find(u => u.charId === 'kai')!; kai.x = 3; kai.y = 6;
    const enemy = st.units.find(u => u.faction === 'enemy')!;
    enemy.x = 5; enemy.y = 6;
    st.units.forEach(u => { if (u.faction === 'enemy' && u.uid !== enemy.uid) u.alive = false; });
    const range = movementRange(data, data.chapter, st.units, kai);
    expect(range.has(keyOf(6, 7))).toBe(true);
  });
});
