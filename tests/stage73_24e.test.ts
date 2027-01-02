import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { ANIM } from '../src/assets/anim';
import { SPRITES } from '../src/assets/sprites';
import { HERO_ANIM, HERO_MAP_SPRITES } from '../src/assets/heroAnim';
import { HERO_PORTRAITS } from '../src/assets/heroPortraits';
import { NEW_PORTRAITS, CHARACTER_PORTRAIT_ANCHOR, portraitStyle } from '../src/assets/portraits';
const read=(p:string)=>readFileSync(p,'utf8');
const SIX=['kai','mio','nia','barton','sister_mio','lise'];
const FRAMES=['idle','run1','run2','windup','strike','recovery','hurt','dodge'];
describe('#24-E Style Lock 6人立繪/8幀/小人統一',()=>{
  it('6人立繪內嵌覆寫+8幀+小人全綁定',()=>{
    for(const id of SIX){
      expect(HERO_PORTRAITS[id].startsWith('data:image/webp;base64,'),id).toBe(true);
      const refreshedExternal = ['kai', 'mio', 'barton', 'nia', 'sister_mio', 'lise'].includes(id);
      expect(NEW_PORTRAITS[id]).toBe(refreshedExternal ? `assets/portraits/${id}.webp` : HERO_PORTRAITS[id]);
      expect(SPRITES[id]).toBe(HERO_MAP_SPRITES[id]);
      for(const f of FRAMES) expect(ANIM[id][f as keyof typeof ANIM[string]]).toBe(HERO_ANIM[id][f as keyof typeof HERO_ANIM[string]]);
    }
    expect(HERO_ANIM.barton.strike_low).toBe(HERO_ANIM.barton.windup);
    const hero=read('src/assets/heroAnim.ts');
    for(const kw of ['Style Lock','深色輪廓線','深炭黑偏冷藍','深靛藍','紅白巫女','亮栗棕','鮮紅圍巾','鐵灰混白','藍白修女袍','白皙膚色','深酒紅魔導袍','火焰法杖']) expect(hero.includes(kw),kw).toBe(true);
  });
  it('6人Cut-in切片眼鼻嘴下巴全入帶（楓修復）+速度線背景層',()=>{
    for(const id of SIX){
      const a=CHARACTER_PORTRAIT_ANCHOR[id];
      const slice=42/(a.cutInWidthCqh*4/3);
      const top=(1-slice)*a.cutInPosY/100;
      expect(top,id+' top').toBeLessThanOrEqual(a.y-0.03);
      expect(top+slice,id+' bottom').toBeGreaterThanOrEqual(a.y+0.055);
      expect(portraitStyle(id,'cutin')).toContain(`--ci-y:${a.cutInPosY}%`);
    }
    const html=read('index.html');
    const layer=html.slice(html.lastIndexOf('#24-E 最終覆寫層'));
    expect(layer).toContain('ci-img-nia'); expect(layer).toContain('min(180cqh,100cqw)');
    expect(layer).toContain('.ci-speed'); expect(layer).toContain('z-index:0');
  });
  it('預載含6人戰鬥幀 decode Promise.all（#26-A7 立繪DOM img不入Pixi預載）',()=>{
    const bs=read('src/render/battleScene.ts');
    expect(bs).toContain('...Object.values(HERO_ANIM)');
    expect(bs).toContain('warmupGpu'); // #26-A7 GPU預上傳取代立繪全量預載
    expect(bs).toContain('Promise.all([...urls]');
  });
});
