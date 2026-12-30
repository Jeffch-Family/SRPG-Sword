import type { GameData, Unit } from './types';
import { hasStoryFlag, isProtectedChar, setStoryFlag, type Campaign, type StoryFlagId } from './campaign';
import { manhattan } from './grid';
import type { GameState } from './state';
import { currentClassLabel } from './detail';

/** Q5 二年 B 班 29 名學生點名簿（20 具名＋9 序章缺席；佐倉 栞 C28 另計、神無月 零 C35 另頁紀念）。 */
export type StudentRosterRole = 'ally' | 'rival' | 'enemy_kia' | 'enemy_surrender' | 'prologue_absent';

export interface Class2BStudentDef {
  seatNo: number;
  code: string;
  charId: string;
  canonicalId: string;
  name: string;
  role: StudentRosterRole;
  joinChapter?: string;
  hostileFromChapter?: string;
  kiaChapter?: string;
  surrenderChapter?: string;
  recruitFlag?: StoryFlagId;
  protected?: boolean;
  note?: string;
}

export const ROSTER_KEEPER_NOTE = '佐倉 栞（C28）｜二年 B 班導師・軍議官兼點名簿守護者（不出戰・核心保護）';
export const KANNAZUKI_MEMORIAL_NOTE = '神無月 零（C35）｜百年前先行穿越者・非二年 B 班（另頁紀念）';

export const CLASS_2B_STUDENTS: readonly Class2BStudentDef[] = [
  { seatNo: 1, code: 'C01', charId: 'kai', canonicalId: 'souma', name: '神城 蒼真', role: 'ally', joinChapter: 'chapter01', protected: true },
  { seatNo: 2, code: 'C02', charId: 'mio', canonicalId: 'mio', name: '月見里 澪', role: 'ally', joinChapter: 'chapter01', protected: true },
  { seatNo: 3, code: 'C03', charId: 'nia', canonicalId: 'kaede', name: '早乙女 楓', role: 'ally', joinChapter: 'chapter01' },
  { seatNo: 4, code: 'C04', charId: 'ren', canonicalId: 'ren', name: '白石 蓮', role: 'ally', joinChapter: 'chapter02', protected: true },
  { seatNo: 5, code: 'C05', charId: 'riku', canonicalId: 'riku', name: '結城 陸', role: 'ally', joinChapter: 'chapter03' },
  { seatNo: 6, code: 'C06', charId: 'suzu', canonicalId: 'suzu', name: '朝比奈 鈴', role: 'ally', joinChapter: 'chapter03' },
  { seatNo: 7, code: 'C07', charId: 'hayato', canonicalId: 'hayato', name: '橘 隼人', role: 'ally', joinChapter: 'chapter04' },
  { seatNo: 8, code: 'C08', charId: 'kotone', canonicalId: 'kotone', name: '水瀨 琴音', role: 'ally', joinChapter: 'chapter05' },
  { seatNo: 9, code: 'C09', charId: 'kenta', canonicalId: 'kenta', name: '篠原 健太', role: 'ally', joinChapter: 'chapter06' },
  { seatNo: 10, code: 'C10', charId: 'ayaka', canonicalId: 'ayaka', name: '藤堂 綾香', role: 'ally', joinChapter: 'chapter07' },
  { seatNo: 11, code: 'C11', charId: 'seiji', canonicalId: 'seiji', name: '高橋 誠司', role: 'ally', joinChapter: 'chapter09' },
  { seatNo: 12, code: 'C12', charId: 'rin', canonicalId: 'rin', name: '神崎 凜', role: 'ally', joinChapter: 'chapter11' },
  { seatNo: 13, code: 'C13', charId: 'saku', canonicalId: 'saku', name: '霧島 朔', role: 'rival', hostileFromChapter: 'chapter04', kiaChapter: 'chapter10', recruitFlag: 'FLAG_RIVAL2_CH10_SPARE_MARS', protected: true },
  { seatNo: 14, code: 'C14', charId: 'tsukasa', canonicalId: 'tsukasa', name: '黑羽 司', role: 'rival', hostileFromChapter: 'chapter02', kiaChapter: 'chapter12', recruitFlag: 'FLAG_RIVAL1_SHIORI_TRUTH', protected: true },
  { seatNo: 15, code: 'C29', charId: 'makoto', canonicalId: 'makoto', name: '一條 誠', role: 'enemy_kia', hostileFromChapter: 'chapter05', kiaChapter: 'chapter12' },
  { seatNo: 16, code: 'C30', charId: 'onizuka', canonicalId: 'onizuka', name: '鬼塚 剛', role: 'enemy_kia', hostileFromChapter: 'chapter05', kiaChapter: 'chapter09' },
  { seatNo: 17, code: 'C31', charId: 'reina', canonicalId: 'reina', name: '冰室 玲奈', role: 'enemy_surrender', hostileFromChapter: 'chapter06', surrenderChapter: 'chapter12' },
  { seatNo: 18, code: 'C32', charId: 'tsubasa', canonicalId: 'tsubasa', name: '桐生 翼', role: 'enemy_surrender', hostileFromChapter: 'chapter08', surrenderChapter: 'chapter11' },
  { seatNo: 19, code: 'C33', charId: 'saya', canonicalId: 'saya', name: '鷹宮 沙耶', role: 'enemy_kia', hostileFromChapter: 'chapter09', kiaChapter: 'chapter13' },
  { seatNo: 20, code: 'C34', charId: 'homura', canonicalId: 'homura', name: '真田 炎', role: 'enemy_kia', hostileFromChapter: 'chapter08', kiaChapter: 'chapter10' },
  { seatNo: 21, code: '—', charId: 'prologue_01', canonicalId: 'prologue_01', name: '（序章缺席同學 #1）', role: 'prologue_absent', note: '序章・永遠缺席' },
  { seatNo: 22, code: '—', charId: 'prologue_02', canonicalId: 'prologue_02', name: '（序章缺席同學 #2）', role: 'prologue_absent', note: '序章・永遠缺席' },
  { seatNo: 23, code: '—', charId: 'prologue_03', canonicalId: 'prologue_03', name: '（序章缺席同學 #3）', role: 'prologue_absent', note: '序章・永遠缺席' },
  { seatNo: 24, code: '—', charId: 'prologue_04', canonicalId: 'prologue_04', name: '（序章缺席同學 #4）', role: 'prologue_absent', note: '序章・永遠缺席' },
  { seatNo: 25, code: '—', charId: 'prologue_05', canonicalId: 'prologue_05', name: '（序章缺席同學 #5）', role: 'prologue_absent', note: '序章・永遠缺席' },
  { seatNo: 26, code: '—', charId: 'prologue_06', canonicalId: 'prologue_06', name: '（序章缺席同學 #6）', role: 'prologue_absent', note: '序章・永遠缺席' },
  { seatNo: 27, code: '—', charId: 'prologue_07', canonicalId: 'prologue_07', name: '（序章缺席同學 #7）', role: 'prologue_absent', note: '序章・永遠缺席' },
  { seatNo: 28, code: '—', charId: 'prologue_08', canonicalId: 'prologue_08', name: '（序章缺席同學 #8）', role: 'prologue_absent', note: '序章・永遠缺席' },
  { seatNo: 29, code: '—', charId: 'prologue_09', canonicalId: 'prologue_09', name: '（序章缺席同學 #9）', role: 'prologue_absent', note: '序章・永遠缺席' },
] as const;

export type StudentRosterStatus =
  | 'alive'
  | 'retreated'
  | 'classic_dead'
  | 'missing'
  | 'hostile'
  | 'surrendered'
  | 'story_kia'
  | 'prologue_absent';

export interface StudentRosterEntry {
  def: Class2BStudentDef;
  status: StudentRosterStatus;
  statusLabel: string;
  detailText: string;
}

export interface RosterSummary {
  total: number;
  alive: number;
  retreated: number;
  classicDead: number;
  missing: number;
  hostile: number;
  surrendered: number;
  storyKia: number;
  prologueAbsent: number;
}

function chapterNumOf(chapterId: string | undefined): number {
  if (!chapterId) return 0;
  const m = /^chapter(\d+)/i.exec(chapterId.trim());
  return m ? Number(m[1]) : 0;
}

function chapterLabel(chapterId: string | undefined): string {
  const n = chapterNumOf(chapterId);
  return n > 0 ? `Ch.${String(n).padStart(2, '0')}` : '';
}

function matchesStudentId(def: Class2BStudentDef, id: string): boolean {
  const k = id.trim().toLowerCase();
  return k === def.charId || k === def.canonicalId;
}

/** 計算 29 名學生的即時點名簿狀態（對齊 UI_STYLE_GUIDE §4.2 與 STORY_FLAGS_AND_ROSTER_CHECK）。 */
export function computeRosterEntries(
  data: GameData,
  campaign: Campaign,
  battleUnits?: Unit[],
): StudentRosterEntry[] {
  const curCh = chapterNumOf(campaign.chapterId);
  const deadIds = (campaign.deadUnits ?? []).map((id) => id.trim().toLowerCase());

  return CLASS_2B_STUDENTS.map((def): StudentRosterEntry => {
    if (def.role === 'prologue_absent') {
      return {
        def,
        status: 'prologue_absent',
        statusLabel: '序章・永遠缺席',
        detailText: '地下榨取室／丟包初期身亡',
      };
    }

    const partyMember = campaign.party.find((m) => matchesStudentId(def, m.charId));
    const battleUnit = battleUnits?.find((u) => u.faction === 'player' && matchesStudentId(def, u.charId));
    const isClassicDead = campaign.mode === 'classic' && deadIds.some((id) => matchesStudentId(def, id));

    if (isClassicDead) {
      return {
        def,
        status: 'classic_dead',
        statusLabel: '陣亡（可使用復活藥水喚回）',
        detailText: partyMember ? `Lv.${partyMember.level}｜經典模式戰死` : '經典模式戰死',
      };
    }

    if (battleUnit && !battleUnit.alive && (battleUnit.retreated || isProtectedChar(battleUnit.charId) || campaign.mode !== 'classic')) {
      return {
        def,
        status: 'retreated',
        statusLabel: '重傷撤退',
        detailText: `Lv.${battleUnit.level}｜本關暫離・劇情存活`,
      };
    }

    const recruited = !!partyMember || campaign.recruited.some((id) => matchesStudentId(def, id))
      || (!!def.recruitFlag && hasStoryFlag(campaign, def.recruitFlag));

    if (recruited) {
      const lv = battleUnit?.level ?? partyMember?.level ?? data.characters.get(def.charId)?.level ?? 1;
      const charDef = data.characters.get(battleUnit?.charId ?? partyMember?.charId ?? def.charId);
      const clsDef = charDef ? data.classes.get(charDef.classId) : undefined;
      const clsName = battleUnit
        ? currentClassLabel(battleUnit, clsDef?.name ?? '', clsDef)
        : (charDef ? currentClassLabel({ charId: charDef.id, classId: charDef.classId, level: lv, weaponTypes: charDef.weaponTypes, traits: charDef.traits, promotionLine: charDef.promotionLine, promotionRoute: charDef.promotionRoute, name: charDef.name, fullName: charDef.fullName, faction: charDef.faction as Unit['faction'] }, clsDef?.name ?? '', clsDef) : '');
      return {
        def,
        status: 'alive',
        statusLabel: '存活在隊',
        detailText: `${clsName ? `${clsName}・` : ''}Lv.${lv}${def.protected ? '｜核心保護' : ''}`,
      };
    }

    if (def.role === 'rival') {
      const kiaCh = chapterNumOf(def.kiaChapter);
      const hostileCh = chapterNumOf(def.hostileFromChapter);
      if (kiaCh > 0 && curCh > kiaCh) {
        return {
          def,
          status: 'story_kia',
          statusLabel: `戰死（${chapterLabel(def.kiaChapter)}）`,
          detailText: '未能完成說得',
        };
      }
      if (hostileCh > 0 && curCh >= hostileCh) {
        return {
          def,
          status: 'hostile',
          statusLabel: '失散／敵陣確認',
          detailText: `${chapterLabel(def.kiaChapter)} 可說得歸隊`,
        };
      }
      return {
        def,
        status: 'missing',
        statusLabel: '失散／敵陣確認',
        detailText: `${chapterLabel(def.hostileFromChapter)} 敵陣遭遇預定`,
      };
    }

    if (def.role === 'enemy_kia') {
      const kiaCh = chapterNumOf(def.kiaChapter);
      const hostileCh = chapterNumOf(def.hostileFromChapter);
      if (kiaCh > 0 && curCh > kiaCh) {
        return {
          def,
          status: 'story_kia',
          statusLabel: `戰死（${chapterLabel(def.kiaChapter)}）`,
          detailText: '紅筆劃除・主線註記',
        };
      }
      if (hostileCh > 0 && curCh >= hostileCh) {
        return {
          def,
          status: 'hostile',
          statusLabel: '失散／敵陣確認',
          detailText: `${chapterLabel(def.kiaChapter)} 終局對決`,
        };
      }
      return {
        def,
        status: 'missing',
        statusLabel: '失散／敵陣確認',
        detailText: '動向未明（帝國／魔王軍）',
      };
    }

    if (def.role === 'enemy_surrender') {
      const surCh = chapterNumOf(def.surrenderChapter);
      const hostileCh = chapterNumOf(def.hostileFromChapter);
      if (surCh > 0 && curCh > surCh) {
        return {
          def,
          status: 'surrendered',
          statusLabel: `存活（${chapterLabel(def.surrenderChapter)} 投降）`,
          detailText: '解除殘紋・戰後收容',
        };
      }
      if (hostileCh > 0 && curCh >= hostileCh) {
        return {
          def,
          status: 'hostile',
          statusLabel: '失散／敵陣確認',
          detailText: `${chapterLabel(def.surrenderChapter)} 可望投降`,
        };
      }
      return {
        def,
        status: 'missing',
        statusLabel: '失散／敵陣確認',
        detailText: '動向未明（帝國陣營）',
      };
    }

    return {
      def,
      status: 'missing',
      statusLabel: '失散／尚未歸隊',
      detailText: def.joinChapter ? `${chapterLabel(def.joinChapter)} 預計合流` : '失散搜尋中',
    };
  });
}

export function summarizeRoster(entries: StudentRosterEntry[]): RosterSummary {
  const s: RosterSummary = {
    total: entries.length,
    alive: 0,
    retreated: 0,
    classicDead: 0,
    missing: 0,
    hostile: 0,
    surrendered: 0,
    storyKia: 0,
    prologueAbsent: 0,
  };
  for (const e of entries) {
    if (e.status === 'alive') s.alive += 1;
    else if (e.status === 'retreated') s.retreated += 1;
    else if (e.status === 'classic_dead') s.classicDead += 1;
    else if (e.status === 'missing') s.missing += 1;
    else if (e.status === 'hostile') s.hostile += 1;
    else if (e.status === 'surrendered') s.surrendered += 1;
    else if (e.status === 'story_kia') s.storyKia += 1;
    else if (e.status === 'prologue_absent') s.prologueAbsent += 1;
  }
  return s;
}

/** 4 條宿敵命運線 × 3 格進度燈（對齊 STORY_FLAGS_AND_ROSTER_CHECK.md §一）。 */
export interface RivalStepDef {
  flagId: StoryFlagId;
  chapterId: string;
  label: string;
  hint: string;
  optionalForEndingC?: boolean;
}

export interface RivalDestinyLineDef {
  id: string;
  index: number;
  targetCharId: string;
  targetName: string;
  targetCode: string;
  finalFlag: StoryFlagId;
  note?: string;
  steps: readonly [RivalStepDef, RivalStepDef, RivalStepDef];
}

export const RIVAL_DESTINY_LINES: readonly RivalDestinyLineDef[] = [
  {
    id: 'rival1_tsukasa',
    index: 1,
    targetCharId: 'tsukasa',
    targetName: '黑羽 司',
    targetCode: 'C14',
    finalFlag: 'FLAG_RIVAL1_SHIORI_TRUTH',
    steps: [
      { flagId: 'FLAG_RIVAL1_CH02_TALK', chapterId: 'chapter02', label: 'Ch.02 交鋒伏筆', hint: '蒼真與黑羽 司 3 格內「對話」或交戰（雙保險）' },
      { flagId: 'FLAG_RIVAL1_CH08_TALK', chapterId: 'chapter08', label: 'Ch.08 大平原動搖', hint: '蒼真與黑羽 司相鄰「對話」或交戰（雙保險）' },
      { flagId: 'FLAG_RIVAL1_SHIORI_TRUTH', chapterId: 'chapter12', label: 'Ch.12 破印說得', hint: 'Turn 4 栞現身（自燃鎖 HP=1）後蒼真相鄰對話→綠色「破印一擊」' },
    ],
  },
  {
    id: 'rival2_saku',
    index: 2,
    targetCharId: 'saku',
    targetName: '霧島 朔',
    targetCode: 'C13',
    finalFlag: 'FLAG_RIVAL2_CH10_SPARE_MARS',
    steps: [
      { flagId: 'FLAG_RIVAL2_CH04_REN_TALK', chapterId: 'chapter04', label: 'Ch.04 夜襲呼喚', hint: '白石 蓮與霧島 朔相鄰「對話」或交戰（雙保險）' },
      { flagId: 'FLAG_RIVAL2_CH08_REN_TALK', chapterId: 'chapter08', label: 'Ch.08 大平原呼喚', hint: '白石 蓮與霧島 朔相鄰「對話」或交戰（雙保險）' },
      { flagId: 'FLAG_RIVAL2_CH10_SPARE_MARS', chapterId: 'chapter10', label: 'Ch.10 救贖加入', hint: '瑪爾斯鎖 1 撤退後、擊破神無月 零前，蒼真與蓮皆存活下由任一人相鄰對話' },
    ],
  },
  {
    id: 'rival3_valhart',
    index: 3,
    targetCharId: 'valhart',
    targetName: '瓦爾哈特',
    targetCode: 'C26',
    finalFlag: 'FLAG_RIVAL3_CH11_DUEL_SPARE',
    steps: [
      { flagId: 'FLAG_RIVAL3_CH03_SAVE_MINERS', chapterId: 'chapter03', label: 'Ch.03 救出礦工', hint: '救出全部 4 組法爾大陸民礦工俘虜' },
      { flagId: 'FLAG_RIVAL3_CH07_VETERANS', chapterId: 'chapter07', label: 'Ch.07 老將對話', hint: '巴頓與艾琳娜皆存活，任一人與瓦爾哈特相鄰對話或交戰' },
      { flagId: 'FLAG_RIVAL3_CH11_DUEL_SPARE', chapterId: 'chapter11', label: 'Ch.11 封刃結盟', hint: 'HP ≤ 15% 停攻後由蒼真相鄰對話→綠色「封刃一擊」結盟' },
    ],
  },
  {
    id: 'rival4_aurelia',
    index: 4,
    targetCharId: 'aurelia',
    targetName: '奧蕾莉亞',
    targetCode: 'C27',
    finalFlag: 'FLAG_RIVAL4_CH13_BREAK_STAFF',
    note: 'Ch.09 保全神官僅提供 Ch.13 東側通道地形與援軍延後優勢，不鎖奧蕾莉亞說得與結局 C。',
    steps: [
      { flagId: 'FLAG_RIVAL4_CH06_MIO_CLASH', chapterId: 'chapter06', label: 'Ch.06 鏡像交鋒', hint: '月見里 澪與奧蕾莉亞相鄰「對話」或交戰（雙保險）' },
      { flagId: 'FLAG_RIVAL4_CH09_MERCY', chapterId: 'chapter09', label: 'Ch.09 保全神官（選配）', hint: '戰後保全無辜神官獲東側密信優勢（未達成不鎖結局 C）', optionalForEndingC: true },
      { flagId: 'FLAG_RIVAL4_CH13_BREAK_STAFF', chapterId: 'chapter13', label: 'Ch.13 破印反戈', hint: '前置僅需 Ch.06 旗標；澪相鄰對話→綠色「破印一擊」破壞法杖' },
    ],
  },
] as const;

export type RivalLampState = 'done' | 'active' | 'upcoming' | 'missed' | 'skipped_optional';

export interface RivalStepStatus {
  def: RivalStepDef;
  done: boolean;
  lampState: RivalLampState;
}

export interface RivalLineStatus {
  def: RivalDestinyLineDef;
  steps: RivalStepStatus[];
  completedCount: number;
  recruited: boolean;
}

export function computeRivalLines(campaign: Campaign): RivalLineStatus[] {
  const curCh = chapterNumOf(campaign.chapterId);
  return RIVAL_DESTINY_LINES.map((def) => {
    const steps: RivalStepStatus[] = def.steps.map((s) => {
      const done = hasStoryFlag(campaign, s.flagId);
      const stepCh = chapterNumOf(s.chapterId);
      let lampState: RivalLampState;
      if (done) lampState = 'done';
      else if (curCh === stepCh) lampState = 'active';
      else if (curCh > stepCh) lampState = s.optionalForEndingC ? 'skipped_optional' : 'missed';
      else lampState = 'upcoming';
      return { def: s, done, lampState };
    });
    return {
      def,
      steps,
      completedCount: steps.filter((s) => s.done).length,
      recruited: hasStoryFlag(campaign, def.finalFlag),
    };
  });
}

/** 依章節回傳佐倉 栞軍議宿敵／關鍵提示。 */
export function chapterRivalBriefingHints(chapterId: string, campaign?: Campaign): string[] {
  const hints: string[] = [];
  for (const line of RIVAL_DESTINY_LINES) {
    for (const s of line.steps) {
      if (s.chapterId !== chapterId) continue;
      if (campaign && hasStoryFlag(campaign, s.flagId)) continue;
      hints.push(`【宿敵 #${line.index} ${line.targetName}】${s.hint}`);
    }
  }
  return hints;
}

/** Q5：Ch.09 未保全神官不鎖奧蕾莉亞說得與結局 C；僅影響 Ch.13 東側通道地形優勢。 */
export function canRecruitAureliaCh13(campaign: Campaign): { eligible: boolean; hasEastPassageAdvantage: boolean } {
  return {
    eligible: hasStoryFlag(campaign, 'FLAG_RIVAL4_CH06_MIO_CLASH'),
    hasEastPassageAdvantage: hasStoryFlag(campaign, 'FLAG_RIVAL4_CH09_MERCY'),
  };
}

/** Q5：結局 C 真結局解鎖條件＝4 條宿敵最終說得旗標全數達成（不含 Ch.09 optional 旗標）。 */
export function isEndingCUnlocked(campaign: Campaign): boolean {
  return RIVAL_DESTINY_LINES.every((line) => hasStoryFlag(campaign, line.finalFlag));
}

/** Q5：Ch.10 統一說得霧島 朔規則（瑪爾斯撤退後、蒼真與蓮皆存活下由任一人相鄰對話即可）。 */
export function canRecruitSakuCh10(
  state: GameState,
  campaign: Campaign,
  actor: Unit,
  target: Unit,
): { ok: boolean; reason?: string } {
  if (state.data.chapter.id !== 'chapter10') return { ok: false, reason: '非第 10 章' };
  if (target.charId !== 'saku' || !target.alive || target.faction === 'player') return { ok: false, reason: '非可說得目標' };
  if (!hasStoryFlag(campaign, 'FLAG_RIVAL2_CH04_REN_TALK') || !hasStoryFlag(campaign, 'FLAG_RIVAL2_CH08_REN_TALK')) {
    return { ok: false, reason: '缺少 Ch.04 或 Ch.08 霧島 朔對話前置旗標' };
  }
  const marsAlive = state.units.some((u) => u.charId === 'mars' && u.alive && !u.retreated);
  if (marsAlive) return { ok: false, reason: '須先令瑪爾斯 HP 鎖 1 撤退' };
  const soumaAlive = state.units.some((u) => (u.charId === 'kai' || u.charId === 'souma') && u.alive && u.faction === 'player');
  const renAlive = state.units.some((u) => u.charId === 'ren' && u.alive && u.faction === 'player');
  if (!soumaAlive || !renAlive) return { ok: false, reason: '須蒼真與白石 蓮皆存活' };
  const actorIsPair = actor.faction === 'player' && actor.alive && (actor.charId === 'kai' || actor.charId === 'souma' || actor.charId === 'ren');
  if (!actorIsPair) return { ok: false, reason: '須由蒼真或白石 蓮執行對話' };
  if (manhattan(actor, target) !== 1) return { ok: false, reason: '須與霧島 朔相鄰（1 格）' };
  return { ok: true };
}

/** Q5：Ch.10 擊破神無月 零前若尚未說得霧島 朔，必跳防呆確認窗。 */
export function ch10KannazukiKillGuard(
  state: GameState,
  campaign: Campaign,
  target: Unit,
  forecastDefenderHpAfter: number,
): { shouldWarn: boolean; title: string; message: string } {
  if (state.data.chapter.id !== 'chapter10' || target.charId !== 'kannazuki' || forecastDefenderHpAfter > 0) {
    return { shouldWarn: false, title: '', message: '' };
  }
  if (hasStoryFlag(campaign, 'FLAG_RIVAL2_CH10_SPARE_MARS')) {
    return { shouldWarn: false, title: '', message: '' };
  }
  const sakuHostile = state.units.some((u) => u.charId === 'saku' && u.alive && u.faction !== 'player');
  if (!sakuHostile) return { shouldWarn: false, title: '', message: '' };
  return {
    shouldWarn: true,
    title: '宿敵說得防呆警告',
    message: '尚未說得「霧島 朔」！先擊破神無月 零將無法說得霧島 朔（鎖定真結局 C），確定仍要發動致死攻擊嗎？',
  };
}

/** Q5：Ch.11–13 宿敵終局對話後解鎖綠色專屬指令「破印一擊／封刃一擊」資料鉤子。 */
export interface RivalFinisherHook {
  chapterId: string;
  targetCharId: string;
  actorCharIds: readonly string[];
  commandLabel: '封刃一擊' | '破印一擊';
  requiredFlags: readonly StoryFlagId[];
  rewardFlag: StoryFlagId;
  postOutcome: 'join_immediately' | 'retreat_then_join';
  hpThresholdPercent: number;
}

export const RIVAL_FINISHER_HOOKS: readonly RivalFinisherHook[] = [
  {
    chapterId: 'chapter11',
    targetCharId: 'valhart',
    actorCharIds: ['kai', 'souma'],
    commandLabel: '封刃一擊',
    requiredFlags: ['FLAG_RIVAL3_CH03_SAVE_MINERS', 'FLAG_RIVAL3_CH07_VETERANS'],
    rewardFlag: 'FLAG_RIVAL3_CH11_DUEL_SPARE',
    postOutcome: 'join_immediately',
    hpThresholdPercent: 15,
  },
  {
    chapterId: 'chapter12',
    targetCharId: 'tsukasa',
    actorCharIds: ['kai', 'souma'],
    commandLabel: '破印一擊',
    requiredFlags: ['FLAG_RIVAL1_CH02_TALK', 'FLAG_RIVAL1_CH08_TALK'],
    rewardFlag: 'FLAG_RIVAL1_SHIORI_TRUTH',
    postOutcome: 'retreat_then_join',
    hpThresholdPercent: 20,
  },
  {
    chapterId: 'chapter13',
    targetCharId: 'aurelia',
    actorCharIds: ['mio'],
    commandLabel: '破印一擊',
    requiredFlags: ['FLAG_RIVAL4_CH06_MIO_CLASH'],
    rewardFlag: 'FLAG_RIVAL4_CH13_BREAK_STAFF',
    postOutcome: 'join_immediately',
    hpThresholdPercent: 20,
  },
] as const;

const rivalTalkKey = (chapterId: string, targetCharId: string): string => `${chapterId}:${targetCharId}`;

export function markRivalFinalTalkUnlocked(state: GameState, chapterId: string, targetCharId: string): void {
  state.rivalTalkUnlocked ??= new Set<string>();
  state.rivalTalkUnlocked.add(rivalTalkKey(chapterId, targetCharId));
}

export function isRivalFinalTalkUnlocked(state: GameState, chapterId: string, targetCharId: string): boolean {
  return state.rivalTalkUnlocked?.has(rivalTalkKey(chapterId, targetCharId)) ?? false;
}

export interface SealBreakCommandInfo {
  hook: RivalFinisherHook;
  label: '封刃一擊' | '破印一擊';
  target: Unit;
}

export function availableSealBreakCommand(
  state: GameState,
  campaign: Campaign,
  actor: Unit,
): SealBreakCommandInfo | null {
  if (!actor.alive || actor.faction !== 'player') return null;
  const chId = state.data.chapter.id;
  for (const hook of RIVAL_FINISHER_HOOKS) {
    if (hook.chapterId !== chId) continue;
    if (!hook.actorCharIds.includes(actor.charId)) continue;
    if (!hook.requiredFlags.every((f) => hasStoryFlag(campaign, f))) continue;
    if (hasStoryFlag(campaign, hook.rewardFlag)) continue;
    if (!isRivalFinalTalkUnlocked(state, chId, hook.targetCharId)) continue;
    const target = state.units.find(
      (u) => u.charId === hook.targetCharId && u.alive && u.faction !== 'player' && manhattan(actor, u) === 1,
    );
    if (target) return { hook, label: hook.commandLabel, target };
  }
  return null;
}

export function executeSealBreakStrike(
  state: GameState,
  campaign: Campaign,
  actor: Unit,
  target: Unit,
): { ok: true; label: '封刃一擊' | '破印一擊'; rewardFlag: StoryFlagId; postOutcome: 'join_immediately' | 'retreat_then_join' } | { ok: false; reason: string } {
  const cmd = availableSealBreakCommand(state, campaign, actor);
  if (!cmd || cmd.target.uid !== target.uid) {
    return { ok: false, reason: '尚未解鎖破印一擊／封刃一擊或目標不在相鄰格' };
  }
  // 非致死強制鎖 HP=1，寫入宿敵說得完成旗標
  target.hp = 1;
  setStoryFlag(campaign, cmd.hook.rewardFlag, true);
  if (cmd.hook.postOutcome === 'join_immediately') {
    target.faction = 'player';
    target.team = undefined;
    target.ai = undefined;
    target.acted = true;
    if (!campaign.recruited.includes(target.charId)) campaign.recruited.push(target.charId);
  } else {
    // Ch.12 黑羽司解除魔紋後劇痛昏厥退場，Ch.13 復歸出戰
    target.alive = false;
    target.retreated = true;
  }
  return { ok: true, label: cmd.label, rewardFlag: cmd.hook.rewardFlag, postOutcome: cmd.hook.postOutcome };
}

/** Q5 外傳分級排程與 Ch.14 雙軍 27 人編成常數。 */
export interface SideChapterScheduleEntry {
  id: string;
  title: string;
  tier: 'mandatory_mainline' | 'post_expansion';
  note: string;
}

export const SIDE_CHAPTER_SCHEDULE: readonly SideChapterScheduleEntry[] = [
  { id: 'chapter11x', title: 'Ch.11x《暗影密道・結衣奪還戰》', tier: 'mandatory_mainline', note: '隨主線必做（連接 Ch.11→Ch.12 玲奈投降分支）' },
  { id: 'chapter08x', title: 'Ch.08x 外傳', tier: 'post_expansion', note: '後段擴充' },
  { id: 'chapter07x', title: 'Ch.07x 外傳', tier: 'post_expansion', note: '後段擴充' },
  { id: 'chapter05x', title: 'Ch.05x 外傳', tier: 'post_expansion', note: '後段擴充' },
] as const;

export const CH14_DUAL_ARMY_CONFIG = {
  totalRoster: 27,
  outerRingMaxDeploy: 13,
  coreSanctumMaxDeploy: 14,
  requiredCoreCharIds: ['kai', 'mio'] as readonly string[],
} as const;

export type RosterModalTab = 'students' | 'rivals';

function lampText(s: RivalLampState): string {
  if (s === 'done') return '已完成';
  if (s === 'active') return '本章';
  if (s === 'missed') return '錯過';
  if (s === 'skipped_optional') return '未達成(不鎖C)';
  return '未到';
}

/** 渲染雙頁籤《佐倉 栞的點名簿＋宿敵命運線》彈窗 HTML。 */
export function rosterModalHtml(
  data: GameData,
  campaign: Campaign,
  activeTab: RosterModalTab = 'students',
  battleUnits?: Unit[],
): string {
  const entries = computeRosterEntries(data, campaign, battleUnits);
  const sum = summarizeRoster(entries);
  const rivals = computeRivalLines(campaign);
  const rivalDoneCount = rivals.filter((r) => r.recruited).length;
  const chHints = chapterRivalBriefingHints(campaign.chapterId, campaign);

  const tabBar = `<div class="roster-tabs" role="tablist" aria-label="點名簿與宿敵線切換">
    <button class="ux-btn ${activeTab === 'students' ? 'primary' : ''}" data-roster-tab="students" role="tab" aria-selected="${activeTab === 'students'}">二年 B 班點名簿（29人）</button>
    <button class="ux-btn ${activeTab === 'rivals' ? 'primary' : ''}" data-roster-tab="rivals" role="tab" aria-selected="${activeTab === 'rivals'}">宿敵命運線（${rivalDoneCount}/4）</button>
  </div>`;

  let bodyHtml = '';
  if (activeTab === 'students') {
    const renderRow = (e: StudentRosterEntry) => `<div class="roster-row rs-${e.status}">
      <span class="roster-no">${String(e.def.seatNo).padStart(2, '0')}</span>
      <span class="roster-name">${e.def.name}</span>
      <span class="roster-state">${e.statusLabel}</span>
      <span class="roster-detail">${e.detailText}</span>
    </div>`;
    const left = entries.slice(0, 15).map(renderRow).join('');
    const right = entries.slice(15, 29).map(renderRow).join('');
    bodyHtml = `
      <div class="roster-summary">
        存活 ${sum.alive}${sum.retreated ? `｜撤退 ${sum.retreated}` : ''}${sum.classicDead ? `｜陣亡 ${sum.classicDead}` : ''}｜失散/敵陣 ${sum.missing + sum.hostile}｜投降 ${sum.surrendered}｜主線戰死 ${sum.storyKia}｜序章缺席 ${sum.prologueAbsent}
      </div>
      <div class="roster-book">
        <div class="roster-page"><div class="roster-page-head">左頁｜1–15 號</div>${left}</div>
        <div class="roster-page"><div class="roster-page-head">右頁｜16–29 號</div>${right}</div>
      </div>
      <div class="roster-foot-notes">
        <div>${ROSTER_KEEPER_NOTE}</div>
        <div>${KANNAZUKI_MEMORIAL_NOTE}</div>
      </div>`;
  } else {
    const endingC = isEndingCUnlocked(campaign);
    const hintBox = chHints.length
      ? `<div class="rival-hint-box"><b>本章軍議提醒：</b>${chHints.map((h) => `<div>・${h}</div>`).join('')}</div>`
      : `<div class="rival-hint-box subtle">本章無尚未完成之宿敵對話事件。</div>`;
    const cards = rivals.map((line) => {
      const lamps = line.steps.map((st, idx) => `<div class="rival-lamp-row">
        <span class="rival-lamp ${st.lampState}" title="${lampText(st.lampState)}">${st.done ? '●' : st.lampState === 'active' ? '◎' : '○'}</span>
        <div class="rival-step-text"><b>${idx + 1}. ${st.def.label}</b><span>${st.def.hint}</span></div>
        <span class="rival-step-badge ${st.lampState}">${lampText(st.lampState)}</span>
      </div>`).join('');
      return `<div class="rival-card ${line.recruited ? 'recruited' : ''}">
        <div class="rival-card-head"><b>宿敵 #${line.def.index}　${line.def.targetName}（${line.def.targetCode}）</b><span>${line.recruited ? '已說得' : `${line.completedCount}/3`}</span></div>
        <div class="rival-lamps">${lamps}</div>
        ${line.def.note ? `<div class="rival-note">※ ${line.def.note}</div>` : ''}
      </div>`;
    }).join('');
    bodyHtml = `
      <div class="roster-summary">真結局 C 解鎖進度：<b>${rivalDoneCount}/4</b>${endingC ? '（已解鎖！Ch.14 終局可三選一）' : '（集齊 4 位宿敵最終旗標即可解鎖）'}</div>
      ${hintBox}
      <div class="rival-grid">${cards}</div>`;
  }

  return `<div class="ux-panel roster-panel">
    <div class="roster-head">
      <h3>📖 佐倉 栞的點名簿與宿敵命運線</h3>
      <button class="ux-btn" id="roster-close" aria-label="關閉點名簿">關閉</button>
    </div>
    ${tabBar}
    ${bodyHtml}
  </div>`;
}
