import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createCard } from '../../src/deck.ts';
import type { Card, RankLabel, SuitId } from '../../src/deck.ts';
import {
  CARD_BACKS,
  evaluateHandUnlocks,
  evaluateTableClearUnlocks,
  getCardBackById,
  isCardBackUnlocked,
} from '../../src/meta.ts';
import { calculateHandScore, evaluatePokerHand } from '../../src/pokerEvaluator.ts';
import { formatSeed, getDailyDateString, getDailySeed, parseSeed, Rng } from '../../src/rng.ts';
import {
  draftFavors,
  getAvailableFavors,
  getCascadeBonusChips,
  getEffectiveTableRules,
} from '../../src/syndicate.ts';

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

test('formatSeed and parseSeed round-trip hex seeds and hash custom phrases deterministically', () => {
  const seed = 0x7f3a9c2b;
  const formatted = formatSeed(seed);
  assert.equal(formatted, '#7F3A9C2B');
  assert.equal(parseSeed(formatted), seed);
  assert.equal(parseSeed('7f3a9c2b'), seed);
  assert.equal(parseSeed('  #0000002a  '), 42);
  assert.equal(parseSeed('   '), null);

  // Arbitrary phrases produce identical u32 hashes
  const phraseA = parseSeed('velvet-parlor');
  const phraseB = parseSeed('velvet-parlor');
  const phraseC = parseSeed('back-room');
  assert.ok(typeof phraseA === 'number' && phraseA >= 0);
  assert.equal(phraseA, phraseB);
  assert.notEqual(phraseA, phraseC);
});

test('getDailySeed derives deterministic u32 seeds from YYYY-MM-DD dates', () => {
  const dateStr = getDailyDateString(new Date(2026, 11, 31));
  assert.equal(dateStr, '2026-12-31');

  const seed1 = getDailySeed('2026-12-31');
  const seed2 = getDailySeed('2026-12-31');
  const seedNextDay = getDailySeed('2027-01-01');

  assert.equal(seed1, seed2);
  assert.notEqual(seed1, seedNextDay);
});

test('evaluateHandUnlocks and evaluateTableClearUnlocks detect lifetime milestones accurately', () => {
  assert.deepEqual(
    evaluateHandUnlocks({ handKey: 'ROYAL_FLUSH', bankedHeat: 6, runTotalChips: 12500 }),
    ['royal_flush', 'hot_streak', 'high_roller_10k']
  );

  assert.deepEqual(
    evaluateHandUnlocks({ handKey: 'ONE_PAIR', bankedHeat: 2, runTotalChips: 400 }),
    []
  );

  assert.deepEqual(
    evaluateTableClearUnlocks({
      tableNumber: 2,
      tierNumber: 1,
      defeatedBossId: 'pit_boss',
      runTotalChips: 4200,
    }),
    ['first_boss']
  );

  assert.deepEqual(
    evaluateTableClearUnlocks({
      tableNumber: 10,
      tierNumber: 5,
      defeatedBossId: 'chairman',
      runTotalChips: 150000,
    }),
    ['first_boss', 'chairman_defeated', 'tier_3_clear', 'high_roller_10k']
  );
});

test('card back unlocks gate themes properly and fall back to emerald_classic', () => {
  assert.equal(isCardBackUnlocked('emerald_classic', []), true);
  assert.equal(isCardBackUnlocked('brass_filigree', []), false);
  assert.equal(isCardBackUnlocked('brass_filigree', ['first_boss']), true);
  assert.equal(isCardBackUnlocked('midnight_gold', ['royal_flush']), true);
  assert.equal(isCardBackUnlocked('obsidian_spade', ['chairman_defeated']), true);

  assert.equal(getCardBackById('unknown_back').id, CARD_BACKS[0].id);
  assert.equal(getCardBackById('velvet_crimson').name, 'Velvet Crimson');
});

test('unlockable Favors expand the draft pool and stack cleanly in table rules and scoring', () => {
  assert.equal(getAvailableFavors([]).length, 5);
  assert.equal(getAvailableFavors(['high_roller_10k', 'tier_3_clear', 'royal_flush']).length, 8);

  const unlockedPool = ['high_roller_10k', 'tier_3_clear', 'royal_flush'];
  const draftedA = draftFavors(new Rng(12345).fork('favors'), 3, unlockedPool);
  const draftedB = draftFavors(new Rng(12345).fork('favors'), 3, unlockedPool);
  assert.deepEqual(
    draftedA.map(f => f.id),
    draftedB.map(f => f.id)
  );

  // Double Down (+2× starting Heat per stack) & Loaded Dice (+150 Cascade Chips per stack)
  const rules = getEffectiveTableRules(0, ['double_down', 'double_down', 'loaded_dice']);
  assert.equal(rules.startingHeat, 4);
  assert.equal(rules.cascadeBonusChips, 300);
  assert.equal(getCascadeBonusChips(['loaded_dice', 'loaded_dice']), 450);

  // Royal Tribute adds +150 Chips per stack on Straight (tier 5) and above, 0 on Three of a Kind
  const straight = hand(['9S', '10H', 'JD', 'QC', 'KS']);
  const straightEval = evaluatePokerHand(straight, { favors: ['royal_tribute', 'royal_tribute'] });
  assert.equal(straightEval.key, 'STRAIGHT');
  assert.equal(straightEval.favorChipsBonus, 300);
  assert.equal(calculateHandScore(straightEval, 0).totalChips, 100 + 49 + 300);

  const trips = hand(['JS', 'JH', 'JD', '8C', 'AS']);
  const tripsEval = evaluatePokerHand(trips, { favors: ['royal_tribute'] });
  assert.equal(tripsEval.key, 'THREE_OF_A_KIND');
  assert.equal(tripsEval.favorChipsBonus, 0);
});
