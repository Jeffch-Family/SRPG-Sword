import { Application, Assets, Sprite } from 'pixi.js';
import { loadGameData } from './data/loader';
import { createGame, checkVictory, applyReinforcements, startPlayerTurn, pathCost, type GameState } from './core/state';
import { movementRange, threatRange, targetsInRange, equippedWeapon, terrainAt, manhattan } from './core/grid';
import { forecast, resolveCombat, healAmount } from './core/combat';
import { gainExp, forceLevelUp, type LevelUpResult } from './core/growth';
import { decideAi } from './core/ai';
import type { Pos, Unit } from './core/types';
import { MapScene, TILE, MAP_X, MAP_Y, W, H, wait } from './render/mapScene';
import { BattleScene } from './render/battleScene';
import { sfx, unlockAudio, playBgm } from './audio/sfx';
import opening from '../data/dialogues/chapter01.json';
import { IMAGES } from './assets/images';
import reinforceDlg from '../data/dialogues/ch01_reinforce.json';

const $ = (id: string) => document.getElementById(id)!;
const data = loadGameData();
let state: GameState;
let app: Application;
let mapScene: MapScene;
let battleScene: BattleScene;
let titleBg: Sprite;

type Mode = 'title' | 'dialogue' | 'idle' | 'move' | 'command' | 'target' | 'forecast' | 'battle' | 'enemy' | 'removing' | 'over';
let mode: Mode = 'title';
let selected: Unit | null = null;
let origin: Pos | null = null;
let remainingMov = 0;
let moveTiles = new Map<string, { x: number; y: number; cost: number; path: Pos[] }>();
let pendingTarget: Unit | null = null;
let pendingAction: 'attack' | 'heal' = 'attack';
let cursor: Pos = { x: 2, y: 9 };
let dialogueQueue: { speaker: string | null; text: string }[] = [];
let dialogueDone: (() => void) | null = null;

const unitAt = (x: number, y: number) => state.units.find((u) => u.alive && u.x === x && u.y === y);
const portraitUrl = (u: Unit) => IMAGES[u.charId];
const statNames: Record<string, string> = { hp: 'HP', str: '力量', mag: '魔力', skl: '技巧', spd: '速度', lck: '幸運', def: '防禦', res: '魔防' };

function toast(msg: string, ms = 2200) {
  const t = $('toast'); t.textContent = msg; t.style.display = 'block';
  setTimeout(() => { t.style.display = 'none'; }, ms);
}

function refreshHud() {
  // 左側我方列表
  $('party-list').innerHTML = state.units.filter((u) => u.faction === 'player').map((u) => `
    <div class="party-row ${u.acted ? 'acted' : ''} ${!u.alive ? 'dead' : ''}">
      <img src="${portraitUrl(u)}" alt="">
      <div class="pname">${u.name}</div>
      <div class="php">Lv.${u.level}　HP ${Math.max(0, u.hp)}/${u.maxHp}</div>
      <div class="hpbar"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i></div>
    </div>`).join('');
  $('turn-banner').textContent = mode === 'enemy' ? '敵方階段' : `第 ${state.turn} 回合`;
  ($('end-turn') as HTMLElement).style.display = (mode === 'idle' || mode === 'move') ? 'block' : 'none';
  mapScene.syncUnits(state.units, selected?.uid);
}

function showUnitCard(u: Unit | null) {
  const card = $('unit-card');
  if (!u) { card.style.display = 'none'; $('weapon-bar').style.display = 'none'; return; }
  const w = equippedWeapon(data, u);
  const cls = data.classes.get(u.classId);
  const terr = terrainAt(data, data.chapter, u.x, u.y);
  card.innerHTML = `
    <div class="uc-head"><img src="${portraitUrl(u)}" alt="">
      <div><div class="uc-name">${u.name}</div>
      <div class="uc-sub">${u.title ?? ''}・${cls?.name ?? ''}　Lv.${u.level}</div>
      <div class="uc-sub">HP ${Math.max(0, u.hp)}/${u.maxHp}　EXP ${u.exp}</div></div></div>
    <div class="uc-hpbar"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i></div>
    <table>
      <tr><td>力量</td><td class="v">${u.stats.str}</td><td>魔力</td><td class="v">${u.stats.mag}</td></tr>
      <tr><td>技巧</td><td class="v">${u.stats.skl}</td><td>速度</td><td class="v">${u.stats.spd}</td></tr>
      <tr><td>幸運</td><td class="v">${u.stats.lck}</td><td>移動</td><td class="v">${u.mov}</td></tr>
      <tr><td>防禦</td><td class="v">${u.stats.def}</td><td>魔防</td><td class="v">${u.stats.res}</td></tr>
    </table>
    <div class="uc-sub" style="margin-top:4px">${terr.name}：迴避+${terr.avoidBonus} 防禦+${terr.defBonus}</div>`;
  card.style.display = 'block';
  const wb = $('weapon-bar');
  if (w) { wb.textContent = `⚔ ${w.name}　${u.weaponUses[w.id] ?? w.uses}/${w.uses}`; wb.style.display = 'block'; }
  else wb.style.display = 'none';
  $('terrain-info').textContent = `${terr.name}　物防+${terr.defBonus}　迴避+${terr.avoidBonus}${terr.healPercent ? `　回復${terr.healPercent}%` : ''}`;
}

function showCommands(u: Unit) {
  const box = $('commands');
  const w = equippedWeapon(data, u);
  const isStaff = w?.type === 'staff';
  const targets = targetsInRange(data, state.units, u);
  const hasItem = u.inventory.some((id) => data.weapons.get(id)?.type === 'item' && (u.weaponUses[id] ?? 0) > 0);
  box.innerHTML = '';
  const mk = (ico: string, label: string, fn: () => void, disabled = false) => {
    const b = document.createElement('button');
    b.className = 'cmd-btn'; b.disabled = disabled;
    b.innerHTML = `<span class="ico">${ico}</span>${label}`;
    b.onclick = () => { unlockAudio(); fn(); };
    box.appendChild(b);
  };
  if (isStaff) mk('✚', '治療', () => startTarget('heal'), targets.length === 0);
  else mk('⚔', '攻擊', () => startTarget('attack'), targets.length === 0);
  if (hasItem) mk('🧪', '傷藥', useItem, u.hp >= u.maxHp);
  mk('⌛', '待機', () => finishUnit());
  mk('✕', '取消', cancelToMove);
  box.style.display = 'flex';
  mode = 'command';
  refreshHud();
}
function hideCommands() { $('commands').style.display = 'none'; }

function selectUnit(u: Unit) {
  selected = u;
  origin = { x: u.x, y: u.y };
  remainingMov = u.mov;
  showUnitCard(u);
  sfx.confirm();
  enterMoveSelect();
}

function enterMoveSelect() {
  if (!selected) return;
  mode = 'move';
  moveTiles = movementRange(data, data.chapter, state.units, selected, remainingMov);
  const moveSet = new Set(moveTiles.keys());
  const atkSet = new Set<string>();
  const w = equippedWeapon(data, selected);
  if (w && w.type !== 'staff') {
    for (const t of moveTiles.values()) {
      for (let dx = -w.range[1]; dx <= w.range[1]; dx++) for (let dy = -w.range[1]; dy <= w.range[1]; dy++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d >= w.range[0] && d <= w.range[1]) atkSet.add(`${t.x + dx},${t.y + dy}`);
      }
    }
    for (const k of moveSet) atkSet.delete(k);
  }
  mapScene.setHighlights(moveSet, atkSet);
  refreshHud();
}

function cancelToMove() {
  if (!selected || !origin) return;
  selected.x = origin.x; selected.y = origin.y;
  remainingMov = selected.mov;
  hideCommands();
  sfx.cancel();
  enterMoveSelect();
  mapScene.syncUnits(state.units, selected.uid);
}

function deselect() {
  selected = null; origin = null; pendingTarget = null;
  mapScene.clearHighlights();
  hideCommands();
  showUnitCard(null);
  mode = 'idle';
  refreshHud();
}

async function moveSelectedTo(tile: { x: number; y: number; cost: number; path: Pos[] }) {
  if (!selected) return;
  mode = 'battle'; // 鎖輸入（借用）
  mapScene.clearHighlights();
  sfx.move();
  const cost = pathCost(data, data.chapter, selected, tile.path);
  await mapScene.animateMove(selected, tile.path);
  selected.x = tile.x; selected.y = tile.y;
  remainingMov = Math.max(0, remainingMov - cost);
  mapScene.syncUnits(state.units, selected.uid);
  showUnitCard(selected);
  showCommands(selected);
}

function startTarget(action: 'attack' | 'heal') {
  if (!selected) return;
  pendingAction = action;
  mode = 'target';
  hideCommands();
  const targets = targetsInRange(data, state.units, selected);
  mapScene.setHighlights(new Set(), new Set(targets.map((t) => `${t.x},${t.y}`)));
  toast(action === 'heal' ? '選擇治療對象' : '選擇攻擊目標', 1500);
  refreshHud();
}

function showForecast(target: Unit) {
  if (!selected) return;
  pendingTarget = target;
  mode = 'forecast';
  mapScene.clearHighlights();
  const fc = forecast(data, data.chapter, selected, target);
  const w = equippedWeapon(data, selected);
  const panel = (u: Unit, side: typeof fc.attacker | null, cls: string) => `
    <div class="fc-panel ${cls}">
      <img src="${portraitUrl(u)}" alt="">
      <div class="fc-band">Lv.${u.level}　${u.name}</div>
      <div class="fc-stats">
        <div class="fc-hp">${u.hp} <small>▶</small> ${side ? side.hpAfter : u.hp}</div>
        <div class="fc-dmg">${side ? `${side.damage}${side.strikes > 1 ? ` ×${side.strikes}` : ''}` : '—'}</div>
        <div class="fc-hit">HIT ${side ? side.hit + '%' : '—'}　CRT ${side ? side.crit + '%' : '—'}</div>
      </div>
    </div>`;
  const el = $('forecast');
  el.innerHTML = `${panel(selected, fc.attacker, 'left')}${panel(target, fc.defender, 'right')}
    <div id="fc-actions">
      <button class="dia-btn" id="fc-go">⚔ ${w?.name ?? '攻擊'}　決定</button>
      <button class="dia-btn cancel" id="fc-back">返回</button>
    </div>`;
  el.style.display = 'block';
  $('fc-go').onclick = () => { el.style.display = 'none'; void doBattle(selected!, target); };
  $('fc-back').onclick = () => { el.style.display = 'none'; sfx.cancel(); showCommands(selected!); };
  sfx.cursor();
}

function battleHud(attacker: Unit, defender: Unit, fcHit: [number, number], fcCrit: [number, number]) {
  const el = $('battle-hud');
  const side = (u: Unit, cls: string, hit: number, crit: number) => `
    <div class="bh-side ${cls}">
      <div class="bh-dia"><img src="${portraitUrl(u)}" alt=""></div>
      <div>
        <div class="bh-name">${u.name}${u.title ? `・${u.title}` : ''}</div>
        <div class="bh-hpnum">HP <span data-hp="${u.uid}">${Math.max(0, u.hp)}</span></div>
        <div class="bh-bar"><i data-bar="${u.uid}" style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i></div>
        <div class="bh-meta">SKILL ${u.skillIds.map(() => '◆').join(' ') || '—'}　HIT ${hit}%　CRT ${crit}%</div>
      </div>
    </div>`;
  el.innerHTML = side(attacker, 'left', fcHit[0], fcCrit[0]) + side(defender, 'right', fcHit[1], fcCrit[1]);
  el.style.display = 'block';
}
function updateBattleHud(units: Unit[]) {
  for (const u of units) {
    const num = document.querySelector(`[data-hp="${u.uid}"]`);
    const bar = document.querySelector(`[data-bar="${u.uid}"]`) as HTMLElement | null;
    // hp 已在 core 結算，這裡用事件的 hpAfter 逐擊更新，見 doBattle
    if (num && bar) { /* placeholder, updated per strike */ }
  }
}

async function showCutIn(unit: Unit, skillName: string) {
  const el = $('cutin');
  el.innerHTML = `<div class="ci-bg"></div><img src="${portraitUrl(unit)}" alt="">
    <div class="ci-user">${unit.name}</div><div class="ci-name">◆ ${skillName}</div>`;
  el.style.display = 'block';
  sfx.cutin();
  await wait(1150);
  el.style.display = 'none';
}

async function showLevelUps(unit: Unit, results: LevelUpResult[]) {
  for (const r of results) {
    const gains = Object.entries(r.gains).filter(([, v]) => (v ?? 0) > 0)
      .map(([k, v]) => `${statNames[k]} <b>+${v}</b>`).join('　') || '能力沒有提升…';
    const el = $('levelup');
    el.innerHTML = `<h2>LEVEL UP!</h2>
      <div class="gain">${unit.name}　Lv.${r.level - 1} ▶ <b>Lv.${r.level}</b></div>
      <div class="gain" style="margin-top:10px">${gains}</div>
      <div style="margin-top:16px;color:#8df3ff">點擊繼續</div>`;
    el.style.display = 'block';
    sfx.levelup();
    await new Promise<void>((resolve) => { el.onclick = () => resolve(); setTimeout(resolve, 4200); });
    el.style.display = 'none';
  }
}

async function doBattle(attacker: Unit, defender: Unit) {
  mode = 'battle';
  hideCommands();
  mapScene.clearHighlights();
  const fc = forecast(data, data.chapter, attacker, defender);
  const terr = terrainAt(data, data.chapter, defender.x, defender.y);
  const hpBefore = new Map(state.units.map((u) => [u.uid, u.hp]));
  const forceSkill = ($('dbg-skill') as HTMLInputElement).checked;
  const result = resolveCombat(data, data.chapter, attacker, defender, state.rng, { forceSkill });
  // 演出時先把 HP 還原顯示，逐擊扣
  const displayHp = new Map(hpBefore);
  playBgm('battle');
  mapScene.root.visible = false;
  await battleScene.show(attacker, defender, terr.id);
  battleHud(attacker, defender, [fc.attacker.hit, fc.defender?.hit ?? 0], [fc.attacker.crit, fc.defender?.crit ?? 0]);
  const setHudHp = (uid: string, hp: number) => {
    const u = state.units.find((x) => x.uid === uid)!;
    const num = document.querySelector(`[data-hp="${uid}"]`);
    const bar = document.querySelector(`[data-bar="${uid}"]`) as HTMLElement | null;
    if (num) num.textContent = String(Math.max(0, hp));
    if (bar) bar.style.width = `${Math.max(0, hp / u.maxHp * 100)}%`;
  };
  setHudHp(attacker.uid, hpBefore.get(attacker.uid)!);
  setHudHp(defender.uid, hpBefore.get(defender.uid)!);
  const byUid = new Map(state.units.map((u) => [u.uid, u]));
  for (const ev of result.events) {
    if (ev.skillName && ev.cutIn) await showCutIn(byUid.get(ev.actorUid)!, ev.skillName);
    if (ev.guardSkillName) toast(`${byUid.get(ev.targetUid)!.name}「${ev.guardSkillName}」發動！`, 1200);
    displayHp.set(ev.targetUid, ev.targetHpAfter);
    if (ev.healed) displayHp.set(ev.actorUid, ev.actorHpAfter);
    await battleScene.playStrike(ev, byUid, () => {
      setHudHp(ev.targetUid, ev.targetHpAfter);
      if (ev.healed) setHudHp(ev.actorUid, ev.actorHpAfter);
    });
  }
  await wait(350);
  $('battle-hud').style.display = 'none';
  battleScene.hide();
  mapScene.root.visible = true;
  playBgm('map');

  // 經驗與升級（我方攻擊或反擊擊殺都給攻擊方；防守方是我方時給防守方一半）
  let levelUps: LevelUpResult[] = [];
  if (attacker.faction === 'player' && attacker.alive) levelUps = gainExp(attacker, result.expGained, state.rng);
  else if (defender.faction === 'player' && defender.alive && result.attackerDied) levelUps = gainExp(defender, 30, state.rng);
  refreshHud();
  if (levelUps.length) await showLevelUps(attacker.faction === 'player' ? attacker : defender, levelUps);

  if (await checkEnd()) return;
  if (attacker.faction === 'player') {
    selected = attacker;
    await afterAction(attacker);
  }
}

async function doHeal(healer: Unit, target: Unit) {
  mode = 'battle';
  hideCommands();
  mapScene.clearHighlights();
  const amount = Math.min(healAmount(data, healer), target.maxHp - target.hp);
  target.hp += amount;
  const w = equippedWeapon(data, healer);
  if (w) healer.weaponUses[w.id] = Math.max(0, (healer.weaponUses[w.id] ?? w.uses) - 1);
  sfx.heal();
  toast(`${healer.name} 治療 ${target.name}，回復 ${amount} HP`);
  const ups = gainExp(healer, 15, state.rng);
  refreshHud();
  await wait(700);
  if (ups.length) await showLevelUps(healer, ups);
  selected = healer;
  await afterAction(healer);
}

function useItem() {
  if (!selected) return;
  const itemId = selected.inventory.find((id) => data.weapons.get(id)?.type === 'item' && (selected!.weaponUses[id] ?? 0) > 0);
  if (!itemId) return;
  const item = data.weapons.get(itemId)!;
  selected.weaponUses[itemId]--;
  const amount = Math.min(item.healAmount ?? 10, selected.maxHp - selected.hp);
  selected.hp += amount;
  sfx.heal();
  toast(`${selected.name} 使用${item.name}，回復 ${amount} HP`);
  hideCommands();
  refreshHud();
  void afterAction(selected);
}

// 行動後：騎士再移動判定
async function afterAction(unit: Unit) {
  if (await checkEnd()) return;
  if (unit.alive && unit.classId === 'cavalier' && remainingMov > 0) {
    selected = unit;
    mode = 'removing';
    toast(`再移動：${unit.name} 還可移動 ${remainingMov} 格（點自己或待機結束）`, 2600);
    moveTiles = movementRange(data, data.chapter, state.units, unit, remainingMov);
    mapScene.setHighlights(new Set(moveTiles.keys()), new Set());
    const box = $('commands');
    box.innerHTML = '';
    const b = document.createElement('button');
    b.className = 'cmd-btn';
    b.innerHTML = '<span class="ico">⌛</span>待機';
    b.onclick = () => finishUnit();
    box.appendChild(b);
    box.style.display = 'flex';
    refreshHud();
    return;
  }
  finishUnit(unit);
}

function finishUnit(unit?: Unit) {
  const u = unit ?? selected;
  if (u) u.acted = true;
  hideCommands();
  deselect();
  sfx.confirm();
  if (state.units.filter((x) => x.faction === 'player' && x.alive).every((x) => x.acted)) {
    void enemyPhase();
  }
}

async function checkEnd(): Promise<boolean> {
  const r = checkVictory(state);
  if (!r) return false;
  mode = 'over';
  playBgm('off');
  const el = $('result');
  el.innerHTML = r === 'victory'
    ? `<h2>勝利！</h2><div class="gain">守將葛雷姆被擊敗，要塞奪回了。<br>第 ${state.turn} 回合通關（佔位結算）</div>
       <div style="margin-top:20px"><button class="dia-btn" onclick="location.reload()">再玩一次</button></div>`
    : `<h2>敗北…</h2><div class="gain">主角倒下了。調整走位再試一次吧。</div>
       <div style="margin-top:20px"><button class="dia-btn" onclick="location.reload()">重新挑戰</button></div>`;
  el.style.display = 'block';
  if (r === 'victory') sfx.levelup(); else sfx.death();
  return true;
}

async function enemyPhase() {
  mode = 'enemy';
  deselectSilent();
  refreshHud();
  toast('敵方階段', 1200);
  sfx.turn();
  await wait(800);
  for (const enemy of state.units.filter((u) => u.faction === 'enemy' && u.alive)) {
    if ((mode as Mode) === 'over') return;
    const decision = decideAi(data, data.chapter, state.units, enemy);
    if (decision.path.length > 1) {
      sfx.move();
      await mapScene.animateMove(enemy, decision.path);
      enemy.x = decision.moveTo.x; enemy.y = decision.moveTo.y;
      mapScene.syncUnits(state.units);
      await wait(180);
    }
    const target = decision.targetUid ? state.units.find((u) => u.uid === decision.targetUid && u.alive) : undefined;
    if (target) {
      selected = enemy;
      remainingMov = 0;
      await doBattle(enemy, target);
      if ((mode as Mode) === 'over') return;
    }
    enemy.acted = true;
    refreshHud();
  }
  // 新回合
  state.turn++;
  startPlayerTurn(state);
  const reinf = applyReinforcements(state);
  mode = 'idle';
  refreshHud();
  sfx.turn();
  toast(`第 ${state.turn} 回合・我方階段`, 1400);
  if (reinf.units.length) {
    refreshHud();
    await playDialogue(reinforceDlg.lines as { speaker: string | null; text: string }[]);
  }
  if (await checkEnd()) return;
  mode = 'idle';
  refreshHud();
}
function deselectSilent() {
  selected = null; origin = null;
  mapScene.clearHighlights(); hideCommands(); showUnitCard(null);
}

function playDialogue(lines: { speaker: string | null; text: string }[]): Promise<void> {
  return new Promise((resolve) => {
    mode = 'dialogue';
    dialogueQueue = [...lines];
    dialogueDone = resolve;
    nextDialogueLine();
  });
}
function nextDialogueLine() {
  const el = $('dialogue');
  const line = dialogueQueue.shift();
  if (!line) {
    el.style.display = 'none';
    mode = 'idle';
    const done = dialogueDone; dialogueDone = null;
    refreshHud();
    done?.();
    return;
  }
  const speakerUnit = line.speaker ? state.units.find((u) => u.charId === line.speaker) : null;
  const isEnemySide = speakerUnit?.faction === 'enemy';
  el.innerHTML = `${speakerUnit ? `<img class="${isEnemySide ? 'right' : 'left'}" src="${portraitUrl(speakerUnit)}" alt="">` : ''}
    <div id="dlg-box"><div id="dlg-name">${speakerUnit ? speakerUnit.name : ''}</div>
    <div id="dlg-text">${line.text}</div><div id="dlg-next">點擊繼續 ▼</div></div>`;
  el.style.display = 'block';
  el.onclick = () => { unlockAudio(); sfx.cursor(); nextDialogueLine(); };
}

function onTileClick(x: number, y: number) {
  cursor = { x, y };
  mapScene.setCursor(x, y);
  const clicked = unitAt(x, y);
  if (mode === 'idle') {
    if (clicked?.faction === 'player' && !clicked.acted) selectUnit(clicked);
    else if (clicked) { showUnitCard(clicked); sfx.cursor(); }
    else showUnitCard(null);
    return;
  }
  if (mode === 'move' && selected) {
    if (clicked?.uid === selected.uid) { showCommands(selected); return; }
    const tile = moveTiles.get(`${x},${y}`);
    if (tile && !clicked) { void moveSelectedTo(tile); return; }
    if (clicked?.faction === 'player' && !clicked.acted && clicked.uid !== selected.uid) { selectUnit(clicked); return; }
    if (clicked) showUnitCard(clicked);
    return;
  }
  if (mode === 'removing' && selected) {
    if (clicked?.uid === selected.uid) { finishUnit(); return; }
    const tile = moveTiles.get(`${x},${y}`);
    if (tile && !clicked) {
      const unit = selected;
      mode = 'battle';
      mapScene.clearHighlights(); hideCommands();
      sfx.move();
      void (async () => {
        await mapScene.animateMove(unit, tile.path);
        unit.x = tile.x; unit.y = tile.y;
        finishUnit(unit);
      })();
    }
    return;
  }
  if (mode === 'target' && selected) {
    const targets = targetsInRange(data, state.units, selected);
    const t = targets.find((u) => u.x === x && u.y === y);
    if (t) {
      if (pendingAction === 'heal') void doHeal(selected, t);
      else showForecast(t);
    } else {
      sfx.cancel();
      showCommands(selected);
    }
  }
}

async function init() {
  app = new Application();
  await app.init({ width: W, height: H, background: 0x0a1428, antialias: true, resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true });
  $('pixi').appendChild(app.canvas);
  app.canvas.style.width = '100%'; app.canvas.style.height = '100%';

  titleBg = new Sprite(await Assets.load(IMAGES['bg_plain']));
  titleBg.width = W; titleBg.height = H;
  app.stage.addChild(titleBg);

  state = createGame(data);
  mapScene = new MapScene(data);
  mapScene.root.visible = false;
  battleScene = new BattleScene(data);
  app.stage.addChild(mapScene.root, battleScene.root);
  app.ticker.add((ticker) => {
    const dt = ticker.deltaMS / 1000;
    mapScene.update(dt);
    battleScene.update(dt);
  });

  // 點擊座標轉格
  app.canvas.addEventListener('pointerdown', (e) => {
    unlockAudio();
    if (mode === 'title' || mode === 'dialogue' || mode === 'battle' || mode === 'enemy' || mode === 'forecast' || mode === 'command' || mode === 'over') return;
    const rect = app.canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width * W;
    const py = (e.clientY - rect.top) / rect.height * H;
    const gx = Math.floor((px - MAP_X) / TILE);
    const gy = Math.floor((py - MAP_Y) / TILE);
    if (gx < 0 || gy < 0 || gx >= data.chapter.map.width || gy >= data.chapter.map.height) return;
    onTileClick(gx, gy);
  });

  window.addEventListener('keydown', (e) => {
    if (mode === 'dialogue' && (e.key === 'z' || e.key === 'Enter' || e.key === ' ')) { nextDialogueLine(); return; }
    if (!['idle', 'move', 'target', 'removing'].includes(mode)) return;
    const dirs: Record<string, Pos> = { ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 } };
    if (dirs[e.key]) {
      cursor = {
        x: Math.max(0, Math.min(data.chapter.map.width - 1, cursor.x + dirs[e.key].x)),
        y: Math.max(0, Math.min(data.chapter.map.height - 1, cursor.y + dirs[e.key].y)),
      };
      mapScene.setCursor(cursor.x, cursor.y);
      sfx.cursor();
      e.preventDefault();
    } else if (e.key === 'z' || e.key === 'Enter') onTileClick(cursor.x, cursor.y);
    else if (e.key === 'x' || e.key === 'Escape') {
      if (mode === 'move') deselect();
      else if (mode === 'target' && selected) showCommands(selected);
      else if (mode === 'removing') finishUnit();
    }
  });

  $('end-turn').onclick = () => {
    if (mode !== 'idle' && mode !== 'move') return;
    unlockAudio();
    deselectSilent();
    void enemyPhase();
  };

  // Debug
  $('debug-toggle').onclick = () => {
    const b = $('debug-body');
    b.style.display = b.style.display === 'block' ? 'none' : 'block';
  };
  $('dbg-levelup').onclick = async () => {
    unlockAudio();
    const u = selected ?? state.units.find((x) => x.faction === 'player' && x.alive);
    if (!u) return;
    const r = forceLevelUp(u, state.rng);
    refreshHud(); showUnitCard(u);
    await showLevelUps(u, [r]);
  };
  $('dbg-heal').onclick = () => {
    for (const u of state.units) if (u.faction === 'player' && u.alive) u.hp = u.maxHp;
    sfx.heal(); refreshHud();
    if (selected) showUnitCard(selected);
  };

  $('start-btn').onclick = async () => {
    unlockAudio();
    sfx.confirm();
    $('title-screen').style.display = 'none';
    titleBg.visible = false;
    mapScene.root.visible = true;
    playBgm('map');
    refreshHud();
    mapScene.setCursor(cursor.x, cursor.y);
    await playDialogue(opening.lines as { speaker: string | null; text: string }[]);
    mode = 'idle';
    toast('點選我方角色開始行動', 2400);
    refreshHud();
  };
  refreshHud();
}

void init();
export { manhattan, threatRange };
