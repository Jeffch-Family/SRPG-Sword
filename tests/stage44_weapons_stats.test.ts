import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { forecast, resolveCombat, magicTriangleBonus, triangleBonus, isEffectiveAgainst } from '../src/core/combat';
import { addToBag, canEquip, ensureBag, makeItem, MAX_ITEMS, MAX_WEAPONS } from '../src/core/inventory';
import { compareWeapons, forecastWeaponOptions } from '../src/core/advanced';
import { equippedWeapon, targetsInRange } from '../src/core/grid';
import { gainExp } from '../src/core/growth';
import { resolveHealTier, resolveMagicVisual, LIGHT_FX } from '../src/render/skillFx';
import { deathQuoteFor } from '../src/core/deathQuotes';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
function setup() {
  const data = loadGameData();
  const state = createGame(data, 42);
  const by = (id: string) => state.units.find((u) => u.charId === id)!;
  const foe = () => state.units.find((u) => u.faction === 'enemy' && !u.isBoss)!;
  return { data, state, by, foe };
}
const hitRng = { roll100: () => 0 } as never; // 必中、不必殺(crit率<100時第二擲0會必殺，見各測調整)

describe('#22 故事/美術聖經與人名對齊', () => {
  it('docs存在且含43人/三幕/厚塗禁賽璐璐', () => {
    const story = read('docs/STORY_BIBLE.md');
    for (const s of ['異界流放戰記', '曉之王國', '43', '神城 蒼真', '月見里 澪', '佐倉', '法爾塞利亞', 'Lv.5']) expect(story).toContain(s); // 劇本封版新 canon
    const art = read('docs/ART_STYLE_GUIDE.md');
    for (const s of ['日系經典重度戰記 2D 動畫厚塗', 'STYLE_LOCK', 'Master Prompt', 'Negative Prompt', '佐倉 栞']) expect(art).toContain(s); // #24-F 對齊 STYLE_LOCK，舊油畫風已廢
  });
  it('ID不改、顯示名蒼真/楓、遺言對齊', () => {
    const { by } = setup();
    expect(by('kai').name).toBe('蒼真'); expect(by('kai').fullName).toBe('神城 蒼真');
    expect(by('nia').name).toBe('楓'); expect(by('nia').fullName).toBe('早乙女 楓');
    expect(deathQuoteFor('kai')?.name).toBe('蒼真');
    expect(deathQuoteFor('nia')?.name).toBe('楓');
    expect(deathQuoteFor('barton')?.lines[0]).toContain('蒼真');
    expect(read('data/characters.json')).not.toContain('"name": "凱"');
    expect(read('data/deathQuotes.json')).not.toContain('妮雅');
  });
  it('開局微調：巴頓第2格飛投槍、蒼真道具欄護身符', () => {
    const { by } = setup();
    expect(by('barton').weapons[1].itemId).toBe('javelin');
    expect(by('kai').items.some((i) => i.itemId === 'guardian_charm')).toBe(true);
  });
});

describe('#22 背包4+4與Wlv/專屬/W.P.', () => {
  it('武器4道具4獨立分欄與上限不互搶', () => {
    const { data, by } = setup();
    const kai = by('kai');
    expect(MAX_WEAPONS).toBe(4); expect(MAX_ITEMS).toBe(4);
    while (kai.weapons.length < 4) expect(addToBag(data, kai, makeItem(data, 'iron_sword'))).toBe(true);
    expect(addToBag(data, kai, makeItem(data, 'iron_sword'))).toBe(false); // 武器滿
    expect(addToBag(data, kai, makeItem(data, 'vulnerary'))).toBe(true); // 道具欄還有位
    while (kai.items.length < 4) expect(addToBag(data, kai, makeItem(data, 'vulnerary'))).toBe(true);
    expect(addToBag(data, kai, makeItem(data, 'guardian_charm'))).toBe(false);
    expect(kai.inventory.length).toBe(8);
    const bag = ensureBag(data, kai);
    expect(bag.weapons.every((i) => data.weapons.get(i.itemId)?.type !== 'item')).toBe(true);
    expect(bag.items.every((i) => data.weapons.get(i.itemId)?.type === 'item')).toBe(true);
  });
  it('Wlv門檻阻擋與☆專屬鎖定原因', () => {
    const { data, by } = setup();
    const kai = by('kai'); const barton = by('barton');
    kai.wlv = 3;
    expect(canEquip(data, kai, 'starsteel_katana')).toEqual({ ok: false, reason: '需Wlv 4' });
    kai.wlv = 8;
    expect(canEquip(data, kai, 'first_sun_tachi').ok).toBe(true);
    expect(canEquip(data, barton, 'first_sun_tachi')).toEqual({ ok: false, reason: '專屬' });
    expect(canEquip(data, kai, 'iron_lance').reason).toBe('武器種不符');
    expect(canEquip(data, by('sister_mio'), 'flash_light').ok).toBe(true); // 蕾娜staff+light多修
    expect(by('barton').weaponTypes).toEqual(['lance', 'sword']);
    expect(data.characters.get('lise')?.weaponTypes).toEqual(['fire', 'thunder', 'wind']); // 莉瑟增援登場
  });
  it('Wlv升級成長檢定', () => {
    const { by } = setup();
    const kai = by('kai'); kai.wlvGrowth = 100; const before = kai.wlv;
    const ups = gainExp(kai, 100, { roll100: () => 99 } as never);
    expect(ups[0].wlvGain).toBe(1); expect(kai.wlv).toBe(before + 1);
  });
  it('W.P.擊殺遞增', () => {
    const { data, by, foe } = setup();
    const kai = by('kai'); const target = foe();
    kai.x = 5; kai.y = 5; target.x = 6; target.y = 5; target.hp = 1; target.alive = true;
    target.items = []; target.inventory = target.weapons;
    const wp = kai.winPoints;
    const r = resolveCombat(data, data.chapter, kai, target, hitRng);
    expect(r.defenderDied).toBe(true);
    expect(kai.winPoints).toBe(wp + 1);
  });
  it('切武器紅綠箭頭試算含Spd扣重', () => {
    const { data, by } = setup();
    const kai = by('kai');
    const rows = compareWeapons(data, kai, data.weapons.get('iron_sword')!, data.weapons.get('silver_sword')!);
    const atk = rows.find((r) => r.label === '攻擊')!;
    const spd = rows.find((r) => r.label === '攻速')!;
    expect(atk.arrow).toBe('▲'); expect(atk.diff).toBeGreaterThan(0);
    expect(spd.arrow).toBe('▼'); expect(spd.diff).toBeLessThan(0); // 銀劍重9扣攻速
    const opts = forecastWeaponOptions(data, kai, 1);
    expect(opts[0].compare?.length).toBeGreaterThanOrEqual(5);
  });
});

describe('#22 五元素三剋/特效/monster', () => {
  const w = (data: ReturnType<typeof loadGameData>, id: string) => data.weapons.get(id)!;
  it('光>暗>理>光 命中±15傷害±2', () => {
    const { data } = setup();
    expect(magicTriangleBonus(w(data, 'flash_light'), w(data, 'evil_eye_ray'))).toEqual({ hit: 15, dmg: 2 });
    expect(magicTriangleBonus(w(data, 'evil_eye_ray'), w(data, 'fire_tome'))).toEqual({ hit: 15, dmg: 2 });
    expect(magicTriangleBonus(w(data, 'fire_tome'), w(data, 'flash_light'))).toEqual({ hit: 15, dmg: 2 });
    expect(magicTriangleBonus(w(data, 'flash_light'), w(data, 'fire_tome'))).toEqual({ hit: -15, dmg: -2 });
    expect(magicTriangleBonus(w(data, 'thunder_bolt'), w(data, 'flash_light'))).toEqual({ hit: 15, dmg: 2 });
  });
  it('monster不受物理三剋、吐息/射線暗魔攻', () => {
    const { data } = setup();
    expect(triangleBonus('monster', 'sword')).toEqual({ hit: 0, dmg: 0 });
    expect(triangleBonus('sword', 'monster')).toEqual({ hit: 0, dmg: 0 });
    expect(w(data, 'dark_flame_breath')).toMatchObject({ type: 'monster', damageType: 'magic', element: 'dark' });
    expect(w(data, 'evil_eye_ray')).toMatchObject({ type: 'monster', damageType: 'magic', element: 'dark' });
    expect(w(data, 'wolf_claw').damageType).toBe('physical');
    expect(w(data, 'bone_scimitar').type).toBe('sword');
  });
  it('光對undead/demon威力x2、弓對flying特效（預測）', () => {
    const { data, by, foe } = setup();
    const rena = by('sister_mio'); const target = foe();
    rena.weapons = [makeItem(data, 'flash_light')]; rena.inventory = [...rena.weapons, ...rena.items];
    rena.x = 5; rena.y = 5; target.x = 6; target.y = 5;
    target.traits = ['undead', 'demon'];
    expect(isEffectiveAgainst(data, w(data, 'flash_light'), target)).toBe(true);
    const fc = forecast(data, data.chapter, rena, target);
    expect(fc.attacker.mods?.effective).toBe(true);
    // 威力6x2=12，魔力9+12-魔防 = 傷害（地形plain假設下至少大於無特效）
    target.traits = [];
    const fc2 = forecast(data, data.chapter, rena, target);
    expect(fc.attacker.damage).toBe(fc2.attacker.damage + 6);
    const nia = by('nia'); target.traits = ['flying'];
    expect(isEffectiveAgainst(data, equippedWeapon(data, nia)!, target)).toBe(true);
    expect(w(data, 'long_bow').effectiveAgainst).toContain('flying');
  });
  it('光魔法演出resolve與規格', () => {
    expect(resolveMagicVisual({ weaponType: 'light', weaponName: '閃光' })).toMatchObject({ element: 'light', tier: 'basic' });
    expect(resolveMagicVisual({ weaponType: 'light', weaponName: '聖輝' })).toMatchObject({ element: 'light', tier: 'advanced' });
    expect(LIGHT_FX.spears).toBe(3);
    expect(read('src/render/classFx.ts')).toContain('審判光矛');
  });
});

describe('#22 護身符/遠癒/長弓/新武器', () => {
  it('護身符致命傷留1HP、消耗、跳過陣亡', () => {
    const { data, by, foe } = setup();
    const kai = by('kai'); const target = foe();
    // 讓敵人打蒼真致命傷：蒼真hp2且持有護身符
    kai.hp = 2; kai.x = 6; kai.y = 5;
    const atk = target; atk.x = 5; atk.y = 5; atk.stats.str = 30;
    atk.weapons = [makeItem(data, 'iron_lance')]; atk.inventory = atk.weapons; atk.weaponTypes = ['lance']; atk.wlv = 8;
    const charmsBefore = kai.items.filter((i) => i.itemId === 'guardian_charm').length;
    const r = resolveCombat(data, data.chapter, atk, kai, hitRng);
    expect(kai.alive).toBe(true); expect(kai.hp).toBe(1);
    expect(r.defenderDied).toBe(false);
    expect(r.events.some((e) => e.charmTriggered && e.guardSkillName === '護身符發動！')).toBe(true);
    expect(kai.items.filter((i) => i.itemId === 'guardian_charm').length).toBe(charmsBefore - 1);
  });
  it('遠癒之杖1~5、距>=2觸發ranged；長弓2~3支援距離3', () => {
    const { data, by, state } = setup();
    expect(data.weapons.get('physic_staff')?.range).toEqual([1, 5]);
    expect(resolveHealTier({ distance: 3, weaponId: 'physic_staff', weaponName: '遠癒之杖' })).toBe('ranged');
    expect(resolveHealTier({ distance: 1, weaponName: '回復杖' })).toBe('standard');
    const rena = by('sister_mio'); const kai = by('kai');
    rena.weapons = [makeItem(data, 'physic_staff')]; rena.inventory = [...rena.weapons, ...rena.items];
    rena.x = 2; rena.y = 5; kai.x = 6; kai.y = 5; kai.hp = kai.maxHp - 5;
    expect(targetsInRange(data, state.units, rena).some((u) => u.uid === kai.uid)).toBe(true);
    const nia = by('nia');
    nia.weapons = [makeItem(data, 'long_bow')]; nia.inventory = [...nia.weapons, ...nia.items]; nia.wlv = 8;
    const foeU = state.units.find((u) => u.faction === 'enemy')!;
    nia.x = 2; nia.y = 8; foeU.x = 5; foeU.y = 8;
    expect(data.weapons.get('long_bow')?.range).toEqual([2, 3]);
    expect(targetsInRange(data, state.units, nia).some((u) => u.uid === foeU.uid)).toBe(true);
  });
  it('招牌武器齊全與reqWlv', () => {
    const { data } = setup();
    const req: Record<string, number> = {
      rusty_sword: 1, starsteel_katana: 4, javelin: 4, hand_axe: 4,
      silver_sword: 8, silver_lance: 8, silver_bow: 8, long_bow: 5,
      thunder_bolt: 6, flash_light: 1, holy_radiance: 5, physic_staff: 5,
    };
    for (const [id, r] of Object.entries(req)) expect(data.weapons.get(id)?.reqWlv, id).toBe(r);
    expect(data.weapons.get('first_sun_tachi')).toMatchObject({ exclusiveCharId: 'kai' });
    expect(data.weapons.get('starsteel_katana')?.crit).toBe(20);
    for (const id of ['wolf_claw', 'evil_eye_ray', 'bone_scimitar', 'dark_flame_breath'])
      expect(data.weapons.has(id), id).toBe(true);
    expect(data.items.get('guardian_charm')?.passive).toBe('guardian_charm');
  });
  it('UI接線：四象限/試算/特效徽章/DEBUG發放/微瑕', () => {
    const main = read('src/main.ts'); const html = read('index.html');
    for (const s of ['ud-quad', 'ud-promo-row', '武器欄（${equipModel.weapons.filter((s) => s.item).length}/4）', '道具／飾品欄（${equipModel.items.filter((s) => s.item).length}/4）', 'fc-effective-badge', 'fc-compare', '發放#22測試裝備', 'anyDeath'])
      expect(main + html).toContain(s);
    expect(html).toContain('top:calc(15.5cqh + 11px)'); // 咒文下移11px
    expect(html).toContain('#party-list{top:41.5cqh'); // 隊伍欄避地形條
    expect(main).toContain("give('nia', ['long_bow'])");
    expect(main).not.toContain("'undead' as const"); // #23-E 人類敵兵不誤標
  });
});
