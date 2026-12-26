import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { battleVisualSign, frameVisualSign } from '../src/assets/portraits';

const LEFT = ['idle', 'recovery', 'hurt'];
const RIGHT = ['run1', 'run2', 'windup', 'strike', 'dodge'];

describe('enemy_mage 全幀朝向修正', () => {
  it('#25-B 新8幀全朝右，idle/recovery/hurt 不再鏡像', () => {
    for (const fr of LEFT) {
      expect(frameVisualSign('enemy_mage', fr, battleVisualSign('enemy_mage', 'left', true))).toBe(1);
      expect(frameVisualSign('enemy_mage', fr, battleVisualSign('enemy_mage', 'right', true))).toBe(-1);
    }
  });
  it('右向幀 run/windup/strike/dodge 不變', () => {
    for (const fr of RIGHT) {
      expect(frameVisualSign('enemy_mage', fr, 1)).toBe(1);
      expect(frameVisualSign('enemy_mage', fr, -1)).toBe(-1);
    }
  });
  it('lise 全幀朝右與其他角色不變', () => {
    for (const id of ['kai', 'mio', 'lise', 'soldier', 'enemy_archer']) {
      for (const fr of [...LEFT, ...RIGHT]) {
        expect(frameVisualSign(id, fr, 1)).toBe(1);
        expect(frameVisualSign(id, fr, -1)).toBe(-1);
      }
    }
  });
  it('battleScene 所有 img.scale 路徑經 signOf 統一派發，無 visualSign 直用', () => {
    const bs = readFileSync('src/render/battleScene.ts', 'utf8');
    expect(bs).toContain('private signOf(f: Fighter)');
    expect(bs).not.toMatch(/\.img\.scale\.set\([^)]*visualSign/);
    expect(bs).not.toMatch(/edge\.scale\.set\([^)]*visualSign/);
    // 呼吸 update 亦走 signOf（舊 bug：每幀覆寫 idle 鏡像）
    expect(bs).toMatch(/f\.img\.scale\.set\(s \* this\.signOf\(f\) \* \(1 - Math\.sin/);
  });
});
