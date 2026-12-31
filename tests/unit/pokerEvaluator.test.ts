import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createCard,
  deserializeCard,
  getTableConfig,
  HAND_PAYOUTS,
  serializeCard,
} from '../../src/deck.ts';
import type { Card, RankLabel, SuitId } from '../../src/deck.ts';
import { calculateHandScore, evaluatePokerHand } from '../../src/pokerEvaluator.ts';

const SUIT_CODE_MAP: Record<string, SuitId> = {
  S: 'spades',
  H: 'hearts',
  D: 'diamonds',
  C: 'clubs',
};

function hand(codes: string[]): Card[] {
  return codes.map(code => {
    const suitChar = code.slice(-1).toUpperCase();
    const rankStr = code.slice(0, -1).toUpperCase() as RankLabel;
    return createCard(rankStr, SUIT_CODE_MAP[suitChar]);
  });
}

test('evaluatePokerHand handles empty tray', () => {
  const res = evaluatePokerHand([]);
  assert.equal(res.key, 'EMPTY');
  assert.equal(res.displayName, 'Empty Tray');
  assert.equal(res.tier, 99);
  assert.equal(res.cardChips, 0);
});

test('evaluatePokerHand identifies all 10 five-card poker hand tiers accurately', () => {
  const cases: { codes: string[]; expectedKey: string; expectedCardChips: number }[] = [
    { codes: ['10S', 'JS', 'QS', 'KS', 'AS'], expectedKey: 'ROYAL_FLUSH', expectedCardChips: 51 },
    {
      codes: ['QH', '9H', 'JH', '8H', '10H'],
      expectedKey: 'STRAIGHT_FLUSH',
      expectedCardChips: 47,
    },
    { codes: ['AS', 'AH', 'AD', 'AC', '9S'], expectedKey: 'FOUR_OF_A_KIND', expectedCardChips: 53 },
    { codes: ['KS', 'KH', 'KD', '8C', '8S'], expectedKey: 'FULL_HOUSE', expectedCardChips: 46 },
    { codes: ['8D', '10D', 'JD', 'KD', 'AD'], expectedKey: 'FLUSH', expectedCardChips: 49 },
    { codes: ['9S', '10H', 'JD', 'QC', 'KS'], expectedKey: 'STRAIGHT', expectedCardChips: 49 },
    {
      codes: ['JS', 'JH', 'JD', '8C', 'AS'],
      expectedKey: 'THREE_OF_A_KIND',
      expectedCardChips: 49,
    },
    { codes: ['QS', 'QH', '9D', '9C', 'AS'], expectedKey: 'TWO_PAIR', expectedCardChips: 49 },
    { codes: ['KS', 'KH', '8D', '10C', 'AS'], expectedKey: 'ONE_PAIR', expectedCardChips: 49 },
    { codes: ['8S', '10H', 'JD', 'KC', 'AS'], expectedKey: 'HIGH_CARD', expectedCardChips: 49 },
  ];

  assert.equal(cases.length, HAND_PAYOUTS.length, 'should test every payout tier');

  cases.forEach((tc, expectedTier) => {
    const res = evaluatePokerHand(hand(tc.codes));
    assert.equal(res.key, tc.expectedKey, `hand ${tc.codes.join(' ')} expected ${tc.expectedKey}`);
    assert.equal(res.tier, expectedTier);
    assert.equal(res.cardChips, tc.expectedCardChips);
  });
});

test('evaluatePokerHand provides live draw and partial-hand previews for 1-4 cards', () => {
  const single = evaluatePokerHand(hand(['AS']));
  assert.equal(single.key, 'HIGH_CARD');
  assert.equal(single.displayName, 'High A♠');

  const threeFlushDraw = evaluatePokerHand(hand(['8H', 'JH', 'AH']));
  assert.equal(threeFlushDraw.key, 'HIGH_CARD');
  assert.equal(threeFlushDraw.displayName, '3-Flush Draw');

  const fourFlushDraw = evaluatePokerHand(hand(['8C', '9C', 'JC', 'AC']));
  assert.equal(fourFlushDraw.key, 'HIGH_CARD');
  assert.equal(fourFlushDraw.displayName, '4-Flush Draw');

  const partialPair = evaluatePokerHand(hand(['KS', 'KH', '9D']));
  assert.equal(partialPair.key, 'ONE_PAIR');
  assert.equal(partialPair.displayName, 'One Pair');

  const partialQuads = evaluatePokerHand(hand(['10S', '10H', '10D', '10C']));
  assert.equal(partialQuads.key, 'FOUR_OF_A_KIND');
});

test('calculateHandScore applies base chips, card chips, hand mult, and banked Heat', () => {
  // Full House: base 160 + cardChips 46 = 206; mult 5 + Heat 4 = 9 -> 1854
  const evalRes = evaluatePokerHand(hand(['KS', 'KH', 'KD', '8C', '8S']));
  const noHeat = calculateHandScore(evalRes, 0);
  assert.equal(noHeat.totalChips, 206);
  assert.equal(noHeat.totalMult, 5);
  assert.equal(noHeat.totalScore, 1030);

  const withHeat = calculateHandScore(evalRes, 4);
  assert.equal(withHeat.totalChips, 206);
  assert.equal(withHeat.totalMult, 9);
  assert.equal(withHeat.totalScore, 1854);
});

test('deck card serialization round-trips cleanly and table configs scale beyond table 6', () => {
  const original = createCard('Q', 'hearts', 77);
  const serialized = serializeCard(original);
  assert.deepEqual(serialized, { id: 77, rank: 'Q', suit: 'hearts' });

  const restored = deserializeCard(serialized);
  assert.equal(restored.id, 77);
  assert.equal(restored.rank.label, 'Q');
  assert.equal(restored.rank.value, 12);
  assert.equal(restored.suit.id, 'hearts');

  const table1 = getTableConfig(0);
  assert.equal(table1.table, 1);
  assert.equal(table1.tierName, 'The Back Room');
  assert.equal(table1.sleights, 2);

  const table7 = getTableConfig(6);
  assert.equal(table7.table, 7);
  assert.equal(table7.tier, 4);
  assert.equal(table7.target, 29000);
});
