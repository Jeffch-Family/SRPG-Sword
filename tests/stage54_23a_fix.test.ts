import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync, existsSync } from 'node:fs';
import { BACKGROUNDS, battleBgForTerrainGroup } from '../src/assets/backgrounds';
import { CHARACTER_PORTRAIT_ANCHOR, portraitStyle } from '../src/assets/portraits';
import { groundYsForTerrain, groundYForTerrain, battleBgGrade, battleCanvasHeight, INFANTRY_VISUAL_H } from '../src/core/viewport';
import { rangedStrikeKind, CRESCENT_WAVE } from '../src/core/advanced';
import { loadGameData } from '../src/data/loader';
import { prepHallAsideHtml, shioriBriefing } from '../src/core/prepHall';
import { portraitFor } from '../src/assets/portraits';

const read = (p: string) => readFileSync(p, 'utf8');

describe('#23-A-Fix 背景實裝', () => {
  it('4 張背景 import 對映場景、檔案存在', () => {
    expect(String(BACKGROUNDS.plainFortress)).toContain('bg_plain_fortress');
    expect(String(BACKGROUNDS.campHall)).toContain('bg_camp_hall');
    expect(String(BACKGROUNDS.forestBattle)).toContain('bg_forest_battle');
    expect(String(BACKGROUNDS.bridgeBattle)).toContain('bg_bridge_battle');
    for (const f of ['bg_plain_fortress', 'bg_camp_hall', 'bg_forest_battle', 'bg_bridge_battle'])
      expect(existsSync(`src/assets/backgrounds/${f}.webp`), f).toBe(true);
    expect(battleBgForTerrainGroup('forest')).toBe(BACKGROUNDS.forestBattle);
    expect(battleBgForTerrainGroup('bridge')).toBe(BACKGROUNDS.bridgeBattle);
    expect(battleBgForTerrainGroup('plain')).toBe(BACKGROUNDS.plainFortress);
    expect(battleBgForTerrainGroup('fort')).toBe(BACKGROUNDS.plainFortress);
  });
  it('舊背景/泛用敵人 base64 全清；據點遮罩與對話背景接線', () => {
    const main = read('src/main.ts'), html = read('index.html'), battle = read('src/render/battleScene.ts');
    expect(main).not.toContain('assets/images');
    expect(main).toContain('BACKGROUNDS.plainFortress'); // 開場對話＋標題
    expect(main).toContain('BACKGROUNDS.sortieMarch'); // #23-A-Final 出擊整備底圖
    expect(html).toContain('background:rgba(10,14,22,0.45)');
    expect(battle).toContain('battleBgForTerrainGroup(terrainBgGroup(terrainId))');
  });
  it('橋統一標準groundY 648/656（#26-A3）、新背景停用舊染色', () => {
    expect(groundYsForTerrain('bridge')).toEqual({ leftGroundY: 648, rightGroundY: 656 });
    expect(groundYForTerrain('bridge')).toBe(652);
    expect(battleBgGrade('bridge').tint).toBe(0xffffff);
    expect(battleBgGrade('bridge').skyAlpha).toBeLessThanOrEqual(0.1);
  });
});

describe('#23-A-Fix 立繪裁切', () => {
  it('Cut-in 8 人鎖眼：變數接管、切片含頭頂到胸口（巴頓不斷頭）', () => {
    for (const id of Object.keys(CHARACTER_PORTRAIT_ANCHOR)) {
      const f = CHARACTER_PORTRAIT_ANCHOR[id];
      const style = portraitStyle(id, 'cutin');
      expect(style, id).toContain(`--ci-y:${f.cutInPosY}%`);
      expect(f.cutInPosY, id).toBeLessThanOrEqual(16); // #24-E // 舊 38% 切到胸腰為斷頭根因；Polish滿版依eyeY換算
      // cover 切片數學（#23-A-Polish）：圖寬252–276cqh、帶高42cqh、源圖3:4 → 可視高佔源圖比例
      const slice = 42 / (f.cutInWidthCqh * 4 / 3);
      const top = (1 - slice) * f.cutInPosY / 100;
      expect(top, `${id} 頭頂`).toBeLessThan(0.14); // #24-E新臉位 // 滿版特寫髮梢可裁、雙眼/下巴完整（澪眼位低）
      expect(top + slice, `${id} 下巴肩線`).toBeGreaterThan(0.17);
      const eyeInBand = (f.y - top) / slice;
      expect(eyeInBand, `${id} 眼線`).toBeGreaterThan(0.2) // #23-E 敵軍降寬五官完整;
      expect(eyeInBand, `${id} 眼線`).toBeLessThan(0.75);
    }
    const html = read('index.html');
    expect(html).toContain('object-position:var(--ci-x,50%) var(--ci-y,5%)!important');
    expect(html).toContain('width:var(--ci-w,min(224cqh,118cqw))!important'); // Polish2五官完整
  });
  it('小頭像大頭特寫、對話膝上裁切、詳細半身特寫', () => {
    for (const id of Object.keys(CHARACTER_PORTRAIT_ANCHOR)) {
      expect(portraitStyle(id, 'face'), id).toContain('object-view-box:inset(');
      expect(portraitStyle(id, 'dialogue'), id).toContain('object-view-box:inset(0% 0% 36% 0%)');
      expect(portraitStyle(id, 'detail'), id).toMatch(/object-view-box:inset\([\d.]+% [\d.]+% [\d.]+% [\d.]+%\)/); // #23-C逐人焦點
    }
    const html = read('index.html');
    expect(html).toContain('.ud-portrait-wrap{padding:0!important}'); // Final 半身滿版
    expect(html).toContain('#dialogue .dlg-portrait{height:86cqh!important');
    expect(read('src/render/mapScene.ts')).not.toContain('spr.width = 122'); // 菱形立繪徽章已移除（2026-12-26）
  });
  it('據點栞半身立繪實際 DOM＋成員卡壓縮＋敗北條件不截', () => {
    const html = prepHallAsideHtml(portraitFor('shiori')!, shioriBriefing('第一章', 5, 5), portraitStyle('shiori', 'bust'));
    expect(html).toContain('prep-hall-portrait');
    expect(html).toContain('object-view-box:inset(5% 17.4% 57% 18.6%)') // #23-G錨點x49.5; // #23-A-Hotfix 胸上特寫
    const css = read('index.html');
    expect(css).toContain('.prep-hall-portrait{flex:0 0 52%!important');
    expect(css).toContain('.prep-member-card{padding:3px 8px!important');
    expect(css).toContain('.prep-victory{white-space:normal!important');
    expect(read('src/main.ts')).not.toContain("portraitStyle('shiori', 'bust')"); // #23-C禁bust裁切切頭
  });
  it('LEVEL UP Wlv 列與預測相剋膠囊防截字（實際渲染標記）', () => {
    const main = read('src/main.ts'), css = read('index.html');
    expect(main).toContain('lu-stat lu-wlv');
    expect(css).toContain('.lu-wlv .lu-label{width:auto!important');
    expect(css).toContain('.fc-mod{display:inline-block;max-width:96%');
    expect(main).toContain('相剋 ${m.triangleHit === 0'); // 數值來源不變
  });
});

describe('#23-A-Fix 澪戰鬥演出', () => {
  it('薙刀射程1不派發2格劍氣、弓/投擲/魔法維持投射物', () => {
    const data = loadGameData('chapter01');
    const naginata = data.weapons.get('naginata')!;
    expect(naginata.range).toEqual([1, 1]); expect(naginata.type).toBe('lance');
    expect(rangedStrikeKind(naginata, null)).toBe('projectile');
    expect(rangedStrikeKind(data.weapons.get('javelin') ?? { type: 'lance' }, 'lance')).toBe('projectile');
    expect(rangedStrikeKind({ type: 'bow' }, null)).toBe('projectile');
    expect(rangedStrikeKind({ type: 'fire', magic: true }, null)).toBe('projectile');
    expect(rangedStrikeKind({ type: 'staff', magic: true }, null)).toBe('projectile');
    expect(CRESCENT_WAVE.color).toBe(0x9fd0ff); // 銀藍
    const battle = read('src/render/battleScene.ts');
    expect(battle).toContain('crescentGraphics()');
    expect(battle).toContain('// #26-A 月牙劍氣全景飛行，雙方alpha=1'); // 同/異地形皆Pan不消失
    expect(battle).toContain('actor.root.alpha = 1; target.root.alpha = 1');
    expect(battle).toContain('panCamXAt(x0, x1, k, W)'); // 投射鏡頭跟隨
    expect(battle).not.toContain('keepBothVisible'); expect(battle).not.toContain('this.dualBg'); expect(battle).not.toContain('projectileEnter');
    expect(battle).toContain('actor.img.rotation = actor.facing * 0.16'); // 揮斬前傾
  });
  it('澪戰鬥畫布放大1.08x對齊身高（AllInOne）', () => {
    expect(battleCanvasHeight('mio', false)).toBe(273); // #25 正規化
    expect(battleCanvasHeight('soldier', false)).toBe(Math.round(INFANTRY_VISUAL_H*320/240)); // #25 新槍兵本體240
  });
});
