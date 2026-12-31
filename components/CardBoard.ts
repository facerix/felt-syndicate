/**
 * CardBoard Web Component (<card-board>)
 * Renders the 7×7 interactive Match-3 board with click-to-swap, touch/mouse
 * swipe controls, CSS transform swap/gravity/drop animations, match highlights,
 * hint pulses, and floating celebration banners.
 */

import { GRID_SIZE } from '/src/deck.js';
import type { Card } from '/src/deck.js';
import { areAdjacent, isCellLocked } from '/src/matchEngine.js';
import type { Board, CellCoord, GravityResult, ShiftRowResult } from '/src/matchEngine.js';
import { h } from '/src/domUtils.js';

export type BannerTone = 'gold' | 'cyan' | 'crimson';

const CSS = `
:host {
  display: block;
  width: 100%;
  max-width: var(--board-max-width, 460px);
}

* {
  box-sizing: border-box;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.board-wrapper {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  background: linear-gradient(160deg, #0a1b18 0%, #06100e 100%);
  border: 2px solid #1e463e;
  border-radius: 18px;
  padding: 8px;
  box-shadow:
    0 20px 50px rgba(0, 0, 0, 0.65),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
}

.grid-layer {
  position: relative;
  width: 100%;
  height: 100%;
  touch-action: none;
  outline: none;
}

.grid-layer:focus-visible {
  box-shadow: inset 0 0 0 2px rgba(56, 189, 248, 0.45);
  border-radius: 12px;
}

/* Unlockable Card Back Themes */
.board-wrapper[data-card-back='brass_filigree'] .card-inner {
  background: linear-gradient(155deg, #272216 0%, #13110c 100%);
  border-color: #6b5422;
}

.board-wrapper[data-card-back='brass_filigree'] .card-tile:hover .card-inner {
  border-color: #b58d35;
  background: linear-gradient(155deg, #322a1b 0%, #18150e 100%);
}

.board-wrapper[data-card-back='velvet_crimson'] .card-inner {
  background: linear-gradient(155deg, #2c141d 0%, #160a10 100%);
  border-color: #6c283e;
}

.board-wrapper[data-card-back='velvet_crimson'] .card-tile:hover .card-inner {
  border-color: #b24365;
  background: linear-gradient(155deg, #381926 0%, #1d0d14 100%);
}

.board-wrapper[data-card-back='midnight_gold'] .card-inner {
  background: linear-gradient(155deg, #162038 0%, #0b1121 100%);
  border-color: #364e7a;
}

.board-wrapper[data-card-back='midnight_gold'] .card-tile:hover .card-inner {
  border-color: #6082bf;
  background: linear-gradient(155deg, #1d2947 0%, #0f172b 100%);
}

.board-wrapper[data-card-back='obsidian_spade'] .card-inner {
  background: linear-gradient(155deg, #1f2428 0%, #0d1012 100%);
  border-color: #464f57;
}

.board-wrapper[data-card-back='obsidian_spade'] .card-tile:hover .card-inner {
  border-color: #7d8994;
  background: linear-gradient(155deg, #282f34 0%, #121619 100%);
}

.card-tile {
  position: absolute;
  width: calc(100% / ${GRID_SIZE});
  height: calc(100% / ${GRID_SIZE});
  padding: 3px;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
  cursor: pointer;
  z-index: 2;
  touch-action: none;
}

.card-tile.no-transition {
  transition: none !important;
}

.card-tile.swapping {
  z-index: 15;
  transition: transform 0.2s cubic-bezier(0.34, 1.4, 0.64, 1);
}

.card-inner {
  width: 100%;
  height: 100%;
  border-radius: 10px;
  background: linear-gradient(155deg, #172e2b 0%, #0e1e1c 100%);
  border: 1.5px solid #284e48;
  box-shadow:
    0 3px 0 #050c0b,
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  position: relative;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease,
    background 0.15s ease,
    transform 0.15s ease;
}

.card-tile:hover .card-inner {
  border-color: #3d756c;
  background: linear-gradient(155deg, #1c3834 0%, #112421 100%);
}

.card-tile.selected .card-inner {
  border-color: #fbbf24;
  background: linear-gradient(155deg, #2b2a17 0%, #1a1b10 100%);
  box-shadow:
    0 0 0 2px rgba(251, 191, 36, 0.45),
    0 6px 14px rgba(251, 191, 36, 0.3);
  transform: scale(1.07);
}

.card-tile.kb-cursor:not(.selected) .card-inner {
  border-color: #38bdf8;
  box-shadow:
    0 0 0 2px rgba(56, 189, 248, 0.5),
    0 4px 12px rgba(56, 189, 248, 0.25);
}

.card-tile.hint .card-inner {
  animation: hintPulse 1.1s infinite ease-in-out;
}

@keyframes hintPulse {
  0%,
  100% {
    border-color: #284e48;
    transform: scale(1);
  }
  50% {
    border-color: #38bdf8;
    box-shadow: 0 0 12px rgba(56, 189, 248, 0.5);
    transform: scale(1.05);
  }
}

.card-tile.matched .card-inner {
  animation: matchPop 0.34s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  border-color: #fbbf24;
  background: radial-gradient(circle, rgba(251, 191, 36, 0.35) 0%, #152b28 100%);
}

.card-tile.matched-straight .card-inner {
  animation: matchPop 0.34s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  border-color: #38bdf8;
  background: radial-gradient(circle, rgba(56, 189, 248, 0.38) 0%, #102a2e 100%);
}

@keyframes matchPop {
  0% {
    transform: scale(1);
    opacity: 1;
  }
  45% {
    transform: scale(1.18);
    opacity: 1;
    box-shadow: 0 0 20px rgba(251, 191, 36, 0.7);
  }
  100% {
    transform: scale(0.2);
    opacity: 0;
  }
}

.card-rank {
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-weight: 700;
  font-size: clamp(1.02rem, 3.8vw, 1.38rem);
  line-height: 1;
  letter-spacing: -0.02em;
}

.card-suit {
  font-size: clamp(0.88rem, 3.2vw, 1.18rem);
  line-height: 1;
  margin-top: 1px;
  filter: drop-shadow(0 0 6px var(--suit-glow));
}

.suit-spades {
  color: #e2e8f0;
  --suit-glow: rgba(226, 232, 240, 0.25);
}
.suit-hearts {
  color: #fb7185;
  --suit-glow: rgba(251, 113, 133, 0.35);
}
.suit-diamonds {
  color: #fbbf24;
  --suit-glow: rgba(251, 191, 36, 0.35);
}
.suit-clubs {
  color: #34d399;
  --suit-glow: rgba(52, 211, 153, 0.35);
}

/* Boss Obstacle: Locked House Chip (The Pit Boss) */
.locked-tile {
  position: absolute;
  width: calc(100% / ${GRID_SIZE});
  height: calc(100% / ${GRID_SIZE});
  padding: 3px;
  z-index: 3;
  pointer-events: none;
}

.locked-chip {
  width: 100%;
  height: 100%;
  border-radius: 10px;
  background: radial-gradient(circle at 35% 30%, #2b2416 0%, #14120d 72%, #0a0907 100%);
  border: 2px solid rgba(251, 191, 36, 0.65);
  box-shadow:
    inset 0 0 0 3px rgba(7, 19, 17, 0.9),
    inset 0 0 0 4.5px rgba(251, 191, 36, 0.35),
    0 4px 12px rgba(0, 0, 0, 0.65);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
}

.locked-icon {
  font-size: clamp(0.88rem, 3vw, 1.08rem);
  line-height: 1;
  filter: drop-shadow(0 0 6px rgba(251, 191, 36, 0.45));
}

.locked-label {
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: clamp(0.48rem, 1.6vw, 0.58rem);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fcd34d;
  line-height: 1;
}

/* Boss Modifier: Face-Down Mystery Card (The Blind Dealer) */
.card-tile.face-down .card-inner {
  background:
    radial-gradient(circle at 50% 45%, var(--suit-glow, rgba(226, 232, 240, 0.25)) 0%, transparent 68%),
    repeating-linear-gradient(
      45deg,
      rgba(255, 255, 255, 0.03) 0px,
      rgba(255, 255, 255, 0.03) 3px,
      transparent 3px,
      transparent 7px
    ),
    linear-gradient(155deg, #10201f 0%, #081211 100%);
  border-color: currentColor;
  box-shadow:
    0 3px 0 #050c0b,
    inset 0 0 12px var(--suit-glow, rgba(226, 232, 240, 0.25));
}

.card-back-mark {
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-weight: 700;
  font-size: clamp(1.1rem, 4vw, 1.4rem);
  line-height: 1;
  opacity: 0.92;
  filter: drop-shadow(0 0 8px var(--suit-glow));
}

.card-back-pip {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  margin-top: 4px;
  background: currentColor;
  box-shadow: 0 0 8px currentColor;
  opacity: 0.85;
}

.card-tile.flip-reveal .card-inner {
  animation: flipReveal 0.36s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes flipReveal {
  0% {
    transform: scaleX(0.12) scaleY(1.06);
    filter: brightness(1.4);
  }
  65% {
    transform: scaleX(1.08) scaleY(1.04);
  }
  100% {
    transform: scaleX(1) scaleY(1);
    filter: brightness(1);
  }
}

.card-tile.wrapped-shift {
  animation: wrappedFade 0.28s ease-out;
}

@keyframes wrappedFade {
  0% {
    opacity: 0.2;
  }
  100% {
    opacity: 1;
  }
}

.floating-banner {
  position: absolute;
  left: 50%;
  top: 46%;
  transform: translate(-50%, -50%);
  z-index: 50;
  pointer-events: none;
  width: 88%;
  max-width: 330px;
  background: rgba(6, 16, 14, 0.95);
  border: 2px solid rgba(251, 191, 36, 0.8);
  border-radius: 16px;
  padding: 10px 16px;
  text-align: center;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.7);
  animation: bannerFloat 1.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

.floating-banner.tone-cyan {
  border-color: rgba(56, 189, 248, 0.8);
}

.floating-banner.tone-crimson {
  border-color: rgba(251, 113, 133, 0.85);
}

.banner-title {
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-weight: 700;
  font-size: clamp(1rem, 4vw, 1.25rem);
  letter-spacing: 0.04em;
  color: #fcd34d;
}

.floating-banner.tone-cyan .banner-title {
  color: #7dd3fc;
}

.floating-banner.tone-crimson .banner-title {
  color: #fb7185;
}

.banner-subtitle {
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  font-size: clamp(0.75rem, 3vw, 0.88rem);
  color: #ffffff;
  margin-top: 2px;
}

@keyframes bannerFloat {
  0% {
    opacity: 0;
    transform: translate(-50%, -35%) scale(0.75);
  }
  18% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1.06);
  }
  75% {
    opacity: 1;
    transform: translate(-50%, -58%) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -75%) scale(0.95);
  }
}
`;

interface PointerDragState {
  r: number;
  c: number;
  x: number;
  y: number;
  pointerId: number;
  moved: boolean;
}

const SWIPE_THRESHOLD_PX = 22;

export class CardBoard extends HTMLElement {
  #root: ShadowRoot;
  #wrapper: HTMLDivElement;
  #gridLayer: HTMLDivElement;
  #selectedCell: CellCoord | null = null;
  #cursorCell: CellCoord | null = null;
  #keyboardActive = false;
  #lockedCells: readonly CellCoord[] = [];
  #isBusy = false;
  #drag: PointerDragState | null = null;

  constructor() {
    super();
    this.#root = this.attachShadow({ mode: 'open' });

    this.#gridLayer = h('div', {
      className: 'grid-layer',
      role: 'grid',
      tabIndex: 0,
      ariaLabel:
        '7 by 7 card board. Use Arrow keys or WASD to move cursor, Enter or Space to select and swap.',
    });
    this.#wrapper = h('div', { className: 'board-wrapper' }, [this.#gridLayer]);

    this.#bindGridPointerEvents();
    this.#bindKeyboardEvents();
    this.#root.append(h('style', { textContent: CSS }), this.#wrapper);
  }

  setCardBack(cardBackId: string): void {
    this.#wrapper.dataset.cardBack = cardBackId;
  }

  focusBoard(): void {
    this.#keyboardActive = true;
    if (!this.#cursorCell || isCellLocked(this.#cursorCell, this.#lockedCells)) {
      this.#cursorCell = { r: 0, c: 0 };
    }
    this.#gridLayer.focus({ preventScroll: true });
    this.#updateCursorVisuals();
  }

  setBusy(busy: boolean): void {
    this.#isBusy = busy;
    if (busy) {
      this.#drag = null;
    }
  }

  clearSelection(): void {
    this.#selectedCell = null;
    this.#updateSelectionVisuals();
  }

  renderBoard(board: Board, instant = false, lockedCells: readonly CellCoord[] = []): void {
    this.#gridLayer.replaceChildren();
    this.#selectedCell = null;
    this.#drag = null;
    this.#lockedCells = lockedCells;

    for (const locked of lockedCells) {
      this.#gridLayer.appendChild(this.#createLockedElement(locked.r, locked.c));
    }

    for (let r = 0; r < board.length; r++) {
      for (let c = 0; c < board[r].length; c++) {
        const card = board[r][c];
        if (!card) continue;
        const tileEl = this.#createTileElement(card, r, c);
        if (instant) {
          tileEl.classList.add('no-transition');
          // Remove no-transition on next frame so future swaps animate smoothly
          requestAnimationFrame(() => tileEl.classList.remove('no-transition'));
        }
        this.#gridLayer.appendChild(tileEl);
      }
    }
    if (this.#keyboardActive) {
      this.#updateCursorVisuals();
    }
  }

  getTileRect(cell: CellCoord): DOMRect | null {
    const el = this.#getTileEl(cell.r, cell.c);
    return el ? el.getBoundingClientRect() : null;
  }

  animateSwap(a: CellCoord, b: CellCoord): void {
    const elA = this.#getTileEl(a.r, a.c);
    const elB = this.#getTileEl(b.r, b.c);
    if (!elA || !elB) return;

    elA.classList.add('swapping');
    elB.classList.add('swapping');
    elA.style.transform = `translate(${b.c * 100}%, ${b.r * 100}%)`;
    elB.style.transform = `translate(${a.c * 100}%, ${a.r * 100}%)`;
    elA.dataset.r = String(b.r);
    elA.dataset.c = String(b.c);
    elB.dataset.r = String(a.r);
    elB.dataset.c = String(a.c);
  }

  finishSwapAnimation(a: CellCoord, b: CellCoord): void {
    this.#getTileEl(a.r, a.c)?.classList.remove('swapping');
    this.#getTileEl(b.r, b.c)?.classList.remove('swapping');
  }

  animateSwapBack(a: CellCoord, b: CellCoord): void {
    // At this moment elA sits at b and elB sits at a
    const elAtB = this.#getTileEl(b.r, b.c);
    const elAtA = this.#getTileEl(a.r, a.c);
    if (!elAtB || !elAtA) return;

    elAtB.style.transform = `translate(${a.c * 100}%, ${a.r * 100}%)`;
    elAtA.style.transform = `translate(${b.c * 100}%, ${b.r * 100}%)`;
    elAtB.dataset.r = String(a.r);
    elAtB.dataset.c = String(a.c);
    elAtA.dataset.r = String(b.r);
    elAtA.dataset.c = String(b.c);
  }

  markMatched(cells: readonly CellCoord[], isStraight: boolean): void {
    const cls = isStraight ? 'matched-straight' : 'matched';
    for (const cell of cells) {
      const el = this.#getTileEl(cell.r, cell.c);
      if (el) el.classList.add(cls);
    }
  }

  clearCells(cells: readonly CellCoord[]): void {
    for (const cell of cells) {
      const el = this.#getTileEl(cell.r, cell.c);
      if (el) el.remove();
    }
  }

  animateGravityAndRefill(result: GravityResult): void {
    // Update existing tiles that fell downward (process bottom-up by looking up by card id)
    for (const item of result.moved) {
      const el = this.#gridLayer.querySelector<HTMLDivElement>(
        `.card-tile[data-id="${item.card.id}"]`
      );
      if (el) {
        el.dataset.r = String(item.to.r);
        el.dataset.c = String(item.to.c);
        el.style.transform = `translate(${item.to.c * 100}%, ${item.to.r * 100}%)`;
      }
    }

    // Spawn new tiles above column and drop them into place
    for (const item of result.spawned) {
      const el = this.#createTileElement(item.card, item.to.r, item.to.c);
      el.classList.add('no-transition');
      el.style.transform = `translate(${item.to.c * 100}%, ${-item.spawnOffset * 100}%)`;
      this.#gridLayer.appendChild(el);

      // Force layout reflow so drop transition fires cleanly
      el.getBoundingClientRect();
      el.classList.remove('no-transition');
      el.style.transform = `translate(${item.to.c * 100}%, ${item.to.r * 100}%)`;
    }
  }

  animateRowShift(result: ShiftRowResult): void {
    const wrappedId = result.wrapped?.card.id;
    for (const item of result.moved) {
      const el = this.#gridLayer.querySelector<HTMLDivElement>(
        `.card-tile[data-id="${item.card.id}"]`
      );
      if (!el) continue;

      el.dataset.r = String(item.to.r);
      el.dataset.c = String(item.to.c);

      if (item.card.id === wrappedId) {
        // Snap wrapped tile to right edge with a fade so it doesn't cross over sliding tiles
        el.classList.add('no-transition', 'wrapped-shift');
        el.style.transform = `translate(${item.to.c * 100}%, ${item.to.r * 100}%)`;
        el.getBoundingClientRect();
        el.classList.remove('no-transition');
        setTimeout(() => el.classList.remove('wrapped-shift'), 300);
      } else {
        el.style.transform = `translate(${item.to.c * 100}%, ${item.to.r * 100}%)`;
      }
    }
  }

  revealFaceDownCells(cells: readonly CellCoord[], board: Board): void {
    for (const cell of cells) {
      const card = board[cell.r]?.[cell.c];
      const el = this.#getTileEl(cell.r, cell.c);
      if (!card || !el) continue;

      el.classList.remove('face-down');
      el.classList.add('flip-reveal');
      el.setAttribute('aria-label', `${card.rank.label} of ${card.suit.id}`);
      const inner = el.querySelector<HTMLDivElement>('.card-inner');
      if (inner) {
        inner.replaceChildren(
          h('span', { className: 'card-rank', textContent: card.rank.label }),
          h('span', { className: 'card-suit', textContent: card.suit.symbol })
        );
      }
      setTimeout(() => el.classList.remove('flip-reveal'), 380);
    }
  }

  showHint(pair: readonly [CellCoord, CellCoord]): void {
    this.#clearHints();
    for (const cell of pair) {
      const el = this.#getTileEl(cell.r, cell.c);
      if (el) el.classList.add('hint');
    }
  }

  showBanner(title: string, subtitle: string, tone: BannerTone = 'gold'): void {
    const banner = h('div', { className: `floating-banner tone-${tone}` }, [
      h('div', { className: 'banner-title', textContent: title }),
      h('div', { className: 'banner-subtitle', textContent: subtitle }),
    ]);
    this.#wrapper.appendChild(banner);
    setTimeout(() => banner.remove(), 1380);
  }

  #createLockedElement(r: number, c: number): HTMLDivElement {
    const el = h(
      'div',
      {
        className: 'locked-tile',
        role: 'gridcell',
        ariaLabel: 'Locked House Chip obstacle',
        dataset: { r, c },
      },
      [
        h('div', { className: 'locked-chip' }, [
          h('span', { className: 'locked-icon', textContent: '🔒', ariaHidden: 'true' }),
          h('span', { className: 'locked-label', textContent: 'HOUSE' }),
        ]),
      ]
    );
    el.style.transform = `translate(${c * 100}%, ${r * 100}%)`;
    return el;
  }

  #createTileElement(card: Card, r: number, c: number): HTMLDivElement {
    const isFaceDown = card.faceDown === true;
    const innerChildren = isFaceDown
      ? [
          h('span', { className: 'card-back-mark', textContent: '?' }),
          h('span', { className: 'card-back-pip', ariaHidden: 'true' }),
        ]
      : [
          h('span', { className: 'card-rank', textContent: card.rank.label }),
          h('span', { className: 'card-suit', textContent: card.suit.symbol }),
        ];

    const el = h(
      'div',
      {
        className: isFaceDown ? 'card-tile face-down' : 'card-tile',
        role: 'gridcell',
        ariaLabel: isFaceDown
          ? `Face-down ${card.suit.id} card`
          : `${card.rank.label} of ${card.suit.id}`,
        dataset: { id: card.id, r, c },
      },
      [h('div', { className: `card-inner ${card.suit.css}` }, innerChildren)]
    );
    el.style.transform = `translate(${c * 100}%, ${r * 100}%)`;
    return el;
  }

  #getTileEl(r: number, c: number): HTMLDivElement | null {
    return this.#gridLayer.querySelector<HTMLDivElement>(
      `.card-tile[data-r="${r}"][data-c="${c}"]`
    );
  }

  #clearHints(): void {
    this.#gridLayer.querySelectorAll('.card-tile.hint').forEach(el => el.classList.remove('hint'));
  }

  #updateSelectionVisuals(): void {
    this.#gridLayer
      .querySelectorAll('.card-tile.selected')
      .forEach(el => el.classList.remove('selected'));
    this.#clearHints();

    if (this.#selectedCell) {
      const el = this.#getTileEl(this.#selectedCell.r, this.#selectedCell.c);
      if (el) el.classList.add('selected');
    }
    this.#updateCursorVisuals();
  }

  #updateCursorVisuals(): void {
    this.#gridLayer
      .querySelectorAll('.card-tile.kb-cursor')
      .forEach(el => el.classList.remove('kb-cursor'));

    if (this.#keyboardActive && this.#cursorCell) {
      const el = this.#getTileEl(this.#cursorCell.r, this.#cursorCell.c);
      if (el) el.classList.add('kb-cursor');
    }
  }

  #bindKeyboardEvents(): void {
    this.#gridLayer.addEventListener('focus', () => {
      if (!this.#cursorCell) {
        this.#cursorCell = { r: 0, c: 0 };
      }
      if (this.#gridLayer.matches(':focus-visible')) {
        this.#keyboardActive = true;
      }
      this.#updateCursorVisuals();
    });

    this.#gridLayer.addEventListener('blur', () => {
      this.#keyboardActive = false;
      this.#updateCursorVisuals();
    });

    this.#gridLayer.addEventListener('keydown', (e: KeyboardEvent) => {
      if (this.#isBusy) return;

      let dr = 0;
      let dc = 0;
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          dr = -1;
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          dr = 1;
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          dc = -1;
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          dc = 1;
          break;
        case 'Enter':
        case ' ': {
          e.preventDefault();
          this.#keyboardActive = true;
          if (!this.#cursorCell) {
            this.#cursorCell = { r: 0, c: 0 };
          }
          if (!isCellLocked(this.#cursorCell, this.#lockedCells)) {
            this.#handleCellClick(this.#cursorCell);
          }
          return;
        }
        case 'Escape': {
          if (this.#selectedCell) {
            e.preventDefault();
            this.clearSelection();
          }
          return;
        }
        default:
          return;
      }

      e.preventDefault();
      this.#keyboardActive = true;

      if (!this.#cursorCell) {
        this.#cursorCell = { r: 0, c: 0 };
        this.#updateCursorVisuals();
        return;
      }

      // If a tile is selected, pressing a direction key swaps it immediately in that direction
      if (this.#selectedCell) {
        const target: CellCoord = {
          r: this.#selectedCell.r + dr,
          c: this.#selectedCell.c + dc,
        };
        if (
          target.r >= 0 &&
          target.r < GRID_SIZE &&
          target.c >= 0 &&
          target.c < GRID_SIZE &&
          !isCellLocked(target, this.#lockedCells)
        ) {
          const from = this.#selectedCell;
          this.#cursorCell = target;
          this.clearSelection();
          this.#emitSwap(from, target);
        }
        return;
      }

      // Otherwise move the keyboard cursor, stepping cleanly past locked obstacles
      let nextR = this.#cursorCell.r + dr;
      let nextC = this.#cursorCell.c + dc;
      while (
        nextR >= 0 &&
        nextR < GRID_SIZE &&
        nextC >= 0 &&
        nextC < GRID_SIZE &&
        isCellLocked({ r: nextR, c: nextC }, this.#lockedCells)
      ) {
        nextR += dr;
        nextC += dc;
      }

      if (nextR >= 0 && nextR < GRID_SIZE && nextC >= 0 && nextC < GRID_SIZE) {
        this.#cursorCell = { r: nextR, c: nextC };
        this.#updateCursorVisuals();
      }
    });
  }

  #bindGridPointerEvents(): void {
    this.#gridLayer.addEventListener('pointerdown', (e: PointerEvent) => {
      this.#keyboardActive = false;
      this.#updateCursorVisuals();
      if (this.#isBusy) return;
      const target = (e.target as HTMLElement | null)?.closest<HTMLDivElement>('.card-tile');
      if (!target) return;

      const r = Number.parseInt(target.dataset.r ?? '', 10);
      const c = Number.parseInt(target.dataset.c ?? '', 10);
      if (Number.isNaN(r) || Number.isNaN(c)) return;

      this.#drag = { r, c, x: e.clientX, y: e.clientY, pointerId: e.pointerId, moved: false };
      try {
        this.#gridLayer.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    });

    this.#gridLayer.addEventListener('pointermove', (e: PointerEvent) => {
      if (!this.#drag || this.#drag.moved || this.#isBusy) return;
      if (e.pointerId !== this.#drag.pointerId) return;

      const dx = e.clientX - this.#drag.x;
      const dy = e.clientY - this.#drag.y;
      if (Math.abs(dx) > SWIPE_THRESHOLD_PX || Math.abs(dy) > SWIPE_THRESHOLD_PX) {
        this.#drag.moved = true;
        let targetR = this.#drag.r;
        let targetC = this.#drag.c;

        if (Math.abs(dx) > Math.abs(dy)) {
          targetC += dx > 0 ? 1 : -1;
        } else {
          targetR += dy > 0 ? 1 : -1;
        }

        const from: CellCoord = { r: this.#drag.r, c: this.#drag.c };
        this.#drag = null;

        if (
          targetR >= 0 &&
          targetR < GRID_SIZE &&
          targetC >= 0 &&
          targetC < GRID_SIZE &&
          !isCellLocked({ r: targetR, c: targetC }, this.#lockedCells)
        ) {
          this.clearSelection();
          this.#emitSwap(from, { r: targetR, c: targetC });
        }
      }
    });

    const handlePointerEnd = (e: PointerEvent): void => {
      if (!this.#drag || e.pointerId !== this.#drag.pointerId) return;
      const { r, c, moved } = this.#drag;
      this.#drag = null;

      if (moved || this.#isBusy) return;
      this.#handleCellClick({ r, c });
    };

    this.#gridLayer.addEventListener('pointerup', handlePointerEnd);
    this.#gridLayer.addEventListener('pointercancel', () => {
      this.#drag = null;
    });
  }

  #handleCellClick(cell: CellCoord): void {
    if (!this.#selectedCell) {
      this.#selectedCell = cell;
      this.#updateSelectionVisuals();
      this.dispatchEvent(
        new CustomEvent<{ cell: CellCoord }>('tile-select', {
          bubbles: true,
          composed: true,
          detail: { cell },
        })
      );
      return;
    }

    const prev = this.#selectedCell;
    if (prev.r === cell.r && prev.c === cell.c) {
      this.clearSelection();
      return;
    }

    if (areAdjacent(prev, cell)) {
      this.clearSelection();
      this.#emitSwap(prev, cell);
    } else {
      this.#selectedCell = cell;
      this.#updateSelectionVisuals();
      this.dispatchEvent(
        new CustomEvent<{ cell: CellCoord }>('tile-select', {
          bubbles: true,
          composed: true,
          detail: { cell },
        })
      );
    }
  }

  #emitSwap(from: CellCoord, to: CellCoord): void {
    this.dispatchEvent(
      new CustomEvent<{ from: CellCoord; to: CellCoord }>('swap-attempt', {
        bubbles: true,
        composed: true,
        detail: { from, to },
      })
    );
  }
}

customElements.define('card-board', CardBoard);

declare global {
  interface HTMLElementTagNameMap {
    'card-board': CardBoard;
  }
}
