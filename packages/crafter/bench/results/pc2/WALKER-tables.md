# Assign bench (choices 62, 63, 64): build-513bbca against build-e9598d3

Result files read: 1106 (one per process). Passes per build: build-513bbca 10, build-e9598d3 10.

## A. The cases of the spike (us per assignment; median over the passes [min, max])

| size | content | readers | no sub: through | holders | before through | before holders | entry | mobx-replace | mobx-select |
|---|---|---|---|---|---|---|---|---|---|
| small | same | 4 | 26.1 [26.0, 26.5] | 25.1 [24.3, 26.7] | 21.9 [21.3, 22.7] | 8.0 [7.8, 8.4] | 0.3 [0.3, 0.4] | 11.5 [11.3, 11.6] | 12.1 [12.0, 12.2] |
| small | one | 4 | 26.2 [25.7, 27.4] | 29.2 [28.7, 30.5] | 21.9 [21.7, 23.2] | 8.0 [7.8, 8.8] | 1.5 [1.4, 2.1] | 11.4 [11.1, 11.6] | 13.0 [12.8, 13.1] |
| small | all | 4 | 26.1 [25.5, 26.5] | 30.2 [29.7, 31.3] | 21.9 [21.6, 22.3] | 8.1 [7.9, 8.4] | 3.7 [3.6, 3.8] | 11.8 [11.4, 11.8] | 14.0 [14.0, 14.3] |
| large | same | 300 | 1511.4 [1495.8, 1550.1] | 1344.5 [1322.8, 1546.8] | 1352.2 [1335.8, 1363.7] | 231.7 [225.5, 238.7] | 21.4 [21.1, 21.9] | 829.2 [822.0, 838.7] | 879.0 [875.8, 882.1] |
| large | one | 300 | 1517.2 [1499.4, 1541.9] | 1352.6 [1326.2, 1504.7] | 1352.8 [1325.4, 1407.0] | 232.1 [229.0, 249.7] | 44.8 [44.5, 54.9] | 831.6 [831.3, 843.8] | 874.2 [865.1, 885.1] |
| large | all | 300 | 1522.5 [1505.3, 1544.3] | 1468.6 [1438.9, 1635.1] | 1377.5 [1342.8, 1428.8] | 231.9 [229.8, 238.4] | 281.5 [276.8, 335.7] | 835.5 [829.2, 847.2] | 1048.4 [1035.9, 1087.3] |

Counts (after build; per assignment): deep readers woken / reader of the field / parent / patches with a subscriber.

| size | content | kind | deep woken | expected | field | parent | patches (sub) |
|---|---|---|---|---|---|---|---|
| small | same | through | 4.00 | 4 | 1.00 | - | 1.00 |
| small | same | holders | 0.00 | 0 | 1.00 | 1.00 | 1.00 |
| small | one | through | 4.00 | 4 | 1.00 | - | 1.00 |
| small | one | holders | 1.00 | 1 | 1.00 | 1.00 | 1.00 |
| small | all | through | 4.00 | 4 | 1.00 | - | 1.00 |
| small | all | holders | 4.00 | 4 | 1.00 | 1.00 | 1.00 |
| large | same | through | 300.00 | 300 | 1.00 | - | 1.00 |
| large | same | holders | 0.00 | 0 | 1.00 | 1.00 | 1.00 |
| large | one | through | 300.00 | 300 | 1.00 | - | 1.00 |
| large | one | holders | 1.00 | 1 | 1.00 | 1.00 | 1.00 |
| large | all | through | 300.00 | 300 | 1.00 | - | 1.00 |
| large | all | holders | 300.00 | 300 | 1.00 | 1.00 | 1.00 |

Criterion 2 (time):

| check | size | content | ratio | threshold | verdict |
|---|---|---|---|---|---|
| through, after / before | small | same | 1.193 | <= 1.10 | NOT MET |
| holders / through (same build) | small | same | 0.963 | not slower (<= 1 or overlap) | met |
| holders, after / before holders | small | same | 3.157 | <= 1.5 | NOT MET |
| through / mobx-replace | small | same | 2.267 | < 1 (faster) | NOT MET |
| holders / mobx-replace | small | same | 2.183 | < 1 (faster) | NOT MET |
| through, after / before | small | one | 1.197 | <= 1.10 | NOT MET |
| holders / through (same build) | small | one | 1.114 | not slower (<= 1 or overlap) | NOT MET |
| holders, after / before holders | small | one | 3.644 | (no threshold) | info |
| through / mobx-replace | small | one | 2.290 | < 1 (faster) | NOT MET |
| holders / mobx-replace | small | one | 2.551 | < 1 (faster) | NOT MET |
| through, after / before | small | all | 1.188 | <= 1.10 | NOT MET |
| holders / through (same build) | small | all | 1.160 | <= 1.10 | NOT MET |
| holders, after / before holders | small | all | 3.723 | (no threshold) | info |
| through / mobx-replace | small | all | 2.216 | < 1 (faster) | NOT MET |
| holders / mobx-replace | small | all | 2.571 | < 1 (faster) | NOT MET |
| through, after / before | large | same | 1.118 | <= 1.10 | NOT MET |
| holders / through (same build) | large | same | 0.890 | <= 0.6 | NOT MET |
| holders, after / before holders | large | same | 5.803 | <= 1.5 | NOT MET |
| through / mobx-replace | large | same | 1.823 | < 1 (faster) | NOT MET |
| holders / mobx-replace | large | same | 1.621 | < 1 (faster) | NOT MET |
| through, after / before | large | one | 1.121 | <= 1.10 | NOT MET |
| holders / through (same build) | large | one | 0.892 | <= 0.6 | NOT MET |
| holders, after / before holders | large | one | 5.829 | (no threshold) | info |
| through / mobx-replace | large | one | 1.824 | < 1 (faster) | NOT MET |
| holders / mobx-replace | large | one | 1.626 | < 1 (faster) | NOT MET |
| through, after / before | large | all | 1.105 | <= 1.10 | NOT MET |
| holders / through (same build) | large | all | 0.965 | <= 1.10 | met |
| holders, after / before holders | large | all | 6.332 | (no threshold) | info |
| through / mobx-replace | large | all | 1.822 | < 1 (faster) | NOT MET |
| holders / mobx-replace | large | all | 1.758 | < 1 (faster) | NOT MET |

## B. The real hand-over (large weapon; pair = assignment of equal content + one leaf written in place)

| kind | per leaf | holders / readers | pair us | assign us | write us | readers woken per pair | heap 1 000 | heap 6 000 | heap 11 000 (MB) |
|---|---|---|---|---|---|---|---|---|---|
| through | 1 | 300 | 1538.4 [1515.2, 1578.8] | 1503.1 [1480.4, 1541.0] | 34.8 [33.7, 37.8] | 301.00 | 6.71 | 7.74 | 7.74 |
| holders | 1 | 300 | 1351.8 [1332.6, 1374.2] | 1326.0 [1307.7, 1347.1] | 25.8 [24.0, 28.6] | 1.00 | 6.69 | 7.89 | 7.89 |
| holders | 10 | 3000 | 2125.2 [2087.7, 2178.2] | 2067.4 [2029.0, 2113.4] | 58.3 [55.3, 64.8] | 10.00 | 8.34 | 9.15 | 9.15 |

| check | measure | threshold | verdict |
|---|---|---|---|
| pair with holders / pair with readers through | 0.879 | <= 1 | met |
| heap 11 000 against 1 000, through-1 | 1.03 MB (15.4 %) | within 1 % or 0.1 MB | NOT MET |
| heap 11 000 against 1 000, holders-1 | 1.20 MB (17.9 %) | within 1 % or 0.1 MB | NOT MET |
| heap 11 000 against 1 000, holders-10 | 0.81 MB (9.7 %) | within 1 % or 0.1 MB | NOT MET |
| assignment, 3 000 holders (10 per leaf) / 300 | 1.559 | <= 1.5 | NOT MET |

## C. Few readers on a large instance (holders; us per assignment; d(S, C) = t(S, C) - t(S, 0))

| protocol | content | C | t(1 000, C) | t(10 000, C) | d(1 000, C) | d(10 000, C) | ratio d | verdict |
|---|---|---|---|---|---|---|---|---|
| create | same | 0 | 417.5 [404.5, 489.3] | 4481.6 [4444.8, 4915.9] | - | - | - | reference |
| create | same | 10 | 508.3 [500.4, 529.5] | 4672.2 [4627.8, 4755.1] | 90.8 [11.1, 125.0] | 190.6 [-288.1, 310.3] | 2.10 | met |
| create | same | 100 | 974.0 [962.4, 1036.2] | 5627.3 [5570.0, 5718.9] | 556.5 [473.1, 631.7] | 1145.7 [654.1, 1274.1] | 2.06 | NOT MET |
| create | same | 1000 | 4429.4 [4363.0, 4508.9] | 11162.8 [11057.8, 11357.4] | 4011.9 [3873.7, 4104.4] | 6681.2 [6141.9, 6912.6] | 1.67 | NOT MET |
| create | one | 0 | 416.3 [411.1, 420.5] | 4454.7 [4428.8, 4514.7] | - | - | - | reference |
| create | one | 10 | 510.9 [502.6, 517.8] | 4644.8 [4608.1, 4857.0] | 94.6 [82.1, 106.7] | 190.0 [93.4, 428.2] | 2.01 | met |
| create | one | 100 | 978.0 [969.5, 1008.7] | 5672.7 [5585.2, 5734.7] | 561.7 [549.1, 597.6] | 1218.0 [1070.5, 1305.9] | 2.17 | NOT MET |
| create | one | 1000 | 4423.4 [4381.1, 4495.4] | 11178.7 [11097.7, 11311.8] | 4007.1 [3960.6, 4084.3] | 6724.0 [6583.0, 6883.1] | 1.68 | NOT MET |
| moved | same | 0 | 107.6 [103.0, 127.6] | 685.1 [680.2, 722.2] | - | - | - | reference |
| moved | same | 10 | 297.4 [293.1, 314.9] | 890.8 [872.6, 977.0] | 189.8 [165.5, 211.9] | 205.7 [150.3, 296.8] | 1.08 | met |
| moved | same | 100 | 798.5 [778.3, 919.9] | 1872.2 [1821.9, 1922.5] | 690.9 [650.8, 816.9] | 1187.2 [1099.7, 1242.3] | 1.72 | NOT MET |
| moved | same | 1000 | 4259.7 [4226.2, 5270.0] | 7444.2 [7349.3, 8397.4] | 4152.1 [4098.7, 5167.0] | 6759.2 [6627.1, 7717.2] | 1.63 | NOT MET |
| moved | one | 0 | 108.7 [101.4, 126.5] | 694.2 [673.7, 720.1] | - | - | - | reference |
| moved | one | 10 | 309.4 [299.8, 328.0] | 891.1 [871.0, 934.5] | 200.7 [173.2, 226.6] | 196.9 [150.9, 260.8] | 0.98 | met |
| moved | one | 100 | 835.1 [809.6, 890.7] | 1885.4 [1835.6, 2401.2] | 726.3 [683.1, 789.4] | 1191.3 [1115.5, 1727.5] | 1.64 | NOT MET |
| moved | one | 1000 | 4296.4 [4272.9, 4332.1] | 7467.4 [7403.1, 7600.8] | 4187.7 [4146.4, 4230.8] | 6773.2 [6683.0, 6927.1] | 1.62 | NOT MET |

`create` protocol, `t(10 000, 10)` within 3 % of `t(10 000, 0)` or overlapping ranges:

- same: 4672.2 against 4481.6 us, ratio 1.043, ranges overlap: met
- one: 4644.8 against 4454.7 us, ratio 1.043, ranges do not overlap: NOT MET

## D. The pairs of a long list (no reader; ms per step)

| mode | build | t(1 000) | t(10 000) | ratio | threshold | verdict |
|---|---|---|---|---|---|---|
| push | build-513bbca | 11.69 | 123.06 | 10.53 | <= 15 | met |
| push | build-e9598d3 | 9.60 | 106.38 | 11.08 | (reference) | info |
| assign | build-513bbca | 11.51 | 120.58 | 10.48 | <= 15 | met |
| assign | build-e9598d3 | 9.44 | 105.17 | 11.14 | (reference) | info |

Loss against the build before (criterion 5; D):

- push, N = 1000: 11.69 ms against 9.60 ms, ratio 1.217, LOSS
- push, N = 10000: 123.06 ms against 106.38 ms, ratio 1.157, LOSS
- assign, N = 1000: 11.51 ms against 9.44 ms, ratio 1.219, LOSS
- assign, N = 10000: 120.58 ms against 105.17 ms, ratio 1.146, LOSS

## Choice 63: `getById` (get-by-id.js)

Without readers (ns per lookup; median over the passes [min, max]):

| N | variant | present | absent |
|---|---|---|---|
| 500 | find | 8800.3 [8613.1, 9227.1] | 11927.0 [11794.6, 12354.1] |
| 500 | loop | 8871.3 [8778.6, 10042.6] | 12000.0 [11807.4, 12370.9] |
| 500 | getById | 33.8 [23.9, 38.0] | 28.1 [15.7, 32.0] |
| 50000 | find | 2695937.9 [2302681.7, 2812334.5] | 3707032.8 [3213513.1, 3843132.6] |
| 50000 | loop | 2787598.7 [2447645.5, 3094332.2] | 3896709.5 [3466760.5, 4045701.1] |
| 50000 | getById | 42.0 [30.3, 86.4] | 36.0 [17.4, 44.4] |

- (2) getById at 50 000 / at 500, present: 1.24 (<= 1.5 or overlap): met
- (2) the same for the absent id: 1.28: met
- (2) find / getById at 50 000, present: 64204 times (>= 100): met

With 1 000 readers (us per step; readers woken per step; heap retained by the 1 000 readers):

| N | variant | push | remove | write | woken push | woken remove | woken write (readers on the element) | heap of the readers (KB) |
|---|---|---|---|---|---|---|---|---|
| 500 | find | 24194.9 [23417.6, 25249.1] | 24742.9 [23966.0, 25851.9] | 113.8 [102.7, 126.1] | 1000.00 | 1000.00 | 3.00 (3) | 12312 |
| 500 | getById | 11.1 [10.5, 13.3] | 2.4 [2.1, 2.6] | 3.4 [3.0, 4.0] | 0.00 | 0.00 | 3.00 (3) | 1033 |
| 50000 | find | 9259494.5 [8944707.3, 9612976.4] | 9279431.9 [8998953.2, 9518626.8] | 1720.5 [1583.9, 1776.5] | 1000.00 | 1000.00 | 1.00 (1) | 1150273 |
| 50000 | getById | 12.3 [11.8, 13.3] | 2.1 [1.9, 2.8] | 2.4 [1.8, 2.9] | 0.00 | 0.00 | 1.00 (1) | 1446 |

- (1) counts at N = 500: met
- (4) heap of the 1 000 readers, getById 1033 KB against find 12312 KB: met
- (1) counts at N = 50000: met
- (4) heap of the 1 000 readers, getById 1446 KB against find 1150273 KB: met

- (3) N = 500, push with 1 000 getById readers / with none: 0.971 (<= 1.10 or overlap): met
- (3) N = 500, removal with 1 000 getById readers / with none: 1.116 (<= 1.10 or overlap): met
- (3) N = 50000, push with 1 000 getById readers / with none: 1.045 (<= 1.10 or overlap): met
- (3) N = 50000, removal with 1 000 getById readers / with none: 1.136 (<= 1.10 or overlap): met

## `bench.js`: `list replaceAt` against `list splice` (choice 64), and the cases most exposed to H22 (no loss: after / before)

| n | case | after (us) | before (us) | ratio | verdict |
|---|---|---|---|---|---|
| 2000 | branch replace all changed [0 readers] | 107.475 [106.277, 109.359] | 104.746 [102.989, 107.204] | 1.026 | ok |
| 2000 | branch replace identical [0 readers] | 107.168 [105.928, 108.535] | 104.402 [102.464, 106.240] | 1.026 | ok |
| 2000 | branch replace one field changed [0 readers] | 107.029 [105.580, 109.308] | 104.620 [102.116, 106.064] | 1.023 | ok |
| 2000 | insert at head [0 readers] | 8.817 [8.557, 9.023] | 8.827 [8.592, 9.047] | 0.999 | ok |
| 2000 | list replaceAt [0 readers] | 18.067 [17.894, 20.234] | 15.879 [15.361, 16.654] | 1.138 | LOSS |
| 2000 | list splice [0 readers] | 17.942 [17.685, 19.614] | 15.844 [15.158, 17.292] | 1.132 | LOSS |
| 2000 | push / pop [0 readers] | 8.261 [8.078, 8.564] | 8.336 [8.043, 10.662] | 0.991 | ok |
| 2000 | reference nullify (add target / delete target) [0 readers] | 6.561 [6.365, 6.877] | 6.393 [6.084, 6.656] | 1.026 | ok |
| 50000 | branch replace all changed [0 readers] | 115.033 [112.433, 118.245] | 112.337 [111.230, 117.462] | 1.024 | ok |
| 50000 | branch replace identical [0 readers] | 115.782 [114.719, 124.547] | 112.020 [110.274, 114.892] | 1.034 | ok |
| 50000 | branch replace one field changed [0 readers] | 115.670 [114.434, 117.491] | 111.870 [109.850, 119.821] | 1.034 | ok |
| 50000 | insert at head [0 readers] | 9.215 [8.910, 10.416] | 9.195 [8.898, 10.819] | 1.002 | ok |
| 50000 | list replaceAt [0 readers] | 19.407 [18.893, 19.926] | 16.809 [16.506, 17.062] | 1.155 | LOSS |
| 50000 | list splice [0 readers] | 19.205 [18.841, 19.811] | 16.731 [16.469, 17.199] | 1.148 | LOSS |
| 50000 | push / pop [0 readers] | 8.903 [8.696, 9.328] | 8.758 [8.579, 9.247] | 1.017 | ok |
| 50000 | reference nullify (add target / delete target) [0 readers] | 6.809 [6.413, 7.174] | 6.652 [6.531, 6.952] | 1.024 | ok |

- n = 2000, build-513bbca: `list replaceAt` 18.067 us [17.894, 20.234] against `list splice` 17.942 us [17.685, 19.614], ratio 1.007: met
- n = 2000, build-e9598d3: `list replaceAt` 15.879 us [15.361, 16.654] against `list splice` 15.844 us [15.158, 17.292], ratio 1.002: ok
- n = 50000, build-513bbca: `list replaceAt` 19.407 us [18.893, 19.926] against `list splice` 19.205 us [18.841, 19.811], ratio 1.011: met
- n = 50000, build-e9598d3: `list replaceAt` 16.809 us [16.506, 17.062] against `list splice` 16.731 us [16.469, 17.199], ratio 1.005: ok

## Criteria not met or losses

- A.2 through/before small same: ratio 1.193
- A.2 holders/before holders small same: ratio 3.157
- A.2 through vs mobx-replace small same: ratio 2.267
- A.2 holders vs mobx-replace small same: ratio 2.183
- A.2 through/before small one: ratio 1.197
- A.2 holders/through small one: ratio 1.114
- A.2 through vs mobx-replace small one: ratio 2.290
- A.2 holders vs mobx-replace small one: ratio 2.551
- A.2 through/before small all: ratio 1.188
- A.2 holders/through small all: ratio 1.160
- A.2 through vs mobx-replace small all: ratio 2.216
- A.2 holders vs mobx-replace small all: ratio 2.571
- A.2 through/before large same: ratio 1.118
- A.2 holders/through large same: ratio 0.890
- A.2 holders/before holders large same: ratio 5.803
- A.2 through vs mobx-replace large same: ratio 1.823
- A.2 holders vs mobx-replace large same: ratio 1.621
- A.2 through/before large one: ratio 1.121
- A.2 holders/through large one: ratio 0.892
- A.2 through vs mobx-replace large one: ratio 1.824
- A.2 holders vs mobx-replace large one: ratio 1.626
- A.2 through/before large all: ratio 1.105
- A.2 through vs mobx-replace large all: ratio 1.822
- A.2 holders vs mobx-replace large all: ratio 1.758
- B.3 heap through-1: 1.03 MB
- B.3 heap holders-1: 1.20 MB
- B.3 heap holders-10: 0.81 MB
- B.3 3000 holders: ratio 1.559
- C.4 d ratio create same C=100: d(10000)=1145.7 d(1000)=556.5 ratio 2.06
- C.4 d ratio create same C=1000: d(10000)=6681.2 d(1000)=4011.9 ratio 1.67
- C.4 d ratio create one C=100: d(10000)=1218.0 d(1000)=561.7 ratio 2.17
- C.4 d ratio create one C=1000: d(10000)=6724.0 d(1000)=4007.1 ratio 1.68
- C.4 d ratio moved same C=100: d(10000)=1187.2 d(1000)=690.9 ratio 1.72
- C.4 d ratio moved same C=1000: d(10000)=6759.2 d(1000)=4152.1 ratio 1.63
- C.4 d ratio moved one C=100: d(10000)=1191.3 d(1000)=726.3 ratio 1.64
- C.4 d ratio moved one C=1000: d(10000)=6773.2 d(1000)=4187.7 ratio 1.62
- C.4 t(10000,10) one: ratio 1.043
- D loss push 1000: 1.217
- D loss push 10000: 1.157
- D loss assign 1000: 1.219
- D loss assign 10000: 1.146
- bench n=2000 list replaceAt [0 readers]: 1.138
- bench n=2000 list splice [0 readers]: 1.132
- bench n=50000 list replaceAt [0 readers]: 1.155
- bench n=50000 list splice [0 readers]: 1.148
