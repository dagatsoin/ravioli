#!/bin/bash
# ivm-content.sh: visibleEnemies (ivm-bench.js, k = 1) at n = 2 000 and 50 000, 1 and 20 readers, by reference
# (crafter-a) and by content (crafter-b), for the builds given; and the content-comparison bench of
# bench/computed-content-bench.js (part A: equal / first / last / length; part B: the scene), alternated passes.
# Runs on GLaDOS, every process under flock + nice.
#   bash bench/computed-fixes/ivm-content.sh --out <folder> --builds "f17b3c8 02a307b" [--passes 5]
set -u
PKG="${CRAFTER_PKG:-$HOME/crafter-cf/packages/crafter}"
B="${CRAFTER_BUILDS:-$HOME/crafter-builds}"
MOBX="${MOBX:-$HOME/crafter/node_modules/mobx}"
OUT=""; PASSES=5; BUILDS="f17b3c8 02a307b"
while [ $# -gt 0 ]; do
  case "$1" in
    --out) OUT=$2; shift 2;;
    --passes) PASSES=$2; shift 2;;
    --builds) BUILDS=$2; shift 2;;
    *) echo "unknown option $1" >&2; exit 2;;
  esac
done
[ -n "$OUT" ] || { echo "--out is required" >&2; exit 2; }
BUILDS=${BUILDS//,/ } # a comma-separated list is accepted too
mkdir -p "$OUT"
LOG="$OUT/log.txt"
log() { echo "$(date +%T) $*" >> "$LOG"; }
cd "$PKG" || exit 1
run() { # stem command...
  local stem=$1; shift
  [ -s "$OUT/$stem.json" ] && return 0
  flock "$HOME/crafter.lock" nice -n 10 "$@" > "$OUT/$stem.part" 2> "$OUT/$stem.err"
  local rc=$?
  [ $rc = 0 ] && mv "$OUT/$stem.part" "$OUT/$stem.json"
  log "END $stem rc=$rc"
}
p=1
while [ "$p" -le "$PASSES" ]; do
  if [ $((p % 2)) = 1 ]; then ORDER="$BUILDS"; else ORDER=$(echo "$BUILDS" | tr ' ' '\n' | tac | tr '\n' ' '); fi
  for sha in $ORDER; do
    D="$B/l1-build-$sha"
    for n in 2000 50000; do
      for path in crafter-a crafter-b; do
        for r in 1 20; do
          run "ivm-$path-n$n-r$r-$sha-p$p" node --expose-gc bench/computed-fixes/ivm-bench.js --path $path --crafter "$D" --mobx "$MOBX" --n $n --k 1 --readers $r
        done
      done
    done
    run "content-$sha-p$p" node --expose-gc bench/computed-fixes/content-bench.js --crafter "$D" --json "$OUT/content-$sha-p$p.data.json" --pass $p --ns 2000,50000 --scene-ns 2000,50000
  done
  log "PASS $p DONE"
  p=$((p + 1))
done
log "ALL DONE"
