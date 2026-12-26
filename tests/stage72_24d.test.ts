import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { ANIM } from '../src/assets/anim';
import { SPRITES } from '../src/assets/sprites';
import { HERO_ANIM, HERO_MAP_SPRITES } from '../src/assets/heroAnim';
import { MIO_ANIM, MIO_MAP_SPRITE } from '../src/assets/mioAnim';
import { battleCanvasHeight, isMountedVisual } from '../src/core/viewport';
import { heroSkillPlan, mioSkillPlan } from '../src/render/skillFx';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { completeCantoMove, movementRange } from '../src/core/grid';
const read = (p: string) => readFileSync(p, 'utf8');
const HERO = ['kai','mio','nia','barton','sister_mio'];
const FRAMES = ['idle','run1','run2','windup','strike','recovery','hurt','dodge'];
describe('#24-D docs版5人8幀＋地圖小人', () => {
  it('5人8幀webp內嵌覆蓋ANIM（含澪），敵軍不動，巴頓strike_low+run3/run4共11幀', () => {
    for (const id of HERO) {
      expect(Object.keys(HERO_ANIM[id]).sort(), id).toEqual([...FRAMES, ...(id === 'barton' ? ['strike_low', 'run3', 'run4'] : [])].sort());
      for (const f of FRAMES) {
        const v = HERO_ANIM[id][f as keyof typeof HERO_ANIM[string]]!;
        expect(v.startsWith('data:image/webp;base64,'), `${id}/${f}`).toBe(true);
        expect(ANIM[id][f as keyof typeof ANIM[string]]).toBe(v);
      }
      expect(SPRITES[id]).toBe(HERO_MAP_SPRITES[id]);
      expect(HERO_MAP_SPRITES[id].startsWith('data:image/webp;base64,'), id).toBe(true);
    }
    expect(HERO_ANIM.barton.strike_low).toBe(HERO_ANIM.barton.windup);
    for (const f of ['run3', 'run4'] as const) { // #26-A 騎兵4幀奔跑
      expect(HERO_ANIM.barton[f]?.startsWith('data:image/webp;base64,'), f).toBe(true);
      expect(ANIM.barton[f]).toBe(HERO_ANIM.barton[f]);
    }
    expect(Object.keys(MIO_ANIM).sort()).toEqual(Object.keys(HERO_ANIM.mio).sort()); expect(MIO_MAP_SPRITE).toBe('assets/map/mio.webp'); // #26-B runtime外部、源表幀名一致
    for (const id of ['lise','soldier','brigand','enemy_archer','enemy_mage','boss_garem']) {
      expect(Object.keys(ANIM[id]), id).toHaveLength(8);
      expect(SPRITES[id].startsWith('data:image/webp;base64,'), id).toBe(true);
    }
    const hero = read('src/assets/heroAnim.ts');
    for (const kw of ['深炭黑偏冷藍','深靛藍','紅白巫女','亮栗棕','鮮紅圍巾','鐵灰混白','戰馬','藍白修女袍'])
      expect(hero.includes(kw), kw).toBe(true);
  });
  it('巴頓騎乘視覺/Canto不動，身高比例畫布', () => {
    expect(isMountedVisual('barton', 'cavalier', 'mounted')).toBe(true);
    expect(battleCanvasHeight('barton', true)).toBe(445);
    expect(battleCanvasHeight('kai', false)).toBe(289); // #25 正規化 274*320/301
    expect(battleCanvasHeight('mio', false)).toBe(273); // #25 正規化
    const data = loadGameData(); const state = createGame(data, 72);
    const barton = state.units.find((u) => u.charId === 'barton')!;
    expect(data.classes.get(barton.classId)?.movType).toBe('mounted'); expect(barton.mov).toBe(7);
    barton.x = 2; barton.y = 11; barton.acted = false;
    const dest = movementRange(data, data.chapter, state.units, barton, 7).get('3,11')!;
    expect(completeCantoMove(barton, dest)).toEqual({ acted: true, mode: 'idle' });
  });
  it('必殺三段銜接新幀windup/strike＋預載含新幀', () => {
    for (const id of ['kai','nia','barton','sister_mio']) expect(heroSkillPlan(id, '必殺')!.phases).toHaveLength(3);
    expect(mioSkillPlan('mio', '月影')!.phases).toHaveLength(3);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('...Object.values(HERO_ANIM)');
    expect(bs).toContain('Promise.all([...urls]');
    expect(bs).toContain("this.setFrame(actor, i === 1 ? 'windup' : 'strike')"); // 蒼真
    expect(bs).toContain("this.setFrame(actor, 'strike');\n    this.bowRecoil(actor);"); // 楓
    expect(bs).toContain("mountedStrikeFrame(true, target.mounted, !!actor.frames.strike_low)"); // 巴頓
    expect(bs).toContain("this.setFrame(actor, 'strike'); // 法杖揮下"); // 蕾娜
    expect(bs).toContain("this.setFrame(actor, 'windup'); sfx.charge();"); // 澪月影蓄力
  });
});
