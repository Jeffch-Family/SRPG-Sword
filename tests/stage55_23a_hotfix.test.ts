import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { normalizeCampaign, newCampaign } from '../src/core/campaign';
import { prepHallAsideHtml, shioriBriefing, promotionEntryHtml } from '../src/core/prepHall';
import { CHARACTER_PORTRAIT_ANCHOR, portraitStyle, dialogueFlipStyle } from '../src/assets/portraits';

const read = (p: string) => readFileSync(p, 'utf8');

describe('#23-A-Hotfix 軍議據點卡死修復', () => {
  it('滿屏 flex 欄：出擊鈕在 flex-shrink:0 底部列、三欄 min-height:0 各自捲動', () => {
    const html = read('index.html'), main = read('src/main.ts');
    expect(html).toContain('#prep{height:100dvh;max-height:100dvh;display:flex;flex-direction:column;overflow:hidden');
    expect(html).toContain('#prep-foot{flex-shrink:0');
    expect(html).toContain('#prep-body{flex:1 1 auto;min-height:0');
    expect(html).toContain('.prep-col{flex:1 1 0;min-height:0;min-width:0;overflow-y:auto!important');
    expect(html).toContain('scrollbar-width:thin');
    // 實際渲染：底部列含轉職＋金紅開始出擊，且在 prep-hall 之外（不被三欄擠出）
    const foot = main.slice(main.indexOf('id="prep-foot"'));
    expect(foot).toContain('promotionEntryHtml()');
    expect(foot).toContain('⚔️ 開始出擊');
    expect(promotionEntryHtml()).toContain('轉職（即將開放）');
    // 矮螢幕版面數學：head~44 + tabs~36 + foot~54，hall 仍有正高度可捲
    for (const [w, h] of [[844, 390], [915, 412]] as const) {
      const hallH = h - 44 - 36 - 54;
      expect(hallH, `${w}x${h}`).toBeGreaterThan(220);
      expect(w * 0.21).toBeGreaterThan(150); // 左欄栞寬
    }
  });
  it('四分頁共用同一左欄栞元件、align-self:stretch、胸上特寫', () => {
    const main = read('src/main.ts'), html = read('index.html');
    // aside 只在 renderPrep 渲染一次、位於 prep-body 之外 → 切分頁不重建/不位移
    expect(main.match(/prepHallAsideHtml\(/g)).toHaveLength(1);
    expect(main.indexOf('prepHallAsideHtml(')).toBeLessThan(main.indexOf('id="prep-body"'));
    expect(html).toContain('#prep-hall-aside{align-self:stretch!important;flex:0 0 21cqw!important');
    expect(main).not.toContain("portraitStyle('shiori', 'bust')"); // #23-C
    expect(portraitStyle('shiori', 'bust')).toContain('inset(2% 18.5% 60% 17.5%)'); // 胸上裁切
    const aside = prepHallAsideHtml('shiori.webp', shioriBriefing('第一章', 5, 5), portraitStyle('shiori', 'bust'));
    expect(aside).toContain('id="prep-hall-aside"');
    expect(aside).toContain('佐倉 栞');
    expect(html).toContain('.prep-hall-briefing{flex:0 1 auto;max-height:48%;overflow-y:auto!important');
  });
  it('編成小按鈕文案、商店含鐵薙刀供澪補貨', () => {
    const main = read('src/main.ts');
    expect(main).toContain("${dep ? '✓ 已編入' : '+ 編入'}");
    const data = loadGameData();
    const shop = data.shops.get('chapter01')!;
    expect(shop.armory).toContain('naginata');
    expect(shop.armory).toContain('javelin'); // 飛投槍仍在、可捲動購買
    const nag = data.weapons.get('naginata')!;
    expect(nag.name).toBe('鐵薙刀');
    expect(nag.range).toEqual([1, 1]); expect(nag.type).toBe('lance');
    expect(nag.price).toBeGreaterThan(0);
  });
  it('開場時序：進據點前提醒整備、出陣台詞在 startBattle 後', () => {
    const dlg = JSON.parse(read('data/dialogues/chapter01.json'));
    const shiori = dlg.lines.find((l: any) => l.speaker === 'shiori');
    expect(shiori.text).toContain('先到軍議據點整備');
    expect(shiori.text).not.toContain('檢查過了');
    const main = read('src/main.ts');
    const start = main.slice(main.indexOf('function startBattle()'));
    expect(start).toContain('編成與裝備都在軍議據點檢查過了');
    expect(start.indexOf('playDialogue')).toBeLessThan(start.indexOf('showPhaseBanner'));
  });
  it('defaultFacing 面對面翻轉派發', () => {
    expect(CHARACTER_PORTRAIT_ANCHOR.mio.defaultFacing).toBe('left');
    expect(CHARACTER_PORTRAIT_ANCHOR.barton.defaultFacing).toBe('left');
    expect(dialogueFlipStyle('mio', 'left')).toContain('scaleX(-1)'); // 左側朝左→翻向右
    expect(dialogueFlipStyle('mio', 'right')).toBe('');
    expect(dialogueFlipStyle('barton', 'left')).toContain('scaleX(-1)');
    expect(dialogueFlipStyle('kai', 'left')).toBe('');
    expect(dialogueFlipStyle('kai', 'right')).toContain('scaleX(-1)');
    expect(read('index.html')).toContain('.dlg-portrait[style*="scaleX(-1)"]{transform:scaleX(-1)!important}');
  });
  it('小頭像臉大小一致：澪/楓放大、巴頓下移', () => {
    expect(CHARACTER_PORTRAIT_ANCHOR.mio.scale).toBeGreaterThanOrEqual(1.15);
    expect(CHARACTER_PORTRAIT_ANCHOR.nia.scale).toBeGreaterThanOrEqual(1.15);
    expect(CHARACTER_PORTRAIT_ANCHOR.barton.shiftY).toBeGreaterThanOrEqual(2);
    // 澪裁切框比基準 32% 小（臉放大）；巴頓框頂比無位移時下移
    expect(portraitStyle('mio', 'face')).toContain('inset(');
    const boxOf = (s: string) => { const m = s.match(/inset\(([\d.]+)% ([\d.]+)% ([\d.]+)% ([\d.]+)%\)/)!; return { top: +m[1], box: 100 - +m[2] - +m[4] }; };
    expect(boxOf(portraitStyle('mio', 'face')).box).toBeLessThan(44);
    expect(boxOf(portraitStyle('kai', 'face')).box).toBeLessThan(44); // #23-E 蒼真放大
    expect(boxOf(portraitStyle('barton', 'face')).top).toBeGreaterThan(0);
  });
  it('舊存檔缺澪/缺欄位自動補齊不報錯', () => {
    const data = loadGameData();
    const old: any = {
      chapterId: 'chapter01', gold: 1234,
      party: [{ charId: 'kai', level: 3, stats: { hp: 24, str: 9 }, inventory: [{ itemId: 'iron_sword', uses: 20 }] }],
      // 無 convoy / recruited / mio / wlv / winPoints / weapons / items
    };
    const c = normalizeCampaign(data, old);
    expect(c.gold).toBe(1234);
    expect(c.party.map((m) => m.charId)).toContain('mio');
    expect(c.party).toHaveLength(5);
    const kai = c.party.find((m) => m.charId === 'kai')!;
    expect(kai.level).toBe(3);
    expect(kai.stats.cha).toBe(0); expect(kai.stats.con).toBe(5);
    expect(kai.weapons).toHaveLength(1); expect(kai.wlv).toBeGreaterThan(0); expect(kai.winPoints).toBe(0);
    expect(Array.isArray(c.convoy)).toBe(true);
    expect(c.recruited).toContain('mio');
    expect(normalizeCampaign(data, null).party).toHaveLength(5);
    expect(normalizeCampaign(data, newCampaign(data)).party).toHaveLength(5);
  });
});
