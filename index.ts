/**
 * Felt Syndicate — Main Entry Point & Game Controller.
 * Orchestrates the 7×7 CardBoard, 5-Card HandTray, HUD, Web Audio synth,
 * ServiceWorkerManager, and DataStore persistence (active run + high scores).
 */

import DataStore from '/src/DataStore.js';
import type { ActiveRunRecord } from '/src/DataStore.js';
import { serviceWorkerManager } from '/src/ServiceWorkerManager.js';
import { h } from '/src/domUtils.js';
import { sfx } from '/src/audio.js';
import { GRID_SIZE, HAND_SIZE, deserializeCard, getTableConfig, serializeCard } from '/src/deck.js';
import type { Card } from '/src/deck.js';
import {
  applyGravityAndRefill,
  countFaceDownCards,
  createInitialBoard,
  findAllMatches,
  findFirstValidMove,
  flipAdjacentFaceDownCards,
  getCardsToFeed,
  hasValidMove,
  isCellLocked,
  shiftRowLeft,
} from '/src/matchEngine.js';
import type { Board, CellCoord, MatchGroup } from '/src/matchEngine.js';
import { evaluateHandUnlocks, evaluateTableClearUnlocks, getMilestoneByKey } from '/src/meta.js';
import type { CardBackId, UnlockKey } from '/src/meta.js';
import { calculateHandScore, evaluatePokerHand } from '/src/pokerEvaluator.js';
import {
  draftFavors,
  getBossForTable,
  getEffectiveTableRules,
  getFavorById,
  isFavorId,
  summarizeFavors,
} from '/src/syndicate.js';
import type { FavorDefinition, FavorId } from '/src/syndicate.js';
import { Rng, formatSeed, generateRunSeed } from '/src/rng.js';

import '/components/UpdateNotification.js';
import '/components/ConfirmationModal.js';
import '/components/CardBoard.js';
import '/components/HandTray.js';
import '/components/PayoutsModal.js';
import type { LedgerTab } from '/components/PayoutsModal.js';
import '/components/TableResultModal.js';
import '/components/FavorPickerModal.js';
import '/components/WelcomeModal.js';

interface RunSeedOptions {
  readonly seed: number;
  readonly isDaily?: boolean;
  readonly dailyDate?: string;
}

interface GameState {
  board: Board;
  handTray: Card[];
  score: number;
  totalRunScore: number;
  target: number;
  moves: number;
  sleights: number;
  tableIndex: number;
  heat: number;
  isBusy: boolean;
  bestHandName: string;
  bestHandTier: number;
  favors: string[];
  swapsTaken: number;
  pendingFavorChoices: FavorId[];
  isDaily: boolean;
  dailyDate?: string;
  rng: Rng;
}

const state: GameState = {
  board: [],
  handTray: [],
  score: 0,
  totalRunScore: 0,
  target: 1200,
  moves: 15,
  sleights: 2,
  tableIndex: 0,
  heat: 0,
  isBusy: false,
  bestHandName: '—',
  bestHandTier: 99,
  favors: [],
  swapsTaken: 0,
  pendingFavorChoices: [],
  isDaily: false,
  dailyDate: undefined,
  rng: new Rng(generateRunSeed()),
};

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

const whenDefined = Promise.all([
  customElements.whenDefined('update-notification'),
  customElements.whenDefined('confirmation-modal'),
  customElements.whenDefined('card-board'),
  customElements.whenDefined('hand-tray'),
  customElements.whenDefined('payouts-modal'),
  customElements.whenDefined('table-result-modal'),
  customElements.whenDefined('favor-picker-modal'),
  customElements.whenDefined('welcome-modal'),
]);

whenDefined.then(async () => {
  // Service worker setup
  const updateNotification = document.querySelector('update-notification');
  window.addEventListener('sw-update-available', event => {
    console.log('[FeltSyndicate] Service worker update available, showing notification');
    updateNotification?.show(event.detail.pendingWorker);
  });
  await serviceWorkerManager.register();

  // Components & DOM handles
  const cardBoard = document.querySelector('card-board');
  const handTray = document.querySelector('hand-tray');
  const payoutsModal = document.querySelector('payouts-modal');
  const tableResultModal = document.querySelector('table-result-modal');
  const favorPickerModal = document.querySelector('favor-picker-modal');
  const confirmationModal = document.querySelector('confirmation-modal');
  const welcomeModal = document.querySelector('welcome-modal');

  const hudTierName = document.getElementById('hud-tier-name');
  const hudTableBadge = document.getElementById('hud-table-badge');
  const hudTarget = document.getElementById('hud-target');
  const hudScore = document.getElementById('hud-score');
  const hudMoves = document.getElementById('hud-moves');
  const hudSleights = document.getElementById('hud-sleights');
  const hudProgressBar = document.getElementById('hud-progress-bar');
  const hudRunTotal = document.getElementById('hud-run-total');
  const hudSeedBtn = document.getElementById('hud-seed-btn');
  const hudBossBanner = document.getElementById('hud-boss-banner');
  const hudBossName = document.getElementById('hud-boss-name');
  const hudBossRule = document.getElementById('hud-boss-rule');
  const hudBossStatus = document.getElementById('hud-boss-status');
  const hudFavorsBar = document.getElementById('hud-favors-bar');
  const progressTrack = document.querySelector<HTMLElement>('.progress-track');

  const btnPayouts = document.getElementById('btn-payouts');
  const btnSound = document.getElementById('btn-sound');
  const btnRestart = document.getElementById('btn-restart');
  const btnHint = document.getElementById('btn-hint') as HTMLButtonElement | null;
  const btnShuffle = document.getElementById('btn-shuffle') as HTMLButtonElement | null;

  if (!cardBoard || !handTray || !payoutsModal || !tableResultModal) {
    console.error('[FeltSyndicate] Required game components missing from DOM');
    return;
  }

  function applyCardBack(cardBackId: string): void {
    cardBoard?.setCardBack(cardBackId);
    handTray?.setCardBack(cardBackId);
  }

  function processUnlocks(keys: readonly UnlockKey[]): void {
    for (const key of keys) {
      if (!DataStore.grantUnlock(key)) continue;
      const milestone = getMilestoneByKey(key);
      if (milestone) {
        sfx.favorClaim();
        cardBoard?.showBanner(
          `UNLOCKED: ${milestone.name.toUpperCase()}!`,
          milestone.rewardSummary,
          'gold'
        );
      }
    }
  }

  function openLedger(tab: LedgerTab = 'payouts'): void {
    payoutsModal?.open({
      highScores: DataStore.getHighScores(10),
      tab,
      activeFavors: state.favors,
      activeSeed: state.rng.seed,
      isDaily: state.isDaily,
      dailyDate: state.dailyDate,
      unlockedKeys: DataStore.getUnlockedKeys(),
      activeCardBack: DataStore.getCardBack(),
    });
  }

  function syncMuteUI(muted: boolean): void {
    if (!btnSound) return;
    btnSound.setAttribute('aria-pressed', String(muted));
    btnSound.title = muted ? 'Unmute Sound' : 'Mute Sound';
  }

  function isAnyModalOpen(): boolean {
    const modals = [
      payoutsModal,
      tableResultModal,
      favorPickerModal,
      confirmationModal,
      welcomeModal,
    ];
    return modals.some(modal => modal?.shadowRoot?.querySelector('dialog[open]') !== null);
  }

  function getActiveRules() {
    return getEffectiveTableRules(state.tableIndex, state.favors);
  }

  function setBusy(busy: boolean): void {
    state.isBusy = busy;
    cardBoard?.setBusy(busy);
    if (btnHint) btnHint.disabled = busy;
    if (btnShuffle) btnShuffle.disabled = busy || state.moves <= 1;
    renderHandTray();
  }

  function renderHandTray(): void {
    const rules = getActiveRules();
    const evalRes = evaluatePokerHand(state.handTray, {
      favors: state.favors,
      bossId: rules.boss?.id ?? null,
    });
    handTray?.update(state.handTray, evalRes, state.heat, state.sleights, state.isBusy);
  }

  function renderBossHUD(): void {
    if (!hudBossBanner) return;
    const { boss } = getActiveRules();
    if (!boss) {
      hudBossBanner.hidden = true;
      return;
    }

    hudBossBanner.hidden = false;
    if (hudBossName) hudBossName.textContent = `${boss.icon} ${boss.name}`;
    if (hudBossRule) hudBossRule.textContent = boss.shortRule;

    if (hudBossStatus) {
      if (boss.shiftBottomRowEvery) {
        const remaining = boss.shiftBottomRowEvery - (state.swapsTaken % boss.shiftBottomRowEvery);
        hudBossStatus.hidden = false;
        hudBossStatus.textContent =
          remaining === 1 ? 'Shifts next swap!' : `Shifts in ${remaining}`;
        hudBossStatus.classList.toggle('imminent', remaining === 1);
      } else if (boss.faceDownBottomRows) {
        const faceDownCount = countFaceDownCards(state.board);
        hudBossStatus.hidden = faceDownCount === 0;
        hudBossStatus.textContent = `${faceDownCount} face-down`;
        hudBossStatus.classList.remove('imminent');
      } else {
        hudBossStatus.hidden = true;
      }
    }
  }

  function renderFavorsHUD(): void {
    if (!hudFavorsBar) return;
    const stacks = summarizeFavors(state.favors);
    hudFavorsBar.replaceChildren();
    if (stacks.length === 0) {
      hudFavorsBar.hidden = true;
      return;
    }

    hudFavorsBar.hidden = false;
    for (const { favor, count } of stacks) {
      const children: HTMLElement[] = [
        h('span', { className: 'favor-badge-icon', textContent: favor.icon, ariaHidden: 'true' }),
        h('span', { textContent: favor.name }),
      ];
      if (count > 1) {
        children.push(h('span', { className: 'favor-badge-count', textContent: `×${count}` }));
      }
      hudFavorsBar.appendChild(
        h(
          'span',
          {
            className: 'favor-badge',
            title: `${favor.name}: ${favor.description}`,
          },
          children
        )
      );
    }
  }

  function updateHUD(): void {
    const cfg = getTableConfig(state.tableIndex);
    if (hudTierName) {
      hudTierName.textContent = cfg.tierName;
    }
    if (hudTableBadge) {
      hudTableBadge.textContent = `TABLE ${cfg.table} • TIER ${cfg.tier}`;
    }
    if (hudTarget) hudTarget.textContent = state.target.toLocaleString();
    if (hudScore) hudScore.textContent = state.score.toLocaleString();
    if (hudMoves) {
      hudMoves.textContent = String(state.moves);
      hudMoves.classList.toggle('low', state.moves <= 3);
    }
    if (hudSleights) hudSleights.textContent = String(state.sleights);
    if (hudRunTotal) {
      const displayRunTotal =
        state.pendingFavorChoices.length > 0
          ? state.totalRunScore
          : state.totalRunScore + state.score;
      hudRunTotal.textContent = `Run: ${displayRunTotal.toLocaleString()} Chips`;
    }
    if (hudSeedBtn) {
      const tag = formatSeed(state.rng.seed);
      hudSeedBtn.textContent = state.isDaily ? `DAILY ${tag}` : tag;
      hudSeedBtn.classList.toggle('is-daily', state.isDaily);
    }

    const pct = Math.min(100, Math.round((state.score / state.target) * 100));
    if (hudProgressBar) hudProgressBar.style.width = `${pct}%`;
    progressTrack?.setAttribute('aria-valuenow', String(pct));

    if (btnShuffle) btnShuffle.disabled = state.isBusy || state.moves <= 1;
    renderBossHUD();
    renderFavorsHUD();
    renderHandTray();
  }

  function persistRun(): void {
    DataStore.saveActiveRun({
      board: state.board.map(row => row.map(c => (c ? serializeCard(c) : null))),
      handTray: state.handTray.map(serializeCard),
      score: state.score,
      totalRunScore: state.totalRunScore,
      target: state.target,
      moves: state.moves,
      sleights: state.sleights,
      tableIndex: state.tableIndex,
      heat: state.heat,
      bestHandName: state.bestHandName,
      bestHandTier: state.bestHandTier,
      favors: [...state.favors],
      swapsTaken: state.swapsTaken,
      pendingFavorChoices: [...state.pendingFavorChoices],
      isDaily: state.isDaily,
      dailyDate: state.dailyDate,
      rngSeed: state.rng.seed,
      rngState: state.rng.state,
    });
  }

  function openFavorPickerForPendingChoices(): void {
    const nextTableIndex = state.tableIndex + 1;
    const nextCfg = getTableConfig(nextTableIndex);
    const nextBoss = getBossForTable(nextTableIndex);

    let choices: FavorDefinition[] = state.pendingFavorChoices
      .map(id => getFavorById(id))
      .filter((f): f is FavorDefinition => f !== undefined);

    if (choices.length === 0) {
      choices = draftFavors(state.rng.fork('favors'), 3, DataStore.getUnlockedKeys());
      state.pendingFavorChoices = choices.map(f => f.id);
      persistRun();
    }

    if (favorPickerModal) {
      favorPickerModal.open({
        choices,
        ownedFavors: state.favors,
        nextTableNumber: nextCfg.table,
        nextTierName: nextCfg.tierName,
        nextBoss,
      });
    } else {
      state.pendingFavorChoices = [];
      startTable(nextTableIndex, true);
    }
  }

  function restoreRun(saved: ActiveRunRecord): boolean {
    if (
      !Array.isArray(saved.board) ||
      saved.board.length !== GRID_SIZE ||
      saved.board.some(row => !Array.isArray(row) || row.length !== GRID_SIZE)
    ) {
      return false;
    }

    try {
      state.board = saved.board.map(row => row.map(cell => (cell ? deserializeCard(cell) : null)));
      state.handTray = Array.isArray(saved.handTray) ? saved.handTray.map(deserializeCard) : [];
      state.score = saved.score ?? 0;
      state.totalRunScore = saved.totalRunScore ?? 0;
      state.tableIndex = saved.tableIndex ?? 0;
      state.favors = Array.isArray(saved.favors) ? [...saved.favors] : [];
      state.swapsTaken = saved.swapsTaken ?? 0;
      state.pendingFavorChoices = Array.isArray(saved.pendingFavorChoices)
        ? saved.pendingFavorChoices.filter(isFavorId)
        : [];
      state.isDaily = saved.isDaily === true;
      state.dailyDate = saved.dailyDate;
      const rules = getActiveRules();
      state.target = saved.target ?? rules.target;
      state.moves = saved.moves ?? rules.moves;
      state.sleights = saved.sleights ?? rules.sleights;
      state.heat = saved.heat ?? 0;
      state.bestHandName = saved.bestHandName || '—';
      state.bestHandTier = saved.bestHandTier ?? 99;
      state.rng = new Rng(
        typeof saved.rngSeed === 'number' && Number.isFinite(saved.rngSeed)
          ? saved.rngSeed
          : generateRunSeed()
      );
      if (typeof saved.rngState === 'number' && Number.isFinite(saved.rngState)) {
        state.rng.setState(saved.rngState);
      }
      state.isBusy = false;

      cardBoard?.renderBoard(state.board, true, rules.lockedCells);
      updateHUD();

      if (state.pendingFavorChoices.length > 0) {
        openFavorPickerForPendingChoices();
      }
      return true;
    } catch (error) {
      console.warn('[FeltSyndicate] Failed to restore saved run, starting fresh:', error);
      return false;
    }
  }

  function startTable(tableIdx: number, carryRunScore = false, seedOptions?: RunSeedOptions): void {
    state.tableIndex = tableIdx;
    state.score = 0;
    state.swapsTaken = 0;
    state.pendingFavorChoices = [];
    if (!carryRunScore) {
      state.totalRunScore = 0;
      state.bestHandName = '—';
      state.bestHandTier = 99;
      state.favors = [];
      state.isDaily = seedOptions?.isDaily === true;
      state.dailyDate = seedOptions?.dailyDate;
      state.rng = new Rng(seedOptions?.seed ?? generateRunSeed());
    }
    const rules = getActiveRules();
    state.target = rules.target;
    state.moves = rules.moves;
    state.sleights = rules.sleights;
    state.handTray = [];
    state.heat = rules.startingHeat;
    state.board = createInitialBoard(state.rng, GRID_SIZE, {
      lockedCells: rules.lockedCells,
      faceDownBottomRows: rules.faceDownBottomRows,
    });

    setBusy(false);
    cardBoard?.renderBoard(state.board, true, rules.lockedCells);
    updateHUD();
    persistRun();

    if (rules.boss) {
      cardBoard?.showBanner(
        `BOSS: ${rules.boss.name.toUpperCase()}`,
        rules.boss.shortRule,
        'crimson'
      );
    } else if (!carryRunScore && seedOptions) {
      cardBoard?.showBanner(
        seedOptions.isDaily ? 'DAILY TABLE' : 'CUSTOM SEED',
        seedOptions.isDaily
          ? `${seedOptions.dailyDate ?? ''} • ${formatSeed(state.rng.seed)}`
          : formatSeed(state.rng.seed),
        'cyan'
      );
    }
  }

  function animateCardToTray(originRect: DOMRect | null, card: Card, slotIndex: number): void {
    const endRect = handTray?.getSlotRect(slotIndex) ?? null;
    if (!originRect || !endRect) return;

    const flyer = h('div', { className: `flying-card ${card.suit.css}` }, [
      h('span', { className: 'fly-rank', textContent: card.rank.label }),
      h('span', { className: 'fly-suit', textContent: card.suit.symbol }),
    ]);

    flyer.style.left = `${originRect.left}px`;
    flyer.style.top = `${originRect.top}px`;
    flyer.style.width = `${originRect.width}px`;
    flyer.style.height = `${originRect.height}px`;
    document.body.appendChild(flyer);

    // Force layout reflow before applying destination geometry
    flyer.getBoundingClientRect();

    flyer.style.left = `${endRect.left}px`;
    flyer.style.top = `${endRect.top}px`;
    flyer.style.width = `${endRect.width}px`;
    flyer.style.height = `${endRect.height}px`;

    setTimeout(() => {
      sfx.cardLand();
      flyer.remove();
      renderHandTray();
    }, 460);
  }

  async function evaluateAndScoreFullHand(): Promise<void> {
    const rules = getActiveRules();
    const bankedHeatBeforeScore = state.heat;
    const result = evaluatePokerHand(state.handTray, {
      favors: state.favors,
      bossId: rules.boss?.id ?? null,
    });
    const breakdown = calculateHandScore(result, bankedHeatBeforeScore);

    state.score += breakdown.totalScore;
    state.heat = 0;

    if (result.tier < state.bestHandTier) {
      state.bestHandTier = result.tier;
      state.bestHandName = result.name;
    }

    sfx.handScore(result.tier);
    handTray?.celebrate();

    cardBoard?.showBanner(
      `${result.name.toUpperCase()}!`,
      `${breakdown.totalChips} × ${breakdown.totalMult} = +${breakdown.totalScore.toLocaleString()}`,
      'gold'
    );

    const stolenSleight =
      rules.boss?.stealSleightOnHighCard === true &&
      result.key === 'HIGH_CARD' &&
      state.sleights > 0;
    if (stolenSleight) {
      state.sleights = Math.max(0, state.sleights - 1);
    }

    updateHUD();
    await sleep(stolenSleight ? 680 : 1100);

    if (stolenSleight) {
      sfx.bossTrigger();
      cardBoard?.showBanner("THE CHAIRMAN'S TAX!", '-1 Sleight (High Card)', 'crimson');
      await sleep(620);
    }

    processUnlocks(
      evaluateHandUnlocks({
        handKey: result.key,
        bankedHeat: bankedHeatBeforeScore,
        runTotalChips: state.totalRunScore + state.score,
      })
    );

    state.handTray = [];
    renderHandTray();
  }

  async function resolveMatchesAndCascades(
    initialMatches: MatchGroup[],
    priorityCells: readonly CellCoord[] = []
  ): Promise<void> {
    const rules = getActiveRules();
    let currentMatches = initialMatches;
    let currentPriority = priorityCells;
    let cascadeStep = 1;

    while (currentMatches.length > 0) {
      sfx.match(cascadeStep);

      if (cascadeStep > 1) {
        const cascadePts = (cascadeStep - 1) * rules.cascadeBonusChips;
        state.score += cascadePts;
        cardBoard?.showBanner(`CASCADE ×${cascadeStep}!`, `+${cascadePts} Chips`, 'cyan');
        updateHUD();
      }

      const toClear: CellCoord[] = [];
      const seenClearKeys = new Set<string>();

      for (const group of currentMatches) {
        const isStraight = group.type === 'SUITED_RUN';

        // 4+ match Heat bonus (scales with House Cut Favor)
        if (group.cells.length >= 4) {
          const extraHeat = (group.cells.length - 3) * rules.heatPerExtraTile;
          state.heat += extraHeat;
          cardBoard?.showBanner(
            isStraight
              ? `${group.cells.length}-CARD STACKED RUN!`
              : `${group.cells.length} OF A KIND!`,
            `+${extraHeat}× Heat Next Hand`,
            isStraight ? 'cyan' : 'gold'
          );
        } else if (cascadeStep === 1) {
          const fedCount = isStraight ? group.straightCells.length || group.cells.length : 1;
          cardBoard?.showBanner(
            isStraight ? 'STACKED RUN!' : '3 OF A KIND!',
            isStraight ? `+${fedCount} Suited Cards to Tray` : '+1 Card to Hand Tray',
            isStraight ? 'cyan' : 'gold'
          );
        }

        cardBoard?.markMatched(group.cells, isStraight);
        for (const cell of group.cells) {
          const key = `${cell.r},${cell.c}`;
          if (!seenClearKeys.has(key)) {
            seenClearKeys.add(key);
            toClear.push(cell);
          }
        }

        const cardsToFeed = getCardsToFeed(state.board, group, currentPriority);

        for (const item of cardsToFeed) {
          const slotIndex = state.handTray.length;
          const originRect = cardBoard?.getTileRect(item.cell) ?? null;
          // Cards entering the Hand Tray are always face-up
          const clonedCard: Card = {
            id: item.card.id,
            rank: item.card.rank,
            suit: item.card.suit,
          };
          state.handTray.push(clonedCard);

          animateCardToTray(originRect, clonedCard, slotIndex);

          if (state.handTray.length === HAND_SIZE) {
            await sleep(480);
            renderHandTray();
            await evaluateAndScoreFullHand();
          }
        }
      }

      // The Blind Dealer: flip any face-down cards orthogonally adjacent to cleared cells
      const flippedCells = flipAdjacentFaceDownCards(state.board, toClear);
      if (flippedCells.length > 0) {
        sfx.cardFlip();
        cardBoard?.revealFaceDownCells(flippedCells, state.board);
      }

      await sleep(330);

      // Clear matched cells from data model and DOM
      for (const cell of toClear) {
        state.board[cell.r][cell.c] = null;
      }
      cardBoard?.clearCells(toClear);
      renderBossHUD();
      renderHandTray();

      // Gravity & refill (respecting locked Boss cells)
      const gravityResult = applyGravityAndRefill(state.board, state.rng, rules.lockedCells);
      cardBoard?.animateGravityAndRefill(gravityResult);
      await sleep(250);

      currentPriority = [];
      currentMatches = findAllMatches(state.board);
      cascadeStep++;
    }
  }

  async function triggerCroupierShift(): Promise<void> {
    const rules = getActiveRules();
    const shiftResult = shiftRowLeft(state.board, GRID_SIZE - 1, rules.lockedCells);
    if (shiftResult.moved.length === 0) return;

    sfx.bossTrigger();
    cardBoard?.showBanner('THE CROUPIER SHIFTS!', 'Bottom row slid left', 'crimson');
    cardBoard?.animateRowShift(shiftResult);
    updateHUD();
    await sleep(360);

    const shiftMatches = findAllMatches(state.board);
    if (shiftMatches.length > 0) {
      await resolveMatchesAndCascades(shiftMatches);
    }
  }

  function finishTable(won: boolean): void {
    const rules = getActiveRules();
    const cfg = rules.config;
    const swapBonus = won ? state.moves * 100 : 0;
    const newRunTotal = state.totalRunScore + state.score + swapBonus;

    const prevBest = DataStore.getHighScores(1)[0]?.score ?? 0;
    const isNewHighScore = newRunTotal > prevBest && newRunTotal > 0;

    if (won) {
      state.totalRunScore = newRunTotal;
      processUnlocks(
        evaluateTableClearUnlocks({
          tableNumber: cfg.table,
          tierNumber: cfg.tier,
          defeatedBossId: rules.boss?.id ?? null,
          runTotalChips: newRunTotal,
        })
      );
      const drafted = draftFavors(state.rng.fork('favors'), 3, DataStore.getUnlockedKeys());
      state.pendingFavorChoices = drafted.map(f => f.id);
      persistRun();
    } else {
      state.pendingFavorChoices = [];
      if (newRunTotal > 0) {
        DataStore.recordHighScore({
          score: newRunTotal,
          tableReached: cfg.table,
          tierReached: cfg.tier,
          bestHandName: state.bestHandName,
          seed: state.rng.seed,
          isDaily: state.isDaily,
          dailyDate: state.dailyDate,
        });
      }
      DataStore.clearActiveRun();
    }

    tableResultModal?.open({
      won,
      tableNumber: cfg.table,
      tierName: cfg.tierName,
      tableScore: state.score,
      target: state.target,
      swapBonus,
      runTotal: newRunTotal,
      bestHandName: state.bestHandName,
      isNewHighScore,
      bossDefeatedName: won ? (rules.boss?.name ?? null) : null,
      seed: state.rng.seed,
      isDaily: state.isDaily,
      dailyDate: state.dailyDate,
    });
  }

  async function checkPostTurnState(): Promise<void> {
    updateHUD();

    if (state.score >= state.target) {
      await sleep(350);
      finishTable(true);
      return;
    }

    if (state.moves <= 0) {
      await sleep(350);
      finishTable(false);
      return;
    }

    if (!hasValidMove(state.board)) {
      const rules = getActiveRules();
      cardBoard?.showBanner('NO MOVES LEFT!', 'Auto-Shuffling Deck...', 'cyan');
      await sleep(750);
      state.board = createInitialBoard(state.rng, GRID_SIZE, {
        lockedCells: rules.lockedCells,
        faceDownBottomRows: rules.faceDownBottomRows,
      });
      cardBoard?.renderBoard(state.board, true, rules.lockedCells);
      renderBossHUD();
    }

    persistRun();
  }

  async function attemptSwap(cellA: CellCoord, cellB: CellCoord): Promise<void> {
    if (state.isBusy || state.moves <= 0) return;
    const rules = getActiveRules();
    if (
      isCellLocked(cellA, rules.lockedCells) ||
      isCellLocked(cellB, rules.lockedCells) ||
      !state.board[cellA.r]?.[cellA.c] ||
      !state.board[cellB.r]?.[cellB.c]
    ) {
      return;
    }

    sfx.init();
    setBusy(true);

    const cardA = state.board[cellA.r][cellA.c];
    const cardB = state.board[cellB.r][cellB.c];
    state.board[cellA.r][cellA.c] = cardB;
    state.board[cellB.r][cellB.c] = cardA;

    cardBoard?.animateSwap(cellA, cellB);
    sfx.swap();
    await sleep(210);
    cardBoard?.finishSwapAnimation(cellA, cellB);

    const matches = findAllMatches(state.board);
    if (matches.length === 0) {
      sfx.invalid();
      state.board[cellA.r][cellA.c] = cardA;
      state.board[cellB.r][cellB.c] = cardB;
      cardBoard?.animateSwapBack(cellA, cellB);
      await sleep(210);
      setBusy(false);
      return;
    }

    state.moves--;
    state.swapsTaken++;
    updateHUD();

    await resolveMatchesAndCascades(matches, [cellA, cellB]);

    // The Croupier: shift bottom row left every 3 swaps (if table not already won)
    if (
      rules.boss?.shiftBottomRowEvery &&
      state.score < state.target &&
      state.swapsTaken > 0 &&
      state.swapsTaken % rules.boss.shiftBottomRowEvery === 0
    ) {
      await triggerCroupierShift();
    }

    await checkPostTurnState();
    setBusy(false);
  }

  // Event wiring
  cardBoard.addEventListener('tile-select', () => {
    sfx.init();
    sfx.select();
  });

  cardBoard.addEventListener('swap-attempt', evt => {
    const { from, to } = (evt as CustomEvent<{ from: CellCoord; to: CellCoord }>).detail;
    void attemptSwap(from, to);
  });

  function discardTrayCardAt(index: number): void {
    if (state.isBusy) return;
    sfx.init();
    if (state.sleights <= 0) {
      sfx.invalid();
      cardBoard?.showBanner('NO SLEIGHTS!', '0 Sleights remaining this table', 'crimson');
      return;
    }

    if (index >= 0 && index < state.handTray.length) {
      state.handTray.splice(index, 1);
      state.sleights--;
      sfx.sleight();
      updateHUD();
      persistRun();
    }
  }

  function confirmAndLaunchSeed(seedOptions: RunSeedOptions): void {
    const hasProgress = state.score > 0 || state.totalRunScore > 0 || state.tableIndex > 0;
    if (!hasProgress || !confirmationModal) {
      DataStore.clearActiveRun();
      startTable(0, false, seedOptions);
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    confirmationModal.addEventListener(
      'confirm',
      () => {
        controller.abort();
        const finalScore = state.totalRunScore + state.score;
        const cfg = getTableConfig(state.tableIndex);
        if (finalScore > 0) {
          DataStore.recordHighScore({
            score: finalScore,
            tableReached: cfg.table,
            tierReached: cfg.tier,
            bestHandName: state.bestHandName,
            seed: state.rng.seed,
            isDaily: state.isDaily,
            dailyDate: state.dailyDate,
          });
        }
        DataStore.clearActiveRun();
        startTable(0, false, seedOptions);
      },
      { signal }
    );
    confirmationModal.addEventListener(
      'cancel',
      () => {
        controller.abort();
      },
      { signal }
    );

    const label = seedOptions.isDaily
      ? `Daily Table (${seedOptions.dailyDate ?? ''})`
      : `Seed ${formatSeed(seedOptions.seed)}`;
    confirmationModal.showModal(
      `Abandon current run and launch ${label}? Your current score will be saved to the Ledger.`
    );
  }

  handTray.addEventListener('sleight-card', evt => {
    const { index } = (evt as CustomEvent<{ index: number }>).detail;
    discardTrayCardAt(index);
  });

  handTray.addEventListener('sleight-hand', () => {
    if (state.isBusy || state.handTray.length === 0 || state.sleights <= 0) return;
    sfx.init();
    state.handTray = [];
    state.sleights--;
    sfx.sleight();
    updateHUD();
    persistRun();
  });

  tableResultModal.addEventListener('table-action', evt => {
    const { won } = (evt as CustomEvent<{ won: boolean }>).detail;
    if (won) {
      openFavorPickerForPendingChoices();
    } else {
      startTable(0, false);
    }
  });

  tableResultModal.addEventListener('replay-seed', evt => {
    const detail = (evt as CustomEvent<RunSeedOptions>).detail;
    startTable(0, false, detail);
  });

  favorPickerModal?.addEventListener('favor-selected', evt => {
    const { favorId } = (evt as CustomEvent<{ favorId: FavorId }>).detail;
    sfx.init();
    sfx.favorClaim();
    state.favors.push(favorId);
    state.pendingFavorChoices = [];
    startTable(state.tableIndex + 1, true);
  });

  btnHint?.addEventListener('click', () => {
    if (state.isBusy) return;
    sfx.init();
    const move = findFirstValidMove(state.board);
    if (!move) return;
    sfx.select();
    cardBoard.showHint(move);
  });

  btnShuffle?.addEventListener('click', () => {
    if (state.isBusy || state.moves <= 1) {
      sfx.init();
      sfx.invalid();
      return;
    }
    const rules = getActiveRules();
    sfx.init();
    state.moves--;
    state.board = createInitialBoard(state.rng, GRID_SIZE, {
      lockedCells: rules.lockedCells,
      faceDownBottomRows: rules.faceDownBottomRows,
    });
    sfx.swap();
    cardBoard.renderBoard(state.board, true, rules.lockedCells);
    updateHUD();
    persistRun();
    cardBoard.showBanner('DECK SHUFFLED', '-1 Swap', 'gold');
  });

  btnSound?.addEventListener('click', () => {
    const muted = sfx.toggleMute();
    DataStore.setMuted(muted);
    syncMuteUI(muted);
  });

  btnPayouts?.addEventListener('click', () => {
    openLedger('payouts');
  });

  hudSeedBtn?.addEventListener('click', () => {
    openLedger('vault');
  });

  payoutsModal.addEventListener('launch-seed', evt => {
    const detail = (evt as CustomEvent<RunSeedOptions>).detail;
    confirmAndLaunchSeed(detail);
  });

  payoutsModal.addEventListener('select-card-back', evt => {
    const { cardBack } = (evt as CustomEvent<{ cardBack: CardBackId }>).detail;
    DataStore.setCardBack(cardBack);
    applyCardBack(cardBack);
  });

  // Global desktop keyboard shortcuts
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isAnyModalOpen()) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

    const key = e.key;
    if (
      (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') &&
      document.activeElement !== cardBoard
    ) {
      e.preventDefault();
      cardBoard.focusBoard();
      return;
    }

    if (key === 'h' || key === 'H') {
      e.preventDefault();
      btnHint?.click();
      return;
    }

    if (key === 'm' || key === 'M') {
      e.preventDefault();
      btnSound?.click();
      return;
    }

    if (key === 'l' || key === 'L') {
      e.preventDefault();
      openLedger('payouts');
      return;
    }

    if (key >= '1' && key <= '5') {
      const slotIdx = Number.parseInt(key, 10) - 1;
      if (slotIdx < state.handTray.length) {
        e.preventDefault();
        discardTrayCardAt(slotIdx);
      }
    }
  });

  payoutsModal.addEventListener('open-welcome', () => {
    welcomeModal?.open();
  });

  welcomeModal?.addEventListener('welcome-dismissed', () => {
    sfx.init();
    if (!DataStore.hasSeenWelcome()) {
      DataStore.markWelcomeSeen();
    }
  });

  btnRestart?.addEventListener('click', () => {
    if (state.isBusy) return;
    const hasProgress = state.score > 0 || state.totalRunScore > 0 || state.tableIndex > 0;
    if (!hasProgress || !confirmationModal) {
      DataStore.clearActiveRun();
      startTable(0, false);
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    confirmationModal.addEventListener(
      'confirm',
      () => {
        controller.abort();
        const finalScore = state.totalRunScore + state.score;
        const cfg = getTableConfig(state.tableIndex);
        if (finalScore > 0) {
          DataStore.recordHighScore({
            score: finalScore,
            tableReached: cfg.table,
            tierReached: cfg.tier,
            bestHandName: state.bestHandName,
            seed: state.rng.seed,
            isDaily: state.isDaily,
            dailyDate: state.dailyDate,
          });
        }
        DataStore.clearActiveRun();
        startTable(0, false);
      },
      { signal }
    );
    confirmationModal.addEventListener(
      'cancel',
      () => {
        controller.abort();
      },
      { signal }
    );
    confirmationModal.showModal(
      'Abandon current run and start fresh at Table 1? Your current score will be saved to the Ledger.'
    );
  });

  // Initialize DataStore, restore preferences (mute + card back), and resume active run
  await DataStore.init();
  const savedMuted = DataStore.isMuted();
  sfx.muted = savedMuted;
  syncMuteUI(savedMuted);
  applyCardBack(DataStore.getCardBack());

  const savedRun = DataStore.getActiveRun();
  if (savedRun && restoreRun(savedRun)) {
    if (savedRun.score > 0 || savedRun.tableIndex > 0 || savedRun.handTray.length > 0) {
      cardBoard.showBanner('RUN RESUMED', `Table ${savedRun.tableIndex + 1}`, 'cyan');
    }
  } else {
    startTable(0, false);
  }

  if (!DataStore.hasSeenWelcome()) {
    welcomeModal?.open();
  }
});
