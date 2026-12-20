#!/bin/bash
# judge.sh: measure driver that judges one lot of the Crafter / Ravioli split (lot L0).
# It runs on GLaDOS (Linux, bash), from a checkout of the repository. It takes two commits, builds both, and
# measures the protected cases of SPLIT-LOTS.md section 3 in the reference protocol of BENCH-COMPLETION.md:
#   node --expose-gc bench/bench.js --warm 20000 --windows 5 --steps 1000 --rotate --no-stop --readers 0
# at n = 2 000 and n = 50 000, ONE variant per process (--variants), one case group per process, one K of
# `types xK` per process, passes alternated (before, after, then after, before, ...), every node under
# `flock ~/crafter.lock nice -n 10` (other agents measure on the same machine: the lock serialises us).
#
# Usage (from the Mac, no heredoc, the script is sent on stdin):
#   ssh glados 'bash -s -- --before <sha> --after <sha> --passes 5 --name <name> --detach' < bench/judge/judge.sh
# Options:
#   --before SHA   parent commit of the lot (any git rev known to ~/crafter, so pull first)
#   --after SHA    the lot's commit. Equal to --before: an A/A run, the second build gets the suffix -aa.
#   --passes N     number of alternated passes (default 5)
#   --from P       first pass to run (default 1; a pass whose json exists is skipped, so a stopped run resumes)
#   --name NAME    result folder: ~/crafter-judge/NAME (default: <before>-<after>)
#   --ns LIST      node counts, default 2000,50000
#   --sets LIST    only the sets whose name is in the list (default all; see SETS below)
#   --bench FILE   bench.js to use for BOTH builds (default: bench/bench.js of this checkout)
#   --detach       relaunch in the background (nohup setsid) and return at once; follow with tail -f log.txt
# Builds: ~/crafter-builds/l0-build-<sha7> (and l0-build-<sha7>-aa), sources in the worktree l0-wt-<sha7>.
# Then aggregate: node bench/judge/judge-agg.js ~/crafter-judge/NAME [--aa]
#
# SETS (one process each, per n, per pass, per build):
#   crafter variant : main mainsort types1 types4 types8 types16 frozen ref co apply applysort
#   crafter variant : computed (five computed cases: an autorun reads a computed, a source is written in a step;
#                     also read in the step; sources that change within the step; chains of 2 and 3)
#   crafter variant : branch (replacement of a model branch from a plain input: identical, one field changed, all
#                     changed, with 0 and 20 readers; baseline of the reconcile-by-id lot D7), and branch-vs, the same
#                     with mobx and crafter in one process (the ratio against MobX, in place)
#   crafterSub alone: sub-main sub-mainsort sub-types8 sub-computed sub-branch
#   crafterInv alone: inv-main inv-sort
#   reorder bench   : rord-list rord-map rord-set (m movers, reduced grid), rord-full-list rord-full-map rord-full-set
#                     (whole collection reordered), rord-sizes (batch bytes of reverse / sort); once per pass, not per n
#                     (bench/reorder/reorder-spike.js: step with a subscriber in the move, reorder and default forms,
#                     applyBatch, bytes; see bench/README.md)
set -u
# PC1 variant (WSL, no git checkout): the builds are compiled elsewhere and sent to $B/l1-build-<sha>; <sha> is used as given.
CF="${CF:-/mnt/c/Users/fraktar/cf}" # HOME is /root in WSL; the series lives on the Windows profile, lock in ~/crafter.lock
PKG="${CRAFTER_PKG:-$CF/packages/crafter}"
REPO="$(cd "$PKG/../.." && pwd)"
B="$CF/builds"
BEFORE=""; AFTER=""; PASSES=5; FROM=1; NAME=""; NS="2000,50000"; SETS=""; BENCH="$PKG/bench/bench.js"; DETACH=0
ORIG_ARGS=("$@")
while [ $# -gt 0 ]; do
  case "$1" in
    --before) BEFORE=$2; shift 2;;
    --after) AFTER=$2; shift 2;;
    --passes) PASSES=$2; shift 2;;
    --from) FROM=$2; shift 2;;
    --name) NAME=$2; shift 2;;
    --ns) NS=$2; shift 2;;
    --sets) SETS=$2; shift 2;;
    --bench) BENCH=$2; shift 2;;
    --detach) DETACH=1; shift;;
    *) echo "unknown option $1" >&2; exit 2;;
  esac
done
[ -n "$BEFORE" ] && [ -n "$AFTER" ] || { echo "--before and --after are required" >&2; exit 2; }
BSHA=$BEFORE
ASHA=$AFTER
[ -n "$NAME" ] || NAME="$BSHA-$ASHA"
R="$CF/judge/$NAME"
mkdir -p "$R"

if [ "$DETACH" = 1 ]; then
  ARGS=()
  for a in "${ORIG_ARGS[@]}"; do [ "$a" = "--detach" ] || ARGS+=("$a"); done
  nohup setsid bash "$PKG/bench/judge/judge-pc1.sh" "${ARGS[@]}" > "$R/stdout.txt" 2>&1 < /dev/null &
  echo "detached, pid $!, results in $R"
  exit 0
fi

# l1-build: built with --useDefineForClassFields like tsconfig.json (the l0-build folders of earlier reports were not,
# and the Proxy of observable() does not run without it)
BDIR_BEFORE="$B/l1-build-$BSHA"
if [ "$BSHA" = "$ASHA" ]; then BDIR_AFTER="$B/l1-build-$ASHA-aa"; else BDIR_AFTER="$B/l1-build-$ASHA"; fi

log() { echo "$(date +%T) $*" >> "$R/log.txt"; }

build() { # sha dir
  local sha=$1 dir=$2 wt="$B/l0-wt-$1"
  if [ -f "$dir/index.js" ]; then return 0; fi
  if [ ! -d "$wt" ]; then
    git -C "$REPO" worktree add --detach "$wt" "$sha" >> "$R/log.txt" 2>&1 || return 1
    ln -s "$REPO/node_modules" "$wt/node_modules"
  fi
  log "BUILD $sha -> $dir"
  ( cd "$wt/packages/crafter" && flock "$HOME/crafter.lock" nice -n 10 "$REPO/node_modules/.bin/tsc" --outDir "$dir" --rootDir src --module commonjs --target ES2019 --lib es2019 --moduleResolution node --strict --esModuleInterop --skipLibCheck --useDefineForClassFields --types node src/index.ts >> "$R/log.txt" 2>&1 )
  [ -f "$dir/index.js" ]
}

build "$BSHA" "$BDIR_BEFORE" || { log "BUILD FAILED $BSHA"; exit 1; }
build "$ASHA" "$BDIR_AFTER" || { log "BUILD FAILED $ASHA"; exit 1; }
{
  echo "before $BSHA $BDIR_BEFORE"
  echo "after $ASHA $BDIR_AFTER"
  echo "bench $BENCH"
  echo "node $(node --version) passes $PASSES ns $NS"
  echo "start $(date -Is)"
} > "$R/meta.txt"

MAIN="root field,element field,push / pop,map value,set member,set member (rotating),step without change,insert at head,move one element"
APPLY="applyBatch root field,applyBatch element field,applyBatch push / pop,applyBatch map value,applyBatch set member,applyBatch set member (rotating),applyBatch insert at head,applyBatch move one element"
COMP="computed write,computed write + read in step,computed switches sources in step,computed chain x2,computed chain x3"
BRANCH="branch replace identical,branch replace identical (20 readers),branch replace one field changed,branch replace one field changed (20 readers),branch replace all changed,branch replace all changed (20 readers),branch plain identical,branch plain identical (20 readers),branch plain one field changed,branch plain one field changed (20 readers),branch plain all changed,branch plain all changed (20 readers)"
HOT="--warm 20000 --windows 5 --steps 1000"
cd "$PKG" || exit 1

wanted() { [ -z "$SETS" ] && return 0; case ",$SETS," in *",$1,"*) return 0;; esac; return 1; }

run() { # set variant n label dir pass args... (the case list is the last argument)
  local set=$1 var=$2 n=$3 label=$4 dir=$5 p=$6; shift 6
  local out="$R/$set-n$n-$label-p$p"
  if [ -s "$out.json" ]; then return 0; fi
  log "load $(cut -d' ' -f1 /proc/loadavg) START $set n$n $label p$p"
  flock "$HOME/crafter.lock" nice -n 10 node --expose-gc "$BENCH" --crafter "$dir" --json "$out.json" --no-stop --nodes "$n" --readers 0 --variants "$var" --rotate "$@" > "$out.txt" 2>&1
  log "END $set n$n $label p$p rc=$?"
}

runx() { # set label dir pass script args... : a jsonl bench of bench/reorder, written under .part then renamed
  local set=$1 label=$2 dir=$3 p=$4 script=$5; shift 5
  local out="$R/$set-n0-$label-p$p.jsonl"
  if [ -s "$out" ]; then return 0; fi
  log "load $(cut -d' ' -f1 /proc/loadavg) START $set $label p$p"
  flock "$HOME/crafter.lock" nice -n 10 node --expose-gc "$PKG/bench/reorder/$script" "$@" > "$out.part" 2> "$out.err"
  local rc=$?
  [ $rc = 0 ] && mv "$out.part" "$out"
  log "END $set $label p$p rc=$rc"
}
# Reduced grid of the reorder threshold bench (bench/reorder): r in 64, 1024, 6250; m on a short list; full reorders.
RO_RS="64,1024,6250"; RO_MS="1,3,8,32,128,1024,6250"

p=$FROM
while [ "$p" -le "$PASSES" ]; do
  if [ $((p % 2)) = 1 ]; then ORDER="before after"; else ORDER="after before"; fi
  for label in $ORDER; do
    if [ "$label" = before ]; then dir="$BDIR_BEFORE"; else dir="$BDIR_AFTER"; fi
    for kind in list map set; do
      # r = 6250 costs minutes for a map or a set in the full mode and for a set in the partial mode (clear and refill,
      # delete and add): the reduced grid stops at r = 1024 there; the list keeps r = 6250 (the n = 50 000 case).
      case "$kind" in
        list) RS_P="$RO_RS"; RS_F="$RO_RS";;
        map) RS_P="$RO_RS"; RS_F="64,1024";;
        *) RS_P="64,1024"; RS_F="64,1024";;
      esac
      wanted "rord-$kind" && runx "rord-$kind" "$label" "$dir" "$p" reorder-spike.js "$dir" "$kind" --mode partial --rs "$RS_P" --ms-list "$RO_MS" --win 5 --ms 25
      wanted "rord-full-$kind" && runx "rord-full-$kind" "$label" "$dir" "$p" reorder-spike.js "$dir" "$kind" --mode full --rs "$RS_F" --win 5 --ms 25
    done
    wanted "rord-sizes" && runx "rord-sizes" "$label" "$dir" "$p" reorder-sizes.js "v=$dir"
  done
  for n in ${NS//,/ }; do
    if [ "$n" = 2000 ]; then SORT="--warm 200 --windows 5 --steps 1000 --sort-steps 100"; else SORT="--warm 20 --windows 3 --steps 1000 --sort-steps 20"; fi
    SPECS=(
      "main|crafter|$HOT|$MAIN"
      "mainsort|crafter|$SORT|list reverse,list sort"
      "types1|crafter|$HOT|types x1 field write,types x1 field read (100),types x1 create"
      "types4|crafter|$HOT|types x4 field write,types x4 field read (100),types x4 create"
      "types8|crafter|$HOT|types x8 field write,types x8 field read (100),types x8 create"
      "types16|crafter|$HOT|types x16 field write,types x16 field read (100),types x16 create"
      "frozen|crafter|$HOT|frozen write,frozen read (100)"
      "ref|crafter|$HOT|reference write,reference retarget,reference read (100),reference nullify (add target / delete target),person add / delete (no reference)"
      "co|crafter|$HOT|custom signal,custom replace object,custom read (100),opaque write,opaque read (100)"
      "apply|crafter|$HOT|$APPLY"
      "applysort|crafter|$SORT|applyBatch list reverse,applyBatch list sort"
      "branch|crafter|$HOT|$BRANCH"
      "branch-vs|mobx,crafter|$HOT|$BRANCH"
      "sub-branch|crafterSub|$HOT|$BRANCH"
      "computed|crafter|$HOT|$COMP"
      "sub-computed|crafterSub|$HOT|$COMP"
      "sub-main|crafterSub|$HOT|$MAIN"
      "sub-mainsort|crafterSub|$SORT|list reverse,list sort"
      "sub-types8|crafterSub|$HOT|types x8 field write,types x8 field read (100),types x8 create"
      "inv-main|crafterInv|$HOT|root field,move one element"
      "inv-sort|crafterInv|$SORT|list reverse"
    )
    for spec in "${SPECS[@]}"; do
      IFS='|' read -r set var args only <<< "$spec"
      wanted "$set" || continue
      for label in $ORDER; do
        if [ "$label" = before ]; then dir="$BDIR_BEFORE"; else dir="$BDIR_AFTER"; fi
        # shellcheck disable=SC2086
        run "$set" "$var" "$n" "$label" "$dir" "$p" $args --only "$only"
      done
    done
  done
  log "PASS $p DONE"
  p=$((p + 1))
done
echo "end $(date -Is)" >> "$R/meta.txt"
log "ALL DONE"
