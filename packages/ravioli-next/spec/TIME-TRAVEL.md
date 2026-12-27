# Time travel: the history, the detached instance, the forks and the correction

Status: **a contract, no code yet**, by the design arbiter (Fable), 2026-12-26. It is the contract of 21 to
23 December 2026 ("History", TL1 to TL19, branch `feature/crafter-epoques`, commits `412ca9c` to `635f4e9`; the
study: `~/dev/_perf-ravioli/CONSOLIDATION-TRIPLET.md`, D1 to D60) **read again against the code of today**: `dev`
at `2.0.0-alpha.5` (`ad77226`), the guards of alpha.6 (branch `fix/guards-compose`,
`~/dev/_perf-ravioli/GUARDS-CONTRACT.md`, G1 to G15) and the shared write of the views (branch
`feature/projections-l3`, `VIEWS.md`, DV20 to DV25). The clause ids are kept where the clause survives. What
changed is listed in "Corrections since 2026-12-23". Crafter gains one member in lot 1, `applyPatches`: `API.md`,
choice 72, marked as part of this contract; and its `fork` (choice 71) in lot 2.

**Arbitrated once more on 2026-12-26**, after commit `2a8705f`, on the reading of an Opus contradictor: the
status of the grid is stated ("Reading of the grid"); `compareTo` is no longer an ENTORSE and the missing fork of
Crafter was made one (the next paragraph brings the fork back); `history.lastStepBatch` comes with lot 1; a navigation is one transaction as a rule, and more
where Crafter refuses an id added again (TL10; `API.md`, AP8, with no change of the kernel); the list of a call
is judged for the nodes born in it (`API.md`, AP4).

**And on the relay's rulings of the same day** (the relay's journal of Daniel's decisions of 2026-12-22, given
to the arbiter after commit `19ebc3d`): the step as the tick is confirmed, and the journal is its source; the
"provisional" mark can be switched off (TL8, lot 4); **the epoch stays in Crafter's batches and hydrations, as
alpha.2 shipped it, and the contract is brought back to it**: Crafter's `fork` (choice 71) returns as the
Crafter half of lot 2 ("The pair of the batches", below); what is left of the departure is declared (ENTORSE 1);
the points Daniel never decided are listed at the end, to show him.

No question is put to Daniel (his standing rule). **His points are the grid**, the newer over the older:

| date | point |
|---|---|
| 2026-12-20 | A restore at step 100 to the state of step 90 lands on (epoch 1, step 90); the next step is (1, 91); the jump takes no step number; the batch number goes on. |
| 2026-12-21 | The eleven points of the triplet: Crafter is atomic and knows no action, no history, no branch; the action id, the origin and the logical time are fields of Ravioli's state; the buffer is a tree in Ravioli; `compareTo` is in the representation; rewind, fork and fast-forward are calls of Ravioli; a detached head is read-only (`DETACHED_READONLY`); a published step is never decremented; the first proposer for a step wins it and the loser's view follows the corrected path; the link package is policy only; lay the minimum now. `history` is optional, off until a measure decides. **The container itself is the detached head: no copy.** |
| 2026-12-21, evening | Go on the epochs contract in Crafter: the pair (epoch, step) in batches and in the hydration, `forkFrom` on the first batch of an epoch, the dated hydration, the read of who opened a root transaction (`CRAFTER-PLAN.md:1281`). See ENTORSE 1. |
| 2026-12-22, 14:27 | **The step is the tick of the logical clock.** Two nodes with the same state have the same step. Every instance ends at the authority's step and state. A number that checks the application of patches, if one is needed, is a local counter, active only then. Example: confirmed 10, predicted 11 to 13, the winner at 11, three proposals replayed: the instance ends at 14, not 18. The rule "`stepId` never goes down" is dropped: the step goes back and forward with time travel. (Source: "Reading of the grid", 1.) |
| 2026-12-22, after the contradictor | The "provisional" mark on predicted steps is accepted, on condition that it can be switched off. |
| 2026-12-22, afternoon and evening | No "version" counter: one public number only, the step with its epoch. Go for alpha.2 with "step and epoch in batches and hydration, epoch absent = 0"; no version in the API. |
| 2026-12-22 / 23 | alpha.2 and alpha.3: `instance.container` is a read facade; batches and hydrations carry the step and the epoch; proposals are identified; acceptors are deterministic; every write goes through Ravioli (`owned`). |
| 2026-12-25, 16:33 | « Le pas est le tick de l'horloge logique. » (relay; `CRAFTER-PLAN.md:828`) |
| 2026-12-25 / 26 | « Aucune action ne doit bypasser les gardes. » |

Every open point is decided here, with its reason in one line ("Choices"). The real departures from the grid
("ENTORSES") and the points the grid cannot decide ("Findings") are listed apart.

## Reading of the grid

1. **The source of the step as the tick.** The relay's journal of Daniel's decisions of 2026-12-22, given to
   the arbiter on 2026-12-26 (the relay's summary; its first sentence is Daniel's own): « Le pas est le tick de
   l'horloge logique » of the distributed system, not a count of writes; two synchronised nodes end at the same
   step and the same state as the authority; the step goes back and forward with time travel; the rule
   "`stepId` never goes down" is dropped; the example ends at 14, not 18. After the contradictor he accepted the
   "provisional" mark on predicted steps, on condition that it can be switched off; then he wanted no "version"
   counter, one public number only, the step with its epoch; that evening, go for alpha.2 with the step and the
   epoch in batches and hydrations. The session's log agrees (`~/dev/_perf-ravioli/CRAFTER-PLAN.md:1258-1264`,
   `:828`). TL16 stands on it.
2. **"One public number", and `container.batchId`.** `instance.container.batchId` and `.epoch` are on the
   facade since alpha.2 (`read-container.ts:12-14`, `:48-49`), and every batch carries its `id`. Ruled against
   "one public number only": **they must be the step and its epoch, read at a second place, not a second
   number.** They are, on every instance, from lot 2 on ("The pair of the batches"), with one case left: on an
   instance whose history is on, after a navigation, `batchId` runs ahead of `stepId` until the next fork. That
   case is a second public number, and it is declared (ENTORSE 1). Nothing else of this contract adds a number:
   no "version", no counter that never goes back.
3. **"`compareTo` in the representation"** (point 4 of 2026-12-21, stated at 22:46, after lot R5 was
   arbitrated). The specification already reads "the representation" as what the instance shows beside its
   model: `lastProposal` is "of the representation" (N27, `RAVIOLI-NEXT.md:285-289`), and V5 makes `stepId`,
   `controlStates` and `lastProposal` members of the instance, "not fields of `instance.representation`"
   (`RAVIOLI-NEXT.md:1060-1062`; `run-state.ts:2-3`). So `instance.history.compareTo` (TL9) is in the
   representation as the grid means it: not a departure.
4. **The row of 2026-12-25 is Daniel's sentence alone.** "`stepId` in Ravioli, `batchId` in Crafter" is the
   arbiter's text of `~/dev/_perf-ravioli/R7-CHOIX-DANIEL.md` (item 1, lines 13 and 16), not Daniel's words, and
   it is true until a navigation (and, before lot 2, until the first `restore`). That file is shown to Daniel:
   its item 1 takes the note « `stepId` et `batchId` sont le même numéro tant que l'instance n'a pas navigué
   dans son historique (et, tant que le fork de Crafter n'est pas livré, tant qu'elle n'a pas restauré un
   état) ; après une navigation le tick est `instance.stepId`, et `container.batchId` est en avance jusqu'au
   fork suivant » (to place by the session; item 7, `kind`, is not concerned).

## Words

The **timeline** is the tree of the steps an instance knows. A **position** is a pair (epoch, step) of the
timeline; the position of an instance is (`instance.epoch`, `instance.stepId`). The **path** is the line of steps
from the oldest one the buffer holds to the tip. The **tip** is the last step of the path: the head. An instance
is **detached** while its position is not the tip: its one container stands on a state of the past, read-only. A
**navigation step** is one root transaction by which Ravioli moves the container along the path, back or forward.
A step is **definitive** once no correction can replace it: every step of an instance that follows nobody, and
the steps at or below **confirmed** on an instance that follows an authority. A step above `confirmed` is
**provisional**. A **pending** proposal is one this node proposed and no authority confirmed. A **fork** opens an
epoch: it is the act of an authority. A fork is **in place** when it writes nothing in the model and lands on the
step it was made on. A **local fork** writes on a position that already had a next step, opens no epoch, and is
allowed on provisional steps only. The **queue** holds what the link package asks for the head while the instance
is detached.

## The rules

Each rule names its lot (see "Lots"). The rules of lot 1 are complete. The rules of lots 2 to 6 are the
corrected text of 21 to 23 December; each is read once more against the code of its day when its lot opens.

### The step and the two numbers

- **TL16. Numbers** (rewritten; lot 1, but "After a correction", which is lot 5).
  **`instance.stepId` is the step of the timeline the model stands on**, and `instance.epoch` its epoch: the
  tick of the logical clock. It moves forward by one at each step that stands, **and it moves back and forward
  with a navigation**: detached on step k, `stepId` reads k. Two instances that hold the same state at the same
  position read the same pair. `instance.position` of the first text is withdrawn: the pair is the position.
  **The pair of the batches** (ruling of the relay, 2026-12-26: "step and epoch in batches and hydration" was
  asked for and shipped in alpha.2, and stays; this paragraph prevails over any sentence below that still says
  otherwise). The pair that Crafter writes in every batch and in the hydration, (`container.epoch`,
  `batchId`), **is the pair of the timeline**, by two rules:
  - **A fork of Ravioli is a fork of Crafter** (lot 2; `API.md`, choice 71, brought back as the Crafter half
    of that lot). `restore`, `reset` and `fork()` open the epoch on the container, which lands on
    (epoch + 1, k), k being the step landed on: the first batch of the epoch carries `forkFrom`, the next step
    is the batch (epoch + 1, k + 1), and a hydration is dated by that pair. So `container.epoch` is
    `instance.epoch`, and `batchId` is `stepId`, after every fork. (Until lot 2, a `restore` leaves the
    container's pair as today: RS5b, A2-B12; `test/restore.test.ts`, T43.)
  - **A step is one batch**, so the two go on together.

  **One case parts them: a navigation step.** It is a batch of the container, which a mirror must be able to
  follow, so it takes the next `id`; it is no step of the timeline. After a navigation, `batchId` runs ahead of
  `stepId`, by one per navigation step, **until the next fork, which lands the container on the step again**
  (a `fork()` made from a step of the past does it at once). This is the local counter of Daniel's sentence,
  "active only then": an instance that never navigates (history off, or on and not used) never has it. While
  it lasts, the step of a batch is told by `history.lastStepBatch` (TL8) and, from lot 3, by the stamp (TL3).
  It is declared: ENTORSE 1.
  **`instance.epoch` does not move at a navigation.** It counts the forks made; looking makes none.
  **A published step is never taken back, read on the pair.** A pair (epoch, step) that is definitive never
  takes a second content. Looking at a step of the past shows the same pair with the same content, so it takes
  nothing back. Writing from a step of the past is a fork: it opens an epoch (`fork()`, lot 2), so the next step
  is (epoch + 1, k + 1) and (epoch, k + 1) keeps its one content. A provisional step may be replaced by a
  correction: that is what provisional means (Daniel's example: 11 to 13 are replaced). Whoever needs "nothing
  changed since" compares the pair, never a step number alone.
  This sentence replaces the one written for Jared on 2026-12-21, "its pair (epoch, step) is never produced
  again" (`~/dev/_perf-ravioli/CONSOLIDATION-JARED.md:285-288`): a pair is read again when the instance looks
  at it, always with its one content. A guard by equality on the pair stays sound: the stale guard, the
  per-step cache, "already there" (G10, G15 of that study). Two of its corollaries stay as written:
  **a held step is not published** (its batch has not left, no hydration and no journal line carry it); its
  number is given back when it is undone, and the next step takes it with another content: this is the one case
  where a number that local readers saw comes again in the same epoch with another content, and it is not an
  exception to the sentence, because that step was never definitive. So **a layer that sends state outside
  takes it from the batches or from the journal, never from a read of the instance**, and, on an instance
  whose history is on, not while `instance.detached` is true ("Who skips what").
  **What "same content" means.** The same wire content (`getSnapshot`, the state of a hydration). Not the same
  objects: a node that a step removed and that a navigation puts back is another object under the same id, and
  an `opaque` field is not given back (`API.md`, AP5).
  **After a correction** (lot 5) the instance ends at the authority's step plus one per replayed proposal that
  stands: 14 in Daniel's example. `container.batchId` went up by one per transaction of the call (18 there): it
  is not the step.
  **Who skips what.** The option `journal` and the reactions never receive a navigation step. A layer that
  publishes from reads of the instance (a hub that sends when `stepId` changes, a commit per step) publishes
  nothing while `instance.detached` is true. A mirror fed by `applyBatch` takes every batch, navigation
  included: it mirrors what the instance shows. A layer that takes the steps of the timeline from the batches
  skips a batch whose `id` is not `instance.history.lastStepBatch` (TL8).

### The setting

- **TL1. `create(input, { history })`** (lot 1). Absent, `false` or 0: off. `true`: 256 steps. A positive safe
  integer: that many. Anything else (a negative number, a fraction, `NaN`, an infinity, a string, `null`, an
  object, a number above the safe integers): `create` throws `INVALID_VALUE`. **Off by default.** The setting is
  read once, in `create`, and is local. The representation container never has a history: it is computed again
  from the model after each navigation (TL10).
- **TL2. Off is the alpha, to the character** (lot 1). Off, Ravioli creates its container with the user's
  `inverse` option as today (`factory.ts:462-468`), subscribes to nothing and keeps nothing. `instance.history`
  is `undefined` and `instance.detached` is `false`. Each call of this contract throws `HISTORY_DISABLED`, whose
  message says to turn `history` on at `create`: `rewindTo` and `fastForward` in lot 1; each later lot adds its
  calls with the same answer.
  **Guards, conditions of the lot.** (G-off-1) on the diff: the step path of an instance that is off has no line
  more than its parent's, or one test of a field fixed at `create`. (G-off-2) against the parent commit, the
  cases of gate G5 of lot R5, at 2 000 and 50 000 nodes: no ratio above 1.05 with disjoint ranges, and the bytes
  allocated per step equal. (G-off-3) the whole suite of the parent commit is green with no test changed.
  **The measure of "on", written before any figure is read.** On against off, same cases: time per step and
  bytes kept per step. (M-on-1) the bytes kept per step are bounded by twice the JSON size of its batch plus a
  constant, never by the size of the model. (M-on-2) the time of a step that writes one root field is at most 2
  times off; above, the lot comes back to the arbiter before it ships. **The measure decides the default**
  (Daniel, 2026-12-21): off until it is read; on by default only if, on every case of gate G5 at 2 000 and
  50 000 nodes, (M-on-3) no case is more than 1.10 times slower on than off with disjoint ranges, (M-on-4) the
  bytes allocated per step stay within 256 + 64 per touched slot, and (M-on-5) the heap after 10 000 steps stays
  bounded by the buffer size, not by the step count. One missed: off stays the default.

### The buffer

- **TL6. A buffer of steps** (lot 1: one path; lot 4: siblings). On, Ravioli creates its container with
  `inverse: true` and subscribes to it, first. `inverse` is container-wide: every listener's batch then carries
  `inverse`, on one object that all listeners share; no listener writes it. A user's `inverse: false` is
  overridden when the history is on.
  **Each step that stands adds an entry**: its step number, its batch (patches and inverse, by reference) and
  the control states after it (the frozen list, by reference). A step stands when its outcome is `stepped`; a
  proposal that is `rejected` or `unchanged`, and a discarded call, add nothing. The entry is added in the root
  transaction of the step, so `history.length`, `history.tip` and `stepId` move in one wake; its batch is
  attached when the batch leaves (at the release of a held step). **A step that is undone or refused at its
  commit leaves the buffer as it was before it**, the entry it pushed out included.
  The path holds at most `size` entries; the oldest leaves first. Under the oldest entry the buffer keeps the
  **base**: the step number and the control states of the state the oldest entry applies on. At creation the
  base is step 0 with the control states of the creation.
  A navigation step adds no entry: Ravioli's listener receives its batch and keeps nothing of it.
  **A `restore` or a `reset` that landed cuts the path**: the buffer is emptied and its base is the landing
  (`history.length` is 0, `oldest` and `tip` are the step landed on). No inverse of the buffer leads from a
  given state to a step of the past. A landing that is refused changes nothing of the buffer.
  Later lots add to an entry what they read: the proposal id (lot 3), the proposal and its parent (lot 4).
- **TL7. No stored snapshot** (lot 1). The only state is the container. A state of the past is never built: the
  container goes to it by the inverses of the buffer and comes back by its patches (TL10). A long rewind writes
  as many steps of inverses as its distance; a stored state that shortens it can come later with no break.
- **TL8. Reads** (lot 1, then one read per lot). `instance.history` is one object for the life of the instance,
  `undefined` when the history is off. In lot 1 it reads:
  - `size`: the setting;
  - `length`: the number of steps the path holds;
  - `oldest`: the lowest step a rewind can reach (the base);
  - `tip`: the step of the head, `oldest + length`;
  - `lastStepBatch`: the `id` of the last batch that the timeline made (a step that stands, or the landing of
    a `restore` or a `reset`), never the batch of a navigation step; `undefined` before the first. Ravioli's
    listener is the first of the container and sets it when the batch arrives, so every listener of the user
    reads it right for the batch it is given. It is a plain read, made in a listener: not an observable.

  `instance.detached` is `true` while `stepId` is not `history.tip`; `false` when the history is off. These
  reads, but `lastStepBatch`, are observable with `instance.container`, as `stepId` is.
  Later: `history.confirmed` and `instance.pending` (lot 4); `history.queued` (lot 5). `history.lastStep` and
  `history.forkBase` of the first text are withdrawn (see the table).

### The detached instance

- **TL10. The container itself is the detached head** (lot 1; Daniel, 2026-12-21). `rewindTo(step)` and
  `fastForward(step?)` (TL11) move the one container of the instance along the path. **A navigation step is one
  root transaction that Ravioli opens**, in which:
  1. the model is written by `applyPatches` (`API.md`, choice 72), **one call per entry crossed**: its
     `inverse`, the newest entry first, to go back; its `patches`, the oldest first, to go forward;
  2. the control states are put to those recorded for the step landed on (the entry's, or the base's);
  3. `stepId` is put to the step landed on, and `detached` follows;
  4. the counter of stale calls moves, as at a jump (RS14).

  One batch leaves, with the net change of the distance crossed, and the observers wake once. When the net change
  is nothing (the steps crossed cancel each other), no batch leaves and `batchId` does not move; `stepId` and
  the readers of what moved still do. There is no `detach` member, no handle, no second container and no
  hydration: the root of the model, and every node that lives through the walk, are the same objects before,
  during and after.
  **One call is one navigation step, as a rule; it is more where Crafter refuses an id added again.** Inside
  one transaction Crafter does not take a node under an id that an earlier write of that transaction removed:
  the id is given back at the commit (`API.md`, AP8; `build.ts:252`, `core.ts:1109-1111`). It happens when the
  steps crossed remove a node and add one again under the same id (an id the application gives itself; the ids
  that Crafter mints are never given twice). The `applyPatches` call of that entry then throws `BAD_PATCH` and
  writes nothing (AP4); Ravioli commits the transaction on the step reached so far (a navigation step that
  lands on that step, with its control states), and goes on in a new transaction that starts with that entry.
  Each of them is a navigation step: its batch, its wake; the states between are states of the path. The end
  of the chain still runs once, after the last one. **An entry that is refused as the first write of its
  transaction is a failure of the navigation**: Ravioli puts the container back on the step the call left, by
  navigation steps the other way, then throws; `container.batchId` is higher, everything else is as before.
  Crafter is not changed for this (Choice 22).
  **A navigation step is a step of the container, not of the timeline.** It examines no proposal: no acceptor,
  no guard is asked and none is bypassed, no proposal id is taken, no record is made (`lastProposal` is the same
  object as before, the option `journal` gets no line), no entry is added, no reaction runs, no next-action
  predicate, no save. The link package never sends it as a step of anybody.
  **The end of the chain runs once after each navigation call**, as after a step that stands (V6, V7): the
  transformation is given the model and the control states of the position, and lands in the representation
  container (`factory.ts:540-549`). With the guards of alpha.6 it is also given `enabled`, read on the control
  states of the position (G11). With the views, the projections follow the navigation step by its changes, as
  for any batch of the model, and land once, by the shared write (`VIEWS.md`, DV20, DV21, DV24): a row whose
  item lives through the walk is the same object, and the date of a flush (DS3) is the position:
  (`instance.epoch`, `instance.stepId`). **DS3 is the text that changes**, on the views' branch, when the two
  meet: it says "`step` being the last batch of the document the flush covers"
  (`VIEWS.md:3172-3173` there), which reads as the count of batches beside an epoch that DS3 itself takes from
  Ravioli. A date names a state, so it is the pair of the timeline; the continuity of a stream is the
  connection's own sequence (DS4), not the date.
  **The instance is busy from the transaction to the end of that landing**, as during a chain. A call made by
  an observer that the navigation woke is judged on the position it finds: detached, it throws
  `DETACHED_READONLY` (TL10b) into that observer; at the tip, it waits its turn and is presented when the
  navigation is over (S7). The errors of the observers and of the landing do not undo the navigation: they are
  told as the errors of the arrival of a `restore` are (S16: `onError`, otherwise `console.error`).
  **A navigation that fails** (an entry refused as the first write of its transaction, or a commit check that
  refuses a transaction): the open transaction is undone, the step, the control states and the counter are
  given back, and the call throws Crafter's error. When it is the first transaction of the call, nothing
  changed at all; after a cut, Ravioli first puts the container back, as said above. The buffer's patches apply on the states they were built on, so this is a fault of the
  application (an object of a `custom` field changed outside an acceptor) or of the engine.
  **The tags of alpha.6 follow the position.** `instance.actions.x.enabled` is a computed on the control states
  (G8, G9): a navigation step puts the control states of the position, so the tag shows what was enabled at that
  step, and its readers are told when the value changes.
  **One instance stands on one position.** Two states of the past shown at once, or a past shown while the
  head goes on, need a second instance, made knowingly.
- **TL10b. Detached is read-only, by Ravioli's own gate** (lot 1). While the instance is detached:
  - a function of `instance.actions` throws a `CrafterError` of code `DETACHED_READONLY` at the head of the
    call, after the check of a computed (S1.1) and before everything else: the action function is not run, no
    record is made, nothing is queued. With alpha.6, `instance.compose(fn)` answers the same and `fn` is not
    run. **The call throws whatever the tag says**, as a call under the lock is `STEP_LOCKED` whatever the tag
    (G10): the tag is the guard on the state shown; `instance.detached` says that the instance is read-only;
  - a proposal that reaches its turn while the instance is detached (the return of an `isAsync` action called
    before the detachment; the places where G4 reads the tag again) is not presented: the promise of the call
    rejects with `DETACHED_READONLY`, and no record is made;
  - `restore` and `reset` throw `DETACHED_READONLY` and change nothing. This refusal is judged before
    `INSTANCE_BUSY` (RS3): a detached instance on which something also runs answers `DETACHED_READONLY`.

  The message names the position and the ways out that the shipped lots give: in lot 1, "this instance is
  detached at (epoch e, step k) and read-only: fastForward() goes back to the head"; lot 2 adds "fork() makes
  this state the head of a new epoch"; lot 4 adds `localFork()`.
  **`instance.container` is the read facade of alpha.2, unchanged** (A2-F1 to A2-F5, `read-container.ts`): its
  write names throw `CONTAINER_READ_ONLY`, attached or detached, and **`applyPatches` joins them** (not in the
  type, not enumerable, a function that throws `CONTAINER_READ_ONLY`). A write straight on a node outside a step
  throws Crafter's `WRITE_OUTSIDE_STEP`, detached or not. The change signal of a `custom` object outside a
  transaction is refused by Crafter since alpha.3 (`owned`, `API.md` choice 74): no write reaches the model of a
  detached instance by any path, and nothing is left to report after the fact.

### Moving

Instance calls, as `restore` and `reset`: never proposals, synchronous, never queued, never held.

- **TL11. `rewindTo(step)` and `fastForward(step?)`** (lot 1). Judged in this order, and a refusal changes
  nothing:
  1. the history is off: `HISTORY_DISABLED`;
  2. called from the function of a computed: `TRANSACTION_IN_COMPUTED` (as `restore`: `factory.ts:1047-1051`);
  3. the instance is busy (a chain runs, a step is held, observers wake, a transaction is open:
     `factory.ts:1056`): `INSTANCE_BUSY` (RS3). So a detachment begins only when nothing runs, and nothing
     starts while the instance is detached;
  4. the argument is not a non-negative safe integer: `INVALID_VALUE`. `fastForward()` with no argument, or
     with `undefined`, goes to the tip; `rewindTo()` with none is `INVALID_VALUE`;
  5. the wrong way: `rewindTo` above `stepId`, `fastForward` below `stepId`: `INVALID_VALUE`, the message
     naming the other call;
  6. out of the path: `rewindTo` below `history.oldest`, `fastForward` above `history.tip`: `OUT_OF_BUFFER`;
  7. the step the instance stands on: nothing happens. No transaction, no batch, no wake, no landing, and the
     counter of stale calls does not move.

  Otherwise one navigation step whatever the distance, as a rule (TL10 says where it is more). The entries
  above the position stay: they are the branch ahead. A view that shows each step asks one step per call.
  **Arriving at the tip is the return to the head**: `detached` is `false` and the instance takes actions
  again. (From lot 5 the queue is then emptied: TL10c.)
- **TL11, continued: `fork()`** (lot 2). The authority's fork on the spot, in place: the position the instance
  stands on becomes the head of a new epoch. It is `restore` of the state the instance shows, without the copy
  and the reconcile: one root transaction that writes no node; `instance.epoch` is one more, `stepId` stays;
  the branch ahead is dropped, **the path below is kept**; the instance is attached; `lastProposal` is
  `undefined` (RS8); the counter of stale calls moves (RS14); the arrival is replayed as after a `restore`
  (RS10), with the control states recorded for the position and, as previous control states, those recorded for
  the step before it (none when the buffer no longer holds it). Allowed on any position of the path, at the tip
  too. Refusals: as TL11, steps 1 to 3. **It is Crafter's `fork` with nothing to write** (choice 71,
  `container.fork(fn, { step })`): the container lands on (epoch + 1, `stepId`), and **the fork batch leaves,
  with no patch and with `forkFrom`**, so a `fork()` is on the wire and what follows the instance learns the
  new epoch from the batch. `restore` and `reset` open their epoch the same way from this lot on (RV1 of the
  epochs contract): the batch of their landing is the fork batch, and a jump that changes nothing sends one
  (T43, T45 and T64 of `test/restore.test.ts` are read again with the lot).
  A later rewind may cross the step of a fork in place: it is looking. `instance.epoch` does not move (TL16).
- **TL11, continued: `localFork(batch?)`** (lot 4). It makes the position the instance stands on the head, with
  no epoch: the branch ahead is left and the instance is attached. Without a batch it writes nothing. With the
  batch of another node it writes its patches as the next step, by `applyPatches`, in a step transaction of
  Ravioli; at the tip it simply adds a step. **Never on a definitive step that has a next step**: below
  `confirmed`, or anywhere below the tip on an instance whose `confirmed` is `undefined` (it follows nobody, so
  each of its steps is definitive): `OUT_OF_BUFFER`, nothing changed, the message naming `fork()`. Asked while
  the queue holds a request, `localFork` and `fork` throw `INSTANCE_BUSY`.

### What a step carries (lot 3)

- **TL3. The stamp, in a root model that Ravioli declares.** On, Ravioli gives Crafter a root model of its own,
  declared with Crafter's public constructors around the user's schema: `model` (the user's model, a node field)
  and `stamp` (one `frozen` field). `instance.model` is the node of the field `model`. Ravioli writes `stamp` in
  the root transaction of every step, by one `replace` patch:
  `{ step, origin, n, from, on: { epoch, step } }`. `step` is the step of the timeline the state is on, so a
  hydration carries its position (its epoch is the hydration's own, "The pair of the batches") and a
  navigation puts it back with the rest (the stamp is in the inverses).
  `origin` and `n` are the `proposalId` of the proposal (A2-P1). `from` is `'action'`, `'reaction'`, or
  `'fork'` for a landing. `on` is the position the step was made on: for a proposal, the position it was
  proposed on (the logical time); for a fork, its base. At creation:
  `{ step: 0, origin: null, n: null, from: null, on: null }`. No wall clock and no random value.
  **Consequences, on an instance whose history is on:** an accepted proposal always changes the state, so the
  outcome `unchanged` no longer occurs; every path of a patch of the model starts with `/model`; the state of a
  hydration is `{ $id, model, stamp }`; an instance whose history is on and one whose history is off apply
  neither the batches nor the hydration of the other. **Lots 1 and 2 ship without the stamp**: until lot 3 the
  wire of an instance whose history is on is the alpha's, and it changes at lot 3. No test of lots 1 and 2 pins
  that wire, and the release notes of every version that ships them say so.
  `factory.historySchema` gives the root model, for a mirror of such an instance (a Crafter container made from
  `getHydration()` and fed by `subscribe`: A2-F7).
- **TL4. Proposals are identified: alpha.2's `proposalId`.** `{ origin, n }`: `origin` is the option `origin` of
  `create` (A2-P2), `n` counts the proposals examined, from 1 (`factory.ts:1376-1383`). Ravioli builds no
  incarnation. With the history on, the root transaction of the step takes the key `<origin>.<n>`, so a replay
  of the proposal mints the ids it minted, and the stamp carries the id and `on`.
- **TL5. Acceptors are deterministic**: the rule is alpha.2's (A2-D1 to A2-D5). **In a replay the acceptors run,
  and the guards are asked** (lot 5): see TL12.

### Predicting (lot 4)

- **TL8, continued.** `history.confirmed`: the last step the link package said the authority agrees on;
  `undefined` on an instance that follows nobody. `instance.pending`: the pending proposals, oldest first, each
  `{ id, on, proposal, actions }` (`actions`: for each part, the names of the actions it came through, kept as
  data: the marks of alpha.6 are not). `confirm(step)` moves `confirmed` up and nothing else.
  **The "provisional" mark, and its switch** (Daniel, 2026-12-22: accepted on condition that it can be
  switched off). `instance.provisional` is an observable boolean: `true` while the step the instance stands
  on is above `confirmed`; always `false` on an instance that follows nobody. `create(input, { provisional:
  false })` switches it off: the read is then always `false` and Ravioli computes nothing for it. The mark is
  a read for the application and its views; no rule of this contract depends on it (the bounds of `localFork`
  and `correct` read `confirmed`). These calls need
  `checkProposals: true` at `create` (CP5): a kept proposal must be plain data; without it they throw
  `INVALID_VALUE`, naming the option.
- **TL6, continued.** Two entries on one position (the predicted step and the winner's) are siblings, told
  apart by their proposal id. A branch that the path left is dropped at the end of the call that left it.
- **TL9. `instance.history.compareTo(fromStep, patches)`** answers "is my step after `fromStep` the one these
  patches make?". It reads the entry of the path at `fromStep + 1` and compares its patches with the given ones,
  value by value, the stamp with them. It returns `{ from, equal, mine, theirs }` and writes nothing. `fromStep`
  out of the path: `OUT_OF_BUFFER`. ("In the representation": "Reading of the grid", 3.)

### The correction (lot 5)

- **TL10c. The queue: what arrives for the head waits.** While the instance is detached, the calls by which the
  link package gives it the news of the head (`correct`, `confirm`) write nothing: Ravioli keeps each request in
  the order of arrival and returns; `history.queued` counts them. A correction asked while detached is queued,
  never forced. The queue holds at most `size` requests; one more throws `OUT_OF_BUFFER`. It is emptied at the
  return to the head, each request run as the call it was. A request refused at its turn has no caller: its
  error is told by S16, it is dropped, and the next one runs.
- **TL12. `correct({ from, batches?, proposals?, drop? })` is a rewind, a write and a replay, in order**, asked
  by the link package and never decided by Ravioli: `rewindTo(from)`; each batch of the authority written as a
  step (as `localFork(batch)`), or each proposal of another node examined in its place; then the pending
  proposals presented again, in their order, those named in `drop` left out. `from` below `confirmed`:
  `OUT_OF_BUFFER`. A replayed step is an ordinary step: its transaction, its batch, its entry, its wake.
  **The guards at a replay** (« aucune action ne doit bypasser les gardes »; G4, G6). A batch of the authority
  examines no proposal: the authority judged it. A proposal that is examined again, a pending one or another
  node's, is judged at its turn as alpha.6 judges a proposal that arrives later: for each part, the tag of each
  action it came through (`pending[i].actions`) is read on the control states of the corrected state; a part
  whose action is disabled is `rejected`, `UNAUTHORIZED`. The action function is not run again: the proposal is
  the recorded one. A pending proposal that the corrected state refuses, by a guard or by an acceptor, leaves
  `pending`.
  During the call Ravioli silences what is its own: reactions, the next-action predicate, the option `journal`,
  saves. An observer placed straight on the model sees every step of the call.
  **A step of the call that fails**: Ravioli puts the container back on the tip it left, by one navigation
  step, then throws. The position, the path, the pending proposals and `confirmed` are as before; `stepId` is as
  before; `container.batchId` is higher.
  `correct` moves `confirmed` to the step of the last batch of the authority it wrote.
- **TL13. The view follows the corrected path.** `create(input, { trajectory })`: `'walk'` (the default when
  the history is on): the rewind of a correction is made one step per transaction and the end of the chain runs
  after every step of the call; `'jump'`: one transaction for the rewind and one landing at the end. With the
  views, each landing is the shared write of DV21. `trajectory` changes nothing to navigation.
- **TL14. The first proposal examined for a step wins it.** Unchanged.
- **TL15. "First" is by arrival, never by the time a proposal claims.** Unchanged; a proposal id already on the
  path is not examined twice (`DUPLICATE_ACTION`).

### A fork received, a node made from a hydration (lot 6)

- **TL17. What a fork does to an instance whose history is on**, made here or received. The position is
  (epoch + 1, k). In place, the path below is kept and the branch ahead is dropped; not in place, the path is
  cut (TL6). `confirmed` is k when the fork was received. Nothing local is written below the step of the last
  fork: `localFork` and a `correct` whose first batch is not a fork never start below it (`OUT_OF_BUFFER`). A
  fork takes no proposal id; **its stamp is `{ step: k, origin: null, n: null, from: 'fork', on: base }`**, and its batch
  carries the new epoch and `forkFrom`, so the batch says that it is a fork and on which position it applies, alike on every node. The
  pending proposals stay pending after a fork made here; after a fork received they are replayed.
- **TL18. Receiving the authority's fork: `correct`, the fork batch first.** The fork batch is given as
  the authority's container built it: it carries the new epoch and `forkFrom` (choice 71). Ravioli reads the
  position of its base in its stamp (`on`); `from`,
  when given, must name the same step (`INVALID_VALUE`). In order: the rewind to the base (it may be below
  `confirmed`: this is the fork that only the authority makes); the fork: one call of Crafter's `fork`
  on the node's own container, with `{ step: batch.id }`, in which the patches of the batch are written by
  `applyPatches`; the control states of the landing, those the request gives (`controlStates`, taken as
  `restore` takes them, RS4), else those recorded when the fork is in place, else computed as at creation; the
  batches that follow; the pending proposals replayed on the new epoch (TL12). The container of the
  node lands on the pair of the authority's fork batch: every node reads the same pair after a fork.
  Refusals, judged before anything is written: a fork batch that is not the first of `batches`
  (`INVALID_VALUE`); a fork batch whose `epoch` is not `instance.epoch` + 1, or whose base epoch is not
  `instance.epoch`, and an ordinary batch whose `epoch` is not the epoch at its turn (`BATCH_GAP`, raised by
  Ravioli); a base above the tip or at or above the step of a pending proposal (`BATCH_GAP`); a base below
  `oldest` (`OUT_OF_BUFFER`).
- **TL19. Attached, detached, and with the history off.** Attached, TL18 runs at once. Detached, the fork batch
  is queued as any correction (TL10c). An instance whose history is off follows nobody; what follows it is a
  Crafter container made from its hydration (A2-F7), which follows a `restore` by its fork batch. **A new node
  made from a hydration**: `create(undefined, { hydration, controlStates?, history })`, with the history on;
  its position is (the epoch of the hydration, the step of the stamp), its buffer is empty and its base is that step; its control states are those
  given (taken as `restore` takes them), else computed as at creation.

## Corrections since 2026-12-23

| Old clause | New text | Reason (today's code) |
|---|---|---|
| TL8, TL16, F1: "`stepId` and `epoch` read the pair of the container: they never go down; `position` is the only one that goes back" | `stepId` is the step of the timeline and moves with a navigation; `position` is withdrawn; `container.batchId` is the count of batches (TL16) | Daniel, 2026-12-22 14:27, after F1 was committed (`c3eb2e6`); its status: "Reading of the grid", 1. Today's code is a precedent for the number alone: `stepId` is Ravioli's own value and a `restore` puts it back (`run-state.ts:30`, `:45`, `:79`; `factory.ts:551`; `test/restore.test.ts:76-77`, T43), **in a new epoch** (`run-state.ts:82`). That a pair is read again in the same epoch, at a navigation, has no precedent in the code: it is new with this contract |
| TL10: "the pair of the container goes up by one, so `stepId` does" | `batchId` goes up by one; `stepId` is the step landed on | Same |
| TL16: "its pair is never produced again: undoing a published step is a new step" | A definitive pair never takes a second content; looking shows the same pair with the same content; writing from the past opens an epoch; the two corollaries on a held step stay | Same; Daniel, 2026-12-20 (restore to 90 is (1, 90)); `CONSOLIDATION-JARED.md:285-296` |
| `VIEWS.md` DS3 (views' branch): "`step` being the last batch of the document the flush covers" | The date is (`instance.epoch`, `instance.stepId`) | DS3 already takes Ravioli's epoch; a date names a state (TL10) |
| A2-B12: "Making them one pair again is the fork of Crafter" | Stands: Crafter's fork makes them one pair again, at lot 2; a navigation parts the step from the `id` until the next fork | Rewritten in `RAVIOLI-NEXT.md` of this branch (TL16; ENTORSE 1) |
| TL10, TL11: "one transaction (one batch, one wake) whatever the distance" | As a rule; one more navigation step where an id is added again | `build.ts:252`; `core.ts:1109-1111`, `:1161-1165`; `API.md`, AP8 |
| TL12, TL18: after a failed step "`stepId` is higher" | `stepId` is as before; `container.batchId` is higher | Same |
| TL8: `history.lastStep` `{ epoch, stepId }` | `history.lastStepBatch`: a batch `id`, lot 1 | After a navigation the `id` of a batch is not the step (TL16); without it a listener of lot 1 cannot tell a navigation batch from a step |
| TL8: reads `size, length, oldest, confirmed, queued, lastStep, forkBase` in one lot | Lot 1 reads `size`, `length`, `oldest`, `tip`, `lastStepBatch`; the others come with their lot; `tip` is new | Without `position`, a view needs the step of the head while detached |
| TL2: seven members throw `HISTORY_DISABLED` | The calls of the shipped lots do; lot 1: `rewindTo`, `fastForward` | `CreateOptions` and the instance have none today: `factory.ts:54-68`, `:104-129` |
| Status paragraph: "creates its container with the user's `inverse` option (`factory.ts:56`, `412-413`)" | `factory.ts:65`, `:462-468` | The file moved |
| TL2, G-off-3: "the batches, the outcomes and the hydration equal the parent's on the replay suite" | The suite of the parent commit is green with no test changed | `packages/ravioli-next/test` has no replay folder |
| TL6: "Ravioli's listener adds an entry"; a `restore` in place keeps the path | The entry is added in the transaction of the step, its batch attached when it leaves; an undone step leaves the buffer as before; every `restore` and `reset` cuts the path | A held step shows `stepId` before its batch leaves (`factory.ts:1389`; `run-state.ts:101-105`); `fork()` is the call that keeps the path |
| TL10: "written through `applyPatches`" in one list | One `applyPatches` call per entry, in one transaction | A list that adds and removes one id is refused: `apply.ts:72-73`, `:235`, `:248`, `:309`, `:314`; `API.md`, AP8 |
| TL10: "the transformation runs … given no outcome" | It is given the model, the control states, and `enabled` with alpha.6; with the views the projections land by the shared write | `factory.ts:91-94`, `:540-549`; G11; `VIEWS.md` DV20, DV21, DV24 |
| TL10: nothing on guards | The tags follow the position; a detached call throws whatever the tag | G8 to G10 (`GUARDS-CONTRACT.md:118-131`) |
| TL10b: write names throw `DETACHED_READONLY` or `WRITE_OUTSIDE_STEP`; members `forkFrom`, `origin`, `fork`, `opener` | They throw `CONTAINER_READ_ONLY`, attached or detached; `applyPatches` joins the refused names; the members are today's | `read-container.ts:10-29`, `:32-42`; `factory.ts:469` |
| TL10b, D53: "the change signal of a `custom` object … Ravioli's listener tells an error" | Withdrawn: Crafter refuses the signal before the write | `owned: true`, `factory.ts:468`; `API.md` choice 74 (OW4) |
| TL10b: an `isAsync` proposal resolved while detached | Any proposal that reaches its turn while detached is not presented (the places of G4) | An action function may itself navigate: no lock covers it (`factory.ts:657-695`, `:698-711`) |
| TL11: `rewindTo(step)`, `fastForward(step?)` with one refusal each | The seven judgments of TL11, in order | `restore` judges in that order: `factory.ts:1054-1068` |
| TL11: `fork()` is "Crafter's `fork` (RV1)" | Stands, at lot 2, where Crafter's `fork` is built; `restore` and `reset` use it from then on | Crafter has no `fork` today, and Ravioli counts its epoch itself: `run-state.ts:29`, `:82` |
| TL11, TL12: `localFork` and `correct` "never below `confirmed`"; `confirmed` `undefined` checks nothing | With `confirmed` `undefined` every step is definitive: no local fork below the tip | With `stepId` the tick, a local fork there would give a published pair a second content |
| TL3: stamp `{ step, origin, n, from, on }`; a landing writes its `step` only | The stamp stands; a landing also writes `from: 'fork'` and, in `on`, its base; lot 3 | The base of a fork must be a position of the timeline, and the batch's own `base` is a count |
| TL4: `id`, origin `<name>#<incarnation>`, `n` from 0 | `proposalId`, the option `origin`, `n` from 1, no incarnation | A2-P1, A2-P2 (`RAVIOLI-NEXT.md:1795-1814`); `factory.ts:467`, `:1376`, `:1383` |
| TL5: the determinism rule; "in a replay … no `isAllowed`" | The rule is A2-D1 to A2-D5; at a replay the guards are asked on the corrected state | `RAVIOLI-NEXT.md:1924-1941`; Daniel, 2026-12-25 / 26; G4, G6 |
| TL8: `pending` entries `{ id, on, proposal }` | `{ id, on, proposal, actions }`; needs `checkProposals: true` | A mark of alpha.6 is not data (G5, C44); CP5 (`RAVIOLI-NEXT.md:2268`) |
| TL9: `instance.representation.compareTo` | `instance.history.compareTo` | The representation is the user's own shape: `factory.ts:84-86` (V3 to V5) |
| TL13: "a representation declares `trajectory`" | An option of `create` | One landing per chain for all transformations and projections (DV21) |
| TL17: `history.forkBase`; `container.forkFrom` | `forkBase` is withdrawn: the stamp of the fork says its base; `container.forkFrom` comes with choice 71, at lot 2 | One place for the base, read alike on every node |
| TL18: the fork batch "as the authority's container built it (it carries `forkFrom`)"; Crafter's `fork` with `{ step }` | Stands; the position of the base is read in the stamp | Same |
| TL19: `create({ hydration })`, `factory.historySchema` assumed | Both are members to add: lot 3 (`historySchema`) and lot 6 (`create` with a hydration) | A2-F7: neither exists (`RAVIOLI-NEXT.md:1736`) |
| `API.md` choice 71 (`fork`, the fork batch, `opener`; EP1 to EP22, WO1 to WO7) | Brought back as the Crafter half of lot 2, less `opener`; read again against today's code when the lot opens (Finding 6) | The relay's ruling of 2026-12-26; `opener` is replaced by `owned` and the facade (choice 74; A2-F) |
| `API.md` choice 72: AP1 "in `fork`"; AP6; no word on several calls; AP4 leaves the nodes born in the call to the commit | `fork` removed; the free owner has `writeStep` on the views branch; AP8 added; AP4 judges the nodes born in the call | `API.md` of this branch, choice 72 |

## ENTORSES (real departures from the grid)

1. **After a navigation, the `id` of a batch is not the step, and a second public number shows.** The grid:
   "step and epoch in batches and hydration" (Daniel's go for the epochs contract in Crafter, 2026-12-21
   evening, `CRAFTER-PLAN.md:1281`; alpha.2, point 2), and "one public number only, the step with its epoch"
   (2026-12-22). The contract is brought back to both (TL16, "The pair of the batches": Crafter's `fork`
   returns with lot 2, so the epoch of a batch is the epoch of the timeline, and its `id` is the step), **but
   for one case**: a navigation step is a batch that a mirror must follow, so it takes an `id`, and from then
   on `batchId`, and the `id` of every batch, run ahead of `stepId` until the next fork lands the container on
   the step again. A correction (lot 5) rewinds, so it counts: a node that predicts and is corrected stays
   ahead until a fork. While it lasts, `instance.container.batchId` is a second public number, and the step
   of a batch is read by `history.lastStepBatch` and, from lot 3, in the stamp. *Why it is left: the step goes
   back and forward with time travel and no pair of a Crafter container goes back; Daniel's own sentence
   allows "a local counter, active only then"; an instance that never navigates never has it.* Removing it
   needs a batch that takes no number, which a mirror could not check: not proposed.
   Two smaller parts of the same order are also left out, and said here: **the read of who opened a root
   transaction (`opener`) is not built**, because since Daniel's order of 2026-12-23 (`owned`) nobody but the
   owner opens one; and **in lot 1 alone, before Crafter's fork, a `restore` leaves the container's pair as
   the alpha does** (A2-B12).

No other. The return of `stepId` to the step of the timeline is not one: it is Daniel's correction of
2026-12-22 ("Reading of the grid", 1). `compareTo` is not one ("Reading of the grid", 3).

## Findings (points the grid cannot decide)

1. **Two public numbers part at a navigation**: `instance.stepId` (the tick) and `instance.container.batchId`.
   It is ENTORSE 1 ("Reading of the grid", 2). The documentation of the facade must say that `batchId` is the
   step until a navigation, and runs ahead after it until the next fork.
2. **"Same pair, same content" is the wire content, not the objects** (TL16, AP5): a node put back is another
   object, an `opaque` field is not given back, a `custom` field keeps its current object, hydrated.
3. **On a node that predicts, a pair above `confirmed` is provisional**: a guard by equality on the pair, on
   such a node, can pass across a correction that replaced the step. It concerns lots 4 and 5 and the link's
   contract, not lot 1.
4. **Lots 1 and 2 ship `history` without the stamp**: the wire of an instance whose history is on changes at
   lot 3, and `unchanged` stops occurring there. Stated in TL3; to repeat in the release notes.
5. **`fork()` replays the arrival** (RS10), so a reaction that saves runs again on the state of the past. It
   is what `restore` does; whether an "undo" of an application wants it is the application's.
6. **Crafter's choice 71 is to read again before lot 2.** Its contract and its 62 tests are on the branch
   `feature/crafter-epoques` (`412ca9c`), written before the step became the tick and before `owned`. What
   lot 2 takes of it: the fork that opens an epoch at a step, `forkFrom` on the first batch of an epoch, the
   dated hydration, the pairs judged by `applyBatch`; not `opener`. The ids minted after a jump
   (`o:<epoch>.<step>:<rank>`) are to check against a container whose `batchId` ran ahead. No code depends on
   it today (`packages/crafter/test/named/epoch-format.test.ts:237-239` only passes a `forkFrom` through).
7. **Inside one transaction Crafter does not take back an id it removed** (settled by reading:
   `apply.ts:72-73`, `build.ts:252`, `core.ts:1109-1111`, `:1161-1165`). A navigation over "remove X" then
   "add a node under the id of X", back or forward, is therefore two navigation steps (TL10). Making it one is
   a change of the kernel's index of ids and of what one net change may hold (the emitter never writes "removed
   and added again": `apply.ts:235`); it is not asked of lot 1 (Choice 22).
8. **In lot 1 a listener of the batches does not learn the epoch of a `restore`** (as in the alpha today:
   A2-B12). From lot 2 every fork is on the wire: the fork batch carries the new epoch and `forkFrom`, also
   when it has no patch.
9. **Jared's hub publishes from a read of `stepId`** (`reaction(() => source.stepId, flush)`,
   `apps/conception/src/live/hub.ts:114-115`; G13 of `CONSOLIDATION-JARED.md`). On an instance whose history is
   on, a navigation moves `stepId`: such a hub would send the past as news, with a `step` that goes down. It
   must publish nothing while `instance.detached` is true, or take its steps from the batches with
   `lastStepBatch`: work on the consumer, before an SI turns `history` on. Jared runs Ravioli 1.7 and is not
   exposed today.
10. **The trace by journal lines.** In lot 1 it stays continuous: actions run at the tip only, and the tip
    holds the same content after a walk. At a `fork()` (lot 2) the state changes with no journal line, as at a
    `restore` today (RS8): the continuity that G8 of the Jared study asks (`après(i) = avant(i+1)`) is lost
    there unless the trace reads `instance.epoch` or the jump is given a line. Left to lot 2.

## Choices (each open point, decided, with its reason)

1. `stepId` moves with a navigation; `position` is withdrawn. *Daniel's correction of 2026-12-22; one name for
   one thing.*
2. `history.tip` is added. *A view that walks needs the step of the head; deriving it from two reads rests on
   a rule the user should not have to know.*
3. `instance.epoch` does not move at a navigation. *It counts the forks made.*
4. Two calls, each one way: `rewindTo` goes back, `fastForward` goes forward; the wrong way is `INVALID_VALUE`.
   *Daniel's two words; `OUT_OF_BUFFER` keeps one meaning: the path does not hold that step.*
5. The entry is added in the transaction of the step. *`length`, `tip` and `stepId` move in one wake, and
   `detached` never reads `true` during a held step.*
6. Every `restore` and `reset` cuts the path, also one that gives the state the instance has. *One rule;
   `fork()` is the call that keeps the path.*
7. `restore` and `reset` stay refused while detached. *Point 6 of the grid: a detached head is read-only; the
   ways out are named.*
8. A detached call throws whatever the tag; the tag stays the guard on the state shown. *G8 defines the tag by
   the guard; G10 already has the lock as the case where the call does not follow it; one observable,
   `detached`, says read-only.*
9. A navigation step asks no guard. *It examines no proposal: nothing is accepted, so nothing is bypassed.*
10. A replayed proposal is judged by the guards on the corrected state, from the action names kept with it.
    *Daniel's rule of 2026-12-25 / 26; G4 and G6 already judge a proposal where it arrives.*
11. Errors of observers and of the landing after a navigation go to `onError`, as at the arrival of a `restore`.
    *The navigation stands; the call has returned what it had to do.*
12. Lot 1 before the stamp. *The smallest lot that a developer can use; the stamp serves a node that is
    followed, which lot 1 is not.*
13. The epoch of the timeline is the epoch of Crafter's batches: a fork of Ravioli is a fork of Crafter, from
    lot 2 (rewritten on the relay's ruling of 2026-12-26; the first text put the epoch in the stamp alone).
    *Daniel: "step and epoch in batches and hydration", asked on 2026-12-21 and shipped as a format in alpha.2.*
14. A fork writes its base in the stamp (`on`); `forkBase` is withdrawn. *Every node reads the same in the
    batch; the link has nothing to read on the authority.*
15. No incarnation in the origin. *A2-P2 fixes the origin at `create` and `n` never restarts in an instance; a
    new instance takes a new origin from whoever creates it.*
16. `history` alone never turns `checkProposals` on; the calls that keep proposals require it. *CP1: the
    option is the developer's, read once.*
17. `trajectory` is an option of `create`. *One landing per chain for the whole instance (DV21).*
18. With `confirmed` `undefined`, no local fork below the tip. *An instance that follows nobody is its own
    authority: each of its steps is definitive.* **Validated by Daniel (2026-12-26, "Ok pour fork")**: writing
    from a step of the past on a stand-alone instance is the explicit `fork()`.
19. `applyPatches` is a refused name of the facade. *Every write name of the Crafter container answers
    `CONTAINER_READ_ONLY` with the way to do it.*
20. The control states of a node made from a hydration are given, or computed as at creation. *The rule of
    `restore` (RS4); no new rule.*
21. `history.lastStepBatch` comes with lot 1. *A listener must tell a navigation batch from a step as soon as
    navigation exists; it is one number.*
22. No change of Crafter's kernel for an id removed and added again: Ravioli cuts its navigation there.
    *Crafter stays atomic and lot 1 pays nothing in the kernel ("not used, not paid"); the case needs ids that
    the application gives twice; the cost is one batch and one wake more, on a state of the path.*
23. The date of a flush is the pair of the timeline; DS3 is reworded on the views' branch. *A date names a
    state; DS3 already takes Ravioli's epoch.*
24. What is left of the departure from "step and epoch in batches" (the `id` of a batch after a navigation) is
    reported as ENTORSE 1, not as a finding. *Daniel asked for it and never withdrew it.*
25. A list given to `applyPatches` is judged for the nodes born in it, by the call (`API.md`, AP4). *From lot 4
    the member writes batches that come from another node; a list is one whole, as a batch is.*
26. The "provisional" mark is one observable read, `instance.provisional`, switched off by an option of
    `create`. *Daniel's condition: it can be switched off; a read that no rule depends on can be.*
27. Crafter's `fork` returns with lot 2, not with lot 1. *Lot 1 makes no fork; the smallest lot stays the
    smallest.*
28. The points Daniel never decided are decided here as the others, and listed at the end of this file, to
    show him.

## Lots

In order. Each lot is tested and shipped alone; none is started before the one before it is green.

| Lot | Scope | Clauses | Needs from Crafter | Test files |
|---|---|---|---|---|
| **1. Looking at the past** | C72: `container.applyPatches`. Then Ravioli: the option `history`; the buffer on one path; `instance.history` (`size`, `length`, `oldest`, `tip`, `lastStepBatch`); `instance.detached`; `rewindTo`, `fastForward`; the read-only gate; `restore` and `reset` cut the path; the guards G-off and the measures M-on | `API.md` AP1 to AP8; TL1, TL2, TL6 (one path), TL7, TL8 (five reads), TL10, TL10b, TL11 (the two calls), TL16 (but "After a correction") | `applyPatches` (choice 72) | Crafter: `test/named/apply-patches.test.ts`, `test/types/apply-patches.ts`, `test/replay/apply-patches-replay.test.ts`. Ravioli: `test/history-rig.ts`, `test/history-option.test.ts`, `test/history-off.test.ts`, `test/history-rewind.test.ts`, `test/history-detach.test.ts`, `test/history-representation.test.ts`, `test/history-walk.test.ts`, `test/types/history.ts`, `test/history-guards.test.ts` (on the alpha.6 guards, merged) |
| **2. Writing from the past** | C71: Crafter's `fork`, read again (Finding 6). Then Ravioli: `restore`, `reset` and `fork()` open their epoch on the container, so the pair of the batches is the pair of the timeline; `fork()` in place; the path across a fork in place (Finding 10) | TL11 (`fork`), TL16 (the pair of the batches), TL17 (made here, in place); RV1 to RV3 of the epochs contract | `fork`, `forkFrom`, the dated hydration (choice 71, on `feature/crafter-epoques`, less `opener`) | Crafter: those of choice 71 that stand after the reading. Ravioli: `test/history-fork.test.ts`, `test/types/history-fork.ts`; T43, T45, T64 of `test/restore.test.ts` read again |
| **3. The stamp** | The root model `{ model, stamp }`; the key of the step transaction; `factory.historySchema`; no `unchanged` | TL3, TL4 | nothing (public constructors, `frozen`, the transaction key) | `test/history-stamp.test.ts`, `test/history-mirror.test.ts`, `test/types/history-stamp.ts` |
| **4. Predicting** | `history.confirmed`, `confirm`, `instance.pending`, sibling entries, `history.compareTo`, `localFork` | TL6 (siblings), TL8, TL9, TL11 (`localFork`) | nothing | `test/history-pending.test.ts`, `test/history-compare.test.ts`, `test/history-local-fork.test.ts` |
| **5. The correction** | `correct`, the queue, `trajectory`, the race, `DUPLICATE_ACTION`, the guards at a replay; needs alpha.6 | TL5, TL10c, TL12 to TL15, TL16 (after a correction) | nothing | `test/history-correct.test.ts`, `test/history-queue.test.ts`, `test/history-trajectory.test.ts`, `test/history-replay-guards.test.ts`, `test/history-correct-walk.test.ts` |
| **6. A fork received, a new node** | The fork batch through `correct`; `create` with a hydration | TL17 (received), TL18, TL19 | nothing | `test/history-fork-batch.test.ts`, `test/history-hydration.test.ts` |

The link package comes after lot 6 and holds policy only. When the views are on `dev`, three tests join lot 1
or the views' lot, whichever lands second (`test/history-views.test.ts`): a projection follows a navigation by
its changes and lands once per call; a row whose item lives through the walk is the same object; the date of a
projection is the position.

**Bench cases to add with lot 1**: `step, history on`, `rewindTo d1`, `rewindTo d64`, `walk d3 back and
forward`, at 2 000 and 50 000 nodes; `applyPatches root field` beside `applyBatch root field` (AP-G2).

## Lot 1: the tests to write

A test author who is not the author of the code; committed alone, before the code; red by construction.
**Crafter first**: the 21 tests of `API.md`, choice 72 ("Tests to write"; committed as `2a04297`, of which
tests 15, 18 and 20 change with the arbitration of 2026-12-26). **Then Ravioli: 52 tests**, below (48 on `dev`
as it is, 4 that need alpha.6; H46 was amended and H51 and H52 added by that arbitration). Each title starts
with its number and the clauses it pins, as `T43 [RS5]` does in `test/restore.test.ts`.

**The rig, `test/history-rig.ts`.** It imports `./r5-rig` and adds nothing to the engine:
- `hist(history, base = boardBase(), input = boardInput(), options = {})`: `build(base, input, { history,
  ...options })`; it returns the `Run` (`f`, `journal`).
- `counts(f, n)`: awaits `f.actions.setCount(i)` for i from 1 to n, and returns the snapshots
  `[s0, s1, …, sn]` (`getSnapshot(f.model)` before the first and after each).
- `code(call)`: `thrown(call)?.code`.
- `unmoved(f, call)`: runs `call`, and expects that `getSnapshot(f.model)`, `f.stepId`, `f.epoch`,
  `f.container.batchId`, `f.history.length`, `f.history.oldest`, `f.history.tip` and `f.detached` are what they
  were before it.

The board is `boardBase()`: `POSITIVE` is count > 0, `BIG` is count > 5. `sorted` sorts a list of names.
**No test compares a batch, a path of a patch or the state of a hydration of an instance whose history is on
with a literal** (TL3): states are compared by `getSnapshot`, and a hydration with another hydration only.

**`test/history-option.test.ts`**
- H1 [TL1, TL2] created with no option: `f.history` is `undefined`, `f.detached` is `false`.
- H2 [TL1] `history: false` and `history: 0`: as H1.
- H3 [TL1, TL8] `history: true`: `f.history.size` is 256; `history: 3`: 3; `f.history` is the same object at
  two reads.
- H4 [TL1] `create` throws `INVALID_VALUE` for each of `-1`, `1.5`, `NaN`, `Infinity`, `'10'`, `null`, `{}`,
  `2 ** 53`.
- H5 [TL8] `history: 4`, at creation: `size` 4, `length` 0, `oldest` 0, `tip` 0; `stepId` 0; `detached`
  `false`.
- H6 [TL6, TL8] `history: 5`, three steps: `length` 3, `oldest` 0, `tip` 3, `stepId` 3.
- H7 [TL6] `history: 2`, five steps: `length` 2, `oldest` 3, `tip` 5.
- H8 [TL6] a rejected proposal (`f.actions.never()`) and an unchanged one (`setCount(0)` on a count of 0) add
  nothing: `length`, `tip` and `stepId` are unmoved.
- H9 [TL8] the reads are observable. An `onModel` reader of `length` and `tip` runs once more per step. With
  `history: 1`, a reader of `oldest` alone has run once after the first step and twice after the second.
- H10 [TL6] on: every batch that a subscriber of `f.container` receives has an array `inverse`, also when
  `create` was given `inverse: false`.
- H11 [TL6] a `restore` cuts the path. Three steps; `given = nowOf(f, { outcome: f.lastProposal })` taken
  after step 1 (as T43 does); `f.restore(given)`: `length` 0, `oldest` 1, `tip` 1, `stepId` 1, `epoch` 1, `detached` `false`;
  `rewindTo(0)` is `OUT_OF_BUFFER`; one more step: `length` 1, `tip` 2. Then `f.reset(boardInput())`: `length`
  0, `oldest` 0, `tip` 0.
- H12 [TL6] a `restore` that is refused (`data` with `count: 'x'`) leaves the buffer: after three steps,
  `length` 3, `oldest` 0, and `rewindTo(1)` lands on `s1`.
- H13 [TL6] a held step, with the adventurer of `awaited-rig` (`start(writes, {}, { history: 2 })`).
  (a) `setHP(9)`, `settle()`: during the hold `stepId` 1, `length` 1, `tip` 1, `detached` `false`;
  `writes[0].done()`, `settle()`: the same. (b) `setHP(8)`, `settle()`, `writes[1].fail(down)`, `settle()`:
  `stepId` 1, `length` 1, `tip` 1. (c) `setHP(7)` done (step 2); `setHP(6)` held: `oldest` 1, `length` 2,
  `tip` 3; its write fails: `oldest` 0, `length` 2, `tip` 2, and `rewindTo(0)` lands on hp 10.

**`test/history-off.test.ts`**
- H14 [TL2] off: `rewindTo(0)` and `fastForward()` throw `HISTORY_DISABLED`, the message contains `history`;
  the snapshot, `stepId` and `container.batchId` are unmoved.
- H15 [TL2] off: the batches of a subscriber carry no `inverse`; created with `inverse: true`, they do.
- H16 [TL2] off and `history: 4`, the same six actions (`setCount(1)`, `addTodo('d')`, `toggle(0)`,
  `removeFirst()`, `never()`, `setTitle('t')`): after each action the two snapshots are equal; the two journals
  have the same `status` and the same `step`, line by line.

**`test/history-rewind.test.ts`** (unless said, `hist(true)` and `s = await counts(f, 5)`)
- H17 [TL10, TL11, TL16] `rewindTo(2)`: the snapshot equals `s[2]`; `stepId` 2; `detached` `true`; `epoch` 0;
  `tip` 5, `length` 5, `oldest` 0.
- H18 [TL10] the control states are those recorded. `setCount(1)`, `setCount(7)`, `setCount(0)`:
  `rewindTo(2)` gives `['BIG', 'POSITIVE']` (sorted), `rewindTo(1)` `['POSITIVE']`, `rewindTo(0)` `[]`; the
  list is frozen. With `JUST_POSITIVE` declared as in T42, steps `setCount(1)`, `setCount(2)`, `setCount(3)`:
  `rewindTo(1)` gives `['JUST_POSITIVE', 'POSITIVE']`.
- H19 [TL10, TL16] one navigation step whatever the distance: `rewindTo(0)`: a subscriber received exactly one
  batch more; `container.batchId` went from 5 to 6; an `onModel` reader of `count`, `stepId`, `controlStates`
  and `detached` ran once more.
- H20 [TL11] after `rewindTo(0)`, `fastForward()`: the snapshot equals `s[5]`; `stepId` 5; `detached`
  `false`; the control states of step 5; one batch more (`batchId` 7); the reader of H19 ran once more.
- H21 [TL11] after `rewindTo(0)`: `fastForward(3)` gives `s[3]`, `stepId` 3, `detached` `true`;
  `fastForward(5)`: `detached` `false`. Then `rewindTo(0)` and five calls `fastForward(f.stepId + 1)`: each
  gives `s[i]`.
- H22 [TL11] refusals, each checked with `unmoved`. `rewindTo(-1)`, `rewindTo(1.5)`, `rewindTo('2')`,
  `rewindTo()`: `INVALID_VALUE`. `rewindTo(6)` at step 5: `INVALID_VALUE`. With `history: 2` (so `oldest` 3):
  `rewindTo(2)`: `OUT_OF_BUFFER`; `fastForward(6)`: `OUT_OF_BUFFER`. After `rewindTo(3)`: `fastForward(2)` and
  `fastForward(1.5)`: `INVALID_VALUE`.
- H23 [TL11] the step it stands on. At the tip (step 5): `rewindTo(5)`, `fastForward(5)` and `fastForward()`
  give no batch, leave `batchId`, and no reader runs. After `rewindTo(2)`: `rewindTo(2)` and `fastForward(2)`
  likewise.
- H24 [TL6, TL11] the base keeps its control states. `history: 2`, five steps: `setCount(1)`, `setCount(2)`,
  `setCount(7)`, `setCount(8)`, `setCount(9)`, so `oldest` is 3: `rewindTo(3)` gives the snapshot taken after
  step 3 (count 7) and the control states `['BIG', 'POSITIVE']` (sorted).
- H25 [TL16] the numbers after a walk: `rewindTo(2)`, `fastForward()`: `stepId` 5, `batchId` 7. One action
  more: `stepId` 6, `batchId` 8; its record has `step` 6 and `proposalId.n` 6.
- H26 [TL10] nothing of a step. With a step reaction that counts its runs (`runOnInit: false`): across
  `rewindTo(1)` and `fastForward()`, the journal has no line more, `f.lastProposal` is the same object, the
  reaction did not run.
- H27 [TL10, AP5] identities. `a`, `b` are `todos.at(0)`, `todos.at(1)`; `idA = f.idOf(a)`. Steps:
  `addTodo('d')` (`d = todos.at(3)`, `idD`), `toggle(0)`, `removeFirst()`. `rewindTo(2)`: `f.model` is the
  same root; `x = todos.at(0)` has `idA`, label `a`, `done` `true`, is not `a`, and `isAlive(a)` is `false`;
  `todos.at(1)` is `b`; `todos.at(3)` is `d`. `rewindTo(0)`: three todos; `isAlive(d)` is `false`;
  `todos.at(0)` is `x`, `done` `false`. `fastForward(1)`: `todos.at(3)` has `idD` and is not `d`. A reader of
  `b.label` ran once in all.
- H28 [TL7] the walk gives the states back. Eight steps (`setCount(3)`, `addTodo('d')`, `toggle(1)`,
  `reverse()`, `removeFirst()`, `setTitle('t')`, `addTodo('e')`, `toggle(0)`), snapshots `s[0]` to `s[8]`, and
  `h = f.container.getHydration().state` at the tip. `rewindTo(k)` for k from 7 down to 0: each equals `s[k]`.
  `fastForward(k)` for k from 1 to 8: each equals `s[k]`. At the tip the state of the hydration equals `h`.
- H29 [TL10] steps that cancel each other. `setCount(1)`, `setCount(0)`; `rewindTo(0)`: no batch,
  `batchId` unmoved; `stepId` 0, `detached` `true`; a reader of `stepId` ran once more.

**`test/history-detach.test.ts`** (unless said, `hist(true)`, five steps, then `rewindTo(2)`)
- H30 [TL10b] an action throws at the call. The base has one action more, `probe`, whose function counts its
  runs. `code(() => f.actions.probe())` is `DETACHED_READONLY`; the message contains `fastForward`; the
  function did not run; the journal has no line more; `f.lastProposal` is the same object; checked with
  `unmoved`. After `fastForward()` and `settle()`: the snapshot is `s[5]` (nothing was queued).
- H31 [TL10b] `f.restore(nowOf(f))` and `f.reset(boardInput())` throw `DETACHED_READONLY`; `unmoved`.
- H32 [TL10b, TL11] after `fastForward()`: `await f.actions.setCount(9)` is step 6; `detached` `false`.
- H33 [TL10b] an `isAsync` action resolved while detached (the idiom of T53: its function awaits a
  `deferred()`). Called at the tip; `rewindTo(2)`; the deferred resolves: the promise of the call rejects with
  `DETACHED_READONLY`; no line in the journal; the snapshot is `s[2]`. After `fastForward()` and `settle()`:
  `s[5]`, `stepId` 5.
- H34 [TL10, TL10b] an `isAsync` action resolved after the return, its proposal being `setCount(9)`. Called at
  the tip; `rewindTo(2)`; `fastForward()`; the deferred resolves: the proposal is presented, `stepId` 6, the
  count 9. The same with
  `isCancelable: true`: the last line of the journal is `discarded` with `reason.code` `STALE_PROPOSAL`, and
  `stepId` is 5.
- H35 [TL10b] the facade while detached: `f.container.transaction(() => undefined)` throws
  `CONTAINER_READ_ONLY`; `f.model.count = 1` throws `WRITE_OUTSIDE_STEP`; `f.container.getSnapshot()` equals
  `s[2]`; `unmoved`.
- H36 [TL10b] `f.container.applyPatches([])` throws `CONTAINER_READ_ONLY` on an instance whose history is off,
  on one whose history is on, attached and detached; `Object.keys(f.container)` does not hold `applyPatches`.
- H37 [TL11] from a computed (the idiom of T51, `restore.test.ts:308-309`): `rewindTo(0)` and `fastForward()`
  throw `TRANSACTION_IN_COMPUTED`; on an instance whose history is off the same computed gets
  `HISTORY_DISABLED`.
- H38 [TL11] busy (the five places of T51: a reaction, a mutator, an observer that a step woke, during a save,
  a call that waited): `rewindTo(0)` and `fastForward()` throw `INSTANCE_BUSY` at each; nothing changed.
- H39 [TL10, TL10b] an observer that calls an action while a rewind wakes it. Created with
  `collecting().options`; an autorun that, once armed, calls `f.actions.setTitle('x')` when it reads a count
  of 2. Armed, then `rewindTo(2)`: `rewindTo` returns; `errors` holds one error, of code `DETACHED_READONLY`;
  `stepId` 2; `detached` `true`; the title is unchanged.
- H40 [TL10] an observer that calls an action while the return wakes it. After `rewindTo(2)`, an autorun
  that, once armed, calls `f.actions.setTitle('late')` once when it reads a count of 5. Armed, then
  `fastForward()`, `settle()`: the title is `late`; `stepId` 6; `detached` `false`; the last line of the
  journal is `stepped`.

**`test/history-representation.test.ts`** (`shown({ history: true })`, the transformation `show`, counted)
- H41 [TL10] three steps, `r[i] = repOf(f)` after each. `rewindTo(1)`: the transformation ran once more; it
  was given the control states of step 1; `repOf(f)` equals `r[1]`. `fastForward()`: once more; equals `r[3]`.
- H42 [TL10] `rewindTo(0)` from step 3: one batch of the representation container (`batchesOf`), one more run
  of an `onRep` reader of `count`, one run of the transformation.
- H43 [TL10] a row that lives through the walk is the same object: the row of label `b` of
  `f.representation.todos`, read as `representation-ids.test.ts` reads a row, is the same object before
  `rewindTo(0)`, after it, and after `fastForward()`. Steps: `addTodo('d')`, `toggle(0)`, `setCount(2)`.
- H44 [TL10] a transformation that throws while a flag of the test, `broken`, is on; both instances are
  created with `collecting().options`. The reference: on a first instance, `broken` on, one ordinary step:
  note how many errors `onError` received and their messages. Then, on a second instance: three steps with
  `broken` off; `broken` on; `rewindTo(1)`: it returns; the snapshot is the one taken after step 1; `stepId`
  1; `detached` `true`; `onError` received as many errors as in the reference, with the same messages.

**`test/history-walk.test.ts`**
- H45 [TL7, TL10, TL16] a generated walk, three fixed seeds (a small generator written in the test, no
  dependency). `history: 16`, a declared `show`. Sixty actions drawn among `setCount`, `setTitle`, `addTodo`,
  `removeFirst` (when a todo is there), `reverse`, `toggle`; after each one that stepped, the snapshot, the
  sorted control states and `repOf(f)` are recorded under `f.stepId`. Then two hundred navigations to a step
  drawn in `[oldest, tip]` (`rewindTo` or `fastForward` by the side it is on; none when it is the position).
  After each: the snapshot, the control states and the representation equal the record of that step; `stepId`
  is that step; `detached` equals `stepId !== tip`; `container.batchId` did not go down. The run fails when
  no navigation went back over a `removeFirst`.

**`test/types/history.ts`**
- H46 [TL1, TL8, TL10b, TL11] `create(input, { history })` takes `boolean` and `number`, and refuses a
  string; `f.history` is `undefined` or an object with four readonly numbers (`size`, `length`, `oldest`,
  `tip`) and `lastStepBatch: number | undefined`, readonly; `f.detached` is `boolean`;
  `rewindTo(step: number): void`; `fastForward(step?: number): void`; `rewindTo()` does not compile;
  `f.container.applyPatches` is not in the type.

**`test/history-guards.test.ts`** (on the alpha.6 guards, merged; the base adds `big`, guarded by
`({ controlStates }) => controlStates.includes('BIG')`; steps `setCount(7)`, `setCount(1)`)
- H47 [TL10; G8, G9] the tag follows the position: at the tip `f.actions.big.enabled` is `false`;
  `rewindTo(1)`: `true`, and an autorun of the tag ran once more; `fastForward()`: `false`.
- H48 [TL10b; G10] detached on step 1, the tag `true`: `f.actions.big()` throws `DETACHED_READONLY`.
- H49 [TL10b; G15] detached: `f.compose(({ big }) => [big()])` throws `DETACHED_READONLY`; the function did
  not run.
- H50 [TL10; G11] a transformation `({ enabled }) => ({ big: enabled.big })`: after `rewindTo(1)` the
  representation reads `big: true`; after `fastForward()`, `false`.

**Added by the arbitration of 2026-12-26** (on `dev` as it is)
- H51 [TL10; AP8], in `test/history-rewind.test.ts`: an id removed and added again. The base adds the acceptor
  `putBack` (`(m, entry) => { m.todos.push(entry) }`) with its action, and declares `show`, counted
  (`counting`). `a = todos.at(0)`, `idA = f.idOf(a)`. Step 1: `removeFirst()`. Step 2:
  `putBack({ $id: idA, label: 'a', done: false })` (an entry may carry its `$id`); `a2 = todos.at(2)` and
  `f.idOf(a2)` is `idA`. Snapshots `s0`, `s1`, `s2`. A subscriber of `f.container`, and an `onModel` reader
  that pushes `f.stepId` into a list at each run. `rewindTo(0)`: the snapshot equals `s0`; exactly two batches
  more; the list gained `[1, 0]`; `stepId` 0; `detached` `true`; `todos.at(0)` has `idA` and is neither `a`
  nor `a2`; the transformation ran once. `fastForward()`: the snapshot equals `s2`; two batches more; the list
  gained `[1, 2]`; `detached` `false`; the transformation ran once.
- H52 [TL8, TL16], in `test/history-option.test.ts`: `lastStepBatch`. `undefined` at creation. A subscriber of
  `f.container` pushes `[batch.id, f.history.lastStepBatch]` for each batch. Three steps, `rewindTo(1)`,
  `fastForward()`, one step, then a `restore` to a state that differs: for the four steps and for the restore
  the two members are equal; for the two navigation batches the second member is 3. With the adventurer and a
  held step: during the hold `lastStepBatch` is the one of the step before; the subscriber reads the new one
  when the batch of the released step arrives.

## Provisional choices, to show Daniel

Points he never decided. Each is decided above so that the work goes on; each is his to change.

**State on 2026-12-26 (relay):**
- Point 1 is **validated by Daniel** ("Ok pour fork"), so it is no longer provisional.
- Points 2 (fingerprint), 3 (the provisional mark) and 5 (`opener`) are **held until the lot that needs them**:
  point 5 at lot 2, points 2 and 3 at lot 4. They are not shown to Daniel before that lot opens.
- Point 4 is unchanged. It applies from lot 1.

1. **Undo, then act, on a stand-alone instance, is a fork** (validated by Daniel, 2026-12-26). An instance that follows nobody is its own
   authority: each of its steps is definitive, so writing from a step of the past is `fork()`, which opens an
   epoch (TL11, TL16; Choice 18), and replays the arrival as a `restore` does (Finding 5). The other reading:
   a stand-alone instance may write from the past in the same epoch, and a step number then takes a second
   content.
2. **No comparison by fingerprint.** `history.compareTo` compares the patches of one step, value by value
   (TL9). No hash of a state or of a lineage is computed, carried or compared by Ravioli or by Crafter; between
   peers, where no authority says which step is right, a fingerprint is left to the link package.
3. **The form of the "provisional" mark and of its switch**: one read, `instance.provisional`, and
   `create(input, { provisional: false })` (TL8, lot 4). He set the condition, not the form.
4. **After a navigation the `id` of a batch runs ahead of the step until the next fork** (ENTORSE 1): a
   second public number, in that one case.
5. **The read of who opened a root transaction is not built** (ENTORSE 1): `owned` made it constant.
