# Sprachen Lern-App

Browser-basierte Vokabel-App (Progressive Web App) für Kinder und Jugendliche von 10–16 Jahren:
Vokabeln aus dem eigenen Schulbuch scannen, nach Kapiteln ordnen, anhören und in kurzen
Timeboxes auf verschiedene Arten lernen. Für richtige Antworten gibt es Punkte, mit denen
kleine 3D-Spiele (three.js) freigeschaltet werden.

- Sprachen: Englisch (way2go! 5) und Französisch (Découvertes 1)
- Zielgeräte: Android-Handys (Chrome), installierbar und offline nutzbar
- Sprachausgabe: Piper (lokal im Browser)
- Hosting: GitHub Pages

## Inhalt

| Pfad | Was |
|---|---|
| `demo/index.html` | Erste klickbare Demo als einzelne HTML-Datei (Lernmodi, Timebox, Punkte, Luftballon-Spiel) |
| `docs/plan-v1.md` | Plan für Version 1: Funktionsumfang, Technik, Datenmodell, Etappen, Entscheidungen, offene Fragen |
| `docs/ux-review-2026-12-01.md` | UX-Review der Demo: was umgesetzt wurde und was noch offen ist |

## Demo lokal ansehen

`demo/index.html` direkt im Browser öffnen. Für three.js und die Schriften braucht die Seite Internet.
Die Beispielvokabeln sind selbst erstellt und stammen nicht aus den Schulbüchern.
Daten werden nur im Browser gespeichert (localStorage).

Online-Version der Demo: https://claude.ai/artifact/EovwAHbf3ErVR7EAbQL4Ls
Planungs-Whiteboard: https://claude.ai/artifact/3KfbpGtnBw9ZRa8Hofy3qS

## Demo im Heimnetz am Handy testen

Im Terminal am Mac:

```
./serve.sh
```

Das Skript zeigt die Adresse an (z. B. `http://192.168.1.23:8080`). Diese am Handy in Chrome öffnen –
Handy und Mac müssen im selben WLAN sein. Fragt macOS beim ersten Start, ob `python3` eingehende
Verbindungen annehmen darf: „Erlauben“. Beenden mit Ctrl+C.

Hinweis: Der Server läuft über http, nicht https. Für die Demo reicht das. Kamera, Bewegungssensor
und Installation als App funktionieren am Handy erst über https (später über GitHub Pages).

### Über https testen

```
./serve.sh --https
```

Startet den Server auf Port 8443 mit einem selbst signierten Zertifikat (wird beim ersten Start
mit `openssl` im Ordner `.certs/` erzeugt, nicht in Git). Am Handy `https://<IP>:8443` öffnen und die
Warnung einmal bestätigen (Chrome/Vanadium: „Erweitert“ → „Weiter zu …“, Firefox: „Erweitert“ →
„Risiko akzeptieren und fortfahren“). Damit funktionieren auch Firefox mit Nur-HTTPS-Modus,
Kamera und Bewegungssensor. Service Worker (Offline, „App installieren“) laufen mit einem selbst
signierten Zertifikat nicht – dafür GitHub Pages verwenden.

## Nächste Schritte

Siehe `docs/plan-v1.md`, Abschnitt „Umsetzung in Etappen“ – als Nächstes: Grundgerüst als PWA
(React + TypeScript + Vite) mit Veröffentlichung über GitHub Pages.
