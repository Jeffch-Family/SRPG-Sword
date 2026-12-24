import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { resolveCombat } from '../src/core/combat';
import { equippedWeapon } from '../src/core/grid';
import { Rng } from '../src/core/rng';
const read = (p: string) => readFileSync(p, 'utf8');

describe('總監#02 資料契約', () => {
  it('overkill: targetHpBefore 為真實剩餘 HP（4 受擊致死 → before 4 / after 0），含武器 id/type', () => {
    const data = loadGameData(); const state = createGame(data, 42);
    const kai = state.units.find((u) => u.uid === 'kai')!;
    const soldier = state.units.find((u) => u.uid === 'soldier_1')!;
    kai.x = 5; kai.y = 5; soldier.x = 6; soldier.y = 5; soldier.hp = 4;
    kai.stats.str = 99; // 確保 overkill
    let ev;
    for (let seed = 1; seed < 50 && !ev; seed++) {
      const k = { ...kai, hp: kai.maxHp, alive: true, stats: { ...kai.stats }, inventory: kai.inventory.map((i) => ({ ...i })) };
      const s = { ...soldier, hp: 4, alive: true, inventory: soldier.inventory.map((i) => ({ ...i })) };
      const res = resolveCombat(data, data.chapter, k, s, new Rng(seed), { forceSkill: true });
      ev = res.events.find((e) => e.actorUid === k.uid && e.hit);
      if (ev) {
        expect(ev.targetHpBefore).toBe(4);
        expect(ev.targetHpAfter).toBe(0);
        expect(ev.damage).toBeGreaterThan(4);
        expect(ev.attackerWeaponId).toBe(equippedWeapon(data, kai)?.id);
        expect(ev.attackerWeaponType).toBe('sword');
      }
    }
    expect(ev).toBeTruthy();
  });
  it('治療事件 targetHpBefore/武器為治療杖', () => {
    const data = loadGameData(); const state = createGame(data, 42);
    const mio = state.units.find((u) => u.uid === 'sister_mio')!;
    const kai = state.units.find((u) => u.uid === 'kai')!;
    mio.x = 5; mio.y = 5; kai.x = 6; kai.y = 5; kai.hp = kai.maxHp - 5;
    const res = resolveCombat(data, data.chapter, mio, kai, new Rng(1), { forceSkill: true });
    const ev = res.events[0];
    expect(ev.targetHpBefore).toBe(kai.maxHp - 5);
    expect(ev.targetHpAfter).toBeGreaterThan(ev.targetHpBefore);
    expect(ev.attackerWeaponType).toBe('staff');
    expect(ev.attackerWeaponId).toBe(equippedWeapon(data, mio)?.id);
  });
  it('battleScene 讀事件武器/preHp=targetHpBefore，main 單調防護', () => {
    const bs = read('src/render/battleScene.ts'), main = read('src/main.ts');
    expect(bs).toContain('ev.attackerWeaponId');
    expect(bs).toContain('equippedWeapon(this.data, actorUnit)');
    expect(bs).not.toContain("inventory.find((i) => this.data.weapons.get(i.itemId)?.type !== 'item')");
    expect(bs).toContain('const preHp = ev.targetHpBefore');
    expect(bs).toContain('Math.max(ev.targetHpAfter, preHp - dealt)');
    expect(main).toContain('monotonicHudHp(hudShown.get(uid), hp, kind)'); // #03 純函式單調防護
  });
  it('UI: 金錢全域/速查無金錢/指令同步/EXP標籤/版本僅標題/z-index', () => {
    const main = read('src/main.ts'), html = read('index.html');
    expect(main).not.toContain('💰 ${campaign.gold} G</span>');
    expect(main).toContain('function showCommands(u: Unit) {\n  mapScene.clearHighlights(); // #22-v8 回行動選單必清目標高亮，嚴禁紅格殘留\n  showUnitCard(u);');
    expect(main).toContain('EXP ${v}/100');
    expect(main).toContain('const showVb = !battleOverlayHidden && versionBadgeVisible(mode)'); // #22-v6 浮水印僅title且右下殘字真隱藏
    expect(html).toContain('#levelup{z-index:35');
    expect(html).toContain('#unit-detail{z-index:45;background:rgba(2,6,18,.88);backdrop-filter:blur(6px)');
    expect(html).toContain('#dialogue{z-index:22}');
    expect(html).toContain('#debug-body{max-height:45cqh;overflow-y:auto}');
    expect(html).not.toContain('#stage.has-quick-card #party-list,#stage.has-quick-card #gold-bar');
  });
});
