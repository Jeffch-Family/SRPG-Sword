import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame, makeUnit } from '../src/core/state';
import {
  DETAIL_BADGE_LABELS, PROMOTION_ROUTES, detailJobBadge, detailJobSvg,
  describeInventoryItem, resolvePromotionLine,
} from '../src/core/detail';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const PLACEHOLDERS = ['初級', '中級', '高級', '菁英'];
const FIVE = ['kai', 'nia', 'barton', 'sister_mio', 'lise'] as const;

describe('#22-v3追加 詳細頁中文標籤與兵種徽章', () => {
  it('全角色共用兵種/武器/特技，模板不含英文標籤', () => {
    expect(DETAIL_BADGE_LABELS).toEqual({ job: '兵種', weapon: '武器', skill: '特技' });
    const main = read('src/main.ts');
    expect(main).toContain('${DETAIL_BADGE_LABELS.job}');
    expect(main).toContain('${DETAIL_BADGE_LABELS.weapon}');
    expect(main).toContain('${DETAIL_BADGE_LABELS.skill}');
    expect(main).not.toContain('>Job<');
    expect(main).not.toContain('>Wpn<');
    expect(main).not.toContain('>S.Skl<');
  });

  it('蒼真/楓/巴頓/蕾娜/莉瑟兵種保留移動分類且職業圖示配色可辨識', () => {
    const data = loadGameData();
    const expected: Record<string, [string, string, string]> = {
      kai: ['步兵', 'sword', 'ud-job-sword'],
      nia: ['步兵', 'bow', 'ud-job-bow'],
      barton: ['騎兵', 'cavalry', 'ud-job-cavalry'],
      sister_mio: ['步兵', 'healer', 'ud-job-healer'],
      lise: ['步兵', 'magic', 'ud-job-magic'],
    };
    for (const id of FIVE) {
      const unit = makeUnit(data, id, { characterId: id, x: 0, y: 0 });
      const badge = detailJobBadge(unit, data.classes.get(unit.classId));
      expect([badge.movementLabel, badge.family, badge.className]).toEqual(expected[id]);
      expect(detailJobSvg(badge)).toContain('<svg');
      expect(detailJobSvg(badge)).toContain('ud-job-svg');
    }
    const css = read('index.html');
    for (const cls of ['ud-job-sword', 'ud-job-bow', 'ud-job-cavalry', 'ud-job-magic', 'ud-job-healer', 'ud-job-heavy', 'ud-job-flying'])
      expect(css).toContain(`.${cls}`);
    // 重甲/飛行合成單位亦有專屬徽章，不落回灰白步兵
    const boss = makeUnit(data, 'boss_garem', { characterId: 'boss_garem', x: 0, y: 0 });
    expect(detailJobBadge(boss, data.classes.get(boss.classId))).toMatchObject({ movementLabel: '重甲', family: 'heavy' });
    const flyer = { ...boss, classId: 'pegasus', traits: ['flying' as const], weaponTypes: ['lance'], promotionRoute: 'flying' };
    expect(detailJobBadge(flyer, { movType: 'flying', traits: ['flying'] }))
      .toMatchObject({ movementLabel: '飛行', family: 'flying', className: 'ud-job-flying' });
  });
});

describe('#22-v3追加 全職業5階轉職表', () => {
  it('總監定案路線完整且所有路線零佔位字', () => {
    expect(PROMOTION_ROUTES.souma).toEqual(['異界學生', '反抗劍士', '異鄉劍長', '解放將軍', '創國劍王']);
    expect(PROMOTION_ROUTES.mio).toEqual(['異界學生', '祈願薙士', '戰地巫女', '黎明女武神', '蒼穹聖女']);
    expect(PROMOTION_ROUTES.bow).toEqual(['異界學生', '弓手', '狙擊手', '弓箭達人', '蒼穹神射手']);
    expect(PROMOTION_ROUTES.sword).toEqual(['異界學生', '劍士', '決鬥士', '劍豪', '劍聖']);
    expect(PROMOTION_ROUTES.cavalry_student).toEqual(['異界學生', '輕騎兵', '騎士', '聖騎士', '皇家統領']);
    expect(PROMOTION_ROUTES.cavalry_native).toEqual(['見習騎士', '輕騎兵', '騎士', '聖騎士', '皇家統領']);
    expect(PROMOTION_ROUTES.heavy).toEqual(['異界學生', '戰士', '鐵衛士', '鐵壁將軍', '鋼鐵霸鎧']);
    expect(PROMOTION_ROUTES.scout).toEqual(['異界學生', '盜賊', '密探', '暗影客', '暗影遊俠']);
    expect(PROMOTION_ROUTES.flying).toEqual(['異界學生', '馭風見習', '天馬騎士', '銀翼騎士', '龍騎士']);
    expect(PROMOTION_ROUTES.magic_student).toEqual(['異界學生', '魔導士', '賢者', '魔導將', '大賢者']);
    expect(PROMOTION_ROUTES.magic_native).toEqual(['見習法師', '魔導士', '賢者', '魔導將', '大賢者']); // #22-v9 泛用去專屬化
    expect(PROMOTION_ROUTES.magic_lise).toEqual(['見習法師', '魔導士', '炎紋賢者', '魔導將', '大賢者']);
    expect(PROMOTION_ROUTES.healer_native).toEqual(['見習修女', '巡禮修女', '祭司', '主教', '聖光修女長']);
    for (const line of Object.values(PROMOTION_ROUTES)) {
      expect(line).toHaveLength(5);
      for (const placeholder of PLACEHOLDERS) expect(line.join()).not.toContain(placeholder);
    }
  });

  it('已登場五人實際顯示路線正確，舊佔位資料自動修正', () => {
    const data = loadGameData();
    const expected: Record<string, readonly string[]> = {
      kai: PROMOTION_ROUTES.souma,
      nia: PROMOTION_ROUTES.bow,
      barton: PROMOTION_ROUTES.barton,
      sister_mio: PROMOTION_ROUTES.healer_native,
      lise: PROMOTION_ROUTES.magic_lise,
    };
    for (const id of FIVE) {
      const unit = makeUnit(data, id, { characterId: id, x: 0, y: 0 });
      const line = resolvePromotionLine(unit, data.classes.get(unit.classId));
      expect(line).toEqual(expected[id]);
      for (const placeholder of PLACEHOLDERS) expect(line.join()).not.toContain(placeholder);
    }
    const state = createGame(data, 42);
    const nia = state.units.find((u) => u.charId === 'nia')!;
    nia.promotionRoute = undefined;
    nia.promotionLine = ['異界學生', ...PLACEHOLDERS];
    expect(resolvePromotionLine(nia, data.classes.get(nia.classId))).toEqual(PROMOTION_ROUTES.bow);
    // 文件與角色資料亦不殘留佔位轉職名（測試負向字串除外）
    for (const file of ['data/characters.json', 'docs/STORY_BIBLE.md', 'docs/ART_STYLE_GUIDE.md'])
      for (const placeholder of PLACEHOLDERS) expect(read(file)).not.toContain(placeholder);
  });
});

describe('#22-v3追加 道具說明禁兵器欄位', () => {
  it('傷藥/護身符只顯示中文類型、效果與耐久，不含命中100等欄位', () => {
    const data = loadGameData();
    const texts = [
      describeInventoryItem(data.weapons.get('vulnerary')!, 3),
      describeInventoryItem(data.weapons.get('guardian_charm')!, 1),
    ];
    expect(texts[0]).toContain('傷藥（消耗品）');
    expect(texts[1]).toContain('護身符（飾品）');
    for (const text of texts) {
      expect(text).toContain('耐久');
      for (const forbidden of ['威力', '命中', '必殺', '重量', '射程', '需Wlv'])
        expect(text).not.toContain(forbidden);
    }
    const main = read('src/main.ts');
    expect(main).toContain('describeInventoryItem(wd, it.uses)');
    expect(main).toContain('describeInventoryItem(def, item.uses)');
    expect(main).toContain('describeInventoryItem(def, def.uses)');
  });
});
