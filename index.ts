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
import {
  CASCADE_BONUS_CHIPS,
  GRID_SIZE,
  HAND_SIZE,
  HEAT_MULT_PER_EXTRA_TILE,
  deserializeCard,
  getTableConfig,
  serializeCard,
} from '/src/deck.js';
import type { Card } from '/src/deck.js';
import {
  applyGravityAndRefill,
  createInitialBoard,
  findAllMatches,
  findFirstValidMove,
  getCardsToFeed,
  hasValidMove,
} from '/src/matchEngine.js';
import type { Board, CellCoord, MatchGroup } from '/src/matchEngine.js';
import { calculateHandScore, evaluatePokerHand } from '/src/pokerEvaluator.js';
import { Rng, generateRunSeed } from '/src/rng.js';

import '/components/UpdateNotification.js';
import '/components/ConfirmationModal.js';
import '/components/CardBoard.js';
import '/components/HandTray.js';
import '/components/PayoutsModal.js';
import '/components/TableResultModal.js';
import '/components/WelcomeModal.js';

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

  function setBusy(busy: boolean): void {
    state.isBusy = busy;
    cardBoard?.setBusy(busy);
    if (btnHint) btnHint.disabled = busy;
    if (btnShuffle) btnShuffle.disabled = busy || state.moves <= 1;
    renderHandTray();
  }

  function renderHandTray(): void {
    const evalRes = evaluatePokerHand(state.handTray);
    handTray?.update(state.handTray, evalRes, state.heat, state.sleights, state.isBusy);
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
      hudRunTotal.textContent = `Run: ${(state.totalRunScore + state.score).toLocaleString()} Chips`;
    }

    const pct = Math.min(100, Math.round((state.score / state.target) * 100));
    if (hudProgressBar) hudProgressBar.style.width = `${pct}%`;
    progressTrack?.setAttribute('aria-valuenow', String(pct));

    if (btnShuffle) btnShuffle.disabled = state.isBusy || state.moves <= 1;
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
      rngSeed: state.rng.seed,
      rngState: state.rng.state,
    });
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
      const cfg = getTableConfig(state.tableIndex);
      state.target = saved.target ?? cfg.target;
      state.moves = saved.moves ?? cfg.moves;
      state.sleights = saved.sleights ?? cfg.sleights;
      state.heat = saved.heat ?? 0;
      state.bestHandName = saved.bestHandName || '—';
      state.bestHandTier = saved.bestHandTier ?? 99;
      state.favors = Array.isArray(saved.favors) ? [...saved.favors] : [];
      state.rng = new Rng(
        typeof saved.rngSeed === 'number' && Number.isFinite(saved.rngSeed)
          ? saved.rngSeed
          : generateRunSeed()
      );
      if (typeof saved.rngState === 'number' && Number.isFinite(saved.rngState)) {
        state.rng.setState(saved.rngState);
      }
      state.isBusy = false;

      cardBoard?.renderBoard(state.board, true);
      updateHUD();
      return true;
    } catch (error) {
      console.warn('[FeltSyndicate] Failed to restore saved run, starting fresh:', error);
      return false;
    }
  }

  function startTable(tableIdx: number, carryRunScore = false): void {
    const cfg = getTableConfig(tableIdx);
    state.tableIndex = tableIdx;
    state.score = 0;
    if (!carryRunScore) {
      state.totalRunScore = 0;
      state.bestHandName = '—';
      state.bestHandTier = 99;
      state.favors = [];
      state.rng = new Rng(generateRunSeed());
    }
    state.target = cfg.target;
    state.moves = cfg.moves;
    state.sleights = cfg.sleights;
    state.handTray = [];
    state.heat = 0;
    state.board = createInitialBoard(state.rng);

    setBusy(false);
    cardBoard?.renderBoard(state.board, true);
    updateHUD();
    persistRun();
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
    const result = evaluatePokerHand(state.handTray);
    const breakdown = calculateHandScore(result, state.heat);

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

    updateHUD();
    await sleep(1100);

    state.handTray = [];
    renderHandTray();
  }

  async function resolveMatchesAndCascades(
    initialMatches: MatchGroup[],
    priorityCells: readonly CellCoord[] = []
  ): Promise<void> {
    let currentMatches = initialMatches;
    let currentPriority = priorityCells;
    let cascadeStep = 1;

    while (currentMatches.length > 0) {
      sfx.match(cascadeStep);

      if (cascadeStep > 1) {
        const cascadePts = (cascadeStep - 1) * CASCADE_BONUS_CHIPS;
        state.score += cascadePts;
        cardBoard?.showBanner(`CASCADE ×${cascadeStep}!`, `+${cascadePts} Chips`, 'cyan');
        updateHUD();
      }

      const toClear: CellCoord[] = [];
      const seenClearKeys = new Set<string>();

      for (const group of currentMatches) {
        const isStraight = group.type === 'SUITED_RUN';

        // 4+ match Heat bonus
        if (group.cells.length >= 4) {
          const extraHeat = (group.cells.length - 3) * HEAT_MULT_PER_EXTRA_TILE;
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
          const clonedCard: Card = { ...item.card };
          state.handTray.push(clonedCard);

          animateCardToTray(originRect, clonedCard, slotIndex);

          if (state.handTray.length === HAND_SIZE) {
            await sleep(480);
            renderHandTray();
            await evaluateAndScoreFullHand();
          }
        }
      }

      await sleep(330);

      // Clear matched cells from data model and DOM
      for (const cell of toClear) {
        state.board[cell.r][cell.c] = null;
      }
      cardBoard?.clearCells(toClear);
      renderHandTray();

      // Gravity & refill
      const gravityResult = applyGravityAndRefill(state.board, state.rng);
      cardBoard?.animateGravityAndRefill(gravityResult);
      await sleep(250);

      currentPriority = [];
      currentMatches = findAllMatches(state.board);
      cascadeStep++;
    }
  }

  function finishTable(won: boolean): void {
    const cfg = getTableConfig(state.tableIndex);
    const swapBonus = won ? state.moves * 100 : 0;
    const newRunTotal = state.totalRunScore + state.score + swapBonus;

    const prevBest = DataStore.getHighScores(1)[0]?.score ?? 0;
    const isNewHighScore = newRunTotal > prevBest && newRunTotal > 0;

    if (won) {
      state.totalRunScore = newRunTotal;
    } else {
      if (newRunTotal > 0) {
        DataStore.recordHighScore({
          score: newRunTotal,
          tableReached: cfg.table,
          tierReached: cfg.tier,
          bestHandName: state.bestHandName,
          seed: state.rng.seed,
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
      cardBoard?.showBanner('NO MOVES LEFT!', 'Auto-Shuffling Deck...', 'cyan');
      await sleep(750);
      state.board = createInitialBoard(state.rng);
      cardBoard?.renderBoard(state.board, true);
    }

    persistRun();
  }

  async function attemptSwap(cellA: CellCoord, cellB: CellCoord): Promise<void> {
    if (state.isBusy || state.moves <= 0) return;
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
    updateHUD();

    await resolveMatchesAndCascades(matches, [cellA, cellB]);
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

  handTray.addEventListener('sleight-card', evt => {
    if (state.isBusy) return;
    sfx.init();
    if (state.sleights <= 0) {
      sfx.invalid();
      cardBoard.showBanner('NO SLEIGHTS!', '0 Sleights remaining this table', 'crimson');
      return;
    }

    const { index } = (evt as CustomEvent<{ index: number }>).detail;
    if (index >= 0 && index < state.handTray.length) {
      state.handTray.splice(index, 1);
      state.sleights--;
      sfx.sleight();
      updateHUD();
      persistRun();
    }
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
      startTable(state.tableIndex + 1, true);
    } else {
      startTable(0, false);
    }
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
    sfx.init();
    state.moves--;
    state.board = createInitialBoard(state.rng);
    sfx.swap();
    cardBoard.renderBoard(state.board, true);
    updateHUD();
    persistRun();
    cardBoard.showBanner('DECK SHUFFLED', '-1 Swap', 'gold');
  });

  btnSound?.addEventListener('click', () => {
    const muted = sfx.toggleMute();
    btnSound.setAttribute('aria-pressed', String(muted));
    btnSound.title = muted ? 'Unmute Sound' : 'Mute Sound';
  });

  btnPayouts?.addEventListener('click', () => {
    payoutsModal.open(DataStore.getHighScores(10), 'payouts');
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

  // Initialize DataStore and resume active run if available
  await DataStore.init();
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
