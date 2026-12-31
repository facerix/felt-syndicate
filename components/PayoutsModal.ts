/**
 * PayoutsModal Web Component (<payouts-modal>)
 * The Syndicate Ledger — three tabs:
 *   1. Payouts: 10-tier Poker Hand Payouts, active run Favors, and matching rules.
 *   2. Scores: Saved local High Scores with seed tags and 1-click Replay.
 *   3. Vault: Active Seed, Daily Table, Custom Seed launcher, Card Back selector,
 *      Lifetime Milestones/Unlocks, and desktop keyboard controls.
 */

import { HAND_PAYOUTS } from '/src/deck.js';
import type { HighScoreRecord } from '/src/DataStore.js';
import { CARD_BACKS, MILESTONES, isCardBackUnlocked } from '/src/meta.js';
import type { CardBackId } from '/src/meta.js';
import { formatSeed, getDailyDateString, getDailySeed, parseSeed } from '/src/rng.js';
import {
  EMERALD_FELT_BONUS_MULT,
  ROYAL_TRIBUTE_BONUS_CHIPS,
  countFavor,
  getCascadeBonusChips,
  getHeatPerExtraTile,
  summarizeFavors,
} from '/src/syndicate.js';
import { h } from '/src/domUtils.js';

export type LedgerTab = 'payouts' | 'scores' | 'vault';

export interface LedgerOpenOptions {
  readonly highScores: readonly HighScoreRecord[];
  readonly tab?: LedgerTab;
  readonly activeFavors?: readonly string[];
  readonly activeSeed?: number;
  readonly isDaily?: boolean;
  readonly dailyDate?: string;
  readonly unlockedKeys?: readonly string[];
  readonly activeCardBack?: string;
}

const CSS = `
:host {
  display: contents;
}

* {
  box-sizing: border-box;
}

dialog {
  width: min(460px, calc(100vw - 24px));
  max-height: 90dvh;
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
  font-size: 0.74rem;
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
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  padding: 10px 18px 0;
}

.tab-btn {
  padding: 7px 8px;
  border-radius: 10px;
  border: 1px solid #1a3c35;
  background: rgba(7, 19, 17, 0.7);
  color: #94a3b8;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.76rem;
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

.tab-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tab-panel[hidden] {
  display: none;
}

.payout-list,
.scores-list,
.milestones-list {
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

.mult-boosted,
.chips-boosted {
  color: #38bdf8;
}

.rules-box,
.vault-card {
  padding: 11px 12px;
  border-radius: 12px;
  background: rgba(6, 16, 14, 0.9);
  border: 1px solid rgba(26, 62, 55, 0.9);
  font-size: 0.74rem;
  line-height: 1.45;
  color: #cbd5e1;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.rules-heading {
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #fbbf24;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.rules-box p,
.vault-card p {
  margin: 0;
}

.rules-box code,
.vault-card code {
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
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.daily-pill {
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.18);
  border: 1px solid rgba(56, 189, 248, 0.5);
  color: #7dd3fc;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.score-meta {
  font-size: 0.7rem;
  color: #94a3b8;
  margin-top: 2px;
}

.score-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}

.score-best-hand {
  font-size: 0.72rem;
  font-weight: 600;
  color: #34d399;
  text-align: right;
  white-space: nowrap;
}

.btn-mini {
  padding: 3px 8px;
  border-radius: 7px;
  border: 1px solid rgba(56, 189, 248, 0.42);
  background: rgba(56, 189, 248, 0.12);
  color: #7dd3fc;
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-size: 0.66rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.btn-mini:hover {
  background: rgba(56, 189, 248, 0.25);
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

/* Vault: Seeds, Daily Table, Card Backs, Milestones */
.seed-display-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.active-seed-tag {
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-size: 0.92rem;
  font-weight: 800;
  color: #fcd34d;
  letter-spacing: 0.03em;
}

.seed-btn-group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.btn-vault {
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid rgba(251, 191, 36, 0.48);
  background: rgba(251, 191, 36, 0.14);
  color: #fcd34d;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  cursor: pointer;
  white-space: nowrap;
}

.btn-vault:hover {
  background: rgba(251, 191, 36, 0.28);
}

.btn-vault.cyan {
  border-color: rgba(56, 189, 248, 0.5);
  background: rgba(56, 189, 248, 0.14);
  color: #7dd3fc;
}

.btn-vault.cyan:hover {
  background: rgba(56, 189, 248, 0.26);
}

.seed-form {
  display: flex;
  gap: 6px;
}

.seed-input {
  flex: 1;
  min-width: 0;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid #234c45;
  background: #071311;
  color: #f8fafc;
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-size: 0.78rem;
}

.seed-input:focus {
  outline: none;
  border-color: #fbbf24;
}

.card-back-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 7px;
}

.card-back-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  border-radius: 10px;
  border: 1.5px solid #1e423b;
  background: rgba(7, 19, 17, 0.85);
  color: #f1f5f9;
  text-align: left;
  cursor: pointer;
  font-family: inherit;
  transition: border-color 0.15s ease, opacity 0.15s ease;
}

.card-back-btn.active {
  border-color: #fbbf24;
  box-shadow: 0 0 0 1px rgba(251, 191, 36, 0.4);
}

.card-back-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.swatch {
  width: 26px;
  height: 32px;
  border-radius: 6px;
  border: 1.5px solid currentColor;
  flex-shrink: 0;
}

.card-back-info {
  min-width: 0;
}

.card-back-name {
  font-size: 0.72rem;
  font-weight: 700;
  color: #f8fafc;
}

.card-back-status {
  font-size: 0.64rem;
  color: #94a3b8;
}

.card-back-btn.active .card-back-status {
  color: #34d399;
  font-weight: 700;
}

.milestone-row {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 7px 9px;
  border-radius: 10px;
  background: rgba(7, 19, 17, 0.75);
  border: 1px solid rgba(26, 62, 55, 0.8);
}

.milestone-row.unlocked {
  border-color: rgba(52, 211, 153, 0.5);
  background: rgba(16, 185, 129, 0.08);
}

.milestone-icon {
  font-size: 1.05rem;
  line-height: 1.2;
  opacity: 0.45;
  flex-shrink: 0;
}

.milestone-row.unlocked .milestone-icon {
  opacity: 1;
}

.milestone-copy {
  flex: 1;
  min-width: 0;
}

.milestone-title {
  font-size: 0.75rem;
  font-weight: 700;
  color: #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.milestone-row.unlocked .milestone-title {
  color: #6ee7b7;
}

.milestone-req {
  font-size: 0.68rem;
  color: #94a3b8;
}

.milestone-reward {
  font-size: 0.67rem;
  color: #fcd34d;
  margin-top: 1px;
}

.keys-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 5px 10px;
  font-size: 0.7rem;
}

.key-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

kbd {
  padding: 1px 5px;
  border-radius: 5px;
  background: #0d221e;
  border: 1px solid #244e46;
  color: #fcd34d;
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-size: 0.65rem;
  font-weight: 700;
}
`;

export class PayoutsModal extends HTMLElement {
  #root: ShadowRoot;
  #dialog: HTMLDialogElement;
  #payoutsPanel: HTMLDivElement;
  #payoutList: HTMLDivElement;
  #activeFavorsBox: HTMLDivElement;
  #heatRuleStrong: HTMLElement;
  #cascadeRuleStrong: HTMLElement;
  #scoresPanel: HTMLDivElement;
  #scoresList: HTMLDivElement;
  #vaultPanel: HTMLDivElement;
  #activeSeedTag: HTMLSpanElement;
  #btnCopySeed: HTMLButtonElement;
  #dailyDescEl: HTMLParagraphElement;
  #seedInput: HTMLInputElement;
  #cardBackGrid: HTMLDivElement;
  #milestonesHeaderCount: HTMLSpanElement;
  #milestonesList: HTMLDivElement;
  #tabPayouts: HTMLButtonElement;
  #tabScores: HTMLButtonElement;
  #tabVault: HTMLButtonElement;
  #currentSeed = 0;
  #currentIsDaily = false;
  #currentDailyDate: string | undefined = undefined;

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
      textContent: 'Payouts',
    });
    this.#tabPayouts.setAttribute('role', 'tab');
    this.#tabPayouts.addEventListener('click', () => this.#setTab('payouts'));

    this.#tabScores = h('button', {
      type: 'button',
      className: 'tab-btn',
      textContent: 'Scores',
    });
    this.#tabScores.setAttribute('role', 'tab');
    this.#tabScores.addEventListener('click', () => this.#setTab('scores'));

    this.#tabVault = h('button', {
      type: 'button',
      className: 'tab-btn',
      textContent: 'Vault',
    });
    this.#tabVault.setAttribute('role', 'tab');
    this.#tabVault.addEventListener('click', () => this.#setTab('vault'));

    // Tab 1: Hand Payouts & Rules
    this.#activeFavorsBox = h('div', { className: 'active-favors-box', hidden: true });
    this.#payoutList = h('div', { className: 'payout-list' });
    this.#heatRuleStrong = h('strong', { textContent: '+2× Mult' });
    this.#cascadeRuleStrong = h('strong', { textContent: '+150 Chips' });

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
        this.#cascadeRuleStrong,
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

    // Tab 2: High Scores
    this.#scoresList = h('div', { className: 'scores-list' });
    this.#scoresPanel = h('div', { className: 'tab-panel', hidden: true }, [this.#scoresList]);

    // Tab 3: Vault (Seeds, Daily Table, Card Backs, Unlocks, Controls)
    this.#activeSeedTag = h('span', { className: 'active-seed-tag', textContent: '#00000000' });
    this.#btnCopySeed = h('button', {
      type: 'button',
      className: 'btn-mini',
      textContent: 'Copy',
    });
    this.#btnCopySeed.addEventListener('click', () => {
      const seedText = formatSeed(this.#currentSeed);
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(seedText);
      }
      this.#btnCopySeed.textContent = 'Copied!';
      setTimeout(() => {
        this.#btnCopySeed.textContent = 'Copy';
      }, 1200);
    });

    const btnReplayActive = h('button', {
      type: 'button',
      className: 'btn-mini',
      textContent: 'Replay',
    });
    btnReplayActive.addEventListener('click', () => {
      this.close();
      this.dispatchEvent(
        new CustomEvent<{ seed: number; isDaily: boolean; dailyDate?: string }>('launch-seed', {
          bubbles: true,
          composed: true,
          detail: {
            seed: this.#currentSeed,
            isDaily: this.#currentIsDaily,
            dailyDate: this.#currentDailyDate,
          },
        })
      );
    });

    this.#dailyDescEl = h('p', {});
    const btnPlayDaily = h('button', {
      type: 'button',
      className: 'btn-vault cyan',
      textContent: 'Play Daily Table',
    });
    btnPlayDaily.addEventListener('click', () => {
      const today = getDailyDateString();
      this.close();
      this.dispatchEvent(
        new CustomEvent<{ seed: number; isDaily: boolean; dailyDate: string }>('launch-seed', {
          bubbles: true,
          composed: true,
          detail: { seed: getDailySeed(today), isDaily: true, dailyDate: today },
        })
      );
    });

    this.#seedInput = h('input', {
      type: 'text',
      className: 'seed-input',
      placeholder: '#7F3A9C or custom word',
      ariaLabel: 'Custom run seed',
    });

    const seedForm = h('form', { className: 'seed-form' }, [
      this.#seedInput,
      h('button', { type: 'submit', className: 'btn-vault', textContent: 'Deal' }),
    ]);
    seedForm.addEventListener('submit', evt => {
      evt.preventDefault();
      const parsed = parseSeed(this.#seedInput.value);
      if (parsed === null) return;
      this.#seedInput.value = '';
      this.close();
      this.dispatchEvent(
        new CustomEvent<{ seed: number; isDaily: boolean }>('launch-seed', {
          bubbles: true,
          composed: true,
          detail: { seed: parsed, isDaily: false },
        })
      );
    });

    this.#cardBackGrid = h('div', { className: 'card-back-grid' });
    this.#milestonesHeaderCount = h('span', { textContent: `0/${MILESTONES.length}` });
    this.#milestonesList = h('div', { className: 'milestones-list' });

    this.#vaultPanel = h('div', { className: 'tab-panel', hidden: true }, [
      h('div', { className: 'vault-card' }, [
        h('div', { className: 'rules-heading', textContent: 'Active Run & Daily Table' }),
        h('div', { className: 'seed-display-row' }, [
          this.#activeSeedTag,
          h('div', { className: 'seed-btn-group' }, [this.#btnCopySeed, btnReplayActive]),
        ]),
        this.#dailyDescEl,
        h('div', { className: 'seed-display-row' }, [btnPlayDaily]),
        seedForm,
      ]),
      h('div', { className: 'vault-card' }, [
        h('div', { className: 'rules-heading', textContent: 'Card Back Themes' }),
        this.#cardBackGrid,
      ]),
      h('div', { className: 'vault-card' }, [
        h('div', { className: 'rules-heading' }, [
          h('span', { textContent: 'Syndicate Milestones' }),
          this.#milestonesHeaderCount,
        ]),
        this.#milestonesList,
      ]),
      h('div', { className: 'vault-card' }, [
        h('div', { className: 'rules-heading', textContent: 'Desktop Keyboard Controls' }),
        h('div', { className: 'keys-grid' }, [
          h('div', { className: 'key-item' }, [
            h('span', { textContent: 'Move / Swap' }),
            h('kbd', { textContent: 'Arrows / WASD' }),
          ]),
          h('div', { className: 'key-item' }, [
            h('span', { textContent: 'Select Tile' }),
            h('kbd', { textContent: 'Enter / Space' }),
          ]),
          h('div', { className: 'key-item' }, [
            h('span', { textContent: 'Sleight Slot' }),
            h('kbd', { textContent: '1 – 5' }),
          ]),
          h('div', { className: 'key-item' }, [
            h('span', { textContent: 'Hint / Mute' }),
            h('kbd', { textContent: 'H / M' }),
          ]),
        ]),
      ]),
    ]);

    this.#dialog = h('dialog', { ariaLabel: 'Syndicate Ledger' }, [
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
      h('div', { className: 'tabs' }, [this.#tabPayouts, this.#tabScores, this.#tabVault]),
      h('div', { className: 'modal-body' }, [
        this.#payoutsPanel,
        this.#scoresPanel,
        this.#vaultPanel,
      ]),
    ]);

    // Allow clicking backdrop to dismiss
    this.#dialog.addEventListener('click', evt => {
      if (evt.target === this.#dialog) {
        this.close();
      }
    });

    this.#root.append(h('style', { textContent: CSS }), this.#dialog);
    this.#renderPayouts([]);
    this.#setTab('payouts');
  }

  #setTab(tab: LedgerTab): void {
    this.#tabPayouts.setAttribute('aria-selected', String(tab === 'payouts'));
    this.#tabScores.setAttribute('aria-selected', String(tab === 'scores'));
    this.#tabVault.setAttribute('aria-selected', String(tab === 'vault'));
    this.#payoutsPanel.hidden = tab !== 'payouts';
    this.#scoresPanel.hidden = tab !== 'scores';
    this.#vaultPanel.hidden = tab !== 'vault';
  }

  #renderPayouts(activeFavors: readonly string[]): void {
    const emeraldBonus = countFavor(activeFavors, 'emerald_felt') * EMERALD_FELT_BONUS_MULT;
    const royalTributeBonus = countFavor(activeFavors, 'royal_tribute') * ROYAL_TRIBUTE_BONUS_CHIPS;
    const heatPerExtra = getHeatPerExtraTile(activeFavors);
    const cascadeChips = getCascadeBonusChips(activeFavors);

    this.#heatRuleStrong.textContent = `+${heatPerExtra}× Mult`;
    this.#cascadeRuleStrong.textContent = `+${cascadeChips} Chips`;

    this.#payoutList.replaceChildren();
    HAND_PAYOUTS.forEach((p, idx) => {
      const isFlushFamily =
        p.key === 'FLUSH' || p.key === 'STRAIGHT_FLUSH' || p.key === 'ROYAL_FLUSH';
      const isHighTier = idx <= 5;
      const effectiveChips = isHighTier ? p.chips + royalTributeBonus : p.chips;
      const effectiveMult = isFlushFamily ? p.mult + emeraldBonus : p.mult;
      const chipsCls =
        isHighTier && royalTributeBonus > 0 ? 'chips-val chips-boosted' : 'chips-val';
      const multCls = isFlushFamily && emeraldBonus > 0 ? 'mult-val mult-boosted' : 'mult-val';

      this.#payoutList.append(
        h('div', { className: 'payout-row' }, [
          h('div', {}, [
            h('div', { className: 'payout-name', textContent: p.name }),
            h('div', { className: 'payout-desc', textContent: p.desc }),
          ]),
          h('div', { className: 'payout-math' }, [
            h('span', { className: chipsCls, textContent: String(effectiveChips) }),
            h('span', { className: 'times-op', textContent: '×' }),
            h('span', { className: multCls, textContent: `${effectiveMult}x` }),
          ]),
        ])
      );
    });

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
      const pointsChildren: (HTMLElement | Text)[] = [
        document.createTextNode(`${entry.score.toLocaleString()} Chips`),
      ];
      if (entry.isDaily) {
        pointsChildren.push(h('span', { className: 'daily-pill', textContent: 'DAILY' }));
      }

      const seedSuffix = typeof entry.seed === 'number' ? ` • ${formatSeed(entry.seed)}` : '';
      const rightChildren: HTMLElement[] = [
        h('span', { className: 'score-best-hand', textContent: entry.bestHandName }),
      ];

      if (typeof entry.seed === 'number') {
        const replayBtn = h('button', {
          type: 'button',
          className: 'btn-mini',
          textContent: 'Replay',
        });
        const entrySeed = entry.seed;
        replayBtn.addEventListener('click', () => {
          this.close();
          this.dispatchEvent(
            new CustomEvent<{ seed: number; isDaily: boolean; dailyDate?: string }>('launch-seed', {
              bubbles: true,
              composed: true,
              detail: {
                seed: entrySeed,
                isDaily: entry.isDaily === true,
                dailyDate: entry.dailyDate,
              },
            })
          );
        });
        rightChildren.push(replayBtn);
      }

      this.#scoresList.append(
        h('div', { className: 'score-row' }, [
          h('span', { className: 'score-rank', textContent: `#${idx + 1}` }),
          h('div', { className: 'score-main' }, [
            h('div', { className: 'score-points' }, pointsChildren),
            h('div', {
              className: 'score-meta',
              textContent: `Table ${entry.tableReached} • Tier ${entry.tierReached} • ${dateStr}${seedSuffix}`,
            }),
          ]),
          h('div', { className: 'score-right' }, rightChildren),
        ])
      );
    });
  }

  #renderVault(
    activeSeed: number,
    isDaily: boolean,
    dailyDate: string | undefined,
    unlockedKeys: readonly string[],
    activeCardBack: string
  ): void {
    this.#currentSeed = activeSeed;
    this.#currentIsDaily = isDaily;
    this.#currentDailyDate = dailyDate;

    const today = getDailyDateString();
    const todaySeed = formatSeed(getDailySeed(today));
    this.#activeSeedTag.textContent = isDaily
      ? `DAILY • ${formatSeed(activeSeed)}`
      : `SEED ${formatSeed(activeSeed)}`;
    this.#dailyDescEl.textContent = `Daily Table (${today}) deals identical boards & Favors for everyone using ${todaySeed}.`;

    // Card Back Selector
    this.#cardBackGrid.replaceChildren();
    for (const back of CARD_BACKS) {
      const unlocked = isCardBackUnlocked(back.id, unlockedKeys);
      const isSelected = activeCardBack === back.id;
      const swatch = h('span', { className: 'swatch', ariaHidden: 'true' });
      swatch.style.background = back.swatchBg;
      swatch.style.color = back.swatchAccent;

      const btn = h(
        'button',
        {
          type: 'button',
          className: isSelected ? 'card-back-btn active' : 'card-back-btn',
          disabled: !unlocked,
          title: back.description,
        },
        [
          swatch,
          h('div', { className: 'card-back-info' }, [
            h('div', { className: 'card-back-name', textContent: back.name }),
            h('div', {
              className: 'card-back-status',
              textContent: isSelected ? 'Active' : unlocked ? 'Select' : 'Locked',
            }),
          ]),
        ]
      );

      if (unlocked) {
        btn.addEventListener('click', () => {
          this.dispatchEvent(
            new CustomEvent<{ cardBack: CardBackId }>('select-card-back', {
              bubbles: true,
              composed: true,
              detail: { cardBack: back.id },
            })
          );
          this.#renderVault(activeSeed, isDaily, dailyDate, unlockedKeys, back.id);
        });
      }

      this.#cardBackGrid.appendChild(btn);
    }

    // Lifetime Milestones
    const unlockedCount = MILESTONES.filter(m => unlockedKeys.includes(m.key)).length;
    this.#milestonesHeaderCount.textContent = `${unlockedCount}/${MILESTONES.length}`;

    this.#milestonesList.replaceChildren();
    for (const m of MILESTONES) {
      const unlocked = unlockedKeys.includes(m.key);
      this.#milestonesList.appendChild(
        h('div', { className: unlocked ? 'milestone-row unlocked' : 'milestone-row' }, [
          h('span', { className: 'milestone-icon', textContent: m.icon, ariaHidden: 'true' }),
          h('div', { className: 'milestone-copy' }, [
            h('div', { className: 'milestone-title' }, [
              h('span', { textContent: m.name }),
              h('span', { textContent: unlocked ? '✓' : 'Locked' }),
            ]),
            h('div', { className: 'milestone-req', textContent: m.requirement }),
            h('div', { className: 'milestone-reward', textContent: m.rewardSummary }),
          ]),
        ])
      );
    }
  }

  open(options: LedgerOpenOptions): void {
    this.#renderPayouts(options.activeFavors ?? []);
    this.#renderScores(options.highScores);
    this.#renderVault(
      options.activeSeed ?? 0,
      options.isDaily === true,
      options.dailyDate,
      options.unlockedKeys ?? [],
      options.activeCardBack ?? 'emerald_classic'
    );
    this.#setTab(options.tab ?? 'payouts');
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
