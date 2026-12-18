/** 可注入 seed 的亂數（mulberry32），測試可重現。 */
export class Rng {
  private state: number;
  constructor(seed: number = Date.now() >>> 0) {
    this.state = seed >>> 0 || 1;
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** 0-99 整數 */
  roll100(): number { return Math.floor(this.next() * 100); }
  int(maxExclusive: number): number {
    if (maxExclusive <= 0) throw new Error('Rng.int: maxExclusive must be > 0');
    return Math.floor(this.next() * maxExclusive);
  }
}
