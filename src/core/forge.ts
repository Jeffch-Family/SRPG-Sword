import type {
  ForgeDismantleDef,
  ForgeInput,
  ForgeRecipeDef,
  ForgeRepairConfig,
  GameData,
  ItemInstance,
  WeaponDef,
} from './types';
import { livingParty, type Campaign, type PartyMember } from './campaign';
import { effectiveReqWlv } from './growth';
import { isPreservedOnBreak, makeItem, MAX_CONVOY, syncInventory } from './inventory';

export const MAX_FORGE_LEVEL = 3;
export const FORGE_UNLOCK_CHAPTER_NUM = 4;

export interface ForgeLevelBonus {
  level: 1 | 2 | 3;
  might: number;
  hit: number;
  crit: number;
  cost: number;
  materials: ForgeInput[];
}

/** 鍛冶強化加成表（+1～+3）：預設後備值，實裝優先讀取 data/forge.json。 */
export const FORGE_LEVEL_TABLE: Record<1 | 2 | 3, ForgeLevelBonus> = {
  1: { level: 1, might: 1, hit: 5, crit: 0, cost: 400, materials: [] },
  2: { level: 2, might: 2, hit: 10, crit: 5, cost: 800, materials: [{ itemId: 'iron_ore', count: 1 }] },
  3: { level: 3, might: 3, hit: 15, crit: 10, cost: 1400, materials: [{ itemId: 'steel_ingot', count: 1 }] },
};

const DEFAULT_REPAIR_CONFIG: ForgeRepairConfig = {
  genericCostFactor: 0.5,
  earlySpecialGoldCost: 600,
  earlySpecialMaterial: 'steel_ingot',
  earlySpecialAltMaterial: 'mithril_ingot',
  specialGoldCost: 1000,
  specialMaterial: 'mithril_ingot',
  specialMagicMaterial: 'magic_crystal',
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

/** 讀取指定強化等級之費用與素材需求（優先 data/forge.json）。 */
export function forgeRequirementsFor(data: GameData, level: 1 | 2 | 3): ForgeLevelBonus {
  const raw = data.forge?.upgradeRequirements?.[String(level)];
  if (!raw) {
    const fb = FORGE_LEVEL_TABLE[level];
    return { ...fb, materials: fb.materials.map((m) => ({ ...m })) };
  }
  return {
    level,
    might: raw.might,
    hit: raw.hit,
    crit: raw.crit,
    cost: raw.gold,
    materials: (raw.materials ?? []).map((m) => ({ ...m })),
  };
}

/** 取得指定強化等級之累積加成。 */
export function forgeBonusFor(forgeLevel?: number): { might: number; hit: number; crit: number } {
  const lv = clampForgeLevel(forgeLevel);
  if (lv <= 0) return { might: 0, hit: 0, crit: 0 };
  const row = FORGE_LEVEL_TABLE[lv as 1 | 2 | 3];
  return { might: row.might, hit: row.hit, crit: row.crit };
}

/** 取得下一階鍛冶升級規格；已達 +3 上限回傳 null。 */
export function nextForgeUpgrade(forgeLevel?: number, data?: GameData): ForgeLevelBonus | null {
  const lv = clampForgeLevel(forgeLevel);
  if (lv >= MAX_FORGE_LEVEL) return null;
  const nextLv = (lv + 1) as 1 | 2 | 3;
  return data ? forgeRequirementsFor(data, nextLv) : FORGE_LEVEL_TABLE[nextLv];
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

/** 統計倉庫與存活隊員身上合計持有之指定物品／素材數量。 */
export function countOwnedItem(campaign: Campaign, itemId: string): number {
  let count = 0;
  for (const it of campaign.convoy) {
    if (it.itemId === itemId) count += 1;
  }
  for (const m of livingParty(campaign)) {
    for (const it of m.weapons ?? []) {
      if (it.itemId === itemId) count += 1;
    }
    for (const it of m.items ?? []) {
      if (it.itemId === itemId) count += 1;
    }
  }
  return count;
}

export function hasForgeInputs(campaign: Campaign, inputs: ForgeInput[]): boolean {
  const need = new Map<string, number>();
  for (const inp of inputs) {
    if (inp.count <= 0) continue;
    need.set(inp.itemId, (need.get(inp.itemId) ?? 0) + inp.count);
  }
  for (const [itemId, count] of need) {
    if (countOwnedItem(campaign, itemId) < count) return false;
  }
  return true;
}

/** 格式化素材需求清單文字（例："鐵礦石×1、鋼劍×1"）。 */
export function formatForgeInputs(data: GameData, inputs: ForgeInput[]): string {
  return inputs
    .filter((i) => i.count > 0)
    .map((i) => `${data.weapons.get(i.itemId)?.name ?? i.itemId}×${i.count}`)
    .join('、');
}

function removeOneOwnedItem(campaign: Campaign, itemId: string): boolean {
  const ci = campaign.convoy.findIndex((i) => i.itemId === itemId);
  if (ci >= 0) {
    campaign.convoy.splice(ci, 1);
    return true;
  }
  for (const m of livingParty(campaign)) {
    const ii = (m.items ?? []).findIndex((i) => i.itemId === itemId);
    if (ii >= 0) {
      m.items.splice(ii, 1);
      syncInventory(m);
      return true;
    }
    const wi = (m.weapons ?? []).findIndex((i) => i.itemId === itemId);
    if (wi >= 0) {
      m.weapons.splice(wi, 1);
      syncInventory(m);
      if (typeof m.equippedWeaponIndex === 'number') {
        m.equippedWeaponIndex = Math.min(m.equippedWeaponIndex, Math.max(0, m.weapons.length - 1));
      }
      return true;
    }
  }
  return false;
}

/** 原子性檢查並消耗素材（優先扣除倉庫，其次存活隊員道具欄／武器欄）。 */
export function consumeForgeInputs(campaign: Campaign, inputs: ForgeInput[]): boolean {
  if (!hasForgeInputs(campaign, inputs)) return false;
  for (const inp of inputs) {
    for (let i = 0; i < inp.count; i++) {
      if (!removeOneOwnedItem(campaign, inp.itemId)) return false;
    }
  }
  return true;
}

export type CanForgeResult =
  | { ok: true; def: WeaponDef; currentLevel: number; next: ForgeLevelBonus }
  | { ok: false; reason: string };

/** 檢驗指定武器實例是否可進行下一階鍛冶強化（+2 綁鐵礦石、+3 綁鋼錠）。 */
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
  const next = nextForgeUpgrade(currentLevel, data);
  if (!next) return { ok: false, reason: `已達最大強化上限 (+${MAX_FORGE_LEVEL})` };
  if (campaign.gold < next.cost) return { ok: false, reason: `金幣不足（需要 ${next.cost} G）` };
  if (next.materials.length > 0 && !hasForgeInputs(campaign, next.materials)) {
    return { ok: false, reason: `素材不足（需要 ${formatForgeInputs(data, next.materials)}）` };
  }
  return { ok: true, def, currentLevel, next };
}

export type ForgeWeaponResult =
  | { ok: true; forgeLevel: 1 | 2 | 3; cost: number; consumedMaterials: ForgeInput[]; bonus: ForgeLevelBonus; effectiveDef: WeaponDef }
  | { ok: false; reason: string };

/** 執行武器鍛冶強化（+0→+1→+2→+3）：扣除金幣與素材並寫入 item.forgeLevel。 */
export function forgeWeapon(
  data: GameData,
  campaign: Campaign,
  item: ItemInstance | null | undefined,
  opts?: { ignoreChapterLock?: boolean },
): ForgeWeaponResult {
  const chk = canForgeWeapon(data, campaign, item, opts);
  if (!chk.ok) return { ok: false, reason: chk.reason };
  if (chk.next.materials.length > 0 && !consumeForgeInputs(campaign, chk.next.materials)) {
    return { ok: false, reason: `素材不足（需要 ${formatForgeInputs(data, chk.next.materials)}）` };
  }
  campaign.gold -= chk.next.cost;
  item!.forgeLevel = chk.next.level;
  const effectiveDef = effectiveWeaponDef(chk.def, item)!;
  return {
    ok: true,
    forgeLevel: chk.next.level,
    cost: chk.next.cost,
    consumedMaterials: chk.next.materials.map((m) => ({ ...m })),
    bonus: chk.next,
    effectiveDef,
  };
}

export interface RepairCost {
  gold: number;
  materials: ForgeInput[];
  altMaterials?: ForgeInput[];
  isSpecial: boolean;
  missingUses: number;
}

/** 計算武器修復費用（通用按損耗比例 0.5；專武／S 階依階級綁素材與固定費用）。 */
export function repairCostFor(data: GameData, item: ItemInstance): RepairCost | null {
  const def = data.weapons.get(item.itemId);
  if (!def || def.type === 'item' || def.type === 'monster') return null;
  const missingUses = Math.max(0, def.uses - Math.max(0, item.uses));
  if (missingUses <= 0) return null;
  const cfg = data.forge?.repair ?? DEFAULT_REPAIR_CONFIG;
  const isSpecial = isPreservedOnBreak(def);
  if (isSpecial) {
    const isHighTier = def.rankReq === 'S' || effectiveReqWlv(def) >= 11;
    if (isHighTier) {
      const mat = def.magic ? cfg.specialMagicMaterial : cfg.specialMaterial;
      return {
        gold: cfg.specialGoldCost,
        materials: [{ itemId: mat, count: 1 }],
        isSpecial: true,
        missingUses,
      };
    }
    return {
      gold: cfg.earlySpecialGoldCost,
      materials: [{ itemId: cfg.earlySpecialMaterial, count: 1 }],
      altMaterials: cfg.earlySpecialAltMaterial ? [{ itemId: cfg.earlySpecialAltMaterial, count: 1 }] : undefined,
      isSpecial: true,
      missingUses,
    };
  }
  const price = def.price ?? 0;
  if (price <= 0 || item.uses <= 0) return null;
  const gold = Math.max(1, Math.ceil((price / def.uses) * missingUses * cfg.genericCostFactor));
  return { gold, materials: [], isSpecial: false, missingUses };
}

export type CanRepairResult =
  | { ok: true; def: WeaponDef; cost: RepairCost; chosenMaterials: ForgeInput[] }
  | { ok: false; reason: string };

export function canRepairWeapon(
  data: GameData,
  campaign: Campaign,
  item: ItemInstance | null | undefined,
  opts?: { ignoreChapterLock?: boolean },
): CanRepairResult {
  if (!opts?.ignoreChapterLock && !isForgeUnlocked(campaign.chapterId)) {
    return { ok: false, reason: '鍛冶工坊於 Ch.04 起解鎖' };
  }
  if (!item) return { ok: false, reason: '未指定武器' };
  const def = data.weapons.get(item.itemId);
  if (!def || def.type === 'item' || def.type === 'monster') return { ok: false, reason: '此物品無法修復' };
  if (item.uses >= def.uses) return { ok: false, reason: '耐久已滿，無需修復' };
  const cost = repairCostFor(data, item);
  if (!cost) return { ok: false, reason: '此武器無法修復' };
  if (campaign.gold < cost.gold) return { ok: false, reason: `金幣不足（需要 ${cost.gold} G）` };
  let chosenMaterials: ForgeInput[] = cost.materials;
  if (cost.materials.length > 0 && !hasForgeInputs(campaign, cost.materials)) {
    if (cost.altMaterials?.length && hasForgeInputs(campaign, cost.altMaterials)) {
      chosenMaterials = cost.altMaterials;
    } else {
      return { ok: false, reason: `素材不足（需要 ${formatForgeInputs(data, cost.materials)}）` };
    }
  }
  return { ok: true, def, cost, chosenMaterials };
}

export type RepairWeaponResult =
  | { ok: true; goldSpent: number; consumedMaterials: ForgeInput[]; restoredUses: number; def: WeaponDef }
  | { ok: false; reason: string };

export function repairWeapon(
  data: GameData,
  campaign: Campaign,
  item: ItemInstance | null | undefined,
  opts?: { ignoreChapterLock?: boolean },
): RepairWeaponResult {
  const chk = canRepairWeapon(data, campaign, item, opts);
  if (!chk.ok) return chk;
  if (chk.chosenMaterials.length > 0 && !consumeForgeInputs(campaign, chk.chosenMaterials)) {
    return { ok: false, reason: `素材不足（需要 ${formatForgeInputs(data, chk.chosenMaterials)}）` };
  }
  campaign.gold -= chk.cost.gold;
  item!.uses = chk.def.uses;
  return {
    ok: true,
    goldSpent: chk.cost.gold,
    consumedMaterials: chk.chosenMaterials.map((m) => ({ ...m })),
    restoredUses: chk.cost.missingUses,
    def: chk.def,
  };
}

export function listForgeRecipes(data: GameData, campaign?: Campaign): ForgeRecipeDef[] {
  const all = data.forge?.recipes ?? [];
  if (!campaign) return all;
  const chNum = chapterNumberOf(campaign.chapterId);
  return all.filter((r) => chNum >= r.chapterReq);
}

export type CanCraftResult =
  | { ok: true; recipe: ForgeRecipeDef; chosenInputs: ForgeInput[]; usedAlt: boolean; outputDef: WeaponDef }
  | { ok: false; reason: string };

export function canCraftRecipe(
  data: GameData,
  campaign: Campaign,
  recipeId: string,
  opts?: { ignoreChapterLock?: boolean },
): CanCraftResult {
  if (!opts?.ignoreChapterLock && !isForgeUnlocked(campaign.chapterId)) {
    return { ok: false, reason: '鍛冶工坊於 Ch.04 起解鎖' };
  }
  const recipe = (data.forge?.recipes ?? []).find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, reason: '未知的合成配方' };
  if (!opts?.ignoreChapterLock && chapterNumberOf(campaign.chapterId) < recipe.chapterReq) {
    return { ok: false, reason: `將於 Ch.${String(recipe.chapterReq).padStart(2, '0')} 開放` };
  }
  if (recipe.unique) {
    const crafted = (campaign.craftedUniqueRecipes ?? []).includes(recipe.id);
    if (crafted || countOwnedItem(campaign, recipe.output) > 0) {
      return { ok: false, reason: '此唯一裝備已合成或已持有' };
    }
  }
  const outputDef = data.weapons.get(recipe.output);
  if (!outputDef) return { ok: false, reason: '未知的產出物品' };
  if (campaign.gold < recipe.gold) return { ok: false, reason: `金幣不足（需要 ${recipe.gold} G）` };
  if (campaign.convoy.length >= MAX_CONVOY) return { ok: false, reason: '倉庫已滿' };

  if (hasForgeInputs(campaign, recipe.inputs)) {
    return { ok: true, recipe, chosenInputs: recipe.inputs, usedAlt: false, outputDef };
  }
  if (recipe.altInputs?.length && hasForgeInputs(campaign, recipe.altInputs)) {
    return { ok: true, recipe, chosenInputs: recipe.altInputs, usedAlt: true, outputDef };
  }
  return { ok: false, reason: `素材不足（需要 ${formatForgeInputs(data, recipe.inputs)}）` };
}

export type CraftRecipeResult =
  | { ok: true; recipe: ForgeRecipeDef; outputItem: ItemInstance; outputDef: WeaponDef; goldSpent: number; usedAlt: boolean }
  | { ok: false; reason: string };

export function craftRecipe(
  data: GameData,
  campaign: Campaign,
  recipeId: string,
  opts?: { ignoreChapterLock?: boolean },
): CraftRecipeResult {
  const chk = canCraftRecipe(data, campaign, recipeId, opts);
  if (!chk.ok) return chk;
  if (!consumeForgeInputs(campaign, chk.chosenInputs)) {
    return { ok: false, reason: `素材不足（需要 ${formatForgeInputs(data, chk.chosenInputs)}）` };
  }
  campaign.gold -= chk.recipe.gold;
  const outputItem = makeItem(data, chk.recipe.output);
  campaign.convoy.push(outputItem);
  if (chk.recipe.unique) {
    campaign.craftedUniqueRecipes ??= [];
    if (!campaign.craftedUniqueRecipes.includes(chk.recipe.id)) {
      campaign.craftedUniqueRecipes.push(chk.recipe.id);
    }
  }
  return {
    ok: true,
    recipe: chk.recipe,
    outputItem,
    outputDef: chk.outputDef,
    goldSpent: chk.recipe.gold,
    usedAlt: chk.usedAlt,
  };
}

export function dismantleRuleFor(data: GameData, itemId: string): ForgeDismantleDef | null {
  return (data.forge?.dismantle ?? []).find((d) => d.itemId === itemId) ?? null;
}

export function canDismantleWeapon(
  data: GameData,
  campaign: Campaign,
  item: ItemInstance | null | undefined,
  opts?: { ignoreChapterLock?: boolean },
): { ok: true; rule: ForgeDismantleDef; def: WeaponDef } | { ok: false; reason: string } {
  if (!opts?.ignoreChapterLock && !isForgeUnlocked(campaign.chapterId)) {
    return { ok: false, reason: '鍛冶工坊於 Ch.04 起解鎖' };
  }
  if (!item) return { ok: false, reason: '未指定武器' };
  const def = data.weapons.get(item.itemId);
  if (!def) return { ok: false, reason: '未知的武器資料' };
  const ownerFaction = def.exclusiveCharId ? data.characters.get(def.exclusiveCharId)?.faction : undefined;
  const isEnemyDropExclusive = ownerFaction === 'enemy' || ownerFaction === 'enemy2';
  if (def.exclusiveCharId && !isEnemyDropExclusive) {
    return { ok: false, reason: '專屬武器不可分解' };
  }
  const rule = dismantleRuleFor(data, item.itemId);
  if (!rule) return { ok: false, reason: '此武器無法分解' };
  const outputCount = rule.outputs.reduce((s, o) => s + o.count, 0);
  if (campaign.convoy.length + outputCount > MAX_CONVOY) return { ok: false, reason: '倉庫空間不足' };
  return { ok: true, rule, def };
}

export type DismantleTarget =
  | { kind: 'convoy'; index: number }
  | { kind: 'member'; member: PartyMember; index: number };

export type DismantleResult =
  | { ok: true; removedItemId: string; outputs: ForgeInput[]; outputNames: string[] }
  | { ok: false; reason: string };

export function dismantleWeapon(
  data: GameData,
  campaign: Campaign,
  target: DismantleTarget,
  opts?: { ignoreChapterLock?: boolean },
): DismantleResult {
  const list = target.kind === 'convoy' ? campaign.convoy : (target.member.weapons ?? []);
  if (target.index < 0 || target.index >= list.length) {
    return { ok: false, reason: '無效的裝備位置' };
  }
  const item = list[target.index];
  const chk = canDismantleWeapon(data, campaign, item, opts);
  if (!chk.ok) return chk;

  list.splice(target.index, 1);
  if (target.kind === 'member') {
    syncInventory(target.member);
    if (typeof target.member.equippedWeaponIndex === 'number') {
      target.member.equippedWeaponIndex = Math.min(
        target.member.equippedWeaponIndex,
        Math.max(0, target.member.weapons.length - 1),
      );
    }
  }
  const outputNames: string[] = [];
  for (const out of chk.rule.outputs) {
    const outName = data.weapons.get(out.itemId)?.name ?? out.itemId;
    for (let i = 0; i < out.count; i++) {
      campaign.convoy.push(makeItem(data, out.itemId));
      outputNames.push(outName);
    }
  }
  return {
    ok: true,
    removedItemId: item.itemId,
    outputs: chk.rule.outputs.map((o) => ({ ...o })),
    outputNames,
  };
}

/** 清理 ItemInstance.forgeLevel 欄位（供存檔讀入正規化使用）。 */
export function normalizeItemForgeLevel<T extends ItemInstance>(item: T): T {
  const lv = clampForgeLevel(item.forgeLevel);
  if (lv > 0) item.forgeLevel = lv;
  else delete item.forgeLevel;
  return item;
}
