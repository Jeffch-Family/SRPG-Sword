export type StatKey = 'hp' | 'str' | 'mag' | 'skl' | 'spd' | 'lck' | 'def' | 'res' | 'cha' | 'con';
export type Stats = Record<StatKey, number>;
export type MovType = 'foot' | 'mounted' | 'flying' | 'armored';
export type Faction = 'player' | 'enemy';
export interface Pos { x: number; y: number }

export interface CharacterDef {
  id: string; name: string; title?: string; classId: string;
  faction: Faction | string; level: number;
  baseStats: Stats & { mov?: number };
  growthRates: Record<string, number>;
  weaponRanks?: Record<string, string>;
  skillIds: string[]; inventory: string[];
  portrait: string; mapSprite?: string; battleSprite?: string;
  colorTheme: string; isLord?: boolean; isNamed?: boolean;
  [key: string]: unknown;
}
export interface ClassDef {
  id: string; name: string; movType: MovType; baseMov: number;
  usableWeapons: string[]; statCaps?: Record<string, number>;
  growthBonuses?: Partial<Record<StatKey, number>>;
  promotion?: { to: string; levelReq: number; bonuses: Record<string, number> };
  [key: string]: unknown;
}
export interface WeaponDef {
  id: string; name: string; type: string;
  might: number; hit: number; crit: number; weight: number;
  range: [number, number]; uses: number; rankReq?: string; price?: number;
  effectiveAgainst?: string[]; magic?: boolean; healAmount?: number;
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
  avoidBonus: number; defBonus: number; healPercent: number; tile?: string;
  [key: string]: unknown;
}
export interface DeployDef {
  characterId: string; x: number; y: number;
  ai?: string; inventory?: string[]; isBoss?: boolean; isNamed?: boolean; faction?: string; level?: number; gold?: number;
  [key: string]: unknown;
}
export interface ChapterEvent {
  trigger: string; turn?: number; action: string;
  units?: DeployDef[]; dialogueId?: string;
  [key: string]: unknown;
}
export interface ChapterDef {
  id: string; title: string;
  map: { width: number; height: number; terrain: string[]; legend: Record<string, string> };
  playerDeploy: DeployDef[]; enemies: DeployDef[];
  victory: { type: string; [key: string]: unknown };
  defeat: { type: string; [key: string]: unknown };
  events: ChapterEvent[];
  deploySlots?: Pos[]; maxDeploy?: number; clearGold?: number;
  dialogues?: { opening?: string; boss?: string; ending?: string };
  bgm?: { map?: string; battle?: string };
  [key: string]: unknown;
}
export interface Unit {
  uid: string; charId: string; name: string; title?: string; classId: string;
  faction: Faction; level: number; exp: number;
  stats: Stats; maxHp: number; hp: number; mov: number;
  x: number; y: number;
  inventory: ItemInstance[];
  skillIds: string[]; colorTheme: string;
  isLord: boolean; isBoss: boolean; isNamed?: boolean; ai?: string;
  acted: boolean; alive: boolean; goldDrop: number;
  growthRates: Record<string, number>; portrait: string;
}
/** 道具實例：同一種武器可有多把、各自耐久（商店/倉庫/存檔以此為單位）。 */
export interface ItemInstance { itemId: string; uses: number }
export interface ShopDef { chapterId: string; armory: string[]; itemShop: string[] }
export interface DialogueLine {
  speaker: string | null; text: string;
  side?: 'left' | 'right';
  expression?: 'normal' | 'smile' | 'angry' | 'sad';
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
}
