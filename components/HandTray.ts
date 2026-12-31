/**
 * HandTray Web Component (<hand-tray>)
 * Displays the 5-card Poker Hand Tray, live hand/draw preview badge,
 * banked Heat indicator, and Sleight (mulligan) controls.
 */

import { HAND_SIZE } from '/src/deck.js';
import type { Card } from '/src/deck.js';
import type { HandEvaluation } from '/src/pokerEvaluator.js';
import { h } from '/src/domUtils.js';

const CSS = `
:host {
  display: block;
  width: 100%;
}

* {
  box-sizing: border-box;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.tray-panel {
  background: rgba(11, 29, 26, 0.95);
  border: 1px solid #1c443c;
  border-radius: 16px;
  padding: 10px;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.35);
}

.tray-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.tray-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}

.tray-label {
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  font-weight: 700;
  color: rgba(110, 231, 183, 0.9);
}

.preview-badge {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.6875rem;
  font-weight: 600;
  border: 1px solid rgba(51, 65, 85, 0.85);
  background: rgba(15, 23, 42, 0.9);
  color: #94a3b8;
  white-space: nowrap;
}

.preview-badge.active {
  background: rgba(16, 185, 129, 0.18);
  border-color: rgba(52, 211, 153, 0.5);
  color: #a7f3d0;
}

.preview-badge.strong {
  font-weight: 700;
  background: rgba(245, 158, 11, 0.2);
  border-color: rgba(251, 191, 36, 0.65);
  color: #fcd34d;
}

.heat-badge {
  padding: 2px 7px;
  border-radius: 999px;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  background: rgba(245, 158, 11, 0.2);
  border: 1px solid rgba(251, 191, 36, 0.55);
  color: #fbbf24;
  white-space: nowrap;
}

.heat-badge[hidden] {
  display: none;
}

.btn-sleight-all {
  padding: 4px 10px;
  border-radius: 8px;
  font-family: var(--font-ui, 'Inter', sans-serif);
  font-size: 0.7rem;
  font-weight: 600;
  background: rgba(244, 63, 94, 0.14);
  border: 1px solid rgba(244, 63, 94, 0.45);
  color: #fda4af;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, opacity 0.15s ease;
}

.btn-sleight-all:hover:not(:disabled) {
  background: rgba(244, 63, 94, 0.28);
}

.btn-sleight-all:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.slots-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
}

.tray-slot {
  aspect-ratio: 3 / 4;
  border-radius: 11px;
  border: 1.5px dashed #244a43;
  background: rgba(8, 22, 19, 0.78);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  position: relative;
  padding: 0;
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.18s ease, box-shadow 0.18s ease;
  font-family: inherit;
}

.tray-slot:not(.filled) {
  cursor: default;
}

.slot-num {
  color: rgba(6, 95, 70, 0.8);
  font-size: 0.75rem;
  font-weight: 700;
}

.tray-slot.filled {
  border-style: solid;
  border-color: #366960;
  background: linear-gradient(160deg, #17302c 0%, #0d1d1a 100%);
  box-shadow:
    0 6px 14px rgba(0, 0, 0, 0.45),
    inset 0 1px 0 rgba(255, 255, 255, 0.12);
  cursor: pointer;
}

.tray-panel[data-card-back='brass_filigree'] .tray-slot.filled {
  border-color: #8c6e2a;
  background: linear-gradient(160deg, #272216 0%, #13110c 100%);
}

.tray-panel[data-card-back='velvet_crimson'] .tray-slot.filled {
  border-color: #8a3450;
  background: linear-gradient(160deg, #2c141d 0%, #160a10 100%);
}

.tray-panel[data-card-back='midnight_gold'] .tray-slot.filled {
  border-color: #48659c;
  background: linear-gradient(160deg, #162038 0%, #0b1121 100%);
}

.tray-panel[data-card-back='obsidian_spade'] .tray-slot.filled {
  border-color: #5b6670;
  background: linear-gradient(160deg, #1f2428 0%, #0d1012 100%);
}

.tray-slot.filled.can-sleight::after {
  content: '✕';
  position: absolute;
  top: 4px;
  right: 4px;
  width: 16px;
  height: 16px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.82);
  border: 1px solid rgba(251, 113, 133, 0.45);
  color: #fda4af;
  font-size: 9px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.15s ease, color 0.15s ease, transform 0.15s ease;
}

.tray-slot.filled.can-sleight:hover:not(:disabled),
.tray-slot.filled.can-sleight:focus-visible:not(:disabled) {
  transform: translateY(-3px);
  border-color: #fb7185;
}

.tray-slot.filled.can-sleight:hover:not(:disabled)::after,
.tray-slot.filled.can-sleight:focus-visible:not(:disabled)::after {
  background: #e11d48;
  border-color: #fda4af;
  color: #ffffff;
  transform: scale(1.1);
}

.tray-slot.filled:not(.can-sleight) {
  cursor: default;
}

.tray-hint {
  margin: 8px 0 0;
  font-size: 0.7rem;
  line-height: 1.35;
  color: #94a3b8;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tray-hint.sleight-active {
  color: #fda4af;
}

.tray-slot.highlight-hand {
  border-color: #fbbf24 !important;
  box-shadow: 0 0 18px rgba(251, 191, 36, 0.5) !important;
  animation: trayCelebrate 0.55s ease-in-out;
}

@keyframes trayCelebrate {
  0%,
  100% {
    transform: scale(1);
  }
  40% {
    transform: scale(1.09) translateY(-4px);
  }
}

.card-rank {
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-weight: 700;
  font-size: clamp(1.05rem, 4.2vw, 1.3rem);
  line-height: 1;
}

.card-suit {
  font-size: clamp(0.95rem, 3.6vw, 1.15rem);
  line-height: 1;
  margin-top: 2px;
}

.suit-spades {
  color: #e2e8f0;
}
.suit-hearts {
  color: #fb7185;
}
.suit-diamonds {
  color: #fbbf24;
}
.suit-clubs {
  color: #34d399;
}
`;

export class HandTray extends HTMLElement {
  #root: ShadowRoot;
  #panel: HTMLElement;
  #previewEl: HTMLSpanElement;
  #heatEl: HTMLSpanElement;
  #btnClearAll: HTMLButtonElement;
  #hintEl: HTMLParagraphElement;
  #slotButtons: HTMLButtonElement[] = [];

  constructor() {
    super();
    this.#root = this.attachShadow({ mode: 'open' });

    this.#previewEl = h('span', { className: 'preview-badge', textContent: 'Empty Tray' });
    this.#heatEl = h('span', { className: 'heat-badge', hidden: true });
    this.#btnClearAll = h('button', {
      type: 'button',
      className: 'btn-sleight-all',
      disabled: true,
      textContent: 'Clear Tray (-1)',
      title: 'Discard all cards in your tray (costs 1 Sleight)',
    });
    this.#hintEl = h('p', {
      className: 'tray-hint',
      textContent: 'Match 3+ on the board to deal cards here. Auto-scores at 5.',
    });

    this.#btnClearAll.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('sleight-hand', { bubbles: true, composed: true }));
    });

    const slotsGrid = h('div', { className: 'slots-grid' });
    for (let i = 0; i < HAND_SIZE; i++) {
      const btn = h(
        'button',
        {
          type: 'button',
          className: 'tray-slot',
          dataset: { slot: i },
          ariaLabel: `Hand slot ${i + 1}`,
        },
        [h('span', { className: 'slot-num', textContent: String(i + 1) })]
      );
      btn.addEventListener('click', () => {
        if (!btn.classList.contains('filled')) return;
        this.dispatchEvent(
          new CustomEvent<{ index: number }>('sleight-card', {
            bubbles: true,
            composed: true,
            detail: { index: i },
          })
        );
      });
      this.#slotButtons.push(btn);
      slotsGrid.appendChild(btn);
    }

    this.#panel = h('section', { className: 'tray-panel', ariaLabel: '5-Card Poker Hand Tray' }, [
      h('div', { className: 'tray-header' }, [
        h('div', { className: 'tray-meta' }, [
          h('span', { className: 'tray-label', textContent: '5-Card Hand' }),
          this.#previewEl,
          this.#heatEl,
        ]),
        this.#btnClearAll,
      ]),
      slotsGrid,
      this.#hintEl,
    ]);

    this.#root.append(h('style', { textContent: CSS }), this.#panel);
  }

  setCardBack(cardBackId: string): void {
    this.#panel.dataset.cardBack = cardBackId;
  }

  update(
    cards: readonly Card[],
    evaluation: HandEvaluation,
    heat: number,
    sleights: number,
    isBusy: boolean
  ): void {
    const canSleight = sleights > 0 && !isBusy;

    this.#slotButtons.forEach((slotEl, idx) => {
      const card = cards[idx];
      slotEl.classList.remove('filled', 'highlight-hand', 'can-sleight');
      slotEl.replaceChildren();

      if (card) {
        slotEl.classList.add('filled');
        if (canSleight) slotEl.classList.add('can-sleight');
        slotEl.disabled = isBusy;
        slotEl.title =
          sleights > 0
            ? `Discard ${card.rank.label}${card.suit.symbol} (costs 1 Sleight)`
            : 'No Sleights remaining this table';
        slotEl.setAttribute(
          'aria-label',
          `Slot ${idx + 1}: ${card.rank.label} of ${card.suit.id}. ${
            sleights > 0 ? 'Tap to discard for 1 Sleight.' : 'No Sleights remaining.'
          }`
        );
        slotEl.append(
          h('span', {
            className: `card-rank ${card.suit.css}`,
            textContent: card.rank.label,
          }),
          h('span', {
            className: `card-suit ${card.suit.css}`,
            textContent: card.suit.symbol,
          })
        );
      } else {
        slotEl.disabled = false;
        slotEl.title = '';
        slotEl.setAttribute('aria-label', `Empty hand slot ${idx + 1}`);
        slotEl.append(h('span', { className: 'slot-num', textContent: String(idx + 1) }));
      }
    });

    this.#previewEl.textContent = evaluation.displayName || evaluation.name;
    this.#previewEl.className = 'preview-badge';
    if (cards.length > 0) {
      this.#previewEl.classList.add(evaluation.tier <= 5 ? 'strong' : 'active');
    }

    if (heat > 0) {
      this.#heatEl.hidden = false;
      this.#heatEl.textContent = `HEAT +${heat}×`;
    } else {
      this.#heatEl.hidden = true;
    }

    this.#btnClearAll.textContent = 'Clear Tray (-1)';
    this.#btnClearAll.disabled = cards.length === 0 || sleights <= 0 || isBusy;

    this.#hintEl.className = 'tray-hint';
    if (cards.length === 0) {
      this.#hintEl.textContent = 'Match 3+ on the board to deal cards here • Auto-scores at 5.';
    } else if (sleights > 0) {
      this.#hintEl.classList.add('sleight-active');
      this.#hintEl.textContent = `Tap any ✕ card to discard it (1 Sleight • ${sleights} left) to sculpt a better hand.`;
    } else {
      this.#hintEl.textContent = '0 Sleights left this table — next matches complete your hand.';
    }
  }

  getSlotRect(slotIndex: number): DOMRect | null {
    const slot = this.#slotButtons[slotIndex];
    return slot ? slot.getBoundingClientRect() : null;
  }

  celebrate(): void {
    for (const slot of this.#slotButtons) {
      slot.classList.add('highlight-hand');
    }
  }
}

customElements.define('hand-tray', HandTray);

declare global {
  interface HTMLElementTagNameMap {
    'hand-tray': HandTray;
  }
}
