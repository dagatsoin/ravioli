#!/bin/bash
# run.sh: the three slow computed cases of COMPUTED-PROFILE.md, on three builds, against MobX. Runs on GLaDOS.
#   bash bench/computed-fixes/run.sh --out <folder> [--passes 5] [--builds "58d4234 0283ffa f17b3c8"]
# Builds are the l1-build-<sha> folders of judge.sh (tsc, --useDefineForClassFields); a missing one is built here from
# the worktree l0-wt-<sha>. Every process runs under `flock ~/crafter.lock nice -n 10`, one case per process, builds
# alternated (the order is reversed on even passes).
#   tree : bench-rec.js --variant computeds, cases one and toggle, n = 2 000 and 50 000 (default compare of the
#          build; f17b3c8 also with --compare reference, the old behaviour)
#   ivm  : ivm-bench.js, visibleEnemies of 50 000 units, k = 1, 1 and 20 readers, by reference (crafter-a, explicit
#          { compare: 'reference' }) and by content (crafter-b)
#   mobx : the same tree (bench-rec --variant mobx) and mobx-a / mobx-b
set -u
PKG="${CRAFTER_PKG:-$HOME/crafter-cf/packages/crafter}"
REPO="$(cd "$PKG/../.." && pwd)"
B="${CRAFTER_BUILDS:-$HOME/crafter-builds}"
MOBX="${MOBX:-$HOME/crafter/node_modules/mobx}"
OUT=""; PASSES=5; BUILDS="58d4234 0283ffa f17b3c8"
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
cd "$PKG/bench/computed-fixes" || exit 1

build() { # sha
  local sha=$1 dir="$B/l1-build-$1" wt="$B/l0-wt-$1"
  [ -f "$dir/index.js" ] && return 0
  if [ ! -d "$wt" ]; then
    git -C "$REPO" worktree add --detach "$wt" "$sha" >> "$LOG" 2>&1 || return 1
    ln -s "$HOME/crafter/node_modules" "$wt/node_modules"
  fi
  log "BUILD $sha"
  ( cd "$wt/packages/crafter" && flock "$HOME/crafter.lock" nice -n 10 "$HOME/crafter/node_modules/.bin/tsc" --outDir "$dir" --rootDir src --module commonjs --target ES2019 --lib es2019 --moduleResolution node --strict --esModuleInterop --skipLibCheck --useDefineForClassFields --types node src/index.ts >> "$LOG" 2>&1 )
  [ -f "$dir/index.js" ]
}
for s in $BUILDS; do build "$s" || { log "BUILD FAILED $s"; exit 1; }; done

# one process: out-file-stem, command...
run() {
  local stem=$1; shift
  [ -s "$OUT/$stem.json" ] && return 0
  log "START $stem load $(cut -d' ' -f1 /proc/loadavg)"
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
      run "tree-n$n-$sha-p$p" node --expose-gc bench-rec.js --variant computeds --n $n --cases one,toggle --crafter "$D" --mobx "$MOBX"
    done
    for path in crafter-a crafter-b; do
      for r in 1 20; do
        run "ivm-$path-r$r-$sha-p$p" node --expose-gc ivm-bench.js --path $path --crafter "$D" --mobx "$MOBX" --n 50000 --k 1 --readers $r
      done
    done
  done
  # f17b3c8 with the old compare for the tree, and MobX (one process each), once per pass
  D="$B/l1-build-f17b3c8"
  for n in 2000 50000; do
    run "tree-ref-n$n-f17b3c8-p$p" node --expose-gc bench-rec.js --variant computeds --n $n --cases one,toggle --compare reference --crafter "$D" --mobx "$MOBX"
    run "tree-n$n-mobx-p$p" node --expose-gc bench-rec.js --variant mobx --n $n --cases one,toggle --mobx "$MOBX"
  done
  for path in mobx-a mobx-b; do
    for r in 1 20; do
      run "ivm-$path-r$r-mobx-p$p" node --expose-gc ivm-bench.js --path $path --crafter "$D" --mobx "$MOBX" --n 50000 --k 1 --readers $r
    done
  done
  log "PASS $p DONE"
  p=$((p + 1))
done
log "ALL DONE"
