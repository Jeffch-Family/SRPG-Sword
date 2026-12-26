import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { forecast } from '../src/core/combat';
const read=(p:string)=>readFileSync(p,'utf8');
describe('#05 forecast地形歸屬',()=>{
 it('平地打森林：計算用守方森林，mods own=平地 target=森林；不能反擊仍有守方地形資料',()=>{
  const data=loadGameData(); const st=createGame(data,42);
  const nia=st.units.find(u=>u.uid==='nia')!; const foe=st.units.find(u=>u.uid==='soldier_1')!;
  nia.x=1;nia.y=5; foe.x=2;foe.y=5; // 平地->森林, 弓距離1? nia bow range2 so use kai
  const kai=st.units.find(u=>u.uid==='kai')!; kai.x=1;kai.y=5;
  const f=forecast(data,data.chapter,kai,foe);
  expect(f.attacker.mods).toMatchObject({ownTerrainName:'平地',ownTerrainAvoid:0,ownTerrainDef:0,targetTerrainName:'森林',targetTerrainAvoid:20,targetTerrainDef:1});
  expect(f.defender?.mods).toMatchObject({ownTerrainName:'森林',ownTerrainAvoid:20,ownTerrainDef:1,targetTerrainName:'平地'});
 });
 it('平地打橋：own平地 target橋；UI面板顯示自己地形且不能反擊仍顯示',()=>{
  const data=loadGameData(); const st=createGame(data,42);
  const nia=st.units.find(u=>u.uid==='nia')!; const foe=st.units.find(u=>u.uid==='enemy_archer_1')!;
  nia.x=2;nia.y=6; foe.x=4;foe.y=6; // (2,6)平地? row6 ppffbb: x2 forest; use x0 plain dist4 no. place nia 3,6 forest... choose bridge foe 4,6, nia 4,4 river? use kai melee bridge
  const kai=st.units.find(u=>u.uid==='kai')!; kai.x=3;kai.y=6; foe.x=4;foe.y=6;
  const f=forecast(data,data.chapter,kai,foe);
  expect(f.attacker.mods?.targetTerrainName).toBe('橋');
  expect(f.defender).toBeNull(); // 弓貼臉不能反擊
  const main=read('src/main.ts');
  expect(main).toContain('ownTerr = terrainAt(data, data.chapter, u.x, u.y)');
  expect(main).toContain('不能反擊</div>${terrainDiv}');
 });
 it('Cut-in右緣/DEBUG inspected/更名/台詞/Pan全程投射/遮罩/staff',()=>{
  const html=read('index.html'), main=read('src/main.ts'), bs=read('src/render/battleScene.ts');
  expect(html).toContain('#cutin .ci-band .ci-edge,#cutin .ci-band .ci-tint{display:none!important}');
  expect(html).toContain('rgba(2,6,18,.78)');
  expect(main).toContain('inspectedUnit = u');
  expect(main).toContain("inspected?.faction === 'player' ? inspected : null");
  expect(read('src/core/detail.ts')).toContain("w?.type === 'staff' ? `+${healAmountForWeapon(u, w)}`");
  expect(read('src/render/skillFx.ts')).toContain('炎紋啊，爆裂吧！'); // #20咒文移skillFx chantTextFor expect(bs).not.toContain('爆ぜよ'); expect(bs).not.toContain('轟け'); expect(bs).not.toContain('切り裂け'); expect(bs).not.toContain('集え');
  expect(bs).toContain('Math.max(PROJECTILE_FX.flightMs - 60, magic.flightMs)'); // #26-A 魔法全程飛行放慢可跟隨（廢入畫段）
  expect(bs).toContain('panFlightMs(baseMs, x1 - x0, isBow ? 4.2 : 3.4)'); // 全景飛行時長下限
  expect(bs).toContain('panCamXAt(x0, x1, k, W)'); expect(bs).not.toContain('projectileEnter');
  expect(read('data/characters.json')).toContain('"name": "蕾娜"');
  expect(read('data/characters.json')).not.toContain('米歐');
 });
});
