import type { DropEntry, GameData, Unit } from './types';
import type { Campaign } from './campaign';
import { addToBag, bagFullFor, makeItem, MAX_CONVOY } from './inventory';
import type { Rng } from './rng';

export interface DropAward {
  itemId: string;
  name: string;
  guaranteed: boolean;
  deliveredTo: 'unit' | 'convoy' | 'full';
}

/** 機率 >= 1（100%）視為必掉項目。 */
export const isGuaranteedDrop = (entry: DropEntry): boolean => entry.chance >= 1;

const isHostileFaction = (f: Unit['faction']) => f === 'enemy' || f === 'enemy2';

/** 取得敵軍清單中所有必掉項目（供詳情頁／速查卡標記，支援 enemy 與 enemy2）。 */
export function guaranteedDropsOf(unit: Pick<Unit, 'faction' | 'dropTable'>): DropEntry[] {
  if (!isHostileFaction(unit.faction) || !unit.dropTable?.length) return [];
  return unit.dropTable.filter(isGuaranteedDrop);
}

/** 產出敵軍必掉道具徽章文字清單（例：["寶箱鑰匙"]）。 */
export function guaranteedDropNames(data: GameData, unit: Pick<Unit, 'faction' | 'dropTable'>): string[] {
  return guaranteedDropsOf(unit).map((d) => data.weapons.get(d.itemId)?.name ?? d.itemId);
}

/** 產出速查卡／詳情頁敵軍必掉標記 HTML（無必掉回傳空字串）。 */
export function guaranteedDropBadgesHtml(data: GameData, unit: Pick<Unit, 'faction' | 'dropTable'>): string {
  const names = guaranteedDropNames(data, unit);
  if (names.length === 0) return '';
  return `<div class="uc-drop-row" style="margin-top:2px;font-size:11px;font-weight:700;color:#fde047">🎁 必掉：${names.join('、')}</div>`;
}

/**
 * 敵軍擊殺掉落結算（W2-04）：
 * - 支援必掉（chance >= 1）與機率掉落（0 < chance < 1）
 * - 優先發放至擊殺者背包；背包滿自動轉入隊伍倉庫（convoy）
 * - 結算後清空 defeatedEnemy.dropTable，確保不會重複觸發
 */
export function rollEnemyDrops(
  data: GameData,
  campaign: Campaign,
  defeatedEnemy: Unit,
  killer: Unit | null | undefined,
  rng: Rng,
): DropAward[] {
  if (!isHostileFaction(defeatedEnemy.faction) || defeatedEnemy.alive || !defeatedEnemy.dropTable?.length) {
    return [];
  }
  const awards: DropAward[] = [];
  for (const entry of defeatedEnemy.dropTable) {
    if (!entry.itemId || entry.chance <= 0 || !data.weapons.has(entry.itemId)) continue;
    const guaranteed = isGuaranteedDrop(entry);
    const hit = guaranteed || rng.roll100() < entry.chance * 100;
    if (!hit) continue;

    const item = makeItem(data, entry.itemId);
    const name = data.weapons.get(entry.itemId)?.name ?? entry.itemId;
    let deliveredTo: 'unit' | 'convoy' | 'full' = 'full';
    if (killer && killer.faction === 'player' && killer.alive && !bagFullFor(data, killer, entry.itemId)) {
      addToBag(data, killer, item);
      deliveredTo = 'unit';
    } else if (campaign.convoy.length < MAX_CONVOY) {
      campaign.convoy.push(item);
      deliveredTo = 'convoy';
    }
    awards.push({ itemId: entry.itemId, name, guaranteed, deliveredTo });
  }
  defeatedEnemy.dropTable = [];
  return awards;
}
