/* Fonts are bundled (no request to Google Fonts) */
import '@fontsource-variable/inter';
import '@fontsource-variable/outfit';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { App } from './App';
import { initStore } from './state';
import { initSpeech } from './lib/speech';

(async () => {
  await initStore();
  initSpeech();
  createRoot(document.getElementById('root')!).render(<App />);
  // Service Worker (Offline, „App installieren“) – nur im fertigen Build vorhanden
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    import('virtual:pwa-register').then(m => m.registerSW({ immediate: true })).catch(() => { /* Vorschau ohne PWA */ });
  }
})();
