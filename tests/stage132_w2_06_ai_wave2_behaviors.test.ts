import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { manhattan } from '../src/core/grid';
import {
  decideAi,
  decideCantoRetreat,
  areFactionsHostile,
  thirdPartyHateWeight,
} from '../src/core/ai';

describe('Stage 132 (W2-06): Wave 2 AI 擴充（cavalry_hit_run / ally_npc_escort / third_party_hate）', () => {
  it('cavalry_hit_run 攻擊後利用剩餘移動力退離敵方（回傳 retreatTo 與 retreatPath）', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const st = createGame(data, 1);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const cav = {
      ...st.units.find((u) => u.charId === 'barton')!,
      uid: 'enemy_cav', faction: 'enemy' as const, ai: 'cavalry_hit_run',
      x: 6, y: 5, mov: 7,
    };
    kai.x = 7; kai.y = 5;

    const decision = decideAi(data, data.chapter, [kai, cav], cav);
    expect(decision.targetUid).toBe(kai.uid);
    expect(decision.retreatTo).toBeDefined();
    expect(decision.retreatPath && decision.retreatPath.length > 1).toBe(true);
    // 撤退後與目標距離大於攻擊格距離
    const atkDist = manhattan(decision.moveTo, kai);
    const retDist = manhattan(decision.retreatTo!, kai);
    expect(retDist).toBeGreaterThan(atkDist);

    // 無剩餘移動力時不撤退
    expect(decideCantoRetreat(data, data.chapter, [kai, cav], cav, decision.moveTo, 0)).toBeNull();
  });

  it('ally_npc_escort 逃難型全力朝撤離格移動；護衛型朝最近我方靠攏', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const st = createGame(data, 2);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const enemy = st.units.find((u) => u.faction === 'enemy')!;
    const refugee = { ...kai, uid: 'refugee_1', charId: 'refugee', faction: 'player' as const, team: 'ally' as const, ai: 'ally_npc_escort', x: 6, y: 5, mov: 4 };
    kai.x = 2; kai.y = 5;
    enemy.x = 8; enemy.y = 5;

    // 逃難型：朝撤離點 (1, 5) 移動
    const escapeDec = decideAi(data, data.chapter, [kai, enemy, refugee], refugee, {
      escapeTiles: [{ x: 1, y: 5 }],
    });
    expect(manhattan(escapeDec.moveTo, { x: 1, y: 5 })).toBeLessThan(manhattan(refugee, { x: 1, y: 5 }));

    // 護衛型：無撤離格時朝我方 kai (2,5) 靠攏
    const escortDec = decideAi(data, data.chapter, [kai, enemy, refugee], refugee);
    expect(manhattan(escortDec.moveTo, kai)).toBeLessThan(manhattan(refugee, kai));
  });

  it('third_party_hate 依仇恨權重動態切換目標（預設優先 player，受第三方挑釁 +80 後改優先反打第三方），黑羽司／霧島朔避開難民', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const st = createGame(data, 3);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const soldier = st.units.find((u) => u.faction === 'enemy')!;
    const third = { ...soldier, uid: 'third_1', faction: 'enemy' as const, team: 'third_party' as const, ai: 'third_party_hate', x: 5, y: 5, mov: 5 };
    const enemyNear = { ...soldier, uid: 'enemy_near', faction: 'enemy' as const, x: 5, y: 4 };
    const refugee = { ...kai, uid: 'refugee_2', faction: 'player' as const, team: 'ally' as const, x: 6, y: 5 };
    kai.x = 5; kai.y = 6;

    expect(areFactionsHostile('player', 'ally')).toBe(false);
    expect(areFactionsHostile('enemy', 'third_party')).toBe(true);
    expect(thirdPartyHateWeight(third, kai)).toBe(100);
    expect(thirdPartyHateWeight(third, enemyNear)).toBe(65);
    expect(thirdPartyHateWeight(third, enemyNear, { hateBonus: { enemy: 80 } })).toBe(145);

    // 預設仇恨：player(100) > enemy(65)，先攻擊 kai
    const decDefault = decideAi(data, data.chapter, [kai, enemyNear, third], third);
    expect(decDefault.targetUid).toBe(kai.uid);

    // 遭 enemy 攻擊後仇恨 +80（145 > 100），優先反打 enemyNear
    const decProvoked = decideAi(data, data.chapter, [kai, enemyNear, third], third, {
      hateBonus: { enemy: 80 },
    });
    expect(decProvoked.targetUid).toBe(enemyNear.uid);

    // 宿敵保護難民規則：tsukasa / saku 對 ally 仇恨為 0，不會攻擊難民
    const saku = { ...third, uid: 'saku', charId: 'saku' };
    expect(thirdPartyHateWeight(saku, refugee)).toBe(0);
    const decNoRefugee = decideAi(data, data.chapter, [refugee, saku], saku);
    expect(decNoRefugee.targetUid).toBeUndefined();

    const mainSrc = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
    expect(mainSrc).toContain('decision.retreatPath');
  });
});
