# Judge: /tmp/pc1-res/readers-bis-a

Passes with both builds: 14. Rule: LOSS = median ratio above 1.05 and the ranges of the passes do not overlap; gain = ratio 0.90 or less without overlap.


### n = 2000, set rd-sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field [500 readers] | 14 | 0.57 us | 0.58 us | 1.008x | 0.55 us .. 0.68 us | 0.55 us .. 0.61 us | ok |
| element field [500 readers] | 14 | 1.78 us | 1.98 us | 1.112x | 1.75 us .. 1.86 us | 1.95 us .. 2.10 us | LOSS |
| push / pop [500 readers] | 14 | 12.90 us | 12.60 us | 0.977x | 12.03 us .. 13.14 us | 12.17 us .. 13.12 us | ok |
| map value [500 readers] | 14 | 1.93 us | 2.14 us | 1.108x | 1.86 us .. 2.08 us | 2.06 us .. 2.20 us | slow? (ranges overlap) |
| set member [500 readers] | 14 | 4.07 us | 4.11 us | 1.009x | 4.00 us .. 4.30 us | 3.85 us .. 4.45 us | ok |
| set member (rotating) [500 readers] | 14 | 3.81 us | 3.84 us | 1.007x | 3.69 us .. 3.92 us | 3.68 us .. 3.96 us | ok |
| step without change [500 readers] | 14 | 0.22 us | 0.23 us | 1.031x | 0.21 us .. 0.27 us | 0.21 us .. 0.29 us | ok |
| insert at head [500 readers] | 14 | 13.12 us | 13.26 us | 1.010x | 12.64 us .. 13.62 us | 12.58 us .. 14.95 us | ok |
| move one element [500 readers] | 14 | 6.82 us | 6.82 us | 1.001x | 6.66 us .. 7.01 us | 6.63 us .. 9.13 us | ok |

### n = 50000, set rd-sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field [1000 readers] | 14 | 0.74 us | 0.72 us | 0.974x | 0.66 us .. 0.98 us | 0.67 us .. 0.79 us | ok |
| element field [1000 readers] | 14 | 2.05 us | 2.27 us | 1.108x | 1.98 us .. 2.18 us | 2.13 us .. 2.48 us | slow? (ranges overlap) |
| push / pop [1000 readers] | 14 | 13.38 us | 12.95 us | 0.968x | 12.64 us .. 13.83 us | 12.75 us .. 13.63 us | ok |
| map value [1000 readers] | 14 | 2.18 us | 2.49 us | 1.141x | 2.09 us .. 2.28 us | 2.29 us .. 2.98 us | LOSS |
| set member [1000 readers] | 14 | 4.36 us | 4.37 us | 1.002x | 4.04 us .. 4.51 us | 4.19 us .. 5.00 us | ok |
| set member (rotating) [1000 readers] | 14 | 4.16 us | 4.18 us | 1.005x | 3.96 us .. 4.30 us | 4.07 us .. 5.93 us | ok |
| step without change [1000 readers] | 14 | 0.23 us | 0.24 us | 1.028x | 0.22 us .. 0.33 us | 0.22 us .. 0.26 us | ok |
| insert at head [1000 readers] | 14 | 21.14 us | 21.23 us | 1.004x | 20.55 us .. 22.08 us | 20.73 us .. 23.16 us | ok |
| move one element [1000 readers] | 14 | 20.89 us | 21.01 us | 1.006x | 20.73 us .. 21.33 us | 20.78 us .. 21.49 us | ok |

## LOSSES (ratio above 1.05, ranges do not overlap)

- n=2000 rd-sub-main (crafterSub) element field [500 readers]: 1.112x, 1.78 us -> 1.98 us
- n=50000 rd-sub-main (crafterSub) map value [1000 readers]: 1.141x, 2.18 us -> 2.49 us

## Gains (10 % or more, ranges do not overlap)

none

## Above 5 % with overlapping ranges (not a loss by the rule)

- n=2000 rd-sub-main (crafterSub) map value [500 readers]: 1.108x, 1.93 us -> 2.14 us
- n=50000 rd-sub-main (crafterSub) element field [1000 readers]: 1.108x, 2.05 us -> 2.27 us

## Witnesses (before of this session against the reference figures; more than 10 % away voids the session)

