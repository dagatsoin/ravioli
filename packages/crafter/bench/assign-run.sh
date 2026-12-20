#!/bin/bash
# assign-run.sh: the permanent-bench cases of choices 62, 63 and 64 (`assign.js`, `get-by-id.js`, the `list splice` / `list replaceAt` and
# the no-loss cases of `bench.js`), two builds, passes alternated, one configuration per process, every process under
# `flock ~/crafter.lock nice -n 10`. A result file that exists is not run again (a stopped run resumes with the same command).
#
#   bench/assign-run.sh <folder> <passes> <after-build> <before-build> [mobx-folder]
#     <folder>      holds bench/; results go to $OUTDIR (default <folder>/out-assign)
#     <after-build> the build measured (its folder name is its label, e.g. build-513bbca); <before-build> the build before the lot
#     [mobx-folder] folder of the `mobx` package (the MobX variants of case A run in the first three passes only)
# Aggregate: node bench/assign-agg.js <OUT> <after name> <before name>
# Case A, D, the cases of bench.js: both builds. Cases B, C and `get-by-id.js`: the build measured only (they judge the lot against a threshold
# of their own, and `crafter-before` has no holder to hand over).
set -u
ROOT=$1; PASSES=$2; AFTER=$3; BEFORE=$4; MOBX=${5:-}
OUT="${OUTDIR:-$ROOT/out-assign}"
mkdir -p "$OUT"
LOCK="$HOME/crafter.lock"
BUDGET=${BUDGET:-2}
log() { echo "$(date +%T) $*" >> "$OUT/log.txt"; }
runb() { local f=$1; shift; if [ ! -s "$f" ]; then flock "$LOCK" nice -n 10 "$@" > "$f.tmp" 2> "$f.err"; if [ -s "$f.tmp" ]; then mv "$f.tmp" "$f"; fi; fi; }
ASSIGN="$ROOT/bench/assign.js"
GETBYID="$ROOT/bench/get-by-id.js"
BENCH="$ROOT/bench/bench.js"
NODE="node --expose-gc"

caseA() { # build pass
  local dir=$1 p=$2 name size content kind sub
  name=$(basename "$dir")
  for size in small large; do for content in same one all; do for kind in through holders; do for sub in 0 1; do
    runb "$OUT/A-$size-$content-$kind-s$sub-$name-p$p.json" $NODE "$ASSIGN" --group A --variant crafter --crafter "$dir" --size $size --content $content --kind $kind --sub $sub --budget "$BUDGET"
  done; done; done; done
}
caseD() {
  local dir=$1 p=$2 name n mode
  name=$(basename "$dir")
  for n in 1000 10000; do for mode in push assign; do
    runb "$OUT/D-$n-$mode-$name-p$p.json" $NODE "$ASSIGN" --group D --variant crafter --crafter "$dir" --n $n --mode $mode --budget "$BUDGET"
  done; done
}
caseBench() { # the no-loss cases of bench.js and the two cases of choice 64, n = 2 000 and 50 000
  local dir=$1 p=$2 name nodes
  name=$(basename "$dir")
  local only="push / pop,insert at head,list splice,list replaceAt,branch replace identical,branch replace one field changed,branch replace all changed,reference nullify (add target / delete target)"
  for nodes in 2000 50000; do
    runb "$OUT/bench-n$nodes-$name-p$p.json" $NODE --min-semi-space-size=128 --max-semi-space-size=128 "$BENCH" --crafter "$dir" --no-stop --nodes $nodes --readers 0 --variants crafter --rotate --warm 20000 --windows 5 --steps 1000 --only "$only" --json "$OUT/bench-n$nodes-$name-p$p.bench.json"
  done
}
caseMobx() {
  local p=$1 size content variant
  [ -z "$MOBX" ] && return
  [ "$p" -gt 3 ] && return
  for size in small large; do for content in same one all; do for variant in mobx-replace mobx-select; do
    runb "$OUT/A-$size-$content-$variant-p$p.json" $NODE "$ASSIGN" --group A --variant $variant --mobx "$MOBX" --size $size --content $content --budget "$BUDGET"
  done; done; done
}
caseEntry() {
  local dir=$1 p=$2 name size content
  name=$(basename "$dir")
  for size in small large; do for content in same one all; do
    runb "$OUT/A-$size-$content-entry-$name-p$p.json" $NODE "$ASSIGN" --group A --variant crafter-entry --crafter "$dir" --size $size --content $content --budget "$BUDGET"
  done; done
}
caseB() {
  local dir=$1 p=$2 name kind per
  name=$(basename "$dir")
  for spec in "through 1" "holders 1" "holders 10"; do
    set -- $spec; kind=$1; per=$2
    runb "$OUT/B-$kind-$per-$name-p$p.json" $NODE "$ASSIGN" --group B --variant crafter --crafter "$dir" --kind $kind --per-leaf $per --budget "$BUDGET"
  done
}
caseC() {
  local dir=$1 p=$2 name leaves holders content protocol
  name=$(basename "$dir")
  for leaves in 1000 10000; do for holders in 0 10 100 1000; do for content in same one; do for protocol in create moved; do
    runb "$OUT/C-$leaves-$holders-$content-$protocol-$name-p$p.json" $NODE --max-old-space-size=6144 "$ASSIGN" --group C --variant crafter --crafter "$dir" --kind holders --leaves $leaves --holders $holders --content $content --protocol $protocol --budget "$BUDGET"
  done; done; done; done
}
caseG() { # get-by-id
  local dir=$1 p=$2 name n variant
  name=$(basename "$dir")
  for n in 500 50000; do
    for variant in find loop getById; do
      runb "$OUT/G-$n-r0-$variant-$name-p$p.json" $NODE "$GETBYID" --variant $variant --n $n --readers 0 --crafter "$dir" --budget "$BUDGET"
    done
    for variant in find getById; do
      runb "$OUT/G-$n-r1000-$variant-$name-p$p.json" $NODE "$GETBYID" --variant $variant --n $n --readers 1000 --crafter "$dir" --budget "$BUDGET"
    done
  done
}

p=1
while [ "$p" -le "$PASSES" ]; do
  if [ $((p % 2)) -eq 1 ]; then ORDER=("$AFTER" "$BEFORE"); else ORDER=("$BEFORE" "$AFTER"); fi
  for dir in "${ORDER[@]}"; do
    log "pass $p build $dir (load $(cut -d' ' -f1 /proc/loadavg))"
    caseA "$dir" "$p"
    caseD "$dir" "$p"
    caseBench "$dir" "$p"
    if [ "$dir" = "$AFTER" ]; then
      caseEntry "$dir" "$p"
      caseMobx "$p"
      caseB "$dir" "$p"
      caseC "$dir" "$p"
      caseG "$dir" "$p"
    fi
  done
  log "PASS $p DONE"
  p=$((p + 1))
done
log "ALL DONE"
