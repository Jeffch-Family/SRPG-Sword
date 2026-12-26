import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { battlePresentation, shouldDualBackgroundPresentation, shouldPanPresentation, PAN_BG_WIDTH_RATIO, monotonicHudHp, CUTIN_EYE_Y, CUTIN_POS_Y } from '../src/core/advanced';
import { standoffPx, meleeStopDistance } from '../src/core/viewport';
const data = loadGameData();
const w = (id: string) => data.weapons.get(id)!;
const read = (p: string) => readFileSync(p, 'utf8');

describe('總監#03 戰鬥演出重構', () => {
  it('A resetHudHp 基準 + monotonicHudHp', () => {
    expect(monotonicHudHp(4, 9, 'damage')).toBe(4);
    expect(monotonicHudHp(4, 20, 'init')).toBe(20); // reset 覆寫不被低血卡住
    expect(monotonicHudHp(10, 6, 'heal')).toBe(10);
    expect(monotonicHudHp(undefined, 7, 'damage')).toBe(7);
    const main = read('src/main.ts');
    expect(main).toContain('const resetHudHp');
    expect(main).toContain('resetHudHp(ev.targetUid, ev.targetHpBefore)');
    const html = read('index.html');
    expect(html).toContain('top:max(8.2cqh,calc(var(--safe-t) + 7cqh))'); // gold/unit-card 不重疊
  });
  it('B standoff 接觸距離範圍', () => {
    expect(meleeStopDistance({ weaponType: 'sword' })).toBe(127);
    expect(meleeStopDistance({ weaponType: 'axe' })).toBe(137);
    expect(meleeStopDistance({ weaponType: 'lance' })).toBe(160);
    expect(standoffPx({ actorMounted: true, weaponType: 'lance' })).toBe(270);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('hitstopMs: hp ? hp.hitstopMs : 65');
    expect(bs).toContain('COMBO_TRACKS[i].dx'); // #13連擊固定分軌
    expect(bs).not.toContain('actor.root.x = actor.homeX; actor.root.y = actor.groundY; actor.root.alpha = 1; actor.img.rotation = 0;');
  });
  it('C 距離1法術不走近戰、治療單背景雙人同框', () => {
    expect(battlePresentation(1, w('fire_tome'))).toBe('magic-close');
    expect(battlePresentation(2, w('fire_tome'), 'plain', 'plain')).toBe('ranged-pan'); // #26-A 同地形亦2W全景Pan
    expect(battlePresentation(1, w('heal_staff'), 'plain', 'forest', true)).toBe('heal-single');
    const main = read('src/main.ts'), bs = read('src/render/battleScene.ts');
    expect(main).toContain('forceSingle: true');
    expect(main).not.toContain('distance: 2 });');
    expect(bs).toContain('magicClose');
    expect(bs).toContain('healer.root.alpha = 1; target.root.alpha = 1');
  });
  it('D 距離>=2一律ranged-pan、雙方alpha=1契約、brigand 幀', () => {
    expect(shouldDualBackgroundPresentation(2, 'plain', 'plain')).toBe(false); // dualBg已廢
    expect(shouldDualBackgroundPresentation(2, 'plain', 'bridge')).toBe(false);
    expect(shouldPanPresentation(2)).toBe(true); expect(shouldPanPresentation(2, true)).toBe(false); // 治療forceSingle除外
    expect(PAN_BG_WIDTH_RATIO).toBe(2.0); // 2倍寬全景背景
    expect(battlePresentation(2, w('hand_axe'), 'plain', 'bridge')).toBe('ranged-pan');
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('prepareRanged(actor, target, flashColor)'); // 起手鏡頭停攻擊方側
    expect(bs).toContain('panCamXAt(x0, x1, k, W)'); // 投射全程鏡頭跟隨至守方
    expect(bs).not.toContain('projectileEnter'); expect(bs).not.toContain('this.dualBg');
    expect(bs).toContain('actor.root.alpha = 1; target.root.alpha = 1'); // 結算含雙方alpha=1不藏人
    const anim = read('src/assets/anim.ts');
    expect(anim).toContain('brigand');
  });
  it('E Cut-in 眼線變數全角色', () => {
    for (const id of ['kai', 'barton', 'nia', 'sister_mio', 'lise', 'boss_garem']) {
      expect(CUTIN_EYE_Y[id]).toBeGreaterThan(15);
      expect(CUTIN_POS_Y[id]).toBeLessThan(CUTIN_EYE_Y[id]);
    }
    const html = read('index.html');
    expect(html).toContain('object-position:50% var(--ci-pos-y,23%)');
    expect(html).toContain('transform-origin:50% 50%'); // #04縮放以橫幅中心為錨
    expect(html).not.toContain('ci-img-barton{object-position:50% 12%');
    for (const id of ['kai', 'barton', 'nia', 'sister_mio', 'lise', 'boss_garem'])
      expect(html).toContain(`ci-img-${id}{--ci-pos-y:`);
  });
});
