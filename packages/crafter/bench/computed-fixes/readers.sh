#!/bin/bash
# readers.sh: write steps WITH readers (1000 autoruns, each reads the name of its own element), two builds, passes
# alternated, same protocol as judge.sh but --readers 1000 (the judge runs with 0), and the memory of mem.js.
# Runs on GLaDOS. Results are named like the judge's (<set>-n<n>-<before|after>-p<p>.json), so the judge's aggregator
# reads them: node bench/judge/judge-agg.js <folder>
#   bash bench/computed-fixes/readers.sh --out <folder> --before 58d4234 --after f17b3c8 [--passes 10]
#   bash bench/computed-fixes/readers.sh --out <folder> --mem "58d4234 0283ffa f17b3c8" [--passes 5]
# Sets: rd-main (the nine write cases, crafter), rd-sub-main (the same with a batch subscriber), rd-computed
# (the five computed cases with 1000 readers). The builds are the l1-build-<sha> folders of judge.sh.
set -u
PKG="${CRAFTER_PKG:-$HOME/crafter-cf/packages/crafter}"
B="${CRAFTER_BUILDS:-$HOME/crafter-builds}"
OUT=""; BEFORE=""; AFTER=""; PASSES=10; MEM=""; SETS="" # --sets rd-main,rd-sub-main,rd-computed (default: all three)
while [ $# -gt 0 ]; do
  case "$1" in
    --out) OUT=$2; shift 2;;
    --before) BEFORE=$2; shift 2;;
    --after) AFTER=$2; shift 2;;
    --passes) PASSES=$2; shift 2;;
    --mem) MEM=$2; shift 2;;
    --sets) SETS=$2; shift 2;;
    *) echo "unknown option $1" >&2; exit 2;;
  esac
done
[ -n "$OUT" ] || { echo "--out is required" >&2; exit 2; }
MEM=${MEM//,/ } # a comma-separated list is accepted too
mkdir -p "$OUT"
LOG="$OUT/log.txt"
log() { echo "$(date +%T) $*" >> "$LOG"; }
cd "$PKG" || exit 1

if [ -n "$MEM" ]; then
  p=1
  while [ "$p" -le "$PASSES" ]; do
    for sha in $MEM; do
      for mode in none one all; do
        out="$OUT/mem-$mode-$sha-p$p.json"
        [ -s "$out" ] && continue
        flock "$HOME/crafter.lock" nice -n 10 node --expose-gc bench/computed-fixes/mem.js --crafter "$B/l1-build-$sha" --n 50000 --mode "$mode" > "$out.part" 2> "$out.err" && mv "$out.part" "$out"
        log "END mem $mode $sha p$p"
      done
    done
    p=$((p + 1))
  done
  log "MEM DONE"
  exit 0
fi

[ -n "$BEFORE" ] && [ -n "$AFTER" ] || { echo "--before and --after (or --mem) are required" >&2; exit 2; }
MAIN="root field,element field,push / pop,map value,set member,set member (rotating),step without change,insert at head,move one element"
COMP="computed write,computed write + read in step,computed switches sources in step,computed chain x2,computed chain x3"
HOT="--warm 20000 --windows 5 --steps 1000"
run() { # set variant n label dir p only
  local set=$1 var=$2 n=$3 label=$4 dir=$5 p=$6 only=$7
  local out="$OUT/$set-n$n-$label-p$p"
  [ -s "$out.json" ] && return 0
  log "load $(cut -d' ' -f1 /proc/loadavg) START $set n$n $label p$p"
  flock "$HOME/crafter.lock" nice -n 10 node --expose-gc bench/bench.js --crafter "$dir" --json "$out.json" --no-stop --nodes "$n" --readers 1000 --variants "$var" --rotate $HOT --only "$only" > "$out.txt" 2>&1
  log "END $set n$n $label p$p rc=$?"
}
p=1
while [ "$p" -le "$PASSES" ]; do
  if [ $((p % 2)) = 1 ]; then ORDER="before after"; else ORDER="after before"; fi
  for n in 2000 50000; do
    for spec in "rd-main|crafter|$MAIN" "rd-sub-main|crafterSub|$MAIN" "rd-computed|crafter|$COMP"; do
      IFS='|' read -r set var only <<< "$spec"
      if [ -n "$SETS" ]; then case ",$SETS," in *",$set,"*) ;; *) continue;; esac; fi
      for label in $ORDER; do
        if [ "$label" = before ]; then sha=$BEFORE; else sha=$AFTER; fi
        run "$set" "$var" "$n" "$label" "$B/l1-build-$sha" "$p" "$only"
      done
    done
  done
  log "PASS $p DONE"
  p=$((p + 1))
done
log "ALL DONE"
