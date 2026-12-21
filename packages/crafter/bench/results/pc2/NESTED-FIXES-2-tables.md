# Confirmation measure of NESTED-ARBITRATION-2.md (PC2): build-ee01a39 against build-efe9d0d (and the build of before build-c0d72c8)

## K = 1: nested.js (ns per root transaction; medians / fastest passes of the passes; passes: build-c0d72c8 10, build-efe9d0d 10, build-ee01a39 10)

| case | build-c0d72c8 | build-efe9d0d | build-ee01a39 |
|---|---:|---:|---:|
| flat200 | 38,655 / 35,671 | 37,677 / 36,305 | 70,544 / 67,206 |
| keepOwn | 37,074 / 34,765 | 38,770 / 36,646 | 68,030 / 65,981 |
| rewrite | 10,625 / 9,880 | 10,988 / 10,732 | 12,542 / 12,259 |
| action5 | 1,276 / 1,248 | 1,485 / 1,435 | 2,029 / 1,932 |
| empty | 535.4 / 507.9 | 619.5 / 602.6 | 758 / 745.1 |
| flatAfter200 | 37,212 / 36,317 | 37,814 / 36,399 | 63,413 / 60,233 |
| push5 | 44,829 / 43,515 | 46,305 / 45,231 | 46,456 / 45,046 |
| push5Root | 44,237 / 43,259 | 46,202 / 45,191 | 45,822 / 44,317 |
| move1 | 726.7 / 687.5 | 1,082 / 1,016 | 1,066 / 1,009 |
| unshift1 | 9,706 / 9,183 | 10,202 / 9,418 | 10,329 / 9,361 |
| unshift1Root | 10,176 / 9,273 | 9,407 / 9,170 | 9,586 / 9,291 |
| relabel64 | 589,913 / 569,097 | 579,262 / 566,895 | 581,007 / 564,018 |
| relabel64Root | 593,910 / 580,121 | 572,321 / 547,309 | 576,958 / 559,113 |
| reverse500 | 13,839 / 13,526 | 23,843 / 23,298 | 23,604 / 23,158 |
| map5 | 15,162 / 13,801 | 14,444 / 14,037 | 15,794 / 14,299 |
| map5Root | 15,017 / 13,885 | 15,164 / 13,903 | 15,399 / 15,115 |
| set1 | 3,101 / 3,042 | 3,277 / 3,233 | 3,318 / 3,155 |
| set1Root | 3,043 / 2,992 | 3,126 / 3,044 | 3,122 / 3,066 |
| across1 | 4,685 / 4,614 | 4,990 / 4,820 | 4,902 / 4,675 |
| across100 | 107,862 / 101,968 | 97,676 / 94,589 | 99,545 / 94,631 |
| refx10 | 1,936 / 1,831 | 2,129 / 2,056 | 2,049 / 1,967 |
| refx10000 | 22,656 / 22,370 | 22,836 / 22,549 | 2,056 / 1,984 |
| proposal10 | 11,665 / 11,410 | 19,050 / 18,505 | 20,814 / 20,316 |
| refuseOwn | - | 34,945 / 33,200 | 63,788 / 60,552 |
| action5refuse | - | 1,449 / 1,423 | 1,980 / 1,889 |
| emptyRefuse | - | 640.3 / 628 | 786.2 / 778.3 |
| push5Refuse | - | 43,916 / 42,675 | 40,681 / 39,982 |
| move1Refuse | - | 1,064 / 1,015 | 1,026 / 916.6 |
| unshift1Refuse | - | 9,517 / 9,367 | 9,200 / 8,876 |
| relabel64Refuse | - | 557,937 / 541,315 | 519,647 / 496,011 |
| reverse500Refuse | - | 46,334 / 44,406 | 29,283 / 27,903 |
| map5Refuse | - | 16,081 / 15,941 | 14,590 / 14,195 |
| set1Refuse | - | 3,269 / 3,178 | 3,159 / 3,095 |
| across1Refuse | - | 4,672 / 4,557 | 4,489 / 4,417 |
| across100Refuse | - | 99,702 / 94,630 | 102,227 / 98,244 |
| refx10Refuse | - | 2,174 / 2,144 | 2,023 / 1,894 |
| refx10000Refuse | - | 36,667 / 36,572 | 2,205 / 2,118 |

### Criteria, K = 1 (the figures are medians / fastest passes; "met" means both statistics are under the limit)

| criterion | limit | build-efe9d0d (value) | build-ee01a39 (value) | verdict build-efe9d0d | verdict build-ee01a39 | note |
|---|---|---|---|---|---|---|
| empty over before (ns) | 90 | 84.1 / 94.7 | 222.6 / 237.2 | met on medians only | MISS | old and new: +90 |
| action5 over before (ns) | 300 | 209.3 / 187.5 | 752.6 / 684.9 | met | MISS | old and new: 300 |
| rewrite over before (ns per write, 200 writes) | 20 | 1.8 / 4.3 | 9.6 / 11.9 | met | met | old and new: 20 ns per write |
| first write of an own slot, keepOwn over before (ns per write, 100 writes) | 35 | 17 / 18.8 | 309.6 / 312.2 | met | MISS | old and new: 35 ns per write |
| refuseOwn - keepOwn (ns) | 40 | -3,825 / -3,446 | -4,242 / -5,429 | met | met | both |
| refused - kept: reverse500 (ns) | old 200 / new 7,700 | 22,492 / 21,108 | 5,679 / 4,745 | old: MISS; new: MISS | old: MISS; new: met | 501 units; gap per unit 44.9 / 11.3 ns |
| refused - kept: map5 (ns) | old 200 / new 500 | 1,637 / 1,904 | -1,205 / -103.9 | old: MISS; new: MISS | old: met; new: met | 6 units; gap per unit 272.8 / -200.8 ns |
| refused - kept: across100 (ns) | old 200 / new 3,200 | 2,026 / 40.5 | 2,683 / 3,613 | old: met on fastest passes only; new: met | old: MISS; new: met on medians only | 200 units; gap per unit 10.1 / 13.4 ns |
| refused - kept: push5 (ns) | old 200 / new 680 | -2,390 / -2,556 | -5,774 / -5,065 | old: met; new: met | old: met; new: met | 12 units, 5 created; gap per unit -199.2 / -481.2 ns |
| refused - kept: move1 (ns) | old 200 / new 275 | -17.9 / -1.3 | -40 / -92.3 | old: met; new: met | old: met; new: met | 5 units; gap per unit -3.6 / -8 ns |
| refused - kept: unshift1 (ns) | old 200 / new 320 | -684.8 / -50.8 | -1,129 / -484.6 | old: met; new: met | old: met; new: met | 4 units, 1 created; gap per unit -171.2 / -282.3 ns |
| refused - kept: set1 (ns) | old 200 / new 230 | -8.2 / -55.4 | -158.7 / -59.9 | old: met; new: met | old: met; new: met | 2 units; gap per unit -4.1 / -79.4 ns |
| refused - kept: relabel64 (ns) | old 200 / new 5,000 | -21,325 / -25,580 | -61,360 / -68,007 | old: met; new: met | old: met; new: met | 64 units, 64 created; gap per unit -333.2 / -958.8 ns |
| refused - kept: across1 (ns) | old 200 / new 305 | -317.8 / -262.9 | -412.7 / -258 | old: met; new: met | old: met; new: met | 7 units; gap per unit -45.4 / -59 ns |
| refused - kept: refx10 (ns) | old 200 / new 245 | 45 / 88.7 | -25.9 / -73 | old: met; new: met | old: met; new: met | 3 units; gap per unit 15 / -8.6 ns |
| refused - kept: refx10000 (ns) | old 200 / new 245 | 13,830 / 14,024 | 148.4 / 134.3 | old: MISS; new: MISS | old: met; new: met | 3 units; gap per unit 4,610 / 49.5 ns |
| kept push5, ns per unit (12 units), against the build of before (old) | 120 | 117.2 / 137.2 | 129.8 / 121.7 | met on medians only | MISS | old criterion |
| kept push5, ns per unit, against the same body at the root of the same build (new) | 120 | 2.8 / -2.4 | 47 / 55 | met | met | new criterion |
| kept unshift1, ns per unit (4 units), against the build of before (old) | 120 | 106.4 / 41.3 | 138.3 / 27 | met | met on fastest passes only | old criterion |
| kept unshift1, ns per unit, against the same body at the root of the same build (new) | 120 | 181.2 / 44.7 | 168.4 / 0.1 | met on fastest passes only | met on fastest passes only | new criterion |
| kept map5, ns per unit (6 units), against the build of before (old) | 120 | -131.2 / 27.6 | 93.8 / 71.2 | met | met | old criterion |
| kept map5, ns per unit, against the same body at the root of the same build (new) | 120 | -131.6 / 10.7 | 54.3 / -147.6 | met | met | new criterion |
| kept set1, ns per unit (2 units), against the build of before (old) | 120 | 53.1 / 60.5 | 73.3 / 21.5 | met | met | old criterion |
| kept set1, ns per unit, against the same body at the root of the same build (new) | 120 | 40.7 / 59.8 | 63.1 / 9.4 | met | met | new criterion |
| kept relabel64, ns per unit (64 units), against the build of before (old) | 120 | -167.5 / -35.5 | -140.2 / -80.5 | met | met | old criterion |
| kept relabel64, ns per unit, against the same body at the root of the same build (new) | 120 | 107.4 / 304.9 | 62.2 / 75.5 | met on medians only | met | new criterion |

C1 fit, build-efe9d0d, K = 1: refused - kept = -749.6 ns + 42 ns per cell, header or link touched + -363.8 ns per cell created (over reverse500, across100, across1, move1, set1, unshift1, map5, relabel64, push5); the criterion allows 200 + 15 per unit touched + 60 per cell created.

C1 fit, build-ee01a39, K = 1: refused - kept = -494.4 ns + 12.8 ns per cell, header or link touched + -964.5 ns per cell created (over reverse500, across100, across1, move1, set1, unshift1, map5, relabel64, push5); the criterion allows 200 + 15 per unit touched + 60 per cell created.

## K = 8: nested.js (ns per root transaction; medians / fastest passes of the passes; passes: build-c0d72c8 10, build-efe9d0d 10, build-ee01a39 10)

| case | build-c0d72c8 | build-efe9d0d | build-ee01a39 |
|---|---:|---:|---:|
| flat200 | 76,141 / 73,538 | 75,547 / 73,388 | 110,179 / 107,667 |
| keepOwn | 73,970 / 71,985 | 75,640 / 74,016 | 108,864 / 105,586 |
| rewrite | 23,026 / 22,122 | 23,853 / 23,162 | 29,191 / 25,666 |
| action5 | 2,267 / 2,219 | 2,488 / 2,434 | 3,034 / 2,968 |
| empty | 814.2 / 786.1 | 903.7 / 882.3 | 1,046 / 1,036 |
| flatAfter200 | 73,911 / 69,937 | 72,434 / 70,431 | 100,093 / 96,775 |
| push5 | 44,346 / 43,185 | 46,870 / 44,823 | 46,131 / 45,072 |
| push5Root | 43,546 / 42,396 | 46,038 / 44,145 | 45,810 / 43,944 |
| move1 | 725.4 / 694.3 | 1,061 / 1,029 | 1,053 / 1,026 |
| unshift1 | 9,921 / 9,067 | 10,312 / 9,663 | 10,000 / 9,587 |
| unshift1Root | 9,501 / 9,113 | 10,085 / 9,220 | 9,820 / 9,256 |
| relabel64 | 584,737 / 557,850 | 579,682 / 567,382 | 579,190 / 562,571 |
| relabel64Root | 582,965 / 576,587 | 576,521 / 561,357 | 575,171 / 558,399 |
| reverse500 | 13,923 / 13,558 | 23,879 / 23,251 | 23,534 / 23,014 |
| map5 | 14,203 / 13,747 | 14,780 / 14,080 | 16,028 / 15,337 |
| map5Root | 15,032 / 13,651 | 15,162 / 14,420 | 15,612 / 15,336 |
| set1 | 3,012 / 2,975 | 3,358 / 3,196 | 3,317 / 3,240 |
| set1Root | 3,027 / 2,942 | 3,187 / 3,073 | 3,231 / 3,036 |
| across1 | 4,616 / 4,475 | 4,856 / 4,772 | 4,950 / 4,708 |
| across100 | 106,039 / 101,635 | 98,099 / 91,630 | 100,210 / 94,737 |
| refx10 | 2,186 / 2,126 | 2,421 / 2,289 | 2,312 / 2,222 |
| refx10000 | 22,922 / 22,650 | 23,128 / 22,820 | 2,326 / 2,263 |
| proposal10 | 11,863 / 11,644 | 19,510 / 19,301 | 21,166 / 20,263 |
| refuseOwn | - | 73,265 / 72,397 | 106,630 / 104,473 |
| action5refuse | - | 2,486 / 2,433 | 3,023 / 2,872 |
| emptyRefuse | - | 933 / 904.2 | 1,065 / 1,035 |
| push5Refuse | - | 43,866 / 42,605 | 40,684 / 39,367 |
| move1Refuse | - | 1,053 / 1,024 | 983.7 / 902.4 |
| unshift1Refuse | - | 9,578 / 9,291 | 9,101 / 8,573 |
| relabel64Refuse | - | 554,094 / 539,991 | 516,747 / 500,723 |
| reverse500Refuse | - | 46,083 / 45,021 | 29,168 / 28,627 |
| map5Refuse | - | 16,156 / 15,071 | 14,579 / 14,144 |
| set1Refuse | - | 3,264 / 3,205 | 3,163 / 3,019 |
| across1Refuse | - | 4,608 / 4,468 | 4,545 / 4,350 |
| across100Refuse | - | 99,384 / 92,643 | 101,580 / 96,042 |
| refx10Refuse | - | 2,398 / 2,344 | 2,203 / 2,130 |
| refx10000Refuse | - | 36,956 / 36,796 | 2,380 / 2,219 |

### Criteria, K = 8 (the figures are medians / fastest passes; "met" means both statistics are under the limit)

| criterion | limit | build-efe9d0d (value) | build-ee01a39 (value) | verdict build-efe9d0d | verdict build-ee01a39 | note |
|---|---|---|---|---|---|---|
| empty over before (ns) | 90 | 89.5 / 96.2 | 231.7 / 250.1 | met on medians only | MISS | old and new: +90 |
| action5 over before (ns) | 300 | 220.8 / 215.6 | 766.6 / 748.9 | met | MISS | old and new: 300 |
| rewrite over before (ns per write, 200 writes) | 20 | 4.1 / 5.2 | 30.8 / 17.7 | met | met on fastest passes only | old and new: 20 ns per write |
| first write of an own slot, keepOwn over before (ns per write, 100 writes) | 60 | 16.7 / 20.3 | 348.9 / 336 | met | MISS | old and new: 60 ns per write |
| refuseOwn - keepOwn (ns) | 40 | -2,376 / -1,619 | -2,234 / -1,114 | met | met | both |
| refused - kept: reverse500 (ns) | old 200 / new 7,700 | 22,204 / 21,771 | 5,634 / 5,613 | old: MISS; new: MISS | old: MISS; new: met | 501 units; gap per unit 44.3 / 11.2 ns |
| refused - kept: map5 (ns) | old 200 / new 500 | 1,377 / 991.9 | -1,449 / -1,193 | old: MISS; new: MISS | old: met; new: met | 6 units; gap per unit 229.4 / -241.4 ns |
| refused - kept: across100 (ns) | old 200 / new 3,200 | 1,286 / 1,013 | 1,370 / 1,305 | old: MISS; new: met | old: MISS; new: met | 200 units; gap per unit 6.4 / 6.9 ns |
| refused - kept: push5 (ns) | old 200 / new 680 | -3,004 / -2,218 | -5,447 / -5,705 | old: met; new: met | old: met; new: met | 12 units, 5 created; gap per unit -250.3 / -454 ns |
| refused - kept: move1 (ns) | old 200 / new 275 | -8.7 / -5.8 | -69 / -123.4 | old: met; new: met | old: met; new: met | 5 units; gap per unit -1.7 / -13.8 ns |
| refused - kept: unshift1 (ns) | old 200 / new 320 | -734 / -372.2 | -899.4 / -1,014 | old: met; new: met | old: met; new: met | 4 units, 1 created; gap per unit -183.5 / -224.8 ns |
| refused - kept: set1 (ns) | old 200 / new 230 | -94.1 / 9.5 | -154 / -220.9 | old: met; new: met | old: met; new: met | 2 units; gap per unit -47 / -77 ns |
| refused - kept: relabel64 (ns) | old 200 / new 5,000 | -25,588 / -27,391 | -62,443 / -61,849 | old: met; new: met | old: met; new: met | 64 units, 64 created; gap per unit -399.8 / -975.7 ns |
| refused - kept: across1 (ns) | old 200 / new 305 | -247.7 / -304 | -405.3 / -358.7 | old: met; new: met | old: met; new: met | 7 units; gap per unit -35.4 / -57.9 ns |
| refused - kept: refx10 (ns) | old 200 / new 245 | -22.8 / 55 | -109.2 / -91.9 | old: met; new: met | old: met; new: met | 3 units; gap per unit -7.6 / -36.4 ns |
| refused - kept: refx10000 (ns) | old 200 / new 245 | 13,828 / 13,976 | 54.7 / -43.3 | old: MISS; new: MISS | old: met; new: met | 3 units; gap per unit 4,609 / 18.2 ns |
| kept push5, ns per unit (12 units), against the build of before (old) | 120 | 204.5 / 130.6 | 142.9 / 151.4 | MISS | MISS | old criterion |
| kept push5, ns per unit, against the same body at the root of the same build (new) | 120 | 63.5 / 50.6 | 21 / 88.2 | met | met | new criterion |
| kept unshift1, ns per unit (4 units), against the build of before (old) | 120 | 80.4 / 131.5 | 2.3 / 112.5 | met on medians only | met | old criterion |
| kept unshift1, ns per unit, against the same body at the root of the same build (new) | 120 | 39.4 / 93.3 | 27.6 / 65.3 | met | met | new criterion |
| kept map5, ns per unit (6 units), against the build of before (old) | 120 | 84.4 / 43.7 | 292.4 / 253.3 | met | MISS | old criterion |
| kept map5, ns per unit, against the same body at the root of the same build (new) | 120 | -75.5 / -68.5 | 57.6 / -11.5 | met | met | new criterion |
| kept set1, ns per unit (2 units), against the build of before (old) | 120 | 138.5 / 75.5 | 117.9 / 97.6 | met on fastest passes only | met | old criterion |
| kept set1, ns per unit, against the same body at the root of the same build (new) | 120 | 51 / 26.6 | 8.2 / 66.8 | met | met | new criterion |
| kept relabel64, ns per unit (64 units), against the build of before (old) | 120 | -80.1 / 147.8 | -87.8 / 72.7 | met on medians only | met | old criterion |
| kept relabel64, ns per unit, against the same body at the root of the same build (new) | 120 | 48.3 / 93 | 61.7 / 64.1 | met | met | new criterion |

C1 fit, build-efe9d0d, K = 8: refused - kept = -882.4 ns + 41.3 ns per cell, header or link touched + -427.8 ns per cell created (over reverse500, across100, across1, move1, set1, unshift1, map5, relabel64, push5); the criterion allows 200 + 15 per unit touched + 60 per cell created.

C1 fit, build-ee01a39, K = 8: refused - kept = -542.9 ns + 11.9 ns per cell, header or link touched + -979.2 ns per cell created (over reverse500, across100, across1, move1, set1, unshift1, map5, relabel64, push5); the criterion allows 200 + 15 per unit touched + 60 per cell created.

## A1, no nesting, 50 000 nodes (SET=big): us per step, median [min, max] of the passes; ratio against the build of before (the twin build-c0d72c8-twin shows the noise between two copies of the same build)

| case | build-c0d72c8 | build-c0d72c8-twin | build-efe9d0d | build-ee01a39 | build-efe9d0d / before | build-ee01a39 / before | twin / before | verdict build-ee01a39 |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| push / pop [0 readers] | 8.6 [8.4, 8.8] | 8.5 [8.4, 9.2] | 9 [8.6, 9.1] | 8.9 [8.6, 9.1] | 1.046 | 1.026 | 0.989 | ok |
| insert at head [0 readers] | 9.5 [9.1, 9.8] | 9.3 [8.6, 9.7] | 9.2 [8.9, 17.2] | 9.5 [9.2, 10.4] | 0.976 | 0.999 | 0.979 | ok |
| branch replace identical [0 readers] | 109.1 [106.8, 111.2] | 109.3 [106.6, 111.9] | 116 [113.6, 118.8] | 114 [111.2, 117] | 1.063 | 1.045 | 1.001 | ok |

## A1, no nesting, 2 000 nodes (SET=coll): us per step, median [min, max] of the passes; ratio against the build of before (the twin build-c0d72c8-twin shows the noise between two copies of the same build)

| case | build-c0d72c8 | build-c0d72c8-twin | build-efe9d0d | build-ee01a39 | build-efe9d0d / before | build-ee01a39 / before | twin / before | verdict build-ee01a39 |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| push / pop [0 readers] | 7.9 [7.8, 8.1] | 7.9 [7.7, 8.1] | 8.1 [7.8, 9.2] | 8.1 [8, 8.4] | 1.028 | 1.030 | 1.000 | ok |
| map value [0 readers] | 0.7 [0.6, 0.8] | 0.7 [0.6, 0.7] | 0.6 [0.6, 0.8] | 0.7 [0.6, 1] | 0.954 | 1.027 | 0.988 | ok |
| set member [0 readers] | 2.5 [2.3, 2.6] | 2.4 [2.3, 2.5] | 2.5 [2.4, 2.6] | 2.5 [2.2, 2.6] | 1.018 | 1.017 | 0.978 | ok |
| set member (rotating) [0 readers] | 2.5 [2.2, 2.6] | 2.5 [2.1, 2.7] | 2.3 [2.2, 2.5] | 2.2 [2.1, 2.4] | 0.925 | 0.915 | 1.017 | ok |
| insert at head [0 readers] | 8.6 [8.4, 8.7] | 8.5 [8.1, 8.8] | 8.5 [8.3, 10.9] | 8.6 [8.4, 8.9] | 0.990 | 1.002 | 0.989 | ok |
| move one element [0 readers] | 1.4 [1.3, 1.5] | 1.4 [1.3, 1.4] | 1.4 [1.4, 1.5] | 1.5 [1.3, 1.6] | 1.048 | 1.086 | 1.004 | slow? |
| types x1 create [0 readers] | 7.1 [7, 7.2] | 7.1 [7, 7.6] | 7.2 [7, 7.3] | 8.8 [8.7, 9] | 1.015 | 1.240 | 0.995 | LOSS |
| reference retarget [0 readers] | 4.5 [4.1, 4.8] | 4.5 [4, 5.1] | 4.9 [4, 7] | 4.4 [3.9, 4.6] | 1.073 | 0.966 | 0.986 | ok |
| reference nullify (add target / delete target) [0 readers] | 6.8 [6.3, 7] | 6.7 [6.2, 7.1] | 6.8 [6.5, 8.4] | 7.2 [6.8, 8] | 0.993 | 1.047 | 0.982 | ok |
| person add / delete (no reference) [0 readers] | 5.5 [5.4, 5.7] | 5.6 [5.5, 5.9] | 5.7 [5.4, 6] | 5.8 [5.6, 6] | 1.034 | 1.055 | 1.015 | slow? |
| branch replace identical [0 readers] | 106.9 [105.8, 109] | 106.9 [104.1, 108.4] | 108.6 [105.6, 109.9] | 111.4 [108.4, 115.5] | 1.016 | 1.042 | 1.000 | ok |

## A3, bytes allocated per step (young generation 256 MB, warm 20 000 steps; median over the passes; difference with the build of before)

| case | build-c0d72c8 | build-efe9d0d | build-ee01a39 | build-efe9d0d - before | build-ee01a39 - before | expected | verdict build-ee01a39 |
|---|---:|---:|---:|---:|---:|---:|---|
| branch replace identical | 38,938 | 41,925 | 40,379 | 2,987 | 1,442 | +616 | MISS |
| branch replace one field changed | 38,918 | 41,924 | 40,382 | 3,006 | 1,464 | +616 | MISS |
| branch plain one field changed | 1,826 | 1,823 | 1,825 | -3 | -1.1 | +616 | met |
| root field | 536.9 | 536.9 | 536.9 | 0 | 0 | +0 | met |
| push / pop | 3,615 | 3,866 | 3,840 | 251.2 | 225 | +28 | MISS |
| set member | 999.9 | 1,028 | 1,048 | 28.3 | 47.7 | +0 | MISS |
| insert at head | 3,633 | 3,843 | 3,874 | 209.6 | 240.6 | +28 | MISS |
| move one element | 601.1 | 600.2 | 657.6 | -0.9 | 56.5 | +0 | MISS |
| reference write | 804.2 | 804.2 | 794.4 | 0 | -9.7 | +28 | met |
| reference nullify (add target / delete target) | 3,425 | 3,637 | 3,842 | 212.5 | 416.9 | +28 | MISS |
| person add / delete (no reference) | 2,633 | 2,781 | 2,892 | 147.5 | 258.4 | +28 | MISS |
| types x1 field write | 536.9 | 536.9 | 536.9 | 0 | 0 | +28 | met |
| types x1 create | 3,159 | 3,252 | 3,927 | 93.6 | 768 | +28 | MISS |

## A4, bytecode length of `putSlot`

- build-ee01a39 pass 1: 389 (limit 460)
- build-efe9d0d pass 1: 389 (limit 460)

## Cases missed

Criterion before the round (`64b63e1`):

- empty over before (ns) K=1 build-ee01a39: 222.6 / 237.2 for 90
- action5 over before (ns) K=1 build-ee01a39: 752.6 / 684.9 for 300
- first write of an own slot, keepOwn over before (ns per write, 100 writes) K=1 build-ee01a39: 309.6 / 312.2 for 35
- refused - kept reverse500 (old) K=1 build-efe9d0d: 22,492 / 21,108 for 200
- refused - kept reverse500 (old) K=1 build-ee01a39: 5,679 / 4,745 for 200
- refused - kept map5 (old) K=1 build-efe9d0d: 1,637 / 1,904 for 200
- refused - kept across100 (old) K=1 build-efe9d0d: 2,026 / 40.5 for 200
- refused - kept across100 (old) K=1 build-ee01a39: 2,683 / 3,613 for 200
- refused - kept refx10000 (old) K=1 build-efe9d0d: 13,830 / 14,024 for 200
- kept push5 per unit vs before (old) K=1 build-ee01a39: 129.8 / 121.7 for 120
- kept unshift1 per unit vs before (old) K=1 build-ee01a39: 138.3 / 27 for 120
- empty over before (ns) K=8 build-ee01a39: 231.7 / 250.1 for 90
- action5 over before (ns) K=8 build-ee01a39: 766.6 / 748.9 for 300
- rewrite over before (ns per write, 200 writes) K=8 build-ee01a39: 30.8 / 17.7 for 20
- first write of an own slot, keepOwn over before (ns per write, 100 writes) K=8 build-ee01a39: 348.9 / 336 for 60
- refused - kept reverse500 (old) K=8 build-efe9d0d: 22,204 / 21,771 for 200
- refused - kept reverse500 (old) K=8 build-ee01a39: 5,634 / 5,613 for 200
- refused - kept map5 (old) K=8 build-efe9d0d: 1,377 / 991.9 for 200
- refused - kept across100 (old) K=8 build-efe9d0d: 1,286 / 1,013 for 200
- refused - kept across100 (old) K=8 build-ee01a39: 1,370 / 1,305 for 200
- refused - kept refx10000 (old) K=8 build-efe9d0d: 13,828 / 13,976 for 200
- kept push5 per unit vs before (old) K=8 build-efe9d0d: 204.5 / 130.6 for 120
- kept push5 per unit vs before (old) K=8 build-ee01a39: 142.9 / 151.4 for 120
- kept map5 per unit vs before (old) K=8 build-ee01a39: 292.4 / 253.3 for 120
- kept set1 per unit vs before (old) K=8 build-efe9d0d: 138.5 / 75.5 for 120
- A1 types x1 create [0 readers] (2 000 nodes (SET=coll)): 1.240
- A3 bytes branch replace identical: 1,442 for +616
- A3 bytes branch replace one field changed: 1,464 for +616
- A3 bytes push / pop: 225 for +28
- A3 bytes set member: 47.7 for +0
- A3 bytes insert at head: 240.6 for +28
- A3 bytes move one element: 56.5 for +0
- A3 bytes reference nullify (add target / delete target): 416.9 for +28
- A3 bytes person add / delete (no reference): 258.4 for +28
- A3 bytes types x1 create: 768 for +28

Criterion after the round (`2970d6d`):

- empty over before (ns) K=1 build-ee01a39: 222.6 / 237.2 for 90
- action5 over before (ns) K=1 build-ee01a39: 752.6 / 684.9 for 300
- first write of an own slot, keepOwn over before (ns per write, 100 writes) K=1 build-ee01a39: 309.6 / 312.2 for 35
- refused - kept reverse500 (new) K=1 build-efe9d0d: 22,492 / 21,108 for 7,700
- refused - kept map5 (new) K=1 build-efe9d0d: 1,637 / 1,904 for 500
- refused - kept refx10000 (new) K=1 build-efe9d0d: 13,830 / 14,024 for 245
- kept unshift1 per unit vs root (new) K=1 build-efe9d0d: 181.2 / 44.7 for 120
- kept unshift1 per unit vs root (new) K=1 build-ee01a39: 168.4 / 0.1 for 120
- empty over before (ns) K=8 build-ee01a39: 231.7 / 250.1 for 90
- action5 over before (ns) K=8 build-ee01a39: 766.6 / 748.9 for 300
- rewrite over before (ns per write, 200 writes) K=8 build-ee01a39: 30.8 / 17.7 for 20
- first write of an own slot, keepOwn over before (ns per write, 100 writes) K=8 build-ee01a39: 348.9 / 336 for 60
- refused - kept reverse500 (new) K=8 build-efe9d0d: 22,204 / 21,771 for 7,700
- refused - kept map5 (new) K=8 build-efe9d0d: 1,377 / 991.9 for 500
- refused - kept refx10000 (new) K=8 build-efe9d0d: 13,828 / 13,976 for 245
- A1 types x1 create [0 readers] (2 000 nodes (SET=coll)): 1.240
- A3 bytes branch replace identical: 1,442 for +616
- A3 bytes branch replace one field changed: 1,464 for +616
- A3 bytes push / pop: 225 for +28
- A3 bytes set member: 47.7 for +0
- A3 bytes insert at head: 240.6 for +28
- A3 bytes move one element: 56.5 for +0
- A3 bytes reference nullify (add target / delete target): 416.9 for +28
- A3 bytes person add / delete (no reference): 258.4 for +28
- A3 bytes types x1 create: 768 for +28

