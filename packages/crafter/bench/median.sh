#!/bin/zsh
# Median of 5 passes of bench.js, 1 000 steps per case, for one model size; each pass through lourd.sh.
#   bench/median.sh <nodes> [passes] [extra bench.js arguments...]
# Full measurement (all three sizes), from packages/crafter:
#   for n in 200 2000 50000; do bench/median.sh $n; done
# Pass files go to bench/results/passes/ (ignored by git); the table goes to
# bench/results/crafter-vs-mobx-n<nodes>.md and .json.
# A pass stopped by the 2x rule (exit code 3) ends the loop; the table is still written from the passes done.
B=${0:A:h}
R=$B/results
mkdir -p $R/passes
n=$1
passes=${2:-5}
shift 2 2>/dev/null
for i in $(seq 1 $passes); do
  /Users/warfog/dev/_perf-ravioli/lourd.sh node $B/bench.js --nodes $n --steps 1000 --json $R/passes/n$n-$i.json "$@" > $R/passes/n$n-$i.txt 2>&1
  code=$?
  if [ $code -ne 0 ]; then
    echo "pass $i ended with code $code (see $R/passes/n$n-$i.txt)"
    break
  fi
done
node $B/median.js $R/crafter-vs-mobx-n$n $R/passes/n$n-*.json
