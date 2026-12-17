# Profile of `set member` without subscriber, n = 2 000

Build profiled: `7e43fe3` (detached worktree on GLaDOS, `tsc` build, no change to `src/`). Node v22.23.4, `--expose-gc`, one process per run, `flock ~/crafter.lock nice -n 10`. Protocol of the tables: `--variants crafter --nodes 2000 --readers 0 --warm 20000 --windows 5 --steps 1000 --rotate --no-stop`. Drivers and scripts: `~/dev/_perf-ravioli/setm-*.sh|js` (Mac), `~/crafter-results-setm/` (GLaDOS).

## What the case does

`bench.js` line 137: `toggleSet(s)`: odd step `party.delete(7)`, even step `party.add(7)`, on a set of 1 000 numbers (the set is capped at 1 000 at every n, so n = 2 000 and n = 50 000 hold the same set). One key, removed then added again, forever. `set member (rotating)` does the same with a key that moves every two steps (`(s >> 1) % 1000`).

Path in `src/` for one step: `SetNode.add/delete` (`nodes.ts`) -> `insertCell/removeCell` (`colls.ts`) -> `touchHead/touchCell` (journal of the cell and of its two neighbours), `linkAfter/unlinkCell` (neighbour pointers, label `ord = tail.ord + GAP`), `bumpColl` (stamps), then `clearTouched`, `hasNet` (count mode, no subscriber), `computeChanged`, `wake`.

## Finding 1: the measured 3.9 us is not a stable cost, it is two effects stacked

Same build, `set member [0 readers]`, per window of 1 000 steps (30 windows after 20 000 warm-up steps, three passes in the full main list):

| | first 5 windows (the figure the tables report), per pass | median of windows 10-29 | min / max of windows 10-29 |
|---|---|---|---|
| base `7e43fe3` | 4.20 / 2.64 / 1.94 us | 1.94 us | 1.74 / 3.14 |

- **Bimodality = the first windows are still in a JIT transient.** The first use of `SetNode` after `map value` / `push / pop` sends one wave of "wrong map" deopts through the code shared by all collections (`$check`, `removeCell`, `touchCell`, `touchHead`, `bumpColl`, `bump`, `computeChanged`, `hasNet` ("insufficient type feedback"), `link`, `step`, `rootStep`, `seal`, `clearTouched`, plus a "code dependencies" invalidation of `Cell`, `insertCell`, `linkAfter`, `unlinkCell`, `push`, `pop`). Re-optimisation is concurrent and takes several windows: 20 000 warm-up steps are not always enough for the code to settle, so the median of 5 windows lands on the slow part in some passes (3.8-4.6 us) and on the fast part in others (1.9-2.1 us). Alone in its process the case does 2.1-2.3 us (5 passes), no bimodality: the transient exists only after other cases have fed the shared code with other maps. There is no deopt inside the windows once the wave is over (`--trace-deopt` interleaved with window markers), only repeated "hot and stable" re-marking of the step callback.
- **Steady state is not flat either: a sawtooth with a period of two windows** (1.6, 2.7, 1.7, 2.5, 1.9, 2.4 ... in the driver, 1.7-3.1 in the bench). It is not GC (`--trace-gc`: no collection during the windows), not the labels (`GAP = 1024`, tail label grows by 1 024 per add, far from the Smi limit), not the journal.

## Finding 2: the sawtooth is V8's `Map` with a key that is deleted and set again

`Coll.$idx` is a `Map<string, Cell>`; `removeCell` does `$idx.delete(key)`, `insertCell` does `$idx.set(key, cell)`. V8's `OrderedHashMap` keeps a deleted entry in its bucket chain until the table is rehashed; a key that is removed and added again each two steps lengthens its own chain by one hole per cycle, and every `has/get/set/delete` of that key walks the chain. The cost climbs for about 1 000 cycles (= two windows), then a rehash resets it.

Pure `Map` micro-benchmark (no Crafter; 1 000 keys, `get`/`delete`/`set`/`has` as in `removeCell/insertCell`, a `$gone` map cleared each step, 24 windows of 1 000 steps, `setm-map-micro2.js`):

| index | fixed key 7, median of windows | rotating key |
|---|---|---|
| `Map`, delete + set | **1.35 us** (0.71-2.24, sawtooth of period 2 windows) | 0.17 us |
| `Map`, removal kept as a marker | 0.13 us | 0.21 us |
| plain object (dictionary) | 0.16 us | 0.41 us |

This is the whole of the "fixed key" penalty: `set member` (fixed key) is 1.9 us steady and `set member (rotating)` 1.4-1.5 us, same code, same operations, only the key policy differs. MobX does the same toggle on one native `Set` (two lookups per cycle instead of the five-plus `$idx`/`$gone` lookups per cycle here), hence less exposed.

## Breakdown of the CPU time (base, steady state, `--cpu-prof` 25 us, driver, 60 windows, samples under the step callback: 257 ms for 80 000 steps, profiler overhead included)

| part | self time | share |
|---|---|---|
| key index (`Map` `has/get/set/delete`, `String(v)`, new `Cell`), inlined in `add` 60.0 ms + `insertCell` 70.1 + `removeCell` 8.2 + `delete` 5.3 | 143.6 ms | **55.8 %** |
| order upkeep (`unlinkCell` 4.6, `touchCell` 3.7, `touchHead` 3.6, `bumpColl` 2.2, `linkAfter` 0.3; `relabel` and `posIdx` never run: no relabel, no position index, no channel) | 14.4 ms | **5.6 %** |
| journal reset at commit (`clearTouched`: `$gone.clear()`, `$cells = []`) | 24.5 ms | 9.5 % |
| `hasNet` + `pub` + `live` (no subscriber: count mode) | 20.0 ms | 7.8 % |
| step machinery (`prepare` 9.0, `rootStep` 5.2, `link` 5.9, `get` (build) 4.4, `computeChanged` 4.2, `step`, `seal`, `wake`, `begin` ~7) | ~36 ms | ~14 % |
| bench closures (`setCb`, `setOp`) | 18.4 ms | 7.1 % |

Mutation, journal of the three touched cells, labels, order channels, patches (none are built without subscriber) and wake-up are small. There is no patch work, no `relabel`, no `$pos` array.

## Verdict on the hypothesis ("the Set is an ordered list with a neighbour per element")

**Rejected as the main cause.** Keeping the order costs about 6 % of the step (14 ms of 257, about 0.2 us), up to ~12 % if the neighbour journaling inside `touchCell` and `unlinkCell` is counted generously. The cost that makes this case lose is the key index (`$idx`, a JS `Map`) hit by a delete/add cycle on the same key (56 % of the time, about 1.2 us of the 2 us) plus a JIT transient in the first windows of the protocol (up to +2 us on the reported median). Dropping the order would not bring the case under MobX + 2 us by itself, and is not needed.

## Proposed fix (tried on a copy, not committed)

File `packages/crafter/src/nodes.ts`: replace `$idx = new Map<string, Cell>()` (line 83) by a small class `Idx` with the same `get/has/set/delete` API, which on `delete` keeps the key in the `Map` with a dead marker (`get` and `has` treat the marker as absent, `set` revives it), and rebuilds the `Map` when the dead entries outnumber the live ones plus 16 (amortised O(1), same order of cost as V8's own rehash). The 20 call sites of `$idx` (`apply.ts`, `build.ts`, `colls.ts`, `core.ts` rollback, `emit.ts`, `nodes.ts`, `slots.ts`) only use `get/has/set/delete`, so nothing else changes. The patch is `~/dev/_perf-ravioli/setm-patch.js` (a 40-line class).

Result on a copy build (`~/crafter-builds/build-setm-exp`, worktree `setm-exp`):

| `set member [0 readers]`, n = 2 000 | base | with `Idx` |
|---|---|---|
| steady state (median of windows 10-29, 3 passes) | 1.94 us | **1.35 us** (1.17-2.51) |
| median of 30 windows | 1.94 us | 1.36 us |
| reported figure (median of 5 windows), 4 passes in the full list | 4.28 / 2.06 / 4.24 / 4.05 | 1.60 / 2.55 / 1.48 / 1.47 |
| with 500 readers, 4 passes | 2.0-2.4 us | 1.55-2.2 us |
| `set member (rotating)`, steady | 1.65 us | 1.49 us |
| CPU profile, samples under the callback | 257 ms | 157 ms |

MobX is 1.48 us on the same case: with the fix Crafter is at parity (steady 1.35 us), well under the target "MobX + 2 us". The fix removes the sawtooth. Other cases of the main list (root field, element field, push / pop, map value, step without change, insert at head, move one element, 4 passes, 0 and 500 readers) are within the noise of the base (for example push / pop 4.0 against 4.1 us, map value 1.49 against 1.45 us, insert at head 5.3 against 5.4 us). The full jest suite passes on the copy: 23 suites, 564 tests.

What the fix does not remove: the JIT transient after the first use of a new collection class (first 5 windows 2.9 / 3.7 / 1.3 us with the fix, so the reported median can still be 3 us in a pass; `set member (rotating)` shows the same 2.5 us in some windows). It belongs to the protocol (the shared code is optimised for list and map maps, then sees `SetNode`): a longer warm-up for this case or more windows (9+) would report the steady figure; no change in `src/` can cheaply avoid the wave.

A second, smaller candidate (not tried): `clearTouched` is 16.7 % of the profile with the fix (`$gone.clear()` allocates a fresh table on every step that removed a key, `$cells = []` allocates an array); removing the entries one by one or reusing the array would give about 0.1-0.2 us.

## Risks for the contract

- `spec/API.md`: Set has "insertion order" (line 275), snapshot and wire form are ordered (`{ "$set": [...] }` in insertion order, line 418), and `add` patches of a set carry `after` (line 474, choice 18 validated by Daniel). **The order is in the contract; the doubly linked cells must stay.** The fix does not touch the cells, the labels, the order channels, the journal or the patches; it only changes the key index.
- Memory: the index holds up to live + 16 dead markers before a rebuild (at most about twice the entries of a collection that removes a lot of distinct keys, for instance a list that pops fresh ids), freed at the next rebuild. A rebuild is O(n) in the step that crosses the threshold (for a 25 000-key list, about 1-2 ms once every ~25 000 removals; V8's own rehash has the same shape). Not measured at n = 50 000: to do before merging, with `push / pop` and `insert at head` at that size (the table showed 4.03 against 3.01 us for `set member` there, same mechanism, same 1 000-element set).
- Rollback (`core.ts` 410-411): `$idx.set(key, cell)` then `$idx.delete(key)` are kept as they are and work with the marker; the suite covers rollback and passes.
- Behaviour of `__proto__`-like keys: unchanged (still a `Map`, no object keys).
