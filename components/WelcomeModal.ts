/**
 * WelcomeModal Web Component (<welcome-modal>)
 * First-time visual "House Rules" speakeasy card that explains Same-Rank matches,
 * Stacked Runs (unordered suited straights), the 5-card Hand Tray, Sleights, and Heat
 * in a few scannable seconds.
 */

import { h } from '/src/domUtils.js';

const CSS = `
:host {
  display: contents;
}

* {
  box-sizing: border-box;
}

dialog {
  width: min(420px, calc(100vw - 24px));
  max-height: 90dvh;
  margin: auto;
  padding: 0;
  border: 2px solid rgba(251, 191, 36, 0.65);
  border-radius: 20px;
  background: linear-gradient(165deg, #0f2823 0%, #071412 100%);
  color: #f1f5f9;
  box-shadow: 0 28px 70px rgba(0, 0, 0, 0.8);
  font-family: var(--font-ui, 'Inter', sans-serif);
  overflow: hidden;
}

dialog[open] {
  display: flex;
  flex-direction: column;
}

dialog::backdrop {
  background: rgba(3, 10, 9, 0.82);
  backdrop-filter: blur(5px);
}

.hero {
  padding: 20px 20px 14px;
  text-align: center;
  border-bottom: 1px solid rgba(26, 62, 55, 0.9);
  background: radial-gradient(circle at 50% 0%, rgba(251, 191, 36, 0.14) 0%, transparent 72%);
}

.hero-emblem {
  width: 52px;
  height: 52px;
  margin: 0 auto 8px;
  display: block;
  filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.5));
}

.kicker {
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #34d399;
}

.title {
  margin: 3px 0 4px;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 1.45rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #ffffff;
}

.title span {
  color: #fbbf24;
}

.tagline {
  margin: 0;
  font-size: 0.78rem;
  color: #94a3b8;
}

.body {
  padding: 14px 18px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
}

.rule-card {
  background: rgba(6, 17, 15, 0.88);
  border: 1px solid #1a3e37;
  border-radius: 13px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.rule-card.highlight-cyan {
  border-color: rgba(56, 189, 248, 0.45);
  background: linear-gradient(155deg, rgba(12, 37, 44, 0.65) 0%, rgba(6, 17, 15, 0.92) 100%);
}

.rule-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.rule-title {
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.84rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #fcd34d;
  text-transform: uppercase;
}

.rule-card.highlight-cyan .rule-title {
  color: #7dd3fc;
}

.rule-pill {
  font-size: 0.66rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.14);
  border: 1px solid rgba(251, 191, 36, 0.4);
  color: #fde68a;
  white-space: nowrap;
}

.rule-card.highlight-cyan .rule-pill {
  background: rgba(56, 189, 248, 0.15);
  border-color: rgba(56, 189, 248, 0.45);
  color: #bae6fd;
}

.demo-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.mini-cards {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}

.mini-card {
  width: 34px;
  height: 42px;
  border-radius: 7px;
  background: linear-gradient(155deg, #172e2b 0%, #0e1e1c 100%);
  border: 1.5px solid #2b544d;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 0 #040b0a;
  position: relative;
}

.mini-card.cyan-border {
  border-color: rgba(56, 189, 248, 0.65);
}

.mini-card.sleight-demo {
  border-color: rgba(251, 113, 133, 0.7);
}

.mini-card.sleight-demo::after {
  content: '✕';
  position: absolute;
  top: -5px;
  right: -5px;
  width: 14px;
  height: 14px;
  border-radius: 999px;
  background: #e11d48;
  color: #ffffff;
  font-size: 8px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mini-rank {
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-weight: 700;
  font-size: 0.85rem;
  line-height: 1;
}

.mini-suit {
  font-size: 0.75rem;
  line-height: 1;
  margin-top: 1px;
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

.rule-desc {
  margin: 0;
  font-size: 0.74rem;
  line-height: 1.4;
  color: #cbd5e1;
}

.rule-desc strong {
  color: #ffffff;
}

.footer-tips {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 0.7rem;
  color: #94a3b8;
  padding-top: 2px;
}

.tip-tag {
  color: #fcd34d;
  font-weight: 700;
}

.btn-play {
  width: 100%;
  margin-top: 2px;
  padding: 12px 16px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(90deg, #fbbf24 0%, #f59e0b 100%);
  color: #071311;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 1.02rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(245, 158, 11, 0.3);
  transition: filter 0.15s ease, transform 0.1s ease;
}

.btn-play:hover {
  filter: brightness(1.08);
}

.btn-play:active {
  transform: scale(0.98);
}
`;

function miniCard(rank: string, suit: string, suitClass: string, extraClass = ''): HTMLDivElement {
  return h('div', { className: `mini-card ${extraClass}`.trim() }, [
    h('span', { className: `mini-rank ${suitClass}`, textContent: rank }),
    h('span', { className: `mini-suit ${suitClass}`, textContent: suit }),
  ]);
}

export class WelcomeModal extends HTMLElement {
  #root: ShadowRoot;
  #dialog: HTMLDialogElement;

  constructor() {
    super();
    this.#root = this.attachShadow({ mode: 'open' });

    const btnPlay = h('button', {
      type: 'button',
      className: 'btn-play',
      textContent: 'Deal Me In',
    });
    btnPlay.addEventListener('click', () => this.#dismiss());

    this.#dialog = h('dialog', { ariaLabel: 'Welcome to Felt Syndicate — House Rules' }, [
      h('div', { className: 'hero' }, [
        h('img', {
          src: '/favicon.svg',
          alt: '',
          className: 'hero-emblem',
          width: 52,
          height: 52,
        }),
        h('div', { className: 'kicker', textContent: 'House Rules' }),
        h('h2', { className: 'title' }, [
          document.createTextNode('FELT '),
          h('span', { textContent: 'SYNDICATE' }),
        ]),
        h('p', {
          className: 'tagline',
          textContent: 'Swap cards to deal 5-card poker hands and beat the Table goal.',
        }),
      ]),

      h('div', { className: 'body' }, [
        // Rule 1: Same Rank
        h('div', { className: 'rule-card' }, [
          h('div', { className: 'rule-top' }, [
            h('span', { className: 'rule-title', textContent: '1. Same Rank' }),
            h('span', { className: 'rule-pill', textContent: '+1 Card to Tray' }),
          ]),
          h('div', { className: 'demo-row' }, [
            h('div', { className: 'mini-cards', ariaHidden: 'true' }, [
              miniCard('Q', '♠', 'suit-spades'),
              miniCard('Q', '♥', 'suit-hearts'),
              miniCard('Q', '♦', 'suit-diamonds'),
            ]),
            h('p', { className: 'rule-desc' }, [
              document.createTextNode('Match 3+ of the '),
              h('strong', { textContent: 'same rank' }),
              document.createTextNode(' in a row or column to send 1 card to your tray.'),
            ]),
          ]),
        ]),

        // Rule 2: Stacked Run
        h('div', { className: 'rule-card highlight-cyan' }, [
          h('div', { className: 'rule-top' }, [
            h('span', { className: 'rule-title', textContent: '2. Stacked Run' }),
            h('span', { className: 'rule-pill', textContent: '+All Cards to Tray' }),
          ]),
          h('div', { className: 'demo-row' }, [
            h('div', { className: 'mini-cards', ariaHidden: 'true' }, [
              miniCard('9', '♠', 'suit-spades', 'cyan-border'),
              miniCard('J', '♠', 'suit-spades', 'cyan-border'),
              miniCard('10', '♠', 'suit-spades', 'cyan-border'),
            ]),
            h('p', { className: 'rule-desc' }, [
              document.createTextNode('Match 3+ '),
              h('strong', { textContent: 'same-suit consecutive' }),
              document.createTextNode(' cards in '),
              h('strong', { textContent: 'any order' }),
              document.createTextNode(' to deal the entire run!'),
            ]),
          ]),
        ]),

        // Rule 3: Score & Sleights
        h('div', { className: 'rule-card' }, [
          h('div', { className: 'rule-top' }, [
            h('span', { className: 'rule-title', textContent: '3. Score & Sleights' }),
            h('span', { className: 'rule-pill', textContent: 'Auto-Scores at 5' }),
          ]),
          h('div', { className: 'demo-row' }, [
            h('div', { className: 'mini-cards', ariaHidden: 'true' }, [
              miniCard('A', '♣', 'suit-clubs'),
              miniCard('8', '♦', 'suit-diamonds', 'sleight-demo'),
            ]),
            h('p', { className: 'rule-desc' }, [
              document.createTextNode('Tap any '),
              h('strong', { textContent: '✕ tray card' }),
              document.createTextNode(' (or Clear Tray) to spend '),
              h('strong', { textContent: '1 Sleight' }),
              document.createTextNode(' and sculpt a bigger poker hand.'),
            ]),
          ]),
        ]),

        h('div', { className: 'footer-tips' }, [
          h('span', {}, [
            h('span', { className: 'tip-tag', textContent: 'Heat: ' }),
            document.createTextNode('4+ matches bank +2× Mult per extra card'),
          ]),
          h('span', { ariaHidden: 'true', textContent: '•' }),
          h('span', {}, [
            h('span', { className: 'tip-tag', textContent: 'Deck: ' }),
            document.createTextNode('8 through Ace'),
          ]),
        ]),

        btnPlay,
      ]),
    ]);

    // Dismiss cleanly on backdrop click or Escape
    this.#dialog.addEventListener('click', evt => {
      if (evt.target === this.#dialog) {
        this.#dismiss();
      }
    });
    this.#dialog.addEventListener('close', () => {
      this.dispatchEvent(new CustomEvent('welcome-dismissed', { bubbles: true, composed: true }));
    });

    this.#root.append(h('style', { textContent: CSS }), this.#dialog);
  }

  #dismiss(): void {
    if (this.#dialog.open) {
      this.#dialog.close();
    }
  }

  open(): void {
    if (!this.#dialog.open) {
      this.#dialog.showModal();
    }
  }
}

customElements.define('welcome-modal', WelcomeModal);

declare global {
  interface HTMLElementTagNameMap {
    'welcome-modal': WelcomeModal;
  }
}
