import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node，vitest 執行期可用
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import { createGame } from '../src/core/state';
import { forecast, resolveCombat, attackSpeed } from '../src/core/combat';
import { targetsInRange, equippedWeapon } from '../src/core/grid';
import { shouldDualBackground, shouldPanPresentation, isRangedPresentation } from '../src/core/advanced';
import { newCampaign, nextChapterId } from '../src/core/campaign';
import { saveToSlot, loadFromSlot } from '../src/core/save';
import { derivedStats } from '../src/core/detail';

const data = loadGameData();
function setup() { return createGame(data, 42); }
function pick(s: ReturnType<typeof setup>, charId: string, x: number, y: number) {
  const u = s.units.find((z) => z.charId === charId)!; u.x = x; u.y = y; return u;
}
describe('結算存檔/開場', () => {
  it('存檔點推進下一章：讀檔在 chapter02 不重打', () => {
    const c = newCampaign(data); c.chapterId = nextChapterId(c.chapterId)!; c.gold = 4321;
    const store = new Map<string,string>();
    const storage = { getItem: (k:string)=>store.get(k)??null, setItem:(k:string,v:string)=>{store.set(k,v)} } as any;
    saveToSlot(storage, 1, c);
    const loaded = loadFromSlot(storage, 1)!;
    expect(loaded.campaign.chapterId).toBe('chapter02'); expect(loaded.campaign.gold).toBe(4321);
  });
  it('第二章有開場對話且主流程播（chapterFlow(false)）', () => {
    setChapter(data, 'chapter02'); expect(data.chapter.dialogues?.opening?.length).toBeGreaterThan(0);
    setChapter(data, 'chapter01');
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main).toContain('chapterFlow(false)'); expect(main).toContain('data-result-save');
  });
});
describe('預測不能反擊扣血 + 射程', () => {
  it('弓距離2打劍：右側顯示扣血後HP，劍不能反擊', () => {
    const s = setup(); const nia = pick(s, 'nia', 2, 9); const foe = pick(s, 'brigand', 2, 7);
    const fc = forecast(data, data.chapter, nia, foe);
    expect(fc.defender).toBeNull();
    expect(fc.defenderHpAfter).toBeLessThan(foe.hp);
  });
  it('弓2-2禁距離1攻擊；近戰1-1禁距離2反擊', () => {
    const s = setup(); const nia = pick(s, 'nia', 2, 9); const adj = pick(s, 'brigand', 2, 8);
    expect(targetsInRange(data, s.units, nia).map((u) => u.uid)).not.toContain(adj.uid);
    adj.y = 7;
    const r = resolveCombat(data, data.chapter, nia, adj, { roll100: () => 1 } as any);
    expect(r.events.some((e) => e.actorUid === adj.uid)).toBe(false);
  });
  it('敵回合山賊揮空，凱反擊在佇列', () => {
    const s = setup(); const kai = pick(s, 'kai', 3, 9); const bandit = pick(s, 'brigand', 3, 8);
    let calls = 0; const rng = { roll100: () => (calls++ === 0 ? 99 : 1) } as any; // 山賊揮空，凱命中
    const r = resolveCombat(data, data.chapter, bandit, kai, rng);
    expect(r.events[0].actorUid).toBe(bandit.uid); expect(r.events[0].hit).toBe(false);
    expect(r.events.some((e) => e.actorUid === kai.uid)).toBe(true);
  });
});
describe('武器平衡/公式', () => {
  it('鐵劍弓+2、炎之書重4不倒扣法師攻速、重武負重扣攻速', () => {
    const w = (id:string)=>data.weapons.get(id)!;
    expect(w('iron_sword').might).toBe(7); expect(w('iron_bow').might).toBe(8);
    const lise = pick(setup(), 'enemy_mage', 2, 9); // con4 持炎之書(wt4) 不負重
    expect(Math.max(0, w('fire_tome').weight - lise.stats.con)).toBe(0);
    expect(attackSpeed(lise, w('fire_tome'))).toBe(lise.stats.spd);
    expect(attackSpeed(lise, w('thunder_bolt'))).toBe(lise.stats.spd - (w('thunder_bolt').weight - lise.stats.con));
  });
  it('巴頓命中99必殺6、綜合能力核對、技能倍率說明', () => {
    const b = pick(setup(), 'barton', 2, 9);
    const d = derivedStats(data, b);
    expect(d.hit).toBe(99); expect(d.crit).toBe(6);
    const total = b.maxHp + b.stats.str + b.stats.mag + b.stats.skl + b.stats.spd + b.stats.lck + b.stats.def + b.stats.res + b.stats.cha + b.stats.con;
    expect(total).toBe(28+10+1+7+8+5+9+2+6+10);
    const desc = (id:string)=>data.skills.get(id)!.description;
    expect(desc('azure_combo')).toContain('3'); expect(desc('barton_charge')).toContain('×2');
    expect(desc('deadeye')).toContain('×3');
  });
});
describe('遠程全景Pan 4情境（#26-A）', () => {
  const w = (id:string)=>data.weapons.get(id)!;
  it('1 弓距離2不同地形一律2W全景Pan（廢dualBg切鏡）', () => {
    expect(shouldDualBackground(2, 'plain', 'forest')).toBe(false); // dualBg已廢
    expect(shouldPanPresentation(2)).toBe(true);
    expect(shouldPanPresentation(1)).toBe(false);
    expect(isRangedPresentation(2, w('iron_bow'))).toBe(true);
  });
  it('2 魔法/投擲1-2距離2同地形亦全景Pan、雙方alpha=1（#26-A）', () => {
    expect(shouldDualBackground(2, 'plain', 'plain')).toBe(false);
    expect(shouldPanPresentation(2)).toBe(true); // 同/異地形無例外
    expect(isRangedPresentation(2, w('fire_tome'))).toBe(true);
    expect(isRangedPresentation(2, w('javelin'))).toBe(true);
    expect(isRangedPresentation(1, w('fire_tome'))).toBe(false);
  });
  it('3 反擊/追擊往返：prepare停攻方側、投射Pan跟隨、transition停守方側', () => {
    const src = readFileSync('src/render/battleScene.ts', 'utf8');
    expect(src).not.toContain('whipPan'); expect(src).not.toContain('projectileEnter'); expect(src).not.toContain('this.dualBg');
    expect(src).toContain('prepareRanged'); expect(src).toContain('transitionToTarget');
    expect(src).toContain('panCameraTo(actor.root.x, 340)'); // 起手/反擊回拉至攻擊方側
    expect(src).toContain('panCameraTo(target.root.x, 420)'); // 抵達守方側
    expect(src).toContain('panCamXAt(x0, x1, k, W)'); // 投射物鏡頭跟隨（反擊同函數回拉）
    expect(src).toContain('actor.root.alpha = 1; target.root.alpha = 1'); // 雙方全程不隱藏
    expect(src).toContain("FighterState"); expect(src).not.toContain('circle(0, 0, 24).stroke');
  });
  it('4 治療杖強制單背景不Pan + 動畫OFF例外（地圖快速演出不進battleScene）', () => {
    expect(isRangedPresentation(1, w('heal_staff'), true)).toBe(true);
    expect(shouldPanPresentation(2, true)).toBe(false); // forceSingle治療不進Pan
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main).toContain('playMapHeal');
    const bs = readFileSync('src/render/battleScene.ts', 'utf8');
    expect(bs).toContain('CRITICAL HEAL'); expect(bs).toContain('HEAL_POSE_FRAME'); // #18祈禱姿態+狀態字clamp
  });
});
describe('清佔位/主角標籤', () => {
  it('使用者可見資料無（佔位、無◆主角', () => {
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main).not.toContain('◆主角');
    for (const f of ['data/dialogues/ch02_opening.json','data/chapters/chapter02.json'])
      expect(readFileSync(f,'utf8')).not.toContain('佔位');
  });
});
