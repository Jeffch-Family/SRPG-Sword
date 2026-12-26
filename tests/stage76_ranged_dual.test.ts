import { describe, it, expect } from 'vitest';
import { shouldDualBackground, shouldDualBackgroundPresentation, shouldPanPresentation, battlePresentation } from '../src/core/advanced';
import { loadGameData } from '../src/data/loader';
const data=loadGameData(); const w=(id:string)=>data.weapons.get(id) ?? null;
describe('遠程2格以上必2W全景Pan長距離（#26-A）',()=>{
  it('距離2/3同/異地形皆Pan不切dualBg，距離1不Pan、治療forceSingle不Pan',()=>{
    for(const d of [2,3]){ expect(shouldDualBackground(d,'plain','plain')).toBe(false);
      expect(shouldDualBackgroundPresentation(d,'forest','forest')).toBe(false);
      expect(shouldPanPresentation(d)).toBe(true); }
    expect(shouldDualBackground(1,'plain','forest')).toBe(false);
    expect(shouldPanPresentation(1)).toBe(false); expect(shouldPanPresentation(2,true)).toBe(false);
  });
  it('弓/魔法/飛投槍/手斧距離2/3皆ranged-pan',()=>{
    for(const id of ['iron_bow','fire_tome','javelin','hand_axe']){
      const wp=w(id); if(!wp) continue;
      for(const d of [2,3]) expect(battlePresentation(d,wp,'plain','plain'),id+d).toBe('ranged-pan');
    }
  });
});
