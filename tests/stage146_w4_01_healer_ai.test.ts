import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { decideAi } from '../src/core/ai';
import { manhattan } from '../src/core/grid';
import type { Unit } from '../src/core/types';

function makePlainUnit(overrides: Partial<Unit> & { uid: string; charId: string; x: number; y: number }): Unit {
  return {
    name: overrides.charId,
    classId: 'soldier',
    faction: 'enemy',
    level: 10,
    exp: 0,
    stats: { hp: 30, str: 10, mag: 8, skl: 10, spd: 10, lck: 5, def: 8, res: 6, cha: 5, con: 6 },
    maxHp: 30,
    hp: 30,
    mov: 5,
    weapons: [{ itemId: 'steel_lance', uses: 20 }],
    items: [],
    inventory: [{ itemId: 'steel_lance', uses: 20 }],
    equippedWeaponIndex: 0,
    wlv: 5,
    wlvGrowth: 30,
    winPoints: 0,
    traits: [],
    weaponTypes: ['lance'],
    promotionStage: 1,
    skillIds: [],
    colorTheme: '#ef4444',
    isLord: false,
    isBoss: false,
    acted: false,
    alive: true,
    goldDrop: 0,
    growthRates: {},
    portrait: '',
    ...overrides,
  };
}

function openChapter(data: ReturnType<typeof loadGameData>) {
  return {
    ...data.chapter,
    map: {
      width: 12,
      height: 12,
      terrain: Array.from({ length: 12 }, () => '.'.repeat(12)),
      legend: { '.': 'plain' },
    },
    chests: [],
    minerCages: [],
    objectiveTiles: [],
    escapeTiles: [],
  };
}

describe('W4-01 healer AI（敵方／友軍補師行為）', () => {
  it('優先治療射程內 HP% 最低且 < 80% 友軍', () => {
    const data = loadGameData('chapter01');
    const chapter = openChapter(data);
    const healer = makePlainUnit({
      uid: 'h1',
      charId: 'imperial_cleric',
      classId: 'cleric',
      x: 5,
      y: 5,
      ai: 'healer',
      weapons: [{ itemId: 'heal_staff', uses: 10 }],
      inventory: [{ itemId: 'heal_staff', uses: 10 }],
      weaponTypes: ['staff'],
    });
    const wounded70 = makePlainUnit({ uid: 'e1', charId: 'soldier', x: 6, y: 5, maxHp: 30, hp: 21 });
    const wounded30 = makePlainUnit({ uid: 'e2', charId: 'soldier', x: 4, y: 5, maxHp: 30, hp: 9 });
    const player = makePlainUnit({ uid: 'p1', charId: 'kai', faction: 'player', x: 1, y: 1 });

    const d = decideAi(data, chapter, [healer, wounded70, wounded30, player], healer);
    expect(d.action).toBe('heal');
    expect(d.healTargetUid).toBe('e2');
    expect(d.staffIndex).toBe(0);
    expect(manhattan(d.moveTo, wounded30)).toBeGreaterThanOrEqual(1);
    expect(manhattan(d.moveTo, wounded30)).toBeLessThanOrEqual(1);
  });

  it('忽略 HP >= 80% 的友軍', () => {
    const data = loadGameData('chapter01');
    const chapter = openChapter(data);
    const healer = makePlainUnit({
      uid: 'h1',
      charId: 'imperial_cleric',
      classId: 'cleric',
      x: 5,
      y: 5,
      ai: 'healer',
      weapons: [{ itemId: 'heal_staff', uses: 10 }],
      inventory: [{ itemId: 'heal_staff', uses: 10 }],
      weaponTypes: ['staff'],
    });
    const ally80 = makePlainUnit({ uid: 'e1', charId: 'soldier', x: 6, y: 5, maxHp: 30, hp: 24 });
    const player = makePlainUnit({ uid: 'p1', charId: 'kai', faction: 'player', x: 0, y: 5 });

    const d = decideAi(data, chapter, [healer, ally80, player], healer);
    expect(d.action).toBe('wait');
    expect(d.healTargetUid).toBeUndefined();
  });

  it('無傷患時站在主力後方 2 格安全位（遠離敵軍）', () => {
    const data = loadGameData('chapter01');
    const chapter = openChapter(data);
    const healer = makePlainUnit({
      uid: 'h1',
      charId: 'imperial_cleric',
      classId: 'cleric',
      x: 5,
      y: 5,
      ai: 'healer',
      weapons: [{ itemId: 'heal_staff', uses: 10 }],
      inventory: [{ itemId: 'heal_staff', uses: 10 }],
      weaponTypes: ['staff'],
    });
    const anchor = makePlainUnit({ uid: 'b1', charId: 'boss', x: 4, y: 5, level: 15, isBoss: true, maxHp: 40, hp: 40 });
    const player = makePlainUnit({ uid: 'p1', charId: 'kai', faction: 'player', x: 0, y: 5 });

    const d = decideAi(data, chapter, [healer, anchor, player], healer);
    expect(d.action).toBe('wait');
    expect(manhattan(d.moveTo, anchor)).toBe(2);
    expect(manhattan(d.moveTo, player)).toBeGreaterThan(manhattan(anchor, player));
  });

  it('法杖耐久歸零時安全待機不報錯', () => {
    const data = loadGameData('chapter01');
    const state = createGame(data);
    const chapter = openChapter(data);
    const healer = makePlainUnit({
      uid: 'h1',
      charId: 'imperial_cleric',
      classId: 'cleric',
      x: 5,
      y: 5,
      ai: 'healer',
      weapons: [{ itemId: 'heal_staff', uses: 0 }],
      inventory: [{ itemId: 'heal_staff', uses: 0 }],
      weaponTypes: ['staff'],
    });
    const wounded = makePlainUnit({ uid: 'e1', charId: 'soldier', x: 6, y: 5, maxHp: 30, hp: 5 });
    const player = state.units.find((u) => u.faction === 'player')!;

    const d = decideAi(data, chapter, [healer, wounded, player], healer);
    expect(d.action).toBe('wait');
    expect(d.healTargetUid).toBeUndefined();
    expect(d.moveTo).toEqual({ x: 5, y: 5 });
  });
});
