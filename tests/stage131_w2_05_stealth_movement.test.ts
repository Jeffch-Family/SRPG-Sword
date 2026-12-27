import { describe, it, expect } from 'vitest';
import { loadGameData, setChapter } from '../src/data/loader';
import { createGame, canOpenChest } from '../src/core/state';
import { moveCostOf, movementRange, threatRange, isStealthUnit, unitMovType } from '../src/core/grid';
import { detailJobBadge, detailJobSvg } from '../src/core/detail';
import type { ChapterDef } from '../src/core/types';

describe('Stage 131 (W2-05): stealth 潛行移動類型（地形消耗表、尋路高亮與詳情頁支援）', () => {
  it('data/terrain.json 每一種地形皆定義合法 stealth 移動耗（林地1、山地2、軌道0.5、河牆99）', () => {
    const data = loadGameData();
    for (const [id, t] of data.terrains) {
      expect(typeof t.moveCost.stealth).toBe('number');
      if (id === 'forest') expect(t.moveCost.stealth).toBe(1);
      if (id === 'mountain') expect(t.moveCost.stealth).toBe(2);
      if (id === 'rail') expect(t.moveCost.stealth).toBe(0.5);
      if (id === 'river' || id === 'wall') expect(t.moveCost.stealth).toBe(99);
    }
  });

  it('stealth 單位於森林與山地尋路範圍顯著優於步兵與騎兵，且不可穿越河流／城牆', () => {
    const data = loadGameData();
    data.classes.set('scout', {
      id: 'scout', name: '斥候', movType: 'stealth', baseMov: 6,
      usableWeapons: ['sword', 'bow'], traits: [],
    });
    setChapter(data, 'chapter01');
    const st = createGame(data, 1);
    const stealthUnit = { ...st.units.find((u) => u.charId === 'kai')!, uid: 'scout_test', classId: 'scout', mov: 4, x: 0, y: 1 };
    const footUnit = { ...st.units.find((u) => u.charId === 'kai')!, uid: 'foot_test', classId: 'lord', mov: 4, x: 0, y: 1 };

    expect(unitMovType(data, stealthUnit)).toBe('stealth');
    expect(isStealthUnit(data, stealthUnit)).toBe(true);
    expect(isStealthUnit(data, footUnit)).toBe(false);

    const testChapter: ChapterDef = {
      ...data.chapter,
      map: {
        width: 5,
        height: 3,
        terrain: [
          'wwwww',
          'pffmr',
          'ppppp',
        ],
        legend: { w: 'wall', p: 'plain', f: 'forest', m: 'mountain', r: 'river' },
      },
    };

    expect(moveCostOf(data, testChapter, stealthUnit, 1, 1)).toBe(1); // forest=1
    expect(moveCostOf(data, testChapter, footUnit, 1, 1)).toBe(2);    // foot forest=2
    expect(moveCostOf(data, testChapter, stealthUnit, 3, 1)).toBe(2); // mountain=2
    expect(moveCostOf(data, testChapter, stealthUnit, 4, 1)).toBe(99); // river=99
    expect(moveCostOf(data, testChapter, stealthUnit, 1, 0)).toBe(99); // wall=99

    // mov=4：stealth 可穿越 2 森林(2) + 1 山地(2) 抵達 (3,1)；foot 僅能走 2 森林無法進 (3,1)
    const sRange = movementRange(data, testChapter, [stealthUnit], stealthUnit);
    const fRange = movementRange(data, testChapter, [footUnit], footUnit);
    expect(sRange.has('3,1')).toBe(true);
    expect(fRange.has('3,1')).toBe(false);
    expect(sRange.has('4,1')).toBe(false);
    expect(sRange.has('1,0')).toBe(false);

    // 威脅範圍高亮包含由 (3,1) 射程覆蓋之 (4,1)
    const threat = threatRange(data, testChapter, [stealthUnit], stealthUnit);
    expect(threat.has('4,1')).toBe(true);
  });

  it('stealth 單位支援免費開寶箱，且詳情頁兵種徽章呈現「潛行・潛行系」與專屬 SVG', () => {
    const data = loadGameData();
    data.classes.set('scout', {
      id: 'scout', name: '斥候', movType: 'stealth', baseMov: 6,
      usableWeapons: ['sword'], traits: [],
    });
    setChapter(data, 'chapter03');
    const st = createGame(data, 1);
    const chest = data.chapter.chests![0];
    const scout = { ...st.units[0], classId: 'scout', x: chest.x, y: chest.y, items: [], inventory: [] };
    const chk = canOpenChest(st, scout);
    expect(chk.ok).toBe(true);
    if (chk.ok) expect(chk.free).toBe(true);

    const badge = detailJobBadge(scout, data.classes.get('scout'));
    expect(badge.movementLabel).toBe('潛行');
    expect(badge.family).toBe('stealth');
    expect(badge.className).toBe('ud-job-stealth');
    expect(badge.description).toBe('潛行・潛行系');
    expect(detailJobSvg(badge)).toContain('<svg');
  });
});
