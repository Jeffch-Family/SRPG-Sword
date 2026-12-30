import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { createGame, makeUnit, performSong, rescueMinerCage } from '../src/core/state';
import {
  BASE_HIT_EXP,
  BASE_KILL_EXP,
  BOSS_KILL_EXP_BONUS,
  HEAL_EXP,
  calcCombatExp,
  resolveCombat,
} from '../src/core/combat';
import { expRecipientFor, detailEquipmentSlots, describeInventoryItem, detailBaseStats } from '../src/core/detail';
import { newCampaign, normalizeCampaign, memberFromDef } from '../src/core/campaign';
import { awardChapterBexp, calculateChapterBexp, allocateBexp } from '../src/core/bexp';
import {
  SKIRMISH_PRESETS,
  applySkirmishExpDecay,
  skirmishStatusFor,
  recordSkirmishClear,
  buildSkirmishChapter,
} from '../src/core/skirmish';
import { terrainAt } from '../src/core/grid';
import { WLV_CAP, WLV_RANK_THRESHOLDS, effectiveReqWlv } from '../src/core/growth';
import { scalePartyMemberToLevel } from '../src/core/qaMode';
import { canEquip, consumeWeaponUse, isBrokenWeapon, isPreservedOnBreak, makeItem } from '../src/core/inventory';
import {
  canForgeWeapon,
  forgeWeapon,
  repairCostFor,
  canRepairWeapon,
  repairWeapon,
  canCraftRecipe,
  craftRecipe,
  canDismantleWeapon,
  dismantleWeapon,
  countOwnedItem,
} from '../src/core/forge';
import { saveToSlot, loadFromSlot, type StorageLike } from '../src/core/save';
import { Rng } from '../src/core/rng';

function memStorage(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => { m.delete(k); } };
}

describe('Stage 143 (W3B-02): Q2 成長／敵軍縮放修正／BEXP／邊境演習 ＋ Q3 完整鍛冶／經濟與 Wlv 校準', () => {
  it('1. Q2 上調戰鬥基礎 EXP（命中 14／擊殺 45+差×4／Boss +60），反擊同套 SSOT 並維持保底 5/2', () => {
    expect(BASE_HIT_EXP).toBe(14);
    expect(BASE_KILL_EXP).toBe(45);
    expect(BOSS_KILL_EXP_BONUS).toBe(60);
    expect(calcCombatExp({ actorLevel: 5, targetLevel: 5, targetIsBoss: false, killedOrRetreated: false, hitAny: true })).toBe(14);
    expect(calcCombatExp({ actorLevel: 5, targetLevel: 5, targetIsBoss: false, killedOrRetreated: true, hitAny: true })).toBe(45);
    expect(calcCombatExp({ actorLevel: 5, targetLevel: 7, targetIsBoss: true, killedOrRetreated: true, hitAny: true })).toBe(113);
    expect(calcCombatExp({ actorLevel: 20, targetLevel: 2, targetIsBoss: false, killedOrRetreated: true, hitAny: true })).toBe(5);
    expect(calcCombatExp({ actorLevel: 20, targetLevel: 2, targetIsBoss: false, killedOrRetreated: false, hitAny: true })).toBe(2);
    expect(HEAL_EXP).toBe(15);

    const data = loadGameData('chapter01');
    const st = createGame(data, 7);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const soldier = st.units.find((u) => u.charId === 'soldier')!;
    soldier.level = 5;
    kai.level = 3;
    const fake = {
      events: [{ actorUid: kai.uid, targetUid: soldier.uid, hit: true, crit: false, damage: 99, targetHpBefore: 1, targetHpAfter: 0, actorHpAfter: kai.hp }],
      expGained: 0, defenderDied: false, attackerDied: true,
    };
    expect(expRecipientFor(soldier, kai, fake)?.amount).toBe(45 + (5 - 3) * 4);
  });

  it('2. Q2 修正 state.ts 敵軍跨等重複疊加職業 growthBonuses 之 Bug（我方／友軍維持加成）', () => {
    const data = loadGameData('chapter05');
    const impKnight = makeUnit(data, 'test_ik', { characterId: 'imperial_knight', x: 1, y: 1, level: 12 }, 'enemy');
    const ikDef = data.characters.get('imperial_knight')!;
    const ikCls = data.classes.get(ikDef.classId)!;
    // 帝國重騎 baseLv=6 -> Lv.12 (+6 ups): 只吃 def.growthRates，不疊 class growthBonuses
    expect(impKnight.growthRates.hp).toBe(ikDef.growthRates.hp);
    expect(impKnight.growthRates.def).toBe(ikDef.growthRates.def);
    expect(impKnight.growthRates.def).toBeLessThan(ikDef.growthRates.def + (ikCls.growthBonuses?.def ?? 0));
    expect(impKnight.maxHp).toBe(ikDef.baseStats.hp + Math.floor((ikDef.growthRates.hp / 100) * 6));
    expect(impKnight.stats.def).toBe(ikDef.baseStats.def + Math.floor((ikDef.growthRates.def / 100) * 6));

    const sol = makeUnit(data, 'test_sol', { characterId: 'soldier', x: 1, y: 1, level: 11 }, 'enemy');
    const solDef = data.characters.get('soldier')!;
    expect(sol.growthRates.hp).toBe(solDef.growthRates.hp);
    expect(sol.growthRates.str).toBe(solDef.growthRates.str);
    expect(sol.maxHp).toBe(solDef.baseStats.hp + Math.floor((solDef.growthRates.hp / 100) * 9));

    // 我方單位仍正常套用職業 growthBonuses
    const kai = makeUnit(data, 'test_kai', { characterId: 'kai', x: 1, y: 1 }, 'player');
    const kaiDef = data.characters.get('kai')!;
    const kaiCls = data.classes.get(kaiDef.classId)!;
    expect(kai.growthRates.hp).toBe(kaiDef.growthRates.hp + (kaiCls.growthBonuses?.hp ?? 0));
  });

  it('3. Q2 過關獎勵經驗池（BEXP）：速攻／礦工／護送馬車／琴音結算，分配觸發升級與存檔持久化', () => {
    // Ch.01 速攻 + 全員生還
    const d1 = loadGameData('chapter01');
    const st1 = createGame(d1, 1);
    st1.turn = 6;
    const b1 = calculateChapterBexp(st1);
    expect(b1.total).toBeGreaterThanOrEqual(80 + 80 + 60);
    expect(b1.items.some((i) => i.label.includes('速攻'))).toBe(true);

    // Ch.03 救礦工
    const d3 = loadGameData('chapter03');
    const st3 = createGame(d3, 2);
    st3.turn = 10;
    const kai3 = st3.units.find((u) => u.charId === 'kai')!;
    for (const cage of d3.chapter.minerCages ?? []) {
      kai3.x = cage.x; kai3.y = cage.y;
      rescueMinerCage(st3, kai3);
    }
    const b3 = calculateChapterBexp(st3);
    expect(b3.items.some((i) => i.label.includes('礦工全數生還'))).toBe(true);

    // Ch.05 全馬車生還 + 琴音生還
    const d5 = loadGameData('chapter05');
    const st5 = createGame(d5, 3);
    st5.turn = 9;
    const camp = newCampaign(d5);
    const b5 = awardChapterBexp(camp, st5);
    expect(b5.items.some((i) => i.label.includes('護送目標全數保全'))).toBe(true);
    expect(b5.items.some((i) => i.label.includes('水瀨琴音生還'))).toBe(true);
    expect(camp.bonusExp).toBe(b5.total);

    // 分配 BEXP 給蒼真 Lv.3 → Lv.5 應自動觸發 T2 轉職
    const kaiMember = camp.party.find((m) => m.charId === 'kai')!;
    kaiMember.level = 4; kaiMember.exp = 80;
    const poolBefore = camp.bonusExp!;
    const alloc = allocateBexp(d5, camp, 'kai', 20, new Rng(5));
    expect(alloc.ok).toBe(true);
    if (alloc.ok) {
      expect(alloc.spent).toBe(20);
      expect(alloc.remainingPool).toBe(poolBefore - 20);
      expect(alloc.levelAfter).toBe(5);
      expect(alloc.levelUps[0].promoted?.tier).toBe(2);
    }

    // 存檔／讀檔與舊存檔正規化相容
    const store = memStorage();
    saveToSlot(store, 0, camp);
    const loaded = normalizeCampaign(d5, loadFromSlot(store, 0)!.campaign);
    expect(loaded.bonusExp).toBe(camp.bonusExp);
    const legacy = normalizeCampaign(d5, { chapterId: 'chapter01', gold: 1000 });
    expect(legacy.bonusExp).toBe(0);
    expect(legacy.skirmishClears).toEqual({});
    expect(legacy.craftedUniqueRecipes).toEqual([]);
  });

  it('4. Q2 限量邊境演習（Ch.01–05）：地圖合法不重疊、次數上限與 +2 等級自然衰減', () => {
    const data = loadGameData('chapter01');
    const camp = newCampaign(data);
    for (const chId of ['chapter01', 'chapter02', 'chapter03', 'chapter04', 'chapter05']) {
      const preset = SKIRMISH_PRESETS[chId];
      expect(preset.maxRuns).toBeGreaterThanOrEqual(1);
      expect(preset.maxRuns).toBeLessThanOrEqual(2);
      const skCh = buildSkirmishChapter(data, chId)!;
      expect(skCh.isSkirmish).toBe(true);
      expect(skCh.skirmishBaseChapterId).toBe(chId);
      const slots = new Set((skCh.deploySlots ?? []).map((s) => `${s.x},${s.y}`));
      for (const e of skCh.enemies) {
        expect(slots.has(`${e.x},${e.y}`), `${chId} enemy overlaps deploySlot (${e.x},${e.y})`).toBe(false);
        const t = terrainAt(data, skCh, e.x, e.y);
        expect(t.id, `${chId} enemy on blocked tile`).not.toBe('wall');
      }
      // 演習通關不發放 BEXP
      const prevCh = data.chapter;
      data.chapter = skCh;
      const skState = createGame(data, 1);
      expect(calculateChapterBexp(skState).total).toBe(0);
      data.chapter = prevCh;
    }

    // Ch.01 次數上限 1
    expect(skirmishStatusFor(camp, 'chapter01').available).toBe(true);
    expect(skirmishStatusFor(camp, 'chapter01').remaining).toBe(1);
    recordSkirmishClear(camp, 'chapter01');
    expect(skirmishStatusFor(camp, 'chapter01').available).toBe(false);
    expect(skirmishStatusFor(camp, 'chapter01').remaining).toBe(0);

    // +2 等級自然衰減曲線
    expect(applySkirmishExpDecay(40, 11, 11)).toBe(40);
    expect(applySkirmishExpDecay(40, 13, 11)).toBe(40); // rec + 2 仍 100%
    expect(applySkirmishExpDecay(40, 14, 11)).toBe(20); // +3 -> 50%
    expect(applySkirmishExpDecay(40, 15, 11)).toBe(10); // +4 -> 25%
    expect(applySkirmishExpDecay(40, 16, 11)).toBe(1);  // >=+5 -> 1 EXP

    // 實戰驗證：演習中治療與歌唱再動同樣受衰減限制
    const skCh5 = buildSkirmishChapter(data, 'chapter05')!;
    data.chapter = skCh5;
    const st = createGame(data, 9);
    const rena = makeUnit(data, 'rena_sk', { characterId: 'sister_mio', x: 5, y: 5, level: 16 }, 'player');
    const ally = makeUnit(data, 'kai_sk', { characterId: 'kai', x: 5, y: 6, level: 11 }, 'player');
    ally.hp = 10; ally.acted = true;
    st.units.push(rena, ally);
    const healRes = resolveCombat(data, skCh5, rena, ally, new Rng(1));
    expect(healRes.expGained).toBe(1);
    const kotone = makeUnit(data, 'kotone_sk', { characterId: 'kotone', x: 4, y: 6, level: 14 }, 'player');
    st.units.push(kotone);
    const songRes = performSong(st, kotone, ally);
    expect(songRes.ok && songRes.expGained).toBe(7); // floor(15 * 0.5)
  });

  it('5. Q3 data/forge.json 驗證與強化綁定礦石素材（+2 鐵礦石、+3 鋼錠）', () => {
    const data = loadGameData('chapter04');
    expect(data.forge).toBeDefined();
    expect(data.forge!.recipes.length).toBeGreaterThanOrEqual(8);
    expect(data.forge!.dismantle.length).toBeGreaterThanOrEqual(4);

    const camp = newCampaign(data);
    camp.chapterId = 'chapter04';
    camp.gold = 9999;
    const sword = camp.party[0].weapons[0];

    expect(forgeWeapon(data, camp, sword).ok).toBe(true); // +1 免礦
    // 缺 iron_ore 時 +2 被拒
    const r2Fail = canForgeWeapon(data, camp, sword);
    expect(r2Fail.ok).toBe(false);
    if (!r2Fail.ok) expect(r2Fail.reason).toContain('鐵礦石');
    camp.convoy.push(makeItem(data, 'iron_ore'));
    expect(forgeWeapon(data, camp, sword).ok).toBe(true);
    expect(countOwnedItem(camp, 'iron_ore')).toBe(0);

    // 缺 steel_ingot 時 +3 被拒
    const r3Fail = canForgeWeapon(data, camp, sword);
    expect(r3Fail.ok).toBe(false);
    if (!r3Fail.ok) expect(r3Fail.reason).toContain('鋼錠');
    camp.convoy.push(makeItem(data, 'steel_ingot'));
    expect(forgeWeapon(data, camp, sword).ok).toBe(true);
    expect(countOwnedItem(camp, 'steel_ingot')).toBe(0);
  });

  it('6. Q3 專武／S 階歸零保留破損不消失，一般武器歸零移除；支援通用與專武鍛冶修復', () => {
    const data = loadGameData('chapter04');
    setChapter(data, 'chapter04');
    const st = createGame(data, 1);
    const kai = st.units.find((u) => u.charId === 'kai')!;

    // 一般武器歸零移除
    const iron = makeItem(data, 'iron_sword');
    iron.uses = 1;
    kai.weapons = [iron];
    const genBreak = consumeWeaponUse(data, kai, iron);
    expect(genBreak).toEqual({ broken: true, removed: true });
    expect(kai.weapons).toHaveLength(0);

    // 專武歸零保留並標破損
    const sunDef = data.weapons.get('first_sun_tachi')!;
    expect(isPreservedOnBreak(sunDef)).toBe(true);
    const sun = makeItem(data, 'first_sun_tachi');
    sun.uses = 1;
    kai.weapons = [sun];
    const spBreak = consumeWeaponUse(data, kai, sun);
    expect(spBreak).toEqual({ broken: true, removed: false });
    expect(kai.weapons).toHaveLength(1);
    expect(isBrokenWeapon(data, sun)).toBe(true);
    const slots = detailEquipmentSlots(data, kai);
    expect(slots.weapons[0].equipped).toBe(false);
    expect(slots.weapons[0].meta).toContain('[破損]');

    // 通用部分損耗修復定價 0.5 × price/uses × missing
    const camp = newCampaign(data);
    camp.chapterId = 'chapter04';
    camp.gold = 5000;
    const damagedIron = makeItem(data, 'iron_sword');
    damagedIron.uses = 20;
    const genCost = repairCostFor(data, damagedIron)!;
    expect(genCost.gold).toBe(Math.ceil((460 / 40) * 20 * 0.5));
    expect(repairWeapon(data, camp, damagedIron).ok).toBe(true);
    expect(damagedIron.uses).toBe(40);

    // 專武破損修復（早階需 steel_ingot 或 mithril_ingot）
    expect(canRepairWeapon(data, camp, sun).ok).toBe(false);
    camp.convoy.push(makeItem(data, 'steel_ingot'));
    const spRep = repairWeapon(data, camp, sun);
    expect(spRep.ok).toBe(true);
    expect(sun.uses).toBe(sunDef.uses);
    expect(countOwnedItem(camp, 'steel_ingot')).toBe(0);
    expect(describeInventoryItem(data.weapons.get('iron_ore')!, 1)).toContain('鍛冶素材');
  });

  it('7. Q3 鍛冶合成（flame_gem／starsteel／altInputs／唯一防呆）與敵武免費分解', () => {
    const data = loadGameData('chapter05');
    const camp = newCampaign(data);
    camp.chapterId = 'chapter04';
    camp.gold = 10000;

    // ☆炎紋法杖唯一合成
    camp.convoy.push(makeItem(data, 'flame_gem'), makeItem(data, 'blaze_tome'));
    const rFlame = craftRecipe(data, camp, 'craft_flamecrest_staff');
    expect(rFlame.ok && rFlame.outputDef.id === 'flamecrest_staff').toBe(true);
    expect(canCraftRecipe(data, camp, 'craft_flamecrest_staff').ok).toBe(false);

    // Ch.05 星鋼武士刀合成
    camp.chapterId = 'chapter05';
    camp.convoy.push(makeItem(data, 'starsteel'), makeItem(data, 'steel_sword'));
    const rKatana = craftRecipe(data, camp, 'craft_starsteel_katana');
    expect(rKatana.ok && rKatana.outputDef.id === 'starsteel_katana').toBe(true);

    // Ch.08 ☆初陽太刀 altInputs（移除剛合成的 starsteel_katana，改以 silver_sword 替代）
    camp.chapterId = 'chapter08';
    const kIdx = camp.convoy.findIndex((i) => i.itemId === 'starsteel_katana');
    if (kIdx >= 0) camp.convoy.splice(kIdx, 1);
    camp.convoy.push(makeItem(data, 'starsteel'), makeItem(data, 'silver_sword'));
    const rSun = craftRecipe(data, camp, 'craft_first_sun_tachi');
    expect(rSun.ok && rSun.usedAlt).toBe(true);

    // 敵武分解（iron_whip → iron_ore×2，fang_war_hammer → silver_ingot×2，專武拒拆）
    camp.chapterId = 'chapter05';
    const whipIdx = camp.convoy.push(makeItem(data, 'iron_whip')) - 1;
    const dWhip = dismantleWeapon(data, camp, { kind: 'convoy', index: whipIdx });
    expect(dWhip.ok).toBe(true);
    expect(countOwnedItem(camp, 'iron_ore')).toBe(2);

    const hammerIdx = camp.convoy.push(makeItem(data, 'fang_war_hammer')) - 1;
    const dHammer = dismantleWeapon(data, camp, { kind: 'convoy', index: hammerIdx });
    expect(dHammer.ok).toBe(true);
    expect(countOwnedItem(camp, 'silver_ingot')).toBe(2);

    const sunIdx = camp.convoy.findIndex((i) => i.itemId === 'first_sun_tachi');
    expect(canDismantleWeapon(data, camp, camp.convoy[sunIdx]).ok).toBe(false);
  });

  it('8. Q3 經濟校準：Ch.02–Ch.05 總金幣收入嚴格落於 18,000–24,000G', () => {
    let total = 0;
    for (const chId of ['chapter02', 'chapter03', 'chapter04', 'chapter05']) {
      const d = loadGameData(chId);
      const ch = d.chapter;
      const clearGold = ch.clearGold ?? 0;
      const enemyDrops = ch.enemies.reduce((s, e) => s + (e.gold ?? 0), 0);
      const reinfDrops = ch.events
        .flatMap((ev) => ev.units ?? [])
        .filter((u) => u.faction !== 'player')
        .reduce((s, e) => s + (e.gold ?? 0), 0);
      total += clearGold + enemyDrops + reinfDrops;
    }
    expect(total).toBeGreaterThanOrEqual(18000);
    expect(total).toBeLessThanOrEqual(24000);
    // 含 Ch.05 馬車全存額外 +1,500G 仍不得超標
    expect(total + 1500).toBeLessThanOrEqual(24000);
  });

  it('9. Q3 Wlv 熟練度重校：A=14／S=18／上限 20，中盤 Lv.12–18 不溢破 A 階', () => {
    expect(WLV_RANK_THRESHOLDS).toEqual({ E: 1, D: 4, C: 6, B: 8, A: 14, S: 18 });
    expect(WLV_CAP).toBe(20);
    const data = loadGameData('chapter05');
    expect(effectiveReqWlv(data.weapons.get('imperial_holy_sword')!)).toBe(14);
    expect(effectiveReqWlv({ reqWlv: 14, rankReq: 'S' })).toBe(18);

    const camp = newCampaign(data);
    for (const id of ['kai', 'mio', 'barton', 'lise']) {
      const m = camp.party.find((p) => p.charId === id) ?? memberFromDef(data, id);
      scalePartyMemberToLevel(data, m, 15);
      expect(m.wlv, `${id} mid-game Lv.15 wlv`).toBeLessThan(14);
      scalePartyMemberToLevel(data, m, 32);
      expect(m.wlv, `${id} late-game Lv.32 wlv`).toBeGreaterThanOrEqual(14);
      expect(m.wlv, `${id} Lv.32 wlv cap`).toBeLessThanOrEqual(WLV_CAP);
    }
    const kai = makeUnit(data, 'kai_wlv', { characterId: 'kai', x: 1, y: 1 }, 'player');
    kai.wlv = 13;
    expect(canEquip(data, kai, 'imperial_holy_sword').ok).toBe(false);
    expect(detailBaseStats(kai).find((s) => s.key === 'wlv')?.max).toBe(WLV_CAP);
  });

  it('10. UI 接線檢查：main.ts 與 index.html 完整串接 BEXP、邊境演習、破損標籤與四分頁鍛冶', () => {
    const main = readFileSync('src/main.ts', 'utf8');
    const html = readFileSync('index.html', 'utf8');
    for (const s of ['prepTrainingHtml', 'data-forge-sub', 'data-repair', 'data-craft', 'data-dismantle', 'data-bexp', 'data-skirmish-start', 'awardChapterBexp', 'activeSkirmishParentChapterId']) {
      expect(main, s).toContain(s);
    }
    for (const s of ['#prep-bexp', '.forge-subtabs', '.forge-mat-bar', '.skirmish-card', '.broken-tag']) {
      expect(html, s).toContain(s);
    }
  });
});
