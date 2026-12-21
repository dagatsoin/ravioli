# Judge: /tmp/pc1-judge/cf-f17b3c8-02a307b

Passes with both builds: 10. Rule: LOSS = median ratio above 1.05 and the ranges of the passes do not overlap; gain = ratio 0.90 or less without overlap.


### reorder bench, set rord-full-list (us; bytes and patch counts are plain numbers)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list full r=64 m=64 step no subscriber | 10 | 7.52 us | 7.94 us | 1.057x | 7.08 us .. 8.66 us | 7.64 us .. 9.44 us | slow? (ranges overlap) |
| list full r=64 m=64 step default | 10 | 5.82 us | 5.88 us | 1.009x | 5.44 us .. 6.50 us | 5.47 us .. 6.09 us | ok |
| list full r=64 m=64 apply default | 10 | 21.21 us | 22.17 us | 1.046x | 19.95 us .. 24.91 us | 19.90 us .. 23.51 us | ok |
| list full r=64 m=64 bytes default | 10 | 628 | 628 | 1.000x | 628 .. 628 | 628 .. 628 | ok |
| list full r=1024 m=1024 step no subscriber | 10 | 42.58 us | 39.16 us | 0.920x | 35.66 us .. 47.08 us | 36.88 us .. 44.57 us | ok |
| list full r=1024 m=1024 step default | 10 | 66.79 us | 65.61 us | 0.982x | 60.02 us .. 71.79 us | 61.40 us .. 69.43 us | ok |
| list full r=1024 m=1024 apply default | 10 | 234.12 us | 226.07 us | 0.966x | 214.64 us .. 242.56 us | 215.64 us .. 237.05 us | ok |
| list full r=1024 m=1024 bytes default | 10 | 10752 | 10752 | 1.000x | 10752 .. 10752 | 10752 .. 10752 | ok |
| list full r=6250 m=6250 step no subscriber | 10 | 151.52 us | 146.69 us | 0.968x | 147.13 us .. 171.58 us | 145.71 us .. 171.07 us | ok |
| list full r=6250 m=6250 step default | 10 | 400.47 us | 401.04 us | 1.001x | 390.38 us .. 458.68 us | 393.77 us .. 442.89 us | ok |
| list full r=6250 m=6250 apply default | 10 | 1.591 ms | 1.588 ms | 0.998x | 1.460 ms .. 1.734 ms | 1.470 ms .. 1.827 ms | ok |
| list full r=6250 m=6250 bytes default | 10 | 69488 | 69488 | 1.000x | 69488 .. 69488 | 69488 .. 69488 | ok |

### reorder bench, set rord-full-map (us; bytes and patch counts are plain numbers)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| map full r=64 m=64 step no subscriber | 10 | 70.99 us | 71.37 us | 1.005x | 68.49 us .. 73.03 us | 69.50 us .. 78.05 us | ok |
| map full r=64 m=64 step default | 10 | 60.56 us | 59.42 us | 0.981x | 58.47 us .. 66.49 us | 57.58 us .. 62.47 us | ok |
| map full r=64 m=64 apply default | 10 | 19.90 us | 24.24 us | 1.218x | 18.76 us .. 27.59 us | 19.27 us .. 29.11 us | slow? (ranges overlap) |
| map full r=64 m=64 bytes default | 10 | 417 | 417 | 1.000x | 417 .. 417 | 417 .. 417 | ok |
| map full r=1024 m=1024 step no subscriber | 10 | 780.60 us | 783.63 us | 1.004x | 767.98 us .. 797.29 us | 777.10 us .. 807.68 us | ok |
| map full r=1024 m=1024 step default | 10 | 800.20 us | 820.11 us | 1.025x | 780.20 us .. 822.14 us | 787.83 us .. 874.19 us | ok |
| map full r=1024 m=1024 apply default | 10 | 224.96 us | 227.46 us | 1.011x | 218.64 us .. 238.86 us | 216.65 us .. 251.79 us | ok |
| map full r=1024 m=1024 bytes default | 10 | 7125 | 7125 | 1.000x | 7125 .. 7125 | 7125 .. 7125 | ok |

### reorder bench, set rord-full-set (us; bytes and patch counts are plain numbers)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| set full r=64 m=64 step no subscriber | 10 | 41.29 us | 40.87 us | 0.990x | 39.03 us .. 43.07 us | 39.53 us .. 43.66 us | ok |
| set full r=64 m=64 step default | 10 | 44.95 us | 45.57 us | 1.014x | 43.06 us .. 51.83 us | 42.54 us .. 51.10 us | ok |
| set full r=64 m=64 apply default | 10 | 27.66 us | 25.23 us | 0.912x | 19.26 us .. 32.86 us | 22.34 us .. 29.89 us | ok |
| set full r=64 m=64 bytes default | 10 | 354 | 354 | 1.000x | 354 .. 354 | 354 .. 354 | ok |
| set full r=1024 m=1024 step no subscriber | 10 | 537.80 us | 537.52 us | 0.999x | 526.18 us .. 549.40 us | 523.73 us .. 553.85 us | ok |
| set full r=1024 m=1024 step default | 10 | 636.55 us | 635.66 us | 0.999x | 607.68 us .. 649.90 us | 612.63 us .. 654.88 us | ok |
| set full r=1024 m=1024 apply default | 10 | 233.05 us | 229.35 us | 0.984x | 222.23 us .. 237.42 us | 223.02 us .. 244.27 us | ok |
| set full r=1024 m=1024 bytes default | 10 | 6102 | 6102 | 1.000x | 6102 .. 6102 | 6102 .. 6102 | ok |

### reorder bench, set rord-list (us; bytes and patch counts are plain numbers)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list partial r=64 m=1 step no subscriber | 10 | 7.25 us | 7.04 us | 0.970x | 6.94 us .. 7.56 us | 6.68 us .. 7.42 us | ok |
| list partial r=64 m=1 step default | 10 | 11.63 us | 11.35 us | 0.975x | 11.04 us .. 13.01 us | 11.16 us .. 12.34 us | ok |
| list partial r=64 m=1 apply default | 10 | 19.07 us | 18.71 us | 0.981x | 18.03 us .. 22.99 us | 18.21 us .. 20.57 us | ok |
| list partial r=64 m=1 bytes default | 10 | 126 | 126 | 1.000x | 126 .. 126 | 126 .. 126 | ok |
| list partial r=64 m=3 step no subscriber | 10 | 6.08 us | 6.17 us | 1.015x | 5.46 us .. 6.63 us | 5.71 us .. 6.99 us | ok |
| list partial r=64 m=3 step default | 10 | 13.86 us | 13.61 us | 0.981x | 13.02 us .. 24.00 us | 12.85 us .. 16.55 us | ok |
| list partial r=64 m=3 apply default | 10 | 27.68 us | 28.64 us | 1.035x | 27.14 us .. 31.76 us | 24.83 us .. 31.10 us | ok |
| list partial r=64 m=3 bytes default | 10 | 249 | 249 | 1.000x | 249 .. 249 | 249 .. 249 | ok |
| list partial r=64 m=8 step no subscriber | 10 | 7.41 us | 7.18 us | 0.969x | 6.95 us .. 7.98 us | 6.93 us .. 7.92 us | ok |
| list partial r=64 m=8 step default | 10 | 8.16 us | 7.61 us | 0.933x | 7.49 us .. 10.22 us | 7.38 us .. 9.68 us | ok |
| list partial r=64 m=8 apply default | 10 | 21.87 us | 21.86 us | 0.999x | 20.69 us .. 28.14 us | 20.80 us .. 29.58 us | ok |
| list partial r=64 m=8 bytes default | 10 | 628 | 628 | 1.000x | 628 .. 628 | 628 .. 628 | ok |
| list partial r=64 m=32 step no subscriber | 10 | 17.49 us | 17.56 us | 1.004x | 16.31 us .. 17.94 us | 16.26 us .. 24.25 us | ok |
| list partial r=64 m=32 step default | 10 | 20.04 us | 20.12 us | 1.004x | 19.37 us .. 21.42 us | 19.05 us .. 21.35 us | ok |
| list partial r=64 m=32 apply default | 10 | 20.68 us | 21.67 us | 1.048x | 20.29 us .. 26.82 us | 19.65 us .. 26.65 us | ok |
| list partial r=64 m=32 bytes default | 10 | 628 | 628 | 1.000x | 628 .. 628 | 628 .. 628 | ok |
| list partial r=64 m=64 step no subscriber | 10 | 29.31 us | 28.84 us | 0.984x | 28.56 us .. 29.94 us | 26.47 us .. 30.65 us | ok |
| list partial r=64 m=64 step default | 10 | 31.85 us | 31.36 us | 0.985x | 31.50 us .. 32.14 us | 30.91 us .. 35.20 us | ok |
| list partial r=64 m=64 apply default | 10 | 20.63 us | 20.32 us | 0.985x | 19.84 us .. 25.87 us | 19.55 us .. 27.07 us | ok |
| list partial r=64 m=64 bytes default | 10 | 628 | 628 | 1.000x | 628 .. 628 | 628 .. 628 | ok |
| list partial r=1024 m=1 step no subscriber | 10 | 6.04 us | 5.86 us | 0.971x | 5.73 us .. 8.26 us | 5.58 us .. 6.06 us | ok |
| list partial r=1024 m=1 step default | 10 | 13.09 us | 13.05 us | 0.997x | 12.71 us .. 13.97 us | 12.75 us .. 14.03 us | ok |
| list partial r=1024 m=1 apply default | 10 | 18.76 us | 19.97 us | 1.064x | 17.67 us .. 24.50 us | 17.06 us .. 25.06 us | slow? (ranges overlap) |
| list partial r=1024 m=1 bytes default | 10 | 128 | 128 | 1.000x | 128 .. 128 | 128 .. 128 | ok |
| list partial r=1024 m=3 step no subscriber | 10 | 8.91 us | 9.05 us | 1.016x | 7.44 us .. 9.34 us | 7.40 us .. 10.13 us | ok |
| list partial r=1024 m=3 step default | 10 | 16.65 us | 18.38 us | 1.104x | 15.49 us .. 20.19 us | 15.76 us .. 20.14 us | slow? (ranges overlap) |
| list partial r=1024 m=3 apply default | 10 | 25.07 us | 24.65 us | 0.983x | 24.31 us .. 27.53 us | 24.26 us .. 27.21 us | ok |
| list partial r=1024 m=3 bytes default | 10 | 255 | 255 | 1.000x | 255 .. 255 | 255 .. 255 | ok |
| list partial r=1024 m=8 step no subscriber | 10 | 17.59 us | 17.04 us | 0.969x | 16.84 us .. 23.17 us | 16.37 us .. 19.72 us | ok |
| list partial r=1024 m=8 step default | 10 | 56.51 us | 55.30 us | 0.979x | 52.51 us .. 71.95 us | 50.61 us .. 58.01 us | ok |
| list partial r=1024 m=8 apply default | 10 | 81.60 us | 80.50 us | 0.987x | 79.22 us .. 89.58 us | 78.86 us .. 85.78 us | ok |
| list partial r=1024 m=8 bytes default | 10 | 1044 | 1044 | 1.000x | 1044 .. 1044 | 1044 .. 1044 | ok |
| list partial r=1024 m=32 step no subscriber | 10 | 54.02 us | 54.03 us | 1.000x | 53.37 us .. 55.77 us | 53.16 us .. 54.99 us | ok |
| list partial r=1024 m=32 step default | 10 | 197.24 us | 198.57 us | 1.007x | 190.53 us .. 237.19 us | 193.10 us .. 207.13 us | ok |
| list partial r=1024 m=32 apply default | 10 | 299.81 us | 303.98 us | 1.014x | 286.86 us .. 335.76 us | 293.37 us .. 328.91 us | ok |
| list partial r=1024 m=32 bytes default | 10 | 4241 | 4241 | 1.000x | 4241 .. 4241 | 4241 .. 4241 | ok |
| list partial r=1024 m=128 step no subscriber | 10 | 204.26 us | 203.44 us | 0.996x | 201.98 us .. 205.94 us | 201.28 us .. 240.99 us | ok |
| list partial r=1024 m=128 step default | 10 | 230.54 us | 231.29 us | 1.003x | 226.99 us .. 253.19 us | 226.87 us .. 235.20 us | ok |
| list partial r=1024 m=128 apply default | 10 | 229.68 us | 230.90 us | 1.005x | 224.64 us .. 242.30 us | 223.14 us .. 239.27 us | ok |
| list partial r=1024 m=128 bytes default | 10 | 10752 | 10752 | 1.000x | 10752 .. 10752 | 10752 .. 10752 | ok |
| list partial r=1024 m=1024 step no subscriber | 10 | 1.537 ms | 1.530 ms | 0.995x | 1.517 ms .. 1.694 ms | 1.513 ms .. 1.547 ms | ok |
| list partial r=1024 m=1024 step default | 10 | 1.564 ms | 1.554 ms | 0.993x | 1.540 ms .. 1.580 ms | 1.546 ms .. 1.582 ms | ok |
| list partial r=1024 m=1024 apply default | 10 | 231.42 us | 234.70 us | 1.014x | 222.85 us .. 239.70 us | 228.25 us .. 247.42 us | ok |
| list partial r=1024 m=1024 bytes default | 10 | 10752 | 10752 | 1.000x | 10752 .. 10752 | 10752 .. 10752 | ok |
| list partial r=6250 m=1 step no subscriber | 10 | 16.07 us | 16.73 us | 1.041x | 15.62 us .. 17.75 us | 15.99 us .. 18.21 us | ok |
| list partial r=6250 m=1 step default | 10 | 23.13 us | 22.58 us | 0.976x | 22.37 us .. 55.10 us | 22.11 us .. 23.10 us | ok |
| list partial r=6250 m=1 apply default | 10 | 17.95 us | 17.84 us | 0.994x | 17.73 us .. 108.21 us | 17.35 us .. 18.18 us | ok |
| list partial r=6250 m=1 bytes default | 10 | 128 | 128 | 1.000x | 128 .. 128 | 128 .. 128 | ok |
| list partial r=6250 m=3 step no subscriber | 10 | 25.89 us | 26.10 us | 1.008x | 25.23 us .. 26.65 us | 25.51 us .. 27.38 us | ok |
| list partial r=6250 m=3 step default | 10 | 37.40 us | 37.19 us | 0.995x | 34.44 us .. 45.21 us | 32.80 us .. 39.51 us | ok |
| list partial r=6250 m=3 apply default | 10 | 30.89 us | 30.35 us | 0.983x | 29.48 us .. 33.92 us | 24.33 us .. 33.56 us | ok |
| list partial r=6250 m=3 bytes default | 10 | 255 | 255 | 1.000x | 255 .. 255 | 255 .. 255 | ok |
| list partial r=6250 m=8 step no subscriber | 10 | 78.79 us | 79.57 us | 1.010x | 75.92 us .. 85.21 us | 76.69 us .. 83.02 us | ok |
| list partial r=6250 m=8 step default | 10 | 111.40 us | 110.23 us | 0.990x | 108.24 us .. 113.69 us | 107.05 us .. 114.91 us | ok |
| list partial r=6250 m=8 apply default | 10 | 89.10 us | 82.69 us | 0.928x | 80.01 us .. 100.71 us | 76.18 us .. 98.21 us | ok |
| list partial r=6250 m=8 bytes default | 10 | 1056 | 1056 | 1.000x | 1056 .. 1056 | 1056 .. 1056 | ok |
| list partial r=6250 m=32 step no subscriber | 10 | 268.20 us | 269.52 us | 1.005x | 263.26 us .. 269.83 us | 261.91 us .. 273.45 us | ok |
| list partial r=6250 m=32 step default | 10 | 377.51 us | 377.68 us | 1.000x | 372.25 us .. 384.15 us | 374.25 us .. 415.22 us | ok |
| list partial r=6250 m=32 apply default | 10 | 278.21 us | 275.85 us | 0.991x | 252.64 us .. 288.94 us | 249.44 us .. 291.39 us | ok |
| list partial r=6250 m=32 bytes default | 10 | 4301 | 4301 | 1.000x | 4301 .. 4301 | 4301 .. 4301 | ok |
| list partial r=6250 m=128 step no subscriber | 10 | 989.59 us | 994.20 us | 1.005x | 984.01 us .. 1.014 ms | 986.14 us .. 1.021 ms | ok |
| list partial r=6250 m=128 step default | 10 | 1.280 ms | 1.296 ms | 1.013x | 1.274 ms .. 1.304 ms | 1.266 ms .. 1.392 ms | ok |
| list partial r=6250 m=128 apply default | 10 | 774.76 us | 779.11 us | 1.006x | 756.85 us .. 826.08 us | 752.72 us .. 831.41 us | ok |
| list partial r=6250 m=128 bytes default | 10 | 17347 | 17347 | 1.000x | 17347 .. 17347 | 17347 .. 17347 | ok |
| list partial r=6250 m=1024 step no subscriber | 10 | 7.800 ms | 7.850 ms | 1.006x | 7.745 ms .. 7.977 ms | 7.665 ms .. 7.984 ms | ok |
| list partial r=6250 m=1024 step default | 10 | 7.866 ms | 7.859 ms | 0.999x | 7.814 ms .. 7.946 ms | 7.769 ms .. 7.946 ms | ok |
| list partial r=6250 m=1024 apply default | 10 | 1.758 ms | 1.747 ms | 0.994x | 1.712 ms .. 1.800 ms | 1.706 ms .. 1.801 ms | ok |
| list partial r=6250 m=1024 bytes default | 10 | 69488 | 69488 | 1.000x | 69488 .. 69488 | 69488 .. 69488 | ok |
| list partial r=6250 m=6250 step no subscriber | 10 | 45.538 ms | 45.716 ms | 1.004x | 45.329 ms .. 46.052 ms | 45.327 ms .. 48.107 ms | ok |
| list partial r=6250 m=6250 step default | 10 | 45.897 ms | 45.929 ms | 1.001x | 45.701 ms .. 46.254 ms | 45.739 ms .. 46.314 ms | ok |
| list partial r=6250 m=6250 apply default | 10 | 1.645 ms | 1.640 ms | 0.997x | 1.615 ms .. 1.678 ms | 1.609 ms .. 1.714 ms | ok |
| list partial r=6250 m=6250 bytes default | 10 | 69488 | 69488 | 1.000x | 69488 .. 69488 | 69488 .. 69488 | ok |

### reorder bench, set rord-map (us; bytes and patch counts are plain numbers)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| map partial r=64 m=1 step no subscriber | 10 | 14.65 us | 14.38 us | 0.982x | 13.47 us .. 15.41 us | 13.89 us .. 15.33 us | ok |
| map partial r=64 m=1 step default | 10 | 18.90 us | 19.29 us | 1.021x | 17.23 us .. 28.32 us | 17.23 us .. 25.79 us | ok |
| map partial r=64 m=1 apply default | 10 | 19.51 us | 18.80 us | 0.964x | 16.67 us .. 27.05 us | 17.23 us .. 29.97 us | ok |
| map partial r=64 m=1 bytes default | 10 | 119 | 119 | 1.000x | 119 .. 119 | 119 .. 119 | ok |
| map partial r=64 m=3 step no subscriber | 10 | 18.70 us | 17.84 us | 0.954x | 15.82 us .. 19.56 us | 16.60 us .. 19.19 us | ok |
| map partial r=64 m=3 step default | 10 | 31.18 us | 31.28 us | 1.003x | 27.02 us .. 43.78 us | 28.80 us .. 37.09 us | ok |
| map partial r=64 m=3 apply default | 10 | 37.18 us | 39.15 us | 1.053x | 36.40 us .. 43.36 us | 32.42 us .. 43.44 us | slow? (ranges overlap) |
| map partial r=64 m=3 bytes default | 10 | 355 | 355 | 1.000x | 355 .. 355 | 355 .. 355 | ok |
| map partial r=64 m=8 step no subscriber | 10 | 20.20 us | 19.86 us | 0.983x | 18.63 us .. 23.21 us | 18.33 us .. 27.55 us | ok |
| map partial r=64 m=8 step default | 10 | 62.33 us | 60.14 us | 0.965x | 59.19 us .. 63.79 us | 59.18 us .. 62.58 us | ok |
| map partial r=64 m=8 apply default | 10 | 21.60 us | 23.81 us | 1.102x | 19.94 us .. 29.75 us | 19.98 us .. 26.87 us | slow? (ranges overlap) |
| map partial r=64 m=8 bytes default | 10 | 417 | 417 | 1.000x | 417 .. 417 | 417 .. 417 | ok |
| map partial r=64 m=32 step no subscriber | 10 | 41.92 us | 42.60 us | 1.016x | 40.91 us .. 45.05 us | 40.76 us .. 46.34 us | ok |
| map partial r=64 m=32 step default | 10 | 98.37 us | 99.88 us | 1.015x | 90.04 us .. 100.79 us | 76.63 us .. 102.29 us | ok |
| map partial r=64 m=32 apply default | 10 | 20.56 us | 20.77 us | 1.010x | 19.33 us .. 29.31 us | 19.64 us .. 22.04 us | ok |
| map partial r=64 m=32 bytes default | 10 | 417 | 417 | 1.000x | 417 .. 417 | 417 .. 417 | ok |
| map partial r=1024 m=1 step no subscriber | 10 | 54.85 us | 53.63 us | 0.978x | 53.19 us .. 56.94 us | 51.97 us .. 58.88 us | ok |
| map partial r=1024 m=1 step default | 10 | 66.19 us | 65.70 us | 0.993x | 62.86 us .. 72.08 us | 63.87 us .. 67.35 us | ok |
| map partial r=1024 m=1 apply default | 10 | 21.51 us | 21.35 us | 0.993x | 20.51 us .. 27.18 us | 20.43 us .. 22.74 us | ok |
| map partial r=1024 m=1 bytes default | 10 | 119 | 119 | 1.000x | 119 .. 119 | 119 .. 119 | ok |
| map partial r=1024 m=3 step no subscriber | 10 | 63.95 us | 60.75 us | 0.950x | 57.53 us .. 76.13 us | 57.58 us .. 68.25 us | ok |
| map partial r=1024 m=3 step default | 10 | 79.89 us | 77.66 us | 0.972x | 76.50 us .. 84.55 us | 76.96 us .. 84.81 us | ok |
| map partial r=1024 m=3 apply default | 10 | 39.48 us | 38.57 us | 0.977x | 38.42 us .. 40.44 us | 38.32 us .. 42.70 us | ok |
| map partial r=1024 m=3 bytes default | 10 | 361 | 361 | 1.000x | 361 .. 361 | 361 .. 361 | ok |
| map partial r=1024 m=8 step no subscriber | 10 | 79.32 us | 78.75 us | 0.993x | 74.62 us .. 83.58 us | 74.45 us .. 82.91 us | ok |
| map partial r=1024 m=8 step default | 10 | 96.82 us | 96.69 us | 0.999x | 94.48 us .. 104.97 us | 92.93 us .. 105.70 us | ok |
| map partial r=1024 m=8 apply default | 10 | 80.49 us | 82.47 us | 1.025x | 78.55 us .. 96.09 us | 73.44 us .. 95.48 us | ok |
| map partial r=1024 m=8 bytes default | 10 | 966 | 966 | 1.000x | 966 .. 966 | 966 .. 966 | ok |
| map partial r=1024 m=32 step no subscriber | 10 | 91.12 us | 96.28 us | 1.057x | 85.83 us .. 109.11 us | 87.54 us .. 109.57 us | slow? (ranges overlap) |
| map partial r=1024 m=32 step default | 10 | 226.10 us | 223.33 us | 0.988x | 221.92 us .. 242.01 us | 218.48 us .. 231.55 us | ok |
| map partial r=1024 m=32 apply default | 10 | 259.46 us | 255.95 us | 0.986x | 245.46 us .. 274.99 us | 244.52 us .. 306.01 us | ok |
| map partial r=1024 m=32 bytes default | 10 | 3902 | 3902 | 1.000x | 3902 .. 3902 | 3902 .. 3902 | ok |
| map partial r=1024 m=128 step no subscriber | 10 | 183.06 us | 182.91 us | 0.999x | 177.53 us .. 190.53 us | 177.11 us .. 191.50 us | ok |
| map partial r=1024 m=128 step default | 10 | 487.72 us | 484.03 us | 0.992x | 478.70 us .. 496.06 us | 479.36 us .. 495.18 us | ok |
| map partial r=1024 m=128 apply default | 10 | 226.70 us | 227.12 us | 1.002x | 215.21 us .. 260.96 us | 221.58 us .. 235.83 us | ok |
| map partial r=1024 m=128 bytes default | 10 | 7125 | 7125 | 1.000x | 7125 .. 7125 | 7125 .. 7125 | ok |
| map partial r=6250 m=1 step no subscriber | 10 | 246.93 us | 247.69 us | 1.003x | 245.08 us .. 255.02 us | 241.05 us .. 255.29 us | ok |
| map partial r=6250 m=1 step default | 10 | 267.14 us | 275.86 us | 1.033x | 260.06 us .. 277.10 us | 257.91 us .. 286.19 us | ok |
| map partial r=6250 m=1 apply default | 10 | 22.83 us | 22.51 us | 0.986x | 22.19 us .. 25.89 us | 21.55 us .. 23.97 us | ok |
| map partial r=6250 m=1 bytes default | 10 | 119 | 119 | 1.000x | 119 .. 119 | 119 .. 119 | ok |
| map partial r=6250 m=3 step no subscriber | 10 | 260.71 us | 259.27 us | 0.994x | 255.64 us .. 265.35 us | 254.15 us .. 278.15 us | ok |
| map partial r=6250 m=3 step default | 10 | 287.76 us | 290.79 us | 1.011x | 275.95 us .. 301.39 us | 276.28 us .. 299.15 us | ok |
| map partial r=6250 m=3 apply default | 10 | 48.62 us | 48.98 us | 1.007x | 44.69 us .. 56.30 us | 44.48 us .. 56.75 us | ok |
| map partial r=6250 m=3 bytes default | 10 | 367 | 367 | 1.000x | 367 .. 367 | 367 .. 367 | ok |
| map partial r=6250 m=8 step no subscriber | 10 | 293.23 us | 291.46 us | 0.994x | 281.05 us .. 313.34 us | 276.93 us .. 308.68 us | ok |
| map partial r=6250 m=8 step default | 10 | 336.24 us | 326.36 us | 0.971x | 318.80 us .. 357.56 us | 320.96 us .. 351.25 us | ok |
| map partial r=6250 m=8 apply default | 10 | 102.21 us | 103.56 us | 1.013x | 99.36 us .. 108.52 us | 97.05 us .. 122.24 us | ok |
| map partial r=6250 m=8 bytes default | 10 | 984 | 984 | 1.000x | 984 .. 984 | 984 .. 984 | ok |
| map partial r=6250 m=32 step no subscriber | 10 | 383.53 us | 378.51 us | 0.987x | 366.01 us .. 392.33 us | 369.25 us .. 387.68 us | ok |
| map partial r=6250 m=32 step default | 10 | 460.41 us | 461.57 us | 1.003x | 453.00 us .. 477.79 us | 449.73 us .. 491.70 us | ok |
| map partial r=6250 m=32 apply default | 10 | 275.14 us | 269.34 us | 0.979x | 265.21 us .. 343.36 us | 260.45 us .. 322.21 us | ok |
| map partial r=6250 m=32 bytes default | 10 | 3995 | 3995 | 1.000x | 3995 .. 3995 | 3995 .. 3995 | ok |
| map partial r=6250 m=128 step no subscriber | 10 | 440.07 us | 441.33 us | 1.003x | 428.60 us .. 461.93 us | 427.39 us .. 452.25 us | ok |
| map partial r=6250 m=128 step default | 10 | 731.07 us | 726.95 us | 0.994x | 721.53 us .. 756.86 us | 715.85 us .. 783.49 us | ok |
| map partial r=6250 m=128 apply default | 10 | 779.19 us | 779.07 us | 1.000x | 763.77 us .. 879.26 us | 755.70 us .. 943.37 us | ok |
| map partial r=6250 m=128 bytes default | 10 | 16090 | 16090 | 1.000x | 16090 .. 16090 | 16090 .. 16090 | ok |
| map partial r=6250 m=1024 step no subscriber | 10 | 1.367 ms | 1.360 ms | 0.995x | 1.331 ms .. 1.436 ms | 1.324 ms .. 1.497 ms | ok |
| map partial r=6250 m=1024 step default | 10 | 4.551 ms | 4.548 ms | 0.999x | 4.424 ms .. 4.725 ms | 4.365 ms .. 4.705 ms | ok |
| map partial r=6250 m=1024 apply default | 10 | 1.676 ms | 1.706 ms | 1.018x | 1.659 ms .. 1.771 ms | 1.682 ms .. 1.761 ms | ok |
| map partial r=6250 m=1024 bytes default | 10 | 48933 | 48933 | 1.000x | 48933 .. 48933 | 48933 .. 48933 | ok |

### reorder bench, set rord-set (us; bytes and patch counts are plain numbers)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| set partial r=64 m=1 step no subscriber | 10 | 12.04 us | 12.08 us | 1.003x | 11.75 us .. 14.45 us | 11.57 us .. 13.01 us | ok |
| set partial r=64 m=1 step default | 10 | 14.78 us | 14.93 us | 1.010x | 13.94 us .. 17.46 us | 14.30 us .. 15.97 us | ok |
| set partial r=64 m=1 apply default | 10 | 17.61 us | 18.11 us | 1.028x | 16.64 us .. 18.32 us | 16.91 us .. 19.06 us | ok |
| set partial r=64 m=1 bytes default | 10 | 118 | 118 | 1.000x | 118 .. 118 | 118 .. 118 | ok |
| set partial r=64 m=3 step no subscriber | 10 | 11.24 us | 10.80 us | 0.961x | 9.77 us .. 15.82 us | 9.69 us .. 15.31 us | ok |
| set partial r=64 m=3 step default | 10 | 28.26 us | 26.12 us | 0.924x | 25.00 us .. 37.26 us | 24.01 us .. 41.52 us | ok |
| set partial r=64 m=3 apply default | 10 | 34.35 us | 34.94 us | 1.017x | 29.95 us .. 46.03 us | 33.47 us .. 40.45 us | ok |
| set partial r=64 m=3 bytes default | 10 | 352 | 352 | 1.000x | 352 .. 352 | 352 .. 352 | ok |
| set partial r=64 m=8 step no subscriber | 10 | 12.60 us | 12.41 us | 0.985x | 12.26 us .. 13.30 us | 12.14 us .. 15.74 us | ok |
| set partial r=64 m=8 step default | 10 | 51.06 us | 50.78 us | 0.994x | 49.34 us .. 53.87 us | 48.80 us .. 53.43 us | ok |
| set partial r=64 m=8 apply default | 10 | 20.99 us | 20.53 us | 0.978x | 19.84 us .. 23.11 us | 20.03 us .. 26.64 us | ok |
| set partial r=64 m=8 bytes default | 10 | 354 | 354 | 1.000x | 354 .. 354 | 354 .. 354 | ok |
| set partial r=64 m=32 step no subscriber | 10 | 25.28 us | 26.50 us | 1.048x | 24.90 us .. 27.04 us | 23.70 us .. 27.59 us | ok |
| set partial r=64 m=32 step default | 10 | 75.64 us | 78.18 us | 1.034x | 51.15 us .. 81.83 us | 61.10 us .. 82.41 us | ok |
| set partial r=64 m=32 apply default | 10 | 21.05 us | 20.41 us | 0.970x | 19.83 us .. 27.13 us | 19.60 us .. 26.25 us | ok |
| set partial r=64 m=32 bytes default | 10 | 354 | 354 | 1.000x | 354 .. 354 | 354 .. 354 | ok |
| set partial r=1024 m=1 step no subscriber | 10 | 50.09 us | 50.31 us | 1.004x | 48.98 us .. 51.57 us | 48.73 us .. 52.00 us | ok |
| set partial r=1024 m=1 step default | 10 | 62.42 us | 62.37 us | 0.999x | 61.57 us .. 64.93 us | 59.82 us .. 63.89 us | ok |
| set partial r=1024 m=1 apply default | 10 | 19.40 us | 19.06 us | 0.982x | 17.99 us .. 20.58 us | 18.14 us .. 20.99 us | ok |
| set partial r=1024 m=1 bytes default | 10 | 118 | 118 | 1.000x | 118 .. 118 | 118 .. 118 | ok |
| set partial r=1024 m=3 step no subscriber | 10 | 53.70 us | 56.29 us | 1.048x | 49.19 us .. 64.28 us | 48.78 us .. 60.62 us | ok |
| set partial r=1024 m=3 step default | 10 | 70.93 us | 70.21 us | 0.990x | 68.52 us .. 75.58 us | 66.44 us .. 74.13 us | ok |
| set partial r=1024 m=3 apply default | 10 | 37.34 us | 37.81 us | 1.013x | 35.83 us .. 38.77 us | 36.59 us .. 44.22 us | ok |
| set partial r=1024 m=3 bytes default | 10 | 358 | 358 | 1.000x | 358 .. 358 | 358 .. 358 | ok |
| set partial r=1024 m=8 step no subscriber | 10 | 58.45 us | 58.67 us | 1.004x | 57.23 us .. 61.61 us | 57.16 us .. 59.89 us | ok |
| set partial r=1024 m=8 step default | 10 | 88.94 us | 87.66 us | 0.986x | 84.75 us .. 91.43 us | 85.25 us .. 90.60 us | ok |
| set partial r=1024 m=8 apply default | 10 | 64.26 us | 74.47 us | 1.159x | 62.35 us .. 77.30 us | 66.00 us .. 82.05 us | slow? (ranges overlap) |
| set partial r=1024 m=8 bytes default | 10 | 958 | 958 | 1.000x | 958 .. 958 | 958 .. 958 | ok |
| set partial r=1024 m=32 step no subscriber | 10 | 65.94 us | 66.42 us | 1.007x | 65.08 us .. 67.27 us | 65.54 us .. 68.50 us | ok |
| set partial r=1024 m=32 step default | 10 | 198.02 us | 196.84 us | 0.994x | 191.39 us .. 203.90 us | 191.76 us .. 200.92 us | ok |
| set partial r=1024 m=32 apply default | 10 | 239.36 us | 234.75 us | 0.981x | 231.63 us .. 248.29 us | 230.48 us .. 243.41 us | ok |
| set partial r=1024 m=32 bytes default | 10 | 3870 | 3870 | 1.000x | 3870 .. 3870 | 3870 .. 3870 | ok |
| set partial r=1024 m=128 step no subscriber | 10 | 125.32 us | 123.95 us | 0.989x | 121.75 us .. 132.77 us | 120.66 us .. 129.22 us | ok |
| set partial r=1024 m=128 step default | 10 | 543.46 us | 446.29 us | 0.821x | 440.52 us .. 663.79 us | 428.75 us .. 679.28 us | ok |
| set partial r=1024 m=128 apply default | 10 | 233.10 us | 229.75 us | 0.986x | 223.77 us .. 238.15 us | 224.11 us .. 243.05 us | ok |
| set partial r=1024 m=128 bytes default | 10 | 6102 | 6102 | 1.000x | 6102 .. 6102 | 6102 .. 6102 | ok |

### reorder bench, set rord-sizes (us; bytes and patch counts are plain numbers)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| reverse n=2000 inverse=false bytes | 10 | 2488 | 2488 | 1.000x | 2488 .. 2488 | 2488 .. 2488 | ok |
| reverse n=2000 inverse=false patches | 10 | 1 | 1 | 1.000x | 1 .. 1 | 1 .. 1 | ok |
| sort asc n=2000 inverse=false bytes | 10 | 2488 | 2488 | 1.000x | 2488 .. 2488 | 2488 .. 2488 | ok |
| sort asc n=2000 inverse=false patches | 10 | 1 | 1 | 1.000x | 1 .. 1 | 1 .. 1 | ok |
| sort desc n=2000 inverse=false bytes | 10 | 2488 | 2488 | 1.000x | 2488 .. 2488 | 2488 .. 2488 | ok |
| sort desc n=2000 inverse=false patches | 10 | 1 | 1 | 1.000x | 1 .. 1 | 1 .. 1 | ok |
| reverse n=2000 inverse=true bytes | 10 | 2488 | 2488 | 1.000x | 2488 .. 2488 | 2488 .. 2488 | ok |
| reverse n=2000 inverse=true patches | 10 | 1 | 1 | 1.000x | 1 .. 1 | 1 .. 1 | ok |
| sort asc n=2000 inverse=true bytes | 10 | 2488 | 2488 | 1.000x | 2488 .. 2488 | 2488 .. 2488 | ok |
| sort asc n=2000 inverse=true patches | 10 | 1 | 1 | 1.000x | 1 .. 1 | 1 .. 1 | ok |
| sort desc n=2000 inverse=true bytes | 10 | 2488 | 2488 | 1.000x | 2488 .. 2488 | 2488 .. 2488 | ok |
| sort desc n=2000 inverse=true patches | 10 | 1 | 1 | 1.000x | 1 .. 1 | 1 .. 1 | ok |
| reverse n=50000 inverse=false bytes | 10 | 69488 | 69488 | 1.000x | 69488 .. 69488 | 69488 .. 69488 | ok |
| reverse n=50000 inverse=false patches | 10 | 1 | 1 | 1.000x | 1 .. 1 | 1 .. 1 | ok |
| sort asc n=50000 inverse=false bytes | 10 | 69488 | 69488 | 1.000x | 69488 .. 69488 | 69488 .. 69488 | ok |
| sort asc n=50000 inverse=false patches | 10 | 1 | 1 | 1.000x | 1 .. 1 | 1 .. 1 | ok |
| sort desc n=50000 inverse=false bytes | 10 | 69488 | 69488 | 1.000x | 69488 .. 69488 | 69488 .. 69488 | ok |
| sort desc n=50000 inverse=false patches | 10 | 1 | 1 | 1.000x | 1 .. 1 | 1 .. 1 | ok |
| reverse n=50000 inverse=true bytes | 10 | 69488 | 69488 | 1.000x | 69488 .. 69488 | 69488 .. 69488 | ok |
| reverse n=50000 inverse=true patches | 10 | 1 | 1 | 1.000x | 1 .. 1 | 1 .. 1 | ok |
| sort asc n=50000 inverse=true bytes | 10 | 69488 | 69488 | 1.000x | 69488 .. 69488 | 69488 .. 69488 | ok |
| sort asc n=50000 inverse=true patches | 10 | 1 | 1 | 1.000x | 1 .. 1 | 1 .. 1 | ok |
| sort desc n=50000 inverse=true bytes | 10 | 69488 | 69488 | 1.000x | 69488 .. 69488 | 69488 .. 69488 | ok |
| sort desc n=50000 inverse=true patches | 10 | 1 | 1 | 1.000x | 1 .. 1 | 1 .. 1 | ok |

### n = 2000, set apply (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| applyBatch root field | 10 | 3.37 us | 3.26 us | 0.968x | 3.10 us .. 4.58 us | 2.93 us .. 3.41 us | ok |
| applyBatch element field | 10 | 4.13 us | 4.00 us | 0.967x | 3.40 us .. 4.89 us | 3.53 us .. 4.38 us | ok |
| applyBatch push / pop | 10 | 12.94 us | 13.34 us | 1.031x | 12.66 us .. 13.10 us | 13.18 us .. 13.89 us | ok |
| applyBatch map value | 10 | 4.76 us | 5.03 us | 1.057x | 4.46 us .. 5.54 us | 4.54 us .. 5.74 us | slow? (ranges overlap) |
| applyBatch set member | 10 | 5.63 us | 5.63 us | 0.999x | 5.25 us .. 5.81 us | 5.38 us .. 6.02 us | ok |
| applyBatch set member (rotating) | 10 | 6.07 us | 6.12 us | 1.009x | 5.66 us .. 6.25 us | 5.70 us .. 6.37 us | ok |
| applyBatch insert at head | 10 | 12.48 us | 12.73 us | 1.020x | 12.25 us .. 12.71 us | 12.46 us .. 13.09 us | ok |
| applyBatch move one element | 10 | 10.45 us | 10.39 us | 0.994x | 10.09 us .. 10.68 us | 10.16 us .. 10.91 us | ok |

### n = 2000, set applysort (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| applyBatch list reverse | 10 | 58.23 us | 57.92 us | 0.995x | 57.23 us .. 61.06 us | 57.69 us .. 59.47 us | ok |
| applyBatch list sort | 10 | 29.93 us | 29.26 us | 0.978x | 28.96 us .. 36.01 us | 28.59 us .. 29.79 us | ok |

### n = 2000, set branch (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 118.09 us | 119.30 us | 1.010x | 115.46 us .. 120.68 us | 117.21 us .. 121.80 us | ok |
| branch plain identical | 10 | 4.04 us | 4.07 us | 1.008x | 4.00 us .. 4.10 us | 3.95 us .. 4.82 us | ok |
| branch replace identical (20 readers) | 10 | 186.45 us | 188.11 us | 1.009x | 183.48 us .. 198.78 us | 186.52 us .. 204.41 us | ok |
| branch plain identical (20 readers) | 10 | 4.04 us | 4.03 us | 0.997x | 3.98 us .. 4.17 us | 3.97 us .. 4.28 us | ok |
| branch replace one field changed | 10 | 119.69 us | 119.33 us | 0.997x | 117.16 us .. 121.94 us | 118.31 us .. 120.62 us | ok |
| branch plain one field changed | 10 | 5.09 us | 5.14 us | 1.011x | 5.01 us .. 5.88 us | 5.03 us .. 5.44 us | ok |
| branch replace one field changed (20 readers) | 10 | 185.53 us | 189.11 us | 1.019x | 182.54 us .. 204.57 us | 186.84 us .. 192.96 us | ok |
| branch plain one field changed (20 readers) | 10 | 7.87 us | 8.08 us | 1.027x | 7.75 us .. 8.86 us | 7.90 us .. 8.33 us | ok |
| branch replace all changed | 10 | 120.95 us | 119.67 us | 0.989x | 118.16 us .. 132.63 us | 118.55 us .. 121.15 us | ok |
| branch plain all changed | 10 | 8.99 us | 8.96 us | 0.997x | 8.81 us .. 9.03 us | 8.78 us .. 9.40 us | ok |
| branch replace all changed (20 readers) | 10 | 186.19 us | 189.17 us | 1.016x | 183.78 us .. 204.76 us | 185.87 us .. 193.03 us | ok |
| branch plain all changed (20 readers) | 10 | 21.08 us | 21.14 us | 1.003x | 20.84 us .. 22.14 us | 20.94 us .. 21.54 us | ok |

### n = 2000, set branch-vs (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 117.42 us | 117.34 us | 0.999x | 115.90 us .. 119.43 us | 116.31 us .. 118.88 us | ok |
| branch plain identical | 10 | 4.05 us | 4.02 us | 0.992x | 4.00 us .. 4.12 us | 3.98 us .. 4.75 us | ok |
| branch replace identical (20 readers) | 10 | 185.12 us | 187.93 us | 1.015x | 182.26 us .. 186.51 us | 186.07 us .. 192.92 us | ok |
| branch plain identical (20 readers) | 10 | 4.00 us | 3.98 us | 0.995x | 3.95 us .. 4.07 us | 3.91 us .. 4.79 us | ok |
| branch replace one field changed | 10 | 117.74 us | 118.12 us | 1.003x | 116.86 us .. 120.35 us | 116.65 us .. 121.56 us | ok |
| branch plain one field changed | 10 | 5.10 us | 5.17 us | 1.013x | 5.04 us .. 5.31 us | 5.06 us .. 5.31 us | ok |
| branch replace one field changed (20 readers) | 10 | 183.94 us | 188.97 us | 1.027x | 182.36 us .. 186.93 us | 186.67 us .. 192.45 us | ok |
| branch plain one field changed (20 readers) | 10 | 8.01 us | 7.94 us | 0.992x | 7.89 us .. 8.83 us | 7.86 us .. 8.18 us | ok |
| branch replace all changed | 10 | 117.53 us | 118.30 us | 1.007x | 116.71 us .. 120.58 us | 117.09 us .. 121.81 us | ok |
| branch plain all changed | 10 | 9.08 us | 8.96 us | 0.988x | 8.89 us .. 9.37 us | 8.89 us .. 9.24 us | ok |
| branch replace all changed (20 readers) | 10 | 184.58 us | 188.73 us | 1.022x | 182.49 us .. 187.25 us | 186.75 us .. 192.21 us | ok |
| branch plain all changed (20 readers) | 10 | 21.34 us | 21.45 us | 1.005x | 21.03 us .. 21.54 us | 20.98 us .. 21.78 us | ok |

### n = 2000, set branch-vs (mobx)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 80.74 us | 81.00 us | 1.003x | 79.28 us .. 82.53 us | 79.43 us .. 82.02 us | ok |
| branch plain identical | 10 | 81.33 us | 81.36 us | 1.000x | 79.77 us .. 83.20 us | 80.31 us .. 83.52 us | ok |
| branch replace identical (20 readers) | 10 | 111.39 us | 110.19 us | 0.989x | 109.07 us .. 113.74 us | 108.20 us .. 113.67 us | ok |
| branch plain identical (20 readers) | 10 | 110.89 us | 110.24 us | 0.994x | 109.28 us .. 112.19 us | 109.42 us .. 113.57 us | ok |
| branch replace one field changed | 10 | 82.06 us | 81.44 us | 0.992x | 80.79 us .. 82.77 us | 80.15 us .. 84.82 us | ok |
| branch plain one field changed | 10 | 82.79 us | 81.80 us | 0.988x | 81.86 us .. 84.95 us | 80.63 us .. 85.90 us | ok |
| branch replace one field changed (20 readers) | 10 | 111.82 us | 111.34 us | 0.996x | 110.40 us .. 113.28 us | 109.72 us .. 113.50 us | ok |
| branch plain one field changed (20 readers) | 10 | 111.27 us | 110.75 us | 0.995x | 110.06 us .. 112.49 us | 108.87 us .. 114.32 us | ok |
| branch replace all changed | 10 | 83.72 us | 83.17 us | 0.994x | 82.70 us .. 84.53 us | 81.33 us .. 85.94 us | ok |
| branch plain all changed | 10 | 84.21 us | 83.56 us | 0.992x | 82.64 us .. 85.81 us | 82.26 us .. 86.63 us | ok |
| branch replace all changed (20 readers) | 10 | 112.87 us | 112.85 us | 1.000x | 110.82 us .. 114.64 us | 110.38 us .. 116.43 us | ok |
| branch plain all changed (20 readers) | 10 | 113.02 us | 112.87 us | 0.999x | 111.45 us .. 114.72 us | 111.21 us .. 116.57 us | ok |

### n = 2000, set co (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| custom signal | 10 | 2.28 us | 2.31 us | 1.013x | 2.20 us .. 2.32 us | 2.19 us .. 2.75 us | ok |
| custom replace object | 10 | 3.77 us | 3.80 us | 1.008x | 3.74 us .. 3.89 us | 3.74 us .. 3.87 us | ok |
| custom read (100) | 10 | 0.38 us | 0.39 us | 1.017x | 0.38 us .. 0.97 us | 0.38 us .. 0.40 us | ok |
| opaque write | 10 | 0.56 us | 0.53 us | 0.930x | 0.54 us .. 0.59 us | 0.52 us .. 0.61 us | ok |
| opaque read (100) | 10 | 1.40 us | 1.45 us | 1.036x | 1.33 us .. 1.50 us | 1.29 us .. 1.63 us | ok |

### n = 2000, set computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 1.12 us | 1.08 us | 0.967x | 1.06 us .. 1.16 us | 1.06 us .. 1.15 us | ok |
| computed write + read in step | 10 | 1.49 us | 1.45 us | 0.974x | 1.46 us .. 1.55 us | 1.40 us .. 1.62 us | ok |
| computed switches sources in step | 10 | 2.27 us | 2.25 us | 0.988x | 2.23 us .. 2.39 us | 2.17 us .. 2.31 us | ok |
| computed chain x2 | 10 | 2.01 us | 2.00 us | 0.997x | 1.94 us .. 2.08 us | 1.89 us .. 2.04 us | ok |
| computed chain x3 | 10 | 2.33 us | 2.29 us | 0.983x | 2.28 us .. 2.38 us | 2.25 us .. 2.36 us | ok |

### n = 2000, set frozen (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| frozen write | 10 | 0.78 us | 0.81 us | 1.038x | 0.75 us .. 0.83 us | 0.78 us .. 0.84 us | ok |
| frozen read (100) | 10 | 0.63 us | 0.64 us | 1.004x | 0.63 us .. 0.64 us | 0.63 us .. 0.65 us | ok |

### n = 2000, set inv-main (crafterInv)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 2.26 us | 2.39 us | 1.059x | 2.20 us .. 2.62 us | 2.25 us .. 2.52 us | slow? (ranges overlap) |
| move one element | 10 | 11.79 us | 12.06 us | 1.023x | 10.93 us .. 12.65 us | 10.65 us .. 12.74 us | ok |
| world creation | 10 | 16.0 ms | 15.6 ms | 0.980x | 15.2 ms .. 16.6 ms | 15.4 ms .. 16.3 ms | ok |

### n = 2000, set inv-sort (crafterInv)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list reverse | 10 | 52.14 us | 51.94 us | 0.996x | 51.48 us .. 57.16 us | 51.50 us .. 52.52 us | ok |

### n = 2000, set main (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 0.46 us | 0.44 us | 0.969x | 0.43 us .. 0.52 us | 0.43 us .. 0.57 us | ok |
| element field | 10 | 0.70 us | 0.72 us | 1.029x | 0.68 us .. 0.73 us | 0.68 us .. 0.87 us | ok |
| push / pop | 10 | 9.21 us | 9.71 us | 1.054x | 9.10 us .. 9.36 us | 9.27 us .. 9.99 us | slow? (ranges overlap) |
| map value | 10 | 0.86 us | 0.88 us | 1.021x | 0.83 us .. 0.90 us | 0.84 us .. 0.90 us | ok |
| set member | 10 | 2.71 us | 2.76 us | 1.020x | 2.66 us .. 2.84 us | 2.70 us .. 2.81 us | ok |
| set member (rotating) | 10 | 2.56 us | 2.56 us | 1.001x | 2.50 us .. 2.60 us | 2.45 us .. 2.64 us | ok |
| step without change | 10 | 0.22 us | 0.21 us | 0.968x | 0.21 us .. 0.24 us | 0.20 us .. 0.24 us | ok |
| insert at head | 10 | 9.72 us | 9.99 us | 1.028x | 9.54 us .. 10.22 us | 9.62 us .. 10.20 us | ok |
| move one element | 10 | 1.43 us | 1.43 us | 1.005x | 1.40 us .. 1.47 us | 1.39 us .. 1.47 us | ok |
| world creation | 10 | 15.9 ms | 15.6 ms | 0.984x | 15.1 ms .. 16.1 ms | 15.3 ms .. 16.2 ms | ok |

### n = 2000, set mainsort (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list reverse | 10 | 10.17 us | 10.23 us | 1.006x | 9.70 us .. 10.62 us | 9.67 us .. 10.53 us | ok |
| list sort | 10 | 28.79 us | 29.11 us | 1.011x | 28.01 us .. 31.25 us | 28.51 us .. 29.95 us | ok |

### n = 2000, set ref (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| reference write | 10 | 1.11 us | 1.08 us | 0.970x | 1.07 us .. 1.23 us | 1.05 us .. 1.28 us | ok |
| reference retarget | 10 | 1.81 us | 1.78 us | 0.981x | 1.75 us .. 1.90 us | 1.73 us .. 1.93 us | ok |
| reference read (100) | 10 | 1.90 us | 1.92 us | 1.013x | 1.84 us .. 2.00 us | 1.88 us .. 2.65 us | ok |
| reference nullify (add target / delete target) | 10 | 7.51 us | 7.63 us | 1.017x | 7.21 us .. 8.17 us | 7.29 us .. 8.03 us | ok |
| person add / delete (no reference) | 10 | 5.96 us | 6.00 us | 1.006x | 5.79 us .. 12.55 us | 5.90 us .. 6.13 us | ok |

### n = 2000, set sub-branch (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 129.84 us | 129.61 us | 0.998x | 124.91 us .. 130.96 us | 126.64 us .. 139.66 us | ok |
| branch plain identical | 10 | 4.24 us | 4.27 us | 1.005x | 4.14 us .. 4.32 us | 4.16 us .. 4.39 us | ok |
| branch replace identical (20 readers) | 10 | 197.17 us | 201.49 us | 1.022x | 193.90 us .. 202.37 us | 197.10 us .. 204.29 us | ok |
| branch plain identical (20 readers) | 10 | 4.04 us | 4.07 us | 1.008x | 3.98 us .. 4.11 us | 3.99 us .. 4.17 us | ok |
| branch replace one field changed | 10 | 131.06 us | 131.49 us | 1.003x | 128.20 us .. 135.32 us | 128.99 us .. 137.94 us | ok |
| branch plain one field changed | 10 | 5.75 us | 5.80 us | 1.008x | 5.64 us .. 5.85 us | 5.67 us .. 6.48 us | ok |
| branch replace one field changed (20 readers) | 10 | 197.03 us | 200.36 us | 1.017x | 194.39 us .. 200.25 us | 196.72 us .. 205.77 us | ok |
| branch plain one field changed (20 readers) | 10 | 8.44 us | 8.30 us | 0.982x | 8.24 us .. 8.63 us | 8.13 us .. 8.67 us | ok |
| branch replace all changed | 10 | 131.23 us | 132.27 us | 1.008x | 129.12 us .. 137.57 us | 128.47 us .. 137.17 us | ok |
| branch plain all changed | 10 | 15.59 us | 15.83 us | 1.015x | 15.40 us .. 16.11 us | 15.49 us .. 16.13 us | ok |
| branch replace all changed (20 readers) | 10 | 196.69 us | 201.08 us | 1.022x | 193.35 us .. 201.57 us | 197.55 us .. 206.43 us | ok |
| branch plain all changed (20 readers) | 10 | 27.93 us | 28.18 us | 1.009x | 27.46 us .. 28.80 us | 27.83 us .. 29.65 us | ok |

### n = 2000, set sub-computed (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 1.28 us | 1.27 us | 0.998x | 1.22 us .. 1.42 us | 1.23 us .. 1.39 us | ok |
| computed write + read in step | 10 | 1.68 us | 1.64 us | 0.973x | 1.65 us .. 1.77 us | 1.59 us .. 1.72 us | ok |
| computed switches sources in step | 10 | 2.91 us | 2.87 us | 0.987x | 2.77 us .. 3.03 us | 2.64 us .. 3.00 us | ok |
| computed chain x2 | 10 | 2.23 us | 2.20 us | 0.987x | 2.13 us .. 2.32 us | 2.12 us .. 2.32 us | ok |
| computed chain x3 | 10 | 2.50 us | 2.51 us | 1.002x | 2.46 us .. 2.63 us | 2.47 us .. 2.54 us | ok |

### n = 2000, set sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 0.55 us | 0.58 us | 1.058x | 0.53 us .. 0.61 us | 0.56 us .. 0.64 us | slow? (ranges overlap) |
| element field | 10 | 1.22 us | 1.22 us | 0.998x | 1.18 us .. 1.29 us | 1.18 us .. 1.34 us | ok |
| push / pop | 10 | 12.29 us | 12.67 us | 1.030x | 12.01 us .. 12.95 us | 12.20 us .. 13.47 us | ok |
| map value | 10 | 1.43 us | 1.41 us | 0.989x | 1.38 us .. 1.45 us | 1.36 us .. 1.61 us | ok |
| set member | 10 | 3.96 us | 4.04 us | 1.020x | 3.87 us .. 4.30 us | 3.93 us .. 4.25 us | ok |
| set member (rotating) | 10 | 3.87 us | 3.76 us | 0.972x | 3.71 us .. 3.97 us | 3.68 us .. 3.97 us | ok |
| step without change | 10 | 0.24 us | 0.22 us | 0.937x | 0.22 us .. 0.28 us | 0.22 us .. 0.23 us | ok |
| insert at head | 10 | 13.07 us | 12.90 us | 0.987x | 12.60 us .. 13.46 us | 12.59 us .. 13.65 us | ok |
| move one element | 10 | 6.76 us | 6.75 us | 0.999x | 6.68 us .. 7.61 us | 6.70 us .. 6.90 us | ok |
| world creation | 10 | 15.7 ms | 15.7 ms | 1.002x | 15.3 ms .. 16.4 ms | 15.4 ms .. 16.8 ms | ok |

### n = 2000, set sub-mainsort (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list reverse | 10 | 21.88 us | 21.37 us | 0.976x | 21.36 us .. 22.61 us | 20.96 us .. 22.27 us | ok |
| list sort | 10 | 39.92 us | 39.54 us | 0.991x | 39.64 us .. 41.61 us | 39.05 us .. 39.77 us | ok |

### n = 2000, set sub-types8 (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x8 field write | 10 | 1.13 us | 1.12 us | 0.994x | 1.08 us .. 1.21 us | 1.09 us .. 1.16 us | ok |
| types x8 field read (100) | 10 | 5.44 us | 5.08 us | 0.934x | 4.72 us .. 6.24 us | 4.72 us .. 5.80 us | ok |
| types x8 create | 10 | 12.44 us | 12.60 us | 1.012x | 12.26 us .. 12.67 us | 12.21 us .. 12.88 us | ok |

### n = 2000, set types1 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x1 field write | 10 | 0.44 us | 0.46 us | 1.040x | 0.44 us .. 0.46 us | 0.44 us .. 0.49 us | ok |
| types x1 field read (100) | 10 | 1.35 us | 1.35 us | 0.999x | 1.31 us .. 1.43 us | 1.31 us .. 1.51 us | ok |
| types x1 create | 10 | 7.62 us | 7.85 us | 1.030x | 7.29 us .. 7.90 us | 7.67 us .. 8.06 us | ok |

### n = 2000, set types16 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x16 field write | 10 | 0.89 us | 0.87 us | 0.985x | 0.84 us .. 1.03 us | 0.85 us .. 0.90 us | ok |
| types x16 field read (100) | 10 | 5.95 us | 4.99 us | 0.839x | 4.87 us .. 6.47 us | 4.79 us .. 5.68 us | ok |
| types x16 create | 10 | 9.28 us | 9.49 us | 1.023x | 9.16 us .. 9.37 us | 9.40 us .. 9.64 us | ok |

### n = 2000, set types4 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x4 field write | 10 | 0.49 us | 0.50 us | 1.026x | 0.47 us .. 0.52 us | 0.48 us .. 0.54 us | ok |
| types x4 field read (100) | 10 | 1.63 us | 1.65 us | 1.010x | 1.58 us .. 1.80 us | 1.62 us .. 1.73 us | ok |
| types x4 create | 10 | 8.55 us | 8.72 us | 1.020x | 8.47 us .. 8.90 us | 8.56 us .. 9.05 us | ok |

### n = 2000, set types8 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x8 field write | 10 | 0.82 us | 0.83 us | 1.016x | 0.80 us .. 0.85 us | 0.80 us .. 0.86 us | ok |
| types x8 field read (100) | 10 | 4.99 us | 5.08 us | 1.018x | 4.65 us .. 5.40 us | 4.71 us .. 5.94 us | ok |
| types x8 create | 10 | 8.98 us | 9.20 us | 1.024x | 8.94 us .. 10.08 us | 9.09 us .. 9.28 us | ok |

### n = 50000, set apply (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| applyBatch root field | 10 | 3.69 us | 3.47 us | 0.942x | 3.41 us .. 4.55 us | 3.04 us .. 3.66 us | ok |
| applyBatch element field | 10 | 4.50 us | 4.35 us | 0.967x | 4.26 us .. 5.03 us | 3.70 us .. 4.74 us | ok |
| applyBatch push / pop | 10 | 13.51 us | 14.02 us | 1.038x | 13.30 us .. 13.91 us | 13.71 us .. 14.51 us | ok |
| applyBatch map value | 10 | 4.98 us | 5.13 us | 1.029x | 4.68 us .. 5.48 us | 4.66 us .. 5.45 us | ok |
| applyBatch set member | 10 | 6.13 us | 5.85 us | 0.954x | 5.57 us .. 6.43 us | 5.56 us .. 6.36 us | ok |
| applyBatch set member (rotating) | 10 | 6.33 us | 6.39 us | 1.010x | 5.91 us .. 6.79 us | 6.09 us .. 6.71 us | ok |
| applyBatch insert at head | 10 | 13.36 us | 13.53 us | 1.013x | 13.10 us .. 13.75 us | 13.03 us .. 14.16 us | ok |
| applyBatch move one element | 10 | 11.13 us | 11.15 us | 1.002x | 10.86 us .. 11.86 us | 10.69 us .. 11.43 us | ok |

### n = 50000, set applysort (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| applyBatch list reverse | 10 | 847.53 us | 857.19 us | 1.011x | 840.56 us .. 861.87 us | 824.19 us .. 948.73 us | ok |
| applyBatch list sort | 10 | 848.90 us | 850.55 us | 1.002x | 832.55 us .. 951.41 us | 831.94 us .. 863.93 us | ok |

### n = 50000, set branch (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 119.21 us | 121.42 us | 1.019x | 117.54 us .. 121.32 us | 118.76 us .. 129.40 us | ok |
| branch plain identical | 10 | 4.20 us | 4.28 us | 1.020x | 4.15 us .. 4.31 us | 4.15 us .. 4.54 us | ok |
| branch replace identical (20 readers) | 10 | 186.98 us | 191.69 us | 1.025x | 185.78 us .. 189.40 us | 190.43 us .. 194.34 us | ok |
| branch plain identical (20 readers) | 10 | 4.19 us | 4.22 us | 1.007x | 4.14 us .. 4.50 us | 4.14 us .. 4.66 us | ok |
| branch replace one field changed | 10 | 121.86 us | 122.12 us | 1.002x | 119.14 us .. 124.28 us | 120.14 us .. 124.55 us | ok |
| branch plain one field changed | 10 | 5.28 us | 5.28 us | 1.000x | 5.17 us .. 5.39 us | 5.19 us .. 5.64 us | ok |
| branch replace one field changed (20 readers) | 10 | 187.75 us | 191.25 us | 1.019x | 185.64 us .. 189.31 us | 190.11 us .. 195.08 us | ok |
| branch plain one field changed (20 readers) | 10 | 8.17 us | 8.22 us | 1.005x | 8.07 us .. 8.34 us | 8.02 us .. 8.59 us | ok |
| branch replace all changed | 10 | 122.38 us | 122.46 us | 1.001x | 120.83 us .. 124.40 us | 120.90 us .. 123.29 us | ok |
| branch plain all changed | 10 | 9.16 us | 9.14 us | 0.998x | 9.03 us .. 9.99 us | 9.01 us .. 10.06 us | ok |
| branch replace all changed (20 readers) | 10 | 187.31 us | 192.49 us | 1.028x | 185.33 us .. 189.71 us | 190.30 us .. 195.01 us | ok |
| branch plain all changed (20 readers) | 10 | 21.72 us | 21.83 us | 1.005x | 21.40 us .. 21.83 us | 21.58 us .. 22.66 us | ok |

### n = 50000, set branch-vs (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 123.55 us | 124.37 us | 1.007x | 119.65 us .. 130.38 us | 121.75 us .. 127.11 us | ok |
| branch plain identical | 10 | 4.40 us | 4.44 us | 1.008x | 4.32 us .. 4.48 us | 4.28 us .. 4.59 us | ok |
| branch replace identical (20 readers) | 10 | 192.63 us | 196.80 us | 1.022x | 187.86 us .. 204.17 us | 193.10 us .. 204.57 us | ok |
| branch plain identical (20 readers) | 10 | 4.46 us | 4.41 us | 0.989x | 4.30 us .. 4.54 us | 4.30 us .. 4.54 us | ok |
| branch replace one field changed | 10 | 123.47 us | 123.64 us | 1.001x | 122.38 us .. 132.95 us | 122.03 us .. 126.34 us | ok |
| branch plain one field changed | 10 | 5.67 us | 5.70 us | 1.005x | 5.43 us .. 5.89 us | 5.58 us .. 5.81 us | ok |
| branch replace one field changed (20 readers) | 10 | 191.50 us | 195.82 us | 1.023x | 189.37 us .. 204.49 us | 192.20 us .. 198.17 us | ok |
| branch plain one field changed (20 readers) | 10 | 8.90 us | 8.92 us | 1.002x | 8.60 us .. 9.42 us | 8.70 us .. 9.17 us | ok |
| branch replace all changed | 10 | 125.88 us | 125.33 us | 0.996x | 122.99 us .. 132.92 us | 122.80 us .. 126.79 us | ok |
| branch plain all changed | 10 | 9.57 us | 9.54 us | 0.997x | 9.36 us .. 9.94 us | 9.27 us .. 9.67 us | ok |
| branch replace all changed (20 readers) | 10 | 193.88 us | 195.69 us | 1.009x | 190.68 us .. 201.87 us | 194.53 us .. 199.65 us | ok |
| branch plain all changed (20 readers) | 10 | 22.44 us | 22.34 us | 0.996x | 22.14 us .. 22.73 us | 22.18 us .. 23.02 us | ok |

### n = 50000, set branch-vs (mobx)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 88.71 us | 89.15 us | 1.005x | 86.82 us .. 92.81 us | 86.00 us .. 92.84 us | ok |
| branch plain identical | 10 | 88.91 us | 89.05 us | 1.002x | 87.70 us .. 92.71 us | 86.15 us .. 92.43 us | ok |
| branch replace identical (20 readers) | 10 | 119.93 us | 119.64 us | 0.998x | 116.75 us .. 124.20 us | 118.24 us .. 121.67 us | ok |
| branch plain identical (20 readers) | 10 | 122.58 us | 121.18 us | 0.989x | 119.11 us .. 126.65 us | 119.53 us .. 123.36 us | ok |
| branch replace one field changed | 10 | 90.56 us | 89.97 us | 0.993x | 89.16 us .. 93.94 us | 88.51 us .. 91.10 us | ok |
| branch plain one field changed | 10 | 90.70 us | 89.98 us | 0.992x | 88.36 us .. 93.78 us | 88.93 us .. 90.66 us | ok |
| branch replace one field changed (20 readers) | 10 | 121.36 us | 119.79 us | 0.987x | 117.87 us .. 123.99 us | 118.31 us .. 121.89 us | ok |
| branch plain one field changed (20 readers) | 10 | 122.47 us | 120.10 us | 0.981x | 117.85 us .. 126.13 us | 118.55 us .. 122.22 us | ok |
| branch replace all changed | 10 | 91.57 us | 91.06 us | 0.994x | 89.31 us .. 94.39 us | 88.70 us .. 91.83 us | ok |
| branch plain all changed | 10 | 90.97 us | 90.86 us | 0.999x | 89.39 us .. 94.75 us | 89.17 us .. 91.65 us | ok |
| branch replace all changed (20 readers) | 10 | 121.81 us | 121.47 us | 0.997x | 119.68 us .. 125.27 us | 119.73 us .. 123.78 us | ok |
| branch plain all changed (20 readers) | 10 | 121.36 us | 122.05 us | 1.006x | 119.82 us .. 124.49 us | 119.48 us .. 137.06 us | ok |

### n = 50000, set co (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| custom signal | 10 | 2.28 us | 2.27 us | 0.997x | 2.21 us .. 2.36 us | 2.18 us .. 3.08 us | ok |
| custom replace object | 10 | 3.83 us | 3.81 us | 0.995x | 3.77 us .. 3.90 us | 3.77 us .. 4.16 us | ok |
| custom read (100) | 10 | 0.39 us | 0.39 us | 0.999x | 0.38 us .. 0.40 us | 0.38 us .. 0.40 us | ok |
| opaque write | 10 | 0.56 us | 0.53 us | 0.948x | 0.55 us .. 0.59 us | 0.51 us .. 0.65 us | ok |
| opaque read (100) | 10 | 1.38 us | 1.42 us | 1.030x | 1.36 us .. 1.46 us | 1.38 us .. 1.50 us | ok |

### n = 50000, set computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 1.41 us | 1.42 us | 1.006x | 1.30 us .. 1.44 us | 1.30 us .. 1.58 us | ok |
| computed write + read in step | 10 | 1.72 us | 1.67 us | 0.974x | 1.64 us .. 1.75 us | 1.54 us .. 1.74 us | ok |
| computed switches sources in step | 10 | 2.46 us | 2.44 us | 0.991x | 2.40 us .. 2.50 us | 2.33 us .. 2.48 us | ok |
| computed chain x2 | 10 | 2.19 us | 2.16 us | 0.983x | 2.11 us .. 2.54 us | 2.06 us .. 2.51 us | ok |
| computed chain x3 | 10 | 2.54 us | 2.52 us | 0.992x | 2.45 us .. 2.59 us | 2.37 us .. 2.94 us | ok |

### n = 50000, set frozen (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| frozen write | 10 | 0.82 us | 0.82 us | 1.000x | 0.81 us .. 0.89 us | 0.78 us .. 0.86 us | ok |
| frozen read (100) | 10 | 0.63 us | 0.63 us | 0.998x | 0.63 us .. 0.64 us | 0.63 us .. 0.64 us | ok |

### n = 50000, set inv-main (crafterInv)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 2.42 us | 2.55 us | 1.053x | 2.33 us .. 3.04 us | 2.32 us .. 2.86 us | slow? (ranges overlap) |
| move one element | 10 | 25.38 us | 25.69 us | 1.012x | 24.43 us .. 30.92 us | 24.67 us .. 27.06 us | ok |
| world creation | 10 | 221.8 ms | 221.9 ms | 1.000x | 217.3 ms .. 226.1 ms | 217.1 ms .. 224.8 ms | ok |

### n = 50000, set inv-sort (crafterInv)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list reverse | 10 | 1.099 ms | 1.095 ms | 0.996x | 1.070 ms .. 1.253 ms | 1.077 ms .. 1.111 ms | ok |

### n = 50000, set main (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 0.50 us | 0.51 us | 1.004x | 0.47 us .. 0.54 us | 0.47 us .. 0.66 us | ok |
| element field | 10 | 0.79 us | 0.79 us | 1.001x | 0.73 us .. 1.06 us | 0.76 us .. 0.95 us | ok |
| push / pop | 10 | 9.75 us | 10.15 us | 1.041x | 9.62 us .. 10.64 us | 9.61 us .. 11.71 us | ok |
| map value | 10 | 0.96 us | 0.96 us | 0.999x | 0.91 us .. 1.07 us | 0.94 us .. 1.01 us | ok |
| set member | 10 | 2.79 us | 2.81 us | 1.008x | 2.73 us .. 2.99 us | 2.72 us .. 3.16 us | ok |
| set member (rotating) | 10 | 2.60 us | 2.60 us | 0.998x | 2.53 us .. 2.95 us | 2.52 us .. 2.86 us | ok |
| step without change | 10 | 0.23 us | 0.22 us | 0.956x | 0.23 us .. 0.26 us | 0.21 us .. 0.27 us | ok |
| insert at head | 10 | 17.51 us | 17.61 us | 1.006x | 17.19 us .. 18.11 us | 17.20 us .. 18.79 us | ok |
| move one element | 10 | 15.43 us | 15.42 us | 1.000x | 15.24 us .. 15.61 us | 15.30 us .. 15.64 us | ok |
| world creation | 10 | 222.6 ms | 222.3 ms | 0.999x | 220.1 ms .. 227.0 ms | 218.7 ms .. 251.7 ms | ok |

### n = 50000, set mainsort (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list reverse | 10 | 243.48 us | 240.49 us | 0.988x | 237.89 us .. 246.64 us | 234.16 us .. 250.59 us | ok |
| list sort | 10 | 637.00 us | 637.47 us | 1.001x | 626.85 us .. 656.83 us | 622.27 us .. 644.73 us | ok |

### n = 50000, set ref (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| reference write | 10 | 1.13 us | 1.15 us | 1.014x | 1.09 us .. 1.18 us | 1.09 us .. 1.23 us | ok |
| reference retarget | 10 | 1.83 us | 1.74 us | 0.950x | 1.76 us .. 1.93 us | 1.67 us .. 1.91 us | ok |
| reference read (100) | 10 | 1.92 us | 1.90 us | 0.988x | 1.85 us .. 2.04 us | 1.85 us .. 1.96 us | ok |
| reference nullify (add target / delete target) | 10 | 7.49 us | 7.43 us | 0.993x | 7.32 us .. 7.95 us | 7.21 us .. 7.86 us | ok |
| person add / delete (no reference) | 10 | 5.88 us | 5.94 us | 1.011x | 5.80 us .. 5.99 us | 5.82 us .. 6.21 us | ok |

### n = 50000, set sub-branch (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 131.89 us | 132.06 us | 1.001x | 129.44 us .. 133.50 us | 130.48 us .. 135.85 us | ok |
| branch plain identical | 10 | 4.39 us | 4.43 us | 1.008x | 4.34 us .. 4.84 us | 4.36 us .. 4.89 us | ok |
| branch replace identical (20 readers) | 10 | 200.20 us | 206.24 us | 1.030x | 197.33 us .. 202.55 us | 200.11 us .. 219.30 us | ok |
| branch plain identical (20 readers) | 10 | 4.20 us | 4.24 us | 1.008x | 4.15 us .. 4.33 us | 4.13 us .. 4.76 us | ok |
| branch replace one field changed | 10 | 134.31 us | 135.59 us | 1.010x | 131.66 us .. 136.54 us | 131.52 us .. 137.79 us | ok |
| branch plain one field changed | 10 | 5.91 us | 5.94 us | 1.004x | 5.78 us .. 6.08 us | 5.75 us .. 6.26 us | ok |
| branch replace one field changed (20 readers) | 10 | 200.53 us | 204.66 us | 1.021x | 198.35 us .. 207.53 us | 203.40 us .. 205.25 us | ok |
| branch plain one field changed (20 readers) | 10 | 8.98 us | 8.53 us | 0.949x | 8.68 us .. 9.21 us | 8.44 us .. 8.89 us | ok |
| branch replace all changed | 10 | 133.41 us | 136.11 us | 1.020x | 132.19 us .. 136.55 us | 132.13 us .. 137.97 us | ok |
| branch plain all changed | 10 | 15.94 us | 16.08 us | 1.008x | 15.72 us .. 16.47 us | 15.97 us .. 17.05 us | ok |
| branch replace all changed (20 readers) | 10 | 200.40 us | 206.17 us | 1.029x | 196.63 us .. 203.89 us | 201.65 us .. 212.71 us | ok |
| branch plain all changed (20 readers) | 10 | 28.48 us | 28.79 us | 1.011x | 28.17 us .. 29.60 us | 28.21 us .. 31.07 us | ok |

### n = 50000, set sub-computed (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 1.56 us | 1.54 us | 0.989x | 1.50 us .. 1.69 us | 1.49 us .. 2.48 us | ok |
| computed write + read in step | 10 | 1.96 us | 1.85 us | 0.941x | 1.70 us .. 2.08 us | 1.79 us .. 2.50 us | ok |
| computed switches sources in step | 10 | 3.08 us | 3.05 us | 0.990x | 2.96 us .. 3.25 us | 2.91 us .. 3.33 us | ok |
| computed chain x2 | 10 | 2.44 us | 2.39 us | 0.981x | 2.35 us .. 2.49 us | 2.34 us .. 2.65 us | ok |
| computed chain x3 | 10 | 2.67 us | 2.75 us | 1.030x | 2.65 us .. 2.85 us | 2.64 us .. 2.88 us | ok |

### n = 50000, set sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 0.71 us | 0.70 us | 0.990x | 0.66 us .. 0.80 us | 0.65 us .. 0.93 us | ok |
| element field | 10 | 1.31 us | 1.33 us | 1.018x | 1.27 us .. 1.55 us | 1.29 us .. 1.64 us | ok |
| push / pop | 10 | 13.13 us | 13.24 us | 1.008x | 12.76 us .. 14.32 us | 12.79 us .. 14.03 us | ok |
| map value | 10 | 1.60 us | 1.60 us | 1.002x | 1.52 us .. 1.62 us | 1.48 us .. 1.66 us | ok |
| set member | 10 | 4.28 us | 4.38 us | 1.024x | 4.14 us .. 4.65 us | 4.14 us .. 4.60 us | ok |
| set member (rotating) | 10 | 4.05 us | 4.07 us | 1.005x | 3.91 us .. 4.35 us | 3.94 us .. 4.25 us | ok |
| step without change | 10 | 0.26 us | 0.24 us | 0.911x | 0.25 us .. 0.35 us | 0.23 us .. 0.25 us | ok |
| insert at head | 10 | 21.11 us | 20.82 us | 0.986x | 20.66 us .. 22.07 us | 20.43 us .. 21.95 us | ok |
| move one element | 10 | 20.70 us | 20.79 us | 1.004x | 20.62 us .. 21.05 us | 20.58 us .. 21.00 us | ok |
| world creation | 10 | 224.6 ms | 221.8 ms | 0.988x | 218.5 ms .. 254.0 ms | 219.3 ms .. 231.3 ms | ok |

### n = 50000, set sub-mainsort (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list reverse | 10 | 435.41 us | 435.43 us | 1.000x | 428.77 us .. 444.21 us | 428.29 us .. 445.04 us | ok |
| list sort | 10 | 827.63 us | 841.32 us | 1.017x | 822.37 us .. 861.54 us | 819.48 us .. 973.95 us | ok |

### n = 50000, set sub-types8 (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x8 field write | 10 | 1.12 us | 1.13 us | 1.006x | 1.09 us .. 1.16 us | 1.08 us .. 1.20 us | ok |
| types x8 field read (100) | 10 | 4.92 us | 4.99 us | 1.014x | 4.59 us .. 5.95 us | 4.61 us .. 5.55 us | ok |
| types x8 create | 10 | 12.03 us | 12.22 us | 1.016x | 11.69 us .. 12.35 us | 11.99 us .. 12.66 us | ok |

### n = 50000, set types1 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x1 field write | 10 | 0.47 us | 0.45 us | 0.967x | 0.44 us .. 0.49 us | 0.44 us .. 0.51 us | ok |
| types x1 field read (100) | 10 | 1.32 us | 1.33 us | 1.006x | 1.30 us .. 1.36 us | 1.31 us .. 1.38 us | ok |
| types x1 create | 10 | 7.65 us | 7.80 us | 1.019x | 7.47 us .. 7.79 us | 7.57 us .. 8.56 us | ok |

### n = 50000, set types16 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x16 field write | 10 | 0.87 us | 0.88 us | 1.011x | 0.84 us .. 0.93 us | 0.85 us .. 1.05 us | ok |
| types x16 field read (100) | 10 | 5.43 us | 5.06 us | 0.931x | 4.74 us .. 5.67 us | 4.89 us .. 5.36 us | ok |
| types x16 create | 10 | 9.29 us | 9.43 us | 1.015x | 9.16 us .. 9.34 us | 9.35 us .. 9.70 us | ok |

### n = 50000, set types4 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x4 field write | 10 | 0.50 us | 0.49 us | 0.985x | 0.47 us .. 0.56 us | 0.47 us .. 0.51 us | ok |
| types x4 field read (100) | 10 | 1.59 us | 1.67 us | 1.048x | 1.57 us .. 1.62 us | 1.58 us .. 1.76 us | ok |
| types x4 create | 10 | 8.56 us | 8.65 us | 1.011x | 8.52 us .. 8.71 us | 8.52 us .. 8.78 us | ok |

### n = 50000, set types8 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x8 field write | 10 | 0.83 us | 0.82 us | 0.983x | 0.81 us .. 0.96 us | 0.79 us .. 0.85 us | ok |
| types x8 field read (100) | 10 | 5.71 us | 4.96 us | 0.870x | 4.74 us .. 6.01 us | 4.66 us .. 5.36 us | ok |
| types x8 create | 10 | 9.08 us | 9.22 us | 1.015x | 8.88 us .. 9.28 us | 9.07 us .. 10.07 us | ok |

## LOSSES (ratio above 1.05, ranges do not overlap)

none

## Gains (10 % or more, ranges do not overlap)

none

## Above 5 % with overlapping ranges (not a loss by the rule)

- n=0 rord-full-list (reorder) list full r=64 m=64 step no subscriber: 1.057x, 7.52 us -> 7.94 us
- n=0 rord-full-map (reorder) map full r=64 m=64 apply default: 1.218x, 19.90 us -> 24.24 us
- n=0 rord-list (reorder) list partial r=1024 m=1 apply default: 1.064x, 18.76 us -> 19.97 us
- n=0 rord-list (reorder) list partial r=1024 m=3 step default: 1.104x, 16.65 us -> 18.38 us
- n=0 rord-map (reorder) map partial r=64 m=3 apply default: 1.053x, 37.18 us -> 39.15 us
- n=0 rord-map (reorder) map partial r=64 m=8 apply default: 1.102x, 21.60 us -> 23.81 us
- n=0 rord-map (reorder) map partial r=1024 m=32 step no subscriber: 1.057x, 91.12 us -> 96.28 us
- n=0 rord-set (reorder) set partial r=1024 m=8 apply default: 1.159x, 64.26 us -> 74.47 us
- n=2000 apply (crafter) applyBatch map value: 1.057x, 4.76 us -> 5.03 us
- n=2000 inv-main (crafterInv) root field: 1.059x, 2.26 us -> 2.39 us
- n=2000 main (crafter) push / pop: 1.054x, 9.21 us -> 9.71 us
- n=2000 sub-main (crafterSub) root field: 1.058x, 0.55 us -> 0.58 us
- n=50000 inv-main (crafterInv) root field: 1.053x, 2.42 us -> 2.55 us

## Witnesses (before of this session against the reference figures; more than 10 % away voids the session)

- root field n=2000: before 0.46 us, reference 0.9 us, -49 % VOID?
- root field n=50000: before 0.50 us, reference 1.3 us, -61 % VOID?
- types x8 field write n=2000: before 0.82 us, reference 1.4 us, -41 % VOID?
- types x8 field write n=50000: before 0.83 us, reference 1.4 us, -41 % VOID?
