#!/bin/bash
# nested-arb2-iso.sh: where does the cost of the plain writes and of the creations appear? The four builds side by side
# (before the lot, efe9d0d, ed2a2a5 = fixes 9 to 11, ee01a39 = plus the reference reverse index), a few cases, 6 passes.
#   bench/nested-arb2-iso.sh        results: /root/crafter-walker/out-arb2-iso (judge: nested-arb2-agg.js on that folder, K = 1 table)
set -u
W=/root/crafter-walker
R=/root/crafter-nested
OUT=$W/out-arb2-iso
RUN=$W/bench2/bench/nested-arb2-run.sh
B="$R/build-c0d72c8 $R/build-efe9d0d $W/build-ed2a2a5 $W/build-ee01a39"
mkdir -p "$OUT"
CASES="flat200,keepOwn,rewrite,action5,empty,push5,refx10000" bash "$RUN" "$W/bench2" "$OUT" 6 n1 $B > /dev/null
STEPS=4000 bash "$RUN" "$W/bench2" "$OUT" 3 bbtypes1 $B > /dev/null
STEPS=4000 bash "$RUN" "$W/bench2" "$OUT" 3 bbmain $B > /dev/null
echo "$(date +%T) ISO DONE" >> "$OUT/log.txt"
