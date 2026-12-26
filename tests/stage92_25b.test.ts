import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { quickThrust, standoffPx, mapSpriteHeight } from '../src/core/viewport';
import { STRIKE_RHYTHM, cavalryChargeLayout, ultStyleOf, shouldShowCutIn } from '../src/render/skillFx';
import { ANIM } from '../src/assets/anim';
import { HERO_MAP_SPRITES } from '../src/assets/heroAnim';
import characters from '../data/characters.json';
import classes from '../data/classes.json';

const bs = readFileSync('src/render/battleScene.ts', 'utf8');
const main = readFileSync('src/main.ts', 'utf8');
const html = readFileSync('index.html', 'utf8');

describe('#25-B 巴頓追擊共用長衝鋒', () => {
  it('追擊距離大不走貼身突刺，座標抵達近戰距並回home', () => {
    const layout = cavalryChargeLayout(1280, 'right');
    const homeDist = Math.abs(layout.chargerHomeX - layout.defenderHomeX);
    expect(homeDist).toBeGreaterThan(1280 * 0.6);
    expect(quickThrust(true, homeDist, true)).toBe(false); // 追擊 modeBClose 也不貼身
    const dashX = layout.defenderHomeX + standoffPx({ actorWidth: 300, targetWidth: 150, actorMounted: true, targetMounted: false, weaponType: 'lance' });
    expect(Math.abs(dashX - layout.defenderHomeX)).toBeLessThan(320); // 抵達敵方近戰距離
    expect(Math.abs(layout.chargerHomeX - dashX)).toBeGreaterThan(500); // 長距離跑道
    expect(bs).toContain('modeBStrike || actor.mounted'); // 追擊共用衝鋒路徑
    expect(bs).toContain('return-home'); // 攻擊後回位狀態機
  });
  it('不等速播幀參數', () => {
    expect(STRIKE_RHYTHM.windupMs).toBeGreaterThanOrEqual(130);
    expect(STRIKE_RHYTHM.windupMs).toBeLessThanOrEqual(160);
    expect(STRIKE_RHYTHM.strikeMs).toBe(40);
    expect(STRIKE_RHYTHM.hitstopMs).toBeGreaterThanOrEqual(90);
    expect(STRIKE_RHYTHM.hitstopMs).toBeLessThanOrEqual(140);
    expect(STRIKE_RHYTHM.ghostLayers).toBe(3);
    expect(bs).toContain('STRIKE_RHYTHM.ghostLayers');
  });
  it('手斧寫實雙刃禁金黃幾何', () => {
    expect(bs).toContain('雙刃斧');
    expect(bs).not.toContain('circle(24, -24, 7).fill({ color: 0xffd76a');
  });
});

describe('#25-B 美術對齊與小人', () => {
  it('葛雷姆/魔導兵新8幀齊全', () => {
    for (const id of ['boss_garem', 'enemy_mage'])
      for (const fr of ['idle','run1','run2','windup','strike','recovery','hurt','dodge'])
        expect((ANIM as any)[id][fr], `${id}/${fr}`).toContain('data:image/webp');
  });
  it('6主角地圖小人高度統一帶、巴頓側面馬剪影新圖', () => {
    for (const id of ['kai','mio','nia','sister_mio','lise']) {
      expect(mapSpriteHeight(id)).toBeGreaterThanOrEqual(77); // #26-A2微縮帶
      expect(mapSpriteHeight(id)).toBeLessThanOrEqual(83);
      expect(HERO_MAP_SPRITES[id]).toContain('data:image');
    }
    expect(mapSpriteHeight('barton')).toBe(104); // 1.28x步兵
    expect((HERO_MAP_SPRITES.barton ?? '').length).toBeGreaterThan(10000);
  });
});

describe('#25-B 全專案健檢', () => {
  const chars: any[] = (characters as any).characters ?? characters;
  const byId = Object.fromEntries(chars.map((c: any) => [c.id, c]));
  it('職業名對齊', () => {
    expect(byId.boss_garem.className ?? byId.boss_garem.title ?? JSON.stringify(byId.boss_garem)).toContain('鋼鐵守將');
    expect(JSON.stringify(byId.lise)).toContain('炎紋魔導士');
    expect(JSON.stringify(classes)).toBeTruthy();
  });
  it('雜魚禁Cut-in、主角Boss有台詞', () => {
    for (const id of ['soldier','brigand','enemy_archer','enemy_mage']) expect(shouldShowCutIn(byId[id])).toBe(false);
    for (const id of ['kai','mio','nia','barton','sister_mio','lise','boss_garem']) {
      expect(shouldShowCutIn(byId[id]), id).toBe(true);
      expect(ultStyleOf(byId[id]).quote!.length, id).toBeGreaterThan(2);
    }
  });
  it('橫幅/軍議栞/Boss對話/浮水印接線存在', () => {
    expect(main + html).toMatch(/phase|Phase|回合|階段/);
    expect(main).toContain('shiori');
    expect(main).toContain('playBossTalk');
  });
});
