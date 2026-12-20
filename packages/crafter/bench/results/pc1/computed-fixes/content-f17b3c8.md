5 passes, node v22.23.5

## A. Cost of the comparison: one step = write, run of the computed, reader if woken

### plain

| n | case | ref | content | mobx | mobxStruct | content - ref | content / ref | wakes ref | wakes content |
|---|---|---|---|---|---|---|---|---|---|
| 2000 | equal | 22.8 us (22.7 us-24.2 us) | 355.3 us (347.8 us-424.8 us) | 23.7 us (23.5 us-24.5 us) | 645.2 us (625.0 us-703.0 us) | 331.1 us (325.0 us to 402.1 us) | 15.299x (14.680x to 18.747x) | 1.00 | 0.00 |
| 2000 | first | 23.1 us (22.1 us-23.5 us) | 23.7 us (22.9 us-24.0 us) | 24.0 us (23.4 us-24.5 us) | 641.2 us (622.7 us-670.6 us) | 686 ns (225 ns to 874 ns) | 1.030x (1.010x to 1.038x) | 1.00 | 1.00 |
| 2000 | last | 23.0 us (22.8 us-24.0 us) | 348.1 us (340.9 us-353.4 us) | 24.2 us (23.5 us-25.2 us) | 24.7 us (24.0 us-25.2 us) | 325.1 us (317.1 us to 329.4 us) | 15.107x (14.326x to 15.331x) | 1.00 | 1.00 |
| 2000 | length | 23.7 us (23.0 us-24.2 us) | 23.3 us (22.6 us-24.0 us) | 23.6 us (23.0 us-25.0 us) | 24.3 us (23.0 us-24.9 us) | -326 ns (-449 ns to 367 ns) | 0.987x (0.981x to 1.016x) | 1.00 | 1.00 |
| 50000 | equal | 1.44 ms (1.39 ms-1.60 ms) | 10.34 ms (10.02 ms-10.46 ms) | 1.48 ms (1.42 ms-1.53 ms) | 17.19 ms (16.38 ms-17.76 ms) | 8.86 ms (8.59 ms to 8.99 ms) | 6.981x (6.465x to 7.379x) | 1.00 | 0.00 |
| 50000 | first | 1.59 ms (1.42 ms-1.61 ms) | 1.43 ms (1.42 ms-1.56 ms) | 1.35 ms (1.32 ms-1.45 ms) | 19.58 ms (19.03 ms-19.99 ms) | -129161 ns (-183001 ns to 29.9 us) | 0.917x (0.886x to 1.021x) | 1.00 | 1.00 |
| 50000 | last | 1.44 ms (1.42 ms-1.48 ms) | 10.94 ms (10.81 ms-11.03 ms) | 1.51 ms (1.50 ms-1.54 ms) | 1.50 ms (1.37 ms-1.51 ms) | 9.48 ms (9.36 ms to 9.59 ms) | 7.616x (7.420x to 7.663x) | 1.00 | 1.00 |
| 50000 | length | 1.42 ms (1.39 ms-2.02 ms) | 1.45 ms (1.41 ms-1.45 ms) | 1.37 ms (1.33 ms-1.50 ms) | 1.38 ms (1.35 ms-1.52 ms) | 1.1 us (-573041 ns to 27.0 us) | 1.001x (0.717x to 1.019x) | 1.00 | 1.00 |

### nodes

| n | case | ref | content | content - ref | content / ref | wakes ref | wakes content |
|---|---|---|---|---|---|---|---|
| 2000 | equal | 3.9 us (3.7 us-4.2 us) | 18.8 us (18.7 us-19.1 us) | 14.9 us (14.8 us to 15.1 us) | 4.846x (4.560x to 5.017x) | 1.00 | 0.00 |
| 2000 | first | 3.8 us (3.7 us-3.8 us) | 3.9 us (3.8 us-4.3 us) | 112 ns (9 ns to 499 ns) | 1.029x (1.002x to 1.131x) | 1.00 | 1.00 |
| 2000 | last | 3.8 us (3.8 us-3.9 us) | 19.0 us (18.8 us-19.1 us) | 15.2 us (15.1 us to 15.3 us) | 4.969x (4.929x to 5.012x) | 1.00 | 1.00 |
| 2000 | length | 3.9 us (3.8 us-3.9 us) | 3.8 us (3.7 us-3.9 us) | -98 ns (-162 ns to 34 ns) | 0.975x (0.958x to 1.009x) | 1.00 | 1.00 |
| 50000 | equal | 267.8 us (261.8 us-279.2 us) | 636.1 us (629.0 us-646.0 us) | 371.7 us (356.9 us to 375.9 us) | 2.392x (2.278x to 2.420x) | 1.00 | 0.00 |
| 50000 | first | 268.4 us (263.7 us-293.2 us) | 267.7 us (261.9 us-273.0 us) | -6202 ns (-20264 ns to 6.4 us) | 0.977x (0.931x to 1.024x) | 1.00 | 1.00 |
| 50000 | last | 266.0 us (261.8 us-271.5 us) | 635.1 us (631.6 us-656.5 us) | 371.9 us (361.5 us to 390.5 us) | 2.413x (2.331x to 2.468x) | 1.00 | 1.00 |
| 50000 | length | 280.1 us (271.3 us-287.2 us) | 268.5 us (265.1 us-275.7 us) | -10260 ns (-21103 ns to -2897 ns) | 0.963x (0.926x to 0.989x) | 1.00 | 1.00 |

## B. visibleEnemies scene, light readers: ns per step (an autorun over `visible`, a dependent computed, an autorun over it)

| n | step | ref | content | mobx | mobxStruct | content - ref | content / ref | content / mobxStruct |
|---|---|---|---|---|---|---|---|---|
| 2000 | invisible | 161.3 us (137.1 us-172.8 us) | 154.3 us (145.5 us-155.1 us) | 306.2 us (294.8 us-309.1 us) | 289.4 us (287.5 us-308.1 us) | -6178 ns (-27283 ns to 15.9 us) | 0.962x (0.842x to 1.116x) | 0.515x (0.501x to 0.537x) |
| 2000 | toggle | 138.1 us (130.6 us-144.0 us) | 146.5 us (146.0 us-152.1 us) | 301.2 us (281.7 us-307.7 us) | 289.0 us (275.3 us-304.0 us) | 8.6 us (2.0 us to 21.5 us) | 1.062x (1.014x to 1.164x) | 0.508x (0.480x to 0.552x) |
| 2000 | swap | 140.0 us (138.0 us-147.5 us) | 159.5 us (152.5 us-164.0 us) | 306.6 us (298.7 us-332.1 us) | 306.2 us (292.6 us-321.9 us) | 21.3 us (8.6 us to 24.0 us) | 1.154x (1.058x to 1.171x) | 0.510x (0.494x to 0.546x) |
| 50000 | invisible | 8.44 ms (7.95 ms-8.92 ms) | 8.52 ms (8.15 ms-8.92 ms) | 16.99 ms (15.70 ms-18.79 ms) | 16.31 ms (13.58 ms-17.96 ms) | 74.0 us (-588590 ns to 556.6 us) | 1.009x (0.933x to 1.067x) | 0.523x (0.454x to 0.617x) |
| 50000 | toggle | 8.47 ms (8.18 ms-8.99 ms) | 8.35 ms (8.04 ms-8.53 ms) | 18.45 ms (15.35 ms-19.59 ms) | 18.32 ms (15.69 ms-18.91 ms) | -64983 ns (-951540 ns to 290.6 us) | 0.992x (0.894x to 1.036x) | 0.451x (0.439x to 0.534x) |
| 50000 | swap | 8.40 ms (8.27 ms-8.57 ms) | 8.46 ms (8.21 ms-8.51 ms) | 18.88 ms (14.34 ms-19.14 ms) | 19.14 ms (14.73 ms-19.33 ms) | 59.6 us (-362567 ns to 173.3 us) | 1.007x (0.958x to 1.021x) | 0.441x (0.429x to 0.565x) |

Runs per step (median over the passes), as computed `visible` / dependent / autorun over visible / autorun over dependent:

| n | step | ref | content | mobx | mobxStruct |
|---|---|---|---|---|---|
| 2000 | invisible | 1.00 / 1.00 / 1.00 / 0.00 | 1.00 / 0.00 / 0.00 / 0.00 | 1.00 / 1.00 / 1.00 / 0.00 | 1.00 / 0.00 / 0.00 / 0.00 |
| 2000 | toggle | 1.00 / 1.00 / 1.00 / 0.98 | 1.00 / 1.00 / 1.00 / 0.98 | 1.00 / 1.00 / 1.00 / 0.98 | 1.00 / 1.00 / 1.00 / 0.98 |
| 2000 | swap | 1.00 / 1.00 / 1.00 / 0.00 | 1.00 / 1.00 / 1.00 / 0.00 | 1.00 / 1.00 / 1.00 / 0.00 | 1.00 / 1.00 / 1.00 / 0.00 |
| 50000 | invisible | 1.02 / 1.02 / 1.02 / 0.02 | 1.02 / 0.02 / 0.02 / 0.02 | 1.04 / 1.04 / 1.04 / 0.04 | 1.04 / 0.04 / 0.04 / 0.04 |
| 50000 | toggle | 1.02 / 1.02 / 1.02 / 1.00 | 1.02 / 1.02 / 1.02 / 1.00 | 1.04 / 1.04 / 1.04 / 1.00 | 1.04 / 1.04 / 1.04 / 1.00 |
| 50000 | swap | 1.02 / 1.02 / 1.02 / 0.02 | 1.02 / 1.02 / 1.02 / 0.02 | 1.04 / 1.04 / 1.04 / 0.04 | 1.04 / 1.04 / 1.04 / 0.04 |

