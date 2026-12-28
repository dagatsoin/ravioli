# Time travel, lot 3: the stamp

Sources: `spec/TIME-TRAVEL.md` ("Lot 3: the stamp": G3-off, G3-on, M-stamp-1, 1b, 2, "The bench commit of lot 3") and
`spec/TIME-TRAVEL-VIEWS.md` (G3-view-1 to 3). The parent is `LOT2` (`86d9cc4`). The specs prevail. The sections
below this one are lot 2's and stand.

## What lot 3 adds: `history.js --mode stamp`

```
node --expose-gc history.js --pkg <build> --mode stamp --history true --stamp on|off [--nodes 2000|50000] [--view]
                            [--steps 1000] [--warm 20000] [--windows 5] [--json out.json]
node --expose-gc --min-semi-space-size=256 --max-semi-space-size=256 history.js ... --bytes
```

`--stamp on` is said of the lot and `--stamp off` of the parent: the bench fails when the state of the hydration of a
rig has no `stamp` under `on`, and when it has one under `off`, so that each arm measures what its name says. One
file for both arms: that of the lot. The board has no reaction and no transformation; `history: true`; one instance per
case. Without `--bytes` the figure is us per step, with it bytes allocated per step (median of the windows).

| case | what | feeds |
|---|---|---|
| `root field`, `root field, subscriber` | a root field written with a new value, with no user batch subscriber and with one | M-stamp-1 |
| `push`, `push, subscriber` | a push alone of an item of one node: one id minted per step (checked, `minted` in the JSON); the pops are made after what is measured | M-stamp-1b |
| `noop, accepted` | a root field written with the value it has (`unchanged`, `stepId` unmoved) | printed, no verdict |
| `--view`: the two `root field` cases alone | the view of TV24 declared | G3-view-3 (M-stamp-1 with a view) |

The JSON holds, per case, `windows`: the figure of each kept window, in order.

| command | case | feeds |
|---|---|---|
| `history.js --mode heap --history true` and `off`, 2 000 and 50 000 nodes (as lot 1) | the seven writes: the collected heap after 1 000 and after 10 000 steps (`all`: after 300 and after 600) | M-on-5 |

A bytes figure of `push` is read only when `stepsUsed` is the `--steps` of its command.

The bounds, `extra = med(lot) - med(parent)` in bytes per step: `root field` <= 256; `push` <= 256 + 24 x 1 = 280;
`root field` with `--view` <= 256.

`push` is an item of a list of its own (`pins`, in the root model of this mode only). The `push / pop` item of the
other modes holds a nested model and mints two ids; M-stamp-1b asks for one node.

**Also changed for lot 3:** `--mode kept`, case `all`, with the history on: the batch of a step of the lot carries
the `/stamp` patch too, so one patch per item plus one is expected when the state holds a `stamp`.

**Not changed, and known:** M-on-3 and M-on-4 need `abc.js --history true`, and they are deferred: it does not run
its C cases on the lot (a landing's batch holds the `/stamp` patch, and `getHydration().state` is no longer what
`restore` takes). That bench fix is owed with their sitting.

# Time travel, lot 2: the cases of the bench commit

Sources: `spec/TIME-TRAVEL.md` (G2-off, G2-on, M-fork-1 to 4, "The bench commit of lot 2") and
`spec/TIME-TRAVEL-VIEWS.md` (TV24), as amended on 2026-12-28 (`TT-LOT2-RULINGS.md`, "The bench commit", "The parent
of the sitting", "The relay's ruling on the push and the pop"). The parent is `LOT1`, which is dev `1e7b62b` (lot 1,
the views, `join` with `by`); the protocol, the words (`LOSS`, `EQUAL`, `LESS`, `MORE`) and the machine are those of `TT-LOT1-GOFF` 3:
on a PC, never on the Mac. Thresholds below come from the specs, which prevail. The aggregator and the sitting scripts
are not part of the bench.

With none of the new flags, `gate.js`, `abc.js` and `history.js` run the cases they ran before, but for one:
`C …: restore, one leaf differs` of `abc.js` keeps one counter across the warm-up and every window (it restarted, and
at 50 000 nodes windows 2 to 5 wrote the values held). `abc.js` and Crafter's `bench.js` have new cases after the old
ones.

## Options and cases

| file | option / mode | case | feeds |
|---|---|---|---|
| `gate.js`, `abc.js` | `--epoch 1` | every case, after one landing | G2-on (M-on-2), bytes of the steps after a landing |
| `gate.js` | `--view`, with `--history true` and without | the seven step cases: `root field`, `element field`, `push / pop`, `map value`, `set member of 1000 (toggle 7)`, `step without change`, `list sort` | G2-view-2 (no verdict on `creation` and the other cases) |
| `gate.js` | `--no-reaction [--subscriber] [--history true] [--epoch 1] --only "root field\|push / pop"` | `root field`, `push / pop` | M-fork-3 |
| `history.js` | `--mode nav --history true --view` | `step, history on` | G2-view-2 |
| `history.js` | `--mode nav --history off --view` | `step, history off` | G2-view-2 |
| `abc.js` | none | `C …: restore to the same state (snapshot)`, `C …: restore, wire form (ids), same state`, `C …: restore, nothing differs` (each label) | G2-off-2, under G5.12 |
| `abc.js` | `--epoch 1` against none, `--history true` and without | `B …: push alone`, `B …: pop alone` (each label) | M-fork-3 (the bytes of a push and of a pop after a landing) |
| `abc.js` | `--view` (runs this case alone) | `restore, one leaf differs` | G2-view-3 |
| `history.js` | `--mode kept --history 4096` and `off`, `--epoch 1` | the writes of lot 1 | G2-on (M-on-1 in epoch 1) |
| `history.js` | `--mode kept --view`, `--history 4096` and `off` | `root field`, `element field` | `k` of M-fork-4v |
| `history.js` | `--mode fork --history true [--view]` | `fork() at the tip`, `rewindTo d1 then fork()` | M-fork-1 (`--view`: M-fork-1v) |
| `history.js` | `--mode fork --history true --nodes 2000` | `fork round, path 16 steps`, `fork round, path 256 steps` (history 4096) | M-fork-2 |
| `history.js` | `--mode forkheap --history 16 --arm on\|off` | `root field`: `r100`, `r1000`, `growth` | M-fork-4 |
| `history.js` | the same with `--view` | `root field`, `element field` | M-fork-4v |
| `../../crafter/bench/bench.js` | `--only "root field, fork\|" --readers 0` | `root field, fork` | G3 (a fork: the same root transaction plus a constant) |
| `../../crafter/bench/bench.js` | `--only "root field, epoch 1\|"` against `--only "root field\|" --readers 0` | `root field, epoch 1` against `root field` | M-fork-3, G3 |
| `../../crafter/bench/bench.js` | `--only "push, epoch 1\|"` against `--only "push / pop\|" --readers 0` | `push, epoch 1` against `push / pop` | M-fork-3, G3 |

All at 2 000 and 50 000 nodes, but M-fork-2 (2 000). In the table, `\|` is a plain `|`.

- The rigs of `history.js --mode fork` and `--mode forkheap` have no step reaction, and M-fork-3 runs `gate.js
  --no-reaction` in both arms (the board of the measure of a fork). M-on-2 keeps the rig of lot 1, reaction included.
- `--subscriber`: one batch subscriber per rig, on `hero.container`, that reads `patches.length`; for times and
  `--bytes`; refused with `--slots`.
- `--arm off`: the same instance, `history: 16`, with no `rewindTo` and no `fork()`; it ends on step 10 000, epoch 0.
  `--arm on` ends on step 5 000, epoch 1 000.
- M-fork-3: E0 is the command without `--epoch 1`, E1 the same with it, each in a process of its own, alternating; ten
  passes for a time, three for `--bytes`. Crafter's cases run each in a process of its own, variants `crafter` and
  `crafterSub`, E0 and E1 alternating.

## Thresholds

- **G2-off-2, the three keys read apart** (the `restore` to the state and the number the instance has, which `LOT1`
  answers with no batch): per label, `restore to the same state (snapshot)`, `restore, wire form (ids), same state`,
  `restore, nothing differs`. x is the key, ref is `restore, every leaf differs` of the same label, both on arm L in
  the same passes, t = 1.00 ("not above"): no `LOSS` left. Ratio against `LOT1` printed, no verdict; bytes reported,
  no verdict.
- **G2-off-2, the rest** (`gA2`, `gA50`, `abc2`, `abc50`): L against `LOT1`, t = 1.05. Bytes: the step cases `EQUAL`
  or `LESS`; the four landings left in C (`one leaf differs`, `every leaf differs`, `list reversed`, `reset`): at most
  64 bytes per landing more than `LOT1`.
- **G2-on**: M-on-1 and M-on-2 of lot 1, in epoch 0 and in epoch 1: `k <= 2 × J + 256`; `med(H) / med(L) <= 2.00`.
- **M-fork-1**, **M-fork-1v**: x = 50 000, ref = 2 000, t = 1.10, no `LOSS` left.
- **M-fork-2**: x = 256, ref = 16, t = 1.10, no `LOSS` left.
- **M-fork-3**: time, E1 against E0, t = 1.05, no `LOSS` left; bytes `extra = med(E1) − med(E0)`,
  `tol = max(8, 0.001 × med(E0))`. `root field` holds when `extra <= tol`. A step that creates nodes holds when
  `extra <= 24 × n̄`, n̄ the ids minted per operation. `push / pop` of `gate.js` and of Crafter's bench: a push mints
  two ids (the item and its `meta`), a pop none, n̄ = 1, **24 bytes per operation**. A bytes figure of this case from a
  window of an odd count of operations is not read: the process is run again.
- **The steps after a landing** (bytes; `gate.js` and `abc.js`, `--epoch 1` against the same case without it, history
  off and on): `extra <= tol`, with `8 × ceil(stepsPerOp)` at the floor for a call of several steps. For the push and
  the pop of `abc.js`, both labels: `B …: push alone` holds when `extra <= 24` per push (a push mints one id there);
  `B …: pop alone` holds when `extra <= tol`, `tol = max(8, 0.001 × med(E0))`; `B …: push / pop` is printed with its
  extra per push and has no verdict. A figure is read only when its window has the same count of operations in both
  arms (`stepsUsed`); otherwise the process is run again. Their times carry no verdict, nor do the jumps under
  `--epoch 1`.
- **M-fork-4**, **M-fork-4v**: `g = med(growth, on) − med(growth, off)`, holds when `g <= T5`,
  `T5 = max(65 536, 0.05 × 9 000 × max(k, 0))`, `k` being the one of epoch 0 for the same write (read with the view
  for M-fork-4v); printed beside it, not a criterion: `g / 900`.
- **G2-view-2**, **G2-view-3**: against `LOT1`, t = 1.05, no `LOSS` left (after the reruns).

## The view (TV24)

`view(list).where(t => t.id % 4 !== 3).map(t => ({ key: t.id, name: t.name })).orderBy('key')`, given as the
representation, on the list of the bench model (`list` in `gate.js` and `history.js`, `items` in `abc.js`).

## The builds

One build per arm for the whole sitting, from the `git archive` of its commit, same `tsc` and recipe: Crafter,
`@warfog/projections` (with its `owner` entry) of that commit, and ravioli-next with `index.js` and `views.js`. The
processes without `--view` do not load `views.js`. Kept with the results: `diff -rq` of the two builds of
`projections`, of `1e7b62b` and of the lot (expected: `adapters/container` alone).

`BENCH` is the last commit of the bench author. Two checks:

- `git diff --stat 1e7b62b BENCH -- "packages/*/src/*"` lists exactly these ten files: `apply.ts`, `core.ts`,
  `fork.ts`, `hold.ts`, `index.ts`, `schema.ts` of `packages/crafter/src`; `adapters/container.ts` of
  `packages/projections/src`; `factory.ts`, `history.ts`, `read-container.ts` of `packages/ravioli-next/src`.
  (The pathspec `"packages/*/src"`, quoted, matches nothing: keep the final `/*`.)
- `git show --stat` of each bench commit lists files under `bench/` only.

## Running on the parent

`LOT1` (dev `1e7b62b`) has no `fork()`: `--epoch 1`, `--mode fork` and `--mode forkheap` stop with a message that says so, and the
three Crafter cases print `error: this build has no fork() (lot 2)`. `--view`, `--subscriber`, `--no-reaction`,
`--mode nav` and the cases of `abc.js` run on it.
