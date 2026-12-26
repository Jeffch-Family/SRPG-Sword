// #26-A/B 按章節動態預載（Lazy Load）：進入章節前僅載入該章登場單位的外部 WebP，
// 缺檔/載入失敗安全降級（幀退 idle/立繪，不中斷、不跳紅框；#26-B 已移除內嵌後備）。
// 換章時 releaseChapterAssets 釋放未使用快取，避免 42 人全量常駐。
import { BASE_FRAMES, CHAPTER_SPRITES, RUN_FRAMES, ULT_FRAMES, externalSpriteUrl, tierFallbackChain, type SpriteTier } from './spriteManifest';

export type FrameSource = 'external' | 'missing';
export interface ChapterAssetReport {
  chapter: string;
  external: number;
  embeddedFallback: number;
  missing: number;
  /** charId -> 實際可用幀名集合（供 ult/run 自動偵測） */
  availableFrames: Map<string, Set<string>>;
  /** #26-A4 戰鬥背景預載成功數（平原/森林/木橋等2倍寬全景） */
  backgroundsLoaded: number;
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
  img.onload = () => { // #26-A4 載入後decode完成才算就緒，首次進戰鬥不臨時解碼頓卡
    const done = () => { clearTimeout(timer); resolve(img.naturalWidth > 0); };
    try { if (img.decode) img.decode().then(done).catch(done); else done(); } catch { done(); }
  };
  img.onerror = () => { clearTimeout(timer); resolve(false); };
  img.src = url;
});

/**
 * 預載章節素材並回報每幀來源。外部缺檔 = missing（引擎降級 idle/立繪，不中斷）。
 * embeddedFrames 為 #26-A 舊參數，#26-B 起忽略（保留介面相容）。
 */
export async function preloadChapterAssets(
  chapter: string,
  opts?: { tier?: SpriteTier; embeddedFrames?: Record<string, readonly string[]>; probe?: Probe; backgroundUrls?: readonly string[] },
): Promise<ChapterAssetReport> {
  const chars = CHAPTER_SPRITES[chapter] ?? [];
  const tier = opts?.tier ?? 't1';
  const probe = opts?.probe ?? defaultProbe;
  const frames = [...BASE_FRAMES, ...RUN_FRAMES.slice(2), ...ULT_FRAMES];
  const report: ChapterAssetReport = { chapter, external: 0, embeddedFallback: 0, missing: 0, availableFrames: new Map(), backgroundsLoaded: 0 };
  // #26-A4 背景與精靈並行預載+decode（probe內含decode），缺圖降級不中斷
  await Promise.all([
    Promise.all((opts?.backgroundUrls ?? []).map(async (url) => {
      const hit = cache.get(url);
      const ok = hit === 'external' ? true : hit ? false : await probe(url).catch(() => false);
      if (!hit) cache.set(url, ok ? 'external' : 'missing');
      if (ok) report.backgroundsLoaded++;
    })),
    ...chars.map(async (charId) => {
    const avail = new Set<string>();
    void opts?.embeddedFrames;
    await Promise.all(frames.map(async (frame) => {
      let source: FrameSource = 'missing';
      for (const t of tierFallbackChain(tier)) {
        const url = externalSpriteUrl(charId, t, frame);
        const hit = cache.get(url);
        const ok = hit === 'external' ? true : hit ? false : await probe(url).catch(() => false);
        if (ok) { cache.set(url, 'external'); source = 'external'; break; }
        if (!hit) cache.set(url, 'missing');
      }
      if (source === 'external') { report.external++; avail.add(frame); }
      else report.missing++; // #26-B 缺檔降級，embeddedFallback 恆 0
    }));
    report.availableFrames.set(charId, avail);
    }),
  ]);
  return report;
}

/** #26-A4 開戰 Ready Gate：等背景+雙方精靈就緒，超時保底放行絕不卡死。回傳是否在時限內就緒。 */
export const READY_GATE_TIMEOUT_MS = 800;
export async function raceReadyGate(loads: Promise<unknown>, timeoutMs = READY_GATE_TIMEOUT_MS): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<false>((r) => { timer = setTimeout(() => r(false), timeoutMs); });
  const ready = Promise.resolve(loads).then(() => true as const).catch(() => true as const); // 缺圖降級亦放行
  const ok = await Promise.race([ready, timeout]);
  if (timer) clearTimeout(timer);
  return ok;
}
