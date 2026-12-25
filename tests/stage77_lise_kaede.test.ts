import { describe,it,expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { HERO_PORTRAITS } from '../src/assets/heroPortraits';
import { HERO_ANIM,HERO_MAP_SPRITES } from '../src/assets/heroAnim';
import { CHARACTER_PORTRAIT_ANCHOR } from '../src/assets/portraits';
const read=(p:string)=>readFileSync(p,'utf8');
describe('莉瑟白皙膚色/楓破損學生服重製',()=>{
 it('docs取消深色皮膚、楓學生服肩甲',()=>{
  const c=read('docs/CHARACTERS_43.md');
  expect(c).toContain('正常白皙自然膚色'); expect(c).not.toContain('深色肌膚；');
  expect(c).toContain('破損現代學生服'); expect(c).toContain('單側銀色肩甲');
  expect(read('docs/STYLE_LOCK.md')).toContain('取消深色皮膚');
 });
 it('立繪8幀小人內嵌預載來源齊全、錨點重校',()=>{
  for(const id of ['nia','lise']){
   expect(HERO_PORTRAITS[id].startsWith('data:image/webp;base64,')).toBe(true);
   expect(HERO_MAP_SPRITES[id].startsWith('data:image/webp;base64,')).toBe(true);
   for(const f of ['idle','run1','run2','windup','strike','recovery','hurt','dodge'] as const)
     expect(HERO_ANIM[id][f]!.length,f).toBeGreaterThan(8000);
  }
  expect(CHARACTER_PORTRAIT_ANCHOR.nia.x).toBe(0.545);
  expect(CHARACTER_PORTRAIT_ANCHOR.lise.x).toBe(0.52);
 });
});
