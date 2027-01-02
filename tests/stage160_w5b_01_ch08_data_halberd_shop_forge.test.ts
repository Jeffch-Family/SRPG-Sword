import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { triangleBonus } from '../src/core/combat';
import { craftRecipe, dismantleWeapon } from '../src/core/forge';
import { newCampaign } from '../src/core/campaign';
import { shouldHidePromotionTrack } from '../src/core/detail';
import { effectiveReqWlv } from '../src/core/growth';

describe('W5B-01: Ch.08 基礎資料（4 新職、9 新武器／halberd tags、silver_naginata 鍛冶、chapter08 商店）', () => {
  it('補齊 wyvern_rider / paladin / marshal（步行重甲）/ refugee 4 個新職業', () => {
    const data = loadGameData('chapter01');
    const wyvern = data.classes.get('wyvern_rider');
    expect(wyvern?.movType).toBe('flying');
    expect(wyvern?.baseMov).toBe(7);
    expect(wyvern?.usableWeapons).toEqual(['axe', 'lance']);
    expect(wyvern?.traits).toEqual(['flying', 'dragon']);

    const paladin = data.classes.get('paladin');
    expect(paladin?.movType).toBe('mounted');
    expect(paladin?.baseMov).toBe(7);
    expect(paladin?.usableWeapons).toEqual(['lance', 'sword']);
    expect(paladin?.traits).toEqual(['mounted']);

    // 確認 3 選項 A：蓋烏斯 marshal 為步行重甲大元帥
    const marshal = data.classes.get('marshal');
    expect(marshal?.movType).toBe('armored');
    expect(marshal?.baseMov).toBe(5);
    expect(marshal?.usableWeapons).toEqual(['lance', 'sword']);
    expect(marshal?.traits).toEqual(['armored']);

    const refugee = data.classes.get('refugee');
    expect(refugee?.movType).toBe('foot');
    expect(refugee?.baseMov).toBe(2);
    expect(refugee?.usableWeapons).toEqual([]);
    expect(shouldHidePromotionTrack({ classId: 'refugee' })).toBe(true);
  });

  it('9 把 Ch.08 新武器數值與 Q2 選項 A（halberd 歸類 lance＋tags:[halberd]）皆正確', () => {
    const data = loadGameData('chapter01');
    const expected = {
      sky_halberd: { type: 'lance', tags: ['halberd'], might: 15, hit: 85, crit: 10, weight: 10, range: [1, 1], uses: 35, rankReq: 'B', reqWlv: 8, price: 0, effectiveAgainst: ['mounted'] },
      steel_halberd: { type: 'lance', tags: ['halberd'], might: 14, hit: 75, crit: 5, weight: 12, range: [1, 1], uses: 25, rankReq: 'B', reqWlv: 8, price: 2000, effectiveAgainst: ['mounted'] },
      scorched_fire_chain: { type: 'fire', element: 'fire', might: 14, hit: 80, crit: 15, weight: 8, range: [1, 2], uses: 35, rankReq: 'B', reqWlv: 8, price: 0, exclusiveCharId: 'homura', magic: true },
      beast_bone_axe: { type: 'axe', might: 15, hit: 65, crit: 10, weight: 13, range: [1, 1], uses: 25, rankReq: 'B', reqWlv: 8, price: 2400 },
      imperial_heavy_lance: { type: 'lance', might: 17, hit: 85, crit: 10, weight: 12, range: [1, 1], uses: 40, rankReq: 'A', reqWlv: 11, price: 0, exclusiveCharId: 'gaius' },
      silver_wind_tome: { type: 'wind', element: 'wind', might: 10, hit: 90, crit: 10, weight: 6, range: [1, 2], uses: 25, rankReq: 'B', reqWlv: 8, price: 2400, effectiveAgainst: ['flying'], magic: true },
      radiance_tome: { type: 'light', element: 'light', might: 12, hit: 90, crit: 10, weight: 7, range: [1, 2], uses: 25, rankReq: 'B', reqWlv: 8, price: 2400, effectiveAgainst: ['undead', 'demon'], magic: true },
      silver_naginata: { type: 'lance', tags: ['naginata'], might: 12, hit: 85, crit: 15, weight: 6, range: [1, 1], uses: 30, rankReq: 'B', reqWlv: 8, price: 2600, effectiveAgainst: ['mounted'] },
      brave_bow: { type: 'bow', might: 10, hit: 80, crit: 20, weight: 7, range: [2, 2], uses: 25, rankReq: 'C', reqWlv: 6, price: 2200, effectiveAgainst: ['flying'] },
    } as const;

    for (const [id, spec] of Object.entries(expected)) {
      const w = data.weapons.get(id);
      expect(w, `missing weapon ${id}`).toBeDefined();
      for (const [k, v] of Object.entries(spec)) {
        expect(w![k as keyof typeof w], `${id}.${k}`).toEqual(v);
      }
    }

    // sky_halberd 與 beast_bone_axe 不鎖 exclusiveCharId（供羅蘭與巴爾托掉落共用）
    expect(data.weapons.get('sky_halberd')?.exclusiveCharId).toBeUndefined();
    expect(data.weapons.get('beast_bone_axe')?.exclusiveCharId).toBeUndefined();
    expect(effectiveReqWlv(data.weapons.get('imperial_heavy_lance')!)).toBe(14);

    // 不動全作相剋規則下，halberd 以 type:'lance' 自然享有槍剋劍優勢
    const sky = data.weapons.get('sky_halberd')!;
    const steelHalberd = data.weapons.get('steel_halberd')!;
    const ironSword = data.weapons.get('iron_sword')!;
    expect(triangleBonus(sky.type, ironSword.type)).toEqual({ hit: 15, dmg: 1 });
    expect(triangleBonus(steelHalberd.type, ironSword.type)).toEqual({ hit: 15, dmg: 1 });
  });

  it('craft_silver_naginata 可於 Ch.08 鍛冶且 steel_halberd 可分解為 steel_ingot×2', () => {
    const data = loadGameData('chapter01');
    const recipe = data.forge!.recipes.find((r) => r.id === 'craft_silver_naginata');
    expect(recipe).toBeDefined();
    expect(recipe!.gold).toBe(1200);
    expect(recipe!.chapterReq).toBe(8);

    const camp = newCampaign(data);
    camp.chapterId = 'chapter08';
    camp.gold = 2000;
    camp.convoy.push(
      { itemId: 'naginata', uses: 10 },
      { itemId: 'silver_ingot', uses: 1 },
      { itemId: 'silver_ingot', uses: 1 },
    );
    const res = craftRecipe(data, camp, 'craft_silver_naginata');
    expect(res.ok).toBe(true);
    expect(camp.gold).toBe(800);
    expect(camp.convoy.some((i) => i.itemId === 'silver_naginata' && i.uses === 30)).toBe(true);

    camp.convoy.push({ itemId: 'steel_halberd', uses: 25 });
    const disIdx = camp.convoy.findIndex((i) => i.itemId === 'steel_halberd');
    const disRes = dismantleWeapon(data, camp, { kind: 'convoy', index: disIdx });
    expect(disRes.ok).toBe(true);
    expect(camp.convoy.filter((i) => i.itemId === 'steel_ingot')).toHaveLength(2);
  });

  it('chapter08 商店符合 stage56 紅線（naginata<3、禁 hammer/whip/ice、必掉書不上架）與限量表', () => {
    const data = loadGameData('chapter01');
    const shop = data.shops.get('chapter08');
    expect(shop).toBeDefined();
    expect(shop!.armory.indexOf('naginata')).toBeGreaterThanOrEqual(0);
    expect(shop!.armory.indexOf('naginata')).toBeLessThan(3);
    expect(shop!.armory).not.toContain('silver_wind_tome');
    expect(shop!.armory).not.toContain('radiance_tome');
    for (const wId of shop!.armory) {
      const def = data.weapons.get(wId);
      expect(['hammer', 'whip', 'ice']).not.toContain(def?.type);
    }
    expect(shop!.itemShop).toEqual(['vulnerary', 'elixir', 'chest_key', 'revive_potion']);
    expect(shop!.stockLimits).toEqual({
      silver_naginata: 2,
      naginata: 3,
      steel_halberd: 2,
      steel_sword: 3,
      steel_lance: 3,
      steel_axe: 3,
      steel_bow: 2,
      fire_tome: 2,
      mend_staff: 2,
      vulnerary: 5,
      elixir: 2,
      chest_key: 2,
      revive_potion: 1,
    });
  });
});
