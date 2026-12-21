#!/bin/bash
# launch.sh: start one of the series scripts detached, with the PC1 settings (WSL, no git checkout; builds sent as
# l1-build-<sha> folders, MobX 6.15.0 copied next to them), and return at once.
#   bash cf/packages/crafter/bench/computed-fixes/launch.sh <log file> <script> [args...]
# Example:
#   bash cf/packages/crafter/bench/computed-fixes/launch.sh cf/logs/cases.txt cf/packages/crafter/bench/computed-fixes/run.sh --out cf/res/cases --passes 5
CF="${CF:-/mnt/c/Users/fraktar/cf}" # HOME is /root in WSL; the series lives on the Windows profile
export CRAFTER_PKG="$CF/packages/crafter"
export CRAFTER_BUILDS="$CF/builds"
export MOBX="$CF/mobx"
LOG=$1; shift
mkdir -p "$(dirname "$LOG")"
nohup setsid bash "$@" > "$LOG" 2>&1 < /dev/null &
echo "started pid $!"
