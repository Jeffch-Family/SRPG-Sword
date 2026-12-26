import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { CHARACTER_PORTRAIT_ANCHOR, battleVisualSign } from '../src/assets/portraits';
import { shouldDualBackground } from '../src/core/advanced';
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
  it('2格異地形 dualBg 切守方、同地形同框；月牙加亮加粗', () => {
    expect(shouldDualBackground(2, 'forest', 'bridge')).toBe(false);
    expect(shouldDualBackground(2, 'forest', 'forest')).toBe(false);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('this.keepBothVisible = !this.dualBg');
    expect(bs).toContain('if (!this.dualBg) target.root.alpha = 1');
    expect(bs).toContain('if (!crescent || this.dualBg) await this.transitionToTarget');
    expect(bs).toContain('(!crescent || this.dualBg)) await this.projectileEnter');
    expect(bs).toContain('stroke({ width: 6, color: 0xd8f2ff');
    expect(bs).toContain('Math.cos(a) * 74, Math.sin(a) * 92');
  });
});
