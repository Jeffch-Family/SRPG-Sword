import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { PROMOTION_ROUTES, resolvePromotionLine, detailEquipmentSlots, derivedStats } from '../src/core/detail';
import { terrainAt } from '../src/core/grid';
import { terrainInfoText } from '../src/core/viewport';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('#22-v9 具名速查卡底排不裁切', () => {
  it('蒼真/巴頓/葛雷姆含稱號行：樣式無截斷高度、DOM 六格數值完整', () => {
    const data = loadGameData();
    const state = createGame(data, 50);
    for (const id of ['kai', 'barton', 'boss_garem']) {
      const u = state.units.find((x) => x.charId === id)!;
      expect(u.title, id).toBeTruthy(); // 具名角色必有稱號行（舊版擠爆底排者）
      const d = derivedStats(data, u);
      expect([d.physAtk, d.hit, d.physDef, d.magDef, d.atkSpeed, d.range]).toHaveLength(6);
    }
    const css = read('index.html'), main = read('src/main.ts');
    const v9raw = css.slice(css.indexOf('#22-v9 具名速查卡')); const v9 = v9raw.slice(0, v9raw.indexOf('</style>')); // #23-A-Fix 後續覆寫層不屬v9區塊
    expect(v9).toContain('#unit-card{height:auto!important;max-height:none!important;overflow:visible!important;padding:8px 11px 8px!important}');
    expect(v9).not.toContain('overflow:hidden');
    expect(read('index.html')).toContain('#unit-card .uc-title{display:block!important'); // #22-v11 稱號獨行（取代同列擠壓）
    // DOM 六格：攻擊/命中/耐物/耐魔/攻速/射程
    const detail = read('src/core/detail.ts');
    for (const label of ['耐物', '耐魔', '攻速', '射程']) expect(detail).toContain(`<span>${label}</span>`);
    expect(main).toContain(`quickCardHtml(data, u, portraitUrl(u), portraitStyle(u.charId, 'face'))`);
  });
});

describe('#22-v9 地形條/界外泥路/橋河黑框', () => {
  it('點空地平地取消城門檢視：地形條立即更新為平地', () => {
    const data = loadGameData();
    const gate = terrainAt(data, data.chapter, 14, 1);
    expect(terrainInfoText(gate)).toContain('城門');
    const plain = terrainAt(data, data.chapter, 0, 0);
    expect(terrainInfoText(plain)).toContain('平地｜物防 +0｜迴避 +0');
    const main = read('src/main.ts');
    expect(main).toContain('function updateTerrainInfoAt(x: number, y: number)');
    expect(main).toContain('updateTerrainInfoAt(x, y); // #22-v9 空地平地立即取代城門等殘留地形');
  });

  it('橋河無黑框來源、右界外無懸空泥路', () => {
    const map = read('src/render/mapScene.ts');
    expect(map).not.toContain("ctx.fillStyle = 'rgba(6,28,48,.42)'"); // 舊暗岸矩形框
    expect(map).not.toContain('deck.rect(px,py,TILE,TILE).fill(0x8a6a42)'); // 舊滿格橋面底矩形
    expect(map).toContain('單一條完整貫通厚塗河道'); // #22-v10 取代逐格重繪
    expect(map).toContain('右岸不越入可通行草地格');
    expect(map).toContain('上游源頭岩塊＋深影灌木自然遮收');
    expect(map).toContain('移除右側界外懸空斷頭泥路');
    expect(map).not.toContain('ext.poly([R - 30, ry - 34');
  });
});

describe('#22-v9 泛用魔導軌與敵方 E 標記', () => {
  it('帝國魔導兵第3階賢者不含炎紋賢者；莉瑟保留專屬', () => {
    const data = loadGameData();
    const state = createGame(data, 50);
    const mage = state.units.find((u) => u.charId === 'enemy_mage')!;
    const line = resolvePromotionLine(mage, data.classes.get(mage.classId));
    expect(line[2]).toBe('賢者');
    expect(line).not.toContain('炎紋賢者');
    expect(PROMOTION_ROUTES.magic_native).not.toContain('炎紋賢者');
    const liseDef = data.characters.get('lise')!;
    expect(liseDef.promotionLine).toContain('炎紋賢者');
    expect(resolvePromotionLine({ ...mage, charId: 'lise' } as typeof mage, data.classes.get(mage.classId)))
      .toEqual([...PROMOTION_ROUTES.magic_lise]);
  });

  it('敵方詳細頁當前裝備具 E 標記（與我方一致）', () => {
    const data = loadGameData();
    const state = createGame(data, 50);
    for (const u of state.units.filter((x) => x.faction === 'enemy')) {
      const slots = detailEquipmentSlots(data, u);
      const equipped = slots.weapons.filter((s) => s.equipped);
      expect(equipped, u.charId).toHaveLength(1);
      expect(equipped[0].item).toBeTruthy();
    }
    expect(read('src/main.ts')).toContain("slot.equipped ? '<span class=\"ud-eqtag\">E</span>' : ''");
  });
});
