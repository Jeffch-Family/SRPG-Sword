import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame, checkVictory } from '../src/core/state';
import { HERO_SKILL_FX, heroSkillPlan, mioSkillPlan } from '../src/render/skillFx';
import { CHARACTER_PORTRAIT_ANCHOR, portraitStyle } from '../src/assets/portraits';
const read=(p:string)=>readFileSync(p,'utf8');
describe('#24-C',()=>{
  it('Ch1敗北：蒼真或澪任一HP歸零敗北',()=>{
    const data=loadGameData(); const st=createGame(data);
    expect((data.chapter.defeat as any).charIds).toEqual(['kai','mio']);
    expect(checkVictory(st)).toBeNull();
    const mio=st.units.find(u=>u.charId==='mio')!; mio.alive=false; mio.hp=0;
    expect(checkVictory(st)).toBe('defeat');
    const st2=createGame(data); const kai=st2.units.find(u=>u.charId==='kai')!; kai.alive=false;
    expect(checkVictory(st2)).toBe('defeat');
    const st3=createGame(data); st3.units.find(u=>u.charId==='nia')!.alive=false;
    expect(checkVictory(st3)).toBeNull();
    const main=read('src/main.ts');
    expect(main).toContain('蒼真或澪重傷撤退'); expect(main).toContain('強制出擊');
  });
  it('docs Ch1與實機一致16x12/10敵/無Turn6/鋼槍，結算邊境村落',()=>{
    const doc=read('docs/scripts/ch01_exile_dawn.md');
    expect(doc).toContain('16×12'); expect(doc).toContain('10 敵');
    expect(doc).toContain('無 Turn 6 援軍'); expect(doc).toContain('鋼槍');
    expect(doc).not.toContain('20×14');
    expect(read('data/dialogues/ch01_ending.json')).toContain('往北方的邊境村落前進');
  });
  it('四人必殺澪標準規格與台詞代表色',()=>{
    const lines={kai:'「裂空・連斬！」',nia:'「鷹眼・貫穿！」',barton:'「騎士突擊・破陣！」',sister_mio:'「聖光啊，降下審判！」'};
    for(const [id,line] of Object.entries(lines)){
      const plan=heroSkillPlan(id,'必殺')!;
      expect(plan.line).toBe(line); expect(plan.dimAlpha).toBe(0.40);
      expect(plan.windupMs).toBe(250); expect(plan.hitstopMs).toBe(120);
      expect(plan.phases).toHaveLength(3);
    }
    expect(HERO_SKILL_FX.sister_mio.flashAlpha).toBeLessThanOrEqual(0.30);
    expect(mioSkillPlan('mio','月影')).not.toBeNull(); // 澪不動
    const bs=read('src/render/battleScene.ts');
    expect(bs).toContain('heroSkillPlan'); expect(bs).toContain('十字連斬');
    expect(bs).toContain('破陣衝擊波');
    const main=read('src/main.ts'); expect(main).toContain('ult.quote'); expect(main).toContain('hero.speedCss');
  });
  it('Cut-in五官切片完整置中、速度線背景層',()=>{
    for(const id of ['kai','nia','barton','sister_mio','mio']){
      const a=CHARACTER_PORTRAIT_ANCHOR[id];
      const slice=42/(a.cutInWidthCqh*(1152/864));
      const top=(a.cutInPosY/100)*(1-slice); const at=(y:number)=>(y-top)/slice;
      expect(at(a.y),id+'眼').toBeGreaterThan(0.15); expect(at(a.y)).toBeLessThan(0.5);
      expect(at(a.y+0.065),id+'嘴').toBeLessThan(0.9);
      expect(at(a.y+0.085),id+'下巴').toBeLessThan(1);
    }
    expect(portraitStyle('kai','cutin')).toContain('--ci-x:53.1%'); // #24-E
    const html=read('index.html');
    expect(html).toContain('#cutin .ci-band .ci-speed,#cutin .ci-band .ci-mio-slash{z-index:0!important}');
    expect(html).toContain('#cutin .ci-band img.ci-img{position:absolute!important;z-index:1!important}');
  });
});
