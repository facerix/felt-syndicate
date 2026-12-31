import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createCard, GRID_SIZE, resetCardIdCounter } from '../../src/deck.ts';
import type { Card, RankLabel, SuitId } from '../../src/deck.ts';
import { Rng } from '../../src/rng.ts';
import {
  applyGravityAndRefill,
  areAdjacent,
  createInitialBoard,
  findAllMatches,
  findFirstValidMove,
  getCardsToFeed,
  hasValidMove,
  pickRepresentativeCard,
} from '../../src/matchEngine.ts';
import type { Board } from '../../src/matchEngine.ts';

const SUIT_CODE_MAP: Record<string, SuitId> = {
  S: 'spades',
  H: 'hearts',
  D: 'diamonds',
  C: 'clubs',
};

function card(code: string): Card {
  const suitChar = code.slice(-1).toUpperCase();
  const rankStr = code.slice(0, -1).toUpperCase() as RankLabel;
  const suitId = SUIT_CODE_MAP[suitChar];
  if (!suitId) throw new Error(`Invalid suit code in "${code}"`);
  return createCard(rankStr, suitId);
}

/**
 * Builds a small deterministic board from shorthand codes like '9S', '10H', 'AC', or null.
 */
function parseBoard(grid: (string | null)[][]): Board {
  resetCardIdCounter(1);
  return grid.map(row => row.map(cell => (cell === null ? null : card(cell))));
}

/**
 * Builds a match-free 4×4 filler board that tests can override specific cells on.
 */
function makeCleanBoard(rows = 5, cols = 5): Board {
  // Alternating checkerboard of non-matching ranks & suits (only 8 and K, alternating suits)
  // No 3 contiguous same rank or same suit exist horizontally or vertically.
  const pattern: string[][] = [
    ['8S', 'KH', '8D', 'KC', '8S', 'KH', '8D'],
    ['KD', '8C', 'KS', '8H', 'KD', '8C', 'KS'],
    ['8H', 'KS', '8C', 'KD', '8H', 'KS', '8C'],
    ['KC', '8D', 'KH', '8S', 'KC', '8D', 'KH'],
    ['8S', 'KH', '8D', 'KC', '8S', 'KH', '8D'],
    ['KD', '8C', 'KS', '8H', 'KD', '8C', 'KS'],
    ['8H', 'KS', '8C', 'KD', '8H', 'KS', '8C'],
  ];
  const sliced = pattern.slice(0, rows).map(r => r.slice(0, cols));
  const board = parseBoard(sliced);
  assert.equal(findAllMatches(board).length, 0, 'clean filler board must have no matches');
  return board;
}

test('findAllMatches detects horizontal 3-of-a-kind Same-Rank match', () => {
  const board = makeCleanBoard(4, 4);
  board[1][0] = card('QS');
  board[1][1] = card('QH');
  board[1][2] = card('QD');

  const matches = findAllMatches(board);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].type, 'RANK');
  assert.equal(matches[0].cells.length, 3);
  assert.deepEqual(matches[0].cells, [
    { r: 1, c: 0 },
    { r: 1, c: 1 },
    { r: 1, c: 2 },
  ]);
});

test('findAllMatches detects vertical 4-of-a-kind Same-Rank match', () => {
  const board = makeCleanBoard(5, 4);
  board[0][2] = card('AS');
  board[1][2] = card('AH');
  board[2][2] = card('AD');
  board[3][2] = card('AC');

  const matches = findAllMatches(board);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].type, 'RANK');
  assert.equal(matches[0].cells.length, 4);
});

test('findAllMatches detects unordered horizontal suited straight (9♠-J♠-10♠)', () => {
  const board = makeCleanBoard(4, 4);
  board[0][0] = card('9S');
  board[0][1] = card('JS');
  board[0][2] = card('10S');

  const matches = findAllMatches(board);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].type, 'SUITED_RUN');
  assert.equal(matches[0].cells.length, 3);

  const fed = getCardsToFeed(board, matches[0]);
  assert.deepEqual(
    fed.map(item => `${item.card.rank.label}${item.card.suit.symbol}`),
    ['9♠', '10♠', 'J♠']
  );
});

test('findAllMatches detects unordered vertical 4-card suited straight (Q♥-10♥-J♥-9♥)', () => {
  const board = parseBoard([
    ['8S', 'QH', '8D', 'KC'],
    ['KD', '10H', 'KS', '8C'],
    ['8C', 'JH', '8S', 'KD'],
    ['KC', '9H', 'KD', '8S'],
    ['8S', 'AC', '8D', 'KC'],
  ]);

  const matches = findAllMatches(board);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].type, 'SUITED_RUN');
  assert.equal(matches[0].cells.length, 4);

  const fed = getCardsToFeed(board, matches[0]);
  assert.deepEqual(
    fed.map(item => item.card.rank.label),
    ['9', '10', 'J', 'Q']
  );
});

test('findAllMatches scans suited runs longest-first without overlapping in the same line', () => {
  const board = makeCleanBoard(4, 6);
  // 5-card unordered suited run in row 0: 8♠ Q♠ 10♠ 9♠ J♠
  board[0][0] = card('8S');
  board[0][1] = card('QS');
  board[0][2] = card('10S');
  board[0][3] = card('9S');
  board[0][4] = card('JS');

  const matches = findAllMatches(board);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].type, 'SUITED_RUN');
  assert.equal(matches[0].cells.length, 5);

  const fed = getCardsToFeed(board, matches[0]);
  assert.deepEqual(
    fed.map(item => item.card.rank.label),
    ['8', '9', '10', 'J', 'Q']
  );
});

test('findAllMatches rejects duplicate ranks, mixed suits, and gapped sequences for suited runs', () => {
  const board = makeCleanBoard(4, 4);
  // Duplicate rank in same suit: 9♠ 9♠ 10♠
  board[0][0] = card('9S');
  board[0][1] = card('9S');
  board[0][2] = card('10S');
  // Mixed suit consecutive: 9♥ 10♦ J♥
  board[1][0] = card('9H');
  board[1][1] = card('10D');
  board[1][2] = card('JH');
  // Same suit non-consecutive: 8♣ 10♣ Q♣
  board[2][0] = card('8C');
  board[2][1] = card('10C');
  board[2][2] = card('QC');

  assert.equal(findAllMatches(board).length, 0);
});

test('findAllMatches merges L-shape Same-Rank match into one 5-tile group and feeds 1 card', () => {
  const board = makeCleanBoard(4, 4);
  // Horizontal Q at row 1, cols 0..2
  board[1][0] = card('QC');
  board[1][1] = card('QD');
  board[1][2] = card('QH');
  // Vertical Q at col 2, rows 1..3
  board[2][2] = card('QS');
  board[3][2] = card('QC');

  const matches = findAllMatches(board);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].type, 'RANK');
  assert.equal(matches[0].cells.length, 5);

  // Without priority cells, picks highest suit priority (Spades at r:2, c:2)
  const defaultRep = pickRepresentativeCard(board, matches[0]);
  assert.equal(defaultRep.card.suit.id, 'spades');

  // With priority cell (r:1, c:1 = Q♦), respects swapped tile
  const priorityFed = getCardsToFeed(board, matches[0], [{ r: 1, c: 1 }]);
  assert.equal(priorityFed.length, 1);
  assert.equal(priorityFed[0].card.suit.id, 'diamonds');
});

test('findAllMatches merges L-shape intersecting Rank + Suited Run without feeding off-suit cards', () => {
  const board = makeCleanBoard(4, 4);
  // Horizontal Same-Rank: Q♠ Q♥ Q♦ on row 2
  board[2][0] = card('QS');
  board[2][1] = card('QH');
  board[2][2] = card('QD');
  // Vertical Suited Run on col 0: 10♠ J♠ Q♠
  board[0][0] = card('10S');
  board[1][0] = card('JS');

  const matches = findAllMatches(board);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].type, 'SUITED_RUN');
  assert.equal(matches[0].cells.length, 5);
  assert.equal(matches[0].straightCells.length, 3);

  const fed = getCardsToFeed(board, matches[0]);
  assert.deepEqual(
    fed.map(item => `${item.card.rank.label}${item.card.suit.symbol}`),
    ['10♠', 'J♠', 'Q♠']
  );
});

test('findAllMatches merges L-shape of two Suited Runs and feeds all suited straight cards sorted', () => {
  const board = parseBoard([
    ['9S', '10S', 'JS', '8C'],
    ['8D', 'AC', 'QS', '9D'],
    ['AC', '8H', 'KS', '8D'],
    ['9H', 'AC', '8C', '9H'],
  ]);

  const matches = findAllMatches(board);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].type, 'SUITED_RUN');
  assert.equal(matches[0].cells.length, 5);

  const fed = getCardsToFeed(board, matches[0]);
  assert.deepEqual(
    fed.map(item => `${item.card.rank.label}${item.card.suit.symbol}`),
    ['9♠', '10♠', 'J♠', 'Q♠', 'K♠']
  );
});

test('findAllMatches ignores null gaps and does not match across them', () => {
  const board = parseBoard([
    ['AS', null, 'AH', 'AD'],
    ['8C', '9D', '10C', 'JD'],
    ['KC', '8D', 'KC', '8D'],
  ]);

  assert.equal(findAllMatches(board).length, 0);
});

test('findFirstValidMove detects valid swap without mutating board, and detects deadlock', () => {
  // Deadlock 3×3 board: at most 2 of any rank and no 3 consecutive cards of any suit exist
  const deadlocked = parseBoard([
    ['8S', '10H', 'QD'],
    ['AC', '9D', 'JC'],
    ['KH', '8D', '10S'],
  ]);
  assert.equal(hasValidMove(deadlocked), false);
  assert.equal(findFirstValidMove(deadlocked), null);

  // Swap (0,2) with (1,2) to form A-A-A on row 0
  const playable = makeCleanBoard(4, 4);
  playable[0][0] = card('AS');
  playable[0][1] = card('AH');
  playable[1][2] = card('AD');

  const beforeId = playable[0][2]?.id;
  const move = findFirstValidMove(playable);
  assert.ok(move !== null, 'expected a valid move');
  assert.equal(areAdjacent(move[0], move[1]), true);
  assert.equal(playable[0][2]?.id, beforeId, 'board must not remain mutated');
});

test('createInitialBoard returns a 7x7 board with no starting matches and at least one valid move', () => {
  const rng = new Rng(42);
  const board = createInitialBoard(rng);
  assert.equal(board.length, GRID_SIZE);
  assert.equal(board[0].length, GRID_SIZE);
  assert.equal(findAllMatches(board).length, 0);
  assert.equal(hasValidMove(board), true);
});

test('applyGravityAndRefill drops cards into null holes and spawns replacements at top', () => {
  const board = parseBoard([
    ['AS', 'KH'],
    [null, 'QD'],
    [null, null],
  ]);
  const aceId = board[0][0]?.id;
  const kingId = board[0][1]?.id;
  const queenId = board[1][1]?.id;

  const result = applyGravityAndRefill(board, { next: () => 0 });

  // Col 0: A♠ moved from (0,0) -> (2,0); rows 0 and 1 spawned
  assert.equal(board[2][0]?.id, aceId);
  assert.ok(board[0][0] !== null && board[1][0] !== null);

  // Col 1: Q♦ moved (1,1) -> (2,1), K♥ moved (0,1) -> (1,1); row 0 spawned
  assert.equal(board[2][1]?.id, queenId);
  assert.equal(board[1][1]?.id, kingId);
  assert.ok(board[0][1] !== null);

  assert.equal(result.moved.length, 3);
  assert.equal(result.spawned.length, 3);
});
