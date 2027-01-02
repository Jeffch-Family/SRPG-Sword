import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { resolveCombat } from '../src/core/combat';
import { CHARACTER_PORTRAIT_ANCHOR, portraitStyle } from '../src/assets/portraits';
import { MAGIC_FLASH, MIO_BATTLE_SCALE, battleCanvasHeight } from '../src/core/viewport';
const read=(p:string)=>readFileSync(p,'utf8');
describe('#23-B-Complete',()=>{
  it('DEBUG checkbox可點（pointer-events覆寫）且force必中必爆Cut-in我方敵方',()=>{
    const html=read('index.html');
    expect(html).toContain('#debug-body label,#debug-body input{pointer-events:auto!important}');
    expect(html).toContain('id="dbg-skill"');
    const data=loadGameData(); const state=createGame(data,42);
    const kai=state.units.find(u=>u.charId==='kai')!; const foe=state.units.find(u=>u.faction==='enemy'&&!u.isBoss)!;
    kai.x=foe.x-1; kai.y=foe.y; foe.hp=999; foe.maxHp=999; kai.hp=999; kai.maxHp=999;
    const missRng={roll100:()=>0} as never; // 必中驗技能/Cut-in必發
    const r=resolveCombat(data,data.chapter,kai,foe,missRng,{forceSkill:true});
    expect(r.events[0].hit).toBe(true); expect(r.events[0].skillName).toBeTruthy(); expect(r.events[0].cutIn).toBe(true);
    const r2=resolveCombat(data,data.chapter,foe,kai,missRng,{forceSkill:true});
    expect(r2.events[0].hit).toBe(true); expect(r2.events[0].skillName).toBeTruthy(); expect(r2.events[0].cutIn).toBe(true);
  });
  it('栞1.22x置中頭頂留白、五介面臉裁切頭頂到胸口',()=>{
    const html=read('index.html');
    expect(html).toContain('width:122%!important'); expect(html).toContain('object-position:50% 8%!important');
    expect(html).toContain('transform:none!important;margin:0 auto!important');
    for(const [id,f] of Object.entries(CHARACTER_PORTRAIT_ANCHOR)){
      const m=portraitStyle(id,'face').match(/inset\(([\d.]+)% ([\d.]+)% ([\d.]+)% ([\d.]+)%\)/)!;
      const top=+m[1], bottom=100-+m[3];
      expect(top,`${id}頭頂`).toBeLessThanOrEqual(f.y*100);
      expect(bottom,`${id}胸口`).toBeGreaterThanOrEqual(f.y*100+18);
      expect(bottom-top,`${id}裁高`).toBeGreaterThanOrEqual(28);
      expect(bottom-top).toBeLessThanOrEqual(40);
    }
    const main=read('src/main.ts');
    for(const v of ["'face'","'bust'","'cutin'"]) expect(main).toContain(`portraitStyle(`);
    expect(main).toContain("portraitStyle(u.charId, 'bust')"); // 戰前預覽
    expect(main).toContain("faceCropFor(m.charId, spriteTierForUnit(m))"); // 出擊成員
  });
  it('澪1.08x、8幀並行預載decode快取、火閃光降曝且廢閃爆切鏡',()=>{
    expect(MIO_BATTLE_SCALE).toBe(1.08); expect(battleCanvasHeight('mio',false)).toBe(273); // #25 正規化
    const bs=read('src/render/battleScene.ts');
    expect(bs).toContain('Promise.all([...urls]'); expect(bs).toContain('MIO_ANIM');
    expect(bs).toContain('texPromises'); expect(bs).toContain('Object.entries(sheet).map(async');
    expect(read('src/render/mapScene.ts')).toContain('img.decode()');
    expect(MAGIC_FLASH.peakAlpha).toBeGreaterThanOrEqual(0.25);
    expect(MAGIC_FLASH.peakAlpha).toBeLessThanOrEqual(0.35);
    expect(bs).not.toContain('MAGIC_FLASH.peakAlpha'); // #26-A 廢閃爆切鏡（常數降曝規格如上）
    expect(bs).toContain('this.flash = new Graphics().rect(-W * .2, -H * .2, W * 2.4, H * 1.4)'); // 閃光覆蓋2W全景
    expect(bs).toContain("this.flash.alpha = 0; this.flash.label = 'magicFlash'"); // 預設不遮戰場
  });
});
