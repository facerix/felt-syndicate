# AGENTS.md

Agent-specific guidance for **Felt Syndicate**. See [README.md](README.md) for project overview, architecture, and coding standards.

## Felt Syndicate Domain & Visual Rules

**Felt Syndicate** is a neo-noir match-3 × poker hand-builder roguelike PWA.

- **Curated 28-Card Deck:** Ranks `8` through `A` across 4 suits (`7 × 4 = 28`) to keep hand density high so Straights, Flushes, Full Houses, and Four-of-a-Kinds occur frequently.
- **Four-Color High-Contrast Suit Palette:**
  - Spades (`♠`): `#e2e8f0`
  - Hearts (`♥`): `#fb7185`
  - Diamonds (`♦`): `#fbbf24`
  - Clubs (`♣`): `#34d399`
- **Visual Aesthetic:** Dark emerald felt (`#071311`), deep panel green (`#0c1f1c`), brass/gold highlights (`#fbbf24`), and self-hosted neo-noir typography (`Chakra Petch`, `Inter`, `JetBrains Mono` in `fonts/`).
- **Terminology:**
  - Progression: **Tables / Tiers** (*The Back Room*, *The Velvet Parlor*, *The High-Roller Vault*)
  - Tactical Discards/Mulligans: **Sleights**
  - Banked 4+ Match Bonus Mult: **Heat** (`+2×` per extra tile above 3)
  - Unordered Suited Straight: **Stacked Run**
- **Dual Match-3+ Detection Rules:**
  1. **Same Rank:** 3+ contiguous horizontal/vertical cards of the same rank send **1 representative card** to the 5-card Hand Tray.
  2. **Stacked Run (Unordered Suited Straight):** 3+ contiguous cards of the **same suit** with distinct ranks forming a consecutive sequence in **any order** (`maxRank - minRank === length - 1`, scanned longest-first). Sends **all matched straight cards** (sorted by rank) into the Hand Tray.
- **Hand Scoring:** Auto-scores when 5 cards fill the tray: `Score = (Hand Base Chips + Sum of Card Values) × (Hand Mult + Banked Heat)`. Cascades award `+150` instant Chips per cascade step beyond the first.
- **Testing Rule:** Whenever modifying `findAllMatches` or `evaluatePokerHand`, write or update unit tests covering unordered suited straights, overlapping L/T matches, and all 10 poker hand tiers.
- **Persistence:** Store in-progress run state and high scores via `DataStore` (`felt-syndicate-records` key in `localStorage`).

## TypeScript

The project is TypeScript, compiled with `tsc` (no bundler) to `dist/`. `live-server` serves `dist/` as the web root on port `8888` in dev (`https://felt-syndicate.facerix.com/` in prod). Key conventions:

- `moduleResolution: "bundler"`, `strict: true`, `verbatimModuleSyntax: true`
- **Import specifiers use `.js`**, not `.ts` — they refer to the compiled output the browser loads (e.g. `import { h } from '/src/domUtils.js'`). The TS compiler resolves the `.ts` source. The one exception: files under `tests/` import `.ts` directly so `node --test` can run them without a build step.
- Cross-cutting ambient types (the window-scoped `serviceWorkerManager`, custom `WindowEventMap` entries) live in `src/globals.d.ts`. Per-component `HTMLElementTagNameMap` augmentations live in each component's own `.ts` file, right next to the `customElements.define()` call, so the registration and its type entry can't drift apart.

## Critical Patterns

### DataStore
```typescript
import DataStore from '/src/DataStore.js';

DataStore.addEventListener('change', evt => {
  const { changeType, items } = (evt as CustomEvent).detail;
  // changeType: "init" | "add" | "update" | "delete"
});

const items = DataStore.items;
DataStore.updateItem(item);
```

### DOM Creation
```typescript
import { h } from '/src/domUtils.js';

// Always use h() — never createElement directly.
// h() is generic over the tag name, so the return type is HTMLDivElement here.
const el = h('div', { className: 'foo', id: '123' }, [child1, child2]);

// h() doesn't allow inline dataset manipulation, do it using the JS APIs
el.dataset.id = '456';
```

### Web Components
- `/components/` directory
- Shadow DOM, `<style>` tag, kebab-case tags
- At the bottom of the component file, do **both** in sequence:
  ```typescript
  customElements.define('foo-bar', FooBar);

  declare global {
    interface HTMLElementTagNameMap {
      'foo-bar': FooBar;
    }
  }
  ```
  The augmentation block is what makes `document.querySelector('foo-bar')` return `FooBar | null` instead of generic `Element | null`. Keeping it adjacent to the `define()` call prevents drift.

## Important Files

| File | Purpose |
|------|---------|
| `src/DataStore.ts` | Central data store (localStorage) |
| `src/domUtils.ts` | `h()` helper, `isDevelopmentMode()` |
| `src/ServiceWorkerManager.ts` | Service worker lifecycle |
| `src/uuid.ts` | Thin wrapper over `crypto.randomUUID()` |
| `src/globals.d.ts` | Cross-cutting ambient types (`Window.serviceWorkerManager`, `WindowEventMap` for SW events). Per-component tag-name-map entries live in each component file. |
| `sw-core.js` | Shared service worker logic (hand-authored JS, not compiled) |
| `sw.js` | Production service worker (hand-authored JS) |
| `sw-dev.js` | Development service worker (hand-authored JS) |
| `tsconfig.json` | Build config |
| `tsconfig.tests.json` | Type-check-only config for `tests/` |
| `scripts/copy-assets.mjs` | Copies static files into `dist/` |

## Event Reference

```
DataStore ('change' event)
  └── detail: { changeType, items, affectedRecords }
      └── changeType: 'init' | 'add' | 'update' | 'delete'

Window (dispatched by ServiceWorkerManager — typed in src/globals.d.ts)
  ├── 'sw-update-available'  → detail: { registration, pendingWorker }
  └── 'sw-update-progress'   → detail: { status }

UpdateNotification (dispatched by component)
  ├── 'update-notification-shown'
  ├── 'update-notification-hidden'
  ├── 'update-accepted'
  └── 'update-dismissed'
```

## Naming Conventions

| Type | Convention | Examples |
|------|------------|---------|
| HTML files | lowercase | `index.html` |
| TS modules | camelCase | `domUtils.ts`, `uuid.ts` |
| Classes | PascalCase | `DataStore`, `ServiceWorkerManager` |
| Components | PascalCase | `UpdateNotification.ts` |
| Web Component tags | kebab-case | `<update-notification>` |
| CSS utility classes | `u-` prefix | `.u-flex`, `.u-hidden` |
| Private fields | `#` prefix | `#items`, `#isRegistered` |
| Constants | UPPER_SNAKE | `CACHE_VERSION`, `LOG_PREFIX` |

## Common Tasks

**Adding an item:** Create object → `DataStore.addItem()` → listen for "change" to re-render.

**Adding a new static asset (image, font, etc.):** drop it in the repo, add its path to `scripts/copy-assets.mjs` (so dev/build copies it into `dist/`), and add its URL to `sw-resources.js` `AppCacheResources.static` (so it's cached offline). Add new HTML/JS entry points to `AppCacheResources.core`. The chokidar glob in `package.json` `dev:assets` covers common extensions plus `fonts/**`.

**Adding a new Web Component:** create `components/Foo.ts`, call `customElements.define('foo-bar', Foo)` at the bottom, and immediately follow it with a `declare global { interface HTMLElementTagNameMap { 'foo-bar': Foo } }` block in the same file. See the Web Components pattern above.

**Service Worker:** Automatically detects dev mode via `isDevelopmentMode()` in `domUtils.ts`. SW files are not compiled — edit them directly.

## Things to Avoid

1. ❌ Frameworks (React, Vue, etc.)
2. ❌ Using `createElement` (use `h()`)
3. ❌ Bypassing DataStore for data operations
4. ❌ Adding heavy dependencies without approval
5. ❌ Relative import paths in app source — always use absolute paths starting with `/`
   ```typescript
   import { h } from '/src/domUtils.js'; // ✓
   import { h } from 'src/domUtils.js';  // ✗ — breaks as a module
   ```
   (Tests are the exception — they use relative paths and `.ts` extension.)
6. ❌ Editing files in `dist/` — it's regenerated on every build.

## Testing

Run `pnpm test` (typecheck + `node --test`). Tests live in `tests/`, import source with relative paths and the `.ts` extension, and run directly under Node 24's built-in type stripping (no compile step).

For manual UI testing: use @Browser at `http://localhost:8888` (assume `pnpm dev` is already running). Verify UI, interactions, console, service worker.

## Checklist

**Before:** Offline support? DataStore? Using `h()`? New component has its `HTMLElementTagNameMap` augmentation next to its `customElements.define()` call?

**After:** `pnpm format` → `pnpm lint` → `pnpm typecheck` → `pnpm test` → fix issues → manual browser check
