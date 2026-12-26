import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame, applyReinforcements, makeUnit } from '../src/core/state';
import { findBestApproachTile, smartClickDecision, restoreSmartApproach, legalWeaponOptions } from '../src/core/grid';
import { CRITICAL_DAMAGE_MULT, forecast, resolveCombat, strikeDamageMultiplier } from '../src/core/combat';
import { currentClassLabel, describeWeaponDef, resolvePromotionLine } from '../src/core/detail';
import { makeItem } from '../src/core/inventory';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
function setup() {
  const data = loadGameData();
  const state = createGame(data, 42);
  const by = (id: string) => state.units.find((u) => u.charId === id)!;
  const foe = () => state.units.find((u) => u.faction === 'enemy' && !u.isBoss)!;
  return { data, state, by, foe };
}
function giveWeapons(data: any, u: any, ids: string[], equipped = 0) {
  u.weapons = ids.map((id) => makeItem(data, id));
  u.inventory = [...u.weapons, ...u.items];
  u.equippedWeaponIndex = equipped;
}

describe('#22-v5 莉瑟援軍對話', () => {
  it('第3回合援軍產生非空對話佇列且不被跳過', () => {
    const { data, state } = setup();
    state.turn = 3;
    const reinf = applyReinforcements(state);
    expect(reinf.units.map((u) => u.charId)).toContain('lise');
    expect(reinf.dialogueId).toBe('ch01_reinforce');
    const lines = data.dialogues.get(reinf.dialogueId!)!.lines;
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.map((l) => l.speaker)).toEqual(['kai', 'lise']);
    const main = read('src/main.ts');
    // 根因修復：清殘層設 opacity:0 後，對話開啟必須恢復 opacity（只恢復 display 會隱形）
    expect(main).toContain("el.style.visibility = 'visible'; el.style.pointerEvents = 'auto'; el.style.zIndex = '40'"); // #22-v7 visibility根因修復
    expect(main).toContain('await playDialogueById(reinf.dialogueId)');
  });
});

describe('#22-v5 一鍵智慧移位', () => {
  it('劍射程1走到距離1、弓射程2走到距離2', () => {
    const { data, state, by, foe } = setup();
    const kai = by('kai'); const enemy = foe();
    kai.x = 2; kai.y = 6; enemy.x = 6; enemy.y = 6; // #22-v10 河道貫通，經木橋接近
    giveWeapons(data, enemy, ['iron_lance']);
    const sword = findBestApproachTile(data, data.chapter, state.units, kai, enemy, 'attack')!;
    expect(sword.distance).toBe(1);
    expect(sword.tile.x).toBe(5);
    const nia = by('nia'); nia.x = 2; nia.y = 6;
    const bow = findBestApproachTile(data, data.chapter, state.units, nia, enemy, 'attack')!;
    expect(bow.distance).toBe(2);
    expect(bow.tile.x).toBe(4);
  });

  it('1~2射程對射程1敵優先停距離2避反擊', () => {
    const { data, state, by, foe } = setup();
    const barton = by('barton'); const enemy = foe();
    barton.x = 2; barton.y = 11; enemy.x = 5; enemy.y = 11;
    giveWeapons(data, barton, ['javelin']);
    giveWeapons(data, enemy, ['iron_lance']);
    const plan = findBestApproachTile(data, data.chapter, state.units, barton, enemy, 'attack')!;
    expect(plan.distance).toBe(2);
    expect(plan.canCounter).toBe(false);
  });

  it('補師主杖點敵自動切光魔法接近；主光點傷友自動切杖（遠癒原地）', () => {
    const { data, state, by, foe } = setup();
    const rena = by('sister_mio'); const enemy = foe(); const kai = by('kai');
    rena.wlv = 8; rena.x = 2; rena.y = 11; enemy.x = 5; enemy.y = 11;
    giveWeapons(data, enemy, ['iron_lance']);
    giveWeapons(data, rena, ['heal_staff', 'flash_light'], 0);
    const atk = findBestApproachTile(data, data.chapter, state.units, rena, enemy, 'attack')!;
    expect(atk.weapon.id).toBe('flash_light');
    expect(atk.distance).toBe(2);
    kai.x = 6; kai.y = 11; kai.hp = kai.maxHp - 5;
    giveWeapons(data, rena, ['flash_light', 'heal_staff', 'physic_staff'], 0);
    const heal = findBestApproachTile(data, data.chapter, state.units, rena, kai, 'heal')!;
    expect(heal.weapon.id).toBe('physic_staff');
    expect(heal.tile.x).toBe(2); // 原地遠癒，不走位
    expect(heal.tile.cost).toBe(0);
  });

  it('滿血友切選、傷友治療、返回還原座標與裝備', () => {
    const { data, by } = setup();
    const rena = by('sister_mio'); const kai = by('kai');
    rena.wlv = 8;
    giveWeapons(data, rena, ['heal_staff', 'flash_light'], 0);
    const hasStaff = legalWeaponOptions(data, rena, 'heal').length > 0;
    kai.hp = kai.maxHp; kai.acted = false;
    expect(smartClickDecision(rena, kai, hasStaff)).toBe('switch');
    kai.hp = kai.maxHp - 3;
    expect(smartClickDecision(rena, kai, hasStaff)).toBe('heal');
    const origin = { x: rena.x, y: rena.y };
    rena.x = 9; rena.y = 9; rena.equippedWeaponIndex = 1;
    restoreSmartApproach(rena, origin, 0);
    expect([rena.x, rena.y, rena.equippedWeaponIndex]).toEqual([origin.x, origin.y, 0]);
    const main = read('src/main.ts');
    expect(main).toContain('showHealConfirm(clicked)');
    expect(main).toContain('確認治療');
    expect(main).toContain('cancelSmartApproach()');
  });
});

describe('#22-v5 落雷必殺上限', () => {
  it('炎紋×2與必殺×3不相乘：落雷必殺軟上限為基礎×3.5、絕不×6', () => {
    expect(strikeDamageMultiplier(2, true)).toBe(3.5);
    expect(strikeDamageMultiplier(2, false)).toBe(2);
    expect(strikeDamageMultiplier(undefined, true)).toBe(CRITICAL_DAMAGE_MULT);
    const { data, foe } = setup();
    const lise = makeUnit(data, 'lise', { characterId: 'lise', x: 4, y: 11 });
    const target = foe(); target.x = 6; target.y = 11; target.hp = 999; target.maxHp = 999;
    target.stats.lck = 0; target.stats.cha = 0; target.skillIds = [];
    lise.wlv = 8; lise.stats.skl = 99; lise.stats.cha = 99; lise.stats.spd = 0;
    giveWeapons(data, lise, ['thunder_bolt']);
    const base = forecast(data, data.chapter, lise, target).attacker.damage;
    expect(base).toBeGreaterThan(0);
    const r = resolveCombat(data, data.chapter, lise, target, { roll100: () => 0 } as any, { forceSkill: true });
    expect(r.events[0].skillName).toBe('炎紋爆裂');
    expect(r.events[0].crit).toBe(true);
    expect(r.events[0].damage).toBe(Math.floor(base * 3.5));
    expect(r.events[0].damage).not.toBe(base * 6);
    expect(data.weapons.get('thunder_bolt')!.effectiveAgainst ?? []).toHaveLength(0); // 落雷無特效，126非魔物×2
    expect(read('src/main.ts')).toContain('同發軟上限×3.5');
  });
});

describe('#22-v5 槍兵/編成/蕾娜/商店', () => {
  it('帝國槍兵顯示非見習戰士、第一章編成5/5（#23-A 澪加入）', () => {
    const { data, state } = setup();
    const soldier = state.units.find((u) => u.charId === 'soldier')!;
    expect(currentClassLabel(soldier, data.classes.get(soldier.classId)?.name, data.classes.get(soldier.classId))).toBe('帝國槍兵');
    expect(resolvePromotionLine(soldier, data.classes.get(soldier.classId))[0]).toBe('帝國槍兵');
    expect(data.chapter.maxDeploy).toBe(5);
    expect(data.chapter.deploySlots).toHaveLength(5);
  });

  it('蕾娜稱號聖光祈禱者、杖膠囊治療/迴避', () => {
    const { data, by } = setup();
    const rena = by('sister_mio');
    expect(rena.title).toBe('聖光祈禱者');
    expect(rena.title).not.toBe('巡禮修女');
    const main = read('src/main.ts');
    expect(main).toContain("'治療 / 迴避'");
    expect(main).toContain('`+${healAmount(data, u)} / ${d.avoid}`');
    expect(main).toContain('（現階）');
    expect(main).not.toContain('ud-terrain');
  });

  it('商店每把武器重與Wlv各出現一次', () => {
    const { data } = setup();
    const shop = data.shops.get('chapter01')!;
    for (const id of [...shop.armory, ...shop.itemShop]) {
      const def = data.weapons.get(id)!;
      if (def.type === 'item') continue;
      const desc = describeWeaponDef(def, def.uses);
      expect(desc.match(/重/g)).toHaveLength(1);
      expect(desc.match(/Wlv/g)).toHaveLength(1);
    }
    expect(read('src/main.ts')).not.toContain('重 ${def.weight}　Wlv ${def.reqWlv ?? 1}');
  });

  it('速查安全區與橫幅原地淡入出 CSS', () => {
    const css = read('index.html');
    // #22-v6 取代：速查卡與小地圖共用右上安全側欄（top48/right8/width176）
    expect(css).toContain('#unit-card,#unit-card.uc-side-left,#unit-card.uc-side-right{top:48px!important;right:8px!important;left:auto!important;');
    expect(css).toContain('width:176px!important;max-height:205px!important');
    expect(css).toContain('@keyframes pb-fade');
    expect(css).toContain('animation:pb-fade .85s ease both!important'); // #25-A2 both+移除opacity !important
    expect(css).toContain('.party-main{');
    expect(css).toContain('img.ci-img-lise');
  });
});
