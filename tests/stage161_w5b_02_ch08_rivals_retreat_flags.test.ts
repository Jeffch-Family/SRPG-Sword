import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { decideAi, isRivalAvoidTarget } from '../src/core/ai';
import { chapterObjectiveStatus, forecastExtraInfo, unitOverheadBadges } from '../src/core/battleUx';
import { hasStoryFlag, newCampaign } from '../src/core/campaign';
import { forecast, resolveCombat } from '../src/core/combat';
import { makeItem } from '../src/core/inventory';
import { Rng } from '../src/core/rng';
import { snapshotUnits } from '../src/core/save';
import {
  canTriggerKaiTsukasaCh08Battle,
  canTriggerKaiTsukasaCh08Talk,
  canTriggerRenSakuCh08Battle,
  canTriggerRenSakuCh08Talk,
  checkBossRetreat,
  createGame,
  restoreSuspend,
  triggerKaiTsukasaCh08Flag,
  triggerRenSakuCh08Flag,
} from '../src/core/state';
import type { ChapterDef, DeployDef, GameData, Unit } from '../src/core/types';

function makePlainData(id = 'chapter08'): GameData {
  const base = loadGameData('chapter01');
  const chapter: ChapterDef = {
    ...base.chapter,
    id,
    title: '測試 Ch.08',
    map: {
      width: 12,
      height: 10,
      terrain: Array.from({ length: 10 }, () => '.'.repeat(12)),
      legend: { '.': 'plain' },
    },
    playerDeploy: [{ characterId: 'kai', x: 1, y: 1 }],
    allyNpcs: [],
    enemies: [],
    events: [],
    chests: [],
    villages: [],
    escapeTiles: [],
  };
  return { ...base, chapter };
}

function makeUnitObj(
  data: GameData,
  overrides: Partial<Unit> & Pick<Unit, 'uid' | 'charId' | 'faction' | 'x' | 'y'>,
): Unit {
  const def = data.characters.get(overrides.charId) ?? data.characters.get('soldier')!;
  const items = (overrides.weapons ?? [makeItem(data, 'steel_sword')]).map((w) => ({ ...w }));
  return {
    uid: overrides.uid,
    charId: overrides.charId,
    name: overrides.name ?? def.name,
    classId: overrides.classId ?? def.classId,
    faction: overrides.faction,
    level: overrides.level ?? 14,
    exp: 0,
    stats: overrides.stats ?? {
      hp: 36, str: 16, mag: 4, skl: 15, spd: 15, lck: 8, def: 10, res: 8, cha: 8, con: 8,
    },
    maxHp: overrides.maxHp ?? 36,
    hp: overrides.hp ?? 36,
    mov: overrides.mov ?? 5,
    x: overrides.x,
    y: overrides.y,
    weapons: items,
    items: overrides.items ?? [],
    inventory: [...items, ...(overrides.items ?? [])],
    equippedWeaponIndex: 0,
    wlv: overrides.wlv ?? 10,
    wlvGrowth: 30,
    winPoints: 0,
    traits: overrides.traits ?? [],
    weaponTypes: overrides.weaponTypes ?? ['sword', 'lance', 'axe', 'bow', 'fire'],
    promotionStage: 1,
    skillIds: overrides.skillIds ?? [],
    colorTheme: '#ffffff',
    isLord: overrides.isLord ?? false,
    isBoss: overrides.isBoss ?? false,
    isNamed: overrides.isNamed ?? false,
    ai: overrides.ai,
    retreatOnZero: overrides.retreatOnZero,
    retreatHpPercent: overrides.retreatHpPercent,
    acted: false,
    alive: overrides.alive ?? true,
    escaped: overrides.escaped,
    retreated: overrides.retreated,
    goldDrop: overrides.goldDrop ?? 0,
    growthRates: {},
    portrait: def.portrait,
  };
}

describe('stage161 W5B-02: Ch.08 dual-rival avoidance, retreatOnZero & dual-insurance flags', () => {
  it('tsukasa and saku avoid ally_npc/refugee across all AI modes while normal enemies attack and rivals hit player/cross-faction', () => {
    const data = makePlainData('chapter08');
    const refugee = makeUnitObj(data, {
      uid: 'ref_1', charId: 'captive', faction: 'ally_npc', x: 5, y: 5, maxHp: 20, hp: 20, weapons: [],
      stats: { hp: 20, str: 0, mag: 0, skl: 0, spd: 2, lck: 0, def: 1, res: 1, cha: 0, con: 5 },
    });
    const refugeeByClass = makeUnitObj(data, {
      uid: 'ref_2', charId: 'refugee_alias', classId: 'refugee', faction: 'ally_npc', x: 5, y: 6, weapons: [],
    });

    expect(isRivalAvoidTarget({ charId: 'tsukasa' }, refugee)).toBe(true);
    expect(isRivalAvoidTarget({ charId: 'saku' }, refugeeByClass)).toBe(true);
    expect(isRivalAvoidTarget({ charId: 'imperial_cavalier' }, refugee)).toBe(false);

    for (const charId of ['tsukasa', 'saku'] as const) {
      const faction = charId === 'tsukasa' ? 'enemy' : 'enemy2';
      for (const ai of ['guard', 'aggressive', 'cavalry_hit_run', 'third_party_hate'] as const) {
        const rival = makeUnitObj(data, {
          uid: charId, charId, faction, x: 4, y: 5, ai, isBoss: true, mov: 5,
          weapons: [makeItem(data, 'steel_sword')],
        });
        const dec = decideAi(data, data.chapter, [rival, refugee], rival);
        expect(dec.targetUid, `${charId}/${ai} must not target refugee`).toBeUndefined();
      }
      // 面對 player 或跨陣營敵方則正常交戰
      const player = makeUnitObj(data, { uid: 'kai', charId: 'kai', faction: 'player', x: 4, y: 4 });
      const rival = makeUnitObj(data, {
        uid: charId, charId, faction, x: 4, y: 5, ai: 'aggressive', isBoss: true,
        weapons: [makeItem(data, 'steel_sword')],
      });
      const decPlayer = decideAi(data, data.chapter, [rival, refugee, player], rival);
      expect(decPlayer.targetUid, `${charId} should attack player`).toBe('kai');

      const otherEnemy = makeUnitObj(data, {
        uid: 'other_e', charId: 'soldier', faction: faction === 'enemy' ? 'enemy2' : 'enemy', x: 3, y: 5,
      });
      const decCross = decideAi(data, data.chapter, [rival, refugee, otherEnemy], rival);
      expect(decCross.targetUid, `${charId} should attack cross-faction`).toBe('other_e');
    }

    // 一般敵兵（如 imperial_cavalier / demon_warrior）會正常攻擊難民
    for (const [charId, faction] of [['imperial_cavalier', 'enemy'], ['demon_warrior', 'enemy2']] as const) {
      const normalEnemy = makeUnitObj(data, {
        uid: charId, charId, faction, x: 4, y: 5, ai: 'aggressive',
        weapons: [makeItem(data, 'steel_lance')],
      });
      const dec = decideAi(data, data.chapter, [normalEnemy, refugee], normalEnemy);
      expect(dec.targetUid, `${charId} should attack refugee`).toBe('ref_1');
    }
  });

  it('applies hateBonus retaliation scoring to non-third_party_hate units when ctx.hateBonus is provided', () => {
    const data = makePlainData('chapter08');
    const attacker = makeUnitObj(data, {
      uid: 'imp_1', charId: 'soldier', faction: 'enemy', x: 5, y: 5, ai: 'aggressive',
      weapons: [makeItem(data, 'steel_lance')],
    });
    const player = makeUnitObj(data, {
      uid: 'kai', charId: 'kai', faction: 'player', x: 5, y: 4,
      stats: { hp: 40, str: 10, mag: 0, skl: 10, spd: 10, lck: 5, def: 10, res: 5, cha: 5, con: 7 },
      maxHp: 40, hp: 40,
    });
    const demon = makeUnitObj(data, {
      uid: 'dem_1', charId: 'demon_warrior', faction: 'enemy2', x: 5, y: 6,
      stats: { hp: 40, str: 10, mag: 0, skl: 10, spd: 10, lck: 5, def: 10, res: 5, cha: 5, con: 7 },
      maxHp: 40, hp: 40,
    });
    const dec = decideAi(data, data.chapter, [attacker, player, demon], attacker, {
      hateBonus: { third_party: 80 },
    });
    expect(dec.targetUid).toBe('dem_1');
  });

  it('retreatOnZero locks HP=1, marks retreated, skips counterattack, awards boss EXP, persists in suspend, and contrasts with barto dying at HP=0', () => {
    const data = makePlainData('chapter08');
    const kai = makeUnitObj(data, {
      uid: 'kai', charId: 'kai', faction: 'player', x: 5, y: 5, level: 17, isLord: true,
      stats: { hp: 45, str: 30, mag: 5, skl: 28, spd: 26, lck: 15, def: 18, res: 10, cha: 10, con: 10 },
      maxHp: 45, hp: 45,
      weapons: [makeItem(data, 'silver_sword')],
    });
    const tsukasa = makeUnitObj(data, {
      uid: 'tsukasa', charId: 'tsukasa', faction: 'enemy', x: 5, y: 6, level: 15, isBoss: true, isNamed: true,
      retreatOnZero: true,
      stats: { hp: 10, str: 18, mag: 4, skl: 15, spd: 10, lck: 5, def: 2, res: 2, cha: 10, con: 8 },
      maxHp: 10, hp: 10,
      weapons: [makeItem(data, 'steel_sword')],
    });
    const barto = makeUnitObj(data, {
      uid: 'barto', charId: 'barto', faction: 'enemy2', x: 6, y: 5, level: 15, isBoss: true, isNamed: true,
      stats: { hp: 10, str: 18, mag: 4, skl: 15, spd: 10, lck: 5, def: 2, res: 2, cha: 10, con: 8 },
      maxHp: 10, hp: 10,
      weapons: [makeItem(data, 'steel_axe')],
    });

    const fc = forecast(data, data.chapter, kai, tsukasa);
    expect(forecastExtraInfo(data, kai, tsukasa, fc).bossLockHint).toBe('HP 歸零擊退撤退保護（鎖 1 HP）');
    expect(forecastExtraInfo(data, kai, barto, forecast(data, data.chapter, kai, barto)).bossLockHint).toBeNull();

    // 驗證中斷存檔保存與還原 retreatOnZero
    const deployWithFlag: DeployDef = { characterId: 'tsukasa', x: 5, y: 6, level: 15, retreatOnZero: true };
    const suspendUnits = snapshotUnits([kai, tsukasa, barto]);
    expect(suspendUnits.find((u) => u.uid === 'tsukasa')?.retreatOnZero).toBe(true);
    expect(suspendUnits.find((u) => u.uid === 'barto')?.retreatOnZero).toBeUndefined();
    const restored = restoreSuspend(
      { ...data, chapter: { ...data.chapter, enemies: [deployWithFlag] } },
      { version: 1, savedAt: '2027-01-02T00:00:00Z', campaign: newCampaign(data, 'casual'), chapterId: 'chapter08', turn: 1, phase: 'player', units: suspendUnits, eventsDone: [], openedChests: [], bossDialogueDone: false, goldEarned: 0 },
    );
    expect(restored.units.find((u) => u.uid === 'tsukasa')?.retreatOnZero).toBe(true);
    expect(restored.units.find((u) => u.uid === 'barto')?.retreatOnZero).toBeUndefined();

    // 實戰致命打擊：tsukasa 鎖 1 HP、alive=false、retreated=true、不反擊、給予 Boss 擊破 EXP
    const resTsukasa = resolveCombat(data, data.chapter, kai, tsukasa, new Rng(7));
    expect(resTsukasa.events[0].hit).toBe(true);
    expect(resTsukasa.events[0].retreatedOnZero).toBe(true);
    expect(resTsukasa.events.every((e) => e.actorUid === 'kai')).toBe(true); // 無反擊
    expect(tsukasa.hp).toBe(1);
    expect(tsukasa.alive).toBe(false);
    expect(tsukasa.retreated).toBe(true);
    expect(resTsukasa.defenderDied).toBe(true);
    expect(resTsukasa.expGained).toBeGreaterThanOrEqual(40);

    // checkBossRetreat 補刀防呆（若 hp <= 0 且仍標記 alive）
    const sakuFallen = makeUnitObj(data, {
      uid: 'saku', charId: 'saku', faction: 'enemy2', x: 7, y: 7, hp: 0, maxHp: 30, alive: true, retreatOnZero: true,
    });
    expect(checkBossRetreat(sakuFallen)).toBe(true);
    expect(sakuFallen.hp).toBe(1);
    expect(sakuFallen.alive).toBe(false);
    expect(sakuFallen.retreated).toBe(true);

    // 對照組 barto：無 retreatOnZero，HP 歸 0 戰死（retreated 未設）
    const resBarto = resolveCombat(data, data.chapter, kai, barto, new Rng(7));
    expect(resBarto.events[0].retreatedOnZero).toBeUndefined();
    expect(barto.hp).toBe(0);
    expect(barto.alive).toBe(false);
    expect(barto.retreated).toBeFalsy();
  });

  it('dual-insurance rival flags (kai x tsukasa, ren x saku) work via Talk/Battle, stay mutually exclusive, and drive badges & objective hints', () => {
    const data = makePlainData('chapter08');
    const state = createGame(data, 1);
    const kai = state.units.find((u) => u.charId === 'kai')!;
    const ren = makeUnitObj(data, { uid: 'ren', charId: 'ren', faction: 'player', x: 2, y: 2 });
    const tsukasa = makeUnitObj(data, { uid: 'tsukasa', charId: 'tsukasa', faction: 'enemy', x: 1, y: 2, isBoss: true, retreatOnZero: true });
    const saku = makeUnitObj(data, { uid: 'saku', charId: 'saku', faction: 'enemy2', x: 2, y: 3, isBoss: true, retreatOnZero: true });
    state.units.push(ren, tsukasa, saku);
    const campaign = newCampaign(data, 'casual');

    // 初始：雙對話提示與頭頂 💬 皆亮起
    expect(chapterObjectiveStatus(state, campaign).talks).toHaveLength(2);
    expect(unitOverheadBadges(state, campaign, tsukasa).talk).toBe(true);
    expect(unitOverheadBadges(state, campaign, saku).talk).toBe(true);

    // 路徑 A：kai × tsukasa 相鄰對話
    expect(canTriggerKaiTsukasaCh08Talk(state, campaign, kai)?.uid).toBe('tsukasa');
    expect(canTriggerKaiTsukasaCh08Battle(state, campaign, kai, tsukasa)).toBe(true);
    const t1 = triggerKaiTsukasaCh08Flag(campaign);
    expect(t1).toEqual({ triggered: true, dialogueId: 'ch08_kai_tsukasa_talk' });
    expect(hasStoryFlag(campaign, 'FLAG_RIVAL1_CH08_TALK')).toBe(true);
    // 互斥不重複觸發
    expect(triggerKaiTsukasaCh08Flag(campaign).triggered).toBe(false);
    expect(canTriggerKaiTsukasaCh08Talk(state, campaign, kai)).toBeNull();
    expect(canTriggerKaiTsukasaCh08Battle(state, campaign, kai, tsukasa)).toBe(false);
    expect(unitOverheadBadges(state, campaign, tsukasa).talk).toBe(false);
    expect(chapterObjectiveStatus(state, campaign).talks).toHaveLength(1);

    // 路徑 B：saku 先攻 ren 交鋒觸發
    expect(canTriggerRenSakuCh08Talk(state, campaign, ren)?.uid).toBe('saku');
    expect(canTriggerRenSakuCh08Battle(state, campaign, saku, ren)).toBe(true);
    const t2 = triggerRenSakuCh08Flag(campaign);
    expect(t2).toEqual({ triggered: true, dialogueId: 'ch08_ren_saku_talk' });
    expect(hasStoryFlag(campaign, 'FLAG_RIVAL2_CH08_REN_TALK')).toBe(true);
    expect(triggerRenSakuCh08Flag(campaign).triggered).toBe(false);
    expect(canTriggerRenSakuCh08Talk(state, campaign, ren)).toBeNull();
    expect(canTriggerRenSakuCh08Battle(state, campaign, ren, saku)).toBe(false);
    expect(unitOverheadBadges(state, campaign, saku).talk).toBe(false);
    expect(chapterObjectiveStatus(state, campaign).talks).toHaveLength(0);
  });
});
