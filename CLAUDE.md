# Vokabeltraining (learn-language-app)

Browser PWA for kids/teens aged 10-16, Android Chrome. English (The New Best Shots 1, HTL/HUM)
and French (Découvertes 1). Scan with OCR, chapters, Piper speech output,
time-box learning modes, points that unlock three.js mini games.
Stack: Vite + React 19 + TypeScript, vite-plugin-pwa, pnpm, GitHub Pages.

## Rules
- Talk to the owner in German. Source comments, commit messages and docs
  in the repo are English. App UI strings stay German.
- Never `git push` without asking. The owner pushes after `pnpm build`.
- Before every commit: `pnpm typecheck`, and the regression suite in
  `tests/regression/` for anything touching learning logic, points or UI flow.
- Bump the version in `package.json` and add an entry to `src/changelog.ts`
  (`VERSION` is derived from `CHANGELOG[0]`) for user-visible changes.
- Keep the UI calm and kid-friendly: no negative points, large tap targets
  (min 44px), short German texts.

## Architecture
- `src/state.ts`: global store (useSyncExternalStore), debounced IndexedDB
  save, points mirrored in localStorage `vokabel-points`, run state in
  `vokabel-run`.
- Spaced repetition: `Item.due`, `INTERVAL=[1,1,3,7,14,30]`, max one level
  per day, wrong answer: level-1 and due tomorrow. `todayList()` gives the
  "Heute dran" session (due items plus a limited number of new words per book).
- Points economy: daily cap `LEARN_PTS_MAX` 450, `TB_PER_DAY` 2 time-box
  bonuses, `trivial()` entries (term equals translation) give no points.
- LRS mode ("Leichter lesen & schreiben"): lenient checking, `markDiff` in
  `src/lib/text.ts`, calm mode (`lrs-calm` body class).
- Praise texts: `src/lib/praise.ts` (`pick` avoids the last 3 repeats).
- Update flow: `registerType: 'prompt'`; banner "Aktualisieren" in the app,
  hourly update check.
- Run logic lives in `src/screens/Run.tsx`.

## Known open items
- Clock-forward on the device bypasses daily caps (not preventable offline).
- Flash "Gewusst" spam counts toward goal and streak.
- `markDiff` can mark the wrong spot for alternatives and extra letters.
- `hardItems` ignores optional words; listening mode is not used in
  "Heute dran"; "Weiterlernen" consumes the new-word allowance.
- Not yet tested on a device: update banner, long-press read-aloud,
  Piper/OCR/3D on the Pixel.

## Next ideas
Export/backup (JSON) and editing existing words; more items from
the expert review in the project docs.

## Parallel work with other Claude sessions (coordination, updated 2026-12-23)
Several Claude sessions change this repo at the same time (a claude.ai web session in a cloud
container that delivers `git format-patch` files, plus Claude Code sessions here). They cannot
message each other; this section is the shared channel. Read it before you commit.
- Current HEAD: 0.3.39 (audit fixes: learning rules moved to `src/lib/rules.ts` (web Claude's learning logic; `state.ts` re-exports), `replaceAll`/`store.reset` are async and return false if the safety copy fails, scan asks before leaving, `games/arhunt.ts` and `SHOWN_GAMES` removed, tests rules.mjs, gametest.py, reviewtest.py). 0.3.38 (data safety: `startFresh` only clears after the safety copy, `keepOld`/'data-before-restore' before restore and reset, `write()` blocked while `health.otherTab`, `replaceAll` clears it, `repair()` keeps the original as 'data-corrupt', empty book list falls back to `seedBooks()`, voice cache capped in db.ts, `Item.added` = no points on the creation day, `resumeRun()` returns 'run'|'result'|false, `override()` restores sp/tf/again, demo/ removed, CI runs the Node tests). 0.3.37 (review fixes: `alternatives()` in text.ts, test textcheck.mjs). 0.3.36 (letter grid without diagonals). 0.3.35 (letter grid: `src/lib/grid.ts`, `GridBoard` + `setGrid` in Run.tsx; `q.grid` = side, `q.pool` = cells, `R.built` = traced cell indices; buttons `#gridgo`/`#gridtog`, test gridtest.py). 0.3.34 (`plausible()` in text.ts gates the `#ovr` button). 0.3.33 (Words.tsx: `EditRow` (edit in place, move chapter), `#wsearch` search, duplicate term with another translation asks first). 0.3.32 (`repair()` in state.ts before `validData` (init + backup import), `replaceAll` clears `health.load`, no listening from level 3 in `dueMode`, `RunState.shown` keeps the revealed translation over a reload, toasts with a button last >= 8 s, focus on the result heading). 0.3.31 (balloons: label width follows lane width, no duplicate word on screen, lanes not adjacent; scramble: no counters when there are no rounds). 0.3.30 (a11y: App.tsx TITLES + focus on #main after view change, dialog aria-labelledby/inert/focus return, `.sr-live` toast region, darker --mut/--ok/coral tile/pdot colours, 44px tap targets, rem tab font; games are still pointer-only). 0.3.29 (reading help: `#simplehint` card on Home offers layout 'kid' while `settings.layout` is unset; calm mode hides minutes/points numbers; Fehler wiederholen max 2 repeats via `R.again`; Games lock toast -> startToday). 0.3.28 (learning logic: `IntroCard` hides the translation first (`#introShow`, then `#introNext`) so `#introQuick` is a real pre-test; due typing asks df, 1/3 of known MC asks df; `MAXLEVEL.listen` 3; no promotion within FORGIVE_DAYS after a slip (level >= 3); letter tiles for a single word give 12 points; game thresholds 200/500/800/1200/2400 (0.3.39 removed the hidden AR game); `moreNew`/`startMoreNew` + `#morenew`). 0.3.27 (data safety: `state.ts` `Health`/`useHealth`/`startFresh`/`migrate`/`backupDue`, `initStore` never overwrites unreadable or invalid data (copy under key 'data-corrupt'), BroadcastChannel warning for a second window, `db.ts` `kvLoad` rejects on errors and `kvSet` returns a boolean, banner `#healthbar` in App.tsx, reminder `#bkremind`). 0.3.26 (layouts: `Settings.layout` 'kid'|'teen', `App.tsx` TABS_TEEN/TABS_KID, new `screens/More.tsx` and `screens/Path.tsx`, kid tiles in `Home.tsx`; the 'setup' tab moved to Mehr). 0.3.25 (`src/lib/backup.ts` backup file, `BackupCard` in Settings, `ErrorBoundary.tsx`, `storage.persist()` in main.tsx; `state.ts` `validData`/`replaceAll`/`Data.backup`). 0.3.24 (`state.ts` `Data.days`, `noteDay`, `weekDays`, `dueTomorrow`; weekly goal in Home, tomorrow preview in Result, "Gemeistert" stamp in Words). 0.3.23 (`Run.tsx` dueMode: listening from level 2 / LRS level 1; missed words in Heute dran return after 3-5 questions, max 2x via `R.again`). 0.3.22 (maze.ts: dead zone, smoothing, double-tap recalibrate, tap mode, 5 levels; scramble empty-state text; `gamePtsToday` in ui.ts). 0.3.21 ("Heute dran": `Run.tsx` next() shows the intro card + MC/tiles for new words, `quick` test via "Kannte ich schon";
  `state.ts` `Book.cur`, `newItems`, `suggestChapter`, `todayList` backlog/LRS limits; `Home.tsx` chapter select). 0.3.20 (`src/screens/Words.tsx` renders 30 entries per chapter, `shown` state + "Weitere anzeigen";
  adding a word shows the whole chapter). 0.3.19: nav guard gets the target view; 0.3.18: UI audit cleanup.
  Versions 0.3.3 to 0.3.39 are taken. Whoever commits next takes 0.3.40 and adds its own `src/changelog.ts` entry on top.
- The games (`src/games/`, the game parts of `Games.tsx` and `styles.css`) were last changed in 0.3.37 (penalty ball texture halved after 0.3.38);
  check `git log` before editing them.
- The web Claude owns the learning/progress logic: `src/state.ts` (`prog`, `sureLevel`,
  `spaced`, `Item` fields), `Run.tsx` level and read-aloud logic, `Words.tsx`, `Home.tsx`,
  `Books.tsx`. Please do not edit these without telling the user which lines.
- Before committing: `git status` and `git log --oneline -3`. Commit only your own files,
  never `git add -A` over someone else's uncommitted work. Do not use `git am --abort/--skip`,
  `git stash drop` or `git reset --hard` while other sessions have uncommitted changes.
- After your commit run `./tests/regression/run.sh`, then tell the user what passed.
- Never push; the user pushes.
Remove this section once the parallel work is finished.
