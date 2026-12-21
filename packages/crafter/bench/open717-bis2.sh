#!/bin/bash
# open717-bis2.sh: the frozen write LOSS appears between a8ad713 (ok) and 717d51b (LOSS); the only code commit between them
# besides 717d51b itself is a3d5def (-0 stored as 0, frozen normalised copy). Judge a8ad713 -> a3d5def and a3d5def -> 717d51b.
set -u
export CRAFTER_PKG=$HOME/crafter-builds/l0-wt-717d51b/packages/crafter
J=$HOME/open717/judge.sh
bash "$J" --before a8ad713 --after a3d5def --passes 14 --sets frozen --name op717-bis2-a8a-a3d
bash "$J" --before a3d5def --after 717d51b --passes 14 --sets frozen --name op717-bis2-a3d-717
echo "ALL DONE" > "$HOME/crafter-judge/op717-bis2-done.txt"
