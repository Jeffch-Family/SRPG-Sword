import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node，vitest 執行期可用
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { Rng } from '../src/core/rng';
import { forecast, resolveCombat, rollTrueHit, combatStatsForWeapon, getEffectiveSpeed } from '../src/core/combat';
import { derivedStats } from '../src/core/detail';
import { compareWeapons } from '../src/core/advanced';
import { equippedWeapon } from '../src/core/grid';
import type { Unit } from '../src/core/types';

function setup(seed = 42) {
  const data = loadGameData();
  const state = createGame(data, seed);
  const byUid = (uid: string): Unit => state.units.find((x) => x.uid === uid)!;
  return { data, state, byUid, chapter: data.chapter };
}
const place = (u: Unit, x: number, y: number) => { u.x = x; u.y = y; };

describe('#24-A 公式加總', () => {
  it('平地劍剋斧：命中/傷害/必殺全鏈手算一致', () => {
    const { data, byUid, chapter } = setup();
    const kai = byUid('kai'); const brigand = byUid('brigand_1');
    place(kai, 5, 11); place(brigand, 6, 11);
    const f = forecast(data, chapter, kai, brigand);
    // 命中=90+9*2+floor(7/2)+8+15 - (AS6*2+1+floor(1/2)+0)=134-13=121→100
    expect(f.attacker.hit).toBe(100);
    expect(f.attacker.damage).toBe(12); // 8+7+1-4-0
    expect(f.attacker.crit).toBe(7); // 0+4+4-(1+0)
    // 反擊斧被劍剋（鐵斧命75威9、Cha/2）：75+8+0+0-15-(10*2+7+4)=37
    expect(f.defender?.hit).toBe(37);
    expect(f.defender?.damage).toBe(11); // 9+9-1-6
  });
  it('森林地形迴避+20防+1只扣物理，魔法不吃森林物防', () => {
    const { data, byUid, chapter } = setup();
    const kai = byUid('kai'); const brigand = byUid('brigand_1');
    place(kai, 1, 5); place(brigand, 2, 5); // 森林
    const f = forecast(data, chapter, kai, brigand);
    expect(f.attacker.damage).toBe(11); // 平地12-地形防1
    expect(f.attacker.hit).toBe(97); // 115+15-33=97（只扣一次）
    // 魔法：敵魔導兵打森林中的蒼真，地形 defBonus 僅加物防、不扣魔傷
    const mage = byUid('enemy_mage');
    place(mage, 1, 5); place(kai, 2, 5);
    const mf = forecast(data, chapter, mage, kai);
    // 炎之書: mag8+5 - res3 - 地形魔防0 = 10
    expect(mf.attacker.damage).toBe(10);
    const d = derivedStats(data, kai); // 詳細頁物防含地形防、魔防讀 resBonus(0)
    expect(d.magDef).toBe(kai.stats.res);
    expect(d.physDef).toBe(kai.stats.def + 1);
  });
  it('迴避以攻速計：炎之書 wt4/con4 不倒扣，重武負重才降迴避', () => {
    const { data, byUid } = setup();
    const mage = byUid('enemy_mage');
    const w = equippedWeapon(data, mage)!;
    expect(getEffectiveSpeed(mage, w)).toBe(7); // spd7-(4-4)
    const s = combatStatsForWeapon(mage, w);
    expect(s.avoid).toBe(7 * 2 + mage.stats.lck + Math.floor((mage.stats.cha ?? 0) / 2));
    const heavy = data.weapons.get('thunder_bolt')!; // wt7 > con4 → -3 AS
    expect(getEffectiveSpeed(mage, heavy)).toBe(4);
    expect(combatStatsForWeapon(mage, heavy).avoid).toBe(4 * 2 + mage.stats.lck + Math.floor((mage.stats.cha ?? 0) / 2));
  });
  it('追擊門檻 AS差>=4，差3不追', () => {
    const { data, byUid, chapter } = setup();
    const kai = byUid('kai'); const archer = byUid('enemy_archer_1');
    place(kai, 5, 11); place(archer, 7, 11);
    archer.stats.spd = 10; // AS=10-(4-5→0)=10，差0
    expect(forecast(data, chapter, kai, archer).attacker.strikes).toBe(1);
    archer.stats.spd = 7; // AS7 差3
    expect(forecast(data, chapter, kai, archer).attacker.strikes).toBe(1);
    archer.stats.spd = 6; // AS6 差4
    expect(forecast(data, chapter, kai, archer).attacker.strikes).toBe(2);
  });
  it('切武器命中差含相剋：劍→槍打斧兵差含-30相剋擺盪', () => {
    const { data, byUid } = setup();
    const kai = byUid('kai'); const brigand = byUid('brigand_1');
    const sword = data.weapons.get('iron_sword')!;
    const lance = data.weapons.get('iron_lance')!;
    const rows = compareWeapons(data, kai, sword, lance, brigand);
    const hitRow = rows.find((r) => r.label === '命中')!;
    // 基礎命中差 80-90=-10，相剋 劍+15→槍-15 再 -30，總 -40
    expect(hitRow.diff).toBe(-40);
  });
});

describe('#24-A 預覽=HUD=結算單一來源', () => {
  it('main HUD 直接吃 forecast 值、結算走 calcSide 同函式（源碼派發驗證）', () => {
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main).toContain('battleHud(attacker, defender, [fc.attacker.hit, fc.defender?.hit ?? 0]');
    expect(main).toContain('2RN');
    const combat = readFileSync('src/core/combat.ts', 'utf8');
    expect(combat).toContain('const calc = calcSide(data, chapter, actor, target, weapon, targetWeapon)');
    expect(combat).toContain('rollTrueHit(rng, calc.hit)');
  });
  it('結算傷害與預覽一致（100%命中、無技能無必殺隔離）', () => {
    const { data, byUid, chapter } = setup();
    const kai = byUid('kai'); const brigand = byUid('brigand_1');
    kai.skillIds = []; brigand.skillIds = []; kai.stats.cha = 0; brigand.stats.lck = 10;
    place(kai, 5, 11); place(brigand, 6, 11);
    brigand.hp = 99; brigand.maxHp = 99; kai.hp = 99; kai.maxHp = 99;
    const f = forecast(data, chapter, kai, brigand);
    const res = resolveCombat(data, chapter, kai, brigand, new Rng(9));
    const first = res.events.find((e) => e.actorUid === 'kai')!;
    expect(first.hit).toBe(true);
    expect(first.damage).toBe(f.attacker.damage);
  });
});

describe('#24-A 2RN True Hit 模擬', () => {
  it('10000次：80→約92.2%、90→約98.1%、100→100%、0→0%', () => {
    for (const [rate, lo, hi] of [[80, 90.5, 94], [90, 97, 99.2], [100, 100, 100], [0, 0, 0]] as const) {
      const rng = new Rng(20261225);
      let hits = 0;
      for (let i = 0; i < 10000; i++) if (rollTrueHit(rng, rate)) hits++;
      const pct = hits / 100;
      console.log(`2RN rate=${rate} hits=${hits}/10000 (${pct.toFixed(2)}%)`);
      expect(pct).toBeGreaterThanOrEqual(lo);
      expect(pct).toBeLessThanOrEqual(hi);
    }
  });
  it('Ch1全員初始值無極端值（命中/迴避/攻速合理區間）', () => {
    const { data, state } = setup();
    for (const u of state.units) {
      const w = equippedWeapon(data, u);
      const s = combatStatsForWeapon(u, w);
      expect(u.maxHp).toBeGreaterThanOrEqual(15);
      expect(u.maxHp).toBeLessThanOrEqual(40);
      if (w && w.type !== 'staff') {
        expect(s.hit).toBeGreaterThanOrEqual(50);
        expect(s.hit).toBeLessThanOrEqual(140);
      }
      expect(s.avoid).toBeGreaterThanOrEqual(0);
      expect(s.avoid).toBeLessThanOrEqual(45);
      expect(s.atkSpeed).toBeGreaterThanOrEqual(0);
    }
  });
});
