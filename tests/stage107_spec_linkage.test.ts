import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync, readdirSync } from 'node:fs';
const read=(p:string)=>readFileSync(p,'utf8');
const json=(p:string)=>JSON.parse(read(p));
describe('stage107 規格聯動防再發',()=>{
 it('單一權威索引存在且README引用+核對清單',()=>{
  const idx=read('docs/SPEC_AUTHORITY_INDEX.md');
  for(const k of ['單一權威表','施工前核對清單','已知衝突登記','WEAPONS_SPEC','STYLE_LOCK','已定案直接做']) expect(idx).toContain(k);
  expect(read('docs/README.md')).toContain('SPEC_AUTHORITY_INDEX');
 });
 it('黑羽司聖劍跨文件與data一致',()=>{
  expect(read('docs/APPEARANCE_EVOLUTION_42.md')).toContain('帝國聖劍（敵方版');
  expect(read('docs/WEAPONS_SPEC.md')).toContain('imperial_holy_sword');
  const ch=json('data/chapters/chapter02.json');
  const boss=ch.events.flatMap((e:any)=>e.units??[]).find((e:any)=>e.characterId==='tsukasa');
  expect(boss.inventory).toContain('imperial_holy_sword');
  const w=json('data/weapons.json').find((x:any)=>x.id==='imperial_holy_sword');
  expect(w?.type).toBe('sword');
 });
 it('地圖小人比例與焦土定案',()=>{
  expect(read('docs/STYLE_LOCK.md')).toContain('3.5–4 頭身');
  expect(json('data/chapters/chapter02.json').title).toContain('焦土與叛旗');
 });
 it('角色武器ID存在於weapons.json(道具除外)',()=>{
  const ids=new Set(json('data/weapons.json').map((w:any)=>w.id));
  const items=new Set(['vulnerary','guardian_charm']);
  for(const c of json('data/characters.json'))
   for(const i of c.inventory??[]) if(!items.has(i)) expect(ids.has(i),`${c.id}:${i}`).toBe(true);
 });
 it('廢棄地名霧嶺不得出現在data/src',()=>{
  const walk=(d:string):string[]=>readdirSync(d,{withFileTypes:true}).flatMap((e:any)=>e.isDirectory()?walk(`${d}/${e.name}`):[`${d}/${e.name}`]);
  for(const f of [...walk('data'),...walk('src')].filter(f=>/\.(json|ts)$/.test(f)))
   expect(read(f),f).not.toContain('霧嶺');
 });
});
