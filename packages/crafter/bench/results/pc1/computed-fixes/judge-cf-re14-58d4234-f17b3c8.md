# Judge: /tmp/pc1-judge/cf-re14-58d4234-f17b3c8

Passes with both builds: 14. Rule: LOSS = median ratio above 1.05 and the ranges of the passes do not overlap; gain = ratio 0.90 or less without overlap.


### n = 2000, set branch (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 117.98 us | 117.82 us | 0.999x | 117.01 us .. 120.34 us | 116.44 us .. 119.48 us | ok |
| branch plain identical | 14 | 4.01 us | 4.02 us | 1.002x | 3.96 us .. 4.14 us | 3.98 us .. 4.11 us | ok |
| branch replace identical (20 readers) | 14 | 174.14 us | 185.02 us | 1.062x | 172.26 us .. 176.94 us | 183.30 us .. 188.67 us | LOSS |
| branch plain identical (20 readers) | 14 | 4.00 us | 4.02 us | 1.003x | 3.96 us .. 4.04 us | 3.98 us .. 4.08 us | ok |
| branch replace one field changed | 14 | 119.49 us | 119.94 us | 1.004x | 115.97 us .. 120.70 us | 118.18 us .. 130.07 us | ok |
| branch plain one field changed | 14 | 5.11 us | 5.11 us | 1.000x | 5.02 us .. 5.62 us | 5.00 us .. 5.92 us | ok |
| branch replace one field changed (20 readers) | 14 | 174.82 us | 185.18 us | 1.059x | 171.90 us .. 177.75 us | 183.01 us .. 188.66 us | LOSS |
| branch plain one field changed (20 readers) | 14 | 8.40 us | 7.96 us | 0.948x | 7.97 us .. 8.69 us | 7.75 us .. 8.27 us | ok |
| branch replace all changed | 14 | 119.75 us | 119.78 us | 1.000x | 117.10 us .. 128.13 us | 118.21 us .. 121.43 us | ok |
| branch plain all changed | 14 | 9.04 us | 9.04 us | 0.999x | 8.91 us .. 9.15 us | 8.79 us .. 9.10 us | ok |
| branch replace all changed (20 readers) | 14 | 175.11 us | 185.36 us | 1.059x | 174.11 us .. 177.32 us | 183.72 us .. 189.12 us | LOSS |
| branch plain all changed (20 readers) | 14 | 22.36 us | 21.08 us | 0.943x | 21.99 us .. 24.64 us | 20.80 us .. 21.51 us | ok |

### n = 2000, set branch-vs (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 117.38 us | 117.34 us | 1.000x | 116.41 us .. 119.84 us | 115.22 us .. 119.11 us | ok |
| branch plain identical | 14 | 4.01 us | 4.07 us | 1.014x | 3.92 us .. 4.09 us | 3.98 us .. 4.17 us | ok |
| branch replace identical (20 readers) | 14 | 173.55 us | 184.27 us | 1.062x | 172.09 us .. 176.51 us | 182.42 us .. 186.47 us | LOSS |
| branch plain identical (20 readers) | 14 | 4.00 us | 4.02 us | 1.005x | 3.92 us .. 4.03 us | 3.93 us .. 4.25 us | ok |
| branch replace one field changed | 14 | 118.66 us | 118.65 us | 1.000x | 116.58 us .. 122.21 us | 115.86 us .. 120.62 us | ok |
| branch plain one field changed | 14 | 5.19 us | 5.18 us | 0.998x | 5.09 us .. 5.34 us | 5.03 us .. 5.33 us | ok |
| branch replace one field changed (20 readers) | 14 | 174.17 us | 184.87 us | 1.061x | 171.89 us .. 178.37 us | 181.40 us .. 187.80 us | LOSS |
| branch plain one field changed (20 readers) | 14 | 8.42 us | 7.96 us | 0.945x | 8.05 us .. 8.71 us | 7.81 us .. 8.34 us | ok |
| branch replace all changed | 14 | 118.58 us | 118.75 us | 1.001x | 116.42 us .. 121.34 us | 116.43 us .. 121.36 us | ok |
| branch plain all changed | 14 | 9.05 us | 9.02 us | 0.996x | 8.90 us .. 9.32 us | 8.82 us .. 9.24 us | ok |
| branch replace all changed (20 readers) | 14 | 175.34 us | 185.18 us | 1.056x | 173.68 us .. 180.98 us | 182.55 us .. 188.69 us | LOSS |
| branch plain all changed (20 readers) | 14 | 22.45 us | 21.27 us | 0.947x | 21.90 us .. 23.77 us | 20.89 us .. 21.47 us | ok |

### n = 2000, set branch-vs (mobx)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 81.58 us | 80.68 us | 0.989x | 79.62 us .. 83.27 us | 79.02 us .. 82.79 us | ok |
| branch plain identical | 14 | 81.79 us | 81.13 us | 0.992x | 80.01 us .. 84.06 us | 79.49 us .. 83.79 us | ok |
| branch replace identical (20 readers) | 14 | 110.97 us | 110.87 us | 0.999x | 108.47 us .. 113.76 us | 109.23 us .. 115.75 us | ok |
| branch plain identical (20 readers) | 14 | 110.60 us | 110.83 us | 1.002x | 107.88 us .. 113.33 us | 109.04 us .. 112.58 us | ok |
| branch replace one field changed | 14 | 81.59 us | 81.41 us | 0.998x | 79.98 us .. 85.33 us | 80.48 us .. 82.91 us | ok |
| branch plain one field changed | 14 | 81.90 us | 82.22 us | 1.004x | 80.51 us .. 85.56 us | 80.79 us .. 83.48 us | ok |
| branch replace one field changed (20 readers) | 14 | 111.17 us | 111.35 us | 1.002x | 109.11 us .. 113.85 us | 110.18 us .. 114.74 us | ok |
| branch plain one field changed (20 readers) | 14 | 110.88 us | 110.89 us | 1.000x | 109.24 us .. 115.97 us | 109.07 us .. 113.35 us | ok |
| branch replace all changed | 14 | 82.98 us | 83.09 us | 1.001x | 81.67 us .. 86.75 us | 81.80 us .. 84.18 us | ok |
| branch plain all changed | 14 | 83.82 us | 84.02 us | 1.003x | 82.31 us .. 87.26 us | 82.33 us .. 85.99 us | ok |
| branch replace all changed (20 readers) | 14 | 113.19 us | 112.86 us | 0.997x | 110.68 us .. 116.47 us | 111.12 us .. 114.08 us | ok |
| branch plain all changed (20 readers) | 14 | 112.83 us | 112.98 us | 1.001x | 110.82 us .. 121.79 us | 111.01 us .. 113.90 us | ok |

### n = 2000, set computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 14 | 1.15 us | 1.12 us | 0.978x | 1.10 us .. 1.30 us | 1.09 us .. 1.21 us | ok |
| computed write + read in step | 14 | 1.77 us | 1.50 us | 0.847x | 1.68 us .. 1.91 us | 1.42 us .. 1.58 us | gain |
| computed switches sources in step | 14 | 2.43 us | 2.28 us | 0.937x | 2.36 us .. 2.92 us | 2.19 us .. 2.35 us | ok |
| computed chain x2 | 14 | 2.05 us | 2.01 us | 0.980x | 1.91 us .. 2.08 us | 1.93 us .. 2.09 us | ok |
| computed chain x3 | 14 | 2.42 us | 2.31 us | 0.952x | 2.37 us .. 2.51 us | 2.27 us .. 2.37 us | ok |

### n = 2000, set sub-branch (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 129.45 us | 128.68 us | 0.994x | 126.94 us .. 131.98 us | 126.16 us .. 130.57 us | ok |
| branch plain identical | 14 | 4.23 us | 4.22 us | 0.999x | 4.17 us .. 4.41 us | 4.08 us .. 4.61 us | ok |
| branch replace identical (20 readers) | 14 | 186.34 us | 196.09 us | 1.052x | 182.70 us .. 188.56 us | 193.58 us .. 198.28 us | LOSS |
| branch plain identical (20 readers) | 14 | 4.05 us | 4.05 us | 0.999x | 3.95 us .. 4.22 us | 3.92 us .. 4.34 us | ok |
| branch replace one field changed | 14 | 131.54 us | 130.66 us | 0.993x | 129.45 us .. 134.13 us | 128.77 us .. 133.23 us | ok |
| branch plain one field changed | 14 | 5.73 us | 5.70 us | 0.995x | 5.62 us .. 6.43 us | 5.66 us .. 5.87 us | ok |
| branch replace one field changed (20 readers) | 14 | 185.60 us | 196.67 us | 1.060x | 182.96 us .. 189.44 us | 194.38 us .. 198.44 us | LOSS |
| branch plain one field changed (20 readers) | 14 | 8.36 us | 8.41 us | 1.006x | 8.25 us .. 8.99 us | 8.27 us .. 8.75 us | ok |
| branch replace all changed | 14 | 131.25 us | 131.52 us | 1.002x | 129.51 us .. 136.96 us | 127.55 us .. 133.62 us | ok |
| branch plain all changed | 14 | 15.62 us | 15.66 us | 1.003x | 15.22 us .. 16.15 us | 15.46 us .. 15.87 us | ok |
| branch replace all changed (20 readers) | 14 | 187.51 us | 196.86 us | 1.050x | 184.61 us .. 198.23 us | 194.21 us .. 198.45 us | ok |
| branch plain all changed (20 readers) | 14 | 30.49 us | 27.88 us | 0.915x | 29.83 us .. 31.42 us | 27.49 us .. 28.31 us | ok |

### n = 2000, set types4 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x4 field write | 14 | 0.48 us | 0.49 us | 1.013x | 0.47 us .. 0.55 us | 0.47 us .. 0.58 us | ok |
| types x4 field read (100) | 14 | 1.53 us | 1.64 us | 1.074x | 1.47 us .. 1.66 us | 1.59 us .. 1.79 us | slow? (ranges overlap) |
| types x4 create | 14 | 8.57 us | 8.50 us | 0.992x | 8.43 us .. 9.38 us | 8.44 us .. 8.80 us | ok |

### n = 50000, set branch (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 119.62 us | 120.25 us | 1.005x | 117.62 us .. 137.11 us | 118.51 us .. 121.84 us | ok |
| branch plain identical | 14 | 4.24 us | 4.20 us | 0.990x | 4.19 us .. 4.49 us | 4.12 us .. 4.26 us | ok |
| branch replace identical (20 readers) | 14 | 177.38 us | 188.36 us | 1.062x | 174.25 us .. 201.57 us | 184.79 us .. 191.63 us | slow? (ranges overlap) |
| branch plain identical (20 readers) | 14 | 4.26 us | 4.18 us | 0.980x | 4.18 us .. 4.93 us | 4.12 us .. 4.30 us | ok |
| branch replace one field changed | 14 | 122.07 us | 122.39 us | 1.003x | 120.05 us .. 136.72 us | 119.51 us .. 124.51 us | ok |
| branch plain one field changed | 14 | 5.29 us | 5.27 us | 0.997x | 5.13 us .. 5.60 us | 5.17 us .. 5.59 us | ok |
| branch replace one field changed (20 readers) | 14 | 178.18 us | 188.51 us | 1.058x | 173.31 us .. 198.95 us | 186.18 us .. 200.73 us | slow? (ranges overlap) |
| branch plain one field changed (20 readers) | 14 | 8.67 us | 8.19 us | 0.945x | 8.12 us .. 9.04 us | 8.05 us .. 8.36 us | ok |
| branch replace all changed | 14 | 123.13 us | 122.55 us | 0.995x | 120.86 us .. 138.90 us | 119.67 us .. 125.43 us | ok |
| branch plain all changed | 14 | 9.21 us | 9.17 us | 0.996x | 8.94 us .. 9.68 us | 9.01 us .. 9.37 us | ok |
| branch replace all changed (20 readers) | 14 | 179.07 us | 187.65 us | 1.048x | 175.88 us .. 200.89 us | 185.56 us .. 190.54 us | ok |
| branch plain all changed (20 readers) | 14 | 23.18 us | 21.74 us | 0.938x | 22.25 us .. 24.47 us | 21.53 us .. 21.86 us | ok |

### n = 50000, set branch-vs (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 123.34 us | 123.18 us | 0.999x | 121.49 us .. 124.79 us | 122.11 us .. 129.61 us | ok |
| branch plain identical | 14 | 4.39 us | 4.41 us | 1.004x | 4.28 us .. 4.52 us | 4.31 us .. 4.59 us | ok |
| branch replace identical (20 readers) | 14 | 180.42 us | 192.29 us | 1.066x | 177.11 us .. 183.34 us | 190.52 us .. 198.22 us | LOSS |
| branch plain identical (20 readers) | 14 | 4.45 us | 4.44 us | 0.999x | 4.21 us .. 4.54 us | 4.23 us .. 4.57 us | ok |
| branch replace one field changed | 14 | 122.92 us | 123.90 us | 1.008x | 120.40 us .. 125.93 us | 121.85 us .. 125.91 us | ok |
| branch plain one field changed | 14 | 5.70 us | 5.67 us | 0.995x | 5.57 us .. 5.91 us | 5.52 us .. 5.84 us | ok |
| branch replace one field changed (20 readers) | 14 | 182.74 us | 192.07 us | 1.051x | 177.54 us .. 186.96 us | 187.96 us .. 195.90 us | LOSS |
| branch plain one field changed (20 readers) | 14 | 9.53 us | 8.92 us | 0.936x | 9.07 us .. 9.91 us | 8.63 us .. 9.47 us | ok |
| branch replace all changed | 14 | 125.09 us | 123.77 us | 0.989x | 122.28 us .. 127.46 us | 121.36 us .. 127.68 us | ok |
| branch plain all changed | 14 | 9.59 us | 9.56 us | 0.996x | 9.49 us .. 9.84 us | 9.35 us .. 9.74 us | ok |
| branch replace all changed (20 readers) | 14 | 181.75 us | 193.76 us | 1.066x | 176.66 us .. 187.04 us | 190.51 us .. 196.66 us | LOSS |
| branch plain all changed (20 readers) | 14 | 23.00 us | 22.31 us | 0.970x | 22.68 us .. 23.68 us | 21.79 us .. 23.08 us | ok |

### n = 50000, set branch-vs (mobx)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 89.77 us | 89.02 us | 0.992x | 86.52 us .. 91.98 us | 84.67 us .. 92.15 us | ok |
| branch plain identical | 14 | 90.34 us | 88.80 us | 0.983x | 86.44 us .. 92.22 us | 84.97 us .. 92.04 us | ok |
| branch replace identical (20 readers) | 14 | 118.82 us | 119.50 us | 1.006x | 115.76 us .. 124.52 us | 116.57 us .. 124.32 us | ok |
| branch plain identical (20 readers) | 14 | 121.71 us | 122.04 us | 1.003x | 119.90 us .. 127.04 us | 119.56 us .. 126.66 us | ok |
| branch replace one field changed | 14 | 90.18 us | 90.35 us | 1.002x | 88.14 us .. 94.90 us | 88.12 us .. 95.33 us | ok |
| branch plain one field changed | 14 | 90.07 us | 90.15 us | 1.001x | 87.81 us .. 94.02 us | 88.04 us .. 94.58 us | ok |
| branch replace one field changed (20 readers) | 14 | 121.08 us | 120.03 us | 0.991x | 117.59 us .. 122.80 us | 118.11 us .. 128.21 us | ok |
| branch plain one field changed (20 readers) | 14 | 119.93 us | 119.79 us | 0.999x | 117.50 us .. 122.78 us | 117.24 us .. 126.35 us | ok |
| branch replace all changed | 14 | 91.22 us | 90.94 us | 0.997x | 88.29 us .. 95.43 us | 88.22 us .. 96.41 us | ok |
| branch plain all changed | 14 | 90.98 us | 90.96 us | 1.000x | 89.23 us .. 95.24 us | 89.15 us .. 95.09 us | ok |
| branch replace all changed (20 readers) | 14 | 120.95 us | 121.52 us | 1.005x | 118.26 us .. 125.89 us | 118.86 us .. 126.20 us | ok |
| branch plain all changed (20 readers) | 14 | 120.80 us | 121.43 us | 1.005x | 117.77 us .. 128.00 us | 119.32 us .. 124.66 us | ok |

### n = 50000, set computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 14 | 1.39 us | 1.40 us | 1.008x | 1.23 us .. 1.48 us | 1.24 us .. 1.53 us | ok |
| computed write + read in step | 14 | 1.92 us | 1.76 us | 0.917x | 1.75 us .. 2.10 us | 1.62 us .. 1.85 us | ok |
| computed switches sources in step | 14 | 2.60 us | 2.44 us | 0.940x | 2.55 us .. 3.06 us | 2.36 us .. 2.56 us | ok |
| computed chain x2 | 14 | 2.14 us | 2.20 us | 1.028x | 2.05 us .. 2.24 us | 2.10 us .. 2.39 us | ok |
| computed chain x3 | 14 | 2.53 us | 2.49 us | 0.987x | 2.44 us .. 2.64 us | 2.42 us .. 2.72 us | ok |

### n = 50000, set sub-branch (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 131.71 us | 132.32 us | 1.005x | 129.72 us .. 134.24 us | 130.71 us .. 134.83 us | ok |
| branch plain identical | 14 | 4.41 us | 4.42 us | 1.002x | 4.32 us .. 4.69 us | 4.34 us .. 4.86 us | ok |
| branch replace identical (20 readers) | 14 | 189.62 us | 199.44 us | 1.052x | 187.37 us .. 197.37 us | 197.50 us .. 203.27 us | LOSS |
| branch plain identical (20 readers) | 14 | 4.24 us | 4.25 us | 1.001x | 4.16 us .. 4.74 us | 4.14 us .. 4.67 us | ok |
| branch replace one field changed | 14 | 133.70 us | 134.46 us | 1.006x | 131.25 us .. 137.32 us | 132.07 us .. 137.45 us | ok |
| branch plain one field changed | 14 | 5.91 us | 5.94 us | 1.005x | 5.85 us .. 6.02 us | 5.78 us .. 6.18 us | ok |
| branch replace one field changed (20 readers) | 14 | 188.22 us | 199.82 us | 1.062x | 185.52 us .. 190.52 us | 198.32 us .. 203.21 us | LOSS |
| branch plain one field changed (20 readers) | 14 | 8.64 us | 8.86 us | 1.025x | 8.51 us .. 8.88 us | 8.69 us .. 9.91 us | ok |
| branch replace all changed | 14 | 134.22 us | 134.06 us | 0.999x | 131.47 us .. 138.54 us | 132.58 us .. 137.37 us | ok |
| branch plain all changed | 14 | 15.97 us | 16.10 us | 1.008x | 15.87 us .. 16.58 us | 15.62 us .. 17.43 us | ok |
| branch replace all changed (20 readers) | 14 | 190.98 us | 199.84 us | 1.046x | 188.44 us .. 193.07 us | 197.85 us .. 202.48 us | ok |
| branch plain all changed (20 readers) | 14 | 31.10 us | 28.65 us | 0.921x | 30.84 us .. 32.31 us | 28.36 us .. 28.98 us | ok |

### n = 50000, set types4 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x4 field write | 14 | 0.49 us | 0.50 us | 1.025x | 0.47 us .. 0.63 us | 0.47 us .. 0.53 us | ok |
| types x4 field read (100) | 14 | 1.57 us | 1.59 us | 1.011x | 1.46 us .. 1.69 us | 1.57 us .. 1.65 us | ok |
| types x4 create | 14 | 8.50 us | 8.60 us | 1.012x | 8.38 us .. 8.72 us | 8.42 us .. 8.74 us | ok |

## LOSSES (ratio above 1.05, ranges do not overlap)

- n=2000 branch (crafter) branch replace identical (20 readers): 1.062x, 174.14 us -> 185.02 us
- n=2000 branch (crafter) branch replace one field changed (20 readers): 1.059x, 174.82 us -> 185.18 us
- n=2000 branch (crafter) branch replace all changed (20 readers): 1.059x, 175.11 us -> 185.36 us
- n=2000 branch-vs (crafter) branch replace identical (20 readers): 1.062x, 173.55 us -> 184.27 us
- n=2000 branch-vs (crafter) branch replace one field changed (20 readers): 1.061x, 174.17 us -> 184.87 us
- n=2000 branch-vs (crafter) branch replace all changed (20 readers): 1.056x, 175.34 us -> 185.18 us
- n=2000 sub-branch (crafterSub) branch replace identical (20 readers): 1.052x, 186.34 us -> 196.09 us
- n=2000 sub-branch (crafterSub) branch replace one field changed (20 readers): 1.060x, 185.60 us -> 196.67 us
- n=50000 branch-vs (crafter) branch replace identical (20 readers): 1.066x, 180.42 us -> 192.29 us
- n=50000 branch-vs (crafter) branch replace one field changed (20 readers): 1.051x, 182.74 us -> 192.07 us
- n=50000 branch-vs (crafter) branch replace all changed (20 readers): 1.066x, 181.75 us -> 193.76 us
- n=50000 sub-branch (crafterSub) branch replace identical (20 readers): 1.052x, 189.62 us -> 199.44 us
- n=50000 sub-branch (crafterSub) branch replace one field changed (20 readers): 1.062x, 188.22 us -> 199.82 us

## Gains (10 % or more, ranges do not overlap)

- n=2000 computed (crafter) computed write + read in step: 0.847x, 1.77 us -> 1.50 us

## Above 5 % with overlapping ranges (not a loss by the rule)

- n=2000 types4 (crafter) types x4 field read (100): 1.074x, 1.53 us -> 1.64 us
- n=50000 branch (crafter) branch replace identical (20 readers): 1.062x, 177.38 us -> 188.36 us
- n=50000 branch (crafter) branch replace one field changed (20 readers): 1.058x, 178.18 us -> 188.51 us

## Witnesses (before of this session against the reference figures; more than 10 % away voids the session)

