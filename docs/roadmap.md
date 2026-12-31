# Felt Syndicate — Progress & Roadmap

**Current Checkpoint:** `v0.2.0` — Complete Roguelike PWA (Bosses, Favors, Seeds, Daily Table & Meta-Progression) (`https://felt-syndicate.facerix.com/`)

---

## Completed Milestones

### Phase 1 — Template Initialization & Brand Foundation
- **PWA Identity & Metadata:** Configured `package.json` (`felt-syndicate`, dev port `8888`), `manifest.json`, `LICENSE`, `index.html`, and `about.html` (`https://felt-syndicate.facerix.com/`, `#071311` emerald felt theme).
- **Custom Icon Suite:** Designed and generated a unified emerald-felt & gold-spade emblem across `favicon.svg`, multi-resolution `favicon.ico` (16/32/48), `favicon-96x96.png`, `apple-touch-icon.png`, `icons/icon-192x192.png`, `icons/icon512_rounded.png`, and safe-zone `icons/icon512_maskable.png`.
- **Self-Hosted Offline Typography:** Bundled latin `.woff2` subsets for `Chakra Petch`, `Inter`, and `JetBrains Mono` (~88 KB total) in `fonts/` along with `fonts/OFL.txt` (SIL Open Font License 1.1) and typography attribution on `about.html`.
- **Offline Service Workers:** Updated `sw.js`, `sw-dev.js`, `sw-core.js`, `sw-resources.js`, and `src/ServiceWorkerManager.ts` with `felt-syndicate-cache-` prefixes, `[FeltSyndicate]` logging, and explicit precaching for all compiled modules and fonts.
- **Assistant & Project Docs:** Added Felt Syndicate domain rules to `AGENTS.md` and created `CLAUDE.md`.

### Phase 2 — Core Engine, Seeded RNG & Unit Tests
- **`src/deck.ts`:** Curated 28-card deck (`8`–`A` across 4 suits), 10-tier poker payout table, card serialization, and Table/Tier progression (*The Back Room*, *The Velvet Parlor*, *The High-Roller Vault*, *The Inner Circle*).
- **`src/matchEngine.ts`:** Pure 7×7 match-3 engine supporting both **Same-Rank 3+** runs and **Stacked Runs** (longest-first unordered suited straights), L/T-shape merging with `straightCells` tracking (preventing off-suit leaks on hybrid rank+straight merges), move/deadlock detection, and gravity/refill transitions.
- **`src/pokerEvaluator.ts`:** 0–5 card poker hand evaluator with live draw previews (`3-Flush Draw`, `4-Flush Draw`, partial Pairs/Trips/Quads) and Heat multiplier scoring.
- **`src/rng.ts`:** Ported Mulberry32 PRNG (`Rng`, `mulberry32`, `RandomSource`, `generateRunSeed`) with serializable `{ seed, state }` checkpointing and `.fork(label)` substreams.
- **`src/audio.ts`:** Zero-dependency Web Audio synthesizer (`SoundEffects` / `sfx`).
- **Unit Tests (`tests/unit/`):** 42 passing tests covering `matchEngine`, `pokerEvaluator`, `deck`, `rng`, `domUtils`, and `uuid`.

### Phase 3 — Playable Felt Syndicate UI, Persistence & UX Polish
- **Web Components (`components/`):**
  - `<card-board>` — Interactive 7×7 grid with click-to-swap, touch/mouse swipe gestures, transform animations, hint pulses, match highlights, and floating score banners.
  - `<hand-tray>` — 5-card tray with live hand/draw preview, active **Heat** badge, always-visible `✕` Sleight discard affordances, **`Clear Tray (-1)`** button, and contextual Sleight guidance.
  - `<payouts-modal>` — Two-tab **Syndicate Ledger** showing all 10 hand payouts, match/Sleight rules, saved local High Scores, and a quick trigger to re-open the visual House Rules card.
  - `<table-result-modal>` — End-of-table victory / bust summary with Unused Swaps bonus, Run Total, Best Hand Played, and New Syndicate Record badge.
  - `<welcome-modal>` — First-time visual "House Rules" speakeasy card using mini four-color card demos; shown once via `DataStore` preferences.
  - `<confirmation-modal>` — Extended with `--confirmation-text` and `--confirmation-ok-color` CSS tokens for dark emerald contrast.
- **Responsive Layout (`main.css`, `index.html`, `index.ts`):**
  - Uncluttered mobile header with custom SVG icon buttons and clean room-name subtitle.
  - Single-column stack on phones (`< 840px`) transitioning to a spacious two-column felt table layout on desktop (`>= 840px`) with a larger board (`--board-max-width: 560px`).
- **Local Persistence (`src/DataStore.ts`):** Stores active run state (board, tray, score, moves, sleights, heat, and RNG `{ rngSeed, rngState }`), high score leaderboard (`HighScoreRecord`), welcome preference (`PreferencesRecord`), and a future-ready `UnlockRecord` type under `felt-syndicate-records`.

### Phase 4 — Roguelike Layer: Syndicate Bosses & Favors
- **Syndicate Boss Registry & Modifiers (`src/syndicate.ts`, `src/matchEngine.ts`, `src/pokerEvaluator.ts`):**
  - Assigned all 5 Bosses to guard every Tier finale (even tables, cycling past Table 10), surfaced via an active crimson/gold Boss strip inside the HUD (with live swap countdowns / face-down counts) and dramatic entry banners:
    - **The Pit Boss (Table 2 / Tier 1 Finale):** Immovable **House Chip** obstacle locked at center tile `(3, 3)` with obstacle-aware gravity/refill (`applyGravityAndRefill`) and non-interactive board rendering.
    - **The Croupier (Table 4 / Tier 2 Finale):** Shifts the bottom row left by 1 column every 3 swaps (`shiftRowLeft`) with wrap-around animation and automatic cascade re-checking.
    - **The Velvet Viper (Table 6 / Tier 3 Finale):** Halves Hearts & Diamonds card chips unless scored inside a Flush, Straight Flush, or Royal Flush.
    - **The Blind Dealer (Table 8 / Tier 4 Finale):** Deals the bottom two rows face-down (four-color suit glow only) until an orthogonally adjacent match flips them face-up (`flipAdjacentFaceDownCards`), with `faceDown` preserved across `DataStore` saves.
    - **The Chairman (Table 10 / Tier 5 Finale):** Boosts Table target by `+25%` and steals 1 Sleight whenever a High Card is scored.
- **Syndicate Favors & Between-Table Picker (`components/FavorPickerModal.ts`, `src/syndicate.ts`):**
  - Built `<favor-picker-modal>` presented after clearing a Table, drafting 3 distinct Favors deterministically via `state.rng.fork('favors')` (persisted in `ActiveRunRecord.pendingFavorChoices` for reload safety) alongside a preview of the upcoming Table/Boss.
  - Implemented all 5 stackable Favors (**Marked Aces**, **Quick Hands**, **Cold Deck**, **House Cut**, **Emerald Felt**), surfaced as compact active badges in the HUD and reflected dynamically inside the Syndicate Ledger (`<payouts-modal>`).
- **Offline Cache & Audio (`sw-resources.js`, `src/audio.ts`):**
  - Precached `/src/syndicate.js` and `/components/FavorPickerModal.js` in `AppCacheResources.core` and added synthesized Web Audio cues for Boss triggers, Blind Dealer card flips, and Favor claims.
- **Unit Tests (`tests/unit/syndicate.test.ts`):** Added 8 deterministic test suites (50 total passing tests) covering Boss rotation, locked-cell gravity/matching, row-shift wrap-around & cascade detection, face-down serialization & orthogonal flips, Velvet Viper red-suit penalties, deterministic Favor drafting, and stacked Favor math.

### Phase 5 — Meta-Progression, Seeds & Polish
- **Seed Display, Custom Seed & Daily Table (`src/rng.ts`, `components/PayoutsModal.ts`, `components/TableResultModal.ts`, `index.html`):**
  - Added lossless hex seed formatting (`formatSeed`, e.g. `#7F3A9C2B`), flexible seed parsing (`parseSeed` for hex tags or arbitrary passphrases), and deterministic local-date Daily Table seeding (`getDailySeed`, `getDailyDateString`).
  - Surfaced the active run seed in the footer chip, `<table-result-modal>` (with a 1-click **Replay Seed / Retry Daily** button on bust), High Scores rows (with `DAILY` badges & `Replay` triggers), and the new **Vault** tab inside `<payouts-modal>` (Copy Seed, Play Daily Table, and Custom Seed launcher).
- **Roguelike Unlocks, Card Backs & Unlockable Favors (`src/meta.ts`, `src/DataStore.ts`, `src/syndicate.ts`):**
  - Wired `DataStore`'s `UnlockRecord` to 6 lifetime milestones (*Pit Breaker*, *High Roller*, *On Fire*, *Vault Cracker*, *Royal Syndicate*, *Underboss*) with mid-run unlock banners.
  - Added 5 neo-noir **Card Back Themes** (*Emerald Felt*, *Brass Filigree*, *Velvet Crimson*, *Midnight Gold*, *Obsidian Spade*) selectable in the Vault and applied live to `<card-board>` and `<hand-tray>`.
  - Added 3 milestone-gated **Unlockable Favors** (**Double Down**, **Loaded Dice**, **Royal Tribute**) that automatically join the between-table draft pool once unlocked.
- **Settings, Keyboard Play & Release Bump (`components/CardBoard.ts`, `index.ts`, `sw.js`, `sw-dev.js`, `package.json`):**
  - Persisted sound mute and selected card back inside `DataStore`'s `PreferencesRecord`.
  - Added full desktop keyboard controls: `Arrow` / `WASD` cursor movement & directional swap on `<card-board>`, `Enter`/`Space` select, `Escape` clear, `1`–`5` Hand Tray Sleights, `H` Hint, `M` Mute, and `L` Ledger.
  - Bumped `package.json` and `sw.js` `VERSION` to `0.2.0` (`0.2.0-dev` in `sw-dev.js`) and added `/src/meta.js` to `sw-resources.js` so installed PWAs cleanly trigger `<update-notification>`.
- **Unit Tests (`tests/unit/meta.test.ts`):** Added 5 deterministic test suites (55 total passing tests) covering seed parsing/formatting, Daily Table determinism, milestone unlock evaluators, card back gating, and unlockable Favor drafting/stacking.

### Verification Status at Checkpoint
- `pnpm format` — clean
- `pnpm lint` — 0 warnings, 0 errors
- `pnpm typecheck` — 0 errors (`tsconfig.json` + `tsconfig.tests.json`)
- `pnpm test` — 55/55 passing
- `pnpm build` — clean output in `dist/`

---

## Pre-Deploy Checklist

1. Verify `.env` has `DEPLOY_TARGET` configured (from `.env.example`).
2. Run `pnpm build && pnpm deploy:dry-run` to inspect what `rsync` will push to `felt-syndicate.facerix.com`.
3. Run `pnpm deploy` and verify on `https://felt-syndicate.facerix.com/`:
   - Service worker registers (`sw.js`, version `0.2.0`) and triggers `<update-notification>` on existing installs.
   - Manifest, theme color (`#071311`), and custom spade icons render cleanly on mobile and desktop.
   - First-time `<welcome-modal>` appears once and persists dismissal across reload.
   - Reloading mid-game resumes the exact board, tray, score, active Favors, pending Favor draft, mute state, card back, and RNG stream.

---

## Future Ideas (Post-v0.2.0)
- **Daily Leaderboard & Shareable Run Card:** Copy a spoiler-free emoji summary of a Daily Table run (seed, tables cleared, best poker hand, total Chips).
- **Endless Ascension Stakes:** Optional difficulty modifiers unlocked after defeating The Chairman (e.g. shorter swap budgets or stacked dual-Boss tables).
- **Animated Poker Chip Tally & Particle Polish:** Subtle WebGL/Canvas chip burst when hitting Straight Flush or Royal Flush.
