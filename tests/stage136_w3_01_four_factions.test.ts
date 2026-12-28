import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import {
  PHASE_ORDER,
  createGame,
  nextActivePhase,
  startFactionTurn,
  endFactionTurnStatuses,
  recordFactionAttackHate,
  hateBonusFor,
  checkUnitEscaped,
  restoreSuspend,
  makeUnit,
} from '../src/core/state';
import { decideAi, areFactionsHostile, unitTeam, thirdPartyHateWeight } from '../src/core/ai';
import { movementRange, targetsForWeapon, unitTraits, manhattan } from '../src/core/grid';
import { snapshotUnits } from '../src/core/save';
import { factionLabelForUnit } from '../src/core/detail';
import { phaseBannerAllowed } from '../src/render/warAtmosphere';
import { resolveMapBgm, resolveBattleBgm } from '../src/audio/bgmLogic';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('stage136 (W3-01): 四陣營回合流、三方仇恨與馬車繞行 AI 接線', () => {
  it('四階段相位流轉：player → ally_npc → enemy → enemy2 → 新回合 player，空陣營自動略過（Ch.01–04 零回歸）', () => {
    expect(PHASE_ORDER).toEqual(['player', 'ally_npc', 'enemy', 'enemy2']);

    const data = loadGameData('chapter01');
    setChapter(data, 'chapter01');
    const st2 = createGame(data, 1);
    // 僅有 player + enemy 時，自動略過 ally_npc 與 enemy2
    expect(nextActivePhase(st2)).toEqual({ phase: 'enemy', newTurn: false });
    st2.phase = 'enemy';
    expect(nextActivePhase(st2)).toEqual({ phase: 'player', newTurn: true });

    // 加入 ally_npc 與 enemy2 後，完整依序經過四陣營
    const ally = { ...st2.units[0], uid: 'cart_1', charId: 'supply_cart', classId: 'supply_cart', faction: 'ally_npc' as const, x: 3, y: 8 };
    const demon = { ...st2.units.find((u) => u.faction === 'enemy')!, uid: 'demon_1', charId: 'demon_warrior', faction: 'enemy2' as const, x: 10, y: 8 };
    st2.units.push(ally, demon);
    st2.phase = 'player';

    expect(nextActivePhase(st2)).toEqual({ phase: 'ally_npc', newTurn: false });
    startFactionTurn(st2, 'ally_npc');
    expect(st2.phase).toBe('ally_npc');

    expect(nextActivePhase(st2)).toEqual({ phase: 'enemy', newTurn: false });
    startFactionTurn(st2, 'enemy');
    expect(st2.phase).toBe('enemy');

    expect(nextActivePhase(st2)).toEqual({ phase: 'enemy2', newTurn: false });
    startFactionTurn(st2, 'enemy2');
    expect(st2.phase).toBe('enemy2');

    expect(nextActivePhase(st2)).toEqual({ phase: 'player', newTurn: true });
  });

  it('敵我同盟矩陣與移動穿越：player/ally_npc 互穿可治療不互攻；enemy/enemy2 彼此阻擋且可互攻', () => {
    const data = loadGameData('chapter01');
    setChapter(data, 'chapter01');
    const st = createGame(data, 2);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const rena = st.units.find((u) => u.charId === 'sister_mio')!;
    const imp = st.units.find((u) => u.faction === 'enemy')!;
    const cart = {
      ...kai, uid: 'cart_a', charId: 'supply_cart', classId: 'supply_cart',
      faction: 'ally_npc' as const, team: undefined, weapons: [], items: [], inventory: [],
      x: 3, y: 9, hp: 20, maxHp: 36, mov: 4, traits: [],
    };
    const demon = { ...imp, uid: 'demon_a', charId: 'demon_warrior', faction: 'enemy2' as const, team: undefined, x: 8, y: 5 };

    // supply_cart 不掛騎兵弱點 trait
    expect(unitTraits(data, cart)).not.toContain('mounted');
    expect(unitTeam(cart)).toBe('ally');
    expect(unitTeam(demon)).toBe('third_party');
    expect(areFactionsHostile(unitTeam(kai), unitTeam(cart))).toBe(false);
    expect(areFactionsHostile(unitTeam(imp), unitTeam(demon))).toBe(true);

    // 蕾娜可用回復杖治療相鄰受傷的 ally_npc 馬車
    rena.x = 3; rena.y = 8;
    const staff = data.weapons.get('heal_staff')!;
    const healTargets = targetsForWeapon(data, [kai, rena, cart, imp, demon], rena, staff);
    expect(healTargets.map((u) => u.uid)).toContain('cart_a');

    // 帝國兵與魔王軍相鄰時互為合法攻擊目標
    imp.x = 8; imp.y = 4;
    const lance = data.weapons.get('iron_lance')!;
    expect(targetsForWeapon(data, [imp, demon], imp, lance).map((u) => u.uid)).toContain('demon_a');
    expect(targetsForWeapon(data, [imp, demon], demon, lance).map((u) => u.uid)).toContain(imp.uid);

    // 玩家可穿越 ally_npc，不可停留於友軍格，亦不可穿越 enemy2
    kai.x = 1; kai.y = 9;
    cart.x = 2; cart.y = 9;
    const mRange = movementRange(data, data.chapter, [kai, cart], kai);
    expect(mRange.has('3,9')).toBe(true); // 穿越 (2,9) 的 ally_npc
    expect(mRange.has('2,9')).toBe(false); // 不可停留於友軍格
    const demonBlock = { ...demon, x: 2, y: 9 };
    const mBlocked = movementRange(data, data.chapter, [kai, demonBlock], kai);
    expect(mBlocked.has('2,9')).toBe(false);
    // 敵方不可穿越 enemy2
    imp.x = 7; imp.y = 4;
    demon.x = 8; demon.y = 4;
    const impRange = movementRange(data, data.chapter, [imp, demon], imp);
    expect(impRange.has('8,4')).toBe(false);
  });

  it('third_party_hate 動態仇恨接線：帝國與魔王軍互打並記錄 +80 仇恨（3 回合遞減），同時威脅我方與馬車', () => {
    const data = loadGameData('chapter01');
    setChapter(data, 'chapter01');
    const st = createGame(data, 3);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const imp = st.units.find((u) => u.faction === 'enemy')!;
    imp.ai = 'third_party_hate';
    imp.x = 7; imp.y = 5;
    const demon = { ...imp, uid: 'demon_2', charId: 'demon_warrior', faction: 'enemy2' as const, x: 7, y: 4 };
    const cart = {
      ...kai, uid: 'cart_b', charId: 'supply_cart', classId: 'supply_cart',
      faction: 'ally_npc' as const, weapons: [], items: [], inventory: [], x: 8, y: 5, mov: 4,
    };
    kai.x = 6; kai.y = 5;

    // 預設仇恨：player(100) > third_party(65) > ally(50)
    expect(thirdPartyHateWeight(imp, kai)).toBe(100);
    expect(thirdPartyHateWeight(imp, demon)).toBe(65);
    expect(thirdPartyHateWeight(imp, cart)).toBe(50);

    // 魔王軍攻擊帝國後，帝國對 third_party 仇恨 +80 持續 3 回合
    recordFactionAttackHate(st, demon, imp);
    expect(hateBonusFor(st, imp)).toEqual({ third_party: 80 });
    const dec = decideAi(data, data.chapter, [kai, imp, demon, cart], imp, {
      hateBonus: hateBonusFor(st, imp),
    });
    expect(dec.targetUid).toBe('demon_2');

    // 經過 3 個 enemy 回合結束後仇恨消退
    endFactionTurnStatuses(st, 'enemy');
    expect(hateBonusFor(st, imp).third_party).toBe(80);
    endFactionTurnStatuses(st, 'enemy');
    expect(hateBonusFor(st, imp).third_party).toBe(80);
    endFactionTurnStatuses(st, 'enemy');
    expect(hateBonusFor(st, imp).third_party).toBeUndefined();
  });

  it('ally_npc_escort 補給馬車：遇阻自動繞行朝南側脫出格移動、永不主動攻擊、抵達脫出格安全離場', () => {
    const data = loadGameData('chapter01');
    setChapter(data, 'chapter01');
    const st = createGame(data, 4);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const imp = st.units.find((u) => u.faction === 'enemy')!;
    const cart = makeUnit(data, 'cart_1', { characterId: 'kai', x: 7, y: 5, ai: 'ally_npc_escort', faction: 'ally_npc' }, 'ally_npc');
    cart.classId = 'supply_cart';
    cart.mov = 4;
    cart.weapons = [];
    cart.inventory = [];
    // 在馬車正下方放置敵兵阻擋直線路徑，驗證馬車能繞過敵兵朝南側脫出格 (7, 10) 前進且不攻擊
    imp.x = 7; imp.y = 6;
    const escapes = [{ x: 7, y: 10 }, { x: 8, y: 10 }];
    const dec = decideAi(data, data.chapter, [cart, imp], cart, { escapeTiles: escapes });
    expect(dec.targetUid).toBeUndefined();
    expect(dec.moveTo.y).toBeGreaterThan(cart.y);
    expect(manhattan(dec.moveTo, { x: 7, y: 10 })).toBeLessThan(manhattan(cart, { x: 7, y: 10 }));

    // 抵達脫出格後標記 escaped 並安全離場
    data.chapter.escapeTiles = escapes;
    cart.x = 7; cart.y = 10;
    expect(checkUnitEscaped(st, cart)).toBe(true);
    expect(cart.escaped).toBe(true);
    expect(cart.alive).toBe(false);
    // 清除測試修改
    delete data.chapter.escapeTiles;
  });

  it('四陣營橫幅、標籤、BGM、地圖顏色與中斷存檔序列化完整接線', () => {
    expect(factionLabelForUnit({ charId: 'supply_cart', faction: 'ally_npc' })).toBe('友軍');
    expect(factionLabelForUnit({ charId: 'barto', faction: 'enemy2' })).toBe('魔王軍');
    expect(phaseBannerAllowed('idle', 'player')).toBe(true);
    expect(phaseBannerAllowed('enemy', 'ally_npc')).toBe(true);
    expect(phaseBannerAllowed('enemy', 'enemy')).toBe(true);
    expect(phaseBannerAllowed('enemy', 'enemy2')).toBe(true);
    expect(resolveMapBgm('ally_npc')).toBe('map_player');
    expect(resolveMapBgm('enemy2')).toBe('map_enemy');
    expect(resolveBattleBgm({ attackerFaction: 'enemy2' })).toBe('battle_enemy');

    const html = read('index.html');
    expect(html).toContain('#phase-banner.ally_npc');
    expect(html).toContain('#phase-banner.enemy2');

    const mainSrc = read('src/main.ts');
    expect(mainSrc).toContain('友軍補給隊行動');
    expect(mainSrc).toContain('魔王軍進擊');
    expect(mainSrc).toContain('recordFactionAttackHate');
    expect(mainSrc).toContain('checkUnitEscaped');

    // 中斷存檔保留四陣營 faction / escaped / factionHate
    const data = loadGameData('chapter01');
    setChapter(data, 'chapter01');
    const st = createGame(data, 5);
    const allyUnit = { ...st.units[0], uid: 'cart_s', faction: 'ally_npc' as const, escaped: true, alive: false };
    const demonUnit = { ...st.units.find((u) => u.faction === 'enemy')!, uid: 'demon_s', faction: 'enemy2' as const };
    st.units.push(allyUnit, demonUnit);
    st.factionHate = { enemy: { third_party: { bonus: 80, turns: 2 } } };
    const restored = restoreSuspend(data, {
      version: 1, savedAt: new Date().toISOString(),
      campaign: { chapterId: 'chapter01', gold: 3000, party: [], convoy: [], recruited: [] },
      chapterId: 'chapter01', turn: 3, phase: 'enemy2',
      units: snapshotUnits(st.units),
      eventsDone: [], factionHate: st.factionHate,
      bossDialogueDone: false, goldEarned: 0,
    });
    expect(restored.phase).toBe('enemy2');
    expect(restored.units.find((u) => u.uid === 'cart_s')?.faction).toBe('ally_npc');
    expect(restored.units.find((u) => u.uid === 'cart_s')?.escaped).toBe(true);
    expect(restored.units.find((u) => u.uid === 'demon_s')?.faction).toBe('enemy2');
    expect(restored.factionHate?.enemy?.third_party).toEqual({ bonus: 80, turns: 2 });
  });
});
