/**
 * Felt Syndicate — Curated 28-Card Deck, Poker Payouts, and Table Progression.
 *
 * Curated deck uses ranks 8 through Ace across all 4 suits (7 × 4 = 28 cards)
 * so high-tier poker hands (Straights, Flushes, Full Houses, Four of a Kind)
 * occur frequently on the 7×7 match-3 board.
 */

import { Rng, generateRunSeed } from '/src/rng.js';
import type { RandomSource } from '/src/rng.js';

export const GRID_SIZE = 7;
export const HAND_SIZE = 5;
export const CASCADE_BONUS_CHIPS = 150;
export const HEAT_MULT_PER_EXTRA_TILE = 2;

export type SuitId = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type RankLabel = '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';

export interface SuitDefinition {
  readonly id: SuitId;
  readonly symbol: string;
  readonly css: string;
  readonly priority: number;
}

export interface RankDefinition {
  readonly label: RankLabel;
  readonly value: number;
  readonly chips: number;
}

export interface Card {
  readonly id: number;
  readonly rank: RankDefinition;
  readonly suit: SuitDefinition;
  readonly faceDown?: boolean;
}

export interface SerializedCardData {
  readonly id: number;
  readonly rank: RankLabel;
  readonly suit: SuitId;
  readonly faceDown?: boolean;
}

export const SUITS: readonly SuitDefinition[] = Object.freeze([
  { id: 'spades', symbol: '♠', css: 'suit-spades', priority: 4 },
  { id: 'hearts', symbol: '♥', css: 'suit-hearts', priority: 3 },
  { id: 'diamonds', symbol: '♦', css: 'suit-diamonds', priority: 2 },
  { id: 'clubs', symbol: '♣', css: 'suit-clubs', priority: 1 },
]);

export const RANKS: readonly RankDefinition[] = Object.freeze([
  { label: '8', value: 8, chips: 8 },
  { label: '9', value: 9, chips: 9 },
  { label: '10', value: 10, chips: 10 },
  { label: 'J', value: 11, chips: 10 },
  { label: 'Q', value: 12, chips: 10 },
  { label: 'K', value: 13, chips: 10 },
  { label: 'A', value: 14, chips: 11 },
]);

const SUIT_BY_ID = new Map<SuitId, SuitDefinition>(SUITS.map(s => [s.id, s]));
const RANK_BY_LABEL = new Map<RankLabel, RankDefinition>(RANKS.map(r => [r.label, r]));

export type HandKey =
  | 'ROYAL_FLUSH'
  | 'STRAIGHT_FLUSH'
  | 'FOUR_OF_A_KIND'
  | 'FULL_HOUSE'
  | 'FLUSH'
  | 'STRAIGHT'
  | 'THREE_OF_A_KIND'
  | 'TWO_PAIR'
  | 'ONE_PAIR'
  | 'HIGH_CARD';

export interface HandPayout {
  readonly key: HandKey;
  readonly name: string;
  readonly chips: number;
  readonly mult: number;
  readonly desc: string;
}

export const HAND_PAYOUTS: readonly HandPayout[] = Object.freeze([
  {
    key: 'ROYAL_FLUSH',
    name: 'Royal Flush',
    chips: 500,
    mult: 12,
    desc: '10-J-Q-K-A of the same suit',
  },
  {
    key: 'STRAIGHT_FLUSH',
    name: 'Straight Flush',
    chips: 350,
    mult: 9,
    desc: '5 consecutive cards of the same suit',
  },
  {
    key: 'FOUR_OF_A_KIND',
    name: 'Four of a Kind',
    chips: 250,
    mult: 7,
    desc: '4 cards of the same rank',
  },
  {
    key: 'FULL_HOUSE',
    name: 'Full House',
    chips: 160,
    mult: 5,
    desc: '3 of a kind plus a pair',
  },
  {
    key: 'FLUSH',
    name: 'Flush',
    chips: 120,
    mult: 4,
    desc: 'Any 5 cards of the same suit',
  },
  {
    key: 'STRAIGHT',
    name: 'Straight',
    chips: 100,
    mult: 4,
    desc: '5 consecutive cards of mixed suits',
  },
  {
    key: 'THREE_OF_A_KIND',
    name: 'Three of a Kind',
    chips: 75,
    mult: 3,
    desc: '3 cards of the same rank',
  },
  {
    key: 'TWO_PAIR',
    name: 'Two Pair',
    chips: 55,
    mult: 2.5,
    desc: '2 different pairs',
  },
  {
    key: 'ONE_PAIR',
    name: 'One Pair',
    chips: 35,
    mult: 1.5,
    desc: '2 cards of the same rank',
  },
  {
    key: 'HIGH_CARD',
    name: 'High Card',
    chips: 20,
    mult: 1,
    desc: 'No matching poker hand',
  },
]);

export interface TableConfig {
  readonly table: number;
  readonly tier: number;
  readonly tierName: string;
  readonly target: number;
  readonly moves: number;
  readonly sleights: number;
}

export const TIER_NAMES: readonly string[] = Object.freeze([
  'The Back Room',
  'The Velvet Parlor',
  'The High-Roller Vault',
  'The Inner Circle',
]);

export const TABLE_CONFIGS: readonly TableConfig[] = Object.freeze([
  { table: 1, tier: 1, tierName: 'The Back Room', target: 1200, moves: 15, sleights: 2 },
  { table: 2, tier: 1, tierName: 'The Back Room', target: 2600, moves: 16, sleights: 2 },
  { table: 3, tier: 2, tierName: 'The Velvet Parlor', target: 4800, moves: 16, sleights: 3 },
  { table: 4, tier: 2, tierName: 'The Velvet Parlor', target: 8500, moves: 17, sleights: 3 },
  { table: 5, tier: 3, tierName: 'The High-Roller Vault', target: 14000, moves: 18, sleights: 3 },
  { table: 6, tier: 3, tierName: 'The High-Roller Vault', target: 20000, moves: 18, sleights: 3 },
]);

export function getTableConfig(tableIndex: number): TableConfig {
  const safeIndex = Math.max(0, Math.floor(tableIndex));
  if (safeIndex < TABLE_CONFIGS.length) {
    return TABLE_CONFIGS[safeIndex];
  }
  const extra = safeIndex - TABLE_CONFIGS.length + 1;
  const tier = Math.floor(safeIndex / 2) + 1;
  const tierName = TIER_NAMES[Math.min(tier - 1, TIER_NAMES.length - 1)];
  return {
    table: safeIndex + 1,
    tier,
    tierName,
    target: 20000 + extra * 9000,
    moves: 18,
    sleights: 3,
  };
}

let nextCardId = 1;

export function resetCardIdCounter(start = 1): void {
  nextCardId = start;
}

export function getRankByLabel(label: RankLabel): RankDefinition {
  const rank = RANK_BY_LABEL.get(label);
  if (!rank) {
    throw new Error(`Unknown rank label: ${label}`);
  }
  return rank;
}

export function getSuitById(id: SuitId): SuitDefinition {
  const suit = SUIT_BY_ID.get(id);
  if (!suit) {
    throw new Error(`Unknown suit id: ${id}`);
  }
  return suit;
}

export function createCard(
  rankLabel: RankLabel,
  suitId: SuitId,
  id?: number,
  faceDown?: boolean
): Card {
  const assignedId = id ?? nextCardId++;
  if (assignedId >= nextCardId) {
    nextCardId = assignedId + 1;
  }
  const card: Card = {
    id: assignedId,
    rank: getRankByLabel(rankLabel),
    suit: getSuitById(suitId),
  };
  return faceDown ? { ...card, faceDown: true } : card;
}

const fallbackRng = new Rng(generateRunSeed());

export function createRandomCard(rng: RandomSource = fallbackRng): Card {
  const rank = RANKS[Math.floor(rng.next() * RANKS.length)];
  const suit = SUITS[Math.floor(rng.next() * SUITS.length)];
  return {
    id: nextCardId++,
    rank,
    suit,
  };
}

export function serializeCard(card: Card): SerializedCardData {
  const data: SerializedCardData = {
    id: card.id,
    rank: card.rank.label,
    suit: card.suit.id,
  };
  return card.faceDown ? { ...data, faceDown: true } : data;
}

export function deserializeCard(data: SerializedCardData): Card {
  return createCard(data.rank, data.suit, data.id, data.faceDown);
}
