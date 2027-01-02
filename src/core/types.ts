export type StatKey = 'hp' | 'str' | 'mag' | 'skl' | 'spd' | 'lck' | 'def' | 'res' | 'cha' | 'con';
export type Stats = Record<StatKey, number>;
export type MovType = 'foot' | 'mounted' | 'flying' | 'armored' | 'stealth';
export type Faction = 'player' | 'ally_npc' | 'enemy' | 'enemy2';
export type TurnPhase = Faction;
export type AiTeam = 'player' | 'enemy' | 'ally' | 'third_party';
export interface FactionHateEntry { bonus: number; turns: number }
export type FactionHateMap = Partial<Record<AiTeam, Partial<Record<AiTeam, FactionHateEntry>>>>;
export type GameMode = 'casual' | 'classic';
export type Trait = 'mounted' | 'flying' | 'armored' | 'undead' | 'demon' | 'beast' | 'dragon';
export const ALL_TRAITS: Trait[] = ['mounted','flying','armored','undead','demon','beast','dragon'];
export type StatusId = 'poison' | 'freeze' | 'seal';
export type SealScope = 'skill' | 'magic' | 'skill_and_magic';
export interface UnitStatus {
  id: StatusId;
  turns: number;
  sealScope?: SealScope;
}
export type MagicElementId = 'fire' | 'thunder' | 'wind' | 'ice' | 'dark' | 'light';
export interface DropEntry { itemId: string; chance: number }
export interface Pos { x: number; y: number }

export type UltTier = 'generic' | 'hero' | 'boss';
export interface UltStyle {
  tier: UltTier; cutin: boolean; quote: string;
  themeColor: string; accentColor: string; fxPreset: string; cutinOffsetY: number;
}
export interface CharacterDef {
  id: string; name: string; title?: string; classId: string;
  faction: Faction | string; level: number;
  baseStats: Stats & { mov?: number };
  growthRates: Record<string, number>;
  weaponRanks?: Record<string, string>;
  skillIds: string[]; inventory: string[]; fullName?: string;
  wlv?: number; wlvGrowth?: number; weaponTypes?: string[]; traits?: Trait[];
  promotionStage?: number; promotionLine?: string[]; promotionRoute?: string;
  promotionUnlocks?: Record<number, { weaponTypes?: string[]; skillIds?: string[] }>;
  portrait: string; mapSprite?: string; battleSprite?: string;
  dropTable?: DropEntry[];
  colorTheme: string; ultStyle?: UltStyle; isLord?: boolean; isProtected?: boolean; isNamed?: boolean; defaultFacing?: 'left' | 'right';
  [key: string]: unknown;
}
export interface ClassDef {
  id: string; name: string; movType: MovType; baseMov: number;
  usableWeapons: string[]; traits?: Trait[]; statCaps?: Record<string, number>;
  growthBonuses?: Partial<Record<StatKey, number>>;
  promotion?: { to: string; levelReq: number; bonuses: Record<string, number> };
  [key: string]: unknown;
}
export interface WeaponDef {
  id: string; name: string; type: string;
  might: number; hit: number; crit: number; weight: number;
  range: [number, number]; uses: number; rankReq?: string; price?: number;
  effectiveAgainst?: string[]; magic?: boolean; healAmount?: number;
  reqWlv?: number; exclusiveCharId?: string; element?: MagicElementId;
  damageType?: 'physical' | 'magic'; passive?: string;
  effect?: string; prepOnly?: boolean; classicOnly?: boolean;
  statBoost?: Partial<Record<StatKey, number>>;
  inflictStatus?: { id: StatusId; turns?: number; sealScope?: SealScope };
  tags?: string[];
  [key: string]: unknown;
}
export interface SkillDef {
  id: string; name: string; type: string; trigger: string;
  activation: { formula: string; rate?: number; bonus?: number };
  value: number; cutIn?: boolean; description?: string;
  [key: string]: unknown;
}
export interface TerrainDef {
  id: string; name: string;
  moveCost: Record<string, number>;
  avoidBonus: number; defBonus: number; resBonus?: number; healPercent: number; damagePerTurn?: number; moveHint?: string; tile?: string;
  indoor?: boolean;
  [key: string]: unknown;
}
export interface DeployDef {
  characterId: string; x: number; y: number;
  ai?: string; alertAi?: string; activateTurn?: number; activateAi?: string; captiveGroup?: string; stealthDormant?: boolean;
  isBoss?: boolean; isNamed?: boolean; faction?: string; level?: number; gold?: number;
  isStructure?: boolean; cannotCounter?: boolean; immuneToCrit?: boolean; immuneToStatus?: boolean; cannotHeal?: boolean;
  inventory?: string[];
  retreatHpPercent?: number;
  retreatOnZero?: boolean;
  selfBurnPercent?: number;
  nonLethalLock?: boolean;
  escapeBeforeRecruit?: boolean;
  dropTable?: DropEntry[];
  [key: string]: unknown;
}
export interface EventCondition {
  type: 'unit_hp_below';
  charId: string;
  hpBelow: number;
}
export interface ChapterEvent {
  trigger: string; turn?: number; phase?: TurnPhase; action: string;
  units?: DeployDef[]; dialogueId?: string;
  alertDelay?: number;
  condition?: EventCondition;
  [key: string]: unknown;
}
export interface IronGateDef {
  id: string;
  x: number;
  y: number;
  hp: number;
  def: number;
  openedTerrain?: string;
  releasesCaptives?: string[];
}
export interface GateState {
  hp: number;
  maxHp: number;
  def: number;
  open: boolean;
}
export interface StealthConfig {
  stealthTurns: number;
  alertLineY: number;
  patrolMinY?: number;
  patrolMaxY?: number;
}
export interface CaptiveConfig {
  charIds: string[];
  escapeCharIds?: string[];
  fullRewardBexp?: number;
  standardRewardBexp?: number;
  fullRewardItemId?: string;
}
export interface ChestDef {
  id?: string;
  x: number;
  y: number;
  itemId?: string;
  gold?: number;
}
export interface VillageDef {
  id: string;
  x: number;
  y: number;
  itemId?: string;
  gold?: number;
  label?: string;
}
export interface MinerCageDef {
  id: string;
  x: number;
  y: number;
  executeTurn: number;
  label?: string;
}
export type MinerCageStatus = 'trapped' | 'rescued' | 'executed';
export interface ChapterDef {
  id: string; title: string;
  map: { width: number; height: number; terrain: string[]; legend: Record<string, string> };
  playerDeploy: DeployDef[]; enemies: DeployDef[];
  allyNpcs?: DeployDef[];
  victory: { type: string; [key: string]: unknown };
  defeat: { type: string; [key: string]: unknown };
  events: ChapterEvent[];
  chests?: ChestDef[];
  villages?: VillageDef[];
  minerCages?: MinerCageDef[];
  ironGates?: IronGateDef[];
  stealthConfig?: StealthConfig;
  captiveConfig?: CaptiveConfig;
  turnLimit?: number;
  turnWarningStart?: number;
  objectiveTiles?: Pos[];
  escapeTiles?: Pos[];
  allRescuedFlag?: string;
  deploySlots?: Pos[]; maxDeploy?: number; clearGold?: number;
  indoor?: boolean;
  isSkirmish?: boolean;
  skirmishBaseChapterId?: string;
  skirmishRecommendedLevel?: number;
  dialogues?: { opening?: string; boss?: string; ending?: string };
  bgm?: { opening?: string; map?: string; mapEnemy?: string; battle?: string; boss?: string };
  [key: string]: unknown;
}
export interface ForgeInput { itemId: string; count: number }
export interface ForgeUpgradeReq {
  might: number; hit: number; crit: number; gold: number;
  materials: ForgeInput[];
}
export interface ForgeRecipeDef {
  id: string; name: string; output: string;
  inputs: ForgeInput[]; altInputs?: ForgeInput[];
  gold: number; chapterReq: number; unique?: boolean; note?: string;
}
export interface ForgeDismantleDef {
  itemId: string; outputs: ForgeInput[]; note?: string;
}
export interface ForgeRepairConfig {
  genericCostFactor: number;
  earlySpecialGoldCost: number;
  earlySpecialMaterial: string;
  earlySpecialAltMaterial?: string;
  specialGoldCost: number;
  specialMaterial: string;
  specialMagicMaterial: string;
}
export interface ForgeConfig {
  upgradeRequirements: Record<string, ForgeUpgradeReq>;
  recipes: ForgeRecipeDef[];
  dismantle: ForgeDismantleDef[];
  repair: ForgeRepairConfig;
}
export interface SupportBonus {
  atk?: number;
  def?: number;
  hit?: number;
  avoid?: number;
  crit?: number;
}
export interface SupportPairDef {
  id: string;
  pair: [string, string];
  title: string;
  bonuses: SupportBonus;
}
export interface Unit {
  uid: string; charId: string; name: string; title?: string; classId: string;
  faction: Faction; team?: AiTeam; level: number; exp: number;
  stats: Stats; maxHp: number; hp: number; mov: number;
  x: number; y: number;
  /** #22 4+4分欄：weapons=武器/魔法書/法杖(<=4)，items=道具/飾品(<=4)；inventory=兩欄同步合併檢視(舊存檔/舊測試相容)。 */
  weapons: ItemInstance[]; items: ItemInstance[];
  inventory: ItemInstance[];
  /** #22-v4 目前裝備在 weapons 欄的索引；切換只移金框，不重排槽位。 */
  equippedWeaponIndex?: number;
  wlv: number; wlvGrowth: number; winPoints: number;
  traits: Trait[]; weaponTypes: string[]; promotionStage: number; promotionLine?: string[]; promotionRoute?: string; fullName?: string;
  promotionUnlocks?: Record<number, { weaponTypes?: string[]; skillIds?: string[] }>;
  /** #22-v2 DEBUG人為標記（與天生traits分開，速查/預測顯示[魔物]/[飛行]）。 */
  debugTags?: string[];
  skillIds: string[]; colorTheme: string;
  isLord: boolean; isBoss: boolean; isNamed?: boolean; ai?: string;
  alertAi?: string; activateTurn?: number; activateAi?: string; captiveGroup?: string; stealthDormant?: boolean;
  isStructure?: boolean; cannotCounter?: boolean; immuneToCrit?: boolean; immuneToStatus?: boolean; cannotHeal?: boolean;
  retreatHpPercent?: number;
  retreatOnZero?: boolean;
  selfBurnPercent?: number;
  nonLethalLock?: boolean;
  escapeBeforeRecruit?: boolean;
  acted: boolean; alive: boolean; escaped?: boolean; retreated?: boolean; goldDrop: number;
  statuses?: UnitStatus[];
  sealCooldown?: number;
  dropTable?: DropEntry[];
  growthRates: Record<string, number>; portrait: string;
}
/** 道具實例：同一種武器可有多把、各自耐久與鍛冶等級（0–3）（商店/倉庫/存檔以此為單位）。 */
export interface ItemInstance { itemId: string; uses: number; forgeLevel?: number }
export interface ShopDef { chapterId: string; armory: string[]; itemShop: string[]; stockLimits?: Record<string, number> }
export interface DialogueLine {
  speaker: string | null; text: string;
  side?: 'left' | 'right';
  expression?: 'normal' | 'smile' | 'angry' | 'sad';
  /** 可選：過場故事背景 key（對應 BACKGROUNDS，設定後延續至下一次切換）。 */
  bg?: string;
  /** 可選：過場氣氛配樂 key（對應 BGM_TRACKS.md §五～七，未入庫擴充鍵由 resolveCueBgm 安全降級）。 */
  bgm?: string;
  /** 可選：台詞出現時播放一次之演出／氣氛音效 key（由 playCueSfx 安全解析，缺檔靜默略過）。 */
  sfx?: string;
}
export interface DialogueDef { id: string; lines: DialogueLine[] }
export interface GameData {
  characters: Map<string, CharacterDef>;
  classes: Map<string, ClassDef>;
  weapons: Map<string, WeaponDef>;
  skills: Map<string, SkillDef>;
  terrains: Map<string, TerrainDef>;
  chapter: ChapterDef;
  chapters: Map<string, ChapterDef>;
  shops: Map<string, ShopDef>;
  dialogues: Map<string, DialogueDef>;
  items: Map<string, WeaponDef>;
  forge?: ForgeConfig;
  supports?: SupportPairDef[];
}
