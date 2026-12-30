import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { newCampaign, normalizeCampaign, syncPartyFromBattle } from '../src/core/campaign';
import { createGame } from '../src/core/state';
import { equippedWeapon } from '../src/core/grid';
import { forecast } from '../src/core/combat';
import { detailEquipmentSlots } from '../src/core/detail';
import { saveToSlot, loadFromSlot, type StorageLike } from '../src/core/save';
import { makeItem } from '../src/core/inventory';
import {
  MAX_FORGE_LEVEL,
  FORGE_LEVEL_TABLE,
  isForgeUnlocked,
  canForgeWeapon,
  forgeWeapon,
  effectiveWeaponDef,
  formatForgedWeaponName,
} from '../src/core/forge';

function memStorage(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => { m.delete(k); } };
}

describe('Stage 128 (W2-02): 鍛冶工坊系統（+1～+3 強化、Ch.04 解鎖、戰鬥加成與存檔持久化）', () => {
  it('鍛冶工坊於 Ch.04 起解鎖，Ch.01–Ch.03 維持鎖定', () => {
    expect(isForgeUnlocked('chapter01')).toBe(false);
    expect(isForgeUnlocked('chapter02')).toBe(false);
    expect(isForgeUnlocked('chapter03')).toBe(false);
    expect(isForgeUnlocked('chapter04')).toBe(true);
    expect(isForgeUnlocked('chapter09')).toBe(true);
    expect(isForgeUnlocked('chapter14')).toBe(true);
  });

  it('武器可從 +0 依序強化至 +3，扣除金幣並禁止超過 +3 或強化道具／法杖', () => {
    const data = loadGameData();
    const campaign = newCampaign(data);
    const sword = campaign.party[0].weapons[0]; // 鐵劍

    // Ch.01 鎖定不可鍛冶
    const locked = canForgeWeapon(data, campaign, sword);
    expect(locked.ok).toBe(false);

    // 推進至 Ch.04 並給足金幣與強化素材（+2 需 iron_ore、+3 需 steel_ingot）
    campaign.chapterId = 'chapter04';
    campaign.gold = 3000;
    campaign.convoy.push(makeItem(data, 'iron_ore'), makeItem(data, 'steel_ingot'));

    const r1 = forgeWeapon(data, campaign, sword);
    expect(r1.ok).toBe(true);
    if (r1.ok) {
      expect(r1.forgeLevel).toBe(1);
      expect(r1.cost).toBe(FORGE_LEVEL_TABLE[1].cost);
      expect(r1.effectiveDef.name).toBe(formatForgedWeaponName(data.weapons.get(sword.itemId)!.name, 1));
    }
    expect(campaign.gold).toBe(3000 - 400);

    const r2 = forgeWeapon(data, campaign, sword);
    expect(r2.ok && r2.forgeLevel === 2).toBe(true);
    expect(campaign.gold).toBe(3000 - 400 - 800);

    const r3 = forgeWeapon(data, campaign, sword);
    expect(r3.ok && r3.forgeLevel === 3).toBe(true);
    expect(campaign.gold).toBe(3000 - 400 - 800 - 1400);
    expect(sword.forgeLevel).toBe(MAX_FORGE_LEVEL);

    // 超過 +3 被拒
    const r4 = forgeWeapon(data, campaign, sword);
    expect(r4.ok).toBe(false);

    // 道具與法杖不可強化
    const vuln = campaign.convoy[0];
    expect(forgeWeapon(data, campaign, vuln).ok).toBe(false);
    const healer = campaign.party.find((m) => m.weapons.some((w) => data.weapons.get(w.itemId)?.type === 'staff'));
    if (healer) {
      const staff = healer.weapons.find((w) => data.weapons.get(w.itemId)?.type === 'staff')!;
      expect(forgeWeapon(data, campaign, staff).ok).toBe(false);
    }
  });

  it('強化加成套用於 equippedWeapon、forecast 戰鬥試算與 detailEquipmentSlots 顯示', () => {
    const data = loadGameData();
    setChapter(data, 'chapter01');
    const st = createGame(data, 7);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const enemy = st.units.find((u) => u.faction === 'enemy')!;
    kai.x = 4; kai.y = 5; enemy.x = 4; enemy.y = 6;
    const rawDef = data.weapons.get(kai.weapons[0].itemId)!;

    const beforeFc = forecast(data, data.chapter, kai, enemy);
    kai.weapons[0].forgeLevel = 3;

    const eq = equippedWeapon(data, kai)!;
    expect(eq.name).toBe(`${rawDef.name} +3`);
    expect(eq.might).toBe(rawDef.might + 3);
    expect(eq.hit).toBe(rawDef.hit + 15);
    expect(eq.crit).toBe(rawDef.crit + 10);

    const afterFc = forecast(data, data.chapter, kai, enemy);
    expect(afterFc.attacker.damage).toBe(beforeFc.attacker.damage + 3);

    const slots = detailEquipmentSlots(data, kai);
    expect(slots.weapons[0].name).toBe(`${rawDef.name} +3`);
    expect(slots.weapons[0].def?.might).toBe(rawDef.might + 3);

    // 未強化物件回傳原參考（零迴歸）
    expect(effectiveWeaponDef(rawDef, { forgeLevel: 0 })).toBe(rawDef);
  });

  it('存檔／讀檔／syncPartyFromBattle 與 normalizeCampaign 完整持久化與清理 forgeLevel', () => {
    const data = loadGameData();
    const store = memStorage();
    const campaign = newCampaign(data);
    campaign.party[0].weapons[0].forgeLevel = 2;
    campaign.party[0].inventory[0].forgeLevel = 2;

    saveToSlot(store, 0, campaign);
    const loaded = loadFromSlot(store, 0)!;
    const normalized = normalizeCampaign(data, loaded.campaign);
    expect(normalized.party[0].weapons[0].forgeLevel).toBe(2);

    // 過場戰鬥寫回保留 forgeLevel
    setChapter(data, 'chapter01');
    const st = createGame(data, 5, { party: normalized.party });
    const kai = st.units.find((u) => u.charId === 'kai')!;
    expect(kai.weapons[0].forgeLevel).toBe(2);
    syncPartyFromBattle(normalized, st.units);
    expect(normalized.party[0].weapons[0].forgeLevel).toBe(2);

    // 非法 forgeLevel 安全夾限（99→3, -1→移除）
    normalized.party[0].weapons[0].forgeLevel = 99;
    normalized.convoy[0].forgeLevel = -1;
    const cleaned = normalizeCampaign(data, normalized);
    expect(cleaned.party[0].weapons[0].forgeLevel).toBe(3);
    expect(cleaned.convoy[0].forgeLevel).toBeUndefined();
  });

  it('main.ts 整備大廳於 Ch.04 起解鎖鍛冶工坊分頁並綁定強化動作', () => {
    const src = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
    expect(src).toContain("from './core/forge'");
    expect(src).toContain('isForgeUnlocked(campaign.chapterId)');
    expect(src).toContain('prepForgeHtml');
    expect(src).toContain('data-forge');
  });
});
