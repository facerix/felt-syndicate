import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createCard,
  deserializeCard,
  GRID_SIZE,
  resetCardIdCounter,
  serializeCard,
} from '../../src/deck.ts';
import type { Card, RankLabel, SuitId } from '../../src/deck.ts';
import {
  applyGravityAndRefill,
  countFaceDownCards,
  createInitialBoard,
  findAllMatches,
  findFirstValidMove,
  flipAdjacentFaceDownCards,
  hasValidMove,
  shiftRowLeft,
} from '../../src/matchEngine.ts';
import type { Board } from '../../src/matchEngine.ts';
import { calculateHandScore, evaluatePokerHand } from '../../src/pokerEvaluator.ts';
import { Rng } from '../../src/rng.ts';
import {
  draftFavors,
  getBossForTable,
  getEffectiveTableRules,
  getHeatPerExtraTile,
  summarizeFavors,
} from '../../src/syndicate.ts';

const SUIT_CODE_MAP: Record<string, SuitId> = {
  S: 'spades',
  H: 'hearts',
  D: 'diamonds',
  C: 'clubs',
};

function card(code: string, faceDown = false): Card {
  const suitChar = code.slice(-1).toUpperCase();
  const rankStr = code.slice(0, -1).toUpperCase() as RankLabel;
  return createCard(rankStr, SUIT_CODE_MAP[suitChar], undefined, faceDown);
}

function hand(codes: string[]): Card[] {
  return codes.map(c => card(c));
}

function parseBoard(grid: (string | null)[][]): Board {
  resetCardIdCounter(1);
  return grid.map(row => row.map(cell => (cell === null ? null : card(cell))));
}

test('getBossForTable assigns Syndicate Bosses to every even table finale and cycles cleanly', () => {
  assert.equal(getBossForTable(0), null); // Table 1
  assert.equal(getBossForTable(1)?.id, 'pit_boss'); // Table 2 (End of Tier 1)
  assert.equal(getBossForTable(2), null); // Table 3
  assert.equal(getBossForTable(3)?.id, 'croupier'); // Table 4 (End of Tier 2)
  assert.equal(getBossForTable(4), null); // Table 5
  assert.equal(getBossForTable(5)?.id, 'velvet_viper'); // Table 6 (End of Tier 3)
  assert.equal(getBossForTable(6), null); // Table 7
  assert.equal(getBossForTable(7)?.id, 'blind_dealer'); // Table 8 (End of Tier 4)
  assert.equal(getBossForTable(8), null); // Table 9
  assert.equal(getBossForTable(9)?.id, 'chairman'); // Table 10 (End of Tier 5)
  assert.equal(getBossForTable(11)?.id, 'pit_boss'); // Table 12 cycles back

  // The Chairman raises target by 25% (Table 10 base 56,000 -> 70,000)
  const chairmanRules = getEffectiveTableRules(9, []);
  assert.equal(chairmanRules.boss?.id, 'chairman');
  assert.equal(chairmanRules.target, 70000);
});

test('The Pit Boss locked center tile (3,3) stays null on initial board and blocks matches', () => {
  const rng = new Rng(1337);
  const locked = [{ r: 3, c: 3 }];
  const board = createInitialBoard(rng, GRID_SIZE, { lockedCells: locked });

  assert.equal(board[3][3], null);
  let nonNullCount = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (board[r][c] !== null) nonNullCount++;
    }
  }
  assert.equal(nonNullCount, GRID_SIZE * GRID_SIZE - 1);
  assert.equal(findAllMatches(board).length, 0);
  assert.equal(hasValidMove(board), true);

  const validMove = findFirstValidMove(board);
  assert.ok(validMove !== null);
  assert.notDeepEqual(validMove[0], { r: 3, c: 3 });
  assert.notDeepEqual(validMove[1], { r: 3, c: 3 });
});

test('applyGravityAndRefill flows cards past locked cells without filling them', () => {
  // Single column of height 5 with locked cell at row 2:
  // row 0: A♠, row 1: K♥, row 2: LOCKED(null), row 3: null(cleared), row 4: Q♦
  const board = parseBoard([['AS'], ['KH'], [null], [null], ['QD']]);
  const aceId = board[0][0]?.id;
  const kingId = board[1][0]?.id;
  const queenId = board[4][0]?.id;
  const locked = [{ r: 2, c: 0 }];

  const result = applyGravityAndRefill(board, new Rng(99), locked);

  // Q♦ stays at row 4; K♥ drops past locked row 2 into row 3; A♠ drops from row 0 -> row 1
  assert.equal(board[4][0]?.id, queenId);
  assert.equal(board[3][0]?.id, kingId);
  assert.equal(board[2][0], null, 'locked cell must remain null');
  assert.equal(board[1][0]?.id, aceId);
  assert.ok(board[0][0] !== null, 'top playable row should receive spawned card');

  assert.equal(result.moved.length, 2);
  assert.deepEqual(
    result.moved.map(m => ({ from: m.from.r, to: m.to.r })),
    [
      { from: 1, to: 3 },
      { from: 0, to: 1 },
    ]
  );
  assert.equal(result.spawned.length, 1);
  assert.deepEqual(result.spawned[0].to, { r: 0, c: 0 });
});

test('The Croupier shiftRowLeft rotates bottom row left with wrap-around and can trigger matches', () => {
  // Shifting row 2 left moves K♣ from (2,1) -> (2,0), completing vertical K-K-K on col 0
  const board = parseBoard([
    ['KS', '8H', '9D', '10C'],
    ['KH', '9S', '10H', 'JD'],
    ['8D', 'KC', 'QS', 'AH'],
  ]);
  const wrappedId = board[2][0]?.id; // 8♦ wraps from col 0 -> col 3

  assert.equal(findAllMatches(board).length, 0);

  const shift = shiftRowLeft(board, 2);
  assert.equal(shift.row, 2);
  assert.equal(shift.moved.length, 4);
  assert.equal(shift.wrapped?.card.id, wrappedId);
  assert.deepEqual(shift.wrapped?.from, { r: 2, c: 0 });
  assert.deepEqual(shift.wrapped?.to, { r: 2, c: 3 });

  assert.equal(board[2][0]?.rank.label, 'K');
  assert.equal(board[2][1]?.rank.label, 'Q');
  assert.equal(board[2][2]?.rank.label, 'A');
  assert.equal(board[2][3]?.id, wrappedId);

  const matches = findAllMatches(board);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].type, 'RANK');
  assert.deepEqual(matches[0].cells, [
    { r: 0, c: 0 },
    { r: 1, c: 0 },
    { r: 2, c: 0 },
  ]);
});

test('The Blind Dealer deals bottom 2 rows face-down, round-trips serialization, and flips orthogonally adjacent cards', () => {
  const board = createInitialBoard(new Rng(2026), GRID_SIZE, { faceDownBottomRows: 2 });
  assert.equal(countFaceDownCards(board), 14);
  for (let r = 0; r < GRID_SIZE - 2; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      assert.equal(board[r][c]?.faceDown, undefined);
    }
  }
  for (let r = GRID_SIZE - 2; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      assert.equal(board[r][c]?.faceDown, true);
    }
  }

  // Serialization preserves faceDown: true and omits it when face-up
  const hiddenCard = board[6][0]!;
  const serializedHidden = serializeCard(hiddenCard);
  assert.equal(serializedHidden.faceDown, true);
  assert.equal(deserializeCard(serializedHidden).faceDown, true);

  const visibleCard = board[0][0]!;
  const serializedVisible = serializeCard(visibleCard);
  assert.equal('faceDown' in serializedVisible, false);

  // Flip orthogonally adjacent cards only (not diagonals, not cleared cells themselves)
  const smallBoard: Board = [
    [card('8S'), card('9H'), card('10D')],
    [card('JS', true), card('QH', true), card('KD', true)],
    [card('AC', true), card('8D', true), card('9C', true)],
  ];
  // Clear (0, 1) -> should flip only (1, 1), NOT diagonal (1, 0) or (1, 2)
  const flipped = flipAdjacentFaceDownCards(smallBoard, [{ r: 0, c: 1 }]);
  assert.deepEqual(flipped, [{ r: 1, c: 1 }]);
  assert.equal(smallBoard[1][1]?.faceDown, undefined);
  assert.equal(smallBoard[1][0]?.faceDown, true);
  assert.equal(smallBoard[1][2]?.faceDown, true);
  assert.equal(smallBoard[2][1]?.faceDown, true);
});

test('The Velvet Viper halves Hearts and Diamonds card chips outside Flush hands only', () => {
  // Two Pair with red cards: A♥ (11->5), A♦ (11->5), 9♥ (9->4), 9♠ (9), 8♦ (8->4)
  // Raw card chips: 11+11+9+9+8 = 48; Viper card chips: 5+5+4+9+4 = 27 (penalty 21)
  const twoPair = hand(['AH', 'AD', '9H', '9S', '8D']);
  const baseEval = evaluatePokerHand(twoPair);
  const viperEval = evaluatePokerHand(twoPair, { bossId: 'velvet_viper' });

  assert.equal(baseEval.cardChips, 48);
  assert.equal(viperEval.cardChips, 27);
  assert.equal(viperEval.bossChipPenalty, 21);

  // Inside a Hearts Flush: full card chips restored (penalty 0)
  const redFlush = hand(['8H', '10H', 'JH', 'KH', 'AH']);
  const flushEval = evaluatePokerHand(redFlush, { bossId: 'velvet_viper' });
  assert.equal(flushEval.key, 'FLUSH');
  assert.equal(flushEval.cardChips, 49);
  assert.equal(flushEval.bossChipPenalty, 0);

  // Inside a Diamonds Royal Flush: full card chips restored (penalty 0)
  const diamondRoyal = hand(['10D', 'JD', 'QD', 'KD', 'AD']);
  const royalEval = evaluatePokerHand(diamondRoyal, { bossId: 'velvet_viper' });
  assert.equal(royalEval.key, 'ROYAL_FLUSH');
  assert.equal(royalEval.cardChips, 51);
  assert.equal(royalEval.bossChipPenalty, 0);
});

test('draftFavors uses forked Rng deterministically and returns 3 distinct Favors', () => {
  const rngA = new Rng(77777);
  const rngB = new Rng(77777);

  const draftA = draftFavors(rngA.fork('favors'), 3);
  const draftB = draftFavors(rngB.fork('favors'), 3);

  assert.equal(draftA.length, 3);
  assert.deepEqual(
    draftA.map(f => f.id),
    draftB.map(f => f.id)
  );
  assert.equal(new Set(draftA.map(f => f.id)).size, 3, 'drafted favors must be distinct');
});

test('Syndicate Favors stack cleanly across table rules, Heat rate, and poker hand scoring', () => {
  // Table 1 base: moves 15, sleights 2, heat/extra 2
  const stackedFavors = [
    'quick_hands',
    'quick_hands',
    'cold_deck',
    'cold_deck',
    'cold_deck',
    'house_cut',
    'house_cut',
    'marked_aces',
    'marked_aces',
    'emerald_felt',
    'emerald_felt',
  ];

  const rules = getEffectiveTableRules(0, stackedFavors);
  assert.equal(rules.moves, 15 + 4); // +2 × 2
  assert.equal(rules.sleights, 2 + 3); // +1 × 3
  assert.equal(rules.heatPerExtraTile, 2 + 2); // +1 × 2
  assert.equal(getHeatPerExtraTile(['house_cut']), 3);

  const summary = summarizeFavors(stackedFavors);
  assert.equal(summary.length, 5);
  assert.equal(summary[0].favor.id, 'quick_hands');
  assert.equal(summary[0].count, 2);

  // Marked Aces (×2 = +50 per Ace) on 2 Aces -> +100 bonus chips; Emerald Felt (×2 = +4×) does NOT apply to Full House
  const acesFull = hand(['AS', 'AH', 'KS', 'KH', 'KD']);
  const fhEval = evaluatePokerHand(acesFull, { favors: stackedFavors });
  assert.equal(fhEval.key, 'FULL_HOUSE');
  assert.equal(fhEval.favorChipsBonus, 100);
  assert.equal(fhEval.favorMultBonus, 0);
  assert.equal(fhEval.cardChips, 52 + 100);
  assert.equal(fhEval.mult, 5);

  // Emerald Felt (×2 = +4×) + Marked Aces (×2 = +50) on Spades Flush with 1 Ace + Banked Heat 6
  const spadesFlush = hand(['8S', '10S', 'JS', 'KS', 'AS']);
  const flushEval = evaluatePokerHand(spadesFlush, { favors: stackedFavors });
  assert.equal(flushEval.key, 'FLUSH');
  assert.equal(flushEval.favorChipsBonus, 50);
  assert.equal(flushEval.favorMultBonus, 4);
  assert.equal(flushEval.mult, 4 + 4);

  const breakdown = calculateHandScore(flushEval, 6);
  // Base 120 + cardChips (49 + 50 = 99) = 219; mult (8 + 6 = 14) -> 3066
  assert.equal(breakdown.totalChips, 219);
  assert.equal(breakdown.totalMult, 14);
  assert.equal(breakdown.totalScore, 3066);

  // Combined Velvet Viper + Marked Aces (×1) on Two Pair with A♥ & A♦:
  // Red card chips halved (5+5+4+5+8? Wait: 9♠=9, 8♣=8, 9♥=4 -> 5+5+4+9+8 = 31) + Marked Aces (+25 × 2 = +50) = 81
  const comboHand = hand(['AH', 'AD', '9H', '9S', '8C']);
  const comboEval = evaluatePokerHand(comboHand, {
    bossId: 'velvet_viper',
    favors: ['marked_aces'],
  });
  assert.equal(comboEval.bossChipPenalty, 17); // (11-5) + (11-5) + (9-4) = 6+6+5 = 17
  assert.equal(comboEval.favorChipsBonus, 50);
  assert.equal(comboEval.cardChips, 31 + 50);
});
