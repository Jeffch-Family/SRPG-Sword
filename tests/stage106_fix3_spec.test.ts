import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
const read=(p:string)=>readFileSync(p,'utf8');
describe('fix3 規格定案全改',()=>{
 it('黑羽司聖劍造型表同步',()=>{
  expect(read('docs/APPEARANCE_EVOLUTION_42.md')).not.toContain('聖騎長槍');
  expect(read('docs/APPEARANCE_EVOLUTION_42.md')).toContain('帝國聖劍（敵方版');
  expect(read('docs/SKILLS_42.md')).not.toContain('windup舉槍、strike_low俯刺；必殺幀3：魔紋爆發/光槍');
 });
 it('防再發交叉核對鐵律入規格書',()=>{
  for(const f of ['docs/README.md','docs/STYLE_LOCK.md']){
   const s=read(f); expect(s).toContain('規格交叉核對鐵律');
   expect(s).toContain('已定案直接做'); expect(s).toContain('附衝突');
  }
 });
 it('焦土地圖底圖接入',()=>{
  expect(read('src/render/mapScene.ts')).toContain('bg_ch02_map.webp');
  expect(read('src/assets/ch02Art.ts')).toContain('bg_ch02_map.webp');
 });
});
