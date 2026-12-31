/**
 * FavorPickerModal Web Component (<favor-picker-modal>)
 * Between-table 1-of-3 Syndicate Favor perk picker, drafted deterministically
 * from the run's forked RNG stream. Previews the upcoming Table & Boss so
 * players can make tactical roguelike choices.
 */

import { countFavor } from '/src/syndicate.js';
import type { BossDefinition, FavorDefinition, FavorId } from '/src/syndicate.js';
import { h } from '/src/domUtils.js';

export interface FavorPickerOptions {
  readonly choices: readonly FavorDefinition[];
  readonly ownedFavors: readonly string[];
  readonly nextTableNumber: number;
  readonly nextTierName: string;
  readonly nextBoss: BossDefinition | null;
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
  max-height: 92dvh;
  margin: auto;
  padding: 20px 18px 18px;
  border: 2px solid rgba(251, 191, 36, 0.72);
  border-radius: 18px;
  background: linear-gradient(165deg, #0f2924 0%, #081714 100%);
  color: #f1f5f9;
  box-shadow: 0 28px 64px rgba(0, 0, 0, 0.82);
  font-family: var(--font-ui, 'Inter', sans-serif);
  overflow-y: auto;
}

dialog::backdrop {
  background: rgba(3, 10, 9, 0.86);
  backdrop-filter: blur(5px);
}

.header {
  text-align: center;
  margin-bottom: 14px;
}

.eyebrow {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.16);
  border: 1px solid rgba(251, 191, 36, 0.52);
  color: #fcd34d;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin-bottom: 6px;
}

.title {
  margin: 0;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 1.45rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #ffffff;
}

.subtitle {
  margin: 4px 0 0;
  font-size: 0.76rem;
  color: #94a3b8;
}

.choices-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 14px;
}

.favor-card {
  width: 100%;
  display: grid;
  grid-template-columns: 48px 1fr auto;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 14px;
  border: 1.5px solid #234c45;
  background: linear-gradient(155deg, rgba(18, 43, 38, 0.96) 0%, rgba(9, 23, 20, 0.96) 100%);
  color: #f1f5f9;
  text-align: left;
  cursor: pointer;
  font-family: inherit;
  transition:
    transform 0.14s ease,
    border-color 0.15s ease,
    box-shadow 0.15s ease,
    background 0.15s ease;
}

.favor-card:hover,
.favor-card:focus-visible {
  border-color: #fbbf24;
  background: linear-gradient(155deg, rgba(30, 56, 46, 0.98) 0%, rgba(12, 31, 27, 0.98) 100%);
  box-shadow:
    0 10px 24px rgba(0, 0, 0, 0.45),
    0 0 0 1px rgba(251, 191, 36, 0.35);
  transform: translateY(-2px);
  outline: none;
}

.favor-card:active {
  transform: scale(0.99);
}

.favor-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: rgba(6, 17, 15, 0.92);
  border: 1.5px solid rgba(251, 191, 36, 0.42);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 1.2rem;
  font-weight: 700;
  color: #fcd34d;
  flex-shrink: 0;
}

.favor-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.favor-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.favor-name {
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.98rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: #ffffff;
}

.stack-pill {
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(52, 211, 153, 0.16);
  border: 1px solid rgba(52, 211, 153, 0.5);
  color: #6ee7b7;
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-size: 0.65rem;
  font-weight: 700;
}

.favor-effect {
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-size: 0.72rem;
  font-weight: 700;
  color: #fcd34d;
}

.favor-desc {
  font-size: 0.74rem;
  line-height: 1.38;
  color: #cbd5e1;
}

.favor-flavor {
  font-size: 0.68rem;
  font-style: italic;
  color: #64748b;
}

.favor-cta {
  padding: 6px 10px;
  border-radius: 9px;
  background: rgba(251, 191, 36, 0.14);
  border: 1px solid rgba(251, 191, 36, 0.45);
  color: #fcd34d;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
}

.favor-card:hover .favor-cta,
.favor-card:focus-visible .favor-cta {
  background: #fbbf24;
  color: #071311;
}

.next-table-box {
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(6, 16, 14, 0.9);
  border: 1px solid #1b3f38;
  font-size: 0.74rem;
  line-height: 1.4;
  color: #94a3b8;
}

.next-table-box.is-boss {
  background: linear-gradient(135deg, rgba(66, 14, 24, 0.55) 0%, rgba(18, 12, 16, 0.9) 100%);
  border-color: rgba(251, 113, 133, 0.55);
  color: #fecdd3;
}

.next-heading {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-display, 'Chakra Petch', sans-serif);
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #a7f3d0;
  margin-bottom: 2px;
}

.next-table-box.is-boss .next-heading {
  color: #fb7185;
}

.next-boss-pill {
  padding: 1px 6px;
  border-radius: 5px;
  background: rgba(251, 113, 133, 0.22);
  border: 1px solid rgba(251, 113, 133, 0.55);
  color: #fda4af;
  font-size: 0.64rem;
}

@media (max-width: 400px) {
  .favor-card {
    grid-template-columns: 42px 1fr;
  }

  .favor-cta {
    grid-column: 1 / -1;
    text-align: center;
  }
}
`;

export class FavorPickerModal extends HTMLElement {
  #root: ShadowRoot;
  #dialog: HTMLDialogElement;
  #choicesList: HTMLDivElement;
  #nextTableBox: HTMLDivElement;

  constructor() {
    super();
    this.#root = this.attachShadow({ mode: 'open' });

    this.#choicesList = h('div', { className: 'choices-list' });
    this.#nextTableBox = h('div', { className: 'next-table-box' });

    this.#dialog = h('dialog', { ariaLabel: 'Choose a Syndicate Favor' }, [
      h('div', { className: 'header' }, [
        h('span', { className: 'eyebrow', textContent: 'Syndicate Favor' }),
        h('h2', { className: 'title', textContent: 'CHOOSE YOUR EDGE' }),
        h('p', {
          className: 'subtitle',
          textContent: 'Pick 1 perk for the rest of this run • Favors stack',
        }),
      ]),
      this.#choicesList,
      this.#nextTableBox,
    ]);

    // Prevent Escape from leaving the user stranded between tables
    this.#dialog.addEventListener('cancel', evt => {
      evt.preventDefault();
    });

    this.#root.append(h('style', { textContent: CSS }), this.#dialog);
  }

  open(options: FavorPickerOptions): void {
    this.#choicesList.replaceChildren();

    for (const favor of options.choices) {
      const ownedCount = countFavor(options.ownedFavors, favor.id);
      const titleChildren: HTMLElement[] = [
        h('span', { className: 'favor-name', textContent: favor.name }),
      ];
      if (ownedCount > 0) {
        titleChildren.push(
          h('span', {
            className: 'stack-pill',
            textContent: `×${ownedCount} → ×${ownedCount + 1}`,
          })
        );
      }

      const cardBtn = h(
        'button',
        {
          type: 'button',
          className: 'favor-card',
          dataset: { favorId: favor.id },
        },
        [
          h('div', { className: 'favor-icon', textContent: favor.icon, ariaHidden: 'true' }),
          h('div', { className: 'favor-copy' }, [
            h('div', { className: 'favor-title-row' }, titleChildren),
            h('div', { className: 'favor-effect', textContent: favor.shortEffect }),
            h('div', { className: 'favor-desc', textContent: favor.description }),
            h('div', { className: 'favor-flavor', textContent: favor.flavor }),
          ]),
          h('span', { className: 'favor-cta', textContent: 'Claim' }),
        ]
      );

      cardBtn.addEventListener('click', () => {
        this.close();
        this.dispatchEvent(
          new CustomEvent<{ favorId: FavorId }>('favor-selected', {
            bubbles: true,
            composed: true,
            detail: { favorId: favor.id },
          })
        );
      });

      this.#choicesList.appendChild(cardBtn);
    }

    this.#nextTableBox.replaceChildren();
    this.#nextTableBox.classList.toggle('is-boss', options.nextBoss !== null);

    if (options.nextBoss) {
      this.#nextTableBox.append(
        h('div', { className: 'next-heading' }, [
          h('span', { className: 'next-boss-pill', textContent: 'BOSS TABLE' }),
          h('span', {
            textContent: `Table ${options.nextTableNumber} • ${options.nextBoss.icon} ${options.nextBoss.name}`,
          }),
        ]),
        h('div', { textContent: options.nextBoss.description })
      );
    } else {
      this.#nextTableBox.append(
        h('div', {
          className: 'next-heading',
          textContent: `Up Next • Table ${options.nextTableNumber} (${options.nextTierName})`,
        }),
        h('div', { textContent: 'Standard Syndicate table — no active Boss modifier.' })
      );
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

customElements.define('favor-picker-modal', FavorPickerModal);

declare global {
  interface HTMLElementTagNameMap {
    'favor-picker-modal': FavorPickerModal;
  }
}
