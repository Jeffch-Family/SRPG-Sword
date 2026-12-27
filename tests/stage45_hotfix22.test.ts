import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame, makeUnit } from '../src/core/state';
import { equippedWeapon } from '../src/core/grid';
import { canEquip } from '../src/core/inventory';
import { derivedStats } from '../src/core/detail';
import { compareWeapons } from '../src/core/advanced';
import { combatStatsForWeapon } from '../src/core/combat';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('#22-Hotfix DEBUG面板', () => {
  it('2欄網格定位避左欄/武器條，發放置頂第一排左、1HP同排右', () => {
    const html = read('index.html');
    expect(html).toContain('#debug{left:170px;bottom:44px');
    expect(html).toContain('grid-template-columns:1fr 1fr');
    expect(html).toContain('max-height:calc(100vh - 70px);overflow-y:auto');
    const grant = html.indexOf('id="dbg-grant22"');
    const onehp = html.indexOf('id="dbg-onehp"');
    const bgm = html.indexOf('id="dbg-bgm-map-enemy"');
    expect(grant).toBeGreaterThan(-1);
    expect(grant).toBeLessThan(onehp);
    expect(onehp).toBeLessThan(bgm);
    expect(html).toContain('設選中角為 1HP');
    expect(read('src/main.ts')).toContain("$('dbg-onehp').onclick");
    expect(read('src/main.ts')).toContain("b.style.display === 'grid'");
  });
});

describe('#22-Hotfix 敵兵零空手', () => {
  it('全章節敵方（含增援）皆有合法可裝備武器且 wlv>=reqWlv', () => {
    for (const chapterId of ['chapter01', 'chapter02']) {
      const data = loadGameData(chapterId);
      const state = createGame(data, 42);
      const deploys = [...data.chapter.enemies,
        ...data.chapter.events.flatMap((e) => (e.units ?? []).filter((u) => u.faction === 'enemy'))];
      const units = [...state.units.filter((u) => u.faction === 'enemy'),
        ...deploys.map((d, i) => makeUnit(data, `sweep_${chapterId}_${i}`, d, 'enemy'))];
      expect(units.length).toBeGreaterThan(0);
      for (const u of units) {
        const w = equippedWeapon(data, u);
        expect(w, `${chapterId} ${u.charId}@${u.x},${u.y} 無裝備武器`).not.toBeNull();
        expect(canEquip(data, u, w!.id).ok).toBe(true);
        expect(u.wlv).toBeGreaterThanOrEqual(w!.reqWlv ?? 1);
      }
      // 右下山賊手斧 req4、模板wlv3 的原始案例
      const brigand = units.find((u) => u.charId === 'brigand' && u.weapons.some((i) => i.itemId === 'hand_axe'));
      if (brigand) expect(brigand.wlv).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('#22-Hotfix 命中單一公式', () => {
  it('蒼真鐵劍命中115（90+9*2+floor(7/2)+floor(Cha8/2)，與迴避/必殺對稱）', () => {
    const data = loadGameData();
    const kai = createGame(data, 42).units.find((u) => u.charId === 'kai')!;
    expect(equippedWeapon(data, kai)?.id).toBe('iron_sword');
    expect(derivedStats(data, kai).hit).toBe(115);
  });
  it('任意我方：速查/詳細(derivedStats)===試算卡命中===combatStatsForWeapon', () => {
    const data = loadGameData();
    const state = createGame(data, 42);
    for (const u of state.units.filter((x) => x.faction === 'player')) {
      const w = equippedWeapon(data, u);
      const d = derivedStats(data, u);
      const s = combatStatsForWeapon(u, w);
      expect(d.hit).toBe(s.hit);
      expect(d.crit).toBe(s.crit);
      expect(d.atkSpeed).toBe(s.atkSpeed);
      if (w && w.type !== 'staff') {
        const rows = compareWeapons(data, u, w, w);
        expect(Number(rows.find((r) => r.label === '命中')!.cur)).toBe(d.hit);
        expect(Number(rows.find((r) => r.label === '攻擊')!.cur)).toBe(w.magic ? d.magAtk : d.physAtk);
        expect(Number(rows.find((r) => r.label === '必殺')!.cur)).toBe(d.crit);
        expect(Number(rows.find((r) => r.label === '攻速')!.cur)).toBe(d.atkSpeed);
      }
    }
    // 三處共用同一純函式（防各寫一份回歸）
    expect(read('src/core/detail.ts')).toContain('combatStatsForWeapon(unit, w, terr)');
    expect(read('src/core/advanced.ts')).toContain('combatStatsForWeapon(unit, cur)');
    expect((read('src/main.ts') + read('src/core/detail.ts')).match(/derivedStats\(data, u\)/g)?.length).toBeGreaterThanOrEqual(2);
  });
});

describe('#22-Hotfix 原住民轉職條與巴頓開局', () => {
  it('蕾娜/巴頓/莉瑟專屬5階無學生，蒼真/楓異界學生起步', () => {
    const data = loadGameData();
    const line = (id: string) => data.characters.get(id)!.promotionLine!;
    expect(line('sister_mio')).toEqual(['見習修女', '巡禮修女', '祭司', '主教', '聖光修女長']);
    expect(line('barton')).toEqual(['見習騎士', '輕騎兵', '退役騎士', '聖騎士', '曉之鐵騎統領']);
    expect(line('lise')).toEqual(['見習法師', '魔導士', '炎紋賢者', '魔導將', '大賢者']);
    for (const id of ['sister_mio', 'barton', 'lise'])
      expect(line(id).join()).not.toContain('學生');
    expect(line('kai')[0]).toBe('異界學生');
    expect(line('nia')[0]).toBe('異界學生');
    const state = createGame(data, 42);
    const barton = state.units.find((u) => u.charId === 'barton')!;
    expect(barton.weaponTypes).toEqual(['lance', 'sword']); // 雙修保留
    expect(barton.weapons.map((i) => i.itemId)).toEqual(['iron_lance', 'javelin']); // 開局不塞鐵劍
    expect(read('src/main.ts')).toContain('currentClassLabel');
  });
});
