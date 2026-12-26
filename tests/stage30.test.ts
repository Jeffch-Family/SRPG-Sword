import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { battleSides, facingForSide, groundYsForTerrain, groundYForSide, footOffsetYFor, standoffPx } from '../src/core/viewport';
const read=(p:string)=>readFileSync(p,'utf8');
describe('正式改名 異界流放戰記/異鄉義軍',()=>{
 it('title/標題/manifest/README/MediaSession',()=>{
  const html=read('index.html'), man=JSON.parse(read('public/manifest.json')), main=read('src/main.ts');
  expect(html).toContain('<title>異界流放戰記 — 第一章　邊境要塞突圍</title>');
  expect(html).toContain('<h1>異界流放戰記</h1>'); expect(html).toContain('第一章　邊境要塞突圍'); expect(html).not.toContain('（仮）'); expect(html).not.toContain('（暫定）');
  expect(man.name).toBe('異界流放戰記'); expect(man.short_name).toBe('異界流放戰記');
  expect(read('README.md')).toContain('# 異界流放戰記');
  expect(main).toContain('title: GAME_TITLE'); expect(main).toContain('artist: CHAPTER01_TITLE');
 });
 it('軍團顯示異鄉義軍，敵方/新招式名/存檔key保留，data/src無舊團名',()=>{
  const main=read('src/main.ts'), skills=read('data/skills.json'), save=read('src/core/save.ts');
  expect(main).not.toContain('蒼晶軍'); expect(main).toContain('異鄉義軍'); expect(main).not.toContain("'異鄉人'"); expect(main).toContain('帝國軍');
  expect(skills).toContain('裂空連斬'); expect(skills).toContain('破陣衝鋒');
  const chars=read('data/characters.json'); expect(chars).toContain('異鄉之劍'); expect(chars).toContain('誓約老騎士'); expect(chars).not.toContain('異鄉騎士團長');
  // 負向斷言字串本身除外：data/ 與 src/ 全域不得殘留舊團名
  for(const p of ['data/characters.json','data/skills.json','data/dialogues/chapter01.json','data/dialogues/ch01_boss.json','data/dialogues/ch01_ending.json','data/dialogues/ch02_boss.json','src/main.ts','src/render/battleScene.ts','src/core/combat.ts']) expect(read(p),p).not.toContain('蒼晶');
  expect(save).toContain('srpg-sword:save:'); // key前綴不動舊存檔有效
 });
});
describe('戰鬥固定站位/接地',()=>{
 it('敵左我右不隨攻守翻轉，補血治療者右',()=>{
  expect(battleSides('player','enemy')).toEqual({attacker:'right',defender:'left'});
  expect(battleSides('enemy','player')).toEqual({attacker:'left',defender:'right'});
  expect(battleSides('player','player')).toEqual({attacker:'right',defender:'left'});
  expect(facingForSide('left')).toBe(1); expect(facingForSide('right')).toBe(-1);
 });
 it('每背景left/rightGroundY，木橋水平甲板左右同高',()=>{
  const b=groundYsForTerrain('bridge'); expect(b.leftGroundY).toBe(b.rightGroundY); // #23-A-Fix
  expect((b.leftGroundY+b.rightGroundY)/2).toBe(542); // #23-A-Polish
  for(const t of ['plain','forest','fort','gate']) { const g=groundYsForTerrain(t); expect(g.leftGroundY).toBeGreaterThan(560); expect(g.rightGroundY).toBeGreaterThan(560); }
  expect(groundYForSide('bridge','left')).toBe(b.leftGroundY);
 });
 it('footOffsetY全角色有校正值，standoff依寬度',()=>{
  for(const id of ['kai','barton','nia','sister_mio','lise','soldier','brigand','enemy_archer','enemy_mage','boss_garem'])
    expect(footOffsetYFor(id)).toBe(0); // 量測bbox底貼齊
  expect(standoffPx({actorWidth:371,targetWidth:371,weaponType:'sword'})).toBe(127); // #14 步兵+28
  expect(standoffPx({actorMounted:true,weaponType:'lance'})).toBe(270);
 });
 it('battleScene用固定side/同錨點陰影，HUD同序',()=>{
  const bs=read('src/render/battleScene.ts'), main=read('src/main.ts');
  expect(bs).toContain('battleSides(attacker.faction, defender.faction)');
  expect(bs).toContain('groundYForSide(terrainId, side)');
  expect(main).toContain('battleSides(attacker.faction, defender.faction)');
 });
});
describe('地圖站位',()=>{
 it('anchor(0.5,0.88)/徽章收格/Y-sorting/城門石板',()=>{
  const ms=read('src/render/mapScene.ts');
  expect(ms).toContain('spr.anchor.set(0.5, 0.88)');
  expect(ms).toContain('sortableChildren = true'); expect(ms).toContain('c.zIndex = u.y * 10');
  expect(ms).toContain('gate-slab'); expect(ms).toContain('weapon.position.set(-21, -2)');
 });
});
describe('昨晚6大項回歸證據',()=>{
 it('蕾娜雙行/EXP時機/Debug僅我方/佔位清',()=>{
  const bs=read('src/render/battleScene.ts'), main=read('src/main.ts'), html=read('index.html');
  expect(bs).toContain('CRITICAL HEAL'); expect(main).toContain("playExpBar($('heal-exp')"); // #12治療共用EXP元件
  expect(main).toContain("selected?.faction === 'player'");
  expect(html).toContain('#stage.in-levelup #debug');
 });
 it('標題音樂pointerdown重試+靜音，公式(?)彈窗，再移動剩餘',()=>{
  const main=read('src/main.ts'), sfx=read('src/audio/sfx.ts');
  expect(main).toContain("title-screen').addEventListener('pointerdown'");
  expect(sfx).toContain('retryBgm'); expect(main).toContain('ud-formula-btn');
  expect(main).toContain('還可移動 ${remainingMov} 格'); // #22-v5 詳細頁刪地形剩餘字，再移動提示保留
 });
});
