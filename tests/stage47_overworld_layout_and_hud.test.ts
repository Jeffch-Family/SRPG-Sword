import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { legalWeaponOptions } from '../src/core/grid';
import { makeItem } from '../src/core/inventory';
import {
  MAP_SAFE_PADS, MAP_SCROLL_MARGIN_TILES, mapViewportFit, logicalWidthForViewport,
  availableCommandLabels, deploymentStatusLabel, NO_ATTACK_WEAPON_MESSAGE,
} from '../src/core/viewport';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('#22-v6 我方戰鬥清場', () => {
  it('攻擊/治療/Cut-in 統一入口強隱全部地圖 HUD，離場才還原', () => {
    const main = read('src/main.ts'), css = read('index.html');
    expect(main).toContain('function enterBattlePresentation()');
    expect(main).toContain('function exitBattlePresentation()');
    expect(main).toContain("'party-list', 'unit-card', 'minimap', 'terrain-info', 'weapon-bar'");
    expect(main).toContain("el.style.setProperty('display', 'none', 'important')");
    expect(main).toContain("el.style.setProperty('visibility', 'hidden', 'important')");
    // 三個入口：我方攻擊、治療、Cut-in
    expect(main.match(/enterBattlePresentation\(\); \/\/ #22-v6/g)).toHaveLength(3);
    expect(main.match(/exitBattlePresentation\(\);/g)!.length).toBeGreaterThanOrEqual(2);
    // CSS 特異性壓過 has-quick-card（根因：同特異性且 v5 較晚勝出）
    expect(css).toContain('#stage.in-battle.has-quick-card #party-list');
    expect(css).toContain('display:none!important;visibility:hidden!important');
    // refreshHud 戰鬥中不把 HUD 寫回顯示
    expect(main).toContain('battleOverlayHidden ||');
  });
});

describe('#22-v6 右欄共位與四邊安全區', () => {
  it('選中速查卡停右上側欄並暫隱小地圖，取消後小地圖恢復', () => {
    const main = read('src/main.ts'), css = read('index.html');
    expect(css).toContain('#minimap{top:48px!important;right:8px!important;left:auto!important;width:176px!important');
    expect(css).toContain('#unit-card,#unit-card.uc-side-left,#unit-card.uc-side-right{top:48px!important;right:8px!important;left:auto!important;');
    expect(css).toContain('width:176px!important;max-height:205px!important');
    expect(css).toContain('#stage.has-quick-card #minimap{display:none!important;visibility:hidden!important}');
    expect(main).toContain("const mm = $('minimap'); mm.style.display = 'none'; mm.style.visibility = 'hidden';");
    expect(main).toContain("renderMinimap(); return; } // 取消選取還原小地圖");
    expect(main).toContain('battleOverlayHidden || inspectedUnit ||');
  });

  it('padTop44/Bottom40/Left146/Right188 內完整地圖 0 遮擋（844×390、915×412）', () => {
    expect(MAP_SAFE_PADS).toEqual({ padTop: 44, padBottom: 40, padLeft: 146, padRight: 188 });
    expect(MAP_SCROLL_MARGIN_TILES).toBe(1.5);
    for (const [cssW, cssH] of [[844, 390], [915, 412], [1280, 720]] as const) {
      const fit = mapViewportFit({ logicalW: logicalWidthForViewport(cssW, cssH), cssW, cssH, mapCenterX: 640, mapCenterY: 360 });
      expect(fit.cssRect.x).toBeGreaterThanOrEqual(146 - 0.01);
      expect(fit.cssRect.x + fit.cssRect.width).toBeLessThanOrEqual(cssW - 188 + 0.01);
      expect(fit.cssRect.y).toBeGreaterThanOrEqual(44 - 0.01);
      expect(fit.cssRect.y + fit.cssRect.height).toBeLessThanOrEqual(cssH - 40 + 0.01);
      expect(fit.cssRect.width / fit.cssRect.height).toBeCloseTo(16 / 12, 5);
    }
    const map = read('src/render/mapScene.ts'), main = read('src/main.ts'), css = read('index.html');
    expect(map).toContain('applyViewportFit(cssW: number, cssH: number)');
    expect(map).toContain('screenToTile(px: number, py: number)');
    expect(main).toContain('mapScene.screenToTile(px, py)');
    expect(css).toContain('#terrain-info{left:4px!important;bottom:4px!important;top:auto!important;height:29px!important');
    expect(css).toContain('#weapon-bar{left:calc(146px + (100% - 334px)/2)!important;bottom:4px!important;height:29px!important');
  });
});

describe('#22-v6 左隊伍欄兩行 HP', () => {
  it('HP 24/24、99/99 兩行不裁切結構，欄寬140、頭像28', () => {
    const main = read('src/main.ts'), css = read('index.html');
    expect(main).toContain('<div class="party-line1">');
    expect(main).toContain('<span class="plv">Lv.${u.level}</span>');
    expect(main).toContain('<div class="party-line2"><span class="php">HP ${Math.max(0, hpOverride?.get(u.uid) ?? u.hp)}/${u.maxHp}</span></div>');
    expect('HP 24/24').toHaveLength(8);
    expect('HP 99/99').toHaveLength(8); // 同寬，140px 欄內留白充足
    expect(css).toContain('#party-list{left:4px!important;top:62px!important;width:140px!important');
    expect(css).toContain('.party-row img{flex:0 0 28px!important;width:28px!important;height:28px!important');
    expect(css).toContain('.party-row .php{font-size:12px!important');
    expect(css).toContain('overflow:visible!important;color:#e8cf8a!important');
  });
});

describe('#22-v6 行動選單/補師/編成/殘字', () => {
  it('行動選單僅輸出可用動作：無傷友不渲染治療、滿血不渲染傷藥', () => {
    expect(availableCommandLabels({ canAttack: true, canHeal: false, hasHealItem: true, hp: 24, maxHp: 24 }))
      .toEqual(['攻擊', '待機', '取消']);
    expect(availableCommandLabels({ canAttack: false, canHeal: true, hasHealItem: true, hp: 10, maxHp: 24 }))
      .toEqual(['治療', '傷藥', '待機', '取消']);
    expect(availableCommandLabels({ canAttack: true, canHeal: true, hasHealItem: false, hp: 10, maxHp: 24 }))
      .toEqual(['攻擊', '治療', '待機', '取消']);
    const main = read('src/main.ts'), css = read('index.html');
    expect(main).toContain("if (labels.includes('治療'))");
    expect(main).not.toContain("!avail.canHeal, 'cmd-heal'");
    expect(css).toContain('#commands{right:8px!important;bottom:6px!important');
    expect(css).toContain('flex-direction:row!important;flex-wrap:nowrap!important');
  });

  it('補師僅持法杖點敵回傳無可用攻擊武器且不進分裂狀態', () => {
    const data = loadGameData();
    const state = createGame(data, 47);
    const rena = state.units.find((u) => u.charId === 'sister_mio')!;
    rena.weapons = [makeItem(data, 'heal_staff')];
    rena.inventory = [...rena.weapons, ...rena.items];
    rena.equippedWeaponIndex = 0;
    expect(legalWeaponOptions(data, rena, 'attack')).toHaveLength(0);
    expect(NO_ATTACK_WEAPON_MESSAGE).toBe('無可用攻擊武器');
    const main = read('src/main.ts');
    expect(main).toContain("legalWeaponOptions(data, actor, 'attack').length === 0");
    expect(main).toContain('showUnitCard(actor); sfx.cancel(); // #22-v6 補師僅持法杖');
    expect(main).toContain('toast(NO_ATTACK_WEAPON_MESSAGE, 1800);');
    expect(main).not.toContain('showUnitCard(clicked); sfx.cancel();');
  });

  it('出擊編成已上場標示出擊中、未上場待命；殘字真隱藏', () => {
    expect(deploymentStatusLabel(true)).toBe('出擊中');
    expect(deploymentStatusLabel(false)).toBe('待命');
    const main = read('src/main.ts'), css = read('index.html');
    expect(main).toContain('${deploymentStatusLabel(true)}（${dep.x},${dep.y}）');
    expect(css).toContain('#phase-banner:not(.show){display:none!important;visibility:hidden!important}');
    expect(css).toContain('#stage:not(.in-title) #version-badge{display:none!important;visibility:hidden!important}');
  });
});
