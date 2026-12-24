import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame, applyReinforcements } from '../src/core/state';
import { healAmount, resolveCombat } from '../src/core/combat';
import { Rng } from '../src/core/rng';
import {
  MAP_SAFE_PADS, MAP_FULLBLEED_ZOOM, mapViewportFit, clampMapPan, logicalWidthForViewport,
  partyDrawerModel, quickCardLevelLine, terrainInfoText, healDisplay,
} from '../src/core/viewport';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('#22-v7 援軍防卡死整合', () => {
  it('第2回合結束→第3回合莉瑟生成→對話佇列非空→完成後HUD恢復進玩家階段', () => {
    const data = loadGameData();
    const state = createGame(data, 48);
    state.turn = 3;
    const reinf = applyReinforcements(state);
    expect(reinf.units.some((u) => u.charId === 'lise')).toBe(true);
    expect(reinf.dialogueId).toBeTruthy();
    const lines = data.dialogues.get(reinf.dialogueId!)!.lines;
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((l) => l.text.length > 0)).toBe(true);
    const main = read('src/main.ts');
    // 根因：clearMapResidualLayers 設 visibility:hidden，開啟對話必須恢復 visible+pointerEvents
    expect(main).toContain("el.style.visibility = 'visible'; el.style.pointerEvents = 'auto'");
    expect(main).toContain('try {');
    expect(main).toContain('} finally {');
    expect(main).toContain('狀態保護：無論對話異常與否，HUD/模式必恢復玩家階段');
    expect(main).toContain("if (!lines.length) return Promise.resolve()");
    expect(main).toContain('mapScene.focusTile(reinf.units[0].x, reinf.units[0].y)');
  });
});

describe('#22-v7 全幅滿版＋隊伍抽屜', () => {
  it('取消左右留白、放大38%、pan clamp 全列可達', () => {
    expect(MAP_SAFE_PADS).toEqual({ padTop: 38, padBottom: 34, padLeft: 8, padRight: 8 });
    expect(MAP_FULLBLEED_ZOOM).toBeGreaterThanOrEqual(1.3);
    expect(MAP_FULLBLEED_ZOOM).toBeLessThanOrEqual(1.45);
    const fit = mapViewportFit({ logicalW: logicalWidthForViewport(915, 412), cssW: 915, cssH: 412, mapCenterX: 640, mapCenterY: 360 });
    const top = clampMapPan({ x: 0, y: 99999 }, fit);
    const bottom = clampMapPan({ x: 0, y: -99999 }, fit);
    // 拉到頂：地圖頂邊齊安全區頂；拉到底：底邊齊安全區底（全列可達）
    expect(fit.rect.y + top.y).toBeCloseTo(fit.availRect.y, 5);
    expect(fit.rect.y + fit.rect.height + bottom.y).toBeCloseTo(fit.availRect.y + fit.availRect.height, 5);
    const map = read('src/render/mapScene.ts'), main = read('src/main.ts');
    expect(map).toContain('panBy(dx: number, dy: number)');
    expect(map).toContain('focusTile(gx: number, gy: number)');
    expect(main).toContain('mapScene.panBy(');
    // 暗紅殘字真兇：左右下角木柵已刪
    expect(map).not.toContain('fence(24, 646');
    expect(map).not.toContain('fence(W - 30, 646');
  });

  it('抽屜預設收合、待行計算、點角色對焦選中', () => {
    const model = partyDrawerModel([
      { faction: 'player', alive: true, acted: false },
      { faction: 'player', alive: true, acted: false },
      { faction: 'player', alive: true, acted: true },
      { faction: 'player', alive: true, acted: true },
      { faction: 'enemy', alive: true, acted: false },
    ]);
    expect(model).toMatchObject({ total: 4, alive: 4, pending: 2, allDone: false, label: '隊伍 4/4', pendingLabel: '待行 2' });
    expect(partyDrawerModel([{ faction: 'player', alive: true, acted: true }]).allDone).toBe(true);
    const main = read('src/main.ts'), css = read('index.html');
    expect(main).toContain('let partyDrawerOpen = false');
    expect(css).toContain('transform:translateX(-108%);visibility:hidden');
    expect(css).toContain('#party-list.open{transform:translateX(0);visibility:visible}');
    expect(css).toContain('overflow-y:auto!important'); // 10~16人可捲
    expect(main).toContain('partyDrawerOpen = false; unlockAudio();');
  });
});

describe('#22-v7 治療公式一致性', () => {
  it('蕾娜回復杖 10+魔9/2+魅10/4=16，HP1/28實補16，19/28截斷9但HUD顯示16', () => {
    const data = loadGameData();
    const state = createGame(data, 48);
    const rena = state.units.find((u) => u.charId === 'sister_mio')!;
    const barton = state.units.find((u) => u.charId === 'barton')!;
    expect(rena.stats.mag).toBe(9);
    expect(healAmount(data, rena)).toBe(16); // 杖10 + floor(9/2)=4 + floor(10/4)=2
    barton.hp = 1; barton.maxHp = 28;
    const res = resolveCombat(data, data.chapter, rena, barton, new Rng(1));
    expect(res.events[0].healed).toBe(16);
    expect(barton.hp).toBe(17);
    expect(healDisplay(16, 9)).toEqual({ hudAmount: 16, floatAmount: 9, capped: true }); // min(16,28-19)=9
    const main = read('src/main.ts');
    expect(main).toContain('healHud.hudAmount');
  });
});

describe('#22-v7 速查卡/地形條/預測清場', () => {
  it('MV7/MV5完整、地形迴避+0完整、預測隱藏抽屜速查小地圖', () => {
    expect(quickCardLevelLine(4, 7)).toBe('LV 4　MV 7');
    expect(quickCardLevelLine(3, 5)).toBe('LV 3　MV 5');
    expect(terrainInfoText({ name: '平地', defBonus: 0, avoidBonus: 0 })).toBe('平地｜物防 +0｜迴避 +0');
    expect(terrainInfoText({ name: '村莊', defBonus: 1, avoidBonus: 10, healPercent: 20 })).toContain('回復 +20%');
    const main = read('src/main.ts'), css = read('index.html');
    expect(read('src/core/detail.ts')).toContain('quickCardLevelLine(u.level, unitMov(u))');
    expect(read('src/core/detail.ts')).toContain('[詳細]');
    expect(css).toContain('#terrain-info{max-width:none!important;width:max-content!important;overflow:visible!important');
    expect(css).toContain('#stage.in-forecast #party-list,#stage.in-forecast #party-toggle');
    expect(css).toContain('#stage.in-forecast #unit-card,#stage.in-forecast #minimap');
    expect(css).toContain('#minimap.collapsed');
    expect(main).toContain('[地圖]</button>');
    // Cut-in 拉遠＋暮紫色溫
    expect(css).toContain('img.ci-img-kai{--ci-pos-y:30%');
    expect(css).toContain('img.ci-img-barton{--ci-pos-y:38%');
    expect(read('src/render/battleScene.ts')).toContain("dusk.label = 'dusk-grade'");
  });
});
