import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync, existsSync } from 'node:fs';
import { NEW_PORTRAITS, CHARACTER_PORTRAIT_ANCHOR, portraitFor, portraitStyle, battleVisualSign } from '../src/assets/portraits';
import { BACKGROUNDS, factionBgFor, factionBgKeyFor } from '../src/assets/backgrounds';
import { MIO_ANIM, MIO_MAP_SPRITE } from '../src/assets/mioAnim';
import { battleCanvasHeight, INFANTRY_VISUAL_H } from '../src/core/viewport';
const read = (p: string) => readFileSync(p, 'utf8');
const ALL12 = ['kai','barton','nia','mio','sister_mio','lise','soldier','brigand','enemy_archer','enemy_mage','boss_garem','shiori'];

describe('#23-A-Final 雜兵立繪與12人半身詳細頁', () => {
  it('4雜兵 import 對映＋焦點，12人立繪齊全', () => {
    expect(NEW_PORTRAITS.soldier).toBe('assets/portraits/soldier.webp');
    expect(NEW_PORTRAITS.enemy_archer).toBe('assets/portraits/enemy_archer.webp');
    expect(NEW_PORTRAITS.brigand).toBe('assets/portraits/brigand.webp');
    expect(NEW_PORTRAITS.enemy_mage).toBe('assets/portraits/enemy_mage.webp');
    for (const id of ALL12) {
      expect(portraitFor(id), id).toBeTruthy();
      expect(CHARACTER_PORTRAIT_ANCHOR[id], id).toBeTruthy();
      // 半身胸上特寫：裁上60%約1.5x，臉焦點
      expect(portraitStyle(id, 'detail'), id).toMatch(/object-view-box:inset\([\d.]+% [\d.]+% [\d.]+% [\d.]+%\)/); // #23-C逐人焦點
      expect(portraitStyle(id, 'face'), id).toContain('object-view-box:inset(');
    }
  });
  it('三國陣營背景派發：我方/栞 otherworld、帝國 empire、山賊 demon', () => {
    for (const id of ['kai','mio','nia','barton','sister_mio','lise','shiori'])
      expect(factionBgKeyFor(id, 'player'), id).toBe('otherworld');
    for (const id of ['boss_garem','soldier','enemy_archer','enemy_mage'])
      expect(factionBgKeyFor(id, 'enemy'), id).toBe('empire');
    expect(factionBgKeyFor('brigand', 'enemy')).toBe('demon');
    expect(factionBgFor('kai', 'player')).toBe(BACKGROUNDS.factionOtherworld);
    expect(factionBgFor('soldier', 'enemy')).toBe(BACKGROUNDS.factionEmpire);
    expect(factionBgFor('brigand', 'enemy')).toBe(BACKGROUNDS.factionDemon);
    const main = read('src/main.ts');
    expect(main).toContain('data-faction-bg="${factionBgKeyFor(u.charId, u.faction)}"');
    expect(main).toContain('rgba(6,10,20,.35)'); // 35%漸層遮罩
    const html = read('index.html');
    expect(html).toContain('.ud-portrait-wrap:after{background:radial-gradient');
  });
});

describe('#23-A-Final 澪8幀精靈與地圖小人', () => {
  it('ANIM.mio 8幀齊全、朝右鏡像、畫布274、擊殺歸位派發', () => {
    expect(Object.keys(MIO_ANIM).sort()).toEqual(['dodge','hurt','idle','recovery','run1','run2','strike','windup']);
    for (const [k, v] of Object.entries(MIO_ANIM)) expect(String(v), k).toBe(`assets/sprites/mio/t1/${k}.webp`); // #26-B 外部幀
    expect(MIO_MAP_SPRITE).toBe('assets/map/mio.webp'); // #26-B 外部小人
    expect(battleVisualSign('mio', 'right', true)).toBe(-1); // 精靈朝右，右位鏡像
    expect(battleVisualSign('mio', 'left', true)).toBe(1);
    expect(battleCanvasHeight('mio', false)).toBe(273); // #25 正規化
    const bs = read('src/render/battleScene.ts');
    const tier = read('src/assets/tierAssets.ts');
    expect(bs).toContain('resolveTierSpriteSheet(unit.charId, tier)');
    expect(tier).toContain("id === 'mio' ? MIO_ANIM : undefined");
    expect(bs).toContain('澪擊殺後先退回待機位再領EXP');
    expect(bs).not.toContain('assets/images');
    const map = read('src/render/mapScene.ts');
    expect(map).toContain("resolveTierAsset('map', u.charId, spriteTierForUnit(u))");
    expect(tier).toContain("id === 'mio' ? MIO_MAP_SPRITE : undefined");
    expect(map).not.toContain('portraitsCut');
  });
  it('素材檔存在：8幀+小人+4雜兵+4背景', () => {
    for (const f of ['mio_frame_0_idle','mio_frame_1_run1','mio_frame_2_run2','mio_frame_3_windup','mio_frame_4_strike','mio_frame_5_recovery','mio_frame_6_hurt','mio_frame_7_dodge','mio_map_sprite'])
      expect(existsSync(`src/assets/sprites/mio/${f}.png`), f).toBe(true);
    for (const f of ['imperial_spearman','imperial_archer','bandit_axe','imperial_mage'])
      expect(existsSync(`src/assets/portraits/${f}.webp`), f).toBe(true);
    for (const f of ['bg_faction_otherworld','bg_faction_empire','bg_faction_demon','bg_sortie_march'])
      expect(existsSync(`src/assets/backgrounds/${f}.webp`), f).toBe(true);
  });
});

describe('#23-A-Final 據點與清理', () => {
  it('據點 sortieMarch 底圖、左欄透明、battle.ts 無引用、Cut-in遮罩保留', () => {
    const main = read('src/main.ts'), html = read('index.html');
    expect(main).toContain('BACKGROUNDS.sortieMarch');
    expect(String(BACKGROUNDS.sortieMarch)).toContain('bg_sortie_march');
    expect(html).toContain('#prep-hall-aside{background:transparent!important');
    expect(html).toContain('.prep-hall-briefing{background:linear-gradient(180deg,rgba(8,10,18,.28),rgba(8,10,18,.72))!important');
    expect(main).not.toContain('assets/battle');
    expect(html).toContain('#cutin .ci-dark{background:rgba(2,6,18,.94)!important}'); // 無底層殘影
    // 蒼真/楓/巴頓 Cut-in 五官切片（同 stage57 數學）
    for (const id of ['kai','nia','barton']) {
      const f = CHARACTER_PORTRAIT_ANCHOR[id];
      const slice = 42 / (f.cutInWidthCqh * 4 / 3);
      const top = (1 - slice) * f.cutInPosY / 100;
      expect((f.y + 0.07 - top) / slice, `${id}下巴`).toBeLessThan(0.92);
      expect((f.y - 0.045 - top) / slice, `${id}額頭`).toBeGreaterThan(-0.02); // #24-E
    }
  });
});
