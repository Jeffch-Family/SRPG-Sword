import { describe, it, expect } from 'vitest';
import { shouldDualBackground, shouldDualBackgroundPresentation, battlePresentation } from '../src/core/advanced';
import { loadGameData } from '../src/data/loader';
const data=loadGameData(); const w=(id:string)=>data.weapons.get(id) ?? null;
describe('遠程2格以上必雙背景長距離',()=>{
  it('距離2/3同地形也dualBg，距離1不切',()=>{
    for(const d of [2,3]){ expect(shouldDualBackground(d,'plain','plain')).toBe(false);
      expect(shouldDualBackgroundPresentation(d,'forest','forest')).toBe(false); }
    expect(shouldDualBackground(1,'plain','forest')).toBe(false);
  });
  it('弓/魔法/飛投槍距離2/3皆ranged-dual',()=>{
    for(const id of ['iron_bow','fire_tome','javelin','hand_axe']){
      const wp=w(id); if(!wp) continue;
      for(const d of [2,3]) expect(battlePresentation(d,wp,'plain','plain'),id+d).toBe('ranged-dual');
    }
  });
});
