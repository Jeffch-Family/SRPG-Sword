import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame, applyReinforcements } from '../src/core/state';
import { actionAvailability, actionPreviewTiles, equippedWeapon, legalWeaponOptions, targetsForWeapon } from '../src/core/grid';
import { detailEquipAllowed, equipFromDetail, equipWeaponAt, forecastWeaponOptions, applyPendingLiseGrant } from '../src/core/advanced';
import { derivedStats, promotionStageForLevel, debugTraitBadges } from '../src/core/detail';
import { makeItem } from '../src/core/inventory';
import { LIGHT_FX, resolveHealTier, resolveThrownWeapon } from '../src/render/skillFx';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
function setup() {
  const data = loadGameData();
  const state = createGame(data, 42);
  const by = (id: string) => state.units.find((u) => u.charId === id)!;
  const foe = () => state.units.find((u) => u.faction === 'enemy' && !u.isBoss)!;
  return { data, state, by, foe };
}
function giveWeapons(data: ReturnType<typeof loadGameData>, u: ReturnType<typeof setup>['by'] extends never ? never : any, ids: string[]) {
  u.weapons = ids.map((id) => makeItem(data, id));
  u.inventory = [...u.weapons, ...u.items];
}

describe('#22-v2 補師攻擊/治療雙模式', () => {
  it('主手閃光＋回復杖/遠癒之杖：攻擊與治療同時可用，不鎖死', () => {
    const { data, state, by, foe } = setup();
    const rena = by('sister_mio'); const kai = by('kai'); const enemy = foe();
    rena.wlv = 8;
    giveWeapons(data, rena, ['flash_light', 'heal_staff', 'physic_staff']);
    expect(equippedWeapon(data, rena)?.id).toBe('flash_light');
    rena.x = 5; rena.y = 5;
    kai.x = 6; kai.y = 5; kai.hp = kai.maxHp - 6;
    enemy.x = 4; enemy.y = 5; enemy.alive = true;
    const avail = actionAvailability(data, state.units, rena);
    expect(avail.canAttack).toBe(true);
    expect(avail.canHeal).toBe(true);
    expect(avail.attackTargets.map((u) => u.uid)).toContain(enemy.uid);
    expect(avail.healTargets.map((u) => u.uid)).toContain(kai.uid);
    expect(avail.attackWeapons.map((o) => o.weapon.id)).toEqual(['flash_light']);
    expect(avail.healWeapons.map((o) => o.weapon.id)).toEqual(['heal_staff', 'physic_staff']);
    const main = read('src/main.ts');
    expect(main).toContain("if (labels.includes('攻擊')) mk(cmdSvg("); expect(main).toContain("'攻擊', () => startTarget('attack')"); // #22-v6 只顯示可用指令
    expect(main).toContain("if (labels.includes('治療')) mk(cmdSvg("); expect(main).toContain("'治療', () => startTarget('heal')");
  });

  it('治療杖切換回復(1)/遠癒(1~5)重算目標，確認自動裝備且距>=2走ranged', () => {
    const { data, state, by } = setup();
    const rena = by('sister_mio'); const kai = by('kai'); const nia = by('nia');
    rena.wlv = 8;
    giveWeapons(data, rena, ['flash_light', 'heal_staff', 'physic_staff']);
    rena.x = 2; rena.y = 5;
    kai.x = 3; kai.y = 5; kai.hp = kai.maxHp - 4;
    nia.x = 6; nia.y = 5; nia.hp = nia.maxHp - 4;
    const staves = legalWeaponOptions(data, rena, 'heal');
    const heal = staves.find((o) => o.weapon.id === 'heal_staff')!;
    const physic = staves.find((o) => o.weapon.id === 'physic_staff')!;
    expect(heal.weapon.range).toEqual([1, 1]);
    expect(physic.weapon.range).toEqual([1, 5]);
    expect(targetsForWeapon(data, state.units, rena, heal.weapon).map((u) => u.uid)).toContain(kai.uid);
    expect(targetsForWeapon(data, state.units, rena, heal.weapon).map((u) => u.uid)).not.toContain(nia.uid);
    expect(targetsForWeapon(data, state.units, rena, physic.weapon).map((u) => u.uid)).toContain(nia.uid);
    expect(equipWeaponAt(rena, physic.index)).toBe(true); // 確認目標自動裝備選中杖
    expect(equippedWeapon(data, rena)?.id).toBe('physic_staff');
    expect(resolveHealTier({ distance: 4, weaponId: 'physic_staff', weaponName: '遠癒之杖' })).toBe('ranged');
    expect(resolveHealTier({ distance: 1, weaponId: 'heal_staff', weaponName: '回復杖' })).toBe('standard');
    const main = read('src/main.ts');
    expect(main).toContain('cmd-staff-btn');
    expect(main).toContain('equipWeaponAt(selected, staff.index)');
  });

  it('主手是杖也能攻擊光魔法，預測武器列含閃光', () => {
    const { data, state, by, foe } = setup();
    const rena = by('sister_mio'); const enemy = foe();
    rena.wlv = 8;
    giveWeapons(data, rena, ['heal_staff', 'flash_light', 'physic_staff']);
    expect(equippedWeapon(data, rena)?.type).toBe('staff');
    rena.x = 5; rena.y = 5; enemy.x = 6; enemy.y = 5;
    const avail = actionAvailability(data, state.units, rena);
    expect(avail.canAttack).toBe(true);
    expect(forecastWeaponOptions(data, rena, 1, enemy).map((o) => o.weapon.id)).toContain('flash_light');
    const opt = avail.attackWeapons.find((o) => o.weapon.id === 'flash_light')!;
    expect(equipWeaponAt(rena, opt.index)).toBe(true);
    expect(equippedWeapon(data, rena)?.id).toBe('flash_light');
  });

  it('移動預覽同時有紅攻擊格與綠治療格（各自最大射程）', () => {
    const { data, by } = setup();
    const rena = by('sister_mio');
    rena.wlv = 8;
    giveWeapons(data, rena, ['flash_light', 'physic_staff']);
    const preview = actionPreviewTiles(data, rena, [{ x: 5, y: 5 }], 16, 12);
    expect(preview.attack.has('7,5')).toBe(true); // 閃光1~2
    expect(preview.heal.has('10,5')).toBe(true); // 遠癒1~5
    expect(read('src/render/mapScene.ts')).toContain('lastHeal');
  });
});

describe('#22-v2 詳細頁點擊換裝與轉職亮燈', () => {
  it('合法武器可換裝並刷新衍生值；非法/敵軍/已行動唯讀', () => {
    const { data, by, foe } = setup();
    const kai = by('kai');
    kai.wlv = 8; kai.acted = false;
    giveWeapons(data, kai, ['iron_sword', 'silver_sword']);
    const before = derivedStats(data, kai);
    const silverIdx = kai.inventory.findIndex((i) => i.itemId === 'silver_sword');
    expect(detailEquipAllowed(kai, { phase: 'player' })).toBe(true);
    expect(equipFromDetail(data, kai, silverIdx, { phase: 'player' })).toBe(true);
    expect(equippedWeapon(data, kai)?.id).toBe('silver_sword');
    const after = derivedStats(data, kai);
    expect(after.physAtk).not.toBe(before.physAtk);
    expect(after.range).toBe('1');

    kai.wlv = 3;
    giveWeapons(data, kai, ['iron_sword', 'starsteel_katana']);
    const lockedIdx = kai.inventory.findIndex((i) => i.itemId === 'starsteel_katana');
    expect(equipFromDetail(data, kai, lockedIdx, { phase: 'player' })).toBe(false);
    expect(equippedWeapon(data, kai)?.id).toBe('iron_sword');

    const enemy = foe();
    expect(detailEquipAllowed(enemy, { phase: 'player' })).toBe(false);
    expect(equipFromDetail(data, enemy, 0, { phase: 'player' })).toBe(false);
    kai.acted = true;
    expect(detailEquipAllowed(kai, { phase: 'player' })).toBe(false);
    const main = read('src/main.ts');
    expect(main).toContain('id="ud-equip-btn"');
    expect(main).toContain('>[裝備]</button>');
    expect(main).toContain('ondblclick');
    expect(main).toContain('showUnitCard(u); // 左下速查/武器條同步');
  });

  it('Lv.3亮第1階Lv.1，不亮第2階Lv.5', () => {
    const { by } = setup();
    expect(by('sister_mio').level).toBe(3);
    expect(by('kai').level).toBe(3);
    expect(promotionStageForLevel(3)).toBe(0);
    expect(promotionStageForLevel(4)).toBe(0);
    expect(promotionStageForLevel(5)).toBe(1);
    expect(promotionStageForLevel(12)).toBe(2);
    expect(promotionStageForLevel(32)).toBe(4);
    expect(read('src/main.ts')).toContain('promotionStageForUnit(u)');
  });

  it('暗黑燙金詳細頁規格接線（雙金線/角飾/膠囊/屬性條/紋章軌）', () => {
    const html = read('index.html'); const main = read('src/main.ts');
    for (const s of ['ud-hero-page', 'ud-corner', 'ud-capsule', 'ud-stat-bar', 'ud-promo-dia', 'ud-equip-btn',
      'rgba(212,175,55,.42)', "'Noto Serif TC',serif", 'font-variant-numeric:tabular-nums',
      'grid-template-columns:32% 68%', '[? 公式]', 'DETAIL_BADGE_LABELS.job', 'DETAIL_BADGE_LABELS.weapon', 'DETAIL_BADGE_LABELS.skill'])
      expect(main + html).toContain(s);
  });
});

describe('#22-v2 DEBUG莉瑟旗標/標記/toast與演出', () => {
  it('發放時莉瑟未登場，回合3增援入場自動補落雷+Wlv8', () => {
    const { data, state } = setup();
    expect(state.units.some((u) => u.charId === 'lise')).toBe(false);
    let pending = true; // 先按發放記旗標
    expect(applyPendingLiseGrant(data, state.units, pending)).toBe(false);
    state.turn = 3;
    const reinf = applyReinforcements(state, []);
    expect(reinf.units.some((u) => u.charId === 'lise')).toBe(true);
    expect(applyPendingLiseGrant(data, state.units, pending)).toBe(true);
    pending = false;
    const lise = state.units.find((u) => u.charId === 'lise')!;
    expect(lise.wlv).toBeGreaterThanOrEqual(8);
    expect(lise.weapons.some((i) => i.itemId === 'thunder_bolt')).toBe(true);
    expect(equippedWeapon(data, lise)?.id).toBe('thunder_bolt');
    const main = read('src/main.ts');
    expect(main).toContain('pendingDebugGrant22Lise = true');
    expect(main).toContain('applyPendingLiseGrant(data, state.units, pendingDebugGrant22Lise)');
  });

  it('DEBUG標記徽章[魔物]/[飛行]與toast壓過DEBUG', () => {
    const { foe } = setup();
    const enemy = foe();
    enemy.debugTags = ['undead', 'demon'];
    expect(debugTraitBadges(enemy)).toEqual(['[魔物]']);
    enemy.debugTags = ['flying'];
    expect(debugTraitBadges(enemy)).toEqual(['[飛行]']);
    const main = read('src/main.ts'); const html = read('index.html');
    expect(main.match(/debugTraitBadges\(u\)/g)?.length).toBeGreaterThanOrEqual(2); // 速查+預測
    expect(html).toContain('#toast{z-index:90!important}');
    expect(html).toContain('#debug{left:170px;bottom:44px;z-index:60');
  });

  it('光魔法刪白球/柱寬1.7，投擲斧槍判定與MISS掠過接線', () => {
    expect(LIGHT_FX.noHorizontalBall).toBe(true);
    expect(LIGHT_FX.pillarWidthMult).toBe(1.7);
    expect(LIGHT_FX.spears).toBe(3);
    expect(resolveThrownWeapon('hand_axe', 'axe')).toBe('axe');
    expect(resolveThrownWeapon('javelin', 'lance')).toBe('lance');
    expect(resolveThrownWeapon('iron_lance', 'lance')).toBeNull();
    const battle = read('src/render/battleScene.ts');
    const fx = read('src/render/classFx.ts');
    expect(battle).toContain('skyStrike'); // #22-v3雷/光天降取代lightRanged
    expect(battle).toContain('thrownGraphics');
    expect(battle).toContain('THROWN_FX.missOvershootPx');
    expect(fx).toContain('LIGHT_FX.pillarWidthMult');
    expect(fx).toContain('審判光矛');
    expect(read('index.html')).toContain('ci-img-barton{--ci-pos-y:42%');
  });
});
