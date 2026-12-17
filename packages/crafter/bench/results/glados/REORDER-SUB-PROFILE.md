# list reverse / list sort with a subscriber: where the time goes

GLaDOS, node v22.23.4, build of `7e43fe3` (detached worktree `~/crafter-builds/prof-7e43fe3`, tsc as in `GLADOS.md`), everything under `flock ~/crafter.lock nice -n 10`.
Driver scripts (Mac): `~/dev/_perf-ravioli/reorder-prof.js` (same model, same data, same operations as `bench/bench.js`: list of `Item`, native `reverse()`, native `sort(cmp)` ascending then descending on `n`), `reorder-prof-run.sh`, `reorder-prof-gc.sh`, `cpuprof-report.js`.
Hot protocol as in the shared-classes runs: n = 50 000: warm 20, 100 measured steps; n = 2 000: warm 200, 1 000 measured steps; `--expose-gc`, a `gc()` before the window. Phase times come from wrappers put on the container's kernel (`prepare`, `emit`, `seal`) in the script, so the `src/` is untouched; the wrapped runs are separate from the CPU profiles (`node --cpu-prof --cpu-prof-interval 200`, no wrapper). Phase table: median of 3 runs (the first run of the 3 is an outlier twice: 13.3 ms for reverse sub at 50 000, the other two 7.6 and 7.7).

## 1. Setup facts

- The bench does NOT enable `inverse`: `createContainer(Root, { input })`, so `crafterSub` is subscriber only, `inverse` false. Measured below with `inverse: true` for comparison (the script has `--inverse 1`).
- n = 50 000 nodes gives a list of 6 250 elements (4 nodes per element, half in the list); n = 2 000 gives 250 elements.
- The subscriber reads `batch.patches.length` only. Delivery (`seal`, which calls the subscriber) is 0.03 ms: not a cost.

## 2. Patches per batch (n = 50 000, list of 6 250)

| case | patches | ops | JSON size of the batch |
|---|---|---|---|
| reverse | 12 498 | 12 498 `move` (6 249 `move -> /$limbo/k` + 6 249 `move /$limbo/k -> path` with `after`) | 868 482 bytes (69.5 bytes per patch) |
| sort (ascending / descending alternate, each one reverses the order) | 12 498 | 12 498 `move` | 868 478 bytes |

At n = 2 000 (250 elements): 498 patches, 32 986 bytes. One element is kept in place (weighted LIS), the 6 249 others each give two moves. With `inverse: true` the inverse batch has the same 12 498 patches.

## 3. Time of one step (ms, median of 3 runs of the wrapped build)

n = 50 000:

| case | no subscriber | subscriber | subscriber + `inverse` |
|---|---|---|---|
| reverse, whole step | 0.36 | 7.7 | 17.9 |
| sort, whole step | 1.01 | 8.3 | 18.4 |

Split of the whole step (reverse | sort):

| phase | no subscriber | subscriber | subscriber + inverse |
|---|---|---|---|
| mutation (`fn`: native reverse / sort and the rest of the step) | 0.34 \| 0.98 | 0.49 \| 1.10 | 0.62 \| 1.15 |
| commit without emit (`prepare` minus `emit`: checks, `hasNet` when nobody listens) | 0.007 \| 0.016 | 0.019 \| 0.022 | 0.029 \| 0.031 |
| `emit` (1 call; 2 calls with inverse) | 0 | 7.18 \| 7.14 | 17.77 \| 17.46 |
| `seal` with delivery to the subscriber | 0.007 \| 0.012 | 0.029 \| 0.030 | 0.028 \| 0.030 |

So with a subscriber `emit` is 93 % of the step (7.2 of 7.7 ms and of 8.3 ms); the mutation (0.5 ms for reverse, 1.1 ms for sort, the same as without subscriber) and the delivery do not move. With `inverse: true` the step is 2.3 times longer: a second full `emit` (the inverse costs about as much as the forward batch) and the GC doubles in size.

n = 2 000 (250 elements): no subscriber 0.019 (reverse) and 0.039 ms (sort); subscriber 0.27 and 0.31 ms; subscriber + inverse 0.48 and 0.50 ms. `emit` is 0.265 / 0.254 ms of it (91 % / 85 %). Same shape: the cost per patch is about 0.55 us at 2 000 and 0.57 us at 50 000, so it is linear in the patches (no super-linear effect).

## 4. GC (`PerformanceObserver` "gc" entries inside the window, n = 50 000)

| | GC events | GC ms per step |
|---|---|---|
| reverse, no subscriber | 1 minor | 0.005 |
| reverse, subscriber | 32 minor, 2 incremental, 2 major | 0.82 |
| sort, subscriber | 32 minor, 2 incremental, 2 major | 0.82 |
| reverse, subscriber + inverse | 56 minor, 7 incremental, 7 major | 3.7 |
| sort, subscriber + inverse | 59 minor, 7 incremental, 7 major | 4.1 |

The 12 498 patches of a batch are retained by the subscriber's argument only until the end of the step, but 868 KB of strings and objects per step, plus the `Item` closures, force scavenges and the occasional major collection. The GC costs about 0.8 ms of the 7.7 ms (11 %); the CPU profile says 12 % (181 ms of 1 468 ms sampled, setup included). At n = 2 000: 0.018 ms per step (6 %), minor only.

## 5. CPU profile of `emit` (reverse, subscriber, n = 50 000; sort is the same within 2 points)

Profile of 120 steps (20 warm + 100); `emit` inclusive 855 ms = 7.1 ms per step, which agrees with the wrapper (7.2). Share of `emit` (7.1 ms):

| part | ms per step | share of emit |
|---|---|---|
| `emit` own code (the loop over the list cells with `D.live`, `A.live`, `D.val`, `A.val`, `stays`, `reps`, the `Map` / `Set` / `Item` allocations, inlined small functions) | 3.4 | 48 % |
| materialising the patches, last line (`detach.map(i => i.patch())`, closures `patch`, `esc`, template strings for `from` / `path`, `after` through `afterOf` -> `cellIn`) | 1.3 (incl. `esc` 0.27, `cellIn` 0.41) | 19 % |
| `all.slice().sort((x, y) => D.ord(x) - D.ord(y))` and `dRank` | 0.73 | 10 % |
| `wlis` (longest increasing subsequence with weights) | 0.61 | 9 % |
| `byA` sort / `byA.map` x 2 / `byA.forEach` creating 2 `Item` objects with one closure each per moved element | 0.5 to 0.7 | 8 % |
| `detach.sort` / `attach.sort` (12 498 / 6 249 items, comparators) | 0.2 | 3 % |

Not in `emit`: GC (above). The profile shows `prepare` with 0.8 ms of own time per step (102 ms / 120), but the wrapper gives 0.02 ms for `prepare` minus `emit`: V8 inlined part of `emit` into `prepare`, so the 3.4 ms "own code" of `emit` above is probably 0.8 ms larger in truth, not smaller.

Where it comes from, in a word: the emission rule of API §6 (one `move -> /$limbo/n` and one `move /$limbo/n -> path` with `after` per displaced element, so 12 498 patches for 6 249 elements) turns an O(n) reorder into three passes over the list (D-order sort, A-order sort + LIS, then detach and attach sorts), 2 closures + 2 objects + 2 path strings + 2 patch objects per element, and about 870 KB of output. None of this exists without a subscriber, where `hasNet` stops at the first moved cell.

## 6. Floor: one `reorder` operation per list (`{ op: 'reorder', path, order: [ids] }`)

Micro-test on the same data, after the step, `src/` untouched (reads `$head` / `next` / `key` of the list, as `emit` itself does):

| way of building the order array (6 250 ids) | ms |
|---|---|
| walk the linked cells into a pre-sized array | 0.06 |
| walk the linked cells with `push` | 0.10 |
| public: `list.toArray().map(x => x.$id)` | 0.24 (`toArray` alone 0.07) |
| `JSON.stringify` of the whole `reorder` patch | 0.22, 69 486 bytes (against 868 482 bytes: 12.5 times smaller) |

The floor of a reorder with a subscriber is the commit without emit plus the array: reverse 0.36 + 0.02 + 0.10 = about 0.5 ms; sort 1.0 + 0.02 + 0.10 = about 1.1 ms (the native mutation dominates). It would need a rule to tell which lists were net reordered (the `hasNet` test of the cells that stay already does that, 0.02 ms), and the other cells of the same step (adds, removals) would still go through the current path. At n = 2 000 the same floor is 0.006 to 0.007 ms for the array.

Against today (n = 50 000): reverse 7.7 -> about 0.5 ms (15 times), sort 8.3 -> about 1.1 ms (7.5 times); `emit` itself 7.2 ms -> 0.1 ms (70 times). MobX reference (`FINAL` / shared tables): reverse 1.1 ms, sort 4.5 ms: a single reorder op would put Crafter with a subscriber below MobX for both.

## 7. Conclusion on the cause

Confirmed: the whole extra cost with a subscriber is `emit` (93 % of the step: 7.2 ms of 7.7 / 8.3), itself linear in the number of patches, about 0.57 us per patch, with 12 498 patches per batch for a 6 250 element list. Inside `emit`, no single hot spot: `emit`'s own loop and allocations 48 %, patch and path materialisation 19 %, the two order sorts 10 %, `wlis` 9 %, the per-element `Item` closures 8 %. GC adds about 0.8 ms (11 % of the step) and grows with the batch size; `inverse` is not on in the bench, but turning it on doubles `emit` and multiplies GC by 4.5 (step 17.9 to 18.4 ms). The mutation (0.5 to 1.1 ms), the commit checks and the delivery are negligible. Cutting a constant factor in `emit` (fewer closures, one sort instead of two, precomputed paths) would at best bring it to about 3 ms; going below that needs fewer patches, hence a single `reorder` operation per list (floor 0.1 ms for the order array).

Raw files on GLaDOS: `~/crafter-builds/prof-run/out/` (phases JSON of every run, `.cpuprofile`, `--trace-gc` outputs).
