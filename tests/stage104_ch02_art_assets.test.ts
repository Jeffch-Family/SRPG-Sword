import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { CHAPTER_SPRITES } from '../src/assets/spriteManifest';
import { EXTERNAL_ANIM, EXTERNAL_MAP_SPRITES, BATTLE_CHARS } from '../src/assets/externalAssets';
import { portraitFor, faceCropFor, anchorFor } from '../src/assets/portraits';
import { BACKGROUNDS } from '../src/assets/backgrounds';
describe('stage104 Track B Ch02 art', () => {
  it('bg paths', () => { expect(BACKGROUNDS.ch02MarchSmoke).toContain('bg_ch02_march_smoke'); expect(BACKGROUNDS.ch02BurningVillage).toContain('bg_ch02_burning_village'); });
  it('chars registered', () => { for (const c of ['ren','silas','tsukasa']) { expect(BATTLE_CHARS).toContain(c); expect(CHAPTER_SPRITES.ch02).toContain(c); expect(portraitFor(c)).toContain(c); expect(faceCropFor(c)).toContain('face'); expect(anchorFor(c).x).toBeGreaterThan(0); expect(EXTERNAL_MAP_SPRITES[c]).toContain(c); expect(Object.keys(EXTERNAL_ANIM[c]).length).toBeGreaterThanOrEqual(10); } });
  it('art source has frames/bg/portraits', () => { const s = readFileSync('src/assets/ch02Art.ts','utf8'); for (const k of ['ren','silas','tsukasa','ult_strike1','bg_ch02_march_smoke.webp','bg_ch02_burning_village.webp']) expect(s).toContain(k); expect(s.length).toBeGreaterThan(1000000); });
});
