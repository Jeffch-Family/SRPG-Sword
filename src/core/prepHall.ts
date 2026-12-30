// #23-A 軍議據點大廳：佐倉栞戰前簡報＋轉職入口預留（#23-B）＋復活藥水面板（Phase 3）。
// 純函式產生 HTML，供 main.ts 渲染與測試驗實際 DOM 字串。
import type { GameData } from './types';
import { countRevivePotions, type Campaign } from './campaign';
import { chapterRivalBriefingHints } from './roster';

export interface PrepBriefing { speaker: string; lines: string[] }

export function shioriBriefing(chapterTitle: string, deployCount: number, maxDeploy: number, rosterNames: string[] = [], chapterId = ''): PrepBriefing {
  const roster = rosterNames.filter(Boolean);
  const rivalHints = chapterId && chapterId !== 'chapter01' && chapterId !== 'chapter02'
    ? chapterRivalBriefingHints(chapterId)
    : [];
  return {
    speaker: '佐倉 栞',
    lines: roster.length ? [
      `${chapterTitle}：依本章目標出擊，奪回主動權。`,
      `編成 ${deployCount}/${maxDeploy}：${roster.join('・')}。前排壓制，遠程與治療勿過度前壓。`,
      ...(chapterId === 'chapter02' ? ['黑羽司第 5 回合自北方登場，實力懸殊勿近身硬拚；蒼真可在 3 格內隔空對話埋下說得伏筆後向西脫出，或撐滿 10 回合。焦土火焰格每回合 -3 HP。'] : []),
      ...rivalHints,
      '裝備確認好就出發，老師等你們回來。',
    ] : [
      `${chapterTitle}：擊敗葛雷姆，奪回要塞。`,
      `編成 ${deployCount}/${maxDeploy}。澪鐵薙刀為槍類近戰（射程1、剋騎兵）、站中前排反擊；蕾娜勿離前線太遠。`,
      '裝備確認好就出發，老師等你們回來。',
    ],
  };
}

/** #26-A5 存檔槽辨識：手動存檔＋與目前章節關係（不改存檔結構，僅顯示推導）。 */
export function saveSlotBadge(saveChapterId: string | null, currentChapterId: string, mode?: string, chapterOrder: string[] = []): string {
  if (!saveChapterId) return '空槽・可存檔';
  const modeLabel = mode === 'classic' ? '經典模式' : '休閒模式';
  const si = chapterOrder.indexOf(saveChapterId), ci = chapterOrder.indexOf(currentChapterId);
  const rel = saveChapterId === currentChapterId ? '本章整備點'
    : si >= 0 && ci >= 0 && si > ci ? '跨章紀錄・後續章節整備點'
    : si >= 0 && ci >= 0 && si < ci ? '跨章紀錄・先前章節整備點'
    : '章節整備點';
  return `手動存檔・${rel}・${modeLabel}`;
}

export type PrepAsideMode = 'briefing' | 'character';
export interface PrepCharacterPreview {
  name: string; classLabel: string; level: number; maxHp: number;
  atk: number; def: number; spd: number; mov: number; portraitUrl: string;
}
const asideToggleHtml = (mode: PrepAsideMode) => `<div class="prep-aside-toggle" role="tablist" aria-label="左欄顯示切換">
      <button data-prep-aside="character" class="${mode === 'character' ? 'on' : ''}" role="tab" aria-selected="${mode === 'character'}">角色預覽</button>
      <button data-prep-aside="briefing" class="${mode === 'briefing' ? 'on' : ''}" role="tab" aria-selected="${mode === 'briefing'}">關卡簡報</button>
    </div>`;

/** 據點側欄：栞立繪＋簡報對話框（#26-A5.2 頂部切換鈕）。 */
export function prepHallAsideHtml(shioriUrl: string, briefing: PrepBriefing, portraitStyleAttr: string): string {
  return `<aside id="prep-hall-aside" aria-label="軍議據點大廳">
    ${asideToggleHtml('briefing')}
    <div class="prep-hall-portrait"><img src="${shioriUrl}" alt="佐倉栞" style="${portraitStyleAttr}"></div>
    <div class="prep-hall-briefing">
      <div class="prep-hall-name">${briefing.speaker}<span>導師・軍議據點</span></div>
      ${briefing.lines.map((l) => `<p>${l}</p>`).join('')}
      <button class="prep-btn prep-roster-btn" id="prep-roster-btn" data-open-roster="1">📖 點名簿・宿敵線</button>
    </div>
  </aside>`;
}

/** #26-A5.2 左欄選中角色大立繪預覽＋核心資訊。 */
export function prepCharacterAsideHtml(p: PrepCharacterPreview): string {
  return `<aside id="prep-hall-aside" aria-label="角色預覽">
    ${asideToggleHtml('character')}
    <div class="prep-hall-portrait prep-character-portrait"><img src="${p.portraitUrl}" alt="${p.name}"></div>
    <div class="prep-hall-briefing prep-character-info">
      <div class="prep-hall-name">${p.name}<span>${p.classLabel}</span></div>
      <div class="prep-character-stats"><span>Lv.${p.level}</span><span>HP ${p.maxHp}</span><span>攻 ${p.atk}</span><span>防 ${p.def}</span><span>速 ${p.spd}</span><span>移動 ${p.mov}</span></div>
    </div>
  </aside>`;
}

/** 五階自動轉職規則提示（Lv.5/12/22/32 達標自動晉階，無須手動轉職道具）。 */
export function promotionEntryHtml(): string {
  return `<button class="prep-btn prep-promotion-btn" id="prep-promotion" disabled aria-disabled="true" title="五階自動轉職：升至 Lv.5／12／22／32 時自動晉階並獲得保底加成">五階自動轉職（Lv.5/12/22/32）</button>`;
}

/** Phase 3 經典模式據點「復活藥水」面板：列出陣亡隊友與可用復活藥水數量。 */
export function revivePanelHtml(data: GameData, campaign: Campaign): string {
  if (campaign.mode !== 'classic') return '';
  const dead = campaign.deadUnits ?? [];
  const potions = countRevivePotions(campaign);
  if (dead.length === 0) return '';
  const rows = dead.map((charId) => {
    const def = data.characters.get(charId);
    const name = def?.fullName ?? def?.name ?? charId;
    const disabled = potions <= 0 ? ' disabled aria-disabled="true"' : '';
    return `<div class="revive-row" data-char-id="${charId}"><span>${name}（陣亡）</span><button class="prep-btn revive-btn" data-revive="${charId}"${disabled}>使用復活藥水</button></div>`;
  }).join('');
  return `<section id="prep-revive-panel" aria-label="復活藥水整備面板"><div class="revive-head">陣亡隊友 ${dead.length} 人｜持有復活藥水：${potions} 瓶</div>${rows}</section>`;
}
