import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import {
  newCampaign,
  normalizeCampaign,
  syncPartyFromBattle,
  pairSortieKey,
  recordPairSorties,
  getPairSortieCount,
  STORY_FLAG_IDS,
  isRegisteredStoryFlag,
  setStoryFlag,
  hasStoryFlag,
} from '../src/core/campaign';
import { saveToSlot, loadFromSlot, type StorageLike } from '../src/core/save';
import { createGame } from '../src/core/state';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

function memStorage(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => { m.set(k, v); },
    removeItem: (k) => { m.delete(k); },
  };
}

describe('stage117 W1-01：Campaign.pairSorties、劇情 Flag 權威讀寫與舊存檔遷移', () => {
  it('pairSortieKey 強制轉小寫並依英文字母序以 + 串接', () => {
    expect(pairSortieKey('mio', 'kai')).toBe('kai+mio');
    expect(pairSortieKey('Kai', 'MIO')).toBe('kai+mio');
    expect(pairSortieKey('  Barton ', 'elena')).toBe('barton+elena');
  });

  it('recordPairSorties 僅累計出擊且存活之我方兩兩組合，排除敵方與陣亡者', () => {
    const data = loadGameData('chapter01');
    const campaign = newCampaign(data, 'classic');
    const state = createGame(data, 7);

    // 讓楓（nia）在經典模式陣亡
    const nia = state.units.find((u) => u.charId === 'nia')!;
    nia.alive = false;
    syncPartyFromBattle(campaign, state.units);

    const updated = recordPairSorties(campaign, 'chapter01', state.units);
    expect(updated.length).toBeGreaterThan(0);

    // 存活組合應 +1
    expect(getPairSortieCount(campaign, 'kai', 'mio')).toBe(1);
    expect(getPairSortieCount(campaign, 'mio', 'kai')).toBe(1);
    expect(getPairSortieCount(campaign, 'barton', 'kai')).toBe(1);

    // 陣亡者與敵方皆不得計入
    expect(getPairSortieCount(campaign, 'kai', 'nia')).toBe(0);
    expect(getPairSortieCount(campaign, 'mio', 'nia')).toBe(0);
    expect(Object.keys(campaign.pairSorties ?? {}).some((k) => k.includes('nia'))).toBe(false);
    expect(Object.keys(campaign.pairSorties ?? {}).some((k) => k.includes('boss_garem'))).toBe(false);
  });

  it('防重複累計：同一章重複結算不重複 +1，跨章通關才正常累計', () => {
    const data = loadGameData('chapter01');
    const campaign = newCampaign(data, 'casual');
    const state = createGame(data, 11);

    const first = recordPairSorties(campaign, 'chapter01', state.units);
    const replay = recordPairSorties(campaign, 'chapter01', state.units);
    expect(first.length).toBeGreaterThan(0);
    expect(replay).toEqual([]);
    expect(getPairSortieCount(campaign, 'kai', 'mio')).toBe(1);

    // 進入下一章過關再累計
    const ch02 = recordPairSorties(campaign, 'chapter02', state.units);
    expect(ch02.length).toBeGreaterThan(0);
    expect(getPairSortieCount(campaign, 'kai', 'mio')).toBe(2);
  });

  it('setStoryFlag / hasStoryFlag 僅接受 STORY_FLAGS_AND_ROSTER_CHECK.md 已登記鍵名', () => {
    const data = loadGameData('chapter01');
    const campaign = newCampaign(data, 'casual');

    expect(isRegisteredStoryFlag('FLAG_RIVAL3_CH03_SAVE_MINERS')).toBe(true);
    expect(setStoryFlag(campaign, 'FLAG_RIVAL3_CH03_SAVE_MINERS', true)).toBe(true);
    expect(hasStoryFlag(campaign, 'FLAG_RIVAL3_CH03_SAVE_MINERS')).toBe(true);

    // 未登記鍵名嚴禁寫入存檔
    expect(isRegisteredStoryFlag('FLAG_UNREGISTERED_HACK')).toBe(false);
    expect(setStoryFlag(campaign, 'FLAG_UNREGISTERED_HACK', true)).toBe(false);
    expect(hasStoryFlag(campaign, 'FLAG_UNREGISTERED_HACK')).toBe(false);
    expect('FLAG_UNREGISTERED_HACK' in (campaign.flags ?? {})).toBe(false);

    // 確認 docs/STORY_FLAGS_AND_ROSTER_CHECK.md 中全部 FLAG_RIVAL* / CHOICE_* 皆已納入權威清單
    const doc = read('docs/STORY_FLAGS_AND_ROSTER_CHECK.md');
    const docFlags = new Set([...doc.matchAll(/\b(?:FLAG_RIVAL\d+_[A-Z0-9_]+|CHOICE_[A-Z0-9_]+)\b/g)].map((m) => m[0]));
    for (const f of docFlags) {
      expect(STORY_FLAG_IDS).toContain(f);
    }
  });

  it('舊版 v1 存檔遷移：缺 pairSorties / flags 時無損補齊並清理非法鍵與大小寫鍵名', () => {
    const data = loadGameData('chapter01');
    const legacyRaw = {
      chapterId: 'chapter01',
      gold: 4200,
      party: [],
      convoy: [],
      recruited: ['kai', 'mio'],
      // 刻意省略 pairSorties / pairSortiesRecordedChapters，並塞入未登記 flag 與未排序大寫鍵
      flags: {
        FLAG_RIVAL1_CH02_TALK: true,
        UNREGISTERED_LEGACY_KEY: true,
      },
    };
    const migrated = normalizeCampaign(data, legacyRaw);
    expect(migrated.pairSorties).toEqual({});
    expect(migrated.pairSortiesRecordedChapters).toEqual([]);
    expect(migrated.flags).toEqual({ FLAG_RIVAL1_CH02_TALK: true });

    // 測試混合大小寫／未排序 pairSorties 鍵名正規化與存讀檔往返
    const normalizedKeys = normalizeCampaign(data, {
      ...migrated,
      pairSorties: { 'MIO+Kai': 3, 'invalid_single': 2, 'kai+kai': 1, 'barton+kai': -5 },
      pairSortiesRecordedChapters: ['chapter01', 'chapter01'],
    });
    expect(normalizedKeys.pairSorties).toEqual({ 'kai+mio': 3 });
    expect(normalizedKeys.pairSortiesRecordedChapters).toEqual(['chapter01']);

    const storage = memStorage();
    saveToSlot(storage, 0, normalizedKeys);
    const loaded = loadFromSlot(storage, 0);
    expect(loaded).not.toBeNull();
    const restored = normalizeCampaign(data, loaded!.campaign);
    expect(getPairSortieCount(restored, 'kai', 'mio')).toBe(3);
    expect(hasStoryFlag(restored, 'FLAG_RIVAL1_CH02_TALK')).toBe(true);
  });

  it('src/main.ts 過關結算流程已接線 recordPairSorties', () => {
    const main = read('src/main.ts');
    expect(main).toContain('recordPairSorties(campaign, campaign.chapterId, state.units)');
  });
});
