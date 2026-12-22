import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import {
  aliveForHp, casualtiesForHit, legionKindFor, legionPaletteFor,
  legionSideVisible, legionEnabled, LEGION_STORAGE_KEY, LEGION_FORMATION,
  LEGION_SPRITE_KEYS, LEGION_TINTS, legionSpriteKey, legionTintFor,
} from '../src/render/legionLayer';
import { LEGION_SPRITES } from '../src/assets/legionSprites';
const read = (p: string) => readFileSync(p, 'utf8');

describe('#09 5v5 小軍團：存活人數公式', () => {
  it('滿血5、半血3、殘血至少1、HP0為0', () => {
    expect(aliveForHp(30, 30)).toBe(5);
    expect(aliveForHp(15, 30)).toBe(3);
    expect(aliveForHp(1, 30)).toBe(1);
    expect(aliveForHp(0, 30)).toBe(0);
    expect(aliveForHp(24, 30)).toBe(4); // 80%
    expect(aliveForHp(6, 30)).toBe(1);  // 20%
  });
  it('#09景深：後排3 groundY-26~-18/60~65%/.72~.78，前排2 -12~-6/70~75%/.82~.88，錯落不對稱', () => {
    expect(LEGION_FORMATION).toHaveLength(5);
    for (const f of LEGION_FORMATION.slice(0, 3)) {
      expect(f.dy).toBeGreaterThanOrEqual(-26); expect(f.dy).toBeLessThanOrEqual(-18);
      expect(f.scale).toBeGreaterThanOrEqual(.60); expect(f.scale).toBeLessThanOrEqual(.65);
      expect(f.brightness).toBeGreaterThanOrEqual(.72); expect(f.brightness).toBeLessThanOrEqual(.78);
    }
    for (const f of LEGION_FORMATION.slice(3)) {
      expect(f.dy).toBeGreaterThanOrEqual(-12); expect(f.dy).toBeLessThanOrEqual(-6);
      expect(f.scale).toBeGreaterThanOrEqual(.70); expect(f.scale).toBeLessThanOrEqual(.75);
      expect(f.brightness).toBeGreaterThanOrEqual(.82); expect(f.brightness).toBeLessThanOrEqual(.88);
    }
    expect(new Set(LEGION_FORMATION.map(f => f.depth + f.jitter)).size).toBe(5); // 非複製方陣
    expect(new Set(LEGION_FORMATION.map(f => f.dy)).size).toBe(5);
  });
});

describe('#09 傷亡規則（嚴格對齊核心數值）', () => {
  it('MISS / 0傷害 0陣亡', () => {
    expect(casualtiesForHit(5, 0, 30, 30)).toBe(0);
    expect(casualtiesForHit(3, 0, 10, 30)).toBe(0);
  });
  it('HP歸0全陣亡', () => {
    expect(casualtiesForHit(5, 99, 0, 30)).toBe(5);
    expect(casualtiesForHit(2, 5, 0, 30)).toBe(2);
  });
  it('跨20%區間依 targetAlive 陣亡', () => {
    expect(casualtiesForHit(5, 12, 18, 30)).toBe(2); // 60% -> target 3
    expect(casualtiesForHit(5, 24, 6, 30)).toBe(4);  // 20% -> target 1
  });
  it('未跨區間象徵死1，主角活著至少留1護衛', () => {
    expect(casualtiesForHit(5, 2, 28, 30)).toBe(1);
    expect(casualtiesForHit(1, 2, 4, 30)).toBe(0); // alive=1 不提早全滅
  });
});

describe('#09 職業/陣營映射', () => {
  it('7種職業對應正確（classId優先、武器輔助）', () => {
    expect(legionKindFor('lord', 'sword')).toBe('sword');
    expect(legionKindFor('soldier', 'lance')).toBe('lance');
    expect(legionKindFor('knight', 'lance')).toBe('lance');
    expect(legionKindFor('cavalier', 'lance')).toBe('cavalry');
    expect(legionKindFor('archer', 'bow')).toBe('archer');
    expect(legionKindFor('mage', 'fire')).toBe('mage');
    expect(legionKindFor('cleric', 'staff')).toBe('cleric');
    expect(legionKindFor('fighter', 'axe')).toBe('axe');
    expect(legionKindFor('unknown', 'bow')).toBe('archer');
    expect(legionKindFor('unknown', 'staff')).toBe('cleric');
  });
  it('陣營配色：我方藍銀/帝國/山賊', () => {
    expect(legionPaletteFor('player', 'kai', 'lord')).toBe('player');
    expect(legionPaletteFor('enemy', 'soldier', 'soldier')).toBe('empire');
    expect(legionPaletteFor('enemy', 'brigand', 'fighter')).toBe('brigand');
  });
});

describe('#09 dualBg隔離與DEBUG開關', () => {
  it('雙背景只顯示當前鏡頭側，單背景雙方可見', () => {
    expect(legionSideVisible('attacker', true, 'attacker')).toBe(true);
    expect(legionSideVisible('defender', true, 'attacker')).toBe(false);
    expect(legionSideVisible('attacker', true, 'defender')).toBe(false);
    expect(legionSideVisible('defender', true, 'defender')).toBe(true);
    expect(legionSideVisible('attacker', false, 'defender')).toBe(true);
    expect(legionSideVisible('defender', false, 'attacker')).toBe(true);
  });
  it('srpg_legion_enabled 預設開、off才關閉', () => {
    expect(LEGION_STORAGE_KEY).toBe('srpg_legion_enabled');
    expect(legionEnabled({ getItem: () => null })).toBe(true);
    expect(legionEnabled({ getItem: () => 'on' })).toBe(true);
    expect(legionEnabled({ getItem: () => 'off' })).toBe(false);
  });
  it('battleScene圖層順序與低侵入鉤子、關閉不建立', () => {
    const bs = read('src/render/battleScene.ts');
    const iShade = bs.indexOf('this.root.addChild(shade)');
    const iLegion = bs.indexOf('this.root.addChild(this.legion.root)');
    const iFx = bs.indexOf('this.root.addChild(this.fx)');
    expect(iShade).toBeGreaterThan(-1);
    expect(iLegion).toBeGreaterThan(iShade); // shade -> legion -> fighters(addFighter) -> fx
    expect(iFx).toBeGreaterThan(iLegion);
    expect(bs).toContain('this.legion = legionEnabled() ? new LegionLayer() : null');
    for (const hook of ['legion?.volley', 'legion?.incoming', 'legion?.applyHit', 'legion?.applyMiss',
      'legion?.heal', 'legion?.victory', 'legion?.surge', 'legion?.setCameraSide', 'legion?.update'])
      expect(bs).toContain(hook);
    expect(read('index.html')).toContain('小軍團大亂鬥：開');
    expect(read('src/main.ts')).toContain("storage.setItem('srpg_legion_enabled'");
  });
  it('#09厚塗素材：10張透明WebP、職業映射、無Canvas手繪殘留', () => {
    expect(LEGION_SPRITE_KEYS).toHaveLength(10);
    for (const k of LEGION_SPRITE_KEYS) expect(LEGION_SPRITES[k]).toMatch(/^data:image\/webp;base64,/);
    expect(legionSpriteKey('sword', 'player')).toBe('ally_sword');
    expect(legionSpriteKey('cavalry', 'player')).toBe('ally_cavalry');
    expect(legionSpriteKey('cleric', 'player')).toBe('ally_cleric');
    expect(legionSpriteKey('lance', 'empire')).toBe('imp_lance');
    expect(legionSpriteKey('cavalry', 'empire')).toBe('imp_cavalry');
    expect(legionSpriteKey('axe', 'brigand')).toBe('bandit_axe');
    const ll = read('src/render/legionLayer.ts');
    for (const banned of ['ctx.arc', 'fillRect', 'drawSoldier', "createElement('canvas')", 'getContext'])
      expect(ll).not.toContain(banned);
    for (const pose of ["'idle'", "'charge'", "'attack'", "'dodge'", "'dead'"]) expect(ll).toContain(pose);
    expect(ll).toContain('frontlineX');
    expect(ll).toContain('breathPeriod'); // 獨立相位呼吸1.4~2s
    expect(ll).toContain('DEAD_ROT'); // 倒地75°
  });
  it('#09環境tint與對話隱藏', () => {
    expect(LEGION_TINTS).toEqual({ plain: 0xdcc8dc, fort: 0xc8bfd0, forest: 0xc0d4c8, bridge: 0xd6dce4 });
    expect(legionTintFor('plain', 1)).toBe(0xdcc8dc);
    expect(legionTintFor('forest', .75)).toBeLessThan(0xc0d4c8);
    const ll = read('src/render/legionLayer.ts');
    expect(ll).toContain('setDialogueHidden');
    expect(ll).toContain('this.root.visible = false');
    expect(read('src/render/battleScene.ts')).toContain('setLegionDialogueHidden');
    const main = read('src/main.ts');
    expect(main).toContain('battleScene?.setLegionDialogueHidden(true)');
    expect(main).toContain('battleScene?.setLegionDialogueHidden(false)');
  });
});
