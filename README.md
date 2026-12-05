# Vokabeltraining – Sprachen Lern-App

Browser-App (PWA) für 10–16-Jährige (5.–10. Schulstufe) zum Vokabellernen für
**Englisch (The New Best Shots 1)** und **Französisch (Découvertes 1)**.

- Vokabeln aus dem Buch **scannen** (Foto → Texterkennung mit Tesseract.js) oder einfügen
- Organisation nach **Kapiteln**
- Lernen in **Timeboxes** (2/5/10 Min.): Karteikarten, Auswahl, Hören, Schreiben, Satzbau
- **Sprachausgabe** mit Piper (natürliche Stimmen, offline). Die Stimme wird automatisch gewählt; als Fallback dient die Sprachausgabe des Geräts
- **Punkte** schalten 3D-Mini-Spiele frei (three.js): Luftballons, Memory, Buchstabensalat, Kugel-Labyrinth (Gyro)

## Projektstruktur

```
index.html, src/        React + TypeScript App (Vite)
  src/screens/          Startseite, Lernen, Wörter, Scan, Spiele, Einstellungen
  src/games/            three.js-Spiele
  src/lib/              IndexedDB, Sprachausgabe (Piper), OCR, Scan-Parser
public/icons/           PWA-Icons
demo/index.html         Ursprüngliche Einzeldatei-Demo
serve.sh                Lokaler Server für die Demo (http / --https)
docs/                   Plan und UX-Review
.github/workflows/      Automatisches Deployment auf GitHub Pages
```

## Entwickeln

Voraussetzung: Node.js 20.19+ (empfohlen 22) und pnpm (`brew install pnpm` oder `corepack enable pnpm`)

```bash
pnpm install
pnpm dev           # startet Vite, auch im lokalen Netz erreichbar (--host)
pnpm typecheck     # TypeScript prüfen
pnpm build         # Produktions-Build nach dist/
pnpm preview       # Build lokal ansehen
```

Die `pnpm-lock.yaml` mit einchecken, damit GitHub dieselben Versionen baut.

Hinweis zum Handy-Test: Service Worker, Kamera und Gyro-Sensor funktionieren nur
über **HTTPS** (oder localhost). Für den Test im WLAN den Build über GitHub Pages
verwenden. Alternativ `pnpm dev --https` mit eigenem Zertifikat.

## Deployment (GitHub Pages)

1. Auf GitHub: **Settings → Pages → Source: „GitHub Actions“** wählen (einmalig).
2. `git push` auf `main`. Der Workflow baut die App und veröffentlicht sie.
3. App: `https://liebhaeuser.github.io/learn-language-app/`
   Demo: `https://liebhaeuser.github.io/learn-language-app/demo/`

Für einen anderen Pfad: `BASE=/ pnpm build`.

## Sprachausgabe (Piper)

- Unter **Einstellungen → Sprachausgabe** wird pro Sprache (Französisch, Englisch,
  Deutsch) automatisch eine passende Stimme ausgewählt. Bevorzugt werden
  fr_FR-siwis, en_GB-alba bzw. de_DE-thorsten in mittlerer Qualität.
- „Laden“ lädt die Stimme einmalig herunter (ca. 60 MB). Danach läuft sie offline.
- Erzeugte Audios werden in IndexedDB zwischengespeichert. Nach dem Scannen werden
  neue Vokabeln im Hintergrund vorbereitet.
- Ohne Piper-Stimme wird die Gerätestimme verwendet (Web Speech API).

## Daten

Alle Daten (Vokabeln, Punkte, Einstellungen) bleiben lokal im Browser (IndexedDB).
Es gibt kein Konto und keinen Server. Die mitgelieferten Beispielvokabeln sind
selbst erstellt und stammen nicht aus den Schulbüchern.
