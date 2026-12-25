import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node，vitest 執行期可用
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('#24-B docs 第1章同步', () => {
  it('開場台詞對齊 docs ch01（澪薙刀槍系、栞點名）', () => {
    const d = JSON.parse(read('data/dialogues/chapter01.json'));
    const texts = d.lines.map((l: any) => l.text).join('\n');
    expect(texts).toContain('薙刀是槍系、限 1 格近戰，剋劍。蒼真，保護好栞老師！');
    expect(texts).toContain('老師在這裡等你們回來點名。');
  });
  it('Boss 交戰與結算對齊 docs（鋼鐵守將、收魂方尖碑、9 個名字）', () => {
    const boss = read('data/dialogues/ch01_boss.json');
    expect(boss).toContain('鋼鐵守將葛雷姆在此，要塞一步不退！');
    expect(boss).toContain('把要塞和村民的家還來！');
    const ending = read('data/dialogues/ch01_ending.json');
    expect(ending).toContain('小型收魂方尖碑裝置');
    expect(ending).toContain('我們一定要把二年 B 班的大家……活著找回來。');
    const reinforce = read('data/dialogues/ch01_reinforce.json');
    expect(reinforce).toContain('讓你們久等了，炎紋魔導士莉瑟，參戰！');
  });
  it('敵兵顯示名與稱號對齊 docs，無舊詞殘留', () => {
    const data = loadGameData();
    const soldier = data.characters.get('soldier') as any;
    expect(soldier.name).toBe('帝國槍兵');
    const all = read('data/characters.json') + read('src/core/detail.ts');
    expect(all).not.toContain('原住民');
    expect(all).not.toContain('帝國士兵');
  });
});
