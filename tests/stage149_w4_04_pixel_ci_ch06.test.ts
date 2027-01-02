import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { existsSync } from 'node:fs';
// @ts-expect-error 無 @types/node
import { execFileSync } from 'node:child_process';
import { loadGameData } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { CHAPTER_ORDER } from '../src/core/campaign';
import { buildQaChapterCampaign, qaChapterIds } from '../src/core/qaMode';
import { BACKGROUNDS } from '../src/assets/backgrounds';
import { CHAPTER_SPRITES } from '../src/assets/spriteManifest';
import { EXTERNAL_SE_FILES } from '../src/audio/sfx';
import { mapSpriteHeight } from '../src/core/viewport';

const urlOf = (p: string) => new URL(`../${p}`, import.meta.url);

describe('W4-04 L1 實圖像素量測 CI 與 Ch.06《聖痕的真相》骨架', () => {
  it('可完整載入 chapter06 與 4 份對話 JSON，且正式 CHAPTER_ORDER 已串接至 Ch.01–06（L3 PASS 封板）', () => {
    const data = loadGameData('chapter06');
    expect(data.chapter.id).toBe('chapter06');
    expect(data.chapter.map.width).toBe(24);
    expect(data.chapter.map.height).toBe(18);
    expect(data.chapter.turnLimit).toBe(18);
    expect(data.chapter.turnWarningStart).toBe(15);
    expect(CHAPTER_ORDER.slice(0, 6)).toEqual(['chapter01', 'chapter02', 'chapter03', 'chapter04', 'chapter05', 'chapter06']);
    expect(qaChapterIds(data)).toContain('chapter06');

    for (const dlgId of ['ch06_opening', 'ch06_boss', 'ch06_mio_aurelia', 'ch06_ending']) {
      expect(data.dialogues.has(dlgId), `missing dialogue ${dlgId}`).toBe(true);
    }

    const qaCamp = buildQaChapterCampaign(data, 'chapter06');
    expect(qaCamp.chapterId).toBe('chapter06');
    const kai = qaCamp.party.find((m) => m.charId === 'kai')!;
    expect(kai.level).toBeGreaterThanOrEqual(13);
  });

  it('SSOT 校對：dominic 裝備暗魔法鎖魂魔典＋大癒之杖，三將撤退門檻與熔爐核心屬性正確', () => {
    const data = loadGameData('chapter06');
    const state = createGame(data);

    const dominic = state.units.find((u) => u.charId === 'dominic')!;
    expect(dominic.weapons.map((w) => w.itemId)).toEqual(['soul_cross_grimoire', 'great_mend_staff']);
    expect(dominic.retreatHpPercent).toBe(30);

    const reina = state.units.find((u) => u.charId === 'reina')!;
    expect(reina.retreatHpPercent).toBe(25);

    const aurelia = state.units.find((u) => u.charId === 'aurelia')!;
    expect(aurelia.retreatHpPercent).toBe(40);

    const core = state.units.find((u) => u.charId === 'furnace_core')!;
    expect(core.x).toBe(11);
    expect(core.y).toBe(2);
    expect(core.maxHp).toBe(60);
    expect(core.stats.def).toBe(10);
    expect(core.stats.res).toBe(8);
    expect(core.cannotCounter).toBe(true);
    expect(core.immuneToCrit).toBe(true);
    expect(core.immuneToStatus).toBe(true);
  });

  it('Ch.06 外部美術、音訊鍵、spriteManifest 與 jail_spider 地圖小人高度符合 64–72px 紅線', () => {
    expect(BACKGROUNDS.ch06PrisonGate).toBe('assets/bg/bg_ch06_battle_prison.webp');
    expect(BACKGROUNDS.ch06FurnaceCore).toBe('assets/bg/bg_ch06_furnace_core.webp');
    expect(BACKGROUNDS.ch06Map).toBe('assets/bg/bg_ch06_map.webp');
    expect(CHAPTER_SPRITES.ch06).toContain('dominic');
    expect(CHAPTER_SPRITES.ch06).toContain('jail_spider');
    expect(EXTERNAL_SE_FILES.song).toBe('se_song.ogg');
    expect(existsSync(urlOf('public/assets/audio/se_song.ogg'))).toBe(true);
    expect(existsSync(urlOf('public/assets/audio/bgm_ch06_prison.mp3'))).toBe(true);

    const spiderH = mapSpriteHeight('jail_spider', 'monster_beast', false);
    expect(spiderH).toBeGreaterThanOrEqual(64);
    expect(spiderH).toBeLessThanOrEqual(72);

    const shop = loadGameData('chapter06').shops.get('chapter06')!;
    expect(shop.armory.indexOf('naginata')).toBeGreaterThanOrEqual(0);
    expect(shop.armory.indexOf('naginata')).toBeLessThan(3);
  });

  it('scripts/check-sprite-metrics.mjs L1 實圖像素量測腳本執行通過（exit 0）', () => {
    // @ts-expect-error 無 @types/node
    const proc = process as { execPath: string; cwd: () => string };
    const out = execFileSync(proc.execPath, ['scripts/check-sprite-metrics.mjs'], {
      cwd: proc.cwd(),
      encoding: 'utf8',
    });
    expect(out).toContain('[check:sprites] PASS');
  });
});
