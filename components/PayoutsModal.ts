/**
 * PayoutsModal Web Component (<payouts-modal>)
 * Displays the 10-tier Poker Hand Payouts, Felt Syndicate matching rules,
 * and saved local High Scores.
 */

import { HAND_PAYOUTS } from '/src/deck.js';
import type { HighScoreRecord } from '/src/DataStore.js';
import {
  EMERALD_FELT_BONUS_MULT,
  countFavor,
  getHeatPerExtraTile,
  summarizeFavors,
} from '/src/syndicate.js';
import { h } from '/src/domUtils.js';

const CSS = `
:host {
  display: contents;
}

* {
  box-sizing: border-box;
}

dialog {
  width: min(440px, calc(100vw - 24px));
  max-height: 88dvh;
  margin: auto;
  padding: 0;
  border: 1px solid rgba(16, 185, 129, 0.45);
  border-radius: 18px;
  background: #0d221e;
  color: #f1f5f9;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.72);
  font-family: var(--font-ui, 'Inter', sans-serif);
  overflow: hidden;
}

dialog[open] {
  display: flex;
  flex-direction: column;
}

dialog::backdrop {
  background: rgba(3, 10, 9, 0.78);
  backdrop-filter: blur(4px);
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px 12px;
  border-bottom: 1px solid rgba(26, 62, 55, 0.9);
}

.modal-title {
  margin: 0;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 1.25rem;
  font-weight: 700;
  color: #fbbf24;
  letter-spacing: 0.03em;
}

.modal-subtitle {
  margin: 2px 0 0;
  font-size: 0.75rem;
  color: #94a3b8;
}

.btn-close {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 1px solid #1e463e;
  background: #0a1b18;
  color: #cbd5e1;
  font-size: 0.95rem;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
}

.btn-close:hover {
  border-color: #fbbf24;
  color: #fbbf24;
}

.tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding: 10px 18px 0;
}

.tab-btn {
  padding: 7px 10px;
  border-radius: 10px;
  border: 1px solid #1a3c35;
  background: rgba(7, 19, 17, 0.7);
  color: #94a3b8;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  cursor: pointer;
  transition: all 0.15s ease;
}

.tab-btn[aria-selected='true'] {
  background: rgba(251, 191, 36, 0.16);
  border-color: rgba(251, 191, 36, 0.6);
  color: #fcd34d;
}

.modal-body {
  overflow-y: auto;
  padding: 12px 18px 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tab-panel[hidden] {
  display: none;
}

.payout-list,
.scores-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.payout-row,
.score-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  background: rgba(7, 19, 17, 0.82);
  border: 1px solid rgba(26, 62, 55, 0.85);
  border-radius: 11px;
  padding: 8px 12px;
}

.payout-name {
  font-size: 0.8rem;
  font-weight: 700;
  color: #f8fafc;
}

.payout-desc {
  font-size: 0.7rem;
  color: #94a3b8;
  margin-top: 1px;
}

.payout-math {
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-variant-numeric: tabular-nums;
  font-size: 0.78rem;
  font-weight: 700;
  white-space: nowrap;
}

.chips-val {
  color: #34d399;
}

.times-op {
  color: #64748b;
  margin: 0 3px;
}

.mult-val {
  color: #fbbf24;
}

.rules-box {
  margin-top: 6px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(6, 16, 14, 0.9);
  border: 1px solid rgba(26, 62, 55, 0.9);
  font-size: 0.74rem;
  line-height: 1.45;
  color: #cbd5e1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.rules-heading {
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #fbbf24;
}

.rules-box p {
  margin: 0;
}

.rules-box code {
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-size: 0.7rem;
  color: #7dd3fc;
}

.score-rank {
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.95rem;
  font-weight: 700;
  color: #fbbf24;
  min-width: 24px;
}

.score-main {
  flex: 1;
  min-width: 0;
}

.score-points {
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-variant-numeric: tabular-nums;
  font-size: 0.95rem;
  font-weight: 800;
  color: #ffffff;
}

.score-meta {
  font-size: 0.7rem;
  color: #94a3b8;
  margin-top: 2px;
}

.score-best-hand {
  font-size: 0.72rem;
  font-weight: 600;
  color: #34d399;
  text-align: right;
  white-space: nowrap;
}

.empty-scores {
  text-align: center;
  padding: 28px 16px;
  color: #94a3b8;
  font-size: 0.82rem;
  border: 1px dashed #1e463e;
  border-radius: 12px;
}

.btn-house-rules {
  margin-top: 4px;
  align-self: flex-start;
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid rgba(251, 191, 36, 0.45);
  background: rgba(251, 191, 36, 0.12);
  color: #fcd34d;
  font-family: var(--font-ui, 'Inter', sans-serif);
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-house-rules:hover {
  background: rgba(251, 191, 36, 0.22);
}

.active-favors-box {
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(251, 191, 36, 0.08);
  border: 1px solid rgba(251, 191, 36, 0.35);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.active-favors-box[hidden] {
  display: none;
}

.favor-ledger-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.74rem;
}

.favor-ledger-name {
  color: #f8fafc;
  font-weight: 700;
}

.favor-ledger-effect {
  color: #fcd34d;
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-size: 0.7rem;
  font-weight: 700;
}

.mult-boosted {
  color: #34d399;
}
`;

type ModalTab = 'payouts' | 'scores';

export class PayoutsModal extends HTMLElement {
  #root: ShadowRoot;
  #dialog: HTMLDialogElement;
  #payoutsPanel: HTMLDivElement;
  #payoutList: HTMLDivElement;
  #activeFavorsBox: HTMLDivElement;
  #heatRuleStrong: HTMLElement;
  #scoresPanel: HTMLDivElement;
  #scoresList: HTMLDivElement;
  #tabPayouts: HTMLButtonElement;
  #tabScores: HTMLButtonElement;

  constructor() {
    super();
    this.#root = this.attachShadow({ mode: 'open' });

    const btnClose = h('button', {
      type: 'button',
      className: 'btn-close',
      textContent: '✕',
      ariaLabel: 'Close',
    });
    btnClose.addEventListener('click', () => this.close());

    this.#tabPayouts = h('button', {
      type: 'button',
      className: 'tab-btn',
      textContent: 'Hand Payouts',
    });
    this.#tabPayouts.setAttribute('role', 'tab');
    this.#tabPayouts.addEventListener('click', () => this.#setTab('payouts'));

    this.#tabScores = h('button', {
      type: 'button',
      className: 'tab-btn',
      textContent: 'High Scores',
    });
    this.#tabScores.setAttribute('role', 'tab');
    this.#tabScores.addEventListener('click', () => this.#setTab('scores'));

    this.#activeFavorsBox = h('div', { className: 'active-favors-box', hidden: true });
    this.#payoutList = h('div', { className: 'payout-list' });
    this.#heatRuleStrong = h('strong', { textContent: '+2× Mult' });

    const rulesBox = h('div', { className: 'rules-box' }, [
      h('div', { className: 'rules-heading', textContent: 'Two Ways to Match 3+' }),
      h('p', {}, [
        h('strong', { textContent: 'Same Rank: ' }),
        document.createTextNode('3+ contiguous cards of the same rank ('),
        h('code', { textContent: 'Q♠-Q♥-Q♦' }),
        document.createTextNode(') send '),
        h('strong', { textContent: '1 card' }),
        document.createTextNode(' to your Hand Tray.'),
      ]),
      h('p', {}, [
        h('strong', { textContent: 'Stacked Run: ' }),
        document.createTextNode(
          '3+ contiguous same-suit cards forming a consecutive sequence in any order ('
        ),
        h('code', { textContent: '9♠-J♠-10♠' }),
        document.createTextNode(') send '),
        h('strong', { textContent: 'all straight cards' }),
        document.createTextNode(' straight into your Hand Tray.'),
      ]),
      h('p', {}, [
        h('strong', { textContent: 'Sleights (Tactical Discards): ' }),
        document.createTextNode(
          'Tap any card in your Hand Tray—or use Clear Tray—to spend 1 Sleight, ditch unwanted cards, and sculpt a stronger 5-card hand.'
        ),
      ]),
      h('p', {}, [
        h('strong', { textContent: 'Heat (4+ Match Bonus): ' }),
        document.createTextNode('Each tile above 3 banks '),
        this.#heatRuleStrong,
        document.createTextNode(' for your next scored hand.'),
      ]),
      h('p', {}, [
        h('strong', { textContent: 'Cascade Combo: ' }),
        document.createTextNode('Chain reactions award '),
        h('strong', { textContent: '+150 Chips' }),
        document.createTextNode(' per cascade step.'),
      ]),
      (() => {
        const btn = h('button', {
          type: 'button',
          className: 'btn-house-rules',
          textContent: 'Show Visual House Rules Card',
        });
        btn.addEventListener('click', () => {
          this.close();
          this.dispatchEvent(new CustomEvent('open-welcome', { bubbles: true, composed: true }));
        });
        return btn;
      })(),
    ]);

    this.#payoutsPanel = h('div', { className: 'tab-panel' }, [
      this.#activeFavorsBox,
      this.#payoutList,
      rulesBox,
    ]);
    this.#renderPayouts([]);

    this.#scoresList = h('div', { className: 'scores-list' });
    this.#scoresPanel = h('div', { className: 'tab-panel', hidden: true }, [this.#scoresList]);

    this.#dialog = h('dialog', { ariaLabel: 'Poker Hand Payouts and High Scores' }, [
      h('div', { className: 'modal-header' }, [
        h('div', {}, [
          h('h2', { className: 'modal-title', textContent: 'SYNDICATE LEDGER' }),
          h('p', {
            className: 'modal-subtitle',
            textContent: 'Score = (Base Chips + Card Chips) × (Mult + Heat)',
          }),
        ]),
        btnClose,
      ]),
      h('div', { className: 'tabs' }, [this.#tabPayouts, this.#tabScores]),
      h('div', { className: 'modal-body' }, [this.#payoutsPanel, this.#scoresPanel]),
    ]);

    // Allow clicking backdrop to dismiss
    this.#dialog.addEventListener('click', evt => {
      if (evt.target === this.#dialog) {
        this.close();
      }
    });

    this.#root.append(h('style', { textContent: CSS }), this.#dialog);
    this.#setTab('payouts');
  }

  #setTab(tab: ModalTab): void {
    const showPayouts = tab === 'payouts';
    this.#tabPayouts.setAttribute('aria-selected', String(showPayouts));
    this.#tabScores.setAttribute('aria-selected', String(!showPayouts));
    this.#payoutsPanel.hidden = !showPayouts;
    this.#scoresPanel.hidden = showPayouts;
  }

  #renderScores(scores: readonly HighScoreRecord[]): void {
    this.#scoresList.replaceChildren();
    if (scores.length === 0) {
      this.#scoresList.append(
        h('div', {
          className: 'empty-scores',
          textContent: 'No completed runs yet. Beat Tables to etch your name in the ledger.',
        })
      );
      return;
    }

    scores.forEach((entry, idx) => {
      const dateStr = new Date(entry.completedAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
      this.#scoresList.append(
        h('div', { className: 'score-row' }, [
          h('span', { className: 'score-rank', textContent: `#${idx + 1}` }),
          h('div', { className: 'score-main' }, [
            h('div', {
              className: 'score-points',
              textContent: `${entry.score.toLocaleString()} Chips`,
            }),
            h('div', {
              className: 'score-meta',
              textContent: `Table ${entry.tableReached} • Tier ${entry.tierReached} • ${dateStr}`,
            }),
          ]),
          h('span', { className: 'score-best-hand', textContent: entry.bestHandName }),
        ])
      );
    });
  }

  #renderPayouts(activeFavors: readonly string[]): void {
    const emeraldBonus = countFavor(activeFavors, 'emerald_felt') * EMERALD_FELT_BONUS_MULT;
    const heatPerExtra = getHeatPerExtraTile(activeFavors);
    this.#heatRuleStrong.textContent = `+${heatPerExtra}× Mult`;

    this.#payoutList.replaceChildren();
    for (const p of HAND_PAYOUTS) {
      const isFlushFamily =
        p.key === 'FLUSH' || p.key === 'STRAIGHT_FLUSH' || p.key === 'ROYAL_FLUSH';
      const effectiveMult = isFlushFamily ? p.mult + emeraldBonus : p.mult;
      const multCls = isFlushFamily && emeraldBonus > 0 ? 'mult-val mult-boosted' : 'mult-val';

      this.#payoutList.append(
        h('div', { className: 'payout-row' }, [
          h('div', {}, [
            h('div', { className: 'payout-name', textContent: p.name }),
            h('div', { className: 'payout-desc', textContent: p.desc }),
          ]),
          h('div', { className: 'payout-math' }, [
            h('span', { className: 'chips-val', textContent: String(p.chips) }),
            h('span', { className: 'times-op', textContent: '×' }),
            h('span', { className: multCls, textContent: `${effectiveMult}x` }),
          ]),
        ])
      );
    }

    const stacks = summarizeFavors(activeFavors);
    this.#activeFavorsBox.replaceChildren();
    if (stacks.length === 0) {
      this.#activeFavorsBox.hidden = true;
    } else {
      this.#activeFavorsBox.hidden = false;
      this.#activeFavorsBox.append(
        h('div', { className: 'rules-heading', textContent: 'Active Run Favors' }),
        ...stacks.map(({ favor, count }) =>
          h('div', { className: 'favor-ledger-row' }, [
            h('span', {
              className: 'favor-ledger-name',
              textContent:
                count > 1 ? `${favor.icon} ${favor.name} ×${count}` : `${favor.icon} ${favor.name}`,
            }),
            h('span', { className: 'favor-ledger-effect', textContent: favor.shortEffect }),
          ])
        )
      );
    }
  }

  open(
    highScores: readonly HighScoreRecord[],
    tab: ModalTab = 'payouts',
    activeFavors: readonly string[] = []
  ): void {
    this.#renderPayouts(activeFavors);
    this.#renderScores(highScores);
    this.#setTab(tab);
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

customElements.define('payouts-modal', PayoutsModal);

declare global {
  interface HTMLElementTagNameMap {
    'payouts-modal': PayoutsModal;
  }
}
