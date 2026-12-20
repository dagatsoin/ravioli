# Judge: /tmp/pc1-res/readers

Passes with both builds: 14. Rule: LOSS = median ratio above 1.05 and the ranges of the passes do not overlap; gain = ratio 0.90 or less without overlap.


### n = 2000, set rd-computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 1.13 us | 1.12 us | 0.990x | 1.11 us .. 1.20 us | 1.07 us .. 1.18 us | ok |
| computed write + read in step | 10 | 1.77 us | 1.52 us | 0.859x | 1.65 us .. 1.79 us | 1.42 us .. 1.55 us | gain |
| computed switches sources in step | 10 | 2.43 us | 2.27 us | 0.935x | 2.31 us .. 2.46 us | 2.20 us .. 2.39 us | ok |
| computed chain x2 | 10 | 2.01 us | 1.99 us | 0.989x | 1.90 us .. 2.14 us | 1.95 us .. 2.01 us | ok |
| computed chain x3 | 10 | 2.41 us | 2.30 us | 0.958x | 2.37 us .. 2.74 us | 2.24 us .. 2.34 us | ok |

### n = 2000, set rd-main (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field [500 readers] | 10 | 0.44 us | 0.45 us | 1.028x | 0.42 us .. 0.47 us | 0.43 us .. 0.47 us | ok |
| element field [500 readers] | 10 | 1.62 us | 1.63 us | 1.007x | 1.56 us .. 1.67 us | 1.60 us .. 1.67 us | ok |
| push / pop [500 readers] | 10 | 9.32 us | 9.35 us | 1.004x | 9.12 us .. 9.75 us | 9.27 us .. 9.59 us | ok |
| map value [500 readers] | 10 | 1.75 us | 1.73 us | 0.986x | 1.73 us .. 1.85 us | 1.72 us .. 1.77 us | ok |
| set member [500 readers] | 10 | 2.76 us | 2.79 us | 1.012x | 2.69 us .. 2.82 us | 2.73 us .. 2.89 us | ok |
| set member (rotating) [500 readers] | 10 | 2.56 us | 2.58 us | 1.006x | 2.53 us .. 2.83 us | 2.49 us .. 2.65 us | ok |
| step without change [500 readers] | 10 | 0.21 us | 0.21 us | 0.999x | 0.21 us .. 0.24 us | 0.21 us .. 0.27 us | ok |
| insert at head [500 readers] | 10 | 9.71 us | 9.83 us | 1.012x | 9.55 us .. 10.28 us | 9.50 us .. 10.64 us | ok |
| move one element [500 readers] | 10 | 1.46 us | 1.43 us | 0.980x | 1.42 us .. 1.51 us | 1.39 us .. 1.47 us | ok |

### n = 2000, set rd-sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field [500 readers] | 14 | 0.58 us | 0.58 us | 0.998x | 0.55 us .. 0.61 us | 0.55 us .. 0.62 us | ok |
| element field [500 readers] | 14 | 1.79 us | 1.98 us | 1.110x | 1.73 us .. 1.84 us | 1.93 us .. 2.44 us | LOSS |
| push / pop [500 readers] | 14 | 12.86 us | 12.72 us | 0.990x | 12.29 us .. 13.60 us | 12.08 us .. 13.69 us | ok |
| map value [500 readers] | 14 | 1.93 us | 2.11 us | 1.092x | 1.86 us .. 2.22 us | 2.06 us .. 2.25 us | slow? (ranges overlap) |
| set member [500 readers] | 14 | 4.19 us | 4.16 us | 0.992x | 3.82 us .. 4.80 us | 3.99 us .. 4.53 us | ok |
| set member (rotating) [500 readers] | 14 | 3.83 us | 3.79 us | 0.989x | 3.69 us .. 4.70 us | 3.67 us .. 3.98 us | ok |
| step without change [500 readers] | 14 | 0.22 us | 0.22 us | 0.999x | 0.21 us .. 0.27 us | 0.21 us .. 0.26 us | ok |
| insert at head [500 readers] | 14 | 13.20 us | 13.22 us | 1.001x | 12.81 us .. 14.66 us | 12.77 us .. 13.86 us | ok |
| move one element [500 readers] | 14 | 6.79 us | 6.76 us | 0.996x | 6.62 us .. 7.34 us | 6.63 us .. 7.50 us | ok |

### n = 50000, set rd-computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 1.35 us | 1.42 us | 1.046x | 1.29 us .. 1.47 us | 1.28 us .. 1.50 us | ok |
| computed write + read in step | 10 | 1.91 us | 1.75 us | 0.919x | 1.76 us .. 2.08 us | 1.61 us .. 1.91 us | ok |
| computed switches sources in step | 10 | 2.62 us | 2.40 us | 0.917x | 2.56 us .. 2.76 us | 2.35 us .. 2.57 us | ok |
| computed chain x2 | 10 | 2.16 us | 2.16 us | 0.999x | 2.08 us .. 2.32 us | 2.09 us .. 2.26 us | ok |
| computed chain x3 | 10 | 2.55 us | 2.51 us | 0.985x | 2.46 us .. 2.60 us | 2.34 us .. 2.98 us | ok |

### n = 50000, set rd-main (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field [1000 readers] | 10 | 0.51 us | 0.48 us | 0.937x | 0.47 us .. 0.60 us | 0.47 us .. 0.53 us | ok |
| element field [1000 readers] | 10 | 1.80 us | 1.93 us | 1.070x | 1.73 us .. 1.94 us | 1.87 us .. 1.99 us | slow? (ranges overlap) |
| push / pop [1000 readers] | 10 | 9.73 us | 10.12 us | 1.040x | 9.62 us .. 10.16 us | 9.61 us .. 10.33 us | ok |
| map value [1000 readers] | 10 | 1.94 us | 2.02 us | 1.041x | 1.87 us .. 1.97 us | 1.97 us .. 2.39 us | ok |
| set member [1000 readers] | 10 | 2.84 us | 2.83 us | 0.996x | 2.74 us .. 3.01 us | 2.61 us .. 2.98 us | ok |
| set member (rotating) [1000 readers] | 10 | 2.63 us | 2.73 us | 1.038x | 2.60 us .. 2.97 us | 2.62 us .. 2.90 us | ok |
| step without change [1000 readers] | 10 | 0.22 us | 0.22 us | 0.978x | 0.21 us .. 0.23 us | 0.22 us .. 0.25 us | ok |
| insert at head [1000 readers] | 10 | 17.58 us | 17.37 us | 0.988x | 17.26 us .. 17.72 us | 17.14 us .. 17.66 us | ok |
| move one element [1000 readers] | 10 | 15.47 us | 15.54 us | 1.005x | 15.35 us .. 16.36 us | 15.34 us .. 15.78 us | ok |

### n = 50000, set rd-sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field [1000 readers] | 14 | 0.71 us | 0.72 us | 1.009x | 0.69 us .. 0.80 us | 0.67 us .. 0.90 us | ok |
| element field [1000 readers] | 14 | 1.99 us | 2.29 us | 1.152x | 1.90 us .. 2.11 us | 2.15 us .. 2.42 us | LOSS |
| push / pop [1000 readers] | 14 | 13.32 us | 13.07 us | 0.982x | 12.70 us .. 14.05 us | 12.69 us .. 14.13 us | ok |
| map value [1000 readers] | 14 | 2.12 us | 2.48 us | 1.171x | 2.05 us .. 2.28 us | 2.34 us .. 2.60 us | LOSS |
| set member [1000 readers] | 14 | 4.33 us | 4.30 us | 0.995x | 4.11 us .. 4.72 us | 4.13 us .. 4.61 us | ok |
| set member (rotating) [1000 readers] | 14 | 4.08 us | 4.17 us | 1.022x | 3.98 us .. 4.25 us | 4.09 us .. 4.69 us | ok |
| step without change [1000 readers] | 14 | 0.23 us | 0.23 us | 1.001x | 0.22 us .. 0.28 us | 0.22 us .. 0.29 us | ok |
| insert at head [1000 readers] | 14 | 21.14 us | 21.01 us | 0.994x | 20.83 us .. 21.88 us | 20.52 us .. 21.42 us | ok |
| move one element [1000 readers] | 14 | 20.85 us | 20.97 us | 1.006x | 20.67 us .. 21.40 us | 20.72 us .. 21.63 us | ok |

## LOSSES (ratio above 1.05, ranges do not overlap)

- n=2000 rd-sub-main (crafterSub) element field [500 readers]: 1.110x, 1.79 us -> 1.98 us
- n=50000 rd-sub-main (crafterSub) element field [1000 readers]: 1.152x, 1.99 us -> 2.29 us
- n=50000 rd-sub-main (crafterSub) map value [1000 readers]: 1.171x, 2.12 us -> 2.48 us

## Gains (10 % or more, ranges do not overlap)

- n=2000 rd-computed (crafter) computed write + read in step: 0.859x, 1.77 us -> 1.52 us

## Above 5 % with overlapping ranges (not a loss by the rule)

- n=2000 rd-sub-main (crafterSub) map value [500 readers]: 1.092x, 1.93 us -> 2.11 us
- n=50000 rd-main (crafter) element field [1000 readers]: 1.070x, 1.80 us -> 1.93 us

## Witnesses (before of this session against the reference figures; more than 10 % away voids the session)

