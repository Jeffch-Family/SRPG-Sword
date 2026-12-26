import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { PROJECTILE_FX, magicProjectileStyle } from '../src/core/advanced';
import { battleCanvasHeight, battleVisualHeight, HEIGHT_FACTOR, SPRITE_OPAQUE_HEIGHT } from '../src/core/viewport';
import { ANIM } from '../src/assets/anim';
const read=(p:string)=>readFileSync(p,'utf8');
describe('#25 地圖小人放大/遠程投射物可見/身高正規化/新槍兵',()=>{
  it('地圖小人 targetH 94/騎兵102（2026-12-26 改 mapSpriteHeight 單一來源）',()=>{
    const ms=read('src/render/mapScene.ts');
    expect(ms).toContain('mapSpriteHeight(u.charId, u.classId, u.isBoss)');
    expect(ms).not.toContain("? 86 : 80");
  });
  it('2格+弓投射物加大加亮放慢、深描邊禁add、入畫段確保可見',()=>{
    expect(PROJECTILE_FX.bowLength).toBeGreaterThanOrEqual(170);
    expect(PROJECTILE_FX.bowShaftH).toBeGreaterThanOrEqual(10);
    expect(PROJECTILE_FX.flightMs).toBeGreaterThanOrEqual(420);
    expect(PROJECTILE_FX.enterMs).toBeGreaterThanOrEqual(360);
    expect(PROJECTILE_FX.exitMs).toBeGreaterThanOrEqual(300);
    expect(PROJECTILE_FX.trailSize).toBeGreaterThanOrEqual(44);
    expect(PROJECTILE_FX.trailAlpha).toBeGreaterThanOrEqual(0.8);
    const bs=read('src/render/battleScene.ts');
    expect(bs).toContain('projectileGraphics'); // projectile/projectileEnter共用單一來源
    expect(bs).toContain('0x1a2436'); // 深色描邊
    expect(bs).toContain('Math.pow(t, 1.15)'); // 緩加速非easeIn暴衝
    expect(bs).toContain('await wait(70)'); // 切鏡後入畫不被dip吞
    expect(bs).toContain('{ hit: ev.hit, bowSkill: true }'); // #25-A3必殺弓MISS掠過不停胸口+弧0入畫
    expect(bs).not.toContain("if (!thrown) g.blendMode = 'add'");
  });
  it('魔法投射物半徑>=22、飛行/入畫放慢',()=>{
    for(const st of [magicProjectileStyle('fire'),magicProjectileStyle('fire',true),magicProjectileStyle('thunder'),magicProjectileStyle('wind')]){
      expect(st.radius).toBeGreaterThanOrEqual(22);
      expect(st.flightMs).toBeGreaterThanOrEqual(360);
      expect(st.enterMs).toBeGreaterThanOrEqual(320);
    }
    expect(read('src/render/skillFx.ts')).toContain("tier === 'basic' ? 24");
  });
  it('battleCanvasHeight opaque正規化、楓0.94身高係數',()=>{
    expect(HEIGHT_FACTOR.nia).toBe(0.94);
    expect(battleVisualHeight('nia',false)).toBeCloseTo(274*0.94,0);
    expect(battleCanvasHeight('nia',false)).toBe(Math.round(274*0.94*320/SPRITE_OPAQUE_HEIGHT.nia));
    for(const id of ['sister_mio','lise','soldier','enemy_archer'])
      expect(battleVisualHeight(id,false),id).toBeCloseTo(274,0);
    expect(SPRITE_OPAQUE_HEIGHT.soldier).toBe(240); // 新槍兵本體高（矛尖不計）
  });
  it('帝國槍兵8幀重製內嵌（長槍盾、無紅羽無劍圖表源檔在art-src-25）',()=>{
    for(const f of ['idle','run1','run2','windup','strike','recovery','hurt','dodge'] as const)
      expect(ANIM.soldier[f]?.startsWith('data:image/webp;base64,'),f).toBe(true);
  });
});
