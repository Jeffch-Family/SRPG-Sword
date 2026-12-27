import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import {
  newCampaign,
  snapshotCampaign,
  restoreCampaignSnapshot,
  defeatReasonText,
  setStoryFlag,
} from '../src/core/campaign';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('stage124 GDD §8.2：敗北重試流程（回戰前整備快照、讀檔與回標題）', () => {
  it('snapshotCampaign / restoreCampaignSnapshot 深拷貝隔離戰敗過程的金錢、陣亡與旗標變動', () => {
    const data = loadGameData('chapter02');
    const prepCampaign = newCampaign(data, 'classic');
    prepCampaign.chapterId = 'chapter02';
    prepCampaign.gold = 4500;

    const snap = snapshotCampaign(prepCampaign);

    // 模擬戰鬥中陣亡隊友、扣錢、立旗後敗北
    prepCampaign.gold = 100;
    prepCampaign.deadUnits!.push('nia');
    setStoryFlag(prepCampaign, 'FLAG_RIVAL1_CH02_TALK', true);

    const restored = restoreCampaignSnapshot(snap, prepCampaign);
    expect(restored.gold).toBe(4500);
    expect(restored.deadUnits).toEqual([]);
    expect(restored.flags?.FLAG_RIVAL1_CH02_TALK).toBeUndefined();

    // 二次重試仍不受前一次重試修改影響
    restored.gold = 0;
    const restoredAgain = restoreCampaignSnapshot(snap, prepCampaign);
    expect(restoredAgain.gold).toBe(4500);
  });

  it('defeatReasonText 正確對應 Ch.01 / Ch.02 / Ch.03（含礦工全遭處決）敗北文案', () => {
    const ch01 = loadGameData('chapter01').chapter;
    const ch02 = loadGameData('chapter02').chapter;
    const ch03 = loadGameData('chapter03').chapter;

    expect(defeatReasonText(ch01)).toContain('蒼真或澪');
    expect(defeatReasonText(ch02)).toContain('蒼真、澪或蓮');
    expect(defeatReasonText(ch03, {
      miner_1: 'executed', miner_2: 'executed', miner_3: 'executed', miner_4: 'executed',
    })).toContain('礦工俘虜全數遭處決');
    expect(defeatReasonText(ch03, {
      miner_1: 'rescued', miner_2: 'executed', miner_3: 'executed', miner_4: 'executed',
    })).toContain('蒼真或澪');
  });

  it('src/main.ts 敗北結算已提供「重試本關（回戰前整備）」「讀取存檔」「回到標題」三操作與快照接線', () => {
    const main = read('src/main.ts');
    expect(main).toContain('chapterEntryCampaign = snapshotCampaign(campaign)');
    expect(main).toContain('id="result-retry-prep"');
    expect(main).toContain('id="result-load-toggle"');
    expect(main).toContain('id="result-title"');
    expect(main).toContain('restoreCampaignSnapshot(chapterEntryCampaign, campaign)');
  });
});
