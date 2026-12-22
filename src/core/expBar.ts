// #12 EXP 條共用邏輯：攻擊/反擊/擊殺/治療同一套填充寬度與溢出分段。
export const expFillPercent = (v: number) => `${Math.max(0, Math.min(100, Math.round(v)))}%`;
export interface ExpSegment { from: number; to: number; flashAtEnd: boolean }
export function expBarPlan(expBefore: number, expAfter: number, levelUps: number): ExpSegment[] {
  const before = Math.max(0, Math.min(100, expBefore));
  const after = Math.max(0, Math.min(100, expAfter));
  if (levelUps <= 0) return [{ from: before, to: after, flashAtEnd: false }];
  const segs: ExpSegment[] = [{ from: before, to: 100, flashAtEnd: true }];
  for (let i = 1; i < levelUps; i++) segs.push({ from: 0, to: 100, flashAtEnd: true });
  if (after > 0) segs.push({ from: 0, to: after, flashAtEnd: false });
  return segs;
}
