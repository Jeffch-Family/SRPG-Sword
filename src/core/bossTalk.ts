import type { DialogueLine } from './types';
/** #25-A4 Boss對話依交戰者：Boss開場＋實際交戰者回應＋Boss收尾；無專屬台詞退回主角線。 */
export function bossTalkLines(lines: DialogueLine[], challengerId: string, bossId: string): DialogueLine[] {
  const boss = lines.filter((l) => l.speaker === bossId);
  const own = lines.filter((l) => l.speaker === challengerId);
  const fallback = lines.filter((l) => l.speaker === 'kai');
  const mid = own.length ? own : fallback;
  if (!boss.length) return lines;
  return [boss[0], ...mid, ...boss.slice(1)];
}
