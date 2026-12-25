import { describe,it,expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { HERO_PORTRAITS } from '../src/assets/heroPortraits';
import { HERO_ANIM,HERO_MAP_SPRITES } from '../src/assets/heroAnim';
import { CHARACTER_PORTRAIT_ANCHOR } from '../src/assets/portraits';
import { battleVisualHeight, HEIGHT_FACTOR } from '../src/core/viewport';
const read=(p:string)=>readFileSync(p,'utf8');
describe('蒼真肩寬胸厚/澪修長重設計',()=>{
 it('docs設計表更新',()=>{
  const c=read('docs/CHARACTERS_43.md');
  expect(c).toContain('肩寬胸厚的結實少年');
  expect(c).toContain('163 cm，修長纖細');
  expect(read('docs/STYLE_LOCK.md')).toContain('art-src-27');
 });
 it('立繪8幀小人內嵌、錨點重校',()=>{
  for(const id of ['kai','mio']){
   expect(HERO_PORTRAITS[id].startsWith('data:image/webp;base64,')).toBe(true);
   expect(HERO_MAP_SPRITES[id].startsWith('data:image/webp;base64,')).toBe(true);
   for(const f of ['idle','run1','run2','windup','strike','recovery','hurt','dodge'] as const)
     expect(HERO_ANIM[id][f]!.length,f).toBeGreaterThan(8000);
  }
  expect(CHARACTER_PORTRAIT_ANCHOR.kai.x).toBe(0.531);
  expect(CHARACTER_PORTRAIT_ANCHOR.mio.x).toBe(0.506);
 });
 it('戰鬥舞台蒼真高於澪約6%',()=>{
  expect(HEIGHT_FACTOR.kai).toBe(1.03); expect(HEIGHT_FACTOR.mio).toBe(0.97);
  const ratio=battleVisualHeight('kai',false)/battleVisualHeight('mio',false);
  expect(ratio).toBeGreaterThan(1.05); expect(ratio).toBeLessThan(1.08);
 });
});
