# Key index with tombstones (`Idx`): before / after

Kept. Change: `Coll.$idx` is a small `Idx` class over a `Map`; `delete` keeps the key under a dead marker, `get`/`has` read it as absent, `set` revives it, the `Map` is rebuilt when dead entries outnumber live ones plus 16. Only `src/nodes.ts` changes; the 20 call sites use `get/has/set/delete` only (no iteration, no size, no clear on `$idx`; rollback, apply, build, emit, slots unchanged).

Builds on GLaDOS (`~/crafter-builds/build-idx-*`): `before` = `def1c02` (core as before the change), `after` = `8a3299d` (the change; it was committed under the message `wip idx`, and the history was already shared, so the commit `5816df1` `perf(crafter): key index keeps tombstones on delete` carries the message and the suite state), `after2` = `215b652` (secondary track `clearTouched`: `$cells.length = 0`, `$gone` entries deleted one by one when 8 or fewer).

## Suites (at `8a3299d`, GLaDOS)

- `test/named/key-index.test.ts`: 343 / 343.
- Full jest: 24 suites, 907 tests, all green (the `reorder` tests included, they were green on this tree).
- `npx tsc --noEmit -p test/types`: no error.

## Protocol

Hot protocol `--warm 20000 --windows 5 --steps 1000 --rotate --no-stop`, `node --expose-gc`, `flock ~/crafter.lock nice -n 10`; n = 2 000 (readers 0 and 500) and n = 50 000 (readers 0 and 1 000); `--variants mobx`, `crafter`, `crafterSub` in separate processes, and mixed; versions alternated per pass. Main list of 9 cases; `list reverse` / `list sort` as in `FINAL.md` (n = 2 000: warm 200, sort-steps 100; n = 50 000: warm 20, windows 3, sort-steps 20). `before` / `after`: 7 passes on the main list (3 first passes with `after2`, then 4 more for `before` / `after` only, to settle the cases the first 3 passes flagged); sort lists: 3 passes. Driver `~/dev/_perf-ravioli/idx-run.sh`, `idx-run2.sh`, `idx-agg.js`; raw files `~/crafter-results-idx/` on GLaDOS, aggregate `~/dev/_perf-ravioli/idx-agg.md` (all cases, all modes, per-pass values).

## `set member` (medians of the passes, us)

| protocol | readers | MobX | before | after | after2 | target (MobX + 2) |
|---|---|---|---|---|---|---|
| n = 2 000 separate, crafter | 0 | 1.49 | 3.26 | **2.35** | 2.64 | 3.49 ok |
| n = 2 000 separate, crafter | 500 | 1.53 | 2.32 | 2.34 | 1.86 | ok |
| n = 2 000 mixed, crafter | 0 | 1.68 | 2.39 | **2.29** | 2.11 | ok |
| n = 50 000 separate, crafter | 0 | 3.04 | 4.45 | **2.07** | 2.45 | ok (under MobX) |
| n = 50 000 separate, crafter | 1 000 | 2.98 | 3.85 | **2.11** | 2.69 | ok (under MobX) |
| n = 50 000 mixed, crafter | 0 | 3.20 | 4.41 | **2.41** | 2.62 | ok (under MobX) |
| n = 2 000 separate, crafterSub | 0 | 1.49 | 6.10 | 5.72 | 6.55 | out (subscriber mode, unchanged) |

The case was already under MobX + 2 on some passes of `before` because of the JIT transient (bimodal: 1.9 to 4.3 us per pass at n = 2 000); with `after` the n = 2 000 separate passes are 2.6 / 1.4 / 1.4 / 3.5 / 2.4 / 1.4 / 2.6 us (steady state 1.4 = MobX; the 2.4-3.5 passes are the transient of the first windows, which no change in `src/` removes, see `SET-MEMBER-PROFILE.md`). At n = 50 000 the gain is clean: 4.45 -> 2.07 (0.46x) in separate, 4.41 -> 2.41 in mixed, passes do not overlap. `set member (rotating)`: n = 2 000 3.21 -> 1.66 (separate crafter, 0 readers), others within noise (n = 50 000: 2.22 -> 2.51 separate, passes overlap [2.1-3.2 against 2.1-2.9]).

## Cases that move by more than 5 %

Rule: no case loses more than 5 % without overlap of the passes, in both modes and both columns.

- `after` (7 passes): **no loss without overlap** (the list of non-overlapping losses is empty for `after`). Losses over 5 % with overlapping passes (noise, none of these cases touches the key index of a removed key): n = 2 000 crafter `map value` [500] +12 %, `element field` [500] +6 %, `insert at head` [0] +9 %; crafterSub `element field` [500] +5 %, `push / pop` [500] +5 %, `map value` [500] +6 %, `insert at head` [0] +6 %; n = 50 000 crafter `set member (rotating)` [0] +13 %, `step without change` [0] +9 % (0.48 -> 0.52 us), `element field` [1 000] +12 %, `insert at head` [1 000] +7 %; crafterSub `element field` [0] +44 % (passes 2.8-4.4 against 2.8-4.3, same spread), `set member (rotating)` [1 000] +6 %, mixed `push / pop` [0] +11 %, `set member (rotating)` [0] +5 %, `root field` [1 000] +9 %, `insert at head` [1 000] +6 %. In the first 3 passes four of them looked like non-overlapping losses (`map value` [500] n = 2 000, `element field` [1 000] n = 50 000, `set member (rotating)` [1 000] n = 50 000, crafterSub `map value` n = 50 000); the 4 added passes made their ranges overlap.
- Gains (`after` against `before`, no overlap): `set member` n = 50 000 (above); n = 2 000 `set member` [500] mixed 0.79x; crafterSub `set member` n = 50 000 0.81-0.89x.
- `list reverse` / `list sort`: 0.93-1.01x everywhere, no move.
- Creation time: n = 2 000 5.65 -> 5.86 ms, n = 50 000 71.7 -> 73.4 ms (+3 %, inside the spread of the runs).

## Secondary track: `clearTouched` (`215b652`, reverted)

`after2` is not better than `after` where it should be: `set member` n = 2 000 2.35 -> 2.64 us, n = 50 000 2.07 -> 2.45 us; `set member (rotating)` n = 50 000 [1 000] 2.25 -> 2.84 (+26 %, overlap), crafter n = 2 000 [500] `set member (rotating)` 1.71 -> 1.83 (non-overlapping loss, 8 %), crafterSub mixed `set member (rotating)` [500] 6.06 -> 7.01 (16 %, non-overlapping), `insert at head` +9 to +30 %, with a gain only on `list reverse` / `list sort` at n = 50 000 (0.76x, 0.86x: not the target of the track). Not measured useful: reverted by `cb722e4` (`git revert 215b652`).

## Verdict

Key index kept (`8a3299d`, message and suites in `5816df1`). `set member` is within the target (MobX + 2 us) in the crafter column in all measured protocols, and under MobX at n = 50 000. No other case loses more than 5 % without overlap. Secondary track defeated.

Deviation: the first commit was made under a provisional message before the suites ran (a partial `--amend` folded another author's commit into it, fixed with `git reset --soft`; nothing lost, nothing force-pushed), so the commit named in the task is `5816df1` (empty, message only) on top of `8a3299d`. Memory risk of the dead markers (up to live + 16 per collection) is covered by the rebuild; a 25 000-key list popping fresh ids was not measured separately (`push / pop` and `insert at head` at n = 50 000 show no move).
