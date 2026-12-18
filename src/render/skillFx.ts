/** 三段連斬傷害拆分（總和恆等於結算傷害，末段最重） */
export function splitDamage(total: number, parts = 3): number[] {
  if (total <= 0) return Array(parts).fill(0);
  const weights = parts === 3 ? [0.3, 0.3, 0.4] : Array(parts).fill(1 / parts);
  const out = weights.map((w) => Math.floor(total * w));
  out[parts - 1] += total - out.reduce((a, b) => a + b, 0);
  return out;
}
