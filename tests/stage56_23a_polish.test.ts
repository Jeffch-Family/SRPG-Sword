import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { groundYsForTerrain, groundYForTerrain, groundYForSide } from '../src/core/viewport';
import { shouldDualBackground, shouldDualBackgroundPresentation, shouldPanPresentation, battlePresentation, rangedStrikeKind } from '../src/core/advanced';
import { CHARACTER_PORTRAIT_ANCHOR, portraitStyle, dialogueFlipStyle } from '../src/assets/portraits';
import { shioriBriefing } from '../src/core/prepHall';

const read = (p: string) => readFileSync(p, 'utf8');
const data = loadGameData();

describe('#23-A-Polish 橋站位與 Cut-in 滿版', () => {
  it('橋腳底上抬至 492（68.3%），左右同高、進場共用 groundY', () => {
    expect(groundYsForTerrain('bridge')).toEqual({ leftGroundY: 492, rightGroundY: 492 });
    expect(groundYForTerrain('river')).toBe(492);
    expect(groundYForSide('bridge', 'left')).toBe(groundYForSide('bridge', 'right'));
    expect(578 - 492).toBeGreaterThanOrEqual(72); // 上抬 >=10% 畫面高
    expect(578 - 492).toBeLessThanOrEqual(101); // <=14%
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('const groundY = groundYForSide(terrainId, side)'); // 陰影/腳底/跑步同錨
  });
  it('Cut-in 8 人放大 1.9–2.1 倍填滿橫帶、眼線約帶高 35%（Polish2 五官完整）、漸層+速度線', () => {
    for (const [id, f] of Object.entries(CHARACTER_PORTRAIT_ANCHOR)) {
      expect(f.cutInWidthCqh / 112, id).toBeGreaterThanOrEqual(['mio','soldier','enemy_archer','brigand','enemy_mage','boss_garem'].includes(id) ? 1.4 : 1.6); // #24-E // #23-C澪降倍率露五官
      expect(f.cutInWidthCqh / 112, id).toBeLessThanOrEqual(2.1);
      const slice = 42 / (f.cutInWidthCqh * 4 / 3);
      const top = (1 - slice) * f.cutInPosY / 100;
      const eyeInBand = (f.y - top) / slice;
      expect(eyeInBand, `${id} 眼線`).toBeGreaterThan(0.24) // #23-E 敵軍臉上移;
      expect(eyeInBand, `${id} 眼線`).toBeLessThan(0.55);
      expect(portraitStyle(id, 'cutin')).toContain('118cqw');
    }
    const html = read('index.html'), main = read('src/main.ts');
    expect(html).toContain('#cutin .ci-band{top:27cqh!important;height:42cqh!important');
    expect(html).toContain('.ci-speed');
    expect(html).toContain('repeating-linear-gradient(105deg');
    expect(main).toContain('ci-speed');
  });
});

describe('#23-A-Polish 澪動作與 2 格不閃現', () => {
  it('同/異地形 2 格一律全景Pan不切鏡（#26-A）', () => {
    expect(shouldPanPresentation(2)).toBe(true); expect(shouldPanPresentation(1)).toBe(false);
    expect(shouldDualBackground(2, 'bridge', 'bridge')).toBe(false);
    expect(shouldDualBackground(2, 'plain', 'plain')).toBe(false);
    expect(shouldDualBackgroundPresentation(2, 'forest', 'forest')).toBe(false);
    expect(shouldDualBackground(2, 'bridge', 'plain')).toBe(false);
    expect(shouldDualBackground(1, 'bridge', 'plain')).toBe(false);
    const w = (id: string) => data.weapons.get(id)!;
    expect(battlePresentation(2, w('hand_axe'), 'bridge', 'bridge')).toBe('ranged-pan');
    expect(battlePresentation(2, w('hand_axe'), 'bridge', 'plain')).toBe('ranged-pan');
    expect(rangedStrikeKind(w('naginata'), null)).toBe('projectile');
  });
  it('澪近戰蓄力後拉/前傾/銀藍弧光/殘影派發，月牙揮刀殘影', () => {
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain("const isMio = actor.unit.charId === 'mio'");
    expect(bs).toContain('isMio ? 42 : 24');
    expect(bs).toContain('isMio ? .15 : .09');
    expect(bs).toContain('isSword || isMio ? CRESCENT_WAVE.color');
    expect(bs).not.toContain('actor.img.rotation = actor.facing * .18'); // Final 精靈 strike 幀自帶弧光，移除立繪前傾補丁
    expect(bs).toContain('this.afterimage(actor, CRESCENT_WAVE.color, .4, 320)');
    expect(bs).toContain('actor.root.alpha = 1; target.root.alpha = 1'); // #26-A Pan雙方不閃現不隱藏
    expect(bs).toContain('panHomeX(W, side)'); // 世界座標站位
    expect(bs).not.toContain('keepBothVisible'); expect(bs).not.toContain('this.dualBg');
  });
});

describe('#23-A-Polish 對話翻轉與據點細節', () => {
  it('對話內外層拆分：外層縮放、內層只翻轉，左位澪全程朝右', () => {
    const main = read('src/main.ts'), html = read('index.html');
    expect(main).toContain('dlg-portrait-wrap ${side}');
    expect(main).toContain('bt-portrait-wrap ${side}');
    expect(html).toContain('#dialogue .dlg-portrait-wrap.speaking{transform:scale(1.03)}');
    expect(html).toContain('#dialogue .dlg-portrait-wrap.dim{transform:scale(.97)');
    expect(dialogueFlipStyle('mio', 'left')).toBe(''); // #24-E新立繪朝右
    expect(dialogueFlipStyle('mio', 'right')).toBe('transform:scaleX(-1);');
    expect(dialogueFlipStyle('nia', 'right')).toBe('transform:scaleX(-1);');
  });
  it('倉庫 5 人緊湊列、捲軸提示、簡報 3 行、鐵薙刀武器前段', () => {
    const main = read('src/main.ts'), html = read('index.html');
    expect(main).toContain('prep-items-member');
    expect(main).toContain('prep-bag-col prep-scroll-hint');
    expect(html).toContain('.prep-scroll-hint::-webkit-scrollbar{width:11px!important}');
    const b = shioriBriefing('第一章　邊境要塞突圍', 5, 5);
    expect(b.lines).toHaveLength(3);
    expect(b.lines.join('').length).toBeLessThan(90);
    for (const shop of data.shops.values()) {
      expect(shop.armory.indexOf('naginata')).toBeGreaterThanOrEqual(0);
      expect(shop.armory.indexOf('naginata')).toBeLessThan(3); // 武器前段
    }
  });
});
