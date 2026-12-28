import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import {
  createGame,
  checkVictory,
  checkBossRetreat,
  settleEscortBonus,
  useStatBooster,
  recruitAllyOnTalk,
  victorySummaryText,
} from '../src/core/state';
import { forecast, resolveCombat, isEffectiveAgainst, triangleBonus } from '../src/core/combat';
import { rollEnemyDrops } from '../src/core/drops';
import { newCampaign } from '../src/core/campaign';
import { makeItem } from '../src/core/inventory';
import { WEAPON_TYPE_NAMES, weaponTypeSvg } from '../src/core/detail';
import { Rng } from '../src/core/rng';
import type { Unit } from '../src/core/types';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('stage138 (W3-03): Ch.05 複合勝敗條件、三將 HP≤25% 鎖 1 撤退、3 車全存獎勵、hammer 與新武器／商店', () => {
  it('複合勝敗條件：>=1 車脫出且剩餘存活馬車皆脫出＝勝；三將全撤退＝勝；3 車全滅或琴音入隊前陣亡＝敗', () => {
    const data = loadGameData('chapter01');
    setChapter(data, 'chapter01');
    const st = createGame(data, 20);
    const kai = st.units.find((u) => u.charId === 'kai')!;

    // 掛載 Ch.05 複合勝敗規格
    const origVictory = data.chapter.victory;
    const origDefeat = data.chapter.defeat;
    data.chapter.victory = {
      type: 'escort_or_commanders',
      escortCharId: 'supply_cart',
      commanderIds: ['makoto', 'onizuka', 'barto'],
      allEscortsBonus: { escortCharId: 'supply_cart', itemId: 'angelic_robe', gold: 1500 },
    };
    data.chapter.defeat = {
      type: 'lord_falls',
      charIds: ['kai', 'mio'],
      escortCharId: 'supply_cart',
      protectBeforeRecruitId: 'kotone',
    };
    expect(victorySummaryText(data.chapter)).toContain('護送補給馬車');

    const cart1: Unit = { ...kai, uid: 'cart_1', charId: 'supply_cart', classId: 'supply_cart', faction: 'ally_npc', isLord: false, alive: true, escaped: false };
    const cart2: Unit = { ...cart1, uid: 'cart_2' };
    const cart3: Unit = { ...cart1, uid: 'cart_3' };
    const kotone: Unit = { ...kai, uid: 'kotone', charId: 'kotone', classId: 'singer', faction: 'ally_npc', isLord: false, alive: true, x: kai.x + 1, y: kai.y };
    const cmd1: Unit = { ...kai, uid: 'makoto', charId: 'makoto', faction: 'enemy', isLord: false, isBoss: true, alive: true, retreatHpPercent: 25 };
    const cmd2: Unit = { ...cmd1, uid: 'onizuka', charId: 'onizuka' };
    const cmd3: Unit = { ...cmd1, uid: 'barto', charId: 'barto', faction: 'enemy2' };
    st.units = [kai, cart1, cart2, cart3, kotone, cmd1, cmd2, cmd3];

    // 初始進行中
    expect(checkVictory(st)).toBeNull();

    // 1 台脫出但尚有存活馬車在圖上 → 尚未勝利
    cart1.escaped = true; cart1.alive = false;
    expect(checkVictory(st)).toBeNull();

    // 1 台戰毀、另 2 台脫出（>=1 脫出且剩餘存活馬車皆脫出）→ 勝利！
    cart2.alive = false; cart2.escaped = false;
    cart3.escaped = true; cart3.alive = false;
    expect(checkVictory(st)).toBe('victory');

    // 恢復馬車，測試三將全撤退 → 勝利！
    cart1.alive = true; cart1.escaped = false;
    cart2.alive = true; cart2.escaped = false;
    cart3.alive = true; cart3.escaped = false;
    cmd1.alive = false; cmd2.alive = false; cmd3.alive = false;
    expect(checkVictory(st)).toBe('victory');

    // 恢復三將，測試 3 台馬車全滅 → 敗北！
    cmd1.alive = true;
    cart1.alive = false; cart2.alive = false; cart3.alive = false;
    expect(checkVictory(st)).toBe('defeat');

    // 恢復馬車，測試琴音入隊前（ally_npc）陣亡 → 敗北！
    cart1.alive = true;
    kotone.alive = false;
    expect(checkVictory(st)).toBe('defeat');

    // 琴音相鄰對話轉為 player 入隊成功
    kotone.alive = true;
    expect(recruitAllyOnTalk(st, kai, kotone)).toBe(true);
    expect(kotone.faction).toBe('player');

    // 3 車全存獎勵：發放 angelic_robe + 1500G，使用 angelic_robe 永久 MaxHP +5
    cart1.escaped = true; cart1.alive = false;
    cart2.escaped = true; cart2.alive = false;
    cart3.escaped = true; cart3.alive = false;
    const camp = newCampaign(data, 'casual');
    const goldBefore = camp.gold;
    const bonus = settleEscortBonus(st, camp);
    expect(bonus.awarded).toBe(true);
    expect(bonus.itemId).toBe('angelic_robe');
    expect(bonus.gold).toBe(1500);
    expect(camp.gold).toBe(goldBefore + 1500);

    const robe = makeItem(data, 'angelic_robe');
    const hpBefore = kai.maxHp;
    const boostRes = useStatBooster(data, kai, robe);
    expect(boostRes.ok).toBe(true);
    expect(kai.maxHp).toBe(hpBefore + 5);
    expect(kai.stats.hp).toBe(hpBefore + 5);

    data.chapter.victory = origVictory;
    data.chapter.defeat = origDefeat;
  });

  it('三將撤退防卡關：一擊致命亦強制鎖 HP=1 → checkBossRetreat 門檻 Math.floor(maxHp*0.25) 撤退並正常結算一般掉落（含 enemy2）', () => {
    const data = loadGameData('chapter01');
    setChapter(data, 'chapter01');
    const st = createGame(data, 21);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const camp = newCampaign(data, 'casual');

    // 讓蒼真具有超高力量一擊秒殺 40 HP 的三將（retreatHpPercent=25 → 門檻 10）
    kai.stats.str = 60;
    kai.stats.skl = 30;
    kai.x = 5; kai.y = 5;

    const barto: Unit = {
      ...st.units.find((u) => u.faction === 'enemy')!,
      uid: 'barto', charId: 'barto', name: '巴爾托', faction: 'enemy2',
      maxHp: 40, hp: 40, x: 5, y: 6, isBoss: true, isNamed: true, alive: true,
      retreatHpPercent: 25, goldDrop: 500,
      dropTable: [{ itemId: 'elixir', chance: 1 }],
    };

    const res = resolveCombat(data, data.chapter, kai, barto, new Rng(7));
    // 戰鬥結算防卡關：一擊原應歸 0，強制鎖 HP=1 不直接陣亡
    expect(barto.alive).toBe(true);
    expect(barto.hp).toBe(1);
    expect(res.defenderDied).toBe(false);

    // 戰後觸發撤退並結算掉落物（含 enemy2）
    expect(checkBossRetreat(barto)).toBe(true);
    expect(barto.hp).toBe(1);
    expect(barto.alive).toBe(false);
    expect(barto.retreated).toBe(true);
    const drops = rollEnemyDrops(data, camp, barto, kai, new Rng(7));
    expect(drops).toHaveLength(1);
    expect(drops[0].itemId).toBe('elixir');
  });

  it('hammer 對重甲特效 ×2、物理三剋中立、SVG 與砸擊演出、新武器與 Ch.05 商店（嚴禁 hammer/whip）', () => {
    const data = loadGameData('chapter01');
    setChapter(data, 'chapter01');

    // 7 把新武器完整入庫
    for (const wid of ['clear_song', 'dawn_tuning_staff', 'zanbato', 'ogre_smash', 'silver_flash_rapier', 'fang_war_hammer', 'beast_king_axe']) {
      expect(data.weapons.has(wid), wid).toBe(true);
    }
    const hammer = data.weapons.get('fang_war_hammer')!;
    expect(hammer.type).toBe('hammer');
    expect(hammer.effectiveAgainst).toContain('armored');
    expect(triangleBonus('hammer', 'sword')).toEqual({ hit: 0, dmg: 0 });
    expect(triangleBonus('hammer', 'lance')).toEqual({ hit: 0, dmg: 0 });
    expect(triangleBonus('hammer', 'axe')).toEqual({ hit: 0, dmg: 0 });

    const st = createGame(data, 22);
    const atk = { ...st.units.find((u) => u.charId === 'kai')!, charId: 'onizuka' };
    const armoredTarget = st.units.find((u) => u.charId === 'boss_garem')!;
    expect(isEffectiveAgainst(data, hammer, armoredTarget)).toBe(true);
    atk.weaponTypes = ['hammer'];
    atk.wlv = 10;
    const hammerInst = { itemId: 'fang_war_hammer', uses: 40 };
    atk.weapons = [hammerInst];
    atk.items = [];
    atk.inventory = [hammerInst];
    atk.equippedWeaponIndex = 0;
    atk.x = armoredTarget.x; atk.y = armoredTarget.y + 1;
    const fc = forecast(data, data.chapter, atk, armoredTarget);
    expect(fc.attacker.mods?.effective).toBe(true);

    // zanbato 對騎兵特效，但不對無 mounted trait 的 supply_cart 觸發特效
    const zanbato = data.weapons.get('zanbato')!;
    const barton = st.units.find((u) => u.charId === 'barton')!;
    const cart: Unit = { ...barton, classId: 'supply_cart', traits: [] };
    expect(isEffectiveAgainst(data, zanbato, barton)).toBe(true);
    expect(isEffectiveAgainst(data, zanbato, cart)).toBe(false);

    // hammer SVG、砸擊演出接線
    expect(WEAPON_TYPE_NAMES.hammer).toBe('槌');
    expect(weaponTypeSvg('hammer')).toContain('<svg');
    expect(read('src/render/battleScene.ts')).toContain('hammerSmashFx(');

    // Ch.05 商店核對：naginata 前 3 位、含 zanbato/clear_song/elixir、嚴禁 hammer 與 whip
    const shop5 = data.shops.get('chapter05')!;
    expect(shop5).toBeDefined();
    expect(shop5.armory.indexOf('naginata')).toBeLessThan(3);
    expect(shop5.armory).toContain('zanbato');
    expect(shop5.armory).toContain('clear_song');
    expect(shop5.itemShop).toContain('elixir');
    expect(shop5.stockLimits?.zanbato).toBe(1);
    expect(shop5.stockLimits?.clear_song).toBe(1);
    for (const id of [...shop5.armory, ...shop5.itemShop]) {
      const t = data.weapons.get(id)?.type;
      expect(t, id).not.toBe('hammer');
      expect(t, id).not.toBe('whip');
    }
  });
});
