import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData, setChapter } from '../src/data/loader';
import {
  createGame,
  canSing,
  songTargetsInRange,
  performSong,
  startPlayerTurn,
  isSingerUnit,
  restoreSuspend,
  SONG_EXP_GAIN,
} from '../src/core/state';
import { snapshotUnits } from '../src/core/save';
import { legalWeaponOptions } from '../src/core/grid';
import { WEAPON_TYPE_NAMES, weaponTypeSvg } from '../src/core/detail';
import { playCueSfx } from '../src/audio/sfx';
import type { Unit, WeaponDef } from '../src/core/types';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

function makeMockSinger(base: Unit, uid = 'kotone', x = 3, y = 9): Unit {
  const songInst = { itemId: 'clear_song_test', uses: 30 };
  return {
    ...base,
    uid,
    charId: uid,
    name: '琴音',
    classId: 'singer',
    faction: 'player',
    level: 12,
    exp: 0,
    x,
    y,
    acted: false,
    alive: true,
    weaponTypes: ['song', 'staff'],
    skillIds: ['kotone_dawn_song'],
    weapons: [songInst],
    items: [],
    inventory: [songInst],
    equippedWeaponIndex: 0,
  };
}

describe('stage137 (W3-02): 歌姬 song 再行動指令（限 1 次／禁套娃／固定 15 EXP／聲波環與 SFX 降級）', () => {
  it('相鄰已行動友軍才顯示「歌唱」目標；未行動友軍與超距友軍不列入', () => {
    const data = loadGameData('chapter01');
    setChapter(data, 'chapter01');
    const songWeapon: WeaponDef = {
      id: 'clear_song_test', name: '清澄之歌', type: 'song',
      might: 0, hit: 100, crit: 0, weight: 1, range: [1, 1], uses: 30, reqWlv: 1, magic: false,
    };
    data.weapons.set(songWeapon.id, songWeapon);

    const st = createGame(data, 11);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const mio = st.units.find((u) => u.charId === 'mio')!;
    const kotone = makeMockSinger(kai, 'kotone', 3, 9);
    kai.x = 2; kai.y = 9; kai.acted = false; // 未行動
    mio.x = 4; mio.y = 9; mio.acted = true;  // 相鄰且已行動
    st.units.push(kotone);

    expect(isSingerUnit(data, kotone)).toBe(true);
    // song 武器不可當攻擊武器
    expect(legalWeaponOptions(data, kotone, 'attack')).toHaveLength(0);
    expect(legalWeaponOptions(data, kotone, 'song')).toHaveLength(1);

    // 只有已行動且相鄰的 mio 可成為目標
    const chk = canSing(st, kotone);
    expect(chk.ok).toBe(true);
    expect(songTargetsInRange(st, kotone).map((u) => u.uid)).toEqual([mio.uid]);

    // 執行歌唱：恢復行動權＋固定 15 EXP＋消耗 1 耐久
    const res = performSong(st, kotone, mio);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.expGained).toBe(SONG_EXP_GAIN);
      expect(res.expGained).toBe(15);
    }
    expect(mio.acted).toBe(false);
    expect(kotone.exp).toBe(15);
    expect(kotone.weapons[0].uses).toBe(29);
  });

  it('每回合每人限 1 次（跨回合重置），且禁止歌姬互相套娃', () => {
    const data = loadGameData('chapter01');
    setChapter(data, 'chapter01');
    const songWeapon: WeaponDef = {
      id: 'clear_song_test', name: '清澄之歌', type: 'song',
      might: 0, hit: 100, crit: 0, weight: 1, range: [1, 1], uses: 30, reqWlv: 1, magic: false,
    };
    data.weapons.set(songWeapon.id, songWeapon);

    const st = createGame(data, 12);
    const kai = st.units.find((u) => u.charId === 'kai')!;
    const kotone1 = makeMockSinger(kai, 'kotone', 3, 9);
    const kotone2 = makeMockSinger(kai, 'kotone_2', 3, 10);
    kai.x = 2; kai.y = 9; kai.acted = true;
    kotone2.acted = true; // 另一名已行動歌姬在相鄰格
    st.units.push(kotone1, kotone2);

    // 禁套娃：kotone2 雖相鄰且 acted=true，絕不得成為再動目標
    expect(songTargetsInRange(st, kotone1).map((u) => u.uid)).toEqual([kai.uid]);
    expect(performSong(st, kotone1, kotone2).ok).toBe(false);

    // 第一次對 kai 歌唱成功
    expect(performSong(st, kotone1, kai).ok).toBe(true);
    expect(kai.acted).toBe(false);

    // kai 同一回合再次行動後，不可於本回合第二次被歌唱
    kai.acted = true;
    expect(songTargetsInRange(st, kotone1)).toEqual([]);
    const secondTry = performSong(st, kotone1, kai);
    expect(secondTry.ok).toBe(false);

    // 中斷存檔亦保留 refreshedThisTurn 防呆
    const restored = restoreSuspend(data, {
      version: 1, savedAt: new Date().toISOString(),
      campaign: { chapterId: 'chapter01', gold: 3000, party: [], convoy: [], recruited: [] },
      chapterId: 'chapter01', turn: 1, phase: 'player',
      units: snapshotUnits(st.units.filter((u) => data.characters.has(u.charId))),
      eventsDone: [], refreshedThisTurn: [...st.refreshedThisTurn],
      bossDialogueDone: false, goldEarned: 0,
    });
    expect(restored.refreshedThisTurn.has(kai.uid)).toBe(true);

    // 進入下一回合後解除限制，可再次被歌唱
    st.turn++;
    startPlayerTurn(st);
    kai.acted = true;
    expect(songTargetsInRange(st, kotone1).map((u) => u.uid)).toEqual([kai.uid]);
  });

  it('UI 圖示、技能資料、聲波環地圖演出與既有 SFX 自動降級皆已接線', () => {
    const data = loadGameData('chapter01');
    const skill = data.skills.get('kotone_dawn_song');
    expect(skill).toBeDefined();
    expect(skill!.type).toBe('re_act');

    expect(WEAPON_TYPE_NAMES.song).toBe('歌');
    expect(weaponTypeSvg('song')).toContain('<svg');
    expect(playCueSfx('song')).toBe(true);
    expect(playCueSfx('se_song')).toBe(true);

    const ms = read('src/render/mapScene.ts');
    expect(ms).toContain('async playMapSong(');
    expect(ms).toContain('♪ 再行動！');

    const mainSrc = read('src/main.ts');
    expect(mainSrc).toContain("canSing(state, u).ok");
    expect(mainSrc).toContain("'歌唱'");
    expect(mainSrc).toContain('async function doSong(');
  });
});
