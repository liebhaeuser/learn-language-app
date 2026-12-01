import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { existsSync, readFileSync } from 'node:fs';

// „pnpm dev:https“: HTTPS mit dem Zertifikat aus .certs/ (wird von ./serve.sh --https erzeugt).
// Nötig am Handy für Piper-Stimmen, Kamera, Gyro und Service Worker.
const https = process.env.HTTPS === '1' && existsSync('.certs/cert.pem')
  ? { cert: readFileSync('.certs/cert.pem'), key: readFileSync('.certs/key.pem') }
  : undefined;
if (process.env.HTTPS === '1' && !https) console.warn('Kein Zertifikat in .certs/ – einmal ./serve.sh --https starten (erzeugt es), dann erneut versuchen.');

// Die App liegt auf GitHub Pages unter https://<name>.github.io/learn-language-app/
// Für einen anderen Ort: BASE=/ npm run build
const base = process.env.BASE ?? '/learn-language-app/';

export default defineConfig({
  base,
  server: { https },
  preview: { https },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'Vokabeltraining',
        short_name: 'Vokabeln',
        description: 'Vokabeln aus dem Schulbuch scannen, lernen und spielen',
        lang: 'de',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f3f4f9',
        theme_color: '#4353ff',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,wasm}'],
        maximumFileSizeToCacheInBytes: 30 * 1024 * 1024,
        runtimeCaching: [
          {
            // Sprachdaten der Texterkennung und onnxruntime/Tesseract-Kerne vom CDN
            urlPattern: /^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com|tessdata\.projectnaptha\.com)\//,
            handler: 'CacheFirst',
            options: { cacheName: 'cdn', expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 180 } }
          },
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\//,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'fonts' }
          }
        ]
      }
    })
  ],
  // Piper bringt WASM/Worker-Dateien mit, die Vite nicht vorbündeln soll
  optimizeDeps: { exclude: ['@mintplex-labs/piper-tts-web', 'onnxruntime-web'] },
  worker: { format: 'es' },
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 }
});
