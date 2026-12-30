import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { loadGameData } from '../src/data/loader';
import { createGame, attackGate, unlockGate } from '../src/core/state';
import { newCampaign, setStoryFlag } from '../src/core/campaign';
import {
  createRewindHistory,
  pushRewindSnapshot,
  applyRewind,
  unitOverheadBadges,
  chapterObjectiveStatus,
} from '../src/core/battleUx';
import {
  CHAPTER_RECOMMENDED_LEVEL,
  SKIRMISH_PRESETS,
  skirmishStatusFor,
  buildSkirmishChapter,
} from '../src/core/skirmish';
import { calculateChapterBexp } from '../src/core/bexp';
import { terrainAt } from '../src/core/grid';

describe('Stage 153: Ch.06 完售收尾（回溯還原鐵柵與潛行、奧蕾莉亞 💬 浮標、Ch.06 邊境演習、門面與 manifest 同步）', () => {
  it('1. Ch.06 時光回溯可完整還原鐵柵門狀態、地形字元、潛行警戒、俘虜 AI 與增援紀錄', () => {
    const data = loadGameData('chapter06');
    const st = createGame(data, 106);
    const camp = newCampaign(data);
    const hist = createRewindHistory();

    const gate = st.gates?.gate_west_south;
    expect(gate).toBeDefined();
    expect(gate!.open).toBe(false);
    const origHp = gate!.hp;
    const origChar = st.data.chapter.map.terrain[11][4];
    expect(origChar).toBe('D');
    expect(terrainAt(data, st.data.chapter, 4, 11).id).toBe('iron_gate');
    expect(st.stealthAlerted).toBe(false);

    const captiveBefore = st.units.find((u) => u.faction === 'ally_npc' && u.charId === 'captive' && u.captiveGroup === 'cap_west');
    expect(captiveBefore).toBeDefined();
    const origCaptiveAi = captiveBefore!.ai;

    // 將我方主角移至 gate_west_south 南側相鄰格 (4,12) 並建立快照
    const kai = st.units.find((u) => u.charId === 'kai' && u.faction === 'player')!;
    kai.x = 4;
    kai.y = 12;
    pushRewindSnapshot(hist, st, camp, '破門前');

    // 連續攻擊鐵柵門至破壞（或使用開鎖測試開門釋放）
    let destroyed = false;
    for (let i = 0; i < 6 && !destroyed; i++) {
      const atk = attackGate(st, kai, 'gate_west_south');
      expect(atk.ok).toBe(true);
      if (atk.ok && atk.destroyed) destroyed = true;
    }
    if (!destroyed) {
      // 保底：若武器攻擊力偏低未擊破，塞入牢門鑰匙驗證開鎖同樣會改寫地形並觸發警戒
      kai.items.push({ itemId: 'door_key', uses: 1 });
      const ul = unlockGate(st, kai, 'gate_west_south');
      expect(ul.ok).toBe(true);
    }

    st.reinforcementsDone.add(99);
    st.refreshedThisTurn.add(kai.uid);
    st.rivalTalkUnlocked.add('chapter06:aurelia');

    expect(st.gates!.gate_west_south.open).toBe(true);
    expect(st.data.chapter.map.terrain[11][4]).toBe('.');
    expect(st.stealthAlerted).toBe(true);
    expect(st.units.find((u) => u.uid === captiveBefore!.uid)?.ai).toBe('escape');

    const rw = applyRewind(hist, st, camp);
    expect(rw.ok).toBe(true);
    expect(st.gates!.gate_west_south.open).toBe(false);
    expect(st.gates!.gate_west_south.hp).toBe(origHp);
    expect(st.data.chapter.map.terrain[11][4]).toBe('D');
    expect(terrainAt(data, st.data.chapter, 4, 11).id).toBe('iron_gate');
    expect(st.stealthAlerted).toBe(false);
    expect(st.alertTurn).toBeUndefined();
    expect(st.units.find((u) => u.uid === captiveBefore!.uid)?.ai).toBe(origCaptiveAi);
    expect(st.reinforcementsDone.has(99)).toBe(false);
    expect(st.refreshedThisTurn.has(kai.uid)).toBe(false);
    expect(st.rivalTalkUnlocked.has('chapter06:aurelia')).toBe(false);
  });

  it('2. Ch.06 奧蕾莉亞 💬 頭頂浮標與目標欄提示對齊 FLAG_RIVAL4_CH06_MIO_CLASH', () => {
    const data = loadGameData('chapter06');
    const st = createGame(data, 206);
    const camp = newCampaign(data);
    const aurelia = st.units.find((u) => u.charId === 'aurelia' && u.alive)!;
    expect(aurelia).toBeDefined();

    // 尚未達成宿敵旗標時顯示浮標與目標提示
    expect(unitOverheadBadges(st, camp, aurelia).talk).toBe(true);
    const objBefore = chapterObjectiveStatus(st, camp);
    expect(objBefore.talks.some((t) => t.includes('奧蕾莉亞'))).toBe(true);
    expect(objBefore.defeat).toContain('Turn 18');

    // 達成旗標後兩者皆消失
    setStoryFlag(camp, 'FLAG_RIVAL4_CH06_MIO_CLASH', true);
    expect(unitOverheadBadges(st, camp, aurelia).talk).toBe(false);
    const objAfter = chapterObjectiveStatus(st, camp);
    expect(objAfter.talks.some((t) => t.includes('奧蕾莉亞'))).toBe(false);
  });

  it('3. Ch.06 邊境演習預設合法、敵軍不重疊且 BFS 全可達（BEXP 為 0）', () => {
    const data = loadGameData('chapter06');
    const camp = newCampaign(data);
    expect(CHAPTER_RECOMMENDED_LEVEL.chapter06).toBe(13);
    expect(SKIRMISH_PRESETS.chapter06).toBeDefined();
    expect(SKIRMISH_PRESETS.chapter06.enemies.length).toBe(8);

    const status = skirmishStatusFor(camp, 'chapter06');
    expect(status.available).toBe(true);
    expect(status.maxRuns).toBe(2);
    expect(status.remaining).toBe(2);
    expect(status.recommendedLevel).toBe(13);

    const skCh = buildSkirmishChapter(data, 'chapter06')!;
    expect(skCh).not.toBeNull();
    expect(skCh.isSkirmish).toBe(true);
    expect(skCh.skirmishBaseChapterId).toBe('chapter06');

    const slots = new Set((skCh.deploySlots ?? []).map((s) => `${s.x},${s.y}`));
    const w = skCh.map.width;
    const h = skCh.map.height;
    const start = skCh.deploySlots![0];
    const visited = new Set<string>([`${start.x},${start.y}`]);
    const queue: Array<[number, number]> = [[start.x, start.y]];
    while (queue.length > 0) {
      const [cx, cy] = queue.shift()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx;
        const ny = cy + dy;
        const k = `${nx},${ny}`;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || visited.has(k)) continue;
        const tid = terrainAt(data, skCh, nx, ny).id;
        if (tid === 'wall' || tid === 'iron_gate') continue;
        visited.add(k);
        queue.push([nx, ny]);
      }
    }

    for (const e of skCh.enemies) {
      const k = `${e.x},${e.y}`;
      expect(slots.has(k), `enemy overlaps deploySlot at ${k}`).toBe(false);
      const tid = terrainAt(data, skCh, e.x, e.y).id;
      expect(tid, `enemy on blocked tile at ${k}`).not.toBe('wall');
      expect(tid, `enemy on iron_gate at ${k}`).not.toBe('iron_gate');
      expect(visited.has(k), `enemy unreachable via BFS at ${k}`).toBe(true);
    }

    const prevCh = data.chapter;
    data.chapter = skCh;
    const skState = createGame(data, 306);
    expect(calculateChapterBexp(skState).total).toBe(0);
    data.chapter = prevCh;
  });

  it('4. 根目錄 README.md 與 public/manifest.json 門面設定同步 Ch.01–Ch.06 與 Cloudflare Pages', () => {
    const manifest = JSON.parse(readFileSync('public/manifest.json', 'utf8'));
    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons.some((ic: { src?: string }) => ic.src === './favicon.svg')).toBe(true);

    const readme = readFileSync('README.md', 'utf8');
    expect(readme).toContain('Ch.01–Ch.06');
    expect(readme).toContain('https://srpg-sword.pages.dev/');
    expect(readme).not.toContain('W3B-02`～`W3B-04` 進行中');
  });
});
