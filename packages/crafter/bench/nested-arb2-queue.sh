#!/bin/bash
# nested-arb2-queue.sh: the whole confirmation measure of NESTED-ARBITRATION-2.md in one resumable queue (PC2, /root/crafter-walker).
#   bench/nested-arb2-queue.sh [passes]      default 10
# Builds: c0d72c8 (before the lot), its twin (a second copy, for the noise), efe9d0d, ee01a39. Results: /root/crafter-walker/out-arb2.
# Judge: node bench/nested-arb2-agg.js out-arb2 out-arb2/big50k out-arb2/coll2k
set -u
PASSES=${1:-10}
W=/root/crafter-walker
R=/root/crafter-nested
OUT=$W/out-arb2
RUN=$W/bench2/bench/nested-arb2-run.sh
SW=$R/r2/arb2/sw-run.sh
B0=$R/build-c0d72c8
BT=$W/build-c0d72c8-twin
BE=$R/build-efe9d0d
BN=$W/build-ee01a39
mkdir -p "$OUT"
say() { echo "$(date +%T) $*" >> "$OUT/queue.log"; }
say "queue start, $PASSES passes"
bash "$RUN" "$W/bench2" "$OUT" 1 bytecode "$BE" "$BN" > /dev/null
say "bytecode done"
bash "$RUN" "$W/bench2" "$OUT" 3 bbmain "$B0" "$BE" "$BN" > /dev/null
bash "$RUN" "$W/bench2" "$OUT" 3 bbtypes1 "$B0" "$BE" "$BN" > /dev/null
bash "$RUN" "$W/bench2" "$OUT" 3 bbref "$B0" "$BE" "$BN" > /dev/null
bash "$RUN" "$W/bench2" "$OUT" 3 bbbranch "$B0" "$BE" "$BN" > /dev/null
say "bytes done"
bash "$RUN" "$W/bench2" "$OUT" "$PASSES" n1 "$B0" "$BE" "$BN" > /dev/null
say "n1 done"
bash "$RUN" "$W/bench2" "$OUT" "$PASSES" n8 "$B0" "$BE" "$BN" > /dev/null
say "n8 done"
SET=big bash "$SW" "$OUT/big50k" 50000 "$PASSES" 1000 crafter "$B0" "$BT" "$BE" "$BN" > /dev/null
say "big50k done"
SET=coll bash "$SW" "$OUT/coll2k" 2000 "$PASSES" 1000 crafter "$B0" "$BT" "$BE" "$BN" > /dev/null
say "coll2k done"
say "queue ALL DONE"
