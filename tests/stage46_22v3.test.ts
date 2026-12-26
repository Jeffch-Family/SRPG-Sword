import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { actionAvailability, targetsForWeapon, equippedWeapon } from '../src/core/grid';
import { compareWeapons, forecastDockModel, forecastWeaponOptions } from '../src/core/advanced';
import { CRITICAL_DAMAGE_MULT, forecast, resolveCombat } from '../src/core/combat';
import { currentClassLabel, describeInventoryItem, quickCardSide, unitClassAndTitle, unitMov } from '../src/core/detail';
import { makeItem } from '../src/core/inventory';
import { cutInSkillName, isSkyStrikeMagic, STAFF_ELEMENT_FX } from '../src/render/skillFx';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
function setup() {
  const data = loadGameData();
  const state = createGame(data, 42);
  const by = (id: string) => state.units.find((u) => u.charId === id)!;
  const foe = () => state.units.find((u) => u.faction === 'enemy' && !u.isBoss)!;
  return { data, state, by, foe };
}
function giveWeapons(data: any, u: any, ids: string[]) {
  u.weapons = ids.map((id) => makeItem(data, id));
  u.inventory = [...u.weapons, ...u.items];
}

describe('#22-v3 詳細頁/速查/MV/職稱', () => {
  it('全角色詳細 MV=速查 MV=unit.mov 單一來源，速查左右避讓', () => {
    const { state, by } = setup();
    for (const u of state.units) expect(unitMov(u)).toBe(u.mov);
    expect(unitMov(by('barton'))).toBe(by('barton').mov);
    const main = read('src/main.ts');
    expect(read('src/core/detail.ts')).toContain('quickCardLevelLine(u.level, unitMov(u))'); // #22-v11 速查渲染模型同源
    expect(main).not.toContain('MV ${u.mov}');
    expect(main).not.toContain('MV 5');
    expect(quickCardSide(1, 16)).toBe('right');
    expect(quickCardSide(15, 16)).toBe('left');
    const css = read('index.html');
    expect(css).toContain('grid-template-columns:minmax(0,1.05fr) minmax(0,1fr)!important');
    expect(css).toContain('gap:10px!important');
    expect(css).toContain('#unit-card.uc-side-right');
    expect(css).toContain('top:29.5cqh');
    expect(css).toContain('width:44px;height:44px');
    expect(main).toContain("if (fpop.style.display !== 'none')");
  });

  it('職業階級與轉職亮格一致，稱號另行標示', () => {
    const { data, by } = setup();
    const rena = by('sister_mio'); const liseDef = data.characters.get('lise')!; const lise = { ...rena, charId: liseDef.id, classId: liseDef.classId, weaponTypes: liseDef.weaponTypes ?? [], level: liseDef.level, title: liseDef.title, promotionLine: liseDef.promotionLine, promotionRoute: liseDef.promotionRoute };
    expect(currentClassLabel(rena, data.classes.get(rena.classId)?.name)).toBe(rena.promotionLine![0]);
    expect(unitClassAndTitle(rena)).toContain('見習修女');
    expect(unitClassAndTitle(rena)).toContain('稱號「聖光祈禱者」'); // #22-v5 稱號與轉職名分離
    expect(unitClassAndTitle(lise)).toContain('炎紋魔導士'); // #25-A4職業名
    expect(unitClassAndTitle(lise)).toBe('炎紋魔導士'); // 職業=稱號去重
    const main = read('src/main.ts');
    expect((main + read('src/core/detail.ts')).match(/classLabelForUnit\(u|currentClassLabel\(u/g)?.length).toBeGreaterThanOrEqual(4); expect(main).toContain('prepClassLabel');
  });
});

describe('#22-v3 道具說明與治療限制', () => {
  it('傷藥/護身符專屬說明無武器零值欄位', () => {
    const { data } = setup();
    const vul = describeInventoryItem(data.weapons.get('vulnerary')!, 3);
    const charm = describeInventoryItem(data.weapons.get('guardian_charm')!, 1);
    expect(vul).toBe('傷藥（消耗品）：回復 HP 10｜耐久 3/3');
    expect(charm).toBe('護身符（飾品）：持有時受致命傷自動留 1 HP 並碎裂｜耐久 1/1');
    for (const text of [vul, charm]) {
      for (const forbidden of ['威力', '命中', '必殺', '重量', '射程', '需Wlv'])
        expect(text).not.toContain(forbidden);
    }
    expect(read('src/main.ts')).toContain('describeInventoryItem(wd, it.uses)');
  });

  it('滿血友軍不可治療，只有 hp<maxHp 可選且治療鈕同步', () => {
    const { data, state, by } = setup();
    const rena = by('sister_mio'); const kai = by('kai'); const nia = by('nia');
    rena.wlv = 8;
    giveWeapons(data, rena, ['heal_staff', 'physic_staff']);
    rena.x = 5; rena.y = 5; kai.x = 6; kai.y = 5; nia.x = 7; nia.y = 5;
    kai.hp = kai.maxHp; nia.hp = nia.maxHp;
    let avail = actionAvailability(data, state.units, rena);
    expect(avail.canHeal).toBe(false);
    expect(avail.healTargets).toEqual([]);
    for (const o of avail.healWeapons)
      expect(targetsForWeapon(data, state.units, rena, o.weapon)).toEqual([]);
    nia.hp = nia.maxHp - 1;
    avail = actionAvailability(data, state.units, rena);
    expect(avail.canHeal).toBe(true);
    expect(avail.healTargets.map((u) => u.uid)).toEqual([nia.uid]);
    expect(read('src/main.ts')).toContain("if (labels.includes('治療'))"); // #22-v6 無可治對象不渲染治療鈕（取代灰掉佔位）
  });
});

describe('#22-v3 魔法 Cut-in/天降/倍率', () => {
  it('落雷 Cut-in=雷霆轟鳴非炎紋爆裂，各元素標題與杖尖色正確', () => {
    const { data } = setup();
    expect(cutInSkillName('炎紋爆裂', data.weapons.get('thunder_bolt'))).toBe('雷霆轟鳴');
    expect(cutInSkillName('炎紋爆裂', data.weapons.get('thunder_bolt'))).not.toBe('炎紋爆裂');
    expect(cutInSkillName('炎紋爆裂', data.weapons.get('flash_light'))).toBe('聖光裁決');
    expect(cutInSkillName('炎紋爆裂', { type: 'dark', element: 'dark' })).toBe('虛空侵蝕');
    expect(cutInSkillName('炎紋爆裂', data.weapons.get('fire_tome'))).toBe('炎紋爆裂');
    expect(STAFF_ELEMENT_FX.thunder).toMatchObject({ color: 0xb78cff, coreColor: 0xffffff });
    expect(STAFF_ELEMENT_FX.light.coreColor).toBe(0xffffff);
    expect(STAFF_ELEMENT_FX.dark.color).toBe(0x8a5cff);
    expect(STAFF_ELEMENT_FX.wind.color).toBe(0x4fe8c0);
    expect(isSkyStrikeMagic('thunder', 2)).toBe(true);
    expect(isSkyStrikeMagic('light', 3)).toBe(true);
    expect(isSkyStrikeMagic('thunder', 1)).toBe(false);
    const battle = read('src/render/battleScene.ts');
    expect(battle).toContain('isSkyStrikeMagic(visual?.element, this.battleDist)');
    expect(battle).toContain('if (skyStrike) await wait(180)');
    expect(read('src/render/classFx.ts')).toContain('STAFF_ELEMENT_FX[visual.element]');
  });

  it('一般必殺×3常數=公式文案；炎紋爆裂技能×2與必殺不疊加', () => {
    const { data, by, foe } = setup();
    expect(CRITICAL_DAMAGE_MULT).toBe(3);
    const main = read('src/main.ts');
    expect(main).toContain('一般必殺傷害×${CRITICAL_DAMAGE_MULT}');
    expect(main).toContain('傷害技能（裂空×1.3/炎紋×2.7/破陣×2）與必殺取較大者、不疊加（上限×3）'); // #22-v5 禁×6
    const kai = by('kai'); const target = foe();
    kai.skillIds = []; target.skillIds = [];
    kai.x = 5; kai.y = 11; target.x = 6; target.y = 11;
    kai.stats.skl = 99; kai.stats.cha = 99; kai.stats.spd = 0;
    target.stats.lck = 0; target.stats.cha = 0; target.hp = 999; target.maxHp = 999;
    const base = forecast(data, data.chapter, kai, target).attacker.damage;
    const crit = resolveCombat(data, data.chapter, kai, target, { roll100: () => 0 } as any);
    expect(crit.events[0].crit).toBe(true);
    expect(crit.events[0].damage).toBe(base * CRITICAL_DAMAGE_MULT);

    const lise = kai; // 莉瑟為增援未登場，以蒼真掛炎紋爆裂+落雷驗技能倍率
    lise.skillIds = ['flame_burst']; lise.weaponTypes = [...lise.weaponTypes, 'thunder'];
    lise.wlv = 8; giveWeapons(data, lise, ['thunder_bolt']);
    lise.x = 4; lise.y = 11; target.x = 6; target.y = 11; target.hp = 999;
    lise.stats.skl = 50; lise.stats.cha = 0; target.stats.lck = 99; target.stats.cha = 0;
    const skillBase = forecast(data, data.chapter, lise, target).attacker.damage;
    const skill = resolveCombat(data, data.chapter, lise, target, { roll100: () => 0 } as any, { forceSkill: true });
    expect(skill.events[0].skillName).toBe('炎紋爆裂');
    expect(skill.events[0].crit).toBe(false);
    expect(skill.events[0].damage).toBe(Math.floor(skillBase * 2.7)); // B級炎紋x2.7
  });
});

describe('#22-v3 Forecast Dock', () => {
  it('1~4把武器膠囊模型、切換預測連動、差值列=compareWeapons', () => {
    const { data, by, foe } = setup();
    const kai = by('kai'); const target = foe();
    kai.wlv = 10; kai.x = 5; kai.y = 11; target.x = 6; target.y = 11;
    const ids = ['iron_sword', 'silver_sword', 'rusty_sword', 'first_sun_tachi'];
    for (let n = 1; n <= 4; n++) {
      giveWeapons(data, kai, ids.slice(0, n));
      const options = forecastWeaponOptions(data, kai, 1, target);
      const dock = forecastDockModel(options);
      expect(options.length).toBe(n);
      expect(dock.count).toBe(n);
      expect(dock.showCompare).toBe(n > 1);
    }
    giveWeapons(data, kai, ids);
    const before = forecast(data, data.chapter, kai, target);
    const baseline = equippedWeapon(data, kai)!;
    const options = forecastWeaponOptions(data, kai, 1, target);
    const silver = options.find((o) => o.weapon.id === 'silver_sword')!;
    kai.weapons = [silver.item, ...kai.weapons.filter((i) => i !== silver.item)];
    kai.inventory = [...kai.weapons, ...kai.items];
    const after = forecast(data, data.chapter, kai, target);
    expect(after.attacker.damage).not.toBe(before.attacker.damage);
    const rows = compareWeapons(data, kai, baseline, silver.weapon, target);
    expect(forecastDockModel(options, rows).compareRows)
      .toEqual(rows.filter((r) => r.label !== '特效'));
    expect(rows.slice(0, 5).map((r) => r.label)).toEqual(['攻擊', '射程', '命中', '必殺', '攻速']);
    const main = read('src/main.ts');
    const css = read('index.html');
    expect(main).toContain('id="fc-dock"');
    expect(main).toContain('切換武器');
    expect(main).not.toContain('fc-wlabel">武器切換');
    expect(main).toContain('fc-compare-strip');
    expect(main).toContain('>開戰</button>');
    expect(css).toContain('#fc-dock{');
    expect(css).toContain('min-height:40px');
  });

  it('巴頓貼身MISS回位以pendingMiss+smoothStep收尾', () => {
    const battle = read('src/render/battleScene.ts');
    expect(battle).toContain('private pendingMiss');
    expect(battle).toContain('if (this.pendingMiss) await this.pendingMiss');
    expect(battle).toContain('(target.homeX - tx) * smoothStep(t)');
    expect(battle).toContain('f.mounted ? smoothStep(t)');
  });
});
