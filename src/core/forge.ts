import type { GameData, ItemInstance, WeaponDef } from './types';
import type { Campaign } from './campaign';

export const MAX_FORGE_LEVEL = 3;
export const FORGE_UNLOCK_CHAPTER_NUM = 4;

export interface ForgeLevelBonus {
  level: 1 | 2 | 3;
  might: number;
  hit: number;
  crit: number;
  cost: number;
}

/** 鍛冶強化加成表（+1～+3）：溫和漸進強化，避免打破數值上限與經濟曲線。 */
export const FORGE_LEVEL_TABLE: Record<1 | 2 | 3, ForgeLevelBonus> = {
  1: { level: 1, might: 1, hit: 5, crit: 0, cost: 400 },
  2: { level: 2, might: 2, hit: 10, crit: 5, cost: 800 },
  3: { level: 3, might: 3, hit: 15, crit: 10, cost: 1400 },
};

const UNFORGEABLE_TYPES = new Set(['item', 'monster', 'staff', 'song']);

/** 從 chapterId 解析章節編號（例："chapter04" → 4；無數字回傳 0）。 */
export function chapterNumberOf(chapterId: string): number {
  const m = /(\d+)/.exec(chapterId);
  return m ? Number(m[1]) : 0;
}

/** 鍛冶工坊於 Ch.04《黎明堡之夜》起於整備大廳正式解鎖。 */
export function isForgeUnlocked(chapterId: string): boolean {
  return chapterNumberOf(chapterId) >= FORGE_UNLOCK_CHAPTER_NUM;
}

/** 將 forgeLevel 夾限為合法整數 0..3（舊存檔缺省或非法值安全歸 0）。 */
export function clampForgeLevel(lv: unknown): number {
  if (typeof lv !== 'number' || !Number.isFinite(lv)) return 0;
  return Math.max(0, Math.min(MAX_FORGE_LEVEL, Math.floor(lv)));
}

/** 取得指定強化等級之累積加成。 */
export function forgeBonusFor(forgeLevel?: number): { might: number; hit: number; crit: number } {
  const lv = clampForgeLevel(forgeLevel);
  if (lv <= 0) return { might: 0, hit: 0, crit: 0 };
  const row = FORGE_LEVEL_TABLE[lv as 1 | 2 | 3];
  return { might: row.might, hit: row.hit, crit: row.crit };
}

/** 取得下一階鍛冶升級規格；已達 +3 上限回傳 null。 */
export function nextForgeUpgrade(forgeLevel?: number): ForgeLevelBonus | null {
  const lv = clampForgeLevel(forgeLevel);
  if (lv >= MAX_FORGE_LEVEL) return null;
  return FORGE_LEVEL_TABLE[(lv + 1) as 1 | 2 | 3];
}

/** 格式化顯示名稱（+1～+3 附加於武器名後）。 */
export function formatForgedWeaponName(name: string, forgeLevel?: number): string {
  const lv = clampForgeLevel(forgeLevel);
  return lv > 0 ? `${name} +${lv}` : name;
}

/**
 * 依 ItemInstance.forgeLevel 計算實際戰鬥／顯示用 WeaponDef：
 * - 未強化（0 或 undefined）直接回傳原物件參考，零額外配置。
 * - 已強化（1..3）套用威力／命中／必殺加成與 +N 顯示名稱。
 */
export function effectiveWeaponDef(
  def: WeaponDef | null,
  inst?: Pick<ItemInstance, 'forgeLevel'> | null,
): WeaponDef | null {
  if (!def) return null;
  const lv = clampForgeLevel(inst?.forgeLevel);
  if (lv <= 0 || UNFORGEABLE_TYPES.has(def.type)) return def;
  const bonus = forgeBonusFor(lv);
  return {
    ...def,
    name: formatForgedWeaponName(def.name, lv),
    might: def.might + bonus.might,
    hit: def.hit + bonus.hit,
    crit: def.crit + bonus.crit,
  };
}

export type CanForgeResult =
  | { ok: true; def: WeaponDef; currentLevel: number; next: ForgeLevelBonus }
  | { ok: false; reason: string };

/** 檢驗指定武器實例是否可進行下一階鍛冶強化。 */
export function canForgeWeapon(
  data: GameData,
  campaign: Campaign,
  item: ItemInstance | null | undefined,
  opts?: { ignoreChapterLock?: boolean },
): CanForgeResult {
  if (!opts?.ignoreChapterLock && !isForgeUnlocked(campaign.chapterId)) {
    return { ok: false, reason: '鍛冶工坊於 Ch.04 起解鎖' };
  }
  if (!item) return { ok: false, reason: '未指定武器' };
  const def = data.weapons.get(item.itemId);
  if (!def) return { ok: false, reason: '未知的武器資料' };
  if (UNFORGEABLE_TYPES.has(def.type)) return { ok: false, reason: '道具、法杖、歌譜與魔物兵器無法鍛冶強化' };
  if (item.uses <= 0) return { ok: false, reason: '武器耐久已耗盡，無法強化' };
  const currentLevel = clampForgeLevel(item.forgeLevel);
  const next = nextForgeUpgrade(currentLevel);
  if (!next) return { ok: false, reason: `已達最大強化上限 (+${MAX_FORGE_LEVEL})` };
  if (campaign.gold < next.cost) return { ok: false, reason: `金幣不足（需要 ${next.cost} G）` };
  return { ok: true, def, currentLevel, next };
}

export type ForgeWeaponResult =
  | { ok: true; forgeLevel: 1 | 2 | 3; cost: number; bonus: ForgeLevelBonus; effectiveDef: WeaponDef }
  | { ok: false; reason: string };

/** 執行武器鍛冶強化（+0→+1→+2→+3）：扣除金幣並寫入 item.forgeLevel。 */
export function forgeWeapon(
  data: GameData,
  campaign: Campaign,
  item: ItemInstance | null | undefined,
  opts?: { ignoreChapterLock?: boolean },
): ForgeWeaponResult {
  const chk = canForgeWeapon(data, campaign, item, opts);
  if (!chk.ok) return { ok: false, reason: chk.reason };
  campaign.gold -= chk.next.cost;
  item!.forgeLevel = chk.next.level;
  const effectiveDef = effectiveWeaponDef(chk.def, item)!;
  return {
    ok: true,
    forgeLevel: chk.next.level,
    cost: chk.next.cost,
    bonus: chk.next,
    effectiveDef,
  };
}

/** 清理 ItemInstance.forgeLevel 欄位（供存檔讀入正規化使用）。 */
export function normalizeItemForgeLevel<T extends ItemInstance>(item: T): T {
  const lv = clampForgeLevel(item.forgeLevel);
  if (lv > 0) item.forgeLevel = lv;
  else delete item.forgeLevel;
  return item;
}
