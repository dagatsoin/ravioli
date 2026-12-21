# Judge: /tmp/pc1-res/readers-bis-b

Passes with both builds: 14. Rule: LOSS = median ratio above 1.05 and the ranges of the passes do not overlap; gain = ratio 0.90 or less without overlap.


### n = 2000, set rd-sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field [500 readers] | 14 | 0.58 us | 0.59 us | 1.029x | 0.55 us .. 0.62 us | 0.56 us .. 0.67 us | ok |
| element field [500 readers] | 14 | 2.00 us | 2.01 us | 1.003x | 1.93 us .. 2.07 us | 1.94 us .. 2.42 us | ok |
| push / pop [500 readers] | 14 | 12.51 us | 12.52 us | 1.001x | 12.19 us .. 13.24 us | 12.32 us .. 13.19 us | ok |
| map value [500 readers] | 14 | 2.11 us | 2.12 us | 1.004x | 2.03 us .. 2.17 us | 2.04 us .. 2.15 us | ok |
| set member [500 readers] | 14 | 4.09 us | 4.10 us | 1.003x | 3.90 us .. 4.35 us | 3.98 us .. 4.37 us | ok |
| set member (rotating) [500 readers] | 14 | 3.84 us | 3.83 us | 0.998x | 3.75 us .. 4.01 us | 3.68 us .. 4.25 us | ok |
| step without change [500 readers] | 14 | 0.22 us | 0.22 us | 0.991x | 0.21 us .. 0.24 us | 0.21 us .. 0.26 us | ok |
| insert at head [500 readers] | 14 | 13.02 us | 13.10 us | 1.006x | 12.75 us .. 14.42 us | 12.82 us .. 14.09 us | ok |
| move one element [500 readers] | 14 | 6.75 us | 6.75 us | 1.001x | 6.60 us .. 7.02 us | 6.62 us .. 6.94 us | ok |

### n = 50000, set rd-sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field [1000 readers] | 14 | 0.71 us | 0.73 us | 1.023x | 0.66 us .. 0.82 us | 0.69 us .. 0.95 us | ok |
| element field [1000 readers] | 14 | 2.23 us | 2.29 us | 1.028x | 2.09 us .. 2.41 us | 2.06 us .. 2.45 us | ok |
| push / pop [1000 readers] | 14 | 12.96 us | 13.19 us | 1.018x | 12.63 us .. 13.63 us | 12.86 us .. 13.62 us | ok |
| map value [1000 readers] | 14 | 2.47 us | 2.53 us | 1.025x | 2.17 us .. 2.71 us | 2.25 us .. 2.58 us | ok |
| set member [1000 readers] | 14 | 4.37 us | 4.31 us | 0.985x | 4.23 us .. 4.44 us | 4.15 us .. 4.58 us | ok |
| set member (rotating) [1000 readers] | 14 | 4.18 us | 4.16 us | 0.997x | 4.06 us .. 4.43 us | 3.98 us .. 4.41 us | ok |
| step without change [1000 readers] | 14 | 0.23 us | 0.23 us | 0.986x | 0.22 us .. 0.26 us | 0.22 us .. 0.30 us | ok |
| insert at head [1000 readers] | 14 | 20.93 us | 21.10 us | 1.008x | 20.52 us .. 22.74 us | 20.72 us .. 21.45 us | ok |
| move one element [1000 readers] | 14 | 21.00 us | 21.10 us | 1.005x | 20.76 us .. 21.31 us | 20.80 us .. 21.37 us | ok |

## LOSSES (ratio above 1.05, ranges do not overlap)

none

## Gains (10 % or more, ranges do not overlap)

none

## Above 5 % with overlapping ranges (not a loss by the rule)

none

## Witnesses (before of this session against the reference figures; more than 10 % away voids the session)

