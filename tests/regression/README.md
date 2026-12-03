# Regression tests (browser, Playwright for Python)

These scripts were written in a sandbox and are the app's regression suite
(about 300 checks: learning modes, points caps, spaced repetition, LRS mode,
praise, update page, crash fixes).

They are **not yet portable**. Before the first run on a normal machine:

- `pip install playwright` and `playwright install chromium`, then replace
  `executable_path='/usr/bin/google-chrome'` with the default Chromium
  (or your own Chrome path).
- The scripts open `http://127.0.0.1:8765/`. Start `pnpm dev --port 8765`
  (or serve a build there). `build-container.mjs` is the sandbox-only
  esbuild bundle with stubbed three/tesseract/piper; with Vite the real
  build works, but 3D, OCR and TTS are not exercised.
- Helper scripts are loaded via `exec(open('/tmp/phase2.py')...)`. Change
  these paths to `tests/regression/...` (phase2.py, phase2b.py hold
  `solve`, `run_all`, `day`, `newpage`, `setup`, `quit_run`).
- `CLOCK`: an init script shifts `Date` through `localStorage.__off`, used to
  simulate later days for spaced repetition.

Suggested order: apptest, booktest, chaptest, lrstest, pointstest, round2,
uxfix, jonasfix, phase2, phase2b, newstest, captest, fixtest.
`chk4.mjs` / `chk5.mjs` check `markDiff` directly with Node.

## sim100.py: simulated users until 100 %
`python3 sim100.py NAME LRS(0/1) WRONG_RATE MODE(today|timebox) OPTIONAL_N BOOK(en|fr) MAXDAYS`
plays a simulated user day by day (clock shifted) until the progress ring shows 100 %
and logs levels, ring text and result percentages to `/tmp/sim_NAME.log`.
Last results (v0.3.2, no mistakes): "Heute dran" 31-32 days, "Weiterlernen" 17 days.
Same path adjustments as above are needed.
