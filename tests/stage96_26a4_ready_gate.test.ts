import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { preloadChapterAssets, raceReadyGate, READY_GATE_TIMEOUT_MS, releaseChapterAssets } from '../src/assets/chapterPreloader';
import { shouldPlayEntranceRun, ENTRANCE_RUN_MIN_PX } from '../src/render/battleScene';
const read = (p: string) => readFileSync(p, 'utf8');

describe('#26-A4 Ready Gate與預載decode', () => {
  it('gate就緒即放行、超時保底放行、缺圖降級放行', async () => {
    expect(READY_GATE_TIMEOUT_MS).toBe(800);
    await expect(raceReadyGate(Promise.resolve(), 800)).resolves.toBe(true);
    await expect(raceReadyGate(new Promise(() => {}), 20)).resolves.toBe(false);
    await expect(raceReadyGate(Promise.reject(new Error('missing')), 800)).resolves.toBe(true);
  });
  it('章節預載含背景並計數', async () => {
    releaseChapterAssets();
    const r = await preloadChapterAssets('ch02', {
      backgroundUrls: ['bg/plain.webp', 'bg/forest.webp', 'bg/bridge.webp'],
      probe: async (u) => u.startsWith('bg/'),
    });
    expect(r.backgroundsLoaded).toBe(3);
    const pre = read('src/assets/chapterPreloader.ts');
    expect(pre).toContain('img.decode()');
    const main = read('src/main.ts');
    expect(main).toContain('BACKGROUNDS.forestBattle');
    expect(main).toContain('BACKGROUNDS.bridgeBattle');
  });
  it('HUD經onReady在舞台就緒後才畫，不搶先疊黑屏/地圖', () => {
    const main = read('src/main.ts');
    expect(main).toContain('onReady: () => { mapScene.root.visible = false; battleHud('); // #26-A7
    expect(main.indexOf('onReady: () => { mapScene.root.visible = false; battleHud(attacker')).toBeGreaterThan(main.indexOf('await battleScene.show(attacker'));
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain('raceReadyGate(Promise.allSettled');
    expect(bs.indexOf('this.root.visible = true')).toBeLessThan(bs.indexOf('opts?.onReady?.()'));
  });
});

describe('#26-A4 防守騎兵入場不原地run', () => {
  it('位移<=40px不播run、>40px才跑', () => {
    expect(ENTRANCE_RUN_MIN_PX).toBe(40);
    expect(shouldPlayEntranceRun(1210, 1170)).toBe(false); // 巴頓右緣clamp後短位移
    expect(shouldPlayEntranceRun(1170, 1170)).toBe(false);
    expect(shouldPlayEntranceRun(740, 1170)).toBe(true);
    const bs = read('src/render/battleScene.ts');
    expect(bs).toContain("else { f.root.x = f.homeX; this.setFrame(f, 'idle'); }");
  });
});
