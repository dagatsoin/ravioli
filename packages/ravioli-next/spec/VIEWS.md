# Incremental projections of Ravioli 2.0 (`packages/projections`): contract

Status: part "Engine" written 2026-12-20 by the design arbiter for lot L2 of `IVM-2.0-PLAN.md`, **revised the same
day after Daniel's decisions of about 19:50 and the two that followed** (below). The parts "Output" (L3), "API" (L4)
and "Safeguards" (L5) are written with their lots. Order of the lot: this contract, then the tests (red) by a test
author, then the code by a coder who never edits a test, then the blocking review of the uncommitted diff.

This file keeps its name and its place, `packages/ravioli-next/spec/VIEWS.md`, until the package of the projections
exists (D8) and the public name is final: moving and renaming it is one commit of its own.

Sources: `IVM-2.0-PLAN.md` (with its section "Revision after Daniel's decisions of 2026-12-20"), `IVM-FRAMEWORK.md`
(the 19 defects), `IVM-FRAMEWORK-REVUE-OPUS.md` (8 more), `IVM-SPIKE.md`, the prototype `ivm-framework/*.js`,
`RAVIOLI-NEXT.md` ("Representation"), and `packages/crafter/spec/API.md`: section 6 (wire form, paths, patches,
emission rule) and choices 52 and 62 to 65.

**Daniel's decisions that this revision carries (2026-12-20):**

- **D1. The word `view` is excluded.** In SAM the view is the display, and a representation can take any form (a 3D
  model, a database). Provisional public name: *projection*, as in `project(classe.eleves).where(...)`. It is not
  final: every public name lives in one place (`NM1`), and the internal names do not depend on it.
- **D2. The operators consume only patches, whatever their source.** They serve (a) on the model side, in place of
  `setTransformation`, to build the representation, and (b) on the client side, outside any container, from the
  patches of the representation received over the network, to build an observer's own perception. So the engine is
  decoupled from the Crafter container (section 2).
- **D3. Computed and projection stay two words** (former `OPEN(N3)`, closed): there is no single word "to derive a
  value".
- **D4. What cannot be written with the operators stays a classic computed, recomputed then reconciled** (question 2
  of Daniel's batch 1, which is question 16 of the plan; closed: yes). The two combine through the context: the value
  of a computed is given to a projection by its context (`LC5`).
- **D5. A projection function reads only its item and the context, and writes nothing** (question 1 of batch 1,
  which is question 11 of the plan; decided: yes). Clauses `FN1` to `FN4`.
- **D6. A projection can be modified while it runs**, as a model developed at runtime: an operator of a running
  chain is added, removed or changed. The part of the chain after the change is rebuilt once from the current state
  and goes back to incremental; what is before does not move; the readers see only the patches of the difference.
  Section 21.
- **D7. A projection may straddle server and client, in two stages**, as Jared's connection does today: what the
  client is allowed to receive (server side), then its own perception (client side); a dated snapshot, then patches;
  the context computed on the right side, or sent. A requirement still under discussion with Daniel: section 22
  gives the internal design and the open questions, no final API.
- **D8. The projections are a milestone of their own, run beside the milestone "Alpha 2.0"**: their own package,
  decoupled from the container, touching Crafter only through its reviewed public entry points (`AR6`). The plan
  holds the rest (agents, machine, lots).
- **D9. The check: yes** (question 3 of batch 1, which is question 20 of the plan). From time to time the whole
  projection is recomputed and compared with the incremental result. Daniel's condition: it stays light to build,
  by reusing the recompute-and-reconcile path that exists already. **His precision: it is a thing of the running
  system above all, not of development only**, since projections are created at runtime on running servers: it is
  switched on and off hot, per projection, with a sampling rate that bounds its cost; it is on while code is
  written (tests, development mode by default); it costs nothing when off; a projection created at runtime is
  checked at its creation before it goes to pure incremental. Clauses `RC7` to `RC11`.
- **D10. The safeguards are designed for an agent**: whoever develops with Ravioli will be an agent, not Daniel. So
  the development check and every safeguard of the projections give a machine-readable report: a stable error code,
  the names of the projection, of the operator and of the item at fault, the value expected and the value obtained,
  and a remedy in one sentence, enough to mend the code without reading the engine's. Part "Safeguards", clauses
  `RP1` to `RP6`.

# Part "Engine" (lot L2)

## 0. What this part is, and how to read it

- **Internal.** Nothing of this part is exported by the entry of the package. It fixes what the engine holds, computes and
  hands out, so that the tests can be written before the code. It fixes **no public name and no behaviour a
  developer sees**: those are Daniel's (plan, section 8) and belong to the part "API".
- **`OPEN(Qn)`** marks a spot whose final form depends on question n **of section 8 of the plan** (the plan's
  numbering, not the numbering of Daniel's batches), still open. **`OPEN(Nn)`** marks a question that section 8 does
  not ask (listed in section 20). At such a spot the text gives the engine's default, which is the recommended
  answer; another answer changes that spot and only it.
- **A clause has a name** (`DL1`, `SR2`, `FD3`...). The tests cite the clause they pin. A clause marked
  *(informative)* describes a way to do it; the others are normative. Section 19 gives the old name of each clause
  that was renamed by the revision.
- **Projection** is the internal term of this contract for what the first version called a view. It is the working
  word of D1 and may change as a public word; as an internal word it stays.

**The names, in one place.**

- **NM1. One table, one module.** The table below is the only place of this contract where a public name is written.
  In the code the public names of the projections live in **one module, `src/names.ts` of their package** (written
  with L4): the entry function, the methods of the builder, the error codes. The entry of the package re-exports
  from that module only; no other file of `src` spells a public name, in an export or in a message (a message takes
  the names from that module). A rename is a change of that file and of this table. A test of L4 pins it. The name
  of the package itself is in the table too; this contract writes its directory as `packages/projections`.
- **NM2. Internal names are neutral.** The engine uses the names of the left column. None is a candidate public
  name. (The first version called the row-making stage `project`; it is `shape` now, since `project` became a
  candidate for the entry.)
- **NM3.** The error codes proposed by question 23 of the plan carry the excluded word (`VIEW_...`): they are
  provisional names of the same table, to settle with `OPEN(Q23)`.

| internal name | provisional public name | open |
|---|---|---|
| the package, `packages/projections` | `@warfog/projections` | `OPEN(Q1)` |
| `define(path, chain, sink)`, a *projection* | `project(collection)` (D1, provisional) | `OPEN(Q1)` |
| `rechain(chain)` (section 21) | none yet | `OPEN(N7)` |
| stage `keep` | `where` | `OPEN(Q2)` |
| stage `shape` | `map` | `OPEN(Q3)` |
| terminal `list`, with or without `sortKey` | `orderBy` | `OPEN(Q4)`, `OPEN(Q5)` |
| terminals `count`, `sum` | `count()`, `sum(fn)` | `OPEN(Q6)`, `OPEN(Q7)` |
| terminal `group` | `groupBy` | `OPEN(Q8)`, `OPEN(Q9)` |
| *context* | `with({...})` | `OPEN(Q10)`, `OPEN(Q12)`, `OPEN(Q13)` |
| fault kinds of section 3 | the codes of question 23 | `OPEN(Q23)` |

**Scope (E8).** One linear chain per projection: a head of `keep` and `shape` stages, then one terminal among `list`
(in source order, or by a sort key with ties in source order), `count`, `sum` on safe integers, and `group` with
`count` and `sum` aggregates. Not in 2.0: `join`, `free`, `min`, `max`, exact sums of non-integers, nested
projections, a projection on a projection (`OUT5` says what the revision makes free and what it does not), a tracked
production mode, a balanced tree for very large sorted projections. Also not in L2, by this contract: a whole
re-sort on the delta path (`OUT3`). After the projections (roadmap): an optimiser that reorders the operators of a
chain, as a database does; it would lean on `FN1` (a function depends on its item and its context only), and would
have to give up or restate two promises made here: a stage never runs on an item that a `keep` before it rejected
(`OP-H2`), and an operator is known by its position (`RM1`). **What the operators cannot express is not a projection: it stays a classic
computed, recomputed then reconciled (D4), and computed stays another word (D3).** The engine offers no operator
that runs an arbitrary function over a whole collection, and none is to be added to stand for a computed.

## 1. Vocabulary

- **Document**: a tree in Crafter's wire form (`API.md`, section 6) that changes by batches of patches. On the model
  side it is the model container's; on the client side it is the representation as the network brings it. The engine
  never sees the document, only what a feeder gives of it.
- **Feeder**: whoever gives the engine snapshots and batches. A **container adapter** (section 15) on the model
  side; a **network receiver** on the client side. The engine cannot tell them apart.
- **Source**: a collection of the document that at least one projection reads, **named by its path** (`SR1`): a
  list, or a Map (`SR8`, `OPEN(Q19)`). The engine keeps a copy of it (`SR2`).
- **Slot**: the path segment that names an element under its collection (`API.md`, section 6, "Paths"): in a list
  the element id; in a map the map key.
- **Item wire**: the wire form of one element of a source, as the engine holds it. **Item value**: the plain frozen
  value a developer function receives for that element (`FN2`). **Key**: the id of the element (`KY1`), a string.
- **Chain**: a *head* (zero or more stages, each `keep` or `shape`) and one *terminal*. The **cut** is the end of
  the head.
- **Row**: what the head makes of one item: plain, immutable data (`IN3`). **Held row**: the row the cut last let
  through for a key; the engine keeps one per key that the head accepts.
- **Member**: a key that has a held row. `m` is the number of members of a projection, `N` the size of its source.
- **Context**: one plain value per projection, given by its owner, read by the functions of the head (`LC5`).
- **Feed**: applying a batch to the copies of the sources and recording what it touched (section 9). **Flush**:
  computing the projections, once, when the step is over (section 10).
- **Sink**: where a projection delivers its result (section 8). In L2 a plain object of the tests; in L3 the writer
  into the representation container; on a client, whatever holds the perception.
- **Developer function**: any function of a chain (`fn` of a stage, `sortKey`, `of`, `by`).

## 2. Architecture: one engine, fed by patches only (D2)

- **AR1. The core imports nothing.** The engine core is `packages/projections/src/core/` (`AR6`). Its files import
  only one another: **no import from `@warfog/crafter`, not even a type** (the five-line `Patch` type is
  declared again in the core; a type test of the adapter checks that Crafter's `Batch` is assignable to the core's
  `FeedBatch`). The core calls no `getById`, no `idOf`, no `pathOf`, no `isAlive`, no `untracked`; it holds no node
  and reads none. It runs wherever JavaScript runs. The boundary test of the package pins it: every import specifier
  of a file under `core/` is a relative path that stays inside `core/`.
- **AR2. One input.** A source is built from **a snapshot** (the wire form of its collection, `SR3`) and then kept
  right by **batches in Crafter's patch format** (`API.md`, section 6: `add`, `remove`, `replace` with the node
  `replace` of choice 62, `move`, `reorder`; paths made of keys and ids, never positions; the limbo). Nothing else
  enters the engine.
- **AR3. One value for the functions.** On both sides a developer function receives a plain frozen value built from
  what the patches carried (`FN2`), never a node.
- **AR4. One output.** A projection hands out patches of the same format, and a snapshot of the same wire form
  (`OUT2`, `OUT5`).
- **AR5. Adapters are outside the core** (`src/adapters/`, section 15). They may import `@warfog/crafter`, **by its
  public entry only**. The container adapter turns a live collection into a path (`pathOf`), gives the snapshots,
  and feeds the batches of the container. A feed by the hook `onCommitTouched` (lot L1), if it is kept, is another
  adapter: it builds batches of the same format; it adds nothing to the core.
- **AR6. A package of its own (D8).** The projections live in `packages/projections`, not in `packages/ravioli-next`:
  `src/core/` (the engine, `AR1`), `src/adapters/` (`AR5`), `src/names.ts` (`NM1`). The package does not depend on
  Ravioli; Ravioli depends on it for the model side (L4). What it uses of Crafter is a short list of reviewed public
  entry points, in the adapters and the tests only: `pathOf`, `getHydration`, `untracked`, `batchId`, the content
  comparison `sameContent` (as the reference of `EQ1`), later `onCommitTouched` (L1) and the wire of one node
  (`OPEN(N5)`). The boundary test of the package pins three rules: `AR1`; the adapters name Crafter by
  `@warfog/crafter` only; one test file may re-export Crafter's replay tools (section 19). A client that imports the
  core pulls no code of Crafter.

Why a copy of the source is now needed, and what it costs, is `SR2` and section 20, choice 1.

## 3. Internal surface (what the tests import)

`packages/projections/src/core/index.ts` and `packages/projections/src/adapters/container.ts`. These names are
internal; the coder does not rename them without the arbiter, since the tests are written against them.

```ts
// ---- core/index.ts: no import outside core/ (AR1) -----------------------------------------------------------
type Patch =                                   // Crafter's patch type, declared again (API.md, section 6)
  | { readonly op: 'add';     readonly path: string; readonly value: unknown; readonly after?: string | null; readonly keys?: 'number' }
  | { readonly op: 'remove';  readonly path: string }
  | { readonly op: 'replace'; readonly path: string; readonly value: unknown }
  | { readonly op: 'move';    readonly from: string; readonly path: string; readonly after?: string | null; readonly keys?: 'number' }
  | { readonly op: 'reorder'; readonly path: string; readonly order: readonly string[] }
interface FeedBatch { readonly patches: readonly Patch[] }   // a Crafter Batch fits; id, origin, inverse are not read

type Key = string                    // KY1
type SortKey = number | string       // OP-L3; OPEN(Q4)
type GroupKey = number | string      // OP-G1; OPEN(Q9)

interface Delta<R> { readonly key: Key | GroupKey; readonly old: R | null; readonly cur: R | null }   // DL1

type Stage =
  | { readonly kind: 'keep';  readonly fn: (input: any, context: any) => unknown }
  | { readonly kind: 'shape'; readonly fn: (input: any, context: any) => unknown }
type Agg = { readonly kind: 'count' } | { readonly kind: 'sum'; readonly of: (x: any) => number }
type Terminal =
  | { readonly kind: 'list';  readonly sortKey?: (row: any) => SortKey; readonly dir?: 1 | -1 }
  | { readonly kind: 'count' }
  | { readonly kind: 'sum';   readonly of: (x: any) => number }
  | { readonly kind: 'group'; readonly by: (x: any) => GroupKey; readonly aggs: readonly Agg[]
      readonly sortKey?: (key: GroupKey, values: readonly number[]) => SortKey; readonly dir?: 1 | -1 }
interface Chain { readonly head: readonly Stage[]; readonly terminal: Terminal }
// A Stage and a Terminal may also carry `readonly name?: string`: read by the reports only (RP4), never by the engine.

type Content =                                 // what a projection holds, keys typed (inspection, RC5)
  | { readonly kind: 'list';   readonly entries: ReadonlyArray<{ readonly key: Key | GroupKey; readonly row: unknown }> }
  | { readonly kind: 'scalar'; readonly value: number }
type State =                                   // the wire form of a content (OUT5)
  | { readonly $list: ReadonlyArray<{ readonly $id: string; readonly value: unknown }> }
  | number
interface Sink {                               // OUT1; `date` is the argument of the flush (DS3)
  assign(state: State, date?: unknown): void
  patch(patches: readonly Patch[], date?: unknown): void
}

interface Fault {
  readonly projection: Projection
  readonly internal: boolean                 // true: section 13; false: section 12
  readonly swap: boolean                     // true: raised while a new chain was tried (RM7)
  readonly kind: string                      // 'threw' | 'bad-row' | 'bad-sort-key' | 'bad-group-key' |
                                             // 'not-safe-integer' | 'sink' | 'unknown-key' | 'route'
  readonly stage: number | 'terminal' | null // index in chain.head, or the terminal
  readonly key: Key | null                   // the item being derived, when there is one
  readonly error: unknown
}
interface FlushReport {
  readonly projections: ReadonlyArray<{
    readonly projection: Projection
    readonly path: 'idle' | 'delta' | 'fold' | 'build' | 'swap' | 'fault' | 'lost' | 'wait'   // FL3, RM2
    readonly reranked: boolean                                                       // FB2
    readonly derived: number                 // items on which the head started, in this flush, for this projection
    readonly patches: number                 // patches handed to the sink (0 with `assign`)
  }>
  readonly faults: readonly Fault[]
  readonly stale: readonly string[]          // paths of the sources that wait for a snapshot (SR3, SR7, IE3)
}
interface Trace { readonly projection: Projection; readonly at: 'cut' | 'group'; readonly deltas: ReadonlyArray<Delta<unknown>> }

interface EngineOptions {
  onFault?: (fault: Fault) => void
  trace?: (t: Trace) => void
  resolve?: (path: string) => unknown        // SR7: the wire of the node at `path`, as the batch being fed leaves it
  check?: number                             // RC8: the rate of a new projection; default 0
  probation?: number                         // RC10: default 3
  onDivergence?: (projection: Projection, divergence: Divergence) => void          // RC8
}
interface Engine {
  readonly fullThreshold: number             // Infinity, and nothing sets it (FB4)
  define(path: string, chain: Chain, sink: Sink, context?: unknown, name?: string): Projection   // LC2, RP4
  load(path: string, wire: unknown): void    // SR3: the snapshot of a source
  feed(batch: FeedBatch): void               // section 9
  reset(): void                              // LC6
  flush(date?: unknown): FlushReport         // section 10; `date` is handed to every sink call, unread (DS3)
  recompute(projection: Projection, chain?: Chain): Content                       // section 14
  verify(projection: Projection, chain?: Chain): Divergence | null                // RC7: the development check
  sourceState(path: string): 'unloaded' | 'present' | 'absent' | undefined        // undefined: no projection reads it
  sourceWire(path: string): unknown          // the copy, as a wire form; for the tests (O(N))
}
interface Divergence { readonly expected: Content; readonly obtained: Content }   // RC7
interface Projection {
  readonly name: string                      // the name given to `define`, else `<path>#<rank among those of the path>` (RP4)
  readonly path: string                      // the path of its source
  readonly state: 'unbuilt' | 'live' | 'invalid' | 'lost' | 'disposed'            // LC1
  readonly held: number                      // number of members; 0 unless 'live'
  readonly chain: Chain                      // the chain in place (RM1)
  setContext(context: unknown): void         // LC5
  rechain(chain: Chain): void                // section 21: another chain, from the next flush
  readonly probation: number                 // RC10: the checked flushes still owed
  setCheck(rate: number): void               // RC8: 0 is off; hot, per projection
  setProbe(fn: ((entry: object, ms: number) => void) | null): void                // RC11
  content(): Content                         // what the sink holds if it applied everything; 'live' only
  dispose(): void                            // LC7
}
class ProjectionInternalError extends Error { readonly kind: string }             // section 13
function createEngine(options?: EngineOptions): Engine
function wireAt(wire: unknown, path: string): unknown        // SR9: the wire found down a path, or undefined
function stateOf(content: Content): State                    // OUT5
function sameContent(a: unknown, b: unknown): boolean        // EQ1: the core's own

// ---- adapters/container.ts: may import '@warfog/crafter' (AR5, section 15) -----------------------------------
interface ContainerFeed {
  readonly engine: Engine
  readonly fullThreshold: number
  define(collection: object, chain: Chain, sink: Sink, context?: unknown): Projection   // AD1
  feed(batch: Batch): void                   // AD2
  reset(): void                              // AD3
  flush(date?: unknown): FlushReport         // AD3, AD4
  recompute(projection: Projection, chain?: Chain): Content
  verify(projection: Projection, chain?: Chain): Divergence | null
}
function attachContainer(container: Container<any>, options?: EngineOptions): ContainerFeed
```

`trace` is for the tests of the invariants: it is called once per projection, per flush and per point (`cut`: the
deltas that leave the cut; `group`: those that leave the `group` operator), only when the array is not empty, before
the sink is called.

## 4. The delta, and the four invariants

- **DL1. Form.** A change travels as `{ key, old, cur }`. `old === null`: the key arrives. `cur === null`: the key
  leaves. Both set: the row of the key is replaced. It is a Z-set indexed by key with a weight of 0 or 1 per key:
  there are no duplicates.
- **DL2. `null`, never `undefined`.** `old` and `cur` are a row or `null`. They are never `undefined`, and never both
  `null`. The same holds in what the sink receives: the `after` of an `add` or of a `move` is a key or `null`, never
  absent. A test for "is there a row" is `!== null` everywhere, so a row that is `0`, `''` or `false` is a row.
- **DL3. Shape.** A delta is always created with its three properties, in the order `key`, `old`, `cur`.

The four invariants hold at every point of a chain where deltas travel (after the cut, after `group`), for every
flush, whatever the path that produced the deltas (delta path, fold, re-rank):

- **IN1. One delta per key.** A flush carries at most one delta per key at a given point.
- **IN2. `old` is what was last emitted.** `d.old` is the row this point emitted as `cur` for this key at the last
  flush that emitted one, or `null` if the key is not a member; it is that very object, not an equal one. `d.cur` is
  the row of this flush, or `null`.
- **IN3. A row is never modified once emitted.** A change makes a new object. When the new row equals the held one
  (`EQ1`), no delta leaves and the held object stays: the identity of a row changes only when its content does. The
  engine never writes into a row, and a sink must not either. The engine freezes what it builds itself (the item
  values, `FN2`; the context, `LC5`; the value arrays of `group`, `OP-G5`); a row that shares a part of its item
  value stays right for ever, since that part is frozen and never rewritten (`SR4`). Whether a row a developer
  builds is frozen or checked is the part "Safeguards".
- **IN4. No developer function ever runs on an old row or an old item.** Every developer function of a chain runs in
  the head, on the current side only, at most once per key, per projection and per flush (`OP-H4`, `OP-H6`). The
  copy of a source holds the current item only, never the one before (`SR2`); what a stateful operator needs of the
  old side is in `d.old` (the held object) and in its own state, found by the key. (The prototype called `f(old)`
  again at each delta; an impure or context-dependent function then made the two sides disagree.)

## 5. The source, what a function receives, the key (E2), the equality (E3)

### The source: a copy kept from patches (E1, revised)

- **SR1. A source is a path.** `define(path, ...)` reads the collection found at `path` in the document: a JSON
  Pointer as the patches write it (`''` is the root; segments are keys and ids, RFC 6901 escaped). **The core never
  computes a path**: whoever defines gives it (the container adapter reads `pathOf(collection)`, `AD1`; a client
  writes the path it knows). Two projections with the same path share one source. The identity of a source is its
  path: what sits at that path is the source, whatever node it is on the feeder's side (`FD5`).
- **SR2. What the engine holds.** Per source: its state (`unloaded`: it waits for a snapshot; `present`; `absent`:
  the document holds no collection at this path now); when present, its kind (list or map), **its slots in order
  and one item wire per slot, the current one**. That is one copy of the N elements, shared by every projection of
  the path. Per projection: the held rows of its members (`m` rows) and the state of its terminal; nothing for an
  element the head rejects. **No value of before is kept anywhere**: old rows are the engine's own output (`IN4`).
  *This replaces E1 of the plan (the engine reads the live items and keeps no copy), which D2 rules out: a leaf
  patch carries one leaf, and a function needs the whole item. It is the former `EN1-ALT`, made from patch values
  instead of reads of the nodes.*
- **SR3. The snapshot.** `load(path, wire)` gives a source its content: `wire` is the wire form of the collection,
  `{ $list: [{ $id, value }, ...] }` or `{ $map: [{ $key, value }, ...] }` (with `$keys` when it has one): the
  source is `present`; or `null`: it is `absent`. Anything else, and a path that no projection reads, throws a
  `ProjectionInternalError` (`bad-source`, `lifecycle`). A load replaces the whole copy, drops the dirty entries of
  the source, and makes its `live` projections `invalid`: the next flush builds them (`FB3`). A source is `unloaded`
  from its creation until its first load, after `reset()` (`LC6`), after an internal error (`IE3`) and after a hole
  that nobody resolved (`SR7`); while it is, **the patches at or under its path are ignored**, and its path is
  listed in `FlushReport.stale`.
- **SR4. Given values become the engine's, frozen, never copied and never rewritten.** A snapshot and the `value` of
  a patch belong to the engine once given: the feeder does not modify them afterwards (a feeder that must, gives a
  copy). The engine deep-freezes them in place and keeps them as they are. A patch under an item makes **a new item
  wire that shares every part the patch does not touch** (the objects from the item down to the place written are
  made anew and frozen; the others are the same objects as before); the wire of before is not modified. So an
  arriving item costs no copy, a leaf write costs the objects of one branch, and anything that still holds a part of
  an older wire (a row, `IN3`) holds a value that never changes.
- **SR5. The item value is derived from the item wire, lazily, and its identity is stable.** `FN2` gives the form.
  It is computed when a function first needs it, and kept. **While the item wire is the same object, the item value
  is the same object; a part of the value whose part of the wire did not change is the same object too.** So an
  item that no patch touched gives the very same value at every fold, and `EQ1` stops at the first reference.
  *(informative)* A model wire that holds only leaves is its own value: one object per element, no conversion.
- **SR6. The order is the source's, kept from the patches.** The copy keeps its slots in the order the snapshot gave,
  then as `after` (of an `add`, of a `move`) and `order` (of a `reorder`) say. It answers, for two slots it holds,
  which comes first; it is the only order the `list` terminal reads (`OP-L2`), read only at a flush. A full pass
  (`FB1`, `FB3`) walks the slots in order. *(informative)* An array of slots with a position table made again at the
  first comparison that follows a structural patch; whether an order-maintenance list is needed is a measure
  (`ME5`), not a choice of this contract.
- **SR7. A hole: a node that enters without its content.** The format moves a node without carrying it. When a
  `move` brings into a present source a node the engine does not hold (it comes from a place no source covers: an
  item moved in from another collection, a node moved in under an item), the engine asks its feeder:
  `options.resolve(P + '/' + slot)` must answer **the wire of that item as the batch being fed leaves it**. The item
  wire becomes that answer, and **the other patches of the same batch under that item are not applied** (the answer
  is final for the batch). The same holds one level up when a node from elsewhere lands at the path of a source or
  above it: `resolve(P)` answers the wire of the collection (a load), or `null` (absent). With no resolver, or the
  answer `undefined`, the source becomes `unloaded` and waits for a snapshot. A node that left a source in the same
  batch is held by the engine while it waits in the limbo, and is placed with its wire wherever it lands: a move
  between two sources, or inside one, needs no resolver.
- **SR8. Map sources (`OPEN(Q19)`).** The slot is the map key, as the path writes it (the text of the number in a
  number-key map); the key of the row stays the `$id` of the item wire that the slot holds (`KY1`). A dirty slot
  gives up to two keys, the one its wire had at the last flush (recorded with the dirty entry) and the one it has
  now; they are consolidated into one delta per key (`IN1`), so an item moved from one slot to another stays a
  member. A map element whose wire has no `$id` makes `load` throw `bad-source`, and is an internal error `route`
  when a patch brings it. **A map copy has an order** (the order of insertion, kept by `after`), **so the `list`
  terminal over a Map source is in L2**: the cut of the first version (a Crafter map has no rank read) is gone,
  since the order no longer comes from the container.
- **SR9. Reading a wire by a path.** `wireAt(wire, path)` walks a wire form: under a model, the member named by the
  segment (or the entry of `$added` with that `$key`); under `{ $list }`, the `value` of the entry whose `$id` is
  the segment; under `{ $map }`, the `value` of the entry whose `$key` is the segment. It answers `undefined` when
  the path leads nowhere. It is pure; the engine uses it for a value that arrives above a source (`FD5`), and a
  feeder uses it to cut a snapshot out of a hydration (`HY2`).

### What a developer function receives (D5; `OPEN(N4)`)

- **FN1. The rule (decided, D5).** A function of a chain receives its item value (or the row of the nearest `shape`
  before it, `OP-H1`) and the context, and nothing else; it writes nothing. The engine gives it nothing else, on
  either side. What the engine enforces: the item value and the context are deep-frozen, so a write throws (a
  `TypeError` in strict code) and is a fault of the projection (`AT2`, kind `threw`). What it cannot enforce (a
  function that reads a variable of an enclosing function, or a node it captured) is the oracle of L4 and the
  tracked runs of L5.
- **FN2. The item value** (`OPEN(N4)`; this settles question 14 of the plan: a plain value, since D2 leaves no
  other). It is **what `getSnapshot(item)` gives (`API.md`, "User snapshot"), plus the ids**, read from the item
  wire without a schema, deep-frozen:
  - a leaf (text, number, boolean, `null`): itself;
  - a model, or an object of `observable()`: an object with its fields in the order of the wire, **its `$id` kept**
    (`OPEN(N4)`: the alternative drops every `$id`, as the user snapshot does), then its added keys (`$added`) in
    order; `$nullable` and `$added` themselves are not in the value;
  - `{ $list }`: an array of the values of its entries, in order; `{ $set }`: an array of its values;
  - `{ $map }`: a record from the text of each key to its value, in the order of the entries;
  - a reference `{ $ref: id }`, an opaque `{ $opaque: name }`, a custom `{ $custom: name, state }` (a date is
    `{ $custom: 'Date', state: <milliseconds> }`): itself, as in the user snapshot.
- **FN3. Consequences a developer sees** (for the part "API", and question `N4` of section 20): a collection inside
  the item is an array or a record, with the methods of arrays and none of Crafter's (`toArray`, `getById`, `get`);
  `idOf(item)` does not apply to a plain value (the id is `item.$id`); a reference cannot be followed (this settles
  question 15 by construction: the function holds an id, not a node); what a batch does not carry is not in the
  value (a derived member of the model, the object behind an `opaque`).
- **FN4. The same value on both sides.** The model side and the client side run the same core on the same wire
  form: a function written for one receives the same form on the other.

### The key (E2)

- **KY1. One key, carried by the engine.** The key of an item's row is the id of the item: in a list source the
  slot (the `$id` of the entry); in a map source the `$id` of the item wire (`SR8`). It travels in the delta. **It
  is never read from a row**, never recomputed, and no stage or terminal declares one: a row need not hold any id
  field, and a `shape` that drops every field of the item changes nothing to the key, on any path.
- **KY2.** After `group` the key is the group key (`OP-G1`).
- **KY3.** Within a projection a key names at most one member. Whether a row may carry a `$id` of its own is
  `OPEN(Q17)` and belongs to the part "Output" (with `OPEN(N4)`: a row that spreads its item value carries the
  item's `$id`).

### The equality (E3)

- **EQ1. One rule, the core's own copy of it.** Two rows, two contexts, two group rows are equal when the core's
  `sameContent(a, b)` is `true`. **The rule is Crafter's, word for word** (`API.md`, choice 65): the same reference
  stops at once, arrays and plain objects are walked, any other value is a leaf compared by identity with `0` equal
  to `-0`, an accessor makes a leaf, a revisit of a cycle counts as different. The core does not import Crafter's
  function (`AR1`): it holds a copy (`core/same.ts`, about sixty lines), **pinned by a differential test against
  `sameContent` of `@warfog/crafter`** on the table of Crafter's own test and on random values (`same.test.ts`), so
  the two cannot drift unseen. There is no option, no `same` parameter, on any stage.
- **EQ2. Applied at the cut, on every path.** A held row and a new row are compared where the row leaves the head,
  and nowhere before: on the delta path, in a fold and in a re-rank alike. So a chain `shape` then `keep` re-emits
  nothing when nothing changed.
- **EQ3. Leaves by identity.** A value that is neither a plain object nor an array (a `Date`, a class instance, a
  function) inside a row is a leaf compared by identity: a new one at each run is a replacement at each run. A
  model node cannot come from the item any more (`FN2`); a node that a function captured and put in a row is such a
  leaf, and is a breach of `FN1` (`OPEN(Q15)` is settled for the item; the capture is the part "Safeguards").

## 6. The head: `keep`, `shape`, the cut

- **OP-H1. Inputs.** The first stage receives the item value (`FN2`); a stage that follows a `shape` receives the
  result of the nearest `shape` before it. Every stage function receives `(input, context)`; the context is the
  projection's (`LC5`), `undefined` when none was given. `keep` and `shape` may come in any number and any order.
- **OP-H2. `keep`.** The item passes when the function's result is truthy, as `Array.prototype.filter`
  (`OPEN(N1)`: the alternative is `true` only). When it does not pass, the later stages do not run and the head's
  result is "no row".
- **OP-H3. `shape`.** Its result is the input of what follows. A result that is `null` or `undefined` is a fault of
  kind `bad-row` (`OPEN(N2)`): `null` means "no row" in a delta (`DL2`), so it cannot be a row.
- **OP-H4. The terminal's functions run in the head.** After the last stage the engine computes, at once and on the
  same input, what the terminal will need, and that is the held row. `x` is the head's result: the result of the
  last `shape`, or the item value when the head has no `shape`. Terminal functions do not receive the context
  (`OPEN(Q13)`); as they run in the head, a context change folds them with the rest (`FB1`), whatever the answer.

| terminal | held row: `x`, and | checked by |
|---|---|---|
| `list`, no `sortKey` | nothing more: the row is `v = x` | `OP-H3` |
| `list` with `sortKey` | its sort key `k = sortKey(x)` | `OP-H3`, `OP-L3` |
| `count` | nothing more | |
| `sum` | the contribution `c = of(x)` | `OP-S2` |
| `group` | the group key `g = by(x)` and one contribution per aggregate (`1` for `count`, `of(x)` for `sum`) | `OP-G1`, `OP-S2` |

  **The cut holds `x` for every member, whatever the terminal** (the first version held `true` for a `count` and the
  contribution alone for a `sum`): it is what lets a terminal be changed without running the head again (`RM5`). It
  costs one reference per member when the head has no `shape` (`x` is the item value, which the source holds
  already), and one row per member otherwise. Two held rows are compared on `x` (`EQ1`); what the terminal derived
  from `x` follows from it. How the coder lays a held row out is free, as long as one projection always uses one
  shape.
- **OP-H5. The cut.** For a key, `cur` is the held row the head just made, or `null` ("no row", or the key is not
  in the source any more); `old` is the held row of the key, or `null`. Both `null`: nothing. Equal (`EQ1`):
  nothing, and the held object stays (`IN3`). Otherwise the delta `{ key, old, cur }` leaves, and the held row of
  the key becomes `cur` (the key stops being a member when `cur` is `null`).
- **OP-H6. Calls.** In one flush and for one projection, a developer function is called at most once per key. On
  the delta path the dirty keys are derived in the order the feed first recorded them; in a full pass, in source
  order. A key that is not dirty is not derived on the delta path.
- **OP-H7. A `list` may have no `shape`.** The row is then the item value itself, which is plain and frozen. (The
  first version refused it because a live node is never a row; that reason is gone. Whether the API still asks for
  a `shape` is `OPEN(Q18)`.) `define` refuses a malformed chain with a `ProjectionInternalError` of kind
  `bad-chain`.

## 7. The terminals

### `list`: the ordered projection

- **OP-L1. Content.** The members, each with its row `v`, in one total order.
- **OP-L2. Order** (`OPEN(Q4)`, `OPEN(Q5)`). Without `sortKey`: the order of the source (`SR6`). With `sortKey`: by
  sort key, ascending when `dir` is `1` or absent, descending when `-1`; **members with equal sort keys read in
  source order, whatever `dir`**. It is the order a stable sort of the source-ordered rows gives. The order is total
  by construction: a key, never a comparator.
- **OP-L3. Sort keys.** A sort key is a string or a number other than `NaN`. Order: a number before a string;
  numbers by value, `-0` equal to `0`; strings by code unit (the `<` of JavaScript, no locale). Any other value is a
  fault of kind `bad-sort-key`. (`OPEN(Q4)`: which values a developer may give, and whether a field name stands for
  the function, is the part "API"; the engine takes a function.)
- **OP-L4. Rule of a delta.** Arrival: the member takes its place. Leaver: it leaves. Replacement: the member keeps
  its place when its sort key is the same and it is not rank-dirty (`FD4`); otherwise it is **re-placed**: taken
  out and put where its sort key and its place in the source now say. A member that is rank-dirty and whose row did
  not change is re-placed too.
- **OP-L5. Cost on the delta path.** With `a` arrivals and `r` re-placed members: O((a + r) log m) comparisons of
  source order (`SR6`), plus the shifts in the order; no pass over the members unless `r > 0` (then one at most),
  **and never a sort of the whole projection** (`OUT3`). *(informative)* Take the re-placed members out first; those
  that stay are still in source order within equal sort keys, so each arrival and each re-placed member is placed
  by a binary search that compares sort keys, then source order.
- **OP-L6. After a full pass or a re-rank** (`FB1`, `FB2`, `FB3`) the order is made by one sort of the members; in a
  full pass the source order is the order in which the pass met them, so none is asked.

### `count`

- **OP-C1.** State: one integer, `0` for no member. A delta adds `(cur !== null ? 1 : 0) - (old !== null ? 1 : 0)`.
  One patch leaves if the number at the end of the flush differs from the one at its start (`OUT2`).

### `sum`, on safe integers

- **OP-S1.** State: one number, `0` for no member. A delta subtracts `old` (when not `null`) then adds `cur` (when
  not `null`); the old side first. One patch leaves if the number changed over the flush. The value is never `-0`.
- **OP-S2. Guard** (`OPEN(Q7)`). A contribution that is not a safe integer (`Number.isSafeInteger`) is a fault of
  kind `not-safe-integer`, raised in the head, with the key. The running total is checked after **each** addition
  and each subtraction; a total that is not a safe integer is the same fault. So a sum that did not fault is exact,
  and equal to a fresh sum. Near the bound, a held sum and a fresh one may differ on whether they fault (the order
  of the additions differs), never on a value. The guard is on in every mode.

### `group`, with `count` and `sum`

- **OP-G1. Group key** (`OPEN(Q9)`). `by(x)` is a string or a number other than `NaN` (`-0` is `0`). Any other value
  is a fault of kind `bad-group-key`. **The groups of one projection have keys of one kind**: when all the deltas
  of a flush are in, the groups that have members are all numbers or all strings; a flush that would leave both
  kinds is a fault of kind `bad-group-key`. (The first version made `1` and `'1'` two groups. A patch names a row
  by the text of its key, `OUT2`, as a Crafter map does, so the two would be one name. The check reads the present
  groups only, so a held projection and a fresh recomputation fault on the same states.)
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
  group key ascending. No source order is read.

## 8. What a projection hands out

- **OUT1. One call per projection and per flush, at most.** `sink.assign(state)` after a build (`FB3`): the whole
  content, in order, as a wire form (`OUT5`); the engine compares it with nothing. Or `sink.patch(patches)` after a
  delta path, a fold or a re-rank: all the patches of the flush for this projection, in one array, never empty. Or
  no call: nothing changed, or the projection faulted (`AT1`). Never both calls. The rows handed out are the held
  rows `v` themselves (`IN3`).
- **OUT2. The patches are Crafter's, in a profile of four forms.** The type is `Patch` (section 3). **Paths are
  relative to the place of the projection**: `''` is the projection, `/<seg>` is the row of a key, `<seg>` being
  `String(key)` with the RFC 6901 escaping; `after` and `order` carry `String(key)` unescaped, as in Crafter. Applied
  in order on what the sink holds (the tests' mirror: an array of `{ key, row }`):
  - `add { path: '/<seg>', value: row, after }`: the key is not there; the entry is inserted at the head when
    `after` is `null`, else right after the entry `after`, which is there at that point.
  - `remove { path: '/<seg>' }`: the key is there; its entry leaves.
  - `replace { path: '/<seg>', value: row }`: the key is there; **its whole row becomes `row`**; its place does not
    change. (A Crafter container writes a `replace` on an element only for a primitive cell, since its other
    elements are nodes; the rows of a projection are values. A sink that writes into a container assigns the row
    to the node in place, part "Output".)
  - `move { from: '/<seg>', path: '/<seg>', after }`, **the same path twice, no limbo**: the key is there; its entry
    is taken out and put back at the head (`null`) or right after `after`, which is there and is not the key.
  - `reorder { path: '', order }`: `order` holds exactly the keys that are there at that point, each once; the
    entries are rearranged in that order; no row changes.
  - `replace { path: '', value: number }`: the number of a `count` or `sum` projection becomes `value`. A scalar
    projection emits nothing else, and a list projection never emits it.
  Applied in order on the content before the flush, the patches give exactly the content after it
  (`Projection.content()`), rows by identity.
- **OUT3. Economy** (a reader of the order must not wake for a change of rows; a reader of one row must not wake
  for another):
  1. per key and per flush: one `add`, or one `remove`, or (for a member that stays) at most one `move` and at most
     one `replace`. A key that leaves and comes back within one flush is a member that stays;
  2. a `replace` leaves only when the row `v` differs by content (`EQ1`);
  3. **a flush in which no staying member is re-placed emits no `move` and no `reorder`**;
  4. on the delta path: no `reorder`; a `move` only for a re-placed member, one each at most; and when exactly one
     member is re-placed and its left neighbour is the same as before, no `move`;
  5. after a fold or a re-rank: no `move`; **one `reorder` at most, and only when the staying members do not read in
     the same relative order as before the flush**; it carries the keys of the whole projection in the new order;
  6. every `add` and every `move` carries `after` (a key or `null`);
  7. **there is no whole re-sort on the delta path in L2.** The prototype re-sorted above a share of changed keys
     (25 %); such a path needs a floor and a share, and neither enters the code before a cost comparison at three
     points at least (`FB4`). Until then a large delta batch on a sorted projection pays its `r` re-placements.
- **OUT4.** A `count` or `sum` projection hands out a number at the build, never `-0`.
- **OUT5. The output is a legal input.** `stateOf(content)` is the wire form of a content: for a list,
  `{ $list: [{ $id: String(key), value: row }, ...] }` in order; for a scalar, the number. It is what `assign`
  receives, and what `load` accepts. The patches of `OUT2` are patches the feed accepts for a source at the path
  `''` (`FD3`: the `replace` of an element and the `move` on one path are rows of its table). So **a sink may be a
  feeder**: a second engine loaded by `assign` and fed by `patch` holds the first projection as its source; one test
  pins it (`closure.test.ts`). **A projection on a projection stays out of 2.0 all the same (E8)**: the format no
  longer stands in the way, but the feature needs what L2 does not have: an order of the projections inside one
  flush, a rule for a fault that runs down a chain of projections, a source for a number, and an API with its
  types.

## 9. The feed

**FD0. What the feeder owes.** For each source: a snapshot (`load`) that is the collection as some batch left it,
then **every later batch of the document, in the order they were sealed**, given to `feed`; or, when a state is
replaced without a batch (a hydration, a `restore`), `reset()` and new snapshots (`LC6`). The core reads
`batch.patches` only (never `inverse`) and checks no batch number: a gap is the feeder's to see (`applyBatch` has
`BATCH_GAP`; `AD2`). A batch received by a replica is fed as it is. A refused step and an abandoned nested
transaction produce no batch: nothing is fed. A feeder that gives `resolve` answers for the batch being fed (`SR7`).

- **FD1. Feeding applies and records, and computes nothing (E5).** `feed` applies the patches to the copies of the
  sources they concern, in order, and records the dirty slots. It calls no developer function and no sink, derives
  no item value and no row, and returns. Its cost is that of the patches: the objects of one branch per patch under
  an item (`SR4`), a change of order per structural patch (`SR6`).
- **FD2. The route.** The route `P` of a source is its path (`SR1`). A path concerns a source when it is `P`, starts
  with `P + '/'`, or is a strict prefix of `P` (`P` starts with it followed by `/`; the root `''` is a strict prefix
  of every other route).
- **FD3. The table**, for a `present` source. Each path a patch names is routed: `path`, and `from` for a `move`.
  `<slot>` is the segment after `P`, read back from its RFC 6901 form (`~1` is `/`, `~0` is `~`).

| the path is | operation | effect on the source |
|---|---|---|
| `P/<slot>/...` (deeper than the element) | `replace`, `add`, `remove`, `reorder` | applied to the item wire (`SR4`): a leaf, the node `replace` of choice 62, an element of a collection under the item, its order; the slot is dirty |
| `P/<slot>/...` | `move`, as `from` | the node leaves the item wire and waits in the limbo, held by the engine; the slot is dirty |
| `P/<slot>/...` | `move`, as `path` | the waiting node is placed in the item wire; if the engine does not hold it, a hole (`SR7`); the slot is dirty |
| `P/<slot>` | `add` | the slot is placed after `after` with `value` as its item wire; dirty, rank-dirty |
| `P/<slot>` | `remove` | the slot leaves; dirty |
| `P/<slot>` | `move`, as `from` | the slot leaves, its item wire waits in the limbo; dirty |
| `P/<slot>` | `move`, as `path` | the slot is placed after `after` with the waiting wire; if the engine does not hold it, a hole (`SR7`); dirty, rank-dirty |
| `P/<slot>` | `move` with `from` equal to `path` (`OUT2`) | the slot is put after `after`; rank-dirty |
| `P/<slot>` | `replace` | the item wire becomes `value` (a primitive cell of Crafter; a row of a projection, `OUT2`); dirty |
| `P` | `reorder` | the order of the slots becomes `order`; the source is *reordered* |
| `P`, or a strict prefix of `P` | any | `FD5` |
| anything else | any | nothing |

  A path under `/$limbo/` is the other end of a `move`; a `move` whose two ends concern no source does nothing.
  When the batch ends, what still waits in the limbo is dropped. `keys: 'number'` is recorded on the map wire it
  concerns, as Crafter's applier does.
- **FD4. What the dirty set holds.** Per source, per slot: dirty; rank-dirty or not; for a map source, the key the
  slot held at the last flush (`SR8`). Per source: reordered. A slot recorded several times between two flushes is
  one entry; the order of the first recordings is kept (`OP-H6`). At the flush a dirty slot that the copy holds is
  derived from its current item wire; one that it does not hold any more gives `cur: null` for its key.
- **FD5. At the path of the source, and above it.** The source is its path (`SR1`), so the question is always what
  sits at `P` once the patch is applied:

| the path is | operation | effect |
|---|---|---|
| `P` | `add` | the source is loaded from `value` (as `SR3`): its projections are built at the flush |
| `P`, or a strict prefix | `remove` | the source is `absent`: its projections become `lost` at the flush (`LC1`) |
| a strict prefix | `add`, `replace` (choice 62) | `wireAt(value, the rest of P)`: a collection loads the source; `undefined` or `null` makes it `absent` |
| a strict prefix | `reorder` | nothing: a path does not hold a position |
| `P`, or a strict prefix | `move`, as `from` | the source is set aside with the node that leaves, its copy kept, while that node waits in the limbo |
| `P`, or a strict prefix | `move`, as `path` | if the node that lands is the one the source was set aside with, and it lands where it left: **nothing happened** for the source (an ancestor that only changed place in its list keeps its path: no dirty slot, no build). Otherwise a hole at `P` (`SR7`): `resolve(P)`, or `unloaded` |
| `P` | `replace` | internal error `route` (`IE2`) |

  A source set aside that is not put back when the batch ends is `absent`. (The first version rebuilt a projection
  whenever an ancestor of its source moved, and followed the node to its new path. The core cannot follow a node: it
  has paths only. An ancestor that moves to another path leaves the old path empty: the projection is `lost`, and
  whoever defined it defines another at the new path; `AD1`.)
- **FD6. What Crafter's writes give** *(informative; the tables of `FD3` and `FD5` are the rule)*:

| write on the model | patches seen | effect |
|---|---|---|
| a leaf of an item, or deeper under it | `replace P/<id>/...` | the branch of the item wire is made anew; item dirty |
| an instance assigned to a model field of an item (choice 62) | one `replace P/<id>/<field>` with the node's wire | that member of the item wire becomes the wire; item dirty |
| an entry assigned to a field of an item (D7) | `replace`, `add`, `remove`, `move` under `P/<id>/` | applied one by one; item dirty |
| `push`, `insert`, `unshift`, an entry that brings an item | `add P/<id>` with the item's wire | arrival, no copy |
| `pop`, `shift`, `splice` out | `remove P/<id>` | leaver |
| an item moved to a collection that no projection reads | `move P/<id>` to the limbo, then out | leaver |
| an item moved in from a collection that no projection reads | `move` from the limbo to `P/<id>` | arrival through a hole: `resolve` (`SR7`) |
| an item moved between two sources | `move` out, `move` in | leaver of one, arrival of the other, the wire carried by the engine |
| `replaceAt(i, x)` (choice 64), `set(i, instance)` | `remove P/<old id>` then `add P/<new id>` | a leaver and an arrival |
| an array assigned to the collection (D7) | `add`, `remove`, `move`, `reorder`, and `replace` under kept items | per patch |
| `move`, `swap`, a `reverse` or `sort` of few elements | `move` out to the limbo and back | the moved slots are rank-dirty |
| `reverse`, `sort` of many elements | one `reorder P` | reordered |
| the parent of the collection moved inside its own list | `move` out to the limbo and back to the same path | nothing |
| the parent of the collection removed, replaced, or moved to another path | a patch at a strict prefix of `P` | absent, or loaded from the value that arrives |

## 10. The flush (E5)

- **FL1. When.** The owner calls `flush()` once, when the step is over (a chain of steps counts as one: decision
  "When" of `RAVIOLI-NEXT.md`); the engine never flushes by itself, and nothing is computed before. `flush()` is
  synchronous and returns the report. On a client the owner flushes when it has applied what it received.
- **FL2. Order.** Sources in the order they were first read; within a source, projections in the order they were
  defined.
- **FL3. What a projection does**, first case that applies:

| the projection is | it does | `path` |
|---|---|---|
| `disposed` | nothing; it is not in the report | |
| in any other state, and its source is `unloaded` | nothing; a `live` one was made `invalid` when the source lost its copy; the sink is not called | `wait` |
| `lost`, and its source is still `absent` | nothing; it is not in the report | |
| in any other state, and its source is `absent` | it becomes `lost`; the sink is not called | `lost` |
| `unbuilt`, `invalid` or `lost`, and its source is `present` | the build (`FB3`) | `build` |
| `live`, another chain waits (`rechain`) | the swap (section 21); if it is refused, the cases below, with the chain in place | `swap` |
| `live`, its context flag is up | the fold (`FB1`); the dirty keys are covered by the pass | `fold` |
| `live`, its source has dirty slots or is reordered | the delta path on the dirty keys; the re-rank too when the source is reordered (`FB2`) | `delta` |
| `live`, none of the above | nothing: no function runs, the sink is not called | `idle` |

  A projection that faults reports `fault` (section 12).
- **FL4. The dirty set is the source's, not a projection's.** Each projection of a source derives the dirty keys for
  itself, from the copy and its own held rows. When every projection of the source has run, faulted or not, the
  dirty set and the flag reordered are emptied.
- **FL5. Once per chain of steps.** A key recorded by three batches is derived once per projection. A step that was
  undone by a later batch leaves dirty keys whose rows come out equal: no delta, the sink is not called.
- **FL6. No reentrancy.** `feed`, `load`, `define`, `reset`, `flush`, `setContext`, `rechain` and `dispose` called
  while a flush runs (from a developer function or a sink) throw a `ProjectionInternalError` of kind `reentrant` to their caller,
  and change nothing.

## 11. The fallbacks (E7)

- **FB1. The context changed: the fold.** One pass over the copy of the source, in source order. For each element:
  its key, its item value (the same object as before when no patch touched it, `SR5`), the head once (`OP-H6`), the
  cut (`OP-H5`). A member that the pass did not meet leaves. The deltas go on to the terminal as any others; the
  next flush is an ordinary one. **No row is allocated for an element the head rejects, no intermediate array of
  rows is built, no map is copied into an array.** A fold with no real change emits no delta and does not call the
  sink.
- **FB2. The source was reordered: the re-rank.** For `list` projections only (`count`, `sum` and `group` ignore
  it). The dirty keys are derived as on the delta path, then the order of the whole projection is made again by one
  sort (sort key, then source order). **No developer function runs for a key that is not dirty.** What leaves
  follows `OUT3`, 5: one `reorder` if the staying members changed relative order, otherwise none.
- **FB3. The build.** For a projection that is `unbuilt`, `invalid` or `lost` on a present source (after a load,
  `reset()`, a fault): one pass over the copy in source order, the head once per element, the state made anew (held
  rows, order, accumulators), then `sink.assign(state)`. Nothing is compared with a previous state. The context used
  is the projection's current one, and its flag is lowered (`LC5`). In L3 the content is assigned to the
  projection's place and Crafter reconciles it by `$id`.
- **FB4. A large batch: there is no threshold.** `engine.fullThreshold` is `Infinity` and no option sets it. A batch
  that touches every item of the source stays on the delta path (`path` is `delta`, `derived` is N). **No threshold
  constant enters the code without a cost comparison measured at three points at least** (`ME4`); this covers the
  share of N of the prototype, and any floor or share of `OUT3`, 7.

## 12. The lifecycle of a projection, hydration, and atomicity (E4, E6)

- **LC1. States.**

| state | means | leaves it by |
|---|---|---|
| `unbuilt` | defined, never computed | a flush with its source present: `live`, or `invalid` on a fault; with its source absent: `lost`; with its source unloaded it stays |
| `live` | its state and what the sink holds agree with the copy of its source as of the last flush | a fault, `reset()`, a load of its source, an internal error, a hole nobody resolved: `invalid`; a source that becomes absent: `lost`; `dispose()` |
| `invalid` | its state is not to be trusted; the sink holds what it held | a flush with its source present builds it: `live`, or `invalid` again on a fault; absent: `lost`; unloaded: it stays |
| `lost` | the document holds no collection at its path now; the sink holds what it held | a flush that finds its source present builds it; `reset()`: `invalid`; `dispose()` |
| `disposed` | final | |

  `lost` is not final any more: a path may hold a collection again (a parent removed then added, a nullable object
  that comes back), and the projection is then built again, by `assign`. **There is no "checking" state**: a
  projection that was just built is `live` and on probation (`RC10`), an attribute beside the state, so that no
  reader waits for a check.
- **LC2. Defined.** `define(path, chain, sink, context?)` returns an `unbuilt` projection and computes nothing. It
  throws a `ProjectionInternalError`: kind `bad-source` when `path` is not a JSON Pointer (a string that is empty or
  starts with `/`); kind `bad-chain` for a malformed chain (`OP-H7`). **The functions kept are those given to
  `define`** (E4), until `rechain` gives others (section 21): the engine never takes a function by itself. (What
  makes a bad source for a developer is `OPEN(Q19)` and the adapter's to say, `AD1`.)
- **LC3. Built once.** A projection is built by the first flush that finds its source present, and by nothing else
  while it is `live`. Defining another projection on the same path, building another projection, or a flush with
  nothing dirty never makes a `live` projection push its rows again. A projection defined on a source that is
  already present is built in full, from the copy, at its first flush, with no new snapshot; the others receive
  nothing because of it.
- **LC4. Kept.** Between two flushes a `live` projection keeps its held rows, its order or accumulators, and its
  context.
- **LC5. The context, and its flag, are the projection's own.** `setContext(c)` compares `c` with the projection's
  context by content (`EQ1`). Equal: nothing happens, the object held stays. Different: the engine keeps **a deep
  copy, frozen** (plain objects and arrays are copied; a later change of the caller's object is not seen), and
  raises the flag of this projection. The flag is lowered by this projection's own fold or build, when it succeeds,
  and by nothing else: another projection, on the same source or not, never lowers or raises it. **The context is
  where a classic computed meets a projection (D4)**: the owner gives the computed's value, a plain one, and a
  change of that value folds the projection. What a context may hold is `OPEN(Q12)`; in L2 a value that is not
  plain data is kept by reference.
- **LC6. Rebuilt.** `reset()` drops every copy: every source is `unloaded`, every dirty set is emptied, every `live`
  or `lost` projection is `invalid` (an `unbuilt` one stays `unbuilt`). The feeder then loads each source again
  (`SR3`), and the next flush builds: `assign`, never patches. A path that holds no collection after the reset is
  loaded with `null`: its projections become `lost`.
- **LC7. Disposed.** `dispose()`: the sink is never called again, the projection's state is dropped, and the
  projection leaves its source; a source with no projection left is dropped with its copy (`feed` ignores its
  route; a projection defined later on that path needs a snapshot). `dispose()` on a disposed projection does
  nothing. `setContext` on a disposed projection, and `content` on a projection that is not `live`, throw a
  `ProjectionInternalError` of kind `lifecycle`. (`setContext` on a `lost` projection is kept for its next build.)
- **LC8. What the engine does not decide (E4).** Whether the transformation function runs, whether a projection "at
  the same place" is the same projection, when a projection is defined or disposed: these are its owner's (part
  "API"). The engine keeps the state of a projection between two flushes for as long as its handle lives, and
  nothing more.

**Hydration, restore, a client that joins late.**

- **HY1. A source is always built from a snapshot, then patches** (`SR3`, `FD0`). There is no other way in: on the
  model side at the first definition, on a client at its arrival, on both after a `restore`.
- **HY2. From a hydration.** A feeder that holds a hydration `{ batch, state }` (the model container's
  `getHydration()`, or what a client received when it joined) loads each path with `wireAt(state, path)`
  (`undefined` is given as `null`), then feeds the batches numbered after `batch`. The core checks no number.
- **HY3. A client that joins late** does exactly `HY2`: it never needs the batches of before its hydration.
- **HY4. A path defined after batches were consumed** needs the collection as it is now. The container adapter reads
  it from the container (`AD3`). A client reads it from its own copy of the document if it keeps one, or asks for a
  hydration; the core keeps no copy of what no projection reads.

**Atomicity by invalidation (E6).**

- **AT1. All or nothing, per projection and per flush.** The sink of a projection receives the whole result of the
  flush in one call, or it is not called. The engine computes every patch of the projection before it calls the
  sink.
- **AT2. A fault** is any of: an exception thrown by a developer function (kind `threw`), whatever it is (the
  `TypeError` of a write into a frozen value included, `FN1`); `bad-row` (`OP-H3`); `bad-sort-key` (`OP-L3`);
  `bad-group-key` (`OP-G1`); `not-safe-integer` (`OP-S2`); an exception thrown by the sink (kind `sink`). It may
  come on the delta path, in a fold, in a re-rank or in a build, on the first, a middle or the last item derived.
- **AT3. Effect.** For that projection and that flush: the sink is not called (when the sink threw: L3 rolls its
  nested transaction back; in L2 the sink of the tests is responsible for its own half-written state), the state of
  the projection is dropped and the projection is `invalid`, and the fault is reported: once to `options.onFault`,
  and in the report, with the stage, the key of the item being derived and the error. `flush()` does not throw for
  a fault and goes on with the other projections. **There is no undo log in the operators.** The copy of the source
  is not touched by a fault: it is the feed's, not the projection's.
- **AT4. The other projections are untouched.** The other projections of the same source receive, in the same
  flush, exactly what they would have received without the fault (`FL4`).
- **AT5. The next flush rebuilds.** An `invalid` projection whose source is present is built by the next flush,
  whatever was fed in between: its content then equals its stateless recomputation. If the build faults again, the
  projection stays `invalid`, the fault is reported again, the sink is not called. (A function that always throws
  costs one full pass per flush; whether the owner spaces the retries is the part "API".)
- **AT6. Open.** What the representation shows while a projection is `invalid`, and how the error is published to
  the developer, is `OPEN(Q22)`; the codes and the messages are `OPEN(Q23)`. The engine gives the facts of `Fault`.

## 13. Internal errors

An internal error says that the feeder and the copy disagree, or that the engine is misused. It is never the
developer's fault and is never shown as one. `ProjectionInternalError` carries a neutral `kind`; its public form, if
it has one, is `OPEN(Q23)`.

- **IE1. A patch that names what the copy does not hold** (kind `unknown-key`). **The copy is the judge**, as the
  state of a replica is for `applyBatch`; the engine has no live item to look at. For a `present` source: a patch
  at or under `P/<slot>`, other than an `add` or the arriving end of a `move`, when the copy does not hold `<slot>`;
  a path under an item that leads nowhere in its item wire; an `after` that names a slot the copy does not hold; a
  `move` from a place under an item that holds nothing. For an `absent` source: any patch under `P/`. A chain of
  steps is no difficulty any more: the patches are applied in order, so a key written then removed by a later batch
  is a plain leaver, and one removed then added back is an arrival.
- **IE2. A patch the copy cannot take** (kind `route`): an `add`, or the arriving end of a `move`, at a slot the copy
  already holds; a `reorder` whose `order` is not exactly the slots of the copy, each once; a `replace` at `P`; a map
  element without `$id`, or two slots of a map with the same `$id` (`SR8`); a patch that is not of the type of
  section 3.
- **IE3. Effect of IE1 and IE2.** They concern one source: it becomes `unloaded` and its copy is dropped (the rest of
  the batch is ignored for it, `SR3`), every `live` projection on it becomes `invalid` without its sink being
  called, and one `Fault` with `internal: true` is reported per projection, by the next flush (to `onFault` and in
  the report; `feed` itself returns nothing). The source heals by a snapshot: the feeder loads it (`SR3`; the
  container adapter does at once, `AD3`), and the flush that follows builds. No delta is ever made from a patch
  the copy could not take: no `old: undefined`, no phantom row. The other sources are not concerned.
- **IE4. Misuse**, thrown at once to the caller: `reentrant` (`FL6`), `lifecycle` (`LC7`, `SR3`), `bad-source`
  (`LC2`, `SR3`, `SR8`, `AD1`) and `bad-chain` (`LC2`).

## 14. The stateless recomputation

- **RC1.** `recompute(projection, chain?)` computes the content of the projection **from the copy of its source**,
  with no state of the projection: it reads no held row, no order of the projection, no accumulator, no dirty set;
  it changes none; it calls no sink and makes no trace. It is the oracle's engine (L4) and the reference of the
  differential tests.
- **RC2.** It uses the projection's source and current context, and the functions of `chain` when given (the oracle
  of L4 passes the functions of the current run), else the projection's own.
- **RC3.** It is written as the plain function a developer would write, apart from the engine's operators: the item
  values of the source in order, the head stage by stage, then for a `list` a stable sort by sort key (`OP-L3`),
  for `count` the length, for `sum` and `group` a fresh accumulation in source order with the guards of `OP-S2` and
  `OP-G1`. It shares with the engine the copy of the source, `sameContent`, the comparison of sort keys, and nothing
  else. **It is not a classic computed (D3, D4)**: it is a check and a rebuild of a projection, never offered to a
  developer as a way to derive a value.
- **RC4.** A fault is thrown to the caller, as it comes. It may be called on a projection in any state but
  `disposed`, provided its source is present; otherwise it throws `lifecycle`.
- **RC5. Equality with the held projection.** After any flush that left a projection `live`: `projection.content()`
  and `recompute(projection)` have the same keys in the same order, and rows equal by content (`EQ1`); for a scalar,
  the same number.
- **RC6. What it does not check.** It reads the same copy as the projection, so it cannot see a copy that drifted
  from the document. That is checked apart: in the tests the copy is compared with the document after each batch
  (`sourceWire(path)` against `wireAt` of a document kept by Crafter's reference applier, section 19), and the hand
  oracle of the rig runs on the snapshots of the live items.
- **RC7. The development check (D9) is `recompute`, a comparison, and the build: nothing more.**
  `verify(projection, chain?)` computes `recompute(projection, chain)` and compares it with `projection.content()`
  as `RC5` says (the same keys in the same order, rows equal by `EQ1`; the same number). Equal: it answers `null`
  and nothing changed. Different: it answers both contents, the one recomputed (`expected`) and the one held
  (`obtained`), from which the report of `RP2` is made, and makes the projection `invalid`, **so the
  next flush builds it (`FB3`) and the sink receives one `assign`**: on the model side that `assign` is reconciled
  by `$id` into the representation (part "Output"), which is the recompute-and-reconcile path of 2.0, and the
  readers wake for what really differed. Called by hand it runs between two flushes (`reentrant` inside one) on a
  `live` projection (`lifecycle` otherwise); a fault of a function is thrown to the caller, as `RC4`. It works the
  same on a client, where there is no container: the comparison is in the core. Its cost is one full recomputation
  per call. Its limit is `RC6`: it finds a function that broke `FN1` (a variable captured, a context not declared,
  an impure function) and a fault of the operators; it does not find a copy that drifted from the document.
- **RC8. The check is a thing of the running system, per projection, switched hot** (Daniel's precision on D9:
  projections are created at runtime, on running servers, as models and objects are).
  `projection.setCheck(rate)`, at any time outside a flush: `0` is off; `n >= 1` means that one in `n` of the
  flushes that changed this projection (delta path, fold, swap) ends, for this projection and after its sink was
  called, with the comparison of `RC7`, made by the engine itself. A difference is reported to
  `options.onDivergence(projection, divergence)` and makes the projection `invalid`; a fault of a function during
  the comparison is an ordinary fault (`AT3`). The count is the projection's own. A new projection takes
  `options.check` (the core's default is `0`; the part "API" sets it: **on by default while code is written, in
  development mode and in tests**, where the rate is 1; the rate of production is chosen by whoever runs the
  system, per projection).
- **RC9. Nothing when it is off.** With the rate at `0` and no probation left, a flush does for the check one test
  of a number per projection it changed: no recomputation, no allocation, no function called. A test pins it by
  counting the runs of the functions.
- **RC10. A new projection is checked before it is trusted: the probation.** Whatever its rate, a projection that
  was just built (its first build, a build after a fault or a load, a swap by `rechain`) is on probation:
  (1) **at the build, the content is computed twice** (the build, then `recompute`) and the two are compared: a
  function that does not give the same answer twice (a clock, a random draw, a counter) is caught at once, before
  any reader was served a patch; (2) **each of the next `options.probation` flushes that change it** (default 3;
  `0` turns the probation off) ends with the comparison of `RC7`: it is there, on the first changes, that the
  incremental path is first set against the recomputation. Then the projection goes to its rate, pure incremental
  when the rate is `0`. A difference during probation is reported as any other, the projection is rebuilt, and its
  probation starts again. **The probation is not a state of `LC1`**: the projection is `live` and serves its sink
  all along; `projection.probation` gives what is left of it. The default of 3 is a guard's default, adjustable,
  to confirm with the cost measured in L2 (`ME5`).
- **RC11. The profiler: a hook, no design here.** The profiler is designed by another arbiter
  (`PROFILER-DESIGN.md`, not written when this clause was). The engine owes it the same three properties as the
  check and nothing else yet: per projection, switched hot, nothing when off. `projection.setProbe(fn | null)`:
  when set, `fn` receives after each flush the entry of this projection in the report (`path`, `derived`,
  `patches`, `reranked`) and the time the flush spent on it; the engine reads a clock only for a projection that
  has a probe. To align with the profiler's design when it exists.

## 15. Adapters (outside the core)

- **AD1. The container adapter** (`adapters/container.ts`, in L2 because the tests run on real batches).
  `attachContainer(container, options?)` creates an engine with a `resolve` of its own and answers a `ContainerFeed`.
  `define(collection, chain, sink, context?)` reads `pathOf(collection)` (`API.md`, choice 65) and defines at that
  path; it throws `bad-source` when `pathOf` throws or answers `undefined` (what else is a bad source is
  `OPEN(Q19)`). It keeps no node: a collection that moves to another path leaves the projection `lost`, and the
  owner defines another at the new place (part "API": recognition by the place in the result and by the path).
- **AD2. Feeding.** The adapter does not subscribe by itself: its owner calls `feed(batch)` for every batch of the
  container, in order. Its `resolve(path)` answers `wireAt(container.getHydration().state, path)` when the container
  is at the batch being fed (`container.batchId === batch.id`), and `undefined` otherwise (the source then waits
  for the snapshot of `AD3`).
- **AD3. Snapshots.** Right before each flush the adapter loads every source that is `unloaded`, from
  `wireAt(container.getHydration().state, path)`. So a new path, an internal error and a hole are healed inside the
  flush that follows them, and `reset()` (the engine's `reset()`, for a `restore` or a hydration) is followed by a
  reload by path: a collection that sits at the same path after a `restore` is the same source, whatever nodes hold
  it. **Cost: `getHydration()` builds the wire of the whole document** for one collection; a read of the wire of
  one node is a third small public addition to ask of Crafter (`OPEN(N5)`), needed before the measure of L3, not
  before the tests of L2.
- **AD4. Nothing is tracked.** The adapter's `flush()` runs inside `container.untracked`. The core reads no node, so
  it subscribes to nothing by itself; this covers a developer function that reads a node it captured.
- **AD5. The other feeders.** A network receiver (client side) is `HY2` and `FD0` and nothing else: in L2 the tests
  play it by hand on a bare core, with no container (`source.test.ts`); its public form is the part "API". The feed
  by `onCommitTouched` (L1), if that lot is kept, is an adapter that makes batches of this format from the touched
  nodes; how it writes a touched item (it has no patch to copy) is the contract of L1.

## 16. E1 to E8: where each stands in this contract

| | choice of the plan | clauses | status |
|---|---|---|---|
| E1 | ~~live items, no copy of the source~~ **a copy of the source kept from patches**; old rows are the engine's output | `AR1` to `AR5`, `SR1` to `SR9`, `FN1` to `FN4`, `IN4`, `OP-H5` | **revised by D2**; step 0 is dropped (`ME5`) |
| E2 | one key, carried by the engine | `KY1` to `KY3` | settled |
| E3 | one equality, at the cut, on every path | `EQ1` to `EQ3`, `LC5` | settled; the core holds its own copy of the rule |
| E4 | the transformation function runs at every step; the projection and its functions are kept | `LC2`, `LC4`, `LC5`, `LC8`, `RC2`, section 21 | engine side settled; **the plan's choice itself is in question** (`N6`): D6 and D7 both want a projection that outlives a run |
| E5 | feeding only records; one computation when the step is over | `FD1`, `FL1`, `FL5`, `FL6` | revised: feeding applies to the copy and records; it still computes nothing |
| E6 | atomicity by invalidation | `AT1` to `AT6`, `OUT1` | settled; the nested transaction is L3 |
| E7 | the fallbacks; no threshold | `FB1` to `FB4` | settled |
| E8 | scope | section 0, `OUT5` | settled, with one cut of this contract (`OUT3`, 7); the cut on Map sources is lifted (`SR8`) |

## 17. The nine corrections of the review, each closed by a clause

| # | defect of the prototype | clause | pinned by |
|---|---|---|---|
| 1 | fallback threshold at 5 % of N, no cost model | `FB4`, `OUT3`, 7, `ME4` | `fallbacks.test.ts`, `corrections.test.ts` 1 |
| 2 | in fallback the key is recomputed on the output row | `KY1` | `corrections.test.ts` 2: a `shape` that keeps no field of the item, a fold then a delta flush |
| 3 | the fallback compares with the last operator's `same` | `EQ1`, `EQ2`, `FB1` | `corrections.test.ts` 3: `shape` then `keep`, a fold with no real change: no delta, no sink call |
| 4 | a small sorted view fully re-sorted at each batch; `reorder` when the order is the same; `add` without `after` | `OP-L5`, `OUT3` (3 to 7), `DL2` | `corrections.test.ts` 4: a projection of 3 rows with a reader per element |
| 5 | bench: the two sides do not measure the same work | `ME1` | the review of the bench |
| 6 | bench: passes bounded by a number of steps | `ME2` | the review of the bench |
| 7 | no atomicity | `AT1` to `AT5` | `atomicity.test.ts`, `corrections.test.ts` 7 |
| 8 | an unknown key gives `old: undefined` and a phantom row | `IE1`, `IE3`, `DL2` | `internal-errors.test.ts`, `corrections.test.ts` 8 |
| 9 | a second load pushes every row again; a load clears another source's context flag; a node added after the first load is not loaded | `LC3`, `LC5`, `LC2` with `FL3` | `lifecycle.test.ts`, `corrections.test.ts` 9a, 9b, 9c |

Also closed here: minor 10 (`LC5`: the context is copied and frozen); 11 (`OP-G3`: the guard in `group`); 13
(`KY1`); 14 (`OP-L2`: a key, not a comparator); 16 and 17 (`EQ1`, `OP-H5`: no `same`, an equal row emits nothing);
Opus 1 (the copy stays, and is owned: `SR2`); Opus 2 (`SR4`: a deep copy that is frozen and shared by parts, never
a shallow one that is rewritten); Opus 3 (`IE1`: the copy is the judge, patches in order); Opus 4 (`OP-H4`: the
sort key is computed in the head, so a context change folds it); Opus 5 (the cases of section 19).

## 18. Measures: what the bench of L2 owes (corrections 5 and 6)

The protocol is section 3 of the plan (one machine; ten alternated passes; baselines rerun in the session). **The
machine of this milestone is the Mac** (D8: GLaDOS, PC1 and PC2 serve the alpha), so no figure of the prototype
taken on PC1 is compared with a figure of this engine: the prototype's benches are rerun on the Mac in the same
session, and every criterion is a ratio inside one session. A series runs alone on the Mac, under a lock, with no
other agent at work. This contract adds what the corrections ask of the bench itself:

- **ME1. Like for like.** The incremental side and the recompute side of a comparison run the same writes on the
  same model, both pay the comparison and the same readers, and both are measured in alternation in one process
  series. The cost of the feed (the copy kept right) is measured apart (the writes alone, with a subscriber, are
  the floor).
- **ME2. Passes bounded by time.** A pass lasts one measured second at least, whatever k. A figure whose range
  passes ±15 % of its median is not cited.
- **ME3. Memory** is read on the heap after a collection, the tables of the bench excluded.
- **ME4. No constant without a measure.** A threshold, a floor or a share enters the code only with a cost
  comparison at three points at least, in the bench results committed with it.
- **ME5. Step 0 is dropped; what is measured instead.** The rule of step 0 chose between E1 and a copy of the
  source. D2 leaves the copy alone, so the rule decides nothing and the half-day goes. In its place the measure of
  L2 reports, at N = 50 000 and with the prototype's figures rerun beside (they were taken with a copy of the
  source, so they are the right reference): (1) the feed alone per step at k = 1, 100 and 5 000 (patch applied,
  branch made anew, frozen); (2) the memory of the copy, for items of leaves only and for items that hold a nested
  list (the prototype's shallow copy was 4.6 MB at 50 000, by Opus's correction); (3) one load of 50 000 (the
  freeze); (4) a step with arrivals and leavers in the middle of the source followed by comparisons of source order
  (`SR6`); (5) one fold of 50 000 over the copy. None is a gate of its own; the exit criteria of L2 in the plan
  stand, and the arbiter decides on the freeze, the order structure and the item value from these figures.

## 19. Tests the test author writes (`packages/projections/test/`)

Every test names the clause it pins. All are red until the code exists, on an assertion (the module is read as a
namespace), and none stops the suite from compiling.

**The package and its boundary, first, in a commit of its own** (`AR6`): the skeleton of `packages/projections` as
P0 made the one of `packages/ravioli-next`, and `test/boundary.test.ts` with its three rules: (1) **`AR1`: every
import specifier of a file under `src/core/` is a relative path that stays inside `core/`**; (2) any other file of
`src` and of `test` names Crafter by `@warfog/crafter` only; (3) the one exception of the first version:
`test/replay-tools.ts` alone may re-export from `packages/crafter/test/replay/tools`. The change the first version
made to `packages/ravioli-next/test/boundary.test.ts` (uncommitted) is not kept: that package no longer holds these
tests.

**What the tests written on the first contract keep** (they are uncommitted, under
`packages/ravioli-next/test/views/`; the scratch engine `src/views/index.ts` is not kept: it imports the rig and
Crafter's runtime).

Everywhere, by rote: the files move to `packages/projections/test/`; `View` is `Projection`, `ViewInternalError` is
`ProjectionInternalError`, `Fault.view`, `Trace.view` and `FlushReport.views` are `projection` and `projections`;
the stage `project` is `shape`; the rig builds `attachContainer(container, options)` and gives it where it gave the
engine (the same `define`, `feed`, `flush`, `reset`, `recompute`); the mirror of the rig applies the profile of
`OUT2` (`path`, `value`, `from`) and its `assign` reads a `State`; the hand oracle runs on item values (the
snapshots of the live items, with ids), keyed by `idOf`.

| file | stands | what changes |
|---|---|---|
| `rig.ts`, `diff-rig.ts` | yes | the rote changes; `diff-rig`: "lost while its source is alive" becomes "lost while its path still holds a collection"; the copy compared with the document after each batch (`RC6`) |
| `delta-invariants.test.ts` | yes | rote only |
| `head.test.ts` | yes | `EQ3`: the node in a row becomes a `Date` in a row; `OP-H7`: the two refusals become "a `list` with no `shape` gives the item value as its row" |
| `list-order.test.ts`, `aggregates.test.ts` | yes | patches read in the profile of `OUT2` (the `value` patch is `replace` at `''`); the cut of a `count` or a `sum` now carries a delta for a member whose `x` changed (`OP-H4`), with no patch when the number is the same |
| `group.test.ts` | yes | `OP-G1`: "`1` and `'1'` are two groups" becomes the one-kind rule and its fault |
| `flush.test.ts`, `fallbacks.test.ts`, `atomicity.test.ts`, `recompute.test.ts`, `corrections.test.ts` | yes | `FL3`: the dead source becomes an absent path; `load` joins the reentrant calls; correction 8 is fed on a bare core |
| `lifecycle.test.ts` | mostly | `lost` is not final (`LC1`); `setContext` on a `lost` projection is allowed (`LC7`); `reset()` reloads by path, so a `restore` that keeps the path rebuilds and does not lose (`LC6`, `AD3`); the displaced source: an ancestor that moves inside its list changes nothing (`FD5`) |
| `feed.test.ts` | mostly | the rows of `FD3` and `FD6` stand (the functions that call `toArray()` read arrays); the group "the source itself, and its ancestors" is rewritten on `FD5` (moved inside its list: idle; moved to another collection, removed, replaced: `lost`; a value that arrives above the path: loaded); hand-made batches carry real values |
| `map-source.test.ts` | mostly | the two refusals of a `list` over a Map become its tests (`SR8`) |
| `differential.test.ts`, `differential-replica.test.ts` | yes | rote, through `diff-rig` |
| `entry.test.ts` | **no** | rewritten as `source.test.ts` and `adapter.test.ts` (below); only "`held` counts members" and "a key written then removed is not an error" move as they are |
| `internal-errors.test.ts` | **no** | rewritten on `IE1` to `IE3`: the copy is the judge, on a bare core; the table "last event against the live item" is gone |

Old clause names: `EN1` is `SR2` and `FN2`; `EN2` is `SR2`; `EN3` is `SR6`; `EN4` is `AD4`; `EN5` is `FN1` and
`AR1`; `EN6` is `SR8`. The others kept their names.

**New files.**

- `source.test.ts` — `SR1` to `SR9`, `FN1` to `FN4`, `HY1` to `HY4`, **on a bare core, with no container**: a source
  loaded from a hand-written wire then fed hand-written batches; each row of `FD3` applied to the copy
  (`sourceWire`); the item value of each wire form of `FN2` (a model with `$id`, a nested list, a map, a set, a
  reference, a date, an added key); the value and the context are frozen and a write is a fault `threw`; **identity**
  (`SR5`): an untouched item gives the same value object at a fold, an untouched part of a touched item is the same
  object, a row that kept a part of an old value still reads the old content (`SR4`); the engine does not rewrite a
  value it was given; a hole with a resolver, without one, and under an item (`SR7`); a move between two sources
  needs no resolver; patches at an unloaded source are ignored and its path is in `stale`; a client that joins late
  (`HY2`): a hydration at batch b, then the batches after b, equals an engine fed from the start.
- `same.test.ts` — `EQ1`: the core's `sameContent` and Crafter's give the same answer on the table of
  `packages/crafter/test/named/same-content.test.ts` (copied, since the boundary forbids the path) and on random
  plain values, cycles, accessors and leaves by identity included.
- `closure.test.ts` — `OUT5`: a second engine whose source at `''` is loaded by the `assign` of a first projection
  and fed by its `patch`; after each flush of both, the second projection equals its recomputation on the content
  of the first.
- `adapter.test.ts` — `AD1` to `AD4`: `define` by a live collection; `bad-source`; the snapshot before the flush; a
  hole resolved from the container (an item moved in from a collection no projection reads); a collection moved to
  another path leaves the projection `lost`; `reset()` after a `restore`; nothing is tracked (an autorun that
  flushes is not woken by what the flush or a function read); the typing check that a Crafter `Batch` is a
  `FeedBatch`.
- `rechain.test.ts` — `RM1` to `RM10` (section 21): a `keep` added at the end, in the middle and at the head of a
  head; a stage removed; a `shape` changed; the same objects given again change nothing; **a terminal changed alone
  runs no function of the head** (a new `sortKey`, another `dir`, `count` to `sum`), counted; a change of family is
  an `assign`; **the output is one `patch` call that holds the difference only**: a row equal by content keeps its
  held object and gets no patch, the economy of `OUT3`, 5 holds, nothing leaves when the content is the same;
  upstream does not move: the copy of the source holds the same objects, no snapshot is asked, another projection
  of the same source is `idle`; a new operator that throws on the first, a middle and the last element, a bad sort
  key, a `sum` on a non-integer: the chain in place stays, `live`, its held rows are the same objects, the sink is
  not called, one fault with `swap: true`, and the same flush still serves the dirty keys with the chain in place;
  a sink that throws on the swap; a swap with a context change, and with dirty keys, in one flush; `rechain` on an
  `unbuilt`, an `invalid` and a `lost` projection; two `rechain` before one flush; a malformed chain; after each
  swap `RC5` with the new chain.
- `check.test.ts` — `RC7` to `RC11`: `verify` on an honest projection answers `null` and changes nothing; a function
  that reads a variable which changed answers both contents, the projection is `invalid`, the next flush assigns
  and equals the recomputation; `setCheck(n)`: one comparison in `n` changing flushes, counted per projection, set
  and unset between two flushes of a running engine, one projection checked and its neighbour not; **off: the
  functions run exactly as many times as without the check** (`RC9`); the probation: a function that answers
  differently twice is caught at the build, the first three changing flushes are compared and the fourth is not,
  a `rechain` and a rebuild start it again, `probation: 0` turns it off; `onDivergence` receives the projection;
  the probe receives its entry and a time, and no clock is read without one.
- `two-stages.test.ts` — section 22, what L2 owes it: `DS3` (the `date` of a flush reaches every sink call, of an
  `assign` and of a `patch`); a second engine behind a hand-made connection (the messages of `DS4` kept in an array,
  one dropped, one batch replayed after a gap, a snapshot taken again): the second stage equals the first after each
  recovery.

The differential tests keep their options (leaves and nested nodes under an item, instance assignment of choice 62,
`replaceAt` of choice 64, an array assigned to the collection, `reverse` and `sort` of the source, moves between
collections, nested transactions kept and abandoned, refused steps, chains of two and three steps before one
flush, random chains with every terminal, a context change in one flush in ten, several projections on one source)
and their checks after each flush (`RC5`, the mirror, `IN1` to `IN3`, `DL2`, `OUT3`, `held`), plus `RC6`, and one
more draw: **a `rechain` in one flush in twenty** (a stage added, removed or changed, or another terminal of the
same family), after which the same checks hold. The second oracle (recompute then reconcile into a container) joins
in L3.

## 20. Arbiter's choices, open spots, and what is not verified

**Decided here (internal), with the reason.** Choices 1 to 8 come from the revision on D1 to D5 and D8; 9 to 16
stand from the first version; 17 to 20 come from D6 and D7.

1. *The entry stage keeps a copy of each source, made of the patch values, frozen and shared by parts* (`SR2`,
   `SR4`). D2 leaves nothing else: a leaf patch carries one leaf and a function needs its item. Trade: memory of N
   items per source read (E1 promised none; the prototype's shallow copy was 4.6 MB at 50 000), against no read
   through an accessor at all (27 to 75 ns each, GLaDOS) and a fold over plain objects; the prototype's figures were
   taken with a copy, so they are closer to this design than to E1. Shared parts make the copy safe to hand out,
   which a shallow copy was not (Opus, defect 2).
2. *Step 0 is dropped* (`ME5`): its rule chose between two branches, and D2 removed one.
3. *A function receives the snapshot of its item with its ids, frozen, on both sides* (`FN2`): it is the one form
   both feeders can build, it is a form Crafter already documents, and with the ids a wire of leaves is its own
   value (no second object per item).
4. *The input is Crafter's format as it is, and a source is named by its path* (`AR2`, `SR1`). A path is the only
   name a client has; the container adapter is the only one that turns a node into a path.
5. *A node that enters without content is asked of the feeder, else the source waits for a snapshot* (`SR7`). The
   format moves a node without carrying it; keeping a copy of the whole document to cover that would double the
   model for a case that is rare.
6. *The equality is a copy of Crafter's rule in the core, pinned by a differential test* (`EQ1`). A sub-entry of
   Crafter would mean a change on a file of its hot path (`observe.ts`) and of its packaging, for sixty lines that
   choice 65 froze; a shared third module, a package for one function. The test closes the only risk of a copy.
7. *The output is in the same format, with a whole-row `replace` and a one-patch `move`* (`OUT2`, `OUT5`): one
   applier serves a source, a client's perception and a later chain of projections. A projection on a projection
   stays out of 2.0: the format is free, the scheduling and the fault rule are not.
8. *Inside the package (D8), the core is a directory behind an import boundary, and the adapters another* (`AR6`):
   one package to publish, and a client that imports the core pulls nothing of Crafter.
9. *The terminal's functions run in the head, and no developer function runs on an old row* (`IN4`, `OP-H4`).
10. *The held row is the only state per key of a projection, for members only, and it always holds `x`* (`SR2`,
    `OP-H4`, `Projection.held`): with `x` a terminal can be changed without the head.
11. *A patch at element level makes its key rank-dirty; a `reorder` re-ranks the projection* (`FD3`, `OP-L4`, `FB2`).
12. *No whole re-sort on the delta path* (`OUT3`, 7): it needs two constants, and none enters without a measure.
13. *`assign` for a build, `patch` otherwise, one call at most* (`OUT1`).
14. *An internal error is judged against the copy and heals by a snapshot* (`IE1`, `IE3`).
15. *The economy of the patches is fixed by what a reader sees, not by an algorithm* (`OUT3`).
16. *One test file may re-export Crafter's replay tools* (section 19).
17. *An operator is its object; a new chain is compared with the one in place position by position* (`RM1`). The
    engine cannot tell a function that changed from one that was only made again; whoever builds the chain can.
18. *Two cut points and no more: the copy of the source and the cut* (`RM3`). A change in the head runs the whole
    head once over the copy; held rows after each stage would spare the stages before the change, for `m` rows per
    stage kept for ever. Not without a measure.
19. *A new chain that faults is refused, and the chain in place goes on* (`RM7`): a developer who edits a running
    system keeps what worked.
20. *Two stages are two engines joined by `OUT5`, and the connection is another package* (`DS2`, `DS7`).
21. *The check is `recompute`, a comparison and the build; its rate and its probation are counted by the engine, per
    projection* (`RC7` to `RC10`). Nothing new is built for it, which is Daniel's condition; the count must be the
    engine's for a rate to mean "one changing flush in n" on a running system.
22. *No "checking" state: the probation is an attribute of a `live` projection* (`RC10`, `LC1`). A state would make
    readers wait for a check, or add a transition to every table, for a guard that changes no output.
23. *The reports are made outside the core, from its facts* (`RP1`): the core spells no public name (`NM2`).

**Closed by Daniel (2026-12-20).** Question 11 of the plan (D5, `FN1`). Question 16 (D4: a classic computed,
recomputed then reconciled; section 0, `LC5`, `RC3`). Former `OPEN(N3)` (D3: two words). Question 1: the name is
provisional (D1, `NM1`). Question 20, the check (D9, `RC7` to `RC11`; what is published when it finds a difference
is `RP1` to `RP5`, and `OPEN(Q21)` keeps only whether it throws). Settled by D2 without a question: 14 (`FN2`: a plain value) and 15 (`FN3`: a reference
cannot be followed).

**Open spots.** `OPEN(Q1)` to `OPEN(Q10)`: the names of section 0, and with them: the form of a sort key and its
direction (`OP-L2`, `OP-L3`), the default order and the ties (`OP-L2`), `count` and `sum` as numbers (`OUT4`), the
refusal of non-integers (`OP-S2`), the form of the aggregates and of a group row, the order of groups, the empty
group, the values a group key may take, **with the one-kind rule** (`OP-G1`, `OP-G4` to `OP-G6`). `OPEN(Q12)`: what
a context may hold (`LC5`). `OPEN(Q13)`: who reads the context (`OP-H4`). `OPEN(Q17)`: a `$id` in a row (`KY3`).
`OPEN(Q18)`: `shape` required for a list (`OP-H7`; the engine no longer needs it). `OPEN(Q19)`: the sources (`SR8`,
`AD1`; a `list` over a Map is now possible). `OPEN(Q22)`: what is shown and published on a fault (`AT6`).
`OPEN(Q23)`: codes and messages (`AT6`, section 13, `NM3`).

**New questions, to add to section 8 of the plan:**
- `OPEN(N1)`: does `keep` pass on a truthy result (as `Array.prototype.filter`) or on `true` only (as a condition
  of Ravioli)? Default here: truthy.
- `OPEN(N2)`: a `shape` that returns `null` or `undefined`: an error (default here) or an item left out?
- `OPEN(N4)`: **the item a function receives is what `getSnapshot(item)` gives; does it keep `$id` (its own and
  those of the models inside it)?** Default here: yes. With it a row can name its item to an action, and the copy
  holds one object per item. Without it the value is exactly the user snapshot. Either way: collections are arrays
  and records, a date is `{ $custom: 'Date', state }`, a reference is `{ $ref: id }` (`FN3`).
- `OPEN(N5)`: **a third public addition in Crafter, the wire form of one node** (beside `pathOf` and
  `sameContent`; question 26). Default here: yes, named as `idOf` and `pathOf` are. Without it the container adapter
  builds the wire of the whole document for each snapshot (`AD3`).
- `OPEN(N6)`: **on the model side, is a projection written inside the transformation function, which runs again at
  every step (E4, as the plan had it), or declared once, in place of `setTransformation`, and kept as an object?**
  Recommended: declared once. D6 (a chain changed while it runs) and D7 (one projection per subscription of a
  client) both need a projection that outlives a run, and a function made again at every run cannot be told changed
  from unchanged. Its context is then given at each step by its owner (a function of the model, or the value of a
  computed, D4). The engine takes both (`LC8`); it shapes the part "API".
- `OPEN(N7)`: **how does a developer change a running chain (D6)?** Recommended: by operations on the projection
  that name the operator (add after, remove, replace), each operator having a name when it is declared; not by
  declaring the whole chain again and letting the system compare. Reason: the same as `N6`; a name says which
  operator is meant.
- `OPEN(N8)`: **does a client still say what it wants as data** (Jared's field selection today), **or does the
  server declare named projections that a client asks for by name?** Recommended: both halves: the rights (`keep`)
  are declared on the server, the selection of fields stays data sent by the client and becomes a `shape` on the
  server. Reason: a function cannot be sent, and every subscription Jared has today is a selection (`DS6`).
- `OPEN(N9)`: **which part of a context may a client send** (`DS5`)? Recommended: only the keys that the server's
  declaration names; the rest is computed on the server. Reason: the first stage is what the client is allowed to
  receive, so the client must not widen it.
- `OPEN(N11)`: **must a projection and its operators be named?** Recommended: no; a name is optional and a label is
  derived (the place in the representation, the operator's word and rank), so that every report names its culprit
  with nothing asked of the developer (`RP4`); a name is asked only to change an operator (`N7`).
- `OPEN(N10)`: **what may be subscribed**: a collection only (a projection, E8), or also one object and a tree of
  several collections, as a selection of Jared covers today? Recommended: decide with the inventory of Jared's
  subscriptions (lot L6), which says whether a source of one node is needed. Reason: it changes the scope of the
  engine, and no figure exists yet.

**Not verified, not measured:**
- Everything of `ME5`: the feed, the memory of the copy, the freeze, the order structure. No figure exists for
  this design; the prototype's are the nearest.
- That Crafter never writes into the value of a patch once the batch is sealed, nor into a hydration it gave
  (`SR4` freezes them in place). Read in `API.md` for the state of a `custom` only.
- That `batch.id` equals `container.batchId` while the subscribers of that batch run (`AD2`).
- That a batch never carries a patch under a node it removes (read in `API.md`, section 6, "Emission rule", point
  5), and that a `move` out always comes before the `move` in of the same node; `FD3` and `FD5` lean on both.
- Reading a wire without a schema (`FN2`, `SR9`): a `frozen` value that holds a key `$list`, `$map`, `$set` or
  `$added` is read as a wrapper. Same limit as the test tool `toUserSnapshot` of Crafter.
- How Ravioli delivers the undo of a held step (D1): as a batch, or not. `FD0` covers both (a batch, or `reset()`).
- Map sources: nothing was measured on a Map (plan, section 10).
- The patches of an `observable()` container (the representation's) as a feed: read in `API.md` (`$added`,
  `$nullable`, paths that start at the top-level object); no test of Crafter was run through this engine.
- Section 21: the cost of a swap (one fold for a change in the head) and the memory of `x` held for `count` and
  `sum` behind a `shape`.
- Section 22: Jared's connection was read, not run (`hub.ts`, the types of the vendored `mobx-jsonpatch`, the
  protocol lines of `siClient.ts`). Its document is observed with MobX today; what feeds a first stage there is
  not settled (`DS6`). No figure exists for one projection per subscription.

## 21. Modifying a running chain (D6)

- **RM1. An operator is its object, and a chain is compared position by position.** A chain is a sequence of
  operators: the stages of its head, then its terminal. Two operators are the same when they are **the same object**
  (the `Stage`, the `Terminal`; `===`), nothing else: not their kind, not the text of their functions.
  `projection.rechain(next)` gives another chain. The engine compares it with the chain in place, position by
  position; `p` is the first position where the objects differ (an index of the head, or the terminal). Adding,
  removing and changing an operator are one case: everything from `p` on is new. Whoever builds chains keeps the
  objects of the operators that did not change (the part "API"; `OPEN(N7)`). The same objects again: nothing
  happens, nothing waits.
- **RM2. When.** `rechain` records and computes nothing, as `setContext`: the chain waits for the next flush, and a
  second `rechain` before it replaces the first. It throws at once `bad-chain` for a malformed chain (nothing is
  recorded), `lifecycle` on a disposed projection, `reentrant` inside a flush. On a projection that is `unbuilt`,
  `invalid` or `lost` the chain is replaced at once and the next build uses it: there is nothing to compare with.
  On a `live` projection the flush does **the swap** (`FL3`, `path: 'swap'`).
- **RM3. Two cut points.** What a rebuild starts from is state the engine holds already: **the copy of the source**
  (the item value of each of the N elements, `SR2`) and **the cut** (`x` for each member, `OP-H4`). There is no
  other: the head keeps nothing between its stages.
- **RM4. A change in the head** (`p` is an index of the head): one pass over the copy of the source, in source
  order, with the head of the new chain: each element once, the cut, the terminal of the new chain. It is the pass
  of a fold (`FB1`), with other functions. **Upstream does not move**: the copy of the source is not touched, no
  snapshot is asked, no feeder is called, the other projections of the source receive nothing. The stages before
  `p` do run again in that pass: they hold no state (`FN1`: functions of the item and of the context), so running
  them moves nothing, and sparing them would take held rows after every stage (section 20, choice 18).
- **RM5. A change of the terminal alone** (`p` is the terminal): **no function of the head runs**. The functions of
  the new terminal run once per member, on its held `x`, members taken in source order; the state of the terminal is
  made anew from them. The held `x` are the same objects after as before.
- **RM6. The readers see the difference, as one diff.** The new state is compared with the content the sink holds:
  - same family (a list of items before and after; a list of groups before and after; a number before and after):
    **one `sink.patch` call with the difference**, by key, under the rules of `OUT3`, 5: a `remove` for a key that
    leaves, an `add` with `after` for one that arrives, a `replace` only where the row differs by content (`EQ1`; a
    row that is equal keeps its held object, `IN3`, and gets nothing), one `reorder` at most and only if the staying
    members changed relative order; for a number, one `replace` if it differs. No difference: the sink is not called;
  - another family: `sink.assign(state)`.
  The deltas that leave the cut in a swap of the head are traced as any others.
- **RM7. The swap is all or nothing, and a refusal keeps the chain in place.** The new state (held rows, order,
  accumulators) is built aside. A fault of `AT2` raised by a developer function or a guard while it is built
  refuses the swap: **the chain in place stays, with its state untouched (the same held objects), the projection
  stays `live`, the sink is not called**, and one `Fault` is reported with `swap: true`, its stage being a position
  in the refused chain. The waiting chain is dropped; its owner gives another when it is mended. **In the same
  flush the projection then does what it would have done with no swap** (the fold, the delta path, or nothing), with
  the chain in place: a refused swap delays no change of the source. When the new state is built and it is the sink
  that throws, the rule is `AT3`: the projection is `invalid`, with the new chain, and the next flush builds it.
- **RM8. With the context.** A new operator reads the context as any other. A swap in a flush where the context
  flag is up is one pass with the new chain and the current context (a change of the terminal alone then becomes a
  pass over the source, since the head must run), and lowers the flag when it succeeds; refused, the chain in place
  folds. *An operator that changes only by a value it reads should read that value from the context*: that is a
  fold with nothing to compare by hand, and no swap (for the part "API").
- **RM9. With dirty keys.** A swap of the head covers them, as a fold does. In a swap of the terminal alone the
  dirty keys are first derived through the head, which is the same in both chains, and the cut is updated; then the
  new terminal is built from the cut. If that build is refused, the deltas of the dirty keys go to the terminal in
  place (the delta path). A fault of the head there is an ordinary fault (`AT3`), not a refusal.
- **RM10. The oracle.** After a flush that swapped: `RC5` with the chain now in place; the patches of the swap,
  replayed on the mirror, give `projection.content()`; and that content equals `recompute(projection, next)` taken
  before the flush on the same copy. The oracle of L4 reads `projection.chain`.
- **RM11. Cost, and what is not promised.** A change in the head costs one fold (N runs of the head); a change of
  the terminal costs `m` runs of its functions and one sort. No threshold decides between a diff and an `assign`:
  the family does. Changing the path of a projection is not a `rechain`: it is another projection.

## 22. A projection across server and client (D7): requirement, design, open questions

**Status: a requirement under discussion with Daniel.** This section fixes what the engine must allow and how the
arbiter sees it built. It fixes no public API and no wire format for good; the lot that builds it (L6 of the plan,
"connection") writes its own contract.

- **DS1. The requirement.** A truly distributed architecture, as Jared has today: one projection in two stages.
  **Stage 1, on the server: what this client is allowed to receive.** **Stage 2, on the client: its own
  perception** of what it received. Between them: a dated snapshot (for instance `(epoch, step)`), then patches. The
  context of each stage is computed on its side, or sent.
- **DS2. Two stages are two engines joined by `OUT5`.** Stage 1 is a projection of the server's engine (its source:
  the model or the representation, fed as section 9 says), one per subscription: a path, a chain (`keep`: the
  rights; `shape`: the fields), a context. **Its sink is a connection.** Stage 2 is a projection of a bare core on
  the client, whose source is what the connection brings: `load` for a snapshot, `feed` for patches (`HY2`), with
  the client's own chain, context and sink. Each side flushes for itself. What `OUT5` leaves open for one engine
  does not arise here: there is no order of flush to find between two machines, and a fault of stage 1 crosses the
  wire as what it already is, a build, hence an `assign`, hence a new snapshot. The source copy of the server is one
  per path whatever the number of clients (`SR2`); a subscription costs its `m` held rows.
- **DS3. The date.** `flush(date)` hands `date` to every sink call of that flush, unread: the owner of the server's
  engine gives `(epoch, step)`, `step` being the last batch of the document the flush covers, `epoch` naming the
  line of the document (it changes when the server starts again or restores a state). It is the only thing the
  engine does for dating.
- **DS4. What a connection layer must provide** (none of it is in the engine):
  1. **streams**: one per subscription, with its owner; a stream that is asked for by another owner is refused;
  2. **a dated snapshot** to start: the `State` of the `assign`, with `(epoch, step)` and number 0;
  3. **numbering**: each message of patches carries the next number of its stream, besides `(epoch, step)`. The
     step alone does not show a loss: a step that changes nothing for a stream sends nothing;
  4. **resume**: the last messages of a stream are kept for a while after a disconnection (a count and a delay, as
     Jared's 500 batches and 30 seconds); a client that comes back gives the last number it applied and receives
     what it missed, or, if that is not all kept any more, a new snapshot;
  5. **a gap is a new snapshot**: a number that is not the next one, another `epoch`, a patch the client's copy
     cannot take (`IE3` on the client: its source is `unloaded`, its path is in `stale`) all end the same way: the
     client asks again, and a snapshot comes if the missed messages cannot;
  6. **an `assign` in the middle of a stream** (stage 1 rebuilt: a fault, a `reset`, a swap of another family) is
     sent as a snapshot;
  7. **a tick** when a stream is idle, with its last number, so that a client sees a lost tail;
  8. **the context that is sent** (`DS5`), from the client to the server;
  9. **the end**: a stream whose client stays away longer than the delay is closed and its projection disposed;
  10. **a hook on what is sent**, per stream and per message, for the trace of reads Jared keeps (who received which
      document, from when to when): the patches of a stream say it, as they do today;
  11. **no transport**: it takes and gives messages of plain JSON; a WebSocket, a GraphQL subscription or a test
      array carries them. Reconnection delays are the transport's or the application's.
- **DS5. The context, on the right side.** The context of stage 1 is computed on the server (who the client is, its
  rights), or holds values the client sends (what it looks at); a value sent is an input of the server and is set by
  `setContext` on that client's projection, which folds for that client alone. The context of stage 2 is the
  client's own and never leaves it. A value both stages read (a window on a list) is sent once and set on each
  side: the client's stage follows at once, the server's patches come after. Which values a client may send is
  `OPEN(N9)`.
- **DS6. What stage 1 replaces of Jared's connection** (`@knowledge-graph/mobx-jsonpatch`, vendored in
  `apps/server/spike/vendor/mobx-jsonpatch`; its consumer `apps/conception/src/live/hub.ts`; its client
  `apps/studio/src/realtime/siClient.ts`):
  - **replaced by a projection of stage 1**: the observer built on a field selection
    (`createSubscriptionObserver`), the first state it selects (`filterValue`), and the path taken for a person
    with closed repositories, where the whole selection is computed and compared again at every step (`closedView`
    then `diff`): that last one is exactly "recompute then diff", which a `keep` on the rights does by the change;
  - **not replaced, kept by the connection layer** (`DS4`): the session and its owner, the numbered batch per step,
    the kept batches and the resume, the tick, the delay before closing, the trace of reads, and on the client the
    detection of a gap and the request for a new state;
  - **what changes on the way**: the patches are Crafter's (paths by ids, `move`, `reorder`) and not RFC 6902 with
    positions, so the client's applier is the core's copy of a source, not the one of knowledge-graph; a selection
    is data that a client sends, a chain is made of functions (`OPEN(N8)`); a selection covers a tree, a projection
    one collection (`OPEN(N10)`); and Jared's document is observed with MobX today, so a first stage there needs
    either Jared on Crafter's batches or a feeder that makes them (not settled: it is a dependency of L6).
- **DS7. Where the connection layer belongs: in a package of its own, beside the projections.** Recommended. The
  engine has no session, no clock, no buffer and no owner, and must stay the same on both sides; the connection
  has all four, is mostly a server's concern, and is what Jared will swap for its present hub, with a measure of its
  own (the plan, L6). The dependency goes one way: the connection uses `State`, `Patch`, `Sink`, `load` and `feed`
  of the projections; the projections know nothing of it. The package of the projections owes it two things only,
  `OUT5` and `DS3`.
- **DS8. What L2 does for it now**: `OUT5` with its test, `flush(date)`, and `two-stages.test.ts` (section 19),
  which plays a connection by hand. Nothing else of this section is in L2.
- **DS9. Open** (section 20): `N8` (a selection as data, or projections declared on the server), `N9` (the context
  a client may send), `N10` (what may be subscribed). Also for L6, internal: whether subscriptions with the same
  path, chain and context share one projection; and what feeds a first stage in Jared (`DS6`).

# Part "Output" (lot L3)

To write with L3. What the revision already fixes for it: the sink receives the profile of `OUT2` and a `State`
(`OUT5`); a whole-row `replace` is written into the node in place; the batches that the representation container
then emits are the feed of a client's engine (`AR2`), which an end-to-end test of L3 must show (model, engine, sink,
representation container, its batches, a bare core on the other side).

# Part "API" (lot L4)

To write with L4, after Daniel's answers to section 8 of the plan. What the revision already fixes for it: `NM1`
(one module for the public names); the type of an item is the type of its snapshot, not of its instance (`FN2`,
`N4`); a public way to build a perception on a client, outside any container (`AD5`, `HY2`); computed and projection
are two words, joined by the context (D3, D4, `LC5`); a projection is an object that outlives a run and whose chain
can be changed (`N6`, `N7`, section 21); the two stages of section 22 (`N8` to `N10`).

# Part "Safeguards" (lot L5)

To write in full with L5. What the revision already fixes for it: a write from a function is refused by the freeze
(`FN1`); on the model side a function receives no node, so **any** tracked read of the model container during a
function is an undeclared read; on a client there is nothing to track, and the check (`RC7` to `RC10`) is the only
guard. And, by D10, the form of everything a safeguard says:

- **RP1. One report per finding, made for an agent.** Every fault (`AT2`), every divergence (`RC7`), every undeclared
  read and every refusal of `define` or `rechain` gives **one plain JSON object**, the same wherever it is published
  (the callback of the owner, the journal, the `report` property of the `CrafterError` thrown in tests). It must be
  enough to mend the code without reading the engine's. The core gives the facts (`Fault`, `Divergence`, the names);
  the report is made outside the core (`src/report.ts`), with the public names of `NM1`.
- **RP2. The schema.**

```ts
interface Report {
  readonly code: string            // stable: a code of the table below; the `code` of the CrafterError
  readonly during: 'define' | 'build' | 'flush' | 'swap' | 'check'
  readonly projection: { readonly name: string; readonly source: string }             // RP4; the path of its source
  readonly operator: { readonly name: string; readonly kind: string; readonly index: number | 'terminal' } | null
  readonly item: { readonly id: string; readonly path: string } | null                // the source's path + '/' + slot
  readonly at: string | null       // where in the row the two values differ, as a JSON Pointer ('' is the whole row)
  readonly expected: unknown       // RP5; absent when the code has none
  readonly obtained: unknown       // RP5: the value at fault (a row, a key, an item value, the path that was read)
  readonly differences: number     // for a divergence: how many keys differ; the report shows the first in order
  readonly truncated: boolean      // RP5
  readonly cause: string | null    // the message of the exception a function threw
  readonly remedy: string          // one sentence, from the table, with the names filled in
  readonly kept: boolean           // true: the chain or the content in place still serves (a refused swap)
}
```

- **RP3. The codes, each with its remedy.** The names are provisional (`NM3`, `OPEN(Q23)`); the list and the
  sentences are the contract. `<with>` and the operator words stand for the public names of `NM1`.

| code | raised by | `expected` / `obtained` | remedy |
|---|---|---|---|
| `PROJECTION_DIVERGED` | `RC7`, `RC8`, `RC10` | the recomputed row (or number) / the held one, at `at` | "A function of this projection reads something that is neither its item nor its context (a captured variable, another object, the clock): pass that value through `<with>`." |
| `PROJECTION_UNSTABLE` | `RC10`, at the build | the second answer / the first | "This function gives two answers for the same item and context: take the changing value out of it and pass it through `<with>`." |
| `PROJECTION_UNDECLARED_READ` | the tracked runs of L5 | none / the path read | "This function reads `<path>`, which is not in its item: pass that value through `<with>` and read it from the second argument." |
| `PROJECTION_FUNCTION_THREW` | `AT2`, `threw` | none / the item value | "This function threw on this item: make it accept the value shown in `obtained`; if it wrote into its item or its context, return a new value instead (both are frozen)." |
| `PROJECTION_BAD_ROW` | `OP-H3` | a value / `null` or `undefined` | "This operator returned no value for this item: return one, or leave the item out with a `<where>` before it." |
| `PROJECTION_BAD_SORT_KEY` | `OP-L3` | a text or a number / the key | "A sort key is a text or a number other than NaN: compute one in the operator before the sort." |
| `PROJECTION_BAD_GROUP_KEY` | `OP-G1` | a text or a number, all of one kind / the key | "A group key is a text or a number, and one projection uses one kind: turn the key into a text." |
| `PROJECTION_SUM_NOT_INTEGER` | `OP-S2` | a safe integer / the value | "A sum takes safe integers: round the value or count in a smaller unit; for decimals use a classic computed." |
| `PROJECTION_BAD_CONTEXT` | `LC5`, `OPEN(Q12)` | plain data / the kind of value found | "The context holds plain data: give the fields you need, not the object itself." |
| `PROJECTION_BAD_SOURCE` | `LC2`, `AD1`, `OPEN(Q19)` | a list or a Map of a model / what was given | "A projection reads a list or a Map of a model: give the collection; for anything else use a classic computed." |
| `PROJECTION_BAD_CHAIN` | `LC2`, `RM2` | none / the operator | "This chain is malformed at this operator: see `obtained`." |
| `PROJECTION_SOURCE_GONE` | `LC1`, `lost` | none / the path | "No collection is at this path any more: define the projection on the collection where it is now." |
| `PROJECTION_INTERNAL` | section 13, a sink that throws | none / the kind | "This is not an error of your code: the projection was rebuilt; send this report to the maintainers." |

  A fault raised while a new chain was tried carries `during: 'swap'` and `kept: true`, and its remedy ends with "The
  chain in place was kept."
- **RP4. Names, given or derived.** A projection and an operator always have a name in a report. **Given**: the
  `name` of `define`, the `name` of a stage or of a terminal. **Derived when none is given**: for a projection, its
  place in the representation on the model side (the part "API" passes it as the name), else `<path of its
  source>#<rank among the projections of that path>`; for an operator, `<its public word>[<its index>]`, as
  `where[1]`. Nobody is forced to name anything to get a usable report; a name is needed only to change an operator
  of a running chain (`OPEN(N7)`). Whether names become compulsory is `OPEN(N11)`.
- **RP5. Bounded values.** `expected` and `obtained` are plain JSON copies, cut so that a report stays small: a text
  is cut at 200 characters; an array or an object at 20 entries; the depth at 4; a value that is not JSON (a
  function, a class instance, a node) is written `{ "$type": "<its kind>" }`; the whole report stays under 4 000
  characters of JSON, the values being cut further until it does. Anything cut sets `truncated`. For a divergence
  the report shows the first key that differs and, in `at`, the first place of its row where the two differ, with
  the two values at that place: not the two contents.
- **RP6. Tests of L5**: one per code, with its remedy sentence, its names (given and derived) and its `at`; the
  bounds of `RP5`; the same object in the callback and on the error; nothing is built when nothing is found.
