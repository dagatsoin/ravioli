#!/usr/bin/env bash
# The measures of the projections engine on one Linux PC (WSL jared-poste), from a git bundle (ME0). Never on the Mac.
# A series is never split between two machines. Detached, resumable at the process level.
#   bash run.sh ROOT verify     the port proven: one checksum for every path
#   bash run.sh ROOT measure1   the copy alone, after lot L2a (5 passes)
#   bash run.sh ROOT smoke2     the smoke of the engine, after lot L2b (5 passes)
#   bash run.sh ROOT baselines  P, PS, W, D on the cases, before the engine exists
#   bash run.sh ROOT full       every case, two processes of 5 passes per configuration, sides in ABBA order
# ROOT holds projections.bundle (the branch), run.sh and, optionally, bench-review.txt (the commit of the bench's review,
# written in the header) and commit.txt (the commit to measure; default: the tip of feature/projections-l2).
# Launch from the Mac, PC2 alone under a reservation, PC1 if PC2 gives no empty slot (HOLD_MACHINE=pc1):
#   HOLD_ARG=<mode> HOLD_PROGRESS=ROOT/progress-<mode>.txt node ~/dev/_perf-ravioli/r5/hold-start.mjs proj-bench ROOT ROOT/run.sh 100 alone
# Results: ROOT/<mode>/out-<commit>/summary.md, then ROOT/<mode>/DONE (first line PASS or FAIL, with the commit).
set -u
[ $# -ge 2 ] || { echo "usage: bash run.sh ROOT verify|measure1|smoke2|baselines|full"; exit 2; }
[ "$(uname -s)" = Linux ] || { echo "run.sh runs on a PC, not on $(uname -s)"; exit 2; }
ROOT="$(cd "$1" && pwd)" || exit 2
MODE="$2"
case "$MODE" in verify | measure1 | smoke2 | baselines | full) ;; *) echo "unknown mode $MODE"; exit 2 ;; esac
SELF="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
[ -f "$ROOT/projections.bundle" ] || { echo "no projections.bundle in $ROOT"; exit 2; }
if [ "$(id -u)" = 0 ]; then
  chown -R qa: "$ROOT" || exit 2
  exec runuser -u qa -- env HOME=/home/qa bash "$SELF" "$ROOT" "$MODE"
fi

BASE="$ROOT/$MODE"
mkdir -p "$BASE" || exit 2
# the results of a commit have a folder of their own, known once the commit is
COMMIT=""
OUT=""
# hold-start.mjs reads ROOT/progress.txt, or HOLD_PROGRESS: give it this file
PROG="$ROOT/progress-$MODE.txt"
exec >> "$BASE/run.log" 2>&1 < /dev/null
exec 9> "$ROOT/lock"
flock -n 9 || { echo "another run holds $ROOT/lock"; exit 1; }
cd "$ROOT" || exit 2
export PATH="${NODE_DIR:-/home/qa/ravioli-freeze-448712a6/node-v22.21.1-linux-x64/bin}:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
export NO_COLOR=1
export LC_ALL=C

FAILED=0
[ -f "$BASE/DONE" ] && mv "$BASE/DONE" "$BASE/DONE.$(date -u +%Y%m%dT%H%M%SZ)"
log() { echo "$(date -u +%FT%TZ) $* | $(uptime)" >> "$PROG"; }
stop() { FAILED=1; log "STOP: $*"; exit 1; }
finish() {
  local code=$? verdict=PASS
  if [ -n "$OUT" ] && [ -n "${BENCH:-}" ] && [ -f "$BENCH/agg.js" ]; then node "$BENCH/agg.js" "$OUT" > "$OUT/summary.md" 9>&- || FAILED=1; fi
  if [ "$code" != 0 ] || [ "$FAILED" != 0 ]; then verdict=FAIL; fi
  printf '%s %s %s\n' "$verdict" "$(date -u +%FT%TZ)" "${COMMIT:-no-commit}" > "$BASE/DONE"
  log "run end $verdict"
}
trap finish EXIT
trap 'exit 130' INT TERM

echo "$(date -u +%FT%TZ) run start pid $$ mode $MODE user $(id -un) | $(uptime)" >> "$PROG"
for tool in node npx git flock timeout; do
  command -v "$tool" > /dev/null || stop "$tool not found"
done

# 1. The tree of the measured commit, from the bundle.
if [ -f "$ROOT/commit.txt" ]; then REF="$(cat "$ROOT/commit.txt")"; else REF="origin/feature/projections-l2"; fi
if [ ! -d "$ROOT/clone/.git" ]; then git clone -q -n "$ROOT/projections.bundle" "$ROOT/clone" 9>&- || stop "clone of the bundle"; fi
COMMIT="$(git -C "$ROOT/clone" rev-parse --verify "$REF^{commit}")" || stop "no commit $REF in the bundle"
OUT="$BASE/out-$COMMIT"
mkdir -p "$OUT" || stop "no folder $OUT"
TREE="$ROOT/tree-$COMMIT"
if [ ! -d "$TREE/.git" ]; then git clone -q -n "$ROOT/projections.bundle" "$TREE" 9>&- || stop "clone of the tree"; fi
git -C "$TREE" checkout -q --detach "$COMMIT" || stop "checkout of $COMMIT"
BENCH="$TREE/packages/projections/bench"
log "tree ready $COMMIT"

# 2. Install, then build: one Crafter for every side (the options of its bench/build.sh), and the engine.
if [ ! -f "$TREE/.installed" ]; then
  ( cd "$TREE" && timeout -k 30 1200 npx --yes yarn@1.22.22 install --frozen-lockfile --ignore-scripts ) > "$BASE/install.log" 2>&1 9>&- || stop "install, see install.log"
  : > "$TREE/.installed"
fi
TSC="$TREE/node_modules/.bin/tsc"
CRAFTER="$TREE/.build/crafter"
ENGINE="$TREE/.build/engine"
(
  PKG="$TREE/packages/crafter"
  OUT_DIR="$CRAFTER"
  flags="$(sed -n '/--outDir/,$p' "$PKG/bench/build.sh")"
  [ -n "$flags" ] || exit 1
  OUT="$OUT_DIR"
  eval "set -- $flags"
  cd "$PKG" && timeout -k 30 600 "$TSC" "$@"
) > "$BASE/build-crafter.log" 2>&1 9>&- || stop "build of crafter, see build-crafter.log"
# the declarations of Crafter, which the types of the engine's adapter read
( cd "$TREE/packages/crafter" && timeout -k 30 600 "$TSC" -p tsconfig.build.json ) > "$BASE/build-types.log" 2>&1 9>&- || stop "build of crafter's types"
( cd "$TREE/packages/projections" && timeout -k 30 600 "$TSC" -p tsconfig.build.json --outDir "$ENGINE" ) > "$BASE/build-engine.log" 2>&1 9>&- || stop "build of the engine"
[ -f "$CRAFTER/index.js" ] && [ -f "$ENGINE/core/index.js" ] || stop "a build is missing"
log "builds done"

REVIEW=""
[ -f "$ROOT/bench-review.txt" ] && REVIEW="$(head -n1 "$ROOT/bench-review.txt")"
MACHINE="$(hostname)" CPU="$(grep -m1 'model name' /proc/cpuinfo | cut -d: -f2)" COMMIT="$COMMIT" REVIEW="$REVIEW" \
  node -e 'console.log(JSON.stringify({ machine: process.env.MACHINE, cpu: (process.env.CPU || "").trim(), node: process.version, branchCommit: process.env.COMMIT, benchReviewCommit: process.env.REVIEW, date: new Date().toISOString() }))' \
  > "$OUT/machine.json" || stop "machine.json"

# 3. One process. A result with exit 0 is kept on a rerun.
one() {
  local name="$1" s
  shift
  if [ -f "$OUT/$name.exit" ] && [ "$(cat "$OUT/$name.exit")" = 0 ]; then log "$name skip"; return; fi
  log "$name start"
  timeout -k 30 3600 node --expose-gc --max-old-space-size=3072 "$BENCH/engine-bench.js" "$@" \
    --crafter "$CRAFTER" --engine "$ENGINE" > "$OUT/$name.json" 2> "$OUT/$name.err" 9>&-
  s=$?
  echo "$s" > "$OUT/$name.exit"
  [ "$s" = 0 ] || FAILED=1
  log "$name end exit $s"
}

# cfg CASE "SIDES" [args]: REPS processes per side, the sides in order on odd reps and reversed on even ones (ABBA).
# A side is <side> or <side>:<terminal>[:decimal].
REPS=1
cfg() {
  local id="$1" sides="$2" rep side reversed extra tag list
  shift 2
  tag="$(printf '%s' "$*" | tr -c 'a-z0-9' '_')"
  for ((rep = 1; rep <= REPS; rep++)); do
    list="$sides"
    if ((rep % 2 == 0)); then
      reversed=""
      for side in $sides; do reversed="$side $reversed"; done
      list="$reversed"
    fi
    for side in $list; do
      IFS=: read -r -a extra <<< "$side"
      local argv=(--side "${extra[0]}" --case "$id" --passes 5 --budget 5)
      [ -n "${extra[1]:-}" ] && argv+=(--terminal "${extra[1]}")
      [ "${extra[2]:-}" = decimal ] && argv+=(--decimals 1)
      one "$id-$tag-${side//:/-}-r$rep" "${argv[@]}" "$@"
    done
  done
}

GATED="T TS P PS W D"
C7="T:count T:sum T:sum:decimal T:group P:count P:sum P:group"

# A series whose verify fails stops before its first figure (ME1, 6).
verified() {
  one verify --side verify
  [ "$(cat "$OUT/verify.exit")" = 0 ] || stop "verify failed, see verify.json and verify.err"
}

case "$MODE" in
  verify)
    verified
    ;;
  measure1)
    REPS=2
    verified
    for k in 1 100 5000; do cfg M1 "copy source W P" --k "$k"; done
    cfg F2 "copy W" --k 100 --items nested
    cfg F4 "copy source W" --k 100 --work churn --sort none
    ;;
  smoke2)
    REPS=2
    verified
    cfg C2 "$GATED" --k 100
    cfg C5 "$GATED" --k 100 --player 1
    cfg C7 "$C7" --k 100
    cfg F1 "TS PS W" --k 100
    cfg F4 "T TS PS W" --k 100 --work churn --sort none
    cfg F5 "T P" --k 0 --player 1
    cfg C9 "T P W" --k 100
    ;;
  baselines)
    REPS=2
    verified
    for k in 1 100 250 500 1000 2500 5000; do cfg B "P PS W D" --k "$k"; done
    cfg B "P PS W D" --k 100 --player 1
    ;;
  full)
    REPS=2
    verified
    for readers in 1 20; do cfg C1 "$GATED" --k 1 --readers "$readers"; done
    cfg C2 "$GATED" --k 100
    cfg C3 "$GATED" --k 5000
    for k in 250 500 1000 2500; do cfg C4 "T P W D" --k "$k"; done
    cfg C5 "$GATED" --k 100 --player 1
    for n in 5000 200000; do
      cfg C6 "T P W" --n "$n" --k 100
      cfg C6 "T P W" --n "$n" --k "$((n / 100))"
    done
    for k in 1 100 5000; do cfg C7 "$C7" --k "$k"; done
    cfg C8 "T P W" --k 100 --sort dist --pick hot
    for n in 50000 200000; do cfg C9 "T P W" --n "$n" --k 100; done
    for k in 1 100 5000; do cfg F1 "TS PS W" --k "$k"; done
    cfg F2 "TS PS W" --k 100
    cfg F2 "T TS W" --k 100 --items nested
    cfg F4 "T TS PS W" --k 100 --work churn --sort none
    cfg F5 "T P" --k 0 --player 1
    cfg S1 "T" --k 100 --work swap-head
    cfg S2 "T" --k 100 --work swap-terminal
    cfg K1 "T" --k 100 --check 1
    cfg K2 "T" --k 100 --work probation
    ;;
esac
exit 0
