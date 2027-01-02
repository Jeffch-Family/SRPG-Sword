import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { GameData, Unit } from '../core/types';
import type { StrikeEvent } from '../core/combat';
import { H, W, loadTexture, makeText, tween, wait } from './mapScene';
import { sfx, duck, restoreBgm, stopMagicCast } from '../audio/sfx';
import { MIO_ANIM, MIO_MAP_SPRITE } from '../assets/mioAnim'; // #26-B 外部URL
import { portraitFor, battleVisualSign, frameVisualSign, NEW_PORTRAITS } from '../assets/portraits';
import { EXTERNAL_MAP_SPRITES as SPRITES, EXTERNAL_ANIM as ANIM, EXTERNAL_HERO_ANIM as HERO_ANIM, resolveSpriteCharId, type AnimFrame } from '../assets/externalAssets'; // #26-B 外部精靈，禁import base64源
import { splitDamage, COMBO_TRACKS, COMBO_SEGMENT_DELAY_MS, COMBO_FX, HEAL_FX, HEAL_POSE_FRAME,
  MAGIC_FX, ARCHER_FX, SWORD_FX, KNIGHT_FX, CHANT_FX, CHANT_STYLE, chantTextFor,
  resolveHealTier, resolveMagicVisual, resolveArcherTier, resolveThrownWeapon, thrownStrikePlan, THROWN_FX, THROWN_LANCE_FX, resolveSkillKind, type SkillKind, type ThrownWeaponKind,
  clampStatusFloatY, STATUS_FLOAT_RISE_PX, MIO_SKILL_FX, mioSkillPlan, heroSkillPlan, isSkyStrikeMagic, STAFF_ELEMENT_FX, mountedRecoveryFrame, mountedRecoveryPlan, mountedDodgeFrame, skillLabelLayout, ultStyleOf, shouldShowChantBanner, GENERIC_CRIT_FX, STRIKE_RHYTHM, BOSS_ULT_FX, CAVALRY_HOME_OFFSET_PX, cavalryChargeLayout, returnStateAfterStrike, type MagicVisual } from './skillFx';
import { deathQuoteFor, ALLY_DEATH_BGM } from '../core/deathQuotes';
import { starFlare, expandRing, doubleSeal, godRay, spiralFeathers, crescentSlash, sonicCone,
  sniperReticle, trailDot, flameTrail, mageChargeFx, elementBurst, runeHalo, softSprite, softDiscTex, beamTex, shardTex } from './classFx';
import { shouldPanPresentation, terrainBgGroup, isRangedPresentation, magicProjectileStyle, PROJECTILE_FX, PAN_BG_WIDTH_RATIO, rangedStrikeKind, CRESCENT_WAVE } from '../core/advanced';
import { detectUltTier, runCycleFrames, ultSequence } from '../assets/spriteManifest';
import { resolveTierAsset, resolveTierSpriteSheet, spriteTierForUnit, type SpriteTier } from '../assets/tierAssets';
import { raceReadyGate, READY_GATE_TIMEOUT_MS } from '../assets/chapterPreloader'; // #26-A4 Ready Gate // #26-A tier/ult/run自動偵測（主線純函數，勿重複實作）
import { BACKGROUNDS, battleBgForTerrainGroup } from '../assets/backgrounds';
import { equippedWeapon, manhattan } from '../core/grid';
import { WarAtmosphere, clampCameraOffset, warFxEnabled, CAMERA_ZOOM, MAGIC_DIM } from './warAtmosphere';
import { warAmbience } from '../audio/warAmbience';
import { battleCanvasHeight, battleHoverOffsetY, battleCameraMode, battleHomeX, rangedHomeX, panHomeX, clampPanCamX, panCamXAt, panCamXForFocus, panFlightMs, panWorldWidth, battleSides, clampCamera, damageFloatY, facingForSide, footOffsetYFor, groundYForSide, topSafeClampGroundY, isPanoramaBg, INFANTRY_SKILL_AURA, isMountedVisual, magicFlashTransition, MODE_B_BG_RATIO, MODE_B_CHARGE_MS, MODE_B_COUNTER_GAP, MODE_B_HITSTOP_MS, modeBChargeEase, modeBChargeCamTo, MODE_B_RUN_FRAME_MS, MODE_B_GALLOP_BOB_PX, MODE_B_GALLOP_PITCH_RAD, MODE_B_BRAKE, QUICK_THRUST, quickThrust, shouldRetreatAfterStrike, STRIKE_LOCK_MS, mountedStrikeFrame, frameVisualScale, rangedArcParams, projectileTrajectory, projectilePoint, type ProjectileKind, standoffPx, battleBgGrade, VIGNETTE_STRENGTH, type BattleCameraMode, type BattleSide } from '../core/viewport';

// 階段1.6：戰鬥場只用小比例多幀 sprite（高約畫面 32%，Boss 36%），
// 大立繪僅用於頭像/對話/Cut-in，禁止靜態立繪平移互撞。
const GROUND = 652; // #26-A2 groundY降40
export const RANGED_KILL_RETURN_MS = 300; // #26-A2 遠程擊殺回鏡結算
export const ENTRANCE_RUN_MIN_PX = 40; // #26-A4 入場位移<=40px不播run（防守騎兵原地跑步根因）
export function shouldPlayEntranceRun(fromX: number, homeX: number): boolean {
  return Math.abs(homeX - fromX) > ENTRANCE_RUN_MIN_PX;
}
const FIGHTER_H = 274; // #13 中近景步兵畫布高（232*1.181）
// #13 騎兵以馬蹄到騎士頭頂378px=1.38x步兵反推畫布高596，含槍尖570px

export type FighterState = 'idle' | 'charge' | 'dash' | 'attack' | 'skill' | 'hurt' | 'dodge' | 'return';
interface Fighter {
  unit: Unit; root: Container; img: Sprite; homeX: number; facing: 1 | -1; state: FighterState; terrainId: string;
  height: number; dead: boolean; groundY: number; mounted: boolean; side: BattleSide; footOffsetY: number; hoverOffsetY: number; frames: Partial<Record<AnimFrame, Texture>>;
  frame: AnimFrame; runClock: number; visualSign: 1 | -1;
  ultSeq: AnimFrame[]; ultActive: boolean; ultStrikeCount: number; // #26-A 必殺幀自動偵測派發
}
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const easeIn = (t: number) => t * t;
const smoothStep = (t: number) => t * t * (3 - 2 * t); // #22-v3 收尾零速度，刪最後一小步跳動

export class BattleScene {
  root = new Container();
  private fighters = new Map<string, Fighter>();
  private fx = new Container();
  private bgLayer = new Container();
  private textures = new Map<string, Texture>();
  private texPromises = new Map<string, Promise<Texture>>(); // #23-B 防並行重複載入/解碼
  private time = 0;
  private busy = false;
  private pendingMiss: Promise<void> | null = null; // #22-v3 MISS閃避tween未完前finishStrike不得搶先歸位
  private shakeX = 0; private shakeY = 0;
  private camZoom = 1;
  private camFocusX = W / 2; private camFocusY = H / 2;
  private atmosphere = new WarAtmosphere(W, H);
  private bossBattle = false;
  private lastWeaponType = '';
  private panMode = false; // #26-A 距離>=2 全景Pan（世界2W，廢dualBg切鏡/隱藏人）
  private lastW = W; // relayout 時 Pan 世界座標等比縮放基準
  private attackerTerrainId = 'plain';
  private defenderTerrainId = 'plain';
  private battleDist = 1;
  private initialAttackerUid = '';
  private initialDefenderUid = '';
  private behindFx = new Container(); // #13 衝鋒速度線/尾流：騎兵身後層
  private magicDim = new Graphics(); // #13 法術環境壓暗（bg之上、fighters之下）
  private dip = new Graphics(); // 異地形遮罩轉場（dip-to-black），禁止左右拼貼
  private flash = new Graphics(); // #15-v2 模式C法術全屏強光閃爆（alpha峰值.92切鏡）
  private cameraMode: BattleCameraMode = 'A';
  private camX = W / 2; // 世界鏡頭中心（模式B橫移跟拍）
  private bgRatio = 1.05;
  private modeBUsed = false;
  private modeBClose = false; // B首擊後近中交戰距，反擊/追擊不倒車
  /** #19 遺言掛點（main注入）：致命傷停瀕死→藏HUD/duck/遺言框，點完才回來消散。 */
  onDeathQuote: ((unit: Unit) => Promise<void>) | null = null;
  constructor(private data: GameData) { this.root.visible = false; }

  private tex(url: string): Promise<Texture> {
    let p = this.texPromises.get(url);
    if (!p) {
      p = loadTexture(url).then((t) => { this.textures.set(url, t); return t; }).catch((err) => {
        if (this.texPromises.get(url) === p) this.texPromises.delete(url);
        throw err;
      });
      this.texPromises.set(url, p);
    }
    return p;
  }
  /** #26-A7 Gate逾時後貼圖等待上限：慢網/未預載完不再無上限等（舊版gate後mkBg/addFighter仍await至6s，
   *  root不可見＋地圖露臉＋HUD晚到=0.3~0.8s頓卡觀感）；逾時退空貼圖/idle降級，背景幀到齊後下一場即快取命中。 */
  private gateOk = true;
  private async texBounded(url: string): Promise<Texture | null> {
    if (!url) return null;
    if (this.gateOk) return this.tex(url).catch(() => null);
    return Promise.race([this.tex(url).catch(() => null), wait(1200).then(() => null)]);
  }
  /** #26-A7 GPU預熱：decode完成≠已上傳GPU，首次繪製大背景/16幀精靈的upload是進戰鬥頓卡主因之一。
   *  章節載入期分批initSource預上傳，進戰鬥當下零同步上傳。 */
  async warmupGpu(renderer: { texture: { initSource: (s: unknown) => void } }): Promise<number> {
    let n = 0;
    for (const t of this.textures.values()) {
      try { renderer.texture.initSource((t as Texture).source); n++; } catch { /* 降級不中斷 */ }
      if (n % 8 === 0) await wait(0); // 分批讓出主線程，預熱不卡標題
    }
    return n;
  }

  /** #26-A 必殺幀派發：ultActive 期間 windup/strike/recovery 自動換 ult_windup/ult_strike1→2/ult_finish；
   *  無 ult 幀（detectUltTier='none'，現有角色）seq 空、行為與基礎8幀+特效完全不變。 */
  private ultFrameFor(f: Fighter, name: AnimFrame): AnimFrame {
    if (!f.ultActive || !f.ultSeq.length) return name;
    if (name === 'windup' && f.ultSeq.includes('ult_windup')) return 'ult_windup';
    if (name === 'strike' || name === 'strike_low') { // 騎兵俯刺亦進ult_strike序列
      f.ultStrikeCount++;
      if (f.ultStrikeCount >= 2 && f.ultSeq.includes('ult_strike2')) return 'ult_strike2';
      if (f.ultSeq.includes('ult_strike1')) return 'ult_strike1';
      if (f.ultSeq.includes('ult_strike2')) return 'ult_strike2';
    }
    if (name === 'recovery' && f.ultSeq.includes('ult_finish')) return 'ult_finish';
    return name;
  }
  private setFrame(f: Fighter, rawName: AnimFrame) {
    const name = this.ultFrameFor(f, rawName);
    const t = f.frames[name] ?? f.frames.idle;
    if (!t || t.height <= 1) { f.frame = name; return; }
    f.img.texture = t;
    // 逐幀體量正規化：澪/蒼真/楓 dodge x0.72，避免屈身幀被拉齊等高而突然變大張
    const s = f.height / t.height * frameVisualScale(f.unit.charId, f.frames[name] ? name : 'idle');
    f.frame = name; f.img.scale.set(s * this.signOf(f), s); // 統一 signOf 派發（含 enemy_mage 左向幀鏡像）
  }

  /** 統一朝向符號：當前幀（含缺幀 fallback idle）經 frameVisualSign，所有 scale 路徑共用，禁直接用 visualSign。 */
  private signOf(f: Fighter): 1 | -1 { return frameVisualSign(f.unit.charId, f.frames[f.frame] ? f.frame : 'idle', f.visualSign); }
  private fighterWidth(f: Fighter) { const t = f.img.texture; return t.height > 0 ? f.height * t.width / t.height : 150; }
  private chestY(f: Fighter) { return f.groundY - (f.mounted ? 235 : Math.max(150, Math.min(210, f.height * 0.58))); }
  private floatBaseY(f: Fighter, dy = 0) { return damageFloatY(f.groundY, f.height, dy); } // #14 clamp HUD下方安全區
  /** 多幀狀態機：idle/charge/dash/attack/skill/hurt/dodge/return，幀與狀態同步。 */
  private setState(f: Fighter, state: FighterState, frame?: AnimFrame) {
    f.state = state;
    const map: Record<FighterState, AnimFrame> = {
      idle: 'idle', charge: 'windup', dash: 'run1', attack: 'strike',
      // #16 騎兵受擊四蹄著地微後仰（idle幀），禁hurt/windup人立抬蹄定格
      skill: 'strike', hurt: f.mounted ? 'idle' : 'hurt', dodge: 'dodge', return: 'recovery',
    };
    this.setFrame(f, frame ?? map[state]);
  }
  private bgUrlFor(terrainId: string): string {
    // #23-A-Fix + QA P0-5 + 高配 2W 戰鬥背景（MAP_BG_SPEC §6.1）：Ch.01–Ch.06 派發專屬場景；Ch.01 城堡/城門回用 plainFortress
    const chId = this.data.chapter.skirmishBaseChapterId ?? this.data.chapter.id;
    const group = terrainBgGroup(terrainId);
    const base = battleBgForTerrainGroup(terrainBgGroup(terrainId));
    if (chId === 'chapter08') return BACKGROUNDS.ch08BattlePlains;
    if (chId === 'chapter07') return BACKGROUNDS.ch07BattlePlains;
    if (chId === 'chapter06') return BACKGROUNDS.ch06BattlePrison;
    if (chId === 'chapter05') return BACKGROUNDS.ch05BattleCanyon;
    if (chId === 'chapter04') return BACKGROUNDS.ch04BattleNight;
    if (chId === 'chapter03') return BACKGROUNDS.ch03BattleMine;
    if (chId === 'chapter02') {
      if (base === BACKGROUNDS.forestBattle) return BACKGROUNDS.ch01BattleForest;
      if (base === BACKGROUNDS.bridgeBattle) return BACKGROUNDS.bridgeBattle;
      return BACKGROUNDS.ch02BattleScorched;
    }
    if (chId === 'chapter01') {
      if (base === BACKGROUNDS.forestBattle) return BACKGROUNDS.ch01BattleForest;
      if (base === BACKGROUNDS.bridgeBattle) return BACKGROUNDS.bridgeBattle;
      if (group === 'fort') return BACKGROUNDS.plainFortress;
      return BACKGROUNDS.ch01BattlePlain;
    }
    return base;
  }
  /** #23-A-Fix 銀藍月牙劍氣圖形（薙刀2格反擊）：雙弧月牙＋白芯，禁白箭。 */
  private crescentGraphics(): Graphics {
    const pts: number[] = [];
    for (let i = 0; i <= 20; i++) { const a = -1.25 + (i / 20) * 2.5; pts.push(Math.cos(a) * 74, Math.sin(a) * 92); }
    for (let i = 20; i >= 0; i--) { const a = -1.25 + (i / 20) * 2.5; pts.push(Math.cos(a) * 74 - 44, Math.sin(a) * 76); }
    const g = new Graphics();
    g.poly(pts).fill({ color: CRESCENT_WAVE.color, alpha: 1 });
    g.poly(pts).stroke({ width: 6, color: 0xd8f2ff, alpha: .95 }); // Polish2 月牙加亮加粗描邊
    const core: number[] = [];
    for (let i = 0; i <= 20; i++) { const a = -1.1 + (i / 20) * 2.2; core.push(Math.cos(a) * 68, Math.sin(a) * 80); }
    for (let i = 20; i >= 0; i--) { const a = -1.1 + (i / 20) * 2.2; core.push(Math.cos(a) * 68 - 24, Math.sin(a) * 66); }
    g.poly(core).fill({ color: CRESCENT_WAVE.coreColor, alpha: 1 });
    return g;
  }

  /** 按章節預載該章戰鬥背景與登場角色 idle 幀，並選擇性預上傳 GPU 消滅首戰黑畫面頓卡。 */
  async preloadChapter(
    chapterId: string,
    charIds: readonly string[],
    renderer?: { texture: { initSource: (s: unknown) => void } },
    tiersByChar?: ReadonlyMap<string, SpriteTier>,
  ): Promise<void> {
    const urls = new Set<string>();
    for (const tid of ['plain', 'forest', 'bridge', 'fort', 'fire', 'village', 'rail']) {
      urls.add(battleBgForTerrainGroup(terrainBgGroup(tid), chapterId));
    }
    for (const cid of charIds) {
      const tier = tiersByChar?.get(cid) ?? 't1';
      const sheet = resolveTierSpriteSheet(cid, tier);
      if (sheet?.idle) urls.add(sheet.idle);
      else {
        const mapUrl = resolveTierAsset('map', cid, tier);
        if (mapUrl) urls.add(mapUrl);
      }
    }
    const loaded = await Promise.all([...urls].map((u) => this.tex(u).catch(() => null)));
    if (renderer?.texture?.initSource) {
      let n = 0;
      for (const t of loaded) {
        if (!t || t.height <= 1) continue;
        try { renderer.texture.initSource((t as Texture).source); n++; } catch { /* 降級不中斷 */ }
        if (n % 6 === 0) await wait(0);
      }
    }
  }

  /** 預載戰鬥背景，進戰鬥不空白閃屏。 */
  async preload() {
    // #23-B 啟動/關卡載入並行預載背景＋全角色8幀（含澪PNG）並decode，點擊攻擊0延遲切入
    // #26-A7 只預載戰鬥真正用的背景+精靈幀入Pixi快取；立繪是DOM img、小人開機已載，
    // 舊版全量並行100+圖與chapterPreloader的probe重複decode互相搶頻寬/主線程。
    const bgUrls = new Set<string>([
      ...['plain', 'forest', 'bridge', 'fort', 'fire', 'village', 'rail'].map((tid) => this.bgUrlFor(tid)),
      BACKGROUNDS.plainFortress,
      BACKGROUNDS.ch01BattlePlain,
      BACKGROUNDS.ch01BattleForest,
      BACKGROUNDS.ch02BattleScorched,
      BACKGROUNDS.ch03BattleMine,
      BACKGROUNDS.ch04BattleNight,
      BACKGROUNDS.ch05BattleCanyon,
      BACKGROUNDS.ch06BattlePrison,
      BACKGROUNDS.ch07BattlePlains,
    ]); // 高配 2W 戰鬥全景一併預載
    const spriteUrlSet = new Set<string>();
    for (const sheet of [...Object.values(ANIM), MIO_ANIM, ...Object.values(HERO_ANIM)]) {
      for (const u of Object.values(sheet)) if (u && !bgUrls.has(u)) spriteUrlSet.add(u);
    }
    softDiscTex(); beamTex(); shardTex(); // #26-A7 classFx離屏Canvas紋理預建，首戰不臨時建
    await Promise.all([...bgUrls].map((u) => this.tex(u).catch(() => null)));
    const spriteUrls = [...spriteUrlSet];
    for (let i = 0; i < spriteUrls.length; i += 12) {
      const urls = spriteUrls.slice(i, i + 12);
      await Promise.all([...urls].map((u) => this.tex(u).catch(() => null)));
    }
  }
  async show(attacker: Unit, defender: Unit, terrainId: string,
    opts?: { attackerTerrainId?: string; distance?: number; forceSingle?: boolean; calmEntrance?: boolean; onReady?: () => void }) {
    const keepAtmo = new Set<Container>([this.atmosphere.back, this.atmosphere.mid, this.atmosphere.front]);
    for (const c of this.root.removeChildren()) {
      if (keepAtmo.has(c as Container)) continue;
      try { c.destroy({ children: true, texture: false, textureSource: false }); } catch { /* ignore */ }
    }
    this.resetCamera();
    this.atmosphere.setEnabled(warFxEnabled());
    this.bossBattle = attacker.isBoss || defender.isBoss;
    this.atmosphere.setVignette(this.bossBattle ? VIGNETTE_STRENGTH.boss : VIGNETTE_STRENGTH.normal); // #22-v8 暗角減40%
    this.root.alpha = 1; this.applyCamera();
    this.fighters.clear();
    this.bgLayer = new Container(); this.fx = new Container();
    this.defenderTerrainId = terrainId;
    this.attackerTerrainId = opts?.attackerTerrainId ?? terrainId;
    this.battleDist = opts?.distance ?? manhattan(attacker, defender);
    this.initialAttackerUid = attacker.uid; this.initialDefenderUid = defender.uid;
    // #26-A：距離>=2一律2W全景Pan（廢dualBg切鏡/隱藏人）；治療強制單背景
    this.panMode = shouldPanPresentation(this.battleDist, !!opts?.forceSingle);
    this.lastW = W;
    // #15-v2 3模式：B僅單背景1格主動騎乘近戰（步兵先攻騎兵/步兵vs步兵=A，距離>=2=C）
    const atkWeapon = equippedWeapon(this.data, attacker);
    const atkMounted = isMountedVisual(attacker.charId, attacker.classId, this.data.classes.get(attacker.classId)?.movType);
    this.cameraMode = battleCameraMode({ distance: this.battleDist, attackerMounted: atkMounted,
      forceSingle: opts?.forceSingle, attackerRangedOrMagic: !!atkWeapon && (!!atkWeapon.magic || atkWeapon.type === 'bow' || atkWeapon.type === 'staff') });
    this.modeBUsed = false; this.modeBClose = false;
    if (this.cameraMode !== 'B') this.camX = W / 2;
    this.bgRatio = this.panMode ? PAN_BG_WIDTH_RATIO : this.cameraMode === 'B' ? MODE_B_BG_RATIO : 1.05;
    // #26-A4 Ready Gate：背景+雙方精靈就緒前root保持不可見、地圖持續顯示，禁黑屏/地圖上疊HUD
    this.applyCamera(); // #27 模式更新後立即套鏡頭，禁沿用上一場Pan偏移露深藍空白
    this.root.visible = false;
    const perfT0 = performance.now(); // #27 進戰鬥打點：點擊->Gate->首幀
    const gateUrls = new Set<string>([this.bgUrlFor(terrainId)]);
    for (const u of [attacker, defender]) {
      const tier = spriteTierForUnit(u);
      const sheet = resolveTierSpriteSheet(u.charId, tier);
      if (sheet?.idle) gateUrls.add(sheet.idle); // #27 Gate只等背景+雙方idle，其餘幀背景補齊（舊版等全16+幀=頓卡主因）
      else {
        const mapUrl = resolveTierAsset('map', u.charId, tier);
        if (mapUrl) gateUrls.add(mapUrl);
      }
      if (sheet) for (const url of Object.values(sheet)) if (url) void this.tex(url).catch(() => null); // 背景預熱不阻塞首幀
    }
    const gateCached = [...gateUrls].every((u) => this.textures.has(u));
    this.gateOk = gateCached ? true : await raceReadyGate(Promise.allSettled([...gateUrls].map((u) => this.tex(u))), 150); // #27 快取命中0ms；未命中上限150ms先上首幀（逾時仍由背景回寫補幀）
    const perfGate = performance.now();
    const layoutBgSprite = (spr: Sprite, tex: Texture, mirrorSpr?: Sprite) => {
      spr.texture = tex;
      const pano = isPanoramaBg(tex.width / Math.max(1, tex.height)); // #26-A3 原生2倍寬全景
      if (this.panMode && pano) { spr.anchor.set(0.5); spr.width = W * 2; spr.height = H * 1.05; spr.position.set(W, H / 2); }
      else if (this.panMode) { spr.anchor.set(0.5); spr.width = W; spr.height = H * 1.05; spr.position.set(W / 2, H / 2); } // #26-A 左半W，右半鏡像拼接（下）
      else if (this.cameraMode === 'B') {
        const gy = (groundYForSide(terrainId, 'left') + groundYForSide(terrainId, 'right')) / 2;
        spr.anchor.set(0.5, gy / H); spr.position.set(W / 2, gy);
        spr.height = H * MODE_B_BG_RATIO; spr.width = pano ? spr.height * (tex.width / tex.height) : W * MODE_B_BG_RATIO;
      } else { spr.anchor.set(0.5); spr.position.set(W / 2, H / 2); spr.height = H * 1.05; spr.width = pano ? spr.height * (tex.width / tex.height) : W * 1.05; }
      if (mirrorSpr) {
        mirrorSpr.texture = tex;
        mirrorSpr.visible = this.panMode && !pano;
        if (mirrorSpr.visible) {
          mirrorSpr.width = W; mirrorSpr.height = H * 1.05;
          mirrorSpr.scale.x = Math.abs(mirrorSpr.scale.x);
        }
      }
    };
    const mkBg = async (tid: string) => {
      const wrap = new Container(); wrap.label = `bg-${tid}`;
      const url = this.bgUrlFor(tid);
      const loadedTex = await this.texBounded(url); // #26-A7 有界等待，缺圖/慢網降級不中斷
      const bg = new Sprite(loadedTex ?? Texture.EMPTY);
      bg.label = 'bg';
      const grade = battleBgGrade(tid);
      bg.tint = grade.tint; // #22-v10 暖紫暮霞乘色壓正午天藍（僅背景 sprite）
      const bgR = new Sprite(loadedTex ?? Texture.EMPTY);
      bgR.anchor.set(0.5); bgR.position.set(W * 1.5, H / 2); bgR.label = 'bg-mirror';
      bgR.tint = grade.tint; bgR.visible = false;
      layoutBgSprite(bg, loadedTex ?? Texture.EMPTY, bgR);
      if (bgR.visible) bgR.scale.x *= -1;
      wrap.addChild(bg, bgR);
      if (!loadedTex || loadedTex.height <= 1) {
        void this.tex(url).then((t) => {
          if (bg.destroyed || !t || t.height <= 1) return;
          layoutBgSprite(bg, t, bgR.destroyed ? undefined : bgR);
          if (!bgR.destroyed && bgR.visible) bgR.scale.x *= -1;
        }).catch(() => null);
      }
      // 天空暮霞漸層覆層：頂 skyAlpha → 底 duskAlpha，覆蓋全景2W，
      // 只在 bgLayer 內、角色/特效之下，絕不壓暗精靈。
      const dusk = new Graphics(); dusk.label = 'dusk-grade';
      const bands = 28;
      for (let i = 0; i < bands; i++) {
        const t = i / (bands - 1);
        const alpha = grade.skyAlpha + (grade.duskAlpha - grade.skyAlpha) * t;
        dusk.rect(-W * .6, -H * .6 + (H * 2.2 * i) / bands, W * 3.2, H * 2.2 / bands + 1)
          .fill({ color: grade.skyColor, alpha });
      }
      // 地平暖金霞光帶
      dusk.rect(-W * .6, H * .34, W * 3.2, H * .2).fill({ color: 0xd98a4e, alpha: grade.skyAlpha * .38 });
      wrap.addChild(dusk);
      return wrap;
    };
    this.bgLayer.addChild(await mkBg(terrainId)); // #26-A 單張背景（Pan時2W鏡像拼接），永不切換
    this.bgLayer.x = 0;
    this.root.addChild(this.bgLayer);
    this.atmosphere.setTerrain(terrainId, this.bossBattle);
    this.root.addChild(this.atmosphere.back); // bgLayer → atmosphereBack → magicDim → shade → mid/behindFx → fighters
    this.magicDim = new Graphics().rect(-W * .2, -H * .2, W * 2.4, H * 1.4).fill({ color: 0x401106, alpha: 1 });
    this.magicDim.alpha = 0; this.magicDim.label = 'magicDim';
    this.root.addChild(this.magicDim);
    const shade = new Graphics().rect(-W * .45, GROUND - 26, W * 2.9, H - GROUND + 26).fill({ color: 0x05070f, alpha: .28 }); // 寬幅滑鏡下仍覆蓋
    this.root.addChild(shade);
    this.root.addChild(this.atmosphere.mid); // 揚塵身後層
    this.behindFx = new Container(); this.behindFx.label = 'behindFx';
    this.root.addChild(this.behindFx);
    // 固定站位：敵左面右、我右面左（含敵回合）；補血同陣營治療者右、受治療者左
    const sides = battleSides(attacker.faction, defender.faction);
    const aGround = this.defenderTerrainId; // 單張背景地面線，雙方共用（Pan亦同）
    const dGround = this.defenderTerrainId;
    const mountedOf = (u: Unit) => isMountedVisual(u.charId, u.classId, this.data.classes.get(u.classId)?.movType);
    // #25-A2 騎兵同屏佈局：模式B（巴頓主攻）與模式A任一騎乘（反擊/被攻）皆起跑貼邊、
    // 守方同屏 alpha=1 可見、淨跑道>=半舞台；Pan遠程與治療單背景不套用
    const pairLayout = !this.panMode && !opts?.forceSingle && (this.cameraMode === 'B' || mountedOf(attacker) || mountedOf(defender))
      ? cavalryChargeLayout(W, this.cameraMode === 'B' || mountedOf(attacker) ? sides.attacker : sides.defender)
      : null;
    const homeFor = (side: BattleSide, tid: string, unit?: Unit) => {
      if (pairLayout && unit) {
        const chargerSide = this.cameraMode === 'B' || mountedOf(attacker) ? sides.attacker : sides.defender;
        if (mountedOf(attacker) && mountedOf(defender)) return side === 'right' ? W - 150 : 150; // 雙騎乘雙邊起跑
        return side === chargerSide ? pairLayout.chargerHomeX : pairLayout.defenderHomeX;
      }
      if (this.panMode) return panHomeX(W, side); // #26-A 世界座標14%/86%（0.28W/1.72W）
      if (this.battleDist >= 2 && !opts?.forceSingle) return rangedHomeX(W, side); // 治療等強制單背景遠距貼邊
      const base = battleHomeX(W, side, tid);
      const mounted = unit && mountedOf(unit);
      return mounted ? Math.max(110, Math.min(W - 110, base + (side === 'left' ? -CAVALRY_HOME_OFFSET_PX : CAVALRY_HOME_OFFSET_PX))) : base;
    };
    // #26-A7 先預對鏡頭（Pan / 模式B）再上舞台（root可見），精靈載完才呼叫 onReady 畫HUD（零黑畫面／無偏移空隙）
    if (this.panMode) { this.camX = panCamXForFocus(panHomeX(W, sides.attacker), W); this.camZoom = 1; this.applyCamera(); }
    else if (this.cameraMode === 'B') { this.camX = W / 2; this.camZoom = 1.15; this.applyCamera(); }
    this.root.visible = true;
    await Promise.all([this.addFighter(attacker, homeFor(sides.attacker, aGround, attacker), sides.attacker, aGround),
      this.addFighter(defender, homeFor(sides.defender, dGround, defender), sides.defender, dGround)]); // #27 雙方並行
    const perfFirst = performance.now();
    (globalThis as { __battlePerf?: unknown }).__battlePerf = { gateMs: Math.round(perfGate - perfT0), firstFrameMs: Math.round(perfFirst - perfT0), gateCached };
    console.info('[battle-perf]', (globalThis as { __battlePerf?: unknown }).__battlePerf);
    if (this.panMode) { // #26-A 開場鏡頭停攻擊方側，雙方alpha=1（守方在全景另一端，投射時Pan過去）
      for (const f of this.fighters.values()) { f.root.x = f.homeX; f.root.y = f.groundY; f.root.alpha = 1; f.root.visible = true; }
      this.camX = panCamXForFocus(panHomeX(W, sides.attacker), W); this.camZoom = 1; this.applyCamera();
    }
    this.root.addChild(this.fx);
    this.root.addChild(this.atmosphere.front); // fxLayer → atmosphereFront（暗角/揚塵）
    this.dip = new Graphics().rect(-W * .2, -H * .2, W * 2.4, H * 1.4).fill({ color: 0x02040a, alpha: 1 });
    this.dip.alpha = 0; this.root.addChild(this.dip);
    this.flash = new Graphics().rect(-W * .2, -H * .2, W * 2.4, H * 1.4).fill({ color: 0xff8a3c, alpha: 1 });
    this.flash.alpha = 0; this.flash.label = 'magicFlash'; this.root.addChild(this.flash);
    if (this.cameraMode === 'B') {
      // #25-A2 模式B同屏開場（取代#17敵畫面外）：巴頓貼右緣、敵人左側同屏 alpha=1 可見，
      // 鏡頭置中微推1.15（右緣約94%W、敵約11%W），衝鋒跑道>=半舞台+煙塵速度線（runTo）
      for (const f of this.fighters.values()) { f.root.x = f.homeX; f.root.alpha = 1; f.root.visible = true; }
      this.camX = W / 2; this.camZoom = 1.15; this.applyCamera();
    }
    opts?.onReady?.(); // #26-A7 背景已上舞台+精靈就緒才畫HUD，禁HUD疊地圖/黑屏
    if (this.cameraMode === 'B') {
      await wait(220);
      return;
    }
    if (opts?.calmEntrance) {
      // #18 治療莊重進場：受療者穩站淡入、修女輕步踏入定位，雙雙禁快跑衝場
      const atk = this.fighters.get(attacker.uid)!, def = this.fighters.get(defender.uid)!;
      def.root.x = def.homeX; def.root.alpha = 0;
      atk.root.x = atk.homeX - atk.facing * 64; atk.root.alpha = 0;
      const fromX = atk.root.x;
      await tween(440, (t) => {
        def.root.alpha = easeOut(t);
        atk.root.alpha = easeOut(t);
        atk.root.x = fromX + (atk.homeX - fromX) * easeOut(t);
        atk.root.y = atk.groundY - Math.sin(t * Math.PI) * 5;
      });
      atk.root.x = atk.homeX; atk.root.y = atk.groundY;
      atk.root.alpha = 1; def.root.alpha = 1;
      await wait(120);
      return;
    }
    // 入場：跑步幀交替衝入站位（#25-A2 騎兵同屏佈局入場起點 clamp 在畫面內，守方全程可見不隱形）
    if (this.panMode) { await wait(160); return; } // #26-A Pan直接就位，禁往中間跑
    const jobs: Promise<void>[] = [];
    for (const f of this.fighters.values()) {
      const rawFrom = f.homeX - f.facing * 430;
      const from = pairLayout ? Math.max(70, Math.min(W - 70, rawFrom)) : rawFrom;
      f.root.alpha = 1; f.root.visible = true;
      if (shouldPlayEntranceRun(from, f.homeX)) { f.root.x = from; jobs.push(this.runTo(f, f.homeX, 460)); }
      else { f.root.x = f.homeX; this.setFrame(f, 'idle'); } // #26-A4 位移<=40px直接idle，禁原地run
    }
    await Promise.all(jobs);
    await wait(160);
  }

  private async addFighter(unit: Unit, x: number, side: BattleSide, terrainId = 'plain') {
    const facing = facingForSide(side);
    const footOffsetY = footOffsetYFor(unit.charId);
    const movType = this.data.classes.get(unit.classId)?.movType;
    const mounted = isMountedVisual(unit.charId, unit.classId, movType);
    const hoverOffsetY = battleHoverOffsetY(unit.charId, movType); // W3-04 飛行／浮空單位 y=290 懸空基準（-30px）
    const canvasH = battleCanvasHeight(unit.charId, mounted, unit.isBoss);
    const groundY = topSafeClampGroundY(groundYForSide(terrainId, side), canvasH + Math.abs(hoverOffsetY)); // #26-A2 陰影/特效/腳底共用錨點+Top Safe-Zone Clamp防擋頭
    const root = new Container(); root.x = x; root.y = groundY;
    // 接觸陰影：柔和半透明深灰橢圓（拔掉UI感亮色細圓環；飛行單位陰影更柔和）
    const shadowAlphaOuter = hoverOffsetY < 0 ? .24 : .34;
    const shadowAlphaInner = hoverOffsetY < 0 ? .30 : .42;
    const shadow = new Graphics()
      .ellipse(0, 2, mounted ? 190 : 82, mounted ? 22 : 14).fill({ color: 0x10151c, alpha: shadowAlphaOuter })
      .ellipse(0, 1, mounted ? 145 : 58, mounted ? 17 : 10).fill({ color: 0x05070a, alpha: shadowAlphaInner });
    shadow.label = 'shadow'; root.addChild(shadow);
    const frames: Partial<Record<AnimFrame, Texture>> = {};
    const tier = spriteTierForUnit(unit);
    const sheet = resolveTierSpriteSheet(unit.charId, tier);
    const idleT = sheet?.idle ? await this.texBounded(sheet.idle) : null;
    if (idleT && idleT.height > 1) frames.idle = idleT;
    if (!frames.idle) {
      const fbUrl = resolveTierAsset('map', unit.charId, tier) ?? portraitFor(unit.charId, tier) ?? '';
      frames.idle = (await this.texBounded(fbUrl)) ?? Texture.EMPTY; // 缺檔降級退地圖小人/立繪/空貼圖
    }
    const img = new Sprite(frames.idle);
    img.anchor.set(0.5, 1); img.y = footOffsetY + hoverOffsetY;
    root.addChild(img);
    this.root.addChild(root);
    const f: Fighter = { unit, root, img, homeX: x, facing, state: 'idle', terrainId, height: canvasH, dead: false, groundY, mounted, side, footOffsetY, hoverOffsetY, frames, frame: 'idle', runClock: 0, visualSign: battleVisualSign(unit.charId, side, !!sheet), ultSeq: [], ultActive: false, ultStrikeCount: 0 };
    this.setFrame(f, 'idle');
    this.fighters.set(unit.uid, f);
    if (sheet) {
      // QA P0-3：即使首幀曾逾時或仍在背景載入，貼圖就緒後立即回寫 frames 並刷新當前幀，防止角色整場隱形
      if ((!idleT || idleT.height <= 1) && sheet.idle) {
        void this.tex(sheet.idle).then((t) => {
          if (f.img.destroyed || !t || t.height <= 1) return;
          f.frames.idle = t;
          this.setFrame(f, f.frame);
        }).catch(() => null);
      }
      void Promise.all(Object.entries(sheet).map(async ([k, url]) => {
        if (!url || k === 'idle') return;
        const t = await this.tex(url).catch(() => null);
        if (!t || t.height <= 1 || f.img.destroyed) return;
        f.frames[k as AnimFrame] = t;
        if (f.frame === k || !f.img.texture || f.img.texture.height <= 1) this.setFrame(f, f.frame);
      }));
    }
  }

  hide() {
    this.root.visible = false;
    if (!this.flash.destroyed) this.flash.alpha = 0;
    if (!this.dip.destroyed) this.dip.alpha = 0;
    this.resetCamera();
    warAmbience.stop();
    const keepAtmo = new Set<Container>([this.atmosphere.back, this.atmosphere.mid, this.atmosphere.front]);
    for (const c of this.root.removeChildren()) {
      if (keepAtmo.has(c as Container)) continue;
      try { c.destroy({ children: true, texture: false, textureSource: false }); } catch { /* ignore */ }
    }
    this.fighters.clear();
    this.bgLayer = new Container();
    this.fx = new Container();
    this.behindFx = new Container();
    this.magicDim = new Graphics();
    this.dip = new Graphics();
    this.flash = new Graphics();
  }
  /** resize/旋轉：背景填滿新寬度，站位回中央安全區。 */
  relayout() {
    if (!this.root.visible || !this.bgLayer || this.bgLayer.destroyed) {
      this.lastW = W;
      return;
    }
    const ratio = this.lastW > 0 ? W / this.lastW : 1; // #26-A Pan世界座標隨W等比縮放
    for (const wrap of this.bgLayer.children as Container[]) {
      for (const bg of wrap.children as Sprite[]) {
        if (bg.label === 'bg') {
          const pano = isPanoramaBg(bg.texture.width / Math.max(1, bg.texture.height)); // #26-A3
          if (this.panMode && pano) { bg.width = W * 2; bg.height = H * 1.05; bg.position.set(W, H / 2); }
          else if (this.panMode) { bg.width = W; bg.height = H * 1.05; bg.position.set(W / 2, H / 2); }
          else if (this.cameraMode === 'B') {
            const gy = (groundYForSide(this.defenderTerrainId, 'left') + groundYForSide(this.defenderTerrainId, 'right')) / 2;
            bg.anchor.set(0.5, gy / H); bg.position.set(W / 2, gy);
            bg.height = H * MODE_B_BG_RATIO; bg.width = pano ? bg.height * (bg.texture.width / bg.texture.height) : W * MODE_B_BG_RATIO;
          } else { bg.height = H * 1.05; bg.width = pano ? bg.height * (bg.texture.width / bg.texture.height) : W * 1.05; bg.position.set(W / 2, H / 2); }
        } else if (bg.label === 'bg-mirror' && this.panMode) {
          bg.width = W; bg.height = H * 1.05; bg.position.set(W * 1.5, H / 2);
          if (bg.scale.x > 0) bg.scale.x *= -1;
        }
      }
    }
    this.bgLayer.x = 0;
    if (this.panMode && ratio !== 1) this.camX = clampPanCamX(this.camX * ratio, W);
    const fighters = [...this.fighters.values()];
    const charger = fighters.find((f) => f.unit.uid === this.initialAttackerUid && (this.cameraMode === 'B' || f.mounted))
      ?? fighters.find((f) => f.mounted);
    const layout = !this.panMode && charger && (this.cameraMode === 'B' || fighters.some((f) => f.mounted))
      ? cavalryChargeLayout(W, charger.side) : null;
    for (const f of fighters) {
      if (f.root.destroyed) continue;
      if (this.panMode) { f.homeX = panHomeX(W, f.side); if (ratio !== 1) f.root.x *= ratio; }
      else if (this.cameraMode === 'B' && this.modeBClose) { /* 近中交戰距維持 */ }
      else if (layout && charger) {
        f.homeX = fighters.every((x) => x.mounted) ? (f.side === 'right' ? W - 150 : 150)
          : f.side === charger.side ? layout.chargerHomeX : layout.defenderHomeX;
      } else if (this.cameraMode !== 'B') { const b = battleHomeX(W, f.side, f.terrainId);
        f.homeX = f.mounted ? Math.max(110, Math.min(W - 110, b + (f.side === 'left' ? -CAVALRY_HOME_OFFSET_PX : CAVALRY_HOME_OFFSET_PX))) : b; }
      if (!this.busy && this.cameraMode !== 'B') { f.root.x = f.homeX; f.root.y = f.groundY; }
    }
    this.lastW = W;
    this.applyCamera();
  }
  /** #22-v2 投擲武器實體圖形（離屏幾何繪製）：旋轉手斧／破風飛投槍，禁通用菱形光彈。 */
  private thrownGraphics(kind: ThrownWeaponKind): Graphics {
    const g = new Graphics();
    if (kind === 'axe') {
      g.arc(0, 0, 58, -2.4, -0.7).stroke({ width: 5, color: 0xcfe0ee, alpha: .45 }) // 斧刃外緣淡銀動態殘影弧
        .moveTo(-38, 38).lineTo(34, -34).stroke({ width: 10, color: 0x3a2412, alpha: 1 }) // 暗木柄
        .moveTo(-38, 38).lineTo(34, -34).stroke({ width: 4, color: 0x7a5230, alpha: 1 })
        .moveTo(-30, 30).lineTo(26, -26).stroke({ width: 1.6, color: 0xa97a45, alpha: .8 }) // 木紋
        .poly([16, -52, 52, -44, 58, -8, 38, 8, 20, -6, 30, -30]).fill({ color: 0x39414b, alpha: 1 }).stroke({ width: 3.5, color: 0x11151b, alpha: 1 }) // #25-B 深鐵灰主斧刃
        .poly([46, -42, 58, -8, 42, 2, 36, -24]).fill({ color: 0xaebfd0, alpha: .95 }) // 銀色刃口
        .poly([2, -30, -26, -44, -34, -18, -14, -2, 4, -12]).fill({ color: 0x2e353f, alpha: 1 }).stroke({ width: 3, color: 0x11151b, alpha: 1 }) // 對側副刃（雙刃斧）
        .poly([-24, -40, -34, -18, -20, -8, -12, -24]).fill({ color: 0x8fa3b5, alpha: .9 })
        .circle(24, -24, 6).fill({ color: 0x59636f, alpha: 1 }).stroke({ width: 2, color: 0x11151b, alpha: 1 }); // 鐵鉚釘（禁金黃幾何）
    } else {
      // #26-A6 飛投槍重繪：全長300px（弓箭1.6~1.8x）、粗深木桿、銀灰菱形長槍頭、紅藍槍纓、粗錐形破風
      const fx = THROWN_LANCE_FX, half = fx.lengthPx / 2; // 150
      const headBase = half - fx.headLengthPx; // 74 槍頭基部
      g.label = 'thrown-lance';
      // 粗錐形破風：槍尖向後擴張的半透明錐體（外錐+內錐），先繪於桿身之下
      g.poly([half, 0, -half + 110, -fx.windConeHalfWidthPx, -half + 80, 0, -half + 110, fx.windConeHalfWidthPx])
        .fill({ color: 0xd8ecff, alpha: fx.windConeAlpha })
        .poly([half, 0, -half + 150, -fx.windConeHalfWidthPx * 0.55, -half + 128, 0, -half + 150, fx.windConeHalfWidthPx * 0.55])
        .fill({ color: 0xffffff, alpha: fx.windConeAlpha + 0.08 });
      // 粗深木桿：深褐粗桿+深色描邊+木紋高光（禁細淺桿）
      g.rect(-half + 12, -fx.shaftWidthPx / 2, headBase + half - 12, fx.shaftWidthPx)
          .fill({ color: fx.shaftColor, alpha: 1 }).stroke({ width: 2.5, color: 0x140b04, alpha: .95 })
        .rect(-half + 12, -fx.shaftWidthPx / 2 + 2, headBase + half - 12, 4)
          .fill({ color: fx.shaftHighlightColor, alpha: .95 })
        .moveTo(-half + 30, 3).lineTo(headBase - 18, 3).stroke({ width: 1.8, color: 0x8a5f36, alpha: .8 }) // 木紋
        .moveTo(-half + 52, -2).lineTo(headBase - 34, -2).stroke({ width: 1.4, color: 0x1c0f06, alpha: .8 });
      // 尾端鐵箍（配重尾蓋，銀灰）
      g.rect(-half, -8, 14, 16).fill({ color: 0x59636f, alpha: 1 }).stroke({ width: 2.5, color: 0x11151b, alpha: 1 });
      // 紅藍槍纓：槍頭基部向後飄的紅（上）/藍（下）多股尖尾纓帶
      for (let i = 0; i < 3; i++) {
        const dy = 6 + i * 6;
        g.poly([headBase + 4, -3 - i * 2, headBase - 34 - i * 12, -dy - 8, headBase - 52 - i * 12, -dy + 2, headBase - 2, 1])
          .fill({ color: fx.tasselColors[0], alpha: .96 }).stroke({ width: 1.6, color: 0x5a0a0e, alpha: .9 }); // 紅纓
        g.poly([headBase + 4, 3 + i * 2, headBase - 34 - i * 12, dy + 8, headBase - 52 - i * 12, dy - 2, headBase - 2, -1])
          .fill({ color: fx.tasselColors[1], alpha: .96 }).stroke({ width: 1.6, color: 0x0c1e4a, alpha: .9 }); // 藍纓
      }
      g.rect(headBase - 4, -9, 10, 18).fill({ color: 0x8a6a2a, alpha: 1 }).stroke({ width: 2, color: 0x2a1c08, alpha: 1 }); // 纓座金箍
      // 銀灰菱形長槍頭：菱形主體+上亮面/下陰面+中脊線+深描邊
      g.poly([half, 0, headBase + 22, -fx.headHalfWidthPx, headBase, 0, headBase + 22, fx.headHalfWidthPx])
          .fill({ color: fx.headColor, alpha: 1 }).stroke({ width: 3, color: 0x1a2436, alpha: .95 })
        .poly([half, 0, headBase + 22, -fx.headHalfWidthPx, headBase + 30, 0])
          .fill({ color: fx.headFacetColor, alpha: .98 })
        .poly([half, 0, headBase + 30, 0, headBase + 22, fx.headHalfWidthPx])
          .fill({ color: fx.headShadeColor, alpha: .95 })
        .moveTo(headBase + 6, 0).lineTo(half - 8, 0).stroke({ width: 2.2, color: 0xffffff, alpha: .9 }); // 中脊高光
    }
    return g;
  }

  /** #25 統一投射物圖形：大箭184px/粗桿/大箭頭+深色描邊（禁add混亮天洗白）；
   * 魔法球半徑>=24+焰尾+深 rim；一般流光同規格。projectile 全程飛行單一來源（#26-A Pan跟隨）。 */
  private projectileGraphics(color: number, isBow: boolean,
    magic?: { radius: number }, thrown?: ThrownWeaponKind, crescent = false): Graphics {
    if (crescent) return this.crescentGraphics();
    if (thrown) return this.thrownGraphics(thrown);
    const g = new Graphics();
    if (isBow) {
      // audit6 早期版簡潔箭矢：細直木桿+小型鋼三角箭頭+白色雙羽翼+細光拖尾（禁大菱形頭/紅白大羽/粗光暈）
      const L = 168;
      g.poly([-L/2-26, 0, -L/2+4, -3.5, -L/2+4, 3.5]).fill({ color, alpha: .35 }) // 細拖尾
        .poly([-L/2+2, -2, -L/2-24, -15, -L/2-12, -2]).fill({ color: 0xf6efdd, alpha: 1 }).stroke({ width: 2, color: 0x5a4a30, alpha: .9 })
        .poly([-L/2+2, 2, -L/2-24, 15, -L/2-12, 2]).fill({ color: 0xe9dfc8, alpha: 1 }).stroke({ width: 2, color: 0x5a4a30, alpha: .9 })
        .rect(-L/2, -3.2, L*0.82, 6.4).fill({ color: 0x2a1c10, alpha: .95 })
        .rect(-L/2, -2.2, L*0.82, 4.4).fill({ color: 0xa87c4c, alpha: 1 })
        .rect(-L/2, -2.2, L*0.82, 1.6).fill({ color: 0xe2c48c, alpha: .95 })
        .poly([L/2+14, 0, L*0.32, -8, L*0.32, 8]).fill({ color: 0xc7d3de, alpha: 1 }).stroke({ width: 2.5, color: 0x1a2436, alpha: .95 })
        .poly([L/2+14, 0, L*0.32, -8, L*0.38, 0]).fill({ color: 0xf2f7fc, alpha: 1 });
    } else if (magic) {
      const r = Math.max(PROJECTILE_FX.magicMinRadius, magic.radius);
      g.poly([-r * .4, -r * .7, -r * 4.2, 0, -r * .4, r * .7]).fill({ color, alpha: .6 })
        .poly([-r * .3, -r * .42, -r * 3.0, 0, -r * .3, r * .42]).fill({ color: 0xffd76a, alpha: .75 })
        .circle(0, 0, r + 5).fill({ color: 0x140f24, alpha: .55 }) // 深 rim，亮天/暗地皆可辨
        .circle(0, 0, r).fill({ color, alpha: .98 })
        .circle(0, 0, r * .62).fill({ color: 0xffffff, alpha: .98 })
        .circle(-r * .25, -r * .25, r * .28).fill({ color: 0xffffff, alpha: 1 });
    } else {
      g.poly([58, 0, 0, -18, -74, 0, 0, 18]).fill({ color, alpha: .98 }).stroke({ width: 4, color: 0x1a2436, alpha: .9 })
        .poly([34, 0, 0, -9, -42, 0, 0, 9]).fill({ color: 0xffffff, alpha: .98 })
        .rect(-150, -5, 84, 10).fill({ color, alpha: .85 });
    }
    return g;
  }
  /** #25-A3 破空氣環：垂直橢圓環套住箭身擴散淡出；必殺雙環=金外環+紅內環同心。 */
  private bowSonicRing(x: number, y: number, skill = false) {
    if (skill) {
      expandRing(this.fx, x, y, ARCHER_FX.skillBeamColor, 20, 58, 280, 0.9);
      expandRing(this.fx, x, y, ARCHER_FX.skillBeamCoreColor, 13, 40, 280, 0.9);
    } else {
      expandRing(this.fx, x, y, ARCHER_FX.sonicRingColor, 16, 50, 260, 0.85);
    }
  }
  /** 封板補丁 弓拉弦：箭尖聚光星芒＋120ms弦力抖動（普攻/必殺共用）。 */
  private async bowDrawTremble(actor: Fighter, tipDy = -168) {
    const tipX = actor.root.x + actor.facing * 66, tipY = actor.root.y + tipDy;
    starFlare(this.fx, tipX, tipY, 0xffe9a8, 0.95, 340); // 箭尖聚光
    expandRing(this.fx, tipX, tipY, 0xfff2c8, 10, 34, 300, 0.8);
    const x0 = actor.root.x, r0 = actor.img.rotation;
    await tween(ARCHER_FX.drawTrembleMs, (t) => {
      const j = Math.sin(t * Math.PI * 9) * ARCHER_FX.drawTremblePx * (1 - t * 0.4);
      actor.root.x = x0 + actor.facing * j * 0.4; actor.img.rotation = r0 + actor.facing * j * 0.004;
    });
    actor.root.x = x0; actor.img.rotation = r0;
  }
  /** 封板補丁 放箭後座：上身後挫再回正（不阻塞飛行）。 */
  private bowRecoil(actor: Fighter) {
    const x0 = actor.root.x;
    void tween(ARCHER_FX.recoilMs + 90, (t) => {
      actor.root.x = x0 - actor.facing * ARCHER_FX.recoilPx * Math.sin(Math.min(1, t) * Math.PI);
    }).then(() => { actor.root.x = x0; });
  }
  /** 雷命中2幀短促閃白。 */
  private async thunderFlash() {
    for (let i = 0; i < 2; i++) {
      this.flash.clear().rect(-W * .2, -H * .2, W * 2.4, H * 1.4).fill({ color: 0xe8e0ff, alpha: 1 });
      this.flash.alpha = 0.82; await wait(34); this.flash.alpha = 0; await wait(30);
    }
  }
  /** #18 環境壓暗分級：法術普.36~.42/高階必殺.48~.56、治療暖金.18~.24，收尾280~300ms淡回。 */
  private dimOn(color: number, alpha: number, ms = 200) {
    if (!warFxEnabled()) return;
    this.magicDim.clear().rect(-W * .2, -H * .2, W * 2.4, H * 1.4).fill({ color, alpha: 1 });
    const from = this.magicDim.alpha;
    void tween(ms, (t) => { this.magicDim.alpha = from + (alpha - from) * t; });
  }
  private magicDimOn(fire: boolean, visual?: MagicVisual) {
    if (visual) { this.dimOn(visual.dimColor, visual.dimAlpha); return; }
    const d = fire ? MAGIC_DIM.fire : MAGIC_DIM.dark;
    this.dimOn(d.color, d.alpha);
  }
  private magicDimOff(fadeMs: number = MAGIC_FX.dimFadeOutMs) {
    const from = this.magicDim.alpha;
    if (from <= 0) return;
    void tween(fadeMs, (t) => { this.magicDim.alpha = from * (1 - t); });
  }
  /** #26-A Pan 鏡頭平滑移至焦點（反擊回拉/天降魔法用）；雙方全程 alpha=1，永不隱藏。 */
  private async panCameraTo(focusX: number, ms = 380) {
    if (!this.panMode) return;
    const from = this.camX, to = panCamXForFocus(focusX, W);
    if (Math.abs(to - from) < 2) { this.camX = to; this.applyCamera(); return; }
    await tween(ms, (t) => { this.camX = panCamXAt(from, to, t, W); this.applyCamera(); });
    this.camX = to; this.applyCamera();
  }
  /** #26-A 遠程起手：雙方就位 alpha=1，鏡頭先停攻擊方側（反擊時即回拉至反擊者側）。 */
  private async prepareRanged(actor: Fighter, target: Fighter, flashColor?: number) {
    void flashColor;
    actor.root.alpha = 1; target.root.alpha = 1;
    actor.root.visible = true; target.root.visible = true;
    if (this.panMode) await this.panCameraTo(actor.root.x, 340);
  }
  /** #26-A 投射物已全程飛行並帶鏡頭抵達守方；此處僅確保鏡頭停守方側（天降魔法無投射物時在此Pan過去）。 */
  private async transitionToTarget(actor: Fighter, target: Fighter, flashColor?: number) {
    void actor; void flashColor;
    target.root.alpha = target.dead ? target.root.alpha : 1;
    if (this.panMode) await this.panCameraTo(target.root.x, 420);
  }
  /** 當前畫面中心的世界座標（Pan時=鏡頭中心），CRITICAL等置中浮字用。 */
  private screenCenterWorldX() { return this.panMode ? clampPanCamX(this.camX, W) : W / 2; }
  private worldWidth() { return this.panMode ? panWorldWidth(W) : W; }
  /** 鏡頭：以畫面中心為軸縮放，shake 疊加其上 */
  private applyCamera() {
    this.root.pivot.set(W / 2, H / 2);
    if (this.panMode) { // #26-A 全景Pan：camX世界鏡頭中心clamp[W/2,3W/2]，shake疊加後再clamp偏移0黑邊
      this.camX = clampPanCamX(this.camX, W);
      const offsetX = Math.max(-W, Math.min(0, W / 2 - this.camX + this.shakeX));
      const offsetY = Math.max(-H * 0.02, Math.min(H * 0.02, this.shakeY)); // 背景1.05H overscan內
      this.atmosphere.setScreenOffset(-offsetX); // 暗角/環境層螢幕固定補償
      this.root.position.set(W / 2 + offsetX, H / 2 + offsetY);
      this.root.scale.set(1);
      return;
    }
    const focus = warFxEnabled() ? clampCameraOffset(this.camZoom, this.camFocusX, this.camFocusY, W, H) : { x: 0, y: 0 };
    const panCamX = W / 2; // #25-A4 非Pan固定鏡頭
    const clamped = clampCamera(panCamX - focus.x / Math.max(1, this.camZoom), this.camZoom, W, H,
      this.bgRatio, this.shakeX, this.shakeY + focus.y, this.bgRatio);
    this.atmosphere.setScreenOffset(panCamX - W / 2);
    this.root.position.set(W / 2 + clamped.offsetX, H / 2 + clamped.offsetY);
    this.root.scale.set(this.camZoom);
  }
  /** #13 微推鏡：root含bgLayer+atmosphere+fighters+fx整舞台，一般1.06/衝鋒必殺1.13，clamp不露邊，280ms彈回。舊背景沒動根因：1.04倍率被單背景1.05 overscan吸收、邊緣位移僅約2%，非套錯容器。 */
  private async zoomTo(z: number, ms: number, focusX = W / 2, focusY = H / 2) {
    void z; void ms; void focusX; void focusY;
    this.camZoom = 1; if (!this.panMode) this.camX = W / 2; this.applyCamera(); return; // #25-A4 廢推鏡；#26-A Pan保留camX禁跳回左緣
    if (!warFxEnabled()) z = 1;
    this.camFocusX = focusX; this.camFocusY = focusY;
    const from = this.camZoom;
    await tween(ms, (t) => { this.camZoom = from + (z - from) * easeOut(t); this.applyCamera(); });
  }
  /** 鏡頭歸位：Pan保留當前側（結算EXP停守方側、反擊再回拉），非Pan歸中。 */
  private resetCamera() {
    this.camZoom = 1; this.shakeX = 0; this.shakeY = 0;
    this.camFocusX = W / 2; this.camFocusY = H / 2;
    if (this.panMode) this.camX = clampPanCamX(this.camX, W);
    else if (this.cameraMode !== 'B' || this.modeBClose) this.camX = W / 2;
    this.applyCamera();
  }
  /** #15-v2 B首擊後收攏至近中交戰距350：反擊/追擊就地接招，擊殺原地領EXP，不倒車回800px外。 */
  private settleModeBClose(actor: Fighter, target: Fighter) {
    if (this.cameraMode !== 'B' || this.modeBClose) return;
    this.modeBClose = true; // #25-A5 禁改homeX至中場（巴頓貼臉不回位根因），home恆為起跑點
    this.camX = W / 2;
    this.applyCamera();
  }

  /** 跑步移動：runCycleFrames自動偵測（有run3/run4播4幀、僅2幀相容）+前傾，腳步約90~95ms/幀 */
  private async runTo(f: Fighter, destX: number, ms: number, hoof: boolean | number = false, cameraFollowTo?: number, ghostColor?: number) {
    const from = f.root.x;
    if (this.panMode) ms = panFlightMs(ms, destX - from, 2.6); // #26-A 全景長衝鋒維持可跟隨速度
    const runCycle = runCycleFrames(new Set(Object.keys(f.frames))) as AnimFrame[]; // #26-A 巴頓4幀/其餘2幀相容
    if (Math.abs(destX - from) > 120) {
      this.atmosphere.dustBurst(f.root.x - (Math.sign(destX - from) || f.facing) * (f.mounted ? 80 : 30), f.groundY, Math.sign(destX - from) || f.facing, f.mounted ? 4 : 3, 0xa89880, 0.45, f.mounted ? 56 : 44);
      if (hoof && f.mounted) warAmbience.hoofbeats(f.terrainId, typeof hoof === 'number' ? hoof : 3, ms); // #16 馬蹄均勻展開配合衝刺時長
    }
    let last = -1; let lastFx = -1;
    const dir = Math.sign(destX - from) || f.facing;
    const camFrom = this.camX;
    await tween(ms, (t) => {
      const k = cameraFollowTo !== undefined ? modeBChargeEase(t) : easeIn(Math.min(1, t * 1.06)); // #16 B前段平穩提速、中後段全力加速
      f.root.x = from + (destX - from) * k;
      if (cameraFollowTo !== undefined) { // 鏡頭同步跟拍，敵人約半程滑進視野
        this.camX = camFrom + (cameraFollowTo - camFrom) * k;
        this.applyCamera();
      } else if (this.panMode && Math.abs(destX - from) > W * 0.4) { // #26-A Pan長衝鋒鏡頭平滑跟隨
        this.camX = panCamXAt(from, destX, k, W);
        this.applyCamera();
      }
      // 騎兵奔騰起伏曲線幅度大於步兵
      const gallop = Math.sin(t * Math.PI * Math.max(2, ms / 190));
      f.root.y = f.groundY - Math.abs(gallop) * (f.mounted ? MODE_B_GALLOP_BOB_PX : 7); // #17 騰躍5~7px
      const step = Math.floor(t * ms / (f.mounted ? MODE_B_RUN_FRAME_MS : 95)) % runCycle.length; // #26-A 4幀/2幀循環
      if (step !== last) {
        last = step; this.setFrame(f, runCycle[step]);
      }
      if (ghostColor !== undefined) { // #18 劍士衝刺2層青銀殘影alpha.24→0
        const gStep = Math.floor(t * ms / 72);
        if (gStep !== (this as any)._ghostStep) {
          (this as any)._ghostStep = gStep;
          this.afterimage(f, ghostColor, SWORD_FX.ghostAlphas[0], 300);
          const gx = f.root.x, gy = f.root.y;
          void wait(60).then(() => { const px = f.root.x, py = f.root.y; f.root.x = gx; f.root.y = gy; this.afterimage(f, ghostColor, SWORD_FX.ghostAlphas[1], 340); f.root.x = px; f.root.y = py; });
        }
      }
      const fxStep = Math.floor(t * ms / 55); // 騎兵揚塵45~65ms一團
      if (fxStep !== lastFx && Math.abs(destX - from) > 120) {
        lastFx = fxStep;
        // 速度線
        const line = softSprite(shardTex(), 0xffffff, 0, 0, 110 + Math.random() * 70, 6, .42);
        line.position.set(f.root.x - dir * (f.mounted ? 150 : 70), f.groundY - 46 - Math.random() * 150);
        line.scale.x = dir; line.blendMode = 'add'; this.behindFx.addChild(line); // #13 速度線在身後，不蓋本體
        void tween(190, (u) => { line.alpha = .42 * (1 - u); line.x -= dir * 70 * u; }).then(() => line.destroy());
        // 腳下揚塵：柔邊煙團邊擴大邊淡出約380ms
        this.atmosphere.dustBurst(f.root.x - dir * (f.mounted ? 95 : 30), f.groundY - 2, dir, f.mounted ? 2 : 2, 0xa89880, 0.45, f.mounted ? 56 : 44); // #13 馬蹄後方捲塵36~68px/450ms，衝鋒全程6~8團
      }
      if (f.mounted) { // #17 俯仰±0.03rad+動態拉伸，消除單幀滑行
        f.img.rotation = f.facing * (0.03 + gallop * MODE_B_GALLOP_PITCH_RAD);
        const sc = f.height / f.img.texture.height;
        f.img.scale.set(sc * this.signOf(f) * (1 + 0.025 * gallop), sc * (1 - 0.015 * gallop));
      } else f.img.rotation = f.facing * (Object.keys(f.frames).length <= 1 ? 0.13 : 0.05); // #23-A-Fix 立繪型（澪）衝刺前傾加深，非靜態平移
    });
    f.root.x = destX; f.root.y = f.groundY; f.img.rotation = 0;
    if (Math.abs(destX - from) > 120) this.atmosphere.dustBurst(destX - dir * (f.mounted ? 80 : 24), f.groundY, dir, 5, 0xa89880, 0.45, f.mounted ? 58 : 46); // 急停揚塵
    this.setFrame(f, 'idle');
  }

  /** #17 騎兵收招：四蹄著地煞滑20px+揚塵120ms回idle，絕不切recovery人立幀。 */
  private async mountedBrake(f: Fighter) {
    this.setFrame(f, 'idle'); f.img.rotation = 0; f.root.y = f.groundY;
    const fromX = f.root.x;
    this.atmosphere.dustBurst(fromX - f.facing * 90, f.groundY, f.facing, 6, 0xa89880, 0.5, 60);
    this.atmosphere.dustBurst(fromX + f.facing * 40, f.groundY, f.facing, 8, 0xb8a488, 0.55, 72); // 封板補丁 煞車土煙
    sonicCone(this.fx, fromX + f.facing * 70, f.groundY - 26, f.facing, 0xd8c8a8); // 錐形衝擊波
    await tween(MODE_B_BRAKE.ms, (t) => {
      f.root.x = fromX + f.facing * MODE_B_BRAKE.slidePx * easeOut(t);
      f.img.rotation = -f.facing * 0.02 * Math.sin(t * Math.PI);
    });
    f.root.y = f.groundY; f.img.rotation = 0; this.setFrame(f, 'idle');
  }

  /** 後跳回原位：小跳躍拋物線，禁止瞬移閃回。 */
  private async hopBack(f: Fighter, ms = 220) {
    const fromX = f.root.x;
    if (this.panMode) ms = panFlightMs(ms, f.homeX - fromX, 3.0); // #26-A 全景回位鏡頭回拉不瞬移
    // #18 根因修復：騎兵非擊殺收招後跳誤切dodge/recovery抬蹄人立幀→一律四蹄idle滑退
    if (f.mounted) this.setFrame(f, mountedRecoveryFrame());
    else this.setState(f, 'return', 'dodge');
    await tween(f.mounted ? Math.max(ms, 260) : ms, (t) => {
      f.root.x = fromX + (f.homeX - fromX) * (f.mounted ? smoothStep(t) : easeOut(t));
      if (this.panMode && Math.abs(f.homeX - fromX) > W * 0.4) { this.camX = panCamXAt(fromX, f.homeX, t, W); this.applyCamera(); } // 長回位才回拉，短位移鏡頭停守方側
      // #20 騎兵四蹄滑步退回（零騰空）；步兵小跳拋物線
      f.root.y = f.mounted ? f.groundY : f.groundY - Math.sin(t * Math.PI) * 44;
      f.img.rotation = -f.facing * Math.sin(t * Math.PI) * (f.mounted ? .02 : .06);
    });
    f.root.x = f.homeX; f.root.y = f.groundY; f.img.rotation = 0;
    this.setFrame(f, 'idle');
  }

  async playStrike(ev: StrikeEvent, units: Map<string, Unit>, onHp: (partialTargetHp?: number) => void) {
    const actor = this.fighters.get(ev.actorUid);
    const target = this.fighters.get(ev.targetUid);
    if (!actor || !target) return;
    this.busy = true; // #26-A 雙方全程alpha=1（Pan/同框皆同）
    const actorUnit = units.get(ev.actorUid);
    // 武器來源契約：優先事件記錄的實際裝備武器，無傳入退回當前裝備欄位（equippedWeapon），非背包第一項
    const weapon = (ev.attackerWeaponId ? this.data.weapons.get(ev.attackerWeaponId) : undefined)
      ?? (actorUnit ? equippedWeapon(this.data, actorUnit) : null) ?? undefined;
    const isMagic = !!weapon?.magic && weapon.type !== 'staff';
    const isBow = weapon?.type === 'bow';
    const isHeal = weapon?.type === 'staff';
    const isRanged = isRangedPresentation(this.battleDist, weapon ?? null)
      || thrownStrikePlan({ weaponId: weapon?.id, weaponType: weapon?.type, weaponRange: weapon?.range,
        weaponName: weapon?.name, magic: !!weapon?.magic, distance: this.battleDist }).forcedThrown; // #26-A6 距>=2投擲強制遠程Pan（普攻/反擊/追擊）
    const magicClose = isMagic && this.battleDist <= 1; // 貼臉魔法仍走法術分支，禁近戰斬弧
    const big = ev.crit || !!ev.skillName;
    this.atmosphere.setVignette(big || this.bossBattle ? VIGNETTE_STRENGTH.skill : VIGNETTE_STRENGTH.normal);
    const chestY = GROUND - 150;

    const visual = resolveMagicVisual({ weaponType: weapon?.type, weaponId: weapon?.id,
      weaponName: weapon?.name, skillName: ev.skillName, enemy: actor.unit.faction === 'enemy' }); // #25-A4 永不null（莉瑟遠程crash修復）
    const flashColor = magicFlashTransition(this.battleDist, isMagic) ? visual.flashColor : undefined; // C法術閃爆色
    const modeBStrike = this.cameraMode === 'B' && !this.modeBUsed && ev.actorUid === this.initialAttackerUid && !isRanged && !magicClose;
    if (modeBStrike) this.modeBUsed = true;
    // #26-A 近戰衝鋒必殺距>=2：保留Pan全景站位，衝鋒跨全景+鏡頭跟隨（廢同屏瞬移佈局/隱形敵）
    // #26-A6 距>=2飛投槍/手斧必殺非近戰衝鋒：走prepareRanged，投擲Pan跟鏡（普攻/反擊isRanged同路徑已確認）
    const thrownPlan = thrownStrikePlan({ weaponId: weapon?.id, weaponType: weapon?.type,
      weaponRange: weapon?.range, weaponName: weapon?.name, magic: !!weapon?.magic, distance: this.battleDist });
    const thrownSkill = !!ev.skillName && thrownPlan.forcedThrown; // 必殺/反擊/追擊同派發
    const meleeChargeSkill = !!ev.skillName && !isBow && !isMagic && !isHeal && !thrownSkill;
    if (meleeChargeSkill && this.panMode) {
      actor.root.alpha = 1; target.root.alpha = 1;
      actor.root.visible = true; target.root.visible = true;
      await this.panCameraTo(actor.root.x, 340); // 鏡頭先停衝鋒者側
    } else if (isRanged) await this.prepareRanged(actor, target, flashColor); // #26-A Pan遠攻：鏡頭停攻擊方側
    else { actor.root.alpha = 1; target.root.alpha = 1; actor.root.visible = true; target.root.visible = true; }
    // 必殺技走專屬 4 拍演出（Cut-in 已由 main 播完），不接普攻
    if (ev.skillName && !isHeal) {
      await this.playSkillStrike(actor, target, ev, weapon, onHp);
      await this.finishStrike(ev, actor, target);
      return;
    }

    if (!isRanged && !isHeal && !magicClose) {
      // 動作5拍①蓄力0.15s：後仰壓低＋傾斜壓縮伸展＋殘影（貼身追擊跳過人立蓄力，見quick分支）
      const quickPre = actor.mounted && !modeBStrike && quickThrust(true, Math.abs(actor.root.x - target.root.x), this.modeBClose);
      // #20 騎兵蓄力一律四蹄壓低前傾（idle），模式B起跑第1幀禁windup垂直人立閃現
      if (actor.mounted) this.setFrame(actor, 'idle');
      else if (!quickPre) this.setState(actor, 'charge');
      const isSword = weapon?.type === 'sword' && !actor.mounted;
      const isMio = actor.unit.charId === 'mio'; // #23-A-Final 澪已走8幀精靈，保留銀藍弧光與擊殺歸位
      // #19 普攻完全移除起手閃光（誤認必殺），直接俐落起跑月牙；閃光/戰氣只保留必殺
      await tween(quickPre ? 1 : STRIKE_RHYTHM.windupMs, (t) => {
        const k = easeOut(t);
        actor.root.x = actor.homeX - actor.facing * (isMio ? 42 : 24) * k; // 澪蓄力後拉加深
        actor.img.rotation = -actor.facing * (isMio ? .15 : .09) * k;
        const sc = actor.height / actor.img.texture.height;
        actor.img.scale.set(sc * this.signOf(actor) * (1 + .06 * k), sc * (1 - .12 * k));
        if (t > .55 && t < .62) this.afterimage(actor, 0x9fd8ff);
      });
      actor.img.rotation = actor.facing * .05;
      if (actor.mounted) sfx.horse(); else sfx.whoosh();
      const dashX = target.homeX - actor.facing * standoffPx({actorWidth:this.fighterWidth(actor),targetWidth:this.fighterWidth(target),actorMounted:actor.mounted,targetMounted:target.mounted,weaponType:weapon?.type});
      const quick = !modeBStrike && quickThrust(actor.mounted, Math.abs(actor.root.x - target.root.x), this.modeBClose);
      if (quick) {
        // #16 貼身迅捷突刺：壓肩收力120ms→前踏微衝38px→直接猛刺；不奔跑幀/不後撤/不大金光
        actor.img.rotation = actor.facing * .06;
        await wait(QUICK_THRUST.pressMs);
        const fromX = actor.root.x;
        const destX = fromX + actor.facing * QUICK_THRUST.lungePx;
        await tween(110, (t) => { actor.root.x = fromX + (destX - fromX) * easeOut(t); actor.root.y = actor.groundY - Math.sin(t * Math.PI) * 6; });
        actor.root.y = actor.groundY;
        void this.zoomTo(CAMERA_ZOOM.big, 180, (actor.root.x + target.root.x) / 2, this.chestY(target) - 30);
      } else if (modeBStrike || actor.mounted) { // #25-B 追擊/反擊騎兵共用長距離衝鋒路徑
        // #17 模式B：730ms高速貫穿+鏡頭78%跟隨（騎士畫面x65%→約50%），5拍漸快馬蹄
        const mid = (dashX + target.homeX) / 2;
        await this.runTo(actor, dashX, MODE_B_CHARGE_MS, 5, modeBChargeCamTo(this.camX, actor.root.x, dashX));
        void this.zoomTo(CAMERA_ZOOM.big, 200, mid, this.chestY(target) - 30);
      } else {
        void this.zoomTo(big ? CAMERA_ZOOM.big : CAMERA_ZOOM.normal, 300, (actor.homeX + target.homeX) / 2, this.chestY(target) - 30);
        await this.runTo(actor, dashX, big ? 300 : 340, true, undefined, isSword || isMio ? CRESCENT_WAVE.color : undefined); // #18 劍士/澪殘影衝刺
        this.setFrame(actor, 'windup');
        await wait(STRIKE_RHYTHM.strikeMs);
      }
      for (let gi = 0; gi < STRIKE_RHYTHM.ghostLayers; gi++) this.afterimage(actor, isMio ? CRESCENT_WAVE.color : 0x9fd8ff, STRIKE_RHYTHM.ghostAlphas[gi], 260 + gi * 60); // #25-B strike 2~3層殘影
      this.setFrame(actor, mountedStrikeFrame(actor.mounted, target.mounted, !!actor.frames.strike_low)); // #14 對步兵俯刺/對騎乘水平
      sfx.weapon(weapon?.type, !!weapon?.magic);
      if (weapon?.type === 'hammer') {
        // W3-03 槌類砸擊演出：地面震波環＋飛濺碎石＋重震動（WEAPON_STYLE 禁借斧弧光）
        this.hammerSmashFx(target.root.x, target.groundY, actor.facing);
      } else {
        this.slashArc(target.root.x - actor.facing * 42, this.chestY(target), actor.facing, big || isMio,
          isMio ? CRESCENT_WAVE.color : undefined); // 接觸點：受擊框邊緣；澪銀藍薙刀弧光
      }
      if (ev.hit) {
        if (ev.crit && ultStyleOf(this.data.characters.get(actor.unit.charId)).tier === 'generic') await this.genericCritFx(actor); // #25-A 雜魚暴擊無Cut-in
        if (actor.mounted) { // 封板補丁 騎兵命中煙塵煞車+錐形衝擊波+100ms頓幀
          this.atmosphere.dustBurst(target.root.x - actor.facing * 60, target.groundY, actor.facing, 8, 0xb8a488, 0.55, 72);
          sonicCone(this.fx, target.root.x - actor.facing * 30, target.groundY - 40, actor.facing, 0xd8c8a8);
        }
        await wait(actor.mounted ? 100 : modeBStrike ? MODE_B_HITSTOP_MS : STRIKE_RHYTHM.hitstopMs);
        this.onHit(actor, target, ev, big, onHp);
      } else {
        await wait(60);
        this.onMiss(target);
      }
      await wait(STRIKE_LOCK_MS); // #16 鎖定貫穿幀：火花/hitstop/傷害數字/受擊後才收槍，禁提早舉槍
      await wait(big ? 265 : 195);
      if (modeBStrike) this.settleModeBClose(actor, target); // 留近中距接反擊/追擊，不倒車
      if (!shouldRetreatAfterStrike(ev.targetHpAfter) && isMio) {
        // #23-A-Final 澪擊殺後先退回待機位再領EXP，禁停橋中央
        this.setFrame(actor, 'recovery'); actor.img.rotation = 0;
        await wait(130);
        await this.hopBack(actor, 220);
      } else if (!shouldRetreatAfterStrike(ev.targetHpAfter)) {
        if (actor.mounted) { // #26-A6 巴頓近戰recovery銜接：煞滑→idle收招→回home（finishStrike兜底）
          await this.mountedBrake(actor);
          const plan = mountedRecoveryPlan({ actorDead: actor.dead, displacedPx: actor.root.x - actor.homeX });
          this.setFrame(actor, plan.frame); actor.img.rotation = 0;
          if (plan.returnHome) await this.hopBack(actor, 220);
        } else { this.setFrame(actor, 'idle'); actor.img.rotation = 0; }
      } else if (actor.mounted) {
        await this.mountedBrake(actor);
        this.setFrame(actor, mountedRecoveryFrame()); // #26-A6 recovery(idle)→回位
        await this.hopBack(actor, 220); // 後跳至home
      } else {
        this.setFrame(actor, 'recovery');
        await wait(130);
        await this.hopBack(actor, 220);
      }
      await this.zoomTo(1, CAMERA_ZOOM.returnMs);
    } else {
      // #18 遠程：弓拉弓張力/法師詠唱儀式 → 釋放 → 投射 → 守方差異化命中
      this.setFrame(actor, 'windup');
      const archerTier = isBow ? resolveArcherTier({ crit: ev.crit }) : 'standard';
      void this.zoomTo(isMagic ? visual.zoom : ARCHER_FX.zoom[archerTier], 280, actor.root.x, this.chestY(actor) - 24);
      const mStyle0 = isMagic ? { ...magicProjectileStyle(weapon?.type, actor.unit.faction === 'enemy'),
        color: visual.color, radius: visual.radius } : undefined;
      if (isMagic) this.magicDimOn(false, visual); // #18 壓暗分級普.39/高階.50
      const staffX = actor.root.x + actor.facing * 62, staffY = actor.groundY - 205;
      const clearCharge = isMagic
        ? mageChargeFx(this.fx, actor.root.x, actor.groundY, staffX, staffY, visual!, 460) : null;
      if (isBow) { sfx.bowDraw(); sfx.bowString(); }
      else if (isMagic) sfx.magicCast(); // #19 魔王魂詠唱單發<=0.9s
      await tween(240, (t) => { // 蓄力傾斜壓縮
        actor.img.rotation = -actor.facing * .07 * easeOut(t);
        const sc = actor.height / actor.img.texture.height;
        actor.img.scale.set(sc * this.signOf(actor) * (1 + .04 * t), sc * (1 - .08 * t));
      });
      if (isBow) {
        // 拉滿弓弦停頓140ms：風絲匯聚箭頭＋箭尖白金星芒
        const tipX = actor.root.x + actor.facing * 66, tipY = actor.groundY - 168;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          trailDot(this.fx, tipX + Math.cos(a) * 66, tipY + Math.sin(a) * 44, 0xbfeaff, 20, 0.6);
        }
        await wait(ARCHER_FX.drawHoldMs - ARCHER_FX.drawTrembleMs > 0 ? 20 : 0);
        await this.bowDrawTremble(actor); // +120ms抖動箭尖聚光
      }
      if (isMagic) { // 紋章震開衝擊光環後釋放
        expandRing(this.fx, staffX, staffY, visual.color, 74, 74, 380, 0.85);
        await wait(150);
      }
      this.setFrame(actor, 'strike');
      clearCharge?.();
      if (isBow) {
        this.bowRecoil(actor);
        sfx.arrowRelease(archerTier === 'pierce');
        // 放箭破風橢圓環＋弦震微光
        expandRing(this.fx, actor.root.x + actor.facing * 58, actor.groundY - 168, ARCHER_FX.sonicRingColor, 30, 52, 340, 0.9); // 放箭破風環銀白
        starFlare(this.fx, actor.root.x + actor.facing * 52, actor.groundY - 168, 0xbfeaff, 0.5, 220);
      }
      const thrown = resolveThrownWeapon(weapon?.id, weapon?.type, { range: weapon?.range, magic: !!weapon?.magic, name: weapon?.name }); // #26-A6 通用1-2格投擲
      // #23-A-Fix 薙刀等近戰1-2武器2格：銀藍月牙劍氣＋揮斬前傾，人物保持顯示（禁白箭/消失）
      const crescent = rangedStrikeKind(weapon, thrown) === 'crescent' && !isHeal;
      const projColor = mStyle0 ? mStyle0.color : isHeal ? 0x7dff9a : crescent ? CRESCENT_WAVE.color : 0xeaf6ff;
      const skyStrike = isSkyStrikeMagic(visual?.element, this.battleDist); // #22-v3 雷/光天降刪水平球
      if (thrown || crescent) sfx.whoosh();
      if (crescent) { // #26-A 月牙劍氣全景飛行，雙方alpha=1
        actor.root.alpha = 1; target.root.alpha = 1;
        const ax0 = actor.root.x;
        this.afterimage(actor, CRESCENT_WAVE.color, .4, 320); // 揮刀殘影（起手）
        await tween(170, (t) => { const k = easeOut(t);
          actor.root.x = ax0 + actor.facing * 52 * k; actor.img.rotation = actor.facing * 0.16 * k;
          if (t > .45 && t < .55) this.afterimage(actor, CRESCENT_WAVE.color, .3, 300); });
        this.slashArc(actor.root.x + actor.facing * 66, this.chestY(actor), actor.facing, false, CRESCENT_WAVE.color);
      }
      // #26-A 投射物全程飛行（弓拉弦/手斧旋轉/魔法軌跡保留），鏡頭平滑跟隨至守方；反擊同路徑回拉
      if (!skyStrike) await this.projectile(actor, target, projColor, isBow, false, mStyle0, magicClose, visual, thrown ?? undefined, crescent, ev.hit);
      await this.transitionToTarget(actor, target, flashColor); // 天降魔法在此Pan至守方；一般投射已抵達為no-op
      if (isHeal) {
        this.sparks(actor.root.x, chestY, 0x7dff9a, 12);
        if (ev.healed) this.floatText(actor.root.x, GROUND - 270, `+${ev.healed}`, 44, 0x7dff9a);
        onHp();
      } else if (ev.hit) {
        if (isMagic) {
          void this.zoomTo(visual.zoom, 160, target.root.x, this.chestY(target) - 20);
          await elementBurst(this.fx, visual!, target.root.x - actor.facing * 14, target.groundY, actor.facing);
          if (visual.element === 'thunder') await this.thunderFlash();
          sfx.elementHit(visual.element);
          this.shake(visual.tier === 'basic' ? 4 : 6, 240);
          await wait(70); // hitstop後跳傷
        } else if (isBow) {
          sonicCone(this.fx, target.root.x - actor.facing * 20, this.chestY(target), actor.facing, ARCHER_FX.sonicRingColor, archerTier === 'pierce');
          sfx.arrowPierce(archerTier === 'pierce');
          void this.zoomTo(ARCHER_FX.zoom[archerTier], 160, target.root.x, this.chestY(target) - 20);
          await wait(ARCHER_FX.hitstopMs[archerTier]);
        } else { await wait(80); if (crescent) { this.slashArc(target.root.x - actor.facing * 30, this.chestY(target), actor.facing, false, CRESCENT_WAVE.color); this.sparksDir(target.root.x - actor.facing * 22, this.chestY(target), actor.facing, CRESCENT_WAVE.color, 20); } else if (thrown) this.sparksDir(target.root.x - actor.facing * 22, this.chestY(target), actor.facing, 0xcfe0ee, 20); } // #25-B 手斧銀色火花禁發黃
        this.onHit(actor, target, ev, big, onHp);
      } else this.onMiss(target);
      await wait(420);
      if (isMagic) this.magicDimOff(); // 280ms淡回
      await this.zoomTo(1, CAMERA_ZOOM.returnMs);
      this.setFrame(actor, 'recovery');
      await wait(140);
      this.setFrame(actor, 'idle');
    }

    await this.finishStrike(ev, actor, target);
  }

  private async finishStrike(ev: StrikeEvent, actor: Fighter, target: Fighter) {
    if (this.pendingMiss) await this.pendingMiss; // #22-v3 等閃避完整滑回，禁雙tween搶座標跳一小步
    const chestY = GROUND - 150;
    // #20 收招平順滑回home（MISS/擊退後禁瞬移一小步）
    if (Math.abs(target.root.x - target.homeX) > 2 && target.root.alpha > 0) {
      const tx0 = target.root.x;
      await tween(220, (t) => { target.root.x = tx0 + (target.homeX - tx0) * smoothStep(t); });
    }
    target.root.x = target.homeX; target.root.y = target.groundY;
    // #26-A 可見度契約：結算/EXP雙方alpha=1（Pan鏡頭停守方側，不藏人、不瞬移）
    const applyAlpha = () => {
      if (!target.dead) target.root.alpha = 1;
      if (!actor.dead) actor.root.alpha = 1;
    };
    if (returnStateAfterStrike({ actorDead: actor.dead, displacedPx: actor.root.x - actor.homeX }) === 'return-home')
      await this.hopBack(actor, 220); // #25-A4 回位狀態機：存活位移一律回home
    applyAlpha();
    this.dip.alpha = 0;
    if (!target.dead) this.setFrame(target, 'idle');

    if (ev.targetHpAfter <= 0 && !target.dead) {
      // #19 具名角色遺言：停瀕死半透明→藏HUD/duck/遺言（main）→點完才消散/EXP/勝敗
      if (this.onDeathQuote) {
        this.setFrame(target, target.mounted ? 'idle' : 'hurt');
        const prevAlpha = target.root.alpha;
        if (prevAlpha > 0) { target.root.alpha = 0.82; target.img.tint = 0xbbbccc; }
        await this.onDeathQuote(target.unit);
        target.img.tint = 0xffffff;
        if (prevAlpha > 0) target.root.alpha = 1;
      }
      target.dead = true;
      sfx.death();
      this.setFrame(target, target.mounted ? 'idle' : 'hurt'); // #16 騎兵陣亡四蹄著地消散，禁人立定格
      const allyNamedDeath = target.unit.faction === 'player' && !!deathQuoteFor(target.unit);
      // #20 我方具名：柔和銀白微光粒消散650ms；敵方維持紫芒480ms
      this.sparks(target.root.x, chestY, allyNamedDeath ? 0xe8f0ff : 0xc06aff, allyNamedDeath ? 26 : 18);
      const wasVisible = target.root.alpha > 0;
      if (wasVisible) { // #13 擊殺閃白頓幀
        target.img.alpha = .35;
        await wait(90);
        target.img.alpha = 1;
        for (let i = 0; i < (allyNamedDeath ? 22 : 14); i++)
          this.risingSpark(target.root.x + (Math.random() - .5) * 110, target.groundY - Math.random() * 60,
            allyNamedDeath ? 0xe8f0ff : 0x9feaff); // 向上飄散微光（我方銀白）
      }
      await tween(allyNamedDeath ? ALLY_DEATH_BGM.dissolveMs : 480, (t) => { // 消散：我方650/敵方480ms
        target.root.alpha = wasVisible ? 1 - t : 0;
        target.root.y = target.groundY + t * 16;
        target.img.rotation = target.facing * t * 0.5;
        target.img.tint = 0x9999aa;
      });
      target.root.alpha = 0;
      // #15-v2 模式C擊殺留白：留在守方空戰場淡出結算EXP，攻方絕不瞬移進錯地形/不切回
      applyAlpha();
    }
    // #26-A2 遠程擊殺：消散後300ms平滑回鏡至擊殺者側，再進結算（EXP），禁停守方空場/瞬移
    if (this.panMode && this.battleDist >= 2 && ev.targetHpAfter <= 0 && target.dead)
      await this.panCameraTo(actor.homeX, RANGED_KILL_RETURN_MS);
    if (this.cameraMode === 'B') { this.camZoom = 1; this.shakeX = 0; this.shakeY = 0; this.applyCamera(); } // B原地領EXP，鏡頭留接觸中點
    else this.resetCamera(); // 結算鏡頭歸零
    this.flash.alpha = 0;
    this.atmosphere.setVignette(this.bossBattle ? VIGNETTE_STRENGTH.boss : VIGNETTE_STRENGTH.normal); // #22-v8 暗角減40%
    restoreBgm(400);
    this.busy = false;
    await wait(140);
  }


  /** #18 神聖治癒：高舉法杖祈禱→杖尖十字聖芒→雙層聖陣＋天降光柱＋螺旋光羽→滾動回血。 */
  async playHeal(targetUid: string, healerUid: string, amount: number, onHp: () => void, critHeal = false,
    opts?: { distance?: number; weaponId?: string; weaponName?: string; skillName?: string; healTier?: 'standard' | 'ranged' }) {
    const target = this.fighters.get(targetUid);
    const healer = this.fighters.get(healerUid);
    if (!target || !healer) return;
    this.busy = true;
    const healTier = critHeal ? resolveHealTier({ distance: opts?.distance ?? this.battleDist,
      weaponId: opts?.weaponId, weaponName: opts?.weaponName, skillName: opts?.skillName ?? '聖光奇蹟' })
      : (opts?.healTier ?? resolveHealTier({ distance: opts?.distance ?? this.battleDist,
        weaponId: opts?.weaponId, weaponName: opts?.weaponName, skillName: opts?.skillName })); // #22-v11 派發快照 tier 優先
    // 雙人同框穩站（進場已淡入/輕步定位），全程alpha=1
    healer.root.alpha = 1; target.root.alpha = 1;
    healer.root.x = healer.homeX; target.root.x = target.homeX;
    healer.root.y = healer.groundY; target.root.y = target.groundY;
    // 全程高舉法杖祈禱姿態，移除前弓步平指攻擊幀
    this.setFrame(healer, HEAL_POSE_FRAME);
    healer.img.rotation = -healer.facing * 0.03;
    this.dimOn(HEAL_FX.dimColor, HEAL_FX.dimAlpha, 260); // 暖金柔暗幕18~24%
    sfx.harpArp(); // 豎琴上行琶音
    const staffX = healer.root.x + healer.facing * 46, staffY = healer.groundY - 238;
    // 段一~450ms：杖尖十字聖芒＋兩道擴散聖環＋杖身金光粉飄落
    starFlare(this.fx, staffX, staffY, 0xffd76a, 1.05, HEAL_FX.flareMs + 160);
    expandRing(this.fx, staffX, staffY, 0xffe9a8, 52, 52, 520, 0.85);
    void wait(150).then(() => expandRing(this.fx, staffX, staffY, 0xffd76a, 78, 78, 560, 0.7));
    for (let i = 0; i < 18; i++) {
      const s = softSprite(softDiscTex(), i % 2 ? 0xffd76a : 0xffffff,
        staffX + (Math.random() - 0.5) * 70, staffY + Math.random() * 40, 15, 15, 0.85);
      this.fx.addChild(s);
      const x0 = s.x, y0 = s.y;
      void tween(HEAL_FX.flareMs + 200, (t) => {
        s.position.set(x0 + Math.sin(t * 6 + i) * 12, y0 + t * 130);
        s.alpha = 0.85 * (1 - t);
      }).then(() => s.destroy());
    }
    await wait(HEAL_FX.flareMs);
    // #22-v11 ranged 真切鏡：暖金光爆全屏→施法者退場、目標置中承接天降聖光柱（非同屏站位）
    const rangedCut = healTier === 'ranged';
    if (rangedCut) {
      this.flash.clear().rect(-W * .2, -H * .2, W * 2.4, H * 1.4).fill({ color: 0xffe9a8, alpha: 1 });
      this.flash.alpha = 0;
      await tween(180, (t) => { this.flash.alpha = 0.92 * t; });
      healer.root.alpha = 0; target.root.x = W / 2;
      await tween(220, (t) => { this.flash.alpha = 0.92 * (1 - t); });
      this.flash.alpha = 0;
    }
    // 段二~950ms：雙層旋轉聖陣（騎兵放大包覆全馬）＋GodRay＋螺旋光羽
    sfx.windChime(); // 神聖風鈴共鳴，無戰場鼓底噪
    if (critHeal) sfx.holy(); else sfx.heal();
    const rx = target.mounted ? 205 : 104;
    doubleSeal(this.fx, target.root.x, target.groundY, rx, 0xffd76a, 0xfff6d8, HEAL_FX.pillarMs + 240);
    godRay(this.fx, target.root.x, target.groundY, target.mounted ? 300 : 196, 0xffdf8a, HEAL_FX.pillarMs + 160);
    spiralFeathers(this.fx, target.root.x, target.groundY, rx, 0xffd76a, HEAL_FX.feathers, HEAL_FX.pillarMs);
    if (healTier === 'ranged') { // #22遠癒之杖距>=2：暖金光爆切鏡＋遠距天降聖光柱（加寬GodRay+全屏暖閃）
      starFlare(this.fx, target.root.x, target.groundY - 170, 0xffd76a, 1.45, 620);
      godRay(this.fx, target.root.x, target.groundY, 340, 0xffe9a8, HEAL_FX.pillarMs + 220);
      this.flash.clear().rect(-W * .2, -H * .2, W * 2.4, H * 1.4).fill({ color: 0xffdf8a, alpha: 1 });
      void tween(420, (t) => { this.flash.alpha = 0.55 * Math.sin(Math.min(1, t * 1.2) * Math.PI); })
        .then(() => { this.flash.alpha = 0; });
    }
    void this.zoomTo(HEAL_FX.zoom, 520, target.root.x, this.chestY(target) - 16); // 柔和聚焦1.05零震動
    // 目標暖白光邊~350ms（剪影add脈動）
    const edge = new Sprite(target.img.texture);
    edge.anchor.set(.5, 1); edge.position.set(target.root.x, target.root.y);
    edge.scale.copyFrom(target.img.scale); edge.tint = 0xfff2c8; edge.alpha = 0; edge.blendMode = 'add';
    this.fx.addChild(edge);
    void tween(HEAL_FX.whiteEdgeMs + 320, (t) => {
      edge.alpha = 0.62 * Math.sin(Math.min(1, t * 1.1) * Math.PI);
      const sc = target.height / target.img.texture.height;
      edge.scale.set(sc * this.signOf(target) * (1 + t * 0.035), sc * (1 + t * 0.035));
    }).then(() => edge.destroy());
    await wait(430);
    onHp(); // 滾動回血條（420ms）與光柱高潮同步
    if (critHeal) {
      this.floatText(W / 2, 196, 'CRITICAL HEAL', 54, 0xffd23c, true);
      this.floatText(target.root.x, target.groundY - 300, `+${amount}`, 88, 0xffd23c);
    } else {
      // 翠綠+N帶金白光暈（底層金字微放大襯光）
      this.floatText(target.root.x, target.groundY - 288, `+${amount}`, 64, 0xffd76a);
      this.floatText(target.root.x, target.groundY - 288, `+${amount}`, 58, 0x4dff88);
    }
    restoreBgm(400);
    await wait(HEAL_FX.pillarMs - 430 + 180);
    this.magicDimOff(HEAL_FX.dimFadeOutMs); // 結尾300ms淡回原亮度
    await this.zoomTo(1, 320);
    healer.img.rotation = 0;
    this.setFrame(healer, 'idle'); // 祈禱姿態平順回站姿，禁recovery前戳
    this.setFrame(target, 'idle');
    healer.root.x = healer.homeX; target.root.x = target.homeX; // ranged 切鏡後還原站位
    healer.root.alpha = 1; target.root.alpha = 1; this.dip.alpha = 0;
    this.busy = false;
    await wait(160);
  }

  private onHit(actor: Fighter, target: Fighter, ev: StrikeEvent, big: boolean,
    onHp: (partialTargetHp?: number) => void,
    opts?: { damageShown?: number; showCrit?: boolean; hpAfter?: number; knockback?: number; gold?: boolean; floatDx?: number; floatDy?: number; hitKind?: 'sword' | 'lance' | 'axe' | 'hammer' | 'bow' | 'magic' }) {
    const guarded = !!ev.guardSkillName;
    const wep = ev.attackerWeaponId ? this.data.weapons.get(ev.attackerWeaponId) : equippedWeapon(this.data, actor.unit);
    const hitKind: 'sword' | 'lance' | 'axe' | 'hammer' | 'bow' | 'magic' = opts?.hitKind
      ?? (wep?.magic || wep?.type === 'fire' || wep?.type === 'thunder' || wep?.type === 'wind' || wep?.type === 'dark' || wep?.type === 'light' ? 'magic'
        : wep?.type === 'bow' ? 'bow'
        : wep?.type === 'hammer' ? 'hammer'
        : wep?.type === 'axe' ? 'axe'
        : wep?.type === 'lance' ? 'lance'
        : 'sword');
    // #20 盾標籤/傷害同速上飄、gap56、盒永不交集（舊版數字追上標籤疊字）
    const labelLayout = guarded ? skillLabelLayout(this.floatBaseY(target, opts?.floatDy ?? 0)) : null;
    if (guarded) { sfx.guard(); this.guardDome(target, actor.facing);
      // #22護身符：金光標籤「護身符發動！」＋護盾碎裂金光（跳過遺言/哀傷/退場由結算保證hp=1）
      if (ev.charmTriggered) { starFlare(this.fx, target.root.x, this.chestY(target), 0xffd76a, 1.3, 560);
        expandRing(this.fx, target.root.x, this.chestY(target), 0xffd76a, 92, 92, 520, 0.95);
        this.sparksDir(target.root.x, this.chestY(target), actor.facing, 0xffd76a, 22); }
      this.floatText(target.root.x + (opts?.floatDx ?? 0), labelLayout!.labelY, ev.charmTriggered ? '「護身符發動！」' : `🛡 ${ev.guardSkillName}`, ev.charmTriggered ? 40 : 34, ev.charmTriggered ? 0xffd76a : 0x9fe0ff, false, { risePx: labelLayout!.risePx }); }
    if (ev.effective) this.floatText(target.root.x, (labelLayout?.labelY ?? this.floatBaseY(target)) - 52, '特效', 38, 0xffd76a, true); // #22受擊特效徽章
    if (guarded) {
      sfx.impact(big, 0.35);
    } else if (hitKind === 'bow') {
      duck(0.42, 260); // 弓箭命中已由 sfx.arrowPierce() 播放低沉箭矢貫入音，禁疊金屬 clash/impact
    } else if (hitKind === 'magic') {
      // 魔法命中已由 sfx.elementHit() 播放元素音，禁疊金屬 clash/impact
    } else if (hitKind === 'hammer' || hitKind === 'axe') {
      sfx.impact(true, 0.80); // 鈍器／重斧採低沉重擊，不播尖銳劍鐵 clash
    } else if (hitKind === 'lance') {
      sfx.impact(big, 0.74); // 槍刺採俐落穿擊，與劍斬區隔
    } else {
      sfx.clash();
      sfx.impact(big, 0.74); // 劍刃交鋒保留柔和化金屬交擊＋溫潤打擊
    }
    if (ev.crit && opts?.showCrit !== false) { sfx.critBoom(); sfx.crit(); this.floatText(this.screenCenterWorldX(), 170, 'CRITICAL', 52, 0xffd23c, true); } // #26-A Pan置中=鏡頭中心；#18 clamp至HUD下緣24px以下
    if (big) restoreBgm(400); // Cut-in ducking 命中後0.4s恢復
    this.shake(big ? 5 : 4, big ? 300 : 220); // 微震 4~6px 衰減
    this.sparksDir(target.root.x - actor.facing * 38, this.chestY(target), actor.facing, ev.crit ? 0xffd23c : 0xffe9a8, big ? 26 : 15); // 接觸點火花
    this.atmosphere.dustBurst(target.root.x, target.groundY, actor.facing, 5, 0xa89880, 0.42, 48); // 受擊滑退揚塵
    if (big || ev.crit) this.atmosphere.debris(target.root.x - actor.facing * 38, this.chestY(target), actor.facing);
    this.setState(target, 'hurt');
    const tx = target.root.x;
    void tween(380, (t) => {
      target.img.tint = t < 0.045 ? 0xffffff : 0xffffff; target.img.alpha = t < 0.045 ? .55 : 1; // 閃白1幀
      // 擊退後平順滑回home（末段混入home偏移，禁then瞬移）
      target.root.x = Math.max(96, Math.min(this.worldWidth() - 96, // #26-A Pan世界寬2W擊退clamp
        tx + actor.facing * Math.sin(Math.min(1, t * 1.2) * Math.PI) * (opts?.knockback ?? (big ? 42 : 28))
        + (target.homeX - tx) * easeOut(t)));
      target.img.rotation = actor.facing * Math.sin(t * Math.PI) * 0.13; // 大後仰
    }).then(() => { target.img.tint = 0xffffff; target.img.alpha = 1; target.img.rotation = 0; target.root.x = target.homeX; });
    this.floatText(target.root.x + (opts?.floatDx ?? 0),
      labelLayout ? labelLayout.damageY : this.floatBaseY(target, opts?.floatDy ?? 0),
      String(opts?.damageShown ?? ev.damage), ev.crit || opts?.gold ? 84 : 62,
      ev.crit || opts?.gold ? 0xffd23c : 0xffffff, false,
      labelLayout ? { risePx: labelLayout.risePx } : undefined);
    onHp(opts?.hpAfter);
    if (ev.healed) this.floatText(actor.root.x, GROUND - 270, `+${ev.healed}`, 44, 0x7dff9a);
  }

  /** 盾之守護：舉盾格擋＋藍金光罩彈開 */
  private guardDome(target: Fighter, facing: number) {
    this.setFrame(target, target.mounted ? 'idle' : 'windup'); // #16 騎兵格擋/受擊四蹄著地，禁人立；步兵舉盾
    const dome = new Graphics()
      .arc(0, 0, 86, facing > 0 ? Math.PI * .62 : -Math.PI * .38, facing > 0 ? Math.PI * 1.38 : Math.PI * .38)
      .stroke({ width: 6, color: 0x54c8ff, alpha: .95 })
      .arc(0, 0, 72, facing > 0 ? Math.PI * .62 : -Math.PI * .38, facing > 0 ? Math.PI * 1.38 : Math.PI * .38)
      .stroke({ width: 3, color: 0xffd76a, alpha: .95 });
    dome.position.set(target.root.x, GROUND - 138); dome.blendMode = 'add'; dome.scale.set(.6);
    this.fx.addChild(dome);
    this.sparksDir(target.root.x - facing * 70, GROUND - 150, -facing, 0x9fe0ff, 18);
    void tween(520, (t) => {
      dome.scale.set(.6 + easeOut(Math.min(1, t * 2.4)) * .5);
      dome.alpha = t < .6 ? 1 : 1 - (t - .6) / .4;
    }).then(() => dome.destroy());
  }
  /** 方向性火花：沿命中方向放射短線 */
  private sparksDir(x: number, y: number, dir: number, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const ang = (dir > 0 ? 0 : Math.PI) + (Math.random() - .5) * 1.7;
      const len = 8 + Math.random() * 15;
      const g = new Graphics().moveTo(0, 0).lineTo(Math.cos(ang) * len, Math.sin(ang) * len)
        .stroke({ width: 2.2, color: i % 3 === 0 ? 0xffffff : color, alpha: .95 });
      g.position.set(x, y); g.blendMode = 'add'; this.fx.addChild(g);
      const dist = 34 + Math.random() * 78;
      void tween(280 + Math.random() * 150, (t) => {
        g.position.set(x + Math.cos(ang) * dist * easeOut(t), y + Math.sin(ang) * dist * easeOut(t) + t * t * 40);
        g.alpha = 1 - t;
      }).then(() => g.destroy());
    }
  }

  private onMiss(target: Fighter) {
    stopMagicCast(); // #19 法術MISS瞬間停詠唱不殘響
    sfx.miss();
    // #18 劍士閃避：原地淡銀殘影160ms＋腳底小風煙
    if (target.unit.classId === 'lord' || target.unit.charId === 'kai') {
      this.afterimage(target, 0xcfe8ff, 0.34, SWORD_FX.dodgeGhostMs);
      expandRing(this.fx, target.root.x, target.groundY + 2, 0xbfe6ff, 56, 14, 300, 0.55);
    }
    // #19 騎兵閃避四蹄idle微後退側閃，禁dodge人立幀；步兵維持輕巧側滑
    if (target.mounted) this.setFrame(target, mountedDodgeFrame());
    else this.setState(target, 'dodge');
    const tx = target.root.x;
    this.pendingMiss = tween(target.mounted ? 420 : 360, (t) => {
      // #22-v3 閃避後smoothStep滑回home（末端速度→0），收idle禁瞬移跳動
      target.root.x = tx - target.facing * Math.sin(t * Math.PI) * (target.mounted ? 42 : 64)
        + (target.homeX - tx) * smoothStep(t);
      target.root.y = target.groundY - (target.mounted ? 0 : Math.sin(t * Math.PI) * 30);
      if (target.mounted) target.img.rotation = target.facing * Math.sin(t * Math.PI) * 0.04;
    }).then(() => { target.root.x = target.homeX; target.root.y = target.groundY; target.img.rotation = 0; target.root.alpha = target.dead ? target.root.alpha : 1; if (!target.dead) this.setFrame(target, 'idle'); this.pendingMiss = null; });
    this.floatText(target.root.x, GROUND - 275, 'MISS', 40, 0xbfe6ff, true);
  }

  // ===== 必殺技 4 拍演出：①Cut-in(main) ②蓄力0.35s ③專屬動作0.4~0.6s ④命中頓幀100ms後才跳傷 =====
  private async playSkillStrike(actor: Fighter, target: Fighter, ev: StrikeEvent,
    weapon: ReturnType<GameData['weapons']['get']>, onHp: (partialTargetHp?: number) => void) {
    // #26-A6 kind純函式判定：距>=2飛投槍/手斧='thrown'遠程投擲（舊lance/cavalier→knight貼臉根因已除）
    const kind: SkillKind = resolveSkillKind({ weaponId: weapon?.id, weaponType: weapon?.type,
      weaponRange: weapon?.range, weaponName: weapon?.name,
      magic: !!weapon?.magic, classId: actor.unit.classId, distance: this.battleDist });
    const thrownKind = kind === 'thrown'
      ? resolveThrownWeapon(weapon?.id, weapon?.type, { range: weapon?.range, magic: !!weapon?.magic, name: weapon?.name }) : null;
    const visual = resolveMagicVisual({ weaponType: weapon?.type, weaponId: weapon?.id,
      weaponName: weapon?.name, skillName: ev.skillName, enemy: actor.unit.faction === 'enemy' });
    const hero = heroSkillPlan(actor.unit.charId, ev.skillName); // #24-C 四人澪標準三段
    const color = hero ? hero.color : kind === 'archer' || kind === 'thrown' ? 0xffd76a : kind === 'sword' ? 0x54c8ff
      : kind === 'knight' ? 0xffd76a : visual.color;
    this.lastWeaponType = weapon?.type ?? '';
    // #26-A tier/ult自動偵測：5/4幀=S、3/2幀=A（ultSequence實際存在幀）、0~1幀=none基礎8幀+特效降級（現有角色行為不變）
    const available = new Set(Object.keys(actor.frames));
    const ultTier = detectUltTier(available);
    actor.ultSeq = ultSequence(available) as AnimFrame[];
    actor.ultActive = ultTier !== 'none';
    actor.ultStrikeCount = 0;
    if (actor.ultActive && actor.ultSeq.includes('ult_pose')) { this.setFrame(actor, 'ult_pose'); await wait(160); } // pose定格後進蓄力（ult_windup）
    if (kind !== 'thrown' && mioSkillPlan(actor.unit.charId, ev.skillName)) { // #23-C 澪專屬三段必殺（#26-A6 thrown優先，禁貼臉）
      await this.skillMioMoon(actor, target, ev, onHp);
      this.magicDimOff();
      actor.img.rotation = 0;
      actor.root.alpha = 1; if (!target.dead) target.root.alpha = 1; // #26-A 全程alpha=1
      if (shouldRetreatAfterStrike(ev.targetHpAfter) && Math.abs(actor.root.x - actor.homeX) > 4) { await wait(90); await this.hopBack(actor, 210); }
      else { actor.root.y = actor.groundY; this.setFrame(actor, 'idle'); }
      actor.ultActive = false;
      await this.zoomTo(1, CAMERA_ZOOM.returnMs);
      return;
    }
    if (kind !== 'thrown' && ultStyleOf(this.data.characters.get(actor.unit.charId)).tier === 'boss') { await this.skillBossCrush(actor, target, ev, onHp); this.magicDimOff(); actor.img.rotation = 0; // #26-A6 boss距2投擲亦走thrown
      if (shouldRetreatAfterStrike(ev.targetHpAfter) && Math.abs(actor.root.x - actor.homeX) > 4) { await wait(90); await this.hopBack(actor, 210); }
      else { actor.root.y = actor.groundY; this.setFrame(actor, 'idle'); }
      actor.ultActive = false;
      await this.zoomTo(1, CAMERA_ZOOM.returnMs); return; }
    if (hero) this.dimOn(hero.dimColor, hero.dimAlpha, 120); // #24-C 階段1暗場40%（蓄力幀250ms規格，skillCharge pose同步）
    const orb = await this.skillCharge(actor, kind, color, visual, Math.abs(actor.root.x - target.root.x) < 260 || this.modeBClose,
      shouldShowChantBanner(this.data.characters.get(actor.unit.charId), ev.cutIn)); // 第2拍；#26-A6 chant僅無Cut-in
    if (kind === 'thrown' && thrownKind) await this.skillThrown(actor, target, ev, color, onHp, thrownKind);
    else if (kind === 'archer') await this.skillArcher(actor, target, ev, color, orb, onHp);
    else if (kind === 'sword') await this.skillSword(actor, target, ev, color, onHp);
    else if (kind === 'knight') await this.skillKnight(actor, target, ev, color, onHp);
    else await this.skillMage(actor, target, ev, color, orb, onHp, visual);
    orb?.destroy();
    this.magicDimOff();
    if (this.cameraMode === 'B' && actor.unit.uid === this.initialAttackerUid) this.settleModeBClose(actor, target);
    // 收勢：禁止瞬移回 homeX；位移者短暫收招後後跳/滑步回位（160~240ms）
    actor.img.rotation = 0;
    actor.root.alpha = 1; if (!target.dead) target.root.alpha = 1; // #26-A 全程alpha=1
    if (shouldRetreatAfterStrike(ev.targetHpAfter) && Math.abs(actor.root.x - actor.homeX) > 4) { await wait(90); await this.hopBack(actor, 210); } // #16 擊殺不倒車
    else { actor.root.y = actor.groundY; this.setFrame(actor, 'idle'); }
    actor.ultActive = false; // 必殺幀派發結束，普攻/反擊回基礎幀
    await this.zoomTo(1, CAMERA_ZOOM.returnMs);
  }

  /** #20 咒文捲軸橫幅（DOM/CSS）：深色羽化緞帶＋細金線＋菱形法印＋襯線明體漸層字，
   *  中央展開180ms、字距.06→.22em、流光掃字，總950ms淡散；固定安全區不壓HUD。 */
  private showChantBanner(text: string, visual: MagicVisual) {
    const el = document.getElementById('chant-banner');
    if (!el) return;
    const st = CHANT_STYLE[visual.element];
    el.className = `chant-banner chant-${visual.element}`;
    el.style.setProperty('--chant-ribbon', st.ribbon);
    el.style.setProperty('--chant-glow', st.glow);
    el.style.setProperty('--chant-from', st.textFrom);
    el.style.setProperty('--chant-to', st.textTo);
    el.style.setProperty('--chant-seal', st.seal);
    el.innerHTML = `<i class="chant-seal left"></i><span class="chant-text">${text}</span><i class="chant-seal right"></i><i class="chant-shine"></i>`;
    el.style.display = 'flex';
    el.classList.remove('chant-play'); void el.offsetWidth; el.classList.add('chant-play');
    window.setTimeout(() => { el.style.display = 'none'; el.classList.remove('chant-play'); }, CHANT_FX.totalMs);
  }
  /** 第2拍 蓄力 0.35s：專屬架勢＋腳下光圈＋聚集粒子＋鏡頭 Zoom-in；回傳能量光球（弓/法） */
  private async skillCharge(actor: Fighter, kind: SkillKind, color: number, visual?: MagicVisual, closeRange = false, showChant = true): Promise<Graphics | null> {
    sfx.charge(); if (kind==='archer') sfx.bowDraw(); if (kind==='knight') sfx.horse();
    // #20 騎兵必殺蓄力一律四蹄踏地微壓身（idle），貼身/模式B起跑皆禁windup人立；#26-A有ult_windup幀則播專屬蓄力
    // #26-A6 thrown騎兵（巴頓飛槍）同理四蹄idle壓身蓄力，步兵手斧windup舉斧
    if (((kind === 'knight' && actor.mounted) || (kind === 'thrown' && actor.mounted)) && !actor.ultSeq.includes('ult_windup')) this.setFrame(actor, 'idle');
    else this.setFrame(actor, 'windup');
    const cx = actor.homeX;
    // 腳下塵土與流光線（拔白色同心圓）
    for (let i = 0; i < 14; i++) {
      const d = new Graphics().circle(0, 0, 3 + Math.random() * 5).fill({ color: 0xcbb98a, alpha: .5 });
      d.position.set(cx + (Math.random() - .5) * 130, actor.groundY - 2); this.fx.addChild(d);
      void tween(460, (u) => { d.y -= 1.4; d.alpha = .5 * (1 - u); d.scale.set(1 + u * .8); }).then(() => d.destroy());
      const line = softSprite(shardTex(), color, 0, 0, 90 + Math.random() * 80, 6, .55);
      line.position.set(cx - actor.facing * (40 + Math.random() * 70), actor.groundY - 30 - Math.random() * 170);
      line.scale.x = actor.facing; line.blendMode = 'add'; this.fx.addChild(line);
      void tween(380, (u) => { line.x += actor.facing * 90 * u; line.alpha = .55 * (1 - u); }).then(() => line.destroy());
    }
    // 聚集粒子：由外圍吸入角色胸前
    const chestX = cx + actor.facing * (actor.mounted ? 90 : 30), chestY = actor.mounted ? actor.groundY - 295 : GROUND - 150; // #14 騎兵匯聚騎手/槍尖，非馬胸
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + Math.random() * .4;
      const r0 = 120 + Math.random() * 90;
      const x0 = cx + Math.cos(ang) * r0, y0 = chestY + Math.sin(ang) * r0 * .62;
      const g = new Graphics().poly([0, -6, 3.5, 0, 0, 6, -3.5, 0])
        .fill({ color: i % 3 ? color : 0xffffff, alpha: .95 });
      g.position.set(x0, y0); g.blendMode = 'add'; this.fx.addChild(g);
      void tween(330 + Math.random() * 60, (t) => {
        const k = easeIn(t);
        g.position.set(x0 + (chestX - x0) * k, y0 + (chestY - y0) * k);
        g.scale.set(1 - t * .55); g.alpha = t < .85 ? 1 : 1 - (t - .85) / .15;
      }).then(() => g.destroy());
    }
    // 能量光球（弓箭前端 / 法杖頂端凝聚）
    let orb: Graphics | null = null;
    if (kind === 'archer' || kind === 'mage') {
      const staffFx = kind === 'mage' && visual ? STAFF_ELEMENT_FX[visual.element] : null;
      // #22-v10 非火系不透明元素光球（雷=亮紫白電球）完整覆蓋杖尖原圖橘火，禁 additive 透出
      orb = staffFx && visual?.element !== 'fire'
        ? new Graphics().circle(0, 0, 30).fill({ color: staffFx.color, alpha: .97 })
            .circle(0, 0, 19).fill({ color: staffFx.coreColor, alpha: .98 })
            .poly([34, 0, 0, -7, -34, 0, 0, 7]).fill({ color: staffFx.color, alpha: .9 })
        : new Graphics().poly([26, 0, 0, -9, -30, 0, 0, 9]).fill({ color: staffFx?.color ?? color, alpha: .95 })
            .poly([14, 0, 0, -4, -16, 0, 0, 4]).fill({ color: staffFx?.coreColor ?? 0xffffff, alpha: .95 });
      orb.label = 'staff-element-orb';
      orb.position.set(cx + actor.facing * 56, GROUND - 168);
      orb.blendMode = staffFx && visual?.element !== 'fire' ? 'normal' : 'add';
      orb.scale.set(.2); this.fx.addChild(orb);
      void tween(350, (t) => { if (orb && !(orb as any).destroyed) orb.scale.set(.2 + easeOut(t) * 1.05); });
    }
    if (kind === 'knight' || (kind === 'thrown' && actor.mounted)) { // #14 巴頓蓄力（含#26-A6飛槍投擲）：錨點騎手/槍尖（groundY-300），金白光暈+微粒匯聚，刪馬胸小圓環
      const tipX = cx + actor.facing * 120, tipY = actor.groundY - 300;
      for (let i = 0; i < 22; i++) {
        const ang = (i / 22) * Math.PI * 2, r0 = 90 + Math.random() * 80;
        const x0 = tipX + Math.cos(ang) * r0, y0 = tipY + Math.sin(ang) * r0 * .7;
        const g = new Graphics().poly([0, -6, 3, 0, 0, 6, -3, 0]).fill({ color: i % 3 ? 0xffd76a : 0xffffff, alpha: .95 });
        g.position.set(x0, y0); g.blendMode = 'add'; this.fx.addChild(g);
        void tween(340 + Math.random() * 60, (t) => {
          const k = easeIn(t);
          g.position.set(x0 + (tipX - x0) * k, y0 + (tipY - y0) * k);
          g.scale.set(1 - t * .5); g.alpha = t < .85 ? 1 : 1 - (t - .85) / .15;
        }).then(() => g.destroy());
      }
      const glow = new Graphics().poly([16, 0, 0, -5, -16, 0, 0, 5]).fill({ color: 0xffe9a8, alpha: .9 }); // #16 槍尖菱形閃光，刪馬胸白圓光球
      glow.position.set(tipX, tipY); glow.blendMode = 'add'; glow.scale.set(.4); this.fx.addChild(glow);
      void tween(420, (t) => { glow.scale.set(.4 + easeOut(t) * 1.1); glow.alpha = t < .75 ? 1 : 1 - (t - .75) / .25; }).then(() => glow.destroy());
      this.atmosphere.dustBurst(cx - actor.facing * 90, actor.groundY, actor.facing, 6, 0xa89880, 0.5, 58); // 馬蹄揚塵
    }
    if (kind === 'sword' || kind === 'archer' || (kind === 'thrown' && !actor.mounted)) { // #15-v2 步兵必殺蓄力戰氣（含手斧投擲）：紫紅/青白剪影脈動200ms
      for (let i = 0; i < 2; i++) {
        const aura = new Sprite(actor.img.texture);
        aura.anchor.set(.5, 1); aura.position.set(actor.root.x, actor.root.y);
        aura.scale.copyFrom(actor.img.scale); aura.tint = INFANTRY_SKILL_AURA.colors[i];
        aura.alpha = .55; aura.blendMode = 'add'; aura.label = 'infantrySkillAura';
        this.behindFx.addChild(aura);
        void tween(INFANTRY_SKILL_AURA.ms, (t) => {
          const pulse = 1 + Math.sin(t * Math.PI) * .07;
          aura.scale.set(actor.img.scale.x * pulse, actor.img.scale.y * pulse);
          aura.alpha = .55 * Math.sin(Math.min(1, t * 1.2) * Math.PI);
          aura.position.set(actor.root.x, actor.root.y);
        }).then(() => aura.destroy());
      }
    }
    if (kind === 'mage' && visual) { // #18 壓暗＋暗角＋腳下法陣；#20 咒文捲軸＋背後Rune Halo
      this.magicDimOn(false, visual);
      this.atmosphere.setVignette(VIGNETTE_STRENGTH.magic);
      mageChargeFx(this.fx, actor.root.x, actor.groundY, actor.root.x + actor.facing * 62, actor.groundY - 205, visual, 520);
      runeHalo(this.behindFx, actor.root.x, actor.groundY - 165, visual, CHANT_FX.totalMs, CHANT_FX.haloDiameter);
      sfx.magicCast(); // #20 魔王魂炎02火焰凝聚呼嘯單發（刪卡通彈跳音）
      if (showChant) this.showChantBanner(chantTextFor(visual.element, actor.unit.charId), visual); // #26-A6 僅無Cut-in（莉瑟炎紋不重複）
    }
    if (kind === 'archer') { // #18 必殺聚焦暗角＋金青十字狙擊準星180ms＋疾風流光
      this.dimOn(0x0a1428, 0.2, 220);
      sniperReticle(this.fx, cx + actor.facing * 66, actor.groundY - 168, ARCHER_FX.reticleMs);
      sfx.bowString();
    }
    // 專屬架勢 + 鏡頭拉近（同步 0.35s）
    const pose = tween(350, (t) => {
      const k = easeOut(t);
      if (kind === 'archer') { // 站穩後仰拉弓
        actor.root.x = cx - actor.facing * 16 * k; actor.root.y = actor.groundY - 10 * k;
        actor.img.rotation = -actor.facing * .07 * k;
      } else if (kind === 'sword') { // 壓低蓄力
        actor.root.x = cx - actor.facing * 26 * k;
        const s = actor.height / actor.img.texture.height;
        actor.img.scale.set(s * this.signOf(actor) * (1 + .05 * k), s * (1 - .13 * k));
        actor.img.rotation = actor.facing * .06 * k;
      } else if (kind === 'knight' && closeRange) { // #19 貼身四蹄壓身蓄力，不後撤不抬蹄
        actor.root.x = cx - actor.facing * 8 * k; actor.root.y = actor.groundY;
        actor.img.rotation = actor.facing * .05 * k;
        const s = actor.height / actor.img.texture.height;
        actor.img.scale.set(s * this.signOf(actor) * (1 + .03 * k), s * (1 - .05 * k));
      } else if (kind === 'knight') { // #20 四蹄壓低前傾蓄勢（不後撤抬蹄人立）
        actor.root.x = cx - actor.facing * 18 * k; actor.root.y = actor.groundY;
        actor.img.rotation = actor.facing * .06 * k;
        const s = actor.height / actor.img.texture.height;
        actor.img.scale.set(s * this.signOf(actor) * (1 + .04 * k), s * (1 - .06 * k));
      } else if (kind === 'thrown') { // #26-A6 原地投擲蓄勢：後仰拉臂/壓身，禁前衝貼臉、禁法師浮起
        actor.root.x = cx - actor.facing * (actor.mounted ? 14 : 20) * k; actor.root.y = actor.groundY;
        actor.img.rotation = -actor.facing * .08 * k;
        const s = actor.height / actor.img.texture.height;
        actor.img.scale.set(s * this.signOf(actor) * (1 + .04 * k), s * (1 - .06 * k));
      } else { // 法師高舉法杖浮起
        actor.root.y = actor.groundY - 26 * k; actor.img.rotation = actor.facing * .04 * k;
      }
    });
    await Promise.all([pose, this.zoomTo(CAMERA_ZOOM.big, 350, actor.root.x, this.chestY(actor) - 24)]);
    return orb;
  }

  /** 殘影：複製目前幀、主題色半透明、原地淡出 */
  private afterimage(f: Fighter, color: number, alpha = .5, ms = 280) {
    const g = new Sprite(f.img.texture);
    g.anchor.set(.5, 1); g.position.set(f.root.x, f.root.y);
    g.scale.copyFrom(f.img.scale); g.rotation = f.img.rotation;
    g.tint = color; g.alpha = alpha; g.blendMode = 'add';
    this.behindFx.addChild(g); // 殘影在身後層，不蓋本體（騎士過曝修復）
    void tween(ms, (t) => { g.alpha = alpha * (1 - t); }).then(() => g.destroy());
  }

  /** 高速位移＋殘影軌跡（不換跑步幀，維持必殺架勢） */
  private async dashGhost(f: Fighter, destX: number, ms: number, color: number, arc = 0) {
    const fromX = f.root.x, fromY = f.root.y;
    if (this.panMode) ms = panFlightMs(ms, destX - fromX, 3.2); // #26-A 全景突進鏡頭跟隨
    if (f.mounted) warAmbience.hoofbeats(f.terrainId);
    this.atmosphere.dustBurst(fromX - (Math.sign(destX - fromX) || f.facing) * (f.mounted ? 90 : 26), f.groundY, Math.sign(destX - fromX) || f.facing, f.mounted ? 7 : 4, 0xa89880, 0.45, f.mounted ? 58 : 44);
    let lastGhost = -1;
    await tween(ms, (t) => {
      const k = easeIn(t);
      f.root.x = fromX + (destX - fromX) * k;
      if (this.panMode && Math.abs(destX - fromX) > W * 0.4) { this.camX = panCamXAt(fromX, destX, k, W); this.applyCamera(); }
      f.root.y = fromY + (f.groundY - fromY) * k - Math.sin(t * Math.PI) * arc;
      const step = Math.floor(t * ms / 30);
      if (step !== lastGhost) { lastGhost = step; this.afterimage(f, color); }
    });
    f.root.x = destX; f.root.y = f.groundY;
  }

  /** 第4拍 命中爆發：接觸閃光→100ms頓幀→粒子爆開+大後仰+震動→CRITICAL/傷害 */
  private async skillImpact(actor: Fighter, target: Fighter, ev: StrikeEvent, color: number,
    onHp: (partialTargetHp?: number) => void,
    opts?: { damageShown?: number; hpAfter?: number; knockback?: number; hitstopMs?: number; floatDx?: number; floatDy?: number; fx?: 'slash' | 'pierce' | 'magic' | 'none'; heroFlash?: number; heroShake?: number }) {
    const x = target.root.x - actor.facing * 38, y = this.chestY(target); // 武器尖/受擊框接觸點
    if (opts?.fx === 'pierce') sonicCone(this.fx, x, y, actor.facing, color, true); // #18 音爆錐＋貫穿背光束
    else if (opts?.fx === 'magic') { /* 元素爆裂由elementBurst演出 */ }
    else if (opts?.fx === 'none') { /* 元素/裂空爆裂已由呼叫端演出 */ }
    else {
      this.slashArc(x, y, actor.facing, true, color);
      this.slashArc(x, y + 18, actor.facing, true, 0xffe9a8, actor.facing * .7);
    }
    this.setState(target, 'hurt');
    await wait(opts?.hitstopMs ?? 100); // Hitstop：雙方定格，傷害數字尚未跳出
    if (opts?.heroFlash !== undefined) { // #24-C 階段3微反白+震屏（蕾娜flashAlpha上限0.30）
      this.flash.clear().rect(-W * .2, -H * .2, W * 2.4, H * 1.4).fill({ color: 0xffffff, alpha: 1 });
      this.flash.alpha = opts.heroFlash;
      void tween(160, (t) => { this.flash.alpha = opts.heroFlash! * (1 - t); });
      this.shake(opts.heroShake ?? 7, 320);
    }
    this.sparksDir(x, y, actor.facing, color, 34);
    this.sparks(x, y, 0xffd23c, 16);
    for (let i = 0; i < 12; i++) { // 腳下塵土揚起
      const d = new Graphics().circle(0, 0, 3 + Math.random() * 6).fill({ color: 0xcbb98a, alpha: .5 });
      d.position.set(target.root.x + (Math.random() - .5) * 90, target.groundY - 2); this.fx.addChild(d);
      void tween(420, (u) => { d.y -= 1.6; d.alpha = .5 * (1 - u); d.scale.set(1 + u); }).then(() => d.destroy());
    }
    this.onHit(actor, target, ev, true, onHp,
      { gold: true, knockback: opts?.knockback ?? 58, damageShown: opts?.damageShown, hpAfter: opts?.hpAfter, floatDx: opts?.floatDx, floatDy: opts?.floatDy });
  }

  /** 弓手・鷹眼狙擊（#25-A3）：騰空拉滿弓→弧0金紅光束箭110ms直線貫穿（雙環）→飛到才爆 */
  private async skillArcher(actor: Fighter, target: Fighter, ev: StrikeEvent, color: number,
    orb: Graphics | null, onHp: (partialTargetHp?: number) => void) {
    // 騰空躍起拉弓，光球跟隨弓前端
    const y0 = actor.root.y;
    await tween(190, (t) => {
      actor.root.y = y0 - Math.sin(easeOut(t) * Math.PI * .62) * 78;
      actor.img.rotation = -actor.facing * (.07 + .05 * t);
      orb?.position.set(actor.root.x + actor.facing * 58, actor.root.y - 168);
    });
    // 拉滿停頓：箭尖星芒＋準星再放箭
    await this.bowDrawTremble(actor); // 拉弦120ms抖動箭尖聚光
    this.setFrame(actor, 'strike');
    this.bowRecoil(actor);
    sfx.arrowRelease(true); // 金紅貫穿光束箭
    this.bowSonicRing(actor.root.x + actor.facing * 58, actor.root.y - 168, true); // 弓口金紅雙環
    orb?.destroy();
    // 精緻箭矢（與普攻弓箭共用圖形，金紅光束尾，禁add洗白箭身）
    const arrow = this.projectileGraphics(ARCHER_FX.skillBeamColor, true);
    const x0 = actor.root.x + actor.facing * 62, yA = actor.root.y - 168;
    const trajA = projectileTrajectory('bowSkill', this.battleDist); // #25-A3 必殺弧0
    const x1 = ev.hit ? target.root.x - actor.facing * 14 : target.root.x + actor.facing * 150; // #26-A 全程直達胸口，MISS掠過
    const y1 = target.groundY - 152;
    const segArcA = trajA.arcHeight; // 0
    arrow.position.set(x0, yA);
    arrow.rotation = actor.facing * projectilePoint(x0, yA, x1, y1, 0, segArcA).angle;
    this.fx.addChild(arrow);
    const ringsAt = ARCHER_FX.skillRingsAt;
    let ringIdx = 0;
    arrow.scale.set(actor.facing * 1.18, 1.18); // 必殺箭略大於普攻
    // 金紅光束：金外層+紅芯長束跟隨箭尾（add 僅束體，箭身正常混合不洗白）
    const beamGold = softSprite(beamTex(), ARCHER_FX.skillBeamColor, x0, yA, 40, 300, 0.75) // w=束厚/梯度向，h=束長，旋轉90°成水平束;
    const beamRed = softSprite(beamTex(), ARCHER_FX.skillBeamCoreColor, x0, yA, 18, 300, 0.85);
    for (const b of [beamGold, beamRed]) { b.rotation = Math.PI / 2; b.blendMode = 'add'; this.fx.addChild(b); }
    await tween(this.panMode ? panFlightMs(ARCHER_FX.skillFlightMs, x1 - x0, 5.0) : ARCHER_FX.skillFlightMs, (t) => { // #26-A Pan全景光束箭鏡頭跟隨（同屏維持110ms）
      const pt = projectilePoint(x0, yA, x1, y1, t, segArcA); // 弧0等速直線
      if (this.panMode) { this.camX = panCamXAt(x0, x1, t, W); this.applyCamera(); }
      arrow.position.set(pt.x, pt.y);
      arrow.rotation = actor.facing * pt.angle;
      const fxv = actor.facing * Math.cos(pt.angle), fyv = Math.sin(pt.angle);
      for (const b of [beamGold, beamRed]) b.position.set(arrow.x - fxv * 150, arrow.y - fyv * 150);
      trailDot(this.fx, arrow.x - fxv * 92, arrow.y - fyv * 92, ARCHER_FX.skillBeamColor, PROJECTILE_FX.trailSize, PROJECTILE_FX.trailAlpha); // 金光束尾
      trailDot(this.fx, arrow.x - fxv * 130, arrow.y - fyv * 130, ARCHER_FX.skillBeamCoreColor, 30, 0.65); // 紅芯尾
      if (ringIdx < ringsAt.length && t >= ringsAt[ringIdx]) { ringIdx++; this.bowSonicRing(arrow.x, arrow.y, true); } // 金紅雙環
    });
    beamGold.destroy(); beamRed.destroy();
    arrow.destroy();
    await this.transitionToTarget(actor, target); // #26-A 鏡頭已隨箭抵達守方（no-op確認）
    if (ev.hit) {
      sfx.arrowPierce(true);
      void this.zoomTo(ARCHER_FX.zoom.pierce, 170, target.root.x, this.chestY(target) - 20);
      const hp = heroSkillPlan(actor.unit.charId, ev.skillName); await this.skillImpact(actor, target, ev, color, onHp, { fx: 'pierce', hitstopMs: hp ? hp.hitstopMs : ARCHER_FX.hitstopMs.pierce, heroFlash: hp?.flashAlpha, heroShake: hp?.shakePx });
    } else {
      this.onMiss(target); // 箭矢穿過原位繼續飛出
      await wait(120);
    }
    // 落地收弓
    this.setFrame(actor, 'recovery');
    const yL = actor.root.y;
    await tween(210, (t) => { actor.root.y = yL + (actor.groundY - yL) * easeIn(t); actor.img.rotation *= 1 - t; });
  }

  /** #18 劍士・裂空連斬：戰氣脈動→逆斜/順斜X雙斬→騰空裂空終結，3段飄字大間距扇形零重疊 */

  /** #23-C 澪「月影・一閃」三段：暗場聚氣250ms→3層殘影+2.2x雙重銀月弧→120ms頓幀+震屏+反白 */
  /** #25-A Level1 雜魚暴擊：武器紅光150ms＋100ms頓幀＋震動（無Cut-in）。 */
  private async genericCritFx(actor: Fighter) {
    const g = new Graphics().circle(0, 0, 54).fill({ color: GENERIC_CRIT_FX.color, alpha: .55 });
    g.position.set(actor.root.x + actor.facing * 70, this.chestY(actor)); g.blendMode = 'add'; this.fx.addChild(g);
    sfx.crit();
    void tween(GENERIC_CRIT_FX.redFlashMs, (t) => { g.alpha = .55 * (1 - t); g.scale.set(1 + t * .7); }).then(() => g.destroy());
    this.shake(GENERIC_CRIT_FX.shakePx, 260);
    await wait(GENERIC_CRIT_FX.hitstopMs);
  }
  /** #25-A Level2 Boss重裝必殺：暗紅壓暗→赤紅霸氣環240ms→踏步突刺暗紅震波碎石→150ms重頓幀強震。 */
  private async skillBossCrush(actor: Fighter, target: Fighter, ev: StrikeEvent, onHp: (partialTargetHp?: number) => void) {
    this.dimOn(BOSS_ULT_FX.dimColor, BOSS_ULT_FX.dimAlpha, 140);
    this.setFrame(actor, 'windup'); sfx.charge();
    expandRing(this.fx, actor.root.x, actor.groundY + 2, BOSS_ULT_FX.color, 150, 36, 520, 0.95);
    expandRing(this.fx, actor.root.x, this.chestY(actor), BOSS_ULT_FX.accent, 90, 90, 460, 0.8);
    await wait(BOSS_ULT_FX.chargeMs);
    const destX = target.homeX - actor.facing * standoffPx({ actorWidth: this.fighterWidth(actor), targetWidth: this.fighterWidth(target), actorMounted: false, targetMounted: target.mounted, weaponType: 'lance', skill: true });
    const fromX = actor.root.x; sfx.whoosh();
    await tween(this.panMode ? panFlightMs(260, destX - fromX, 3.2) : 260, (t) => { actor.root.x = fromX + (destX - fromX) * easeIn(t);
      if (this.panMode && Math.abs(destX - fromX) > W * 0.4) { this.camX = panCamXAt(fromX, destX, easeIn(t), W); this.applyCamera(); }
      if (Math.floor(t * 6) !== (this as any)._bossStep) { (this as any)._bossStep = Math.floor(t * 6);
        this.atmosphere.dustBurst(actor.root.x, actor.groundY, actor.facing, 4, 0x8a6a5a, 0.55, 58); } });
    this.setFrame(actor, 'strike'); sfx.heavySlash();
    expandRing(this.fx, target.root.x, target.groundY + 2, BOSS_ULT_FX.color, 170, 40, 560, 0.95);
    this.atmosphere.debris(target.root.x - actor.facing * 38, this.chestY(target), actor.facing);
    if (!ev.hit) { await wait(180); this.onMiss(target); return; }
    this.setState(target, 'hurt');
    await wait(BOSS_ULT_FX.hitstopMs);
    this.shake(BOSS_ULT_FX.shakePx, 380);
    this.sparksDir(target.root.x - actor.facing * 38, this.chestY(target), actor.facing, BOSS_ULT_FX.accent, 30);
    this.onHit(actor, target, ev, true, onHp, { knockback: 78 });
    this.setFrame(actor, 'recovery');
  }
  private async skillMioMoon(actor: Fighter, target: Fighter, ev: StrikeEvent,
    onHp: (partialTargetHp?: number) => void) {
    const fx = MIO_SKILL_FX;
    // #26-A 雙人alpha=1/visible，月暈/花瓣/新月全掛 fx/behindFx 實繪（Pan時月暈置衝鋒者前方）
    actor.root.alpha = 1; target.root.alpha = 1; actor.root.visible = true; target.root.visible = true;
    // 階段1 壓暗.55＋月暈（身後層大月盤+月環，不蓋臉）＋櫻花瓣飄落
    this.dimOn(0x02061a, fx.dimAlpha, 120);
    const haloX = this.panMode ? actor.root.x + actor.facing * 200 : (actor.root.x + target.root.x) / 2, haloY = actor.groundY - 300;
    const moonHalo = softSprite(softDiscTex(), 0xcfe4ff, haloX, haloY, fx.moonHaloDiameter, fx.moonHaloDiameter, fx.moonHaloAlpha);
    moonHalo.label = 'mio-moon-halo'; moonHalo.blendMode = 'add'; this.behindFx.addChild(moonHalo);
    const moonRing = new Graphics().circle(0, 0, fx.moonHaloDiameter * 0.36).stroke({ width: 5, color: 0xeaf4ff, alpha: .8 });
    moonRing.label = 'mio-moon-ring'; moonRing.position.set(haloX, haloY); moonRing.blendMode = 'add';
    this.behindFx.addChild(moonRing);
    void tween(900, (t) => { moonHalo.alpha = fx.moonHaloAlpha * (1 - t * .55); moonRing.alpha = 1 - t * .6;
      const s = 1 + t * .12; moonHalo.scale.set(s); }).then(() => { moonHalo.destroy(); moonRing.destroy(); });
    for (let i = 0; i < fx.petalCount; i++) { // 花瓣：粉白橢圓旋落（fx層，斜斬前後皆可見）
      const petal = new Graphics().ellipse(0, 0, 13, 6).fill({ color: i % 3 ? 0xffc8dd : 0xffffff, alpha: .9 });
      petal.label = 'mio-petal';
      const px = haloX + (Math.random() - .5) * W * .55, py = 60 + Math.random() * 180;
      petal.position.set(px, py); petal.rotation = Math.random() * Math.PI;
      this.fx.addChild(petal);
      void tween(780 + Math.random() * 320, (t) => {
        petal.position.set(px + Math.sin(t * 5 + i) * 46 - actor.facing * t * 90, py + t * 330);
        petal.rotation += .06; petal.alpha = .9 * (1 - t * .75);
      }).then(() => petal.destroy());
    }
    this.setFrame(actor, 'windup'); sfx.charge();
    const tipX = actor.root.x + actor.facing * 78, tipY = actor.groundY - 215;
    expandRing(this.fx, tipX, tipY, fx.color, 46, 46, 300, 0.9);
    starFlare(this.fx, tipX, tipY, 0xd8f2ff, 0.9, 320);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2, r0 = 90 + Math.random() * 70;
      const x0 = tipX + Math.cos(a) * r0, y0 = tipY + Math.sin(a) * r0 * .65;
      const g = new Graphics().poly([0, -5, 3, 0, 0, 5, -3, 0]).fill({ color: i % 3 ? fx.color : 0xffffff, alpha: .95 });
      g.position.set(x0, y0); g.blendMode = 'add'; this.fx.addChild(g);
      void tween(fx.windupMs, (t) => { const k = easeIn(t);
        g.position.set(x0 + (tipX - x0) * k, y0 + (tipY - y0) * k); g.alpha = t < .85 ? 1 : 1 - (t - .85) / .15;
      }).then(() => g.destroy());
    }
    await wait(fx.windupMs);
    // 階段2 殘影突進＋滿月雙重斬
    sfx.whoosh(); actor.img.rotation = actor.facing * .12;
    const destX = target.homeX - actor.facing * standoffPx({ actorWidth: this.fighterWidth(actor), targetWidth: this.fighterWidth(target), actorMounted: false, targetMounted: target.mounted, weaponType: 'lance', skill: true });
    const fromX = actor.root.x;
    let ghostSpawned = 0;
    await tween(this.panMode ? panFlightMs(190, destX - fromX, 3.4) : 190, (t) => {
      actor.root.x = fromX + (destX - fromX) * easeIn(t);
      if (this.panMode && Math.abs(destX - fromX) > W * 0.4) { this.camX = panCamXAt(fromX, destX, easeIn(t), W); this.applyCamera(); }
      actor.root.y = actor.groundY - Math.sin(t * Math.PI) * 10;
      // #25-A2 恰3殘影：t=0.12/0.42/0.72 定格，alpha .5/.38/.26 遞減（舊版最多6層糊成一團）
      while (ghostSpawned < fx.ghostLayers && t >= [0.12, 0.42, 0.72][ghostSpawned]) {
        this.afterimage(actor, fx.color, fx.ghostAlphas[ghostSpawned], 340);
        ghostSpawned++;
      }
      trailDot(this.fx, actor.root.x - actor.facing * 46, actor.groundY - 120 - Math.sin(t * Math.PI) * 60, fx.color, 34, .55);
    });
    actor.root.x = destX; actor.root.y = actor.groundY;
    this.setFrame(actor, 'strike'); sfx.heavySlash();
    const cx = target.root.x - actor.facing * 20, cy = this.chestY(target);
    crescentSlash(this.fx, cx, cy, actor.facing, fx.color, fx.crescentScale, fx.slashAngleRad, 26); // 巨型新月斜斬2.6x
    crescentSlash(this.fx, cx, cy + 16, actor.facing, fx.coreColor, fx.crescentScale * .78, 0.55, 18); // 雙重弧2
    for (let i = 0; i < 18; i++) // 星塵拖尾
      trailDot(this.fx, cx + (Math.random() - .5) * 150, cy + (Math.random() - .5) * 190, i % 2 ? fx.color : 0xffffff, 20, .7);
    if (!ev.hit) { await wait(180); this.onMiss(target); this.setFrame(actor, 'recovery'); await wait(150); await this.hopBack(actor, 210); return; }
    // 階段3 頓幀＋震屏＋反白，再跳 CRITICAL/傷害
    this.setState(target, 'hurt');
    await wait(fx.hitstopMs);
    this.flash.clear().rect(-W * .2, -H * .2, W * 2.4, H * 1.4).fill({ color: 0xffffff, alpha: 1 });
    this.flash.alpha = fx.flashAlpha;
    void tween(160, (t) => { this.flash.alpha = fx.flashAlpha * (1 - t); });
    this.shake(fx.shakePx, 320);
    this.sparksDir(cx, cy, actor.facing, fx.color, 30);
    this.onHit(actor, target, ev, true, onHp, { gold: true, knockback: 66 });
    this.setFrame(actor, 'recovery'); actor.img.rotation = 0;
    await wait(190);
    if (shouldRetreatAfterStrike(ev.targetHpAfter)) await this.hopBack(actor, 210);
  }

  /** #26-A6 投擲必殺（距>=2飛投槍/手斧通用）：原地貫穿投擲，禁衝鋒貼臉；
   * 巴頓飛槍金色破風錐+投射物Pan跟鏡至守方；手斧旋轉斧頭（projectile axe spinTurns）；
   * 命中pierce頓幀，MISS掠過；收招recovery（騎兵idle）→回home銜接。 */
  private async skillThrown(actor: Fighter, target: Fighter, ev: StrikeEvent, color: number,
    onHp: (partialTargetHp?: number) => void, thrown: ThrownWeaponKind) {
    const homeX = actor.homeX;
    actor.root.alpha = 1; target.root.alpha = 1;
    actor.root.visible = true; target.root.visible = true;
    // 投擲前踏一小步（<=36px）借力，人物恆留原側，絕不跨至守方貼臉
    const fromX = actor.root.x;
    this.setFrame(actor, actor.mounted && !actor.ultSeq.includes('ult_windup') ? 'idle' : 'windup');
    await tween(150, (t) => {
      actor.root.x = fromX + actor.facing * 36 * easeOut(t);
      actor.img.rotation = actor.facing * (-0.08 + 0.20 * easeOut(t)); // 後仰→前擲
      actor.root.y = actor.groundY;
    });
    this.setFrame(actor, 'strike');
    sfx.whoosh(); if (thrown === 'lance') sfx.lance(); else sfx.axe(); // 飛斧旋轉破風音
    const handX = actor.root.x + actor.facing * 64;
    const handY = actor.mounted ? actor.groundY - 268 : actor.groundY - 168;
    expandRing(this.fx, handX, handY, thrown === 'lance' ? 0xbfe3ff : color, 22, 54, 300, 0.9); // #27 飛槍銀白破風環
    starFlare(this.fx, handX, handY, 0xffe9a8, 0.8, 260);
    if (thrown === 'lance') sonicCone(this.fx, handX + actor.facing * 40, handY, actor.facing, 0xbfe3ff, true); // #27 銀白錐禁橘紅 // 巴頓飛槍貫穿錐
    this.afterimage(actor, color, 0.32, 280);
    // 實體投射物全程飛行+Pan跟鏡（projectile內panCamXAt跟隨；axe旋轉、lance切線破風）
    await this.projectile(actor, target, color, false, false, undefined, false, undefined, thrown, false, ev.hit);
    await this.transitionToTarget(actor, target); // 鏡頭已隨投射物抵達守方（確認停守方側）
    if (ev.hit) {
      const hp = heroSkillPlan(actor.unit.charId, ev.skillName);
      if (thrown === 'lance') expandRing(this.fx, target.root.x, target.groundY + 2, color, 120, 28, 460, 0.9); // 貫穿落地衝擊環
      await this.skillImpact(actor, target, ev, color, onHp,
        { fx: 'pierce', knockback: 64, hitstopMs: hp ? hp.hitstopMs : 90, heroFlash: hp?.flashAlpha, heroShake: hp?.shakePx });
    } else {
      this.onMiss(target); // 投射物掠過原位（projectile missOvershoot）
      await wait(140);
    }
    // recovery回位銜接：騎兵四蹄idle收招（禁recovery人立）、步兵recovery幀；位移者滑回home
    const plan = mountedRecoveryPlan({ actorDead: actor.dead, displacedPx: actor.root.x - homeX });
    this.setFrame(actor, actor.mounted ? plan.frame : 'recovery');
    actor.img.rotation = 0; actor.root.y = actor.groundY;
    await wait(150);
    if (Math.abs(actor.root.x - homeX) > 4) await this.hopBack(actor, 220);
    actor.root.x = homeX; actor.root.y = actor.groundY;
    this.setFrame(actor, 'idle');
  }

  private async skillSword(actor: Fighter, target: Fighter, ev: StrikeEvent, color: number,
    onHp: (partialTargetHp?: number) => void) {
    // 起手戰氣脈動160ms：青白微紫光暈＋腳底地面氣環
    expandRing(this.fx, actor.root.x, actor.groundY + 2, 0x9fd8ff, 92, 23, 420, 0.9);
    starFlare(this.fx, actor.root.x + actor.facing * 40, actor.groundY - 170, 0xbfeaff, 0.85, 340);
    sfx.swordGlint();
    await wait(COMBO_FX.auraMs);
    sfx.whoosh();
    actor.img.rotation = actor.facing * .1;
    await this.dashGhost(actor, target.homeX - actor.facing * standoffPx({actorWidth:this.fighterWidth(actor),targetWidth:this.fighterWidth(target),actorMounted:actor.mounted,targetMounted:target.mounted,weaponType:'sword',skill:true}), 200, color, 16);
    const parts = splitDamage(ev.damage, 3); // #26-A6 小總傷合併段數，總傷>0無0段
    const segOf = (slash: number) => slash - (3 - parts.length); // 合併時傷害集中後段，前段只揮斬不跳0
    const preHp = ev.targetHpBefore; // 結算前真實 HP，禁止 targetHpAfter+damage 反推（overkill 逆增根因）
    let dealt = 0;
    for (let i = 0; i < 3; i++) {
      if (i === 2) {
        // 第3斬騰空：高躍65px＋空中短滯空→俯身重劈巨幅垂直裂空月牙
        this.setFrame(actor, 'windup');
        const y0 = actor.root.y;
        await tween(170, (t) => {
          actor.root.y = y0 - Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * COMBO_FX.leapPx;
          actor.img.rotation = -actor.facing * 0.1 * t;
        });
        await wait(COMBO_FX.hangMs); // 空中短滯空
        this.setFrame(actor, 'strike');
        sfx.heavySlash();
        void this.zoomTo(COMBO_FX.zoom, 180, target.root.x, this.chestY(target) - 24);
        const drop = tween(130, (t) => {
          actor.root.y = (y0 - COMBO_FX.leapPx) + COMBO_FX.leapPx * easeIn(t);
          actor.img.rotation = actor.facing * (-0.1 + 0.24 * t);
        });
        // 貫穿全身巨幅垂直青白金裂空月牙斬波
        crescentSlash(this.fx, target.root.x - actor.facing * 16, this.chestY(target) + 6,
          actor.facing, 0xbfeaff, 1.72, Math.PI / 2, 14);
        crescentSlash(this.fx, target.root.x - actor.facing * 16, this.chestY(target) + 6,
          actor.facing, 0xffd76a, 1.3, Math.PI / 2, 8);
        if (heroSkillPlan(actor.unit.charId, ev.skillName)) // #24-C 巨型蒼藍十字連斬橫弧
          crescentSlash(this.fx, target.root.x - actor.facing * 16, this.chestY(target) + 6, actor.facing, 0x54c8ff, 1.9, 0, 18);
        expandRing(this.fx, target.root.x, target.groundY + 2, 0xbfeaff, 118, 28, 480, 0.9); // 地面十字衝擊塵浪
        expandRing(this.fx, target.root.x, target.groundY + 2, 0xffffff, 28, 72, 420, 0.65);
        this.atmosphere.dustBurst(target.root.x, target.groundY, actor.facing, 8, 0xa89880, 0.5, 60);
        await drop;
        actor.root.y = actor.groundY;
        if (!ev.hit) { await wait(160); break; }
        dealt += parts[segOf(i)];
        await this.skillImpact(actor, target, ev, color, onHp,
          { damageShown: parts[segOf(i)], hpAfter: ev.targetHpAfter, knockback: 66,
            hitstopMs: heroSkillPlan(actor.unit.charId, ev.skillName)?.hitstopMs ?? COMBO_FX.hitstopMs[2],
            heroFlash: heroSkillPlan(actor.unit.charId, ev.skillName)?.flashAlpha,
            heroShake: heroSkillPlan(actor.unit.charId, ev.skillName)?.shakePx,
            floatDx: COMBO_TRACKS[2].dx, floatDy: COMBO_TRACKS[2].dy, fx: 'none' });
        break;
      }
      // 第1斬右下→左上逆斜 / 第2斬左上→右下順斜（交錯X）
      this.setFrame(actor, i === 1 ? 'windup' : 'strike');
      actor.img.rotation = actor.facing * (i === 1 ? -.1 : .12);
      if (i === 1) this.afterimage(actor, 0x9fd8ff, SWORD_FX.ghostAlphas[0], 300); // 殘影錯步補刀
      sfx.sword();
      this.slashArc(target.root.x - actor.facing * 24, this.chestY(target) + (i - 0.5) * 26,
        actor.facing, true, color, COMBO_FX.angles[i]);
      if (!ev.hit) {
        if (i === 0) this.onMiss(target);
        await wait(COMBO_SEGMENT_DELAY_MS);
        continue;
      }
      const seg = segOf(i);
      if (seg >= 0) dealt += parts[seg];
      this.setFrame(target, 'hurt');
      const tx = target.root.x;
      void tween(200, (t) => {
        target.root.x = tx + actor.facing * Math.sin(t * Math.PI) * 20;
        target.img.tint = t < .3 ? 0xffdddd : 0xffffff;
      }).then(() => { target.img.tint = 0xffffff; });
      await wait(COMBO_FX.hitstopMs[i]); // 短頓40/45ms後跳傷
      if (seg >= 0) { // #26-A6 合併段前揮斬不跳0傷
        this.floatText(target.root.x + COMBO_TRACKS[i].dx, this.floatBaseY(target, COMBO_TRACKS[i].dy), String(parts[seg]), 56, 0xbfeaff);
        onHp(Math.max(ev.targetHpAfter, preHp - dealt)); // HP 逐段扣，不低於最終 HP
        sfx.hit();
      }
      await wait(COMBO_SEGMENT_DELAY_MS); // 段間160ms，飄字完全分開
    }
    this.setFrame(actor, 'recovery');
    actor.img.rotation = 0;
    await wait(170);
    await this.hopBack(actor, 210); // 平順落地後跳退回原位
  }

  /** 騎士・衝鋒必殺：後撤抬腳→壓槍突進（風壓+螺旋光錐）→衝撞→拉回原位 */
  private async skillKnight(actor: Fighter, target: Fighter, ev: StrikeEvent, color: number,
    onHp: (partialTargetHp?: number) => void) {
    await wait(120); // 馬匹蓄勢定格
    this.setFrame(actor, mountedStrikeFrame(true, target.mounted, !!actor.frames.strike_low)); // #14 必殺對步兵亦俯刺
    actor.img.rotation = actor.facing * .08; // 壓低長槍
    sfx.horse(); sfx.lance();
    // #14 衝鋒尾流：3~4道細長兩端漸淡金白疾風線（尖銳收尾alpha.35~.55），刪階梯粗白條
    const cone = new Container();
    for (let i = 0; i < 4; i++) {
      const len = 170 + i * 36;
      const streak = new Graphics().poly([0, 0, -len * .55, -2.2, -len, 0, -len * .55, 2.2])
        .fill({ color: i % 2 ? 0xffd76a : 0xffffff, alpha: KNIGHT_FX.wakeAlpha }); // #18 過曝壓降40%，光流留馬尾後方不糊白馬
      streak.position.set(0, (i - 1.5) * 26); cone.addChild(streak);
    }
    cone.scale.x = actor.facing; cone.blendMode = 'add'; this.behindFx.addChild(cone); // 身後層，不蓋白馬本體
    const fromX = actor.root.x, destX = target.homeX - actor.facing * standoffPx({actorWidth:this.fighterWidth(actor),targetWidth:this.fighterWidth(target),actorMounted:true,targetMounted:target.mounted,weaponType:'lance',skill:true});
    const modeB = this.cameraMode === 'B' && actor.unit.uid === this.initialAttackerUid && !this.modeBClose;
    const quick = !modeB && quickThrust(true, Math.abs(actor.root.x - target.root.x), this.modeBClose);
    if (modeB) warAmbience.hoofbeats(actor.terrainId, 5, MODE_B_CHARGE_MS); // #17 B必殺730ms+5拍漸快漸強
    this.atmosphere.dustBurst(fromX - actor.facing * 100, actor.groundY, actor.facing, 8, 0xa89880, 0.55, 62); // 馬蹄捲塵加大
    let lastGhost = -1;
    if (quick) await wait(QUICK_THRUST.pressMs); // #16 貼身必殺壓肩收力，不小奔跑
    const chargeMs = modeB ? MODE_B_CHARGE_MS : quick ? 110
      : this.panMode ? panFlightMs(300, destX - fromX, 2.8) : 300; // #26-A 全景騎兵衝鋒
    const runCycle = runCycleFrames(new Set(Object.keys(actor.frames))) as AnimFrame[]; // #26-A 巴頓run1-4
    const quickDestX = quick ? fromX + actor.facing * QUICK_THRUST.lungePx : destX;
    const camFrom = this.camX, camTo = modeBChargeCamTo(this.camX, fromX, quickDestX); // #17 鏡頭78%跟隨
    await tween(chargeMs, (t) => {
      const k = modeB ? modeBChargeEase(t) : easeIn(t); // #16 前穩後加速
      actor.root.x = fromX + (quickDestX - fromX) * k;
      if (modeB) { this.camX = camFrom + (camTo - camFrom) * k; this.applyCamera(); }
      else if (this.panMode && !quick) { this.camX = panCamXAt(fromX, quickDestX, k, W); this.applyCamera(); }
      actor.root.y = actor.groundY - Math.abs(Math.sin(t * Math.PI * 3)) * MODE_B_GALLOP_BOB_PX; // #17 騰躍6px
      cone.position.set(actor.root.x - actor.facing * 120, actor.groundY - 150); // 馬尾後方拖出
      cone.rotation = 0; // 速度線保持橫向平行地面，不旋轉成斜線
      if (modeB || (this.panMode && !quick)) { // #26-A 衝鋒跑幀循環（巴頓4幀），禁單幀滑行；接觸前切回俯刺幀
        const runStep = Math.floor(t * chargeMs / MODE_B_RUN_FRAME_MS) % runCycle.length;
        this.setFrame(actor, runCycle[runStep]);
        actor.img.rotation = actor.facing * (0.03 + Math.sin(t * Math.PI * 3) * MODE_B_GALLOP_PITCH_RAD);
      }
      const step = Math.floor(t * chargeMs / 30);
      if (step !== lastGhost) {
        lastGhost = step;
        if (!quick) this.afterimage(actor, color, KNIGHT_FX.ghostAlpha, 240); // #18 殘影壓降40%身後層
        this.atmosphere.dustBurst(actor.root.x - actor.facing * 110, actor.groundY, actor.facing, 2, 0xa89880, 0.5, 58); // 馬蹄後柔邊揚塵
      }
    });
    actor.root.y = actor.groundY;
    this.setFrame(actor, mountedStrikeFrame(true, target.mounted, !!actor.frames.strike_low)); // 接觸俯刺/水平幀
    this.sparksDir(target.root.x - actor.facing * 38, this.chestY(target), actor.facing, 0xffffff, 12); // 槍尖前方穿刺閃光
    if (ev.hit) { const hp = heroSkillPlan(actor.unit.charId, ev.skillName);
      if (hp) { expandRing(this.fx, target.root.x, target.groundY + 2, hp.color, 130, 30, 480, 0.9); this.atmosphere.dustBurst(target.root.x, target.groundY, actor.facing, 10, 0xcbb98a, 0.6, 64); } // #24-C 金色破陣衝擊波+煙塵
      await this.skillImpact(actor, target, ev, color, onHp, { knockback: 72, hitstopMs: hp ? hp.hitstopMs : 65, heroFlash: hp?.flashAlpha, heroShake: hp?.shakePx }); } // 騎兵頓幀45~80ms
    else { this.onMiss(target); await wait(180); }
    void tween(200, (t) => { cone.alpha = 1 - t; }).then(() => cone.destroy());
    await wait(STRIKE_LOCK_MS); // #16 鎖定貫穿幀至傷害數字/受擊後才收槍
    actor.img.rotation = 0;
    if (!shouldRetreatAfterStrike(ev.targetHpAfter)) {
      await this.mountedBrake(actor); // #17 四蹄煞滑收招，禁人立
      const plan = mountedRecoveryPlan({ actorDead: actor.dead, displacedPx: actor.root.x - actor.homeX });
      this.setFrame(actor, plan.frame); // #26-A6 巴頓必殺recovery(idle)→回home銜接（擊殺亦回位）
      if (plan.returnHome) await this.hopBack(actor, 220);
      this.setFrame(actor, 'idle');
      return;
    }
    await this.mountedBrake(actor);
    this.setFrame(actor, mountedRecoveryFrame()); // #26-A6 recovery(idle)→回位
    if (modeB) this.settleModeBClose(actor, target); // B必殺後留近中距標記，home恆起跑點
    await this.hopBack(actor, 220); // 後跳至home
  }

  /** #18 法師・魔法必殺：元素法陣→火流星/能量彈→閃爆切鏡→四元素差異化爆裂（skill階） */
  private async skillMage(actor: Fighter, target: Fighter, ev: StrikeEvent, color: number,
    orb: Graphics | null, onHp: (partialTargetHp?: number) => void, visual: MagicVisual) {
    // 詠唱已於skillCharge單發（魔王魂マジカル01），此處不疊掃頻
    // 目標腳下雙層元素法陣（#26-A Pan全程可見，鏡頭隨火流星抵達）
    const seal = doubleSeal(this.fx, target.root.x, target.groundY, 150, visual.color, visual.coreColor, 1500); // #20 必殺雙層灼熱引爆大陣
    await wait(300);
    this.setFrame(actor, 'strike'); // 法杖揮下，紋章震開衝擊光環
    expandRing(this.fx, actor.root.x + actor.facing * 62, actor.groundY - 205, visual.color, 80, 80, 400, 0.85);
    const skyStrike = isSkyStrikeMagic(visual.element, this.battleDist);
    const meteor = orb ?? new Graphics().circle(0, 0, 12).fill(0xffffff);
    if (skyStrike) meteor.visible = false; // #22-v3雷/光必殺刪水平球，閃爆直切天降
    meteor.position.set(actor.root.x + actor.facing * 70, GROUND - 330);
    meteor.scale.set(1.5); meteor.blendMode = 'add';
    if (!orb) this.fx.addChild(meteor);
    const mx0 = meteor.x, my0 = meteor.y;
    const arcM = rangedArcParams(this.battleDist);
    const mx1 = target.root.x; // #26-A 火流星全程飛至守方
    const my1 = target.groundY - 120;
    if (!ev.hit) setTimeout(() => this.onMiss(target), 190);
    if (skyStrike) await wait(180); // 天降：杖尖元素光芒後直接閃爆切鏡，不水平飛入
    else await tween(this.panMode ? panFlightMs(300 + arcM.extraFlightMs, mx1 - mx0, 4.2) : 300 + arcM.extraFlightMs, (t) => {
      const k = easeIn(t);
      const ptM = projectilePoint(mx0, my0, mx1, my1, k, projectileTrajectory('magic', this.battleDist).arcHeight);
      if (this.panMode) { this.camX = panCamXAt(mx0, mx1, k, W); this.applyCamera(); }
      meteor.position.set(ptM.x, ptM.y); // 魔法近直線小弧
      meteor.scale.set(1.5 + t * 1.3);
      trailDot(this.fx, meteor.x - actor.facing * 34, meteor.y + Math.sin(t * Math.PI * 9) * 13, visual.color, 46, 0.55);
      if (visual.element === 'fire') flameTrail(this.fx, meteor.x, meteor.y, actor.facing, 1.15); // #19 連續漸細火焰尾
    });
    if (!orb) meteor.destroy(); // orb由呼叫端銷毀，禁double-destroy null crash
    await this.transitionToTarget(actor, target,
      magicFlashTransition(this.battleDist, true) ? visual.flashColor : undefined); // #26-A 天降魔法在此Pan至守方，一般已隨流星抵達
    if (ev.hit) {
      void this.zoomTo(visual.zoom, 170, target.root.x, this.chestY(target) - 20); // 必殺1.14強微推鏡
      await elementBurst(this.fx, visual, target.root.x - actor.facing * 14, target.groundY, actor.facing);
      if (actor.unit.charId === 'lise') for (let i = 0; i < 12; i++) flameTrail(this.fx, target.root.x + Math.sin(i * 1.1) * 34, target.groundY - i * 26, actor.facing, 1.3); // #25-A 螺旋火柱
      if (visual.element === 'thunder') await this.thunderFlash();
      sfx.elementHit(visual.element);
      this.shake(6, 280);
      const hp = heroSkillPlan(actor.unit.charId, ev.skillName); await this.skillImpact(actor, target, ev, color, onHp, { knockback: 52, hitstopMs: hp ? hp.hitstopMs : 85, fx: 'none', heroFlash: hp?.flashAlpha, heroShake: hp?.shakePx });
    } else await wait(320);
    this.setFrame(actor, 'recovery');
    const y0 = actor.root.y;
    await tween(220, (t) => { actor.root.y = y0 + (actor.groundY - y0) * easeOut(t); actor.img.rotation *= 1 - t; });
  }

  private risingSpark(x: number, y: number, color = 0x9feaff) {
    const g = new Graphics().poly([0, -5, 3, 0, 0, 5, -3, 0]).fill({ color, alpha: .9 });
    g.position.set(x, y); g.blendMode = 'add'; this.fx.addChild(g);
    void tween(460, (t) => { g.y = y - t * 150; g.alpha = 1 - t; }).then(() => g.destroy());
  }

  /** #18 雙層銳利月牙斬弧（內白芯＋外青銀柔光，兩端尖收＋方向火花）。 */
  private slashArc(x: number, y: number, facing: number, big: boolean, color?: number, rot = 0) {
    crescentSlash(this.fx, x, y, facing, color ?? (big ? 0xffd23c : 0x9fd8ff), big ? 1.08 : 0.88, rot, SWORD_FX.sparks);
  }

  private async projectile(from: Fighter, to: Fighter, color: number, isBow: boolean, exitScreen = false,
    magic?: { radius: number; flightMs: number; closeMs: number }, magicClose = false, visual?: MagicVisual, thrown?: ThrownWeaponKind, crescent = false, hit = true) {
    const g = this.projectileGraphics(color, isBow, magic, thrown, crescent);
    const arc = rangedArcParams(this.battleDist); // >=3攻方32~38°高仰射出畫面上方斜側
    const kind: ProjectileKind = crescent ? 'crescent' : thrown ?? (isBow ? 'bow' : magic ? 'magic' : 'other');
    const traj = projectileTrajectory(kind, this.battleDist);
    const fireWave = magicClose && visual?.element === 'fire'; // 距1火浪自法陣奔湧直撲
    const x0 = from.root.x + from.facing * 52, y0 = fireWave ? from.groundY - 46 : from.groundY - 158;
    const x1 = exitScreen ? (from.facing > 0 ? W + 80 : -80) : hit ? to.root.x - from.facing * 18 : to.root.x + from.facing * THROWN_FX.missOvershootPx; // #25 單背景MISS箭掠過目標可見
    // 射出段：槍/斧斜上拋射、魔法近直線（解耦維持）；#25-A3 弓高速平射微弧近水平射出
    const bowFlat = kind === 'bow';
    const y1 = fireWave ? to.groundY - 52
      : exitScreen && arc.highArc && kind !== 'magic' && !bowFlat ? y0 - Math.tan(arc.launchAngleDeg * Math.PI / 180) * Math.abs(x1 - x0)
      : exitScreen ? y0 - traj.risePx : to.groundY - 150;
    const segArc = fireWave ? 0 : exitScreen ? (arc.highArc && kind !== 'magic' && !bowFlat ? 0 : traj.arcHeight * 0.35) : traj.arcHeight;
    const thrownScale = thrown === 'lance' ? 0.62 : 1; // QA P0-3：飛投槍顯示縮放 0.62×（避免 300px 原圖過巨）
    g.position.set(x0, y0); g.scale.set(from.facing * thrownScale, thrownScale);
    g.rotation = from.facing * projectilePoint(x0, y0, x1, y1, 0, segArc).angle;
    this.fx.addChild(g); // #25 禁add洗白，深描邊正常混合
    const baseMs = isBow ? (exitScreen ? ARCHER_FX.exitMs : ARCHER_FX.flightMs) // #25-A3 弓普攻飛行（同屏規格）
      : (magic ? (magicClose ? magic.closeMs : Math.max(PROJECTILE_FX.flightMs - 60, magic.flightMs)) : exitScreen ? PROJECTILE_FX.exitMs : PROJECTILE_FX.flightMs) + (exitScreen ? arc.extraFlightMs : 0);
    const ms = this.panMode ? panFlightMs(baseMs, x1 - x0, isBow ? 4.2 : 3.4) : baseMs; // #26-A 全景飛行鏡頭可跟隨
    let ringIdx = 0;
    await tween(ms, (t) => {
      const k = isBow ? t : Math.pow(t, 1.15); // #25-A3 弓等速平射；其餘緩加速
      const pt = projectilePoint(x0, y0, x1, y1, k, segArc);
      if (this.panMode) { this.camX = panCamXAt(x0, x1, k, W); this.applyCamera(); } // #26-A 鏡頭平滑跟隨投射物，反擊回拉
      g.position.set(pt.x, pt.y);
      g.rotation = from.facing * pt.angle + (thrown === 'axe' ? from.facing * t * Math.PI * 2 * traj.spinTurns : 0); // 箭/槍跟切線，斧旋轉
      const fxv = from.facing * Math.cos(pt.angle), fyv = Math.sin(pt.angle);
      const tw = Math.sin(t * Math.PI * 9) * 9;
      trailDot(this.fx, g.x - fxv * (magic ? magic.radius + 24 : thrown ? 60 : 78) - fyv * tw, g.y - fyv * (magic ? magic.radius + 24 : thrown ? 60 : 78) + fxv * tw, isBow ? ARCHER_FX.trailColor : thrown ? 0xd8f6ff : color, magic ? 54 : thrown ? 40 : PROJECTILE_FX.trailSize, PROJECTILE_FX.trailAlpha); // #25-A3 銀白光軌沿軌跡
      trailDot(this.fx, g.x - fxv * (magic ? magic.radius + 48 : 108) + fyv * tw, g.y - fyv * (magic ? magic.radius + 48 : 108) - fxv * tw, thrown ? 0xbfe3ff : ARCHER_FX.trailCoreColor, 30, 0.6); // #27 飛投槍銀白淡藍破風
      if (isBow && ringIdx < ARCHER_FX.sonicRingsAt.length && t >= ARCHER_FX.sonicRingsAt[ringIdx]) { ringIdx++; this.bowSonicRing(g.x, g.y); } // 破空氣環
      if (!thrown && visual?.element === 'fire' && !magicClose) flameTrail(this.fx, g.x, g.y, from.facing, 0.9); // #27 投擲物理禁火焰尾 // #19 連續漸細火焰尾，刪圓環泡泡
      if (fireWave) trailDot(this.fx, g.x - from.facing * 30, from.groundY - 24, 0xff8a3c, 66, 0.55);
    });
    g.destroy();
  }

  /** W3-03 槌類砸擊地面震波環與碎石粒子（對重甲粉碎視覺回饋，與斧斬弧光區隔）。 */
  private hammerSmashFx(x: number, groundY: number, facing: number) {
    this.shake(7, 260);
    for (let i = 0; i < 2; i++) {
      const ring = new Graphics().ellipse(0, 0, 32 + i * 16, 11 + i * 5)
        .stroke({ width: 4 - i, color: i === 0 ? 0xffd27a : 0xc8a468, alpha: .95 });
      ring.position.set(x, groundY - 4);
      this.fx.addChild(ring);
      void tween(360 + i * 90, (t) => {
        ring.scale.set(1 + t * 2.1, 1 + t * 1.4);
        ring.alpha = (1 - t) * .9;
      }).then(() => ring.destroy());
    }
    for (let i = 0; i < 12; i++) {
      const sz = 4 + Math.random() * 6;
      const g = new Graphics().poly([-sz, 0, 0, -sz * 0.8, sz, 0, 0, sz * 0.7]).fill({ color: i % 2 ? 0x9aa4b2 : 0xc4a882, alpha: .95 });
      const vx = facing * (40 + Math.random() * 90) + (Math.random() - .5) * 90;
      const vy = -(90 + Math.random() * 110);
      g.position.set(x + (Math.random() - .5) * 34, groundY - 8);
      this.fx.addChild(g);
      void tween(420, (t) => {
        g.position.set(x + vx * t, groundY - 8 + vy * t + 260 * t * t);
        g.rotation = t * 5 * (i % 2 ? 1 : -1);
        g.alpha = t < .65 ? 1 : 1 - (t - .65) / .35;
      }).then(() => g.destroy());
    }
  }

  /** 細碎金屬火花：短線段放射，非大圓 */
  private sparks(x: number, y: number, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const len = 7 + Math.random() * 13;
      const g = new Graphics().moveTo(0, 0).lineTo(Math.cos(ang) * len, Math.sin(ang) * len)
        .stroke({ width: 2, color: i % 3 === 0 ? 0xffffff : color, alpha: .95 });
      g.position.set(x, y); g.blendMode = 'add'; this.fx.addChild(g);
      const dist = 26 + Math.random() * 62;
      void tween(300 + Math.random() * 160, (t) => {
        g.position.set(x + Math.cos(ang) * dist * easeOut(t), y + Math.sin(ang) * dist * easeOut(t) + t * t * 46);
        g.alpha = 1 - t;
      }).then(() => g.destroy());
    }
  }

  private floatText(x: number, y: number, text: string, size: number, color: number, status = false,
    opts?: { risePx?: number }) {
    // #18 CRITICAL/狀態浮字Y clamp：上飄後字頂仍在#battle-hud下緣24px以下
    if (status) y = clampStatusFloatY(y, size, STATUS_FLOAT_RISE_PX);
    const risePx = opts?.risePx ?? (status ? STATUS_FLOAT_RISE_PX : 84);
    const t = makeText(text, size, color);
    t.style.stroke = { color: 0x101828, width: Math.max(4, size / 9) };
    t.style.dropShadow = { color: 0x000000, alpha: .65, blur: 4, distance: 3, angle: Math.PI / 3 };
    t.anchor.set(.5); t.position.set(x, y); t.scale.set(0.2);
    this.fx.addChild(t);
    void tween(900, (k) => {
      const pop = k < .2 ? easeOut(k / .2) * 1.3 : 1.3 - easeOut(Math.min(1, (k - .2) / .25)) * .3;
      t.scale.set(pop);
      t.y = y - Math.max(0, k - .25) * risePx;
      t.alpha = k < .7 ? 1 : 1 - (k - .7) / .3;
    }).then(() => t.destroy());
  }

  private shake(amount = 4, ms = 220) {
    void tween(ms, (t) => {
      this.shakeX = Math.sin(t * 55) * amount * (1 - t);
      this.shakeY = Math.cos(t * 47) * amount * 0.5 * (1 - t);
      this.applyCamera();
    }).then(() => { this.shakeX = 0; this.shakeY = 0; this.applyCamera(); });
  }

  update(dt: number) {
    if (!this.root.visible) return;
    this.time += dt;
    this.atmosphere.update(dt);
    for (const f of this.fighters.values()) {
      if (f.dead || f.root.alpha <= 0) continue;
      if (!this.busy && f.frame === 'idle') {
        // 待機呼吸：地面單位微幅呼吸；飛行／浮空單位於 y=290 基準（hoverOffsetY=-30）輕微上下浮動
        const ph = this.time * 2.6 + f.homeX * 0.01;
        f.img.y = f.footOffsetY + f.hoverOffsetY + Math.sin(ph) * (f.hoverOffsetY < 0 ? 5.5 : 2.5);
        const s = f.height / f.img.texture.height;
        f.img.scale.set(s * this.signOf(f) * (1 - Math.sin(ph) * 0.006), s * (1 + Math.sin(ph) * 0.01));
      }
    }
  }
}
