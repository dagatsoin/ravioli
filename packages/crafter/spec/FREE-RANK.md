# Free rank: under the default key, an id already held takes the next free rank

By the design arbiter (Fable 5.2), 2026-12-28. Written on the code of `1e7b62b` (`dev`), branch
`fix/crafter-free-rank`. **Read, nothing run.** Source: `~/dev/_perf-ravioli/FICHE-RESTORE-OFF.md`, sections
1 to 3 (written at `f357de9`, on lot 2's code: read again here, see section 9).

**Amended the same day**, after the contradiction (Opus, on `7cebb12`: pass with changes; it checked the
seven mints and confirms section 4) and after the session's ruling on the order. **Amended again** on
the review of the tests (`ed59aa1`): FR4 corrected, FR-L4 and FR-T15 added, FR-R3 given a scenario that
is red on `DEV2`, and the rule that no code is written here before the branch holds `DEV2` (section 8).

**The base of the lot is `dev` after lot 2's merge**, called `DEV2` here (its hash is written here when
the merge exists). *Ruled by the session: lot 2 merges first, because its measures are fixed against
`1e7b62b`.* Line references are lines of `1e7b62b`; one marked "after lot 2" is a line of lot 2's head,
`b22e097`. In `packages/crafter/src` lot 2 moves the lines of `core.ts` and adds `fork.ts`; `build.ts`,
`nodes.ts`, `reconcile.ts` and `free.ts` read the same on both.

**`DEV2` is `86d9cc4`** (relay, 2026-12-28 12:51: the lot's code starts now, over lot 2's branch, before
lot 2 merges into `dev`). This branch holds it by the merge after `446727b`. `86d9cc4` is lot 2's final
head: `b22e097` plus the fix of M-fork-3 (one literal per batch kind, `core.ts` and `fork.ts`; never add a
field to a batch after its literal: `test/named/batch-shape.test.ts`). The merge of lot 2 into `dev`
changes no `src` of these packages; the gate's parent stays `86d9cc4` (section 7). Nothing is changed on
lot 2's branch itself.

**Status.** A defect fix, approved by the relay ("identifier already held under the default key → next free
rank"), to finish before the alpha. This file is the contract. Order of work: this contract and its
contradiction (done); lot 2 merges into `dev`; this branch takes `DEV2`; tests first, by another author;
the code; Crafter's own gate on PC1; a local merge that can be reverted, if all holds.

**Where it stands.** The code is in `f63dc8f`; its review (Opus) is PASS. The tests FR-T16 to FR-T20 were added
after section 5 was written, in `test/named/epoch-ids.test.ts` (FR-T16 after the review of the tests, FR-T17 to
FR-T20 owed by the review of the code; the last are in `fbdfb3e`). **The gate G-FR of section 7 is still owed**,
on PC1, parent `86d9cc4` against the head of the lot. The documentation of section 6 owed by this lot is applied.

## 1. The defect

An id is `<origin>:<key>:<rank>` (`API.md`, section 6, "Ids"). With no key given, the key is the next batch
number (`core.ts:867`; after lot 2, built by `newId`, `core.ts:392`, with the epoch above 0), and a
container always starts at batch 0 and epoch 0. So a second life of an application,
created with the same origin and given a state saved with its ids, mints the ids the first life minted, and
the step fails with `DUPLICATE_ID` while those nodes are in the state.

At `1e7b62b`, with Ravioli (history off, origin `o`; `restore` is one root transaction that reconciles the
given state, `ravioli-next/src/factory.ts:1358-1362`):

| Life | What happens | Ids |
|---|---|---|
| 1 | three steps, each adds a todo | `o:1:0`, `o:2:0`, `o:3:0` |
| 2 | `restore(saved)`: batch 1, the todos born with their ids. Then "add a todo": key 2 | `o:2:0`, held: `DUPLICATE_ID` |

The failure is quiet (a failed part of the proposal, the promise resolves) and the action stays dead: a
refused step makes no batch, so the next try mints the same id. On `DEV2`, where the lot is built, the
mechanism differs (the landing is a fork, the key carries the epoch above 0) and the collision comes one
life later: it is test F39. The cause is the same.

## 2. The rule

- **FR1. The rule.** In a root transaction opened **with no key**, when the id about to be minted is
  already held, Crafter takes the next rank, and the next, until the id is free. The node or the cell is
  made under that id. Nothing fails.
- **FR2. The counter.** The search goes up from the rank the step is at; the counter is left one above the
  rank taken. A rank found held is not tried again in the step. Ranks stay in creation order, with holes.
  A nested transaction that is abandoned gives back the counter it found (as today, `core.ts:801`), so the
  mints that follow search again from there and find the same ranks. **The search is one method of the
  kernel, out of line**, called from the branch that fails today: the places that mint keep their shape
  (the push of a list is sensitive to it: `bench/results/glados/D7-PUSHPOP.md`).
- **FR3. "Held" is today's test, unchanged.** For a node: the container holds a live instance with that id
  (attached; detached earlier in the step and not yet dead; born earlier in the step, minted or with a
  `$id` given). For a cell of a list of primitives: **that list** holds a cell with that key; another list
  does not count. Nodes and cells share the counter of the step, as today. (One more thing stops the
  search, for an entry: FR11.)
- **FR4. "With no key"** is: `transaction(fn)`, `transaction(fn, {})`, `transaction(fn, { key: undefined })`,
  `hold(fn)` the same; on an `observable()` container, the two root transactions it opens by itself:
  `observable(value)` called outside a step (`observable.ts:143`) and a function made by `update(fn)`
  (`:175`, `:216`); the write of the owner of a free container; and (FR9) a fork given no key. (A write of
  an `observable()` object outside a step opens nothing: it is `WRITE_OUTSIDE_STEP`, `core.ts:364-365`.
  The first text of this clause said otherwise.) What is built at construction is not
  concerned: the tree of `createContainer` and the first content of a free container are minted under the
  key `0`, which is a key given (`index.ts:425-427`), and nothing is held when they are.
- **FR5. A key given by the caller stays loud.** Under a `{ key }` given to the **root** transaction
  (`transaction`, `hold`, `fork`), a minted id already held is `DUPLICATE_ID`, the step refused, nothing
  written, as today to the character. **Also when the key given is the very text the default would be**
  (`{ key: 1 }` at batch 0). So a step resent with its key is still refused, and a replay with its key
  mints its ids or fails: it never renames. The key of a nested transaction is ignored (`core.ts:539`): a
  nested transaction follows its root, with or without a key of its own.
- **FR6. An id that is given is never changed.** The `$id` of an entry, the id of a wire form, of a patch,
  of a hydration are taken as they are. What they do today when the id is held stays: an entry's `$id`
  held is that node (choice 55, RC19); a wire form or an `add` whose id is held is `BAD_PATCH`
  (`build.ts:252`).
- **FR7. Every container.** One kernel, one rule: the container of `createContainer`, an `observable()`
  container, a free container. RC18 is amended ("an id minted for a new object that meets one a live
  object holds takes the next free rank").
- **FR8. No trace, as today.** A refused step gives back the ids it minted and moves no counter. The same
  step again, on the same state, finds the same ranks held and takes the same ids.
- **FR9. A landing.** The key a fork builds when its caller gave none (`<epoch + 1>.<step>`, EP19 of
  `API.md` after lot 2) is a default key: FR1 applies to what the landing itself mints. A fork given
  `{ key }` is under FR5. **How the kernel knows (ruled; M1 of the contradiction).** `fork.ts` hands the
  text to `begin` (`fork.ts:39` after lot 2), so in a landing `stepKey` is not `undefined`. Handing
  `undefined` would make `newId` build the wrong text; a prefix built ahead costs bytes at every landing.
  So: **one boolean on the kernel, written by `fork.ts` alone.** It is set after `begin` when the caller
  of the fork gave no key, and cleared as soon as the function of the fork has returned or thrown: before
  `prepare` and `seal`, so that no other root transaction (one that an observer of the commit queued) ever
  reads it set. It is read only in the branch that fails today, where "no key" is `stepKey === undefined`
  or that boolean. No line in `begin` nor in `newId`; no field on a node, a cell or a collection.
- **FR10. The cost is bounded.** In one root step, the ranks found held are at most the ids that begin
  with the prefix of the step and that the container (for a node) or the list (for a cell) holds, plus
  those the entry names (FR11). Where no id is held, nothing more is done than today (section 7, G-FR-1).
- **FR11. The search never takes an id that the entry in hand names** (ruled; M3 of the contradiction).
  Where the mint is for an entry (`reconcile.ts:372`), a rank whose id is among the names of that entry
  (`ctx.named`) is passed over as a held one is. Read in the search only: nothing is tested where the id
  is free. *Why: without it FR1 would give the `$id` an entry carries to another node of the same entry,
  quietly, in a step that is `DUPLICATE_ID` today.* What it leaves is FR-L2.

## 3. What does not change

- **Where the id is free, the id is today's, to the character.** Every existing test that meets no
  collision stays as it is.
- `batchId`, the epoch, the default key, the origin, the form of an id, the wire form, a batch, the error
  codes. `DUPLICATE_ID` stays in the table of section 7 of `API.md`: under a key given.
- A replica mints nothing. `applyBatch` and `applyPatches` take their ids from the patches.
- No line of `packages/ravioli-next/src`, of `packages/projections/src`.

**Limits that stay, stated.**
- **FR-L1. Ids are not unique across lives.** Two lives that start from the same saved state, with the
  same origin, mint the same ids for their next steps: that is determinism itself (section 4). Restoring
  the state of one into the other then matches two different nodes by id (the content is right, the object
  and its observers are reused). Only an origin per life removes it. Today's, and FR1 reaches it in cases
  that failed before.
- **FR-L2. An id that the entry being read names further on, and that no node holds yet, is not "held".**
  A mint that meets no held id tests the index of the container, not the names of the entry
  (`reconcile.ts:372`, `:382`; the names are in `ctx.named`): the node that is born takes an id the entry
  names further on, and that later item is matched to it. Today's, for an entry that mixes items without
  `$id` and items whose `$id` has the form of a default id of the step. FR11 keeps the search off those
  names. **What is left, and is new:** a mint that comes after a search in the same step, at a rank that
  is free, is not checked against the names; the case above is then reached in a step that was
  `DUPLICATE_ID` before, at its first collision. Stated, not closed: closing it is a test where the id is
  free. Not specified by `API.md`, and not on the path of the defect (a saved wire form carries every id,
  so a landing on it mints nothing). A finding for a later lot.
- **FR-L3. A cell removed earlier in the step no longer holds its key** (it left the index of the list):
  its key can be minted again in that step, as today.
- **FR-L4. `list.set(i, primitive)` mints a key it does not use** (ruled on the review of the tests).
  It goes through the place of an insertion (`nodes.ts:617`, then `:452-453`): a key is minted, tested
  against the list, then dropped, and the value is written in the cell in place, under that cell's own
  key. So today it uses a rank, and it is refused with `DUPLICATE_ID` when the key it drops is one the
  list holds. With no key FR1 applies as at any mint: the search runs, the `set` passes, and the ranks it
  used are holes, the same on every container that runs the step (a replica receives a `replace` on the
  key of the cell: nothing of it shows). **Under a key given it is still refused, for an id it never
  uses**: today's, kept (FR5). Not repaired here: a `set` that mints nothing would move the rank of every
  id minted after it in the step, so it would change ids where the id is free, which section 3 forbids
  to this lot. A later lot's, with its own decision on ids that change from one version to the next.

## 4. Determinism: two containers that replay the same steps mint the same ids

**Verdict: it holds.** The statement, which is `API.md:3109` kept ("the same step on the same state mints
the same ids"):

> The ids a root step mints are a function of the origin, the key, the order of the mints in the step, and
> the ids the container holds when each is minted. Two containers with the same origin, the same batch
> number and the same wire form, given the same step, mint the same ids.

FR1 adds no input to that function: "is this id held?" is already read at every mint today, where it
decides between the id and `DUPLICATE_ID`. The rule changes the value of the function only where it is a
failure today. Two containers that mint the same ids today still do; two that both failed now both take
the same rank.

**What the argument stands on (read, to be pinned by FR-T7 and FR-T10).** Between two root steps the ids a
container holds are exactly the ids of its wire form (`getHydration().state`): an instance leaves the index
at its death, at a rollback, at an abandon (`core.ts:1183`, `:1044`, `:797`); a node killed by a held commit
leaves a marker that `has` reads as absent (`nodes.ts:241-248`); a list holds the keys of its live cells.
So nothing a hydration does not carry can move a rank. The contradiction read the same, and adds: the
batch number is written only at the seal of a step, at the undo of a held step and at construction, and
the counter of the ranks is given back at an abandon and at a rollback.

The cases the relay named:

| Case | What happens | Holds |
|---|---|---|
| **Does a receiver mint?** | No. `apply.ts` calls `newId` nowhere; its nodes come from `fromWire`, its cell keys from the paths. The seven calls of `newId` are `build.ts:66`, `:210`, `nodes.ts:452`, `:503`, `reconcile.ts:372`, `:780`, `free.ts:386`: all behind a write of the application. | yes |
| **Received batches** (a replica, a mirror) | The ids are those of the patches, free ranks included. The producer alone searched. | yes |
| **A receiver holds an id the producer does not** | It cannot after a hydration (same wire form). If it does (it was written by another hand), a received `add` of that id is `BAD_PATCH`, as today: a receiver never renames (FR6). | yes, loud |
| **The order cells are minted within one batch** | It matters on the producer only (creation order, as today). The receiver reads the keys. | yes |
| **A node deleted, then its id free** | In the same step the node is still held until the commit: the new node takes the next rank, on every container that runs the step. In a later step the key has moved on. | yes |
| **A replay under the default key** | After a refusal: same key, same state, same ids (FR8). After the step was accepted: the batch number moved, so it is another key; no id of the first is met. A hydrated twin (same origin) given the same step: same ids. | yes |
| **A replay under a key given** (a proposal resent; from lot 3, every step of an instance whose history is on, key `<origin>#<n>`; the replay of lot 5) | FR1 does not apply. Same ids, or `DUPLICATE_ID`. | yes, loud |
| **The link between machines** (lots 4 to 6 of `TIME-TRAVEL.md`, as lot 3's branch writes them) | An instance whose history is off follows nobody (TL19); what follows it applies batches. A node of the link has its history on: its steps carry a key (TL4); a batch of the authority, and a fork received, are written by `applyPatches` (TL12, TL18). No id minted under a default key is ever expected to be minted again on another machine. | yes |

**What is not promised, and was not before.** Two containers whose states have the same content under
different ids (one restored from the wire form of an earlier life, one built from a snapshot) may mint
different ids for the same step, where one or both failed before (two states that both hold rank 0 both
fail today, and take different ranks after). They did not hold the same ids to begin with, and list
paths carry ids, so no batch of one applied on the other already.

**What is lost, said plainly.** Two containers that should be alike and are not (one holds an id the
other does not) could, by chance, be told apart by a `DUPLICATE_ID` on one of them. With no key that
chance signal goes: both step, under different ids. Nothing relies on it. The signals that are relied on
stay: `BATCH_GAP` (the pair), `BAD_PATCH` (an id received that is held, a path that names an id that is
not there), `DUPLICATE_ID` under a key given.

**One sentence of `API.md` becomes false and is amended**: "Two containers with the same origin mint the
same ids for the same key and rank" (`:3124`). The rank is no longer the creation index alone; the
sentence becomes "for the same key, on the same state".

## 5. The tests to write (before the code, by another author)

**Crafter, new: `packages/crafter/test/named/free-rank.test.ts`.** Public API only. "State S" is a
hydration `{ batch: 0, state }` whose state holds ids of the form `o:1:<r>`, container made with origin `o`.

- FR-T1 [FR1, FR3] a node by `create`: S holds `o:1:0`; the step with no key that creates a node commits;
  its id is `o:1:1`; one batch, `id` 1, whose `add` carries that id; `batchId` is 1.
- FR-T2 [FR1] a node made by an entry, at a place that is empty (an entry at an occupied place keeps the
  occupant and mints nothing: `reconcile.ts:367-369`), three ways: plain data pushed in a list; plain data
  assigned to a model field that S left null; `container.reconcile` of an entry that fills such a field.
  Each: `o:1:1`.
- FR-T3 [FR1, FR3] a cell: a list of primitives of S holds the cell `o:1:0`. `push`, `unshift` or
  `splice`, and the by-value reconcile of the list each give the new cell `o:1:1`. The same push in
  another list of the same state, which holds no such cell, gives `o:1:0`.
- FR-T4 [FR2] the counter, told apart from "the lowest free rank, from 0". (a) S holds `o:1:0` and
  `o:1:2`; a step that creates three nodes gives `o:1:1`, `o:1:3`, `o:1:4`. (b) A rank below the counter
  that is free in the list is not taken: a list of primitives holds the cell `o:1:1` and no cell `o:1:0`,
  no node holds `o:1:0`; the step creates a node (`o:1:0`), then pushes a primitive in that list: the cell
  is `o:1:2`, not `o:1:0`. (c) A cell removed in the step (FR-L3): a list holds the cells `o:1:0`, `o:1:1`
  and `o:1:3`; a push gives `o:1:2`; the cell `o:1:0` is removed; the next push gives `o:1:4`, not `o:1:0`.
- FR-T5 [FR5] a key given stays loud, **at each of the five places that search**: `create`; an entry
  (plain data pushed at an empty place); `push` of a primitive; `splice` (or `unshift`, `insert`) of a
  primitive; the by-value reconcile of a list of primitives. Each on a state that holds the id the mint
  meets, under `{ key: 1 }`: `DUPLICATE_ID`; state, `batchId` and listeners unchanged; the same step with
  no key then passes. For `create`, also `{ key: '1' }` and `hold(fn, { key: 1 })`. And a nested
  transaction given `{ key: 1 }` inside a root with no key follows the root: it passes.
- FR-T6 [FR6] an id given is not changed: an entry whose `$id` is `o:1:0` is the node of S, no new node;
  a replica of S applying an `add` whose id is `o:1:0` is `BAD_PATCH`; `applyPatches` of the same `add`
  inside a step with no key is `BAD_PATCH`.
- FR-T7 [FR8; section 4] two containers alike: A from S; B from `A.getHydration()`, same origin. The same
  three steps on both, the first of which meets held ids: after each, the two hydrations are equal and the
  two batches are equal. Then a step that takes free ranks and throws, on A alone: A's hydration is as
  before, and the same step again gives the ids B gets for it.
- FR-T8 [section 4] a mirror follows: a replica with another origin applies every batch of A through those
  steps: no `BATCH_GAP`, no `BAD_PATCH`, its wire form is A's after each, no id of it carries its origin.
- FR-T9 [FR2, FR3] inside the step: a node removed earlier in the step still holds its id, so the new
  node takes the next rank (with no key; the test with `{ key: 'k' }` of `deterministic-ids.test.ts:190`
  stays). A nested transaction that took free ranks and is abandoned: the next mint takes the first of
  them again.
- FR-T10 [FR1, `hold`] a held step with no key takes free ranks; after `undo()` the same step with no key
  gives the same ids.
- FR-T11 [FR11] the names of the entry. S holds `o:1:0`. One entry (a list assigned, or two items pushed
  in one call) whose first item has no `$id` and whose second carries `$id: 'o:1:1'`, both new: the first
  node is `o:1:2`, the second is `o:1:1`; two nodes, each with its own content. Under `{ key: 1 }` the
  same entry is `DUPLICATE_ID`.
- FR-T12 [FR7] an `observable()` container made from a hydration whose state holds the id its next write
  would mint: the write that makes an object passes, under the next rank; a replica follows. (The free
  container is test 53, below.)
- FR-T15 [FR-L4] `set` of a primitive. A list of primitives holds the cell `o:1:0`. With no key,
  `set(0, x)` then a `push` in one step: the step passes, the cell keeps the key `o:1:0` and holds `x`,
  the pushed cell is `o:1:2` (the `set` used the ranks 0 and 1). Under `{ key: 1 }` the `set` alone is
  `DUPLICATE_ID`, nothing written: today's, pinned as it is.

**Crafter, new, in lot 2's file `packages/crafter/test/named/epoch-ids.test.ts`.**
- FR-T13 [FR9] a landing. A state that holds `o:1.0:0`; `fork(fn, { step: 0 })`, `fn` creating a node:
  it lands on (1, 0) and the node is `o:1.0:1`; the fork batch carries that id. The same with
  `{ step: 0, key: 'k' }` on a state that holds `o:k:0`: `DUPLICATE_ID`, the pair and the state as before.
- FR-T14 [FR9, the boolean] an observer of the landing's commit opens a root transaction with
  `{ key }` given, which mints an id that is held: `DUPLICATE_ID`, reported as a queued step reports a
  failure, nothing written. The landing itself took a free rank.
- FR-T16 [FR9, FR5] the boolean is cleared when the function of a fork with no key throws or returns a
  refusal: a later step given a key that meets a held id is `DUPLICATE_ID`, nothing written. A pin, green before
  the code; it catches a boolean left set.
- FR-T17 [FR9, FR1, FR3] the other two mints in a landing with no key: plain data pushed (an entry) on a state
  that holds `o:1.0:0` is the node `o:1.0:1`; a primitive pushed into a list that holds the cell `o:1.0:0`
  takes `o:1.0:1`.
- FR-T18 [FR9, FR4] a fork given `{ step: 0, key: undefined }` is a fork with no key.
- FR-T19 [FR9, FR5] after a fork with no key whose commit is refused (`REQUIRED_SLOT_VACATED`), a step given a
  key that meets a held id is `DUPLICATE_ID`, nothing written.
- FR-T20 [FR9] a fork with no key asked by an observer while observers are woken is queued, then lands with its
  node under the next free rank.

**Crafter, new: `packages/crafter/test/replay/free-rank-replay.test.ts`.** Generated runs, with its own
small driver (`tools/exec.ts` is not edited). The start state holds ids `p:<n>:<r>` for the next twenty
batch numbers. Random steps with no key: creates, pushes of primitives, entries, removals, refusals,
abandoned nested transactions, **held steps with their undo**. Run on the three kinds of container: the
one of `createContainer`, an `observable()` container, a free container. After each step: (a) the ids of
the live nodes are distinct, the keys of each list are distinct; (b) a twin hydrated before the step and
given the same step has the same hydration after it; (c) a replica that applies the batch equals the
source.

**Rewritten in place.**
- `packages/crafter/test/named/free-ids.test.ts`, test 53 (`:233`, RC18): the first half
  (`INVALID_VALUE`) stays; the reconcile that mints beside the given `o:1:0` passes, and the new object
  has the id `o:1:1`.
- `packages/crafter/test/named/deterministic-ids.test.ts`, the header (`:4`): "a duplicate of an id still
  held by the container is `DUPLICATE_ID`" gains "under a key given". No test of the file changes.
- **F39**, on lot 2's text (`packages/ravioli-next/test/history-fork-wire.test.ts:429-448` after lot 2):
  "the second life goes on". Life 2's `addTodo('e')` is `stepped`, `stepId` is 1, the todos are five, the
  id of `e` is not `idD`. The lives that showed the ways round stay as they are (they never met the limit).
- Not touched: `epoch-format.test.ts`, test 16. Lot 2 rewrote it (in epoch 1 the key is `1.1`, the id is
  free) and it stays true.

**Ravioli, new: `packages/ravioli-next/test/restore-ids.test.ts`** (rig `r5-rig.ts`: `build`, `boardBase`,
`boardInput`, `wireOf`; default origin). Scenarios, each red on `DEV2` before the code and green after
(nothing asks them to be red on `1e7b62b`). "Adds" is `await f.actions.addTodo(label)`, three times. Each
test reads, after every add: the status is `stepped`, `failed` is empty, one todo more, the ids of the
todos are distinct, the todos of the saved state keep their ids.

- FR-R1 (the second life goes on, and the third). Twice: history off, and on. Life 1: build,
  `restore(wireOf(f))`, adds, `saved = wireOf(f)`. Life 2: a new build, `restore(saved)`, adds. Life 3:
  the same on the state life 2 saved.
- FR-R2 (fiche 1.3, first case: the outcome is absent). Life 2 restores `saved` given with the outcome of
  life 1's last step, then saves at once, as an application that saves on every change does:
  `wireOf(f, { outcome: f.lastProposal })`. Life 3 restores that, and adds.
- FR-R3 (fiche 1.3, second case: a life that landed twice, **the second landing bringing the number
  down**). Rewritten on the review of the tests: the first scenario (a revert by `restore` with its
  outcome) is green on `DEV2`, because an outcome given at every landing keeps the number going up (life
  3 landed on (1, 9), above every id held). The case of the fiche needs a landing on a low number over a
  state that still holds the nodes: a `reset`. Every save carries its outcome.
  - Life 1: build, `restore(wireOf(f))`, adds. On `DEV2`: (1, 0), then the keys `1.1` to `1.3`.
  - Life 2: a new build, `restore(saved)` with life 1's outcome: (1, 3). Adds: `1.4` to `1.6`. Then
    `reset(wireOf(f).data)`, its own state with its ids: (2, 0), the nine todos alive under their ids.
    Adds: `2.1` to `2.3`. It saves with its outcome, whose step is 3.
  - Life 3: a new build, `restore` of that save with its outcome: (1, 3). Adds: the first takes the key
    `1.4`, and `o:1.4:0` is held by a todo of life 2. Red before the code; after it, `o:1.4:1`.

  The first scenario stays in the file as a guard, its title saying so ("green before the code: the
  outcome protects").

The author sets the number of adds so that each case is red on `DEV2` before the code. **The scenario of
FR-R3 above is traced by reading** (TL20: a `restore` lands on the step of its outcome, a `reset` on 0;
EP19: the key is `<epoch>.<batch + 1>`), not run. If it is green on `DEV2` before the code, it is titled a
guard too and nothing comes back to the arbiter: FR-R1 and FR-R2 are red there and carry the defect.

## 6. Documentation owed (listed here; applied by this lot after its code, not in this commit)

`packages/crafter/spec/API.md`. Up to `:8330` the lines are those of `1e7b62b`; below, they are given
after lot 2.
- section 6, "Ids" (`:3093-3126`): **Rank** (`:3099-3103`: with no key, the next free rank; ranks with
  holes); **Key** (`:3110-3112`: "harmless as long as…" is no longer the only case that passes);
  **No trace** (`:3116`); **Duplicate** (`:3119-3121`: under a key given); **Origins** (`:3124-3126`:
  the sentence of section 4);
- the errors of an entry (`:2857`): `DUPLICATE_ID`, under a key given;
- section 7, the row `DUPLICATE_ID` (`:3462`): "under a key given by the caller";
- RC18 (`:2939-2949`), and the title of its test (`:7657-7658`);
- choice 45 (`:3715`); a new choice 75, a few lines that point to this file, after choice 47;
- after lot 2: EP19 and EP20 (`:8574-8596`): "a key 91 collides with a default key" (the default side
  now takes the next rank), the landing key (FR9); A2-B9 (`:9105`), whose limit EP19 already replaced: a
  pointer; "Ids keep their key … a refusal that is loud" (`:9203`).

`packages/ravioli-next/spec/TIME-TRAVEL.md`, lot 2's text on `DEV2`: TL20, "Ids" (the limit and its ways
round: they stay true and become advice for FR-L1, not a need); Choice 44; the text of F39 in "Lot 2: the
tests to write".

**Owed by lot 3, on its own branch** (not edited from here; section 8): its change of F39; G3-off-1 and
its parent; TL4, the bullets "Off, nothing changes" and "What stays a limit, on as off"; the parenthesis
of S19; the rows of "Edits of lot 3" that name TL20, "Ids".

Release notes: one line ("a state saved with its ids, restored in a new session, no longer makes the next
creations fail").

## 7. The gate (rules fixed before any figure)

Crafter's own gate, the judge of `bench/README.md` ("Judging a lot of the split"): `bench/judge/judge-pc1.sh`
then `bench/judge/judge-agg.js`, **parent `DEV2` against the head of the lot**, on PC1, the machine alone,
never the Mac. Ten alternated passes (`bench/results/glados/AA-PASS.md`), 2 000 and 50 000 nodes. *Why
`DEV2` and not `1e7b62b`: lot 2 has costs of its own (the longer ids after a landing), judged by its own
gate; against `1e7b62b` they would be charged here.*

- **G-FR-1. By reading, on the diff (the reviewer).** At each place that mints, the path where the id is
  free gains no test, no call, no look-up, no allocation: the new work is inside the branch that fails
  today, and the search is one method of the kernel, out of line (FR2). One boolean on the kernel (FR9),
  written in `fork.ts` only; no field on a node, a cell, a collection. **No line of `begin` nor of `newId`
  changes**: lot 2's lines stand. How the names of an entry reach the search (FR11) is the coder's, under
  this same rule. A line needed elsewhere comes back to the arbiter before the code.
- **G-FR-2. Time: no `LOSS`, every set.** A `LOSS` is a median ratio above 1.05 with ranges that do not
  overlap (`min(lot) > max(parent)`); it is run again alone before it counts (A2-G2 of `API.md`). The
  cases that are read first, because they mint or pay a fixed cost per root transaction: `push / pop`,
  `insert at head`, `types xK create` (K = 1, 4, 8, 16), `person add / delete (no reference)`, `reference
  nullify (add target / delete target)`, the three `branch replace …` cases (an instance is created at
  each step), the same under `crafterSub` (`sub-main`, `sub-types8`, `sub-branch`); `step without change`,
  `root field`, `applyBatch root field`; lot 2's case `push, epoch 1` (`bench.js --only "push, epoch 1|"`:
  the mint under a key that carries the epoch); and of `nested.js`: `empty`, `flat10`, `action5`, `push5`,
  `push5Root`, `unshift1`. A `slow?` on a case that `AA-PASS.md` calls noisy (`crafterSub push / pop`) is
  run again alone, twelve passes, before it is read.
- **G-FR-3. Bytes: equal.** `bench.js --bytes` (with the semi-space of `bench/README.md`) on the minting
  cases above, `push, epoch 1` included, and on `step without change` and `root field`; the byte cases of
  `nested.js`. Equal is within `max(8, 0.001 × med(parent))` bytes per step, the rule lot 2's G2 uses.
- **G-FR-5. The entry mint, by a witness.** Every case above mints by `create`. The judge has no case
  that mints by an entry (plain data pushed: `reconcile.ts:372`, the path of Ravioli's acceptors) and none
  that pushes a primitive (`nodes.ts:503`). For the first: `packages/ravioli-next/bench/abc.js` after lot
  2, the cases `B <label>: push alone`, each label, without `--epoch` and with `--epoch 1`; time and
  `--bytes`, read by G-FR-2 and G-FR-3. **One build of `ravioli-next`, `DEV2`'s, over the two builds of
  Crafter**: `abc.js` takes Crafter from the folder its `--pkg` names, so the same compiled files of
  `ravioli-next` stand in two folders, one that resolves `@warfog/crafter` to the build of `DEV2`, the
  other to the build of the lot. The primitive push stands on G-FR-1 alone; said here so that nobody
  reads the judge as covering it.
- **G-FR-4. The collision path has no threshold.** It runs where a step fails today, so it has no parent
  to be compared with; FR10 bounds it and the reviewer checks FR2 on the diff (the counter is left above
  the rank taken, the search never starts again from 0).
- **What a miss does.** A `LOSS` confirmed by its rerun, or bytes that are not equal, suspends the merge
  and comes back to the arbiter with the figures, as for lot 2.
- Suites: the whole of Crafter's and of `ravioli-next`'s, green on a PC, with the new tests.

## 8. Files touched, and what crosses lots 2 and 3

**Order (ruled by the session).** Lot 2 merges into `dev` first: `DEV2`. This branch then takes `DEV2`
and does its work there. Lot 3 comes after, on its own branch.

**No code of the lot is written on this branch before it holds `DEV2`.** The branch holds this file and
the tests (`ed59aa1`), red, and nothing else until then. Two reasons, found by the review of the tests:
- at `1e7b62b`, test 16 of `epoch-format.test.ts` pins the refusal this lot removes (`:415`): the code
  would turn it red. On `DEV2` lot 2 has rewritten it, and it stays true;
- at `1e7b62b`, `begin` turns an absent key into the number (`core.ts:867`), so the kernel cannot tell
  `{ key: 1 }` from no key, and FR-T5 cannot pass without a change of `begin`. On `DEV2` lot 2's `begin`
  keeps the key as given: nothing of `begin` is touched (G-FR-1).

**This lot touches**, on `DEV2`:
- `packages/crafter/src/core.ts`: the search, one method out of line; one boolean (FR9). Nothing of
  `begin`, of `newId`, of the field `stepKey`;
- the five places that search, each in the branch that fails today: `build.ts:67` (`create`),
  `reconcile.ts:382` (the mint of an entry, `:372`), `nodes.ts:453` and `:504` (a cell pushed or
  inserted), `reconcile.ts:781` (a cell of a by-value reconcile);
- `packages/crafter/src/fork.ts`: the boolean set and cleared (FR9), a few lines, off every step path;
- tests: `free-rank.test.ts`, `free-rank-replay.test.ts`, `restore-ids.test.ts` (new); FR-T13, FR-T14 and
  FR-T16 to FR-T20 in `epoch-ids.test.ts`; test 53, F39 and one header rewritten (section 5);
- docs: this file, then `API.md` and `TIME-TRAVEL.md` (section 6).

**Places that need nothing, said so that nobody adds to them.**
- `reconcile.ts:382` needs no flag to tell a minted id from a given one: its failing branch is reached by
  minted ids only. An id given by an entry gets there after the index answered that nobody holds it
  (`:355-362`).
- `free.ts:386` (the first content of a free container) runs under the key `0`, a key given
  (`index.ts:425-427`), on an empty container: it stays as it is, loud.
- `build.ts:210` (the cells of a list built from an input) tests nothing today and needs nothing: the
  list is new and the ranks of a step only go up.
- `build.ts:252` and the rest of the wire path: FR6.

**How the kernel knows that no key was given (ruled).** By lot 2's own lines, already in `DEV2` (Choice
45 of `TIME-TRAVEL.md`; `core.ts:885` and `:392` after lot 2): `begin` keeps the key as it is given,
`undefined` when none, and `newId` builds the default text. "No key" is `stepKey === undefined`, or the
boolean of FR9 for a landing; both are read only in the branch that fails today.

**Lot 2** (in `dev` before this lot: no merge to resolve).

| File | What this lot does to lot 2's text | A conflict? |
|---|---|---|
| `core.ts` | Adds a method and a boolean. `begin` (`:883-885` after lot 2), `newId` (`:389-393`) and `stepKey` (`:250`) already are what this lot needs | No. (Had this lot gone first, the same three places would have met: that is what the order removes) |
| `fork.ts` | Sets and clears the boolean around the function of the fork (from `:39` after lot 2). Without it FR1 does not reach a landing, whose key is handed to `begin` as a key given | A change of lot 2's file, by this lot, with FR-T13, FR-T14 and FR-T16 to FR-T20 |
| `apply.ts`, `hold.ts`, `index.ts`, `schema.ts` | Nothing | No |
| `test/named/epoch-format.test.ts`, test 16 | Nothing: lot 2's text stays true | No |
| `test/named/epoch-ids.test.ts` | FR-T13, FR-T14 and FR-T16 to FR-T20 added; tests 37, 39 and 42 stay (39 is FR5 after a fork) | No |
| `ravioli-next/test/history-fork-wire.test.ts`, F39 (`:429-448`) | Rewritten: its first refusal is what this lot removes | Yes, wanted: the one test of `DEV2` that this lot turns red |
| `test/replay/tools/exec.ts`, `bench/bench.js` | Nothing | No |
| `spec/API.md`, `TIME-TRAVEL.md` | The amendments of section 6: EP19, EP20, TL20, Choice 44, F39's text | Of documentation, made here |
| Lot 2's measures | Nothing: they are fixed against `1e7b62b` and read before this lot is in `dev` | No |

**Lot 3** (`spec/time-travel-lot3`, contract "Lot 3" of `TIME-TRAVEL.md`; lines of its worktree at
`d11ccc7`). Nothing of lot 3's branch is edited from here; what follows is owed by lot 3 when it takes
the `dev` that holds this lot.

| What | Overlap | Owed by lot 3 |
|---|---|---|
| Code | None. Lot 3 changes no line of `crafter/src`; this lot changes no line of `ravioli-next/src` | Nothing |
| Rule | None. From lot 3 the steps of an instance whose history is on carry a key: FR1 does not apply to them (FR5), and lot 3's own protection (TL4, the count goes on from the ids of a state given) stays needed there. Off, FR1 is the protection | Nothing: the two complete each other |
| **G3-off-1 and the parent of the lot** (`:2838-2840`) | The guard reads `git diff LOT2 -- … packages/crafter/src …` and asks "no line". Once this lot is in `dev`, a lot 3 that holds it shows this lot's lines of `crafter/src` against `LOT2`: the guard reads false for a diff that is not lot 3's | Lot 3 anchors the guard, and the parent of its measures, on the `dev` commit that holds this lot |
| F39, `history-fork-wire.test.ts` | Lot 3 amended F39 (`d11ccc7`, the fourth life); this lot rewrites its second life | A conflict of text in one test: lot 3 takes this lot's F39 and puts its own change of the fourth life back on it |
| TL4, "Off, nothing changes" and "What stays a limit, on as off" (`:756-761`) | They state the limit this lot removes off, and the limit of a landing that mints, which FR9 removes | Amended at lot 3's merge |
| S19, its parenthesis (`:2680-2681`) | "With the key `<origin>.<n>` the landing meets the id of `d` and is refused `DUPLICATE_ID`": after FR9 such a landing takes the next rank | Amended at lot 3's merge; the test itself stands |
| TL20, "Ids"; the rows of "Edits of lot 3" that name it (`:1092`, `:1154`) | Lot 2's text is amended here; lot 3's copy and rows follow | At lot 3's merge |

## 9. What the fiche said and what the code says

- The fiche named four places and excluded `reconcile.ts:382`. That line is where the mint of an entry
  fails (`:372`), and it is the one Ravioli's acceptors use (`todos.push({ … })`): a fifth place. An id
  given (`:362`) never fails there, and stays outside the rule (FR6).
- The fiche described the collision by the fork and the epoch (lot 2). At `1e7b62b` there is no fork and
  the collision comes one life earlier (table of section 1). On `DEV2` it is the fiche's. The rule is the
  same on both.
- "Cost on the step path: none" stands, with the form ruled in sections 2 and 8.

## 10. Decided by the arbiter

1. The rule applies to every container (FR7). *One kernel; an exception would be a second rule.*
2. A key given equal to the default text is still a key given (FR5). *It is the only reading under which
   "a caller's key is always loud" is true; lot 2 already tells the two apart.*
3. Skipped ranks are not reused in the step (FR2). *The search stays linear in what is held.*
4. **M1: one boolean on the kernel tells a landing with no key** (FR9), true only while the function of
   the fork runs. *The contradiction's form, with one condition more: cleared before the commit wakes
   anybody, or a transaction queued by an observer, with a key given, would read it and go quiet. It adds
   nothing to `begin`, to `newId` nor to a landing's bytes.*
5. **M3: the search passes over the ids the entry names** (FR11); the rest of FR-L2 is stated, not
   closed. *The skip is free, since it lives in the search. It removes the case where FR1 itself would
   pick an id the entry carries. What is left needs a test where the id is free, on the path of every
   acceptor that pushes plain data: not for a defect fix, and off the path of the defect.*
6. No new bench case (G-FR-4). *A threshold with no parent would be invented.*
7. The Ravioli tests are scenarios in a new file; F39 is rewritten on lot 2's text, in this branch.
   *Lot 3's branch is not edited from here: what it owes is listed in section 8.*
8. The parent of the gate is `DEV2` (section 7). *Each lot pays for its own lines.*
9. FR-R3 takes a scenario that is red on `DEV2`, by a `reset`; the first one stays as a guard (section 5).
   *A revert by `restore` with its outcome never brings the number down: it could not show the case.*
10. `set` of a primitive is a stated limit, FR-L4, with its test; not repaired. *The repair changes ids
    where the id is free.*

Decided by the session, not by the arbiter: the order (lot 2 first).

Nothing here is a product choice for Daniel: an application sees the fix, and ids it never parses.
