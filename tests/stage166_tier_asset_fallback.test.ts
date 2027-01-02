import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { execFileSync } from 'node:child_process';
// @ts-expect-error 無 @types/node
import { existsSync, readFileSync } from 'node:fs';
import { promotionStageForUnit } from '../src/core/detail';
import { spriteTierForStage, spriteTierForUnit, tierFallbackChain } from '../src/assets/spriteManifest';
import {
  TIER_ASSET_REGISTRY,
  resolveTierAsset,
  resolveTierSpriteSheet,
  tierVariantUrl,
  type TierAssetRegistry,
} from '../src/assets/tierAssets';
import { faceCropFor, NEW_PORTRAITS, portraitFor } from '../src/assets/portraits';

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const pubExists = (url: string) => existsSync(new URL(`../public/${url}`, import.meta.url));

describe('stage166: T1/T3/T5 tier asset fallback (SSOT + zero-404)', () => {
  it('binds spriteTierForStage and spriteTierForUnit directly to promotionStageForUnit (incl. Barton exception)', () => {
    expect(spriteTierForStage(0)).toBe('t1');
    expect(spriteTierForStage(1)).toBe('t1');
    expect(spriteTierForStage(2)).toBe('t3');
    expect(spriteTierForStage(3)).toBe('t3');
    expect(spriteTierForStage(4)).toBe('t5');

    expect(tierFallbackChain('t1')).toEqual(['t1']);
    expect(tierFallbackChain('t3')).toEqual(['t3', 't1']);
    expect(tierFallbackChain('t5')).toEqual(['t5', 't3', 't1']);

    // Regular units: PROMOTION_LEVELS = [1, 5, 12, 22, 32]
    expect(spriteTierForUnit({ charId: 'kai', level: 1 })).toBe('t1');
    expect(spriteTierForUnit({ charId: 'kai', level: 11 })).toBe('t1');
    expect(spriteTierForUnit({ charId: 'kai', level: 12 })).toBe('t3');
    expect(spriteTierForUnit({ charId: 'kai', level: 22 })).toBe('t3');
    expect(spriteTierForUnit({ charId: 'kai', level: 31 })).toBe('t3');
    expect(spriteTierForUnit({ charId: 'kai', level: 32 })).toBe('t5');

    // Director ruling: Barton Lv.4 = Stage 2 -> t3 (falls back to t1 until t3 art ships)
    expect(promotionStageForUnit({ charId: 'barton', level: 4 })).toBe(2);
    expect(spriteTierForUnit({ charId: 'barton', level: 4 })).toBe('t3');
    expect(spriteTierForUnit({ charId: 'barton', level: 31 })).toBe('t3');
    expect(spriteTierForUnit({ charId: 'barton', level: 32 })).toBe('t5');
  });

  it('keeps production TIER_ASSET_REGISTRY 100% backed by disk files with zero Ch.01-08 drift', () => {
    for (const tier of ['t3', 't5'] as const) {
      for (const [charId, frames] of Object.entries(TIER_ASSET_REGISTRY.sprite[tier])) {
        for (const frame of frames) {
          const url = tierVariantUrl('sprite', charId, tier, frame);
          expect(pubExists(url), `missing ${url}`).toBe(true);
        }
      }
      for (const charId of TIER_ASSET_REGISTRY.map[tier]) {
        const url = tierVariantUrl('map', charId, tier);
        expect(pubExists(url), `missing ${url}`).toBe(true);
      }
      for (const charId of TIER_ASSET_REGISTRY.portrait[tier]) {
        const url = tierVariantUrl('portrait', charId, tier);
        expect(pubExists(url), `missing ${url}`).toBe(true);
      }
      for (const charId of TIER_ASSET_REGISTRY.face[tier]) {
        const url = tierVariantUrl('face', charId, tier);
        expect(pubExists(url), `missing ${url}`).toBe(true);
      }
    }

    // Without t3/t5 deliveries, all existing sealed characters safely resolve to t1 external WebPs
    for (const id of ['kai', 'mio', 'barton', 'lise', 'silas', 'roland', 'gaius']) {
      expect(resolveTierAsset('portrait', id, 't5')).toBe(`assets/portraits/${id}.webp`);
      expect(resolveTierAsset('face', id, 't5')).toBe(`assets/face/${id}.webp`);
      expect(resolveTierAsset('map', id, 't3')).toBe(`assets/map/${id}.webp`);
      expect(resolveTierAsset('sprite', id, 't3', TIER_ASSET_REGISTRY, 'idle')).toBe(`assets/sprites/${id}/t1/idle.webp`);
      expect(portraitFor(id, 't5')).toBe(NEW_PORTRAITS[id]);
      expect(faceCropFor(id, 't3')).toBe(`assets/face/${id}.webp`);
    }
    expect(resolveTierAsset('map', 'refugee', 't3')).toBe('assets/map/soldier.webp');
  });

  it('resolves full t5->t3->t1, partial sprite sheet merging, face->portrait, and alias fallback on mock registry', () => {
    const mock: TierAssetRegistry = {
      sprite: {
        t3: {
          kai: ['idle', 'strike'],
          soldier: ['idle'],
        },
        t5: {
          kai: ['strike'],
        },
      },
      map: {
        t3: new Set(['barton', 'soldier']),
        t5: new Set(['kai']),
      },
      portrait: {
        t3: new Set(['barton', 'mio']),
        t5: new Set(['kai']),
      },
      face: {
        t3: new Set(['barton']),
        t5: new Set(),
      },
    };

    // Map t5->t3->t1
    expect(resolveTierAsset('map', 'kai', 't5', mock)).toBe('assets/map/t5/kai.webp');
    expect(resolveTierAsset('map', 'barton', 't5', mock)).toBe('assets/map/t3/barton.webp');
    expect(resolveTierAsset('map', 'barton', 't3', mock)).toBe('assets/map/t3/barton.webp');
    expect(resolveTierAsset('map', 'mio', 't5', mock)).toBe('assets/map/mio.webp');

    // Portrait t5->t3->t1
    expect(portraitFor('kai', 't5', mock)).toBe('assets/portraits/t5/kai.webp');
    expect(portraitFor('mio', 't5', mock)).toBe('assets/portraits/t3/mio.webp');
    expect(portraitFor('mio', 't1', mock)).toBe('assets/portraits/mio.webp');
    expect(portraitFor('barton', 't3', mock)).toBe('assets/portraits/t3/barton.webp');

    // Face prefers dedicated face crop chain (barton t5 -> t3 face), mio stays on t1 face crop
    expect(faceCropFor('barton', 't5', mock)).toBe('assets/face/t3/barton.webp');
    expect(faceCropFor('mio', 't5', mock)).toBe('assets/face/mio.webp');

    // Single sprite frame lookup
    expect(resolveTierAsset('sprite', 'kai', 't5', mock, 'strike')).toBe('assets/sprites/kai/t5/strike.webp');
    expect(resolveTierAsset('sprite', 'kai', 't5', mock, 'idle')).toBe('assets/sprites/kai/t3/idle.webp');
    expect(resolveTierAsset('sprite', 'kai', 't5', mock, 'run1')).toBe('assets/sprites/kai/t1/run1.webp');
    expect(resolveTierAsset('sprite', 'kai', 't3', mock, 'strike')).toBe('assets/sprites/kai/t3/strike.webp');

    // Partial sprite sheet merge keeps missing frames from lower tiers
    const kaiT5 = resolveTierSpriteSheet('kai', 't5', mock);
    expect(kaiT5?.strike).toBe('assets/sprites/kai/t5/strike.webp');
    expect(kaiT5?.idle).toBe('assets/sprites/kai/t3/idle.webp');
    expect(kaiT5?.windup).toBe('assets/sprites/kai/t1/windup.webp');
    expect(kaiT5?.recovery).toBe('assets/sprites/kai/t1/recovery.webp');

    // Alias fallback (refugee -> soldier)
    expect(resolveTierAsset('map', 'refugee', 't3', mock)).toBe('assets/map/t3/soldier.webp');
    expect(resolveTierAsset('sprite', 'refugee', 't3', mock, 'idle')).toBe('assets/sprites/soldier/t3/idle.webp');
    expect(resolveTierSpriteSheet('refugee', 't3', mock)?.windup).toBe('assets/sprites/soldier/t1/windup.webp');
  });

  it('wires all four runtime pipelines through tierAssets with zero blind HTTP probes', () => {
    const tierSrc = read('src/assets/tierAssets.ts');
    expect(tierSrc).not.toContain('fetch(');
    expect(tierSrc).not.toContain('new Image(');

    const portraitsSrc = read('src/assets/portraits.ts');
    expect(portraitsSrc).toContain("export { NEW_PORTRAITS } from './portraitUrls'");
    expect(portraitsSrc).toContain("resolveTierAsset('portrait', charId, tier, registry)");
    expect(portraitsSrc).toContain("resolveTierAsset('face', charId, tier, registry)");
    expect(portraitsSrc).not.toContain('HERO_PORTRAITS');

    const battleSrc = read('src/render/battleScene.ts');
    expect(battleSrc).toContain('resolveTierSpriteSheet(');
    expect(battleSrc).toContain("resolveTierAsset('map'");
    expect(battleSrc).toContain('spriteTierForUnit(');
    expect(battleSrc).toContain('tiersByChar?: ReadonlyMap<string, SpriteTier>');

    const mapSrc = read('src/render/mapScene.ts');
    expect(mapSrc).toContain("resolveTierAsset('map', u.charId, spriteTierForUnit(u))");
    expect(mapSrc).toContain('unitSpriteUrls');

    const mainSrc = read('src/main.ts');
    expect(mainSrc).toContain('spriteTierForUnit(u)');
    expect(mainSrc).toContain('spriteTierForUnit(m)');
    expect(mainSrc).toContain('tiersByChar');
  });

  it('check-sprite-metrics.mjs supports t3/t5 variant scanning and passes CI check', () => {
    const scriptSrc = read('scripts/check-sprite-metrics.mjs');
    expect(scriptSrc).toContain("const UPGRADE_TIERS = ['t3', 't5'];");
    expect(scriptSrc).toContain("join(PORTRAITS_DIR, tier)");
    expect(scriptSrc).toContain("join(SPRITES_DIR, charId, tier, 'idle.webp')");

    // @ts-expect-error 無 @types/node
    const proc = process;
    const out = execFileSync(proc.execPath, ['scripts/check-sprite-metrics.mjs'], {
      encoding: 'utf8',
    });
    expect(out).toContain('face=');
    expect(out).toContain('variants=');
    expect(out).toContain('[check:sprites] PASS');
  });
});
