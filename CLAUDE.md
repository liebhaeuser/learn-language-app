# Vokabeltraining (learn-language-app)

Browser PWA for kids/teens aged 10-16, Android Chrome. English (way2go! 5)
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

## Parallel work with the web Claude (coordination, added 2026-12-03)
A second Claude (claude.ai session in a cloud container) also changes this repo and
delivers its changes as `git format-patch` files that the user applies here. To avoid
conflicts:
- Claude Code owns the games (`src/games/`) and commits them first, with the next
  free version number and its own `src/changelog.ts` entry. Tell the user right
  after committing so the web Claude can sync to your HEAD.
- The web Claude owns the progress logic (`prog()` / "sicher" value / stars in
  `src/state.ts`, `Home.tsx`, `Words.tsx`, `Books.tsx`). Do not change these or
  `Run.tsx` level logic without telling the user; if you must, name the lines.
- `package.json` version and `src/changelog.ts` are the usual conflict spots:
  whoever commits second takes the next free version number (0.3.5 is used; the
  web Claude plans 0.3.7 after your 0.3.6).
- After your commit run `./tests/regression/run.sh` and report the result to the user.
Remove this section once both sides are done.
