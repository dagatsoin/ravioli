#!/bin/bash
# open717-rerun.sh: rerun of the sets with a LOSS in the 10-pass judge op717 (cf8da0a against 717d51b), then bisection.
# Runs on GLaDOS, every measure under flock ~/crafter.lock nice -n 10 (judge.sh does it). Folder: ~/crafter-judge/<name>.
#   bash open717-rerun.sh
set -u
export CRAFTER_PKG=$HOME/crafter-builds/l0-wt-717d51b/packages/crafter
J=$HOME/open717/judge.sh
SETS=frozen,sub-branch
# 1. rerun alone, 14 passes
bash "$J" --before cf8da0a --after 717d51b --passes 14 --sets "$SETS" --name op717-rerun
# 2. bisection, same before, one commit between: frozen (fast) 10 passes, then sub-branch 6 passes
for sha in c2f15bd 43df84b a8ad713; do
  bash "$J" --before cf8da0a --after "$sha" --passes 10 --sets frozen --name "op717-bis-frozen-$sha"
done
for sha in c2f15bd 43df84b a8ad713; do
  bash "$J" --before cf8da0a --after "$sha" --passes 6 --sets sub-branch --name "op717-bis-branch-$sha"
done
echo "ALL DONE" > "$HOME/crafter-judge/op717-rerun-done.txt"
