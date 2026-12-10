/* Fonts are bundled (no request to Google Fonts) */
import '@fontsource-variable/inter';
import '@fontsource-variable/outfit';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { App } from './App';
import { ErrorBoundary } from './screens/ErrorBoundary';
import { initStore } from './state';
import { initSpeech } from './lib/speech';
import { updateSig } from './ui';

(async () => {
  await initStore();
  initSpeech();
  // ask the browser not to delete the app data when storage runs low (it may refuse)
  try { void navigator.storage?.persist?.(); } catch { /* not available */ }
  createRoot(document.getElementById('root')!).render(<ErrorBoundary><App /></ErrorBoundary>);
  // Service Worker (Offline, „App installieren“) – nur im fertigen Build vorhanden
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    import('virtual:pwa-register').then(m => {
      const updateSW = m.registerSW({
        immediate: true,
        onNeedRefresh() { updateSig.set({ apply: () => void updateSW(true) }); },
        // look for a new version every hour and whenever the app comes back to the foreground
        onRegisteredSW(_url, reg) {
          if (!reg) return;
          const check = () => { void reg.update().catch(() => { /* offline */ }); };
          setInterval(check, 60 * 60 * 1000);
          document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
        }
      });
    }).catch(() => { /* Vorschau ohne PWA */ });
  }
})();
