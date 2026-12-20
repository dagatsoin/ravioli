#!/bin/bash
# nested-fixes-run.sh: the 47 timed no-nesting cases of bench/bench.js on two builds, passes alternated, one case group per process,
# every process under `flock ~/crafter.lock nice -n 10`. Same sets and same protocol as nested-run.sh; the node count is a parameter
# (the 50 000 nodes series of the measure of the nested-cost fixes), and an optional case list reruns a few cases alone.
#
#   bench/nested-fixes-run.sh <folder> <nodes> <passes> <only|-> <build-folder>...
#     <folder>   holds bench/ and the builds; results go to $OUTDIR (default <folder>/out-n<nodes>)
#     <only>     "-" for every set, or a comma list of case names (rerun of a LOSS: one process per case group, only those cases)
# Result files: <OUT>/b-<set>-<build folder name>-p<pass>.json (a file that exists is not run again).
# Aggregate: node bench/nested-fixes-agg.js <OUT> <before name> <after name>
set -u
ROOT=$1; NODES=$2; PASSES=$3; ONLY=$4; shift 4
BUILDS=("$@")
OUT="${OUTDIR:-$ROOT/out-n$NODES}"
mkdir -p "$OUT"
LOCK="$HOME/crafter.lock"
N=${#BUILDS[@]}
BENCH="$ROOT/bench/bench.js"
log() { echo "$(date +%T) $*" >> "$OUT/log.txt"; }
runb() { local f=$1; shift; if [ ! -s "$f" ]; then flock "$LOCK" nice -n 10 "$@" --json "$f" > "$f.txt" 2>&1; fi; }

MAIN="root field,element field,push / pop,map value,set member,set member (rotating),step without change,insert at head,move one element"
SORTC="list reverse,list sort"
REF="reference write,reference retarget,reference read (100),reference nullify (add target / delete target),person add / delete (no reference)"
COMP="computed write,computed write + read in step,computed switches sources in step,computed chain x2,computed chain x3"
BRANCH="branch replace identical,branch replace one field changed,branch replace all changed,branch plain identical,branch plain one field changed,branch plain all changed"
CO="custom signal,opaque write,frozen write"
HOT="--warm 20000 --windows 5 --steps 1000"
if [ "$NODES" = 2000 ]; then SORT="--warm 200 --windows 5 --steps 1000 --sort-steps 100"; else SORT="--warm 20 --windows 3 --steps 1000 --sort-steps 20"; fi

one() { # build-folder pass
  local dir=$1 p=$2 name spec set var args only
  name=$(basename "$dir")
  for spec in \
    "main|crafter|$HOT|$MAIN" \
    "sub-main|crafterSub|$HOT|$MAIN" \
    "mainsort|crafter|$SORT|$SORTC" \
    "types1|crafter|$HOT|types x1 field write,types x1 create" \
    "types4|crafter|$HOT|types x4 field write,types x4 create" \
    "types8|crafter|$HOT|types x8 field write,types x8 create" \
    "types16|crafter|$HOT|types x16 field write,types x16 create" \
    "ref|crafter|$HOT|$REF" \
    "co|crafter|$HOT|$CO" \
    "computed|crafter|$HOT|$COMP" \
    "branch|crafter|$HOT|$BRANCH"; do
    IFS='|' read -r set var args only <<< "$spec"
    if [ "$ONLY" != "-" ]; then
      # keep only the requested cases of this group; skip the group when none is in it
      local keep="" c
      IFS=',' read -ra want <<< "$ONLY"
      for c in "${want[@]}"; do
        case ",$only," in *",$c,"*) keep="$keep${keep:+,}$c" ;; esac
      done
      [ -z "$keep" ] && continue
      only=$keep
    fi
    # shellcheck disable=SC2086
    runb "$OUT/b-$set-$name-p$p.json" node --expose-gc "$BENCH" --crafter "$dir" --no-stop --nodes "$NODES" --readers 0 --variants "$var" --rotate $args --only "$only"
  done
}

p=1
while [ "$p" -le "$PASSES" ]; do
  for ((i = 0; i < N; i++)); do
    idx=$(( (i + p - 1) % N ))
    log "pass $p build ${BUILDS[$idx]} n=$NODES (load $(cut -d' ' -f1 /proc/loadavg))"
    one "${BUILDS[$idx]}" "$p"
  done
  log "PASS $p DONE"
  p=$((p + 1))
done
log "ALL DONE"
