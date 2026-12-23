#!/usr/bin/env bash
# Run the regression suite: ./tests/regression/run.sh [test.py ...]
# Sets up a local venv with Playwright on first run and starts Vite on :8791 (REG_PORT)
# unless something is already listening there.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
PORT=${REG_PORT:-8791}   # another port: REG_PORT=9000 ./tests/regression/run.sh
export REG_BASE="http://127.0.0.1:$PORT/"
PY="$HERE/.venv/bin/python"

if [ ! -x "$PY" ]; then
  python3 -m venv "$HERE/.venv" && "$PY" -m pip install -q playwright && "$PY" -m playwright install chromium || exit 1
fi

SERVER_PID=""
# The tests expect the app at "/", not at the GitHub Pages base path.
if ! curl -s -o /dev/null "http://127.0.0.1:$PORT/"; then
  (cd "$REPO" && BASE=/ exec pnpm exec vite --host 127.0.0.1 --port $PORT --strictPort) >"${TMPDIR:-/tmp}/vokabel-regression-vite.log" 2>&1 &
  SERVER_PID=$!
  trap '[ -n "$SERVER_PID" ] && kill $SERVER_PID 2>/dev/null' EXIT
  for _ in $(seq 60); do curl -s -o /dev/null "http://127.0.0.1:$PORT/" && break; sleep 0.5; done
fi

if [ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/src/main.tsx")" != 200 ]; then
  echo "No app at http://127.0.0.1:$PORT/ (start it with BASE=/, or free the port)." >&2; exit 1
fi

TESTS=("$@")
[ ${#TESTS[@]} -eq 0 ] && TESTS=(apptest booktest chaptest lrstest lettertest forgivetest suretest pointstest round2 uxfix jonasfix phase2 phase2b newstest captest fixtest saytest mixintro backuptest layouttest datatest pretest lrs2test a11ytest wordedit gridtest)

total_fail=0; total=0; bad=()
for t in "${TESTS[@]}"; do
  t="${t%.py}"
  out="$("$PY" "$HERE/$t.py" 2>&1)"; rc=$?
  pass=$(grep -c '^PASS' <<<"$out"); fail=$(grep -c '^FAIL' <<<"$out")
  exc=$(grep -cE '^(EXC|Traceback)' <<<"$out")
  total=$((total + pass + fail)); total_fail=$((total_fail + fail))
  if [ "$fail" -gt 0 ] || [ "$exc" -gt 0 ] || [ $rc -ne 0 ]; then
    bad+=("$t"); printf '✗ %-12s %3d pass %3d fail\n' "$t" "$pass" "$fail"
    grep -E '^(FAIL|EXC)|Error' <<<"$out" | sed 's/^/    /' | head -20
  else
    printf '✓ %-12s %3d pass\n' "$t" "$pass"
  fi
done
for f in chk4 chk5; do node "$HERE/$f.mjs" >/dev/null || bad+=("$f"); done
node "$HERE/scanparse.mjs" >/dev/null || bad+=("scanparse")
node "$HERE/speaktext.mjs" >/dev/null || bad+=("speaktext")
node --test "$HERE/mixtest.mjs" >/dev/null 2>&1 || bad+=("mixtest")
node "$HERE/gametext.mjs" >/dev/null || bad+=("gametext")
node "$HERE/textcheck.mjs" >/dev/null || bad+=("textcheck")

echo "----"; echo "$((total - total_fail))/$total checks passed"
[ ${#bad[@]} -eq 0 ] || { echo "Problems in: ${bad[*]}"; exit 1; }
