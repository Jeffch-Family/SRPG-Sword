import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { existsSync, readFileSync } from 'node:fs';
import { Container, Graphics } from 'pixi.js';
import { loadGameData } from '../src/data/loader';
import { BattleScene } from '../src/render/battleScene';
import { CHAPTER_ORDER, nextChapterId } from '../src/core/campaign';
import { buildQaChapterCampaign, QA_CHAPTER_TARGET_LEVEL, qaChapterIds } from '../src/core/qaMode';
import { CHAPTER_PAR_TURNS } from '../src/core/bexp';
import { applyReinforcements, createGame, startPlayerTurn, triggerVeteransValhartFlag } from '../src/core/state';
import { decideAi } from '../src/core/ai';
import { forecast } from '../src/core/combat';
import { terrainAt } from '../src/core/grid';
import { BACKGROUNDS } from '../src/assets/backgrounds';
import { BATTLE_CHARS, SPRITE_CHAR_ALIAS } from '../src/assets/externalAssets';
import { CHAPTER_SPRITES } from '../src/assets/spriteManifest';
import { CHAPTER_MAP_BGM_FILE } from '../src/audio/bgmLogic';
import { RIDER_HEAD_HEIGHT, battleCanvasHeight, isMountedVisual, mapSpriteHeight } from '../src/core/viewport';
import type { ChapterDef, Unit } from '../src/core/types';

const readText = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const urlOf = (p: string) => new URL(`../${p}`, import.meta.url);

function bfsReachable(
  data: ReturnType<typeof loadGameData>,
  ch: ChapterDef,
  movType: 'foot' | 'flying' = 'foot',
): Set<string> {
  const vis = new Set<string>();
  const q: [number, number][] = [];
  for (const d of ch.playerDeploy) {
    const k = `${d.x},${d.y}`;
    if (!vis.has(k)) { vis.add(k); q.push([d.x, d.y]); }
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
      if ((t.moveCost[movType] ?? 99) < 99) {
        vis.add(k);
        q.push([nx, ny]);
      }
    }
  }
  return vis;
}

describe('stage157 W5-04: Ch.07《舊土的鐵騎》組裝、紅線守護、全圖 BFS 可達性與 L1.5 平衡 CI', () => {
  it('chapter07 資料與新角／技能載入完整，且已封板串接主線 CHAPTER_ORDER 與 Ch.01–07 副標', () => {
    const data = loadGameData('chapter07');
    const ch = data.chapter;
    expect(ch.id).toBe('chapter07');
    expect(ch.map.width).toBe(26);
    expect(ch.map.height).toBe(18);
    expect(ch.maxDeploy).toBe(11);
    expect(ch.deploySlots).toHaveLength(11);
    expect(ch.playerDeploy).toHaveLength(4);
    expect(ch.enemies).toHaveLength(15);
    expect(ch.clearGold).toBe(5500);
    expect(ch.villages).toEqual([
      { id: 'ch07_village_killer_axe', x: 13, y: 7, itemId: 'killer_axe', label: '北境村莊（必殺斧）' },
    ]);

    expect(data.skills.has('ayaka_hellfire')).toBe(true);
    expect(data.characters.has('ayaka')).toBe(true);
    expect(data.characters.has('militia')).toBe(true);
    expect(data.characters.has('granary')).toBe(true);
    expect(data.characters.get('valhart')?.inventory).toEqual(['oldland_greatsword', 'silver_axe']);

    const st = createGame(data, 707);
    const granary = st.units.find((u) => u.charId === 'granary')!;
    expect(granary.maxHp).toBe(80);
    expect(granary.stats.def).toBe(10);
    expect(granary.stats.res).toBe(8);
    expect(granary.mov).toBe(0);
    expect(granary.cannotHeal).toBe(true);
    expect(granary.isStructure).toBe(true);

    // Ch.07 L3 終審 PASS 封板（後續 Ch.08 已串接主線，副標升為 Ch.01–08）
    expect(CHAPTER_ORDER.slice(0, 7)).toEqual(['chapter01', 'chapter02', 'chapter03', 'chapter04', 'chapter05', 'chapter06', 'chapter07']);
    expect(nextChapterId('chapter06')).toBe('chapter07');
    expect(nextChapterId('chapter07')).toBe('chapter08');
    expect(readText('index.html')).toContain('<div class="sub">法爾塞利亞戰記　・　Ch.01–08</div>');
    expect(qaChapterIds(data)).toContain('chapter07');
    expect(QA_CHAPTER_TARGET_LEVEL.chapter07).toBe(15);
    expect(CHAPTER_PAR_TURNS.chapter07).toBe(14);
  });

  it('全圖步行 BFS 可達性 100% 通過，且 (14,10) 為牆格、Turn 9 民兵 #3 落於 (13,10)', () => {
    const data = loadGameData('chapter07');
    const ch = data.chapter;
    expect(terrainAt(data, ch, 14, 10).id).toBe('wall');
    const t9 = ch.events.find((e) => e.turn === 9);
    expect(t9?.units?.some((u) => u.characterId === 'militia' && u.x === 13 && u.y === 10)).toBe(true);

    const foot = bfsReachable(data, ch, 'foot');
    const mustFoot = (label: string, x: number, y: number) => {
      expect(foot.has(`${x},${y}`), `chapter07 ${label} @(${x},${y}) unreachable`).toBe(true);
    };

    (ch.deploySlots ?? []).forEach((s, i) => mustFoot(`deploySlot[${i}]`, s.x, s.y));
    (ch.villages ?? []).forEach((v) => mustFoot(`village:${v.id}`, v.x, v.y));
    (ch.objectiveTiles ?? []).forEach((o, i) => mustFoot(`objective[${i}]`, o.x, o.y));
    (ch.allyNpcs ?? []).forEach((a) => mustFoot(`allyNpc:${a.characterId}`, a.x, a.y));
    ch.enemies.forEach((e, i) => mustFoot(`enemy[${i}]:${e.characterId}`, e.x, e.y));
    ch.events.forEach((ev, ei) => (ev.units ?? []).forEach((u, ui) => mustFoot(`event[${ei}][${ui}]:${u.characterId}`, u.x, u.y)));
  });

  it('L1.5 平衡快檢：Lv.15 隊伍 0 破防紅旗、0 非 Boss 秒殺紅旗、瓦爾哈特待機與 Turn 3/5/9 援軍、總經濟 7k–12k', () => {
    const data = loadGameData('chapter07');
    const camp = buildQaChapterCampaign(data, 'chapter07');
    const squadIds = ['kai', 'mio', 'barton', 'elena', 'nia', 'lise', 'ren', 'riku', 'suzu', 'hayato', 'marcus'];
    const deployment = (data.chapter.deploySlots ?? []).slice(0, squadIds.length).map((s, i) => ({
      charId: squadIds[i],
      x: s.x,
      y: s.y,
    }));
    const st = createGame(data, 707, { party: camp.party, deployment });

    const attackers = st.units.filter((u) => u.faction === 'player' && u.weapons.some((w) => data.weapons.get(w.itemId)?.type !== 'staff'));
    const enemyTypes = [...new Set(data.chapter.enemies.map((e) => e.characterId))];
    for (const cid of enemyTypes) {
      const foe = st.units.find((u) => u.charId === cid && u.faction === 'enemy')!;
      let maxPlayerDmg = 0;
      for (const a of attackers) {
        const cloneA: Unit = { ...a, x: foe.x, y: foe.y + 1 };
        const fc = forecast(data, data.chapter, cloneA, foe);
        if (fc.attacker.damage > maxPlayerDmg) maxPlayerDmg = fc.attacker.damage;
      }
      expect(maxPlayerDmg, `zero-damage red flag vs ${cid}`).toBeGreaterThanOrEqual(5);

      if (!foe.isBoss && foe.weapons.length > 0 && data.weapons.get(foe.weapons[0].itemId)?.type !== 'staff') {
        for (const tankId of ['kai', 'barton']) {
          const tank = st.units.find((u) => u.charId === tankId)!;
          const cloneFoe: Unit = { ...foe, x: tank.x, y: tank.y - 1 };
          const fc = forecast(data, data.chapter, cloneFoe, tank);
          expect(fc.attacker.damage, `non-boss one-shot red flag ${cid} -> ${tankId}`).toBeLessThan(tank.maxHp);
        }
      }
    }

    // Valhart Turn 1–4 holds (2,9); Turn 5 switches to aggressive
    const valhart = st.units.find((u) => u.charId === 'valhart')!;
    for (let t = 1; t <= 4; t++) {
      st.turn = t;
      startPlayerTurn(st);
      expect(valhart.ai).toBe('guard');
      expect(decideAi(data, data.chapter, st.units, valhart).moveTo).toEqual({ x: 2, y: 9 });
    }
    st.turn = 3;
    const t3 = applyReinforcements(st, camp.party, 'player');
    expect(t3.units.some((u) => u.charId === 'ayaka' && u.faction === 'ally_npc')).toBe(true);
    expect(t3.units.filter((u) => u.faction === 'enemy2' && u.charId === 'enemy_archer')).toHaveLength(2);

    st.turn = 5;
    startPlayerTurn(st);
    expect(valhart.ai).toBe('aggressive');
    const t5 = applyReinforcements(st, camp.party, 'enemy');
    expect(t5.units.filter((u) => u.charId === 'imperial_cavalier')).toHaveLength(3);

    // Turn 9 militia only spawns when granary HP < 40
    const granary = st.units.find((u) => u.charId === 'granary')!;
    st.turn = 9;
    granary.hp = 40;
    expect(applyReinforcements(st, camp.party, 'player').units).toHaveLength(0);
    granary.hp = 39;
    expect(applyReinforcements(st, camp.party, 'player').units.filter((u) => u.charId === 'militia')).toHaveLength(3);

    const enemyGold = data.chapter.enemies.reduce((s, e) => s + (e.gold ?? 0), 0)
      + data.chapter.events.flatMap((ev) => ev.units ?? []).reduce((s, e) => s + (e.gold ?? 0), 0);
    const totalGold = (data.chapter.clearGold ?? 0) + enemyGold;
    expect(totalGold).toBeGreaterThanOrEqual(7000);
    expect(totalGold).toBeLessThanOrEqual(12000);
  });

  it('Ch.07 地圖繪製、糧倉結構體、背景／精靈／BGM／36 份 WebP／騎乘瓦爾哈特與 5 份對話皆已接線', () => {
    const mapSrc = readText('src/render/mapScene.ts');
    expect(mapSrc).toContain('drawChapter07Bg()');
    expect(mapSrc).toContain('granary-structure');

    // 背景定案檔名與 4 個對話複用 bg 鍵
    expect(BACKGROUNDS.ch07Map).toBe('assets/bg/bg_ch07_map.webp');
    expect(BACKGROUNDS.ch07BattlePlains).toBe('assets/bg/bg_ch07_battle_plains.webp');
    expect(BACKGROUNDS.ch07GranaryCamp).toBe('assets/bg/bg_ch07_granary_camp.webp');
    expect(BACKGROUNDS.ch07GranaryVillage).toBe('assets/bg/bg_ch07_battle_plains.webp');
    expect(BACKGROUNDS.ch07WestBridge).toBe('assets/bg/bg_ch07_battle_plains.webp');
    expect(BACKGROUNDS.ch07SouthHill).toBe('assets/bg/bg_ch07_battle_plains.webp');

    // imperial_cavalier 解除 tsukasa 別名、valhart 維持騎乘版
    expect(SPRITE_CHAR_ALIAS.imperial_cavalier).toBeUndefined();
    expect(BATTLE_CHARS).toContain('imperial_cavalier');
    expect(CHAPTER_SPRITES.ch07).toContain('ayaka');
    expect(CHAPTER_SPRITES.ch07).toContain('valhart');
    expect(CHAPTER_SPRITES.ch07).toContain('imperial_cavalier');
    expect(CHAPTER_SPRITES.ch07).not.toContain('tsukasa');
    expect(CHAPTER_MAP_BGM_FILE.chapter07).toBe('bgm_map_act2.mp3');

    const data = loadGameData('chapter07');
    expect(data.characters.get('valhart')?.classId).toBe('great_knight');
    expect(isMountedVisual('valhart', 'great_knight', 'mounted')).toBe(true);
    expect(mapSpriteHeight('valhart', 'great_knight', true, 'mounted')).toBe(104);
    expect(RIDER_HEAD_HEIGHT.valhart).toBe(292);
    expect(battleCanvasHeight('valhart', true)).toBeLessThan(500);
    expect(mapSpriteHeight('ayaka')).toBe(82);

    // 36 份 Ch.07 外部 WebP 全數在倉
    for (const bg of ['bg_ch07_map.webp', 'bg_ch07_battle_plains.webp', 'bg_ch07_granary_camp.webp']) {
      expect(existsSync(urlOf(`public/assets/bg/${bg}`)), bg).toBe(true);
    }
    const frames = ['idle', 'run1', 'run2', 'windup', 'strike', 'recovery', 'hurt', 'dodge'];
    for (const cid of ['ayaka', 'valhart', 'imperial_cavalier']) {
      expect(existsSync(urlOf(`public/assets/portraits/${cid}.webp`)), `portrait:${cid}`).toBe(true);
      expect(existsSync(urlOf(`public/assets/face/${cid}.webp`)), `face:${cid}`).toBe(true);
      expect(existsSync(urlOf(`public/assets/map/${cid}.webp`)), `map:${cid}`).toBe(true);
      for (const f of frames) {
        expect(existsSync(urlOf(`public/assets/sprites/${cid}/t1/${f}.webp`)), `sprite:${cid}/${f}`).toBe(true);
      }
    }

    // 5 份對話 JSON 載入與接線（Q1–Q3 選項 A）
    for (const id of ['ch07_opening', 'ch07_ayaka_arrive', 'ch07_veterans_talk', 'ch07_boss', 'ch07_ending']) {
      expect(data.dialogues.has(id), `dialogue:${id}`).toBe(true);
    }
    expect(data.chapter.dialogues).toEqual({
      opening: 'ch07_opening',
      boss: 'ch07_boss',
      ending: 'ch07_ending',
    });
    expect(data.chapter.events.find((e) => e.turn === 3)?.dialogueId).toBe('ch07_ayaka_arrive');
    const camp = buildQaChapterCampaign(data, 'chapter07');
    expect(triggerVeteransValhartFlag(camp)).toEqual({ triggered: true, dialogueId: 'ch07_veterans_talk' });

    // L2 QA 回歸守護：resolveEnd / deselectSilent / qaJumpChapter 須清場 #forecast/#unit-detail/#confirm-modal
    const mainSrc = readText('src/main.ts');
    const deselectIdx = mainSrc.indexOf('function deselectSilent()');
    const deselectBody = mainSrc.slice(deselectIdx, deselectIdx + 450);
    expect(deselectBody).toContain("$('forecast').style.display = 'none'");
    expect(deselectBody).toContain("'in-forecast'");
    expect(deselectBody).toContain("$('unit-detail').style.display = 'none'");
    expect(deselectBody).toContain("$('confirm-modal').style.display = 'none'");
    const jumpIdx = mainSrc.indexOf('const qaJumpChapter =');
    const jumpBody = mainSrc.slice(jumpIdx, jumpIdx + 900);
    expect(jumpBody).toContain("$('forecast').style.display = 'none'");
    expect(jumpBody).toContain("'in-forecast'");
  });

  it('L2 QA 回歸：BattleScene.hide() 後 resize/relayout 不拋 destroyed Container 錯且結算恢復 victory BGM', () => {
    const root = new Container();
    const oldBgLayer = new Container();
    const fx = new Container();
    const behindFx = new Container();
    const magicDim = new Graphics();
    const dip = new Graphics();
    const flash = new Graphics();
    root.addChild(oldBgLayer, fx, behindFx, magicDim, dip, flash);
    root.visible = true;

    const scene = Object.assign(Object.create(BattleScene.prototype), {
      root,
      bgLayer: oldBgLayer,
      fx,
      behindFx,
      magicDim,
      dip,
      flash,
      fighters: new Map(),
      atmosphere: {
        back: new Container(),
        mid: new Container(),
        front: new Container(),
        setScreenOffset: () => {},
      },
      camZoom: 1,
      camFocusX: 640,
      camFocusY: 360,
      camX: 640,
      shakeX: 0,
      shakeY: 0,
      bgRatio: 1.05,
      panMode: false,
      cameraMode: 'A',
      modeBClose: false,
      lastW: 1280,
      busy: false,
    }) as unknown as { bgLayer: Container; root: Container; hide(): void; relayout(): void };

    scene.hide();
    expect(oldBgLayer.destroyed).toBe(true);
    expect(scene.bgLayer.destroyed).toBe(false);
    expect(() => scene.relayout()).not.toThrow();
    expect(() => scene.hide()).not.toThrow();
    scene.root.visible = true;
    expect(() => scene.relayout()).not.toThrow();

    const mainSrc = readText('src/main.ts');
    const endingIdx = mainSrc.indexOf("await playDialogueById(data.chapter.dialogues?.ending, 'story');");
    expect(endingIdx).toBeGreaterThan(-1);
    const guardIdx = mainSrc.indexOf('if (myFlowSeq !== flowSeq) return false;', endingIdx);
    expect(guardIdx).toBeGreaterThan(endingIdx);
    const afterGuard = mainSrc.slice(guardIdx, guardIdx + 200);
    expect(afterGuard).toContain("playBgm('victory');");
    expect(afterGuard).toContain('syncDebugBgm();');
  });
});
