// #26-A 按章節動態預載（Lazy Load）：進入章節前僅載入該章登場單位的外部 WebP，
// 缺檔/載入失敗安全降級回內嵌 base64（不中斷、不破圖、不跳紅框）。
// 換章時 releaseChapterAssets 釋放未使用快取，避免 42 人全量常駐。
import { BASE_FRAMES, CHAPTER_SPRITES, RUN_FRAMES, ULT_FRAMES, externalSpriteUrl, tierFallbackChain, type SpriteTier } from './spriteManifest';

export type FrameSource = 'external' | 'embedded' | 'missing';
export interface ChapterAssetReport {
  chapter: string;
  external: number;
  embeddedFallback: number;
  missing: number;
  /** charId -> 實際可用幀名集合（供 ult/run 自動偵測） */
  availableFrames: Map<string, Set<string>>;
}

const cache = new Map<string, FrameSource>();
export function cachedSource(url: string): FrameSource | undefined { return cache.get(url); }
export function releaseChapterAssets(keepChapter?: string): void {
  const keep = new Set((keepChapter ? CHAPTER_SPRITES[keepChapter] ?? [] : []).map((c) => `assets/sprites/${c}/`));
  for (const url of [...cache.keys()]) if (![...keep].some((p) => url.startsWith(p))) cache.delete(url);
}

type Probe = (url: string) => Promise<boolean>;
const defaultProbe: Probe = (url) => new Promise((resolve) => {
  if (typeof Image === 'undefined') { resolve(false); return; }
  const img = new Image();
  const timer = setTimeout(() => resolve(false), 2500); // 缺檔/慢網不卡章節進入
  img.onload = () => { clearTimeout(timer); resolve(img.naturalWidth > 0); };
  img.onerror = () => { clearTimeout(timer); resolve(false); };
  img.src = url;
});

/**
 * 預載章節素材並回報每幀來源。embeddedFrames 提供內嵌後備清單（charId->幀名），
 * 外部缺檔但內嵌存在 = embeddedFallback；兩者皆無 = missing（引擎再降級 idle/立繪）。
 */
export async function preloadChapterAssets(
  chapter: string,
  opts?: { tier?: SpriteTier; embeddedFrames?: Record<string, readonly string[]>; probe?: Probe },
): Promise<ChapterAssetReport> {
  const chars = CHAPTER_SPRITES[chapter] ?? [];
  const tier = opts?.tier ?? 't1';
  const probe = opts?.probe ?? defaultProbe;
  const frames = [...BASE_FRAMES, ...RUN_FRAMES.slice(2), ...ULT_FRAMES];
  const report: ChapterAssetReport = { chapter, external: 0, embeddedFallback: 0, missing: 0, availableFrames: new Map() };
  await Promise.all(chars.map(async (charId) => {
    const avail = new Set<string>();
    const embedded = new Set(opts?.embeddedFrames?.[charId] ?? []);
    await Promise.all(frames.map(async (frame) => {
      let source: FrameSource = 'missing';
      for (const t of tierFallbackChain(tier)) {
        const url = externalSpriteUrl(charId, t, frame);
        const hit = cache.get(url);
        const ok = hit === 'external' ? true : hit ? false : await probe(url).catch(() => false);
        if (ok) { cache.set(url, 'external'); source = 'external'; break; }
        if (!hit) cache.set(url, embedded.has(frame) ? 'embedded' : 'missing');
      }
      if (source !== 'external') source = embedded.has(frame) ? 'embedded' : 'missing';
      if (source === 'external') { report.external++; avail.add(frame); }
      else if (source === 'embedded') { report.embeddedFallback++; avail.add(frame); }
      else report.missing++;
    }));
    report.availableFrames.set(charId, avail);
  }));
  return report;
}
