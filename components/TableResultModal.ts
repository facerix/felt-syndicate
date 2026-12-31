/**
 * TableResultModal Web Component (<table-result-modal>)
 * Displays Table Cleared or Out of Swaps summary and advances to the next Table or a New Run.
 */

import { h } from '/src/domUtils.js';
import { formatSeed } from '/src/rng.js';

export interface TableResultDetails {
  readonly won: boolean;
  readonly tableNumber: number;
  readonly tierName: string;
  readonly tableScore: number;
  readonly target: number;
  readonly swapBonus: number;
  readonly runTotal: number;
  readonly bestHandName: string;
  readonly isNewHighScore: boolean;
  readonly bossDefeatedName?: string | null;
  readonly seed?: number;
  readonly isDaily?: boolean;
  readonly dailyDate?: string;
}

const CSS = `
:host {
  display: contents;
}

* {
  box-sizing: border-box;
}

dialog {
  width: min(370px, calc(100vw - 24px));
  margin: auto;
  padding: 24px 20px;
  border: 2px solid rgba(251, 191, 36, 0.7);
  border-radius: 18px;
  background: #0d221e;
  color: #f1f5f9;
  text-align: center;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.75);
  font-family: var(--font-ui, 'Inter', sans-serif);
}

dialog.lost {
  border-color: rgba(251, 113, 133, 0.65);
}

dialog::backdrop {
  background: rgba(3, 10, 9, 0.82);
  backdrop-filter: blur(4px);
}

.icon {
  font-size: 2.4rem;
  line-height: 1;
  margin-bottom: 8px;
}

.title {
  margin: 0 0 4px;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 1.5rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #fcd34d;
}

dialog.lost .title {
  color: #fb7185;
}

.subtitle {
  margin: 0 0 14px;
  font-size: 0.78rem;
  color: rgba(167, 243, 208, 0.82);
}

.record-badge {
  display: inline-block;
  margin-bottom: 12px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.18);
  border: 1px solid rgba(251, 191, 36, 0.6);
  color: #fcd34d;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.record-badge[hidden] {
  display: none;
}

.stats {
  background: rgba(6, 16, 14, 0.9);
  border: 1px solid rgba(26, 62, 55, 0.9);
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 18px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-size: 0.78rem;
}

.stat-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.stat-label {
  color: #94a3b8;
}

.stat-val {
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  color: #f8fafc;
}

.stat-val.gold {
  color: #fcd34d;
}

.stat-val.cyan {
  color: #7dd3fc;
}

.stat-val.emerald {
  font-family: var(--font-ui, 'Inter', sans-serif);
  color: #34d399;
}

.btn-action {
  width: 100%;
  padding: 12px 16px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(90deg, #fbbf24 0%, #f59e0b 100%);
  color: #071311;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(245, 158, 11, 0.28);
  transition: filter 0.15s ease, transform 0.1s ease;
}

.btn-action:hover {
  filter: brightness(1.08);
}

.btn-action:active {
  transform: scale(0.98);
}

.actions-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.btn-replay-seed {
  width: 100%;
  padding: 9px 14px;
  border-radius: 10px;
  border: 1px solid rgba(56, 189, 248, 0.45);
  background: rgba(56, 189, 248, 0.12);
  color: #7dd3fc;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-replay-seed:hover {
  background: rgba(56, 189, 248, 0.24);
}

.btn-replay-seed[hidden] {
  display: none;
}

.seed-row[hidden] {
  display: none;
}

.stat-val.seed {
  color: #cbd5e1;
  font-size: 0.76rem;
}
`;

export class TableResultModal extends HTMLElement {
  #root: ShadowRoot;
  #dialog: HTMLDialogElement;
  #iconEl: HTMLDivElement;
  #titleEl: HTMLHeadingElement;
  #subtitleEl: HTMLParagraphElement;
  #recordBadgeEl: HTMLSpanElement;
  #tableScoreEl: HTMLSpanElement;
  #swapBonusEl: HTMLSpanElement;
  #runTotalEl: HTMLSpanElement;
  #bestHandEl: HTMLSpanElement;
  #seedRowEl: HTMLDivElement;
  #seedValEl: HTMLSpanElement;
  #actionBtn: HTMLButtonElement;
  #replaySeedBtn: HTMLButtonElement;
  #lastWon = false;
  #lastSeed: number | undefined = undefined;
  #lastIsDaily = false;
  #lastDailyDate: string | undefined = undefined;

  constructor() {
    super();
    this.#root = this.attachShadow({ mode: 'open' });

    this.#iconEl = h('div', { className: 'icon' });
    this.#titleEl = h('h2', { className: 'title' });
    this.#subtitleEl = h('p', { className: 'subtitle' });
    this.#recordBadgeEl = h('span', {
      className: 'record-badge',
      textContent: '★ New Syndicate Record',
      hidden: true,
    });

    this.#tableScoreEl = h('span', { className: 'stat-val gold' });
    this.#swapBonusEl = h('span', { className: 'stat-val cyan' });
    this.#runTotalEl = h('span', { className: 'stat-val' });
    this.#bestHandEl = h('span', { className: 'stat-val emerald' });
    this.#seedValEl = h('span', { className: 'stat-val seed' });
    this.#seedRowEl = h('div', { className: 'stat-row seed-row', hidden: true }, [
      h('span', { className: 'stat-label', textContent: 'Run Seed' }),
      this.#seedValEl,
    ]);

    this.#actionBtn = h('button', { type: 'button', className: 'btn-action' });
    this.#actionBtn.addEventListener('click', () => {
      this.close();
      this.dispatchEvent(
        new CustomEvent<{ won: boolean }>('table-action', {
          bubbles: true,
          composed: true,
          detail: { won: this.#lastWon },
        })
      );
    });

    this.#replaySeedBtn = h('button', {
      type: 'button',
      className: 'btn-replay-seed',
      textContent: 'REPLAY THIS SEED ↻',
      hidden: true,
    });
    this.#replaySeedBtn.addEventListener('click', () => {
      if (typeof this.#lastSeed !== 'number') return;
      this.close();
      this.dispatchEvent(
        new CustomEvent<{ seed: number; isDaily: boolean; dailyDate?: string }>('replay-seed', {
          bubbles: true,
          composed: true,
          detail: {
            seed: this.#lastSeed,
            isDaily: this.#lastIsDaily,
            dailyDate: this.#lastDailyDate,
          },
        })
      );
    });

    this.#dialog = h('dialog', { ariaLabel: 'Table Result' }, [
      this.#iconEl,
      this.#titleEl,
      this.#subtitleEl,
      this.#recordBadgeEl,
      h('div', { className: 'stats' }, [
        h('div', { className: 'stat-row' }, [
          h('span', { className: 'stat-label', textContent: 'Table Chips' }),
          this.#tableScoreEl,
        ]),
        h('div', { className: 'stat-row' }, [
          h('span', { className: 'stat-label', textContent: 'Unused Swaps Bonus' }),
          this.#swapBonusEl,
        ]),
        h('div', { className: 'stat-row' }, [
          h('span', { className: 'stat-label', textContent: 'Total Run Chips' }),
          this.#runTotalEl,
        ]),
        h('div', { className: 'stat-row' }, [
          h('span', { className: 'stat-label', textContent: 'Best Hand Played' }),
          this.#bestHandEl,
        ]),
        this.#seedRowEl,
      ]),
      h('div', { className: 'actions-stack' }, [this.#actionBtn, this.#replaySeedBtn]),
    ]);

    // Prevent Escape from leaving the user stranded in an end-of-table state
    this.#dialog.addEventListener('cancel', evt => {
      evt.preventDefault();
    });

    this.#root.append(h('style', { textContent: CSS }), this.#dialog);
  }

  open(details: TableResultDetails): void {
    this.#lastWon = details.won;
    this.#lastSeed = details.seed;
    this.#lastIsDaily = details.isDaily === true;
    this.#lastDailyDate = details.dailyDate;
    this.#dialog.classList.toggle('lost', !details.won);

    this.#iconEl.textContent = details.won ? '🏆' : '🃏';
    this.#titleEl.textContent = details.won
      ? details.bossDefeatedName
        ? 'BOSS DEFEATED!'
        : 'TABLE CLEARED!'
      : 'OUT OF SWAPS';
    this.#subtitleEl.textContent = details.won
      ? details.bossDefeatedName
        ? `${details.bossDefeatedName} beaten • ${details.tierName}`
        : `${details.tierName} • Target of ${details.target.toLocaleString()} beaten!`
      : `${details.tierName} • Needed ${details.target.toLocaleString()} Chips to advance.`;

    this.#recordBadgeEl.hidden = !details.isNewHighScore;
    this.#tableScoreEl.textContent = (details.tableScore + details.swapBonus).toLocaleString();
    this.#swapBonusEl.textContent = `+${details.swapBonus.toLocaleString()}`;
    this.#runTotalEl.textContent = details.runTotal.toLocaleString();
    this.#bestHandEl.textContent = details.bestHandName;

    if (typeof details.seed === 'number') {
      this.#seedRowEl.hidden = false;
      const tag = formatSeed(details.seed);
      this.#seedValEl.textContent = details.isDaily
        ? `DAILY ${details.dailyDate ?? ''} • ${tag}`
        : tag;
    } else {
      this.#seedRowEl.hidden = true;
    }

    this.#actionBtn.textContent = details.won ? 'CLAIM SYNDICATE FAVOR →' : 'NEW RUN ↻';
    this.#replaySeedBtn.hidden = details.won || typeof details.seed !== 'number';
    if (!details.won && typeof details.seed === 'number') {
      this.#replaySeedBtn.textContent = details.isDaily
        ? 'RETRY DAILY TABLE ↻'
        : `REPLAY ${formatSeed(details.seed)} ↻`;
    }

    if (!this.#dialog.open) {
      this.#dialog.showModal();
    }
  }

  close(): void {
    if (this.#dialog.open) {
      this.#dialog.close();
    }
  }
}

customElements.define('table-result-modal', TableResultModal);

declare global {
  interface HTMLElementTagNameMap {
    'table-result-modal': TableResultModal;
  }
}
