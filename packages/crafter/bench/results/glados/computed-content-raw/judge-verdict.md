# Judge: /tmp/cc-judge/full

Passes with both builds: 10. Rule: LOSS = median ratio above 1.05 and the ranges of the passes do not overlap; gain = ratio 0.90 or less without overlap.


### n = 2000, set computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 2.58 us | 2.63 us | 1.019x | 2.45 us .. 2.80 us | 2.48 us .. 3.47 us | ok |
| computed write + read in step | 10 | 4.54 us | 4.84 us | 1.068x | 3.72 us .. 6.12 us | 3.64 us .. 6.21 us | slow? (ranges overlap) |
| computed switches sources in step | 10 | 4.94 us | 4.99 us | 1.009x | 4.74 us .. 6.64 us | 4.70 us .. 7.17 us | ok |
| computed chain x2 | 10 | 4.35 us | 4.26 us | 0.979x | 4.03 us .. 4.80 us | 3.98 us .. 4.56 us | ok |
| computed chain x3 | 10 | 4.92 us | 4.75 us | 0.966x | 4.66 us .. 6.35 us | 4.61 us .. 6.37 us | ok |

### n = 2000, set main (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 0.94 us | 0.99 us | 1.049x | 0.90 us .. 1.25 us | 0.93 us .. 1.05 us | ok |
| element field | 10 | 1.61 us | 1.47 us | 0.915x | 1.32 us .. 2.35 us | 1.35 us .. 2.35 us | ok |
| push / pop | 10 | 19.04 us | 16.01 us | 0.841x | 14.82 us .. 21.18 us | 14.83 us .. 21.56 us | ok |
| map value | 10 | 1.60 us | 1.58 us | 0.985x | 1.55 us .. 1.93 us | 1.51 us .. 2.47 us | ok |
| set member | 10 | 5.35 us | 5.05 us | 0.943x | 4.62 us .. 6.27 us | 4.62 us .. 6.84 us | ok |
| set member (rotating) | 10 | 4.38 us | 4.26 us | 0.972x | 4.18 us .. 4.97 us | 4.12 us .. 4.93 us | ok |
| step without change | 10 | 0.51 us | 0.52 us | 1.019x | 0.49 us .. 0.53 us | 0.49 us .. 0.55 us | ok |
| insert at head | 10 | 17.48 us | 18.81 us | 1.076x | 16.41 us .. 21.02 us | 15.89 us .. 21.94 us | slow? (ranges overlap) |
| move one element | 10 | 2.65 us | 2.58 us | 0.972x | 2.48 us .. 2.81 us | 2.50 us .. 2.75 us | ok |
| world creation | 10 | 23.8 ms | 25.0 ms | 1.049x | 20.8 ms .. 27.0 ms | 19.7 ms .. 35.0 ms | ok |

### n = 2000, set sub-computed (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 3.17 us | 3.21 us | 1.013x | 3.07 us .. 3.27 us | 3.09 us .. 3.33 us | ok |
| computed write + read in step | 10 | 5.76 us | 5.46 us | 0.947x | 4.40 us .. 6.63 us | 4.39 us .. 6.64 us | ok |
| computed switches sources in step | 10 | 7.28 us | 6.24 us | 0.857x | 5.97 us .. 10.20 us | 5.85 us .. 8.41 us | ok |
| computed chain x2 | 10 | 4.93 us | 4.81 us | 0.976x | 4.62 us .. 8.31 us | 4.51 us .. 5.05 us | ok |
| computed chain x3 | 10 | 5.79 us | 5.41 us | 0.935x | 5.16 us .. 9.93 us | 5.22 us .. 6.96 us | ok |

### n = 2000, set sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 1.22 us | 1.18 us | 0.970x | 1.17 us .. 1.46 us | 1.14 us .. 1.26 us | ok |
| element field | 10 | 2.54 us | 2.52 us | 0.994x | 2.50 us .. 2.61 us | 2.41 us .. 3.17 us | ok |
| push / pop | 10 | 25.46 us | 24.64 us | 0.968x | 21.33 us .. 27.06 us | 21.75 us .. 26.52 us | ok |
| map value | 10 | 2.71 us | 2.70 us | 0.996x | 2.61 us .. 2.80 us | 2.58 us .. 2.86 us | ok |
| set member | 10 | 9.39 us | 9.54 us | 1.015x | 8.82 us .. 11.98 us | 8.70 us .. 13.91 us | ok |
| set member (rotating) | 10 | 8.98 us | 9.10 us | 1.013x | 8.04 us .. 11.08 us | 7.47 us .. 10.91 us | ok |
| step without change | 10 | 0.61 us | 0.61 us | 1.002x | 0.55 us .. 0.66 us | 0.58 us .. 0.64 us | ok |
| insert at head | 10 | 26.24 us | 26.97 us | 1.028x | 22.81 us .. 27.27 us | 26.59 us .. 28.04 us | ok |
| move one element | 10 | 15.50 us | 15.71 us | 1.013x | 14.68 us .. 16.96 us | 15.00 us .. 16.19 us | ok |
| world creation | 10 | 25.8 ms | 23.0 ms | 0.892x | 20.4 ms .. 35.1 ms | 20.1 ms .. 29.9 ms | ok |

### n = 50000, set computed (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 3.42 us | 3.34 us | 0.977x | 3.26 us .. 4.38 us | 3.27 us .. 3.55 us | ok |
| computed write + read in step | 10 | 4.59 us | 4.71 us | 1.025x | 4.37 us .. 5.25 us | 4.38 us .. 5.83 us | ok |
| computed switches sources in step | 10 | 5.72 us | 5.63 us | 0.984x | 5.57 us .. 6.68 us | 5.41 us .. 6.61 us | ok |
| computed chain x2 | 10 | 5.03 us | 5.18 us | 1.031x | 4.72 us .. 5.89 us | 4.81 us .. 5.58 us | ok |
| computed chain x3 | 10 | 5.66 us | 5.64 us | 0.998x | 5.31 us .. 7.04 us | 5.27 us .. 5.95 us | ok |

### n = 50000, set main (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 1.46 us | 1.41 us | 0.963x | 1.37 us .. 1.55 us | 1.35 us .. 1.50 us | ok |
| element field | 10 | 2.24 us | 2.27 us | 1.012x | 2.17 us .. 2.66 us | 2.21 us .. 2.39 us | ok |
| push / pop | 10 | 16.25 us | 16.52 us | 1.016x | 15.59 us .. 24.93 us | 15.57 us .. 19.75 us | ok |
| map value | 10 | 2.41 us | 2.39 us | 0.994x | 2.32 us .. 2.60 us | 2.32 us .. 2.73 us | ok |
| set member | 10 | 6.09 us | 5.62 us | 0.923x | 5.38 us .. 7.59 us | 5.42 us .. 6.42 us | ok |
| set member (rotating) | 10 | 5.05 us | 5.05 us | 1.000x | 4.91 us .. 5.81 us | 4.92 us .. 6.42 us | ok |
| step without change | 10 | 0.55 us | 0.54 us | 0.990x | 0.51 us .. 0.61 us | 0.51 us .. 0.64 us | ok |
| insert at head | 10 | 30.45 us | 28.79 us | 0.946x | 26.41 us .. 44.47 us | 26.95 us .. 31.66 us | ok |
| move one element | 10 | 22.36 us | 22.30 us | 0.997x | 20.23 us .. 35.27 us | 20.90 us .. 25.29 us | ok |
| world creation | 10 | 304.6 ms | 305.7 ms | 1.003x | 300.6 ms .. 313.8 ms | 296.3 ms .. 315.7 ms | ok |

### n = 50000, set sub-computed (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| computed write | 10 | 3.83 us | 3.86 us | 1.007x | 3.70 us .. 3.98 us | 3.77 us .. 4.03 us | ok |
| computed write + read in step | 10 | 5.24 us | 5.25 us | 1.001x | 5.02 us .. 6.72 us | 4.91 us .. 7.29 us | ok |
| computed switches sources in step | 10 | 6.77 us | 6.90 us | 1.018x | 6.52 us .. 8.88 us | 6.59 us .. 8.57 us | ok |
| computed chain x2 | 10 | 5.40 us | 5.67 us | 1.050x | 5.22 us .. 5.76 us | 5.35 us .. 6.94 us | slow? (ranges overlap) |
| computed chain x3 | 10 | 6.01 us | 6.21 us | 1.034x | 5.82 us .. 6.34 us | 5.79 us .. 6.66 us | ok |

### n = 50000, set sub-main (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| root field | 10 | 1.85 us | 1.80 us | 0.974x | 1.74 us .. 1.93 us | 1.73 us .. 1.89 us | ok |
| element field | 10 | 3.38 us | 3.35 us | 0.992x | 3.28 us .. 3.86 us | 3.25 us .. 3.97 us | ok |
| push / pop | 10 | 25.36 us | 26.74 us | 1.055x | 23.12 us .. 28.54 us | 22.27 us .. 29.45 us | slow? (ranges overlap) |
| map value | 10 | 3.56 us | 3.54 us | 0.995x | 3.38 us .. 4.00 us | 3.42 us .. 3.67 us | ok |
| set member | 10 | 10.19 us | 10.47 us | 1.027x | 9.35 us .. 12.27 us | 8.96 us .. 11.21 us | ok |
| set member (rotating) | 10 | 9.06 us | 10.68 us | 1.178x | 8.08 us .. 10.95 us | 8.46 us .. 12.23 us | slow? (ranges overlap) |
| step without change | 10 | 0.58 us | 0.61 us | 1.041x | 0.55 us .. 0.67 us | 0.58 us .. 0.67 us | ok |
| insert at head | 10 | 36.73 us | 36.80 us | 1.002x | 34.13 us .. 38.39 us | 35.87 us .. 40.73 us | ok |
| move one element | 10 | 34.75 us | 34.61 us | 0.996x | 34.08 us .. 35.38 us | 33.92 us .. 35.18 us | ok |
| world creation | 10 | 301.3 ms | 304.0 ms | 1.009x | 296.0 ms .. 317.5 ms | 298.2 ms .. 324.5 ms | ok |

## LOSSES (ratio above 1.05, ranges do not overlap)

none

## Gains (10 % or more, ranges do not overlap)

none

## Above 5 % with overlapping ranges (not a loss by the rule)

- n=2000 computed (crafter) computed write + read in step: 1.068x, 4.54 us -> 4.84 us
- n=2000 main (crafter) insert at head: 1.076x, 17.48 us -> 18.81 us
- n=50000 sub-computed (crafterSub) computed chain x2: 1.050x, 5.40 us -> 5.67 us
- n=50000 sub-main (crafterSub) push / pop: 1.055x, 25.36 us -> 26.74 us
- n=50000 sub-main (crafterSub) set member (rotating): 1.178x, 9.06 us -> 10.68 us

## Witnesses (before of this session against the reference figures; more than 10 % away voids the session)

- root field n=2000: before 0.94 us, reference 0.9 us, 5 % ok
- root field n=50000: before 1.46 us, reference 1.3 us, 12 % VOID?
