# Judge: /tmp/pc1-judge/cf-bis-58d4234-0283ffa

Passes with both builds: 14. Rule: LOSS = median ratio above 1.05 and the ranges of the passes do not overlap; gain = ratio 0.90 or less without overlap.


### n = 2000, set branch (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 118.96 us | 118.23 us | 0.994x | 117.17 us .. 120.00 us | 116.45 us .. 119.79 us | ok |
| branch plain identical | 14 | 4.02 us | 4.05 us | 1.007x | 3.95 us .. 4.45 us | 3.98 us .. 4.49 us | ok |
| branch replace identical (20 readers) | 14 | 174.24 us | 184.62 us | 1.060x | 172.56 us .. 175.76 us | 183.05 us .. 187.10 us | LOSS |
| branch plain identical (20 readers) | 14 | 4.02 us | 4.02 us | 1.001x | 3.97 us .. 4.07 us | 4.00 us .. 4.47 us | ok |
| branch replace one field changed | 14 | 119.05 us | 119.24 us | 1.002x | 116.52 us .. 121.73 us | 117.06 us .. 121.72 us | ok |
| branch plain one field changed | 14 | 5.10 us | 5.14 us | 1.007x | 5.01 us .. 5.23 us | 5.08 us .. 5.96 us | ok |
| branch replace one field changed (20 readers) | 14 | 174.35 us | 185.09 us | 1.062x | 172.00 us .. 176.37 us | 183.12 us .. 187.87 us | LOSS |
| branch plain one field changed (20 readers) | 14 | 8.43 us | 7.95 us | 0.942x | 7.95 us .. 8.86 us | 7.79 us .. 8.74 us | ok |
| branch replace all changed | 14 | 119.83 us | 119.92 us | 1.001x | 117.25 us .. 121.23 us | 117.34 us .. 130.12 us | ok |
| branch plain all changed | 14 | 8.98 us | 9.03 us | 1.006x | 8.79 us .. 9.21 us | 8.94 us .. 9.41 us | ok |
| branch replace all changed (20 readers) | 14 | 175.08 us | 186.08 us | 1.063x | 172.85 us .. 177.61 us | 181.98 us .. 192.68 us | LOSS |
| branch plain all changed (20 readers) | 14 | 22.50 us | 21.07 us | 0.936x | 21.85 us .. 24.15 us | 20.85 us .. 21.86 us | ok |

### n = 2000, set branch-vs (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 3 | 116.61 us | 117.60 us | 1.009x | 115.16 us .. 131.10 us | 114.62 us .. 121.66 us | ok |
| branch plain identical | 3 | 3.99 us | 4.01 us | 1.003x | 3.98 us .. 4.01 us | 3.99 us .. 4.03 us | ok |
| branch replace identical (20 readers) | 3 | 172.74 us | 182.83 us | 1.058x | 170.75 us .. 173.39 us | 180.70 us .. 185.25 us | LOSS |
| branch plain identical (20 readers) | 3 | 3.97 us | 3.98 us | 1.002x | 3.97 us .. 4.04 us | 3.98 us .. 3.99 us | ok |
| branch replace one field changed | 3 | 118.44 us | 117.78 us | 0.994x | 114.74 us .. 119.06 us | 115.44 us .. 118.52 us | ok |
| branch plain one field changed | 3 | 5.18 us | 5.17 us | 0.999x | 5.18 us .. 5.30 us | 5.13 us .. 5.19 us | ok |
| branch replace one field changed (20 readers) | 3 | 173.61 us | 184.67 us | 1.064x | 170.18 us .. 173.91 us | 180.94 us .. 190.26 us | LOSS |
| branch plain one field changed (20 readers) | 3 | 8.02 us | 7.94 us | 0.991x | 7.98 us .. 8.18 us | 7.90 us .. 8.01 us | ok |
| branch replace all changed | 3 | 118.47 us | 117.85 us | 0.995x | 114.98 us .. 119.24 us | 116.01 us .. 119.89 us | ok |
| branch plain all changed | 3 | 8.95 us | 9.07 us | 1.014x | 8.87 us .. 9.11 us | 8.96 us .. 9.10 us | ok |
| branch replace all changed (20 readers) | 3 | 174.99 us | 184.33 us | 1.053x | 171.59 us .. 175.28 us | 181.84 us .. 185.13 us | LOSS |
| branch plain all changed (20 readers) | 3 | 22.55 us | 21.24 us | 0.942x | 22.33 us .. 23.63 us | 21.17 us .. 21.32 us | ok |

### n = 2000, set branch-vs (mobx)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 3 | 80.42 us | 79.81 us | 0.992x | 80.24 us .. 80.77 us | 79.62 us .. 84.60 us | ok |
| branch plain identical | 3 | 81.19 us | 79.79 us | 0.983x | 80.65 us .. 81.21 us | 79.20 us .. 83.53 us | ok |
| branch replace identical (20 readers) | 3 | 111.56 us | 110.25 us | 0.988x | 111.27 us .. 112.73 us | 110.11 us .. 110.62 us | ok |
| branch plain identical (20 readers) | 3 | 111.60 us | 110.30 us | 0.988x | 110.75 us .. 115.94 us | 109.95 us .. 111.20 us | ok |
| branch replace one field changed | 3 | 82.37 us | 81.86 us | 0.994x | 81.79 us .. 82.62 us | 81.07 us .. 82.27 us | ok |
| branch plain one field changed | 3 | 83.83 us | 82.00 us | 0.978x | 82.66 us .. 84.26 us | 80.96 us .. 82.99 us | ok |
| branch replace one field changed (20 readers) | 3 | 111.42 us | 111.11 us | 0.997x | 110.88 us .. 111.67 us | 110.37 us .. 112.33 us | ok |
| branch plain one field changed (20 readers) | 3 | 112.12 us | 111.18 us | 0.992x | 111.41 us .. 112.36 us | 110.13 us .. 111.87 us | ok |
| branch replace all changed | 3 | 83.59 us | 83.44 us | 0.998x | 83.37 us .. 84.12 us | 83.31 us .. 83.51 us | ok |
| branch plain all changed | 3 | 83.58 us | 84.04 us | 1.006x | 83.46 us .. 85.03 us | 83.63 us .. 84.30 us | ok |
| branch replace all changed (20 readers) | 3 | 113.54 us | 112.84 us | 0.994x | 113.20 us .. 116.07 us | 112.67 us .. 113.09 us | ok |
| branch plain all changed (20 readers) | 3 | 113.49 us | 112.96 us | 0.995x | 113.46 us .. 115.84 us | 112.90 us .. 113.85 us | ok |

### n = 2000, set computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 14 | 1.15 us | 1.14 us | 0.988x | 1.09 us .. 1.34 us | 1.07 us .. 1.18 us | ok |
| computed write + read in step | 14 | 1.75 us | 1.40 us | 0.798x | 1.63 us .. 1.86 us | 1.35 us .. 1.51 us | gain |
| computed switches sources in step | 14 | 2.43 us | 2.26 us | 0.931x | 2.30 us .. 2.53 us | 2.21 us .. 2.33 us | ok |
| computed chain x2 | 14 | 2.04 us | 2.01 us | 0.983x | 1.91 us .. 2.11 us | 1.93 us .. 2.09 us | ok |
| computed chain x3 | 14 | 2.39 us | 2.30 us | 0.961x | 2.36 us .. 2.52 us | 2.24 us .. 2.43 us | ok |

### n = 2000, set sub-branch (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 2 | 130.81 us | 127.42 us | 0.974x | 127.99 us .. 133.64 us | 127.36 us .. 127.48 us | ok |
| branch plain identical | 2 | 4.24 us | 4.21 us | 0.992x | 4.19 us .. 4.29 us | 4.19 us .. 4.22 us | ok |
| branch replace identical (20 readers) | 2 | 188.35 us | 200.29 us | 1.063x | 186.72 us .. 189.99 us | 196.44 us .. 204.15 us | LOSS |
| branch plain identical (20 readers) | 2 | 4.10 us | 4.02 us | 0.982x | 4.01 us .. 4.18 us | 4.02 us .. 4.03 us | ok |
| branch replace one field changed | 2 | 131.49 us | 133.37 us | 1.014x | 129.22 us .. 133.77 us | 132.57 us .. 134.17 us | ok |
| branch plain one field changed | 2 | 5.73 us | 5.78 us | 1.009x | 5.66 us .. 5.79 us | 5.76 us .. 5.80 us | ok |
| branch replace one field changed (20 readers) | 2 | 185.47 us | 197.68 us | 1.066x | 183.60 us .. 187.34 us | 195.67 us .. 199.69 us | LOSS |
| branch plain one field changed (20 readers) | 2 | 8.43 us | 8.58 us | 1.018x | 8.32 us .. 8.55 us | 8.37 us .. 8.79 us | ok |
| branch replace all changed | 2 | 132.20 us | 132.87 us | 1.005x | 130.28 us .. 134.12 us | 131.70 us .. 134.05 us | ok |
| branch plain all changed | 2 | 15.70 us | 15.62 us | 0.995x | 15.57 us .. 15.82 us | 15.59 us .. 15.64 us | ok |
| branch replace all changed (20 readers) | 2 | 189.00 us | 200.99 us | 1.063x | 187.59 us .. 190.41 us | 199.92 us .. 202.06 us | LOSS |
| branch plain all changed (20 readers) | 2 | 30.08 us | 27.94 us | 0.929x | 29.96 us .. 30.19 us | 27.62 us .. 28.25 us | ok |

### n = 2000, set types4 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x4 field write | 14 | 0.49 us | 0.50 us | 1.019x | 0.47 us .. 0.51 us | 0.47 us .. 0.54 us | ok |
| types x4 field read (100) | 14 | 1.52 us | 1.64 us | 1.082x | 1.48 us .. 1.68 us | 1.59 us .. 1.85 us | slow? (ranges overlap) |
| types x4 create | 14 | 8.55 us | 8.54 us | 0.999x | 8.45 us .. 8.63 us | 8.45 us .. 9.47 us | ok |

### n = 50000, set branch (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 120.13 us | 120.17 us | 1.000x | 116.64 us .. 123.35 us | 117.56 us .. 121.92 us | ok |
| branch plain identical | 14 | 4.27 us | 4.18 us | 0.979x | 4.14 us .. 4.44 us | 4.12 us .. 4.30 us | ok |
| branch replace identical (20 readers) | 14 | 177.41 us | 188.23 us | 1.061x | 174.39 us .. 179.49 us | 185.15 us .. 189.85 us | LOSS |
| branch plain identical (20 readers) | 14 | 4.24 us | 4.16 us | 0.980x | 4.18 us .. 4.32 us | 4.10 us .. 4.28 us | ok |
| branch replace one field changed | 14 | 121.59 us | 122.25 us | 1.005x | 119.74 us .. 125.70 us | 120.37 us .. 125.86 us | ok |
| branch plain one field changed | 14 | 5.26 us | 5.30 us | 1.009x | 5.13 us .. 5.44 us | 5.22 us .. 6.06 us | ok |
| branch replace one field changed (20 readers) | 14 | 177.12 us | 188.18 us | 1.062x | 175.04 us .. 183.45 us | 186.46 us .. 193.20 us | LOSS |
| branch plain one field changed (20 readers) | 14 | 8.49 us | 8.25 us | 0.971x | 8.13 us .. 9.71 us | 8.02 us .. 8.92 us | ok |
| branch replace all changed | 14 | 122.10 us | 123.04 us | 1.008x | 120.23 us .. 125.13 us | 121.36 us .. 126.19 us | ok |
| branch plain all changed | 14 | 9.11 us | 9.14 us | 1.004x | 8.89 us .. 9.35 us | 9.03 us .. 9.47 us | ok |
| branch replace all changed (20 readers) | 14 | 177.37 us | 188.83 us | 1.065x | 174.98 us .. 180.95 us | 187.78 us .. 193.85 us | LOSS |
| branch plain all changed (20 readers) | 14 | 22.70 us | 21.82 us | 0.961x | 22.34 us .. 25.02 us | 21.44 us .. 22.25 us | ok |

### n = 50000, set branch-vs (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 2 | 120.81 us | 122.86 us | 1.017x | 119.71 us .. 121.91 us | 121.64 us .. 124.09 us | ok |
| branch plain identical | 2 | 4.37 us | 4.30 us | 0.984x | 4.33 us .. 4.41 us | 4.27 us .. 4.33 us | ok |
| branch replace identical (20 readers) | 2 | 180.91 us | 189.72 us | 1.049x | 180.68 us .. 181.14 us | 188.45 us .. 190.99 us | ok |
| branch plain identical (20 readers) | 2 | 4.43 us | 4.38 us | 0.988x | 4.42 us .. 4.44 us | 4.35 us .. 4.40 us | ok |
| branch replace one field changed | 2 | 123.83 us | 125.20 us | 1.011x | 122.92 us .. 124.75 us | 125.03 us .. 125.38 us | ok |
| branch plain one field changed | 2 | 5.67 us | 5.69 us | 1.003x | 5.59 us .. 5.75 us | 5.68 us .. 5.69 us | ok |
| branch replace one field changed (20 readers) | 2 | 184.32 us | 191.88 us | 1.041x | 181.25 us .. 187.39 us | 191.81 us .. 191.94 us | ok |
| branch plain one field changed (20 readers) | 2 | 9.69 us | 8.66 us | 0.894x | 9.57 us .. 9.80 us | 8.66 us .. 8.67 us | gain |
| branch replace all changed | 2 | 124.29 us | 126.17 us | 1.015x | 122.85 us .. 125.72 us | 124.98 us .. 127.36 us | ok |
| branch plain all changed | 2 | 9.56 us | 9.56 us | 1.000x | 9.51 us .. 9.61 us | 9.54 us .. 9.59 us | ok |
| branch replace all changed (20 readers) | 2 | 183.29 us | 192.35 us | 1.049x | 181.21 us .. 185.38 us | 191.40 us .. 193.30 us | ok |
| branch plain all changed (20 readers) | 2 | 23.26 us | 22.12 us | 0.951x | 23.10 us .. 23.42 us | 22.12 us .. 22.13 us | ok |

### n = 50000, set branch-vs (mobx)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 2 | 89.37 us | 92.56 us | 1.036x | 88.90 us .. 89.84 us | 90.36 us .. 94.76 us | ok |
| branch plain identical | 2 | 89.91 us | 92.55 us | 1.029x | 89.65 us .. 90.17 us | 90.62 us .. 94.49 us | ok |
| branch replace identical (20 readers) | 2 | 119.71 us | 124.29 us | 1.038x | 116.91 us .. 122.52 us | 123.75 us .. 124.84 us | ok |
| branch plain identical (20 readers) | 2 | 123.00 us | 128.47 us | 1.044x | 120.20 us .. 125.81 us | 127.38 us .. 129.56 us | ok |
| branch replace one field changed | 2 | 90.97 us | 96.24 us | 1.058x | 89.26 us .. 92.68 us | 95.47 us .. 97.00 us | LOSS |
| branch plain one field changed | 2 | 90.80 us | 95.83 us | 1.055x | 88.96 us .. 92.64 us | 95.21 us .. 96.45 us | LOSS |
| branch replace one field changed (20 readers) | 2 | 121.29 us | 125.30 us | 1.033x | 119.40 us .. 123.18 us | 124.10 us .. 126.49 us | ok |
| branch plain one field changed (20 readers) | 2 | 121.11 us | 128.80 us | 1.064x | 118.85 us .. 123.36 us | 126.86 us .. 130.73 us | LOSS |
| branch replace all changed | 2 | 91.68 us | 96.27 us | 1.050x | 89.95 us .. 93.42 us | 95.56 us .. 96.98 us | LOSS |
| branch plain all changed | 2 | 91.55 us | 96.50 us | 1.054x | 89.83 us .. 93.27 us | 95.57 us .. 97.43 us | LOSS |
| branch replace all changed (20 readers) | 2 | 121.15 us | 126.04 us | 1.040x | 119.95 us .. 122.36 us | 125.11 us .. 126.97 us | ok |
| branch plain all changed (20 readers) | 2 | 123.52 us | 127.09 us | 1.029x | 120.70 us .. 126.34 us | 125.64 us .. 128.54 us | ok |

### n = 50000, set computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 14 | 1.34 us | 1.43 us | 1.068x | 1.26 us .. 1.60 us | 1.26 us .. 1.55 us | slow? (ranges overlap) |
| computed write + read in step | 14 | 1.94 us | 1.66 us | 0.858x | 1.76 us .. 1.96 us | 1.58 us .. 1.89 us | ok |
| computed switches sources in step | 14 | 2.57 us | 2.41 us | 0.939x | 2.50 us .. 2.63 us | 2.36 us .. 2.89 us | ok |
| computed chain x2 | 14 | 2.19 us | 2.21 us | 1.010x | 2.12 us .. 2.30 us | 2.07 us .. 2.36 us | ok |
| computed chain x3 | 14 | 2.53 us | 2.48 us | 0.981x | 2.48 us .. 2.67 us | 2.35 us .. 2.56 us | ok |

### n = 50000, set sub-branch (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 2 | 134.03 us | 131.76 us | 0.983x | 133.99 us .. 134.07 us | 130.82 us .. 132.69 us | ok |
| branch plain identical | 2 | 4.35 us | 4.38 us | 1.005x | 4.35 us .. 4.36 us | 4.35 us .. 4.40 us | ok |
| branch replace identical (20 readers) | 2 | 191.74 us | 199.63 us | 1.041x | 190.67 us .. 192.80 us | 197.23 us .. 202.03 us | ok |
| branch plain identical (20 readers) | 2 | 4.33 us | 4.22 us | 0.976x | 4.18 us .. 4.47 us | 4.20 us .. 4.24 us | ok |
| branch replace one field changed | 2 | 134.83 us | 134.20 us | 0.995x | 133.41 us .. 136.25 us | 132.31 us .. 136.10 us | ok |
| branch plain one field changed | 2 | 5.84 us | 5.83 us | 0.998x | 5.82 us .. 5.87 us | 5.77 us .. 5.88 us | ok |
| branch replace one field changed (20 readers) | 2 | 188.85 us | 200.34 us | 1.061x | 188.31 us .. 189.38 us | 197.41 us .. 203.27 us | LOSS |
| branch plain one field changed (20 readers) | 2 | 8.64 us | 8.86 us | 1.025x | 8.57 us .. 8.71 us | 8.70 us .. 9.02 us | ok |
| branch replace all changed | 2 | 135.84 us | 134.86 us | 0.993x | 134.61 us .. 137.06 us | 132.76 us .. 136.95 us | ok |
| branch plain all changed | 2 | 16.01 us | 16.02 us | 1.001x | 15.91 us .. 16.11 us | 16.00 us .. 16.04 us | ok |
| branch replace all changed (20 readers) | 2 | 192.51 us | 200.83 us | 1.043x | 191.07 us .. 193.95 us | 198.12 us .. 203.54 us | ok |
| branch plain all changed (20 readers) | 2 | 31.17 us | 28.90 us | 0.927x | 31.05 us .. 31.30 us | 28.63 us .. 29.18 us | ok |

### n = 50000, set types4 (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| types x4 field write | 14 | 0.50 us | 0.50 us | 0.998x | 0.47 us .. 0.54 us | 0.48 us .. 0.62 us | ok |
| types x4 field read (100) | 14 | 1.55 us | 1.59 us | 1.025x | 1.46 us .. 1.60 us | 1.55 us .. 1.65 us | ok |
| types x4 create | 14 | 8.55 us | 8.56 us | 1.001x | 8.42 us .. 8.69 us | 8.44 us .. 8.83 us | ok |

## LOSSES (ratio above 1.05, ranges do not overlap)

- n=2000 branch (crafter) branch replace identical (20 readers): 1.060x, 174.24 us -> 184.62 us
- n=2000 branch (crafter) branch replace one field changed (20 readers): 1.062x, 174.35 us -> 185.09 us
- n=2000 branch (crafter) branch replace all changed (20 readers): 1.063x, 175.08 us -> 186.08 us
- n=2000 branch-vs (crafter) branch replace identical (20 readers): 1.058x, 172.74 us -> 182.83 us
- n=2000 branch-vs (crafter) branch replace one field changed (20 readers): 1.064x, 173.61 us -> 184.67 us
- n=2000 branch-vs (crafter) branch replace all changed (20 readers): 1.053x, 174.99 us -> 184.33 us
- n=2000 sub-branch (crafterSub) branch replace identical (20 readers): 1.063x, 188.35 us -> 200.29 us
- n=2000 sub-branch (crafterSub) branch replace one field changed (20 readers): 1.066x, 185.47 us -> 197.68 us
- n=2000 sub-branch (crafterSub) branch replace all changed (20 readers): 1.063x, 189.00 us -> 200.99 us
- n=50000 branch (crafter) branch replace identical (20 readers): 1.061x, 177.41 us -> 188.23 us
- n=50000 branch (crafter) branch replace one field changed (20 readers): 1.062x, 177.12 us -> 188.18 us
- n=50000 branch (crafter) branch replace all changed (20 readers): 1.065x, 177.37 us -> 188.83 us
- n=50000 branch-vs (mobx) branch replace one field changed: 1.058x, 90.97 us -> 96.24 us
- n=50000 branch-vs (mobx) branch plain one field changed: 1.055x, 90.80 us -> 95.83 us
- n=50000 branch-vs (mobx) branch plain one field changed (20 readers): 1.064x, 121.11 us -> 128.80 us
- n=50000 branch-vs (mobx) branch replace all changed: 1.050x, 91.68 us -> 96.27 us
- n=50000 branch-vs (mobx) branch plain all changed: 1.054x, 91.55 us -> 96.50 us
- n=50000 sub-branch (crafterSub) branch replace one field changed (20 readers): 1.061x, 188.85 us -> 200.34 us

## Gains (10 % or more, ranges do not overlap)

- n=2000 computed (crafter) computed write + read in step: 0.798x, 1.75 us -> 1.40 us
- n=50000 branch-vs (crafter) branch plain one field changed (20 readers): 0.894x, 9.69 us -> 8.66 us

## Above 5 % with overlapping ranges (not a loss by the rule)

- n=2000 types4 (crafter) types x4 field read (100): 1.082x, 1.52 us -> 1.64 us
- n=50000 computed (crafter) computed write: 1.068x, 1.34 us -> 1.43 us

## Witnesses (before of this session against the reference figures; more than 10 % away voids the session)

