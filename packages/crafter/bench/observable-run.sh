#!/bin/bash
# observable-run.sh: runs bench/observable-bench.js for the three variants (mobx, observable, declared), n = 2 000 and
# 50 000, readers 0 and 1, P passes (the variant order turns from one pass to the next), one process each, under the
# machine lock. Results: <out>/<variant>-n<n>-r<readers>-p<pass>.json. A pass whose json exists is skipped.
#   bash observable-run.sh <build folder> <out folder> [passes] [bench folder]
set -u
BUILD=$1; OUT=$2; PASSES=${3:-5}; BENCH=${4:-$HOME/crafter-builds/obs-bench}
export NODE_PATH="${NODE_PATH:-$HOME/crafter/node_modules}"   # mobx
mkdir -p "$OUT"
p=1
while [ "$p" -le "$PASSES" ]; do
  case $((p % 3)) in
    1) ORDER="mobx observable declared";;
    2) ORDER="observable declared mobx";;
    *) ORDER="declared mobx observable";;
  esac
  for n in 2000 50000; do
    for r in 0 1; do
      for v in $ORDER; do
        f="$OUT/$v-n$n-r$r-p$p"
        [ -s "$f.json" ] && continue
        flock "$HOME/crafter.lock" nice -n 10 node --expose-gc "$BENCH/observable-bench.js" --crafter "$BUILD" --variant "$v" --nodes "$n" --readers "$r" --sub "${SUB:-0}" --json "$f.json" > "$f.txt" 2>&1
        echo "$(date +%T) $v n$n r$r p$p rc=$?" >> "$OUT/log.txt"
      done
    done
  done
  p=$((p + 1))
done
echo "ALL DONE" >> "$OUT/log.txt"
