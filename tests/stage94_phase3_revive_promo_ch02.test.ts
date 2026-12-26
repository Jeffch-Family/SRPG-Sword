import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { existsSync, readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import {
  newCampaign, syncPartyFromBattle, isProtectedChar,
  countRevivePotions, canReviveUnit, reviveDeadUnit, normalizeCampaign,
} from '../src/core/campaign';
import { buyItem, sellItem } from '../src/core/shop';
import { makeItem, withdrawFromConvoyWithData } from '../src/core/inventory';
import { gainExp, forceLevelUp, LEVEL_CAP } from '../src/core/growth';
import { createGame } from '../src/core/state';
import { describeInventoryItem, expRecipientFor } from '../src/core/detail';
import { deathQuoteLinesForMode } from '../src/core/deathQuotes';
import { revivePanelHtml } from '../src/core/prepHall';
import { Rng } from '../src/core/rng';
import type { CombatResult } from '../src/core/combat';

describe('Phase 3：經典模式與復活藥水（revive_potion）系統', () => {
  it('9+1 核心保護名單與 18 人經典可戰死名單判定正確', () => {
    for (const id of ['kai', 'souma', 'mio', 'ren', 'barton', 'elena', 'saku', 'tsukasa', 'valhart', 'aurelia', 'shiori']) {
      expect(isProtectedChar(id), id).toBe(true);
    }
    for (const id of ['nia', 'sister_mio', 'lise', 'silas']) {
      expect(isProtectedChar(id), id).toBe(false);
    }
  });

  it('經典模式陣亡寫入 deadUnits 並自動回收裝備，保護角不進入 deadUnits', () => {
    const data = loadGameData('chapter01');
    const c = newCampaign(data, 'classic');
    const state = createGame(data, 7, { party: c.party });
    const nia = state.units.find((u) => u.charId === 'nia')!;
    const barton = state.units.find((u) => u.charId === 'barton')!;
    nia.level = 6;
    nia.alive = false;
    barton.alive = false;
    const convoyBefore = c.convoy.length;

    syncPartyFromBattle(c, state.units);
    expect(c.deadUnits).toContain('nia');
    expect(c.deadUnits).not.toContain('barton');
    expect(c.convoy.length).toBeGreaterThan(convoyBefore);
    expect(c.party.find((m) => m.charId === 'nia')?.inventory).toEqual([]);
  });

  it('Ch.02 商店購買復活藥水：休閒模式禁止、經典模式限購 1 瓶，並可成功復活隊友', () => {
    const data = loadGameData('chapter02');
    const casual = newCampaign(data, 'casual');
    casual.chapterId = 'chapter02';
    casual.gold = 10000;
    expect(buyItem(data, casual, 'revive_potion').ok).toBe(false);

    const classic = newCampaign(data, 'classic');
    classic.chapterId = 'chapter02';
    classic.gold = 10000;
    classic.deadUnits = ['nia'];
    const niaMember = classic.party.find((m) => m.charId === 'nia')!;
    niaMember.level = 8;

    expect(buyItem(data, classic, 'revive_potion').ok).toBe(true);
    expect(classic.gold).toBe(10000 - 3500);
    expect(countRevivePotions(classic)).toBe(1);
    // 每章限購 1 瓶
    expect(buyItem(data, classic, 'revive_potion').ok).toBe(false);

    // 據點復活面板渲染
    const html = revivePanelHtml(data, classic);
    expect(html).toContain('prep-revive-panel');
    expect(html).toContain('使用復活藥水');

    // 執行復活
    expect(canReviveUnit(classic, 'nia').ok).toBe(true);
    const rev = reviveDeadUnit(data, classic, 'nia');
    expect(rev.ok).toBe(true);
    if (rev.ok) expect(rev.member.level).toBe(8);
    expect(classic.deadUnits).not.toContain('nia');
    expect(countRevivePotions(classic)).toBe(0);
    expect(revivePanelHtml(data, classic)).toBe('');

    // 存檔相容正規化
    const norm = normalizeCampaign(data, { ...classic, mode: 'classic', deadUnits: ['lise'] });
    expect(norm.mode).toBe('classic');
    expect(norm.deadUnits).toEqual(['lise']);
  });

  it('專武禁止賣出、寶箱鑰匙與復活藥水說明及精準分欄正確', () => {
    const data = loadGameData('chapter01');
    const c = newCampaign(data, 'classic');
    const kai = c.party[0];
    c.convoy.push(makeItem(data, 'first_sun_tachi'));
    const idx = c.convoy.length - 1;
    expect(sellItem(data, c, { kind: 'convoy', index: idx })).toBe(-1);
    expect(c.convoy[idx].itemId).toBe('first_sun_tachi');

    expect(describeInventoryItem(data.weapons.get('revive_potion')!, 1)).toContain('復活 1 名陣亡隊友');
    expect(describeInventoryItem(data.weapons.get('chest_key')!, 2)).toContain('開啟戰場寶箱或牢門');

    c.convoy.push(makeItem(data, 'chest_key'));
    expect(withdrawFromConvoyWithData(data, kai, c.convoy, c.convoy.length - 1)).toBe(true);
    expect(kai.items.some((i) => i.itemId === 'chest_key')).toBe(true);
  });

  it('經典模式戰死遺言與休閒模式撤退台詞依模式切換', () => {
    const casualNia = deathQuoteLinesForMode('nia', 'casual').join('');
    const classicNia = deathQuoteLinesForMode('nia', 'classic').join('');
    expect(casualNia).toContain('拉不開弓');
    expect(classicNia).toContain('弓弦斷了');
    expect(deathQuoteLinesForMode('sister_mio', 'classic').join('')).toContain('最後一縷聖輝');
    expect(deathQuoteLinesForMode('lise', 'classic').join('')).toContain('連炎紋也燒盡了');
  });
});

describe('Phase 3：五階自動轉職、Lv.40 上限與反擊 EXP 修復', () => {
  it('LEVEL_CAP 為 40，達 Lv.5/12/22/32 自動轉職給予保底加成且遵守 statCaps', () => {
    expect(LEVEL_CAP).toBe(40);
    const data = loadGameData('chapter01');
    const state = createGame(data, 9);
    const kai = state.units.find((u) => u.charId === 'kai')!;
    kai.level = 4;
    kai.growthRates = { hp: 0, str: 0, mag: 0, skl: 0, spd: 0, lck: 0, def: 0, res: 0, cha: 0, con: 0 };
    kai.wlvGrowth = 0;
    const hp0 = kai.maxHp;
    const str0 = kai.stats.str;
    const wlv0 = kai.wlv;

    const [up] = gainExp(kai, 100, new Rng(1), data.classes.get(kai.classId)?.statCaps);
    expect(up.level).toBe(5);
    expect(up.promoted?.tier).toBe(2);
    expect(kai.maxHp).toBe(hp0 + 2);
    expect(kai.stats.str).toBe(str0 + 1);
    expect(kai.wlv).toBe(wlv0 + 1);

    // 能力上限夾限檢查
    const caps = data.classes.get(kai.classId)!.statCaps!;
    kai.stats.str = caps.str;
    kai.growthRates.str = 100;
    forceLevelUp(kai, new Rng(1), caps);
    expect(kai.stats.str).toBe(caps.str);
  });

  it('敵方回合反擊擊殺 Boss 正確計算等級差與 +60 獎勵', () => {
    const data = loadGameData('chapter01');
    const state = createGame(data, 1);
    const kai = state.units.find((u) => u.charId === 'kai')!;
    const boss = state.units.find((u) => u.charId === 'boss_garem')!;
    boss.alive = false;
    const result: CombatResult = {
      events: [{ actorUid: kai.uid, targetUid: boss.uid, hit: true, crit: false, damage: 99, targetHpBefore: 10, targetHpAfter: 0, actorHpAfter: kai.hp }],
      expGained: 96, defenderDied: false, attackerDied: true,
    };
    const rec = expRecipientFor(boss, kai, result);
    expect(rec?.amount).toBe(30 + Math.max(0, boss.level - kai.level) * 3 + 60);
  });
});

describe('Phase 3：正版 Ch.02《焦土與叛旗》與企劃文件齊全', () => {
  it('Ch.02 地圖為 22x16 焦土與叛旗，含白石蓮／賽拉斯增援與黑羽司 Boss', () => {
    const data = loadGameData('chapter02');
    setChapter(data, 'chapter02');
    expect(data.chapter.title).toContain('焦土與叛旗');
    expect(data.chapter.map.width).toBe(22);
    expect(data.chapter.map.height).toBe(16);
    expect(data.characters.has('ren')).toBe(true);
    expect(data.characters.has('silas')).toBe(true);
    expect(data.characters.has('tsukasa')).toBe(true);
    expect(data.chapter.events.some((e) => e.turn === 5 && (e.units ?? []).some((u) => u.characterId === 'tsukasa' && u.isBoss))).toBe(true); // B組：黑羽 Turn5 登場
    expect(data.dialogues.get('ch02_boss')?.lines.some((l) => l.speaker === 'tsukasa')).toBe(true);
  });

  it('Phase 3 三份新增企劃書皆存在且收錄於 docs/README.md', () => {
    const readme = readFileSync('docs/README.md', 'utf8');
    for (const f of ['docs/ROSTER_ID_MASTER.md', 'docs/CHARACTER_STATS_43.md', 'docs/LEVEL_DESIGN_CH02_14.md', 'docs/UI_STYLE_GUIDE.md']) {
      expect(existsSync(f), f).toBe(true);
      expect(readme).toContain(f);
    }
  });
});
