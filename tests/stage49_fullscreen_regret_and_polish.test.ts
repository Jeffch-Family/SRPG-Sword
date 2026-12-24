import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { findBestApproachTile, legalWeaponOptions, threatRange } from '../src/core/grid';
import { makeItem } from '../src/core/inventory';
import {
  regretEnemyDecision, emptyTileDecision, detailOpenAllowed, toastAllowedIn,
  screenToTileCoords, battleBgGrade, VIGNETTE_STRENGTH,
  mapViewportFit, logicalWidthForViewport,
} from '../src/core/viewport';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
function setup() {
  const data = loadGameData();
  const state = createGame(data, 49);
  const by = (id: string) => state.units.find((u) => u.charId === id)!;
  const foe = () => state.units.find((u) => u.faction === 'enemy' && !u.isBoss)!;
  return { data, state, by, foe };
}

describe('#22-v8 後悔點敵切檢視', () => {
  it('射程外敵人：無落腳格→取消選取切檢視（不鎖死）；範圍內→一鍵攻擊', () => {
    const { data, state, by, foe } = setup();
    const barton = by('barton'); const enemy = foe();
    barton.x = 0; barton.y = 11; enemy.x = 15; enemy.y = 0; // 遠在移動+射程外
    const hasWeapon = legalWeaponOptions(data, barton, 'attack').length > 0;
    const plan = findBestApproachTile(data, data.chapter, state.units, barton, enemy, 'attack');
    expect(hasWeapon).toBe(true);
    expect(plan).toBeNull();
    expect(regretEnemyDecision(hasWeapon, !!plan)).toBe('inspect-enemy');
    enemy.x = 5; enemy.y = 11; // 拉進可達範圍
    const plan2 = findBestApproachTile(data, data.chapter, state.units, barton, enemy, 'attack');
    expect(plan2).not.toBeNull();
    expect(regretEnemyDecision(hasWeapon, !!plan2)).toBe('smart-attack');
    const main = read('src/main.ts');
    expect(main).toContain("regretEnemyDecision(hasWeapon, hasApproach) === 'inspect-enemy'");
    expect(main).toContain('function inspectEnemy(u: Unit)');
    expect(main).toContain('threatRange(data, data.chapter, state.units, u)'); // 紅區威脅範圍
  });

  it('補師僅持法杖點敵：無攻擊武器→切檢視敵人，不跳錯誤鎖死', () => {
    const { data, state, by, foe } = setup();
    const rena = by('sister_mio'); const enemy = foe();
    rena.weapons = [makeItem(data, 'heal_staff')];
    rena.inventory = [...rena.weapons, ...rena.items];
    rena.equippedWeaponIndex = 0;
    rena.x = 2; rena.y = 11; enemy.x = 4; enemy.y = 11; // 就在旁邊也一樣切檢視
    const hasWeapon = legalWeaponOptions(data, rena, 'attack').length > 0;
    expect(hasWeapon).toBe(false);
    expect(regretEnemyDecision(hasWeapon, false)).toBe('inspect-enemy');
    expect(threatRange(data, data.chapter, state.units, enemy).size).toBeGreaterThan(0);
  });

  it('移動範圍外空地立即取消選取；範圍內移動', () => {
    expect(emptyTileDecision(true)).toBe('move');
    expect(emptyTileDecision(false)).toBe('deselect');
    const main = read('src/main.ts');
    expect(main).toContain("emptyTileDecision(!!tile) === 'move'");
    expect(main).toContain('deselect(); // #22-v8 移動範圍外空地');
    // 補師傷友翠綠框+十字標記
    expect(main).toContain('healMarkers.add(`${ally.x},${ally.y}`)');
    expect(read('src/render/mapScene.ts')).toContain('可一鍵治療傷友：醒目翠綠外框＋治療十字');
  });
});

describe('#22-v8 全螢幕/resize 重繪與狀態鎖', () => {
  it('resize/fullscreen 後座標映射重算：格中心往返零偏移', () => {
    for (const [cssW, cssH] of [[915, 360], [915, 412], [844, 390]] as const) {
      const logicalW = logicalWidthForViewport(cssW, cssH);
      const mapX = Math.round((logicalW - 16 * 60) / 2);
      const fit = mapViewportFit({ logicalW, cssW, cssH, mapCenterX: mapX + 480, mapCenterY: 360 });
      for (const [gx, gy] of [[0, 0], [3, 6], [15, 11]] as const) {
        const px = (mapX + gx * 60 + 30) * fit.scale + fit.position.x;
        const py = (gy * 60 + 30) * fit.scale + fit.position.y;
        expect(screenToTileCoords(px, py, fit.position.x, fit.position.y, fit.scale, mapX, 0))
          .toEqual({ gx, gy });
      }
    }
    const main = read('src/main.ts'), map = read('src/render/mapScene.ts'), css = read('index.html');
    expect(main).toContain('window.visualViewport');
    expect(main).toContain("setProperty('--app-h'");
    expect(main).toContain("document.addEventListener('fullscreenchange'");
    expect(main).toContain('window.setTimeout(applyViewport, 350)');
    expect(main).toContain('function refreshInteractionOverlays()');
    expect(map).toContain('pruneOrphanUnitSprites()');
    expect(map).toContain('redrawOverlays()');
    expect(css).toContain('#stage{width:var(--app-w,100dvw)!important;height:var(--app-h,100dvh)!important}');
    expect(css).toContain('#commands{bottom:max(6px,var(--safe-b))!important');
  });

  it('command/target 禁誤開詳細；合法目標進預測、取消清疊層回選單', () => {
    expect(detailOpenAllowed('command')).toBe(false);
    expect(detailOpenAllowed('target')).toBe(false);
    expect(detailOpenAllowed('idle')).toBe(true);
    expect(detailOpenAllowed('move')).toBe(true);
    expect(detailOpenAllowed('forecast')).toBe(false);
    const main = read('src/main.ts');
    expect(main).toContain('if (!detailOpenAllowed(mode)) return; longPressed = true');
    expect(main).toContain('if (!detailOpenAllowed(mode)) return; // #22-v8 command/target 禁誤開詳細頁');
    // 攻擊目標選取有 × 取消，退選單清高亮；showCommands 統一清高亮
    expect(main).toContain("cancel.className = 'cmd-btn cmd-cancel'");
    expect(main).toContain('mapScene.clearHighlights(); showCommands(selected!);');
    expect(main).toContain('mapScene.clearHighlights(); // #22-v8 回行動選單必清目標高亮');
    expect(main).toContain('showForecast(t); // 預測內仍可切換全部可用攻擊武器');
  });
});

describe('#22-v8 速查底排/Toast/背景色溫', () => {
  it('速查卡 height auto+padding-bottom 8px 六格不切；預測/VN Toast 隱藏', () => {
    const css = read('index.html'), main = read('src/main.ts');
    expect(css).toContain('#unit-card{height:auto!important;max-height:none!important;overflow:visible!important;clip-path:none!important;');
    expect(css).toContain('padding:9px 11px 8px!important');
    expect(css).toContain('#stage.in-forecast #toast,#stage.in-dialogue #toast{display:none!important;visibility:hidden!important}');
    expect(toastAllowedIn('forecast')).toBe(false);
    expect(toastAllowedIn('dialogue')).toBe(false);
    expect(toastAllowedIn('idle')).toBe(true);
    expect(main).toContain('clearToast(); // #22-v8 預測卡開啟隱藏「選擇攻擊目標」提示條');
    expect(main).toContain('clearToast(); // #22-v8 VN對話隱藏戰場Toast');
    expect(main).toContain('if (!toastAllowedIn(mode)) { clearToast(); return; }');
  });

  it('森林與木橋皆輕度暮色、亮度不低於閾值；暗角減40%', () => {
    const bridge = battleBgGrade('bridge'), forest = battleBgGrade('forest'), plain = battleBgGrade('plain');
    expect(bridge.tint).toBe(0xf2c49b); // #22-v10 暖紫暮霞壓正午天藍
    expect(forest.tint).toBe(0xd9b8a6); // #22-v10 森林同暮色
    expect(bridge.duskAlpha).toBeLessThan(0.20);
    expect(forest.duskAlpha).toBeLessThan(0.20);
    expect(bridge.brightness).toBeGreaterThanOrEqual(0.65);
    expect(forest.brightness).toBeGreaterThanOrEqual(0.65);
    expect(forest.brightness).toBeLessThan(plain.brightness); // 壓正午亮綠
    expect(VIGNETTE_STRENGTH.normal).toBeCloseTo(0.22 * 0.6, 5);
    expect(VIGNETTE_STRENGTH.boss).toBeCloseTo(0.36 * 0.6, 5);
    const battle = read('src/render/battleScene.ts');
    expect(battle).toContain('bg.tint = grade.tint');
    expect(battle).not.toContain('0xa898c0');
    expect(battle).toContain('VIGNETTE_STRENGTH.normal');
    // 覆層只在 bgLayer（角色之下），精靈/特效不被壓暗
    expect(battle).toContain("dusk.label = 'dusk-grade';"); expect(battle).toContain('wrap.addChild(dusk);');
  });
});
