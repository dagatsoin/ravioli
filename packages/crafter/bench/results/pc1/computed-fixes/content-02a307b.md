5 passes, node v22.23.5

## A. Cost of the comparison: one step = write, run of the computed, reader if woken

### plain

| n | case | ref | content | mobx | mobxStruct | content - ref | content / ref | wakes ref | wakes content |
|---|---|---|---|---|---|---|---|---|---|
| 2000 | equal | 23.3 us (22.6 us-23.6 us) | 761.1 us (743.7 us-806.7 us) | 23.9 us (23.3 us-24.5 us) | 634.6 us (617.3 us-709.3 us) | 737.8 us (720.1 us to 784.1 us) | 32.715x (31.467x to 35.687x) | 1.00 | 0.00 |
| 2000 | first | 23.1 us (22.5 us-23.5 us) | 23.7 us (23.5 us-24.5 us) | 23.6 us (23.2 us-24.2 us) | 634.0 us (620.3 us-662.2 us) | 948 ns (474 ns to 1.2 us) | 1.041x (1.021x to 1.055x) | 1.00 | 1.00 |
| 2000 | last | 23.0 us (22.4 us-23.2 us) | 781.7 us (742.6 us-794.2 us) | 24.0 us (23.3 us-24.2 us) | 24.2 us (23.6 us-24.9 us) | 759.4 us (719.4 us to 771.2 us) | 34.015x (31.992x to 34.975x) | 1.00 | 1.00 |
| 2000 | length | 23.0 us (22.6 us-23.9 us) | 23.2 us (22.8 us-24.0 us) | 23.9 us (23.4 us-24.2 us) | 23.8 us (23.8 us-24.6 us) | 113 ns (-121 ns to 632 ns) | 1.005x (0.995x to 1.028x) | 1.00 | 1.00 |
| 50000 | equal | 1.55 ms (1.42 ms-1.59 ms) | 24.09 ms (23.22 ms-24.23 ms) | 1.45 ms (1.43 ms-1.53 ms) | 16.91 ms (16.62 ms-17.66 ms) | 22.53 ms (21.75 ms to 22.68 ms) | 15.660x (15.238x to 16.430x) | 1.00 | 0.00 |
| 50000 | first | 1.44 ms (1.42 ms-1.59 ms) | 1.46 ms (1.40 ms-1.58 ms) | 1.49 ms (1.33 ms-1.51 ms) | 19.41 ms (19.02 ms-19.77 ms) | -29369 ns (-83293 ns to 51.5 us) | 0.979x (0.946x to 1.036x) | 1.00 | 1.00 |
| 50000 | last | 1.44 ms (1.40 ms-1.59 ms) | 23.93 ms (23.29 ms-24.94 ms) | 1.44 ms (1.34 ms-1.46 ms) | 1.35 ms (1.33 ms-1.51 ms) | 22.54 ms (21.70 ms to 23.35 ms) | 16.388x (14.662x to 17.140x) | 1.00 | 1.00 |
| 50000 | length | 1.41 ms (1.38 ms-1.43 ms) | 1.44 ms (1.40 ms-1.48 ms) | 1.47 ms (1.35 ms-1.48 ms) | 1.37 ms (1.32 ms-1.53 ms) | 29.2 us (13.7 us to 75.5 us) | 1.020x (1.010x to 1.054x) | 1.00 | 1.00 |

### nodes

| n | case | ref | content | content - ref | content / ref | wakes ref | wakes content |
|---|---|---|---|---|---|---|---|
| 2000 | equal | 3.8 us (3.8 us-3.9 us) | 13.8 us (13.8 us-14.1 us) | 10.0 us (9.9 us to 10.3 us) | 3.649x (3.532x to 3.703x) | 1.00 | 0.00 |
| 2000 | first | 3.8 us (3.7 us-3.8 us) | 3.9 us (3.8 us-4.0 us) | 119 ns (2 ns to 257 ns) | 1.032x (1.001x to 1.069x) | 1.00 | 1.00 |
| 2000 | last | 3.8 us (3.7 us-3.9 us) | 14.2 us (14.2 us-15.3 us) | 10.5 us (10.3 us to 11.5 us) | 3.838x (3.626x to 4.033x) | 1.00 | 1.00 |
| 2000 | length | 3.9 us (3.8 us-3.9 us) | 3.8 us (3.7 us-3.8 us) | -80 ns (-193 ns to 53 ns) | 0.979x (0.951x to 1.014x) | 1.00 | 1.00 |
| 50000 | equal | 269.0 us (264.2 us-271.5 us) | 530.9 us (522.2 us-542.8 us) | 261.8 us (251.6 us to 276.1 us) | 1.973x (1.930x to 2.045x) | 1.00 | 0.00 |
| 50000 | first | 266.0 us (263.0 us-276.4 us) | 267.4 us (263.9 us-278.0 us) | 1.6 us (924 ns to 2.1 us) | 1.006x (1.004x to 1.008x) | 1.00 | 1.00 |
| 50000 | last | 269.6 us (263.9 us-274.9 us) | 538.7 us (535.7 us-571.9 us) | 273.0 us (263.7 us to 303.4 us) | 2.013x (1.959x to 2.130x) | 1.00 | 1.00 |
| 50000 | length | 271.2 us (262.0 us-274.8 us) | 268.9 us (261.4 us-271.3 us) | -2822 ns (-9817 ns to 9.3 us) | 0.990x (0.964x to 1.035x) | 1.00 | 1.00 |

## B. visibleEnemies scene, light readers: ns per step (an autorun over `visible`, a dependent computed, an autorun over it)

| n | step | ref | content | mobx | mobxStruct | content - ref | content / ref | content / mobxStruct |
|---|---|---|---|---|---|---|---|---|
| 2000 | invisible | 164.7 us (137.9 us-169.8 us) | 150.9 us (148.5 us-166.8 us) | 306.6 us (300.6 us-335.9 us) | 296.1 us (280.2 us-339.6 us) | -11237 ns (-18859 ns to 22.6 us) | 0.930x (0.889x to 1.164x) | 0.512x (0.444x to 0.595x) |
| 2000 | toggle | 137.7 us (128.3 us-145.2 us) | 149.5 us (147.8 us-156.7 us) | 303.1 us (284.2 us-349.4 us) | 283.4 us (273.6 us-325.2 us) | 13.9 us (4.3 us to 23.8 us) | 1.097x (1.030x to 1.186x) | 0.537x (0.482x to 0.540x) |
| 2000 | swap | 135.6 us (133.3 us-140.7 us) | 155.1 us (148.9 us-159.2 us) | 312.0 us (292.2 us-323.5 us) | 313.2 us (298.5 us-323.6 us) | 19.5 us (8.1 us to 25.9 us) | 1.144x (1.058x to 1.194x) | 0.499x (0.460x to 0.520x) |
| 50000 | invisible | 9.08 ms (7.99 ms-9.23 ms) | 8.62 ms (8.45 ms-11.18 ms) | 17.81 ms (14.05 ms-19.11 ms) | 18.15 ms (13.64 ms-18.69 ms) | -453397 ns (-726867 ns to 3.18 ms) | 0.950x (0.921x to 1.398x) | 0.582x (0.461x to 0.623x) |
| 50000 | toggle | 8.89 ms (8.22 ms-9.40 ms) | 8.83 ms (8.27 ms-8.91 ms) | 18.15 ms (14.84 ms-18.89 ms) | 18.06 ms (13.66 ms-18.80 ms) | -100640 ns (-492700 ns to 49.5 us) | 0.989x (0.948x to 1.006x) | 0.489x (0.440x to 0.627x) |
| 50000 | swap | 8.66 ms (8.46 ms-8.97 ms) | 8.85 ms (8.41 ms-8.96 ms) | 16.85 ms (15.60 ms-19.05 ms) | 16.66 ms (14.53 ms-18.90 ms) | 22.0 us (-129323 ns to 384.4 us) | 1.003x (0.985x to 1.045x) | 0.514x (0.471x to 0.607x) |

Runs per step (median over the passes), as computed `visible` / dependent / autorun over visible / autorun over dependent:

| n | step | ref | content | mobx | mobxStruct |
|---|---|---|---|---|---|
| 2000 | invisible | 1.00 / 1.00 / 1.00 / 0.00 | 1.00 / 0.00 / 0.00 / 0.00 | 1.00 / 1.00 / 1.00 / 0.00 | 1.00 / 0.00 / 0.00 / 0.00 |
| 2000 | toggle | 1.00 / 1.00 / 1.00 / 0.98 | 1.00 / 1.00 / 1.00 / 0.98 | 1.00 / 1.00 / 1.00 / 0.98 | 1.00 / 1.00 / 1.00 / 0.98 |
| 2000 | swap | 1.00 / 1.00 / 1.00 / 0.00 | 1.00 / 1.00 / 1.00 / 0.00 | 1.00 / 1.00 / 1.00 / 0.00 | 1.00 / 1.00 / 1.00 / 0.00 |
| 50000 | invisible | 1.02 / 1.02 / 1.02 / 0.02 | 1.02 / 0.02 / 0.02 / 0.02 | 1.04 / 1.04 / 1.04 / 0.04 | 1.04 / 0.04 / 0.04 / 0.04 |
| 50000 | toggle | 1.02 / 1.02 / 1.02 / 1.00 | 1.02 / 1.02 / 1.02 / 1.00 | 1.04 / 1.04 / 1.04 / 1.00 | 1.04 / 1.04 / 1.04 / 1.00 |
| 50000 | swap | 1.02 / 1.02 / 1.02 / 0.02 | 1.02 / 1.02 / 1.02 / 0.02 | 1.04 / 1.04 / 1.04 / 0.04 | 1.04 / 1.04 / 1.04 / 0.04 |

