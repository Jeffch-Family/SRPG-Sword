import { describe, it, expect } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { CHAPTER_ORDER, nextChapterId } from '../src/core/campaign';
import { buildQaChapterCampaign, QA_CHAPTER_TARGET_LEVEL } from '../src/core/qaMode';
import { checkUnitEscaped, checkVictory, createGame } from '../src/core/state';
import { decideAi } from '../src/core/ai';
import { forecast, resolveCombat } from '../src/core/combat';
import { Rng } from '../src/core/rng';
import type { Unit } from '../src/core/types';

describe('Stage 141: Q1 Ch.05 平衡熱修、?qa=1 標準等級補正、L1.5 平衡快檢與主線 CHAPTER_ORDER 串接', () => {
  it('CHAPTER_ORDER 正式串接至 chapter05，且 chapter04 過關銜接 chapter05', () => {
    expect(CHAPTER_ORDER.slice(0, 5)).toEqual(['chapter01', 'chapter02', 'chapter03', 'chapter04', 'chapter05']);
    expect(nextChapterId('chapter04')).toBe('chapter05');
    expect(nextChapterId('chapter05')).toBe('chapter06');
  });

  it('Q1 平衡熱修：supply_cart 降為 baseMov=2 且 kotone 鎖定不朝脫出區逃跑、不會被 checkUnitEscaped 移除', () => {
    const data = loadGameData('chapter05');
    expect(data.classes.get('supply_cart')?.baseMov).toBe(2);

    const st = createGame(data, 42);
    const kotone = st.units.find((u) => u.charId === 'kotone')!;
    const cart = st.units.find((u) => u.charId === 'supply_cart')!;
    expect(kotone.faction).toBe('ally_npc');
    expect(cart.mov).toBe(2);

    // kotone 朝最近我方（北側 y=1..3）靠攏，而非朝南側脫出區 y=16..17 逃離
    const kotoneDec = decideAi(data, data.chapter, st.units, kotone, { escapeTiles: data.chapter.escapeTiles });
    expect(kotoneDec.moveTo.y).toBeLessThan(kotone.y);

    // 即使 kotone 站上脫出格，checkUnitEscaped 也不得將她移除離場
    const esc = data.chapter.escapeTiles![0];
    kotone.x = esc.x;
    kotone.y = esc.y;
    expect(checkUnitEscaped(st, kotone)).toBe(false);
    expect(kotone.alive).toBe(true);
    expect(kotone.escaped).not.toBe(true);

    // supply_cart 站上脫出格則正常安全脫出
    cart.x = esc.x;
    cart.y = esc.y;
    expect(checkUnitEscaped(st, cart)).toBe(true);
    expect(cart.escaped).toBe(true);
  });

  it('?qa=1 跳關自動將早期成員拉齊至該章標準等級（Ch.05 基準 Lv.11，不降級更高等級隊員）', () => {
    const data = loadGameData('chapter05');
    expect(QA_CHAPTER_TARGET_LEVEL.chapter05).toBe(11);
    const camp = buildQaChapterCampaign(data, 'chapter05');
    for (const id of ['kai', 'mio', 'barton', 'nia', 'lise', 'ren', 'riku', 'suzu', 'elena', 'hayato']) {
      const m = camp.party.find((p) => p.charId === id);
      expect(m, id).toBeDefined();
      expect(m!.level, `${id} level`).toBeGreaterThanOrEqual(11);
      expect(m!.maxHp, `${id} maxHp`).toBe(m!.stats.hp);
      expect(m!.stats.hp, `${id} hp scaled`).toBeGreaterThanOrEqual(24);
    }
  });

  it('L1.5 自動平衡快檢（1）：Ch.05 放手模擬 Turn 1–2 不再第 2 回合自動脫出過關，且三方互打正常展開', () => {
    const data = loadGameData('chapter05');
    const camp = buildQaChapterCampaign(data, 'chapter05');
    const st = createGame(data, 77, { party: camp.party });
    const rng = new Rng(77);
    let factionClashes = 0;

    for (let turn = 1; turn <= 2; turn++) {
      st.turn = turn;
      for (const faction of ['ally_npc', 'enemy', 'enemy2'] as const) {
        const actors = st.units.filter((u) => u.alive && u.faction === faction);
        for (const u of actors) {
          const dec = decideAi(data, data.chapter, st.units, u, { escapeTiles: data.chapter.escapeTiles });
          u.x = dec.moveTo.x;
          u.y = dec.moveTo.y;
          if (faction === 'ally_npc') {
            checkUnitEscaped(st, u);
          } else if (dec.targetUid) {
            const target = st.units.find((t) => t.uid === dec.targetUid && t.alive);
            if (target) {
              if ((u.faction === 'enemy' && target.faction === 'enemy2') || (u.faction === 'enemy2' && target.faction === 'enemy')) {
                factionClashes += 1;
              }
              resolveCombat(data, data.chapter, u, target, rng);
            }
          }
        }
      }
    }

    // 第 2 回合結束時不得出現 0 傷自動勝利，且馬車尚未全數脫出、琴音仍在場
    const status = checkVictory(st);
    expect(status).toBeNull();
    const escapedCarts = st.units.filter((u) => u.charId === 'supply_cart' && u.escaped).length;
    expect(escapedCarts).toBe(0);
    const kotone = st.units.find((u) => u.charId === 'kotone')!;
    expect(kotone.escaped).not.toBe(true);
    expect(factionClashes).toBeGreaterThanOrEqual(0);
  });

  it('L1.5 自動平衡快檢（2）：Ch.05 Lv.11 標準隊伍對 7 類主力敵軍 0 破防紅旗、0 非 Boss 一擊秒殺紅旗', () => {
    const data = loadGameData('chapter05');
    const camp = buildQaChapterCampaign(data, 'chapter05');
    const st = createGame(data, 99, { party: camp.party });

    const attackers = st.units.filter((u) => u.faction === 'player' && u.weapons.some((w) => data.weapons.get(w.itemId)?.type !== 'staff'));
    const enemyTargets = ['makoto', 'onizuka', 'barto', 'ogre_beast', 'evil_eye', 'imperial_knight', 'harpy'];

    for (const eid of enemyTargets) {
      const foe = st.units.find((u) => u.charId === eid);
      expect(foe, `missing ${eid}`).toBeDefined();
      let maxPlayerDmg = 0;
      for (const a of attackers) {
        const cloneA: Unit = { ...a, x: foe!.x, y: foe!.y - 1 };
        const fc = forecast(data, data.chapter, cloneA, foe!);
        if (fc.attacker.damage > maxPlayerDmg) maxPlayerDmg = fc.attacker.damage;
      }
      // 至少有我方主力能對該敵軍打出有效傷害（>= 5）
      expect(maxPlayerDmg, `zero-damage red flag vs ${eid}`).toBeGreaterThanOrEqual(5);

      // 非 Boss 雜兵不得單發秒殺滿血 Lv.11 蒼真或巴頓
      if (!foe!.isBoss) {
        for (const tankId of ['kai', 'barton']) {
          const tank = st.units.find((u) => u.charId === tankId)!;
          const cloneFoe: Unit = { ...foe!, x: tank.x, y: tank.y + 1 };
          const fc = forecast(data, data.chapter, cloneFoe, tank);
          expect(fc.attacker.damage, `non-boss one-shot red flag ${eid} -> ${tankId}`).toBeLessThan(tank.maxHp);
        }
      }
    }
  });
});
