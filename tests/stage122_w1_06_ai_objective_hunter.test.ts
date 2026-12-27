import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { decideAi, collectObjectiveTargets } from '../src/core/ai';
import { manhattan } from '../src/core/grid';
import type { ChapterDef } from '../src/core/types';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

function openFieldChapter(base: ChapterDef, extra: Partial<ChapterDef> = {}): ChapterDef {
  return {
    ...base,
    id: 'test_obj_hunter',
    map: {
      width: 12,
      height: 5,
      terrain: Array.from({ length: 5 }, () => 'pppppppppppp'),
      legend: { p: 'plain' },
    },
    playerDeploy: [],
    enemies: [],
    events: [],
    ...extra,
  };
}

describe('stage122 W1-06：objective_hunter AI 目標鎖定推進、阻擋破陣與無目標安全降級', () => {
  it('存在未救礦工牢籠或未開寶箱時，objective_hunter 優先朝目標推進而非繞路打我方', () => {
    const data = loadGameData('chapter01');
    const state = createGame(data, 1);
    const player = { ...state.units.find((u) => u.charId === 'kai')!, x: 2, y: 2, hp: 20, maxHp: 20, alive: true };
    const hunter = {
      ...state.units.find((u) => u.faction === 'enemy')!,
      uid: 'exec_1', x: 4, y: 2, mov: 5, ai: 'objective_hunter', alive: true,
    };
    const ch = openFieldChapter(data.chapter, {
      minerCages: [{ id: 'miner_east', x: 11, y: 2, executeTurn: 6 }],
    });

    const d = decideAi(data, ch, [player, hunter], hunter, { minerCages: { miner_east: 'trapped' } });
    // 即使玩家就在左側 2 格射程可及處，hunter 仍優先向東推進接近牢籠（x=9, y=2）
    expect(d.targetUid).toBeUndefined();
    expect(manhattan(d.moveTo, { x: 11, y: 2 })).toBeLessThan(manhattan(hunter, { x: 11, y: 2 }));
    expect(d.moveTo.x).toBe(9);
  });

  it('在狹道被我方完全阻擋無法更靠近目標時，objective_hunter 改為攻擊阻擋者破陣', () => {
    const data = loadGameData('chapter01');
    const state = createGame(data, 2);
    const ch: ChapterDef = {
      ...data.chapter,
      id: 'test_corridor_block',
      map: {
        width: 8,
        height: 1,
        terrain: ['pppppppp'],
        legend: { p: 'plain' },
      },
      playerDeploy: [],
      enemies: [],
      events: [],
      chests: [{ id: 'east_chest', x: 7, y: 0, gold: 300 }],
    };
    const hunter = {
      ...state.units.find((u) => u.faction === 'enemy')!,
      uid: 'exec_block', x: 2, y: 0, mov: 4, ai: 'objective_hunter', alive: true,
    };
    const blocker = {
      ...state.units.find((u) => u.charId === 'kai')!,
      x: 3, y: 0, hp: 25, maxHp: 25, alive: true,
    };

    const d = decideAi(data, ch, [blocker, hunter], hunter, { openedChests: new Set<string>() });
    // 右側通道被 blocker 堵死無法前進，必須攻擊 blocker 破陣
    expect(d.targetUid).toBe(blocker.uid);
  });

  it('當寶箱皆開啟、牢籠皆非 trapped 且無目標格時，安全降級為標準 aggressive 追擊 AI', () => {
    const data = loadGameData('chapter01');
    const state = createGame(data, 3);
    const player = { ...state.units.find((u) => u.charId === 'kai')!, x: 2, y: 2, hp: 20, maxHp: 20, alive: true };
    const hunter = {
      ...state.units.find((u) => u.faction === 'enemy')!,
      uid: 'exec_fallback', x: 4, y: 2, mov: 5, ai: 'objective_hunter', alive: true,
    };
    const ch = openFieldChapter(data.chapter, {
      chests: [{ id: 'east_chest', x: 11, y: 2, gold: 300 }],
      minerCages: [{ id: 'miner_east', x: 10, y: 2, executeTurn: 6 }],
    });

    const ctx = {
      openedChests: new Set(['east_chest']),
      minerCages: { miner_east: 'rescued' as const },
    };
    expect(collectObjectiveTargets(ch, ctx)).toEqual([]);

    const d = decideAi(data, ch, [player, hunter], hunter, ctx);
    // 無目標後自動降級為 aggressive，直接撲向並攻擊射程內的 player
    expect(d.targetUid).toBe(player.uid);
  });

  it('src/main.ts 敵方階段已將 openedChests 與 minerCages 傳入 decideAi', () => {
    const main = read('src/main.ts');
    expect(main).toContain('openedChests: state.openedChests');
    expect(main).toContain('minerCages: state.minerCages');
  });
});
