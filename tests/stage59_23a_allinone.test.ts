import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { battleCanvasHeight, MIO_BATTLE_SCALE } from '../src/core/viewport';
import { rangedStrikeKind } from '../src/core/advanced';
import { MIO_MAP_SPRITE } from '../src/assets/mioAnim';
const read=(p:string)=>readFileSync(p,'utf8');
describe('#23-A-AllInOne',()=>{
  it('薙刀槍類射程嚴格1、說明同步、無2格劍氣',()=>{
    const w=loadGameData('chapter01').weapons.get('naginata')!;
    expect(w.type).toBe('lance'); expect(w.range).toEqual([1,1]);
    expect(w.note).toContain('槍類'); expect(w.note).toContain('射程1');
    expect(rangedStrikeKind(w,null)).toBe('projectile');
  });
  it('澪戰鬥縮放1.08x腳底貼地',()=>{
    expect(MIO_BATTLE_SCALE).toBe(1.08);
    expect(battleCanvasHeight('mio',false)).toBe(322); // #25 正規化 274*320/272
    expect(read('src/render/battleScene.ts')).toContain('img.anchor.set(0.5, 1)');
  });
  it('自產澪地圖小人base64內嵌零破圖',()=>{
    expect(MIO_MAP_SPRITE.startsWith('data:image/webp;base64,')).toBe(true); // #24-D docs版
    expect(MIO_MAP_SPRITE.length).toBeGreaterThan(10000);
  });
  it('據點栞放大1.75x漸層浮層、詳細三國背景、battle.ts無引用',()=>{
    const html=read('index.html');
    expect(html).toContain('width:122%!important');
    expect(html).toContain('linear-gradient(180deg,rgba(8,10,18,0)');
    expect(html).toContain('#23-A-Final 半身詳細頁');
    expect(read('src/main.ts')).not.toContain('assets/battle');
  });
});
