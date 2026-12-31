/**
 * Felt Syndicate — Syndicate Boss Modifiers & Between-Table Favors.
 *
 * Defines the five Table-level Syndicate Bosses (appearing at the finale of
 * each Tier — every even Table) and the stackable Syndicate Favors drafted
 * deterministically between Tables via `rng.fork('favors')`.
 */

import { CASCADE_BONUS_CHIPS, HEAT_MULT_PER_EXTRA_TILE, getTableConfig } from '/src/deck.js';
import type { TableConfig } from '/src/deck.js';
import type { UnlockKey } from '/src/meta.js';
import type { RandomSource } from '/src/rng.js';

export type BossId = 'pit_boss' | 'croupier' | 'velvet_viper' | 'blind_dealer' | 'chairman';

export interface BossCoord {
  readonly r: number;
  readonly c: number;
}

export interface BossDefinition {
  readonly id: BossId;
  readonly name: string;
  readonly shortRule: string;
  readonly description: string;
  readonly icon: string;
  readonly lockedCells: readonly BossCoord[];
  readonly shiftBottomRowEvery?: number;
  readonly faceDownBottomRows?: number;
  readonly targetMultiplier?: number;
  readonly halfRedCardChipsOutsideFlush?: boolean;
  readonly stealSleightOnHighCard?: boolean;
}

export type FavorId =
  | 'marked_aces'
  | 'quick_hands'
  | 'cold_deck'
  | 'house_cut'
  | 'emerald_felt'
  | 'double_down'
  | 'loaded_dice'
  | 'royal_tribute';

export interface FavorDefinition {
  readonly id: FavorId;
  readonly name: string;
  readonly shortEffect: string;
  readonly description: string;
  readonly flavor: string;
  readonly icon: string;
  readonly requiredUnlock?: UnlockKey;
}

export interface FavorStack {
  readonly favor: FavorDefinition;
  readonly count: number;
}

export interface EffectiveTableRules {
  readonly config: TableConfig;
  readonly boss: BossDefinition | null;
  readonly target: number;
  readonly moves: number;
  readonly sleights: number;
  readonly startingHeat: number;
  readonly heatPerExtraTile: number;
  readonly cascadeBonusChips: number;
  readonly lockedCells: readonly BossCoord[];
  readonly faceDownBottomRows: number;
}

export const MARKED_ACES_BONUS_CHIPS = 25;
export const QUICK_HANDS_BONUS_SWAPS = 2;
export const COLD_DECK_BONUS_SLEIGHTS = 1;
export const HOUSE_CUT_BONUS_HEAT = 1;
export const EMERALD_FELT_BONUS_MULT = 2;
export const DOUBLE_DOWN_STARTING_HEAT = 2;
export const LOADED_DICE_CASCADE_BONUS = 150;
export const ROYAL_TRIBUTE_BONUS_CHIPS = 150;

export const BOSSES: readonly BossDefinition[] = Object.freeze([
  {
    id: 'pit_boss',
    name: 'The Pit Boss',
    shortRule: 'Center tile locked by a House Chip',
    description: 'An immovable House Chip locks the center tile (3, 3) for the entire table.',
    icon: '🔒',
    lockedCells: Object.freeze([{ r: 3, c: 3 }]),
  },
  {
    id: 'croupier',
    name: 'The Croupier',
    shortRule: 'Bottom row shifts left every 3 swaps',
    description: 'Every 3 swaps, the bottom row slides left by 1 column with wrap-around.',
    icon: '⇄',
    lockedCells: Object.freeze([]),
    shiftBottomRowEvery: 3,
  },
  {
    id: 'velvet_viper',
    name: 'The Velvet Viper',
    shortRule: '♥ & ♦ pay ½ card chips unless in a Flush',
    description:
      'Hearts and Diamonds contribute half their card chips unless scored inside a Flush, Straight Flush, or Royal Flush.',
    icon: '🐍',
    lockedCells: Object.freeze([]),
    halfRedCardChipsOutsideFlush: true,
  },
  {
    id: 'blind_dealer',
    name: 'The Blind Dealer',
    shortRule: 'Bottom 2 rows start face-down (suit glow only)',
    description:
      'The bottom two rows are dealt face-down showing only their suit glow until an adjacent match flips them face-up.',
    icon: '🕶',
    lockedCells: Object.freeze([]),
    faceDownBottomRows: 2,
  },
  {
    id: 'chairman',
    name: 'The Chairman',
    shortRule: 'High target • High Cards steal 1 Sleight',
    description:
      'Raises the Table target by 25% and steals 1 Sleight whenever you score a High Card.',
    icon: '♛',
    lockedCells: Object.freeze([]),
    targetMultiplier: 1.25,
    stealSleightOnHighCard: true,
  },
]);

export const FAVORS: readonly FavorDefinition[] = Object.freeze([
  {
    id: 'marked_aces',
    name: 'Marked Aces',
    shortEffect: '+25 Chips per Ace',
    description: 'Every Ace scored in a 5-card hand adds +25 bonus Chips.',
    flavor: 'Micro-etched corners only you can read.',
    icon: 'A♠',
  },
  {
    id: 'quick_hands',
    name: 'Quick Hands',
    shortEffect: '+2 Swaps / Table',
    description: 'Start every Table with +2 extra Swaps.',
    flavor: 'Fast fingers beat a watchful pit.',
    icon: '⚡',
  },
  {
    id: 'cold_deck',
    name: 'Cold Deck',
    shortEffect: '+1 Sleight / Table',
    description: 'Start every Table with +1 extra Sleight.',
    flavor: 'Always keep a spare cut up your cuff.',
    icon: '✂',
  },
  {
    id: 'house_cut',
    name: 'House Cut',
    shortEffect: '+1× Heat per extra tile',
    description: '4+ matches bank +3× Heat per extra tile instead of +2× (stacks +1× per copy).',
    flavor: 'Skim the pot every time the board ignites.',
    icon: '🔥',
  },
  {
    id: 'emerald_felt',
    name: 'Emerald Felt',
    shortEffect: '+2× Mult on Flushes',
    description: 'Flushes, Straight Flushes, and Royal Flushes gain +2× base Mult.',
    flavor: 'The house cloth remembers a suited hand.',
    icon: '♦',
  },
  {
    id: 'double_down',
    name: 'Double Down',
    shortEffect: '+2× Starting Heat',
    description: 'Begin every Table with +2× Heat already banked for your opening hand.',
    flavor: 'Walk in hot and let the table chase you.',
    icon: '🎲',
    requiredUnlock: 'high_roller_10k',
  },
  {
    id: 'loaded_dice',
    name: 'Loaded Dice',
    shortEffect: '+150 Cascade Chips',
    description: 'Each cascade step awards +150 extra instant Chips on top of the base +150.',
    flavor: 'Gravity always leans toward the Syndicate.',
    icon: '⛓',
    requiredUnlock: 'tier_3_clear',
  },
  {
    id: 'royal_tribute',
    name: 'Royal Tribute',
    shortEffect: '+150 Chips on High Hands',
    description: 'Straights, Flushes, Full Houses, Quads, and higher gain +150 base Chips.',
    flavor: 'The Vault pays tribute to clean five-card hands.',
    icon: '👑',
    requiredUnlock: 'royal_flush',
  },
]);

const BOSS_BY_ID = new Map<BossId, BossDefinition>(BOSSES.map(b => [b.id, b]));
const FAVOR_BY_ID = new Map<FavorId, FavorDefinition>(FAVORS.map(f => [f.id, f]));

export function getBossById(id: string | null | undefined): BossDefinition | null {
  if (!id) return null;
  return BOSS_BY_ID.get(id as BossId) ?? null;
}

/**
 * Returns the active Syndicate Boss for a 0-based `tableIndex`, or `null` for
 * standard tables. Bosses guard the finale of every Tier (even table numbers:
 * Table 2 = Pit Boss, Table 4 = Croupier, Table 6 = Velvet Viper,
 * Table 8 = Blind Dealer, Table 10 = Chairman, cycling thereafter).
 */
export function getBossForTable(tableIndex: number): BossDefinition | null {
  const safeIndex = Math.max(0, Math.floor(tableIndex));
  // 0-based odd indices correspond to even 1-based table numbers (2, 4, 6, 8, 10...)
  if (safeIndex % 2 !== 1) {
    return null;
  }
  const bossIdx = Math.floor(safeIndex / 2) % BOSSES.length;
  return BOSSES[bossIdx];
}

export function isFavorId(id: string): id is FavorId {
  return FAVOR_BY_ID.has(id as FavorId);
}

export function getFavorById(id: string): FavorDefinition | undefined {
  return FAVOR_BY_ID.get(id as FavorId);
}

export function countFavor(favors: readonly string[], favorId: FavorId): number {
  let count = 0;
  for (const id of favors) {
    if (id === favorId) count++;
  }
  return count;
}

export function summarizeFavors(favors: readonly string[]): FavorStack[] {
  const counts = new Map<FavorId, number>();
  const order: FavorId[] = [];
  for (const raw of favors) {
    if (!isFavorId(raw)) continue;
    if (!counts.has(raw)) {
      order.push(raw);
      counts.set(raw, 1);
    } else {
      counts.set(raw, (counts.get(raw) ?? 0) + 1);
    }
  }
  return order.map(id => ({
    favor: FAVOR_BY_ID.get(id)!,
    count: counts.get(id) ?? 1,
  }));
}

/**
 * Returns the Favors available for drafting given the player's lifetime unlocks.
 * Without unlocks, returns the 5 core Favors.
 */
export function getAvailableFavors(unlockedKeys: readonly string[] = []): FavorDefinition[] {
  return FAVORS.filter(f => !f.requiredUnlock || unlockedKeys.includes(f.requiredUnlock));
}

/**
 * Deterministically drafts `count` distinct Syndicate Favors using the supplied
 * RNG stream (typically `state.rng.fork('favors')`).
 */
export function draftFavors(
  rng: RandomSource,
  count = 3,
  unlockedKeys: readonly string[] = []
): FavorDefinition[] {
  const pool = getAvailableFavors(unlockedKeys);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, Math.min(count, pool.length));
}

export function getHeatPerExtraTile(favors: readonly string[] = []): number {
  return HEAT_MULT_PER_EXTRA_TILE + countFavor(favors, 'house_cut') * HOUSE_CUT_BONUS_HEAT;
}

export function getCascadeBonusChips(favors: readonly string[] = []): number {
  return CASCADE_BONUS_CHIPS + countFavor(favors, 'loaded_dice') * LOADED_DICE_CASCADE_BONUS;
}

/**
 * Resolves the effective Table rules (target, swaps, sleights, Heat rate, and
 * Boss modifiers) for a given 0-based `tableIndex` and active Favor list.
 */
export function getEffectiveTableRules(
  tableIndex: number,
  favors: readonly string[] = []
): EffectiveTableRules {
  const config = getTableConfig(tableIndex);
  const boss = getBossForTable(tableIndex);

  const rawTarget = boss?.targetMultiplier
    ? Math.round((config.target * boss.targetMultiplier) / 500) * 500
    : config.target;

  return {
    config,
    boss,
    target: rawTarget,
    moves: config.moves + countFavor(favors, 'quick_hands') * QUICK_HANDS_BONUS_SWAPS,
    sleights: config.sleights + countFavor(favors, 'cold_deck') * COLD_DECK_BONUS_SLEIGHTS,
    startingHeat: countFavor(favors, 'double_down') * DOUBLE_DOWN_STARTING_HEAT,
    heatPerExtraTile: getHeatPerExtraTile(favors),
    cascadeBonusChips: getCascadeBonusChips(favors),
    lockedCells: boss?.lockedCells ?? [],
    faceDownBottomRows: boss?.faceDownBottomRows ?? 0,
  };
}
