import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { ultStyleOf, shouldShowCutIn, GENERIC_CRIT_FX, BOSS_ULT_FX, cavalryChargePlan, heroSkillPlan, mioSkillPlan } from '../src/render/skillFx';
const chars = JSON.parse(readFileSync('data/characters.json','utf8'));
const byId = Object.fromEntries(chars.map((c:any)=>[c.id,c]));
describe('#25-A ultStyle三級分層',()=>{
  it('全員ultStyle齊全',()=>{ for(const c of chars){ expect(c.ultStyle).toBeTruthy(); expect(['generic','hero','boss']).toContain(c.ultStyle.tier); }});
  it('雜魚無Cut-in',()=>{ for(const id of ['soldier','brigand','enemy_archer','enemy_mage']){ expect(byId[id].ultStyle.tier).toBe('generic'); expect(shouldShowCutIn(byId[id])).toBe(false);} expect(GENERIC_CRIT_FX.redFlashMs).toBe(150); expect(GENERIC_CRIT_FX.hitstopMs).toBe(100);});
  it('Boss葛雷姆專屬Cut-in',()=>{ expect(byId.boss_garem.ultStyle.tier).toBe('boss'); expect(shouldShowCutIn(byId.boss_garem)).toBe(true); expect(BOSS_ULT_FX.chargeMs).toBe(240); expect(BOSS_ULT_FX.hitstopMs).toBe(150);});
  it('主角含莉瑟澪',()=>{ for(const id of ['kai','mio','nia','barton','sister_mio','lise']) expect(shouldShowCutIn(byId[id])).toBe(true);
    expect(heroSkillPlan('lise','炎紋爆裂')?.line).toContain('爆裂'); expect(mioSkillPlan('mio','月影')?.windupMs).toBe(220); expect(mioSkillPlan('mio','月影')?.hitstopMs).toBe(140);});
  it('楓cutinOffsetY下調',()=>{ expect(byId.nia.ultStyle.cutinOffsetY).toBeGreaterThan(0); });
  it('騎兵衝鋒距離+40~50%',()=>{ const p=cavalryChargePlan(400); expect(p.ratio).toBeGreaterThanOrEqual(1.4); expect(p.ratio).toBeLessThanOrEqual(1.5); });
  it('浮水印移入DEBUG',()=>{ const html=readFileSync('index.html','utf8'); expect(html).toContain('dbg-version'); expect(html).not.toContain('id="boot-version" style'); });
  it('ultStyleOf預設generic',()=>{ expect(ultStyleOf(null).tier).toBe('generic'); });
});
