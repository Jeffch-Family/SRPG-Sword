// #23-A 軍議據點大廳：佐倉栞戰前簡報＋轉職入口預留（#23-B）。
// 純函式產生 HTML，供 main.ts 渲染與測試驗實際 DOM 字串。

export interface PrepBriefing { speaker: string; lines: string[] }

export function shioriBriefing(chapterTitle: string, deployCount: number, maxDeploy: number): PrepBriefing {
  return {
    speaker: '佐倉 栞',
    lines: [
      `同學們，先在這裡把呼吸調整好。${chapterTitle}——我們的目標只有一個：擊敗守將葛雷姆，奪回要塞。`,
      `出擊編成 ${deployCount}/${maxDeploy}。澪的薙刀對騎兵有特效，站在中前排反擊最能發揮；蕾娜不要離前線太遠。`,
      '裝備與倉庫都檢查過了嗎？確認好就出發，老師在這裡等你們回來。',
    ],
  };
}

/** 據點側欄：栞立繪＋簡報對話框。 */
export function prepHallAsideHtml(shioriUrl: string, briefing: PrepBriefing, portraitStyleAttr: string): string {
  return `<aside id="prep-hall-aside" aria-label="軍議據點大廳">
    <div class="prep-hall-portrait"><img src="${shioriUrl}" alt="佐倉栞" style="${portraitStyleAttr}"></div>
    <div class="prep-hall-briefing">
      <div class="prep-hall-name">${briefing.speaker}<span>導師・軍議據點</span></div>
      ${briefing.lines.map((l) => `<p>${l}</p>`).join('')}
    </div>
  </aside>`;
}

/** 轉職入口（#23-B 預留）：disabled＋提示，不可點、不影響出擊。 */
export function promotionEntryHtml(): string {
  return `<button class="prep-btn prep-promotion-btn" id="prep-promotion" disabled aria-disabled="true" title="轉職系統將於 #23-B 開放">轉職（即將開放）</button>`;
}
