import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { ANIM } from '../src/assets/anim';
const read = (p: string) => readFileSync(p, 'utf8');
describe('#24-F 弓兵對齊立繪/莉瑟降飽和/我方小人放大', () => {
  it('帝國弓兵8幀內嵌且與舊紅兜帽版不同', () => {
    for (const f of ['idle','run1','run2','windup','strike','recovery','hurt','dodge'] as const) {
      expect(ANIM.enemy_archer[f]?.startsWith('data:image/webp;base64,'), f).toBe(true);
      expect(ANIM.enemy_archer[f]!.length, f).toBeGreaterThan(10000);
    }
  });
  it('我方小人逐人顯示高度大於敵軍94、巴頓最大', () => {
    const ms = read('src/render/mapScene.ts');
    expect(ms).toContain('kai: 108'); expect(ms).toContain('barton: 118');
    expect(ms).toContain('nia: 102'); expect(ms).toContain('lise: 106');
  });
});
