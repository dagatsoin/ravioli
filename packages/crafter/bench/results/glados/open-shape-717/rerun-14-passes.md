# Judge: rr

Passes with both builds: 14. Rule: LOSS = median ratio above 1.05 and the ranges of the passes do not overlap; gain = ratio 0.90 or less without overlap.


### n = 2000, set frozen (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| frozen write | 14 | 1.44 us | 1.60 us | 1.110x | 1.36 us .. 1.52 us | 1.53 us .. 1.71 us | LOSS |
| frozen read (100) | 14 | 1.36 us | 1.37 us | 1.010x | 1.33 us .. 1.41 us | 1.34 us .. 1.51 us | ok |

### n = 2000, set sub-branch (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 180.05 us | 185.85 us | 1.032x | 175.72 us .. 183.08 us | 180.54 us .. 193.08 us | ok |
| branch plain identical | 14 | 7.41 us | 7.56 us | 1.021x | 6.61 us .. 8.01 us | 6.88 us .. 8.52 us | ok |
| branch replace identical (20 readers) | 14 | 260.63 us | 266.76 us | 1.024x | 257.19 us .. 266.94 us | 264.65 us .. 281.64 us | ok |
| branch plain identical (20 readers) | 14 | 7.19 us | 7.02 us | 0.976x | 6.36 us .. 8.19 us | 6.46 us .. 8.13 us | ok |
| branch replace one field changed | 14 | 184.36 us | 194.35 us | 1.054x | 182.91 us .. 186.92 us | 189.77 us .. 196.76 us | LOSS |
| branch plain one field changed | 14 | 11.80 us | 12.10 us | 1.025x | 11.06 us .. 12.40 us | 11.43 us .. 12.76 us | ok |
| branch replace one field changed (20 readers) | 14 | 262.29 us | 267.89 us | 1.021x | 259.98 us .. 265.47 us | 263.37 us .. 275.22 us | ok |
| branch plain one field changed (20 readers) | 14 | 15.94 us | 16.71 us | 1.048x | 15.65 us .. 17.16 us | 15.89 us .. 18.59 us | ok |
| branch replace all changed | 14 | 185.97 us | 193.40 us | 1.040x | 183.56 us .. 189.28 us | 188.15 us .. 200.58 us | ok |
| branch plain all changed | 14 | 23.84 us | 24.37 us | 1.022x | 22.87 us .. 25.13 us | 23.38 us .. 25.41 us | ok |
| branch replace all changed (20 readers) | 14 | 265.59 us | 271.38 us | 1.022x | 263.80 us .. 267.38 us | 268.75 us .. 274.95 us | ok |
| branch plain all changed (20 readers) | 14 | 44.92 us | 45.11 us | 1.004x | 44.38 us .. 46.41 us | 44.69 us .. 45.95 us | ok |

### n = 50000, set frozen (crafter)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| frozen write | 14 | 1.38 us | 1.59 us | 1.157x | 1.33 us .. 1.52 us | 1.53 us .. 1.66 us | LOSS |
| frozen read (100) | 14 | 1.36 us | 1.36 us | 1.002x | 1.32 us .. 1.42 us | 1.32 us .. 1.41 us | ok |

### n = 50000, set sub-branch (crafterSub)

| case | passes | median before | median after | ratio | range before | range after | verdict |
|---|---|---|---|---|---|---|---|
| branch replace identical | 14 | 182.18 us | 189.16 us | 1.038x | 178.32 us .. 186.39 us | 186.38 us .. 192.22 us | ok |
| branch plain identical | 14 | 7.71 us | 7.97 us | 1.033x | 7.20 us .. 8.67 us | 7.48 us .. 8.52 us | ok |
| branch replace identical (20 readers) | 14 | 263.73 us | 270.47 us | 1.026x | 260.78 us .. 267.69 us | 268.48 us .. 277.98 us | ok |
| branch plain identical (20 readers) | 14 | 7.51 us | 8.25 us | 1.099x | 7.03 us .. 7.89 us | 7.06 us .. 8.42 us | slow? (ranges overlap) |
| branch replace one field changed | 14 | 186.58 us | 196.25 us | 1.052x | 183.08 us .. 194.29 us | 193.76 us .. 199.94 us | slow? (ranges overlap) |
| branch plain one field changed | 14 | 12.30 us | 12.51 us | 1.016x | 11.65 us .. 12.68 us | 11.75 us .. 13.37 us | ok |
| branch replace one field changed (20 readers) | 14 | 263.60 us | 269.92 us | 1.024x | 258.99 us .. 268.14 us | 266.32 us .. 277.55 us | ok |
| branch plain one field changed (20 readers) | 14 | 16.81 us | 17.85 us | 1.062x | 16.13 us .. 17.44 us | 16.81 us .. 19.01 us | slow? (ranges overlap) |
| branch replace all changed | 14 | 185.50 us | 195.90 us | 1.056x | 183.15 us .. 189.04 us | 191.48 us .. 199.91 us | LOSS |
| branch plain all changed | 14 | 24.63 us | 25.06 us | 1.018x | 23.94 us .. 25.80 us | 24.13 us .. 26.27 us | ok |
| branch replace all changed (20 readers) | 14 | 266.61 us | 275.63 us | 1.034x | 262.55 us .. 270.35 us | 272.45 us .. 284.70 us | ok |
| branch plain all changed (20 readers) | 14 | 45.48 us | 46.53 us | 1.023x | 45.04 us .. 46.46 us | 45.62 us .. 47.50 us | ok |

## LOSSES (ratio above 1.05, ranges do not overlap)

- n=2000 frozen (crafter) frozen write: 1.110x, 1.44 us -> 1.60 us
- n=2000 sub-branch (crafterSub) branch replace one field changed: 1.054x, 184.36 us -> 194.35 us
- n=50000 frozen (crafter) frozen write: 1.157x, 1.38 us -> 1.59 us
- n=50000 sub-branch (crafterSub) branch replace all changed: 1.056x, 185.50 us -> 195.90 us

## Gains (10 % or more, ranges do not overlap)

none

## Above 5 % with overlapping ranges (not a loss by the rule)

- n=50000 sub-branch (crafterSub) branch plain identical (20 readers): 1.099x, 7.51 us -> 8.25 us
- n=50000 sub-branch (crafterSub) branch replace one field changed: 1.052x, 186.58 us -> 196.25 us
- n=50000 sub-branch (crafterSub) branch plain one field changed (20 readers): 1.062x, 16.81 us -> 17.85 us

## Witnesses (before of this session against the reference figures; more than 10 % away voids the session)

