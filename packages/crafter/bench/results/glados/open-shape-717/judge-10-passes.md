# Judge: j10

Passes with both builds: 10. Rule: LOSS = median ratio above 1.05 and the ranges of the passes do not overlap; gain = ratio 0.90 or less without overlap.


### reorder bench, set rord-full-list (us; bytes and patch counts are plain numbers)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list full r=64 m=64 step no subscriber | 10 | 25.63 us | 29.74 us | 1.161x | 21.08 us .. 29.31 us | 19.25 us .. 60.92 us | slow? (ranges overlap) |
| list full r=64 m=64 step default | 10 | 21.64 us | 24.81 us | 1.146x | 17.21 us .. 31.65 us | 17.65 us .. 27.18 us | slow? (ranges overlap) |
| list full r=64 m=64 apply default | 10 | 43.63 us | 39.15 us | 0.897x | 35.43 us .. 56.40 us | 34.26 us .. 56.24 us | ok |
| list full r=64 m=64 bytes default | 10 | 628 | 628 | 1.000x | 628 .. 628 | 628 .. 628 | ok |
| list full r=1024 m=1024 step no subscriber | 10 | 50.81 us | 50.12 us | 0.986x | 46.27 us .. 66.31 us | 44.31 us .. 57.69 us | ok |
| list full r=1024 m=1024 step default | 10 | 103.18 us | 110.40 us | 1.070x | 91.44 us .. 111.92 us | 93.00 us .. 131.20 us | slow? (ranges overlap) |
| list full r=1024 m=1024 apply default | 10 | 324.22 us | 319.21 us | 0.985x | 307.68 us .. 341.49 us | 304.63 us .. 348.62 us | ok |
| list full r=1024 m=1024 bytes default | 10 | 10752 | 10752 | 1.000x | 10752 .. 10752 | 10752 .. 10752 | ok |
| list full r=6250 m=6250 step no subscriber | 10 | 254.47 us | 258.28 us | 1.015x | 229.15 us .. 328.92 us | 220.54 us .. 305.62 us | ok |
| list full r=6250 m=6250 step default | 10 | 699.07 us | 728.85 us | 1.043x | 661.61 us .. 765.31 us | 689.27 us .. 808.45 us | ok |
| list full r=6250 m=6250 apply default | 10 | 2.679 ms | 2.683 ms | 1.001x | 2.528 ms .. 2.982 ms | 2.483 ms .. 2.851 ms | ok |
| list full r=6250 m=6250 bytes default | 10 | 69488 | 69488 | 1.000x | 69488 .. 69488 | 69488 .. 69488 | ok |

### reorder bench, set rord-full-map (us; bytes and patch counts are plain numbers)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| map full r=64 m=64 step no subscriber | 10 | 170.70 us | 188.43 us | 1.104x | 123.41 us .. 314.28 us | 116.65 us .. 405.43 us | slow? (ranges overlap) |
| map full r=64 m=64 step default | 10 | 125.47 us | 138.84 us | 1.107x | 110.11 us .. 170.77 us | 107.77 us .. 185.69 us | slow? (ranges overlap) |
| map full r=64 m=64 apply default | 10 | 38.49 us | 73.99 us | 1.922x | 29.62 us .. 77.44 us | 34.03 us .. 85.28 us | slow? (ranges overlap) |
| map full r=64 m=64 bytes default | 10 | 417 | 417 | 1.000x | 417 .. 417 | 417 .. 417 | ok |
| map full r=1024 m=1024 step no subscriber | 10 | 1.126 ms | 1.258 ms | 1.117x | 1.014 ms .. 1.301 ms | 1.050 ms .. 1.402 ms | slow? (ranges overlap) |
| map full r=1024 m=1024 step default | 10 | 1.025 ms | 1.133 ms | 1.105x | 1.016 ms .. 1.065 ms | 1.021 ms .. 1.186 ms | slow? (ranges overlap) |
| map full r=1024 m=1024 apply default | 10 | 296.36 us | 302.98 us | 1.022x | 289.10 us .. 307.75 us | 278.09 us .. 335.95 us | ok |
| map full r=1024 m=1024 bytes default | 10 | 7125 | 7125 | 1.000x | 7125 .. 7125 | 7125 .. 7125 | ok |

### reorder bench, set rord-full-set (us; bytes and patch counts are plain numbers)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| set full r=64 m=64 step no subscriber | 10 | 90.85 us | 140.39 us | 1.545x | 58.75 us .. 195.75 us | 72.05 us .. 230.66 us | slow? (ranges overlap) |
| set full r=64 m=64 step default | 10 | 84.07 us | 97.67 us | 1.162x | 73.20 us .. 128.76 us | 77.69 us .. 111.19 us | slow? (ranges overlap) |
| set full r=64 m=64 apply default | 10 | 51.16 us | 42.60 us | 0.833x | 36.08 us .. 62.99 us | 34.10 us .. 74.55 us | ok |
| set full r=64 m=64 bytes default | 10 | 354 | 354 | 1.000x | 354 .. 354 | 354 .. 354 | ok |
| set full r=1024 m=1024 step no subscriber | 10 | 688.93 us | 693.86 us | 1.007x | 670.29 us .. 709.51 us | 669.23 us .. 746.47 us | ok |
| set full r=1024 m=1024 step default | 10 | 709.94 us | 716.03 us | 1.009x | 680.00 us .. 728.74 us | 709.13 us .. 886.56 us | ok |
| set full r=1024 m=1024 apply default | 10 | 312.50 us | 313.21 us | 1.002x | 305.64 us .. 335.96 us | 303.43 us .. 350.96 us | ok |
| set full r=1024 m=1024 bytes default | 10 | 6102 | 6102 | 1.000x | 6102 .. 6102 | 6102 .. 6102 | ok |

### reorder bench, set rord-list (us; bytes and patch counts are plain numbers)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list partial r=64 m=1 step no subscriber | 10 | 10.40 us | 9.92 us | 0.953x | 9.19 us .. 16.35 us | 9.33 us .. 16.14 us | ok |
| list partial r=64 m=1 step default | 10 | 47.97 us | 43.59 us | 0.909x | 41.40 us .. 61.03 us | 40.53 us .. 50.68 us | ok |
| list partial r=64 m=1 apply default | 10 | 42.70 us | 47.06 us | 1.102x | 36.88 us .. 56.02 us | 33.85 us .. 59.46 us | slow? (ranges overlap) |
| list partial r=64 m=1 bytes default | 10 | 126 | 126 | 1.000x | 126 .. 126 | 126 .. 126 | ok |
| list partial r=64 m=3 step no subscriber | 10 | 14.53 us | 15.65 us | 1.077x | 12.13 us .. 17.07 us | 12.52 us .. 17.38 us | slow? (ranges overlap) |
| list partial r=64 m=3 step default | 10 | 45.87 us | 47.13 us | 1.028x | 41.09 us .. 48.49 us | 42.04 us .. 52.27 us | ok |
| list partial r=64 m=3 apply default | 10 | 64.92 us | 64.64 us | 0.996x | 56.41 us .. 72.51 us | 57.68 us .. 72.33 us | ok |
| list partial r=64 m=3 bytes default | 10 | 249 | 249 | 1.000x | 249 .. 249 | 249 .. 249 | ok |
| list partial r=64 m=8 step no subscriber | 10 | 26.03 us | 25.48 us | 0.979x | 23.60 us .. 30.74 us | 20.68 us .. 30.63 us | ok |
| list partial r=64 m=8 step default | 10 | 24.20 us | 24.18 us | 0.999x | 20.27 us .. 26.55 us | 22.45 us .. 27.65 us | ok |
| list partial r=64 m=8 apply default | 10 | 51.00 us | 51.09 us | 1.002x | 44.78 us .. 55.35 us | 37.34 us .. 54.65 us | ok |
| list partial r=64 m=8 bytes default | 10 | 628 | 628 | 1.000x | 628 .. 628 | 628 .. 628 | ok |
| list partial r=64 m=32 step no subscriber | 10 | 44.57 us | 48.10 us | 1.079x | 41.11 us .. 66.49 us | 42.75 us .. 62.83 us | slow? (ranges overlap) |
| list partial r=64 m=32 step default | 10 | 32.39 us | 33.64 us | 1.039x | 29.45 us .. 34.24 us | 30.43 us .. 34.89 us | ok |
| list partial r=64 m=32 apply default | 10 | 34.80 us | 35.08 us | 1.008x | 29.81 us .. 51.22 us | 29.64 us .. 51.14 us | ok |
| list partial r=64 m=32 bytes default | 10 | 628 | 628 | 1.000x | 628 .. 628 | 628 .. 628 | ok |
| list partial r=64 m=64 step no subscriber | 10 | 69.12 us | 48.35 us | 0.700x | 36.96 us .. 72.66 us | 37.91 us .. 93.74 us | ok |
| list partial r=64 m=64 step default | 10 | 43.89 us | 45.06 us | 1.027x | 42.15 us .. 48.29 us | 41.96 us .. 48.01 us | ok |
| list partial r=64 m=64 apply default | 10 | 32.30 us | 30.84 us | 0.955x | 28.08 us .. 38.94 us | 29.24 us .. 37.98 us | ok |
| list partial r=64 m=64 bytes default | 10 | 628 | 628 | 1.000x | 628 .. 628 | 628 .. 628 | ok |
| list partial r=1024 m=1 step no subscriber | 10 | 11.22 us | 11.40 us | 1.016x | 9.74 us .. 12.21 us | 9.56 us .. 12.60 us | ok |
| list partial r=1024 m=1 step default | 10 | 35.56 us | 34.94 us | 0.983x | 23.77 us .. 49.81 us | 24.47 us .. 50.16 us | ok |
| list partial r=1024 m=1 apply default | 10 | 40.12 us | 39.81 us | 0.992x | 35.30 us .. 45.23 us | 38.01 us .. 44.98 us | ok |
| list partial r=1024 m=1 bytes default | 10 | 128 | 128 | 1.000x | 128 .. 128 | 128 .. 128 | ok |
| list partial r=1024 m=3 step no subscriber | 10 | 16.34 us | 19.26 us | 1.179x | 15.28 us .. 18.99 us | 16.10 us .. 22.21 us | slow? (ranges overlap) |
| list partial r=1024 m=3 step default | 10 | 46.80 us | 49.89 us | 1.066x | 39.02 us .. 51.31 us | 45.36 us .. 55.10 us | slow? (ranges overlap) |
| list partial r=1024 m=3 apply default | 10 | 64.62 us | 59.26 us | 0.917x | 53.94 us .. 74.33 us | 56.30 us .. 67.72 us | ok |
| list partial r=1024 m=3 bytes default | 10 | 255 | 255 | 1.000x | 255 .. 255 | 255 .. 255 | ok |
| list partial r=1024 m=8 step no subscriber | 10 | 40.82 us | 39.90 us | 0.977x | 29.32 us .. 45.85 us | 30.37 us .. 43.17 us | ok |
| list partial r=1024 m=8 step default | 10 | 110.14 us | 114.81 us | 1.042x | 101.51 us .. 166.05 us | 82.93 us .. 135.00 us | ok |
| list partial r=1024 m=8 apply default | 10 | 209.14 us | 227.69 us | 1.089x | 191.91 us .. 235.12 us | 191.72 us .. 259.62 us | slow? (ranges overlap) |
| list partial r=1024 m=8 bytes default | 10 | 1044 | 1044 | 1.000x | 1044 .. 1044 | 1044 .. 1044 | ok |
| list partial r=1024 m=32 step no subscriber | 10 | 90.77 us | 88.70 us | 0.977x | 85.45 us .. 189.69 us | 80.07 us .. 117.61 us | ok |
| list partial r=1024 m=32 step default | 10 | 340.53 us | 344.96 us | 1.013x | 285.29 us .. 447.08 us | 283.28 us .. 389.68 us | ok |
| list partial r=1024 m=32 apply default | 10 | 809.91 us | 838.83 us | 1.036x | 626.34 us .. 913.71 us | 732.00 us .. 864.31 us | ok |
| list partial r=1024 m=32 bytes default | 10 | 4241 | 4241 | 1.000x | 4241 .. 4241 | 4241 .. 4241 | ok |
| list partial r=1024 m=128 step no subscriber | 10 | 256.29 us | 257.12 us | 1.003x | 252.34 us .. 305.96 us | 245.61 us .. 283.88 us | ok |
| list partial r=1024 m=128 step default | 10 | 288.49 us | 297.74 us | 1.032x | 282.03 us .. 303.71 us | 288.98 us .. 339.21 us | ok |
| list partial r=1024 m=128 apply default | 10 | 334.77 us | 327.68 us | 0.979x | 328.35 us .. 530.24 us | 316.10 us .. 503.01 us | ok |
| list partial r=1024 m=128 bytes default | 10 | 10752 | 10752 | 1.000x | 10752 .. 10752 | 10752 .. 10752 | ok |
| list partial r=1024 m=1024 step no subscriber | 10 | 1.850 ms | 1.840 ms | 0.995x | 1.829 ms .. 2.914 ms | 1.835 ms .. 1.872 ms | ok |
| list partial r=1024 m=1024 step default | 10 | 1.913 ms | 1.911 ms | 0.999x | 1.898 ms .. 1.959 ms | 1.898 ms .. 1.936 ms | ok |
| list partial r=1024 m=1024 apply default | 10 | 305.54 us | 309.90 us | 1.014x | 298.25 us .. 333.06 us | 298.87 us .. 332.18 us | ok |
| list partial r=1024 m=1024 bytes default | 10 | 10752 | 10752 | 1.000x | 10752 .. 10752 | 10752 .. 10752 | ok |
| list partial r=6250 m=1 step no subscriber | 10 | 23.36 us | 23.21 us | 0.994x | 21.71 us .. 26.71 us | 21.98 us .. 25.60 us | ok |
| list partial r=6250 m=1 step default | 10 | 49.96 us | 49.56 us | 0.992x | 42.40 us .. 60.54 us | 44.13 us .. 61.27 us | ok |
| list partial r=6250 m=1 apply default | 10 | 33.03 us | 33.03 us | 1.000x | 32.59 us .. 33.63 us | 32.70 us .. 48.78 us | ok |
| list partial r=6250 m=1 bytes default | 10 | 128 | 128 | 1.000x | 128 .. 128 | 128 .. 128 | ok |
| list partial r=6250 m=3 step no subscriber | 10 | 35.29 us | 38.18 us | 1.082x | 33.62 us .. 41.62 us | 34.68 us .. 40.36 us | slow? (ranges overlap) |
| list partial r=6250 m=3 step default | 10 | 69.15 us | 69.02 us | 0.998x | 58.51 us .. 80.92 us | 61.63 us .. 83.11 us | ok |
| list partial r=6250 m=3 apply default | 10 | 57.52 us | 58.97 us | 1.025x | 54.30 us .. 69.11 us | 55.09 us .. 64.96 us | ok |
| list partial r=6250 m=3 bytes default | 10 | 255 | 255 | 1.000x | 255 .. 255 | 255 .. 255 | ok |
| list partial r=6250 m=8 step no subscriber | 10 | 118.18 us | 113.77 us | 0.963x | 110.12 us .. 127.13 us | 107.27 us .. 121.65 us | ok |
| list partial r=6250 m=8 step default | 10 | 188.89 us | 177.64 us | 0.940x | 164.95 us .. 218.64 us | 156.38 us .. 209.84 us | ok |
| list partial r=6250 m=8 apply default | 10 | 217.78 us | 236.98 us | 1.088x | 194.55 us .. 232.30 us | 226.89 us .. 255.80 us | slow? (ranges overlap) |
| list partial r=6250 m=8 bytes default | 10 | 1056 | 1056 | 1.000x | 1056 .. 1056 | 1056 .. 1056 | ok |
| list partial r=6250 m=32 step no subscriber | 10 | 390.16 us | 380.71 us | 0.976x | 367.42 us .. 413.94 us | 375.34 us .. 425.30 us | ok |
| list partial r=6250 m=32 step default | 10 | 627.67 us | 637.24 us | 1.015x | 584.09 us .. 704.88 us | 592.64 us .. 851.52 us | ok |
| list partial r=6250 m=32 apply default | 10 | 765.03 us | 800.04 us | 1.046x | 623.26 us .. 852.87 us | 625.68 us .. 866.81 us | ok |
| list partial r=6250 m=32 bytes default | 10 | 4301 | 4301 | 1.000x | 4301 .. 4301 | 4301 .. 4301 | ok |
| list partial r=6250 m=128 step no subscriber | 10 | 1.316 ms | 1.373 ms | 1.044x | 1.221 ms .. 1.462 ms | 1.208 ms .. 1.424 ms | ok |
| list partial r=6250 m=128 step default | 10 | 2.130 ms | 2.153 ms | 1.011x | 1.781 ms .. 3.006 ms | 2.085 ms .. 2.682 ms | ok |
| list partial r=6250 m=128 apply default | 10 | 1.359 ms | 1.286 ms | 0.946x | 1.257 ms .. 2.325 ms | 1.225 ms .. 1.494 ms | ok |
| list partial r=6250 m=128 bytes default | 10 | 17347 | 17347 | 1.000x | 17347 .. 17347 | 17347 .. 17347 | ok |
| list partial r=6250 m=1024 step no subscriber | 10 | 9.424 ms | 9.482 ms | 1.006x | 9.282 ms .. 9.567 ms | 9.274 ms .. 10.368 ms | ok |
| list partial r=6250 m=1024 step default | 10 | 9.985 ms | 9.928 ms | 0.994x | 9.821 ms .. 10.195 ms | 9.829 ms .. 10.167 ms | ok |
| list partial r=6250 m=1024 apply default | 10 | 2.703 ms | 2.604 ms | 0.963x | 2.541 ms .. 2.901 ms | 2.540 ms .. 2.774 ms | ok |
| list partial r=6250 m=1024 bytes default | 10 | 69488 | 69488 | 1.000x | 69488 .. 69488 | 69488 .. 69488 | ok |
| list partial r=6250 m=6250 step no subscriber | 10 | 56.655 ms | 56.822 ms | 1.003x | 56.377 ms .. 57.133 ms | 56.180 ms .. 57.418 ms | ok |
| list partial r=6250 m=6250 step default | 10 | 57.510 ms | 57.296 ms | 0.996x | 57.163 ms .. 58.716 ms | 56.706 ms .. 57.907 ms | ok |
| list partial r=6250 m=6250 apply default | 10 | 2.493 ms | 2.547 ms | 1.022x | 2.441 ms .. 2.728 ms | 2.461 ms .. 2.883 ms | ok |
| list partial r=6250 m=6250 bytes default | 10 | 69488 | 69488 | 1.000x | 69488 .. 69488 | 69488 .. 69488 | ok |

### reorder bench, set rord-map (us; bytes and patch counts are plain numbers)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| map partial r=64 m=1 step no subscriber | 10 | 28.81 us | 32.07 us | 1.113x | 25.42 us .. 37.57 us | 24.85 us .. 39.40 us | slow? (ranges overlap) |
| map partial r=64 m=1 step default | 10 | 63.55 us | 65.23 us | 1.026x | 50.09 us .. 71.18 us | 42.05 us .. 69.02 us | ok |
| map partial r=64 m=1 apply default | 10 | 43.66 us | 47.26 us | 1.083x | 35.06 us .. 69.76 us | 37.29 us .. 60.31 us | slow? (ranges overlap) |
| map partial r=64 m=1 bytes default | 10 | 119 | 119 | 1.000x | 119 .. 119 | 119 .. 119 | ok |
| map partial r=64 m=3 step no subscriber | 10 | 42.92 us | 44.17 us | 1.029x | 35.77 us .. 47.89 us | 40.43 us .. 48.47 us | ok |
| map partial r=64 m=3 step default | 10 | 72.67 us | 74.16 us | 1.021x | 64.30 us .. 82.87 us | 64.31 us .. 82.18 us | ok |
| map partial r=64 m=3 apply default | 10 | 81.30 us | 83.06 us | 1.022x | 76.55 us .. 96.67 us | 78.93 us .. 89.27 us | ok |
| map partial r=64 m=3 bytes default | 10 | 355 | 355 | 1.000x | 355 .. 355 | 355 .. 355 | ok |
| map partial r=64 m=8 step no subscriber | 10 | 76.44 us | 78.69 us | 1.030x | 73.21 us .. 86.76 us | 74.46 us .. 96.72 us | ok |
| map partial r=64 m=8 step default | 10 | 158.54 us | 126.77 us | 0.800x | 122.55 us .. 185.49 us | 110.89 us .. 165.49 us | ok |
| map partial r=64 m=8 apply default | 10 | 31.74 us | 38.78 us | 1.222x | 28.48 us .. 50.68 us | 35.01 us .. 50.15 us | slow? (ranges overlap) |
| map partial r=64 m=8 bytes default | 10 | 417 | 417 | 1.000x | 417 .. 417 | 417 .. 417 | ok |
| map partial r=64 m=32 step no subscriber | 10 | 224.66 us | 214.44 us | 0.954x | 205.94 us .. 235.97 us | 201.80 us .. 222.49 us | ok |
| map partial r=64 m=32 step default | 10 | 153.83 us | 155.07 us | 1.008x | 149.86 us .. 189.69 us | 152.55 us .. 176.42 us | ok |
| map partial r=64 m=32 apply default | 10 | 41.64 us | 42.85 us | 1.029x | 36.03 us .. 55.34 us | 36.82 us .. 67.71 us | ok |
| map partial r=64 m=32 bytes default | 10 | 417 | 417 | 1.000x | 417 .. 417 | 417 .. 417 | ok |
| map partial r=1024 m=1 step no subscriber | 10 | 77.00 us | 77.01 us | 1.000x | 75.69 us .. 80.74 us | 74.96 us .. 82.59 us | ok |
| map partial r=1024 m=1 step default | 10 | 104.00 us | 105.23 us | 1.012x | 90.07 us .. 121.32 us | 90.99 us .. 121.68 us | ok |
| map partial r=1024 m=1 apply default | 10 | 36.78 us | 36.27 us | 0.986x | 34.53 us .. 49.28 us | 33.17 us .. 43.37 us | ok |
| map partial r=1024 m=1 bytes default | 10 | 119 | 119 | 1.000x | 119 .. 119 | 119 .. 119 | ok |
| map partial r=1024 m=3 step no subscriber | 10 | 98.77 us | 100.44 us | 1.017x | 92.63 us .. 103.13 us | 94.03 us .. 102.40 us | ok |
| map partial r=1024 m=3 step default | 10 | 124.24 us | 125.51 us | 1.010x | 113.37 us .. 130.69 us | 115.78 us .. 137.41 us | ok |
| map partial r=1024 m=3 apply default | 10 | 88.14 us | 80.26 us | 0.911x | 79.85 us .. 106.40 us | 65.98 us .. 96.97 us | ok |
| map partial r=1024 m=3 bytes default | 10 | 361 | 361 | 1.000x | 361 .. 361 | 361 .. 361 | ok |
| map partial r=1024 m=8 step no subscriber | 10 | 121.30 us | 127.09 us | 1.048x | 113.03 us .. 156.90 us | 114.51 us .. 141.79 us | ok |
| map partial r=1024 m=8 step default | 10 | 189.66 us | 200.74 us | 1.058x | 157.91 us .. 202.72 us | 174.51 us .. 218.29 us | slow? (ranges overlap) |
| map partial r=1024 m=8 apply default | 10 | 195.87 us | 199.45 us | 1.018x | 171.02 us .. 266.69 us | 159.92 us .. 239.47 us | ok |
| map partial r=1024 m=8 bytes default | 10 | 966 | 966 | 1.000x | 966 .. 966 | 966 .. 966 | ok |
| map partial r=1024 m=32 step no subscriber | 10 | 294.31 us | 300.55 us | 1.021x | 279.82 us .. 341.67 us | 261.59 us .. 327.51 us | ok |
| map partial r=1024 m=32 step default | 10 | 441.65 us | 438.96 us | 0.994x | 365.21 us .. 535.54 us | 335.62 us .. 519.97 us | ok |
| map partial r=1024 m=32 apply default | 10 | 718.35 us | 751.30 us | 1.046x | 596.05 us .. 838.18 us | 614.09 us .. 990.76 us | ok |
| map partial r=1024 m=32 bytes default | 10 | 3902 | 3902 | 1.000x | 3902 .. 3902 | 3902 .. 3902 | ok |
| map partial r=1024 m=128 step no subscriber | 10 | 275.55 us | 289.01 us | 1.049x | 238.28 us .. 561.99 us | 244.05 us .. 537.03 us | ok |
| map partial r=1024 m=128 step default | 10 | 753.10 us | 663.53 us | 0.881x | 638.78 us .. 1.278 ms | 635.56 us .. 844.31 us | ok |
| map partial r=1024 m=128 apply default | 10 | 342.17 us | 319.01 us | 0.932x | 313.79 us .. 453.51 us | 306.24 us .. 337.63 us | ok |
| map partial r=1024 m=128 bytes default | 10 | 7125 | 7125 | 1.000x | 7125 .. 7125 | 7125 .. 7125 | ok |
| map partial r=6250 m=1 step no subscriber | 10 | 337.57 us | 334.06 us | 0.990x | 325.45 us .. 347.30 us | 324.30 us .. 355.29 us | ok |
| map partial r=6250 m=1 step default | 10 | 350.42 us | 361.08 us | 1.030x | 344.25 us .. 376.14 us | 349.01 us .. 378.69 us | ok |
| map partial r=6250 m=1 apply default | 10 | 34.49 us | 35.06 us | 1.016x | 33.84 us .. 37.09 us | 34.32 us .. 35.87 us | ok |
| map partial r=6250 m=1 bytes default | 10 | 119 | 119 | 1.000x | 119 .. 119 | 119 .. 119 | ok |
| map partial r=6250 m=3 step no subscriber | 10 | 378.92 us | 362.69 us | 0.957x | 352.32 us .. 435.24 us | 355.24 us .. 401.44 us | ok |
| map partial r=6250 m=3 step default | 10 | 404.59 us | 411.00 us | 1.016x | 380.72 us .. 463.49 us | 392.46 us .. 432.79 us | ok |
| map partial r=6250 m=3 apply default | 10 | 84.03 us | 80.24 us | 0.955x | 79.39 us .. 100.69 us | 79.37 us .. 93.29 us | ok |
| map partial r=6250 m=3 bytes default | 10 | 367 | 367 | 1.000x | 367 .. 367 | 367 .. 367 | ok |
| map partial r=6250 m=8 step no subscriber | 10 | 410.62 us | 434.60 us | 1.058x | 383.36 us .. 457.23 us | 423.67 us .. 495.42 us | slow? (ranges overlap) |
| map partial r=6250 m=8 step default | 10 | 459.07 us | 482.57 us | 1.051x | 426.88 us .. 530.16 us | 439.63 us .. 539.06 us | slow? (ranges overlap) |
| map partial r=6250 m=8 apply default | 10 | 215.98 us | 203.10 us | 0.940x | 190.60 us .. 229.54 us | 190.23 us .. 220.21 us | ok |
| map partial r=6250 m=8 bytes default | 10 | 984 | 984 | 1.000x | 984 .. 984 | 984 .. 984 | ok |
| map partial r=6250 m=32 step no subscriber | 10 | 533.23 us | 527.87 us | 0.990x | 513.20 us .. 576.11 us | 481.70 us .. 571.05 us | ok |
| map partial r=6250 m=32 step default | 10 | 834.12 us | 804.35 us | 0.964x | 721.72 us .. 881.71 us | 740.14 us .. 875.02 us | ok |
| map partial r=6250 m=32 apply default | 10 | 685.37 us | 686.91 us | 1.002x | 536.31 us .. 748.57 us | 507.34 us .. 806.37 us | ok |
| map partial r=6250 m=32 bytes default | 10 | 3995 | 3995 | 1.000x | 3995 .. 3995 | 3995 .. 3995 | ok |
| map partial r=6250 m=128 step no subscriber | 10 | 665.62 us | 687.74 us | 1.033x | 634.21 us .. 811.11 us | 637.91 us .. 792.73 us | ok |
| map partial r=6250 m=128 step default | 10 | 1.435 ms | 1.676 ms | 1.167x | 1.022 ms .. 1.812 ms | 1.046 ms .. 1.844 ms | slow? (ranges overlap) |
| map partial r=6250 m=128 apply default | 10 | 1.528 ms | 1.592 ms | 1.042x | 1.371 ms .. 2.002 ms | 1.260 ms .. 2.101 ms | ok |
| map partial r=6250 m=128 bytes default | 10 | 16090 | 16090 | 1.000x | 16090 .. 16090 | 16090 .. 16090 | ok |
| map partial r=6250 m=1024 step no subscriber | 10 | 2.240 ms | 2.235 ms | 0.998x | 2.138 ms .. 2.686 ms | 2.125 ms .. 2.532 ms | ok |
| map partial r=6250 m=1024 step default | 10 | 6.554 ms | 6.382 ms | 0.974x | 6.370 ms .. 7.082 ms | 6.313 ms .. 6.644 ms | ok |
| map partial r=6250 m=1024 apply default | 10 | 2.737 ms | 2.400 ms | 0.877x | 2.380 ms .. 2.964 ms | 2.370 ms .. 2.553 ms | ok |
| map partial r=6250 m=1024 bytes default | 10 | 48933 | 48933 | 1.000x | 48933 .. 48933 | 48933 .. 48933 | ok |

### reorder bench, set rord-set (us; bytes and patch counts are plain numbers)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| set partial r=64 m=1 step no subscriber | 10 | 23.52 us | 23.53 us | 1.001x | 22.24 us .. 27.38 us | 22.37 us .. 32.39 us | ok |
| set partial r=64 m=1 step default | 10 | 50.83 us | 55.06 us | 1.083x | 42.99 us .. 68.43 us | 42.03 us .. 68.99 us | slow? (ranges overlap) |
| set partial r=64 m=1 apply default | 10 | 41.28 us | 43.33 us | 1.050x | 37.03 us .. 61.34 us | 40.15 us .. 53.35 us | ok |
| set partial r=64 m=1 bytes default | 10 | 118 | 118 | 1.000x | 118 .. 118 | 118 .. 118 | ok |
| set partial r=64 m=3 step no subscriber | 10 | 32.71 us | 30.62 us | 0.936x | 27.29 us .. 41.64 us | 27.93 us .. 41.84 us | ok |
| set partial r=64 m=3 step default | 10 | 60.44 us | 62.53 us | 1.035x | 48.10 us .. 71.90 us | 54.60 us .. 73.49 us | ok |
| set partial r=64 m=3 apply default | 10 | 78.23 us | 80.57 us | 1.030x | 71.37 us .. 88.73 us | 69.94 us .. 91.62 us | ok |
| set partial r=64 m=3 bytes default | 10 | 352 | 352 | 1.000x | 352 .. 352 | 352 .. 352 | ok |
| set partial r=64 m=8 step no subscriber | 10 | 49.51 us | 51.13 us | 1.033x | 48.51 us .. 53.62 us | 45.18 us .. 55.02 us | ok |
| set partial r=64 m=8 step default | 10 | 89.34 us | 90.75 us | 1.016x | 85.14 us .. 97.59 us | 80.62 us .. 127.81 us | ok |
| set partial r=64 m=8 apply default | 10 | 45.42 us | 45.31 us | 0.998x | 43.33 us .. 47.21 us | 41.69 us .. 51.29 us | ok |
| set partial r=64 m=8 bytes default | 10 | 354 | 354 | 1.000x | 354 .. 354 | 354 .. 354 | ok |
| set partial r=64 m=32 step no subscriber | 10 | 103.80 us | 89.65 us | 0.864x | 49.88 us .. 123.38 us | 69.71 us .. 125.14 us | ok |
| set partial r=64 m=32 step default | 10 | 135.71 us | 118.94 us | 0.876x | 117.94 us .. 144.38 us | 115.62 us .. 144.54 us | ok |
| set partial r=64 m=32 apply default | 10 | 36.67 us | 34.54 us | 0.942x | 30.63 us .. 37.20 us | 30.59 us .. 37.35 us | ok |
| set partial r=64 m=32 bytes default | 10 | 354 | 354 | 1.000x | 354 .. 354 | 354 .. 354 | ok |
| set partial r=1024 m=1 step no subscriber | 10 | 68.89 us | 69.21 us | 1.005x | 67.13 us .. 70.34 us | 68.95 us .. 80.23 us | ok |
| set partial r=1024 m=1 step default | 10 | 92.91 us | 94.92 us | 1.022x | 88.30 us .. 96.29 us | 89.10 us .. 103.41 us | ok |
| set partial r=1024 m=1 apply default | 10 | 31.91 us | 32.46 us | 1.017x | 31.62 us .. 33.33 us | 31.57 us .. 37.31 us | ok |
| set partial r=1024 m=1 bytes default | 10 | 118 | 118 | 1.000x | 118 .. 118 | 118 .. 118 | ok |
| set partial r=1024 m=3 step no subscriber | 10 | 80.38 us | 81.29 us | 1.011x | 77.26 us .. 86.79 us | 78.64 us .. 85.68 us | ok |
| set partial r=1024 m=3 step default | 10 | 117.49 us | 125.09 us | 1.065x | 105.58 us .. 131.34 us | 110.83 us .. 141.93 us | slow? (ranges overlap) |
| set partial r=1024 m=3 apply default | 10 | 74.50 us | 78.08 us | 1.048x | 64.35 us .. 81.14 us | 73.31 us .. 85.00 us | ok |
| set partial r=1024 m=3 bytes default | 10 | 358 | 358 | 1.000x | 358 .. 358 | 358 .. 358 | ok |
| set partial r=1024 m=8 step no subscriber | 10 | 104.81 us | 105.10 us | 1.003x | 84.84 us .. 138.19 us | 81.83 us .. 131.17 us | ok |
| set partial r=1024 m=8 step default | 10 | 176.16 us | 147.43 us | 0.837x | 152.17 us .. 217.12 us | 133.75 us .. 168.16 us | ok |
| set partial r=1024 m=8 apply default | 10 | 182.43 us | 186.25 us | 1.021x | 174.86 us .. 221.64 us | 149.17 us .. 229.79 us | ok |
| set partial r=1024 m=8 bytes default | 10 | 958 | 958 | 1.000x | 958 .. 958 | 958 .. 958 | ok |
| set partial r=1024 m=32 step no subscriber | 10 | 228.89 us | 227.19 us | 0.993x | 224.17 us .. 242.36 us | 187.16 us .. 239.05 us | ok |
| set partial r=1024 m=32 step default | 10 | 285.57 us | 286.06 us | 1.002x | 273.19 us .. 295.39 us | 269.38 us .. 320.41 us | ok |
| set partial r=1024 m=32 apply default | 10 | 623.83 us | 641.79 us | 1.029x | 567.70 us .. 714.11 us | 568.92 us .. 768.15 us | ok |
| set partial r=1024 m=32 bytes default | 10 | 3870 | 3870 | 1.000x | 3870 .. 3870 | 3870 .. 3870 | ok |
| set partial r=1024 m=128 step no subscriber | 10 | 184.25 us | 231.57 us | 1.257x | 157.56 us .. 513.67 us | 159.81 us .. 374.82 us | slow? (ranges overlap) |
| set partial r=1024 m=128 step default | 10 | 600.33 us | 599.13 us | 0.998x | 570.69 us .. 954.86 us | 560.60 us .. 1.018 ms | ok |
| set partial r=1024 m=128 apply default | 10 | 336.76 us | 322.39 us | 0.957x | 313.88 us .. 377.48 us | 308.41 us .. 371.13 us | ok |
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
| applyBatch root field | 10 | 7.62 us | 8.21 us | 1.078x | 6.42 us .. 9.86 us | 6.69 us .. 11.29 us | slow? (ranges overlap) |
| applyBatch element field | 10 | 11.49 us | 11.04 us | 0.961x | 8.69 us .. 12.88 us | 7.95 us .. 14.03 us | ok |
| applyBatch push / pop | 10 | 29.94 us | 28.05 us | 0.937x | 27.95 us .. 31.31 us | 26.32 us .. 30.59 us | ok |
| applyBatch map value | 10 | 14.52 us | 15.94 us | 1.098x | 11.27 us .. 16.92 us | 14.45 us .. 16.47 us | slow? (ranges overlap) |
| applyBatch set member | 10 | 17.45 us | 16.18 us | 0.927x | 16.32 us .. 19.18 us | 15.43 us .. 18.33 us | ok |
| applyBatch set member (rotating) | 10 | 18.11 us | 17.10 us | 0.944x | 15.61 us .. 19.60 us | 15.07 us .. 19.16 us | ok |
| applyBatch insert at head | 10 | 29.26 us | 27.45 us | 0.938x | 26.53 us .. 32.55 us | 25.68 us .. 28.40 us | ok |
| applyBatch move one element | 10 | 27.05 us | 26.94 us | 0.996x | 24.78 us .. 29.39 us | 22.89 us .. 31.18 us | ok |

### n = 2000, set applysort (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| applyBatch list reverse | 10 | 81.20 us | 88.53 us | 1.090x | 60.81 us .. 115.57 us | 86.64 us .. 91.16 us | slow? (ranges overlap) |
| applyBatch list sort | 10 | 45.44 us | 46.78 us | 1.030x | 44.33 us .. 48.65 us | 45.36 us .. 47.71 us | ok |

### n = 2000, set branch (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 164.52 us | 163.22 us | 0.992x | 162.31 us .. 167.20 us | 160.37 us .. 164.25 us | ok |
| branch plain identical | 10 | 7.08 us | 7.11 us | 1.004x | 6.77 us .. 7.92 us | 6.78 us .. 8.04 us | ok |
| branch replace identical (20 readers) | 10 | 244.53 us | 244.97 us | 1.002x | 241.04 us .. 248.62 us | 242.33 us .. 249.47 us | ok |
| branch plain identical (20 readers) | 10 | 7.07 us | 7.29 us | 1.031x | 6.42 us .. 8.13 us | 6.56 us .. 7.81 us | ok |
| branch replace one field changed | 10 | 166.75 us | 167.81 us | 1.006x | 164.23 us .. 170.45 us | 164.95 us .. 171.16 us | ok |
| branch plain one field changed | 10 | 9.57 us | 9.67 us | 1.010x | 8.95 us .. 10.46 us | 9.09 us .. 11.08 us | ok |
| branch replace one field changed (20 readers) | 10 | 244.18 us | 245.76 us | 1.006x | 243.47 us .. 251.11 us | 242.77 us .. 248.79 us | ok |
| branch plain one field changed (20 readers) | 10 | 15.61 us | 15.70 us | 1.006x | 15.13 us .. 16.41 us | 14.78 us .. 17.03 us | ok |
| branch replace all changed | 10 | 167.70 us | 167.43 us | 0.998x | 166.02 us .. 169.88 us | 165.66 us .. 170.28 us | ok |
| branch plain all changed | 10 | 14.86 us | 15.30 us | 1.030x | 14.29 us .. 15.75 us | 14.50 us .. 16.44 us | ok |
| branch replace all changed (20 readers) | 10 | 247.53 us | 246.70 us | 0.997x | 244.92 us .. 248.60 us | 244.09 us .. 251.31 us | ok |
| branch plain all changed (20 readers) | 10 | 33.58 us | 34.78 us | 1.036x | 32.83 us .. 34.99 us | 33.35 us .. 35.55 us | ok |

### n = 2000, set branch-vs (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 162.11 us | 163.08 us | 1.006x | 160.56 us .. 165.60 us | 160.11 us .. 168.74 us | ok |
| branch plain identical | 10 | 7.01 us | 7.17 us | 1.022x | 6.51 us .. 7.41 us | 6.65 us .. 7.50 us | ok |
| branch replace identical (20 readers) | 10 | 244.18 us | 244.77 us | 1.002x | 242.39 us .. 249.51 us | 242.01 us .. 248.52 us | ok |
| branch plain identical (20 readers) | 10 | 7.21 us | 6.98 us | 0.968x | 6.57 us .. 7.62 us | 6.59 us .. 7.42 us | ok |
| branch replace one field changed | 10 | 164.48 us | 165.34 us | 1.005x | 163.23 us .. 165.90 us | 163.65 us .. 169.10 us | ok |
| branch plain one field changed | 10 | 9.86 us | 10.06 us | 1.020x | 9.02 us .. 10.54 us | 9.39 us .. 11.32 us | ok |
| branch replace one field changed (20 readers) | 10 | 245.80 us | 245.64 us | 0.999x | 241.09 us .. 249.51 us | 242.97 us .. 248.86 us | ok |
| branch plain one field changed (20 readers) | 10 | 16.05 us | 15.78 us | 0.983x | 15.45 us .. 16.56 us | 15.11 us .. 16.79 us | ok |
| branch replace all changed | 10 | 165.64 us | 166.69 us | 1.006x | 164.56 us .. 166.51 us | 163.40 us .. 170.90 us | ok |
| branch plain all changed | 10 | 15.07 us | 15.51 us | 1.029x | 14.29 us .. 15.64 us | 14.42 us .. 16.08 us | ok |
| branch replace all changed (20 readers) | 10 | 245.36 us | 247.04 us | 1.007x | 244.17 us .. 250.64 us | 243.50 us .. 248.85 us | ok |
| branch plain all changed (20 readers) | 10 | 33.96 us | 34.56 us | 1.018x | 33.40 us .. 37.35 us | 33.58 us .. 35.96 us | ok |

### n = 2000, set branch-vs (mobx)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 160.02 us | 157.88 us | 0.987x | 150.07 us .. 166.09 us | 154.23 us .. 164.44 us | ok |
| branch plain identical | 10 | 159.13 us | 158.54 us | 0.996x | 150.81 us .. 163.16 us | 155.63 us .. 163.04 us | ok |
| branch replace identical (20 readers) | 10 | 198.05 us | 199.17 us | 1.006x | 195.55 us .. 205.88 us | 195.46 us .. 202.96 us | ok |
| branch plain identical (20 readers) | 10 | 198.98 us | 198.75 us | 0.999x | 197.31 us .. 206.80 us | 194.50 us .. 201.89 us | ok |
| branch replace one field changed | 10 | 155.93 us | 155.44 us | 0.997x | 152.92 us .. 163.98 us | 151.84 us .. 158.75 us | ok |
| branch plain one field changed | 10 | 155.59 us | 155.51 us | 1.000x | 154.29 us .. 162.61 us | 152.25 us .. 157.86 us | ok |
| branch replace one field changed (20 readers) | 10 | 201.52 us | 200.39 us | 0.994x | 197.77 us .. 206.74 us | 195.40 us .. 204.51 us | ok |
| branch plain one field changed (20 readers) | 10 | 200.88 us | 199.98 us | 0.996x | 197.93 us .. 206.84 us | 194.72 us .. 204.89 us | ok |
| branch replace all changed | 10 | 158.28 us | 158.20 us | 0.999x | 156.72 us .. 165.07 us | 156.38 us .. 161.64 us | ok |
| branch plain all changed | 10 | 158.06 us | 158.06 us | 1.000x | 155.74 us .. 165.59 us | 154.26 us .. 160.15 us | ok |
| branch replace all changed (20 readers) | 10 | 203.48 us | 203.42 us | 1.000x | 201.20 us .. 209.10 us | 199.69 us .. 207.12 us | ok |
| branch plain all changed (20 readers) | 10 | 204.74 us | 203.37 us | 0.993x | 201.05 us .. 209.69 us | 199.06 us .. 206.09 us | ok |

### n = 2000, set co (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| custom signal | 10 | 3.93 us | 4.41 us | 1.124x | 3.74 us .. 4.42 us | 3.80 us .. 7.19 us | slow? (ranges overlap) |
| custom replace object | 10 | 7.18 us | 7.81 us | 1.087x | 7.03 us .. 8.49 us | 6.96 us .. 8.61 us | slow? (ranges overlap) |
| custom read (100) | 10 | 0.82 us | 0.83 us | 1.018x | 0.80 us .. 1.22 us | 0.79 us .. 0.87 us | ok |
| opaque write | 10 | 0.99 us | 1.01 us | 1.020x | 0.93 us .. 1.06 us | 0.91 us .. 1.06 us | ok |
| opaque read (100) | 10 | 2.52 us | 2.56 us | 1.018x | 2.51 us .. 2.72 us | 2.53 us .. 2.62 us | ok |

### n = 2000, set computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 2.66 us | 2.94 us | 1.106x | 2.49 us .. 3.29 us | 2.63 us .. 3.33 us | slow? (ranges overlap) |
| computed write + read in step | 10 | 3.83 us | 4.44 us | 1.160x | 3.60 us .. 5.79 us | 3.86 us .. 6.27 us | slow? (ranges overlap) |
| computed switches sources in step | 10 | 5.35 us | 5.79 us | 1.081x | 4.79 us .. 6.89 us | 4.93 us .. 7.11 us | slow? (ranges overlap) |
| computed chain x2 | 10 | 4.38 us | 4.32 us | 0.986x | 4.10 us .. 4.76 us | 4.09 us .. 4.80 us | ok |
| computed chain x3 | 10 | 4.99 us | 5.13 us | 1.028x | 4.59 us .. 6.30 us | 4.70 us .. 6.10 us | ok |

### n = 2000, set frozen (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| frozen write | 10 | 1.50 us | 1.63 us | 1.085x | 1.36 us .. 2.77 us | 1.53 us .. 3.25 us | slow? (ranges overlap) |
| frozen read (100) | 10 | 1.37 us | 1.35 us | 0.986x | 1.34 us .. 1.55 us | 1.32 us .. 1.41 us | ok |

### n = 2000, set inv-main (crafterInv)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 5.05 us | 4.52 us | 0.894x | 3.48 us .. 5.85 us | 2.33 us .. 6.36 us | ok |
| move one element | 10 | 20.84 us | 22.51 us | 1.080x | 19.19 us .. 24.25 us | 19.96 us .. 25.43 us | slow? (ranges overlap) |
| world creation | 10 | 24.3 ms | 25.0 ms | 1.028x | 21.6 ms .. 34.1 ms | 23.0 ms .. 27.6 ms | ok |

### n = 2000, set inv-sort (crafterInv)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list reverse | 10 | 84.15 us | 84.19 us | 1.001x | 78.78 us .. 96.06 us | 79.15 us .. 99.27 us | ok |

### n = 2000, set main (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 0.98 us | 1.04 us | 1.061x | 0.89 us .. 1.54 us | 0.96 us .. 1.66 us | slow? (ranges overlap) |
| element field | 10 | 1.39 us | 1.39 us | 0.998x | 1.28 us .. 1.87 us | 1.32 us .. 2.34 us | ok |
| push / pop | 10 | 16.14 us | 15.70 us | 0.973x | 14.77 us .. 21.16 us | 14.97 us .. 19.12 us | ok |
| map value | 10 | 1.57 us | 1.63 us | 1.039x | 1.40 us .. 2.30 us | 1.54 us .. 1.83 us | ok |
| set member | 10 | 4.96 us | 5.19 us | 1.047x | 4.62 us .. 5.55 us | 4.59 us .. 6.20 us | ok |
| set member (rotating) | 10 | 4.30 us | 4.44 us | 1.033x | 4.05 us .. 5.12 us | 4.03 us .. 5.00 us | ok |
| step without change | 10 | 0.50 us | 0.53 us | 1.053x | 0.48 us .. 0.57 us | 0.50 us .. 0.56 us | slow? (ranges overlap) |
| insert at head | 10 | 16.90 us | 20.47 us | 1.211x | 16.43 us .. 21.13 us | 15.93 us .. 21.69 us | slow? (ranges overlap) |
| move one element | 10 | 2.59 us | 2.59 us | 1.002x | 2.41 us .. 2.70 us | 2.49 us .. 2.69 us | ok |
| world creation | 10 | 27.0 ms | 27.5 ms | 1.016x | 21.6 ms .. 32.6 ms | 23.1 ms .. 33.3 ms | ok |

### n = 2000, set mainsort (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list reverse | 10 | 17.88 us | 18.88 us | 1.056x | 16.77 us .. 24.97 us | 16.64 us .. 25.55 us | slow? (ranges overlap) |
| list sort | 10 | 47.33 us | 54.49 us | 1.151x | 44.51 us .. 57.41 us | 45.79 us .. 70.77 us | slow? (ranges overlap) |

### n = 2000, set ref (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| reference write | 10 | 2.10 us | 2.07 us | 0.985x | 2.02 us .. 2.20 us | 1.97 us .. 2.16 us | ok |
| reference retarget | 10 | 3.79 us | 4.07 us | 1.074x | 3.30 us .. 4.21 us | 3.43 us .. 4.33 us | slow? (ranges overlap) |
| reference read (100) | 10 | 3.31 us | 3.30 us | 0.997x | 3.25 us .. 3.40 us | 3.26 us .. 3.38 us | ok |
| reference nullify (add target / delete target) | 10 | 14.18 us | 13.74 us | 0.969x | 12.70 us .. 18.16 us | 12.84 us .. 18.16 us | ok |
| person add / delete (no reference) | 10 | 10.30 us | 10.53 us | 1.022x | 9.96 us .. 10.70 us | 9.95 us .. 11.64 us | ok |

### n = 2000, set sub-branch (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 180.84 us | 187.22 us | 1.035x | 177.75 us .. 185.67 us | 183.15 us .. 192.39 us | ok |
| branch plain identical | 10 | 7.12 us | 7.95 us | 1.116x | 6.85 us .. 7.57 us | 6.95 us .. 8.33 us | slow? (ranges overlap) |
| branch replace identical (20 readers) | 10 | 262.83 us | 268.19 us | 1.020x | 258.87 us .. 266.52 us | 264.85 us .. 275.57 us | ok |
| branch plain identical (20 readers) | 10 | 6.97 us | 7.39 us | 1.061x | 6.28 us .. 7.58 us | 6.64 us .. 8.30 us | slow? (ranges overlap) |
| branch replace one field changed | 10 | 184.03 us | 194.64 us | 1.058x | 181.82 us .. 190.20 us | 190.51 us .. 198.67 us | LOSS |
| branch plain one field changed | 10 | 11.80 us | 11.86 us | 1.006x | 10.97 us .. 12.38 us | 11.38 us .. 12.70 us | ok |
| branch replace one field changed (20 readers) | 10 | 260.94 us | 270.33 us | 1.036x | 259.27 us .. 265.11 us | 264.98 us .. 275.21 us | ok |
| branch plain one field changed (20 readers) | 10 | 16.62 us | 16.59 us | 0.998x | 15.51 us .. 18.10 us | 15.99 us .. 18.47 us | ok |
| branch replace all changed | 10 | 186.01 us | 193.87 us | 1.042x | 181.97 us .. 189.26 us | 189.85 us .. 199.21 us | ok |
| branch plain all changed | 10 | 23.87 us | 24.17 us | 1.013x | 22.98 us .. 24.84 us | 23.19 us .. 24.98 us | ok |
| branch replace all changed (20 readers) | 10 | 265.99 us | 271.98 us | 1.023x | 260.19 us .. 267.66 us | 267.90 us .. 278.18 us | ok |
| branch plain all changed (20 readers) | 10 | 44.87 us | 45.14 us | 1.006x | 44.38 us .. 46.65 us | 44.59 us .. 47.09 us | ok |

### n = 2000, set sub-computed (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 3.11 us | 3.15 us | 1.015x | 3.00 us .. 3.56 us | 3.06 us .. 4.52 us | ok |
| computed write + read in step | 10 | 4.50 us | 4.54 us | 1.009x | 4.36 us .. 6.41 us | 4.36 us .. 6.80 us | ok |
| computed switches sources in step | 10 | 8.03 us | 6.12 us | 0.762x | 5.99 us .. 8.20 us | 5.95 us .. 8.18 us | ok |
| computed chain x2 | 10 | 4.75 us | 4.91 us | 1.033x | 4.53 us .. 6.54 us | 4.64 us .. 5.19 us | ok |
| computed chain x3 | 10 | 5.52 us | 5.74 us | 1.040x | 5.09 us .. 6.35 us | 5.29 us .. 6.94 us | ok |

### n = 2000, set sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 1.22 us | 1.23 us | 1.007x | 1.10 us .. 1.32 us | 1.17 us .. 1.39 us | ok |
| element field | 10 | 2.46 us | 2.60 us | 1.055x | 2.43 us .. 4.62 us | 2.47 us .. 3.17 us | slow? (ranges overlap) |
| push / pop | 10 | 24.06 us | 24.73 us | 1.028x | 21.22 us .. 25.59 us | 22.06 us .. 27.95 us | ok |
| map value | 10 | 2.73 us | 2.68 us | 0.981x | 2.60 us .. 2.81 us | 2.59 us .. 2.90 us | ok |
| set member | 10 | 8.98 us | 9.53 us | 1.060x | 8.25 us .. 10.20 us | 8.29 us .. 12.29 us | slow? (ranges overlap) |
| set member (rotating) | 10 | 8.95 us | 9.44 us | 1.054x | 7.40 us .. 10.58 us | 7.71 us .. 11.12 us | slow? (ranges overlap) |
| step without change | 10 | 0.59 us | 0.64 us | 1.080x | 0.54 us .. 0.66 us | 0.57 us .. 0.73 us | slow? (ranges overlap) |
| insert at head | 10 | 25.89 us | 27.82 us | 1.074x | 24.66 us .. 28.41 us | 23.90 us .. 29.42 us | slow? (ranges overlap) |
| move one element | 10 | 15.63 us | 15.40 us | 0.986x | 15.06 us .. 15.95 us | 14.78 us .. 16.08 us | ok |
| world creation | 10 | 23.7 ms | 23.4 ms | 0.987x | 22.0 ms .. 26.3 ms | 22.6 ms .. 31.8 ms | ok |

### n = 2000, set sub-mainsort (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list reverse | 10 | 36.75 us | 38.52 us | 1.048x | 34.46 us .. 55.07 us | 35.45 us .. 56.74 us | ok |
| list sort | 10 | 67.24 us | 66.16 us | 0.984x | 63.52 us .. 78.65 us | 61.88 us .. 80.06 us | ok |

### n = 2000, set sub-types8 (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x8 field write | 10 | 2.07 us | 2.06 us | 0.998x | 1.98 us .. 2.24 us | 2.00 us .. 2.20 us | ok |
| types x8 field read (100) | 10 | 7.02 us | 7.13 us | 1.016x | 6.88 us .. 7.62 us | 7.06 us .. 7.58 us | ok |
| types x8 create | 10 | 22.37 us | 24.22 us | 1.082x | 21.02 us .. 30.05 us | 23.79 us .. 27.32 us | slow? (ranges overlap) |

### n = 2000, set types1 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x1 field write | 10 | 1.05 us | 1.32 us | 1.256x | 0.83 us .. 1.57 us | 0.96 us .. 1.69 us | slow? (ranges overlap) |
| types x1 field read (100) | 10 | 2.42 us | 2.43 us | 1.007x | 2.33 us .. 2.68 us | 2.35 us .. 2.63 us | ok |
| types x1 create | 10 | 13.31 us | 14.03 us | 1.054x | 12.99 us .. 14.67 us | 13.01 us .. 15.03 us | slow? (ranges overlap) |

### n = 2000, set types16 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x16 field write | 10 | 1.51 us | 1.65 us | 1.094x | 1.40 us .. 2.96 us | 1.44 us .. 3.24 us | slow? (ranges overlap) |
| types x16 field read (100) | 10 | 7.21 us | 7.18 us | 0.996x | 6.88 us .. 7.48 us | 6.93 us .. 7.44 us | ok |
| types x16 create | 10 | 15.90 us | 16.39 us | 1.031x | 15.53 us .. 17.11 us | 15.62 us .. 18.82 us | ok |

### n = 2000, set types4 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x4 field write | 10 | 1.05 us | 1.12 us | 1.073x | 0.91 us .. 1.40 us | 0.90 us .. 1.77 us | slow? (ranges overlap) |
| types x4 field read (100) | 10 | 2.52 us | 2.54 us | 1.010x | 2.48 us .. 2.64 us | 2.49 us .. 2.78 us | ok |
| types x4 create | 10 | 15.89 us | 14.95 us | 0.941x | 14.78 us .. 16.53 us | 14.61 us .. 16.19 us | ok |

### n = 2000, set types8 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x8 field write | 10 | 1.42 us | 1.42 us | 0.996x | 1.31 us .. 2.92 us | 1.37 us .. 3.08 us | ok |
| types x8 field read (100) | 10 | 7.02 us | 7.27 us | 1.035x | 6.87 us .. 7.39 us | 6.84 us .. 7.64 us | ok |
| types x8 create | 10 | 15.98 us | 15.53 us | 0.972x | 14.97 us .. 16.89 us | 15.21 us .. 17.00 us | ok |

### n = 50000, set apply (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| applyBatch root field | 10 | 8.55 us | 9.45 us | 1.105x | 6.94 us .. 10.24 us | 7.07 us .. 11.42 us | slow? (ranges overlap) |
| applyBatch element field | 10 | 12.32 us | 12.12 us | 0.984x | 9.12 us .. 13.43 us | 10.26 us .. 13.77 us | ok |
| applyBatch push / pop | 10 | 30.64 us | 29.20 us | 0.953x | 27.76 us .. 32.57 us | 27.32 us .. 30.31 us | ok |
| applyBatch map value | 10 | 15.11 us | 13.98 us | 0.925x | 11.73 us .. 15.95 us | 12.44 us .. 18.13 us | ok |
| applyBatch set member | 10 | 17.23 us | 18.02 us | 1.046x | 15.96 us .. 19.32 us | 15.22 us .. 19.78 us | ok |
| applyBatch set member (rotating) | 10 | 17.59 us | 17.27 us | 0.982x | 16.72 us .. 19.77 us | 16.39 us .. 18.95 us | ok |
| applyBatch insert at head | 10 | 28.76 us | 29.20 us | 1.015x | 27.65 us .. 30.37 us | 27.48 us .. 31.90 us | ok |
| applyBatch move one element | 10 | 29.84 us | 28.30 us | 0.948x | 25.79 us .. 31.10 us | 26.36 us .. 32.81 us | ok |

### n = 50000, set applysort (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| applyBatch list reverse | 10 | 1.285 ms | 1.280 ms | 0.996x | 1.196 ms .. 1.298 ms | 1.215 ms .. 1.388 ms | ok |
| applyBatch list sort | 10 | 1.306 ms | 1.335 ms | 1.022x | 1.263 ms .. 1.377 ms | 1.255 ms .. 1.358 ms | ok |

### n = 50000, set branch (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 165.54 us | 166.81 us | 1.008x | 162.63 us .. 167.81 us | 165.69 us .. 169.54 us | ok |
| branch plain identical | 10 | 7.85 us | 7.73 us | 0.985x | 7.24 us .. 8.67 us | 7.21 us .. 8.58 us | ok |
| branch replace identical (20 readers) | 10 | 246.04 us | 247.98 us | 1.008x | 242.72 us .. 249.58 us | 244.33 us .. 250.09 us | ok |
| branch plain identical (20 readers) | 10 | 7.70 us | 7.92 us | 1.029x | 6.99 us .. 8.22 us | 7.28 us .. 8.34 us | ok |
| branch replace one field changed | 10 | 169.55 us | 170.86 us | 1.008x | 166.87 us .. 171.84 us | 167.56 us .. 173.04 us | ok |
| branch plain one field changed | 10 | 10.24 us | 10.42 us | 1.017x | 9.67 us .. 10.46 us | 9.79 us .. 11.25 us | ok |
| branch replace one field changed (20 readers) | 10 | 246.97 us | 247.70 us | 1.003x | 243.73 us .. 252.09 us | 245.96 us .. 250.76 us | ok |
| branch plain one field changed (20 readers) | 10 | 16.17 us | 16.46 us | 1.018x | 15.61 us .. 16.96 us | 15.93 us .. 17.92 us | ok |
| branch replace all changed | 10 | 171.60 us | 171.55 us | 1.000x | 168.14 us .. 174.94 us | 169.34 us .. 173.69 us | ok |
| branch plain all changed | 10 | 15.81 us | 15.76 us | 0.997x | 14.83 us .. 16.54 us | 14.93 us .. 16.77 us | ok |
| branch replace all changed (20 readers) | 10 | 249.19 us | 250.25 us | 1.004x | 243.63 us .. 251.32 us | 247.30 us .. 252.87 us | ok |
| branch plain all changed (20 readers) | 10 | 35.09 us | 35.19 us | 1.003x | 34.67 us .. 42.68 us | 34.60 us .. 38.71 us | ok |

### n = 50000, set branch-vs (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 168.56 us | 170.30 us | 1.010x | 166.13 us .. 172.87 us | 166.46 us .. 173.10 us | ok |
| branch plain identical | 10 | 9.36 us | 9.74 us | 1.041x | 9.02 us .. 9.98 us | 9.12 us .. 10.24 us | ok |
| branch replace identical (20 readers) | 10 | 250.42 us | 252.16 us | 1.007x | 247.61 us .. 256.25 us | 251.10 us .. 254.75 us | ok |
| branch plain identical (20 readers) | 10 | 9.82 us | 9.78 us | 0.996x | 9.61 us .. 10.55 us | 9.41 us .. 10.08 us | ok |
| branch replace one field changed | 10 | 169.81 us | 171.67 us | 1.011x | 166.44 us .. 172.28 us | 167.94 us .. 174.23 us | ok |
| branch plain one field changed | 10 | 12.22 us | 12.55 us | 1.026x | 11.34 us .. 12.66 us | 12.23 us .. 13.03 us | ok |
| branch replace one field changed (20 readers) | 10 | 250.76 us | 250.66 us | 1.000x | 247.23 us .. 253.26 us | 248.85 us .. 255.72 us | ok |
| branch plain one field changed (20 readers) | 10 | 19.32 us | 18.92 us | 0.979x | 18.70 us .. 20.10 us | 18.07 us .. 19.64 us | ok |
| branch replace all changed | 10 | 172.52 us | 172.01 us | 0.997x | 168.72 us .. 173.91 us | 170.19 us .. 173.29 us | ok |
| branch plain all changed | 10 | 17.35 us | 17.62 us | 1.016x | 16.67 us .. 18.24 us | 16.67 us .. 18.59 us | ok |
| branch replace all changed (20 readers) | 10 | 252.21 us | 253.49 us | 1.005x | 247.16 us .. 254.56 us | 249.78 us .. 257.98 us | ok |
| branch plain all changed (20 readers) | 10 | 36.89 us | 37.38 us | 1.013x | 35.97 us .. 36.99 us | 36.39 us .. 38.42 us | ok |

### n = 50000, set branch-vs (mobx)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 163.66 us | 169.73 us | 1.037x | 162.69 us .. 177.05 us | 158.20 us .. 174.71 us | ok |
| branch plain identical | 10 | 164.31 us | 168.04 us | 1.023x | 162.73 us .. 174.87 us | 159.54 us .. 175.36 us | ok |
| branch replace identical (20 readers) | 10 | 213.74 us | 210.35 us | 0.984x | 207.70 us .. 220.58 us | 200.54 us .. 216.90 us | ok |
| branch plain identical (20 readers) | 10 | 216.32 us | 214.52 us | 0.992x | 212.60 us .. 223.79 us | 205.18 us .. 222.12 us | ok |
| branch replace one field changed | 10 | 170.89 us | 168.18 us | 0.984x | 165.07 us .. 178.72 us | 158.05 us .. 176.74 us | ok |
| branch plain one field changed | 10 | 169.92 us | 167.99 us | 0.989x | 165.51 us .. 177.70 us | 156.92 us .. 173.83 us | ok |
| branch replace one field changed (20 readers) | 10 | 215.33 us | 214.32 us | 0.995x | 208.77 us .. 223.34 us | 203.47 us .. 220.79 us | ok |
| branch plain one field changed (20 readers) | 10 | 216.13 us | 216.89 us | 1.004x | 209.48 us .. 221.49 us | 205.74 us .. 223.41 us | ok |
| branch replace all changed | 10 | 171.35 us | 169.90 us | 0.992x | 165.80 us .. 176.74 us | 161.69 us .. 176.83 us | ok |
| branch plain all changed | 10 | 171.07 us | 170.92 us | 0.999x | 166.92 us .. 177.49 us | 159.91 us .. 175.91 us | ok |
| branch replace all changed (20 readers) | 10 | 217.29 us | 217.26 us | 1.000x | 213.71 us .. 224.72 us | 206.89 us .. 222.67 us | ok |
| branch plain all changed (20 readers) | 10 | 219.79 us | 215.09 us | 0.979x | 213.46 us .. 223.96 us | 206.76 us .. 222.46 us | ok |

### n = 50000, set co (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| custom signal | 10 | 4.05 us | 4.05 us | 1.001x | 3.86 us .. 4.39 us | 3.73 us .. 4.24 us | ok |
| custom replace object | 10 | 7.08 us | 7.29 us | 1.030x | 6.93 us .. 8.46 us | 6.97 us .. 8.60 us | ok |
| custom read (100) | 10 | 0.81 us | 0.82 us | 1.013x | 0.78 us .. 0.87 us | 0.78 us .. 0.88 us | ok |
| opaque write | 10 | 1.02 us | 1.02 us | 1.000x | 0.93 us .. 1.14 us | 0.95 us .. 1.08 us | ok |
| opaque read (100) | 10 | 2.52 us | 2.53 us | 1.004x | 2.50 us .. 2.55 us | 2.47 us .. 2.59 us | ok |

### n = 50000, set computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 3.26 us | 3.39 us | 1.040x | 3.16 us .. 4.05 us | 3.22 us .. 3.51 us | ok |
| computed write + read in step | 10 | 4.49 us | 4.62 us | 1.029x | 4.19 us .. 6.34 us | 4.36 us .. 6.23 us | ok |
| computed switches sources in step | 10 | 6.11 us | 5.67 us | 0.929x | 5.32 us .. 7.72 us | 5.38 us .. 7.72 us | ok |
| computed chain x2 | 10 | 5.14 us | 5.08 us | 0.989x | 4.67 us .. 6.14 us | 4.86 us .. 5.63 us | ok |
| computed chain x3 | 10 | 5.66 us | 5.57 us | 0.985x | 5.23 us .. 6.96 us | 5.36 us .. 6.70 us | ok |

### n = 50000, set frozen (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| frozen write | 10 | 1.40 us | 1.59 us | 1.132x | 1.34 us .. 1.45 us | 1.53 us .. 1.69 us | LOSS |
| frozen read (100) | 10 | 1.37 us | 1.37 us | 1.003x | 1.32 us .. 1.42 us | 1.33 us .. 1.41 us | ok |

### n = 50000, set inv-main (crafterInv)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 6.01 us | 5.24 us | 0.872x | 4.96 us .. 7.79 us | 4.94 us .. 6.11 us | ok |
| move one element | 10 | 39.19 us | 40.96 us | 1.045x | 37.17 us .. 42.03 us | 38.66 us .. 46.37 us | ok |
| world creation | 10 | 303.0 ms | 305.6 ms | 1.009x | 299.9 ms .. 314.1 ms | 297.2 ms .. 315.5 ms | ok |

### n = 50000, set inv-sort (crafterInv)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list reverse | 10 | 1.884 ms | 1.866 ms | 0.990x | 1.778 ms .. 1.976 ms | 1.831 ms .. 2.052 ms | ok |

### n = 50000, set main (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 1.41 us | 1.46 us | 1.031x | 1.26 us .. 1.47 us | 1.36 us .. 1.52 us | ok |
| element field | 10 | 2.24 us | 2.30 us | 1.028x | 2.08 us .. 2.37 us | 2.16 us .. 2.49 us | ok |
| push / pop | 10 | 15.85 us | 16.37 us | 1.033x | 15.55 us .. 19.56 us | 15.68 us .. 21.35 us | ok |
| map value | 10 | 2.44 us | 2.40 us | 0.988x | 2.33 us .. 2.67 us | 2.32 us .. 2.44 us | ok |
| set member | 10 | 5.93 us | 6.29 us | 1.060x | 5.49 us .. 8.85 us | 5.43 us .. 7.15 us | slow? (ranges overlap) |
| set member (rotating) | 10 | 5.00 us | 5.40 us | 1.081x | 4.92 us .. 5.54 us | 4.97 us .. 6.89 us | slow? (ranges overlap) |
| step without change | 10 | 0.50 us | 0.55 us | 1.091x | 0.48 us .. 0.70 us | 0.52 us .. 0.63 us | slow? (ranges overlap) |
| insert at head | 10 | 27.37 us | 29.03 us | 1.060x | 26.42 us .. 31.35 us | 26.39 us .. 31.51 us | slow? (ranges overlap) |
| move one element | 10 | 22.59 us | 22.51 us | 0.996x | 20.95 us .. 24.06 us | 21.16 us .. 23.26 us | ok |
| world creation | 10 | 304.7 ms | 304.2 ms | 0.998x | 300.4 ms .. 338.3 ms | 302.3 ms .. 313.5 ms | ok |

### n = 50000, set mainsort (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list reverse | 10 | 363.55 us | 354.10 us | 0.974x | 347.03 us .. 373.01 us | 349.92 us .. 367.81 us | ok |
| list sort | 10 | 1.208 ms | 1.196 ms | 0.990x | 1.185 ms .. 1.279 ms | 1.177 ms .. 1.306 ms | ok |

### n = 50000, set ref (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| reference write | 10 | 2.01 us | 2.07 us | 1.028x | 1.91 us .. 2.22 us | 1.96 us .. 2.26 us | ok |
| reference retarget | 10 | 3.61 us | 3.80 us | 1.051x | 3.31 us .. 4.34 us | 3.42 us .. 4.30 us | slow? (ranges overlap) |
| reference read (100) | 10 | 3.29 us | 3.31 us | 1.007x | 3.26 us .. 3.40 us | 3.25 us .. 3.46 us | ok |
| reference nullify (add target / delete target) | 10 | 13.62 us | 14.47 us | 1.063x | 12.70 us .. 19.29 us | 12.76 us .. 18.10 us | slow? (ranges overlap) |
| person add / delete (no reference) | 10 | 10.14 us | 10.49 us | 1.035x | 9.90 us .. 15.17 us | 9.70 us .. 15.08 us | ok |

### n = 50000, set sub-branch (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 10 | 182.30 us | 188.89 us | 1.036x | 181.50 us .. 184.37 us | 184.18 us .. 191.84 us | ok |
| branch plain identical | 10 | 7.69 us | 7.89 us | 1.026x | 7.26 us .. 8.31 us | 7.44 us .. 8.81 us | ok |
| branch replace identical (20 readers) | 10 | 263.62 us | 271.20 us | 1.029x | 259.00 us .. 267.58 us | 269.23 us .. 275.08 us | ok |
| branch plain identical (20 readers) | 10 | 7.74 us | 7.89 us | 1.020x | 7.61 us .. 8.91 us | 7.20 us .. 8.40 us | ok |
| branch replace one field changed | 10 | 185.55 us | 197.44 us | 1.064x | 182.71 us .. 190.50 us | 193.26 us .. 198.70 us | LOSS |
| branch plain one field changed | 10 | 11.97 us | 12.65 us | 1.057x | 11.39 us .. 12.98 us | 11.98 us .. 13.10 us | slow? (ranges overlap) |
| branch replace one field changed (20 readers) | 10 | 263.68 us | 271.75 us | 1.031x | 258.69 us .. 267.92 us | 267.43 us .. 276.52 us | ok |
| branch plain one field changed (20 readers) | 10 | 16.79 us | 17.44 us | 1.039x | 16.49 us .. 17.70 us | 16.48 us .. 19.05 us | ok |
| branch replace all changed | 10 | 186.49 us | 195.08 us | 1.046x | 184.85 us .. 188.77 us | 189.88 us .. 198.91 us | ok |
| branch plain all changed | 10 | 24.74 us | 25.27 us | 1.021x | 23.76 us .. 25.26 us | 24.78 us .. 25.83 us | ok |
| branch replace all changed (20 readers) | 10 | 266.11 us | 275.02 us | 1.033x | 262.94 us .. 269.72 us | 272.88 us .. 282.25 us | ok |
| branch plain all changed (20 readers) | 10 | 45.57 us | 46.19 us | 1.014x | 45.27 us .. 46.10 us | 45.73 us .. 46.77 us | ok |

### n = 50000, set sub-computed (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 3.88 us | 3.90 us | 1.008x | 3.72 us .. 3.94 us | 3.80 us .. 4.59 us | ok |
| computed write + read in step | 10 | 5.14 us | 5.46 us | 1.061x | 4.92 us .. 6.98 us | 5.20 us .. 6.80 us | slow? (ranges overlap) |
| computed switches sources in step | 10 | 6.91 us | 6.88 us | 0.995x | 6.70 us .. 8.58 us | 6.61 us .. 8.92 us | ok |
| computed chain x2 | 10 | 5.42 us | 5.73 us | 1.057x | 5.25 us .. 5.68 us | 5.26 us .. 6.02 us | slow? (ranges overlap) |
| computed chain x3 | 10 | 6.35 us | 6.01 us | 0.946x | 5.76 us .. 7.73 us | 5.82 us .. 6.40 us | ok |

### n = 50000, set sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 1.74 us | 1.84 us | 1.055x | 1.61 us .. 1.87 us | 1.71 us .. 1.92 us | slow? (ranges overlap) |
| element field | 10 | 3.23 us | 3.41 us | 1.054x | 3.13 us .. 3.37 us | 3.31 us .. 4.44 us | slow? (ranges overlap) |
| push / pop | 10 | 25.35 us | 26.64 us | 1.051x | 22.71 us .. 26.25 us | 23.18 us .. 27.76 us | slow? (ranges overlap) |
| map value | 10 | 3.46 us | 3.51 us | 1.016x | 3.37 us .. 3.58 us | 3.42 us .. 4.58 us | ok |
| set member | 10 | 9.48 us | 10.04 us | 1.060x | 8.94 us .. 10.77 us | 9.09 us .. 13.62 us | slow? (ranges overlap) |
| set member (rotating) | 10 | 8.77 us | 9.67 us | 1.103x | 8.06 us .. 10.09 us | 8.28 us .. 11.37 us | slow? (ranges overlap) |
| step without change | 10 | 0.60 us | 0.64 us | 1.068x | 0.53 us .. 0.65 us | 0.59 us .. 0.71 us | slow? (ranges overlap) |
| insert at head | 10 | 35.77 us | 38.24 us | 1.069x | 32.60 us .. 36.78 us | 34.68 us .. 40.94 us | slow? (ranges overlap) |
| move one element | 10 | 34.74 us | 34.38 us | 0.990x | 34.14 us .. 35.83 us | 33.30 us .. 35.01 us | ok |
| world creation | 10 | 302.5 ms | 304.9 ms | 1.008x | 292.8 ms .. 306.1 ms | 293.5 ms .. 312.1 ms | ok |

### n = 50000, set sub-mainsort (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| list reverse | 10 | 815.79 us | 780.93 us | 0.957x | 790.45 us .. 855.09 us | 754.04 us .. 815.61 us | ok |
| list sort | 10 | 1.718 ms | 1.704 ms | 0.992x | 1.656 ms .. 1.884 ms | 1.620 ms .. 1.810 ms | ok |

### n = 50000, set sub-types8 (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x8 field write | 10 | 1.96 us | 2.01 us | 1.024x | 1.90 us .. 2.03 us | 1.94 us .. 2.06 us | ok |
| types x8 field read (100) | 10 | 7.31 us | 7.36 us | 1.007x | 6.95 us .. 7.61 us | 6.89 us .. 7.71 us | ok |
| types x8 create | 10 | 20.94 us | 23.39 us | 1.117x | 19.93 us .. 22.79 us | 22.01 us .. 24.91 us | slow? (ranges overlap) |

### n = 50000, set types1 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x1 field write | 10 | 0.84 us | 0.88 us | 1.048x | 0.66 us .. 0.87 us | 0.82 us .. 0.97 us | ok |
| types x1 field read (100) | 10 | 2.41 us | 2.38 us | 0.990x | 2.36 us .. 2.44 us | 2.33 us .. 2.44 us | ok |
| types x1 create | 10 | 13.89 us | 13.93 us | 1.002x | 13.00 us .. 14.79 us | 13.08 us .. 15.00 us | ok |

### n = 50000, set types16 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x16 field write | 10 | 1.41 us | 1.45 us | 1.025x | 1.37 us .. 1.48 us | 1.39 us .. 1.48 us | ok |
| types x16 field read (100) | 10 | 7.22 us | 7.29 us | 1.009x | 6.92 us .. 7.47 us | 7.12 us .. 7.62 us | ok |
| types x16 create | 10 | 15.72 us | 16.19 us | 1.030x | 15.37 us .. 17.13 us | 15.36 us .. 17.17 us | ok |

### n = 50000, set types4 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x4 field write | 10 | 0.88 us | 0.96 us | 1.096x | 0.87 us .. 0.89 us | 0.88 us .. 1.03 us | slow? (ranges overlap) |
| types x4 field read (100) | 10 | 2.56 us | 2.52 us | 0.983x | 2.47 us .. 2.60 us | 2.45 us .. 2.63 us | ok |
| types x4 create | 10 | 14.70 us | 15.44 us | 1.051x | 14.28 us .. 16.02 us | 14.50 us .. 16.42 us | slow? (ranges overlap) |

### n = 50000, set types8 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x8 field write | 10 | 1.33 us | 1.39 us | 1.042x | 1.30 us .. 1.36 us | 1.30 us .. 1.48 us | ok |
| types x8 field read (100) | 10 | 7.45 us | 7.05 us | 0.947x | 6.84 us .. 7.82 us | 6.84 us .. 7.27 us | ok |
| types x8 create | 10 | 15.64 us | 15.40 us | 0.985x | 15.17 us .. 16.99 us | 15.08 us .. 16.86 us | ok |

## LOSSES (ratio above 1.05, ranges do not overlap)

- n=2000 sub-branch (crafterSub) branch replace one field changed: 1.058x, 184.03 us -> 194.64 us
- n=50000 frozen (crafter) frozen write: 1.132x, 1.40 us -> 1.59 us
- n=50000 sub-branch (crafterSub) branch replace one field changed: 1.064x, 185.55 us -> 197.44 us

## Gains (10 % or more, ranges do not overlap)

none

## Above 5 % with overlapping ranges (not a loss by the rule)

- n=0 rord-full-list (reorder) list full r=64 m=64 step no subscriber: 1.161x, 25.63 us -> 29.74 us
- n=0 rord-full-list (reorder) list full r=64 m=64 step default: 1.146x, 21.64 us -> 24.81 us
- n=0 rord-full-list (reorder) list full r=1024 m=1024 step default: 1.070x, 103.18 us -> 110.40 us
- n=0 rord-full-map (reorder) map full r=64 m=64 step no subscriber: 1.104x, 170.70 us -> 188.43 us
- n=0 rord-full-map (reorder) map full r=64 m=64 step default: 1.107x, 125.47 us -> 138.84 us
- n=0 rord-full-map (reorder) map full r=64 m=64 apply default: 1.922x, 38.49 us -> 73.99 us
- n=0 rord-full-map (reorder) map full r=1024 m=1024 step no subscriber: 1.117x, 1.126 ms -> 1.258 ms
- n=0 rord-full-map (reorder) map full r=1024 m=1024 step default: 1.105x, 1.025 ms -> 1.133 ms
- n=0 rord-full-set (reorder) set full r=64 m=64 step no subscriber: 1.545x, 90.85 us -> 140.39 us
- n=0 rord-full-set (reorder) set full r=64 m=64 step default: 1.162x, 84.07 us -> 97.67 us
- n=0 rord-list (reorder) list partial r=64 m=1 apply default: 1.102x, 42.70 us -> 47.06 us
- n=0 rord-list (reorder) list partial r=64 m=3 step no subscriber: 1.077x, 14.53 us -> 15.65 us
- n=0 rord-list (reorder) list partial r=64 m=32 step no subscriber: 1.079x, 44.57 us -> 48.10 us
- n=0 rord-list (reorder) list partial r=1024 m=3 step no subscriber: 1.179x, 16.34 us -> 19.26 us
- n=0 rord-list (reorder) list partial r=1024 m=3 step default: 1.066x, 46.80 us -> 49.89 us
- n=0 rord-list (reorder) list partial r=1024 m=8 apply default: 1.089x, 209.14 us -> 227.69 us
- n=0 rord-list (reorder) list partial r=6250 m=3 step no subscriber: 1.082x, 35.29 us -> 38.18 us
- n=0 rord-list (reorder) list partial r=6250 m=8 apply default: 1.088x, 217.78 us -> 236.98 us
- n=0 rord-map (reorder) map partial r=64 m=1 step no subscriber: 1.113x, 28.81 us -> 32.07 us
- n=0 rord-map (reorder) map partial r=64 m=1 apply default: 1.083x, 43.66 us -> 47.26 us
- n=0 rord-map (reorder) map partial r=64 m=8 apply default: 1.222x, 31.74 us -> 38.78 us
- n=0 rord-map (reorder) map partial r=1024 m=8 step default: 1.058x, 189.66 us -> 200.74 us
- n=0 rord-map (reorder) map partial r=6250 m=8 step no subscriber: 1.058x, 410.62 us -> 434.60 us
- n=0 rord-map (reorder) map partial r=6250 m=8 step default: 1.051x, 459.07 us -> 482.57 us
- n=0 rord-map (reorder) map partial r=6250 m=128 step default: 1.167x, 1.435 ms -> 1.676 ms
- n=0 rord-set (reorder) set partial r=64 m=1 step default: 1.083x, 50.83 us -> 55.06 us
- n=0 rord-set (reorder) set partial r=1024 m=3 step default: 1.065x, 117.49 us -> 125.09 us
- n=0 rord-set (reorder) set partial r=1024 m=128 step no subscriber: 1.257x, 184.25 us -> 231.57 us
- n=2000 apply (crafter) applyBatch root field: 1.078x, 7.62 us -> 8.21 us
- n=2000 apply (crafter) applyBatch map value: 1.098x, 14.52 us -> 15.94 us
- n=2000 applysort (crafter) applyBatch list reverse: 1.090x, 81.20 us -> 88.53 us
- n=2000 co (crafter) custom signal: 1.124x, 3.93 us -> 4.41 us
- n=2000 co (crafter) custom replace object: 1.087x, 7.18 us -> 7.81 us
- n=2000 computed (crafter) computed write: 1.106x, 2.66 us -> 2.94 us
- n=2000 computed (crafter) computed write + read in step: 1.160x, 3.83 us -> 4.44 us
- n=2000 computed (crafter) computed switches sources in step: 1.081x, 5.35 us -> 5.79 us
- n=2000 frozen (crafter) frozen write: 1.085x, 1.50 us -> 1.63 us
- n=2000 inv-main (crafterInv) move one element: 1.080x, 20.84 us -> 22.51 us
- n=2000 main (crafter) root field: 1.061x, 0.98 us -> 1.04 us
- n=2000 main (crafter) step without change: 1.053x, 0.50 us -> 0.53 us
- n=2000 main (crafter) insert at head: 1.211x, 16.90 us -> 20.47 us
- n=2000 mainsort (crafter) list reverse: 1.056x, 17.88 us -> 18.88 us
- n=2000 mainsort (crafter) list sort: 1.151x, 47.33 us -> 54.49 us
- n=2000 ref (crafter) reference retarget: 1.074x, 3.79 us -> 4.07 us
- n=2000 sub-branch (crafterSub) branch plain identical: 1.116x, 7.12 us -> 7.95 us
- n=2000 sub-branch (crafterSub) branch plain identical (20 readers): 1.061x, 6.97 us -> 7.39 us
- n=2000 sub-main (crafterSub) element field: 1.055x, 2.46 us -> 2.60 us
- n=2000 sub-main (crafterSub) set member: 1.060x, 8.98 us -> 9.53 us
- n=2000 sub-main (crafterSub) set member (rotating): 1.054x, 8.95 us -> 9.44 us
- n=2000 sub-main (crafterSub) step without change: 1.080x, 0.59 us -> 0.64 us
- n=2000 sub-main (crafterSub) insert at head: 1.074x, 25.89 us -> 27.82 us
- n=2000 sub-types8 (crafterSub) types x8 create: 1.082x, 22.37 us -> 24.22 us
- n=2000 types1 (crafter) types x1 field write: 1.256x, 1.05 us -> 1.32 us
- n=2000 types1 (crafter) types x1 create: 1.054x, 13.31 us -> 14.03 us
- n=2000 types16 (crafter) types x16 field write: 1.094x, 1.51 us -> 1.65 us
- n=2000 types4 (crafter) types x4 field write: 1.073x, 1.05 us -> 1.12 us
- n=50000 apply (crafter) applyBatch root field: 1.105x, 8.55 us -> 9.45 us
- n=50000 main (crafter) set member: 1.060x, 5.93 us -> 6.29 us
- n=50000 main (crafter) set member (rotating): 1.081x, 5.00 us -> 5.40 us
- n=50000 main (crafter) step without change: 1.091x, 0.50 us -> 0.55 us
- n=50000 main (crafter) insert at head: 1.060x, 27.37 us -> 29.03 us
- n=50000 ref (crafter) reference retarget: 1.051x, 3.61 us -> 3.80 us
- n=50000 ref (crafter) reference nullify (add target / delete target): 1.063x, 13.62 us -> 14.47 us
- n=50000 sub-branch (crafterSub) branch plain one field changed: 1.057x, 11.97 us -> 12.65 us
- n=50000 sub-computed (crafterSub) computed write + read in step: 1.061x, 5.14 us -> 5.46 us
- n=50000 sub-computed (crafterSub) computed chain x2: 1.057x, 5.42 us -> 5.73 us
- n=50000 sub-main (crafterSub) root field: 1.055x, 1.74 us -> 1.84 us
- n=50000 sub-main (crafterSub) element field: 1.054x, 3.23 us -> 3.41 us
- n=50000 sub-main (crafterSub) push / pop: 1.051x, 25.35 us -> 26.64 us
- n=50000 sub-main (crafterSub) set member: 1.060x, 9.48 us -> 10.04 us
- n=50000 sub-main (crafterSub) set member (rotating): 1.103x, 8.77 us -> 9.67 us
- n=50000 sub-main (crafterSub) step without change: 1.068x, 0.60 us -> 0.64 us
- n=50000 sub-main (crafterSub) insert at head: 1.069x, 35.77 us -> 38.24 us
- n=50000 sub-types8 (crafterSub) types x8 create: 1.117x, 20.94 us -> 23.39 us
- n=50000 types4 (crafter) types x4 field write: 1.096x, 0.88 us -> 0.96 us
- n=50000 types4 (crafter) types x4 create: 1.051x, 14.70 us -> 15.44 us

## Witnesses (before of this session against the reference figures; more than 10 % away voids the session)

- root field n=2000: before 0.98 us, reference 0.9 us, 9 % ok
- root field n=50000: before 1.41 us, reference 1.3 us, 9 % ok
- types x8 field write n=2000: before 1.42 us, reference 1.4 us, 2 % ok
- types x8 field write n=50000: before 1.33 us, reference 1.4 us, -5 % ok
