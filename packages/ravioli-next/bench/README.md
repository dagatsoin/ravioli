# Time travel, lot 2: the cases of the bench commit

Sources: `spec/TIME-TRAVEL.md` (G2-off, G2-on, M-fork-1 to 4, "The bench commit of lot 2") and
`spec/TIME-TRAVEL-VIEWS.md` (TV24). The parent is `LOT1`; the protocol, the words (`LOSS`, `EQUAL`, `MORE`) and the
machine are those of `TT-LOT1-GOFF` 3: on a PC, never on the Mac. Thresholds below are quoted from the specs, which
prevail. The aggregator and the sitting scripts are not part of this commit.

With none of the new flags, `gate.js`, `abc.js` and `history.js` run the cases they ran before; `abc.js` and
Crafter's `bench.js` have new cases after the old ones.

## Options and cases

| file | option / mode | case | feeds |
|---|---|---|---|
| `gate.js`, `abc.js` | `--epoch 1` | every case, after one landing | G2-on (epoch 1), M-fork-3 |
| `gate.js` | `--view` (with and without `--history true`) | every case | G2-view-2 |
| `abc.js` | none | `C no transformation: restore, nothing differs`, `C with transformation: restore, nothing differs` | G2-off-2 (G5.12) |
| `abc.js` | `--view` (runs this case alone) | `restore, one leaf differs` | G2-view-3 |
| `history.js` | `--mode nav --history true --view` | `step, history on` | G2-view-2 |
| `history.js` | `--mode nav --history off --view` | `step, history off` | G2-view-2 |
| `history.js` | `--mode fork --history true [--view]` | `fork() at the tip`, `rewindTo d1 then fork()` | M-fork-1 (`--view`: M-fork-1v) |
| `history.js` | `--mode fork --history true --nodes 2000` | `fork round, path 16 steps`, `fork round, path 256 steps` (history 4096) | M-fork-2 |
| `history.js` | `--mode forkheap --history 16` (arm on), `--history off` (arm off) `[--view]` | `root field`: `r100`, `r1000`, `growth` | M-fork-4 (`--view`: M-fork-4v) |
| `history.js` | `--mode kept --view` | the writes of lot 1 | `k` of M-fork-4v |
| `../../crafter/bench/bench.js` | `--only "root field, fork\|"` | `root field, fork` | G3 (a fork: the same root transaction plus a constant) |
| `../../crafter/bench/bench.js` | `--only "root field, epoch 1\|"` | `root field, epoch 1`, beside `root field` | M-fork-3, G3 |
| `../../crafter/bench/bench.js` | `--only "push, epoch 1\|"` | `push, epoch 1`, beside `push / pop` | M-fork-3, G3 |

All at 2 000 and 50 000 nodes, but M-fork-2 (2 000). In the table, `\|` is a plain `|`. The rigs of `--mode fork` and
`--mode forkheap` have no step reaction (M-fork: "a board with no reaction and no transformation"; the view of
`--view` is the one transformation).

## Thresholds, as the specs write them

- **G2-off-2**, the case that changes its count: the time of `restore, nothing differs` "is not held to the ratio
  against `LOT1`; it stays under G5.12 as written (not above a `restore` in which every leaf differs), read in the same
  series. Its bytes are reported with no verdict." Per landing: "at most 64 bytes more than `LOT1`".
- **G2-on**: M-on-1 and M-on-2 of lot 1, in epoch 0 and in epoch 1: `k <= 2 × J + 256`; `med(H) / med(L) <= 2.00`.
- **M-fork-1**, **M-fork-1v**: x = 50 000, ref = 2 000, t = 1.10, no `LOSS` left.
- **M-fork-2**: x = 256, ref = 16, t = 1.10, no `LOSS` left.
- **M-fork-3**: time, E1 against E0, t = 1.05, no `LOSS` left; bytes `extra = med(E1) − med(E0)`,
  `tol = max(8, 0.001 × med(E0))`, holds when `extra <= tol`; a step that creates nodes holds when
  `extra <= 24 × n` bytes, n the nodes it creates. `push / pop` and `push, epoch 1` alternate a push and a pop: n is
  the mean per operation.
- **M-fork-4**, **M-fork-4v**: `g = med(growth, on) − med(growth, off)`, holds when `g <= T5`,
  `T5 = max(65 536, 0.05 × 9 000 × max(k, 0))`; printed beside it, not a criterion: `g / 900`.
- **G2-view-2**, **G2-view-3**: against `LOT1`, t = 1.05, no `LOSS` left (after the reruns for G2-view-2).

## The view

`view(list).where((t) => t.id % 4 !== 3).map((t) => ({ key: t.id, name: t.name })).orderBy("key")`, on the list of
`plainModel` (`gate.js`, `history.js`) or on `items` (`abc.js`). `--view` loads `<--pkg>/views.js`: a build for these
cases compiles `src/views.ts` beside `src/index.ts`, and `@warfog/projections` (with `owner`) resolves from it.

## Running on the parent

`LOT1` has no `fork()`: `--epoch 1`, `--mode fork` and `--mode forkheap` stop with a message that says so, and the
three Crafter cases print `error: this build has no fork() (lot 2)`. `--view`, `restore, nothing differs`,
`restore, one leaf differs` and `--mode nav` run on it.
