# Sprachen Lern-App – Plan für Version 1 (MVP)

## Ziel von V1
Eine Progressive Web App (PWA), die im Browser läuft, sich am Android-Handy wie eine App installieren lässt und offline funktioniert. Damit erfasst man Vokabeln und Sätze aus dem eigenen Lehrbuch per Foto, ordnet sie nach Kapiteln, hört sie an und übt sie in kurzen Lerneinheiten mit festen Zeitlimits (Timeboxes). Die App soll die Kinder und Jugendlichen motivieren dranzubleiben: Für richtige Antworten gibt es Punkte, mit denen sie kleine Spiele freischalten. Alles läuft lokal, ohne Konto und ohne Server.

**Zielgruppe:** Kinder und Jugendliche von 10–16 Jahren (5.–10. Schulstufe)
**Geräte:** Android-Handys (Chrome)
**Sprachen in V1:** zunächst Englisch und Französisch (jeweils mit Deutsch)
**Bücher:**
- Französisch: Découvertes 1 – Version Autriche (öbv) – https://www.oebv.at/produkte/decouvertes-3-9 · Blätterbuch: https://www.oebv.at/flippingbook/9783209134905/136/
- Englisch: way2go! 5 (öbv, ISBN 978-3-209-09188-8) – https://www.oebv.at/flippingbook/9783209091888/6/
  - Vokabeln: eigener „Vocabulary“-Teil am Buchende sowie „Topic vocabulary“-Abschnitte in den Units (z. B. Sport, Holidays, Work life)

**Code:** Git-Repository `language-app` (lokal unter /Users/liebhaeuser/git/language-app), Veröffentlichung über GitHub Pages

## Erste Demo (Stand 1. Dezember 2026)
Datei: `demo/index.html` · Online: https://claude.ai/artifact/EovwAHbf3ErVR7EAbQL4Ls
- Enthalten: zwei Bücher mit je 30 selbst erstellten Beispielvokabeln plus Sätzen (nicht aus den Büchern), Kapitelübersicht mit Fortschritt, Lerneinheit mit Timebox (2/5/10/15 Min.), alle Lernmodi (Karteikarten, Multiple Choice, Eintippen mit Akzent-Tasten, Hören, Satzbau, Mix), Richtung wählbar, Sprachausgabe (Handy-Stimme), Punkte mit Serien- und Timebox-Bonus, Ergebnis mit „Fehler wiederholen“, Vokabeln/Kapitel anlegen und löschen, Spiele-Übersicht mit Freischaltung, spielbares Luftballon-Spiel in three.js
- Noch nicht enthalten: Scan-Funktion, Piper-Stimmen, Memory, Buchstabensalat, Kugel-Labyrinth, Profile, Offline/Installation (die Vorschau-Umgebung erlaubt weder Service Worker, Nachladen von Modellen noch Bewegungssensor – das kommt mit der echten PWA)
- Daten der Demo liegen nur im Browser (localStorage)
- Scan in der Demo (Stand 1. Dezember 2026, abends): Foto aufnehmen oder Bild wählen → Bild wird aufbereitet (Graustufen, Kontrast) → Texterkennung mit Tesseract.js (Französisch bzw. Englisch + Deutsch, vom CDN) → Spaltenerkennung (Wort | Beispielsatz | Übersetzung, Lautschrift in [ ] wird entfernt, umgebrochene Zeilen werden zusammengeführt) → Prüfansicht zum Korrigieren, An-/Abhaken und Ergänzen → Übernahme ins gewählte Kapitel, Duplikate im Buch werden übersprungen. Alternative „Text einfügen“ (eine Vokabel pro Zeile, Trennung mit -, =, Tab). Beispielsätze werden gespeichert und auf der Karteikarte angezeigt. In der Vorschau auf claude.ai ist die Texterkennung gesperrt (nur lokal mit ./serve.sh bzw. später auf GitHub Pages).

## Gestaltung für 10–16-Jährige
- Spielerisch, aber nicht kindisch – die Älteren sollen sich nicht „zu groß“ dafür fühlen
- Pro Profil wählbares Farbthema/Avatar (z. B. bunt-verspielt oder schlicht-dunkel)
- Klare Sprache, kurze Texte, große Tippflächen
- Schwierigkeit passt sich an: Lernstufe der Vokabeln und Spielgeschwindigkeit steigen mit dem Fortschritt, nicht mit dem Alter

## Aufbau des Vokabelteils – Découvertes 1
(laut Erklärseite S. 136 im Abschnitt „Vocabulaire“)
- Pro Zeile: französisches Wort mit Lautschrift · Beispielsatz in einer gelb unterlegten Spalte · deutsche Übersetzung
- Reihenfolge wie in der Lektion, gegliedert nach Unités (z. B. Unité 2 „Les copains et les activités“)
- Rote Buchstaben/Zahlen: Verweise auf Texte bzw. Formen/Grammatik
- Blaue Wörter: optional, werden erst später gebraucht
- Dazwischen Wiederholungskästen, Lerntipps und Kulturkästen („Vis-à-vis“)
- Alphabetisches Wortverzeichnis am Buchende

**Folgen für die App:**
- Scan-Prüfansicht auf **drei Spalten** auslegen: Wort | Beispielsatz | Übersetzung
- **Beispielsätze** werden als eigene Satz-Einträge übernommen (ideal für den Lernmodus Satzbau)
- **Lautschrift** wird nicht übernommen (OCR erkennt sie schlecht; die Sprachausgabe ersetzt sie)
- Rote Verweise beim Scannen herausfiltern
- **Blaue (optionale) Wörter** in der Prüfansicht als „optional“ markierbar – sie werden nicht mitgelernt, außer man schaltet sie ein
- Kästen (Wiederholung, Tipps, Vis-à-vis) in der Prüfansicht leicht abwählbar
- Kapitel in der App = Unités des Buches

## Funktionsumfang V1

### 1. Bücher & Kapitel
- Buch anlegen (Titel, Ausgangssprache, Zielsprache)
- Kapitel innerhalb eines Buches anlegen, umbenennen, sortieren, löschen (Découvertes: Unités; way2go!: Units, „Topic vocabulary“ als eigenes Kapitel oder Teil der Unit)
- Eintrag = Wort/Ausdruck **oder Satz** + Übersetzung + optional Beispielsatz/Notiz + Kennzeichen „optional“
- Sätze werden automatisch erkannt (mehrere Wörter mit Satzzeichen) oder können beim Anlegen als „Satz“ markiert werden

### 2. Scan-Funktion
- Foto der Buchseite mit der Handykamera aufnehmen oder Bild hochladen
- Texterkennung (OCR) direkt im Browser (Tesseract.js mit den Sprachpaketen Englisch, Französisch und Deutsch)
- **Prüf-Ansicht:** erkannte Zeilen werden als Wort ↔ Beispielsatz ↔ Übersetzung vorgeschlagen (Spaltenerkennung anhand der Position auf der Seite); man kann korrigieren, zusammenführen, löschen, als optional markieren
- Übernahme ins gewählte Kapitel
- Manuelle Eingabe als Alternative bzw. Ergänzung

### 3. Sprachausgabe – entschieden: Piper
- **Piper** (neuronale Sprachausgabe, Open Source) läuft direkt im Browser per WebAssembly, ohne Server, Konto oder laufende Kosten
- Je eine Stimme für Französisch, Englisch und Deutsch; Modell wird einmal heruntergeladen (je nach Stimme ca. 60 MB) und im Gerät zwischengespeichert – danach offline nutzbar
- **Ton je Eintrag einmal erzeugen und speichern:** beim Anlegen oder Scannen wird die Aufnahme für Wort und Satz im Hintergrund erzeugt und in IndexedDB abgelegt. Beim Lernen wird nur noch abgespielt – sofort, offline, immer gleich klingend
- Download der Stimmen erst nach Rückfrage und am besten im WLAN (Hinweis in der App)
- **Reserve:** solange keine Aufnahme vorhanden ist oder Piper nicht lädt, spricht die eingebaute Handy-Stimme (Web Speech API)
- Tempo einstellbar (normal/langsam), optional automatisch vorlesen beim Lernen
- Vor der Umsetzung: Hörprobe der verfügbaren Piper-Stimmen für Französisch und Englisch mit den Kindern, beste Stimme je Sprache auswählen

### 4. Lernen mit Timeboxes
- Timebox wählen: **2 / 5 / 10 / 15 Minuten**
- Auswahl: ein oder mehrere Kapitel
- Lernmodi in V1:
  1. **Karteikarten** – umdrehen, selbst bewerten (gewusst / nicht gewusst)
  2. **Multiple Choice** – 4 Antworten, Ablenker aus demselben Kapitel
  3. **Eintippen** – Übersetzung schreiben, tolerant bei Groß-/Kleinschreibung, kleinen Tippfehlern und fehlendem Artikel; bei Französisch fehlende Akzente als „fast richtig“ werten; Akzent-Tasten unter dem Eingabefeld
  4. **Hören** – Wort wird vorgelesen, Bedeutung auswählen
  5. **Satzbau** – für Sätze: Die deutsche Übersetzung (oder der vorgelesene Satz) wird angezeigt, darunter liegen die einzelnen Bestandteile des fremdsprachigen Satzes gemischt als Bausteine. Man tippt sie in der richtigen Reihenfolge an; ein falsch gesetzter Baustein lässt sich zurücktippen. Zum Schluss wird der fertige Satz vorgelesen.
     - Bausteine = einzelne Wörter; Satzzeichen hängen am Wort davor
     - Feste Wortgruppen (z. B. „qu'est-ce que“, „il y a“) bleiben als ein Baustein zusammen, Apostroph-Formen (l'école, j'ai) werden nicht getrennt
     - Schwieriger ab höherer Stufe: ein zusätzlicher falscher Baustein als Ablenker
     - Auch in Richtung Deutsch nutzbar (deutschen Satz aus Bausteinen bauen)
  6. **Mix** – Modi wechseln sich zufällig ab; bei Sätzen wird automatisch Satzbau verwendet
- Richtung wählbar: Fremdsprache → Deutsch, Deutsch → Fremdsprache, gemischt
- Sichtbarer Countdown; am Ende Zusammenfassung (Anzahl, Trefferquote, Fehlerliste zum Wiederholen, gesammelte Punkte)
- Große Schaltflächen, klare Rückmeldung, kurze Einheiten

### 5. Motivation: Punkte & Mini-Spiele
- **Punkte** für jede richtige Antwort (Karteikarte 5, Multiple Choice/Hören 10, Eintippen/Satzbau 15)
- **Bonus**: +10 für jede 5er-Serie richtiger Antworten, +20 für jede fertig gespielte Timebox
- **Keine Minuspunkte** – Fehler kosten nichts, damit die Motivation bleibt
- Punktestand immer sichtbar, kleine Animation bei neuen Punkten
- **Mini-Spiele in 3D mit three.js**, ab bestimmten Punkteständen dauerhaft freigeschaltet (Vorschlag: Luftballons 100, Memory 300, Buchstabensalat 600, Kugel-Labyrinth 1000), mit den eigenen Vokabeln, damit auch beim Spielen gelernt wird:
  - **Luftballons** – Ein deutsches Wort wird angezeigt; verschiedenfarbige Luftballons mit Vokabeln steigen auf. Man tippt den Ballon mit der richtigen Vokabel an – er platzt, das Wort wird vorgelesen, es gibt 5 Punkte. Falsch angetippte Ballons wackeln nur. Runde 60 Sekunden, Ballons werden mit jedem Treffer schneller, Bonus ab 10 Treffern.
  - **Memory** – 3D-Karten umdrehen, Wort und Übersetzung als Paare finden
  - **Buchstabensalat** – Buchstabenwürfel in die richtige Reihenfolge bringen
  - **Kugel-Labyrinth** – eine Kugel durch ein 3D-Labyrinth steuern, indem man das Handy kippt (Gyro-Sensor). Oben steht ein Wort, im Labyrinth liegen mehrere Ausgänge mit Übersetzungen – die Kugel muss zur richtigen rollen. Mehrere Level mit wachsender Schwierigkeit (Löcher, Zeitlimit).
- Mini-Spiele mit kurzer Spielzeit, damit das Lernen im Mittelpunkt bleibt
- Bei mehreren Kindern auf einem Gerät: eigenes Profil (nur Name/Avatar, lokal) mit eigenem Punktestand

### 6. Einfacher Lernfortschritt
- Pro Eintrag: Stufe 0–5 (Leitner-Prinzip vereinfacht)
- Bei der Auswahl werden schwache Einträge bevorzugt
- Kapitelübersicht mit Fortschrittsbalken

### 7. Daten
- Speicherung lokal im Browser (IndexedDB), inklusive der erzeugten Tonaufnahmen
- Export/Import als JSON-Datei (Sicherung, Gerätewechsel)

## Bewusst NICHT in V1
- Benutzerkonten, Cloud-Sync, mehrere Geräte gleichzeitig
- KI-gestützte Erkennung/Strukturierung der Buchseiten (später als Verbesserung der Scan-Funktion denkbar)
- Cloud-Sprachdienste (z. B. Google Text-to-Speech) – bewusst gegen Piper entschieden
- Echte Spaced Repetition mit Terminplanung
- Spracherkennung (Aussprache prüfen)
- Lautschrift anzeigen
- Abzeichen, Ranglisten, weitere Spiele
- Teilen von Vokabellisten
- Weitere Sprachen außer Englisch und Französisch
- Optimierung für iPhone/iPad (läuft grundsätzlich, wird aber nicht gezielt getestet)

## Technik
- **Progressive Web App** von Anfang an: Web-App-Manifest (Name, Icon, Vollbild), Service Worker für Offline-Betrieb (z. B. vite-plugin-pwa); auf Android über Chrome „App installieren“
- **Zielplattform:** Chrome auf Android – unterstützt PWA-Installation, Kamera, Gyro-Sensor, Vibration und Bildschirm-Ausrichtungssperre gut
- **Frontend:** React + TypeScript + Vite (die Demo ist bewusst eine einzelne HTML-Datei ohne Build)
- **Sprachausgabe:** Piper im Browser über eine WebAssembly-Bibliothek (z. B. piper-tts-web bzw. vits-web), Synthese in einem Web Worker, damit die Oberfläche flüssig bleibt; Stimmenmodelle (ONNX) von Hugging Face laden statt im Repository ablegen; Modelle und erzeugte WAV-Aufnahmen werden gecacht; Fallback Web Speech API
- **Satzbau:** Zerlegung in Bausteine per einfacher Regel (Leerzeichen, Satzzeichen ans Wort, Apostroph-Formen zusammen) plus eine kleine Liste fester Wortgruppen je Sprache; Bausteine bei Bedarf manuell anpassbar
- **Mini-Spiele:** three.js (https://threejs.org/), z. B. mit React Three Fiber; nur beim Öffnen eines Spiels nachladen (Lazy Loading); einfache, ressourcenschonende Szenen für ältere Handys
- **Luftballons:** Antippen über Raycasting in three.js; Wörter als Text-Texturen (Sprites) auf den Ballons; kurze Vibration beim Platzen
- **Kugel-Labyrinth:**
  - Neigung über die DeviceOrientation-API, funktioniert nur über HTTPS; auf Android ohne eigene Freigabe nutzbar
  - Bildschirmausrichtung beim Spielen sperren (Hochformat, im Vollbild), Kalibrierung „so halten = flach“ beim Start
  - Physik: einfache eigene Rollphysik oder eine kleine Physik-Bibliothek (z. B. cannon-es)
  - Fallback ohne Sensor (PC, Geräte ohne Gyro): Steuerung per Pfeiltasten oder Wischen
- **OCR:** Tesseract.js (läuft komplett im Browser); Spaltenerkennung über die Wortpositionen (Bounding Boxes); Sprachdaten im Service Worker cachen, damit Scannen auch offline geht
- **Speicher:** IndexedDB (z. B. über Dexie.js)
- **Hosting:** GitHub Pages (statisch, HTTPS – Pflicht für PWA, Kamera und Gyro)
  - Veröffentlichung per GitHub-Actions-Workflow bei jedem Push
  - Bei kostenlosem GitHub-Konto muss das Repository öffentlich sein
  - App liegt unter `<name>.github.io/language-app/` → `base` in Vite und `start_url`/`scope` im Manifest darauf setzen
  - Keine eigenen HTTP-Header möglich → Piper rechnet einfädig (etwas langsamer, wegen einmaliger Aufnahme je Eintrag unkritisch)

## Datenmodell (vereinfacht)
- Profile { id, name, avatar, theme, points, unlockedGames[] }
- Book { id, title, sourceLang, targetLang }
- Chapter { id, bookId, title, order }
- Vocab { id, chapterId, kind: "word" | "sentence", term, translation, example?, tokens?[], optional, note, level, lastSeen, audioId? }
- Audio { id, vocabId, lang, voice, wav (Blob) }
- Session { id, profileId, date, durationMin, mode, chapterIds, results[], pointsEarned }

## Umsetzung in Etappen
1. **Grundgerüst als PWA** – Projekt aufsetzen, Manifest + Service Worker, Navigation, Bücher/Kapitel/Vokabeln und Sätze manuell anlegen, IndexedDB, Veröffentlichung über GitHub Pages
2. **Sprachausgabe mit Piper** – Stimmen laden und cachen, Aufnahmen je Eintrag erzeugen und speichern, Vorlesen in Listen und Detailansicht, Fallback Handy-Stimme
3. **Karteikarten + Timebox + Punkte** – Timer, Session-Ablauf, Zusammenfassung, Punktesystem
4. **Weitere Lernmodi** – Multiple Choice, Eintippen, Hören, Satzbau, Mix; Fortschritt/Stufen
5. **Scan-Funktion** – Kamera/Upload, OCR, dreispaltige Prüf-Ansicht, Übernahme (abgestimmt auf die Vokabelteile von Découvertes 1 und way2go! 5)
6. **Mini-Spiele & Export** – three.js-Spiele Memory, Buchstabensalat, Luftballons, Kugel-Labyrinth (Gyro); Freischalten mit Punkten; Export/Import
7. **Test mit echten Büchern** – Feinschliff mit den Kindern auf ihren Android-Handys, Fehlerbehebung

Die Demo deckt die Abläufe aus Etappe 3–4 und das Luftballon-Spiel aus Etappe 6 bereits ab und dient als Vorlage für die echte Umsetzung.

## Entschieden
- Sprachen: zunächst Englisch und Französisch
- Zielgruppe: Kinder und Jugendliche von 10–16 Jahren (5.–10. Schulstufe)
- Französisch-Buch: Découvertes 1 – Version Autriche (öbv)
- Englisch-Buch: way2go! 5 (öbv)
- Motivation über Punkte für richtige Antworten und freischaltbare Mini-Spiele
- Umsetzung als Progressive Web App
- Mini-Spiele mit three.js
- Mini-Spiel Kugel-Labyrinth, gesteuert über den Gyro-Sensor des Handys
- Mini-Spiel Luftballons: aufsteigende Ballons, den mit der richtigen Vokabel antippen
- Geräte: Android-Handys
- Lernmodus Satzbau: Bei Sätzen werden die Bestandteile angeboten und in die richtige Reihenfolge gebracht
- Sprachausgabe: Piper (lokal im Browser, offline, kostenlos), Aufnahmen je Eintrag gespeichert, Handy-Stimme als Reserve
- Code in Git (`language-app`), Hosting über GitHub Pages

## Offene Fragen
- Welche Piper-Stimme je Sprache (Hörprobe mit den Kindern)?
- Wie ist der Vokabelteil von way2go! 5 aufgebaut (Spalten, Lautschrift, Beispielsätze)? Ein Link oder Foto einer Vokabelseite wäre ideal.
- Passen die Punktegrenzen 100 / 300 / 600 / 1000?
- Feedback zur Demo: Gestaltung, Schwierigkeit, Punkte
- iPhone-Unterstützung: Safari speichert Daten nicht installierter Web-Apps nur begrenzt; Vibration fehlt; Bewegungssensor braucht Freigabe – soll das iPhone offiziell unterstützt werden?
- GitHub-Repository: öffentlich (kostenlos) oder privat mit GitHub Pro?
