/**
 * Felt Syndicate — Meta-Progression: Lifetime Milestones, Unlocks & Card Backs.
 *
 * Uses DataStore's `UnlockRecord` to persist lifetime roguelike milestones
 * that unlock new Syndicate Favors and neo-noir Card Back themes.
 */

export type UnlockKey =
  | 'first_boss'
  | 'high_roller_10k'
  | 'hot_streak'
  | 'tier_3_clear'
  | 'royal_flush'
  | 'chairman_defeated';

export type CardBackId =
  | 'emerald_classic'
  | 'brass_filigree'
  | 'velvet_crimson'
  | 'midnight_gold'
  | 'obsidian_spade';

export interface MilestoneDefinition {
  readonly key: UnlockKey;
  readonly name: string;
  readonly icon: string;
  readonly requirement: string;
  readonly rewardSummary: string;
}

export interface CardBackDefinition {
  readonly id: CardBackId;
  readonly name: string;
  readonly description: string;
  readonly swatchBg: string;
  readonly swatchAccent: string;
  readonly requiredUnlock?: UnlockKey;
}

export const MILESTONES: readonly MilestoneDefinition[] = Object.freeze([
  {
    key: 'first_boss',
    name: 'Pit Breaker',
    icon: '🔒',
    requirement: 'Defeat your first Syndicate Boss (Table 2+)',
    rewardSummary: 'Unlocks Brass Filigree card back',
  },
  {
    key: 'high_roller_10k',
    name: 'High Roller',
    icon: '💰',
    requirement: 'Reach 10,000+ Total Run Chips in a single run',
    rewardSummary: 'Unlocks Double Down Favor (+2× starting Heat)',
  },
  {
    key: 'hot_streak',
    name: 'On Fire',
    icon: '🔥',
    requirement: 'Score a 5-card hand with +6× or more banked Heat',
    rewardSummary: 'Syndicate Ledger commendation',
  },
  {
    key: 'tier_3_clear',
    name: 'Vault Cracker',
    icon: '🏛',
    requirement: 'Clear Tier 3 (Table 6 — The High-Roller Vault)',
    rewardSummary: 'Unlocks Velvet Crimson back & Loaded Dice Favor',
  },
  {
    key: 'royal_flush',
    name: 'Royal Syndicate',
    icon: '👑',
    requirement: 'Score a Royal Flush in any run',
    rewardSummary: 'Unlocks Midnight Gold back & Royal Tribute Favor',
  },
  {
    key: 'chairman_defeated',
    name: 'Underboss',
    icon: '♛',
    requirement: 'Defeat The Chairman (Table 10)',
    rewardSummary: 'Unlocks Obsidian Spade card back',
  },
]);

export const CARD_BACKS: readonly CardBackDefinition[] = Object.freeze([
  {
    id: 'emerald_classic',
    name: 'Emerald Felt',
    description: 'Classic speakeasy emerald weave.',
    swatchBg: 'linear-gradient(155deg, #172e2b 0%, #0e1e1c 100%)',
    swatchAccent: '#34d399',
  },
  {
    id: 'brass_filigree',
    name: 'Brass Filigree',
    description: 'Gilded art-deco trim from the Back Room pit.',
    swatchBg: 'linear-gradient(155deg, #2b2416 0%, #14110b 100%)',
    swatchAccent: '#fbbf24',
    requiredUnlock: 'first_boss',
  },
  {
    id: 'velvet_crimson',
    name: 'Velvet Crimson',
    description: 'Deep parlor burgundy with rose-gold stitching.',
    swatchBg: 'linear-gradient(155deg, #331420 0%, #180910 100%)',
    swatchAccent: '#fb7185',
    requiredUnlock: 'tier_3_clear',
  },
  {
    id: 'midnight_gold',
    name: 'Midnight Gold',
    description: 'Noir indigo obsidian etched with champagne foil.',
    swatchBg: 'linear-gradient(155deg, #161e36 0%, #0b1020 100%)',
    swatchAccent: '#38bdf8',
    requiredUnlock: 'royal_flush',
  },
  {
    id: 'obsidian_spade',
    name: 'Obsidian Spade',
    description: 'Smoked carbon reserved for the Inner Circle.',
    swatchBg: 'linear-gradient(155deg, #1d2226 0%, #0b0d0f 100%)',
    swatchAccent: '#e2e8f0',
    requiredUnlock: 'chairman_defeated',
  },
]);

const MILESTONE_BY_KEY = new Map<UnlockKey, MilestoneDefinition>(MILESTONES.map(m => [m.key, m]));
const CARD_BACK_BY_ID = new Map<CardBackId, CardBackDefinition>(CARD_BACKS.map(b => [b.id, b]));

export function getMilestoneByKey(key: string): MilestoneDefinition | undefined {
  return MILESTONE_BY_KEY.get(key as UnlockKey);
}

export function getCardBackById(id: string | undefined): CardBackDefinition {
  if (id && CARD_BACK_BY_ID.has(id as CardBackId)) {
    return CARD_BACK_BY_ID.get(id as CardBackId)!;
  }
  return CARD_BACKS[0];
}

export function isCardBackUnlocked(
  cardBackId: CardBackId,
  unlockedKeys: readonly string[]
): boolean {
  const def = CARD_BACK_BY_ID.get(cardBackId);
  if (!def) return false;
  if (!def.requiredUnlock) return true;
  return unlockedKeys.includes(def.requiredUnlock);
}

export interface HandUnlockContext {
  readonly handKey: string;
  readonly bankedHeat: number;
  readonly runTotalChips: number;
}

export interface TableClearUnlockContext {
  readonly tableNumber: number;
  readonly tierNumber: number;
  readonly defeatedBossId: string | null;
  readonly runTotalChips: number;
}

/**
 * Computes any milestone keys earned by scoring a 5-card hand.
 */
export function evaluateHandUnlocks(ctx: HandUnlockContext): UnlockKey[] {
  const earned: UnlockKey[] = [];
  if (ctx.handKey === 'ROYAL_FLUSH') {
    earned.push('royal_flush');
  }
  if (ctx.bankedHeat >= 6) {
    earned.push('hot_streak');
  }
  if (ctx.runTotalChips >= 10000) {
    earned.push('high_roller_10k');
  }
  return earned;
}

/**
 * Computes any milestone keys earned upon clearing a Table.
 */
export function evaluateTableClearUnlocks(ctx: TableClearUnlockContext): UnlockKey[] {
  const earned: UnlockKey[] = [];
  if (ctx.defeatedBossId) {
    earned.push('first_boss');
  }
  if (ctx.defeatedBossId === 'chairman') {
    earned.push('chairman_defeated');
  }
  if (ctx.tableNumber >= 6 || (ctx.tierNumber >= 3 && ctx.tableNumber % 2 === 0)) {
    earned.push('tier_3_clear');
  }
  if (ctx.runTotalChips >= 10000) {
    earned.push('high_roller_10k');
  }
  return earned;
}
