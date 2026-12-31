/**
 * Felt Syndicate — 5-Card Poker Hand Evaluator & Scoring Calculator.
 *
 * Supports 0 to 5 cards so the Hand Tray can show live partial-hand/draw
 * previews before auto-scoring when the 5th card lands.
 */

import { HAND_PAYOUTS } from '/src/deck.js';
import type { Card, HandKey } from '/src/deck.js';

export type EvaluatedHandKey = HandKey | 'EMPTY';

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
}

export interface HandScoreBreakdown {
  readonly baseChips: number;
  readonly cardChips: number;
  readonly totalChips: number;
  readonly baseMult: number;
  readonly heatBonus: number;
  readonly totalMult: number;
  readonly totalScore: number;
}

export function evaluatePokerHand(cards: readonly Card[]): HandEvaluation {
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
    };
  }

  const ranks = cards.map(c => c.rank.value).sort((a, b) => a - b);
  const suits = cards.map(c => c.suit.id);
  const cardChips = cards.reduce((sum, c) => sum + c.rank.chips, 0);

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
    mult: payout.mult,
    tier: payoutIdx,
    cardChips,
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
  };
}
