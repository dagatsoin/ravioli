#!/bin/bash
# Shared-classes measure on GLaDOS: before / step1 / step2, 3 alternated passes, separate and mixed. Run: ssh glados 'bash -s' < this script
B=$HOME/crafter-builds
R=$HOME/crafter-results-sc
mkdir -p "$R"
cd "$HOME/crafter/packages/crafter" || exit 1
MAIN="root field,element field,push / pop,map value,set member,set member (rotating),step without change,insert at head,move one element"
VERS="before step1 step2"
run() { # tag version pass mode args...
  local tag=$1 v=$2 p=$3 mode=$4; shift 4
  local out="$R/$tag-$mode-$v-p$p"
  echo "$(date +%T) load $(cut -d' ' -f1 /proc/loadavg) START $tag $mode $v p$p" >> "$R/log.txt"
  local vs=(); [ "$mode" != mixed ] && vs=(--variants "$mode")
  flock "$HOME/crafter.lock" nice -n 10 node --expose-gc bench/bench.js --crafter "$B/build-sc-$v" --json "$out.json" --no-stop "${vs[@]}" "$@" > "$out.txt" 2>&1
  echo "$(date +%T) END $tag $mode $v p$p rc=$?" >> "$R/log.txt"
}
for p in 1 2 3; do
  for mode in mobx crafter crafterSub mixed; do
    for v in $VERS; do run main-n2000 $v $p $mode --nodes 2000 --readers 0,500 --warm 20000 --windows 5 --steps 1000 --rotate --only "$MAIN"; done
  done
  for mode in mobx crafter crafterSub mixed; do
    for v in $VERS; do run sort-n2000 $v $p $mode --nodes 2000 --readers 0 --warm 200 --windows 5 --steps 1000 --sort-steps 100 --rotate --only "list reverse,list sort"; done
  done
  for mode in mobx crafter crafterSub mixed; do
    for v in $VERS; do run sort-n50000 $v $p $mode --nodes 50000 --readers 0 --warm 20 --windows 3 --steps 1000 --sort-steps 20 --rotate --only "list reverse,list sort"; done
  done
  for mode in mobx crafter crafterSub mixed; do
    for v in $VERS; do run main-n50000 $v $p $mode --nodes 50000 --readers 0,1000 --warm 20000 --windows 5 --steps 1000 --rotate --only "$MAIN"; done
  done
  for K in 1 5 16; do
    for v in $VERS; do
      echo "$(date +%T) START multi K=$K $v p$p" >> "$R/log.txt"
      flock "$HOME/crafter.lock" nice -n 10 node --expose-gc "$R/rootreaders-multi.js" "$B/build-sc-$v" $K > "$R/multi-K$K-$v-p$p.txt" 2>&1
      echo "$(date +%T) END multi K=$K $v p$p rc=$?" >> "$R/log.txt"
    done
  done
done
echo "$(date +%T) ALL DONE" >> "$R/log.txt"
