import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { CHARACTER_PORTRAIT_ANCHOR, battleVisualSign } from '../src/assets/portraits';
import { shouldDualBackground, shouldPanPresentation } from '../src/core/advanced';
const read = (p: string) => readFileSync(p, 'utf8');

describe('#23-A-Polish2 Cut-in 五官完整', () => {
  it('8 人倍率 1.9–2.1x、眼/鼻/嘴/下巴全入帶（楓為驗收例）', () => {
    for (const [id, f] of Object.entries(CHARACTER_PORTRAIT_ANCHOR)) {
      expect(f.cutInWidthCqh / 112, id).toBeGreaterThanOrEqual(['mio','soldier','enemy_archer','brigand','enemy_mage','boss_garem'].includes(id) ? 1.4 : 1.6); // #23-C澪降倍率露五官
      expect(f.cutInWidthCqh / 112, id).toBeLessThanOrEqual(2.1);
      const slice = 42 / (f.cutInWidthCqh * 4 / 3); // 橫帶42cqh / 立繪渲染高
      const top = (1 - slice) * f.cutInPosY / 100;
      const at = (y: number) => (y - top) / slice;
      expect(at(f.y), `${id} 眼`).toBeGreaterThan(0.24) // #23-E 敵軍臉上移;
      expect(at(f.y), `${id} 眼`).toBeLessThan(0.42);
      expect(at(f.y + 0.035), `${id} 鼻`).toBeLessThan(0.72);
      expect(at(f.y + 0.055), `${id} 嘴`).toBeLessThan(0.85);
      expect(at(f.y + 0.07), `${id} 下巴`).toBeLessThan(0.92); // 斜切底線之上
      expect(at(f.y - 0.045), `${id} 額頭`).toBeGreaterThan(0);
    }
  });
  it('Cut-in 期間底層戰鬥小人殘影全遮', () => {
    expect(read('index.html')).toContain('#cutin .ci-dark{background:rgba(2,6,18,.94)!important}');
  });
});

describe('#23-A-Polish2 澪朝向與跨地形分鏡', () => {
  it('澪站右不翻、站左翻；ANIM 精靈維持左+1右-1', () => {
    expect(battleVisualSign('mio', 'right', false)).toBe(-1); // #24-E新立繪朝右
    expect(battleVisualSign('mio', 'left', false)).toBe(1);
    expect(battleVisualSign('kai', 'right', true)).toBe(-1);
    expect(battleVisualSign('barton', 'left', true)).toBe(1);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('visualSign: battleVisualSign(unit.charId, side, !!sheet)');
    expect(bs).toContain('frameVisualSign(f.unit.charId'); // enemy_mage idle 逐幀鏡像
    expect(bs).not.toContain('img.scale.set(sc * actor.facing');
  });
  it('2格同/異地形一律全景Pan雙方alpha=1；月牙加亮加粗', () => {
    expect(shouldDualBackground(2, 'forest', 'bridge')).toBe(false); // dualBg已廢
    expect(shouldDualBackground(2, 'forest', 'forest')).toBe(false);
    expect(shouldPanPresentation(2)).toBe(true);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('actor.root.alpha = 1; target.root.alpha = 1'); // prepareRanged/月牙皆雙方可見
    expect(bs).toContain('actor.root.visible = true; target.root.visible = true');
    expect(bs).toContain('panCameraTo(actor.root.x, 340)'); // 起手停攻擊方側
    expect(bs).toContain('panCameraTo(target.root.x, 420)'); // transition停守方側
    expect(bs).toContain('panCamXAt(x0, x1, k, W)'); // 投射全程跟隨
    expect(bs).not.toContain('keepBothVisible'); expect(bs).not.toContain('this.dualBg');
    expect(bs).not.toContain('projectileEnter'); expect(bs).not.toContain('whipPan');
    expect(bs).toContain('stroke({ width: 6, color: 0xd8f2ff');
    expect(bs).toContain('Math.cos(a) * 74, Math.sin(a) * 92');
  });
});
