import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { battleVisualSign, frameVisualSign } from '../src/assets/portraits';

describe('enemy_mage idle 朝向修正', () => {
  it('左位敵法師 idle 鏡像面朝右、右位面朝左', () => {
    expect(frameVisualSign('enemy_mage', 'idle', battleVisualSign('enemy_mage', 'left', true))).toBe(-1);
    expect(frameVisualSign('enemy_mage', 'idle', battleVisualSign('enemy_mage', 'right', true))).toBe(1);
  });
  it('其餘幀與其他角色不變', () => {
    for (const fr of ['run1', 'run2', 'windup', 'strike', 'recovery', 'hurt', 'dodge']) {
      expect(frameVisualSign('enemy_mage', fr, 1)).toBe(1);
      expect(frameVisualSign('enemy_mage', fr, -1)).toBe(-1);
    }
    for (const id of ['kai', 'mio', 'lise', 'soldier', 'enemy_archer']) {
      expect(frameVisualSign(id, 'idle', 1)).toBe(1);
      expect(frameVisualSign(id, 'idle', -1)).toBe(-1);
    }
  });
  it('battleScene setFrame 派發 frameVisualSign', () => {
    const bs = readFileSync('src/render/battleScene.ts', 'utf8');
    expect(bs).toContain("frameVisualSign(f.unit.charId, f.frames[name] ? name : 'idle', f.visualSign)");
  });
});
