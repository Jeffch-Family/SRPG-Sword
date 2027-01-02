import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { existsSync, readFileSync, statSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { BACKGROUNDS, battleBgForTerrainGroup, factionBgKeyFor, prepBgFor, storyBgFor } from '../src/assets/backgrounds';
import { BATTLE_CHARS, HERO_CHARS, resolveSpriteCharId } from '../src/assets/externalAssets';
import { FACE_CROPS } from '../src/assets/faceCrops';
import { NEW_PORTRAITS } from '../src/assets/portraits';
import { CHAPTER_SPRITES } from '../src/assets/spriteManifest';
import { CHAPTER_BATTLE_BGM_FILE, CHAPTER_MAP_BGM_FILE } from '../src/audio/bgmLogic';
import { CHAPTER_PAR_TURNS } from '../src/core/bexp';
import { CHAPTER_ORDER, nextChapterId } from '../src/core/campaign';
import { forecast } from '../src/core/combat';
import { equippedWeapon, moveCostOf } from '../src/core/grid';
import { canEquip } from '../src/core/inventory';
import { buildQaChapterCampaign, QA_CHAPTER_TARGET_LEVEL } from '../src/core/qaMode';
import { applyReinforcements, applyTurnPhaseAiSwitches, createGame } from '../src/core/state';
import { MAP_CAVALRY_H, mapSpriteHeight, NO_BOSS_SCALE_IDS } from '../src/core/viewport';

function footReachableSet(data: ReturnType<typeof loadGameData>, startX: number, startY: number): Set<string> {
  const ch = data.chapter;
  const { width, height } = ch.map;
  const dummy = createGame(data, 1).units.find((u) => u.charId === 'kai')!;
  const visited = new Set<string>([`${startX},${startY}`]);
  const queue: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const k = `${nx},${ny}`;
      if (visited.has(k)) continue;
      if (moveCostOf(data, ch, dummy, nx, ny) >= 99) continue;
      visited.add(k);
      queue.push({ x: nx, y: ny });
    }
  }
  return visited;
}

describe('stage163 W5B-04: Ch.08 assembly, red lines, BFS reachability, L1.5 balance & asset wiring', () => {
  it('confirms Ch.08 L3 PASS seal: CHAPTER_ORDER wired to Ch.01–08, subtitle Ch.01–08 & 3 JSON polish fixes', () => {
    expect(CHAPTER_ORDER).toEqual([
      'chapter01', 'chapter02', 'chapter03', 'chapter04', 'chapter05', 'chapter06', 'chapter07', 'chapter08',
    ]);
    expect(nextChapterId('chapter07')).toBe('chapter08');
    expect(nextChapterId('chapter08')).toBeNull();
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('<div class="sub">法爾塞利亞戰記　・　Ch.01–08</div>');

    const data = loadGameData('chapter08');
    const st = createGame(data, 1);
    const refugees = st.units.filter((u) => u.charId === 'refugee');
    expect(refugees).toHaveLength(6);
    expect(refugees.every((r) => r.mov === 2)).toBe(true);
    expect(data.dialogues.get('ch08_opening')?.lines[0]?.text).not.toContain('FLAG_RIVAL');
    expect(data.dialogues.get('ch08_roland_arrive')?.lines[0]?.text).not.toContain('Turn 3');
  });

  it('loads chapter08.json with exact 30x20 blueprint structure, boss flags, drops, and no missing dialogues', () => {
    const data = loadGameData('chapter08');
    const ch = data.chapter;
    expect(ch.id).toBe('chapter08');
    expect(ch.map.width).toBe(30);
    expect(ch.map.height).toBe(20);
    expect(ch.maxDeploy).toBe(12);
    expect(ch.deploySlots).toHaveLength(12);
    expect(ch.playerDeploy.map((p) => `${p.characterId}@${p.x},${p.y}`)).toEqual([
      'kai@10,9', 'mio@10,10', 'ren@11,9',
    ]);
    expect(ch.allyNpcs).toHaveLength(6);
    expect(ch.allyNpcs!.every((a) => a.characterId === 'refugee' && a.ai === 'ally_npc_escort')).toBe(true);
    expect(ch.escapeTiles).toEqual([{ x: 0, y: 8 }, { x: 0, y: 9 }, { x: 0, y: 10 }, { x: 0, y: 11 }]);
    expect(ch.chests).toEqual([
      { id: 'ch08_chest_starsteel', x: 12, y: 2, itemId: 'starsteel' },
      { id: 'ch08_chest_brave_bow', x: 13, y: 17, itemId: 'brave_bow' },
    ]);
    expect(ch.villages).toEqual([
      { id: 'ch08_supply_station', x: 4, y: 14, itemId: 'elixir', label: '前線軍需站（特效藥）' },
    ]);
    expect(ch.dialogues).toEqual({ opening: 'ch08_opening', ending: 'ch08_ending' });
    expect(ch.events.find((e) => e.turn === 3 && e.phase === 'player')?.dialogueId).toBe('ch08_roland_arrive');
    expect(ch.events.filter((e) => e.turn !== 3).every((e) => !e.dialogueId)).toBe(true);
    for (const dlgId of [
      'ch08_opening',
      'ch08_roland_arrive',
      'ch08_kai_tsukasa_talk',
      'ch08_ren_saku_talk',
      'ch08_ending',
    ]) {
      expect(data.dialogues.has(dlgId), `missing dialogue ${dlgId}`).toBe(true);
    }

    expect(ch.enemies).toHaveLength(26);
    expect(ch.enemies.filter((e) => e.faction === 'enemy')).toHaveLength(14);
    expect(ch.enemies.filter((e) => e.faction === 'enemy2')).toHaveLength(12);
    expect(ch.enemies.some((e) => e.characterId === 'tsubasa' && e.x === 24 && e.y === 3 && e.retreatOnZero)).toBe(true);

    for (const id of ['tsukasa', 'gaius', 'saku', 'homura']) {
      const e = ch.enemies.find((u) => u.characterId === id)!;
      expect(e.isBoss, `${id} isBoss`).toBe(true);
      expect(e.retreatOnZero, `${id} retreatOnZero`).toBe(true);
    }
    const barto = ch.enemies.find((u) => u.characterId === 'barto')!;
    expect(barto.isBoss).toBe(true);
    expect(barto.retreatOnZero).toBeUndefined();
    expect(barto.dropTable).toEqual([{ itemId: 'beast_bone_axe', chance: 1 }]);
    expect(ch.enemies.find((u) => u.x === 21 && u.y === 5)?.dropTable).toEqual([{ itemId: 'silver_wind_tome', chance: 1 }]);
    expect(ch.enemies.find((u) => u.x === 23 && u.y === 2)?.dropTable).toEqual([{ itemId: 'radiance_tome', chance: 1 }]);

    expect(ch.events).toHaveLength(3);
    expect(ch.events.map((e) => `${e.turn}:${e.phase}:${e.units?.length}`)).toEqual([
      '3:player:1', '6:enemy:3', '7:enemy2:2',
    ]);
  });

  it('guarantees 100% foot BFS reachability, zero overlaps, and zero mountain placements', () => {
    const data = loadGameData('chapter08');
    const ch = data.chapter;
    const reachable = footReachableSet(data, 10, 9);

    const checkPoint = (label: string, x: number, y: number) => {
      const chTile = ch.map.terrain[y]?.[x];
      expect(chTile, `${label} in bounds`).toBeDefined();
      expect(ch.map.legend[chTile!], `${label} not mountain`).not.toBe('mountain');
      expect(reachable.has(`${x},${y}`), `${label} (${x},${y}) reachable`).toBe(true);
    };

    const occupied = new Set<string>();
    const checkUnique = (label: string, x: number, y: number) => {
      const k = `${x},${y}`;
      expect(occupied.has(k), `${label} unique (${k})`).toBe(false);
      occupied.add(k);
    };

    ch.deploySlots!.forEach((p, i) => checkPoint(`deploySlot[${i}]`, p.x, p.y));
    ch.playerDeploy.forEach((p) => { checkPoint(`player:${p.characterId}`, p.x, p.y); checkUnique(`player:${p.characterId}`, p.x, p.y); });
    ch.allyNpcs!.forEach((a, i) => { checkPoint(`refugee[${i}]`, a.x, a.y); checkUnique(`refugee[${i}]`, a.x, a.y); });
    ch.escapeTiles!.forEach((e, i) => checkPoint(`escape[${i}]`, e.x, e.y));
    ch.chests!.forEach((c) => { checkPoint(`chest:${c.id}`, c.x, c.y); checkUnique(`chest:${c.id}`, c.x, c.y); });
    ch.villages!.forEach((v) => { checkPoint(`village:${v.id}`, v.x, v.y); checkUnique(`village:${v.id}`, v.x, v.y); });
    ch.enemies.forEach((e, i) => { checkPoint(`enemy[${i}]:${e.characterId}`, e.x, e.y); checkUnique(`enemy[${i}]:${e.characterId}`, e.x, e.y); });
    ch.events.forEach((ev) => (ev.units ?? []).forEach((u) => checkPoint(`reinfT${ev.turn}:${u.characterId}`, u.x, u.y)));
  });

  it('passes L1.5 Lv.17 balance, Turn 3/6/7/9 timeline, roland sky_halberd equip & gold budget', () => {
    const data = loadGameData('chapter08');
    expect(QA_CHAPTER_TARGET_LEVEL.chapter08).toBe(17);
    expect(CHAPTER_PAR_TURNS.chapter08).toBe(14);

    const qaCamp = buildQaChapterCampaign(data, 'chapter08', 'casual');
    const vanguardIds = ['kai', 'mio', 'ren', 'barton', 'nia', 'hayato'];
    const orderedParty = [
      ...vanguardIds.map((id) => qaCamp.party.find((m) => m.charId === id)).filter((m): m is NonNullable<typeof m> => !!m),
      ...qaCamp.party.filter((m) => !vanguardIds.includes(m.charId)),
    ];
    const deployment = data.chapter.deploySlots!.slice(0, orderedParty.length).map((s, i) => ({
      charId: orderedParty[i].charId,
      x: s.x,
      y: s.y,
    }));
    const state = createGame(data, 42, { party: qaCamp.party, deployment });

    const vanguard = vanguardIds
      .map((id) => state.units.find((u) => u.charId === id))
      .filter((u): u is NonNullable<typeof u> => !!u && equippedWeapon(data, u)?.type !== 'staff');
    expect(vanguard.length).toBeGreaterThanOrEqual(4);
    const enemies = state.units.filter((u) => u.faction === 'enemy' || u.faction === 'enemy2');

    // 零傷害紅線計數 < 5（優先目標 0；僅計非補杖之戰鬥單位）
    let zeroDmgCount = 0;
    for (const p of vanguard) {
      for (const e of enemies) {
        const fc = forecast(data, data.chapter, p, e);
        if (fc.attacker.damage <= 0) zeroDmgCount++;
      }
    }
    expect(zeroDmgCount).toBeLessThan(5);

    // 非 Boss 敵軍不應一擊秒殺 Lv.17 kai 或 barton
    const kai = state.units.find((u) => u.charId === 'kai')!;
    const barton = state.units.find((u) => u.charId === 'barton')!;
    for (const e of enemies.filter((u) => !u.isBoss)) {
      const fcKai = forecast(data, data.chapter, e, kai);
      expect(fcKai.attacker.damage * fcKai.attacker.strikes, `${e.uid} vs kai`).toBeLessThan(kai.maxHp);
      const fcBarton = forecast(data, data.chapter, e, barton);
      expect(fcBarton.attacker.damage * fcBarton.attacker.strikes, `${e.uid} vs barton`).toBeLessThan(barton.maxHp);
    }

    // Turn 3：羅蘭增援合法裝備 sky_halberd ＋ 收縮第 1 波
    state.turn = 3;
    const t3Reinf = applyReinforcements(state, qaCamp.party, 'player');
    expect(t3Reinf.units.map((u) => u.charId)).toEqual(['roland']);
    const roland = t3Reinf.units[0];
    const eq = equippedWeapon(data, roland);
    expect(eq?.id).toBe('sky_halberd');
    expect(eq?.type).toBe('lance');
    expect(eq?.tags).toContain('halberd');
    expect(roland.wlv).toBeGreaterThanOrEqual(eq!.reqWlv ?? 0);

    applyTurnPhaseAiSwitches(state);
    expect(state.units.find((u) => u.charId === 'tsubasa')?.ai).toBe('cavalry_hit_run');
    expect(state.units.find((u) => u.charId === 'imperial_cleric')?.ai).toBe('healer');
    expect(state.units.find((u) => u.charId === 'dark_wyvern')?.ai).toBe('objective_hunter');

    // Turn 6：帝國援軍 ×3 ＋ 收縮第 2 波
    state.turn = 6;
    applyTurnPhaseAiSwitches(state);
    expect(applyReinforcements(state, qaCamp.party, 'enemy').units).toHaveLength(3);
    expect(state.units.find((u) => u.charId === 'tsukasa')?.ai).toBe('guard');

    // Turn 7：魔軍援軍 ×2
    state.turn = 7;
    expect(applyReinforcements(state, qaCamp.party, 'enemy2').units).toHaveLength(2);

    // 裝備合法性守衛：全場非難民單位（含援軍）皆可合法裝備所有武器，且 gaius 必裝備 imperial_heavy_lance
    for (const u of state.units) {
      if (u.charId === 'refugee') continue;
      expect(equippedWeapon(data, u), `${u.uid} (${u.charId}) unarmed`).not.toBeNull();
      for (const w of u.weapons ?? []) {
        expect(canEquip(data, u, w.itemId).ok, `${u.uid} (${u.charId}) cannot equip ${w.itemId}`).toBe(true);
      }
    }
    const gaiusUnit = state.units.find((u) => u.charId === 'gaius')!;
    expect(equippedWeapon(data, gaiusUnit)?.id).toBe('imperial_heavy_lance');

    // Turn 9：雙翼主將啟動
    state.turn = 9;
    applyTurnPhaseAiSwitches(state);
    for (const id of ['tsukasa', 'gaius', 'saku', 'homura', 'barto']) {
      expect(state.units.find((u) => u.charId === id)?.ai, `${id} Turn 9`).toBe('aggressive');
    }

    // 經濟總額檢查：[7000, 12000]（預期 9,130G）
    const initGold = data.chapter.enemies.reduce((s, e) => s + (e.gold ?? 0), 0);
    const reinfGold = data.chapter.events.flatMap((ev) => ev.units ?? []).reduce((s, u) => s + (u.gold ?? 0), 0);
    const totalGold = (data.chapter.clearGold ?? 0) + initGold + reinfGold;
    expect(totalGold).toBe(9130);
    expect(totalGold).toBeGreaterThanOrEqual(7000);
    expect(totalGold).toBeLessThanOrEqual(12000);
  });

  it('wires Ch.08 sprites, marshal/flying scales, backgrounds, BGM and render dispatch hooks', () => {
    for (const id of ['roland', 'tsubasa', 'gaius', 'homura', 'imperial_pegasus']) {
      expect(BATTLE_CHARS).toContain(id);
      expect(NEW_PORTRAITS[id]).toBe(`assets/portraits/${id}.webp`);
      expect(FACE_CROPS[id]).toBe(`assets/face/${id}.webp`);
      expect(CHAPTER_SPRITES.ch08).toContain(id);
    }
    expect(HERO_CHARS).toContain('roland');
    expect(resolveSpriteCharId('refugee')).toBe('soldier');

    expect(NO_BOSS_SCALE_IDS.has('gaius')).toBe(true);
    expect(NO_BOSS_SCALE_IDS.has('homura')).toBe(true);
    expect(mapSpriteHeight('gaius', 'marshal', true, 'armored')).toBe(84);
    expect(mapSpriteHeight('homura', 'mage', true, 'foot')).toBe(83);
    expect(mapSpriteHeight('roland', 'wyvern_rider', false, 'flying')).toBe(MAP_CAVALRY_H);
    expect(mapSpriteHeight('tsubasa', 'pegasus_knight', false, 'flying')).toBe(MAP_CAVALRY_H);
    expect(mapSpriteHeight('imperial_pegasus', 'pegasus_knight', false, 'flying')).toBe(MAP_CAVALRY_H);

    expect(BACKGROUNDS.ch08Map).toBe('assets/bg/bg_ch08_map.webp');
    expect(BACKGROUNDS.ch08BattlePlains).toBe('assets/bg/bg_ch08_battle_plains.webp');
    expect(BACKGROUNDS.ch08GreatPlainsCg).toBe('assets/bg/bg_ch08_great_plains_cg.webp');
    expect(storyBgFor('chapter08').primary).toBe(BACKGROUNDS.ch08GreatPlainsCg);
    expect(prepBgFor('chapter08')).toBe(BACKGROUNDS.ch08GreatPlainsCg);
    expect(battleBgForTerrainGroup('plain', 'chapter08')).toBe(BACKGROUNDS.ch08BattlePlains);
    expect(factionBgKeyFor('homura', 'enemy2')).toBe('demon');

    expect(CHAPTER_MAP_BGM_FILE.chapter08).toBe('bgm_map_act2.mp3');
    expect(CHAPTER_BATTLE_BGM_FILE.chapter08).toBe('bgm_battle.mp3');

    const mapSrc = readFileSync('src/render/mapScene.ts', 'utf8');
    expect(mapSrc).toContain('private drawChapter08Bg()');
    expect(mapSrc).toContain("if (chId === 'chapter08' && ch.map.width === 30 && ch.map.height === 20)");
    const battleSrc = readFileSync('src/render/battleScene.ts', 'utf8');
    expect(battleSrc).toContain("if (chId === 'chapter08') return BACKGROUNDS.ch08BattlePlains;");

    const frames = ['idle', 'run1', 'run2', 'windup', 'strike', 'recovery', 'hurt', 'dodge'] as const;
    for (const id of ['roland', 'tsubasa', 'gaius', 'homura', 'imperial_pegasus']) {
      for (const rel of [
        `public/assets/portraits/${id}.webp`,
        `public/assets/face/${id}.webp`,
        `public/assets/map/${id}.webp`,
        ...frames.map((f) => `public/assets/sprites/${id}/t1/${f}.webp`),
      ]) {
        expect(existsSync(rel), `missing ${rel}`).toBe(true);
        expect(statSync(rel).size, `empty ${rel}`).toBeGreaterThan(1000);
      }
    }
    for (const rel of [
      'public/assets/bg/bg_ch08_map.webp',
      'public/assets/bg/bg_ch08_battle_plains.webp',
      'public/assets/bg/bg_ch08_great_plains_cg.webp',
    ]) {
      expect(existsSync(rel), `missing ${rel}`).toBe(true);
      expect(statSync(rel).size, `empty ${rel}`).toBeGreaterThan(1000);
    }
  });
});
