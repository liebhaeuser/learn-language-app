# Testdatensätze

Sicherungsdateien zum Einspielen über Einstellungen → „Sicherung laden“ (Fälligkeiten sind relativ zum Erzeugungstag, bei Bedarf neu erzeugen mit `python3 tests/data/make_testdata.py`).

| Datei | Inhalt |
|---|---|
| 1-neustart.json | ein Buch, ein Kapitel, 15 neue Wörter, 0 Punkte |
| 2-schulbuch.json | 3 Units, 100 Wörter, eine Woche Lernverlauf, 640 Punkte |
| 3-gross.json | 20 Units, 800 Wörter, etwa 60 überfällig, 3000 Punkte |
| 4-zwei-buecher.json | Englisch und Französisch, je 120 Wörter, gemischte Stufen, 1500 Punkte |

Die Wörter sind künstlich (Adjektiv + Nomen) und nur für Größen- und Verlaufstests gedacht.
