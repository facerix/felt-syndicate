/**
 * Felt Syndicate — 5-Card Poker Hand Evaluator & Scoring Calculator.
 *
 * Supports 0 to 5 cards so the Hand Tray can show live partial-hand/draw
 * previews before auto-scoring when the 5th card lands.
 */

import { HAND_PAYOUTS } from '/src/deck.js';
import type { Card, HandKey } from '/src/deck.js';
import {
  EMERALD_FELT_BONUS_MULT,
  MARKED_ACES_BONUS_CHIPS,
  ROYAL_TRIBUTE_BONUS_CHIPS,
  countFavor,
} from '/src/syndicate.js';
import type { BossId } from '/src/syndicate.js';

export type EvaluatedHandKey = HandKey | 'EMPTY';

export interface ScoreModifiers {
  readonly favors?: readonly string[];
  readonly bossId?: BossId | null;
}

export interface HandEvaluation {
  readonly key: EvaluatedHandKey;
  readonly name: string;
  readonly displayName: string;
  readonly desc: string;
  readonly chips: number;
  readonly mult: number;
  /** 0 = Royal Flush ... 9 = High Card, 99 = Empty Tray */
  readonly tier: number;
  readonly cardChips: number;
  readonly favorChipsBonus: number;
  readonly favorMultBonus: number;
  readonly bossChipPenalty: number;
}

export interface HandScoreBreakdown {
  readonly baseChips: number;
  readonly cardChips: number;
  readonly totalChips: number;
  readonly baseMult: number;
  readonly heatBonus: number;
  readonly totalMult: number;
  readonly totalScore: number;
  readonly favorChipsBonus: number;
  readonly favorMultBonus: number;
  readonly bossChipPenalty: number;
}

export function evaluatePokerHand(
  cards: readonly Card[],
  modifiers: ScoreModifiers = {}
): HandEvaluation {
  if (cards.length === 0) {
    return {
      key: 'EMPTY',
      name: 'Empty Tray',
      displayName: 'Empty Tray',
      desc: 'Match 3+ tiles to build a hand',
      chips: 0,
      mult: 1,
      tier: 99,
      cardChips: 0,
      favorChipsBonus: 0,
      favorMultBonus: 0,
      bossChipPenalty: 0,
    };
  }

  const ranks = cards.map(c => c.rank.value).sort((a, b) => a - b);
  const suits = cards.map(c => c.suit.id);

  const countsMap = new Map<number, number>();
  for (const r of ranks) {
    countsMap.set(r, (countsMap.get(r) ?? 0) + 1);
  }
  const counts = Array.from(countsMap.values()).sort((a, b) => b - a);

  const isFlush = cards.length === 5 && suits.every(s => s === suits[0]);
  const isStraight = cards.length === 5 && counts.length === 5 && ranks[4] - ranks[0] === 4;
  const isRoyal = isFlush && isStraight && ranks[0] === 10;

  let matchedKey: HandKey = 'HIGH_CARD';
  if (isRoyal) matchedKey = 'ROYAL_FLUSH';
  else if (isFlush && isStraight) matchedKey = 'STRAIGHT_FLUSH';
  else if (counts[0] === 4) matchedKey = 'FOUR_OF_A_KIND';
  else if (counts[0] === 3 && counts[1] === 2) matchedKey = 'FULL_HOUSE';
  else if (isFlush) matchedKey = 'FLUSH';
  else if (isStraight) matchedKey = 'STRAIGHT';
  else if (counts[0] === 3) matchedKey = 'THREE_OF_A_KIND';
  else if (counts[0] === 2 && counts[1] === 2) matchedKey = 'TWO_PAIR';
  else if (counts[0] === 2) matchedKey = 'ONE_PAIR';

  const payoutIdx = HAND_PAYOUTS.findIndex(p => p.key === matchedKey);
  const payout = HAND_PAYOUTS[payoutIdx];

  const favors = modifiers.favors ?? [];
  const isFlushFamily =
    matchedKey === 'FLUSH' || matchedKey === 'STRAIGHT_FLUSH' || matchedKey === 'ROYAL_FLUSH';
  const isHighTierHand = payoutIdx <= 5; // Straight (5) through Royal Flush (0)
  const penalizeRedCards = modifiers.bossId === 'velvet_viper' && !isFlushFamily;
  const markedAcesStacks = countFavor(favors, 'marked_aces');
  const emeraldFeltStacks = countFavor(favors, 'emerald_felt');
  const royalTributeStacks = countFavor(favors, 'royal_tribute');

  let baseCardChips = 0;
  let bossChipPenalty = 0;
  let favorChipsBonus = 0;

  for (const card of cards) {
    const rawChips = card.rank.chips;
    if (penalizeRedCards && (card.suit.id === 'hearts' || card.suit.id === 'diamonds')) {
      const halved = Math.floor(rawChips / 2);
      baseCardChips += halved;
      bossChipPenalty += rawChips - halved;
    } else {
      baseCardChips += rawChips;
    }

    if (markedAcesStacks > 0 && card.rank.label === 'A') {
      favorChipsBonus += markedAcesStacks * MARKED_ACES_BONUS_CHIPS;
    }
  }

  if (isHighTierHand && royalTributeStacks > 0) {
    favorChipsBonus += royalTributeStacks * ROYAL_TRIBUTE_BONUS_CHIPS;
  }

  const cardChips = baseCardChips + favorChipsBonus;
  const favorMultBonus = isFlushFamily ? emeraldFeltStacks * EMERALD_FELT_BONUS_MULT : 0;
  const effectiveMult = payout.mult + favorMultBonus;

  let displayName = payout.name;
  if (cards.length < 5 && matchedKey === 'HIGH_CARD') {
    const suitCounts = new Map<string, number>();
    for (const s of suits) {
      suitCounts.set(s, (suitCounts.get(s) ?? 0) + 1);
    }
    const maxSameSuit = Math.max(...suitCounts.values());

    if (cards.length >= 3 && maxSameSuit === cards.length) {
      displayName = `${cards.length}-Flush Draw`;
    } else {
      const highCard = cards.reduce(
        (best, c) => (c.rank.value > best.rank.value ? c : best),
        cards[0]
      );
      displayName = `High ${highCard.rank.label}${highCard.suit.symbol}`;
    }
  }

  return {
    key: payout.key,
    name: payout.name,
    displayName,
    desc: payout.desc,
    chips: payout.chips,
    mult: effectiveMult,
    tier: payoutIdx,
    cardChips,
    favorChipsBonus,
    favorMultBonus,
    bossChipPenalty,
  };
}

/**
 * Computes final hand score:
 *   Score = round((Hand Base Chips + Sum of Card Chips) × (Hand Mult + Banked Heat))
 */
export function calculateHandScore(evaluation: HandEvaluation, bankedHeat = 0): HandScoreBreakdown {
  const totalChips = evaluation.chips + evaluation.cardChips;
  const totalMult = evaluation.mult + bankedHeat;
  const totalScore = Math.round(totalChips * totalMult);

  return {
    baseChips: evaluation.chips,
    cardChips: evaluation.cardChips,
    totalChips,
    baseMult: evaluation.mult,
    heatBonus: bankedHeat,
    totalMult,
    totalScore,
    favorChipsBonus: evaluation.favorChipsBonus,
    favorMultBonus: evaluation.favorMultBonus,
    bossChipPenalty: evaluation.bossChipPenalty,
  };
}
