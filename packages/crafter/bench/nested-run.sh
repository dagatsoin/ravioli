#!/bin/bash
# nested-run.sh: runs the nested-transaction bench (bench/nested.js) and the no-nesting cases of bench/bench.js on several builds,
# passes alternated, every process under `flock ~/crafter.lock nice -n 10`. Written for PC2 (WSL), meant for choice 61 of
# spec/API.md (cost of the transaction lot). Run it detached (nohup setsid) and follow out/log.txt.
#
#   bench/nested-run.sh <folder> <passes> <build-folder>...
#     <folder>        holds bench/ (nested.js, bench.js) and the build folders; results go to <folder>/out
#     <passes>        number of passes (10 for the report); the order of the builds is rotated from one pass to the next
#     <build-folder>  compiled builds (tsc, public entry, --useDefineForClassFields); the first is the build of before
#                     (c0d72c8, no `transaction`: the shims of nested.js and bench.js use `step`)
# One result file per process: out/<set>-<build>-p<pass>.json (nested.js: a JSON line on stdout; bench.js: --json).
# A file that exists is not run again (a stopped run resumes). Aggregate: node bench/nested-agg.js <folder>/out <report.md>
set -u
ROOT=$1; PASSES=$2; shift 2
BUILDS=("$@")
OUT="${OUTDIR:-$ROOT/out}"   # OUTDIR: another results folder (a stopped run is resumed by running it again with the same one)
mkdir -p "$OUT"
LOCK="$HOME/crafter.lock"
N=${#BUILDS[@]}
log() { echo "$(date +%T) $*" >> "$OUT/log.txt"; }
# runj <result file> <command...>: the command under the lock, its stdout kept as the result file (a .part file renamed when it succeeds)
runj() { local f=$1; shift; if [ ! -s "$f" ]; then flock "$LOCK" nice -n 10 "$@" > "$f.part" 2> "$f.err" && mv "$f.part" "$f"; fi; }
# runb <result file> <command...>: the command writes the result file itself (--json); its console goes to <file>.txt
runb() { local f=$1; shift; if [ ! -s "$f" ]; then flock "$LOCK" nice -n 10 "$@" --json "$f" > "$f.txt" 2>&1; fi; }

BENCH="$ROOT/bench/bench.js"
NESTED="$ROOT/bench/nested.js"
MAIN="root field,element field,push / pop,map value,set member,set member (rotating),step without change,insert at head,move one element"
SORTC="list reverse,list sort"
REF="reference write,reference retarget,reference read (100),reference nullify (add target / delete target),person add / delete (no reference)"
COMP="computed write,computed write + read in step,computed switches sources in step,computed chain x2,computed chain x3"
BRANCH="branch replace identical,branch replace one field changed,branch replace all changed,branch plain identical,branch plain one field changed,branch plain all changed"
CO="custom signal,opaque write,frozen write"
HOT="--warm 20000 --windows 5 --steps 1000"

one() { # build-folder pass
  local dir=$1 p=$2 name k spec set var args only st
  name=$(basename "$dir")
  for k in 1 8; do
    runj "$OUT/nested-k$k-$name-p$p.json" node --expose-gc "$NESTED" "$dir" --k $k --pass "$p" --set nested
  done
  runj "$OUT/proposalsub-k8-$name-p$p.json" node --expose-gc "$NESTED" "$dir" --k 8 --pass "$p" --set nested --only proposal10 --sub
  runj "$OUT/nullify-$name-p$p.json" node --expose-gc "$NESTED" "$dir" --k 1 --pass "$p" --set nullify
  runj "$OUT/nullifysub-$name-p$p.json" node --expose-gc "$NESTED" "$dir" --k 1 --pass "$p" --set nullify --sub
  for k in 1 8; do
    runj "$OUT/nbytes-k$k-$name-p$p.json" node --expose-gc --min-semi-space-size=128 "$NESTED" "$dir" --k $k --pass "$p" --set bytes
  done
  # bench.js, no nesting, n = 2000, one case group per process (the protocol of bench/judge/judge.sh)
  for spec in \
    "main|crafter|$HOT|$MAIN" \
    "sub-main|crafterSub|$HOT|$MAIN" \
    "mainsort|crafter|--warm 200 --windows 5 --steps 1000 --sort-steps 100|$SORTC" \
    "types1|crafter|$HOT|types x1 field write,types x1 create" \
    "types4|crafter|$HOT|types x4 field write,types x4 create" \
    "types8|crafter|$HOT|types x8 field write,types x8 create" \
    "types16|crafter|$HOT|types x16 field write,types x16 create" \
    "ref|crafter|$HOT|$REF" \
    "co|crafter|$HOT|$CO" \
    "computed|crafter|$HOT|$COMP" \
    "branch|crafter|$HOT|$BRANCH"; do
    IFS='|' read -r set var args only <<< "$spec"
    # shellcheck disable=SC2086
    runb "$OUT/b-$set-$name-p$p.json" node --expose-gc "$BENCH" --crafter "$dir" --no-stop --nodes 2000 --readers 0 --variants "$var" --rotate $args --only "$only"
  done
  # bytes per step of the same cases (bench.js --bytes), 3 windows
  for spec in \
    "main|$MAIN" "mainsort|$SORTC" "types1|types x1 field write,types x1 create" "types8|types x8 field write,types x8 create" \
    "ref|$REF" "co|$CO" "computed|$COMP" "branch|$BRANCH"; do
    IFS='|' read -r set only <<< "$spec"
    st=2000; [ "$set" = mainsort ] && st=20
    runb "$OUT/bytes-$set-$name-p$p.json" node --expose-gc --min-semi-space-size=128 "$BENCH" --crafter "$dir" --no-stop --nodes 2000 --readers 0 --variants crafter --bytes --warm 200 --windows 3 --steps $st --sort-steps $st --only "$only"
  done
}

p=1
while [ "$p" -le "$PASSES" ]; do
  for ((i = 0; i < N; i++)); do
    idx=$(( (i + p - 1) % N ))
    log "pass $p build ${BUILDS[$idx]} (load $(cut -d' ' -f1 /proc/loadavg))"
    one "${BUILDS[$idx]}" "$p"
  done
  log "PASS $p DONE"
  p=$((p + 1))
done
log "ALL DONE"
