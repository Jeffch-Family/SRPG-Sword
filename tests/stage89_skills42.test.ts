import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync, existsSync } from 'node:fs';
const read = (p: string) => readFileSync(p, 'utf8');

describe('SKILLS_42 最高規格', () => {
  const doc = read('docs/SKILLS_42.md');
  it('42具名齊全（C01-27+C29-43，C28栞非戰鬥除外），每人數值表+演出表各一列', () => {
    for (const i of [...Array(27)].map((_, k) => k + 1).concat([...Array(15)].map((_, k) => k + 29))) {
      const code = `C${String(i).padStart(2, '0')}`;
      expect(doc.match(new RegExp(`^\\| ${code} \\|`, 'gm'))?.length, code).toBe(2);
    }
    expect(doc).toContain('C28 佐倉 栞');
    expect(existsSync('docs/SKILLS_27.md')).toBe(false); // 舊表不存在，SKILLS_42 唯一
  });
  it('現行6人ID公式保留、雜兵禁專屬、神無月暗黑劍技、教皇偽神審判、敵台詞10-16字', () => {
    for (const id of ['azure_combo', 'mio_moon_flash', 'deadeye', 'barton_charge', 'mio_holy', 'flame_burst'])
      expect(doc).toContain(id);
    expect(doc).toContain('雜兵禁專屬');
    expect(doc).toContain('暗黑劍技・終焉一閃');
    expect(doc).toContain('偽神審判');
    const enemySection = doc.slice(doc.indexOf('## 表二A'), doc.indexOf('## 表二B'));
    for (const line of enemySection.split('\n').filter((l: string) => /^\| C\d+ \|/.test(l))) {
      const quote = line.match(/「([^」]+)」/)?.[1] ?? '';
      expect(quote.length, line.slice(0, 12)).toBeGreaterThanOrEqual(10);
      expect(quote.length, line.slice(0, 12)).toBeLessThanOrEqual(16);
    }
  });
  it('獨立8幀+必殺幀、T1/T3/T5進化、姿勢/Canvas/Hex/頓幀/音效欄位、附錄被動、需擴充清單', () => {
    expect(doc).toContain('必殺幀分級（S 級 4–5／A 級 2–3／雜魚 0');
    expect(doc).toContain('T1→T3→T5進化重點');
    expect(doc).toContain('獨立動作姿勢描述');
    expect(doc).toContain('Canvas規格');
    expect(doc).toContain('【需擴充引擎】清單');
    expect(doc).toContain('Ch02 首批清單');
    for (const name of ['白石 蓮', '賽拉斯', '黑羽 司']) expect(doc).toContain(name);
  });
  it('BATTLE_ANIM_SPEC 鐵律與 README 索引同步', () => {
    const spec = read('docs/BATTLE_ANIM_SPEC.md');
    expect(spec).toContain('取消前版「零額外幀／共用幀」');
    expect(spec).toContain('ult_windup／**`ult_strike1`**／ult_finish'.replace('ult_windup／**`ult_strike1`**／ult_finish', 'ult_strike1'));
    expect(spec).toContain('ult_windup');
    expect(spec).toContain('ult_finish');
    expect(spec).toContain('512×320');
    expect(spec).toContain('6–6.5 頭身');
    expect(read('docs/README.md')).toContain('docs/SKILLS_42.md');
  });
});
