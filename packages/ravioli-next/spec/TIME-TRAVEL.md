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

**Lot 2 written on 2026-12-27**, on Daniel's "Ok pour fork" of 2026-12-26 (Choice 18), lot 1 being coded
(`c569440` to `5eccadb`): `fork()` in full (TL11); the landing of every jump by Crafter's fork (TL20); the pair
across a fork (TL21); the journal across a fork (TL22); no `opener` (TL23); Crafter's choice 71 read again
against the code of today ("Lot 2: the Crafter half"); the tests, the guards and the measures ("Lot 2: the
tests to write"). The clauses of lot 1 are unchanged but where lot 2 extends them: "Edits of lot 2".

**Lot 2 arbitrated on 2026-12-27**, after commit `e38b87e`, on the reading of a contradictor
(`~/dev/_perf-ravioli/TT-LOT2-ATTACK.md`, L2-01 to L2-15; the rulings, one per objection:
`~/dev/_perf-ravioli/TT-LOT2-RULINGS.md`) and on the relay's instruction of the same day: the arbiter rules
whatever follows from the rules Daniel already set, and at most two points go to him. **Lot 2 is closed until
lot 1 is green** ("Lots", the gate): lot 1 is being changed by the arbiter's ruling on its guard
(`~/dev/_perf-ravioli/TT-LOT1-GOFF.md`, cited as `GOFF`), and lot 2's guards are written on the layout of that
ruling. What this arbitration changed is the second table of "Edits of lot 2". Two points of this lot are
Daniel's: "Lot 2: two points for Daniel", at the end; the others are decided: "Lot 2: decided by the arbiter".

**The views across a fork, 2026-12-27**, after the merge `400c080` brought lot 1, the guards of alpha.6 and
the views onto this branch: what the views change in lot 2 is `TIME-TRAVEL-VIEWS.md`, "Lot 2: fork" (TV16 to
TV24), read and not run. No clause of this file changes; one consequence of TL20 was not written and is ruled
there (TV18: the container adapter of the projections takes a fork batch by its `base`). The wording that the
merge made stale is amended here: the third table of "Edits of lot 2".

No question is put to Daniel (his standing rule). **His points are the grid**, the newer over the older:

| date | point |
|---|---|
| 2026-12-20 | A restore at step 100 to the state of step 90 lands on (epoch 1, step 90); the next step is (1, 91); the jump takes no step number. ("The batch number goes on", which this row carried until 2026-12-27, was not his: "Reading of the grid", 5.) |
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
5. **"The batch number goes on" was never Daniel's** (added on 2026-12-27; it stood in the row of 2026-12-20
   and TL20 says the contrary). It is the second point of RS5b, "Until Crafter has the pair (provisional)"
   (`RAVIOLI-NEXT.md:1241-1253`): the arbiter's stop-gap of lot R5, which that clause itself ends with
   Crafter's epoch lot ("the batch number is the step number again, and RS5b goes", `:1276-1277`). What Daniel
   decided is RS5 ("(0, 100), then a return to the state of step 90, then (1, 91)", `:1216-1221`), "the
   number that restarts after the fork step" (choice 71, "What Daniel decided", `API.md:8278-8279` of
   `feature/crafter-epoques`) and "step and epoch in batches and hydration" (2026-12-21 evening,
   2026-12-22). TL20 applies them: after a `restore` the number of the batches is the step number again. No
   sentence of his is reversed; the row is corrected.

## Words

The **timeline** is the tree of the steps an instance knows. A **position** is a pair (epoch, step) of the
timeline; the position of an instance is (`instance.epoch`, `instance.stepId`). The **path** is the line of steps
from the oldest one the buffer holds to the tip. The **tip** is the last step of the path: the head. An instance
is **detached** while its position is not the tip: its one container stands on a state of the past, read-only. A
**navigation step** is one root transaction by which Ravioli moves the container along the path, back or forward.
A step is **definitive** once no correction can replace it: every step of an instance that follows nobody, and
the steps at or below **confirmed** on an instance that follows an authority. A step above `confirmed` is
**provisional**. A **pending** proposal is one this node proposed and no authority confirmed. A **fork** opens an
epoch: it is the act of an authority. A fork is **in place** when it is made by `fork()`: it writes nothing in
the model and lands on the step the instance stands on (a `restore` that gives the state and the number the
instance has is not in place: it cuts the path, TL6). A **local fork** writes on a position that already had a next step, opens no epoch, and is
allowed on provisional steps only. The **queue** holds what the link package asks for the head while the instance
is detached.

## The rules

Each rule names its lot (see "Lots"). The rules of lots 1 and 2 are complete. The rules of lots 3 to 6 are the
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
  `stepId` (at the tip, by the count of navigation batches since the last landing; detached, by that count
  plus the distance to the tip), **until the next fork, which lands the container on the step again**
  (a `fork()` made from a step of the past does it at once). This is the local counter of Daniel's sentence,
  "active only then": an instance that never navigates (history off, or on and not used) never has it. While
  it lasts, the step of a batch is told by `history.lastStepBatch` (TL8) and, from lot 3, by the stamp (TL3).
  It is declared: ENTORSE 1.
  **`instance.epoch` does not move at a navigation.** It counts the forks made; looking makes none. (From lot 2
  it reads what `instance.container.epoch` reads, and a position at or below the fork step of its epoch names
  a state of the path that the fork kept: TL21.)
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
  whose history is on, not while `instance.detached` is true ("Who skips what"). (From lot 2 the journal
  alone does not follow a `fork()`: it has no line for one (TL22). A layer fed by journal lines reads
  `instance.epoch` beside each line and, when it changed, takes the state from a hydration or from a mirror.)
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
  skips a batch whose `id` is not `instance.history.lastStepBatch` (TL8). **That last sentence is lot 1's
  and holds in lot 1 only**, where a detached instance can only return to the tip, which cancels what was
  skipped. **From lot 2 it reads:** a layer that follows the state applies every batch, navigation included:
  it is a mirror. `lastStepBatch` tells it which of the batches it applied the timeline made, to publish: a
  batch whose `id` is `lastStepBatch` when it is given is a step or a landing, and among those one that
  carries `forkFrom` is a landing, not a step; the others are navigation batches, applied and not published.
  At a landing such a layer publishes the state its mirror holds once the fork batch is applied, under the
  pair of that batch, not a difference: the fork batch of a `fork()` carries no patch, and the change from
  the old tip to the state forked on is in the navigation batches. A layer that applies only the batches of
  the timeline is on the wrong state after a `fork()` made from the past: a Crafter container fed so
  answers `BATCH_GAP` at the fork batch, whose base it never reached, and a layer that writes the patches
  by itself has no error at all. It is not a way to follow an instance whose history is on (test F37).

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

- **TL6. A buffer of steps** (lot 1: one path; lot 2: the cut of a `fork()`; lot 4: siblings). On, Ravioli creates its container with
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
  **From lot 2 the base also keeps the control states of the step before it**, by reference: an empty list
  at creation and after a `reset`; those given to a `restore` (RS10: its `previousControlStates`, an empty
  list when absent); and, when the oldest entry leaves the path and becomes the base, the control states of
  the base it replaces. Nothing is allocated for it. It is what the arrival of a `fork()` made at `history.oldest` gives its reactions
  (TL11).
  **A `fork()` that landed drops the branch ahead and keeps the path below** (lot 2; TL11). The entries above
  the position leave the buffer in the transaction of the fork, and their batches are released when it
  commits; the base and the entries at or below the position stay as they are. So `tip` is the position, `length` is the position
  less `oldest`, `oldest` does not move, and a later `rewindTo` reaches every step the path held below the
  fork. The fork batch is no entry: Ravioli's listener keeps nothing of it but its `id` (`lastStepBatch`). A
  `fork()` whose landing does not commit gives the branch ahead back.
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
    a `restore` or a `reset`; from lot 2, of a `fork()` too), never the batch of a navigation step; `undefined`
    before the first. Ravioli's
    listener is the first of the container and sets it when the batch arrives, so every listener of the user
    reads it right for the batch it is given. It is a plain read, made in a listener: not an observable.
    (From lot 2 a landing puts the container on its step, so an `id` comes again in a later epoch: the read
    is compared with the `id` of the batch a listener is being given, at that moment, and is not a key to
    keep across a landing. Inside one epoch no navigation batch ever takes the `id` it holds: TL21.)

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
  type, not enumerable, a function that throws `CONTAINER_READ_ONLY`), as `fork` does from lot 2 (TL20). A write straight on a node outside a step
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
- **TL11, continued: `fork()`** (lot 2; the explicit fork that Daniel validated on 2026-12-26: Choice 18).
  `instance.fork(): void`. The authority's fork on the spot, in place: **the position the instance stands on
  becomes the head of a new epoch**, with the state, the step number and the control states it shows. It is
  the one way to write from a step of the past: after it the instance is attached and takes actions, and the
  first step that stands is (epoch + 1, `stepId` + 1). It is `restore` of the state the instance shows,
  without the copy and the reconcile, and it keeps the path below, which a `restore` cuts (TL6).
  **Judged in this order; a refusal changes nothing** (the model, `stepId`, `epoch`, the pair of the
  container, the buffer, `detached`, `lastProposal`, the journal, the counter of stale calls; no batch, no
  wake):
  1. the history is off: `HISTORY_DISABLED`, the message as for `rewindTo` (TL2);
  2. called from the function of a computed: `TRANSACTION_IN_COMPUTED`;
  3. the instance is busy, as in point 3 above (a chain runs, a step is held, observers wake, a transaction
     is open, a landing or a navigation is in progress): `INSTANCE_BUSY`, the message naming `fork`;
  4. an argument that is not `undefined`: `INVALID_VALUE`. The message says that `fork` takes no step and
     forks where the instance stands: "`rewindTo(step)` first". (`fork(3)` read as "fork at step 3" would
     otherwise fork in silence where the instance is.)

  Every position of the path is allowed: a step of the past, the base (`history.oldest`) and the tip. A fork
  at the tip opens an epoch on the state the instance has, as a `restore` to that state does (RS5), and it
  keeps the path, which that `restore` cuts: it sends a batch, replays the arrival and makes a cancelable
  call in flight stale, so an application that forks before it acts writes `if (instance.detached)` first
  (point 2 of "Lot 2: two points for Daniel"). Being detached is no refusal: it is the case the call is made
  for.
  **The landing is one root transaction**, Crafter's `fork` on the step the instance stands on
  (`container.fork(fn, { step: stepId })`: TL20), in which Ravioli:
  1. writes no node of the model (until lot 3, where the stamp of the fork is written: TL17);
  2. drops the branch ahead from the buffer (TL6);
  3. opens the epoch: `instance.epoch` is one more; `stepId` and the control states are those of the
     position, unmoved (the same frozen list); `lastProposal` is `undefined` (RS8);
  4. moves the counter of stale calls (RS14).

  No acceptor, no guard, no predicate and no exclusion is asked (RS2): the control states are the ones
  recorded for the position, one that depends on the past included.
  **What leaves**: one batch, the fork batch (TL20), given to the subscribers after the commit and before the
  observers wake. A listener that reads the instance then reads the new epoch, `detached` `false`, and
  `history.lastStepBatch` equal to the `id` of the batch it is given.
  **Who wakes**, once: the readers of `epoch`; those of `lastProposal` when it was not `undefined`; those of
  `detached`, `history.length` and `history.tip` when a branch ahead was dropped (never at the tip). No
  reader of the model, of `stepId`, of `controlStates` nor of `history.oldest` wakes.
  **After it**: `detached` is `false`; `history.tip` is `stepId`; `history.oldest` is as before;
  `history.length` is `stepId` less `oldest`; the pair of the container is (`epoch`, `stepId`) and its
  `forkFrom` is `stepId` (TL21).
  **The arrival is replayed, as after a `restore`** (RS10 to RS13; Finding 5; the sentence Daniel validated
  on 2026-12-26). Every reaction whose `when` says yes runs, `runOnInit: false` or not, given
  `{ data, controlStates, previousControlStates, outcome, actions, representation }`: `controlStates` are
  those of the position; `previousControlStates` those recorded for the step before it (at `history.oldest`,
  those the base keeps: TL6), so they are always the ones that step's own reactions were given; `outcome` is
  `undefined`: nothing was proposed, and a jump is told by no outcome (RS8). **So a reaction whose `when` is
  `outcome === undefined`, the house idiom for "at creation" (`test/reset.test.ts:43-57`), runs at every
  `fork()`**, as it does at a `restore` given without an outcome; one meant for the creation alone is declared
  `once`. (Point 1 of "Lot 2: two points for Daniel".) A `once` reaction that is spent is not given back. What the reactions propose is one next step,
  ahead of everything: step `stepId` + 1 of the new epoch; when that step is held and undone the instance is
  back on the landing, in that epoch, and the buffer is as the fork left it (RS12, TL6). An awaited reaction
  is waited for with the instance busy, and `fork()` returns at the first wait (U3); when it fails the fork
  stands (RS12). A call made by an observer that the fork woke waits its turn and is presented after the
  chain of the arrival. The end of the chain runs once (RS11): the transformation is given the model and the
  control states of the position (and `enabled`, with alpha.6); the representation is the same object, and
  nothing of it changes when the reactions proposed nothing. The errors after the landing are told by S16
  (RS13): `fork()` throws only when the landing did not happen.
  **A fork is not undone** (RS12), and nothing leads back to the branch it left: `fastForward` above the
  position is `OUT_OF_BUFFER`. **A later rewind may cross the step of a fork in place: it is looking**;
  `instance.epoch` does not move (TL16, TL21).
  **Proposals in flight.** (a) By point 3 nothing waits in the queue and no step is held when a fork lands
  (RS15). (b) An `isAsync` action called before the fork and resolved after it is judged as after a
  `restore` (RS14): not cancelable, it is presented on the state of the fork, `isAllowed` asked again on its
  control states, and is step `stepId` + 1 of the new epoch; `isCancelable`, it is discarded
  `STALE_PROPOSAL`, `meta.proposalStepId` being the step number at its call, also when the fork was made at
  the tip and the number did not move (the counter is compared, never the number). (c) One that resolved
  while the instance was detached, before the fork, was rejected with `DETACHED_READONLY` then (TL10b): the
  fork brings nothing of it back. (d) An action function that calls `fork()` itself (no lock covers an
  action function: S4): the fork lands, and the proposal the function returns is owed the judgment of (b)
  by RS14, the fork being made after the call began: `isAllowed` asked again, and a cancelable one stale.
  **The code of today does not give it when the step number did not move** (a `fork()` at the tip), as it
  does not for a `restore` to the number the instance has, since lot R5: Finding 11. Lot 2 neither repairs
  nor pins that: the repair is a line of the step path of every instance, which no lot of this contract may
  add (G2-off-1), and it is queued apart, with its own tests (Finding 11). When the function first rewinds,
  the number moved and (b) is applied by today's code. Not cancelable and not gated, the proposal is
  presented on the state of the fork (test F30).
  **A landing that does not commit**: the epoch, `lastProposal`, the counter and the branch ahead are given
  back (Ravioli gives back what it holds, as `factory.ts:1150-1152` does for a `restore`), the pair of the
  container did not move (TL20), no batch leaves, nothing is replayed, and the call throws. No documented call makes the landing of a `fork()` fail once the four judgments passed: nothing of
  the application runs inside it.
  `restore` and `reset` stay refused while detached (TL10b; Choice 7): `fork()` first, or `fastForward()`.
- **TL11, continued: `localFork(batch?)`** (lot 4). It makes the position the instance stands on the head, with
  no epoch: the branch ahead is left and the instance is attached. Without a batch it writes nothing. With the
  batch of another node it writes its patches as the next step, by `applyPatches`, in a step transaction of
  Ravioli; at the tip it simply adds a step. **Never on a definitive step that has a next step**: below
  `confirmed`, or anywhere below the tip on an instance whose `confirmed` is `undefined` (it follows nobody, so
  each of its steps is definitive): `OUT_OF_BUFFER`, nothing changed, the message naming `fork()`. Asked while
  the queue holds a request, `localFork` and `fork` throw `INSTANCE_BUSY`.

### Writing from the past (lot 2)

`fork()` itself is TL11. These four rules say what a fork is on the container, on the wire and in the journal.
They hold on every instance, history on or off, where they speak of `restore` and `reset`.

- **TL20. The landing of every jump is Crafter's fork** (lot 2; RV1 to RV6 and RV8 of choice 71, read again
  in "Lot 2: the Crafter half").
  - **`restore`, `reset` and `fork()` land by `container.fork(fn, { step: k })`**, where the alpha opens
    `container.transaction(fn)`. `fn` is the function of RS4 for a jump, and writes nothing for a `fork()`;
    k is the step landed on (`outcome.step` or 0 for a `restore`, 0 for a `reset`, `stepId` for a `fork()`).
    The container lands on (epoch + 1, k), whatever k is and whether or not anything differs. RS5 stands.
    **RS5b goes**, and with it A2-B11 ("the container of an instance is in epoch 0, always") and the two
    pairs of A2-B12.
  - **What leaves (RS6, rewritten): the fork batch, one per landing, also when nothing differs**:
    `{ id: k, epoch: e + 1, origin, patches, forkFrom: k, base: { epoch: e, id: b } }`. (e, b) is the pair
    the container had before the landing, so b is its count of batches, which is ahead of the step after a
    navigation (ENTORSE 1). `patches` is the net change by the emission rule: `[]` when nothing differs,
    which is always the case of a `fork()` until the stamp of lot 3. `inverse` is there when the container
    has the option (always when the history is on). The batch says that it opens an epoch (`forkFrom`) and
    on which pair it applies (`base`). It is built by the rule of every batch (a subscriber, or
    `alwaysEmit`); the pair moves either way. The step that follows is an ordinary batch,
    `{ id: k + 1, epoch: e + 1, … }`.
  - **A mirror follows with no `BATCH_GAP`** (A2-F7): `applyBatch` takes the fork batch on the pair of its
    `base` and lands on (e + 1, k) (EP13, EP14); it learns the epoch also when nothing changed. Finding 8 is
    closed.
  - **`getHydration()` is dated by the pair of the container**: `{ batch, epoch, forkFrom, state }` from the
    first landing on. Its `batch` is the step from a landing until the first navigation that follows it;
    **after a navigation it is ahead of the step, as the `id` of a batch is** (ENTORSE 1): five steps,
    `rewindTo(2)`, `fastForward()` give `{ batch: 7 }` at step 5, and `{ batch: 6 }` while detached on step
    2. For a batch a listener has `lastStepBatch`; for a hydration nothing tells the step before the stamp
    of lot 3 (TL3). A container made from such a hydration follows all the same: the next step is the batch
    (epoch, batch + 1), and a fork batch names that count as its `base` (test F38). **An instance that never
    jumps nor forks stays in epoch 0, and its wire is the alpha's, to the character**: no `epoch` key in a
    batch, `{ batch, state }` for the hydration (A2-B3, A2-B5).
  - **Ids.** The default key of a root transaction carries the epoch above 0 (EP19), so, **in the life of
    one container**, a number that a landing brings back never mints an id twice: the step that follows a
    `restore` to a lower number, whose state still holds the nodes that number made, is not refused with
    `DUPLICATE_ID`; a node of a branch that was left never shares its id with a node of the new one. The ids
    of what is created after the first landing show the epoch; nothing parses them. **The limit, stated:**
    the epoch tells apart the epochs of one container, not two containers. A state that carries ids minted
    by another container under the same origin and in the same epoch (the state saved by a first life of
    the application, restored into a second one that then reaches the same pair) holds ids that a later step
    mints again. Lot 2 left it as a refusal (`DUPLICATE_ID`). **Since the defect fix `packages/crafter/spec/FREE-RANK.md`
    (code `f63dc8f`), a step with no key takes the next free rank** (FR1), and so does a landing (FR9): the
    step passes. Under a key given by the caller it stays `DUPLICATE_ID` (FR5). What stays is that ids are not
    unique across two lives (FR-L1). The ways round of lot 2 are now advice for that, not a need: give the
    `outcome` with the state, so that the number goes on from the saved one, or create with another `origin`.
    Test F39 pins that the second life goes on.
    *Amended by the arbiter on 2026-12-28, on the code of `41752e1`.* **With another `origin` the state is
    given without the `$id` of its root.** A wire form carries the id of the root of the container that
    made it, `<origin>:0:0`; the root of a container created under another origin has another id, and an
    entry whose top `$id` is not the id of the root is refused with `INVALID_VALUE`, nothing changed
    (`API.md`, RC4: "the root is not replaced … the same content without that `$id` is accepted"; RS7). So
    the way round is `restore({ ...saved, data: content })`, `content` being `saved.data` less its top
    `$id`: the nodes below keep their ids (RC5), the root keeps its own. It is not of lot 2: lot 1 refuses
    the same call at the same line (`reconcile`, `index.ts:235` at `5a3e7f7`, `:264` here; called by the
    landing at `factory.ts:1362` there, `:1382` here), and Crafter pins it (`root-reconcile.test.ts`, test
    8). A `restore` that took a foreign root `$id` would either leave a state that is not the wire form
    given (RC5) or rename the root: neither is a change of this lot.
  - **A landing that fails (RS7)**: the pair, `forkFrom` and the ids of the container did not move (EP7);
    Ravioli gives back its own values, and the buffer (TL6).
  - **RS3 stands and is judged first.** Ravioli answers `TRANSACTION_IN_COMPUTED` or `INSTANCE_BUSY` before
    it calls Crafter, so Crafter's own answers (`FORK_NOT_AT_REST`, `STEP_HELD`, a fork queued while
    observers wake) never reach a caller of the instance. A landing is never held (RS12; EP21). (One state
    is left to Crafter's answer, and no test reaches it: a step that stays held because its release threw
    `HOLD_NOT_AT_REST`, with the chain over (`factory.ts:1731-1733`, written as a defence). A landing asked
    then passes Ravioli's busy test (`factory.ts:1091`) and gets Crafter's `STEP_HELD`, as it is.)
  - **The facade** (A2-F2, A2-F4). `instance.container.forkFrom` is a read, plain as `epoch` and `batchId`
    are: the fork step of the epoch the container is in, `undefined` in epoch 0. `fork` joins the refused
    names: not in the type, not enumerable, a function that throws `CONTAINER_READ_ONLY`, the message naming
    `instance.fork()` and `instance.restore`.
  - The representation container keeps its own numbering and has no epoch (EP18): a landing does not touch
    it.
  - **What changes for whoever built on the alpha**, to say in the release notes of the version that ships
    the lot: after a `restore` or a `reset`, `batch.id`, `container.batchId` and `getHydration().batch` are
    the step number again (RS5b had them go on); the batches then carry `epoch`; a jump that changes nothing
    sends a batch; `instance.container.epoch` moves; a mirror made of an older Crafter cannot follow a jump
    (it answers `BATCH_GAP` and starts again from a hydration).
- **TL21. The pair after a fork** (lot 2). Three sentences that a test reads:
  1. **`instance.epoch` is `instance.container.epoch`**, whenever a caller can read both (outside the
     transaction of a landing). `instance.epoch` is the observable one; the read of the facade is plain.
     Which of the two the code counts is the code author's: RV1 has Ravioli read Crafter's and report its
     own atom in the landing; today Ravioli counts (`run-state.ts:98`) and gives its count back when a
     landing fails (`:110`). The contract is this sentence and "Who wakes" (TL11).
  2. **`instance.stepId` is `instance.container.batchId` from the creation, and from each landing, until the
     first navigation step that follows it**, a held step included (both read the new number during the
     hold, and the old one after an undo). After a navigation step `batchId` is ahead until the next landing:
     it is the step of the tip plus the count of navigation batches since the last landing, so at the tip it
     is ahead of `stepId` by that count, and detached by that count plus the distance to the tip (five
     steps, `rewindTo(2)`: 6 against 2) (TL16; ENTORSE 1). So a batch of the timeline carries the pair of the
     timeline (its `epoch`, absent read as 0, and its `id` are `instance.epoch` and `instance.stepId`) on an
     instance that did not navigate since its last landing; otherwise `lastStepBatch` tells which batch is a
     step (TL8). Inside one epoch the `id`s of the batches that left only grow (the number that the undo of
     a held step gives back never left), so no navigation batch takes the `id` of a step.
  3. **Below the fork step the pair names the path the fork kept.** F being the fork step of the epoch e
     the instance is in (`instance.container.forkFrom`): a position (e, j) with j above F is a step made in
     e; a position (e, j) with j at or below F shows the state the path had at step j when the fork was
     made, a state made in an earlier epoch and never written again in e (the only write from such a
     position is another `fork()`, which opens e + 1). So "a definitive pair never takes a second content"
     (TL16) holds across a fork in place, and across several. After a `restore` or a `reset` nothing is
     below the fork step: the path was cut (TL6).

  Not given in lot 2: the epoch in which each step of the path was made (a view that shows it keeps the
  epoch beside each step it saw). The base of a fork as a position of the timeline comes with the stamp
  (lot 3, TL17).
- **TL22. The journal across a fork** (lot 2; it closes Finding 10 and the point RS5b left to this lot;
  decided by the arbiter on RS8, which is what a `restore` does today). **RS8 stands, for `fork()` too**: a landing is told by no outcome, the
  journal receives no line for it, and a record carries no epoch; `seq` goes on, `proposalId.n` goes on
  (A2-P3), `step` is counted from the landing. **The fork is told on the wire, by its batch** (TL20), and
  on the instance, by `epoch`. One guarantee is added, which costs nothing: **when the option `journal` is
  given a record, `instance.epoch` is the epoch of that record.** A landing needs an instance that is not
  busy, so no record of a proposal is journaled across one; during `create` the epoch is 0. One line is
  apart: a call that is discarded `STEP_LOCKED` inside the landing of a `restore` or a `reset` (RS9; a
  `fork()` runs nothing of the application inside its landing) is journaled at the commit of that landing,
  with the step number read when the call was made (`factory.ts:633`), while `instance.epoch` already reads
  the epoch the landing opened: its status says that it is no position. So a
  trace by journal lines that wants the pair on each line reads `instance.epoch` in the function it gave: a
  change of epoch between two lines is a landing. **The state landed on is not in the journal, and for a
  `fork()` it is not in the fork batch either** (it carries no patch): it is what a mirror holds once the
  fork batch is applied, or what `getHydration()` gives then (TL16, "Who skips what"). The
  `meta.proposalStepId` of a proposal that a landing made stale is the step number at its call: a step of
  the epoch before, and the record does not say so (test F28: 5, while the tip of the new epoch is 2). *Why no
  field on the record: it is one test more per record on the step path of every instance, history off
  included (G-off-1), for a number its reader can already read.*
- **TL23. No `opener`** (lot 2; decided by the arbiter: no application can see the difference; ENTORSE 1). Choice 71 gave a caller a mark
  for the root transaction it opens and a read of it (`opener`), so that Ravioli tells its own transaction
  from another's (S5c); Daniel's go of 2026-12-21 named that read. **It is not built.** Since his order of
  2026-12-23 the container of an instance is `owned` (it opens no root transaction by itself: `API.md`,
  choice 74, OW1) and is handed out as a read facade (A2-F4): every root transaction of the model's
  container, and from this lot every fork, is opened by Ravioli, so the read would have one answer. Between
  nodes a batch names its writer by its `origin`, which it already carries. The option and the read (WO1 to
  WO7, RV7, `container.origin`) return as they are written on `feature/crafter-epoques` the day a layer
  lets somebody else open a root transaction on that container. No lot of this contract does: lot 6 writes
  an authority's batch through `correct`, a call of Ravioli. *What building it would cost* (corrected on
  2026-12-27: the first writing said "half a day in Crafter; nothing else changes"): 14 tests and the option
  in Crafter, and in Ravioli RV7 of choice 71 (`API.md:8618-8620` of `feature/crafter-epoques`): every
  `transaction`, `hold` and `fork` Ravioli opens carries its mark, the rule of S5c is replaced, test A24 c
  changes. That is one argument more on the root transaction of every step of every instance, which
  G2-off-1 would have to accept: about a day in all, and a guard to pass.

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

- **TL17. What a fork does to an instance whose history is on**, made here or received (made here: lot 2,
  where TL11 and TL20 to TL22 say it in full; received, and the stamp: lots 3 and 6). The position is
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

## Edits of lot 2 (2026-12-27)

What the writing of lot 2 changed in the text above. In the first table no clause of lot 1 lost a sentence:
each edit adds. The second table is the arbitration of the same day: there, one sentence of lot 1 is bounded
to lot 1 (TL16, "Who skips what") and two are corrected (the row of 2026-12-20; "by one per navigation step").

| Clause | Edit | Reason |
|---|---|---|
| TL6 (lot 1) | The lot tag "lot 2: the cut of a `fork()`", and one paragraph: a `fork()` drops the branch ahead and keeps the path below | Lot 1 said what a `restore` does to the buffer; `fork()` is the call that keeps the path (Choice 6) |
| TL8 (lot 1), `lastStepBatch` | "from lot 2, of a `fork()` too", and the sentence on an `id` that comes again in a later epoch | A landing now puts the container on its step: the fork batch of a `restore` to step 1 has the `id` 1 |
| TL10b (lot 1) | `fork` joins the refused names of the facade | Crafter's container gains the member (TL20) |
| TL16 (lot 1) | One sentence in brackets after "`instance.epoch` does not move at a navigation" | TL21 |
| TL11, `fork()` (lot 2's own text of 2026-12-26) | Rewritten in full: the four judgments, the landing, what leaves, who wakes, the arrival, the proposals in flight | It was a summary; a fourth judgment is added (an argument) |
| TL17 (lots 2 and 6) | The lot tags | Its "made here" half is lot 2 |
| TL20 to TL23 | New | The container, the pair, the journal, `opener` |
| TL2 (lot 1) | None. `fork` answers `HISTORY_DISABLED` by its last sentence; the guards of lot 2 are with its tests | |
| "The rules", first lines | "The rules of lots 1 and 2 are complete" | |
| ENTORSE 1 | A pointer to TL23 and to the end of its lot-1 part | `opener` is decided for lot 2; `restore` now lands the container |
| Findings 5, 6, 8, 10 | A closing note each; Findings 11 to 13 added | |
| "Lots", row 2 | Rewritten | The clauses and the test files of this writing |
| "Lot 1: the tests to write" | None. H52 keeps its sentence; its literal changes (the pair of the `restore` is `[1, 1]`, it was `[7, 7]`) | TL20 |

**The arbitration of 2026-12-27** (after `e38b87e`; the objection that asked for each edit is named;
`~/dev/_perf-ravioli/TT-LOT2-RULINGS.md` has the ruling).

| Place | Edit | Objection |
|---|---|---|
| Status; "Lots", the gate | Lot 2 is closed until lot 1 is green; the parent is `LOT1`, not `5eccadb`; no waiver for the Crafter half | L2-01 |
| The grid, row of 2026-12-20; "Reading of the grid", 5 | "The batch number goes on" leaves the row: it was RS5b's, provisional, not Daniel's | L2-04 |
| "Words" | "In place" is said of a `fork()` only | L2-10 |
| TL16, the pair of the batches; TL21.2 | By how much `batchId` is ahead: the count of navigation batches, plus the distance to the tip while detached | L2-15 |
| TL16, "Who skips what" and the sentence on a layer that sends state outside | The rule of lot 1 (skip what is not `lastStepBatch`) holds in lot 1 only; from lot 2 a follower is a mirror that applies everything and publishes by `lastStepBatch` and `forkFrom`; the journal alone does not follow a fork | L2-02 |
| TL6 | The base keeps the control states of the step before it; the batches of the branch ahead are released at the commit | L2-11 (2), L2-15 |
| TL11, `fork()` | The arrival gives the true `previousControlStates` at `oldest`; what `outcome` `undefined` means for a reaction written for the creation; the fork at the tip and what it costs; (d) rewritten: RS14 is owed, today's code does not give it at the tip, lot 2 neither repairs nor pins it | L2-11 (1, 2, 5), L2-03 |
| TL20 | The `batch` of a hydration after a navigation; the limit of the ids across two lives of a container; the one state where `STEP_HELD` would reach a caller | L2-05, L2-06, L2-14 |
| TL21.1 | Who counts `instance.epoch` | L2-15 |
| TL22 | The state landed on is not in the fork batch of a `fork()`; `meta.proposalStepId` across a landing | L2-02, L2-11 |
| TL23 | What `opener` would cost, corrected | L2-12 |
| ENTORSE 1; point 4 to show Daniel | The `batch` of a hydration is in the departure | L2-05 |
| Findings 5, 9, 11; 14 to 16 new | The hub at a fork; Finding 11 is a defect of lot R5, repaired apart; an origin that looks like an epoch (lot 3); the line references of lot 1; the creation idiom | L2-02, L2-03, L2-15, L2-11 |
| Choices 32 and 40 reworded; 41 to 47 new | | |
| "Lot 2: the Crafter half" | The parent; G1 names the change of `begin` and of `newId`, the three places of `apply.ts`, the batch literal; G2 and G3 with their numbers; tests 39 and 60 amended, test 65 new: 51 tests | L2-01, L2-07, L2-08, L2-09, L2-15 |
| "Lot 2: the tests to write" | F9, F20, F22, F23, F25, F30, F36 amended; F37 to F43 new: 43 tests; "(six)" is seven; the guards rewritten on the two classes; the measures given numbers and a protocol | L2-13, L2-02, L2-05, L2-06, L2-03, L2-01, L2-09 |
| The end of the file | "Three points to show Daniel" becomes "two points for Daniel" and "decided by the arbiter"; the estimate | L2-11, L2-04, L2-12, the relay |

Not edited, and said: the line references of lot 1's own clauses (Finding 15).

**After the merge `400c080` (2026-12-27; lot 1, the guards of alpha.6 and the views are on this branch).**

| Place | Edit | Reason |
|---|---|---|
| Status | One paragraph: the views across a fork | `TIME-TRAVEL-VIEWS.md`, "Lot 2: fork", TV16 to TV24 |
| "Lots", the parent of lot 2 | "Rebased on `LOT1`" reads "merged with `LOT1`"; what the branch holds; the merge opens nothing | The branch was merged, not rebased; the tests of lot 2 are its commits |
| "Lots", row 2; "Lot 2: the tests to write" (its first paragraph, F34) | F34 "needs alpha.6" becomes "on the alpha.6 guards, merged": the 43 tests are all on the branch | `test/history-guards.test.ts` holds F34, not skipped, beside H47 to H50 |
| "Lots", row 2; the paragraph under the table; "Lot 2: the tests to write"; the estimate | The tests, the guards and the hours of the views across a fork are named, and kept in `TIME-TRAVEL-VIEWS.md` | One list per contract |
| Finding 15 | A note: merged, not rebased | |

No clause of lot 2 changes. **One rule of lot 2 has a consequence that was not written**: TL20 gives the batch
of a jump the number of the step landed on, and the container adapter of the projections knows a successor by
the next number alone, so it would build every view again at each `restore`, `reset` and `fork()`, on every
instance with a view. It is ruled in `TIME-TRAVEL-VIEWS.md`, TV18: the adapter takes a fork batch by its
`base`. That is a change of `packages/projections/src`, with its own tests (AF1 to AF6), its guard and its
measures (TV24), made after the Crafter half and before the Ravioli half.

**After the code of the Ravioli half, `41752e1` (2026-12-28; ruled on the report of the run, the arbiter ran
nothing; `~/dev/_perf-ravioli/TT-LOT2-RULINGS.md`).**

| Place | Edit | Reason |
|---|---|---|
| TL20, "Ids"; F39, the fourth life | The way round by another `origin` gives the state without the `$id` of its root; F39 pins the refusal of the state as it is, then restores it without that `$id` | The contract was wrong, and the test followed it: RC4 of `API.md` refuses a top `$id` that is not the root's, in lot 1 as here. No line of code changes |

**After the bench commit, `1381d0c` and `ca6ed21` (2026-12-28; read, nothing run, before any figure;
`~/dev/_perf-ravioli/TT-LOT2-RULINGS.md`).** No threshold moves.

| Place | Edit | Reason |
|---|---|---|
| G2-off-2, the case read apart | The three keys of `abc.js` that are that `restore`; G5.12 read as t = 1.00 against `restore, every leaf differs` | The instance of case C never steps: two keys of lot 1 are the same `restore` as the new one |
| G2-on | M-on-1 in epoch 1 is `history.js --mode kept --epoch 1` | It had no bench |
| The measure of a fork, its first paragraph; M-fork-3 | The board on the bench; the cases, the subscriber, n as the ids minted, `24 × n̄` per operation for a case that alternates; the bytes of the other steps after a landing | "`push` (it mints one node)" was wrong: the case is `push / pop` and a push mints two ids |
| M-fork-4 | Both arms have `history: 16`; k is the one of epoch 0 | The bench read the arm off as history off |
| "The bench commit of lot 2" | The flags added and the counter of `restore, one leaf differs` | The above; a flaw of lot 1's bench at 50 000 nodes |

**After the merge `b4790b9` (2026-12-28; dev `1e7b62b`, `join` with `by`, is on this branch).** One edit:
"Lots", the parent of lot 2: `LOT1` is `1e7b62b`. No clause, no guard and no number changes; the diff of the
lot against its parent is the one that was read. **The same day, the relay's ruling on the push and the pop**
is written under M-fork-3, with how it is read on `abc.js`; "The bench commit of lot 2" names the two cases it
adds.

**After the reading of the sitting scripts (2026-12-28, before any figure).** One paragraph, "Read for the
sitting", at the end of "The bench commit of lot 2": `bbc2w` in place of `bbc2` and the seven writes of M-on-1
(the protocol as lot 1 ended it); what "the other cases" and "the same count" of M-fork-3 cover; the state of
M-on-1 on the parent; G2 of the Crafter half in a sitting of its own. No clause, no guard and no number
changes. **The same day, the relay's two answers**, written under G2-on: M-on-1 keeps its written formula,
printed and said missed since lot 1's second sitting, and holds the merge only when the lot keeps more than
`LOT1` (the noise is that of `GOFF` 3.6's bytes words, fixed there by the arbiter); no waiver for G2 of the
Crafter half, of which a missed line, confirmed by its rerun, suspends the merge and goes to the arbiter,
then to the relay (not a definitive refusal).

**To amend in `RAVIOLI-NEXT.md` with the code of the lot** (not in this writing): RS5b (goes), RS6 (the fork
batch), RS7 (the pair is Crafter's), A2-B11 (goes), A2-B12 (one pair, but after a navigation), A2-F2
(`forkFrom` among the reads), A2-F4 (`fork` among the refused names and in the migration table). **In
`API.md`**: choice 71 brought to this branch with the amendments of "Lot 2: the Crafter half"; A2-B2 ("nothing
of this lot changes the epoch": a fork does), A2-B7 (`forkFrom` and `base` are read), A2-B9 (replaced by
EP19); AP1 of choice 72 takes "in `fork`" back.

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
   of a batch is read by `history.lastStepBatch` and, from lot 3, in the stamp. **The `batch` of a hydration
   is the same count** (`getHydration()` after a navigation: TL20), and until the stamp of lot 3 nothing in
   a hydration tells its step. *Why it is left: the step goes
   back and forward with time travel and no pair of a Crafter container goes back; Daniel's own sentence
   allows "a local counter, active only then"; an instance that never navigates never has it.* Removing it
   needs a batch that takes no number, which a mirror could not check: not proposed.
   Two smaller parts of the same order are also left out, and said here: **the read of who opened a root
   transaction (`opener`) is not built**, because since Daniel's order of 2026-12-23 (`owned`) nobody but the
   owner opens one (lot 2 keeps it so: TL23); and **in lot 1 alone, before Crafter's fork, a `restore` leaves
   the container's pair as the alpha does** (A2-B12; it ends with lot 2: TL20).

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
   is what `restore` does; whether an "undo" of an application wants it is the application's. (Lot 2: kept,
   TL11: it is the sentence Daniel validated on 2026-12-26. What the reactions are given then is point 1 of
   "Lot 2: two points for Daniel"; see Finding 16.)
6. **Crafter's choice 71 is to read again before lot 2.** Its contract and its 62 tests are on the branch
   `feature/crafter-epoques` (`412ca9c`), written before the step became the tick and before `owned`. What
   lot 2 takes of it: the fork that opens an epoch at a step, `forkFrom` on the first batch of an epoch, the
   dated hydration, the pairs judged by `applyBatch`; not `opener`. The ids minted after a jump
   (`o:<epoch>.<step>:<rank>`) are to check against a container whose `batchId` ran ahead. No code depends on
   it today (`packages/crafter/test/named/epoch-format.test.ts:237-239` only passes a `forkFrom` through).
   (Lot 2: read, in "Lot 2: the Crafter half". The ids stay unique when `batchId` ran ahead; that test 12
   changes, with tests 15 and 16 of the same file: Finding 12.)
7. **Inside one transaction Crafter does not take back an id it removed** (settled by reading:
   `apply.ts:72-73`, `build.ts:252`, `core.ts:1109-1111`, `:1161-1165`). A navigation over "remove X" then
   "add a node under the id of X", back or forward, is therefore two navigation steps (TL10). Making it one is
   a change of the kernel's index of ids and of what one net change may hold (the emitter never writes "removed
   and added again": `apply.ts:235`); it is not asked of lot 1 (Choice 22).
8. **In lot 1 a listener of the batches does not learn the epoch of a `restore`** (as in the alpha today:
   A2-B12). From lot 2 every fork is on the wire: the fork batch carries the new epoch and `forkFrom`, also
   when it has no patch. (Lot 2: TL20.)
9. **Jared's hub publishes from a read of `stepId`** (`reaction(() => source.stepId, flush)`,
   `apps/conception/src/live/hub.ts:114-115`; G13 of `CONSOLIDATION-JARED.md`). On an instance whose history is
   on, a navigation moves `stepId`: such a hub would send the past as news, with a `step` that goes down. It
   must publish nothing while `instance.detached` is true, or take its steps from the batches with
   `lastStepBatch`: work on the consumer, before an SI turns `history` on. Jared runs Ravioli 1.7 and is not
   exposed today. **From lot 2 "publish nothing while detached" is not enough**: a `fork()` made from the
   past wakes no reader of `stepId` (TL11, "Who wakes"), so such a hub stays on the old tip until the next
   step, which then arrives with a number below the last one it sent. The hub watches the pair (`epoch`
   with `stepId`) and, at a change of epoch, sends the state, not a difference; or it follows by a mirror
   (TL16, "Who skips what"; test F37).
10. **The trace by journal lines.** In lot 1 it stays continuous: actions run at the tip only, and the tip
    holds the same content after a walk. At a `fork()` (lot 2) the state changes with no journal line, as at a
    `restore` today (RS8): the continuity that G8 of the Jared study asks (`après(i) = avant(i+1)`) is lost
    there unless the trace reads `instance.epoch` or the jump is given a line. Left to lot 2. (Lot 2: TL22.
    No line and no field; the fork is on the wire by its batch, and `instance.epoch`, read in the function
    given as `journal`, is the epoch of the record.)
11. **A cancelable action whose own function jumps onto the number it started from is presented** (read on
    the code, not run). `call` holds a proposal as overtaken by comparing the step number before and after
    the action function (`factory.ts:726`, `waited: this.currentStep !== at`), and the counter of RS14 is
    read only for a proposal that waited (`factory.ts:1314-1318`). A function that calls `fork()` at the
    tip, `restore` to the number the instance has, or `rewindTo` then `fastForward`, leaves the number as it
    was: its cancelable proposal is presented, against RS14 ("the counter is compared, never the step
    number"). It is there since lot R5 for `restore`; `fork()` at the tip makes it a plain case. The gate
    is behind the same test (`factory.ts:1314-1315`): a gated action whose function restores to the number
    it has, with other control states, is presented without `isAllowed` being asked again.
    **Ruled on 2026-12-27 (L2-03): it is a defect of lot R5 against RS14 and S2, not a rule of lot 2, and
    lot 2 does not carry its repair.** The repair read on the code is one comparison more at
    `factory.ts:726`, `waited: this.currentStep !== at || this.clock !== clock` (the clock is read at 723):
    a changed line of `Engine.call`, on the step path of every instance. G-off-1, as the arbiter read it
    for lot 1 (`GOFF` 1.1 to 1.3), leaves no line there to a lot of this contract, and the first writing of
    G2-off-1, which let the arbiter grant one, is withdrawn. So: (1) the rule stays RS14, stale, and S2,
    the gate asked again (TL11, d); (2) the repair is queued apart from the time-travel lots, as a
    correction of lot R5: its own commit, its tests first (X1: `forkThenCancelable` at the tip is discarded
    `STALE_PROPOSAL`; X2: the same with a `restore` to the number the instance has, history off; X3: a
    gated action whose function restores to its number with control states that close the gate is
    discarded `UNAUTHORIZED`, history off), judged as any change of the step path by the protocol of Gate 5
    against its parent; (3) no test of lot 2 pins either behaviour for a cancelable or gated action whose
    function jumps onto its number (F30 keeps its first half only). *Reading declared:* G-off-1 and
    G2-off-1 judge the diffs of the lots of this contract; a correction of an older rule, measured by its
    own gate, is not one of them. If the session reads G-off-1 as covering it too, the repair waits for
    Daniel's sentence on G-off-1 (`GOFF` 1.3), and nothing of lot 2 waits with it.
12. **Tests of the parent change with the fork**, by the amendment of A2-B7, A2-B9, A2-B11, A2-B12 and
    RS5b, not by a regression: three of Crafter's alpha.2 format (`epoch-format.test.ts` 12, 15, 16) and
    the tests of Ravioli that read a batch number or the epoch of the container after a jump. They are
    listed, each with its new reading, in "Lot 2: the Crafter half" and "Lot 2: the tests to write".
13. **A `fork()` asked by an observer that a navigation woke is refused** (`INSTANCE_BUSY`: TL11, point 3;
    test F12), as a `restore` asked by an observer is (T51). "Rewind, and fork as soon as the past shows"
    is two calls of the application, one after the other, not an observer of the model.
14. **For lot 3: an origin that looks like an epoch.** The key of a step is `<origin>.<n>` there (TL4) and
    the default key of a root transaction in an epoch above 0 is `<epoch>.<number>` (EP19): an origin named
    `2` gives the key `2.7` to its seventh proposal, which is also the default key of the batch (2, 7). Lot
    2 gives no key to a step, so nothing meets today; lot 3 reads it before it takes its key.
15. **The line references of lot 1's clauses are stale** (L2-15; read by the contradictor on `5eccadb`):
    TL11, point 3, `factory.ts:1056` is `:1091`, `:1109`, `:1204`; point 2, `1047-1051` is `1081-1085`; TL2,
    `462-468` is `487-496`; TL10, `540-549` is `547-557` and `569-578`; TL4, `1376-1383` is `1542-1550`.
    They are not refreshed here: the file moves again with the change of `GOFF` 1.4, and this branch is
    rebased on lot 1. They are refreshed once, on lot 1's branch, after that change. The references lot 2
    wrote (`factory.ts:633`, `:726`, `:1314-1318`, and Crafter's) are those of `5eccadb`. (2026-12-27: the
    branch was merged with lot 1, not rebased, at `400c080`: "Lots", the parent. The references are still
    not refreshed here, for the same reason; `factory.ts` on this branch is now that of `cacd2b5`.)
16. **The house idiom for "at creation" runs at every `fork()`.** A reaction whose `when` is
    `outcome === undefined` (`test/reset.test.ts:43-57`) runs at creation, at a `reset`, at a `restore`
    given without an outcome, and, from lot 2, at each `fork()` (TL11). With "undo, then act" a `fork()` is
    an everyday call: a reaction that loads or initialises would run at each. One meant for the creation
    alone is declared `once`. To say in the documentation of `fork`; it is point 1 of "Lot 2: two points
    for Daniel".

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

Added with lot 2 (2026-12-27):

29. `fork()` takes no argument, and one that is given is `INVALID_VALUE`. *`fork(3)` read as "fork at step
    3" would fork in silence where the instance stands; the refusal leaves room for an option later.*
30. `fork()` is allowed at the tip. *A `restore` to the state the instance has opens an epoch too (RS5): one
    rule.*
31. With the history off `fork()` is `HISTORY_DISABLED`. *TL2: every call of this contract answers so, and
    the step path of such an instance gains nothing; it has `restore`.*
32. The reactions of the arrival of a `fork()` are given no `outcome`. *Nothing was proposed, and a jump is
    told by no outcome (RS8); the buffer keeps no record (M-on-1 bounds an entry by its batch); given the
    record of the step again, a reaction that acts on what was accepted would act twice for one action.*
    It is the one choice of the arrival that Daniel's rules do not settle: point 1 of "Lot 2: two points for
    Daniel".
33. The landing of a `restore` and of a `reset` is Crafter's fork on every instance, history off included.
    *"Step and epoch in batches and hydration" is Daniel's for every instance; one code for a landing.*
34. On an instance whose history is on, a test reads the `id`, the `epoch`, the `forkFrom` and the `base` of
    a fork batch, never its `patches`. *Lot 3 writes the stamp of the fork in it (TL3, TL17).*
35. A record carries no epoch, and the journal no line for a landing. *TL22: the wire tells the fork; a
    field on the record is a cost on the step path of every instance.*
36. `opener` is not built. *TL23: `owned` and the facade made its answer constant.*
37. `epoch` stays left out at 0 in what Crafter builds, against choice 71 as it was written. *Shipped in
    alpha.2 (A2-B3): a container that never forks builds the alpha's batches, to the character.*
38. The transformation runs once after a `fork()`, as after a `restore`, also when nothing can differ. *One
    rule for the end of a chain (RS11); what the reactions of the arrival propose lands in that run.*
39. Nothing leads back to the branch a `fork()` left. *Daniel's "undo, then act": the steps undone are not
    part of the new epoch. Keeping them is a tree of branches, which lot 4 opens for predictions only.*
40. A cancelable action whose function forks is stale by RS14, which compares the counter, never the number;
    lot 2 does not repair the code that misses it when the number did not move, and does not pin it.
    *The repair is a line of the step path of every instance; it is a correction of lot R5, queued apart
    (Finding 11).* (Reworded on 2026-12-27: the first writing had lot 2 pin "stale" by test F30.)

Added by the arbitration of lot 2 (2026-12-27):

41. Lot 2 is closed until lot 1 is green, the Crafter half included. *"None is started before the one before
    it is green"; lot 1's guard is not met at `5eccadb` and its measures are not read; lot 2's guards are
    written on the classes that lot 1's change creates.*
42. From lot 2, a layer that follows an instance whose history is on is a mirror that applies every batch,
    and publishes by `lastStepBatch` and `forkFrom`. *Skipping the navigation batches loses the state at a
    fork from the past, with no error.*
43. The base of the buffer keeps the control states of the step before it. *The reactions of the arrival of
    a `fork()` are then given the true ones on every position, as a `restore` gives those it was handed; it
    is one reference, on the path of an instance whose history is on only.*
44. The limit of the ids across two lives of a container is stated and pinned, not removed. *It exists today
    with the batch number; removing it is a rule on origins, which is not this lot's.* **[Amended,
    2026-12-28]** The refusal is gone: under the default key an id already held takes the next free rank
    (`packages/crafter/spec/FREE-RANK.md`). Ids are still not unique across two lives (FR-L1), and no rule on
    origins was added.
45. In Crafter, `begin` keeps the key as it is given and `newId` builds the default one. *The only place
    that tells a default key from a caller's key equal to it, and it builds no text for a transaction that
    mints nothing.*
46. The measures of lot 2 take the protocol of `TT-LOT1-GOFF.md` by name, and every blank is given its
    number before any figure. *Lot 1 needed a ruling to read M-on-5; no written threshold is moved.*
47. Of the points of lot 2 that an application can see, the arbiter decides those that follow from RS5,
    RS8, RS10, RS14, the logical clock and "step and epoch in batches"; two go to Daniel. *The relay's
    instruction of 2026-12-27.*

## Lots

In order. Each lot is tested and shipped alone; none is started before the one before it is green.

**The gate of lot 2 (2026-12-27; L2-01).** Lot 1 is not green. By the arbiter's ruling
(`~/dev/_perf-ravioli/TT-LOT1-GOFF.md`, `GOFF`), its guard G-off-1 is not met at `5eccadb` (three tests
where the rule allows one: `GOFF` 1.3) and is owed the change of `GOFF` 1.4 (the read-only gate leaves
`Engine` for a subclass, `TimedEngine`, chosen at `create`); none of its eight verdict lines is read
(`GOFF` 3.8). **No code of lot 2 starts and no test of lot 2 is run, in Crafter or in Ravioli, before:**
(a) the change of `GOFF` 1.4 and the bench commit of `GOFF` 3.2 are committed; (b) the report of `GOFF` 3.8
is written and its eight lines are read by the session; (c) that report says "no loss off", and neither
M-on-1 nor M-on-2 sends lot 1 back to the arbiter. M-on-3 to M-on-5 decide the default of `history` and do
not hold lot 2. A lot 1 that comes back to the arbiter (a `LOSS`, a `MORE`, a `LOSS` on arm M) keeps lot 2
closed until it is ruled. (Amended on 2026-12-27: the first writing also closed the writing of the tests.
The tests of both halves were written and committed ahead, `31e4630` then `7c943d7`, with nothing run. It is
accepted after the fact, on the two conditions of "Lot 2: the tests to write"; the risk taken is that a lot 1
that comes back with another layout sends some of them back to their author.)
**No waiver for the Crafter half.** Its source is not touched by `GOFF`, but its parent is the same commit,
its measures need the same machine alone, and a `LOSS` on arm M would bring back to the arbiter the very
class layout that G2-off-1 is written on.
**The parent of lot 2** is the head of lot 1 once green, called **`LOT1`** in this file. This contract stays
on its branch (`spec/time-travel-lot2`, made from `5eccadb`). **Amended on 2026-12-27, after the merge
`400c080`: the branch was not rebased, it was merged.** It now holds `integ/time-travel-views` (`cacd2b5`):
lot 1 with the change of `GOFF` 1.4 (`TimedEngine`), the guards of alpha.6, and the views (lot 1 of
`VIEWS.md`, the joins, the views entry) with their contract under time travel (`TIME-TRAVEL-VIEWS.md`). So
"rebased on `LOT1`" reads "merged with `LOT1`", here and below: the tests of lot 2 are commits of this branch
(`31e4630`, `7c943d7`, `32bbea1`), and a merge keeps them as they are. When the head of lot 1 that is accepted
is not `cacd2b5`, it is merged the same way. **The merge opens nothing**: it brings the code of lot 1, not its
acceptance, and the gate above stays as written. Where a line of code is cited by the text of lot 2 written
before the merge, it is a line of `5eccadb`, to be found again here (Finding 15); the lines cited by "Lot 2:
fork" of `TIME-TRAVEL-VIEWS.md` are lines of `400c080`.
**Amended on 2026-12-28, after the merge `b4790b9` (arbiter; `TT-LOT2-RULINGS.md`, "The parent of the
sitting").** Lot 1 was accepted and merged into dev at `5a3e7f7`, which this branch took at `abd4dbb`. Dev then
gained `join` with `by` (`1e7b62b`), and this branch took it at `b4790b9`, on the relay's order, so that the
lot can merge into dev once its measures hold. **`LOT1` is now dev `1e7b62b`, for every guard and every
measure of lot 2**, the builds of the sitting included: the parent is what the lot stands on, so that the
difference is lot 2 alone. Checked on the commits, with nothing run: `1e7b62b` is the merge base of dev and
of the branch; `git diff --numstat 1e7b62b 797ecf3 -- "packages/*/src/*"` gives ten files, the same ten with
the same counts as `5a3e7f7` against the branch before the merge (Crafter: `apply.ts`, `core.ts`, `fork.ts`,
`hold.ts`, `index.ts`, `schema.ts`; projections: `adapters/container.ts`; ravioli-next: `factory.ts`,
`history.ts`, `read-container.ts`); `join` touched no file of `packages/crafter`, of
`packages/ravioli-next/src` or of a bench. So the diffs read for G1 and G2-off-1 are the same bytes, and those
readings stand. "The suite of `LOT1`" (G2-off-3) is the suite of `1e7b62b`, the tests of `join` included: it
is run green at the tip of the branch, on a PC, before anything is measured (`GOFF` 3.1, 3).

| Lot | Scope | Clauses | Needs from Crafter | Test files |
|---|---|---|---|---|
| **1. Looking at the past** | C72: `container.applyPatches`. Then Ravioli: the option `history`; the buffer on one path; `instance.history` (`size`, `length`, `oldest`, `tip`, `lastStepBatch`); `instance.detached`; `rewindTo`, `fastForward`; the read-only gate; `restore` and `reset` cut the path; the guards G-off and the measures M-on | `API.md` AP1 to AP8; TL1, TL2, TL6 (one path), TL7, TL8 (five reads), TL10, TL10b, TL11 (the two calls), TL16 (but "After a correction") | `applyPatches` (choice 72) | Crafter: `test/named/apply-patches.test.ts`, `test/types/apply-patches.ts`, `test/replay/apply-patches-replay.test.ts`. Ravioli: `test/history-rig.ts`, `test/history-option.test.ts`, `test/history-off.test.ts`, `test/history-rewind.test.ts`, `test/history-detach.test.ts`, `test/history-representation.test.ts`, `test/history-walk.test.ts`, `test/types/history.ts`, `test/history-guards.test.ts` (on the alpha.6 guards, merged) |
| **2. Writing from the past** | C71: Crafter's `fork`, the fork batch, `forkFrom`, the dated hydration, the epoch in the default keys (choice 71 read again: "Lot 2: the Crafter half"). Then Ravioli: `fork()`; `restore`, `reset` and `fork()` land by Crafter's fork, so the pair of the batches is the pair of the timeline; the buffer across a fork; `forkFrom` and `fork` on the facade; the guards G2-off and the measures M-fork | TL11 (`fork`), TL6 (the cut of a fork), TL8 (`lastStepBatch`), TL16 (the pair of the batches), TL17 (made here, in place), TL20 to TL23; EP1 to EP22 of choice 71 as amended | `fork`, the fork batch and its `applyBatch`, `forkFrom`, the dated hydration, the epoch in the default key, `FORK_NOT_AT_REST` (choice 71, on `feature/crafter-epoques`, less `opener`) | Crafter: 51 tests ("Lot 2: the Crafter half"). Ravioli, F1 to F43: `test/history-fork.test.ts`, `test/history-fork-wire.test.ts`, `test/history-fork-arrival.test.ts`, `test/history-fork-representation.test.ts`, `test/history-fork-journal.test.ts`, `test/types/history-fork.ts`, and F34 in `test/history-guards.test.ts` (on the alpha.6 guards, merged); the tests of the parent read again (T43, T45, T64 of `test/restore.test.ts` and those listed with them). The views across a fork (`TIME-TRAVEL-VIEWS.md`, "Lot 2: fork", TV16 to TV24): TV-T41 to TV-T58 in six files `test/history-view-fork*.test.ts`, and AF1 to AF6 in `packages/projections/test/adapter-fork.test.ts` |
| **3. The stamp** | The root model `{ model, stamp }`; the key of the step transaction; `factory.historySchema`; no `unchanged` | TL3, TL4 | nothing (public constructors, `frozen`, the transaction key) | `test/history-stamp.test.ts`, `test/history-mirror.test.ts`, `test/types/history-stamp.ts` |
| **4. Predicting** | `history.confirmed`, `confirm`, `instance.pending`, sibling entries, `history.compareTo`, `localFork` | TL6 (siblings), TL8, TL9, TL11 (`localFork`) | nothing | `test/history-pending.test.ts`, `test/history-compare.test.ts`, `test/history-local-fork.test.ts` |
| **5. The correction** | `correct`, the queue, `trajectory`, the race, `DUPLICATE_ACTION`, the guards at a replay; needs alpha.6 | TL5, TL10c, TL12 to TL15, TL16 (after a correction) | nothing | `test/history-correct.test.ts`, `test/history-queue.test.ts`, `test/history-trajectory.test.ts`, `test/history-replay-guards.test.ts`, `test/history-correct-walk.test.ts` |
| **6. A fork received, a new node** | The fork batch through `correct`; `create` with a hydration | TL17 (received), TL18, TL19 | nothing | `test/history-fork-batch.test.ts`, `test/history-hydration.test.ts` |

The link package comes after lot 6 and holds policy only. When the views are on `dev`, three tests join lot 1
or the views' lot, whichever lands second (`test/history-views.test.ts`): a projection follows a navigation by
its changes and lands once per call; a row whose item lives through the walk is the same object; the date of a
projection is the position. (Done, 2026-12-27: the views are on this branch, and their meeting with time travel
is `TIME-TRAVEL-VIEWS.md`: TV1 to TV15 and TV-T1 to TV-T40 for lot 1; "Lot 2: fork", TV16 to TV24, for lot 2.)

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

## Lot 2: the Crafter half (choice 71, read again)

The contract of choice 71 is the text of the branch `feature/crafter-epoques` at `635f4e9`,
`packages/crafter/spec/API.md`, lines 8247 to 8889: EP1 to EP22, WO1 to WO7, RV1 to RV8, 62 tests, ten
choices; that branch has no code and no test file for it. It was written on 2026-12-21: before alpha.2
shipped the format (choice 73), before `owned` (choice 74), before the step became the tick. This section is
its reading against the code of `5eccadb` (Crafter's source there is the one lot 1 ships: `GOFF` changes
`factory.ts` alone). The lot is built on `LOT1` and opens when the gate of "Lots" does. **The first act of
the lot is to bring that text into `API.md` of this branch with the amendments below**; then the tests,
red; then the code; and only then the Ravioli half.

**What Crafter has today** (`packages/crafter/src`):
- the read `epoch` on the three containers (`index.ts:50-52`, `:135-136`; `observable.ts:44-45`), which
  nothing moves (`core.ts:239-240`; A2-B2);
- `epoch` in a batch, left out at 0 (`core.ts:1098-1099`), and in the hydration (`core.ts:54-58`); a
  container made from a hydration starts at its pair (`index.ts:126-129`);
- `applyBatch` that judges the pair of an ordinary batch (`apply.ts:43-45`);
- `applyPatches` (choice 72) and `owned` (choice 74);
- a default key that is `batchId + 1` in every epoch (`core.ts:858`; A2-B9), the prefix of the ids being
  built at the first id a transaction mints (`core.ts:368`).

**What is missing, and lot 2 needs.** Nothing of it exists: no line of `packages/crafter/src` holds `fork`,
`forkFrom`, `opener` or `FORK_NOT_AT_REST`.
1. `container.fork(fn, { step, key? })`: the root transaction that lands the container on (epoch + 1, step),
   whatever the step and whether or not anything differs (EP4 to EP8).
2. The fork batch: one for every fork that commits, `[]` for patches when nothing differs, with `forkFrom`
   and `base` (EP9, EP10).
3. `applyBatch` of a fork batch on the pair of its `base`, and the judgment of the form of `forkFrom` and
   `base` (EP11, EP13, EP14).
4. The read `container.forkFrom`; `forkFrom` in the hydration and in a container made from one (EP16, EP17).
5. The default key that carries the epoch above 0 (EP19, EP20). **Without it lot 2 breaks a `restore`**:
   today the batch number never comes back, so no default id is minted twice; once a landing puts the
   container on k, the step k + 1 would mint the ids that the first step k + 1 minted, and be refused
   `DUPLICATE_ID` when the given state still holds those nodes (test F19).
6. The code `FORK_NOT_AT_REST` and the refusals of `fork`, in the order of `hold` (EP5).
7. The held step read on pairs: a fork refused while a step is held, a fork batch applied while one is
   (EP21).
8. The types: `ForkOptions`, `Batch['forkFrom']`, `Batch['base']`, `Hydration['forkFrom']`.

Not needed and not built: `opener` and `container.origin` (TL23); `hash`, for which EP22 keeps a name and
builds nothing.

**The reading.**

| Text of choice 71 | In lot 2 | Reason |
|---|---|---|
| EP1, EP2 | Stand. The read `epoch` is there (A2-B1); `forkFrom` is new | |
| EP3 | Stands, but its paragraph "A published step is never taken back … its pair is never produced again", which TL16 replaces | The step is the tick and goes back with a navigation (Daniel, 2026-12-22) |
| "A fork of Crafter is the authority's; a local fork is Ravioli's" | Stands, but "`instance.stepId` is `container.batchId`, as everywhere" and "`instance.position`", which TL16 and TL21 replace | Same |
| EP4, EP5 | Stand, less the option `opener`. On a container created with `owned: true`, `fork` is a call of its owner as `transaction` is (OW1) | TL23; choice 74 |
| EP6 to EP9 | Stand | |
| EP10: "`epoch` is present in every batch Crafter builds, 0 included" (decision 3) | `epoch` is left out at 0, as shipped; a fork batch always carries it, its epoch being above 0. The rest of EP10 stands | A2-B3, A2-B4 |
| EP11 | Stands. It amends A2-B7: `forkFrom` and `base` are read and judged from now on; `hash`, and a field Crafter does not know, still travel unread | |
| EP12 to EP15 | Stand (the rows of an ordinary batch are A2-B6) | |
| EP16: "`{ batch, epoch, state }`" | `{ batch, state }` in epoch 0, `{ batch, epoch, state }` above, with `forkFrom` when the container has one | A2-B5 |
| EP17 | Stands. A hydration of an epoch above 0 that has no `forkFrom` (one that alpha.2 accepts) is accepted: `forkFrom` is `undefined` | A2-B5 |
| EP18: "carry `epoch` too, always 0" | The other containers build no `epoch` key and keep the read (A2-B8); they have no `fork` and no `forkFrom` | Choice 73 |
| EP19, EP20 | Stand, and replace A2-B9 with its stated limit. The number in the key is the batch's, `batchId + 1`: on a container that Ravioli navigates it runs ahead of the step (ENTORSE 1), and the keys stay unique, because inside an epoch `batchId` goes down only at the undo of a held step, whose nodes are dead (HS13 c) | Finding 6, settled by reading |
| EP21, EP22 | Stand | |
| WO1 to WO7, RV7, `container.origin`, decision 8, G3's case `root field, opener` | Not built | TL23 |
| RV1 to RV6, RV8 | Taken by TL20. RV2 ("one number again") holds until a navigation (TL21) | |
| AP1 of choice 72, from which "in `fork`" was removed | Back: a fork is a root transaction, and `applyPatches` is a write of it | Lot 6 writes the patches of an authority's fork batch inside a fork (TL18) |
| "How it is built": line references at `b7332de` | `core.ts:1098-1099` (the batch literal), `:858` (the default key), `:368` (the prefix of the ids), `:1248` (`seal` takes the number of the batch); `apply.ts:43-45`; `hold.ts:108`, `:323`; `index.ts:126-136` | The files moved |
| G1: a list of files identical to the parent's | The rule, not the list: no line is added to a write, to `begin`, `prepare`, `wake`, `nested`, `track` nor `record`; `fork` is in a file of its own that no engine file imports. What may differ from `LOT1`, and nothing else. **`core.ts`**: the field `forkFrom`; in `begin`, line 858 becomes `this.stepKey = key` (a line changed, not added: one test and one addition less per root transaction); `newId` (line 368), the only reader of `stepKey`, builds the default key when it is `undefined`: the number `batchId + 1` in epoch 0, the text `<epoch>.<batchId + 1>` above (EP19), so no text is built for a transaction that mints nothing, and a key the caller gives is never taken for the default; in `prepare` (corrected on 2026-12-27: not `seal`, which builds nothing), the two lines that build the literal of a batch and attach `epoch` to it (`:1098-1099`), so that the field can be in the literal of a batch of an epoch above 0 (the test `this.epoch !== 0` that is there chooses; no test is added and no other line of `prepare` moves); `seal` where it takes the number of a batch (`:1248-1252`). **No line of `core.ts` for a fork batch with no patch** (ruled on 2026-12-27): `prepare` builds a batch only when something was touched and the patches are not empty (`:1094`, `:1097`), and keeps doing so; the fork's file calls `prepare` and `seal` itself, as `hold.ts:95-104` does, and between the two gives the batch its pair, `forkFrom` and `base`, or builds the batch with no patch (choice 71, "How it is built"). **`apply.ts`**: the judgment of the pair (`:43-45`); the test of what was acquired (`:47-55`), which compares the number alone and must compare the pair; the move of the epoch and of `forkFrom` of a received fork batch before the replica's listeners are called. **`hold.ts`**: the pair. **`index.ts`**: the member, the read, the hydration. A fork gives `begin` its own key, `<epoch + 1>.<step>`, built in the fork's file. The reviewer checks that `newId` is still the only reader of `stepKey`, and that `batchId` does not move between `begin` and the last `newId` of a root transaction. A line needed elsewhere comes back to the arbiter before the code | The files of 2026-12-21 are not today's. L2-07: at line 368 a default key 8 and a caller's key 8 are one number, and building the text in `begin` would be paid by every root transaction of an epoch above 0. L2-08: a fork batch made at the tip has the number the replica already has |
| G2, G3 | Stand, against `LOT1`, with the judge of `bench/README.md` and the words of `GOFF` 3.6 and 3.9 (the range of an arm is [min, max] of all its passes; disjoint is `min(lot) > max(parent)`; bytes are equal within `max(8, 0.001 × med(parent))` per step). G2 keeps its written numbers: no ratio above 1.05 with disjoint ranges; the ranges overlap on its six named cases; a step for which no batch is built allocates no byte more. In epoch 0 a batch that is built has no field more than the parent's (`epoch` is left out at 0), so its bytes are equal. G3 gave no threshold: its two sentences on a step in an epoch above 0 (one that mints nothing allocates as in epoch 0; one that mints builds a prefix a few characters longer) are what the lot is expected to do, and are judged by M-fork-3 ("Lot 2: the tests to write") as amended to the relay's ruling of 2026-12-27: "equal", with no allowance, so a step that mints after a landing and reads `MORE` comes back to the relay; its sentence on a fork ("the same root transaction plus a constant") is M-fork-1 and the constant of G2-off-2. New cases `root field, fork`, `root field, epoch 1`, `push, epoch 1` | L2-09 |
| G4 (the ten characters of `"epoch":0,`) | Withdrawn | A2-B3 |

**The tests of the Crafter half: 51** (50 at the first writing; test 65 and the amendment of test 39 come
from the arbitration). A test author who is not the core author; committed alone, before the code; red by
construction. Of the 62 of choice 71 (its "Tests to write", with its rig):
- **43 stand as written**: 1 to 14, 16 to 27, 29 to 33, 35 to 38, 40 to 46, and 62.
- **5 are amended**: 15 (no `epoch` key before any fork, the epoch after; an ordinary batch has neither
  `forkFrom` nor `base`); 28 (`{ batch, state }` with no `epoch` and no `forkFrom` key in epoch 0;
  `{ batch, epoch, forkFrom, state }` after a fork and steps); 34 (the free container and the observable
  container build no `epoch` key and accept a hydration without one); 39 (it gains the case "in epoch 1,
  a key the caller gives as the very number the default would use, `batchId + 1`: the id carries no
  epoch", `o:8:0` where the default gives `o:1.8:0`); 60 (the types, less `origin`; `epoch` stays optional
  on `Batch` and on `Hydration`, as shipped: `core.ts:43`, `index.ts:29`; Choice 37).
- **14 are dropped**: 47 to 59 and 61 (`opener`, `container.origin`).
- **3 are new.** 65, in `test/named/epoch-batches.test.ts`: "a fork batch at the number the replica has
  (a fork made at the tip), a replica with no `onError` and a listener that throws: what `applyBatch`
  throws is the listener's error, not `BAD_PATCH`, and the pair moved; a listener of the replica reads
  the new pair and the new `forkFrom` on the replica when it is given the fork batch" (EP14; L2-08). 63, in `test/named/epoch-pair.test.ts`: "on a container created with `owned: true`, `fork`
  lands and gives its batch as on any container; in the new epoch the signal of a `custom` object outside a
  transaction is still refused `WRITE_OUTSIDE_STEP`" (EP4; OW1, OW4). 64, in
  `test/named/epoch-batches.test.ts`: "`applyPatches` inside a `fork`: the patches are written and the fork
  batch carries their net change, with `forkFrom` and `base`; a list that is refused (`BAD_PATCH`) leaves the
  fork open, and what its caller wrote before it lands" (AP1, AP4, EP9).

**Tests of the parent that are read again** (Finding 12), by the same author, in the same commit:
`test/named/epoch-format.test.ts` 12 (a batch that carries `forkFrom` or `base` is judged by EP11: the
malformed ones of the test are `BAD_PATCH`; `hash` still travels and changes nothing), 15 (at (3, 7) the key
of the next step is `3.8`; in epoch 0 it is `8`, as today), 16 (the stated limit is gone: the step passes
and mints `o:1.1:0`);
`test/replay/epoch-format-replay.test.ts` where it compares states with their ids between epoch 0 and epoch
5 (the ids differ from the first node minted). In epoch 0 nothing a test can read differs: every other test
of Crafter passes as it is. **`test/types/free-container.ts` is not among them** (corrected on 2026-12-27:
the first writing had its `ContainerKeys` gain `fork` and `forkFrom`). That type is
`keyof FreeContainer<Doc>` (its lines 93-96), and a free container has neither member (EP18; test 60): the
file stays as it is. The members of the container with a schema are read by test 60, in
`test/types/epoch.ts`.
**EP15 is amended in `API.md`** (same day, on the test author's reading): a replica that wrote locally
refuses the batch its source sends next, and nothing more is promised, because the pair counts and does not
compare contents; test 27 pins exactly that, and Crafter is asked nothing more.

## Lot 2: the tests to write

A test author who is not the author of the code; committed alone, before the code; red by construction.
None is run before the gate of "Lots" opens. **Crafter first** (the 51 tests above, then its code,
reviewed). **Then Ravioli: 43 tests**, F1 to F43 (all on the branch as it is, since the merge `400c080`: F34
stood on the guards of alpha.6, which are merged here, and is no longer skipped), and the tests of the parent
read again. **The views across a fork have their own list**, 18 tests in Ravioli and 6 on the container
adapter of the projections: `TIME-TRAVEL-VIEWS.md`, "Lot 2: fork".
**The order they were written in** (2026-12-27): Ravioli's first (`31e4630`), Crafter's after (`7c943d7`),
both ahead of the gate, nothing run. **The order of the work does not change**: Crafter's tests red, its
code, its review, and only then Ravioli's. What the early writing changes is two checks, both conditions:
(1) when the gate opens, both sets are on `LOT1` (by a merge, not a rebase: "Lots", the parent) and each author confirms that they compile against
its rigs (lot 1's change alters no test: `GOFF` 1.4, item 6); (2) Ravioli's tests were written on the
contract's reading of Crafter, not on its code, so they are run for the first time once the Crafter half is
green, and their author then confirms that each is red for its own reason (a member or a behaviour of
Ravioli that is missing), not because the rig fails on Crafter, and carries into them whatever the Crafter
half amended meanwhile (EP15 changes none of them). That pass is a commit of tests alone, before any code
of the Ravioli half. F37 to F43 and the amendments of F9, F20, F22, F23, F25, F30 and F36 come
from the arbitration of 2026-12-27 (L2-13). Each title starts with its number and the clauses it pins.

**The rig, `test/history-rig.ts`**: four functions are added; those of lot 1 are unchanged.
- `mirrorOf(f, schema = Board)`: a Crafter container made from a JSON copy of `f.container.getHydration()`,
  with the origin `'m'`, fed by `f.container.subscribe` with a JSON copy of each batch. It returns
  `{ mirror, errors, batches }`: what `applyBatch` threw, and the batches received, in order. **It is the
  one place that lot 3 changes** (the schema becomes `factory.historySchema`).
- `same(f, m)`: expects `m.errors` empty, `m.mirror.getSnapshot()` equal to `f.container.getSnapshot()`, and
  `epoch`, `batchId` and `forkFrom` equal on `m.mirror` and on `f.container`.
- `pair(c)`: `[c.epoch, c.batchId]`.
- `still(run, call)`: `unmoved(run.f, call)`, and besides `run.f.container.epoch`,
  `run.f.container.forkFrom`, `run.journal.length` and the identity of `run.f.lastProposal` are what they
  were; it returns what the call threw.

**What a test may pin.** On any instance: the `id`, the `epoch`, the `forkFrom` and the `base` of a batch;
the `batch`, the `epoch` and the `forkFrom` of a hydration; the keys of a hydration. On an instance whose
history is on, never the `patches` or the `inverse` of a batch, nor the `state` of a hydration (TL3; Choice
34): that a fork writes nothing is read on the snapshot and on the readers of the model.

**`test/history-fork.test.ts`** (unless said: `hist(true)` and `s = await counts(f, 5)`)
- F1 [TL11, TL21] a fork from the past. `rewindTo(2)`; `f.fork()` returns `undefined`. The snapshot equals
  `s[2]`; `stepId` 2; `epoch` 1; `detached` `false`; `tip` 2, `length` 2, `oldest` 0; `lastProposal`
  `undefined`; the control states are `['POSITIVE']` and the very list read before the fork; `pair(f.container)`
  is `[1, 2]`; `f.container.forkFrom` is 2.
- F2 [TL11] at the tip. No navigation; `f.fork()`: the snapshot equals `s[5]`; `stepId` 5; `epoch` 1;
  `length` 5, `tip` 5, `oldest` 0; `detached` `false`; `lastProposal` `undefined`; the pair is `[1, 5]`,
  `forkFrom` 5. A second `f.fork()`: `epoch` 2, the pair `[2, 5]`, the rest as before.
- F3 [TL6, TL11] at the base. `history: 2`, five steps (`oldest` 3); `rewindTo(3)`; `f.fork()`: `length` 0,
  `oldest` 3, `tip` 3, `stepId` 3, `epoch` 1, `detached` `false`; `rewindTo(2)` is `OUT_OF_BUFFER`.
- F4 [TL6, TL11, TL16] the branch ahead is dropped, the path below is kept. `rewindTo(2)`, `fork()`.
  `fastForward(3)` is `OUT_OF_BUFFER`, checked with `still`; `fastForward()` gives no batch and leaves
  `batchId`. `rewindTo(0)`: the snapshot equals `s[0]`, `stepId` 0, `detached` `true`, `epoch` 1, the
  control states `[]`. `fastForward(1)`: `s[1]`. `fastForward()`: `s[2]`, `stepId` 2, `detached` `false`.
- F5 [TL6, TL11, TL21] the new path. `rewindTo(2)`, `fork()`, `await setCount(9)`: `stepId` 3; `epoch` 1;
  `length` 3, `tip` 3; the count 9; the last line of the journal is `stepped` with `step` 3; the pair is
  `[1, 3]`. `rewindTo(2)`: `s[2]`. `rewindTo(1)`: `s[1]` (across the fork step). `fastForward()`: the count 9,
  `stepId` 3, `detached` `false`. `epoch` reads 1 all along.
- F6 [TL11] the refusals and their order. (a) `build(boardBase(), boardInput())` (off), two steps, a
  subscriber: `f.fork()` throws `HISTORY_DISABLED`, the message contains `history`; the snapshot, `stepId`,
  `epoch`, `container.batchId`, `container.epoch` and the count of batches are unmoved. (b) From a computed
  (the idiom of T51): on, `TRANSACTION_IN_COMPUTED`; off, `HISTORY_DISABLED`. (c) Busy, at the five places
  of T51 (a reaction, a mutator, an observer that a step woke, during a save, a call that waited):
  `INSTANCE_BUSY`, the message contains `fork`; nothing changed. (d) From a computed read while the instance
  is busy (the idiom of T51b): `TRANSACTION_IN_COMPUTED`. (e) An argument, through `any`: `f.fork(3)`,
  `f.fork(null)`, `f.fork({})`, attached and detached: `INVALID_VALUE`, the message contains `rewindTo`;
  checked with `still`. `f.fork(undefined)` forks. (f) Busy and an argument: `INSTANCE_BUSY`.
- F7 [TL10b, TL11] the ways out. The base has `probe` (H30). Detached on step 2: the message of
  `f.actions.probe()` contains `fastForward` and `fork`; `f.restore(nowOf(f))` throws `DETACHED_READONLY`.
  `f.fork()`; `await f.actions.probe()` runs its function once; `f.restore(nowOf(f))` lands: `epoch` 2.
- F8 [TL11, TL22; RS8] no record. `last = f.lastProposal` (the record of step 5). `rewindTo(2)`, `fork()`:
  the journal has no line more; `f.lastProposal` is `undefined`. `await setCount(9)`: one line more; its
  `seq` is `last.seq + 1`, its `step` 3, its `proposalId.n` 6; it has no `epoch` key.
- F9 [TL8, TL11] who wakes. One `onModel` reader per read: `count`, `stepId`, `controlStates`, `epoch`,
  `detached`, `history.length`, `history.tip`, `history.oldest`, `lastProposal`; and one that reads them
  all. `rewindTo(2)`; then `fork()`: one run more for `epoch`, `detached`, `length`, `tip`, `lastProposal`
  and the reader of all; none for `count`, `stepId`, `controlStates`, `oldest`. On a second instance,
  `fork()` at the tip: one run more for `epoch`, `lastProposal` and the reader of all; none for the others.
  A second `fork()` in a row there (`lastProposal` is already `undefined`): one run more for `epoch` and
  the reader of all; none for `lastProposal` nor the others.
- F10 [TL6] the size still bounds the path. `history: 3`, five steps (`oldest` 2); `rewindTo(3)`; `fork()`:
  `length` 1, `oldest` 2, `tip` 3. Three steps (`setCount(7)`, `setCount(8)`, `setCount(9)`): `length` 3,
  `oldest` 3, `tip` 6. `rewindTo(3)` gives `s[3]`; `rewindTo(2)` is `OUT_OF_BUFFER`.
- F11 [TL21] two forks, and a walk across both. `rewindTo(2)`, `fork()`; `setCount(7)`, `setCount(8)`
  (steps 3 and 4; `t3` is the snapshot after step 3); `rewindTo(3)`; `fork()`: `epoch` 2, the pair `[2, 3]`,
  `forkFrom` 3, `tip` 3. `rewindTo(0)`: `s[0]`, `epoch` 2. Three calls `fastForward(f.stepId + 1)`: `s[1]`,
  `s[2]`, `t3`; `detached` is `false` after the last. `fastForward(4)` is `OUT_OF_BUFFER`.
- F12 [TL11; Finding 13] a fork asked by an observer of a navigation. Created with `collecting().options`;
  an autorun that, once armed, calls `f.fork()` when it reads a count of 2. Armed, then `rewindTo(2)`: it
  returns; `errors` holds one error, of code `INSTANCE_BUSY`; `epoch` 0; `detached` `true`; `tip` 5.
- F40 [TL11; RS3] an observer that a fork woke asks for a landing or a navigation. Created with
  `collecting().options`; an autorun that, once armed, when it reads `epoch` 1, calls `f.fork()`,
  `f.rewindTo(0)` and `f.restore(nowOf(f))`, each in its own `try`, and keeps the three codes. Five steps;
  `rewindTo(2)`; armed; `f.fork()`: it returns; the three codes are `INSTANCE_BUSY`; `epoch` 1; `stepId` 2;
  `detached` `false`; `tip` 2; one fork batch left and no other.
- F41 [TL6, TL11, TL20] a `restore`, then a `fork()`. Three steps, `given` taken after step 1 (as H11), a
  subscriber. `f.restore(given)`: `epoch` 1, `length` 0, `oldest` 1, `tip` 1. `f.fork()`: `epoch` 2;
  `stepId` 1; `length` 0, `oldest` 1, `tip` 1; `detached` `false`; the pair `[2, 1]`, `forkFrom` 1; its
  batch has `id` 1, `epoch` 2, `forkFrom` 1, `base` `{ epoch: 1, id: 1 }`; `rewindTo(0)` is `OUT_OF_BUFFER`.
  `await setCount(9)`: `stepId` 2, a batch with `id` 2 and `epoch` 2; `rewindTo(1)` lands on the given
  state.
- F42 [TL8, TL11, TL20] a `fork()` on an instance that never stepped. `hist(true)`, a subscriber:
  `f.history.lastStepBatch` is `undefined`. `f.fork()`: one batch, `id` 0, `epoch` 1, `forkFrom` 0, `base`
  `{ epoch: 0, id: 0 }`; `f.history.lastStepBatch` is 0, read with `toBe(0)` (a test of truthiness would
  take it for "none"); `stepId` 0; `length` 0, `tip` 0; `f.container.forkFrom` is 0. `await setCount(1)`: a
  batch with `id` 1 and `epoch` 1; `lastStepBatch` 1.

**`test/history-fork-wire.test.ts`** (unless said: `hist(true)`, `m = mirrorOf(f)` made at creation,
`s = await counts(f, 5)`)
- F13 [TL11, TL20; EP9] the fork batch, from the past. A subscriber keeps each batch with what it reads
  then: `[f.epoch, f.stepId, f.detached, f.history.lastStepBatch]`. `rewindTo(2)`: the navigation batch has
  the `id` 6 and no `epoch` key. `fork()`: exactly one batch more, with `id` 2, `epoch` 1, `forkFrom` 2,
  `base` `{ epoch: 0, id: 6 }` and an array `inverse`; read in the listener: `[1, 2, false, 2]`.
  `setCount(9)`: one batch, `id` 3, `epoch` 1, neither `forkFrom` nor `base`; `lastStepBatch` 3.
- F14 [TL20] the fork batch at the tip, twice. `fork()`: one batch, `id` 5, `epoch` 1, `forkFrom` 5, `base`
  `{ epoch: 0, id: 5 }`. `fork()`: one batch, `id` 5, `epoch` 2, `forkFrom` 5, `base` `{ epoch: 1, id: 5 }`.
- F15 [TL16, TL20; A2-F7] a mirror follows. `same(f, m)` after each of: the five steps; `rewindTo(2)`;
  `fork()`; two steps; `rewindTo(1)`; `fastForward()`; `fork()`; one step; `rewindTo(0)`; `fork()`; one
  step. At the end `pair(m.mirror)` is `[3, 1]`.
- F16 [TL21] the pair of the batches is the pair of the timeline. After `rewindTo(2)`: `container.batchId`
  is 6 and `stepId` 2. `fork()`: `pair(f.container)` equals `[f.epoch, f.stepId]`. Three steps: each batch
  has `[batch.epoch, batch.id]` equal to `[f.epoch, f.stepId]` read after the step, and `batch.id` equal to
  `f.history.lastStepBatch`. `rewindTo(3)`: `batchId` 6, `stepId` 3. `fork()`: the pair is `[2, 3]`.
- F17 [TL20; EP16, EP17] the dated hydration. `rewindTo(2)`, `fork()`, `setCount(9)`;
  `h = f.container.getHydration()`: `h.batch` 3, `h.epoch` 1, `h.forkFrom` 2. A Crafter container made from
  a JSON copy of `h` reads the pair `[1, 3]` and `forkFrom` 2; it applies the batch of the next step of `f`
  (`setCount(4)`) and its snapshot equals `f.container.getSnapshot()`; given the fork batch again it throws
  `BATCH_GAP`. On an instance that never forked, after five steps, the keys of `getHydration()` are
  `['batch', 'state']`.
- F18 [TL20; EP19] ids after a fork from the past. `hist(true)`, `m = mirrorOf(f)`: `addTodo('d')` (step 1;
  `d = todos.at(3)`, `idD = f.idOf(d)`), `setCount(1)`; `rewindTo(0)` (`isAlive(d)` is `false`); `fork()`;
  `addTodo('e')`: the last line is `stepped`; `e = todos.at(3)`, and `f.idOf(e)` is not `idD`.
  `rewindTo(0)`, `fastForward()`: `todos.at(3)` has the id of `e`. `same(f, m)`.
- F19 [TL20; EP19, EP20] ids after a `restore` to a lower number whose state holds the nodes. Twice: with
  `build(boardBase(), boardInput())` and with `hist(true)`. `addTodo('d')` (step 1; `d`, `idD`);
  `f.restore(wireOf(f))` (no outcome: step 0; `todos.at(3)` is `d`, alive); `addTodo('e')`: the last line of
  the journal is `stepped`; `stepId` 1; `todos.at(4)` is alive and its id is not `idD`; `todos.at(3)` is `d`.
- F20 [TL20; A2-F2, A2-F4] the facade. `f.container.forkFrom` is `undefined` at creation and after steps,
  k after a `restore` to k, `stepId` after a `fork()`. `Object.keys(f.container)` holds `forkFrom` and not
  `fork`. `f.container.fork(() => undefined, { step: 0 })` throws `CONTAINER_READ_ONLY`, the message
  contains `fork`, on an instance whose history is off, and on one whose history is on, attached and
  detached; nothing moved. The two reads of the facade are plain, not observable: an autorun that reads
  `f.container.forkFrom` and `f.container.epoch` and nothing else does not run again at a `fork()`, while
  one that reads `f.epoch` does (the sentence pins "not observable" and nothing more: an autorun that reads
  nothing tracked never runs again).
- F21 [TL6, TL20; RV3] `restore` and `reset` with the history on. Steps 1 to 3, `given` taken after step 1
  (as H11). `f.restore(given)`: one batch, `id` 1, `epoch` 1, `forkFrom` 1, `base` `{ epoch: 0, id: 3 }`; the
  pair `[1, 1]`; `length` 0, `oldest` 1, `tip` 1; `lastStepBatch` 1.
  `f.restore(nowOf(f, { outcome: given.outcome }))`, which changes nothing: one batch more, `id` 1, `epoch`
  2, `base` `{ epoch: 1, id: 1 }`. `f.reset(boardInput())`: one batch, `id` 0, `epoch` 3, `forkFrom` 0,
  `base` `{ epoch: 2, id: 1 }`; the pair `[3, 0]`. `same(f, m)` after each.
- F22 [TL7, TL10, TL21] a generated walk with forks (the generator of H45, three fixed seeds, `history: 16`,
  a declared `show`, `m = mirrorOf(f)`). Three hundred moves drawn among an action (as H45, and `putBack`
  of H51, which gives back the todo that the last `removeFirst` removed, under its id), a navigation to
  a step drawn in `[oldest, tip]`, `fork()` (one move in ten), and, when attached, `f.restore(nowOf(f))`
  (one move in thirty: the state it shows, given with no outcome, so it lands on step 0). A record is kept
  per step of the path (the snapshot, the sorted control states, `repOf(f)`); the records above the position
  are dropped at a `fork()`; at a `restore` the one record left is the state it showed, under step 0; an
  action or a `restore` drawn while detached is expected to throw `DETACHED_READONLY`. After each move: the
  snapshot, the control states and the representation equal the record of `f.stepId`; `detached` equals
  `stepId !== tip`; `f.epoch` equals `f.container.epoch` and the count of landings made (forks and
  restores); `same(f, m)`; after a `fork()` and after a `restore`, `f.container.batchId` equals `f.stepId`.
  The run fails when no fork was made from the past, none at the tip, no navigation crossed a fork step, no
  navigation went back over a `putBack` (the two navigation batches of H51) before a `fork()`, or no
  `restore` was drawn.
- F37 [TL16, TL20; Finding 9] a follower that publishes. `m = mirrorOf(f)` applies every batch. Beside it,
  a subscriber of `f.container`, placed after the mirror's, that reads `f.history.lastStepBatch` for each
  batch and, when it equals `batch.id`, pushes into `published` the entry
  `[batch.epoch ?? 0, batch.id, 'forkFrom' in batch, m.mirror.getSnapshot()]`. Five steps (`s[1]` to
  `s[5]`), `rewindTo(2)`, `fork()`, `setCount(9)` (`t`: the snapshot after it). `published` has seven
  entries: `[0, i, false, s[i]]` for i from 1 to 5; `[1, 2, true, s[2]]`; `[1, 3, false, t]`. The navigation
  batch (`id` 6) is not among them, and the mirror applied it: `m.batches` has eight batches and `m.errors`
  is empty. **The counter-case, pinned so that nobody builds on it**: a second Crafter container, made from
  the hydration at creation, that is given only the batches whose `id` equals `lastStepBatch` throws
  `BATCH_GAP` at the fork batch (its `base` is `{ epoch: 0, id: 6 }` and that container is at (0, 5)).
- F38 [TL20; ENTORSE 1] the hydration after a navigation. Five steps; `rewindTo(2)`:
  `f.container.getHydration()` has the keys `['batch', 'state']`, `batch` 6, and its `state` equals the
  hydration state taken after step 2 on a twin instance that ran the same two steps. `fastForward()`:
  `batch` 7 at `stepId` 5. `c`, a Crafter container made from a JSON copy of that hydration: `pair(c)` is
  `[0, 7]`. `await setCount(6)`: its batch has `id` 8 and `c` applies it. `f.fork()` at the tip: its batch
  has `id` 6, `epoch` 1, `forkFrom` 6, `base` `{ epoch: 0, id: 8 }`; `c` applies it: `pair(c)` is `[1, 6]`,
  `c.forkFrom` is 6, and its snapshot equals `f.container.getSnapshot()`. Then `rewindTo(5)`,
  `fastForward()`: `getHydration()` has `batch` 8, `epoch` 1, `forkFrom` 6 at `stepId` 6.
- F39 [TL20; EP20; `FREE-RANK.md` FR1] the second life goes on: with no key, an id the state holds takes the
  next free rank. History off, the default origin. *Rewritten by the defect fix of 2026-12-28: the first text
  pinned `DUPLICATE_ID` in life 2.*
  Life 1: `build(boardBase(), boardInput())`; `f.restore(wireOf(f))` (no outcome: (1, 0));
  `addTodo('d')`: `idD = f.idOf(todos.at(3))`; `saved = wireOf(f)`. Life 2: a new
  `build(boardBase(), boardInput())`; `g.restore(saved)` (no outcome: (1, 0), the todo `d` alive under
  `idD`); `await g.actions.addTodo('e')`: the status is `stepped`, `failed` is empty, `g.stepId` is 1, the
  todos are five, the id of `e` is not `idD`, and `d` keeps `idD`. The ways round, no longer needed and still
  true, in the same test: a third life that restores `saved` given with the outcome of life 1's step (it
  lands on (1, 1)), where `addTodo('e')` steps under another id; and a fourth created with
  `{ origin: 'other' }`. *Amended by the arbiter on 2026-12-28 (the first text had it restore `saved`
  as it is, which RC4 refuses: TL20, "Ids").* On the fourth: `code(() => k.restore(saved))` is
  `INVALID_VALUE`, `[k.epoch, k.stepId]` stays `[0, 0]` and the todos are three (the root `$id` of `saved`
  is life 1's, not this root's); then `k.restore({ ...saved, data: content })`, `content` being a copy of
  `saved.data` with its top `$id` deleted, lands on (1, 0) with the todo `d` alive under `idD`, and
  `addTodo('e')` steps under another id.

**`test/history-fork-arrival.test.ts`**
- F23 [TL11; RS10] the arrival is replayed. The base adds a step reaction `seen` (`runOnInit: false`, its
  `do` keeps what it is given) and a `once` reaction (`runOnInit: false`, counted). Steps `setCount(1)`,
  `setCount(7)`, `setCount(0)` (the `once` reaction ran once). `rewindTo(2)`: neither ran. `fork()`: `seen`
  ran once more, given `controlStates` `['BIG', 'POSITIVE']` (sorted), `previousControlStates`
  `['POSITIVE']`, `outcome` `undefined`, and `data` the model; the `once` reaction did not run. On a second
  instance with `history: 1` and the same three steps (`oldest` 2): `rewindTo(2)`, `fork()`:
  `previousControlStates` is `['POSITIVE']` (the base keeps them: TL6). On a third, `history: true`, no
  step: `fork()`: `seen` is given `previousControlStates` `[]`. On a fourth, after
  `f.restore({ ...nowOf(f), previousControlStates: ['BIG'] })` then `f.fork()`: `seen`, at the fork, is
  given `previousControlStates` `['BIG']`. On a fifth, the base adds a reaction with no `runOnInit` option
  whose `when` is `outcome === undefined`, counted: it ran once at creation, and runs once more at each of
  two `fork()`; declared `once`, it does not run at a `fork()` (Finding 16).
- F24 [TL11; RS10] the order of the arrival. The base adds a reaction (`runOnInit: false`) that calls
  `actions.setNote('reaction')` when it is given no `outcome`; an autorun that, once armed, calls
  `f.actions.setTitle('observer')` once when it reads `epoch` 1; a subscriber. Five steps; `rewindTo(2)`;
  armed; `fork()`; `settle()`: the last two lines of the journal are `stepped` with `step` 3 (the note is
  `reaction`) and `stepped` with `step` 4 (the title is `observer`); `epoch` 1; `tip` 4; the two batches
  after the fork batch have `id` 3 and 4, `epoch` 1.
- F25 [TL6, TL11; RS12, U7] a held step after a fork. The adventurer,
  `start(writes, {}, { history: true, ...collecting().options })`, a subscriber. `setHP(9)`, `setHP(8)`,
  each write done. `rewindTo(1)`; `fork()`: the save replays the arrival (`writes` has one more) and
  `fork()` has returned; `epoch` 1; `detached` `false`; while that write is pending `f.fork()` and
  `f.rewindTo(0)` throw `INSTANCE_BUSY`. That write done, `settle()`. `void setHP(5)`, `settle()`: held,
  `stepId` 2, `tip` 2, the pair `[1, 2]`. Its write fails: `stepId` 1, `epoch` 1, the pair `[1, 1]`, hp 9,
  `length` 1, `tip` 1, `detached` `false`; the subscriber received no batch for it. `setHP(4)`, its write
  done: a batch with `id` 2 and `epoch` 1. **The step the arrival itself proposes** (the sentence of TL11),
  on a second instance whose base adds a reaction (`runOnInit: false`) that calls `actions.setHP(7)` when
  it is given no `outcome`: `setHP(9)`, `setHP(8)`, each write done; `rewindTo(1)`; `fork()`; the write of
  the arrival done, `settle()`: the step the reaction proposed is held, `stepId` 2, the pair `[1, 2]`, hp
  7. Its write fails: `stepId` 1, `epoch` 1, the pair `[1, 1]`, hp 9, `length` 1, `tip` 1, `detached`
  `false`; the last line of the journal is `undone`; the subscriber received no batch after the fork batch.
- F26 [TL11; RS12] an awaited reaction that fails while it replays the arrival. The same rig. `setHP(9)`,
  `setHP(8)`; `rewindTo(1)`; `fork()`; the write of the arrival fails: the fork stands (`epoch` 1, `stepId`
  1, hp 9, `detached` `false`, the pair `[1, 1]`); `errors` holds the failure. `setHP(3)`, its write done:
  `stepId` 2.
- F27 [TL11; RS14, S2] in flight, not cancelable (the actions `plain` and `gated` of T53, on an instance
  whose history is on; five `setCount` steps first). (a) `p = f.actions.plain()`; `rewindTo(2)`; `fork()`;
  the gate resolves; `await p`: the note is `plain`, the count is 2, `stepId` 3, `epoch` 1, the last line is
  `stepped`. (b) The same with `fork()` at the tip and no navigation: `stepId` 6, `epoch` 1. (c) `gated`
  (allowed while `POSITIVE`), called at step 5; `rewindTo(0)`; `fork()`; the gate resolves: the last line is
  `discarded` with `reason.code` `UNAUTHORIZED`; `stepId` 0.
- F28 [TL11; RS14] in flight, cancelable (`cancelable` of T53; five steps first). (a) Called at step 5;
  `rewindTo(2)`; `fork()`; the gate resolves: the last line is `discarded`, `reason.code` `STALE_PROPOSAL`,
  `reason.meta` `{ proposalStepId: 5 }`; the note is `''`; `stepId` 2. (b) Called at step 5; `fork()` at the
  tip; the gate resolves: the same line; `stepId` 5.
- F29 [TL10b, TL11] resolved while detached, before the fork. `plain` called at step 5; `rewindTo(2)`; the
  gate resolves: the promise rejects with `DETACHED_READONLY`. `fork()`, `settle()`: the journal has no line
  more, the note is `''`, `stepId` 2.
- F30 [TL11; S4, RS14] an action function that forks: not cancelable at the tip; cancelable after a rewind.
  The base adds
  `forkThen: () => { f.fork(); return [{ type: 'setNote', payload: 'after' }] }`. Five steps.
  `await f.actions.forkThen()`: `epoch` 1, the note is `after`, `stepId` 6. On a second instance, with
  `rewindThenFork: () => { f.rewindTo(2); f.fork(); return [{ type: 'setNote', payload: 'after' }] }`
  declared `isCancelable: true`, called at step 5: the number moved, so the last line is `discarded` with
  `reason.code` `STALE_PROPOSAL` and `reason.meta` `{ proposalStepId: 5 }`; `epoch` 1; `stepId` 2; the note
  is `''`. **No test of lot 2 calls a cancelable or a gated action whose function forks at the tip**: what
  the code does there is the defect of Finding 11, which this lot neither repairs nor pins (its tests X1 to
  X3 are written with its repair).
- F31 [TL11; RS13, S16] the errors after the landing. Created with `collecting().options`; an autorun that
  throws once when it reads `epoch` 1; a reaction (`runOnInit: false`) that throws when it is given no
  `outcome`. Five steps; `rewindTo(2)`; `fork()` returns; `errors` holds the two errors; `epoch` 1;
  `detached` `false`; `await setCount(9)` steps: `stepId` 3.

**`test/history-fork-representation.test.ts`** (`shown({ history: true })`, the transformation counted)
- F32 [TL11; RS11] steps `addTodo('d')`, `toggle(0)`, `setCount(2)`, `r[i] = repOf(f)` after each.
  `rewindTo(1)`. `row` is the row of label `b`, `rep = f.representation`,
  `repBatches = batchesOf(f.representationContainer)`, an `onRep` reader of `count`. `fork()`: the
  transformation ran once more, given the control states of step 1; `repOf(f)` equals `r[1]`;
  `f.representation` is `rep`; the row of label `b` is `row`; `repBatches` is empty; the reader did not run.
  `addTodo('e')`: the transformation ran once more and the representation shows `e`.
- F33 [TL11; RS11] a reaction that proposes on the arrival: one run for the whole chain. The base adds a
  reaction (`runOnInit: false`) that calls `actions.setCount(8)` when it is given no `outcome`. Three steps;
  `rewindTo(1)`; `n = calls.n`; `fork()`, `settle()`: `calls.n` is `n + 1`; `repOf(f).count` is 8.
- F43 [TL11; RS13] a transformation that throws at the arrival of a fork (the twin of H44, with its
  reference instance and its flag `broken`). Three steps with `broken` off; `rewindTo(1)`; `broken` on;
  `fork()`: it returns; `epoch` 1; `stepId` 1; `detached` `false`; the snapshot is the one taken after
  step 1; `onError` received as many errors as in the reference, with the same messages. `broken` off;
  `await setCount(9)`: `stepId` 2, and the representation shows the count 9.

**`test/history-guards.test.ts`** (on the alpha.6 guards, merged since `400c080`, as H47 to H50; the same base)
- F34 [TL11; G8 to G10] steps `setCount(7)`, `setCount(1)`; `rewindTo(1)`: the tag `big.enabled` is `true`.
  `fork()`: the tag is still `true` and its autorun did not run; `await f.actions.big()` is presented (the
  last line is not `discarded`); `stepId` 2, `epoch` 1.

**`test/types/history-fork.ts`**
- F35 [TL11, TL20] `f.fork(): void`; `f.fork(3)` does not compile; `f.container.forkFrom` is
  `number | undefined`, read-only; `f.container.fork` is not in the type.

**`test/history-fork-journal.test.ts`**
- F36 [TL22] the epoch beside a journal line. An instance created with `history: true` and a `journal` of
  the test that pushes `[record.status, record.step, inst === undefined ? 0 : inst.epoch]`, `inst` being
  assigned when `create` returns. `setCount(1)`, `setCount(2)`, `setCount(3)`; `rewindTo(1)`; `fork()`;
  `setCount(9)`; `never()`; `f.restore(nowOf(f))`; `setCount(4)`. The lines are `['stepped', 1, 0]`,
  `['stepped', 2, 0]`, `['stepped', 3, 0]`, `['stepped', 2, 1]`, `['rejected', 2, 1]`, `['stepped', 1, 2]`;
  no record has an `epoch` key. With the adventurer: after a `fork()`, the `undone` line of a held step is
  read with the epoch 1. **A proposal in flight across the fork**, on another instance: three steps,
  `plain` of T53 called at step 3 of epoch 0; `rewindTo(1)`; `fork()`; the gate resolves: its line is `['stepped', 2, 1]` (the record is made
  at its turn, in the epoch of then). **The line apart**: with a control state whose predicate, once
  armed, calls `f.actions.setNote('x')` (the idiom of the RS9 test of `restore.test.ts`), two steps, armed,
  `f.reset(boardInput())`: the journal gains one line, `discarded` with `reason.code` `STEP_LOCKED`, read
  as `['discarded', 2, 1]`: the step number of before the landing, beside the epoch the landing opened.

**The tests of the parent that are read again** (RV8; Finding 12), rewritten by the test author in the
commit of the new ones, each keeping its number:
- `test/restore.test.ts`, T43: after `f.restore(given)` (k is 1, from step 3) `container.batchId` is 1 and
  `container.epoch` 1; the `restore` to the state and the number the instance has gives one batch and leaves
  `batchId` 1, with `container.epoch` 2; after `setCount(8)` `stepId` and `batchId` are 2.
- T45: the batch of the `restore` (`given` has no outcome: k is 0) has `id` 0, `epoch` 1, `forkFrom` 0,
  `base` `{ epoch: 0, id: 2 }` and one `replace` patch of value 5; `f.container.batchId` is 0; the replica
  has the given state and reads the pair `[1, 0]`; `getHydration()` has `batch` 0, `epoch` 1, `forkFrom` 0;
  the `restore` that changes nothing gives one batch more, with no patch, `id` 0, `epoch` 2.
- T64: the `id`s of the batches are `[1, 2, 3, 1]`, then `[1, 2, 3, 1, 2]`; the last two carry `epoch` 1,
  and the fourth `forkFrom` 1 and `base` `{ epoch: 0, id: 3 }`; `f.container.batchId` and `replica.batchId`
  are 2, both epochs 1; no `BATCH_GAP`.
- `test/batch-format.test.ts`, 13: before any jump as today (no `epoch` key anywhere). After the `restore`:
  the batch of the jump and those that follow carry `epoch` 1, the batch of the jump carries `forkFrom` and
  `base`, the hydration has the keys `['batch', 'epoch', 'forkFrom', 'state']`, `f.container.epoch` is 1.
  After the `reset`: 2, and `f.epoch` is `f.container.epoch`. The two alpha.1 literals are applied and
  restored as today; after that `restore`, `fresh.f.container.epoch` is 1.
- `test/container-facade.test.ts`, 2: `forkFrom` joins the reads; `fork` joins the members that write and
  are not enumerable (seven: `read-container.ts:32-39` refuses six today, `applyPatches` among them). 3 to
  5: `fork` is refused as the six others are. 12: after the `restore`
  `container.epoch` is 1 and equals `f.epoch`, after the `reset` 2; the hydration carries `epoch` 2.
- `test/history-option.test.ts`, H52: the pair of the `restore` is `[1, 1]` (it was `[7, 7]`).
- `test/types/container-facade.ts` and `test/types/restore.ts`: read again for the keys of the facade.
- The count of gate G5.11 of lot R5 ("no batch" for a `restore` to the state the instance has): one batch
  without a patch.

Any other test of the parent that turns red with the code comes to the arbiter; it is not changed.

**Not tested, and said.** (1) A `fork()` whose landing does not commit (TL11): no documented call makes it
fail once the judgments passed; the rule is checked by the reviewer on the code, as fix 4 of the review of
lot 1 was. (2) A landing asked while a step stays held after its release threw (TL20, the bullet of RS3):
no documented call reaches that state. (3) A cancelable or gated action whose function forks at the tip:
Finding 11; its tests come with its repair, outside this lot.

**Guards, conditions of the lot** (rewritten on 2026-12-27 on the layout of `GOFF` 1.4: an instance whose
history is off is a plain `Engine`; one whose history is on is a `TimedEngine`, its subclass, chosen in
`Factory.create`; the parent is `LOT1`). Lot 1's guards stay; these are theirs, read on lot 2's diff.
- **(G2-off-1) On the diff**, `git diff LOT1 -- packages/ravioli-next/src`, read by the reviewer on the
  uncommitted diff:
  1. Inside the methods of `Engine` that a step that stands runs (the reading of `GOFF` 1.1: from the call
     of a bound action to the settlement of its promise: `call`, `callAsync`, `enqueue`, `submit`, `drain`,
     the two chains, `step` and its root closure, the release of a held step), **no line is added and none
     is changed.** The one test of the history field on that path stays the push of the entry (`GOFF` 1.2,
     test 3), and lot 2 does not touch it. No line of lot 2 is asked there: the comparison of Finding 11 is
     not this lot's.
  2. **`fork` is the class's.** `Engine.fork` throws `HISTORY_DISABLED` and tests nothing; `TimedEngine.fork`
     overrides it with judgments 2 to 4 of TL11 and the landing. No test of the history field is added for
     it, anywhere.
  3. What lot 2 adds for an instance whose history is on is in `TimedEngine` or in `history.ts` (the cut of
     a fork, the base that keeps the control states of the step before it, `lastStepBatch` for a fork
     batch). `private` that becomes `protected` on what the subclass reads is no line of the path (`GOFF`
     1.4, item 3).
  4. The landing of a `restore` and of a `reset` (`jump`) stays in `Engine`, for every instance lands by
     Crafter's fork (TL20). It is not on a step path (`GOFF` 1.2 does not count it): it calls `fork` where
     it called `transaction`, and its tests of the history field (the cut) are lot 1's, with none added.
  5. In Crafter, G1 as read above.
- **(G2-off-2) Against `LOT1`, by the protocol of `GOFF` 3, taken by name**: its builds and its arms (P is
  `LOT1`; L the lot, history off; M the lot, history off, beside an instance whose history is on; H the
  lot, `history: true`), its processes and its series (3.4, 3.5: ten passes, the arms turned by one, the
  reruns at fourteen), its aggregator and its words (3.6, 3.9: `LOSS`, `EQUAL`, `MORE`, `LESS`,
  `UNRESOLVED`; the range of an arm is [min, max] of all its passes; disjoint is `min(lot) > max(parent)`;
  the bytes are equal within `max(8, 0.001 × med(P))` per step, else the parent's own range decides), its
  case list (`GOFF` 2; 3.9, point 3), at 2 000 and 50 000 nodes, in one sitting on one machine alone (3.7).
  - Time, L against P, t = 1.05: no `LOSS` left after the reruns, on every case, the jumps included.
  - Arm M, M against P, t = 1.05: no `LOSS` left. (The two classes are lot 1's; lot 2 adds a method to
    each.)
  - Bytes, the cases that stay in epoch 0 (the step cases, A and B): each `EQUAL` or `LESS`.
  - Bytes, the cases that jump (C): from its first jump such a case is in an epoch above 0, and its
    landing must build `forkFrom` and `base` (TL20), so "equal" can not be met there by any lot that
    follows TL20. **The written sentence ("the bytes allocated per step equal", of every case) stands until
    the session rules**: the arbiter may not relax a written threshold, and does not. **Proposed for that
    ruling**, and fixed before any figure: per landing, at most 64 bytes more than `LOT1` (the object
    `base`, and the fields `epoch`, `forkFrom` and `base` of its batch); per step made after a landing, the
    allowance of M-fork-3; above, `MORE`. Without that ruling the cases that jump read `MORE` and the lot
    comes back by `GOFF` 3.8: the ruling is owed before the measures, not before the code.
    **Ruled (relay, 2026-12-27, before any figure) — a declared departure from "the bytes allocated per step
    equal".** Per landing (a step that jumps in time: `restore`, `reset`, `fork()`, and the jumps of case C),
    at most 64 bytes more than `LOT1`; above, `MORE`. Reason: TL20 makes every landing a Crafter fork, which
    must build the object `base` and the fields `epoch`, `forkFrom` and `base` of its batch; no lot that
    follows TL20 can build them for nothing. **The allowance is for landings only.** An ordinary step, history
    off or on, with no jump, stays held to "equal" (`EQUAL` or `LESS`), the steps made after a landing
    included: the proposed "allowance of M-fork-3" for those steps is **not** granted. If a step after a
    landing reads `MORE` (for instance by the `epoch` field of its batch), the case comes back to the relay
    with its figures; it is not read as a pass. One exception, ruled later the same day before any figure: a
    step that creates nodes after a landing has at most 24 bytes per node created (M-fork-3).
  - One case changes its count and is read apart: a `restore` to the state and the number the instance has
    (G5.11) now leaves one batch without a patch, where `LOT1` builds none. Its time is not held to the
    ratio against `LOT1`; it stays under G5.12 as written (not above a `restore` in which every leaf
    differs), read in the same series. Its bytes are reported with no verdict.
    **Read on the bench (arbiter, 2026-12-28, before any figure).** In `abc.js` that restore is three keys
    per label, for the instance of case C never steps and a `restore` given no `outcome` lands on step 0:
    `restore to the same state (snapshot)`, `restore, wire form (ids), same state`, and the new
    `restore, nothing differs`. Each is read by G5.12 with the words of `GOFF` 3.6: x is the key, ref is
    `restore, every leaf differs` of the same label, both on arm L and in the same passes, t = 1.00 ("not
    above"); holds when no `LOSS` is left. Their ratio against `LOT1` is printed with no verdict.
    `restore, one leaf differs` is a landing like the others, once its counter no longer restarts ("The
    bench commit of lot 2").
  - What each verdict does is the table of `GOFF` 3.8, read for lot 2.
- **(G2-off-3)** The whole suite of `LOT1` (crafter, ravioli-next, ravioli 1.x) is green with no test
  changed but those listed above.
- **(G2-on)** M-on-1 and M-on-2 of lot 1 are read again on the lot, by the formulas of `GOFF` 3.6
  (`k <= 2 × J + 256`; `med(H) / med(L) <= 2.00`), on an instance in epoch 0 and on one in epoch 1 (one
  `fork()` at the tip after the creation of the rig), and hold. In epoch 1, J is the JSON size of the
  batch as that instance emits it, its `epoch` included.
  **The bench (2026-12-28).** M-on-2 in epoch 1 is `gate.js --epoch 1` on both arms (the arm off lands by a
  `restore` of its own state). M-on-1 in epoch 1 is `history.js --mode kept --epoch 1`, the same landing
  before the warm-up, on both arms: the first writing of the bench commit gave `--epoch 1` to `gate.js` and
  `abc.js` only, which left M-on-1 in epoch 1 with no bench.
  **Ruled (relay, 2026-12-28, before any figure; as the session carried it).** M-on-1 "prints its written
  formula and is read against the parent measured in the same sitting; it blocks the merge only if the lot
  keeps more bytes than the parent beyond a noise fixed in advance; the report says clearly that the written
  bound is missed, and since when (lot 1's second sitting)". The reason is a fact older than the lot: at that
  sitting (2026-12-27) M-on-1 read missed on 12 of its 14 cases on what is now the parent, and no bound was
  recalibrated. So "and hold", above, stands for M-on-2 as written, and for M-on-1 reads "and the lot keeps no
  more than `LOT1`".
  **The noise, fixed by the arbiter the same day, before any figure; no number of it is new.** The figure is
  `kept`, the bytes an instance keeps per step with the history on (`history.js --mode kept --history 4096`):
  one figure per pass and per arm, read by the bytes words of `GOFF` 3.6 as they stand. x is the lot, ref is
  `LOT1`, on each of the seven writes at each size: `d = med(x) − med(ref)`, `tol = max(8, 0.001 × med(ref))`;
  `EQUAL` when `|d| <= tol`, or when the two ranges overlap and the width of the parent's is at most
  `max(64, 0.01 × med(ref))`; `MORE` when `d > tol` and `min(x) > max(ref)`; `LESS` when `d < −tol` and
  `max(x) < min(ref)`; `UNRESOLVED` for the rest.
  - *Epoch 0*: the lot's `kept` against the parent's.
  - *Epoch 1*: the lot's `kept` under `--epoch 1` against the same figure of the parent (which has no epoch
    above 0), d being allowed `tol + 2 × (J1 − J0)` in place of `tol`, J0 and J1 the medians of the JSON size
    of the lot's batch in epoch 0 and in epoch 1: twice what J grows, the slope of the written bound, for the
    field `epoch` that this guard already counts in J.
  - A `MORE` or an `UNRESOLVED` is run again before it counts: the whole process (the bench has no `--only`),
    the lot and the parent turned by one, 5 passes, which replace the 3 for that write (`GOFF` 3.5; the steps
    are the bench's own). Then **a `MORE` holds the merge**. `EQUAL` and `LESS` do not. An `UNRESOLVED` that
    stays does not either, the measure having shown no more, and the report names it with its figures.
  - Printed with no verdict: the same reading with the history off (nothing is kept there), and
    `k(lot) − k(parent)`.
  *Why these.* `tol` is the tolerance of every "equal" of this lot (G2-off-2, M-fork-3), so a lot that keeps
  one reference more per step reads `MORE`. `kept` is a heap read after two collections over 2 000 steps (100
  for `list sort`, 50 for `all`), coarser than a count of allocations: the ranges and the overlap clause of
  `GOFF` exist for that, and a bare `d <= tol` on two medians would let the heap's own noise hold a merge.
- The guards of the Crafter half (G1 to G3, as read above) are conditions of that half. **Ruled (relay,
  2026-12-28, before any figure): no waiver for its G2**, which is read on PC1 before the merge, in a
  reservation of its own (`TT-LOT2-RULINGS.md`, "Crafter's G2: the sitting scripts"). Choice 71 closes on
  "G2 and G3 are read once ... and reported with the lot; whether a gap blocks follows the acceptance rule in
  force when the lot is judged". The arbiter read "no waiver" as "a line of G2 that reads missed holds the
  merge" and sent that reading up, the relay having answered on a question that did not quote choice 71's
  sentence. **The relay confirmed it the same day, before any figure, for this merge** (its decision, as the
  session carried it; Daniel has not answered himself): a missed line of G2, confirmed by its rerun, suspends
  the merge and comes back to the arbiter with its figures, then to the relay. It is not a definitive
  refusal: Daniel's "speed blocks nothing" for the alpha (the head of Crafter's `API.md`) counts in that
  arbitration, in which "a memory leak or a cost with history off weighs more than a time gap with history
  on". That is the acceptance rule in force for this lot. It moves no threshold and no word of a line: a line
  reads missed by its written rule, whoever measures decides nothing, and the weighing comes after the
  line, by the arbiter and then the relay.

**The measure of a fork, written before any figure is read** (a board with no reaction and no
transformation). The words, the passes and the machine are those of `GOFF` 3 (ten passes for a time,
three for bytes and for a heap, the two arms of a comparison alternating; a time `LOSS` is run again alone
at fourteen passes before it counts). Every number below is fixed here, before any figure; the first
figure of a case anchors nothing that is written. The board, on the bench (2026-12-28): `history.js --mode
fork` and `--mode forkheap` declare no step reaction; M-fork-3 runs `gate.js --no-reaction`, in both arms.
- **(M-fork-1) A `fork()` writes no node.** `fork() at the tip` and `rewindTo d1 then fork()`, timed
  around `fork()` alone, at 2 000 and at 50 000 nodes. x is 50 000, ref is 2 000, t = 1.10: holds when no
  `LOSS` is left (a ratio of medians above 1.10 with `min(50 000) > max(2 000)`).
- **(M-fork-2) Dropping the branch ahead does not depend on the path below.** The round is one step,
  `rewindTo(tip − 1)`, `fork()`, timed around `fork()` alone: each round adds one step to the path and
  drops one, so the path keeps its length. With `history: 4096`, at 2 000 nodes, on a path held at 16
  steps and on one held at 256. x is 256, ref is 16, t = 1.10: holds when no `LOSS` is left. ("Same bound",
  in the first writing, was the bound of M-fork-1.)
- **(M-fork-3) A step in epoch 1 against the same step in epoch 0**, history off and history on, on `root
  field` (it mints nothing) and on `push` (it mints one node), each with a batch subscriber and without.
  Arm E0 is the rig as created; arm E1 is the same rig after one landing (a `restore` of its own state
  when the history is off, a `fork()` when it is on). Time, E1 against E0, t = 1.05: holds when no `LOSS`
  is left. Bytes per step: `extra = med(E1) − med(E0)`, `tol = max(8, 0.001 × med(E0))`. **Amended on
  2026-12-27 to the relay's ruling (G2-off-2): holds when `extra <= tol` on each case**, that is E1 reads
  `EQUAL` or `LESS` against E0. The allowance first written here is **not granted and judges nothing**; it
  is kept as the forecast, made before any figure: `allow = 8 × b + 8 × p + 8 × n`, b being 1 when a batch
  is built for the step (the field `epoch`: "one more field, 8 bytes at most", G2 of choice 71 as written),
  p being 1 when the step mints (the prefix of its ids, longer by the two characters of `1.`), n the count
  of ids it mints (each longer by the same two characters; a string grows by steps of 8 bytes): 0 for
  `root field` when no batch is built and 8 when one is, 16 for `push` when none is built and 24 when one
  is (with the history on a batch is always built). So `root field` is expected to read `EQUAL` (8 is within
  `tol`; the remedy if it does not is known: `epoch` in the literal of the batch, which G1 allows), and
  **`push` is expected to read `MORE`** wherever `0.001 × med(E0)` is below its forecast: the ids include
  the epoch by Daniel's decision (EP19), so no code of the lot avoids it. A case that reads `MORE` is not a
  pass: it comes back to the relay with its figures, and the relay alone may grant it.
  **Ruled (relay, 2026-12-27, before any figure) — a second declared departure, for steps that mint after a
  landing only.** A step in an epoch above 0 that creates nodes holds when `extra <= 24 × n` bytes, n being
  the count of nodes it creates (`push`: 24); above, `MORE`. Reason: the id of a node carries the epoch, by
  Daniel's decision (decision 6, EP19), so each node minted after a landing has a longer id. **Everything
  else stays "equal"**: a step that creates no node after a landing (`root field, epoch 1`) is held to
  `extra <= tol`, and so is every step in epoch 0.
  **Read on the bench (arbiter, 2026-12-28, before any figure; no number above moves).** The Ravioli cases
  are `root field` and `push / pop` of `gate.js --no-reaction`, with `--history true` and without, with
  `--subscriber` (one batch subscriber on `hero.container` that reads `patches.length`) and without; E1 is
  the same command with `--epoch 1`, in a process of its own, the two arms alternating. Crafter's are
  `root field, epoch 1` against `root field` and `push, epoch 1` against `push / pop`, variants `crafter`
  and `crafterSub`, each case in a process of its own (G3). "`push` (it mints one node)" was wrong twice:
  no case only pushes, and the item pushed holds a nested model. The case alternates a push and a pop; n
  counts the ids minted (`newId`: one per model node built, one per cell of a list of primitives): 2 for
  a push of `gate.js` and of Crafter's bench (the item and its `meta`; `tags: []` mints none), 0 for a pop.
  The figure of the case is per operation, so its bound is `24 × n̄`, n̄ being the ids minted per operation:
  1, so **24 bytes per operation, the figure written above**. The pop half has no tolerance of its own,
  which is stricter than the rule read step by step by half of `tol` (4 bytes at the floor); the relay kept
  it so (its ruling of 2026-12-28, below). A bytes figure of this case read on a
  window of an odd count of operations is not read: the process is run again. The steps of the other
  cases of `gate.js` and `abc.js` after a landing (`--epoch 1`, history off and on) are read in bytes
  against the same case without the flag, by the same formula (`extra <= tol`; the push and the pop of
  `abc.js`: the relay's ruling below): the relay's sentence of G2-off-2, "the steps made after a landing
  included". Their times carry no verdict but for the two cases named here.
  **Ruled (relay, 2026-12-28, before any figure; it clarifies its own rule of 2026-12-27).** "The rule stays
  24 bytes per node created. Strict reading (A) everywhere; for the `abc.js` push/pop case alone, 24 bytes
  per push, counting only the operations that create a node. The pop keeps the ordinary tolerance: if the
  bench can read the pop alone, read it; otherwise say so in the report. `gate.js` does not change. Once
  figures are seen this is not touched again: a `MORE` is a `MORE`." (A) is `24 × n̄` on the figure of a case
  that alternates: `push / pop` of `gate.js` and `push, epoch 1` of Crafter's bench stay at 24 bytes per
  operation. **As applied to `abc.js`** (arbiter, the same day): its `push / pop` alternates inside one
  window, so as the first bench stood neither half could be read alone. The bench gains two cases per
  label, run after all the others on an instance of their own, each with only one kind of operation inside
  what is measured: `B <label>: push alone` (the pops are made after the window is read) and
  `B <label>: pop alone` (the pushes are made before the window opens). E1 against E0, history off and on:
  `push alone` holds when `extra <= 24` per push (one id per push); `pop alone` holds when `extra <= tol`.
  A figure is read only when its window has the same count of operations in both arms. `B <label>: push /
  pop` is then printed with its extra per push (the extra of the window over its count of pushes) and
  carries no verdict of its own: its two halves are judged where each is read alone. **Were those two cases
  not in `BENCH` at the sitting**, that case is the one judged: the extra of the window over its count of
  pushes, at most 24, the pop's bytes falling on the pushes; and the report says that the pop was not read
  alone.
- **(M-fork-4) The heap.** `history: 16`, at 2 000 and at 50 000 nodes. Arm on: rounds of ten root-field
  steps, `rewindTo(tip − 5)`, `fork()`. Arm off: rounds of ten root-field steps. After round 100 and after
  round 1 000: `global.gc()` twice, then `heapUsed`; `growth` is the difference;
  `g = med(growth, on) − med(growth, off)`. Holds when `g <= T5`, with
  `T5 = max(65 536, 0.05 × 9 000 × max(k, 0))`: the expression of `GOFF` 3.6 for M-on-5, 9 000 being the
  steps between the two reads (900 rounds of ten) and k the bytes kept per step that G2-on reads for
  `root field` at that size. Printed beside it and not a criterion: `g / 900`, the bytes per round.
  (Branches that were dropped and still held would give g near `900 × 5 × k`, ten times the bound.
  Declared: a leak under about 72 bytes per fork passes under the floor.)
  **Read on the bench (2026-12-28, before any figure).** `history: 16` is said of the measure: both arms
  have it. The arm off is the same instance with no `rewindTo` and no `fork()` (the first bench read it as
  history off; g would then also carry what the buffer itself keeps, which is M-on-5's to judge). k is the
  one M-on-1 reads in epoch 0, the k of `GOFF` 3.6; the one of epoch 1 is expected equal or larger, by the
  `epoch` field.

One missed: the lot comes back to the arbiter before it ships; no threshold is moved by whoever measures.
None of them moves the default of `history`, which lot 1's measures decide.

**The bench commit of lot 2**, by a bench author who is not the author of the code, alone in its commit,
read before any figure counts (as `GOFF` 3.1 and 3.2). `gate.js` and `abc.js` take `--epoch 1`: one landing
after the creation of each rig and before its warm-up (a `restore` of its own state with the history off, a
`fork()` with it on); the bench fails when `hero.epoch` is not 1 then. `history.js` gains `--mode fork`
(`fork() at the tip`; `rewindTo d1 then fork()`; the round of M-fork-2 at 16 and at 256) and
`--mode forkheap` (M-fork-4). `abc.js` gains `restore, nothing differs`. All at 2 000 and 50 000 nodes
but where said. In Crafter's bench: `root field, fork`, `root field, epoch 1`, `push, epoch 1`.

**Amended on 2026-12-28, on the reading of `1381d0c` and `ca6ed21`** (the rulings are in
`TT-LOT2-RULINGS.md`, "The bench commit"). `history.js --mode kept` takes `--epoch 1` too (G2-on).
`gate.js` gains `--subscriber` and `--no-reaction` (M-fork-3). `--mode forkheap` runs with `--history 16` in
both arms and takes `--arm on|off` (M-fork-4). In `abc.js` the counter of `C …: restore, one leaf differs`
no longer restarts at each window: at 50 000 nodes (20 repetitions) windows 2 to 5 wrote the values the
instance held, so the median was a `restore` with nothing differing. `BENCH` is the last commit of the
bench author; each of its commits holds bench files only. By the relay's ruling of the same day (M-fork-3),
`abc.js` also gains `B <label>: push alone` and `B <label>: pop alone`.

**Read for the sitting (arbiter, 2026-12-28, before any figure; `TT-LOT2-RULINGS.md`, "The sitting scripts").**
No number moves.
- **"The protocol of `GOFF` 3" is the protocol as lot 1's sittings ended it.** The bytes of `abc.js` at 2 000
  nodes are read on `bbc2w` (`--warm 20000 --jump-warm 4000`) in place of `bbc2`, which is not run: its windows
  fall inside the compilation of the code (`TT-LOT1-SITTING1-RULING` 4 and 8, `TT-LOT1-SITTING2-RULING` 1).
  M-on-1 has seven writes, `all` being the seventh (`TT-LOT1-SMOKE-RULING` 5.1). The build is the recipe of
  `GOFF` 3.3 for the three packages and both arms.
- **"The steps of the other cases" (M-fork-3)** are every step case of the full `gate.js` and of `abc.js` under
  `--epoch 1`. "Other" sets apart the processes of M-fork-3's own (`gate.js --no-reaction`), not two names:
  `root field` and `push / pop` of `gate.js` with its reaction are steps made after a landing like the rest,
  held to `extra <= tol` and to 24 bytes per operation (a window of an odd count of operations is not read).
- **"The same count of operations in both arms"** is said of `push alone` and `pop alone`, and is read as the
  count of the command in each arm (no window run again with half the operations), for every comparison that
  reads those two keys, the lot against `LOT1` included. The other step cases give a figure per step and are
  read whatever the count.
- **G2-on, M-on-1, as it stands before the sitting.** At lot 1's second sitting M-on-1 read missed on 12 of
  its 14 cases (`root field` at 2 000 nodes: k 676 B for a bound of 544), and the relay kept lot 1's lines
  with the history on as provisional, no bound recalibrated. Read by its formula on the lot, the line is
  therefore expected missed, by what the parent keeps. The sitting also measures `kept` on `LOT1` in epoch 0.
  The relay then ruled what the line does to the lot, and the arbiter fixed the noise: both are under G2-on.
  No bound moves: the written one is printed, and said missed since lot 1's second sitting.
- **G2 of the Crafter half** (choice 71: Crafter of the lot against Crafter of `LOT1`, every case of its
  judge at 2 000 and 50 000 nodes, its six named cases) is not read by the Ravioli sitting, whose Crafter
  processes are M-fork-3's and G3's. It is owed before the lot ships, in a sitting of its own; the relay
  refused a waiver (under G2-on, the line of the Crafter half).

## Provisional choices, to show Daniel

Points he never decided. Each is decided above so that the work goes on; each is his to change.

**State on 2026-12-26 (relay):**
- Point 1 is **validated by Daniel** ("Ok pour fork"), so it is no longer provisional.
- Points 2 (fingerprint), 3 (the provisional mark) and 5 (`opener`) are **held until the lot that needs them**:
  point 5 at lot 2, points 2 and 3 at lot 4. They are not shown to Daniel before that lot opens.
- Point 4 is unchanged. It applies from lot 1.

**State on 2026-12-27 (lot 2 written, then arbitrated):** point 5 (`opener`) is due with lot 2 and is
decided by the arbiter, on the relay's instruction of that day (only a choice that Daniel would see in his
application goes to him): it is not built (TL23; "Lot 2: decided by the arbiter", 9), and it stays declared
as a departure from the grid (ENTORSE 1). Points 2 and 3 still wait for lot 4: nothing of lot 2 computes a
fingerprint or a "provisional" mark, and no test of lot 2 reads one.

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
   second public number, in that one case. The `batch` of a hydration is the same count (TL20).
5. **The read of who opened a root transaction is not built** (ENTORSE 1): `owned` made it constant.

### Lot 2: two points for Daniel

Rewritten on 2026-12-27, on the relay's instruction: a point comes here only when two answers can be
defended **and** Daniel would see the difference in his application; what follows from a rule he already
set is decided by the arbiter and listed in the next section. Each of the two is decided in the contract
(the recommendation), so that the work goes on, and each is his to change.

**1. What a reaction is given when `fork()` makes a step of the past the head.**

```ts
const f = base
  .addStepReaction({ when: ({ outcome }) => outcome === undefined,          // written for "at creation"
                     do: ({ actions }) => { actions.load() } })
  .addStepReaction({ when: ({ outcome }) => outcome?.status === 'stepped',  // written for "after each step"
                     do: ({ outcome }) => { notify(outcome) } })
  .addStepReaction({ do: ({ data }) => { save(data) } })                    // always
  .create(input, { history: true })

await f.actions.add('a'); await f.actions.add('b'); await f.actions.add('c')
f.rewindTo(1)   // the user undoes twice: no reaction runs
f.fork()        // the user goes on from there: the reactions run, as after a `restore`
```

That the reactions run at a `fork()` is the sentence he validated on 2026-12-26. What they are given is
open: a `restore` gives the outcome its caller hands it, and a `fork()` has no caller's outcome.

- **A, in the contract.** They are given no outcome: nothing was proposed. `save` runs. `notify` does not
  run. `load` runs again, at every `fork()`, as it does at a `restore` given without an outcome: a reaction
  meant for the creation alone must be declared `once: true`.
- **B.** They are given the record of the step the instance stands on (step 1, the action `add('a')`), as a
  `restore` does when the application hands it a saved step. `save` runs. `load` does not run. `notify`
  runs a second time for `add('a')`: a reaction that sends something outside when an action is accepted
  sends it twice. The history then keeps the record of each step (one reference more per step, and the
  memory bound of lot 1, M-on-1, is read again).

*Recommended: A.* A fork is not an action, and with A no reaction acts twice for one action; the price is
one word, `once`, on the reactions written for the creation, said in the documentation of `fork`. B changes
tests F23, F24, F25 (its second part), F31 and F33, and TL6.

**2. `fork()` when nothing was undone.**

```ts
// the handler of every user action, in an application with an "undo" button
async function act(run: () => Promise<void>) {
  f.fork()        // written without `if (f.detached)`
  await run()
}
```

- **A, in the contract.** At the head, `fork()` is a fork like any other: the epoch moves, a batch with no
  change is sent to the mirrors, every reaction runs again (a save is made again), `lastProposal` reads
  `undefined`, and a cancelable call in flight is discarded. The handler above pays that at every action:
  it must read `if (f.detached) f.fork()`. In return `fork()` at the head is the way to open an epoch and
  keep the history to undo; a `restore` of the present state opens one too, and empties the history.
- **B.** At the head `fork()` does nothing, as `rewindTo` of the step the instance stands on does nothing:
  the handler above is right as written. To open an epoch at the head, the application calls `restore`
  with the present state, and loses the history to undo.

*Recommended: A.* One rule, "`fork()` opens an epoch where the instance stands", as a `restore` to the
present state already does; the price is one `if` in the application. B changes tests F2, F9 (its last two
parts), F14, F15, F22, F23 (its third and fourth parts), F27 b, F28 b, F30 (its first part), F38, F41 and
F42, and the arm "epoch 1" of the measures.

### Lot 2: decided by the arbiter

What an application can see of lot 2 and that the arbiter decided, each with the rule of Daniel it follows
from. None is a question; they go in the release notes of the version that ships the lot.

1. **A `fork()` replays the arrival, as a `restore` does** (TL11). *His sentence of 2026-12-26; RS10.*
2. **`lastProposal` reads `undefined` after a `fork()`**, at the head too. *RS8: what a `restore` does.*
3. **The journal has no line for a `fork()`, and a record carries no epoch** (TL22). *RS8: what a `restore`
   does. `instance.epoch`, read when a line arrives, is the epoch of that line.*
4. **After "undo, then act", the steps undone are gone: no redo** (TL6, TL11; Choice 39). *"Undo, then
   act" as he validated it; what every editor does. Keeping the branches is a tree with names to walk it,
   which can be added later with no break: today `fastForward` above the fork answers `OUT_OF_BUFFER`.*
5. **`fork(3)` throws, and with the history off `fork()` throws `HISTORY_DISABLED`** (Choices 29, 31).
   *TL2: every call of this contract answers so when the history is off.*
6. **On every instance, history off included: after a `restore` or a `reset` the number of the batches is
   the step number again, the batches carry the epoch, and a jump that changes nothing sends a batch**
   (TL20). *The logical clock; "step and epoch in batches and hydration"; "the number that restarts after
   the fork step" ("Reading of the grid", 5).* It changes what a subscriber of a shipped alpha receives: a
   consumer that ordered batches by `id` alone must order them by the pair.
7. **The reactions of a `fork()` are given the true control states of the step before**, at the oldest step
   of the history too (TL6: the base keeps them). *What a `restore` gives when it is handed a saved step.*
8. **A cancelable action whose own function jumps is stale, and a gated one is asked again** (TL11, d).
   *RS14 and S2, written since lot R5. Today's code misses it when the step number did not move; the
   repair is a correction of lot R5, outside this lot (Finding 11).*
9. **`opener` is not built** (TL23). *No application can read it: the container of an instance is a read
   facade, and since his order of 2026-12-23 only Ravioli opens a transaction on it. It stays declared as
   a departure from the row of 2026-12-21, evening (ENTORSE 1).*
10. **The `meta.proposalStepId` of a proposal that a fork made stale is the step number at its call**, a
    step of the epoch before (TL22). *RS14, as after a `restore`.*
11. **A `fork()` asked by an observer, of a navigation or of a fork, is `INSTANCE_BUSY`** (Finding 13;
    F12, F40). *RS3.*
12. **The transformation runs once after a `fork()`** (Choice 38). *RS11.*
13. **A hub that publishes when `stepId` changes, or that skips the navigation batches, does not follow a
    fork from the past** (TL16; Finding 9). *The logical clock is the pair: a follower watches the epoch
    with the step.* Work on the consumer before an SI turns `history` on; Jared is not exposed today.

### Lot 2: the estimate

In hours of session work (authors, reviewers and the agents that measure, as on 2026-12-26), counted from
the day the gate of "Lots" opens. **The yardstick is lot 1**: 73 tests and one member of Crafter took about
17 hours from its contract (`2a8705f`) to its review fixes (`5eccadb`), and it still owes the change of its
guard, its bench commit and its measures: about 24 hours in all, one guard having come back.

| Half | Work | Hours | What gates it |
|---|---|---|---|
| Crafter | Choice 71 brought into `API.md` with its amendments | 2 | |
| Crafter | 51 tests, and the five of the parent read again | 5 | red by construction |
| Crafter | `fork` in its own file; `core.ts`, `apply.ts`, `hold.ts`, `index.ts`; the types | 6 | G1 on the uncommitted diff |
| Crafter | Review, fixes | 3 | |
| Crafter | Suites on a PC, the judge for G2 and G3, the report | 4 | G2, G3; one machine alone |
| Ravioli | 43 tests, about twenty of the parent rewritten, the rig | 5 | red by construction |
| Ravioli | `jump` on Crafter's fork; `fork()` in `TimedEngine`; `history.ts`; the facade; the types | 5 | G2-off-1 on the uncommitted diff |
| Ravioli | Review, fixes | 3 | |
| Ravioli | The bench commit, by its own author, read | 3 | |
| Ravioli | Suites, then one sitting: G2-off-2, arm M, G2-on, M-fork-1 to 4; the report | 4 | G2-off-2, G2-off-3, G2-on, M-fork |
| Ravioli | `RAVIOLI-NEXT.md` (seven clauses), `API.md` (five), the release notes | 2 | |
| | **Total, nothing coming back** | **42** | |

That is 1.75 times lot 1, the Crafter half being the larger risk (a change of the kernel under G1). **The
measures are the long part and the one that slips**: two sittings on one machine alone, about 8 hours with
their waits, and each guard that comes back to the arbiter costs 4 to 8 hours more (lot 1 had one). **The
figure to plan on: 42 to 58 hours**, which is 5.5 to 7 working days of 8 hours, or 2.5 to 3.5 days at the
pace of 2026-12-26. The first writing said "about 3 days of code, 5.5 to 6 with tests and review": the
total stands at its upper end, and what it left out is counted here (the bench commit, the two sittings,
the parent's tests, the amendments of the two specifications, 8 tests more).
Not counted: the repair of Finding 11 (about 3 hours and its own gate), and `opener` (about a day: TL23).
**Added on 2026-12-27, the views across a fork** (`TIME-TRAVEL-VIEWS.md`, "Lot 2: fork"): about 8 hours more
(the container adapter of the projections with its 6 tests, 18 tests in Ravioli, the cases with a view in the
bench commit and in the sitting). **To plan on for lot 2 with the views: 50 to 66 hours.**
