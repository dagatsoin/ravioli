#!/bin/bash
# nested-extra-run.sh: a few cases of bench/nested.js only, same builds, passes alternated, under the lock.
#   bench/nested-extra-run.sh <folder> <passes> <tag> <cases> <build-folder>...
#     <tag>    result files are out/<tag>-k1-<build>-p<pass>.json (K = 1)
#     <cases>  comma list for nested.js --only
# Used for: refto  refTox10,refTox10000,refToRootx10,refToRootx10000   (a reference written to a target, nested and at the root)
#           guard  alt2x500000,innerx10000                              (what the guard cases leave alive after a gc)
# The result folder is $OUTDIR or <folder>/out, as for nested-run.sh. Aggregate: bench/nested-agg.js.
set -u
ROOT=$1; PASSES=$2; TAG=$3; CASES=$4; shift 4
BUILDS=("$@")
OUT="${OUTDIR:-$ROOT/out}"
mkdir -p "$OUT"
LOCK="$HOME/crafter.lock"
N=${#BUILDS[@]}
p=1
while [ "$p" -le "$PASSES" ]; do
  for ((i = 0; i < N; i++)); do
    dir="${BUILDS[$(( (i + p - 1) % N ))]}"
    name=$(basename "$dir")
    f="$OUT/$TAG-k1-$name-p$p.json"
    if [ ! -s "$f" ]; then
      flock "$LOCK" nice -n 10 node --expose-gc "$ROOT/bench/nested.js" "$dir" --k 1 --pass "$p" --set nested --only "$CASES" > "$f.part" 2> "$f.err" && mv "$f.part" "$f"
    fi
  done
  p=$((p + 1))
done
echo "$(date +%T) $TAG done" >> "$OUT/log.txt"
