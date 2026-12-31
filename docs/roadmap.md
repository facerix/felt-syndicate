# Felt Syndicate — Progress & Roadmap

**Current Checkpoint:** `v0.2.0` — Roguelike Bosses & Syndicate Favors (`https://felt-syndicate.facerix.com/`)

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

### Verification Status at Checkpoint
- `pnpm format` — clean
- `pnpm lint` — 0 warnings, 0 errors
- `pnpm typecheck` — 0 errors (`tsconfig.json` + `tsconfig.tests.json`)
- `pnpm test` — 50/50 passing
- `pnpm build` — clean output in `dist/`

---

## Pre-Deploy Checklist

1. Verify `.env` has `DEPLOY_TARGET` configured (from `.env.example`).
2. Run `pnpm build && pnpm deploy:dry-run` to inspect what `rsync` will push to `felt-syndicate.facerix.com`.
3. Run `pnpm deploy` and verify on `https://felt-syndicate.facerix.com/`:
   - Service worker registers (`sw.js`, version `0.1.0`) and caches core modules + fonts.
   - Manifest, theme color (`#071311`), and custom spade icons render cleanly on mobile and desktop.
   - First-time `<welcome-modal>` appears once and persists dismissal across reload.
   - Reloading mid-game resumes the exact board, tray, score, and RNG stream.

---

## Next Steps

### Phase 5 — Meta-Progression, Seeds & Polish
- **Seed Display & Custom Seed / Daily Table:** Surface the active run's short hex seed (e.g. `#7F3A9C`) in the Syndicate Ledger and Table Result modal, with an option to replay a seed or play a deterministic Daily Table derived from `YYYY-MM-DD`.
- **Roguelike Unlocks & Stats:** Use `DataStore`'s `UnlockRecord` to track lifetime milestones (e.g. first Royal Flush, first Tier 3 clear, boss defeats) that unlock new Favors or card backs.
- **Settings & Polish:** Persist sound mute preference inside `DataStore`'s `PreferencesRecord`, add keyboard navigation for desktop play, and bump `sw.js` `VERSION` on each production release so installed PWAs trigger the `<update-notification>` banner cleanly.
