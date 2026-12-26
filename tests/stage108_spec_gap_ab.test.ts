import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { createGame, checkVictory, applyReinforcements, startPlayerTurn } from '../src/core/state';
import { shioriBriefing } from '../src/core/prepHall';
const read=(p:string)=>readFileSync(p,'utf8'); const json=(p:string)=>JSON.parse(read(p));
describe('stage108 規格缺漏A+B全採建議',()=>{
 it('B1/B2 Ch02 rescue_escape+黑羽Turn5+火地形',()=>{
  const ch=json('data/chapters/chapter02.json');
  expect(ch.victory).toMatchObject({type:'rescue_escape',surviveTurns:10,rescueCharId:'ren'});
  expect(ch.enemies.some((e:any)=>e.characterId==='tsukasa')).toBe(false);
  expect(ch.events.find((e:any)=>e.turn===5).units[0].characterId).toBe('tsukasa');
  expect(ch.map.legend.x).toBe('fire');
  const data=loadGameData('chapter02'); setChapter(data,'chapter02');
  const st=createGame(data,1); applyReinforcements(st);
  expect(checkVictory(st)).toBeNull(); // 蓮未脫出
  for(const u of st.units.filter(u=>u.faction==='player'&&u.alive)) u.x=1;
  expect(checkVictory(st)).toBe('victory'); // 全軍西側脫出
 });
 it('B1火地形-3保底1+B3城門不回血',()=>{
  const terr=json('data/terrain.json');
  expect(terr.find((t:any)=>t.id==='gate').healPercent).toBe(0);
  expect(terr.find((t:any)=>t.id==='fire').damagePerTurn).toBe(3);
  const data=loadGameData('chapter02'); setChapter(data,'chapter02');
  const st=createGame(data,1); const kai=st.units.find(u=>u.charId==='kai')!;
  kai.x=9; kai.y=5; kai.hp=10; startPlayerTurn(st); expect(kai.hp).toBe(7);
  kai.hp=2; startPlayerTurn(st); expect(kai.hp).toBe(1);
 });
 it('B4軍議勿近身提示',()=>{
  expect(shioriBriefing('第二章',6,7,['蒼真'],'chapter02').lines.join('')).toContain('勿近身');
  expect(shioriBriefing('第一章',5,5,['蒼真'],'chapter01').lines.join('')).not.toContain('勿近身');
 });
 it('A組文件補齊',()=>{
  expect(read('docs/CHARACTERS_43.md')).toContain('性別／瞳色登記');
  expect(read('docs/APPEARANCE_EVOLUTION_42.md')).toContain('沿用 T1 造型');
  expect(read('docs/WEAPON_STYLE.md')).toContain('副武器造型登記');
  expect(read('docs/CLASSES_27.md')).toContain('troubadour');
  expect(json('data/classes.json').some((c:any)=>c.id==='troubadour'&&c.baseMov===7)).toBe(true);
  expect(read('docs/BATTLE_QUOTES_27.md')).toContain('「鷹眼・貫穿！」');
  expect(read('docs/SPEC_AUTHORITY_INDEX.md')).toContain('rescue_escape');
 });
});
