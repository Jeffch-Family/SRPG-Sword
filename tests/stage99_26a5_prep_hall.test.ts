import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { shioriBriefing, saveSlotBadge } from '../src/core/prepHall';
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('#26-A5 軍議大廳一致性', () => {
  it('簡報對齊實際出擊陣容', () => {
    const b = shioriBriefing('第一章　邊境要塞突圍', 5, 5, ['蒼真', '巴頓', '楓', '蕾娜', '澪']);
    expect(b.lines).toHaveLength(3);
    expect(b.lines.join('')).toContain('5/5：蒼真・巴頓・楓・蕾娜・澪');
    expect(b.lines.join('')).not.toContain('2 槍兵');
    expect(b.lines.join('')).toContain('前排壓制，遠程與治療勿過度前壓');
  });
  it('存檔槽標記手動/本章/跨章/模式', () => {
    expect(saveSlotBadge(null, 'chapter01')).toContain('空槽');
    expect(saveSlotBadge('chapter01', 'chapter01', 'classic', ['chapter01', 'chapter02'])).toBe('手動存檔・本章整備點・經典模式');
    expect(saveSlotBadge('chapter02', 'chapter01', 'casual', ['chapter01', 'chapter02'])).toContain('跨章紀錄・後續章節');
  });
  it('兩分頁共用 Roster Card、背包歸屬、存檔徽章實際 DOM 字串', () => {
    const main = read('src/main.ts'), html = read('index.html');
    expect(main.match(/prep-roster-card/g)?.length).toBeGreaterThanOrEqual(2);
    expect(main).toContain('個人背包');
    expect(main).toContain('隊伍共用倉庫・輸送隊');
    expect(main).toContain('prep-save-badge');
    expect(main).toContain('deployment.map((d) => memberName(d.charId))');
    expect(html).toContain('--prep-card-h:52px');
    expect(html).toContain('#prep .prep-roster-card{height:var(--prep-card-h)');
    // #26-A5.1 存檔卡按鈕防裁切：最終覆寫層在 #26-A5 層之後
    expect(html.indexOf('#26-A5.1')).toBeGreaterThan(html.indexOf('#26-A5 軍議'));
    expect(html).toContain('#prep .prep-save-card{display:flex!important;flex-direction:column!important;height:auto!important;min-height:0!important');
    expect(html).toContain('#prep .prep-save-actions{margin-top:auto!important');
  });
});
