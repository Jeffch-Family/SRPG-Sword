import type { Campaign } from './campaign';
import type { DropEntry, Faction, FactionHateMap, GateState, MinerCageStatus, TurnPhase, Unit, UnitStatus } from './types';

export const SAVE_VERSION = 1;
export const SAVE_SLOTS = 3;

export interface SaveData {
  version: number;
  savedAt: string; // ISO
  campaign: Campaign;
}

export interface SuspendUnit {
  uid: string; charId: string; faction: Faction;
  level: number; exp: number; stats: Unit['stats']; maxHp: number; hp: number;
  x: number; y: number; inventory: Unit['inventory'];
  weapons?: Unit['weapons']; items?: Unit['items']; equippedWeaponIndex?: number; wlv?: number; winPoints?: number; traits?: Unit['traits'];
  isBoss: boolean; isNamed?: boolean; ai?: string; alertAi?: string; activateTurn?: number; activateAi?: string; captiveGroup?: string; stealthDormant?: boolean;
  isStructure?: boolean; cannotCounter?: boolean; immuneToCrit?: boolean; immuneToStatus?: boolean; cannotHeal?: boolean;
  acted: boolean; alive: boolean; escaped?: boolean; goldDrop: number;
  selfBurnPercent?: number; nonLethalLock?: boolean; escapeBeforeRecruit?: boolean; retreatOnZero?: boolean;
  statuses?: UnitStatus[]; sealCooldown?: number;
  dropTable?: DropEntry[];
}

export interface SuspendData {
  version: number;
  savedAt: string;
  campaign: Campaign;
  chapterId: string;
  turn: number;
  phase: TurnPhase;
  units: SuspendUnit[];
  eventsDone: number[];
  openedChests?: string[];
  visitedVillages?: string[];
  minerCages?: Record<string, MinerCageStatus>;
  gates?: Record<string, GateState>;
  stealthAlerted?: boolean;
  alertTurn?: number;
  factionHate?: FactionHateMap;
  refreshedThisTurn?: string[];
  rivalTalkUnlocked?: string[];
  bossDialogueDone: boolean;
  goldEarned: number;
}

export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

const slotKey = (slot: number) => `srpg-sword:save:${slot}`;
const SUSPEND_KEY = 'srpg-sword:suspend';

function parse<T extends { version: number }>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw) as T;
    if (obj.version !== SAVE_VERSION) return null; // 版本不符視為無存檔（未來在此遷移）
    return obj;
  } catch { return null; }
}

export function serializeCampaign(campaign: Campaign, now = new Date()): SaveData {
  return { version: SAVE_VERSION, savedAt: now.toISOString(), campaign: structuredClone(campaign) };
}

export function saveToSlot(storage: StorageLike, slot: number, campaign: Campaign): SaveData {
  const data = serializeCampaign(campaign);
  storage.setItem(slotKey(slot), JSON.stringify(data));
  return data;
}

export function loadFromSlot(storage: StorageLike, slot: number): SaveData | null {
  return parse<SaveData>(storage.getItem(slotKey(slot)));
}

export function listSlots(storage: StorageLike): (SaveData | null)[] {
  return Array.from({ length: SAVE_SLOTS }, (_, i) => loadFromSlot(storage, i));
}

export function snapshotUnits(units: Unit[]): SuspendUnit[] {
  return units.map((u) => ({
    uid: u.uid, charId: u.charId, faction: u.faction,
    level: u.level, exp: u.exp, stats: { ...u.stats }, maxHp: u.maxHp, hp: u.hp,
    x: u.x, y: u.y, inventory: u.inventory.map((i) => ({ ...i })),
    weapons: (u.weapons ?? []).map((i) => ({ ...i })), items: (u.items ?? []).map((i) => ({ ...i })),
    equippedWeaponIndex: u.equippedWeaponIndex,
    wlv: u.wlv, winPoints: u.winPoints, traits: [...(u.traits ?? [])],
    isBoss: u.isBoss, isNamed: u.isNamed, ai: u.ai,
    ...(u.alertAi ? { alertAi: u.alertAi } : {}),
    ...(typeof u.activateTurn === 'number' ? { activateTurn: u.activateTurn } : {}),
    ...(u.activateAi ? { activateAi: u.activateAi } : {}),
    ...(u.captiveGroup ? { captiveGroup: u.captiveGroup } : {}),
    ...(u.stealthDormant ? { stealthDormant: true } : {}),
    ...(u.isStructure ? { isStructure: true } : {}),
    ...(u.cannotCounter ? { cannotCounter: true } : {}),
    ...(u.immuneToCrit ? { immuneToCrit: true } : {}),
    ...(u.immuneToStatus ? { immuneToStatus: true } : {}),
    ...(u.cannotHeal ? { cannotHeal: true } : {}),
    acted: u.acted, alive: u.alive,
    ...(u.escaped ? { escaped: true } : {}), goldDrop: u.goldDrop,
    ...(typeof u.selfBurnPercent === 'number' && u.selfBurnPercent > 0 ? { selfBurnPercent: u.selfBurnPercent } : {}),
    ...(u.nonLethalLock ? { nonLethalLock: true } : {}),
    ...(u.escapeBeforeRecruit ? { escapeBeforeRecruit: true } : {}),
    ...(u.retreatOnZero ? { retreatOnZero: true } : {}),
    ...(u.statuses?.length ? { statuses: u.statuses.map((s) => ({ ...s })) } : {}),
    ...(typeof u.sealCooldown === 'number' && u.sealCooldown > 0 ? { sealCooldown: u.sealCooldown } : {}),
    ...(u.dropTable?.length ? { dropTable: u.dropTable.map((d) => ({ ...d })) } : {}),
  }));
}

export function saveSuspend(storage: StorageLike, data: Omit<SuspendData, 'version' | 'savedAt'>): SuspendData {
  const full: SuspendData = { ...structuredClone(data), version: SAVE_VERSION, savedAt: new Date().toISOString() };
  storage.setItem(SUSPEND_KEY, JSON.stringify(full));
  return full;
}

export function loadSuspend(storage: StorageLike): SuspendData | null {
  return parse<SuspendData>(storage.getItem(SUSPEND_KEY));
}

export function clearSuspend(storage: StorageLike): void {
  storage.removeItem(SUSPEND_KEY);
}
