import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { newCampaign } from '../src/core/campaign';
import { makeItem, sellPrice } from '../src/core/inventory';
import { canSellItem, isExclusiveItem, sellItem } from '../src/core/shop';
import { WEAPON_TYPE_NAMES, WEAPON_TYPE_SHORT_NAMES, WEAPON_TYPE_ICONS, weaponTypeSvg } from '../src/core/detail';
import { triangleBonus, magicTriangleBonus, isEffectiveAgainst } from '../src/core/combat';
import { createGame } from '../src/core/state';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('stage118 W1-02：whip / wind 武器入庫、whip SVG 與專武禁賣雙重防呆', () => {
  it('data/weapons.json 已正確入庫 wind_tome、iron_whip 與 spiked_iron_whip（對齊 WEAPONS_SPEC）', () => {
    const data = loadGameData('chapter01');

    const wind = data.weapons.get('wind_tome')!;
    expect(wind).toBeDefined();
    expect(wind.type).toBe('wind');
    expect(wind.might).toBe(4);
    expect(wind.hit).toBe(95);
    expect(wind.crit).toBe(0);
    expect(wind.weight).toBe(5);
    expect(wind.range).toEqual([1, 2]);
    expect(wind.uses).toBe(40);
    expect(wind.price).toBe(520);
    expect(wind.magic).toBe(true);
    expect(wind.element).toBe('wind');
    expect(wind.effectiveAgainst).toContain('flying');

    const whip = data.weapons.get('iron_whip')!;
    expect(whip).toBeDefined();
    expect(whip.type).toBe('whip');
    expect(whip.might).toBe(8);
    expect(whip.hit).toBe(75);
    expect(whip.weight).toBe(6);
    expect(whip.range).toEqual([1, 2]);
    expect(whip.uses).toBe(30);
    expect(whip.price).toBe(900);
    expect(whip.magic).toBe(false);
    expect(whip.effectiveAgainst).toEqual([]);
    expect(sellPrice(data, makeItem(data, 'iron_whip'))).toBe(450);

    const spiked = data.weapons.get('spiked_iron_whip')!;
    expect(spiked).toBeDefined();
    expect(spiked.type).toBe('whip');
    expect(spiked.might).toBe(11);
    expect(spiked.hit).toBe(75);
    expect(spiked.crit).toBe(10);
    expect(spiked.weight).toBe(7);
    expect(spiked.range).toEqual([1, 2]);
    expect(spiked.uses).toBe(35);
    expect(spiked.price).toBe(0);
    expect(spiked.exclusiveCharId).toBe('viktor');
    expect(spiked.effectiveAgainst).toEqual([]);
  });

  it('wind_tome 屬於理魔法且對飛行特效；whip 為物理中立且不剋騎兵', () => {
    const data = loadGameData('chapter01');
    const wind = data.weapons.get('wind_tome')!;
    const light = data.weapons.get('flash_light')!;
    const whip = data.weapons.get('iron_whip')!;

    // 理魔法剋光魔法（+15 hit, +2 dmg）
    expect(magicTriangleBonus(wind, light)).toEqual({ hit: 15, dmg: 2 });
    expect(magicTriangleBonus(light, wind)).toEqual({ hit: -15, dmg: -2 });

    // 鞭為物理中立
    expect(triangleBonus('whip', 'sword')).toEqual({ hit: 0, dmg: 0 });
    expect(triangleBonus('whip', 'lance')).toEqual({ hit: 0, dmg: 0 });
    expect(triangleBonus('whip', 'axe')).toEqual({ hit: 0, dmg: 0 });

    // 飛行特效檢核
    const state = createGame(data, 1);
    const sampleUnit = { ...state.units[0], traits: ['flying' as const] };
    expect(isEffectiveAgainst(data, wind, sampleUnit)).toBe(true);
    const cavalryUnit = { ...state.units[0], traits: ['mounted' as const] };
    expect(isEffectiveAgainst(data, whip, cavalryUnit)).toBe(false);
  });

  it('detail.ts 補齊 whip 類型名稱與獨立 S 形鞭弧 SVG（非 sword 回退）', () => {
    expect(WEAPON_TYPE_NAMES.whip).toBe('鞭');
    expect(WEAPON_TYPE_SHORT_NAMES.whip).toBe('鞭');
    expect(WEAPON_TYPE_ICONS.whip).toBeTruthy();

    const whipSvg = weaponTypeSvg('whip');
    const swordSvg = weaponTypeSvg('sword');
    expect(whipSvg).toContain('viewBox="0 0 24 24"');
    expect(whipSvg).toContain('stroke-width="1.8"');
    expect(whipSvg).not.toBe(swordSvg);
  });

  it('專武禁賣雙重防呆：底層 canSellItem / sellPrice / sellItem 阻擋且不損扣道具或加錢', () => {
    const data = loadGameData('chapter01');
    const campaign = newCampaign(data, 'casual');
    const initGold = campaign.gold;

    // 檢查專武與一般武器判定
    expect(isExclusiveItem(data, 'spiked_iron_whip')).toBe(true);
    expect(isExclusiveItem(data, 'imperial_holy_sword')).toBe(true);
    expect(isExclusiveItem(data, 'iron_whip')).toBe(false);

    expect(canSellItem(data, 'spiked_iron_whip')).toEqual({ ok: false, reason: '專屬武器不可販賣' });
    expect(canSellItem(data, 'imperial_holy_sword')).toEqual({ ok: false, reason: '專屬武器不可販賣' });
    expect(canSellItem(data, 'iron_whip')).toEqual({ ok: true });
    expect(sellPrice(data, makeItem(data, 'spiked_iron_whip'))).toBe(0);

    // 倉庫內專武禁止賣出
    campaign.convoy.push(makeItem(data, 'spiked_iron_whip'));
    const convoyIdx = campaign.convoy.length - 1;
    expect(sellItem(data, campaign, { kind: 'convoy', index: convoyIdx })).toBe(-1);
    expect(campaign.gold).toBe(initGold);
    expect(campaign.convoy[convoyIdx]?.itemId).toBe('spiked_iron_whip');

    // 成員背包內專武禁止賣出
    const member = campaign.party[0];
    const exclItem = makeItem(data, 'imperial_holy_sword');
    member.weapons.push(exclItem);
    member.inventory.push(exclItem);
    const invIdx = member.inventory.length - 1;
    expect(sellItem(data, campaign, { kind: 'member', member, index: invIdx })).toBe(-1);
    expect(campaign.gold).toBe(initGold);
    expect(member.inventory[invIdx]?.itemId).toBe('imperial_holy_sword');

    // 一般武器 iron_whip 正常可賣出並入帳 450 G
    campaign.convoy.push(makeItem(data, 'iron_whip'));
    const whipIdx = campaign.convoy.length - 1;
    expect(sellItem(data, campaign, { kind: 'convoy', index: whipIdx })).toBe(450);
    expect(campaign.gold).toBe(initGold + 450);
  });

  it('UI 層 src/main.ts 已接線 canSellItem 禁賣按鈕與攔截提示', () => {
    const main = read('src/main.ts');
    expect(main).toContain('canSellItem(data, itemId)');
    expect(main).toContain('專武禁賣');
    expect(main).toContain("toast('專屬武器不可販賣')");
  });
});
