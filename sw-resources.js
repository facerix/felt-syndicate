// App-specific service-worker resources.
// Add URL paths here when the app introduces pages or assets beyond the
// template defaults. These paths must also be copied into dist/ by
// scripts/copy-assets.mjs.
const AppCacheResources = Object.freeze({
  core: [
    '/src/audio.js',
    '/src/DataStore.js',
    '/src/deck.js',
    '/src/domUtils.js',
    '/src/matchEngine.js',
    '/src/meta.js',
    '/src/pokerEvaluator.js',
    '/src/rng.js',
    '/src/ServiceWorkerManager.js',
    '/src/syndicate.js',
    '/src/uuid.js',
    '/components/CardBoard.js',
    '/components/ConfirmationModal.js',
    '/components/FavorPickerModal.js',
    '/components/HandTray.js',
    '/components/PayoutsModal.js',
    '/components/TableResultModal.js',
    '/components/UpdateNotification.js',
    '/components/WelcomeModal.js',
  ],
  static: [
    '/fonts/chakra-petch-700.woff2',
    '/fonts/inter-var.woff2',
    '/fonts/jetbrains-mono-var.woff2',
  ],
});

self.AppCacheResources = AppCacheResources;
