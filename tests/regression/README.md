# Regression tests (browser, Playwright for Python)

The app's regression suite (about 210 checks: learning modes, points caps,
spaced repetition, LRS mode, letter tiles (`lettertest`), praise, update page,
crash fixes).

```sh
./tests/regression/run.sh              # everything
./tests/regression/run.sh pointstest   # single scripts
```

Needs Python 3, Node >= 22.18 and `pnpm install`. The first run creates
`.venv/` here and downloads Playwright's Chromium. The runner starts Vite on
`127.0.0.1:8791` (change with `REG_PORT`) with `BASE=/` (the tests expect the app at the root) or
reuses a server already listening there.

- Single script by hand: `BASE=/ pnpm exec vite --host 127.0.0.1 --port 8791`,
  then `tests/regression/.venv/bin/python tests/regression/apptest.py`.
- `CHROME=/path/to/chrome` uses another browser, `HEADED=1` shows it,
  `REG_OUT=dir` sets where screenshots go (default: system temp dir).
- All non-local requests are blocked by most scripts; 3D, OCR and TTS are not
  exercised (apptest blocks three and tesseract to test the error messages).
- Shared settings live in `rt.py`; `phase2.py` / `phase2b.py` also hold the
  helpers `solve`, `run_all`, `day`, `newpage`, `setup`, `quit_run`.
- `CLOCK`: an init script shifts `Date` through `localStorage.__off`, used to
  simulate later days for spaced repetition.
- `rules.mjs` checks level, due day, points and multiple-choice distractors (`src/lib/rules.ts`); run by the runner and CI.
- `scanparse.mjs` checks the scan parser (`parseOCR`) on synthetic three-column OCR output;
  the runner runs it with Node.
- `speaktext.mjs` checks `spokenText` (bracketed notes and "…" are not read aloud); run by the runner.
- `mixtest.mjs` (node:test) checks the mix selection in `src/lib/mix.ts`: no self-rated cards, one "Neues Wort" per word, then MC; run by the runner.
- `mixintro.py` plays a mix round: "Neues Wort" card, focus on „Weiter“, no points/level change, then MC; time box ending while the card is open.
- `gametext.mjs` checks the short game labels in `src/lib/gameText.ts` (no notes in brackets, first meaning, short words first); run by the runner.
- `gametest.py` opens every shown mini game and ends it (needs WebGL, which headless Chromium has).

## sim100.py: simulated users until 100 %
With a server running (`BASE=/ pnpm exec vite --host 127.0.0.1 --port 8791`):
`tests/regression/.venv/bin/python tests/regression/sim100.py NAME LRS(0/1) WRONG_RATE MODE(today|timebox) OPTIONAL_N BOOK(en|fr) MAXDAYS`
plays a simulated user day by day (clock shifted) until the progress ring shows 100 %
and logs levels, ring text and result percentages to `sim_NAME.log` in the output
directory (`REG_OUT`, default `vokabel-regression/` in the system temp dir).
It is a separate tool and not part of `run.sh`.
Last results (v0.3.2, no mistakes): "Heute dran" 31-32 days, "Weiterlernen" 17 days.
