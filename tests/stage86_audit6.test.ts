import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { SPRITE_OPAQUE_HEIGHT, HEIGHT_FACTOR, MAP_SPRITE_H, projectileTrajectory, frameVisualScale } from '../src/core/viewport';
import { CHARACTER_PORTRAIT_ANCHOR } from '../src/assets/portraits';
import { HERO_PORTRAITS } from '../src/assets/heroPortraits';
import { HERO_ANIM, HERO_MAP_SPRITES } from '../src/assets/heroAnim';
const HEROES = ['kai','mio','nia','barton','sister_mio','lise'];
describe('audit6 六主角全面檢查', () => {
  it('立繪/8幀/小人齊全內嵌', () => {
    for (const h of HEROES) {
      expect(HERO_PORTRAITS[h]).toMatch(/^data:image\/webp;base64,/);
      for (const f of ['idle','run1','run2','windup','strike','recovery','hurt','dodge']) expect(HERO_ANIM[h][f as never],h+f).toBeTruthy();
      expect(HERO_MAP_SPRITES[h]).toMatch(/^data:image\//);
      expect(CHARACTER_PORTRAIT_ANCHOR[h]).toBeTruthy();
      expect(MAP_SPRITE_H[h]).toBeGreaterThan(70); // #26-A2 步兵微縮
    }
  });
  it('身高正規化表與idle bbox實測一致', () => {
    expect(SPRITE_OPAQUE_HEIGHT).toMatchObject({ kai:312, mio:312, nia:270, barton:318, sister_mio:285, lise:302 });
    expect(HEIGHT_FACTOR.kai).toBeGreaterThan(HEIGHT_FACTOR.mio);
    expect(frameVisualScale('mio','dodge')).toBe(0.72);
    // 2026-12-26 刀長修正：蒼真 windup 長刃佔高，逐幀補償人物體量；刀長比例量測入 WEAPON_STYLE
    expect(frameVisualScale('kai','windup')).toBe(1.30);
    const ws = readFileSync('docs/WEAPON_STYLE.md','utf8');
    expect(ws).toContain('劍身約身高 55%'); expect(ws).toContain('薙刀（澪）總長約身高 110%');
  });
  it('#25-A3弓高速平射微弧+簡潔箭矢+瞳色文件', () => {
    expect(projectileTrajectory('bow',2).arcHeight).toBe(14);
    expect(projectileTrajectory('bow',3).arcHeight).toBe(18);
    expect(projectileTrajectory('bowSkill',3).arcHeight).toBe(0);
    const bs = readFileSync('src/render/battleScene.ts','utf8');
    expect(bs).toContain('早期版簡潔箭矢');
    expect(readFileSync('docs/CHARACTERS_43.md','utf8')).toContain('深炭灰瞳');
    expect(readFileSync('docs/WEAPON_STYLE.md','utf8')).toContain('高速平射');
  });
});
