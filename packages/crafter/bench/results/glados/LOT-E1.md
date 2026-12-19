# Lot E1: `shape()` is the engine entry (measure and state)

Code commit: `9d9ae66` (parent `3385bf4`, only tests and docs since the last `src/` change). Diff: `src/shape.ts` and `src/dsl.ts` new, `src/schema.ts` reduced, `src/index.ts`, `spec/API.md`. None of the eleven engine files (`apply`, `build`, `changed`, `colls`, `core`, `emit`, `leaf`, `nodes`, `observe`, `slots`, `snapshot`) is in the diff.

## Suites (GLaDOS, worktree `e1-test` = `798be84` plus this patch, then the pushed commit)

- `tsc --noEmit -p tsconfig.json` and `-p test/types`: clean once the `observable-*` files are left aside.
- Full jest: all green except `custom-state-text` and `observable-*` (red on purpose, other lots) and 3 tests of the E1 suites, which no change of E1 can satisfy (CRAFTER-PLAN.md, "Tests disputed by the core author", item 5): `shape.test.ts` x2 call `create()` outside a step (it is "only inside a step" and throws `WRITE_OUTSIDE_STEP` at the engine, unchanged); `shape-equivalence.test.ts` x1 expects `todos.push(archive.at(0))` to throw, but moving a node to another list is allowed. The whole old suite passes untouched through `dsl.ts` over `shape()`, `decisions-dec17` (`__proto__`) included. No test file modified.
- Moments of the errors are the old ones: names (`$`, `__proto__`) at `shape()`; kinds, items, targets, `custom` arity at the seal (first container, or `create`, which seals before looking at the step); `set(list)` at the declaration, in `dsl.ts`.

## Measure (judge of lot L0, `bench/judge/`, reduced sets)

Protocol: reference protocol of the judge (`--warm 20000 --windows 5 --steps 1000 --rotate`), one variant and one case group per process, passes alternated before / after, `flock ~/crafter.lock nice -n 10`, n = 2 000 and 50 000.

- Run `e1`: 3 passes, sets `main types1 types4 types8 types16 frozen ref co`. Four LOSS verdicts (element field n=2 000 1.51x, reference nullify n=50 000 1.56x, types x1 read n=50 000 1.056x, types x8 write n=50 000 1.055x), all with wide ranges of the `before` or `after` passes on a machine at load 2 to 4 (other agents).
- Run `e1b`: the four sets that held them (`main ref types1 types8`) again with 5 passes: **no LOSS, no gain**. Medians after / before (n = 2 000 / n = 50 000): root field 0.995x / 0.96x; element field 1.02x / 1.008x; push / pop 0.993x / 1.021x; types x1 write 0.98x / 0.99x, read 0.98x / 1.006x, create 0.79x / 1.00x; types x8 write 0.98x / 1.009x, read 0.98x / 0.98x, create 0.85x / 0.92x; reference write 0.99x / 1.01x; reference nullify 0.997x / 0.946x; world creation 0.88x / 0.97x.
- Left to the 3-pass run only (overlapping ranges, never a loss by the rule): `set member`, `set member (rotating)`, `step without change`, `insert at head`, `types x16 create`, `custom signal`. In `e1b`, three stay above 5 % with overlapping ranges at n = 50 000: `set member (rotating)` 1.12x, `step without change` 1.07x, `insert at head` 1.07x (`insert at head` n = 50 000 was 0.82x in `e1`, which shows the spread of that case). The code on these paths is the same bytes (engine files untouched); the set and list descriptors are built from the same literal as before.
- The witness `root field n=2 000` is 16 to 20 % under the reference figure (`VOID?` in the aggregator): the session is faster than the reference, not slower; the other three witnesses are within 9 %.
- Not measured in this lot: `frozen`, `co`, `types4`, `types16` in `e1b` (3 passes in `e1`: all `ok` or overlapping).

Results folders on GLaDOS: `~/crafter-judge/e1`, `~/crafter-judge/e1b` (builds `~/crafter-builds/l0-build-3385bf4`, `l0-build-9d9ae66`).

## What the layer does not keep

- `model()` no longer keeps `props` on the descriptor in the user's own object (the engine builds its own `props`); Ravioli keeps its own copy per shape if it needs one (study 4.2).
- `nullify` without `nullable` is a seal error for `REF`; the typed `reference(T, { onDelete: 'nullify' })` sets both.
- `nullable` on `LIST`, `MAP`, `SET` is passed through as it is today (a wrapper), not refused.
- `late` in a root position (`createContainer(late(...))`) is no longer resolved: the root must be a shape.
