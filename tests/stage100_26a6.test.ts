import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node，vitest 執行期可用
import { readFileSync } from 'node:fs';
import {
  splitDamage, resolveSkillKind, resolveThrownWeapon, thrownStrikePlan,
  THROWN_LANCE_FX, shouldShowChantBanner, shouldShowCutIn, chantTextFor,
  mountedRecoveryPlan, mountedRecoveryFrame,
} from '../src/render/skillFx';
import { isRangedPresentation, shouldPanPresentation } from '../src/core/advanced';
import { projectileTrajectory } from '../src/core/viewport';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const bs = read('src/render/battleScene.ts');
const html = read('index.html');
const chars = JSON.parse(read('data/characters.json')) as any[];
const weapons = JSON.parse(read('data/weapons.json')) as any[];
const weapon = (id: string) => weapons.find((w) => w.id === id);
const char = (id: string) => chars.find((c) => c.id === id);

describe('#26-A6 1) 距>=2投擲必殺禁貼臉（通用1-2格判定）', () => {
  it('巴頓飛投槍距2=thrown（非knight charge）、距1=knight近戰', () => {
    const j = weapon('javelin');
    expect(resolveSkillKind({ weaponId: j.id, weaponType: j.type, weaponRange: j.range, weaponName: j.name, classId: 'cavalier', distance: 2 })).toBe('thrown');
    expect(resolveSkillKind({ weaponId: j.id, weaponType: j.type, weaponRange: j.range, classId: 'cavalier', distance: 1 })).toBe('knight');
  });
  it('手斧步兵距2=thrown（非sword突進）、距1=sword', () => {
    const h = weapon('hand_axe');
    expect(resolveSkillKind({ weaponId: h.id, weaponType: h.type, weaponRange: h.range, weaponName: h.name, classId: 'fighter', distance: 2 })).toBe('thrown');
    expect(resolveSkillKind({ weaponId: h.id, weaponType: h.type, weaponRange: h.range, classId: 'fighter', distance: 1 })).toBe('sword');
  });
  it('通用判定：未來1-2格axe/lance免加id即投擲；弓/魔法/1格槍不誤判', () => {
    expect(resolveThrownWeapon('tomahawk', 'axe', { range: [1, 2] })).toBe('axe');
    expect(resolveThrownWeapon('short_spear', 'lance', { range: [1, 2] })).toBe('lance');
    expect(resolveThrownWeapon('iron_lance', 'lance', { range: [1, 1] })).toBeNull();
    expect(resolveThrownWeapon('naginata', 'lance', { range: [1, 1] })).toBeNull();
    expect(resolveThrownWeapon('iron_bow', 'bow', { range: [2, 2] })).toBeNull();
    expect(resolveThrownWeapon('fire_tome', 'fire', { range: [1, 2], magic: true })).toBeNull();
    expect(resolveThrownWeapon('magic_axe', 'axe', { range: [1, 2], magic: true })).toBeNull();
    expect(resolveSkillKind({ weaponId: 'iron_bow', weaponType: 'bow', weaponRange: [2, 2], distance: 2 })).toBe('archer');
    expect(resolveSkillKind({ weaponId: 'fire_tome', weaponType: 'fire', weaponRange: [1, 2], magic: true, distance: 2 })).toBe('mage');
  });
  it('普攻/反擊/追擊/必殺共用派發：距>=2強制投擲+Pan，距1不強制', () => {
    for (const label of ['普攻', '反擊', '追擊', '必殺'] as const) {
      for (const id of ['javelin', 'hand_axe']) {
        const w = weapon(id);
        const plan = thrownStrikePlan({ weaponId: w.id, weaponType: w.type, weaponRange: w.range, weaponName: w.name, magic: !!w.magic, distance: 2 });
        expect(plan.forcedThrown, `${label}:${id}`).toBe(true);
        expect(plan.pan, `${label}:${id}`).toBe(true);
        expect(plan.meleeCharge, `${label}:${id}`).toBe(false);
        expect(isRangedPresentation(2, w), `${label}:${id} ranged`).toBe(true);
      }
      expect(shouldPanPresentation(2), label).toBe(true);
    }
    const w = weapon('javelin');
    expect(thrownStrikePlan({ weaponId: w.id, weaponType: w.type, weaponRange: w.range, distance: 1 }).forcedThrown).toBe(false);
    // 實際派發接線：playStrike強制遠程、必殺thrown分支、投射物Pan跟鏡
    expect(bs).toContain('thrownStrikePlan({ weaponId: weapon?.id');
    expect(bs).toContain('.forcedThrown; // #26-A6 距>=2投擲強制遠程Pan（普攻/反擊/追擊）');
    expect(bs).toContain("if (kind === 'thrown' && thrownKind) await this.skillThrown(");
    expect(bs).toContain('panCamXAt(x0, x1, k, W)'); // projectile Pan跟隨
  });
  it('skillThrown原地投擲：無衝鋒/突進、巴頓飛槍貫穿錐、Pan跟鏡至守方', () => {
    const seg = bs.slice(bs.indexOf('private async skillThrown'), bs.indexOf('private async skillSword'));
    expect(seg).toContain('await this.projectile(actor, target');
    expect(seg).toContain('await this.transitionToTarget(actor, target)');
    expect(seg).toContain('sonicCone'); // 貫穿錐
    expect(seg).toContain('actor.facing * 36'); // 前踏借力<=36px，不貼臉
    expect(seg).not.toContain('dashGhost');
    expect(seg).not.toContain('runTo');
    expect(seg).not.toContain('skillKnight');
    expect(seg).not.toContain('target.homeX - actor.facing'); // 無貼臉停步點
  });
  it('飛斧旋轉斧頭視覺：axe軌跡spinTurns>=2、projectile旋轉公式、雙刃斧圖形', () => {
    expect(projectileTrajectory('axe', 2).spinTurns).toBeGreaterThanOrEqual(2);
    expect(projectileTrajectory('lance', 2).spinTurns).toBe(0); // 飛槍不旋轉、切線破風
    expect(bs).toContain("thrown === 'axe' ? from.facing * t * Math.PI * 2 * traj.spinTurns : 0");
    const axe = bs.slice(bs.indexOf("if (kind === 'axe')"), bs.indexOf("g.label = 'thrown-lance'"));
    expect(axe).toContain('對側副刃（雙刃斧）');
    expect(axe).toContain('銀色刃口');
    expect(bs).toContain('else sfx.axe(); // 飛斧旋轉破風音');
  });
});

describe('#26-A6 2) 飛投槍投射物重繪規格', () => {
  it('長約弓1.6-1.8x、粗深木桿、銀灰菱形長槍頭、紅藍槍纓、粗錐形破風', () => {
    expect(THROWN_LANCE_FX.lengthRatioVsBow).toBeGreaterThanOrEqual(1.6);
    expect(THROWN_LANCE_FX.lengthRatioVsBow).toBeLessThanOrEqual(1.8);
    expect(THROWN_LANCE_FX.lengthPx / 184).toBeGreaterThanOrEqual(1.6); // PROJECTILE_FX.bowLength基準亦成立
    expect(THROWN_LANCE_FX.lengthPx / 184).toBeLessThanOrEqual(1.8);
    expect(THROWN_LANCE_FX.shaftWidthPx).toBeGreaterThanOrEqual(12); // 粗桿
    expect(THROWN_LANCE_FX.shaftColor).toBe(0x2e1a0e); // 深木
    expect(THROWN_LANCE_FX.headLengthPx).toBeGreaterThanOrEqual(64); // 長槍頭
    expect(THROWN_LANCE_FX.headColor).toBe(0xaebfd0); // 銀灰
    expect(THROWN_LANCE_FX.tasselColors).toEqual([0xd8232a, 0x2456c8]); // 紅/藍纓
    expect(THROWN_LANCE_FX.windConeHalfWidthPx).toBeGreaterThanOrEqual(30); // 粗錐
    const seg = bs.slice(bs.indexOf("g.label = 'thrown-lance'"), bs.indexOf('private projectileGraphics'));
    for (const token of ['windConeHalfWidthPx', 'shaftColor', 'tasselColors[0]', 'tasselColors[1]', 'headColor', 'headFacetColor', 'headShadeColor', '紅纓', '藍纓', '粗錐形破風', '銀灰菱形長槍頭'])
      expect(seg, token).toContain(token);
  });
});

describe('#26-A6 3) splitDamage總傷>0禁0段', () => {
  it('小總傷合併/保底分配，總和不變', () => {
    expect(splitDamage(1, 3)).toEqual([1]);
    expect(splitDamage(2, 3)).toEqual([1, 1]);
    expect(splitDamage(3, 3)).toEqual([1, 1, 1]);
    expect(splitDamage(12, 3)).toEqual([3, 3, 6]);
    expect(splitDamage(0, 3)).toEqual([0, 0, 0]);
    for (let total = 1; total <= 60; total++) {
      const parts = splitDamage(total, 3);
      expect(parts.length, `total=${total}`).toBe(Math.min(3, total));
      expect(parts.every((p) => p > 0), `total=${total}`).toBe(true);
      expect(parts.reduce((a, b) => a + b, 0), `total=${total}`).toBe(total);
    }
    expect(bs).toContain('const segOf = (slash: number)'); // 合併段前揮斬不跳0
    expect(bs).toContain('if (seg >= 0)');
  });
});

describe('#26-A6 4) Cut-in台詞單行+chant去重', () => {
  it('葛雷姆quote縮短單行，劇情台詞不動', () => {
    expect(char('boss_garem').ultStyle.quote).toBe('「鋼鐵守將在此，一步不退！」');
    expect(read('data/dialogues/ch01_boss.json')).toContain('鋼鐵守將葛雷姆在此，要塞一步不退！');
  });
  it('ci-name nowrap auto-fit最終覆寫層', () => {
    const layer = html.slice(html.indexOf('#26-A6 Cut-in台詞單行auto-fit'));
    expect(html.indexOf('#26-A6 Cut-in台詞單行auto-fit')).toBeGreaterThan(html.indexOf('#26-A5.1'));
    expect(layer).toContain('#cutin .ci-name{white-space:nowrap!important');
    expect(layer).toContain('calc(90cqw/15)'); // auto-fit字級上限
    expect(layer).toContain('max-width:90cqw!important');
  });
  it('chant banner僅無Cut-in：莉瑟炎紋不重複、雜魚法師維持', () => {
    const lise = char('lise');
    expect(shouldShowCutIn(lise)).toBe(true);
    expect(chantTextFor('fire', 'lise')).toBe(lise.ultStyle.quote); // 同句為重複根因
    expect(shouldShowChantBanner(lise, true)).toBe(false);
    expect(shouldShowChantBanner(lise)).toBe(false);
    expect(shouldShowChantBanner(char('boss_garem'), true)).toBe(false);
    expect(shouldShowChantBanner({ ultStyle: { tier: 'generic', cutin: false } }, true)).toBe(true);
    expect(shouldShowChantBanner(null)).toBe(true);
    expect(shouldShowChantBanner(lise, false)).toBe(true); // 該擊無Cut-in才顯示橫幅
    expect(bs).toContain('shouldShowChantBanner(this.data.characters.get(actor.unit.charId), ev.cutIn)');
    expect(bs).toContain('if (showChant) this.showChantBanner(chantTextFor(visual.element');
  });
});

describe('#26-A6 5) 巴頓近戰recovery回位銜接', () => {
  it('mountedRecoveryPlan：idle收招、位移回home、陣亡不回', () => {
    expect(mountedRecoveryFrame()).toBe('idle');
    expect(mountedRecoveryPlan({ displacedPx: 320 })).toEqual({ frame: 'idle', brake: true, returnHome: true });
    expect(mountedRecoveryPlan({ displacedPx: 2 }).returnHome).toBe(false);
    expect(mountedRecoveryPlan({ actorDead: true, displacedPx: 320 })).toEqual({ frame: 'idle', brake: false, returnHome: false });
  });
  it('普攻/必殺/投擲三路徑皆煞滑或recovery→hopBack回home', () => {
    expect(bs).toContain('巴頓近戰recovery銜接：煞滑→idle收招→回home');
    expect(bs).toContain('巴頓必殺recovery(idle)→回home銜接（擊殺亦回位）');
    const thrown = bs.slice(bs.indexOf('private async skillThrown'), bs.indexOf('private async skillSword'));
    expect(thrown).toContain('mountedRecoveryPlan({ actorDead: actor.dead');
    expect(thrown).toContain('await this.hopBack(actor, 220)');
    const knight = bs.slice(bs.indexOf('private async skillKnight'), bs.indexOf('private async skillMage'));
    expect(knight).toContain('mountedRecoveryFrame()');
    expect(knight).toContain('if (plan.returnHome) await this.hopBack(actor, 220)');
  });
});

describe('#26-A6 防呆鐵律寫入規格書', () => {
  it('BATTLE_ANIM_SPEC/STYLE_LOCK/ARCHITECTURE皆含四鐵律', () => {
    const spec = read('docs/BATTLE_ANIM_SPEC.md');
    const style = read('docs/STYLE_LOCK.md');
    const arch = read('docs/ARCHITECTURE.md');
    for (const doc of [spec, style, arch]) {
      expect(doc).toContain('防呆鐵律');
      expect(doc).toContain('禁貼臉');
      expect(doc).toContain('立繪／精靈／武器統一');
    }
    expect(spec).toContain('連斬不飄 0');
    expect(spec).toContain('Cut-in 台詞防裁切＋去重');
    expect(spec).toContain('普攻／反擊／追擊／必殺');
    expect(style).toContain('Cut-in 台詞防裁切');
    expect(style).toContain('Cut-in 台詞去重');
    expect(arch).toContain('連斬不飄 0');
    expect(arch).toContain('tests/stage100_26a6.test.ts');
    expect(arch).toContain('禁止**維護武器 id 白名單');
  });
});
