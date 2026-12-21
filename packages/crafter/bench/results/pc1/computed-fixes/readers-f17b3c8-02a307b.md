# Judge: /tmp/pc1-res/readers2

Passes with both builds: 10. Rule: LOSS = median ratio above 1.05 and the ranges of the passes do not overlap; gain = ratio 0.90 or less without overlap.


### n = 2000, set rd-computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 1.10 us | 1.11 us | 1.004x | 1.08 us .. 1.15 us | 1.05 us .. 1.22 us | ok |
| computed write + read in step | 10 | 1.54 us | 1.43 us | 0.926x | 1.43 us .. 1.62 us | 1.37 us .. 1.53 us | ok |
| computed switches sources in step | 10 | 2.28 us | 2.25 us | 0.988x | 2.18 us .. 2.33 us | 2.15 us .. 2.35 us | ok |
| computed chain x2 | 10 | 1.99 us | 1.99 us | 1.000x | 1.89 us .. 2.06 us | 1.87 us .. 2.05 us | ok |
| computed chain x3 | 10 | 2.30 us | 2.30 us | 0.999x | 2.23 us .. 2.38 us | 2.25 us .. 2.33 us | ok |

### n = 2000, set rd-main (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field [500 readers] | 10 | 0.45 us | 0.46 us | 1.039x | 0.43 us .. 0.49 us | 0.44 us .. 0.49 us | ok |
| element field [500 readers] | 10 | 1.63 us | 1.58 us | 0.971x | 1.57 us .. 1.92 us | 1.51 us .. 1.68 us | ok |
| push / pop [500 readers] | 10 | 9.30 us | 9.50 us | 1.022x | 9.21 us .. 9.43 us | 9.24 us .. 10.04 us | ok |
| map value [500 readers] | 10 | 1.75 us | 1.75 us | 0.997x | 1.66 us .. 1.77 us | 1.68 us .. 1.79 us | ok |
| set member [500 readers] | 10 | 2.77 us | 2.75 us | 0.995x | 2.72 us .. 2.83 us | 2.71 us .. 2.85 us | ok |
| set member (rotating) [500 readers] | 10 | 2.57 us | 2.56 us | 0.997x | 2.49 us .. 2.66 us | 2.46 us .. 2.85 us | ok |
| step without change [500 readers] | 10 | 0.21 us | 0.22 us | 1.012x | 0.21 us .. 0.25 us | 0.21 us .. 0.24 us | ok |
| insert at head [500 readers] | 10 | 9.67 us | 9.88 us | 1.022x | 9.56 us .. 10.44 us | 9.66 us .. 10.33 us | ok |
| move one element [500 readers] | 10 | 1.43 us | 1.45 us | 1.012x | 1.40 us .. 1.48 us | 1.42 us .. 1.51 us | ok |

### n = 2000, set rd-sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field [500 readers] | 10 | 0.58 us | 0.58 us | 1.012x | 0.56 us .. 0.61 us | 0.56 us .. 0.78 us | ok |
| element field [500 readers] | 10 | 1.97 us | 1.94 us | 0.984x | 1.96 us .. 2.08 us | 1.76 us .. 2.06 us | ok |
| push / pop [500 readers] | 10 | 12.31 us | 12.69 us | 1.031x | 12.14 us .. 12.89 us | 12.38 us .. 13.50 us | ok |
| map value [500 readers] | 10 | 2.12 us | 2.12 us | 0.997x | 2.05 us .. 2.19 us | 1.88 us .. 2.23 us | ok |
| set member [500 readers] | 10 | 4.08 us | 4.16 us | 1.020x | 3.92 us .. 4.21 us | 3.89 us .. 4.30 us | ok |
| set member (rotating) [500 readers] | 10 | 3.84 us | 3.83 us | 0.995x | 3.74 us .. 3.96 us | 3.73 us .. 4.28 us | ok |
| step without change [500 readers] | 10 | 0.22 us | 0.26 us | 1.166x | 0.21 us .. 0.30 us | 0.22 us .. 0.26 us | slow? (ranges overlap) |
| insert at head [500 readers] | 10 | 13.03 us | 13.13 us | 1.008x | 12.61 us .. 14.96 us | 12.93 us .. 13.97 us | ok |
| move one element [500 readers] | 10 | 6.76 us | 6.79 us | 1.005x | 6.62 us .. 7.52 us | 6.57 us .. 6.88 us | ok |

### n = 50000, set rd-computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 1.41 us | 1.42 us | 1.005x | 1.28 us .. 1.51 us | 1.23 us .. 1.49 us | ok |
| computed write + read in step | 10 | 1.71 us | 1.71 us | 0.997x | 1.64 us .. 1.84 us | 1.60 us .. 1.77 us | ok |
| computed switches sources in step | 10 | 2.46 us | 2.42 us | 0.984x | 2.35 us .. 2.84 us | 2.34 us .. 2.51 us | ok |
| computed chain x2 | 10 | 2.19 us | 2.21 us | 1.011x | 2.12 us .. 2.30 us | 2.15 us .. 2.28 us | ok |
| computed chain x3 | 10 | 2.52 us | 2.53 us | 1.002x | 2.42 us .. 2.58 us | 2.47 us .. 2.62 us | ok |

### n = 50000, set rd-main (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field [1000 readers] | 10 | 0.49 us | 0.50 us | 1.013x | 0.48 us .. 0.56 us | 0.47 us .. 0.53 us | ok |
| element field [1000 readers] | 10 | 1.94 us | 1.93 us | 0.993x | 1.86 us .. 2.21 us | 1.81 us .. 2.32 us | ok |
| push / pop [1000 readers] | 10 | 9.83 us | 9.81 us | 0.998x | 9.65 us .. 10.01 us | 9.58 us .. 10.47 us | ok |
| map value [1000 readers] | 10 | 2.02 us | 2.00 us | 0.988x | 1.94 us .. 2.11 us | 1.98 us .. 2.34 us | ok |
| set member [1000 readers] | 10 | 2.84 us | 2.80 us | 0.986x | 2.64 us .. 3.01 us | 2.73 us .. 2.96 us | ok |
| set member (rotating) [1000 readers] | 10 | 2.68 us | 2.67 us | 0.995x | 2.56 us .. 2.87 us | 2.58 us .. 2.71 us | ok |
| step without change [1000 readers] | 10 | 0.22 us | 0.22 us | 0.983x | 0.22 us .. 0.24 us | 0.21 us .. 0.23 us | ok |
| insert at head [1000 readers] | 10 | 17.43 us | 17.50 us | 1.004x | 17.19 us .. 19.41 us | 17.15 us .. 17.73 us | ok |
| move one element [1000 readers] | 10 | 15.49 us | 15.53 us | 1.002x | 15.44 us .. 16.63 us | 15.35 us .. 16.01 us | ok |

### n = 50000, set rd-sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field [1000 readers] | 10 | 0.73 us | 0.72 us | 0.987x | 0.69 us .. 0.81 us | 0.66 us .. 0.75 us | ok |
| element field [1000 readers] | 10 | 2.24 us | 2.24 us | 1.002x | 2.06 us .. 2.35 us | 2.09 us .. 2.35 us | ok |
| push / pop [1000 readers] | 10 | 13.06 us | 13.25 us | 1.015x | 12.70 us .. 13.47 us | 13.03 us .. 14.55 us | ok |
| map value [1000 readers] | 10 | 2.48 us | 2.46 us | 0.992x | 2.18 us .. 2.67 us | 2.19 us .. 2.51 us | ok |
| set member [1000 readers] | 10 | 4.39 us | 4.36 us | 0.992x | 4.28 us .. 4.53 us | 3.99 us .. 4.79 us | ok |
| set member (rotating) [1000 readers] | 10 | 4.17 us | 4.17 us | 1.001x | 4.05 us .. 4.34 us | 4.09 us .. 4.36 us | ok |
| step without change [1000 readers] | 10 | 0.23 us | 0.23 us | 1.024x | 0.22 us .. 0.25 us | 0.22 us .. 0.29 us | ok |
| insert at head [1000 readers] | 10 | 21.15 us | 21.29 us | 1.007x | 20.57 us .. 21.48 us | 20.78 us .. 21.70 us | ok |
| move one element [1000 readers] | 10 | 21.01 us | 20.97 us | 0.998x | 20.72 us .. 21.53 us | 20.82 us .. 21.48 us | ok |

## LOSSES (ratio above 1.05, ranges do not overlap)

none

## Gains (10 % or more, ranges do not overlap)

none

## Above 5 % with overlapping ranges (not a loss by the rule)

- n=2000 rd-sub-main (crafterSub) step without change [500 readers]: 1.166x, 0.22 us -> 0.26 us

## Witnesses (before of this session against the reference figures; more than 10 % away voids the session)

