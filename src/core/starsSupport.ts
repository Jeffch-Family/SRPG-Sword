import type { AiTeam, GameData, SupportBonus, Unit } from './types';
import { manhattan } from './grid';

/** Q6 武器擊破星（TRS 式，接通既有 winPoints；無農度、累計擊破自動升級）。 */
export interface KillStarTier {
  stars: 1 | 2 | 3;
  minWp: number;
  hit: number;
  crit: number;
  label: string;
}

export const KILL_STAR_TIERS: readonly KillStarTier[] = [
  { stars: 3, minWp: 30, hit: 15, crit: 20, label: '★★★' },
  { stars: 2, minWp: 15, hit: 10, crit: 10, label: '★★' },
  { stars: 1, minWp: 5, hit: 5, crit: 5, label: '★' },
] as const;

export interface KillStarBonus {
  stars: 0 | 1 | 2 | 3;
  hit: number;
  crit: number;
  label: string;
  nextAt: number | null;
}

export function weaponKillStarBonus(winPoints?: number): KillStarBonus {
  const wp = Math.max(0, Math.floor(winPoints ?? 0));
  if (wp >= 30) return { stars: 3, hit: 15, crit: 20, label: '★★★', nextAt: null };
  if (wp >= 15) return { stars: 2, hit: 10, crit: 10, label: '★★', nextAt: 30 };
  if (wp >= 5) return { stars: 1, hit: 5, crit: 5, label: '★', nextAt: 15 };
  return { stars: 0, hit: 0, crit: 0, label: '', nextAt: 5 };
}

/** Q6 固定劇情 3 格支援補正（零農度）。 */
export const SUPPORT_RANGE = 3;

export const SUPPORT_BONUS_CAPS: Required<SupportBonus> = {
  atk: 3,
  def: 3,
  hit: 20,
  avoid: 20,
  crit: 15,
};

const CHAR_ID_ALIAS: Readonly<Record<string, string>> = {
  kai: 'souma',
  nia: 'kaede',
  sister_mio: 'rena',
  boss_garem: 'graham',
};

export function canonicalSupportCharId(charId: string): string {
  const k = charId.trim().toLowerCase();
  return CHAR_ID_ALIAS[k] ?? k;
}

function supportTeamOf(u: Pick<Unit, 'faction' | 'team'>): AiTeam {
  if (u.team) return u.team;
  if (u.faction === 'ally_npc') return 'ally';
  if (u.faction === 'enemy2') return 'third_party';
  return u.faction;
}

function areSupportAllies(a: Pick<Unit, 'faction' | 'team'>, b: Pick<Unit, 'faction' | 'team'>): boolean {
  const ta = supportTeamOf(a);
  const tb = supportTeamOf(b);
  if (ta === tb) return true;
  return (ta === 'player' && tb === 'ally') || (ta === 'ally' && tb === 'player');
}

export interface ActiveSupportLink {
  id: string;
  title: string;
  partnerUid: string;
  partnerCharId: string;
  partnerName: string;
  distance: number;
  bonuses: SupportBonus;
}

export interface SupportBonusSummary {
  atk: number;
  def: number;
  hit: number;
  avoid: number;
  crit: number;
  partners: ActiveSupportLink[];
}

export function activeSupportLinks(
  data: GameData,
  unit: Unit,
  units?: Unit[],
): ActiveSupportLink[] {
  if (!unit.alive || !units?.length || !data.supports?.length) return [];
  const selfId = canonicalSupportCharId(unit.charId);
  const links: ActiveSupportLink[] = [];
  const seenPairs = new Set<string>();

  for (const other of units) {
    if (!other.alive || other.uid === unit.uid) continue;
    if (!areSupportAllies(unit, other)) continue;
    const dist = manhattan(unit, other);
    if (dist < 1 || dist > SUPPORT_RANGE) continue;
    const otherId = canonicalSupportCharId(other.charId);
    if (otherId === selfId) continue;

    for (const def of data.supports) {
      if (seenPairs.has(def.id)) continue;
      const a = canonicalSupportCharId(def.pair[0]);
      const b = canonicalSupportCharId(def.pair[1]);
      if ((a === selfId && b === otherId) || (a === otherId && b === selfId)) {
        seenPairs.add(def.id);
        links.push({
          id: def.id,
          title: def.title,
          partnerUid: other.uid,
          partnerCharId: other.charId,
          partnerName: other.name,
          distance: dist,
          bonuses: def.bonuses,
        });
      }
    }
  }
  return links;
}

export function supportBonusFor(
  data: GameData,
  unit: Unit,
  units?: Unit[],
): SupportBonusSummary {
  const partners = activeSupportLinks(data, unit, units);
  let atk = 0, def = 0, hit = 0, avoid = 0, crit = 0;
  for (const link of partners) {
    atk += link.bonuses.atk ?? 0;
    def += link.bonuses.def ?? 0;
    hit += link.bonuses.hit ?? 0;
    avoid += link.bonuses.avoid ?? 0;
    crit += link.bonuses.crit ?? 0;
  }
  return {
    atk: Math.min(SUPPORT_BONUS_CAPS.atk, atk),
    def: Math.min(SUPPORT_BONUS_CAPS.def, def),
    hit: Math.min(SUPPORT_BONUS_CAPS.hit, hit),
    avoid: Math.min(SUPPORT_BONUS_CAPS.avoid, avoid),
    crit: Math.min(SUPPORT_BONUS_CAPS.crit, crit),
    partners,
  };
}

export function formatSupportBonusText(sum: Pick<SupportBonusSummary, 'atk' | 'def' | 'hit' | 'avoid' | 'crit'>): string {
  const parts: string[] = [];
  if (sum.atk > 0) parts.push(`攻+${sum.atk}`);
  if (sum.def > 0) parts.push(`防+${sum.def}`);
  if (sum.hit > 0) parts.push(`命+${sum.hit}`);
  if (sum.avoid > 0) parts.push(`迴+${sum.avoid}`);
  if (sum.crit > 0) parts.push(`必+${sum.crit}`);
  return parts.join(' ');
}

export function supportCardHtml(data: GameData, unit: Unit, units?: Unit[]): string {
  const sum = supportBonusFor(data, unit, units);
  if (sum.partners.length === 0) return '';
  const names = sum.partners.map((p) => p.partnerName).join('・');
  const bonusText = formatSupportBonusText(sum);
  return `<div class="uc-support-row" title="固定劇情 3 格支援補正（零農度）">🤝 支援：${names}${bonusText ? `（${bonusText}）` : ''}</div>`;
}
