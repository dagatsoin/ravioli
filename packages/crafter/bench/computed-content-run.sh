#!/bin/bash
# Runs bench/computed-content-bench.js for N passes on GLaDOS, one process per pass, each under the shared lock.
#   bash computed-content-run.sh <build folder> <result folder> [passes] [script] [part]
# script: a copy of computed-content-bench.js (default ccbench.js next to this file); part: A, B, C or a mix (default AB).
BUILD=$1; OUT=$2; N=${3:-10}
HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT=${4:-$HERE/ccbench.js}
PART=${5:-AB}
mkdir -p "$OUT"
p=1
while [ "$p" -le "$N" ]; do
  if [ ! -s "$OUT/cc-p$p.json" ]; then
    flock "$HOME/crafter.lock" nice -n 10 node --expose-gc "$SCRIPT" --crafter "$BUILD" --mobx "$HOME/crafter/node_modules/mobx" --part "$PART" --pass "$p" --json "$OUT/cc-p$p.json" > "$OUT/cc-p$p.txt" 2>&1
  fi
  p=$((p + 1))
done
echo done > "$OUT/DONE"
