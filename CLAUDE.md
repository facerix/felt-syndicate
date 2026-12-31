# CLAUDE.md

**Felt Syndicate** is a neo-noir match-3 poker hand-builder roguelike Progressive Web App built with vanilla TypeScript, Web Components, and Service Workers (no frameworks, no bundler).

## Domain Rules

- **Curated 28-Card Deck:** Ranks `8`–`A` across 4 suits (`♠` `#e2e8f0`, `♥` `#fb7185`, `♦` `#fbbf24`, `♣` `#34d399`).
- **Board:** 7×7 grid with click-to-swap and swipe controls, gravity/refill, cascade combos (`+150` instant Chips per cascade step), Hint, Shuffle (`-1 Swap`), and automatic deadlock reshuffling.
- **Dual Match-3+ Detection (`src/matchEngine.ts`):**
  1. **Same Rank:** 3+ contiguous horizontal/vertical cards of the same rank clear and send **1 representative card** to the 5-card Hand Tray.
  2. **Stacked Run (Unordered Suited Straight):** 3+ contiguous same-suit cards with distinct ranks where `maxRank - minRank === length - 1` (scanned longest-first) clear and send **all matched straight cards** (sorted by rank) into the Hand Tray.
- **5-Card Poker Hand Tray (`src/pokerEvaluator.ts`):** Auto-scores at 5 cards: `Score = (Hand Base Chips + Sum of Card Chips) × (Hand Mult + Banked Heat)`.
- **Terminology:** Tables / Tiers (*The Back Room*, *The Velvet Parlor*, *The High-Roller Vault*), **Sleights** (mulligans/discards), **Heat** (banked `+2×` mult per extra tile on 4+ matches), **Stacked Runs** (unordered suited straights).
- **Theme:** Dark emerald felt (`#071311`), deep panel (`#0c1f1c`), brass/gold accents (`#fbbf24`), self-hosted `Chakra Petch`, `Inter`, and `JetBrains Mono` in `fonts/`.
- **Persistence:** In-progress run state and high scores live in `DataStore` (`localStorage` key `felt-syndicate-records`).

## Coding Standards

- `tsc` compiles source to `dist/` with `strict: true`, `verbatimModuleSyntax: true`, `moduleResolution: "bundler"`.
- App imports use absolute paths with `.js` extensions (e.g. `import { h } from '/src/domUtils.js'`). Test files in `tests/` use relative paths with `.ts` extensions.
- Always use `h()` from `/src/domUtils.js` — never `document.createElement` directly.
- Never bypass `DataStore` for persistent data operations.
- Every Web Component in `components/` pairs `customElements.define('tag-name', ClassName)` with an adjacent `declare global { interface HTMLElementTagNameMap { 'tag-name': ClassName } }` block.
- Whenever modifying `findAllMatches` or `evaluatePokerHand`, update unit tests covering unordered suited straights, overlapping L/T matches, and all 10 poker hand tiers.

## Development

- `pnpm start` — `tsc --watch` + asset-copy watcher + `live-server` on port `8888`
- `pnpm test` — `pnpm typecheck` + `node --test` on `tests/**/*.test.ts`
- `pnpm format` / `pnpm lint` / `pnpm build`
