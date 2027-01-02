// 靜態已入庫轉職變體註冊表 + 純記憶體 T5→T3→T1 降級解析（零瀏覽器 HTTP 404 盲試）。
// 新增 T3/T5 美術資產入庫時，只需在此登記對應 charId 與檔名／幀清單，執行期即自動切換。
import { MIO_ANIM, MIO_MAP_SPRITE } from './mioAnim';
import { EXTERNAL_ANIM, EXTERNAL_MAP_SPRITES, resolveSpriteCharId, type AnimFrame } from './externalAssets';
import { FACE_CROPS } from './faceCrops';
import { NEW_PORTRAITS } from './portraitUrls';
import {
  externalSpriteUrl,
  spriteTierForStage,
  spriteTierForUnit,
  tierFallbackChain,
  type SpriteTier,
} from './spriteManifest';

export type TierAssetKind = 'sprite' | 'map' | 'portrait' | 'face';
export type UpgradeTier = Exclude<SpriteTier, 't1'>;

export interface TierAssetRegistry {
  /** charId → 該 tier 已入庫之戰鬥精靈幀清單（對應 public/assets/sprites/<id>/<tier>/<frame>.webp） */
  sprite: Record<UpgradeTier, Readonly<Record<string, readonly AnimFrame[]>>>;
  /** charId → 該 tier 已入庫之地圖小人（對應 public/assets/map/<tier>/<id>.webp） */
  map: Record<UpgradeTier, ReadonlySet<string>>;
  /** charId → 該 tier 已入庫之立繪（對應 public/assets/portraits/<tier>/<id>.webp） */
  portrait: Record<UpgradeTier, ReadonlySet<string>>;
  /** charId → 該 tier 已入庫之頭像裁切（對應 public/assets/face/<tier>/<id>.webp） */
  face: Record<UpgradeTier, ReadonlySet<string>>;
}

/** 現行倉內已入庫之 T3/T5 靜態註冊表（尚未交付任何 T3/T5 美術前維持空集合，零 404、Ch.01–08 零變動）。 */
export const TIER_ASSET_REGISTRY: TierAssetRegistry = {
  sprite: { t3: {}, t5: {} },
  map: { t3: new Set(), t5: new Set() },
  portrait: { t3: new Set(), t5: new Set() },
  face: { t3: new Set(), t5: new Set() },
};

/** 依素材種類與 tier 組出標準外部 URL。 */
export function tierVariantUrl(kind: TierAssetKind, charId: string, tier: SpriteTier, frame: AnimFrame = 'idle'): string {
  switch (kind) {
    case 'sprite':
      return externalSpriteUrl(charId, tier, frame);
    case 'map':
      return tier === 't1' ? `assets/map/${charId}.webp` : `assets/map/${tier}/${charId}.webp`;
    case 'portrait':
      return tier === 't1' ? `assets/portraits/${charId}.webp` : `assets/portraits/${tier}/${charId}.webp`;
    case 'face':
      return tier === 't1' ? `assets/face/${charId}.webp` : `assets/face/${tier}/${charId}.webp`;
  }
}

function baseSpriteSheetFor(id: string): Partial<Record<AnimFrame, string>> | undefined {
  return EXTERNAL_ANIM[id] ?? (id === 'mio' ? MIO_ANIM : undefined);
}

function baseMapUrlFor(id: string): string | undefined {
  return EXTERNAL_MAP_SPRITES[id] ?? (id === 'mio' ? MIO_MAP_SPRITE : undefined);
}

function candidateCharIds(charId: string): string[] {
  const resolved = resolveSpriteCharId(charId);
  return resolved === charId ? [charId] : [charId, resolved];
}

function resolveTierSpriteEntry(
  id: string,
  tier: SpriteTier,
  registry: TierAssetRegistry,
  frame: AnimFrame = 'idle',
): string | undefined {
  for (const t of tierFallbackChain(tier)) {
    if (t === 't1') {
      const base = baseSpriteSheetFor(id);
      if (base?.[frame]) return base[frame];
    } else {
      const frames = registry.sprite[t][id];
      if (frames && frames.includes(frame)) return externalSpriteUrl(id, t, frame);
    }
  }
  return undefined;
}

/**
 * 統一解析角色在指定 tier 下的靜態已入庫資產 URL（純記憶體查詢，嚴禁 HTTP 盲試）。
 * - 先查原 charId 的 t5→t3→t1，缺檔再查別名 resolveSpriteCharId(charId) 的 t5→t3→t1。
 * - face 全鏈缺檔時自動再退 portrait（同 tier 優先再降級）。
 */
export function resolveTierAsset(
  kind: TierAssetKind,
  charId: string,
  tier: SpriteTier = 't1',
  registry: TierAssetRegistry = TIER_ASSET_REGISTRY,
  frame: AnimFrame = 'idle',
): string | undefined {
  const ids = candidateCharIds(charId);
  const chain = tierFallbackChain(tier);

  if (kind === 'sprite') {
    for (const id of ids) {
      const hit = resolveTierSpriteEntry(id, tier, registry, frame);
      if (hit) return hit;
    }
    return undefined;
  }

  if (kind === 'map') {
    for (const id of ids) {
      for (const t of chain) {
        if (t === 't1') {
          const hit = baseMapUrlFor(id);
          if (hit) return hit;
        } else if (registry.map[t].has(id)) {
          return tierVariantUrl('map', id, t);
        }
      }
    }
    return undefined;
  }

  if (kind === 'portrait') {
    for (const id of ids) {
      for (const t of chain) {
        if (t === 't1') {
          const hit = NEW_PORTRAITS[id];
          if (hit) return hit;
        } else if (registry.portrait[t].has(id)) {
          return tierVariantUrl('portrait', id, t);
        }
      }
    }
    return undefined;
  }

  // kind === 'face'：優先 face（原 ID → 別名，各走 tierFallbackChain），全缺退 portrait
  for (const id of ids) {
    for (const t of chain) {
      if (t === 't1') {
        const hit = FACE_CROPS[id];
        if (hit) return hit;
      } else if (registry.face[t].has(id)) {
        return tierVariantUrl('face', id, t);
      }
    }
  }
  return resolveTierAsset('portrait', charId, tier, registry);
}

/**
 * 解析戰鬥精靈幀表：以 t1 基礎幀為底，再由低到高覆蓋已登記的 t3 / t5 幀。
 * 若 t3 只交付部分幀，未交付幀自動由 t1 補齊，確保任何動作都不會缺圖或產生 404。
 */
export function resolveTierSpriteSheet(
  charId: string,
  tier: SpriteTier = 't1',
  registry: TierAssetRegistry = TIER_ASSET_REGISTRY,
): Partial<Record<AnimFrame, string>> | undefined {
  for (const id of candidateCharIds(charId)) {
    const chain = tierFallbackChain(tier).slice().reverse(); // ['t1', 't3', 't5']
    const merged: Partial<Record<AnimFrame, string>> = {};
    let hasAny = false;
    for (const t of chain) {
      if (t === 't1') {
        const base = baseSpriteSheetFor(id);
        if (base) {
          Object.assign(merged, base);
          hasAny = true;
        }
      } else {
        const frames = registry.sprite[t][id];
        if (frames && frames.length > 0) {
          for (const f of frames) merged[f] = externalSpriteUrl(id, t, f);
          hasAny = true;
        }
      }
    }
    if (hasAny) return merged;
  }
  return undefined;
}

export { spriteTierForStage, spriteTierForUnit, tierFallbackChain, type SpriteTier };
