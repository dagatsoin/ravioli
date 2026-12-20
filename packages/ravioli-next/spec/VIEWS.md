# Incremental views of Ravioli 2.0 (`packages/ravioli-next`): contract

Status: part "Engine" written 2026-12-20 by the design arbiter, for lot L2 of `IVM-2.0-PLAN.md` (sections 2, 3, 5
and 8). The parts "Output" (L3), "API" (L4) and "Safeguards" (L5) are written with their lots. Order of the lot:
this contract, then the tests (red) by a test author, then the code by a coder who never edits a test, then the
blocking review of the uncommitted diff.

Sources: `IVM-2.0-PLAN.md`, `IVM-FRAMEWORK.md` (the 19 defects), `IVM-FRAMEWORK-REVUE-OPUS.md` (8 more), `IVM-SPIKE.md`,
the prototype `ivm-framework/*.js`, `RAVIOLI-NEXT.md` ("Representation"), and `packages/crafter/spec/API.md`, choices
62 to 65 (the single `replace` that carries a node, `getById`, `replaceAt`, `pathOf` and `sameContent`).

# Part "Engine" (lot L2)

## 0. What this part is, and how to read it

- **Internal.** Nothing of this part is exported by `src/index.ts`. It fixes what the engine holds, computes and
  hands out, so that the tests can be written before the code. It fixes **no public name and no behaviour a
  developer sees**: those are Daniel's (plan, section 8) and belong to the part "API".
- **`OPEN(Qn)`** marks a spot whose final form depends on question n of section 8 of the plan, still open.
  **`OPEN(Nn)`** marks a question that section 8 does not ask yet (listed in section 18). At such a spot the text
  gives the engine's default, which is the recommended answer; another answer changes that spot and only it.
- **A clause has a name** (`DL1`, `IN2`, `FD3`...). The tests cite the clause they pin. A clause marked
  *(informative)* describes a way to do it; the others are normative.
- **Internal working names.** The plan's working names are public candidates, so the engine does not use them:

| engine name | plan's working name | open |
|---|---|---|
| `define(source, chain, sink)`, a *view* | `view(collection)` | `OPEN(Q1)` |
| stage `keep` | `where` | `OPEN(Q2)` |
| stage `project` | `map` | `OPEN(Q3)` |
| terminal `list`, with or without `sortKey` | the ordered view, `orderBy` | `OPEN(Q4)`, `OPEN(Q5)` |
| terminals `count`, `sum` | `count()`, `sum(fn)` | `OPEN(Q6)`, `OPEN(Q7)` |
| terminal `group` | `groupBy` | `OPEN(Q8)`, `OPEN(Q9)` |
| *context* | `with({...})` | `OPEN(Q10)`, `OPEN(Q12)`, `OPEN(Q13)` |

**Scope (E8).** One linear chain per view: a head of `keep` and `project` stages, then one terminal among `list`
(in source order, or by a sort key with ties in source order), `count`, `sum` on safe integers, and `group` with
`count` and `sum` aggregates. Not in 2.0: `join`, `free`, `min`, `max`, exact sums of non-integers, nested views, a
view on a view, a tracked production mode, a balanced tree for very large sorted views. Also not in L2, by this
contract: a whole-view re-sort on the delta path (`OUT3`), and the `list` terminal over a Map source (`EN6`).

## 1. Vocabulary

- **Model container**: the Crafter container of the model. The engine reads it and never writes it (`EN5`).
- **Source**: a collection of the model container that at least one view reads: a list of model items; a Map of
  model items with the limits of `EN6` (`OPEN(Q19)`).
- **Item**: an element of a source, a model node. **Key**: `idOf(item)`, a string (`KY1`).
- **Slot**: the path segment that names an element under its collection (`API.md`, section 6, "Paths"): in a list the
  element id, so slot and key are the same string; in a map the map key.
- **Chain**: a *head* (zero or more stages, each `keep` or `project`) and one *terminal*. The **cut** is the end of
  the head.
- **Row**: what the head makes of one item: plain, immutable data (`IN3`). **Held row**: the row the cut last let
  through for a key; the engine keeps one per key that the head accepts, and nothing for the others (`EN1`).
- **Member**: a key that has a held row. `m` is the number of members of a view, `N` the size of its source.
- **Context**: one plain value per view, given by its owner, read by the functions of the head (`LC5`).
- **Feed**: recording what a batch of the model container touched (section 8). **Flush**: computing the views, once,
  when the step is over (section 9).
- **Sink**: where a view delivers its result (section 7). In L2 a plain object of the tests; in L3 the writer into
  the representation container.
- **Developer function**: any function of a chain (`fn` of a stage, `sortKey`, `of`, `by`).

## 2. Internal surface (what the tests import)

`packages/ravioli-next/src/views/index.ts`. These names are internal; the coder does not rename them without the
arbiter, since the tests are written against them.

```ts
import type { Batch, Container } from '@warfog/crafter'

type Key = string                    // KY1
type SortKey = number | string       // OP-L3; OPEN(Q4)
type GroupKey = number | string      // OP-G1; OPEN(Q9)

interface Delta<R> { readonly key: Key | GroupKey; readonly old: R | null; readonly cur: R | null }   // DL1

type Stage =
  | { readonly kind: 'keep';    readonly fn: (input: any, context: any) => unknown }
  | { readonly kind: 'project'; readonly fn: (input: any, context: any) => unknown }
type Agg = { readonly kind: 'count' } | { readonly kind: 'sum'; readonly of: (x: any) => number }
type Terminal =
  | { readonly kind: 'list';  readonly sortKey?: (row: any) => SortKey; readonly dir?: 1 | -1 }
  | { readonly kind: 'count' }
  | { readonly kind: 'sum';   readonly of: (x: any) => number }
  | { readonly kind: 'group'; readonly by: (x: any) => GroupKey; readonly aggs: readonly Agg[]
      readonly sortKey?: (key: GroupKey, values: readonly number[]) => SortKey; readonly dir?: 1 | -1 }
interface Chain { readonly head: readonly Stage[]; readonly terminal: Terminal }

type Patch =
  | { readonly op: 'add';     readonly key: Key | GroupKey; readonly after: Key | GroupKey | null; readonly row: unknown }
  | { readonly op: 'remove';  readonly key: Key | GroupKey }
  | { readonly op: 'replace'; readonly key: Key | GroupKey; readonly row: unknown }
  | { readonly op: 'move';    readonly key: Key | GroupKey; readonly after: Key | GroupKey | null }
  | { readonly op: 'reorder'; readonly order: ReadonlyArray<Key | GroupKey> }
  | { readonly op: 'value';   readonly value: number }                       // count and sum only
type Content =
  | { readonly kind: 'list';   readonly entries: ReadonlyArray<{ readonly key: Key | GroupKey; readonly row: unknown }> }
  | { readonly kind: 'scalar'; readonly value: number }
interface Sink { assign(content: Content): void; patch(patches: readonly Patch[]): void }                 // OUT1

interface Fault {
  readonly view: View
  readonly internal: boolean                 // true: section 12; false: section 11
  readonly kind: string                      // 'threw' | 'bad-row' | 'bad-sort-key' | 'bad-group-key' |
                                             // 'not-safe-integer' | 'sink' | 'unknown-key' | 'route'
  readonly stage: number | 'terminal' | null // index in chain.head, or the terminal
  readonly key: Key | null                   // the item being derived, when there is one
  readonly error: unknown
}
interface FlushReport {
  readonly views: ReadonlyArray<{
    readonly view: View
    readonly path: 'idle' | 'delta' | 'fold' | 'build' | 'fault' | 'lost'    // FL3
    readonly reranked: boolean                                               // FB2
    readonly derived: number                 // items on which the head started, in this flush, for this view
    readonly patches: number                 // patches handed to the sink (0 with `assign`)
  }>
  readonly faults: readonly Fault[]
}
interface Trace { readonly view: View; readonly at: 'cut' | 'group'; readonly deltas: ReadonlyArray<Delta<unknown>> }

interface EngineOptions { onFault?: (fault: Fault) => void; trace?: (t: Trace) => void }
interface Engine {
  readonly fullThreshold: number             // Infinity, and nothing sets it (FB4)
  define(source: object, chain: Chain, sink: Sink, context?: unknown): View   // LC2
  feed(batch: Batch): void                   // section 8
  reset(): void                              // LC6
  flush(): FlushReport                       // section 9
  recompute(view: View, chain?: Chain): Content                               // section 13
}
interface View {
  readonly state: 'unbuilt' | 'live' | 'invalid' | 'lost' | 'disposed'        // LC1
  readonly held: number                      // number of members (EN1); 0 unless 'live'
  setContext(context: unknown): void         // LC5
  content(): Content                         // what the sink holds if it applied everything; 'live' only
  dispose(): void                            // LC7
}
class ViewInternalError extends Error { readonly kind: string }               // section 12
function createEngine(container: Container<any>, options?: EngineOptions): Engine
```

`trace` is for the tests of the invariants: it is called once per view, per flush and per point (`cut`: the deltas
that leave the cut; `group`: those that leave the `group` operator), only when the array is not empty, before the
sink is called.

## 3. The delta, and the four invariants

- **DL1. Form.** A change travels as `{ key, old, cur }`. `old === null`: the key arrives. `cur === null`: the key
  leaves. Both set: the row of the key is replaced. It is a Z-set indexed by key with a weight of 0 or 1 per key:
  there are no duplicates.
- **DL2. `null`, never `undefined`.** `old` and `cur` are a row or `null`. They are never `undefined`, and never both
  `null`. The same holds in what the sink receives: an `after` is a key or `null`, never absent. A test for "is
  there a row" is `!== null` everywhere, so a row that is `0`, `''` or `false` is a row.
- **DL3. Shape.** A delta is always created with its three properties, in the order `key`, `old`, `cur`.

The four invariants hold at every point of a chain where deltas travel (after the cut, after `group`), for every
flush, whatever the path that produced the deltas (delta path, fold, re-rank):

- **IN1. One delta per key.** A flush carries at most one delta per key at a given point.
- **IN2. `old` is what was last emitted.** `d.old` is the row this point emitted as `cur` for this key at the last
  flush that emitted one, or `null` if the key is not a member; it is that very object, not an equal one. `d.cur` is
  the row of this flush, or `null`.
- **IN3. A row is never modified once emitted.** A change makes a new object. When the new row equals the held one
  (`EQ1`), no delta leaves and the held object stays: the identity of a row changes only when its content does. The
  engine never writes into a row, and a sink must not either. The engine freezes what it builds itself (the context,
  `LC5`; the value arrays of `group`, `OP-G5`); whether a developer's row is frozen or checked is the part
  "Safeguards".
- **IN4. No developer function ever runs on an old row.** Every developer function of a chain runs in the head, on
  the current side only, at most once per key, per view and per flush (`OP-H4`, `OP-H6`). What a stateful operator
  needs of the old side is in `d.old` (the held object) and in its own state, found by the key. (The prototype
  called `f(old)` again at each delta; an impure or context-dependent function then made the two sides disagree.
  This is the form of the prototype's fourth invariant once the entry stage is `EN1`.)

## 4. The entry stage (E1), the key (E2), the equality (E3)

**EN1. The engine reads the live items and keeps no copy of the source (E1). This paragraph is the default: step 0
of L2 has not run.** The engine holds, per view, the held rows of its members (`m` rows) and nothing for an element
that the head rejects; per source, the dirty set of section 8 and nothing else. There is no row, no snapshot and no
rank kept per element of the source. At the flush each dirty key is looked up on the live collection
(`list.getById(key)`, `API.md` choice 63), the head runs once on **the live model item itself** (`OPEN(Q14)`), and
its result is compared with the held row of that key (`OP-H5`). A full pass (`FB1`, `FB3`) iterates the live
collection. Old rows therefore never come from the model: they are the engine's own output.

> **EN1-ALT (source copy). It replaces EN1, and only EN1, if step 0 decides so.** The rule, written in the plan
> before the measure (section 2, E1; JS prototype, PC1): E1 is kept unless it is more than 20 % slower than the
> source copy at k = 100, or its fallback more than 1.5 times slower. If the copy is kept: the entry stage holds,
> for every element of the source, a **deep plain snapshot** of the item (N snapshots), taken at the build and
> taken again at the flush for each dirty key that is still present; the head receives the snapshot, never the
> node (`OPEN(Q14)` then reads "a plain snapshot"); a full pass iterates the live collection for the order and
> reads each element's snapshot by key. Nothing else changes: the head still runs on the current side only, old
> rows are still the held rows of the cut, the rank is still read on the live collection (`EN3`), `View.held` still
> counts members, and section 12 is unchanged. Of the tests, only `entry.test.ts` changes.

- **EN2. Lookup.** List source: `source.getById(key)`. It answers the item, or `undefined` when the key is not an
  element of this list now.
- **EN3. Source rank.** The rank of a present key is its position in the source now: `source.indexOf(item)`. It is
  read only by the `list` terminal (`OP-L2`), only at a flush, and never stored from one flush to the next (a
  stored rank is wrong after any insertion before it). `count`, `sum` and `group` never read a rank.
- **EN4. Reads are not tracked.** Every read the engine makes, and every developer function it calls, runs with the
  recording of reads off (`container.untracked`): a flush subscribes to nothing and wakes nothing in the model
  container. (Tracked runs in development are the part "Safeguards".)
- **EN5. The engine never writes the model.** It opens no step and no transaction in the model container. A write
  from a developer function is refused by Crafter (`WRITE_OUTSIDE_STEP`) and is a fault of the view (`AT2`).
- **EN6. Map sources (`OPEN(Q19)`).** In a map the slot is the map key and the key of the row stays the `$id` of the
  item that the slot holds. So: (1) the entry stage keeps, for members only, the slot of each key and the key of
  each slot; a dirty slot gives up to two keys (the member it held, the item it holds now), consolidated into one
  delta per key (`IN1`); (2) the lookup is `map.get(slot)` (a number-key map reads the slot back with `Number`);
  (3) **a Crafter map has no rank read** (`indexOf` is a member of lists only). The `list` terminal over a Map
  source is therefore **not in L2**: it needs a rank read on maps in Crafter, or an index of N labels in the entry
  stage (the kind of state `EN1` removes), or the answer "lists only" to Q19. `count`, `sum` and `group` over a Map
  source need no rank and are in L2 (the recommended answer of Q19), with their own test file.

**The key (E2).**

- **KY1. One key, carried by the engine.** The key of an item's row is `idOf(item)`, read by the engine from the
  item. It travels in the delta. **It is never read from a row**, never recomputed, and no stage or terminal
  declares one: a row need not hold any id field, and a `project` that drops every field of the item changes nothing
  to the key, on any path.
- **KY2.** After `group` the key is the group key (`OP-G1`).
- **KY3.** Within a view a key names at most one member. Whether a row may carry a `$id` of its own is `OPEN(Q17)`
  and belongs to the part "Output".

**The equality (E3).**

- **EQ1. One function.** Two rows, two contexts, two group rows are equal when `sameContent(a, b)` of
  `@warfog/crafter` is `true` (`API.md` choice 65): the same reference stops at once, arrays and plain objects are
  walked, any other value is a leaf compared by identity with `0` equal to `-0`. It is the equality of content
  computeds and of reconciliation. There is no option, no `same` parameter, on any stage.
- **EQ2. Applied at the cut, on every path.** A held row and a new row are compared where the row leaves the head,
  and nowhere before: on the delta path, in a fold and in a re-rank alike. So a chain `project` then `keep` re-emits
  nothing when nothing changed.
- **EQ3. Consequence to know.** A model node inside a row is a leaf compared by identity: the row would not change
  when the node's content does. What the engine does about a node in a row is `OPEN(Q15)`; in L2 it does nothing.

## 5. The head: `keep`, `project`, the cut

- **OP-H1. Inputs.** The first stage receives the item (`EN1`); a stage that follows a `project` receives the result
  of the nearest `project` before it. Every stage function receives `(input, context)`; the context is the view's
  (`LC5`), `undefined` when none was given. `keep` and `project` may come in any number and any order.
- **OP-H2. `keep`.** The item passes when the function's result is truthy, as `Array.prototype.filter`
  (`OPEN(N1)`: the alternative is `true` only). When it does not pass, the later stages do not run and the head's
  result is "no row".
- **OP-H3. `project`.** Its result is the input of what follows. A result that is `null` or `undefined` is a fault
  of kind `bad-row` (`OPEN(N2)`): `null` means "no row" in a delta (`DL2`), so it cannot be a row.
- **OP-H4. The terminal's functions run in the head.** After the last stage the engine computes, at once and on the
  same input, what the terminal will need, and that is the held row. `x` is the head's result: the result of the
  last `project`, or the item itself when the head has no `project`. Terminal functions do not receive the context
  (`OPEN(Q13)`); as they run in the head, a context change folds them with the rest (`FB1`), whatever the answer.

| terminal | held row | checked by |
|---|---|---|
| `list`, no `sortKey` | the row `v = x` | `OP-H3` |
| `list` with `sortKey` | the row `v = x` and its sort key `k = sortKey(v)` | `OP-H3`, `OP-L3` |
| `count` | `true` | |
| `sum` | the contribution `c = of(x)` | `OP-S2` |
| `group` | the group key `g = by(x)` and one contribution per aggregate (`1` for `count`, `of(x)` for `sum`) | `OP-G1`, `OP-S2` |

  How the coder lays a held row out is free, as long as one view always uses one shape.
- **OP-H5. The cut.** For a key, `cur` is the held row the head just made, or `null` ("no row", or the key is not
  in the source any more); `old` is the held row of the key, or `null`. Both `null`: nothing. Equal (`EQ1`):
  nothing, and the held object stays (`IN3`). Otherwise the delta `{ key, old, cur }` leaves, and the held row of
  the key becomes `cur` (the key stops being a member when `cur` is `null`).
- **OP-H6. Calls.** In one flush and for one view, a developer function is called at most once per key. On the
  delta path the dirty keys are derived in the order the feed first recorded them; in a full pass, in source order.
  A key that is not dirty is not derived on the delta path.
- **OP-H7. A `list` needs a `project`.** A live node is never a row (`IN3`). `define` refuses, with a
  `ViewInternalError` of kind `bad-chain`, a `list` terminal whose head has no `project` (`OPEN(Q18)`: what the
  developer is told belongs to the part "API"). `count`, `sum` and `group` need none.

## 6. The terminals

### `list`: the ordered view

- **OP-L1. Content.** The members, each with its row `v`, in one total order.
- **OP-L2. Order** (`OPEN(Q4)`, `OPEN(Q5)`). Without `sortKey`: the order of the source (rank ascending, `EN3`).
  With `sortKey`: by sort key, ascending when `dir` is `1` or absent, descending when `-1`; **members with equal
  sort keys read in source order, whatever `dir`**. It is the order a stable sort of the source-ordered rows gives.
  The order is total by construction: a key, never a comparator.
- **OP-L3. Sort keys.** A sort key is a string or a number other than `NaN`. Order: a number before a string;
  numbers by value, `-0` equal to `0`; strings by code unit (the `<` of JavaScript, no locale). Any other value is a
  fault of kind `bad-sort-key`. (`OPEN(Q4)`: which values a developer may give, and whether a field name stands for
  the function, is the part "API"; the engine takes a function.)
- **OP-L4. Rule of a delta.** Arrival: the member takes its place. Leaver: it leaves. Replacement: the member keeps
  its place when its sort key is the same and it is not rank-dirty (`FD4`); otherwise it is **re-placed**: taken
  out and put where its sort key and its rank now say. A member that is rank-dirty and whose row did not change is
  re-placed too.
- **OP-L5. Cost on the delta path.** With `a` arrivals and `r` re-placed members: O((a + r) log m) rank reads, plus
  the shifts in the order; no pass over the members unless `r > 0` (then one at most), **and never a sort of the
  whole view** (`OUT3`). *(informative)* Take the re-placed members out first; those that stay are still in the
  order of their live ranks, so each arrival and each re-placed member is placed by a binary search that compares
  sort keys, then live ranks.
- **OP-L6. After a full pass or a re-rank** (`FB1`, `FB2`, `FB3`) the order is made by one sort of the members; in a
  full pass the rank is the order in which the pass met them, so no rank is read.

### `count`

- **OP-C1.** State: one integer, `0` for no member. A delta adds `(cur !== null ? 1 : 0) - (old !== null ? 1 : 0)`.
  One `value` patch leaves if the number at the end of the flush differs from the one at its start.

### `sum`, on safe integers

- **OP-S1.** State: one number, `0` for no member. A delta subtracts `old` (when not `null`) then adds `cur` (when
  not `null`); the old side first. One `value` patch leaves if the number changed over the flush. The value is
  never `-0`.
- **OP-S2. Guard** (`OPEN(Q7)`). A contribution that is not a safe integer (`Number.isSafeInteger`) is a fault of
  kind `not-safe-integer`, raised in the head, with the key. The running total is checked after **each** addition
  and each subtraction; a total that is not a safe integer is the same fault. So a sum that did not fault is exact,
  and equal to a fresh sum. Near the bound, a held sum and a fresh one may differ on whether they fault (the order
  of the additions differs), never on a value. The guard is on in every mode.

### `group`, with `count` and `sum`

- **OP-G1. Group key** (`OPEN(Q9)`). `by(x)` is a string or a number other than `NaN` (`-0` is `0`); `1` and `'1'`
  are two groups. Any other value is a fault of kind `bad-group-key`.
- **OP-G2. State.** Per group: its number of members, one accumulator per aggregate, and the row it last emitted.
  No list of members.
- **OP-G3. Rule of a delta.** The old side first: the group of `old` loses a member and each accumulator loses
  `old`'s contribution; then the group of `cur` gains a member and each accumulator gains `cur`'s contribution. A
  `sum` accumulator is guarded as `OP-S2` after each operation.
- **OP-G4. Out.** When all the deltas of the flush are in, each touched group emits at most one delta (`IN1`), keyed
  by the group key: a group with no member left is dropped from the state and leaves (`cur` is `null`; nothing if it
  was never emitted: created and emptied in the same flush); a group with members emits its row unless it equals
  the last one (`EQ1`). A group emptied then filled again in one flush is a replacement, or nothing. **A group with
  no member has no row** (`OPEN(Q9)`).
- **OP-G5. Row** (`OPEN(Q8)`, `OPEN(Q9)`). The row of a group is the frozen array of its aggregate values, in the
  order of `aggs`. The names a developer sees are the part "API".
- **OP-G6. Order.** The group rows form a list handed to the sink as a `list` is (`OUT2`), ordered by group key
  ascending with the order of `OP-L3`, or, with `sortKey`, by that key and `dir`, groups with equal sort keys by
  group key ascending. No source rank is read.

## 7. What a view hands out

- **OUT1. One call per view and per flush, at most.** `sink.assign(content)` after a build (`FB3`): the whole
  content, in order; the engine compares it with nothing. Or `sink.patch(patches)` after a delta path, a fold or a
  re-rank: all the patches of the flush for this view, in one array, never empty. Or no call: nothing changed, or
  the view faulted (`AT1`). Never both calls. The rows handed out are the held rows `v` themselves (`IN3`).
- **OUT2. Meaning of the patches**, applied in order on what the sink holds (the tests' mirror: an array of
  `{ key, row }`):
  - `add { key, after, row }`: `key` is not there; the entry is inserted at the head when `after` is `null`, else
    right after the entry `after`, which is there at that point.
  - `remove { key }`: `key` is there; its entry leaves.
  - `replace { key, row }`: `key` is there; its row becomes `row`; its place does not change.
  - `move { key, after }`: `key` is there; its entry is taken out and put back at the head (`null`) or right after
    `after`, which is there and is not `key`.
  - `reorder { order }`: `order` holds exactly the keys that are there at that point, each once; the entries are
    rearranged in that order; no row changes.
  - `value { value }`: the number of a `count` or `sum` view becomes `value`. A scalar view emits nothing else, and
    a list view never emits it.
  Applied in order on the content before the flush, the patches give exactly the content after it (`View.content()`),
  rows by identity.
- **OUT3. Economy** (a reader of the order must not wake for a change of rows; a reader of one row must not wake
  for another):
  1. per key and per flush: one `add`, or one `remove`, or (for a member that stays) at most one `move` and at most
     one `replace`. A key that leaves and comes back within one flush is a member that stays;
  2. a `replace` leaves only when the row `v` differs by content (`EQ1`);
  3. **a flush in which no staying member is re-placed emits no `move` and no `reorder`**;
  4. on the delta path: no `reorder`; a `move` only for a re-placed member, one each at most; and when exactly one
     member is re-placed and its left neighbour is the same as before, no `move`;
  5. after a fold or a re-rank: no `move`; **one `reorder` at most, and only when the staying members do not read in
     the same relative order as before the flush**; it carries the keys of the whole view in the new order;
  6. every `add` and every `move` carries `after` (a key or `null`);
  7. **there is no whole-view re-sort on the delta path in L2.** The prototype re-sorted above a share of changed
     keys (25 %); such a path needs a floor and a share, and neither enters the code before a cost comparison at
     three points at least (`FB4`). Until then a large delta batch on a sorted view pays its `r` re-placements.
- **OUT4.** A `count` or `sum` view hands out `{ kind: 'scalar', value }` at the build, a number that is never
  `-0`.

## 8. The batch feed

**FD0. What the owner owes.** Every change of the model container between two flushes reaches the engine as a batch
given to `feed`, in the order the container sealed them, or is followed by `reset()` (`LC6`): a hydration, a
`restore`, any state replaced without a batch. The engine does not subscribe by itself, reads `batch.patches` only
(never `inverse`) and checks no batch number. A batch received by a replica (`applyBatch`) is fed as it is. A
refused step and an abandoned nested transaction produce no batch: nothing is fed.

- **FD1. Feeding only records (E5).** `feed` reads no node, calls no developer function and no sink, and computes
  no row. It adds to the dirty set of each source concerned, and returns.
- **FD2. The route.** The route `P` of a source is `pathOf(source)` (`API.md` choice 65), read at the first build
  and again after a displacement (`FD5`). A path concerns a source when it is `P`, starts with `P + '/'`, or is a
  strict prefix of `P` (`P` starts with it followed by `/`; the root `''` is a strict prefix of every route).
- **FD3. The table.** For each patch, each path it names is routed: `path`, and `from` for a `move`. A path under
  `/$limbo/` is skipped (the other side of the `move` carries the meaning).

| the path is | operation | effect on the source |
|---|---|---|
| `P/<slot>/...` (deeper than the element) | any (`replace`, `add`, `remove`, `move`, `reorder`) | the slot is dirty |
| `P/<slot>` | `add` | the slot is dirty, rank-dirty, its last event is `in` |
| `P/<slot>` | `remove` | the slot is dirty, rank-dirty, its last event is `out` |
| `P/<slot>` | `move`, as `from` | the slot is dirty, rank-dirty, its last event is `out` |
| `P/<slot>` | `move`, as `path` | the slot is dirty, rank-dirty, its last event is `in` |
| `P/<slot>` | `replace` | internal error `route` (`IE2`): never emitted for an element of a collection of models |
| `P` | `reorder` | the source is *reordered* |
| `P` (another operation), or a strict prefix of `P` | any | the source is *displaced* |
| anything else | any | nothing |

  `<slot>` is the segment after `P`, read back from its RFC 6901 form (`~1` is `/`, `~0` is `~`). **The operation
  under an item does not matter**: a leaf `replace`, the single `replace` that carries a node (choice 62), an `add`,
  a `remove` or a `reorder` of a collection under the item all mark the item dirty, and the value of the patch is
  never read.
- **FD4. What the dirty set holds.** Per source, per slot: dirty; rank-dirty or not; the last event (`in`, `out`, or
  none when only paths under the item were seen), and whether a path under the item came after an `out` with no
  `in` between (`IE1`). Per source: reordered, displaced. A slot recorded several times between two flushes is one
  entry; the order of the first recordings is kept (`OP-H6`). A feed by the hook of lot L1 fills the same set and
  nothing else.
- **FD5. Displaced.** At the flush, if the source is dead (`isAlive(source)` is `false`), every view on it becomes
  `lost` (`LC1`). If it is alive, the route is read again and every view on it is rebuilt (`FB3`); the dirty
  entries are dropped. (An ancestor that moves makes the patches of one batch arrive under two routes; the engine
  does not sort them out.)
- **FD6. What Crafter's writes give** *(informative; the table of `FD3` is the rule)*:

| write on the model | patches seen | effect |
|---|---|---|
| a leaf of an item, or deeper under it | `replace P/<id>/...` | item dirty |
| an instance assigned to a model field of an item (choice 62) | one `replace P/<id>/<field>` with the node's wire | item dirty |
| an entry assigned to a field of an item (D7) | `replace`, `add`, `remove`, `move` under `P/<id>/` | item dirty |
| `push`, `insert`, `unshift`, an entry that brings an item | `add P/<id>` | arrival |
| `pop`, `shift`, `splice` out, an item moved to another collection | `remove P/<id>`, or `move` out | leaver |
| `replaceAt(i, x)` (choice 64), `set(i, instance)` | `remove P/<old id>` then `add P/<new id>` | a leaver and an arrival |
| an array assigned to the collection (D7) | `add`, `remove`, `move`, `reorder`, and `replace` under kept items | per patch |
| `move`, `swap`, a `reverse` or `sort` of few elements | `move` out to the limbo and back | the moved items are rank-dirty |
| `reverse`, `sort` of many elements | one `reorder P` | reordered |
| the parent of the collection replaced, removed or moved | a patch at a strict prefix of `P` | displaced |

## 9. The flush (E5)

- **FL1. When.** The owner calls `flush()` once, when the step is over (a chain of steps counts as one: decision
  "When" of `RAVIOLI-NEXT.md`); the engine never flushes by itself, and nothing is computed before. `flush()` is
  synchronous and returns the report.
- **FL2. Order.** Sources in the order they were first watched; within a source, views in the order they were
  defined.
- **FL3. What a view does**, first case that applies:

| the view is | it does | `path` |
|---|---|---|
| `disposed` or `lost` | nothing; it is not in the report | |
| in any other state, and its source is dead | it becomes `lost`; the sink is not called | `lost` |
| `unbuilt` or `invalid`, or its source is displaced | the build (`FB3`) | `build` |
| `live`, its context flag is up | the fold (`FB1`); the dirty keys are covered by the pass | `fold` |
| `live`, its source has dirty slots or is reordered | the delta path on the dirty keys; the re-rank too when the source is reordered (`FB2`) | `delta` |
| `live`, none of the above | nothing: no function runs, the sink is not called | `idle` |

  A view that faults reports `fault` (section 11).
- **FL4. The dirty set is the source's, not a view's.** Each view of a source derives the dirty keys for itself,
  from the live items and its own held rows. When every view of the source has run, faulted or not, the dirty set
  and the flags reordered and displaced are emptied.
- **FL5. Once per chain of steps.** A key recorded by three batches is derived once per view. A step that was undone
  by a later batch leaves dirty keys whose rows come out equal: no delta, the sink is not called.
- **FL6. No reentrancy.** `feed`, `define`, `reset`, `flush`, `setContext` and `dispose` called while a flush runs
  (from a developer function or a sink) throw a `ViewInternalError` of kind `reentrant` to their caller, and change
  nothing.

## 10. The fallbacks (E7)

- **FB1. The context changed: the fold.** One pass over the live collection, in source order. For each element: its
  key, the head once (`OP-H6`), the cut (`OP-H5`). A member that the pass did not meet leaves. The deltas go on to
  the terminal as any others; the next flush is an ordinary one. **No row is allocated for an element the head
  rejects, no intermediate array of rows is built, no map is copied into an array.** A fold with no real change
  emits no delta and does not call the sink.
- **FB2. The source was reordered: the re-rank.** For `list` views only (`count`, `sum` and `group` views ignore
  it). The dirty keys are derived as on the delta path, then the order of the whole view is made again
  by one sort (sort key, then live rank: `m` rank reads). **No developer function runs for a key that is not
  dirty.** What leaves follows `OUT3`, 5: one `reorder` if the staying members changed relative order, otherwise
  none.
- **FB3. The build.** For a view that is `unbuilt` or `invalid`, after `reset()`, and for a displaced source: one
  pass over the live collection in source order, the head once per element, the state made anew (held rows, order,
  accumulators), then `sink.assign(content)`. Nothing is compared with a previous state. The context used is the
  view's current one, and its flag is lowered (`LC5`). In L3 the content is assigned to the view's place and
  Crafter reconciles it by `$id`.
- **FB4. A large batch: there is no threshold.** `engine.fullThreshold` is `Infinity` and no option sets it. A batch
  that touches every item of the source stays on the delta path (`path` is `delta`, `derived` is N). **No threshold
  constant enters the code without a cost comparison measured at three points at least** (`ME4`); this covers the
  share of N of the prototype, and any floor or share of `OUT3`, 7.

## 11. The lifecycle of a view, and atomicity (E4, E6)

- **LC1. States.**

| state | means | leaves it by |
|---|---|---|
| `unbuilt` | defined, never computed | the next flush: `live`, `invalid` on a fault, `lost` if its source is dead |
| `live` | its state and what the sink holds agree with the model as of the last flush | a fault, `reset()`, a displaced source: `invalid`; a dead source: `lost`; `dispose()` |
| `invalid` | its state is not to be trusted; the sink holds what it held | the next flush builds it: `live`, `invalid` again on a fault, `lost` if its source is dead |
| `lost` | its source is dead; it will never be built again | `dispose()` |
| `disposed` | final | |

- **LC2. Defined.** `define(source, chain, sink, context?)` returns an `unbuilt` view and computes nothing. It
  throws a `ViewInternalError`: kind `bad-source` when `pathOf(source)` throws or answers `undefined`, and for a
  `list` terminal over a Map (`EN6`; what else makes a bad source is `OPEN(Q19)`); kind `bad-chain` for `OP-H7` or
  a malformed chain. The chain is fixed for the
  life of the view: **the functions kept are those given to `define`** (E4).
- **LC3. Built once.** A view is built by the first flush that follows its definition, and by nothing else while it
  is `live`. Defining another view on the same source, building another view, or a flush with nothing dirty never
  makes a `live` view push its rows again. A view defined on a source that other views already read is built in
  full at its first flush; the others receive nothing because of it.
- **LC4. Kept.** Between two flushes a `live` view keeps its held rows, its order or accumulators, and its context.
- **LC5. The context, and its flag, are the view's own.** `setContext(c)` compares `c` with the view's context by
  content (`EQ1`). Equal: nothing happens, the object held stays. Different: the engine keeps **a deep copy, frozen**
  (plain objects and arrays are copied; a later change of the caller's object is not seen), and raises the flag of
  this view. The flag is lowered by this view's own fold or build, when it succeeds, and by nothing else: another
  view, on the same source or not, never lowers or raises it. What a context may hold is `OPEN(Q12)`; in L2 a value
  that is not plain data is kept by reference.
- **LC6. Rebuilt.** `reset()` makes every `live` view `invalid` (an `unbuilt` view stays `unbuilt`, a `lost` one
  `lost`) and empties every dirty set; every route is read again at the next flush. An `invalid` view is built by
  the next flush (`FB3`): `assign`, never patches. A view whose source is dead at that flush (a state replaced by
  new nodes) becomes `lost` instead: its owner defines another on the new collection.
- **LC7. Disposed.** `dispose()`: the sink is never called again, the view's state is dropped, and the view leaves
  its source; a source with no view left is not watched any more (its dirty set is dropped, `feed` ignores its
  route). `dispose()` on a disposed view does nothing. `setContext` and `content` on a disposed or lost view, and
  `content` on a view that is not `live`, throw a `ViewInternalError` of kind `lifecycle`.
- **LC8. What the engine does not decide (E4).** Whether the transformation function runs, whether a view "at the
  same place on the same collection" is the same view, when a view is defined or disposed: these are its owner's
  (part "API"). The engine keeps the state of a view between two flushes for as long as its handle lives, and
  nothing more.

**Atomicity by invalidation (E6).**

- **AT1. All or nothing, per view and per flush.** The sink of a view receives the whole result of the flush in one
  call, or it is not called. The engine computes every patch of the view before it calls the sink.
- **AT2. A fault** is any of: an exception thrown by a developer function (kind `threw`), whatever it is, a
  Crafter error included (`DEAD_INSTANCE`, `WRITE_OUTSIDE_STEP`); `bad-row` (`OP-H3`); `bad-sort-key` (`OP-L3`);
  `bad-group-key` (`OP-G1`); `not-safe-integer` (`OP-S2`); an exception thrown by the sink (kind `sink`). It may
  come on the delta path, in a fold, in a re-rank or in a build, on the first, a middle or the last item derived.
- **AT3. Effect.** For that view and that flush: the sink is not called (when the sink threw: L3 rolls its nested
  transaction back; in L2 the sink of the tests is responsible for its own half-written state), the state of the
  view is dropped and the view is `invalid`, and the fault is reported: once to `options.onFault`, and in the
  report, with the stage, the key of the item being derived and the error. `flush()` does not throw for a fault and
  goes on with the other views. **There is no undo log in the operators.**
- **AT4. The other views are untouched.** The other views of the same source receive, in the same flush, exactly
  what they would have received without the fault (`FL4`).
- **AT5. The next flush rebuilds.** An `invalid` view is built by the next flush, whatever was fed in between: its
  content then equals its stateless recomputation. If the build faults again, the view stays `invalid`, the fault
  is reported again, the sink is not called. (A function that always throws costs one full pass per flush; whether
  the owner spaces the retries is the part "API".)
- **AT6. Open.** What the representation shows while a view is `invalid`, and how the error is published to the
  developer, is `OPEN(Q22)`; the codes and the messages are `OPEN(Q23)`. The engine gives the facts of `Fault`.

## 12. Internal errors

An internal error says that the engine and the model disagree, or that the engine is misused. It is never the
developer's fault and is never shown as one. `ViewInternalError` carries a neutral `kind`; its public form, if it
has one, is `OPEN(Q23)`.

- **IE1. A patch for an unknown id** (kind `unknown-key`). The engine keeps no row per element (`EN1`), and a chain
  of steps may rightly feed a key that is gone at the flush, so "unknown" is defined against the last event the
  feed recorded for the slot (`FD4`). At the flush, for a dirty slot of a list source, with `live` the answer of
  `source.getById(slot)`:

| last event | `live` is an item | `live` is `undefined` |
|---|---|---|
| none (only paths under the item) | derive | **unknown id** |
| `in` | derive | **unknown id** |
| `out` | **unknown id** | the key left (`cur` is `null`) |

  A path under an item recorded after an `out` of its slot, with no `in` between, is an unknown id too. No delta is
  ever made for such a key: no `old: undefined`, no phantom row.
- **IE2. A patch the emission rule cannot produce** (kind `route`): the `replace` row of `FD3`.
- **IE3. Effect of IE1 and IE2.** They concern a source: every `live` view on it becomes `invalid` without its sink
  being called, one `Fault` with `internal: true` is reported per view, and the next flush rebuilds them (`AT5`).
  The engine heals by one build and never shows a row it cannot account for.
- **IE4. Misuse**, thrown at once to the caller: `reentrant` (`FL6`), `lifecycle` (`LC7`), `bad-source` and
  `bad-chain` (`LC2`).

## 13. The stateless recomputation

- **RC1.** `recompute(view, chain?)` computes the content of the view from the live source, with no state: it reads
  no held row, no order, no accumulator, no dirty set; it changes none; it calls no sink and makes no trace. It is
  the oracle's engine (L4) and the reference of the differential tests.
- **RC2.** It uses the view's source and current context, and the functions of `chain` when given (the oracle of L4
  passes the functions of the current run), else the view's own.
- **RC3.** It is written as the plain function a developer would write, apart from the engine's operators: the
  elements of the source in order, the head stage by stage, then for a `list` a stable sort by sort key (`OP-L3`),
  for `count` the length, for `sum` and `group` a fresh accumulation in source order with the guard of `OP-S2`. It
  shares with the engine `sameContent`, the comparison of sort keys, and nothing else.
- **RC4.** A fault is thrown to the caller, as it comes. It may be called on a view in any state but `disposed` and
  `lost`.
- **RC5. Equality with the held view.** After any flush that left a view `live`: `view.content()` and
  `recompute(view)` have the same keys in the same order, and rows equal by content (`EQ1`); for a scalar, the same
  number.

## 14. E1 to E8: where each stands in this contract

| | choice of the plan | clauses | status |
|---|---|---|---|
| E1 | live items, no copy of the source; old rows are the engine's output | `EN1` to `EN6`, `IN4`, `OP-H5` | **default; step 0 not run**; `EN1-ALT` is the other branch |
| E2 | one key, carried by the engine | `KY1` to `KY3` | settled |
| E3 | one equality, at the cut, on every path | `EQ1` to `EQ3`, `LC5` | settled |
| E4 | the transformation function runs at every step; the view and its functions are kept | `LC2`, `LC4`, `LC5`, `LC8`, `RC2` | engine side settled; recognition by place is L4 |
| E5 | feeding only records; one computation when the step is over | `FD1`, `FL1`, `FL5`, `FL6` | settled |
| E6 | atomicity by invalidation | `AT1` to `AT6`, `OUT1` | settled; the nested transaction is L3 |
| E7 | the fallbacks; no threshold | `FB1` to `FB4` | settled |
| E8 | scope | section 0 | settled, with two cuts of this contract (`OUT3`, 7; `EN6`) |

## 15. The nine corrections of the review, each closed by a clause

| # | defect of the prototype | clause | pinned by |
|---|---|---|---|
| 1 | fallback threshold at 5 % of N, no cost model | `FB4`, `OUT3`, 7, `ME4` | `fallbacks.test.ts`, `corrections.test.ts` 1 |
| 2 | in fallback the key is recomputed on the output row | `KY1` | `corrections.test.ts` 2: a `project` that keeps no field of the item, a fold then a delta flush |
| 3 | the fallback compares with the last operator's `same` | `EQ1`, `EQ2`, `FB1` | `corrections.test.ts` 3: `project` then `keep`, a fold with no real change: no delta, no sink call |
| 4 | a small sorted view fully re-sorted at each batch; `reorder` when the order is the same; `add` without `after` | `OP-L5`, `OUT3` (3 to 7), `DL2` | `corrections.test.ts` 4: a view of 3 rows with a reader per element |
| 5 | bench: the two sides do not measure the same work | `ME1` | the review of the bench |
| 6 | bench: passes bounded by a number of steps | `ME2` | the review of the bench |
| 7 | no atomicity | `AT1` to `AT5` | `atomicity.test.ts`, `corrections.test.ts` 7 |
| 8 | an unknown key gives `old: undefined` and a phantom row | `EN1`, `IE1`, `IE3`, `DL2` | `internal-errors.test.ts`, `corrections.test.ts` 8 |
| 9 | a second load pushes every row again; a load clears another source's context flag; a node added after the first load is not loaded | `LC3`, `LC5`, `LC2` with `FL3` | `lifecycle.test.ts`, `corrections.test.ts` 9a, 9b, 9c |

Also closed here: minor 10 (`LC5`: the context is copied and frozen); 11 (`OP-G3`: the guard in `group`); 13
(`KY1`); 14 (`OP-L2`: a key, not a comparator); 16 and 17 (`EQ1`, `OP-H5`: no `same`, an equal row emits nothing);
Opus 1 and 2 (`EN1`, `OP-H7`, `IN3`: a live node is never a row); Opus 3 (`IE1`: a path after an `out`); Opus 4
(`OP-H4`: the sort key is computed in the head, so a context change folds it); Opus 5 (the cases of section 17).

## 16. Measures: what the bench of L2 owes (corrections 5 and 6)

The protocol is section 3 of the plan (one machine, PC1; ten alternated passes; baselines rerun in the session).
This contract adds what the corrections ask of the bench itself:

- **ME1. Like for like.** The incremental side and the recompute side of a comparison run the same writes on the
  same model, both pay the comparison and the same readers, and both are measured in alternation in one process
  series. The cost of the entry stage is measured apart (the writes alone, with a subscriber, are the floor).
- **ME2. Passes bounded by time.** A pass lasts one measured second at least, whatever k. A figure whose range
  passes ±15 % of its median is not cited.
- **ME3. Memory** is read on the heap after a collection, the tables of the bench excluded.
- **ME4. No constant without a measure.** A threshold, a floor or a share enters the code only with a cost
  comparison at three points at least, in the bench results committed with it.
- **ME5. To add to step 0 and to the L2 measure** (costs this contract leans on and that no figure covers yet):
  `source.indexOf(item)` on a list of 50 000 (`EN3`); a step with arrivals and leavers in the middle of the source
  once a rank was read; a full pass by the public iteration of a list of 50 000 (`FB1`).

## 17. Tests the test author writes (`packages/ravioli-next/test/views/`)

Every test names the clause it pins. All are red until the code exists, on an assertion (the module is read as a
namespace), and none stops the suite from compiling.

**Before the rig: the boundary.** `test/boundary.test.ts` (P0) refuses any path into `packages/crafter` from `src`
**and from `test`**, and the plan asks the differential rig to import Crafter's replay tools by a relative path. To
settle first, by the test author, in a commit of its own: the boundary test allows exactly one file,
`test/views/replay-tools.ts`, which re-exports what the rig needs from `packages/crafter/test/replay/tools`; no
other file of the package may name that path.

Support files:
- `rig.ts`: the model of the tests (a root with a list `units` of items that hold leaves, a nested model field, a
  nested list, and a second list for moves between collections; a `player` beside it for the context), the wiring
  (`container.subscribe` to `engine.feed`, `flush` after each step), the mirror of `OUT2` with a call counter per
  key and for the order, a recording sink, a hand-written oracle for the fixed chains, the generator of random
  chains, and the list of seeds.
- `replay-tools.ts`: see above.

Named tests:
- `delta-invariants.test.ts` — `DL1` to `DL3`, `IN1` to `IN4`, read through `trace`: arrival, leaver and
  replacement forms; never `undefined`, never both `null`; a row `0`, `''` and `false` is a row; one delta per key
  when a key is written three times; `old` is the object last emitted; an equal row keeps the held object and emits
  nothing; no function called on an old row (each function called once per dirty key).
- `entry.test.ts` — `EN1` to `EN5`. **The only file that changes with `EN1-ALT`.** The function receives the live
  item; `View.held` is the number of members, not N; a write between the feed and the flush is seen; the reads of a
  flush wake no autorun of the model; a write from a function is a fault; the rank is the live position.
- `head.test.ts` — `KY1`, `EQ1` to `EQ3`, `OP-H1` to `OP-H7`: stages in any order; a stage after a `project`
  receives the row; `keep` by truthiness; a `project` that returns `null` or `undefined`; the context is the second
  argument; terminal functions run once, in the head; `-0` and `0`; a `list` with no `project` is refused.
- `list-order.test.ts` — `OP-L1` to `OP-L6`, `OUT1` to `OUT3`: source order; a sort key ascending and descending;
  **equal sort keys read in source order, in both directions**; numbers before strings; a bad sort key; an arrival
  at the head, in the middle, at the tail, always with `after`; a row change emits one `replace` and nothing for
  the order; a sort key change moves one member; one re-placed member that lands where it was emits no `move`; an
  item moved inside the source moves in the view; an item that leaves and comes back at another position within one
  flush; each economy rule of `OUT3`.
- `aggregates.test.ts` — `OP-C1`, `OP-S1`, `OP-S2`, `OUT4`: an empty view is `0`; `value` only when the number
  changed; a contribution of `0`; a non-integer, `NaN`, an unsafe integer; the total at the bound; never `-0`; a
  `sum` and a `count` with no `project`.
- `group.test.ts` — `OP-G1` to `OP-G6`: an item changes group; a group appears and disappears; **a group emptied
  then filled in one flush**; `1` and `'1'`; a bad group key; the guard inside a group; the order by group key;
  `sortKey` with equal keys.
- `feed.test.ts` — `FD0` to `FD6`: one test per row of the table of `FD3` and per row of `FD6` (a leaf; a leaf
  under a nested model and a nested list; the single `replace` of choice 62; an entry; `replaceAt` of choice 64; an
  array assigned to the collection; `move`, `swap`, `reverse` and `sort` in both forms; a move to and from another
  collection; the parent replaced, removed and moved); ids that hold `/` and `~`; a batch about other paths; `feed`
  calls no function and no sink; a replica fed by `applyBatch`; a refused step and an abandoned nested transaction
  feed nothing.
- `flush.test.ts` — `FL1` to `FL6`: nothing computed before `flush`; **a key dirtied by three steps is derived
  once**; a step undone by a later batch emits nothing; the idle flush; two views of one source each get their
  deltas; the order of the report; every reentrant call.
- `fallbacks.test.ts` — `FB1` to `FB4`: the fold runs the head once per element and covers the dirty keys; a fold
  with no real change; a fold then a delta flush; the re-rank calls no function and emits one `reorder` or none;
  the build assigns; **a batch that touches every item stays on the delta path**; `fullThreshold` is `Infinity`.
- `lifecycle.test.ts` — `LC1` to `LC8`: every transition of the table; the three cases of correction 9; a context
  equal by content raises nothing; the context is copied and frozen; the flag of one view is not touched by
  another; `reset`; `dispose` and the unwatched source; the misuses of `LC7`.
- `atomicity.test.ts` — `AT1` to `AT5`: an exception in `keep`, in `project`, in `sortKey`, a `sum` on a
  non-integer, a sink that throws; each **on the first, a middle and the last dirty item**, and in a fold and a
  build; each time: no sink call, the view `invalid`, the fault reported once with its stage and key, the other
  view of the source served, the next flush rebuilds and equals `recompute`; a function that keeps throwing.
- `internal-errors.test.ts` — `IE1` to `IE4`: each cell of the table of `IE1`, fed by hand-made batches; a path
  after an `out`; the `replace` on an element; the effect on every view of the source; a key written then removed
  in a chain of steps is **not** an error.
- `recompute.test.ts` — `RC1` to `RC5`: it changes no state and calls no sink; it uses the chain given; it throws
  a fault; it equals the hand-written oracle of the rig on the fixed chains.
- `corrections.test.ts` — one named test per correction 1, 2, 3, 4, 7, 8, 9a, 9b, 9c, as the table of section 15.
- `map-source.test.ts` — `EN6` (`OPEN(Q19)`): `count`, `sum` and `group` over a Map of items; a value replaced at a
  key is a leaver and an arrival; a number-key map; a `list` over a Map is refused (`bad-source`).

Differential tests:
- `differential.test.ts` — on the model of the rig, random steps drawn with Crafter's replay tools, with the
  options on: leaves and nested nodes under an item, instance assignment (choice 62), `replaceAt` (choice 64), an
  array assigned to the collection (D7), `reverse` and `sort` of the source, moves between collections, nested
  transactions kept and abandoned, refused steps, chains of two and three steps before one flush. Random chains
  (every terminal, heads of 0 to 3 stages, with and without `sortKey`, both directions, sort keys with many ties),
  a context change in one flush in ten, several views on one source. After each flush: `RC5` for every view; the
  patches replayed on the mirror equal `view.content()`; `IN1` to `IN3` and `DL2` on every traced delta; `OUT3` on
  every patch list; `View.held` equals the number of members of the recomputation. Seeds listed in the file; a
  failing seed is added to the list with its case.
- `differential-replica.test.ts` — the same rig, the engine on a replica fed by `applyBatch`, compared with an
  engine on the source: same contents after each flush.

The second oracle (recompute then reconcile into a container) joins in L3.

## 18. Arbiter's choices, open spots, and what is not verified

**Decided here (internal), with the reason:**
1. *The terminal's functions run in the head, and no developer function runs on an old row* (`IN4`, `OP-H4`). With
   live items there is no old item to call them on; it halves the calls, and a sort key that depends on the context
   is folded by construction.
2. *The held row is the only state per key, for members only* (`EN1`, `View.held`). It is what E1 promises on
   memory, and a test can count it.
3. *Source order is read live by `indexOf`, never stored* (`EN3`). A stored rank needs N labels kept right under
   every insertion.
4. *A patch at element level makes its key rank-dirty; a `reorder` re-ranks the view* (`FD3`, `OP-L4`, `FB2`). A
   key can change place without any `move`: removed in one batch and added back in the next.
5. *No whole-view re-sort on the delta path* (`OUT3`, 7): it needs two constants, and none enters without a measure.
6. *`assign` for a build, `patch` otherwise, one call at most* (`OUT1`): the engine cannot diff against a state it
   has just declared untrustworthy, and L3 has the reconciliation for that.
7. *An unknown id is judged against the last recorded event, and heals by a build* (`IE1`, `IE3`): with a chain of
   steps a key may rightly be gone at the flush.
8. *A patch at or above the route rebuilds; a dead source makes the view `lost`* (`FD5`).
9. *The economy of the patches is fixed by what a reader sees, not by an algorithm* (`OUT3`).
10. *The boundary test is amended for one re-export file* (section 17).

**Open spots.** `OPEN(Q1)` to `OPEN(Q10)`: the names of section 0, and with them: the form of a sort key and its
direction (`OP-L2`, `OP-L3`), the default order and the ties (`OP-L2`), `count` and `sum` as numbers (`OUT4`), the
refusal of non-integers (`OP-S2`), the form of the aggregates and of a group row, the order of groups, the empty
group, the values a group key may take (`OP-G1`, `OP-G4` to `OP-G6`). `OPEN(Q12)`: what a context may hold (`LC5`).
`OPEN(Q13)`: who reads the context (`OP-H4`). `OPEN(Q14)`: what a function receives (`EN1`, `EN1-ALT`).
`OPEN(Q15)`: a node in a row (`EQ3`). `OPEN(Q17)`: a `$id` in a row (`KY3`). `OPEN(Q18)`: `project` required for a
list (`OP-H7`). `OPEN(Q19)`: the sources (`EN6`, `LC2`). `OPEN(Q22)`: what is shown and published on a fault
(`AT6`). `OPEN(Q23)`: codes and messages (`AT6`, section 12).

**New questions, to add to section 8 of the plan:**
- `OPEN(N1)`: does `keep` pass on a truthy result (as `Array.prototype.filter`, so a view and a plain array stay
  interchangeable) or on `true` only (as a condition of Ravioli)? Default here: truthy.
- `OPEN(N2)`: a `project` that returns `null` or `undefined`: an error (default here) or an item left out?

**Not verified, not measured:**
- E1 itself: step 0 has not run (PC1 busy).
- The cost of `indexOf` on a large list. Read in `packages/crafter/src/colls.ts`: a lazy position index (an array
  of N cells), built at the first call, found by binary search, dropped by a rollback, and spliced by every
  structural write while it exists. So a rank read may make later insertions into the source dearer. `ME5`.
- The public iteration of a Crafter list builds an array of N references (`toArray`); the fold and the build pay
  it. `ME5`.
- That a batch never carries a patch under a node it removes (read in `API.md`, section 6, "Emission rule", point
  5); `IE1` leans on it.
- How Ravioli delivers the undo of a held step (D1): as a batch, or not. `FD0` covers both.
- Map sources: nothing was measured on a Map (plan, section 10).

# Part "Output" (lot L3)

To write with L3.

# Part "API" (lot L4)

To write with L4, after Daniel's answers to section 8 of the plan.

# Part "Safeguards" (lot L5)

To write with L5.
