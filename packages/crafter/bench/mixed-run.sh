#!/bin/bash
# mixed-run.sh: declared cases in a declared-only process, after an observable warm-up, and interleaved with observable
# steps (bench/mixed-warm.js as a preload), same protocol as the judge (bench/judge/judge.sh), one build.
#   bash mixed-run.sh <build folder> <out folder> <bench folder> [passes] [--trace-deopt]
# <bench folder> holds bench.js (and, one level up or here, mixed-warm.js through $WARM). Results: <out>/<set>-n<n>-<mode>-p<pass>.json
# Modes: none (declared-only), warm, interleave. Every process under `flock ~/crafter.lock nice -n 10`.
# With --trace-deopt (as the 5th argument) one process per mode and set runs with `node --trace-deopt` and the log is
# kept as <out>/deopt-<set>-<mode>.log (counted by mixed-deopt.sh, not read raw).
set -u
BUILD=$1; OUT=$2; BENCH=$3; PASSES=${4:-6}; TRACE=${5:-}
WARM=${WARM:-$HOME/open717/mixed-warm.js}
mkdir -p "$OUT"
MAIN="root field,element field,push / pop,map value,set member,set member (rotating),step without change,insert at head,move one element"
APPLY="applyBatch root field,applyBatch element field,applyBatch push / pop,applyBatch map value,applyBatch set member,applyBatch set member (rotating),applyBatch insert at head,applyBatch move one element"
HOT="--warm 20000 --windows 5 --steps 1000"
# set|variant|only
SPECS=(
  "main|crafter|$MAIN"
  "sub-main|crafterSub|$MAIN"
  "inv-main|crafterInv|root field,move one element,push / pop"
  "apply|crafter|$APPLY"
  "types8|crafter|types x8 field write,types x8 field read (100),types x8 create"
)
modes_for() { # pass -> rotated order of the three modes
  case $(( $1 % 3 )) in 1) echo "none warm interleave";; 2) echo "warm interleave none";; *) echo "interleave none warm";; esac
}
if [ "$TRACE" = "--trace-deopt" ]; then
  for spec in "${SPECS[@]}"; do
    IFS='|' read -r set var only <<< "$spec"
    for mode in none warm interleave; do
      f="$OUT/deopt-$set-$mode"
      [ -s "$f.log" ] && continue
      m=""; [ "$mode" != none ] && m="$mode"
      MIXED=$m MIXED_BUILD=$BUILD flock "$HOME/crafter.lock" nice -n 10 node --trace-deopt --expose-gc --require "$WARM" "$BENCH/bench.js" --crafter "$BUILD" --json "$f.json" --no-stop --nodes 2000 --readers 0 --variants "$var" --rotate $HOT --only "$only" > "$f.log" 2> "$f.err"
      echo "$(date +%T) deopt $set $mode rc=$?" >> "$OUT/log.txt"
    done
  done
  echo "TRACE DONE" >> "$OUT/log.txt"
  exit 0
fi
p=1
while [ "$p" -le "$PASSES" ]; do
  for n in 2000 50000; do
    for mode in $(modes_for "$p"); do   # hydration of a declared world from its wire form
      f="$OUT/hydration-n$n-$mode-p$p"
      [ -s "$f.json" ] && continue
      m=""; [ "$mode" != none ] && m="$mode"
      MIXED=$m MIXED_BUILD=$BUILD flock "$HOME/crafter.lock" nice -n 10 node --expose-gc --require "$WARM" "$(dirname "$WARM")/mixed-hydration.js" "$BUILD" "$n" 15 "$f.json" > "$f.txt" 2> "$f.err"
      echo "$(date +%T) hydration n$n $mode p$p rc=$?" >> "$OUT/log.txt"
    done
    for spec in "${SPECS[@]}"; do
      IFS='|' read -r set var only <<< "$spec"
      for mode in $(modes_for "$p"); do
        f="$OUT/$set-n$n-$mode-p$p"
        [ -s "$f.json" ] && continue
        m=""; [ "$mode" != none ] && m="$mode"
        MIXED=$m MIXED_BUILD=$BUILD flock "$HOME/crafter.lock" nice -n 10 node --expose-gc --require "$WARM" "$BENCH/bench.js" --crafter "$BUILD" --json "$f.json" --no-stop --nodes "$n" --readers 0 --variants "$var" --rotate $HOT --only "$only" > "$f.txt" 2> "$f.err"
        echo "$(date +%T) $set n$n $mode p$p rc=$?" >> "$OUT/log.txt"
      done
    done
  done
  p=$((p + 1))
done
echo "ALL DONE" >> "$OUT/log.txt"
