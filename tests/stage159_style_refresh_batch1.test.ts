import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { existsSync, readFileSync, statSync } from 'node:fs';
import { BATTLE_CHARS, EXTERNAL_MAP_SPRITES, NON_BATTLE_MAP_CHARS } from '../src/assets/externalAssets';
import { FACE_CROPS } from '../src/assets/faceCrops';
import { NEW_PORTRAITS, portraitFor } from '../src/assets/portraits';

const BATCH1_IDS = [
  'valhart',
  'imperial_cavalier',
  'kai',
  'mio',
  'shiori',
  'barton',
  'elena',
  'saku',
  'ren',
  'tsukasa',
] as const;

const urlOf = (p: string) => new URL(`../${p}`, import.meta.url);
const readText = (p: string) => readFileSync(urlOf(p), 'utf8');

describe('stage159: B-version style refresh Batch 1 (10 chars, 30 WebPs)', () => {
  it('ships all 30 non-empty WebPs across portraits/, face/, and map/', () => {
    for (const id of BATCH1_IDS) {
      for (const dir of ['portraits', 'face', 'map'] as const) {
        const rel = `public/assets/${dir}/${id}.webp`;
        expect(existsSync(urlOf(rel)), `missing ${rel}`).toBe(true);
        expect(statSync(urlOf(rel)).size, `empty ${rel}`).toBeGreaterThan(1000);
      }
    }
  });

  it('lifts embedded HERO_PORTRAITS overrides for kai/mio/barton/shiori and points all Batch 1 chars to external WebPs', () => {
    for (const id of BATCH1_IDS) {
      const expectedPortrait = `assets/portraits/${id}.webp`;
      expect(NEW_PORTRAITS[id], `NEW_PORTRAITS:${id}`).toBe(expectedPortrait);
      expect(portraitFor(id), `portraitFor:${id}`).toBe(expectedPortrait);
      expect(FACE_CROPS[id], `FACE_CROPS:${id}`).toBe(`assets/face/${id}.webp`);
      expect(EXTERNAL_MAP_SPRITES[id], `EXTERNAL_MAP_SPRITES:${id}`).toBe(`assets/map/${id}.webp`);
    }
  });

  it('registers shiori map sprite via NON_BATTLE_MAP_CHARS without inflating BATTLE_CHARS', () => {
    expect(NON_BATTLE_MAP_CHARS).toContain('shiori');
    expect(EXTERNAL_MAP_SPRITES.shiori).toBe('assets/map/shiori.webp');
    expect(BATTLE_CHARS).not.toContain('shiori');
    expect(BATTLE_CHARS.length).toBe(54);
  });

  it('protects Batch 1 legacy-overlapping IDs from base64 overwrite in scripts/extract-assets.mjs', () => {
    const ext = readText('scripts/extract-assets.mjs');
    expect(ext).toContain('PUBLIC_MAP_OVERRIDES');
    expect(ext).toContain('PUBLIC_FACE_OVERRIDES');
    expect(ext).toContain('PUBLIC_PORTRAIT_OVERRIDES');
    for (const id of ['mio', 'kai', 'barton', 'ren', 'tsukasa']) {
      expect(ext, `map override:${id}`).toContain(`'${id}'`);
    }
    expect(ext, 'shiori override').toContain("'shiori'");
  });

  it('ships all 30 Batch 2 WebPs across portraits/, face/, and map/ with external resolution', () => {
    const BATCH2_IDS = [
      'marcus',
      'kotone',
      'hayato',
      'kenta',
      'noah',
      'aurelia',
      'reina',
      'dominic',
      'riku',
      'suzu',
    ] as const;
    for (const id of BATCH2_IDS) {
      for (const dir of ['portraits', 'face', 'map'] as const) {
        const rel = `public/assets/${dir}/${id}.webp`;
        expect(existsSync(urlOf(rel)), `missing ${rel}`).toBe(true);
        expect(statSync(urlOf(rel)).size, `empty ${rel}`).toBeGreaterThan(1000);
      }
      expect(NEW_PORTRAITS[id], `NEW_PORTRAITS:${id}`).toBe(`assets/portraits/${id}.webp`);
      expect(portraitFor(id), `portraitFor:${id}`).toBe(`assets/portraits/${id}.webp`);
      expect(FACE_CROPS[id], `FACE_CROPS:${id}`).toBe(`assets/face/${id}.webp`);
      expect(EXTERNAL_MAP_SPRITES[id], `EXTERNAL_MAP_SPRITES:${id}`).toBe(`assets/map/${id}.webp`);
    }
  });

  it('ships all 30 Batch 3 WebPs, lifts nia/sister_mio/boss_garem overrides, and guards extract-assets.mjs', () => {
    const BATCH3_IDS = [
      'barto',
      'boss_garem',
      'gareth',
      'lilith',
      'makoto',
      'mars',
      'nia',
      'onizuka',
      'sister_mio',
      'viktor',
    ] as const;
    for (const id of BATCH3_IDS) {
      for (const dir of ['portraits', 'face', 'map'] as const) {
        const rel = `public/assets/${dir}/${id}.webp`;
        expect(existsSync(urlOf(rel)), `missing ${rel}`).toBe(true);
        expect(statSync(urlOf(rel)).size, `empty ${rel}`).toBeGreaterThan(1000);
      }
      expect(NEW_PORTRAITS[id], `NEW_PORTRAITS:${id}`).toBe(`assets/portraits/${id}.webp`);
      expect(portraitFor(id), `portraitFor:${id}`).toBe(`assets/portraits/${id}.webp`);
      expect(FACE_CROPS[id], `FACE_CROPS:${id}`).toBe(`assets/face/${id}.webp`);
      expect(EXTERNAL_MAP_SPRITES[id], `EXTERNAL_MAP_SPRITES:${id}`).toBe(`assets/map/${id}.webp`);
    }
    const ext = readText('scripts/extract-assets.mjs');
    for (const id of ['boss_garem', 'nia', 'sister_mio']) {
      expect(ext, `Batch 3 override:${id}`).toContain(`'${id}'`);
    }
  });

  it('ships all 30 Batch 4 WebPs, switches soldier/enemy_archer/enemy_mage/brigand to external portraits, and guards extract-assets.mjs', () => {
    const BATCH4_IDS = [
      'soldier',
      'enemy_archer',
      'enemy_mage',
      'brigand',
      'imperial_cleric',
      'demon_warrior',
      'demon_shaman',
      'demon_archer',
      'demon_dark_knight',
      'harpy',
    ] as const;
    for (const id of BATCH4_IDS) {
      for (const dir of ['portraits', 'face', 'map'] as const) {
        const rel = `public/assets/${dir}/${id}.webp`;
        expect(existsSync(urlOf(rel)), `missing ${rel}`).toBe(true);
        expect(statSync(urlOf(rel)).size, `empty ${rel}`).toBeGreaterThan(1000);
      }
      expect(NEW_PORTRAITS[id], `NEW_PORTRAITS:${id}`).toBe(`assets/portraits/${id}.webp`);
      expect(portraitFor(id), `portraitFor:${id}`).toBe(`assets/portraits/${id}.webp`);
      expect(FACE_CROPS[id], `FACE_CROPS:${id}`).toBe(`assets/face/${id}.webp`);
      expect(EXTERNAL_MAP_SPRITES[id], `EXTERNAL_MAP_SPRITES:${id}`).toBe(`assets/map/${id}.webp`);
    }
    const ext = readText('scripts/extract-assets.mjs');
    for (const setName of ['PUBLIC_MAP_OVERRIDES', 'PUBLIC_FACE_OVERRIDES', 'PUBLIC_PORTRAIT_OVERRIDES'] as const) {
      const m = ext.match(new RegExp(`const ${setName} = new Set\\(\\[([^\\]]+)\\]\\)`));
      expect(m, `missing ${setName}`).toBeTruthy();
      for (const id of ['soldier', 'enemy_archer', 'enemy_mage', 'brigand']) {
        expect(m![1], `${setName}:${id}`).toContain(`'${id}'`);
      }
    }
  });

  it('ships all 18 Batch 5 monster WebPs across portraits/, face/, and map/ with external resolution', () => {
    const BATCH5_IDS = [
      'dark_wyvern',
      'dire_wolf',
      'evil_eye',
      'jail_spider',
      'ogre_beast',
      'skeleton',
    ] as const;
    for (const id of BATCH5_IDS) {
      for (const dir of ['portraits', 'face', 'map'] as const) {
        const rel = `public/assets/${dir}/${id}.webp`;
        expect(existsSync(urlOf(rel)), `missing ${rel}`).toBe(true);
        expect(statSync(urlOf(rel)).size, `empty ${rel}`).toBeGreaterThan(1000);
      }
      expect(NEW_PORTRAITS[id], `NEW_PORTRAITS:${id}`).toBe(`assets/portraits/${id}.webp`);
      expect(portraitFor(id), `portraitFor:${id}`).toBe(`assets/portraits/${id}.webp`);
      expect(FACE_CROPS[id], `FACE_CROPS:${id}`).toBe(`assets/face/${id}.webp`);
      expect(EXTERNAL_MAP_SPRITES[id], `EXTERNAL_MAP_SPRITES:${id}`).toBe(`assets/map/${id}.webp`);
    }
  });

  it('ships all 6 Batch 5B WebPs (lise/silas), retires legacy portrait overrides, and guards extract-assets.mjs (50/50 B-version)', () => {
    const BATCH5B_IDS = ['lise', 'silas'] as const;
    for (const id of BATCH5B_IDS) {
      for (const dir of ['portraits', 'face', 'map'] as const) {
        const rel = `public/assets/${dir}/${id}.webp`;
        expect(existsSync(urlOf(rel)), `missing ${rel}`).toBe(true);
        expect(statSync(urlOf(rel)).size, `empty ${rel}`).toBeGreaterThan(1000);
      }
      expect(NEW_PORTRAITS[id], `NEW_PORTRAITS:${id}`).toBe(`assets/portraits/${id}.webp`);
      expect(portraitFor(id), `portraitFor:${id}`).toBe(`assets/portraits/${id}.webp`);
      expect(FACE_CROPS[id], `FACE_CROPS:${id}`).toBe(`assets/face/${id}.webp`);
      expect(EXTERNAL_MAP_SPRITES[id], `EXTERNAL_MAP_SPRITES:${id}`).toBe(`assets/map/${id}.webp`);
    }
    const portraitsSrc = readText('src/assets/portraits.ts');
    expect(portraitsSrc).not.toContain('HERO_PORTRAITS');
    expect(portraitsSrc).not.toContain("from './portraits/lise.webp'");
    const ext = readText('scripts/extract-assets.mjs');
    for (const setName of ['PUBLIC_MAP_OVERRIDES', 'PUBLIC_FACE_OVERRIDES', 'PUBLIC_PORTRAIT_OVERRIDES'] as const) {
      const m = ext.match(new RegExp(`const ${setName} = new Set\\(\\[([^\\]]+)\\]\\)`));
      expect(m, `missing ${setName}`).toBeTruthy();
      for (const id of BATCH5B_IDS) {
        expect(m![1], `${setName}:${id}`).toContain(`'${id}'`);
      }
    }
  });
});
