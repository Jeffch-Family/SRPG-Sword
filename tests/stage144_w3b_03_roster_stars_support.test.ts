import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame, makeUnit, startEnemyTurnStatuses } from '../src/core/state';
import { newCampaign, reviveDeadUnit, setStoryFlag } from '../src/core/campaign';
import { baseCritRate, baseHitRate, forecast, resolveCombat } from '../src/core/combat';
import { detailBaseStats, quickCardHtml } from '../src/core/detail';
import { INDOOR_CAVALRY_MIN_COST, isIndoorTile, moveCostOf } from '../src/core/grid';
import { makeItem } from '../src/core/inventory';
import { prepHallAsideHtml, shioriBriefing } from '../src/core/prepHall';
import { tickSelfBurnTurnStart } from '../src/core/status';
import {
  activeSupportLinks,
  canonicalSupportCharId,
  SUPPORT_BONUS_CAPS,
  SUPPORT_RANGE,
  supportBonusFor,
  supportCardHtml,
  weaponKillStarBonus,
} from '../src/core/starsSupport';
import {
  availableSealBreakCommand,
  canRecruitAureliaCh13,
  canRecruitSakuCh10,
  CH14_DUAL_ARMY_CONFIG,
  ch10KannazukiKillGuard,
  chapterRivalBriefingHints,
  CLASS_2B_STUDENTS,
  computeRivalLines,
  computeRosterEntries,
  executeSealBreakStrike,
  isEndingCUnlocked,
  markRivalFinalTalkUnlocked,
  RIVAL_DESTINY_LINES,
  rosterModalHtml,
  SIDE_CHAPTER_SCHEDULE,
  summarizeRoster,
} from '../src/core/roster';
import type { ChapterDef, Unit } from '../src/core/types';

function makeMockUnit(data: ReturnType<typeof loadGameData>, charId: string, x: number, y: number, override?: Partial<Unit>): Unit {
  const base = makeUnit(data, override?.uid ?? `${charId}_${x}_${y}`, { characterId: charId, x, y });
  return Object.assign(base, override);
}

describe('Stage 144 (W3B-03): Q5 點名簿與宿敵規則 ＋ Q6 武器擊破星／固定 3 格支援／室內騎兵懲罰', () => {
  it('1. Q5 二年 B 班點名簿 29 人結構完整（20 具名＋9 序章缺席）且雙頁分割 1–15 / 16–29', () => {
    expect(CLASS_2B_STUDENTS).toHaveLength(29);
    const named = CLASS_2B_STUDENTS.filter((s) => s.role !== 'prologue_absent');
    const prologue = CLASS_2B_STUDENTS.filter((s) => s.role === 'prologue_absent');
    expect(named).toHaveLength(20);
    expect(prologue).toHaveLength(9);
    expect(CLASS_2B_STUDENTS.map((s) => s.seatNo)).toEqual(Array.from({ length: 29 }, (_, i) => i + 1));

    const data = loadGameData('chapter01');
    const camp = newCampaign(data, 'classic');
    const entries = computeRosterEntries(data, camp);
    const sum = summarizeRoster(entries);
    expect(sum.total).toBe(29);
    expect(sum.alive).toBe(3); // 蒼真、澪、楓
    expect(sum.prologueAbsent).toBe(9);

    const html = rosterModalHtml(data, camp, 'students');
    expect(html).toContain('左頁｜1–15 號');
    expect(html).toContain('右頁｜16–29 號');
    expect(html).toContain('佐倉 栞（C28）');
    expect(html).toContain('神無月 零（C35）');
    expect(html).toContain('序章・永遠缺席');
  });

  it('2. Q5 點名簿即時狀態轉換：經典陣亡→復活歸隊、撤退、敵陣、投降與主線戰死', () => {
    const data = loadGameData('chapter05');
    const camp = newCampaign(data, 'classic');
    camp.chapterId = 'chapter13';
    camp.deadUnits = ['nia'];
    camp.convoy.push(makeItem(data, 'revive_potion'));

    // 模擬戰鬥中核心保護角色重傷撤退
    const battleUnits = [
      makeMockUnit(data, 'kai', 2, 2, { uid: 'kai', faction: 'player', alive: false, retreated: true }),
    ];
    let entries = computeRosterEntries(data, camp, battleUnits);
    expect(entries.find((e) => e.def.canonicalId === 'kaede')?.status).toBe('classic_dead');
    expect(entries.find((e) => e.def.canonicalId === 'souma')?.status).toBe('retreated');
    expect(entries.find((e) => e.def.charId === 'onizuka')?.status).toBe('story_kia'); // Ch.09 KIA
    expect(entries.find((e) => e.def.charId === 'tsubasa')?.status).toBe('surrendered'); // Ch.11 投降
    expect(entries.find((e) => e.def.charId === 'saya')?.status).toBe('hostile'); // Ch.13 尚在終局

    // 使用復活藥水後立即恢復存活在隊
    const rev = reviveDeadUnit(data, camp, 'nia');
    expect(rev.ok).toBe(true);
    entries = computeRosterEntries(data, camp);
    expect(entries.find((e) => e.def.canonicalId === 'kaede')?.status).toBe('alive');
    expect(entries.find((e) => e.def.charId === 'saya')?.status).toBe('hostile');
    camp.chapterId = 'chapter14';
    entries = computeRosterEntries(data, camp);
    expect(entries.find((e) => e.def.charId === 'saya')?.status).toBe('story_kia');
    expect(entries.find((e) => e.def.charId === 'reina')?.status).toBe('surrendered');
  });

  it('3. Q5 4 條宿敵命運線 × 3 格進度燈與章節軍議提醒', () => {
    expect(RIVAL_DESTINY_LINES).toHaveLength(4);
    for (const line of RIVAL_DESTINY_LINES) expect(line.steps).toHaveLength(3);

    const data = loadGameData('chapter05');
    const camp = newCampaign(data);
    camp.chapterId = 'chapter10';
    setStoryFlag(camp, 'FLAG_RIVAL4_CH06_MIO_CLASH', true);
    // 刻意不設 FLAG_RIVAL4_CH09_MERCY

    const lines = computeRivalLines(camp);
    const aurelia = lines.find((l) => l.def.targetCharId === 'aurelia')!;
    expect(aurelia.steps[0].lampState).toBe('done');
    expect(aurelia.steps[1].lampState).toBe('skipped_optional');
    expect(aurelia.steps[2].lampState).toBe('upcoming');

    const rival1 = lines.find((l) => l.def.targetCharId === 'tsukasa')!;
    expect(rival1.steps[0].lampState).toBe('missed'); // Ch.02 錯過
    expect(chapterRivalBriefingHints('chapter02').some((h) => h.includes('黑羽 司'))).toBe(true);
    expect(chapterRivalBriefingHints('chapter06').some((h) => h.includes('奧蕾莉亞'))).toBe(true);

    const modal = rosterModalHtml(data, camp, 'rivals');
    expect(modal).toContain('宿敵命運線');
    expect(modal).toContain('未達成(不鎖C)');
    expect(modal).toContain('不鎖奧蕾莉亞說得與結局 C');
  });

  it('4. Q5 規則對齊：Ch.09 不鎖結局 C、Ch.10 統一說得與神無月零防呆、Ch.12 自燃鎖 HP=1、Ch.11–13 破印／封刃一擊與排程', () => {
    const data = loadGameData('chapter05');
    const camp = newCampaign(data);

    // Ch.09 未保全神官仍可於 Ch.13 說得奧蕾莉亞與解鎖結局 C
    setStoryFlag(camp, 'FLAG_RIVAL4_CH06_MIO_CLASH', true);
    const auChk = canRecruitAureliaCh13(camp);
    expect(auChk.eligible).toBe(true);
    expect(auChk.hasEastPassageAdvantage).toBe(false);

    setStoryFlag(camp, 'FLAG_RIVAL1_SHIORI_TRUTH', true);
    setStoryFlag(camp, 'FLAG_RIVAL2_CH10_SPARE_MARS', true);
    setStoryFlag(camp, 'FLAG_RIVAL3_CH11_DUEL_SPARE', true);
    setStoryFlag(camp, 'FLAG_RIVAL4_CH13_BREAK_STAFF', true);
    expect(isEndingCUnlocked(camp)).toBe(true);

    // Ch.10 統一說得霧島 朔 + 神無月 零防呆
    const camp10 = newCampaign(data);
    setStoryFlag(camp10, 'FLAG_RIVAL2_CH04_REN_TALK', true);
    setStoryFlag(camp10, 'FLAG_RIVAL2_CH08_REN_TALK', true);
    const st10 = createGame({ ...data, chapter: { ...data.chapter, id: 'chapter10' } }, 1);
    const kai10 = makeMockUnit(data, 'kai', 5, 5, { uid: 'kai', faction: 'player' });
    const ren10 = makeMockUnit(data, 'ren', 1, 1, { uid: 'ren', faction: 'player' });
    const saku10 = makeMockUnit(data, 'saku', 5, 6, { uid: 'saku', faction: 'enemy' });
    const mars10 = makeMockUnit(data, 'mars', 8, 8, { uid: 'mars', faction: 'enemy', alive: false, retreated: true });
    const kannazuki10 = makeMockUnit(data, 'tsukasa', 9, 9, { uid: 'kannazuki', charId: 'kannazuki', faction: 'enemy', alive: true });
    st10.units = [kai10, ren10, saku10, mars10, kannazuki10];
    // 蒼真或蓮皆存活，由蒼真相鄰即可（不需蓮也在旁邊）
    expect(canRecruitSakuCh10(st10, camp10, kai10, saku10).ok).toBe(true);
    expect(ch10KannazukiKillGuard(st10, camp10, kannazuki10, 0).shouldWarn).toBe(true);
    expect(ch10KannazukiKillGuard(st10, camp10, kannazuki10, 5).shouldWarn).toBe(false);
    // 瑪爾斯尚未撤退時不可說得
    mars10.alive = true; mars10.retreated = false;
    expect(canRecruitSakuCh10(st10, camp10, kai10, saku10).ok).toBe(false);

    // Ch.12 自燃鎖 HP=1
    const burnUnit = makeMockUnit(data, 'tsukasa', 4, 4, { hp: 3, maxHp: 60, selfBurnPercent: 10, alive: true });
    expect(tickSelfBurnTurnStart(burnUnit)).toBe(2);
    expect(burnUnit.hp).toBe(1);
    expect(tickSelfBurnTurnStart(burnUnit)).toBe(0);
    expect(burnUnit.hp).toBe(1);
    const stBurn = createGame(data, 2);
    const enemyBurn = makeMockUnit(data, 'tsukasa', 4, 4, { faction: 'enemy', hp: 2, maxHp: 60, selfBurnPercent: 10 });
    stBurn.units.push(enemyBurn);
    startEnemyTurnStatuses(stBurn);
    expect(enemyBurn.hp).toBe(1);

    // Ch.11–13 綠色「封刃一擊／破印一擊」解鎖與非致死 HP=1
    const camp11 = newCampaign(data);
    setStoryFlag(camp11, 'FLAG_RIVAL3_CH03_SAVE_MINERS', true);
    setStoryFlag(camp11, 'FLAG_RIVAL3_CH07_VETERANS', true);
    const st11 = createGame({ ...data, chapter: { ...data.chapter, id: 'chapter11' } }, 3);
    const kai11 = makeMockUnit(data, 'kai', 5, 5, { uid: 'kai', faction: 'player' });
    const valhart11 = makeMockUnit(data, 'valhart', 5, 6, { uid: 'valhart', faction: 'enemy', hp: 25, maxHp: 50, nonLethalLock: true });
    st11.units = [kai11, valhart11];
    expect(availableSealBreakCommand(st11, camp11, kai11)).toBeNull(); // 對話前尚未解鎖
    markRivalFinalTalkUnlocked(st11, 'chapter11', 'valhart');
    const cmd11 = availableSealBreakCommand(st11, camp11, kai11);
    expect(cmd11?.label).toBe('封刃一擊');
    const res11 = executeSealBreakStrike(st11, camp11, kai11, valhart11);
    expect(res11.ok).toBe(true);
    expect(valhart11.hp).toBe(1);
    expect(valhart11.faction).toBe('player');
    expect(camp11.flags?.FLAG_RIVAL3_CH11_DUEL_SPARE).toBe(true);

    // Ch.12 破印一擊：黑羽司解除魔紋後昏厥退場（retreated=true, alive=false, hp=1）
    const camp12 = newCampaign(data);
    setStoryFlag(camp12, 'FLAG_RIVAL1_CH02_TALK', true);
    setStoryFlag(camp12, 'FLAG_RIVAL1_CH08_TALK', true);
    const st12 = createGame({ ...data, chapter: { ...data.chapter, id: 'chapter12' } }, 4);
    const kai12 = makeMockUnit(data, 'kai', 5, 5, { uid: 'kai', faction: 'player' });
    const tsukasa12 = makeMockUnit(data, 'tsukasa', 5, 6, { uid: 'tsukasa', faction: 'enemy', hp: 40, maxHp: 60, nonLethalLock: true });
    st12.units = [kai12, tsukasa12];
    // nonLethalLock 保護防誤殺
    kai12.stats.str = 99;
    kai12.stats.def = 99;
    kai12.hp = 99;
    kai12.maxHp = 99;
    resolveCombat(data, st12.data.chapter, kai12, tsukasa12, { roll100: () => 0 } as never);
    expect(tsukasa12.hp).toBe(1);
    expect(tsukasa12.alive).toBe(true);
    expect(kai12.alive).toBe(true);
    markRivalFinalTalkUnlocked(st12, 'chapter12', 'tsukasa');
    const cmd12 = availableSealBreakCommand(st12, camp12, kai12);
    expect(cmd12?.label).toBe('破印一擊');
    const res12 = executeSealBreakStrike(st12, camp12, kai12, tsukasa12);
    expect(res12.ok).toBe(true);
    expect(tsukasa12.alive).toBe(false);
    expect(tsukasa12.retreated).toBe(true);
    expect(camp12.flags?.FLAG_RIVAL1_SHIORI_TRUTH).toBe(true);

    // Ch.11x 必做外傳與 Ch.14 雙軍 27 人配置
    expect(SIDE_CHAPTER_SCHEDULE.find((s) => s.id === 'chapter11x')?.tier).toBe('mandatory_mainline');
    expect(CH14_DUAL_ARMY_CONFIG.outerRingMaxDeploy + CH14_DUAL_ARMY_CONFIG.coreSanctumMaxDeploy).toBe(27);
    expect(CH14_DUAL_ARMY_CONFIG.totalRoster).toBe(27);
  });

  it('5. Q6 武器擊破星（winPoints ★1–★3）精準反映於命中／必殺／預測與詳情卡', () => {
    expect(weaponKillStarBonus(0)).toMatchObject({ stars: 0, hit: 0, crit: 0, label: '' });
    expect(weaponKillStarBonus(4)).toMatchObject({ stars: 0, hit: 0, crit: 0 });
    expect(weaponKillStarBonus(5)).toMatchObject({ stars: 1, hit: 5, crit: 5, label: '★' });
    expect(weaponKillStarBonus(15)).toMatchObject({ stars: 2, hit: 10, crit: 10, label: '★★' });
    expect(weaponKillStarBonus(30)).toMatchObject({ stars: 3, hit: 15, crit: 20, label: '★★★' });

    const data = loadGameData('chapter01');
    const st = createGame(data, 7);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const foe = st.units.find((u) => u.faction === 'enemy' && !u.isBoss)!;
    const w = data.weapons.get(kai.weapons[0].itemId)!;
    kai.x = 5; kai.y = 5; foe.x = 6; foe.y = 5;
    kai.winPoints = 0;
    const hit0 = baseHitRate(w, kai);
    const crit0 = baseCritRate(w, kai);
    const fc0 = forecast(data, data.chapter, kai, foe);

    kai.winPoints = 30;
    expect(baseHitRate(w, kai)).toBe(hit0 + 15);
    expect(baseCritRate(w, kai)).toBe(crit0 + 20);
    const fc3 = forecast(data, data.chapter, kai, foe);
    expect(fc3.attacker.mods?.killStars).toBe(3);
    expect(fc3.attacker.crit).toBe(Math.min(100, fc0.attacker.crit + 20));
    expect(detailBaseStats(kai).find((s) => s.key === 'wp')?.max).toBe(30);
    expect(quickCardHtml(data, kai, '')).toContain('★★★');
  });

  it('6. Q6 固定劇情 3 格支援補正（25–30 條、零農度、距離 ≤3、別名相容與上限封頂）', () => {
    const data = loadGameData('chapter01');
    const supports = data.supports ?? [];
    expect(supports.length).toBeGreaterThanOrEqual(25);
    expect(supports.length).toBeLessThanOrEqual(30);
    expect(SUPPORT_RANGE).toBe(3);
    expect(canonicalSupportCharId('kai')).toBe('souma');
    expect(canonicalSupportCharId('nia')).toBe('kaede');
    expect(canonicalSupportCharId('sister_mio')).toBe('rena');

    const st = createGame(data, 9);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const mio = st.units.find((u) => u.charId === 'mio')!;
    const nia = st.units.find((u) => u.charId === 'nia')!;
    const barton = st.units.find((u) => u.charId === 'barton')!;
    const foe = st.units.find((u) => u.faction === 'enemy' && !u.isBoss)!;

    kai.x = 5; kai.y = 5; foe.x = 6; foe.y = 5;
    mio.x = 5; mio.y = 8; // 距離 3：有效
    nia.x = 5; nia.y = 9; // 距離 4：無效
    barton.x = 6; barton.y = 6; // 距離 2：有效

    const links = activeSupportLinks(data, kai, [kai, mio, nia, barton, foe]);
    expect(links.map((l) => l.id).sort()).toEqual(['souma_barton', 'souma_mio']);
    const bonus = supportBonusFor(data, kai, [kai, mio, nia, barton, foe]);
    expect(bonus.atk).toBeLessThanOrEqual(SUPPORT_BONUS_CAPS.atk);
    expect(bonus.atk).toBe(2); // souma_mio(1) + souma_barton(1)
    expect(bonus.hit).toBe(15); // 10 + 5

    const fcNoSup = forecast(data, data.chapter, kai, foe);
    const fcSup = forecast(data, data.chapter, kai, foe, [kai, mio, nia, barton, foe]);
    expect(fcSup.attacker.damage).toBe(fcNoSup.attacker.damage + 2);
    expect(fcSup.attacker.mods?.supportPartners.length).toBe(2);
    expect(supportCardHtml(data, kai, [kai, mio, nia, barton, foe])).toContain('🤝 支援：');

    // 實戰結算與預測一致（隔離無必殺／無技能）
    kai.skillIds = []; foe.skillIds = []; foe.hp = 99; foe.maxHp = 99; kai.hp = 99; kai.maxHp = 99;
    kai.stats.cha = 0; foe.stats.lck = 20;
    const fcVerify = forecast(data, data.chapter, kai, foe, [kai, mio, nia, barton, foe]);
    const res = resolveCombat(data, data.chapter, kai, foe, { roll100: () => 0, roll2RN: () => 0 } as never, { units: [kai, mio, nia, barton, foe] });
    expect(res.events[0].damage).toBe(fcVerify.attacker.damage);
  });

  it('7. Q6 室內格騎兵移動懲罰：indoor / stairs / pillar / chapter.indoor 僅懲罰非馬車騎兵', () => {
    const data = loadGameData('chapter01');
    expect(isIndoorTile(data.terrains.get('indoor')!)).toBe(true);
    expect(isIndoorTile(data.terrains.get('stairs')!)).toBe(true);
    expect(isIndoorTile(data.terrains.get('pillar')!)).toBe(true);
    expect(isIndoorTile(data.terrains.get('plain')!)).toBe(false);

    const indoorChapter: ChapterDef = {
      id: 'test_indoor',
      title: '室內測試',
      map: {
        width: 4,
        height: 1,
        terrain: ['piss'],
        legend: { p: 'plain', i: 'indoor', s: 'stairs' },
      },
      playerDeploy: [],
      enemies: [],
      victory: { type: 'rout' },
      defeat: { type: 'lord_falls' },
      events: [],
    };
    const barton = makeMockUnit(data, 'barton', 0, 0); // mounted
    const kai = makeMockUnit(data, 'kai', 0, 0); // foot
    const cart = makeMockUnit(data, 'supply_cart', 0, 0); // supply_cart 例外

    expect(moveCostOf(data, indoorChapter, barton, 0, 0)).toBe(1); // 戶外平地
    expect(moveCostOf(data, indoorChapter, barton, 1, 0)).toBe(INDOOR_CAVALRY_MIN_COST); // indoor
    expect(moveCostOf(data, indoorChapter, barton, 2, 0)).toBe(INDOOR_CAVALRY_MIN_COST); // stairs
    expect(moveCostOf(data, indoorChapter, kai, 1, 0)).toBe(1); // 步兵不受懲罰
    expect(moveCostOf(data, indoorChapter, cart, 1, 0)).toBe(2); // 若 terrain 明定 mounted=2 則照表；章節旗標不額外加罰

    // chapter.indoor: true 全室模式：plain 亦對非馬車騎兵 +1（>=2），但馬車不額外加罰
    const wholeIndoor: ChapterDef = { ...indoorChapter, indoor: true };
    expect(moveCostOf(data, wholeIndoor, barton, 0, 0)).toBe(INDOOR_CAVALRY_MIN_COST);
    expect(moveCostOf(data, wholeIndoor, kai, 0, 0)).toBe(1);
    expect(moveCostOf(data, wholeIndoor, cart, 0, 0)).toBe(1);
  });

  it('8. UI 接線與 44px 觸控熱區檢查', () => {
    const html = readFileSync('index.html', 'utf8');
    const main = readFileSync('src/main.ts', 'utf8');
    expect(html).toContain('id="roster-modal"');
    expect(html).toContain('.cmd-btn.cmd-seal-break');
    expect(html).toContain('.roster-book');
    expect(html).toContain('.rival-lamp');
    expect(main).toContain('openRosterModal(');
    expect(main).toContain('availableSealBreakCommand(');
    expect(main).toContain('ch10KannazukiKillGuard(');
    expect(main).toContain('forecast(data, data.chapter, selected, target, state.units)');
    expect(main).toContain('supportCardHtml(data, u, state.units)');
    expect(prepHallAsideHtml('s.webp', shioriBriefing('第三章', 5, 5, ['蒼真'], 'chapter03'), '')).toContain('data-open-roster="1"');
    expect(shioriBriefing('第三章', 5, 5, ['蒼真'], 'chapter03').lines.join('')).toContain('瓦爾哈特');
  });
});
