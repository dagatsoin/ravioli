#!/bin/zsh
# references-run.sh <out folder> <passes> <before build> <after build> <bench.js>
# Alternated passes (before, after, then after, before, ...), one process at a time, every process under bench/lockrun.sh
# (perl flock on ~/crafter.lock, nice -n 10: the Mac has no flock). Per pass and build: the reference bench (references.js) and the
# declared main set of bench.js at n = 2 000 and 50 000 (crafter variant alone, `--warm 3000 --windows 5 --steps 1000 --rotate`).
# A figure file that exists is not run again, so a stopped run resumes with the same command.
# Files: <out>/references-p<N>-<before|after>.json and <out>/main-n<n>-<before|after>-p<N>.json (names read by judge/judge-agg.js).
OUT=${1:A}; PASSES=$2; BEFORE=${3:A}; AFTER=${4:A}; BENCH=${5:A}
PKG=${0:A:h:h}
MAIN="root field,element field,push / pop,map value,set member,set member (rotating),step without change,insert at head,move one element"
mkdir -p $OUT
p=1
while [ $p -le $PASSES ]; do
  if [ $((p % 2)) = 1 ]; then ORDER=(before after); else ORDER=(after before); fi
  for label in $ORDER; do
    if [ $label = before ]; then dir=$BEFORE; else dir=$AFTER; fi
    f=$OUT/references-p$p-$label.json
    if [ ! -s $f ]; then
      echo "$(date +%T) references p$p $label"
      $PKG/bench/lockrun.sh node --expose-gc $PKG/bench/references.js $dir --pass $p --json $f
    fi
    for n in 2000 50000; do
      f=$OUT/main-n$n-$label-p$p.json
      if [ ! -s $f ]; then
        echo "$(date +%T) main n$n p$p $label"
        $PKG/bench/lockrun.sh node --expose-gc $BENCH --crafter $dir --json $f --no-stop --nodes $n --readers 0 --variants crafter --rotate --warm 3000 --windows 5 --steps 1000 --only $MAIN
      fi
    done
  done
  p=$((p + 1))
done
echo "$(date +%T) done"
