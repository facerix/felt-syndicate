# Felt Syndicate — Antigravity Project Handoff

Use this document to spin up **Felt Syndicate** as a new workspace in **Google Antigravity** (App, IDE, or CLI) with full context from our prototyping and naming session.

---

## 1. Quick Setup (3 Steps)

1. **Create a new local folder** (e.g., `felt-syndicate/`) and export/save two files from this chat into it:
   * `index.html` (the working single-file browser prototype)
   * `ANTIGRAVITY_HANDOFF.md` (this file)
2. **Open the folder in Antigravity** (as a new workspace in Antigravity App or Antigravity IDE).
3. *(Optional)* Add the **Workspace Rule** in Section 4 to `.agents/rules/felt-syndicate.md` so every agent turn preserves the game's core rules and visual identity.
4. **Paste the Kickoff Prompt** from Section 5 into the Antigravity agent panel to start building.

---

## 2. Project Summary & Decisions Made

* **Title:** **Felt Syndicate** *(verified clear across iOS App Store, Google Play, and web game portals; pivoted from "Flush Royale", "Felted", and "Felt Club" due to existing app collisions).*
* **Genre:** Match-3 × Poker Hand-Builder Roguelike (inspired by *Bejeweled* / *Poker Pop* meets *Balatro*).
* **Theme & Tone:** Neo-noir underground speakeasy card cartel. Dark emerald felt (`#071311`), brass/gold accents (`#fbbf24`), crisp four-color pro poker deck (Spades slate/white, Hearts crimson, Diamonds amber, Clubs emerald), and synthesized Web Audio sound effects.

### Core Gameplay Loop (Already Implemented in `index.html`)
* **Board:** 7×7 interactive grid supporting both click-to-swap and mouse/touch swipe controls, smooth CSS transform gravity/refill, cascade detection, Hint, Shuffle (`-1 Swap`), and automatic deadlock reshuffling.
* **Curated 28-Card Deck:** Ranks `8` through `A` across 4 suits (`7 × 4 = 28`) to keep hand density high so Straights, Flushes, Full Houses, and Four-of-a-Kinds occur frequently.
* **Dual Match-3+ Detection Rules:**
  1. **Same Rank:** 3+ contiguous horizontal/vertical cards of the same rank (e.g., `Q♠ Q♥ Q♦`) clear and send **1 representative card** to the 5-card Hand Tray.
  2. **Unordered Suited Straight ("Stacked Run"):** 3+ contiguous cards of the **same suit** whose ranks form a consecutive sequence in **any order** (e.g., `9♠-10♠-J♠`, `10♠-9♠-J♠`, `9♠-J♠-10♠`)—validated via distinct ranks where `maxRank - minRank === length - 1` (scanned longest-first from 7 down to 3). Sends **all matched straight cards** (sorted by rank) into the Hand Tray.
* **5-Card Poker Hand Tray:**
  * Displays a live hand/draw preview badge as cards fly in.
  * Automatically scores when 5 cards fill the tray: `Score = (Hand Base Chips + Sum of Card Values) × (Hand Mult + Banked Bonus Mult)`.
  * **4+ Tile Matches:** Bank `+2×` Mult per extra tile toward the next scored hand.
  * **Cascades:** Chain reactions award `+150` instant Chips per cascade step.
* **Tactical Mulligans:** Players can click any individual card in the tray (or use **Trash Hand**) to spend 1 Mulligan and sculpt a stronger 5-card hand.
* **Progression:** Escalating Blinds/Antes (`BLIND_CONFIGS`) with target chip goals, Swap limits, and Mulligan counts.

---

## 3. Planned Roadmap (Narrative & Roguelike Layer)

1. **Rebrand UI to Felt Syndicate:**
   * Update branding/header from *Flush & Match* to **Felt Syndicate**.
   * Reframe UI terms: Blinds/Antes → **Tables / Tiers** (*The Back Room*, *The Velvet Parlor*, *The High-Roller Vault*), Mulligans → **Sleights**, 4+ Banked Mult → **Heat**, Unordered Suited Straight → **Stacked Run**.
2. **Syndicate Bosses (Table Modifiers):**
   * *The Pit Boss:* Locked "House Chip" obstacle in the center tile.
   * *The Croupier:* Shifts the bottom row left by 1 column every 3 swaps.
   * *The Velvet Viper:* Hearts & Diamonds pay half chips unless scored in a Flush.
   * *The Blind Dealer:* Bottom two rows start face-down (suit glow only) until an adjacent match flips them.
   * *The Chairman:* High target; steals 1 Sleight if you score a High Card.
3. **Syndicate Favors (Between-Table Roguelike Perks):**
   * Pick 1 of 3 perks between Tables (e.g., *Marked Aces*, *Quick Hands*, *Cold Deck*, *House Cut*, *Emerald Felt*).
4. **Architecture Upgrade (Optional in Antigravity):**
   * Split the monolithic `index.html` into a clean Vite + TypeScript (or modular ES modules) project with unit tests for `findAllMatches` (especially unordered suited straights and L/T-shape merges) and `evaluatePokerHand`.

---

## 4. Recommended Antigravity Workspace Rule

Save this under `.agents/rules/felt-syndicate.md` inside your workspace:

```markdown
# Felt Syndicate — Project Rules
- Preserve the curated 28-card deck (Ranks 8–A, 4 suits) and the four-color high-contrast suit palette (Spades: #e2e8f0, Hearts: #fb7185, Diamonds: #fbbf24, Clubs: #34d399).
- Match detection MUST support both Same-Rank 3+ runs AND Unordered Suited Straights (3+ contiguous same-suit tiles with distinct ranks where maxRank - minRank === length - 1, scanned longest-first).
- Keep the visual aesthetic grounded in dark emerald felt (#071311), brass/gold highlights (#fbbf24), and neo-noir speakeasy typography.
- Whenever modifying `findAllMatches` or `evaluatePokerHand`, write or update unit tests covering unordered straights, overlapping L/T matches, and all 10 poker hand tiers.
```

---

## 5. Copy-Paste Kickoff Prompt for Antigravity

> **Prompt:**
> Read `ANTIGRAVITY_HANDOFF.md` and inspect `index.html` in this workspace. This is our playable prototype for **Felt Syndicate**, a match-3 poker hand-building roguelike.
>
> Please create an implementation plan to:
> 1. Migrate `index.html` into a clean Vite + TypeScript project structure (separating board/match engine, poker evaluator, Web Audio synth, and UI/renderer) while keeping the game 100% playable in the browser.
> 2. Add unit tests for the match detection engine (especially unordered suited straights like `9-J-10`) and poker hand evaluator.
> 3. Rebrand the UI from *Flush & Match* to **Felt Syndicate** (Tables/Tiers, Sleights, Heat, Stacked Runs) and implement our first two **Syndicate Boss** modifiers (*The Pit Boss* and *The Croupier*) plus the between-table **Syndicate Favors** perk picker.
>
> Show me the plan first before editing files.