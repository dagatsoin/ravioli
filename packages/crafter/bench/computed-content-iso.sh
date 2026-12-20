#!/bin/bash
# One variant per process, alternated, for the scene (part B) at n = 50 000: isolates the order and heap effects of a
# process that runs the four variants one after the other.
#   bash computed-content-iso.sh <build folder> <result folder> [rounds] [script]
BUILD=$1; OUT=$2; N=${3:-6}
HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPT=${4:-$HERE/ccbench.js}
mkdir -p "$OUT"
r=1
while [ "$r" -le "$N" ]; do
  if [ $((r % 2)) = 1 ]; then ORDER="ref content"; else ORDER="content ref"; fi
  for v in $ORDER; do
    f="$OUT/iso-$v-r$r"
    [ -s "$f.json" ] || flock "$HOME/crafter.lock" nice -n 10 node --expose-gc "$SCRIPT" --crafter "$BUILD" --mobx "$HOME/crafter/node_modules/mobx" --part B --scene-ns 50000 --steps invisible,toggle,swap --variants "$v" --json "$f.json" > "$f.txt" 2>&1
  done
  r=$((r + 1))
done
echo done > "$OUT/DONE"
