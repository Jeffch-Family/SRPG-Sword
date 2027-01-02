import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { existsSync, readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { resolveCueBgm } from '../src/audio/bgmLogic';
import { equippedWeapon } from '../src/core/grid';
import { canEquip } from '../src/core/inventory';
import { buildQaChapterCampaign } from '../src/core/qaMode';
import { applyReinforcements, createGame } from '../src/core/state';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// 既有章節凍結之歷史例外清單（僅允許下列舊項，禁止新增無效對話 cue；不強改舊劇情）
const FROZEN_LEGACY_BGM_EXCEPTIONS = [
  'ch05_opening#0:epic_rival',
  'ch08_opening#1:epic_rival',
];
const FROZEN_LEGACY_SFX_EXCEPTIONS = [
  'ch05_marcus_kotone#0:wind',
  'ch08_roland_arrive#0:wind',
];

describe('stage164: all-chapter L1 equipment/dialogue guards & reusable QA tooling spec', () => {
  it('ensures every combat-capable unit (incl. reinforcements) in ALL chapters legally equips its weapons', () => {
    const baseData = loadGameData('chapter01');
    const chapterIds = [...baseData.chapters.keys()].sort();
    expect(chapterIds.length).toBeGreaterThanOrEqual(8);

    const phases = ['player', 'enemy', 'enemy2', 'ally_npc'] as const;
    for (const chId of chapterIds) {
      const data = loadGameData(chId);
      const camp = buildQaChapterCampaign(data, chId, 'casual');
      const st = createGame(data, 42, { party: camp.party });
      const maxTurn = Math.max(1, ...data.chapter.events.map((e) => e.turn ?? 1));
      for (let t = 1; t <= maxTurn; t++) {
        st.turn = t;
        for (const ph of phases) {
          applyReinforcements(st, camp.party, ph);
        }
      }

      for (const u of st.units) {
        for (const w of u.weapons ?? []) {
          const check = canEquip(data, u, w.itemId);
          expect(check.ok, `${chId} ${u.uid} (${u.charId}) cannot equip ${w.itemId}: ${check.reason}`).toBe(true);
        }
        const usableCount = data.classes.get(u.classId)?.usableWeapons.length ?? 0;
        if (u.isStructure || usableCount === 0) continue;
        expect(equippedWeapon(data, u), `${chId} ${u.uid} (${u.charId}) is unarmed`).not.toBeNull();
      }
    }
  });

  it('validates speaker, bg, bgm & sfx cues across all registered dialogues (freezing legacy exceptions)', () => {
    const data = loadGameData('chapter01');

    const bgSrc = read('src/assets/backgrounds.ts');
    const bgBlock = bgSrc.slice(bgSrc.indexOf('export const BACKGROUNDS'), bgSrc.indexOf('} as const;'));
    const bgKeys = new Set([...bgBlock.matchAll(/^\s*([a-zA-Z0-9_]+)\s*:/gm)].map((m) => m[1]));

    const sfxSrc = read('src/audio/sfx.ts');
    const m = sfxSrc.match(/const SE_FILE:\s*Record<string,\s*string>\s*=\s*\{([\s\S]*?)\};/);
    const seFile = Object.fromEntries(
      [...(m?.[1] ?? '').matchAll(/([a-zA-Z0-9_]+)\s*:\s*'([^']+)'/g)].map((p) => [p[1], p[2]]),
    );
    const isValidCueSfx = (key: string): boolean => {
      if (key === 'song' || key === 'se_song') return true;
      if (seFile[key]) return true;
      return Object.keys(seFile).some(
        (k) => seFile[k] === `${key}.ogg` || `se_${k.replace(/[A-Z]/g, (ch) => `_${ch.toLowerCase()}`)}` === key,
      );
    };

    const badBgm: string[] = [];
    const badSfx: string[] = [];
    for (const [id, dlg] of data.dialogues) {
      dlg.lines.forEach((line, idx) => {
        if (line.speaker) {
          expect(data.characters.has(line.speaker), `${id}#${idx} unknown speaker ${line.speaker}`).toBe(true);
        }
        if (line.bg) {
          expect(bgKeys.has(line.bg), `${id}#${idx} unknown bg ${line.bg}`).toBe(true);
        }
        if (line.bgm && resolveCueBgm(line.bgm) === null) {
          badBgm.push(`${id}#${idx}:${line.bgm}`);
        }
        if (line.sfx && !isValidCueSfx(line.sfx)) {
          badSfx.push(`${id}#${idx}:${line.sfx}`);
        }
      });
    }

    expect(badBgm.sort()).toEqual([...FROZEN_LEGACY_BGM_EXCEPTIONS].sort());
    expect(badSfx.sort()).toEqual([...FROZEN_LEGACY_SFX_EXCEPTIONS].sort());
  });

  it('ships reusable QA scripts, chapter08 config example & zero-read rules in QA_PLAYTEST_SPEC.md', () => {
    for (const rel of [
      'scripts/qa-playtest.py',
      'scripts/compose-qa-overview.mjs',
      'scripts/qa-configs/chapter08.json',
    ]) {
      expect(existsSync(new URL(`../${rel}`, import.meta.url)), `missing ${rel}`).toBe(true);
    }

    const py = read('scripts/qa-playtest.py');
    for (const prim of [
      'enterBattleFromPrep',
      'ensureIdle',
      'openCommandsAt',
      'runBattle',
      'endTurnWithConfirm',
      'suspendAndReload',
      '--chapter',
      '--only',
    ]) {
      expect(py, `qa-playtest.py missing ${prim}`).toContain(prim);
    }

    const cfg = JSON.parse(read('scripts/qa-configs/chapter08.json'));
    expect(cfg.chapterId).toBe('chapter08');
    expect(cfg.tiles).toHaveLength(12);

    const spec = read('docs/QA_PLAYTEST_SPEC.md');
    for (const term of [
      '零讀圖原則',
      '零讀圖操作紅線',
      '單格重拍原則',
      '工作階段拆分',
      '--only=',
      '--reporter=dot',
      'scripts/qa-playtest.py',
    ]) {
      expect(spec, `QA_PLAYTEST_SPEC.md missing ${term}`).toContain(term);
    }
  });
});
