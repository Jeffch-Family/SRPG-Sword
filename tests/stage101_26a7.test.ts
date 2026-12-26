import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
const read = (p: string) => readFileSync(p, 'utf8');

describe('#26-A7 卡頓/ReadyGate/葛雷姆精靈/UI收斂', () => {
  it('Ready Gate全入口：攻擊與治療皆經onReady藏地圖後才畫HUD，背景先上舞台', () => {
    const main = read('src/main.ts'); const bs = read('src/render/battleScene.ts');
    expect(main).toContain('onReady: () => { mapScene.root.visible = false; battleHud(attacker');
    expect(main).toContain('calmEntrance: true, onReady: () => { mapScene.root.visible = false; }');
    // 背景上舞台(root.visible)必須在addFighter與onReady之前
    expect(bs.indexOf('this.root.visible = true;')).toBeLessThan(bs.indexOf('await this.addFighter(attacker'));
    expect(bs.indexOf('await this.addFighter(defender')).toBeLessThan(bs.indexOf('opts?.onReady?.()'));
  });
  it('卡頓根治：gate逾時有界等待、GPU預熱、音檔預載保留、戰鬥中不重建隊伍DOM', () => {
    const bs = read('src/render/battleScene.ts'); const main = read('src/main.ts'); const sfx = read('src/audio/sfx.ts');
    expect(bs).toContain('texBounded'); expect(bs).toContain('warmupGpu'); expect(bs).toContain('initSource');
    expect(main).toContain('battleScene.warmupGpu'); expect(main).toContain('if (battleOverlayHidden) return;');
    expect(sfx).toContain('preloadEls'); expect(sfx).toContain('BGM_FILE.battle_boss');
    // chapterPreloader probe不再與battle preload並行重複decode
    expect(main.indexOf('battleScene.preload()')).toBeLessThan(main.indexOf("preloadChapterAssets('ch01'"));
  });
  it('葛雷姆戰鬥精靈已換銀灰無角鋼槍版（anim源與立繪同批）', () => {
    const anim = read('src/assets/anim.ts');
    expect(anim).toContain('"boss_garem"');
    // 驗anim源內boss_garem idle幀base64實質存在（勿讀本地art-src二進位，CI無該檔會擋部署）
    const block = anim.slice(anim.indexOf('"boss_garem"'));
    const idle = block.match(/"idle":\s*"data:image\/webp;base64,([A-Za-z0-9+/=]+)"/);
    expect(idle).not.toBeNull();
    expect(idle![1].length).toBeGreaterThan(10000);
  });
  it('對話框至少3行不裁切、旁白已分段', () => {
    const html = read('index.html');
    const layer = html.slice(html.indexOf('#26-A7'));
    expect(layer).toContain('#dlg-text{max-height:none!important;overflow:visible!important');
    expect(layer).toContain('min-height:calc(3*1.6em)');
    const ending = JSON.parse(read('data/dialogues/ch01_ending.json'));
    expect(ending.lines[0].text).toBe('重傷的守將被殘部拖離要塞，要塞的旗幟重新升起。');
    expect(ending.lines[4].text).toBe('但帝國不會就此罷休。整備之後，我們往北方的邊境村落前進。');
    expect(ending.lines[1].text).toContain('小型收魂方尖碑裝置');
    for (const l of ending.lines) expect(l.text.length).toBeLessThanOrEqual(34);
  });
  it('隊伍側欄46px臉特寫、戰前對話不透明壓暗、勝利按鈕可見', () => {
    const html = read('index.html'); const main = read('src/main.ts');
    const layer = html.slice(html.indexOf('#26-A7'));
    expect(layer).toContain('#party-list .party-row img{flex:0 0 46px!important;width:46px!important;height:46px!important');
    expect(main).toContain('faceCropFor(u.charId)'); expect(html).toContain('img.face-crop{width:64px!important;height:64px!important'); expect(html).toContain('clip-path:none!important;border-radius:10px!important;object-fit:cover!important');
    expect(layer).toContain('#boss-talk{background:rgba(2,6,18,.62)!important');
    expect(layer).toContain('#boss-talk img{opacity:1!important');
    expect(layer).toContain('#result .result-panel{padding:14px 22px!important;max-height:96cqh!important');
    expect(layer).toContain('#result #result-next{min-height:40px!important');
  });
});
