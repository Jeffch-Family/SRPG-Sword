import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { createGame, startPlayerTurn, startEnemyTurnStatuses, endFactionTurnStatuses, restoreSuspend } from '../src/core/state';
import { movementRange } from '../src/core/grid';
import { rollSkill } from '../src/core/skills';
import { resolveCombat } from '../src/core/combat';
import { quickCardHtml, describeInventoryItem } from '../src/core/detail';
import { snapshotUnits } from '../src/core/save';
import { newCampaign } from '../src/core/campaign';
import { addToBag, makeItem } from '../src/core/inventory';
import { Rng } from '../src/core/rng';
import {
  applyStatus,
  hasStatus,
  isFrozen,
  isSkillSealed,
  isMagicSealed,
  tickPoisonTurnStart,
  tickStatusesTurnEnd,
  canUseAntidote,
  useAntidoteItem,
  statusBadgesHtml,
} from '../src/core/status';

describe('Stage 129 (W2-03): 異常狀態統一框架（毒／凍結／封印、回合結算、解毒藥與 UI 圖示）', () => {
  it('data/items.json 已入庫解毒藥 antidote 並具正確說明', () => {
    const data = loadGameData();
    const ant = data.weapons.get('antidote');
    expect(ant).toBeDefined();
    expect(ant?.type).toBe('item');
    expect(ant?.effect).toBe('cleanse_status');
    expect(ant?.price).toBe(400);
    expect(describeInventoryItem(ant!, 3)).toContain('解除中毒與凍結');
  });

  it('poison 回合開始扣最大 HP 10%（3..10，Boss 上限 5，最低鎖 1 HP）且回合結束自動遞減解除', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const st = createGame(data, 1);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    kai.maxHp = 40;
    kai.hp = 40;

    expect(applyStatus(kai, 'poison', { turns: 2 }).applied).toBe(true);
    expect(hasStatus(kai, 'poison')).toBe(true);

    startPlayerTurn(st);
    expect(kai.hp).toBe(36); // 40 * 10% = 4

    endFactionTurnStatuses(st, 'player');
    expect(hasStatus(kai, 'poison')).toBe(true); // 剩 1 回合

    kai.hp = 2;
    startPlayerTurn(st);
    expect(kai.hp).toBe(1); // 毒傷不致命

    endFactionTurnStatuses(st, 'player');
    expect(hasStatus(kai, 'poison')).toBe(false); // 自動解除

    // Boss 上限 5
    const boss = st.units.find((u) => u.isBoss)!;
    boss.maxHp = 100;
    boss.hp = 100;
    applyStatus(boss, 'poison', { turns: 3 });
    expect(tickPoisonTurnStart(boss)).toBe(5);
    expect(boss.hp).toBe(95);
  });

  it('freeze 使單位移動力降為 0（僅能停原格），受傷立即解凍，且 Boss 免疫凍結', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const st = createGame(data, 2);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const enemy = st.units.find((u) => u.faction === 'enemy' && !u.isBoss)!;
    const boss = st.units.find((u) => u.isBoss)!;

    expect(applyStatus(boss, 'freeze').applied).toBe(false);
    expect(applyStatus(kai, 'freeze', { turns: 1 }).applied).toBe(true);
    expect(isFrozen(kai)).toBe(true);

    const range = movementRange(data, data.chapter, st.units, kai);
    expect(range.size).toBe(1); // 僅原格

    // 受擊扣血後自動解凍
    kai.x = 4; kai.y = 5; kai.stats.def = 0; kai.hp = 30;
    enemy.x = 4; enemy.y = 6; enemy.stats.str = 25; enemy.stats.skl = 40;
    resolveCombat(data, data.chapter, enemy, kai, new Rng(7));
    expect(isFrozen(kai)).toBe(false);
  });

  it('seal 壓制主動技能發動（rollSkill=null）與魔法反擊，Boss 縮為 1 回合＋2 回合冷卻', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const st = createGame(data, 3);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const boss = st.units.find((u) => u.isBoss)!;

    applyStatus(kai, 'seal', { turns: 2, sealScope: 'skill_and_magic' });
    expect(isSkillSealed(kai)).toBe(true);
    expect(isMagicSealed(kai)).toBe(true);
    expect(rollSkill(data, kai, 'on_attack', new Rng(1), true)).toBeNull();

    const b1 = applyStatus(boss, 'seal', { turns: 3 });
    expect(b1.applied).toBe(true);
    if (b1.applied) expect(b1.status.turns).toBe(1);
    expect(boss.sealCooldown).toBe(2);

    // 冷卻期間不可再封
    expect(applyStatus(boss, 'seal').applied).toBe(false);
    tickStatusesTurnEnd(boss);
    expect(applyStatus(boss, 'seal').applied).toBe(false); // 剩 1 回合冷卻
    tickStatusesTurnEnd(boss);
    expect(applyStatus(boss, 'seal').applied).toBe(true); // 冷卻歸零可再封
  });

  it('antidote 解毒藥可解除 poison/freeze、消耗耐久，且速查卡與中斷存檔正確呈現與保存異常狀態', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const st = createGame(data, 4);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const ant = makeItem(data, 'antidote');
    addToBag(data, kai, ant);

    applyStatus(kai, 'poison', { turns: 3 });
    applyStatus(kai, 'freeze', { turns: 1 });
    expect(canUseAntidote(kai, kai.inventory)).toBe(true);

    // 速查卡與狀態徽章 HTML
    expect(statusBadgesHtml(kai)).toContain('中毒 3T');
    expect(statusBadgesHtml(kai)).toContain('凍結 1T');
    expect(quickCardHtml(data, kai, '')).toContain('status-poison');

    // 中斷存檔持久化 statuses
    const snaps = snapshotUnits(st.units);
    const restored = restoreSuspend(data, {
      version: 1, savedAt: new Date().toISOString(), campaign: newCampaign(data),
      chapterId: 'chapter01', turn: 2, phase: 'player', units: snaps, eventsDone: [],
      bossDialogueDone: false, goldEarned: 0,
    });
    const rKai = restored.units.find((u) => u.charId === 'kai')!;
    expect(hasStatus(rKai, 'poison')).toBe(true);
    expect(hasStatus(rKai, 'freeze')).toBe(true);

    // 使用解毒藥清除 poison & freeze
    const res = useAntidoteItem(kai, ant);
    expect(res.ok).toBe(true);
    expect(ant.uses).toBe(2);
    expect(hasStatus(kai, 'poison')).toBe(false);
    expect(hasStatus(kai, 'freeze')).toBe(false);

    // 敵方回合毒傷與 main.ts 接線檢查
    const enemy = st.units.find((u) => u.faction === 'enemy' && !u.isBoss)!;
    enemy.maxHp = 30; enemy.hp = 30;
    applyStatus(enemy, 'poison', { turns: 2 });
    startEnemyTurnStatuses(st);
    expect(enemy.hp).toBe(27);

    const mainSrc = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
    expect(mainSrc).toContain('canUseAntidote');
    expect(mainSrc).toContain('endFactionTurnStatuses');
    expect(mainSrc).toContain('startEnemyTurnStatuses');
  });
});
