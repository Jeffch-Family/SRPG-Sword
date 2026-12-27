import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { createGame, makeUnit, restoreSuspend } from '../src/core/state';
import { newCampaign } from '../src/core/campaign';
import { addToBag, makeItem } from '../src/core/inventory';
import { quickCardHtml } from '../src/core/detail';
import { snapshotUnits } from '../src/core/save';
import { Rng } from '../src/core/rng';
import {
  isGuaranteedDrop,
  guaranteedDropsOf,
  guaranteedDropNames,
  guaranteedDropBadgesHtml,
  rollEnemyDrops,
} from '../src/core/drops';

describe('Stage 130 (W2-04): 敵軍 dropTable 擊殺掉落系統（必掉／機率／自動進倉庫／詳情標記）', () => {
  it('必掉項目（chance >= 1）必然掉落給擊殺者，且不會重複觸發', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const campaign = newCampaign(data);
    const st = createGame(data, 1);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const enemy = st.units.find((u) => u.faction === 'enemy')!;
    enemy.dropTable = [{ itemId: 'chest_key', chance: 1 }];
    expect(isGuaranteedDrop(enemy.dropTable[0])).toBe(true);
    expect(guaranteedDropsOf(enemy).length).toBe(1);
    expect(guaranteedDropNames(data, enemy)).toEqual(['寶箱鑰匙']);

    // 敵軍未陣亡不掉落
    expect(rollEnemyDrops(data, campaign, enemy, kai, new Rng(1))).toEqual([]);

    // 陣亡後掉落至擊殺者道具欄
    enemy.alive = false;
    enemy.hp = 0;
    const awards = rollEnemyDrops(data, campaign, enemy, kai, new Rng(1));
    expect(awards.length).toBe(1);
    expect(awards[0].itemId).toBe('chest_key');
    expect(awards[0].guaranteed).toBe(true);
    expect(awards[0].deliveredTo).toBe('unit');
    expect(kai.items.some((i) => i.itemId === 'chest_key')).toBe(true);

    // 再次呼叫不會重複掉落
    expect(rollEnemyDrops(data, campaign, enemy, kai, new Rng(1))).toEqual([]);
  });

  it('擊殺者背包滿欄時自動轉入隊伍倉庫（convoy）', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const campaign = newCampaign(data);
    const st = createGame(data, 2);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const enemy = st.units.find((u) => u.faction === 'enemy')!;

    // 塞滿 kai 道具欄（4/4）
    while (kai.items.length < 4) addToBag(data, kai, makeItem(data, 'vulnerary'));
    enemy.dropTable = [{ itemId: 'chest_key', chance: 1 }];
    enemy.alive = false;
    const convoyBefore = campaign.convoy.length;

    const awards = rollEnemyDrops(data, campaign, enemy, kai, new Rng(3));
    expect(awards.length).toBe(1);
    expect(awards[0].deliveredTo).toBe('convoy');
    expect(campaign.convoy.length).toBe(convoyBefore + 1);
    expect(campaign.convoy.some((i) => i.itemId === 'chest_key')).toBe(true);
  });

  it('機率掉落依 rng 判定，並於敵軍速查卡顯示必掉標記且支援中斷存檔保存', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const campaign = newCampaign(data);
    const u = makeUnit(data, 'drop_enemy', {
      characterId: 'soldier',
      x: 3,
      y: 3,
      dropTable: [
        { itemId: 'chest_key', chance: 1 },
        { itemId: 'silver_bow', chance: 0.5 },
      ],
    }, 'enemy');

    expect(guaranteedDropBadgesHtml(data, u)).toContain('必掉：寶箱鑰匙');
    expect(quickCardHtml(data, u, '')).toContain('必掉：寶箱鑰匙');

    // 中斷存檔保留 dropTable
    const restored = restoreSuspend(data, {
      version: 1, savedAt: new Date().toISOString(), campaign,
      chapterId: 'chapter01', turn: 1, phase: 'player',
      units: snapshotUnits([u]), eventsDone: [], bossDialogueDone: false, goldEarned: 0,
    });
    expect(restored.units[0].dropTable?.length).toBe(2);

    // 機率 0.5 多次擲骰可同時測出掉落與未掉落
    let silverHits = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const e = makeUnit(data, `e_${seed}`, {
        characterId: 'soldier', x: 3, y: 3, dropTable: [{ itemId: 'silver_bow', chance: 0.5 }],
      }, 'enemy');
      e.alive = false;
      const c = newCampaign(data);
      const res = rollEnemyDrops(data, c, e, null, new Rng(seed));
      if (res.length > 0) silverHits++;
    }
    expect(silverHits).toBeGreaterThan(0);
    expect(silverHits).toBeLessThan(20);

    const mainSrc = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
    expect(mainSrc).toContain('rollEnemyDrops');
  });
});
