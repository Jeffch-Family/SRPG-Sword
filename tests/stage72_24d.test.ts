import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { ANIM } from '../src/assets/anim';
import { SPRITES } from '../src/assets/sprites';
import { HERO_ANIM, HERO_MAP_SPRITES } from '../src/assets/heroAnim';
import { battleCanvasHeight, isMountedVisual, BARTON_BATTLE_SCALE, RENA_BATTLE_SCALE, MIO_BATTLE_SCALE } from '../src/core/viewport';
import { heroSkillPlan } from '../src/render/skillFx';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { completeCantoMove, movementRange } from '../src/core/grid';
const read = (p: string) => readFileSync(p, 'utf8');
const HERO = ['kai', 'nia', 'barton', 'sister_mio'];
const FRAMES = ['idle','run1','run2','windup','strike','recovery','hurt','dodge'];
describe('#24-D 主角群新8幀＋地圖小人', () => {
  it('四人8幀webp內嵌並覆蓋ANIM，敵軍幀不動', () => {
    for (const id of HERO) {
      expect(Object.keys(HERO_ANIM[id]).sort(), id).toEqual([...FRAMES, ...(id === 'barton' ? ['strike_low'] : [])].sort());
      for (const f of FRAMES) {
        expect(HERO_ANIM[id][f as keyof typeof HERO_ANIM[string]]!.startsWith('data:image/webp;base64,'), `${id}/${f}`).toBe(true);
        expect(ANIM[id][f as keyof typeof ANIM[string]]).toBe(HERO_ANIM[id][f as keyof typeof HERO_ANIM[string]]);
      }
    }
    expect(HERO_ANIM.barton.strike_low).toBe(HERO_ANIM.barton.strike); // 步兵化：舊騎馬俯刺以新strike代
    for (const id of ['lise','soldier','brigand','enemy_archer','enemy_mage','boss_garem'])
      expect(Object.keys(ANIM[id]), id).toHaveLength(8);
  });
  it('地圖小人190x240新圖覆蓋SPRITES四人，敵軍不動', () => {
    for (const id of HERO) {
      expect(HERO_MAP_SPRITES[id].startsWith('data:image/webp;base64,'), id).toBe(true);
      expect(SPRITES[id]).toBe(HERO_MAP_SPRITES[id]);
    }
    for (const id of ['lise','soldier','brigand','enemy_archer','enemy_mage','boss_garem'])
      expect(SPRITES[id].startsWith('data:image/webp;base64,'), id).toBe(true);
    expect(read('src/render/mapScene.ts')).toContain("u.charId === 'barton' ? 84"); // 巴頓地圖+5%
  });
  it('巴頓步兵化視覺+5%、蕾娜-3%、與澪協調；Canto邏輯不動', () => {
    expect(BARTON_BATTLE_SCALE).toBe(1.05); expect(RENA_BATTLE_SCALE).toBe(0.97); expect(MIO_BATTLE_SCALE).toBe(1.08);
    expect(battleCanvasHeight('barton', false)).toBe(288);
    expect(battleCanvasHeight('sister_mio', false)).toBe(266);
    expect(battleCanvasHeight('kai', false)).toBe(274);
    expect(battleCanvasHeight('mio', false)).toBe(296);
    expect(isMountedVisual('barton', 'cavalier', 'mounted')).toBe(false); // 視覺步兵化
    expect(isMountedVisual('soldier', 'cavalier', 'mounted')).toBe(true); // 通用騎乘判定不動
    const data = loadGameData(); const state = createGame(data, 72);
    const barton = state.units.find((u) => u.charId === 'barton')!;
    expect(data.classes.get(barton.classId)?.movType).toBe('mounted'); // 職業不動
    expect(barton.mov).toBe(7);
    barton.x = 2; barton.y = 11; barton.acted = false;
    const dest = movementRange(data, data.chapter, state.units, barton, 7).get('3,11')!;
    expect(completeCantoMove(barton, dest)).toEqual({ acted: true, mode: 'idle' }); // Canto再移動不動
  });
  it('必殺三段銜接新幀windup/strike派發＋預載含新幀', () => {
    for (const id of HERO) expect(heroSkillPlan(id, '必殺')!.phases).toHaveLength(3);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('HERO_ANIM'); // 預載Promise.all含新幀
    expect(bs).toContain('Promise.all([...urls]');
    expect(bs).toContain("else this.setFrame(actor, 'windup')"); // 蓄力（含步兵巴頓）
    expect(bs).toContain("this.setFrame(actor, i === 1 ? 'windup' : 'strike')"); // 蒼真連斬
    expect(bs).toContain("this.setFrame(actor, 'strike');\n    sfx.arrowRelease(true)"); // 楓放箭
    expect(bs).toContain("mountedStrikeFrame(true, target.mounted, !!actor.frames.strike_low)"); // 巴頓接觸strike(=strike_low)
    expect(bs).toContain("this.setFrame(actor, 'strike'); // 法杖揮下"); // 蕾娜揮杖
    expect(bs).toContain("if (kind==='knight' && actor.mounted) sfx.horse()"); // 步兵巴頓無馬蹄音
  });
});
