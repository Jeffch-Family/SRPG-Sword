import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import {
  battlePresentation, shouldDualBackgroundPresentation, shouldPanPresentation, dualBgVisible, PAN_BG_WIDTH_RATIO,
  versionBadgeVisible, attackLabelForWeapon, magicProjectileStyle, CUTIN_POS_Y,
} from '../src/core/advanced';
const data = loadGameData();
const w = (id: string) => data.weapons.get(id)!;
const read = (p: string) => readFileSync(p, 'utf8');

describe('總監#04 P0/P1 精準修復', () => {
  it('#26-A:距離>=2同/異地形一律ranged-pan全景', () => {
    expect(battlePresentation(2, w('iron_bow'), 'plain', 'plain')).toBe('ranged-pan');
    expect(battlePresentation(2, w('fire_tome'), 'forest', 'forest')).toBe('ranged-pan');
    expect(battlePresentation(2, w('hand_axe'), 'bridge', 'bridge')).toBe('ranged-pan');
    expect(shouldPanPresentation(2)).toBe(true); expect(shouldPanPresentation(1)).toBe(false);
    expect(battlePresentation(1, w('fire_tome'))).toBe('magic-close'); // 貼臉維持單畫面
    expect(shouldDualBackgroundPresentation(2, 'plain', 'plain')).toBe(false);
    expect(shouldDualBackgroundPresentation(2, 'plain', 'bridge')).toBe(false);
    expect(shouldDualBackgroundPresentation(1, 'plain', 'bridge')).toBe(false);
  });
  it('3 Pan背景2W鏡像拼接不重疊+雙方全程alpha=1', () => {
    expect(PAN_BG_WIDTH_RATIO).toBe(2.0);
    expect(dualBgVisible('attacker', 'attacker')).toBe(true);
    expect(dualBgVisible('defender', 'attacker')).toBe(true); // #26-A 結算雙方alpha=1
    expect(dualBgVisible('attacker', 'defender')).toBe(true);
    expect(dualBgVisible('defender', 'defender')).toBe(true);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('if (this.panMode) { bg.width = W;'); // 左半W
    expect(bs).toContain("bgR.label = 'bg-mirror'"); expect(bs).toContain('bgR.position.set(W * 1.5, H / 2)');
    expect(bs).toContain('bgR.scale.x *= -1'); // 右半鏡像拼接無縫
    expect(bs).not.toContain('W / 2 + W'); // 不再雙圖並排重疊露右緣縫
    expect(bs).not.toContain('this.bgSprites'); expect(bs).not.toContain('this.dualBg'); // 無雙背景切換
    expect(bs).toContain('留在守方空戰場'); // #15-v2擊殺留守方空場EXP，不切回/不瞬移
  });
  it('5 版本浮水印非title隱藏', () => {
    expect(versionBadgeVisible('title')).toBe(true);
    for (const m of ['dialogue', 'prep', 'idle', 'battle', 'over']) expect(versionBadgeVisible(m)).toBe(false);
    const html = read('index.html'), main = read('src/main.ts');
    expect(html).toContain('#stage:not(.in-title) #version-badge{display:none!important}');
    expect(main).toContain("$('stage').appendChild(vb)");
  });
  it('6 法系速查魔攻/物理物攻', () => {
    expect(attackLabelForWeapon(w('fire_tome'))).toBe('魔攻');
    expect(attackLabelForWeapon(w('heal_staff'))).toBe('魔攻');
    expect(attackLabelForWeapon(w('iron_sword'))).toBe('物攻');
    expect(attackLabelForWeapon(null)).toBe('物攻');
    expect(read('src/core/detail.ts')).toContain("w?.magic ? '魔攻' : '物攻'"); // #22-v11 速查實際渲染模型
  });
  it('4 弓箭必殺不呼叫斬弧/魔法彈規格', () => {
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain("fx: 'pierce'");
    expect(bs).toContain('sonicCone'); // #18音爆錐取代pierceFx
    // skillArcher 段落內不得出現 slashArc
    const archer = bs.slice(bs.indexOf('private async skillArcher'), bs.indexOf('private async skillSword'));
    expect(archer).not.toContain('slashArc');
    expect(magicProjectileStyle('fire').radius).toBeGreaterThanOrEqual(18);
    expect(magicProjectileStyle('fire', true).radius).toBeGreaterThanOrEqual(16); // 帝國魔導兵紫藍
    expect(magicProjectileStyle('fire', true).color).toBe(0xff6a1f); // #12炎之書一律橘紅
    for (const st of [magicProjectileStyle('fire'), magicProjectileStyle('fire', true)]) {
      expect(st.flightMs).toBeGreaterThanOrEqual(360); expect(st.flightMs).toBeLessThanOrEqual(440); // #25 放慢可見
      expect(st.closeMs).toBeGreaterThanOrEqual(260); expect(st.closeMs).toBeLessThanOrEqual(340); // #25 放慢
    }
    expect(bs).toContain('elementBurst'); // #18元素爆裂取代magicBurstFx
  });
  it('1/2 forecast彈性高度+Cut-in眼線調大', () => {
    const html = read('index.html');
    expect(html).toContain('#forecast{overflow:visible}');
    expect(html).toContain('.fc-panel{top:1.5cqh;height:66cqh;overflow:visible;');
    expect(CUTIN_POS_Y.kai).toBe(22); expect(CUTIN_POS_Y.barton).toBe(20); // 較#03的18/16調大上拉眼睛
    expect(CUTIN_POS_Y.lise).toBe(23); // 實機完美基準不動
    expect(html).toContain('ci-img-kai{--ci-pos-y:26%}'); // #13 +4%
    expect(html).toContain('transform-origin:50% 50%');
    expect(html).toContain('#cutin .ci-dark{background:rgba(2,6,18,.88)}');
  });
});
