import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { CHAPTER_ORDER } from '../src/core/campaign';
import { buildQaChapterCampaign, QA_CHAPTER_TARGET_LEVEL } from '../src/core/qaMode';
import {
  createGame,
  applyReinforcements,
  isStealthActive,
  checkVictory,
  unlockGate,
} from '../src/core/state';
import { decideAi } from '../src/core/ai';
import { forecast, resolveCombat } from '../src/core/combat';
import { terrainAt } from '../src/core/grid';
import { Rng } from '../src/core/rng';
import type { ChapterDef, Unit } from '../src/core/types';

const readText = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

function bfsReachable(
  data: ReturnType<typeof loadGameData>,
  ch: ChapterDef,
  movType: 'foot' | 'flying',
  passIronGate = true,
): Set<string> {
  const vis = new Set<string>();
  const q: [number, number][] = [];
  for (const d of ch.playerDeploy) {
    const k = `${d.x},${d.y}`;
    if (!vis.has(k)) {
      vis.add(k);
      q.push([d.x, d.y]);
    }
  }
  while (q.length > 0) {
    const [x, y] = q.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= ch.map.width || ny >= ch.map.height) continue;
      const k = `${nx},${ny}`;
      if (vis.has(k)) continue;
      const t = terrainAt(data, ch, nx, ny);
      const cost = (passIronGate && t.id === 'iron_gate') ? 1 : (t.moveCost[movType] ?? 99);
      if (cost < 99) {
        vis.add(k);
        q.push([nx, ny]);
      }
    }
  }
  return vis;
}

describe('stage150: Ch.01–Ch.06 BFS reachability, illustrated map props, Ch.06 wiring & L1.5 balance auto-check', () => {
  it('Ch.01–Ch.06 全章節出擊格／寶箱／牢籠／鐵柵／目標／脫出／村莊／城門／NPC／敵軍與增援皆可抵達', () => {
    for (const chId of ['chapter01', 'chapter02', 'chapter03', 'chapter04', 'chapter05', 'chapter06'] as const) {
      const data = loadGameData(chId);
      const ch = data.chapter;
      const foot = bfsReachable(data, ch, 'foot', true);
      const fly = bfsReachable(data, ch, 'flying', true);

      const mustFoot = (label: string, x: number, y: number) => {
        expect(foot.has(`${x},${y}`), `${chId} ${label} @(${x},${y}) unreachable by foot`).toBe(true);
      };

      (ch.deploySlots ?? []).forEach((d, i) => mustFoot(`deploySlot[${i}]`, d.x, d.y));
      (ch.minerCages ?? []).forEach((c) => mustFoot(`minerCage:${c.id}`, c.x, c.y));
      (ch.ironGates ?? []).forEach((g) => mustFoot(`ironGate:${g.id}`, g.x, g.y));
      (ch.objectiveTiles ?? []).forEach((o, i) => mustFoot(`objectiveTile[${i}]`, o.x, o.y));
      (ch.escapeTiles ?? []).forEach((e, i) => mustFoot(`escapeTile[${i}]`, e.x, e.y));
      (ch.allyNpcs ?? []).forEach((u) => mustFoot(`allyNpc:${u.characterId}`, u.x, u.y));
      ch.enemies.forEach((u) => mustFoot(`enemy:${u.characterId}`, u.x, u.y));
      (ch.events ?? []).forEach((ev, ei) => (ev.units ?? []).forEach((u) => mustFoot(`event[${ei}]:${u.characterId}`, u.x, u.y)));

      for (let y = 0; y < ch.map.height; y++) {
        for (let x = 0; x < ch.map.width; x++) {
          const tid = terrainAt(data, ch, x, y).id;
          if (tid === 'village' || tid === 'gate') mustFoot(`terrain:${tid}`, x, y);
        }
      }

      for (const chest of ch.chests ?? []) {
        if (chId === 'chapter05' && chest.id === 'ch05_chest_starsteel') {
          expect(fly.has(`${chest.x},${chest.y}`), 'ch05_chest_starsteel must be reachable by flying').toBe(true);
        } else {
          mustFoot(`chest:${chest.id ?? `${chest.x},${chest.y}`}`, chest.x, chest.y);
        }
      }
    }

    // 明確鎖定過去卡死之 4 個關鍵位置已打通，且馬庫斯自帶 chest_key 可直接飛越開箱
    const ch03 = loadGameData('chapter03');
    expect(bfsReachable(ch03, ch03.chapter, 'foot', true).has('22,1')).toBe(true);

    const ch05 = loadGameData('chapter05');
    expect(bfsReachable(ch05, ch05.chapter, 'foot', true).has('2,2')).toBe(true);
    const st5 = createGame(ch05, 5);
    st5.turn = 2;
    const marcus = applyReinforcements(st5, undefined, 'player').units.find((u) => u.charId === 'marcus')!;
    expect(marcus.items.some((i) => i.itemId === 'chest_key')).toBe(true);

    const ch06 = loadGameData('chapter06');
    const foot6 = bfsReachable(ch06, ch06.chapter, 'foot', true);
    for (const key of ['4,5', '19,5', '1,5', '22,5']) {
      expect(foot6.has(key), `ch06 ${key} must be reachable`).toBe(true);
    }

    // Ch.06 牢房中門開啟後，兩側通用俘虜可一路抵達 escapeTiles
    const st6 = createGame(ch06, 6);
    const kai = st6.units.find((u) => u.charId === 'kai')!;
    kai.classId = 'rogue';
    kai.x = 4; kai.y = 8;
    expect(unlockGate(st6, kai, 'gate_west_mid').ok).toBe(true);
    kai.x = 19; kai.y = 8;
    expect(unlockGate(st6, kai, 'gate_east_mid').ok).toBe(true);
    const postGateFoot = bfsReachable(st6.data, st6.data.chapter, 'foot', false);
    for (const esc of ch06.chapter.escapeTiles ?? []) {
      expect(postGateFoot.has(`${esc.x},${esc.y}`)).toBe(true);
    }
    for (const cap of st6.units.filter((u) => u.charId === 'captive')) {
      expect(postGateFoot.has(`${cap.x},${cap.y}`), `captive ${cap.uid} must connect to escape`).toBe(true);
    }
  });

  it('mapScene / battleScene / main / sfx 已接線具象互動物件層、Ch.06 地圖／2W 戰鬥背景與 __SRPG_QA_SFX__', () => {
    const mapSrc = readText('src/render/mapScene.ts');
    expect(mapSrc).toContain('drawChapter06Bg()');
    expect(mapSrc).toContain('assets/bg/bg_ch06_map.webp');
    expect(mapSrc).toContain('syncProps(');
    expect(mapSrc).toContain('propLayer');
    expect(mapSrc).toContain('furnace-core');
    expect(mapSrc).toContain('drawRailNetwork(');
    expect(mapSrc).toContain('texCache.delete(url)');

    const battleSrc = readText('src/render/battleScene.ts');
    expect(battleSrc).toContain("if (chId === 'chapter06') return BACKGROUNDS.ch06BattlePrison;");
    expect(battleSrc).toContain('BACKGROUNDS.ch06BattlePrison');
    expect(battleSrc).toContain('this.texPromises.delete(url)');

    const mainSrc = readText('src/main.ts');
    expect(mainSrc).toContain('mapScene.syncProps(state)');
    expect(mainSrc).toContain("preloadChapterAssets('ch06'");
    expect(mainSrc).toContain('interactiveTileHint(');

    const sfxSrc = readText('src/audio/sfx.ts');
    expect(sfxSrc).toContain('__SRPG_QA_SFX__');
  });

  it('Ch.06 L1.5 平衡快檢（1）：Lv.13 標準隊伍對全部 9 類敵軍與熔爐核心 0 破防紅旗、0 非 Boss 秒殺紅旗', () => {
    const data = loadGameData('chapter06');
    expect(QA_CHAPTER_TARGET_LEVEL.chapter06).toBe(13);
    const camp = buildQaChapterCampaign(data, 'chapter06');
    const squadIds = ['kai', 'mio', 'elena', 'barton', 'nia', 'lise', 'ren', 'riku', 'suzu', 'hayato'];
    const deployment = (data.chapter.deploySlots ?? []).slice(0, squadIds.length).map((s, i) => ({
      charId: squadIds[i],
      x: s.x,
      y: s.y,
    }));
    const st = createGame(data, 101, { party: camp.party, deployment });

    const attackers = st.units.filter((u) => u.faction === 'player' && u.weapons.some((w) => data.weapons.get(w.itemId)?.type !== 'staff'));
    const targets = ['soldier', 'jail_spider', 'imperial_knight', 'enemy_archer', 'imperial_cleric', 'aurelia', 'reina', 'dominic', 'furnace_core'];

    for (const tid of targets) {
      const foe = st.units.find((u) => u.charId === tid);
      expect(foe, `missing ${tid}`).toBeDefined();
      let maxPlayerDmg = 0;
      for (const a of attackers) {
        const cloneA: Unit = { ...a, x: foe!.x, y: foe!.y + 1 };
        const fc = forecast(data, data.chapter, cloneA, foe!);
        if (fc.attacker.damage > maxPlayerDmg) maxPlayerDmg = fc.attacker.damage;
      }
      expect(maxPlayerDmg, `zero-damage red flag vs ${tid}`).toBeGreaterThanOrEqual(5);

      if (!foe!.isBoss && !foe!.isStructure && foe!.weapons.length > 0 && data.weapons.get(foe!.weapons[0].itemId)?.type !== 'staff') {
        for (const tankId of ['kai', 'barton']) {
          const tank = st.units.find((u) => u.charId === tankId)!;
          const cloneFoe: Unit = { ...foe!, x: tank.x, y: tank.y - 1 };
          const fc = forecast(data, data.chapter, cloneFoe, tank);
          expect(fc.attacker.damage, `non-boss one-shot red flag ${tid} -> ${tankId}`).toBeLessThan(tank.maxHp);
        }
      }
    }
  });

  it('Ch.06 L1.5 平衡快檢（2）：Turn 1–2 潛行放手模擬無提早勝負／中北段維持休眠、Turn 3 自動解除警戒，經濟總額 <= 12,000G', () => {
    const data = loadGameData('chapter06');
    const camp = buildQaChapterCampaign(data, 'chapter06');
    const st = createGame(data, 202, { party: camp.party });
    const rng = new Rng(202);
    expect(CHAPTER_ORDER.slice(0, 6)).toEqual(['chapter01', 'chapter02', 'chapter03', 'chapter04', 'chapter05', 'chapter06']);

    for (let turn = 1; turn <= 2; turn++) {
      st.turn = turn;
      expect(isStealthActive(st)).toBe(true);
      const midStartPos = new Map(
        st.units.filter((u) => u.faction === 'enemy' && u.y <= 10).map((u) => [u.uid, `${u.x},${u.y}`]),
      );
      for (const u of st.units.filter((x) => x.alive && x.faction === 'enemy')) {
        const dec = decideAi(data, data.chapter, st.units, u, {
          stealthActive: isStealthActive(st),
          alertLineY: data.chapter.stealthConfig?.alertLineY,
        });
        u.x = dec.moveTo.x;
        u.y = dec.moveTo.y;
        if (dec.targetUid) {
          const tgt = st.units.find((t) => t.uid === dec.targetUid && t.alive);
          if (tgt) resolveCombat(data, data.chapter, u, tgt, rng);
        }
      }
      for (const [uid, pos] of midStartPos) {
        const u = st.units.find((x) => x.uid === uid)!;
        expect(`${u.x},${u.y}`, `stealth unit ${u.charId} moved during Turn ${turn}`).toBe(pos);
      }
      expect(checkVictory(st)).toBeNull();
    }

    st.turn = 3;
    expect(isStealthActive(st)).toBe(false);

    const enemyGold = data.chapter.enemies.reduce((s, e) => s + (e.gold ?? 0), 0)
      + (data.chapter.events ?? []).flatMap((ev) => ev.units ?? []).reduce((s, e) => s + (e.gold ?? 0), 0);
    const chestGold = (data.chapter.chests ?? []).reduce((s, c) => s + (c.gold ?? 0), 0);
    const totalGold = (data.chapter.clearGold ?? 0) + enemyGold + chestGold;
    expect(totalGold).toBeLessThanOrEqual(12000);
    expect(totalGold).toBeGreaterThanOrEqual(7000);
  });
});
