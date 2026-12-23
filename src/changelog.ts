/* Version history shown on the "Was ist neu?" page. Newest first; the first entry is the current version
   (keep package.json "version" in sync). Texts are for learners and parents, so they stay in German. */
export interface Release { v: string; date: string; title: string; items: string[] }

export const CHANGELOG: Release[] = [
  { v: '0.3.39', date: '2026-12-23', title: 'Fairer und sicherer', items: [
    'Beim Auswählen steht keine zweite richtige Antwort mehr als „falsch“ dabei.',
    '„filed“ zählt nicht mehr als richtig geschrieben für „filled“.',
    'Wer beim Prüfen eines Scans den Bildschirm verlässt, wird vorher gefragt.',
    'Scan und Import können ein Wort mit zweiter Bedeutung übernehmen (dafür die Zeile anhaken).',
    'Ist die Zeit um, bleibt der Bonus auch bei „Beenden“ erhalten.',
    'Die aufgehobenen Kopien lassen sich unter „Sicherung“ als Datei speichern.'
  ] },
  { v: '0.3.38', date: '2026-12-23', title: 'Daten besser geschützt', items: [
    '„Daten löschen“ beim Neustart klappt nur, wenn vorher eine Sicherheitskopie gespeichert werden konnte.',
    'Ist die App in zwei Fenstern offen, speichert nur noch das neuere – nichts wird mehr überschrieben.',
    'Der Vorlese-Speicher wird begrenzt und füllt den Gerätespeicher nicht mehr.',
    'Wurden beim Laden kaputte Einträge entfernt, bleibt eine Kopie erhalten.',
    'Vor „Sicherung laden“ und „Alles zurücksetzen“ bleibt eine Kopie der alten Daten erhalten.',
    'Selbst angelegte Wörter geben erst ab dem nächsten Tag Punkte.',
    'Nach dem Neustart in der letzten Frage siehst du wieder das Ergebnis.',
    'Taste 4 zählt nicht mehr als Fehler, wenn es nur 2 oder 3 Antworten gibt. „Ich hatte recht“ macht jetzt alles rückgängig.'
  ] },
  { v: '0.3.37', date: '2026-12-22', title: 'Fehler behoben', items: [
    'Bei Sätzen zählt nur noch der ganze Satz, nicht schon ein Teil bis zum Komma.',
    '„une“ statt „la“ oder „ein“ statt „der“ zählt jetzt als „fast richtig“.',
    'Nach dem Neuladen behält die Lerneinheit Timebox-Bonus und Punktegrenzen.',
    '„Trotzdem neu starten“ fragt jetzt nach, bevor Daten überschrieben werden. Ein voller Speicher wird zuverlässiger gemeldet.',
    'Vorlesen: Ein altes Wort kommt nicht mehr nach dem neuen.',
    'Kleinigkeiten beim Buchstaben-Gitter und beim Vokabel-Elfmeter.'
  ] },
  { v: '0.3.36', date: '2026-12-22', title: 'Buchstaben-Gitter ohne schräge Wege', items: [
    'Im Buchstaben-Gitter fährst du das Wort jetzt nur noch waagrecht und senkrecht nach, nicht mehr schräg.',
    'Bei langen Wörtern verschiebt sich das Gitter beim Wischen nicht mehr.'
  ] },
  { v: '0.3.35', date: '2026-12-20', title: 'Wort im Buchstaben-Gitter nachfahren', items: [
    'Neu: Bei einer Eintipp-Aufgabe mit einem einzelnen Wort gibt es den Knopf „Im Buchstaben-Gitter nachfahren“. Das Wort ist im Gitter versteckt, du fährst es Buchstabe für Buchstabe nach. Benachbarte Felder zählen auch schräg.',
    'Du kannst mit dem Finger wischen oder die Felder der Reihe nach antippen. Ein erneutes Antippen des letzten Feldes nimmt es zurück, „Neu ansetzen“ löscht den ganzen Weg.',
    'War der Weg falsch, zeigt das Gitter den richtigen. Es gibt dafür wie bei den Buchstaben-Kacheln bis zu 12 Punkte.',
    'Bei den Buchstaben-Kacheln gibt es den Knopf „Als Gitter nachfahren“, im Gitter „Mit Kacheln bauen“.'
  ] },
  { v: '0.3.34', date: '2026-12-10', title: '„Ich hatte recht“ nur bei ähnlichen Antworten', items: [
    'Der Knopf „Ich hatte recht“ erscheint nur noch, wenn deine Antwort der Lösung ähnlich ist (zum Beispiel ein anderes Wort mit gleicher Bedeutung). Bei einer zufälligen Eingabe wie „x“ gibt es ihn nicht mehr.',
    'Es gibt weiterhin keine Punkte dafür, und das Wort zählt nicht als Fehler.'
  ] },
  { v: '0.3.33', date: '2026-12-10', title: 'Wörter bearbeiten', items: [
    'Bei jedem Wort gibt es jetzt einen Stift. Du kannst Wort, Übersetzung und Beispielsatz ändern, ohne dass der Lernstand verloren geht.',
    'Ein Wort lässt sich in ein anderes Kapitel verschieben.',
    'Neu: Suche in der Vokabelliste.',
    'Dasselbe Wort mit einer zweiten Bedeutung kannst du nach einer Rückfrage hinzufügen.'
  ] },
  { v: '0.3.32', date: '2026-12-10', title: 'Feinschliff nach dem Test', items: [
    'Hören bringt ein Wort nur bis Stufe 3. Ab Stufe 3 gibt es deshalb keine Hörfragen mehr, die Wörter kommen nicht mehr zu oft zurück.',
    'Kleine Schäden in den gespeicherten Daten oder in einer Sicherung werden repariert, statt alles zu sperren. Eine geladene Sicherung wird auch dann gespeichert, wenn vorher ein Ladefehler da war.',
    'Zeigst du bei einem neuen Wort die Übersetzung und lädst die Seite neu, bleibt sie sichtbar. „Kannte ich schon“ ist dann weg.',
    'Mit „Leichter lesen“: Die Willkommensfrage kann vorgelesen werden, Multiple Choice fragt nicht mehr nach der fremden Schreibweise, und im ruhigen Modus fehlen „Tage in Folge“ und die Minuten für morgen.',
    'Hinweise mit Knopf bleiben mindestens 8 Sekunden. Auf der Ergebnisseite liest der Screenreader die Überschrift. Der Schalter „aus“ ist besser zu sehen. Die einfache Ansicht bietet auch weitere neue Wörter an.'
  ] },
  { v: '0.3.31', date: '2026-12-10', title: 'Spiele aufgeräumt', items: [
    'Luftballons: Auf schmalen Handys sind die Wörter kleiner und überlappen sich nicht mehr. Dasselbe Wort steht nie zweimal gleichzeitig auf dem Bildschirm.',
    'Buchstabensalat: Gibt es keine passenden Wörter, steht nur noch der Hinweis da, ohne „Wort 1 / 0“.'
  ] },
  { v: '0.3.30', date: '2026-12-10', title: 'Besser lesbar und bedienbar', items: [
    'Kräftigere Farben: grauer Text, grüne Haken, die Kachel „Spielen“ und der Lernpfad sind jetzt besser zu lesen.',
    'Kleine Knöpfe sind jetzt mindestens 44 Pixel hoch. Die Menüleiste folgt der Schriftgröße des Browsers.',
    'Fenster mit Fragen („Wirklich löschen?“) sperren den Hintergrund. Danach springt der Fokus zurück. Beim Seitenwechsel ändert sich der Titel, und Hinweise werden vorgelesen.',
    'Hinweis: Die Spiele lassen sich weiterhin nur mit Touch oder Maus bedienen.'
  ] },
  { v: '0.3.29', date: '2026-12-10', title: 'Ruhiger lernen', items: [
    'Mit „Leichter lesen“ fragt die Startseite, ob du lieber drei große Knöpfe möchtest.',
    'Im ruhigen Modus stehen keine Minuten und keine Punktezahlen mehr auf Startseite und Spieleseite. Statt „Zeit um!“ steht „Geschafft – gut gemacht!“.',
    '„Fehler wiederholen“ hört auf: Jedes Wort kommt höchstens zweimal wieder.',
    'Tippst du auf ein gesperrtes Spiel, geht „Lernen“ direkt zu „Heute dran“.'
  ] },
  { v: '0.3.28', date: '2026-12-10', title: 'Besser merken', items: [
    'Neue Wörter: Die Übersetzung ist erst nach „Übersetzung zeigen“ zu sehen. „Kannte ich schon“ ist jetzt ein echter Test: Du tippst das Wort, ohne es vorher gesehen zu haben.',
    'In „Heute dran“ tippst du die Wörter jetzt immer auf Englisch oder Französisch. Auch bei Multiple Choice kommt manchmal die andere Richtung.',
    'Hören bringt ein Wort höchstens bis Stufe 3. Weiter hoch geht es nur mit Tippen und Satzbau.',
    'Hast du dich bei einem Wort gerade erst verschrieben, wird es nicht gleich wieder befördert, sondern früher noch einmal gefragt.',
    'Buchstabenkacheln für ein einzelnes Wort geben weniger Punkte. Die Spiele schalten sich etwas später frei.',
    'Ist „Heute dran“ fertig, kannst du ein paar weitere neue Wörter üben.'
  ] },
  { v: '0.3.27', date: '2026-12-10', title: 'Deine Daten sind besser geschützt', items: [
    'Sind die gespeicherten Daten nicht lesbar, überschreibt die App sie nicht mehr. Du bekommst einen Hinweis, und eine Kopie bleibt erhalten.',
    'Klappt das Speichern nicht (zum Beispiel weil der Speicher voll ist), steht ein Hinweis oben, und du kannst gleich eine Sicherung speichern.',
    'Ist die App in zwei Fenstern offen, warnt sie, damit sich nichts überschreibt.',
    'Eine Sicherungsdatei wird genauer geprüft, bevor sie geladen wird, und gleich danach gespeichert.',
    'Nach zwei Wochen ohne Sicherung erinnert dich die Startseite. Das Banner „Neue Version verfügbar“ liegt jetzt unten und verdeckt die Kopfzeile nicht mehr.'
  ] },
  { v: '0.3.26', date: '2026-12-10', title: 'Zwei Ansichten und der Lernpfad', items: [
    'Neu: „Mein Weg“. Die Kapitel des Buchs stehen als Stationen auf einem Pfad. Tippe ein Kapitel an, dann kommen die neuen Wörter von dort, und mit einem Knopf übst du es gleich. Fertige Kapitel haben „Gemeistert“.',
    'Ansicht Kompakt (Standard): unten Heute, Pfad, Spiele, Vokabeln und Mehr. Unter „Mehr“ findest du Frei üben, Scannen, Bücher und Einstellungen.',
    'Ansicht Einfach: Der Start besteht aus drei großen Kacheln (Lernen, Spielen, Mein Weg). Alles andere liegt unter „Für Eltern“. Umschalten kannst du unter Einstellungen → Ansicht.',
    '„Heute dran“ ist auf der Startseite hervorgehoben.'
  ] },
  { v: '0.3.25', date: '2026-12-10', title: 'Sicherung für deine Daten', items: [
    'Einstellungen: Mit „Sicherung speichern“ legst du alle Bücher, Vokabeln, Punkte und Einstellungen in einer Datei ab. Mit „Sicherung laden“ holst du sie auf diesem oder einem neuen Gerät zurück. Aufnahmen sind nicht enthalten.',
    'Die App bittet den Browser, deine Daten nicht automatisch zu löschen. In den Einstellungen steht, ob das geklappt hat und wann die letzte Sicherung war.',
    'Geht in der App etwas schief, erscheint eine ruhige Seite statt eines weißen Bildschirms. Dort kannst du neu laden, die laufende Einheit verwerfen oder gleich eine Sicherung speichern.'
  ] },
  { v: '0.3.24', date: '2026-12-08', title: 'Wochenziel, Vorschau und Stempel', items: [
    'Start: Unter „Heute dran“ steht, an wie vielen Tagen du diese Woche geübt hast (Ziel: 4 von 7 Tagen). Mit Lese-Rechtschreib-Hilfe steht dort nur, wie viele Tage du geübt hast.',
    'Nach „Heute dran“ siehst du, wie viele Wörter morgen auf dich warten und wie lange das ungefähr dauert.',
    'Vokabeln: Kapitel, in denen du mindestens 80 % sicher kannst, bekommen den Stempel „Gemeistert“.',
    'Wird ein neues Spiel freigeschaltet, kommst du mit „Ansehen“ direkt zu den Spielen.'
  ] },
  { v: '0.3.23', date: '2026-12-08', title: 'Heute dran: Hören und zweite Chance', items: [
    'Falsch beantwortete Wörter kommen in „Heute dran“ schon nach 3 bis 5 Fragen noch einmal, höchstens zweimal. Vorher mussten sie bis ganz zum Schluss warten.',
    'Hörfragen kommen früher dran: ab Stufe 2, mit Lese-Rechtschreib-Hilfe schon ab Stufe 1. Zuerst hörst du das Wort, dann wählst du die Übersetzung.'
  ] },
  { v: '0.3.22', date: '2026-12-08', title: 'Labyrinth ohne Zittern, auch ohne Kippen', items: [
    'Labyrinth: Die Kugel zittert nicht mehr, wenn die Hand wackelt, und rollt weicher an. Zweimal tippen richtet das Handy neu aus.',
    'Labyrinth: Wer nicht kippen kann oder mag, wählt „Ohne Kippen spielen“ und tippt direkt auf das Schild mit der richtigen Übersetzung.',
    'Labyrinth: Es gibt jetzt 5 Level statt 3. Mehrere Fehlversuche in einem Level bringen nur noch 1 Punkt.',
    'Buchstabensalat: Gibt es im Buch keine passenden Wörter, erklärt das Spiel warum.',
    'Spiele: Ist das Tageslimit von 30 Spielpunkten erreicht, steht das schon auf der Spieleseite und am Ende jedes Spiels. Spielen darfst du trotzdem.'
  ] },
  { v: '0.3.21', date: '2026-12-08', title: 'Heute dran: neue Wörter ohne Selbsttest', items: [
    'Neue Wörter zeigt „Heute dran“ jetzt erst als Karte „Neues Wort“ und fragt sie dann direkt ab (Auswahl oder Buchstaben). Du musst dich nicht mehr selbst bewerten.',
    'Wer ein neues Wort schon kennt, tippt „Kannte ich schon“ und schreibt es kurz. Stimmt es, springt das Wort gleich weiter nach oben.',
    'Start: Unter „Heute dran“ wählst du das Kapitel, aus dem die neuen Wörter kommen. Sind die meisten Wörter eines Kapitels sicher, schlägt die App das nächste vor.',
    'Statt „10 von 100 Wörtern“ steht dort jetzt, wie lange es ungefähr dauert. Stauen sich viele Wörter, kommen erst keine neuen dazu und zuerst die schwächeren dran. Beim Lesen-und-Schreiben-Modus ist die Menge kleiner.'
  ] },
  { v: '0.3.20', date: '2026-12-08', title: 'Große Bücher bleiben flott', items: [
    'Vokabeln: Lange Kapitel zeigen zuerst 30 Einträge, mit „Weitere anzeigen“ kommen jeweils 30 dazu. Bei Büchern mit vielen Units und hunderten Wörtern lädt die Seite dadurch viel schneller.',
    'Start: Bei langen Kapitelnamen rutscht die Wortanzahl nicht mehr an den Rand. In der Spielauswertung bricht „0 / 0“ nicht mehr um.'
  ] },
  { v: '0.3.19', date: '2026-12-08', title: 'Einstellungen während des Lernens', items: [
    'Tippst du beim Lernen oder in einem Spiel auf „Einstellungen“ (oder Start, Spiele, Vokabeln), wird die Einheit nach der Rückfrage beendet und das gewählte Fenster geöffnet. Vorher landetest du auf der Zusammenfassung. Deine Punkte bleiben erhalten.'
  ] },
  { v: '0.3.18', date: '2026-12-08', title: 'Aufgeräumter', items: [
    'Der blaue Kopfbereich auf dem Start hat keine Deko-Kreise mehr.',
    '„Was ist neu?“: Die Versionsnummer steht als Text beim Datum statt in einem Schildchen.',
    'Der Hinweis zum Installieren der App in den Einstellungen ist kürzer.'
  ] },
  { v: '0.3.17', date: '2026-12-08', title: 'Sauberere Abstände auf dem Handy', items: [
    'Vokabeln: Bei langen Kapitelnamen rutschen die Knöpfe (nach oben, unten, umbenennen, löschen) in eine eigene Zeile, statt den Namen in eine schmale Spalte zu quetschen.',
    'Spiele: Die Anzeige oben rechts bricht nicht mehr mitten in „0 Treffer · 0 Fehler“ um.'
  ] },
  { v: '0.3.16', date: '2026-12-05', title: 'Import meldet vorhandene Wörter', items: [
    'Beim Scannen und beim Datei-Import steht in der Meldung wieder, wie viele Wörter schon im Buch waren, z. B. „2 Vokabeln übernommen · 1 schon vorhanden“.'
  ] },
  { v: '0.3.15', date: '2026-12-05', title: 'Schönere Überschriften', items: [
    'Lange Überschriften brechen gleichmäßig um. Bei „Vokabeln · The New Best Shots 1“ steht die „1“ nicht mehr allein in der zweiten Zeile.'
  ] },
  { v: '0.3.14', date: '2026-12-05', title: 'Spiele: lange Vokabeln passen wieder', items: [
    'Die Spiele nehmen bevorzugt kurze Vokabeln. Lange Wendungen wie „to like / dislike doing sports / …“ kommen nur noch dazu, wenn es zu wenige kurze gibt.',
    'In den Spielen fallen Hinweise in Klammern und „…“ weg, und bei der Übersetzung steht nur die erste Bedeutung, z. B. „vertrauenswürdig“ statt „vertrauenswürdig, glaubhaft, zuverlässig“.',
    'Ein einzelnes langes Wort wird auf Ballon, Karte oder Torschild mit Bindestrich getrennt, statt winzig zu werden. Lange Wörter oben in der Anzeige brechen um.'
  ] },
  { v: '0.3.13', date: '2026-12-05', title: 'Mix: neue Wörter werden zuerst vorgestellt, Karteikarten nur noch als eigener Modus', items: [
    'Im Mix kommt ein Wort, das du noch nie geübt hast, zuerst als Karte „Neues Wort“: Wort, Übersetzung und Beispielsatz, das Wort wird vorgelesen. Mit „Weiter“ geht es zur ersten Frage dazu (Multiple Choice). Die Karte gibt keine Punkte und zählt nicht als Frage.',
    'Karteikarten zum Selbstbewerten kommen im Mix nicht mehr vor. Es gibt sie weiterhin als eigene Lernart „Karteikarten – In Ruhe durchgehen“.'
  ] },
  { v: '0.3.12', date: '2026-12-05', title: 'Besser vorlesen: ohne Klammern, mit „oder“', items: [
    'Hinweise in Klammern wie „(verb + -ing)“ oder „(name of school)“ und Auslassungspunkte „…“ werden beim Vorlesen weggelassen. Auf dem Bildschirm stehen sie weiterhin.',
    'Schrägstriche zwischen Möglichkeiten werden als „or“, „ou“ bzw. „oder“ vorgelesen, z. B. „small / big“ als „small or big“. Aus „Schüler/in“ wird „Schüler oder Schülerin“.'
  ] },
  { v: '0.3.11', date: '2026-12-05', title: 'Neues Englischbuch und besseres Scannen', items: [
    'Das Englischbuch ist jetzt „The New Best Shots 1“ statt „way2go! 5“. Hast du im alten Beispielbuch noch nichts gelernt, wird es ersetzt. Sonst bleibt es da und das neue Buch kommt dazu.',
    'Scannen erkennt Vokabelseiten mit drei Spalten (Wort, Beispielsatz, Übersetzung) viel besser: Beispielsätze und Übersetzungen landen beim richtigen Wort, auch wenn sie über mehrere Zeilen gehen.',
    'Überschriften wie „Introducing yourself“ und die Fußzeile der Seite werden beim Scannen übersprungen. Typische Lesefehler bei Umlauten (z. B. „Héhere“ statt „Höhere“) werden ausgebessert.',
    'Für Eltern: Die Eltern-Einstellungen sind jetzt versteckt. Tippe in den Einstellungen zehnmal schnell hintereinander auf die Versionsnummer, dann erscheint der Elternbereich. Er bleibt offen, bis die App neu geöffnet wird. Die Rechenaufgabe fällt dafür weg.',
    'Neu bei den Vokabeln: „Datei importieren“. Eine Textdatei (.txt) oder Tabelle (.csv) mit einer Vokabel pro Zeile – Wort, Beispielsatz und Übersetzung durch Tab oder Strichpunkt getrennt – landet in derselben Prüfansicht wie beim Scannen. Vorhandene Wörter werden nicht doppelt angelegt.',
    'Die Vokabel-Jagd ist vorerst ausgeblendet.'
  ] },
  { v: '0.3.10', date: '2026-12-03', title: 'Bildschirm bleibt an', items: [
    'Kugel-Labyrinth: Der Bildschirm geht während des Spiels nicht mehr von selbst aus, auch wenn du länger nichts antippst und nur kippst.'
  ] },
  { v: '0.3.9', date: '2026-12-03', title: 'Zwei neue Spiele', items: [
    'Neu: Vokabel-Elfmeter (ab 250 Punkten). Oben steht ein deutsches Wort, im Tor hängen Vokabeln. Wisch den Ball ins richtige Eck oder tippe das Schild an. Bei einer falschen Antwort hält der Tormann.',
    'Neu: Vokabel-Jagd (ab 1200 Punkten). Vor und hinter dir schweben Ballons, Seifenblasen und Sterne, am Boden liegen Geschenke, Schatzkisten und Pilze. Dreh dich mit dem Handy und tippe das Ding mit der passenden Vokabel. Mit Kamera ist dein Zimmer der Hintergrund, ohne Kamera eine Landschaft. Findest du ein Wort nicht, zeigt ein Pfeil die Richtung.',
    'Vokabel-Elfmeter: Stadion mit Zuschauern, ein echter Fußball, Ballschatten und Konfetti bei Toren.',
    'Im Modus „Leichter lesen & schreiben“: beim Elfmeter nur zwei Antworten, 6 Schüsse und keine Zeit pro Schuss; bei der Vokabel-Jagd kein Countdown, weniger Dinge und der Pfeil kommt früher.'
  ] },
  { v: '0.3.8', date: '2026-12-03', title: 'Ehrlich: „sicher“ statt „gelernt“', items: [
    'Der Ring zeigt jetzt, wie sicher du die Wörter heute noch kannst. Ein Wort, das lange nicht dran war, zählt einen Schritt weniger, bis du es wieder übst. Nichts geht verloren: Sobald du es richtig beantwortest, ist der Schritt zurück.',
    'Bei den Wörtern zeigen helle Punkte, wo ein Wort nachgelassen hat. Die Beschreibung dazu sagt „bald wieder üben“.'
  ] },
  { v: '0.3.7', date: '2026-12-03', title: 'Jedes Wort einmal hören', items: [
    'Bei eingeschaltetem Vorlesen hörst du bei jeder Aufgabe das richtige Wort einmal, auch wenn du die richtige Antwort wählst (zum Beispiel bei Multiple Choice von Deutsch nach Englisch oder Französisch). Wurde das Wort schon als Frage vorgelesen, kommt es nicht noch einmal.',
    'In den Einstellungen kannst du das unter „Lösung nach der Antwort vorlesen“ auf „Nur bei Fehlern“ oder „Aus“ ändern.'
  ] },
  { v: '0.3.6', date: '2026-12-03', title: 'Fairere Spiele', items: [
    'Kugel-Labyrinth: Die Antwortfelder liegen immer in Sackgassen, du musst nie über eine falsche Antwort rollen. Nach einer falschen Antwort rollt die Kugel nur ein Feld zurück, nicht mehr an den Start. Die Schilder sind größer.',
    'Die Spiele nehmen jetzt vor allem Wörter, die du schon geübt hast. Wörter mit gleicher Übersetzung kommen nicht mehr zusammen vor, damit eine richtige Antwort nie als falsch zählt.',
    'Buchstabensalat: Richtig gelegte Buchstaben bleiben nach einem Fehlversuch liegen. Neuer Knopf „Anhören“. Lange Wörter passen jetzt in zwei Reihen, und Großschreibung (Monday, English) bleibt erhalten.',
    'Memory: Als Fehlversuch zählt nur noch, wenn du die passende Karte schon gesehen hattest. Größere Schrift auf den Karten und eine neue Rückseite mit Sprechblase.',
    'Buchstabensalat: Die Würfel sind jetzt bunte Bausteine mit runden Kanten.',
    'Luftballons: Die Zeit läuft nicht weiter, wenn die App im Hintergrund ist. Ab 50 % richtigen Tipps gibt es schon 2 Punkte pro Treffer.',
    'Lange Wörter auf Karten, Ballons und Schildern werden auf zwei Zeilen verteilt statt winzig klein.',
    'Im Modus „Leichter lesen & schreiben“: deutsche Wörter werden vorgelesen, Luftballons ohne Countdown und langsamer, Memory mit 4 Paaren, im Buchstabensalat steht der erste Buchstabe schon da.',
    'Buchstabensalat: Ein schneller Extra-Tipp nach dem letzten Buchstaben zählt das Wort nicht mehr doppelt.'
  ] },
  { v: '0.3.5', date: '2026-12-03', title: 'Ein Fehler ist kein Drama', items: [
    'Ein einzelner Fehler bei einem Wort ab Stufe 2 kostet keine Stufe mehr. Das Wort kommt morgen wieder dran. Erst ein zweiter Fehler innerhalb einer Woche setzt es eine Stufe zurück.',
    'Im Modus „Leichter lesen & schreiben“ bekommst du automatisch Buchstaben-Kacheln, wenn ein Wort beim Tippen zweimal nicht geklappt hat.'
  ] },
  { v: '0.3.4', date: '2026-12-03', title: 'Weniger doppelt vorlesen', items: [
    'Neue Einstellung „Lösung nach der Antwort vorlesen“: Immer, Nur bei Fehlern oder Aus. Normal ist „Nur bei Fehlern“, so hörst du nach einer richtigen Antwort nicht jedes Mal dasselbe Wort noch einmal.',
    'Bei „Immer“ wird ein Wort nicht wiederholt, wenn du es in dieser Frage schon gehört hast.',
    'Im Modus „Leichter lesen & schreiben“ bleibt „Immer“ voreingestellt, weil das Anhören dort beim Merken hilft. Den Lautsprecher-Knopf gibt es weiterhin bei jeder Frage.'
  ] },
  { v: '0.3.3', date: '2026-12-03', title: 'Wörter aus Buchstaben bauen', items: [
    'Im Modus „Leichter lesen & schreiben“ baust du Wörter jetzt aus Buchstaben-Kacheln auf, statt sie frei zu tippen. Ab Stufe 3 liegen zwei Buchstaben zu viel dabei.',
    'Bei Tippaufgaben gibt es den Knopf „Leichter machen (Buchstaben)“. Er kostet nichts, die Aufgabe zählt genauso.',
    'In „Heute dran“ kommen im Lese-Schreib-Modus keine freien Tippaufgaben mehr dran, auch Stufe 5 ist über Buchstaben, Hören oder Sätze erreichbar.'
  ] },
  { v: '0.3.2', date: '2026-12-03', title: 'Ehrlicherer Fortschritt', items: [
    'Bei „Heute dran“ kommen Wörter ab Stufe 3 jetzt als Eintippen oder Hören dran. Nur so können sie noch höher steigen. Multiple Choice schiebt den nächsten Termin nicht mehr nach hinten.',
    'Ab Stufe 3 steigt ein Wort auch beim freien Üben erst, wenn die Hälfte der Wartezeit vorbei ist. „100 % gelernt“ heißt damit wirklich: gemerkt. Das dauert etwa einen Monat statt acht Tage.',
    'Die Prozentzahl zählt nur Wörter, die du auch üben kannst (optionale Wörter zählen nicht mit).'
  ] },
  { v: '0.3.1', date: '2026-12-02', title: 'Abwechslungsreicheres Lob, ruhigere Startseite', items: [
    'Das Lob wechselt jetzt: Es passt zur Situation (Wort früher falsch, Serie, fast richtig) und wiederholt sich nicht direkt. Meist reicht ein schlichtes „Richtig.“.',
    'Die Startseite zeigt „Heute dran“ ganz oben. Neue Wörter werden erklärt, und beim ersten Ansehen heißt es „Kannte ich schon“ / „Noch nicht“, ohne dass das als Fehler zählt.',
    'Ruhiger Modus (Leichter lesen & schreiben): keine Punktezeile, keine Serien-Meldungen, keine Prozent, Hinweise verdecken nichts mehr.',
    'Die markierte Stelle im Lösungswort gibt es jetzt auch bei Sätzen, und Merkhilfen auch bei „Fast richtig“.',
    'Wenn eine neue Version der App bereitsteht, erscheint ein Hinweis „Aktualisieren“.',
    '„Fast richtig“ hebt ein Wort nicht mehr eine Stufe höher. Neue Wörter pro Tag zählen für jedes Buch einzeln, und das Tagesziel gilt auch als erreicht, wenn alles Fällige geübt ist.',
    'Fairere Punkte: Pro Tag gibt es höchstens 450 Lernpunkte und zwei Zeitbonus-Runden. Einträge, bei denen Wort und Übersetzung fast gleich sind, geben keine Punkte.',
    'Behoben: Ein Absturz beim Neuladen direkt nach der letzten Antwort einer Wiederholung.'
  ] },
  { v: '0.3.0', date: '2026-12-02', title: 'Heute dran, Tagesziel und mehr Lesehilfen', items: [
    'Neu auf der Startseite: „Heute dran“ zeigt, welche Wörter du jetzt wiederholen solltest, und ein paar neue dazu. Gewusste Wörter kommen später wieder, schwierige schon morgen.',
    'Tagesziel (5, 10 oder 20 Wörter, in den Einstellungen) und eine Serie, die dich ohne Druck begleitet.',
    'Pause-Knopf, der die Uhr anhält, und die Lernzeit „20 Fragen, ohne Uhr“.',
    'Leichter lesen & schreiben: Die Stelle, an der ein Wort anders geschrieben wird, ist markiert, mit kleinen Merkhilfen für b/d, p/q, m/n und ie/ei.',
    'Leichter lesen & schreiben: Langes Drücken auf eine Antwort liest sie vor, auch die Aufgabe lässt sich vorlesen. Die Akzentleiste ist übersichtlicher.',
    '„Schreibweise üben“: Wort ansehen, anhören, abdecken, schreiben. Das gibt keine Punkte und ändert den Lernstand nicht.',
    'Neue Seite „Was ist neu?“ mit Versionsnummer.'
  ] },
  { v: '0.2.0', date: '2026-12-02', title: 'Kindertest, Punkte und Lernstand', items: [
    'Beim ersten Start fragt die App nach dem Buch und ob Lesen oder Schreiben manchmal schwer fällt.',
    'Fairere Punkte: Karteikarten und Multiple Choice bringen weniger als Eintippen, ein Wort steigt höchstens einmal pro Tag auf, und für sehr viel Üben am Tag gibt es nur noch halbe Punkte.',
    'Genauere Prüfung: „something“ für „sth“, britische und amerikanische Schreibweise, optionales „to“ und ähnliche Varianten zählen als richtig.',
    'Jedes Wort zeigt seinen Lernstand als fünf Punkte.',
    'Der Lernstand wird gleich gespeichert, auch wenn du die App schnell schließt.',
    'Schriften werden mit der App ausgeliefert (kein Laden aus dem Internet).'
  ] },
  { v: '0.1.0', date: '2026-12-01', title: 'Erste Version', items: [
    'Vokabeln und Sätze üben: Karteikarten, Multiple Choice, Eintippen, Hören und Satzbau.',
    'Beliebig viele Bücher mit Kapiteln, Vokabeln scannen oder einfügen.',
    'Vorlesen mit besseren Stimmen (auch ohne Internet) und vier Mini-Spiele, die mit Punkten freigeschaltet werden.',
    '„Schwierige Wörter“ und der Modus „Leichter lesen & schreiben“.',
    'Als App installierbar und offline nutzbar.'
  ] }
];
export const VERSION = CHANGELOG[0].v;
