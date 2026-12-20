#!/bin/bash
# nested-arb2-run.sh: the short confirmation measure of NESTED-ARBITRATION-2.md (fixes 9, 10, 11), `ee01a39` (ed2a2a5 plus the reference reverse index) against `efe9d0d` and the
# build of before the lot `c0d72c8`. One process per build and pass, the order of the builds rotated at each pass, every process under
# `flock ~/crafter.lock nice -n 10`. One result file per process (a file that exists is not run again).
#
#   bench/nested-arb2-run.sh <folder> <out folder> <passes> <mode> <build folder>...
#     <folder>  holds bench/ (nested.js with the root variants of M2, bench.js with the bytes guard of M1)
#   modes:
#     n1, n8      nested.js --set nested, K = 1 / 8, the cases of the confirmation (CASES=a,b overrides the list)
#     bbmain, bbtypes1, bbref, bbbranch   bench.js --bytes (A3): 3 windows of $STEPS steps (default 4000; 2000 for bbbranch), warm 20000 steps,
#                 young generation at its size (--min-semi-space-size=256 --max-semi-space-size=256: a window above half of it is refused)
#     bytecode    the bytecode length of `putSlot` (A4: at most 460 bytes): node --print-bytecode on a short run
# Result files: <out>/<mode>-<build folder name>-p<pass>.txt
# The timed no-nesting cases (A1: `branch replace identical` at 50 000 nodes, with a twin of the build of before) go through
# `/root/crafter-nested/r2/arb2/sw-run.sh` (SET=big, SET=coll), unchanged.
set -u
FOLDER=$1; OUT=$2; PASSES=$3; MODE=$4; shift 4
BUILDS=("$@")
N=${#BUILDS[@]}
BENCH=$FOLDER/bench
LOCK="$HOME/crafter.lock"
mkdir -p "$OUT"
NLIST="${CASES:-flat200,keepOwn,rewrite,refuseOwn,action5,action5refuse,empty,emptyRefuse,push5,push5Refuse,push5Root,move1,move1Refuse,unshift1,unshift1Refuse,unshift1Root,reverse500,reverse500Refuse,map5,map5Refuse,map5Root,set1,set1Refuse,set1Root,across1,across1Refuse,across100,across100Refuse,relabel64,relabel64Refuse,relabel64Root,refx10,refx10Refuse,refx10000,refx10000Refuse,proposal10,flatAfter200}"
MAIN="root field,push / pop,set member,insert at head,move one element"
REF="reference write,reference nullify (add target / delete target),person add / delete (no reference)"
BRANCH="branch replace identical,branch replace one field changed,branch plain one field changed"
run() { flock "$LOCK" nice -n 10 "$@"; }
bytes() { # build-dir only-list steps
  run node --expose-gc --min-semi-space-size=256 --max-semi-space-size=256 "$BENCH/bench.js" --crafter "$1" --no-stop --nodes 2000 --readers 0 --variants crafter --bytes --semi-mb 256 --warm 20000 --windows 3 --steps "$3" --sort-steps "$3" --only "$2"
}
p=1
while [ "$p" -le "$PASSES" ]; do
  i=0
  while [ "$i" -lt "$N" ]; do
    idx=$(( (i + p - 1) % N ))
    dir=${BUILDS[$idx]}
    name=$(basename "$dir")
    f="$OUT/$MODE-$name-p$p.txt"
    if [ ! -s "$f" ]; then
      case "$MODE" in
        n1) run node --expose-gc "$BENCH/nested.js" "$dir" --k 1 --pass "$p" --set nested --only "$NLIST" > "$f" 2>&1 ;;
        n8) run node --expose-gc "$BENCH/nested.js" "$dir" --k 8 --pass "$p" --set nested --only "$NLIST" > "$f" 2>&1 ;;
        bbmain) bytes "$dir" "$MAIN" "${STEPS:-4000}" > "$f" 2>&1 ;;
        bbtypes1) bytes "$dir" "types x1 field write,types x1 create" "${STEPS:-4000}" > "$f" 2>&1 ;;
        bbref) bytes "$dir" "$REF" "${STEPS:-4000}" > "$f" 2>&1 ;;
        bbbranch) bytes "$dir" "$BRANCH" "${STEPS:-2000}" > "$f" 2>&1 ;;
        bytecode) run node --print-bytecode --print-bytecode-filter=putSlot --expose-gc "$BENCH/nested.js" "$dir" --k 1 --pass "$p" --set nested --only empty --quick > "$f" 2>&1 ;;
        *) echo "unknown mode $MODE"; exit 2 ;;
      esac
    fi
    i=$((i + 1))
  done
  echo "$(date +%T) $MODE pass $p done load $(cut -d' ' -f1 /proc/loadavg)" >> "$OUT/log.txt"
  p=$((p + 1))
done
echo "ALL DONE $MODE $OUT"
