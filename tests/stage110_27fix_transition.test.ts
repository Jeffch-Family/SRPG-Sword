import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fnBody = (src: string, start: string, end: string) => src.slice(src.indexOf(start), src.indexOf(end, src.indexOf(start) + start.length));

describe('#27-FIX Ch.01→Ch.02 過場卡死根治＋DEBUG 隱藏＋過場底層＋跨章結算', () => {
  const main = read('src/main.ts');

  it('A 根因：showPrep 恢復 #prep visibility（startBattle 的 clearMapResidualLayers 會設 hidden）', () => {
    const startBattle = fnBody(main, 'function startBattle()', '\n}\n');
    expect(startBattle).toContain('clearMapResidualLayers()');
    const showPrep = fnBody(main, 'function showPrep()', '\n}\n');
    expect(showPrep).toContain("$('prep').style.visibility = 'visible'");
    expect(showPrep).toContain("$('prep').style.pointerEvents = 'auto'");
    // 恢復 visibility 必須在 display:flex 同步完成（同一函式內）
    expect(showPrep.indexOf("style.visibility = 'visible'")).toBeGreaterThan(showPrep.indexOf("style.display = 'flex'"));
  });

  it('A 保底：chapterFlow 包 try/catch，例外不默默卡死並保底開軍議', () => {
    const flow = fnBody(main, 'async function chapterFlow(', 'async function runChapterFlow(');
    expect(flow).toContain('try {');
    expect(flow).toContain('await runChapterFlow(skipOpening)');
    expect(flow).toContain('catch (err)');
    expect(flow).toContain('showPrep()');
    expect(flow).toContain('章節載入異常');
  });

  it('B 正式版預設隱藏 DEBUG（?debug=1 開啟、localhost 預設開），權重壓過既有 in-prep 強制顯示', () => {
    const html = read('index.html');
    expect(html).toContain("classList.add('debug-off')");
    expect(html).toContain("/[?&]debug=1(&|$)/");
    expect(html).toContain('/^(localhost|127\\.0\\.0\\.1)$/');
    expect(html).toContain('html.debug-off #stage.in-prep #debug');
    expect(html).toContain('html.debug-off #sys-bar #debug');
    // 開機腳本在 <body> 之前執行，避免 DEBUG 閃現
    expect(html.indexOf("classList.add('debug-off')")).toBeLessThan(html.indexOf('<body>'));
    // 隱藏層位於既有 #stage.in-prep #debug display:block 規則之後（最終覆寫層）
    expect(html.lastIndexOf('html.debug-off #stage.in-prep #debug')).toBeGreaterThan(html.lastIndexOf('#stage.in-prep #debug{position:absolute'));
  });

  it('C 過場底層常駐＋預載：逐句重建 <img> 不再露出戰棋地圖', () => {
    expect(main).toContain('function preloadStoryBgs(');
    const play = fnBody(main, 'function playDialogue(', '\n}\n');
    expect(play).toContain("if (kind === 'story') preloadStoryBgs(lines)");
    const render = fnBody(main, 'function renderDialogueLine()', '\n}\n');
    expect(render).toContain("el.style.setProperty('background'");
    expect(render).toContain('#05070f');
    expect(render).toContain("el.style.removeProperty('background')");
    const end = fnBody(main, 'function endDialogue()', '\n}\n');
    expect(end).toContain("removeProperty('background')");
  });

  it('D1 checkEndBusy 以 try/finally 重置，chapterFlow/startBattle 開頭重置，跨章可再結算', () => {
    const check = fnBody(main, 'async function checkEnd()', 'async function resolveEnd(');
    expect(check).toContain('checkEndBusy = true');
    expect(check).toMatch(/finally\s*\{\s*checkEndBusy = false;\s*\}/);
    expect(main).toContain('async function resolveEnd(r: ');
    expect(fnBody(main, 'async function runChapterFlow(', '\n}\n')).toContain('checkEndBusy = false');
    expect(fnBody(main, 'function startBattle()', '\n}\n')).toContain('checkEndBusy = false');
  });

  it('D2 脫出區箭頭朝西（←）', () => {
    const map = read('src/render/mapScene.ts');
    const i = map.indexOf('脫出箭頭朝西');
    expect(i).toBeGreaterThan(0);
    const seg = map.slice(i, i + 400);
    // 尖端（中點）x = ex + ew - 16 位於兩底角 x = ex + ew - 4 的左側 → 指向西
    expect(seg).toContain('g.poly([ex + ew - 4, MAP_Y + y * TILE + TILE / 2 - 8, ex + ew - 16, MAP_Y + y * TILE + TILE / 2, ex + ew - 4');
  });
});
