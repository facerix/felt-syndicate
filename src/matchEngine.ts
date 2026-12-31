/**
 * Felt Syndicate — Pure Match-3 Board & Match Detection Engine.
 *
 * Dual Match-3+ Detection Rules:
 *   1. Same Rank: 3+ contiguous horizontal or vertical cards of the same rank
 *      (e.g. Q♠ Q♥ Q♦) clear and send 1 representative card to the Hand Tray.
 *   2. Stacked Run (Unordered Suited Straight): 3+ contiguous horizontal or
 *      vertical cards of the same suit with distinct ranks forming a consecutive
 *      sequence in ANY order (maxRank - minRank === length - 1), scanned
 *      longest-first without within-line overlap. Sends all suited straight
 *      cards (sorted ascending by rank) to the Hand Tray.
 */

import { GRID_SIZE, createRandomCard } from '/src/deck.js';
import type { Card } from '/src/deck.js';
import { Rng, generateRunSeed } from '/src/rng.js';
import type { RandomSource } from '/src/rng.js';

const fallbackRng = new Rng(generateRunSeed());

export type Board = (Card | null)[][];

export interface CellCoord {
  readonly r: number;
  readonly c: number;
}

export type MatchType = 'RANK' | 'SUITED_RUN';

export interface MatchGroup {
  readonly type: MatchType;
  /** All cleared cells in this match (including merged L/T overlaps). */
  readonly cells: CellCoord[];
  /** Cells belonging to SUITED_RUN segments within this group. */
  readonly straightCells: CellCoord[];
}

export interface CardAtCell {
  readonly cell: CellCoord;
  readonly card: Card;
}

export interface MovedTile {
  readonly card: Card;
  readonly from: CellCoord;
  readonly to: CellCoord;
}

export interface SpawnedTile {
  readonly card: Card;
  readonly to: CellCoord;
  /** 1-based offset above row 0 for drop-in animation. */
  readonly spawnOffset: number;
}

export interface GravityResult {
  readonly moved: MovedTile[];
  readonly spawned: SpawnedTile[];
}

export interface BoardOptions {
  readonly lockedCells?: readonly CellCoord[];
  readonly faceDownBottomRows?: number;
}

export interface ShiftRowResult {
  readonly row: number;
  readonly moved: MovedTile[];
  readonly wrapped: MovedTile | null;
}

interface LineItem {
  readonly r: number;
  readonly c: number;
  readonly card: Card | null;
}

interface RawMatchGroup {
  readonly type: MatchType;
  readonly cells: CellCoord[];
}

function cellKey(cell: CellCoord): string {
  return `${cell.r},${cell.c}`;
}

function buildLockedSet(lockedCells: readonly CellCoord[] = []): Set<string> {
  const set = new Set<string>();
  for (const cell of lockedCells) {
    set.add(cellKey(cell));
  }
  return set;
}

export function isCellLocked(cell: CellCoord, lockedCells: readonly CellCoord[] = []): boolean {
  return lockedCells.some(locked => locked.r === cell.r && locked.c === cell.c);
}

/**
 * Finds all valid 3+ horizontal and vertical matches on the board and merges
 * overlapping groups (L-shapes, T-shapes, crosses).
 */
export function findAllMatches(board: Board): MatchGroup[] {
  const height = board.length;
  if (height === 0) return [];
  const width = board[0].length;

  const rawGroups: RawMatchGroup[] = [];
  const lines: LineItem[][] = [];

  for (let r = 0; r < height; r++) {
    lines.push(Array.from({ length: width }, (_, c) => ({ r, c, card: board[r][c] })));
  }
  for (let c = 0; c < width; c++) {
    lines.push(Array.from({ length: height }, (_, r) => ({ r, c, card: board[r][c] })));
  }

  for (const line of lines) {
    // 1. Same-Rank contiguous runs of length >= 3
    let i = 0;
    while (i < line.length) {
      const startCard = line[i].card;
      if (!startCard) {
        i++;
        continue;
      }

      let j = i + 1;
      while (j < line.length) {
        const nextCard = line[j].card;
        if (!nextCard || nextCard.rank.value !== startCard.rank.value) break;
        j++;
      }

      if (j - i >= 3) {
        rawGroups.push({
          type: 'RANK',
          cells: line.slice(i, j).map(item => ({ r: item.r, c: item.c })),
        });
      }
      i = j;
    }

    // 2. Same-Suit contiguous runs for Unordered Straights (longest-first, non-overlapping within line)
    let s = 0;
    while (s < line.length) {
      const startCard = line[s].card;
      if (!startCard) {
        s++;
        continue;
      }

      let e = s + 1;
      while (e < line.length) {
        const nextCard = line[e].card;
        if (!nextCard || nextCard.suit.id !== startCard.suit.id) break;
        e++;
      }

      const runLen = e - s;
      if (runLen >= 3) {
        const usedInRun = Array.from({ length: runLen }, () => false);

        for (let len = runLen; len >= 3; len--) {
          for (let start = 0; start <= runLen - len; start++) {
            let overlaps = false;
            for (let k = start; k < start + len; k++) {
              if (usedInRun[k]) {
                overlaps = true;
                break;
              }
            }
            if (overlaps) continue;

            const rankSet = new Set<number>();
            let minRank = Infinity;
            let maxRank = -Infinity;
            let hasDuplicate = false;

            for (let k = start; k < start + len; k++) {
              const card = line[s + k].card;
              if (!card) {
                hasDuplicate = true;
                break;
              }
              const val = card.rank.value;
              if (rankSet.has(val)) {
                hasDuplicate = true;
                break;
              }
              rankSet.add(val);
              if (val < minRank) minRank = val;
              if (val > maxRank) maxRank = val;
            }

            if (!hasDuplicate && maxRank - minRank === len - 1) {
              const matchedCells: CellCoord[] = [];
              for (let k = start; k < start + len; k++) {
                usedInRun[k] = true;
                matchedCells.push({ r: line[s + k].r, c: line[s + k].c });
              }
              rawGroups.push({
                type: 'SUITED_RUN',
                cells: matchedCells,
              });
            }
          }
        }
      }

      s = e;
    }
  }

  // Merge overlapping match groups (L-shapes, T-shapes, crosses)
  const merged: MatchGroup[] = [];
  const visited = Array.from({ length: rawGroups.length }, () => false);

  for (let i = 0; i < rawGroups.length; i++) {
    if (visited[i]) continue;
    visited[i] = true;

    const cellMap = new Map<string, CellCoord>();
    const straightCellMap = new Map<string, CellCoord>();
    let hasSuitedRun = false;

    const addGroup = (grp: RawMatchGroup): void => {
      if (grp.type === 'SUITED_RUN') {
        hasSuitedRun = true;
        for (const cell of grp.cells) {
          straightCellMap.set(cellKey(cell), cell);
        }
      }
      for (const cell of grp.cells) {
        cellMap.set(cellKey(cell), cell);
      }
    };

    addGroup(rawGroups[i]);

    let changed = true;
    while (changed) {
      changed = false;
      for (let j = 0; j < rawGroups.length; j++) {
        if (visited[j]) continue;
        const overlaps = rawGroups[j].cells.some(c => cellMap.has(cellKey(c)));
        if (overlaps) {
          visited[j] = true;
          addGroup(rawGroups[j]);
          changed = true;
        }
      }
    }

    merged.push({
      type: hasSuitedRun ? 'SUITED_RUN' : 'RANK',
      cells: Array.from(cellMap.values()),
      straightCells: Array.from(straightCellMap.values()),
    });
  }

  return merged;
}

/**
 * Returns true if two cells are orthogonally adjacent on the grid.
 */
export function areAdjacent(a: CellCoord, b: CellCoord): boolean {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}

/**
 * Checks if there is at least one valid adjacent swap on the board.
 * Does not leave the board mutated.
 */
export function findFirstValidMove(board: Board): [CellCoord, CellCoord] | null {
  const height = board.length;
  if (height === 0) return null;
  const width = board[0].length;
  const dirs: readonly [number, number][] = [
    [0, 1],
    [1, 0],
  ];

  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      if (!board[r][c]) continue;
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < height && nc < width && board[nr][nc]) {
          const temp = board[r][c];
          board[r][c] = board[nr][nc];
          board[nr][nc] = temp;

          const matches = findAllMatches(board);

          board[nr][nc] = board[r][c];
          board[r][c] = temp;

          if (matches.length > 0) {
            return [
              { r, c },
              { r: nr, c: nc },
            ];
          }
        }
      }
    }
  }

  return null;
}

export function hasValidMove(board: Board): boolean {
  return findFirstValidMove(board) !== null;
}

/**
 * Generates a fresh 7×7 board with zero initial matches and at least one valid move.
 * Supports Boss modifiers such as locked cells (left `null`) and face-down bottom rows.
 */
export function createInitialBoard(
  rng: RandomSource = fallbackRng,
  size: number = GRID_SIZE,
  options: BoardOptions = {}
): Board {
  const lockedSet = buildLockedSet(options.lockedCells);
  const faceDownRows = Math.max(0, Math.min(size, options.faceDownBottomRows ?? 0));

  const applyFaceDown = (board: Board): Board => {
    if (faceDownRows <= 0) return board;
    const startRow = size - faceDownRows;
    for (let r = startRow; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const card = board[r][c];
        if (card) {
          board[r][c] = { ...card, faceDown: true };
        }
      }
    }
    return board;
  };

  for (let attempt = 0; attempt < 40; attempt++) {
    const board: Board = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) =>
        lockedSet.has(`${r},${c}`) ? null : createRandomCard(rng)
      )
    );

    for (let fix = 0; fix < 30; fix++) {
      const matches = findAllMatches(board);
      if (matches.length === 0) break;
      for (const grp of matches) {
        const pick = grp.cells[Math.floor(rng.next() * grp.cells.length)];
        if (!lockedSet.has(cellKey(pick))) {
          board[pick.r][pick.c] = createRandomCard(rng);
        }
      }
    }

    if (findAllMatches(board).length === 0 && hasValidMove(board)) {
      return applyFaceDown(board);
    }
  }

  return applyFaceDown(
    Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) =>
        lockedSet.has(`${r},${c}`) ? null : createRandomCard(rng)
      )
    )
  );
}

/**
 * Picks the single representative card from a Same-Rank match group to send to
 * the 5-card Hand Tray. Prioritizes a tile directly swapped by the player,
 * falling back to the highest suit priority (♠ > ♥ > ♦ > ♣).
 */
export function pickRepresentativeCard(
  board: Board,
  group: MatchGroup,
  priorityCells: readonly CellCoord[] = []
): CardAtCell {
  const cardsInGroup: CardAtCell[] = [];
  for (const cell of group.cells) {
    const card = board[cell.r]?.[cell.c];
    if (card) {
      cardsInGroup.push({ cell, card });
    }
  }

  if (cardsInGroup.length === 0) {
    throw new Error('Cannot pick representative card from an empty match group');
  }

  if (group.type === 'SUITED_RUN') {
    cardsInGroup.sort((a, b) => b.card.rank.value - a.card.rank.value);
    return cardsInGroup[0];
  }

  for (const pCell of priorityCells) {
    const found = cardsInGroup.find(item => item.cell.r === pCell.r && item.cell.c === pCell.c);
    if (found) return found;
  }

  cardsInGroup.sort((a, b) => b.card.suit.priority - a.card.suit.priority);
  return cardsInGroup[0];
}

/**
 * Determines which cards from a match group fly into the 5-card Hand Tray:
 * - Stacked Run (SUITED_RUN): all suited straight cards, sorted ascending by rank
 * - Same-Rank (RANK): 1 representative card
 */
export function getCardsToFeed(
  board: Board,
  group: MatchGroup,
  priorityCells: readonly CellCoord[] = []
): CardAtCell[] {
  if (group.type === 'SUITED_RUN') {
    const sourceCells = group.straightCells.length > 0 ? group.straightCells : group.cells;
    const items: CardAtCell[] = [];
    for (const cell of sourceCells) {
      const card = board[cell.r]?.[cell.c];
      if (card) {
        items.push({ cell, card });
      }
    }
    return items.sort(
      (a, b) => a.card.rank.value - b.card.rank.value || b.card.suit.priority - a.card.suit.priority
    );
  }

  return [pickRepresentativeCard(board, group, priorityCells)];
}

/**
 * Collapses existing cards downwards into null holes (flowing around any locked
 * cells without ever filling them) and spawns new cards at the top of each column.
 * Mutates `board` in place and returns movement & spawn metadata for animation.
 */
export function applyGravityAndRefill(
  board: Board,
  rng: RandomSource = fallbackRng,
  lockedCells: readonly CellCoord[] = []
): GravityResult {
  const height = board.length;
  if (height === 0) return { moved: [], spawned: [] };
  const width = board[0].length;
  const lockedSet = buildLockedSet(lockedCells);

  const moved: MovedTile[] = [];
  const spawned: SpawnedTile[] = [];

  for (let c = 0; c < width; c++) {
    const playableRows: number[] = [];
    for (let r = 0; r < height; r++) {
      if (!lockedSet.has(`${r},${c}`)) {
        playableRows.push(r);
      }
    }

    let writeIdx = playableRows.length - 1;

    for (let readIdx = playableRows.length - 1; readIdx >= 0; readIdx--) {
      const r = playableRows[readIdx];
      const card = board[r][c];
      if (card !== null) {
        const targetRow = playableRows[writeIdx];
        if (targetRow !== r) {
          board[targetRow][c] = card;
          board[r][c] = null;
          moved.push({
            card,
            from: { r, c },
            to: { r: targetRow, c },
          });
        }
        writeIdx--;
      }
    }

    let spawnOffset = 1;
    for (let idx = writeIdx; idx >= 0; idx--) {
      const r = playableRows[idx];
      const newCard = createRandomCard(rng);
      board[r][c] = newCard;
      spawned.push({
        card: newCard,
        to: { r, c },
        spawnOffset,
      });
      spawnOffset++;
    }
  }

  return { moved, spawned };
}

/**
 * Shifts all non-locked cards in `rowIndex` left by 1 column with wrap-around
 * (The Croupier boss mechanic). Mutates `board` in place and returns movement
 * metadata for animation.
 */
export function shiftRowLeft(
  board: Board,
  rowIndex: number,
  lockedCells: readonly CellCoord[] = []
): ShiftRowResult {
  if (rowIndex < 0 || rowIndex >= board.length) {
    return { row: rowIndex, moved: [], wrapped: null };
  }
  const row = board[rowIndex];
  const lockedSet = buildLockedSet(lockedCells);

  const playableCols: number[] = [];
  for (let c = 0; c < row.length; c++) {
    if (!lockedSet.has(`${rowIndex},${c}`)) {
      playableCols.push(c);
    }
  }

  const count = playableCols.length;
  if (count < 2) {
    return { row: rowIndex, moved: [], wrapped: null };
  }

  const snapshot = playableCols.map(c => row[c]);
  const moved: MovedTile[] = [];
  let wrapped: MovedTile | null = null;

  for (let i = 0; i < count; i++) {
    const fromCol = playableCols[i];
    const toCol = playableCols[(i - 1 + count) % count];
    const card = snapshot[i];
    row[toCol] = card;
    if (card !== null) {
      const tileMove: MovedTile = {
        card,
        from: { r: rowIndex, c: fromCol },
        to: { r: rowIndex, c: toCol },
      };
      moved.push(tileMove);
      if (i === 0) {
        wrapped = tileMove;
      }
    }
  }

  return { row: rowIndex, moved, wrapped };
}

/**
 * Flips face-down cards that are orthogonally adjacent to any cleared cell
 * (The Blind Dealer boss mechanic). Mutates `board` in place and returns the
 * coordinates of all cards flipped face-up.
 */
export function flipAdjacentFaceDownCards(
  board: Board,
  clearedCells: readonly CellCoord[]
): CellCoord[] {
  const height = board.length;
  if (height === 0) return [];
  const width = board[0].length;

  const clearedSet = new Set<string>(clearedCells.map(cellKey));
  const flippedSet = new Set<string>();
  const flipped: CellCoord[] = [];
  const dirs: readonly [number, number][] = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (const cell of clearedCells) {
    for (const [dr, dc] of dirs) {
      const nr = cell.r + dr;
      const nc = cell.c + dc;
      if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
      const key = `${nr},${nc}`;
      if (clearedSet.has(key) || flippedSet.has(key)) continue;

      const card = board[nr][nc];
      if (card?.faceDown) {
        const revealed: Card = {
          id: card.id,
          rank: card.rank,
          suit: card.suit,
        };
        board[nr][nc] = revealed;
        flippedSet.add(key);
        flipped.push({ r: nr, c: nc });
      }
    }
  }

  return flipped;
}

/**
 * Counts how many face-down cards currently remain on the board.
 */
export function countFaceDownCards(board: Board): number {
  let count = 0;
  for (const row of board) {
    for (const card of row) {
      if (card?.faceDown) count++;
    }
  }
  return count;
}
