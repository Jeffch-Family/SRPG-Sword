import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node，vitest 執行期可用
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame, makeUnit } from '../src/core/state';
import { addToBag, makeItem } from '../src/core/inventory';
import { equipWeaponAt, forecastWeaponOptions } from '../src/core/advanced';
import { equippedWeapon } from '../src/core/grid';
import {
  GAME_TITLE, CHAPTER01_TITLE, currentClassLabel, detailBaseStats, detailEquipmentSlots,
  describeWeaponDef, factionLabelForUnit, inventoryCategoryLabel, promotionStageForUnit,
  resolvePromotionLine, shopCategoryForDef, shopCategoryLabel, weaponTypeCapsules,
} from '../src/core/detail';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
function setup() {
  const data = loadGameData();
  const state = createGame(data, 48);
  const by = (id: string) => state.units.find((u) => u.charId === id)!;
  return { data, state, by };
}

describe('#22-v4 詳細頁模型', () => {
  it('十屬性 2×5 順序完整，4+4 槽位含巴頓鐵槍/飛投與蒼真傷藥/護身符', () => {
    const { data, by } = setup();
    const barton = by('barton'), kai = by('kai');
    expect(detailBaseStats(barton).map((s) => s.label)).toEqual([
      'MHP', 'Str', 'Mag', 'Skl', 'Agi', 'Luk', 'Def', 'Res', 'Wlv', 'W.P.',
    ]);
    const bSlots = detailEquipmentSlots(data, barton);
    expect(bSlots.weapons).toHaveLength(4);
    expect(bSlots.items).toHaveLength(4);
    expect(bSlots.weapons.slice(0, 2).map((s) => s.name)).toEqual(['鐵槍', '飛投槍']);
    expect(bSlots.weapons[0]).toMatchObject({ equipped: true, meta: '1~1　40/40' });
    expect(bSlots.weapons[1].meta).toContain('20/20');
    const kSlots = detailEquipmentSlots(data, kai);
    expect(kSlots.items.slice(0, 2).map((s) => s.name)).toEqual(['傷藥', '護身符']);
    expect(kSlots.items[0].meta).toBe('3/3');
    expect(kSlots.items[1].meta).toBe('1/1');
    const html = read('index.html'), main = read('src/main.ts');
    expect(html).toContain('grid-template-columns:minmax(0,1.05fr) minmax(0,1fr)!important;gap:10px!important');
    expect(html).toContain('.ud-slots-single');
    expect(main).toContain('detailBaseStats(u)');
    expect(main).toContain('detailEquipmentSlots(data, u)');
  });

  it('巴頓槍/劍、蕾娜杖/光皆獨立膠囊，蕾娜治療膠囊簡潔', () => {
    const { by } = setup();
    expect(weaponTypeCapsules(by('barton')).map((c) => c.label)).toEqual(['槍', '劍']);
    expect(weaponTypeCapsules(by('sister_mio')).map((c) => c.label)).toEqual(['杖', '光']);
    for (const c of [...weaponTypeCapsules(by('barton')), ...weaponTypeCapsules(by('sister_mio'))])
      expect(c.className).toBe('ud-weapon-capsule');
    const main = read('src/main.ts'), html = read('index.html');
    expect(main).toContain("'治療 / 迴避'"); // #22-v5
    expect(main).not.toContain('回復+${healAmount');
    expect(html).toContain('.ud-weapon-capsules{display:inline-flex;align-items:center;gap:6px}');
  });
});

describe('#22-v4 倉庫與商店', () => {
  it('傷藥消耗品、護身符被動飾品不寫可裝備；回復杖只顯示治療量', () => {
    const { data, by } = setup();
    const kai = by('kai'), rena = by('sister_mio');
    expect(inventoryCategoryLabel(data, kai, 'vulnerary')).toBe('消耗品');
    expect(inventoryCategoryLabel(data, kai, 'guardian_charm')).toBe('被動飾品');
    expect(inventoryCategoryLabel(data, kai, 'vulnerary')).not.toContain('可裝備');
    expect(inventoryCategoryLabel(data, kai, 'guardian_charm')).not.toContain('可裝備');
    expect(inventoryCategoryLabel(data, rena, 'heal_staff')).toBe('可裝備');
    const staff = describeWeaponDef(data.weapons.get('heal_staff')!);
    expect(staff).toContain('治療量（回復 魔力/2+魅力/4+10）');
    expect(staff).toContain('射程 1-1');
    expect(staff).toContain('耐久 30/30');
    expect(staff).toContain('需Wlv 1');
    for (const forbidden of ['威力0', '命中100', '必殺0']) expect(staff).not.toContain(forbidden);
    const main = read('src/main.ts');
    expect(main).toContain('武器欄（${sel.weapons?.length ?? 0}/4）');
    expect(main).toContain('道具・飾品欄（${sel.items?.length ?? 0}/4）');
  });

  it('商店回復杖/炎之書歸武器魔導法杖，列表含重與 Wlv', () => {
    const { data } = setup();
    expect(shopCategoryForDef(data.weapons.get('heal_staff')!)).toBe('weapon');
    expect(shopCategoryForDef(data.weapons.get('fire_tome')!)).toBe('weapon');
    expect(shopCategoryForDef(data.weapons.get('vulnerary')!)).toBe('item');
    expect(shopCategoryForDef(data.weapons.get('guardian_charm')!)).toBe('item');
    expect(shopCategoryLabel('weapon')).toBe('武器・魔導・法杖');
    expect(shopCategoryLabel('item')).toBe('消耗品・飾品');
    const shop = data.shops.get('chapter01')!;
    expect(shop.armory).toContain('heal_staff');
    expect(shop.armory).toContain('fire_tome');
    expect(shop.itemShop).not.toContain('heal_staff');
    expect(shop.itemShop).not.toContain('fire_tome');
    const main = read('src/main.ts');
    expect(main).not.toContain('重 ${def.weight}　Wlv ${def.reqWlv ?? 1}'); // #22-v5 描述已含重/Wlv，禁重複附加
  });
});

describe('#22-v4 槽序、命名、陣營與職業同源', () => {
  it('預覽切換長弓/鐵弓不重排槽位，只移裝備索引', () => {
    const { data, by } = setup();
    const nia = by('nia');
    addToBag(data, nia, makeItem(data, 'long_bow'));
    const before = nia.weapons.map((i) => i.itemId);
    expect(before).toEqual(['iron_bow', 'long_bow']);
    const opts = forecastWeaponOptions(data, nia, 2);
    expect(opts.map((o) => o.weapon.id)).toEqual(before);
    expect(equipWeaponAt(nia, opts[1].index)).toBe(true);
    expect(nia.weapons.map((i) => i.itemId)).toEqual(before);
    expect(nia.inventory.map((i) => i.itemId)).toEqual(before);
    expect(nia.equippedWeaponIndex).toBe(1);
    expect(equippedWeapon(data, nia)?.id).toBe('long_bow');
    const after = forecastWeaponOptions(data, nia, 2);
    expect(after.map((o) => o.weapon.id)).toEqual(before);
    expect(after.map((o) => o.equipped)).toEqual([false, true]);
  });

  it('全站無仮/暫定，正式標題章名與陣營正確', () => {
    expect(GAME_TITLE).toBe('異界流放戰記');
    expect(CHAPTER01_TITLE).toBe('第一章　邊境要塞突圍');
    for (const p of ['index.html', 'src/main.ts', 'data/characters.json', 'data/chapters/chapter01.json', 'public/manifest.json', 'README.md']) {
      expect(read(p), p).not.toContain('（仮）');
      expect(read(p), p).not.toContain('（暫定）');
    }
    const { by } = setup();
    expect(factionLabelForUnit(by('kai'))).toBe('異鄉義軍');
    expect(factionLabelForUnit(by('nia'))).toBe('異鄉義軍');
    expect(factionLabelForUnit(by('barton'))).toBe('同盟騎士');
    expect(factionLabelForUnit(by('sister_mio'))).toBe('同盟修女');
    const lise = makeUnit(loadGameData(), 'lise', { characterId: 'lise', x: 0, y: 0 });
    expect(factionLabelForUnit(lise)).toBe('同盟法師');
    for (const id of ['barton', 'sister_mio']) expect(factionLabelForUnit(by(id))).not.toContain('異鄉人');
  });

  it('巴頓退役騎士軌道與稱號，準備/速查/詳細/HUD 共用 classLabelForUnit', () => {
    const { data, by } = setup();
    const barton = by('barton');
    expect(barton.title).toBe('誓約老騎士');
    expect(resolvePromotionLine(barton, data.classes.get(barton.classId))).toEqual([
      '見習騎士', '輕騎兵', '退役騎士', '聖騎士', '曉之鐵騎統領',
    ]);
    expect(promotionStageForUnit(barton)).toBe(2);
    expect(currentClassLabel(barton, '', data.classes.get(barton.classId))).toBe('退役騎士');
    expect(barton.mov).toBe(7);
    expect(by('kai').mov).toBe(5);
    expect(by('nia').mov).toBe(5);
    expect(by('sister_mio').mov).toBe(5);
    const main = read('src/main.ts');
    expect(main).toContain('function prepClassLabel');
    expect(main).toContain('classLabelForUnit(u, cls?.name');
    expect(main).toContain('const currentClassLabel = classLabelForUnit(u');
    expect(main).toContain('bh-name">${battleHudName(u.name, classLabelForUnit(u');
    expect(main).toContain('debugTraitBadges(u)');
  });

  it('地圖厚塗、HUD、首頁/對話/勝敗/準備與殘層接線', () => {
    const html = read('index.html'), main = read('src/main.ts'), map = read('src/render/mapScene.ts');
    for (const s of ['makePainterlyOverlay', "document.createElement('canvas')", 'painterly-overlay', 'drawHouse', 'innerGlow'])
      expect(map).toContain(s);
    for (const s of ['異界流放戰記', '開始新遊戲', '繼續征途', 'title-divider', 'v4-stardust', 'result-victory', 'result-defeat', 'prep-map-canvas', 'prep-save-card'])
      expect(html + main).toContain(s);
    expect(main).toContain('drawPrepMapCanvas()');
    expect(main).toContain('clearMapResidualLayers()');
    expect(main).toContain("el.style.opacity = '0'; el.style.display = 'none'");
    expect(html).toContain('#toast{left:50%!important');
    expect(html).toContain('#stage.in-prep #debug');
    expect(html).toContain('.ci-img-nia');
  });
});
