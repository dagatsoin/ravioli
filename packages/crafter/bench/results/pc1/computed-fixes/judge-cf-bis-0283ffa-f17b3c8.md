# Judge: /tmp/pc1-judge/cf-bis-0283ffa-f17b3c8

Passes with both builds: 14. Rule: LOSS = median ratio above 1.05 and the ranges of the passes do not overlap; gain = ratio 0.90 or less without overlap.


### n = 2000, set branch (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 118.72 us | 117.62 us | 0.991x | 115.91 us .. 120.28 us | 115.95 us .. 137.87 us | ok |
| branch plain identical | 14 | 4.04 us | 4.04 us | 0.999x | 3.98 us .. 4.44 us | 3.97 us .. 4.16 us | ok |
| branch replace identical (20 readers) | 14 | 185.39 us | 184.51 us | 0.995x | 181.84 us .. 188.36 us | 182.74 us .. 216.25 us | ok |
| branch plain identical (20 readers) | 14 | 4.03 us | 4.04 us | 1.004x | 3.98 us .. 4.15 us | 4.00 us .. 4.14 us | ok |
| branch replace one field changed | 14 | 119.32 us | 119.37 us | 1.000x | 117.59 us .. 120.81 us | 118.36 us .. 140.14 us | ok |
| branch plain one field changed | 14 | 5.08 us | 5.13 us | 1.009x | 5.01 us .. 5.15 us | 5.07 us .. 5.27 us | ok |
| branch replace one field changed (20 readers) | 14 | 186.01 us | 185.47 us | 0.997x | 182.23 us .. 200.11 us | 183.27 us .. 215.57 us | ok |
| branch plain one field changed (20 readers) | 14 | 7.87 us | 7.92 us | 1.007x | 7.73 us .. 7.99 us | 7.78 us .. 8.14 us | ok |
| branch replace all changed | 14 | 119.58 us | 119.64 us | 1.001x | 118.35 us .. 124.08 us | 117.39 us .. 140.86 us | ok |
| branch plain all changed | 14 | 9.00 us | 8.95 us | 0.994x | 8.77 us .. 9.32 us | 8.90 us .. 9.23 us | ok |
| branch replace all changed (20 readers) | 14 | 185.88 us | 185.56 us | 0.998x | 183.71 us .. 191.99 us | 183.50 us .. 216.26 us | ok |
| branch plain all changed (20 readers) | 14 | 21.02 us | 21.17 us | 1.007x | 20.67 us .. 21.42 us | 20.64 us .. 21.31 us | ok |

### n = 2000, set branch-vs (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 3 | 118.09 us | 117.06 us | 0.991x | 115.62 us .. 118.57 us | 116.82 us .. 119.75 us | ok |
| branch plain identical | 3 | 4.00 us | 4.07 us | 1.016x | 3.99 us .. 4.07 us | 3.99 us .. 4.08 us | ok |
| branch replace identical (20 readers) | 3 | 184.19 us | 183.21 us | 0.995x | 183.84 us .. 188.20 us | 182.30 us .. 185.32 us | ok |
| branch plain identical (20 readers) | 3 | 4.01 us | 3.98 us | 0.994x | 3.99 us .. 4.07 us | 3.97 us .. 3.99 us | ok |
| branch replace one field changed | 3 | 117.53 us | 117.27 us | 0.998x | 117.41 us .. 117.54 us | 117.01 us .. 118.01 us | ok |
| branch plain one field changed | 3 | 5.10 us | 5.14 us | 1.008x | 5.05 us .. 5.18 us | 5.04 us .. 5.28 us | ok |
| branch replace one field changed (20 readers) | 3 | 183.00 us | 183.81 us | 1.004x | 182.81 us .. 183.64 us | 183.19 us .. 184.71 us | ok |
| branch plain one field changed (20 readers) | 3 | 7.93 us | 7.89 us | 0.995x | 7.90 us .. 7.97 us | 7.84 us .. 8.16 us | ok |
| branch replace all changed | 3 | 118.33 us | 118.02 us | 0.997x | 117.92 us .. 118.35 us | 117.56 us .. 125.81 us | ok |
| branch plain all changed | 3 | 8.99 us | 8.98 us | 0.999x | 8.89 us .. 9.40 us | 8.96 us .. 9.07 us | ok |
| branch replace all changed (20 readers) | 3 | 184.57 us | 184.25 us | 0.998x | 184.50 us .. 185.67 us | 184.12 us .. 185.14 us | ok |
| branch plain all changed (20 readers) | 3 | 21.18 us | 21.18 us | 1.000x | 21.12 us .. 21.21 us | 21.12 us .. 21.29 us | ok |

### n = 2000, set branch-vs (mobx)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 3 | 80.25 us | 79.76 us | 0.994x | 79.53 us .. 81.22 us | 79.44 us .. 80.51 us | ok |
| branch plain identical | 3 | 81.05 us | 80.81 us | 0.997x | 80.86 us .. 81.53 us | 79.89 us .. 81.47 us | ok |
| branch replace identical (20 readers) | 3 | 110.96 us | 109.63 us | 0.988x | 109.34 us .. 111.63 us | 108.72 us .. 109.75 us | ok |
| branch plain identical (20 readers) | 3 | 109.99 us | 109.33 us | 0.994x | 109.78 us .. 110.04 us | 109.05 us .. 110.44 us | ok |
| branch replace one field changed | 3 | 81.49 us | 80.94 us | 0.993x | 80.12 us .. 81.60 us | 80.12 us .. 81.48 us | ok |
| branch plain one field changed | 3 | 81.86 us | 81.16 us | 0.991x | 80.25 us .. 83.44 us | 80.29 us .. 81.59 us | ok |
| branch replace one field changed (20 readers) | 3 | 110.87 us | 110.44 us | 0.996x | 110.32 us .. 111.05 us | 109.41 us .. 110.94 us | ok |
| branch plain one field changed (20 readers) | 3 | 110.77 us | 109.78 us | 0.991x | 109.98 us .. 111.08 us | 109.73 us .. 110.85 us | ok |
| branch replace all changed | 3 | 83.38 us | 82.79 us | 0.993x | 81.41 us .. 83.82 us | 81.81 us .. 84.82 us | ok |
| branch plain all changed | 3 | 83.76 us | 82.14 us | 0.981x | 82.17 us .. 84.24 us | 81.96 us .. 83.10 us | ok |
| branch replace all changed (20 readers) | 3 | 112.30 us | 111.94 us | 0.997x | 111.35 us .. 112.69 us | 111.76 us .. 112.15 us | ok |
| branch plain all changed (20 readers) | 3 | 112.43 us | 111.71 us | 0.994x | 111.65 us .. 112.95 us | 111.62 us .. 112.00 us | ok |

### n = 2000, set computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 14 | 1.12 us | 1.11 us | 0.998x | 1.07 us .. 1.19 us | 1.06 us .. 1.23 us | ok |
| computed write + read in step | 14 | 1.40 us | 1.53 us | 1.095x | 1.38 us .. 1.52 us | 1.44 us .. 1.56 us | slow? (ranges overlap) |
| computed switches sources in step | 14 | 2.28 us | 2.31 us | 1.012x | 2.24 us .. 2.76 us | 2.22 us .. 2.76 us | ok |
| computed chain x2 | 14 | 1.99 us | 2.03 us | 1.020x | 1.87 us .. 2.12 us | 1.92 us .. 2.12 us | ok |
| computed chain x3 | 14 | 2.30 us | 2.31 us | 1.007x | 2.23 us .. 2.35 us | 2.24 us .. 2.37 us | ok |

### n = 2000, set sub-branch (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 2 | 130.74 us | 130.55 us | 0.999x | 128.80 us .. 132.67 us | 129.48 us .. 131.62 us | ok |
| branch plain identical | 2 | 4.19 us | 4.21 us | 1.004x | 4.19 us .. 4.20 us | 4.14 us .. 4.28 us | ok |
| branch replace identical (20 readers) | 2 | 196.12 us | 197.69 us | 1.008x | 195.81 us .. 196.44 us | 196.37 us .. 199.01 us | ok |
| branch plain identical (20 readers) | 2 | 4.02 us | 4.06 us | 1.010x | 4.02 us .. 4.02 us | 3.98 us .. 4.14 us | ok |
| branch replace one field changed | 2 | 131.70 us | 133.52 us | 1.014x | 130.19 us .. 133.21 us | 132.52 us .. 134.52 us | ok |
| branch plain one field changed | 2 | 5.80 us | 5.76 us | 0.994x | 5.77 us .. 5.83 us | 5.73 us .. 5.80 us | ok |
| branch replace one field changed (20 readers) | 2 | 201.29 us | 198.64 us | 0.987x | 198.19 us .. 204.40 us | 197.39 us .. 199.88 us | ok |
| branch plain one field changed (20 readers) | 2 | 9.04 us | 8.41 us | 0.930x | 8.63 us .. 9.45 us | 8.40 us .. 8.41 us | ok |
| branch replace all changed | 2 | 131.89 us | 132.67 us | 1.006x | 129.27 us .. 134.51 us | 131.12 us .. 134.22 us | ok |
| branch plain all changed | 2 | 15.88 us | 15.74 us | 0.991x | 15.82 us .. 15.94 us | 15.63 us .. 15.86 us | ok |
| branch replace all changed (20 readers) | 2 | 197.58 us | 197.68 us | 1.001x | 194.47 us .. 200.69 us | 196.44 us .. 198.93 us | ok |
| branch plain all changed (20 readers) | 2 | 28.19 us | 27.83 us | 0.987x | 27.78 us .. 28.60 us | 27.69 us .. 27.98 us | ok |

### n = 2000, set types4 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x4 field write | 14 | 0.50 us | 0.49 us | 0.973x | 0.47 us .. 0.60 us | 0.47 us .. 0.52 us | ok |
| types x4 field read (100) | 14 | 1.60 us | 1.65 us | 1.031x | 1.57 us .. 1.71 us | 1.58 us .. 1.89 us | ok |
| types x4 create | 14 | 8.58 us | 8.59 us | 1.000x | 8.42 us .. 8.68 us | 8.46 us .. 8.86 us | ok |

### n = 50000, set branch (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 119.87 us | 119.80 us | 0.999x | 116.81 us .. 123.79 us | 117.80 us .. 122.46 us | ok |
| branch plain identical | 14 | 4.20 us | 4.22 us | 1.003x | 4.15 us .. 4.63 us | 4.13 us .. 4.37 us | ok |
| branch replace identical (20 readers) | 14 | 188.34 us | 188.99 us | 1.003x | 186.03 us .. 196.12 us | 184.69 us .. 191.70 us | ok |
| branch plain identical (20 readers) | 14 | 4.18 us | 4.19 us | 1.002x | 4.13 us .. 4.31 us | 4.15 us .. 4.47 us | ok |
| branch replace one field changed | 14 | 122.09 us | 122.18 us | 1.001x | 120.63 us .. 124.76 us | 119.91 us .. 124.22 us | ok |
| branch plain one field changed | 14 | 5.29 us | 5.29 us | 1.000x | 5.22 us .. 5.76 us | 5.14 us .. 5.79 us | ok |
| branch replace one field changed (20 readers) | 14 | 188.38 us | 188.54 us | 1.001x | 185.08 us .. 192.68 us | 184.74 us .. 191.32 us | ok |
| branch plain one field changed (20 readers) | 14 | 8.23 us | 8.24 us | 1.002x | 7.90 us .. 8.50 us | 8.03 us .. 8.89 us | ok |
| branch replace all changed | 14 | 122.55 us | 122.61 us | 1.000x | 121.22 us .. 127.34 us | 120.24 us .. 128.97 us | ok |
| branch plain all changed | 14 | 9.21 us | 9.22 us | 1.001x | 9.01 us .. 9.37 us | 9.04 us .. 9.43 us | ok |
| branch replace all changed (20 readers) | 14 | 188.60 us | 188.04 us | 0.997x | 186.80 us .. 191.36 us | 186.08 us .. 192.13 us | ok |
| branch plain all changed (20 readers) | 14 | 21.72 us | 21.80 us | 1.004x | 21.47 us .. 22.07 us | 21.44 us .. 23.70 us | ok |

### n = 50000, set branch-vs (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 2 | 123.52 us | 123.39 us | 0.999x | 123.14 us .. 123.90 us | 122.64 us .. 124.15 us | ok |
| branch plain identical | 2 | 4.49 us | 4.41 us | 0.981x | 4.36 us .. 4.62 us | 4.30 us .. 4.51 us | ok |
| branch replace identical (20 readers) | 2 | 190.60 us | 192.35 us | 1.009x | 190.32 us .. 190.88 us | 191.81 us .. 192.90 us | ok |
| branch plain identical (20 readers) | 2 | 4.44 us | 4.35 us | 0.980x | 4.43 us .. 4.45 us | 4.33 us .. 4.37 us | ok |
| branch replace one field changed | 2 | 122.11 us | 125.17 us | 1.025x | 121.67 us .. 122.56 us | 124.47 us .. 125.86 us | ok |
| branch plain one field changed | 2 | 5.70 us | 5.54 us | 0.972x | 5.63 us .. 5.78 us | 5.41 us .. 5.68 us | ok |
| branch replace one field changed (20 readers) | 2 | 190.16 us | 191.97 us | 1.010x | 188.63 us .. 191.68 us | 191.90 us .. 192.05 us | ok |
| branch plain one field changed (20 readers) | 2 | 8.78 us | 8.83 us | 1.006x | 8.74 us .. 8.82 us | 8.74 us .. 8.93 us | ok |
| branch replace all changed | 2 | 124.67 us | 124.74 us | 1.001x | 124.14 us .. 125.20 us | 124.59 us .. 124.89 us | ok |
| branch plain all changed | 2 | 9.55 us | 9.56 us | 1.001x | 9.48 us .. 9.62 us | 9.45 us .. 9.66 us | ok |
| branch replace all changed (20 readers) | 2 | 191.40 us | 192.12 us | 1.004x | 191.07 us .. 191.72 us | 191.66 us .. 192.58 us | ok |
| branch plain all changed (20 readers) | 2 | 22.33 us | 22.34 us | 1.000x | 22.33 us .. 22.34 us | 22.33 us .. 22.34 us | ok |

### n = 50000, set branch-vs (mobx)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 2 | 88.32 us | 90.05 us | 1.020x | 86.53 us .. 90.10 us | 88.98 us .. 91.11 us | ok |
| branch plain identical | 2 | 88.02 us | 90.44 us | 1.027x | 86.22 us .. 89.83 us | 88.85 us .. 92.03 us | ok |
| branch replace identical (20 readers) | 2 | 120.34 us | 120.92 us | 1.005x | 118.85 us .. 121.84 us | 120.69 us .. 121.14 us | ok |
| branch plain identical (20 readers) | 2 | 122.92 us | 124.27 us | 1.011x | 121.04 us .. 124.80 us | 124.23 us .. 124.30 us | ok |
| branch replace one field changed | 2 | 91.36 us | 91.88 us | 1.006x | 89.73 us .. 92.99 us | 91.62 us .. 92.15 us | ok |
| branch plain one field changed | 2 | 91.47 us | 91.34 us | 0.999x | 90.24 us .. 92.71 us | 91.05 us .. 91.63 us | ok |
| branch replace one field changed (20 readers) | 2 | 121.85 us | 122.03 us | 1.001x | 120.76 us .. 122.94 us | 121.85 us .. 122.21 us | ok |
| branch plain one field changed (20 readers) | 2 | 120.86 us | 122.17 us | 1.011x | 120.34 us .. 121.38 us | 122.16 us .. 122.18 us | ok |
| branch replace all changed | 2 | 92.07 us | 91.82 us | 0.997x | 90.98 us .. 93.17 us | 91.55 us .. 92.08 us | ok |
| branch plain all changed | 2 | 92.31 us | 92.16 us | 0.998x | 91.67 us .. 92.96 us | 92.06 us .. 92.26 us | ok |
| branch replace all changed (20 readers) | 2 | 123.30 us | 122.80 us | 0.996x | 122.54 us .. 124.07 us | 122.61 us .. 122.99 us | ok |
| branch plain all changed (20 readers) | 2 | 122.09 us | 122.50 us | 1.003x | 121.10 us .. 123.09 us | 121.78 us .. 123.23 us | ok |

### n = 50000, set computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 14 | 1.40 us | 1.41 us | 1.006x | 1.28 us .. 1.72 us | 1.29 us .. 1.58 us | ok |
| computed write + read in step | 14 | 1.69 us | 1.73 us | 1.027x | 1.57 us .. 1.91 us | 1.59 us .. 1.88 us | ok |
| computed switches sources in step | 14 | 2.41 us | 2.42 us | 1.006x | 2.35 us .. 2.50 us | 2.33 us .. 2.52 us | ok |
| computed chain x2 | 14 | 2.19 us | 2.19 us | 1.000x | 2.02 us .. 2.48 us | 2.03 us .. 2.25 us | ok |
| computed chain x3 | 14 | 2.47 us | 2.48 us | 1.006x | 2.34 us .. 2.61 us | 2.43 us .. 2.58 us | ok |

### n = 50000, set sub-branch (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 2 | 132.03 us | 134.10 us | 1.016x | 130.74 us .. 133.31 us | 133.94 us .. 134.26 us | ok |
| branch plain identical | 2 | 4.60 us | 4.38 us | 0.954x | 4.42 us .. 4.77 us | 4.32 us .. 4.44 us | ok |
| branch replace identical (20 readers) | 2 | 199.07 us | 200.69 us | 1.008x | 198.03 us .. 200.11 us | 200.20 us .. 201.18 us | ok |
| branch plain identical (20 readers) | 2 | 4.21 us | 4.48 us | 1.065x | 4.17 us .. 4.24 us | 4.34 us .. 4.62 us | LOSS |
| branch replace one field changed | 2 | 133.80 us | 135.47 us | 1.013x | 133.67 us .. 133.92 us | 134.92 us .. 136.02 us | ok |
| branch plain one field changed | 2 | 5.88 us | 6.23 us | 1.059x | 5.86 us .. 5.90 us | 6.19 us .. 6.27 us | LOSS |
| branch replace one field changed (20 readers) | 2 | 201.94 us | 200.50 us | 0.993x | 199.54 us .. 204.34 us | 199.32 us .. 201.68 us | ok |
| branch plain one field changed (20 readers) | 2 | 8.84 us | 8.91 us | 1.009x | 8.63 us .. 9.05 us | 8.90 us .. 8.93 us | ok |
| branch replace all changed | 2 | 136.81 us | 134.30 us | 0.982x | 135.12 us .. 138.51 us | 133.78 us .. 134.82 us | ok |
| branch plain all changed | 2 | 16.35 us | 16.22 us | 0.992x | 16.24 us .. 16.45 us | 16.01 us .. 16.43 us | ok |
| branch replace all changed (20 readers) | 2 | 201.17 us | 201.99 us | 1.004x | 199.76 us .. 202.58 us | 201.06 us .. 202.92 us | ok |
| branch plain all changed (20 readers) | 2 | 28.42 us | 28.68 us | 1.009x | 28.29 us .. 28.56 us | 28.47 us .. 28.90 us | ok |

### n = 50000, set types4 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x4 field write | 14 | 0.49 us | 0.49 us | 1.006x | 0.47 us .. 0.52 us | 0.47 us .. 0.52 us | ok |
| types x4 field read (100) | 14 | 1.59 us | 1.60 us | 1.005x | 1.57 us .. 1.65 us | 1.57 us .. 1.65 us | ok |
| types x4 create | 14 | 8.58 us | 8.58 us | 1.000x | 8.43 us .. 8.73 us | 8.46 us .. 8.80 us | ok |

## LOSSES (ratio above 1.05, ranges do not overlap)

- n=50000 sub-branch (crafterSub) branch plain identical (20 readers): 1.065x, 4.21 us -> 4.48 us
- n=50000 sub-branch (crafterSub) branch plain one field changed: 1.059x, 5.88 us -> 6.23 us

## Gains (10 % or more, ranges do not overlap)

none

## Above 5 % with overlapping ranges (not a loss by the rule)

- n=2000 computed (crafter) computed write + read in step: 1.095x, 1.40 us -> 1.53 us

## Witnesses (before of this session against the reference figures; more than 10 % away voids the session)

