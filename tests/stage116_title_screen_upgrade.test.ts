import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('stage116 標題首頁升級（矮螢幕防裁切＋3格讀檔選單＋早綁定模式＋全螢幕切換）', () => {
  const html = read('index.html');
  const main = read('src/main.ts');

  it('標題副標更新為全作副標且維持標題畫面不含設定／製作名單／音樂來源字樣', () => {
    expect(html).toContain('法爾塞利亞戰記　・　Ch.01–06');
    const titleBlock = html.slice(html.indexOf('<div id="title-screen"'), html.indexOf('<div id="debug">'));
    expect(titleBlock).not.toContain('魔王魂');
    expect(titleBlock).not.toContain('製作名單');
  });

  it('矮螢幕（max-height:520px）啟用橫排緊湊 #title-menu 防止手機橫放裁切', () => {
    expect(html).toContain('@media (max-height:520px)');
    const mq = html.slice(html.indexOf('@media (max-height:520px)'));
    expect(mq).toContain('#title-menu{flex-direction:row!important');
    expect(mq).toContain('#title-mode-toggle');
    expect(mq).toContain('#fullscreen-btn-title');
  });

  it('繼續征途彈出 3 格讀檔選單（#title-load-modal）與 saveSlotBadge', () => {
    expect(html).toContain('id="title-load-modal"');
    expect(main).toContain('const openTitleLoadModal = () =>');
    expect(main).toContain('data-title-load');
    expect(main).toContain('title-load-close');
  });

  it('開機早綁定 __bootSelectedMode 同步休閒／經典切換，且全螢幕按鈕文字即時切換', () => {
    expect(html).toContain("window.__bootSelectedMode='casual'");
    expect(main).toContain("if ((window as any).__bootSelectedMode === 'classic') selectedGameMode = 'classic'");
    expect(main).toContain('const syncFullscreenLabel = () =>');
    expect(main).toContain("document.fullscreenElement ? '退出全螢幕' : '全螢幕'");
  });
});
