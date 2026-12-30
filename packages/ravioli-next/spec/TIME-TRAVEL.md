# Time travel: the history, the detached instance, the forks and the correction

> **Experimental, outside what 2.0 promises (Daniel, 2026-12-30).** The history and everything it opens (`rewindTo`,
> `fastForward`, `detached`, `fork()`, the stamp, and K1's open history) is in the code, off by default, and may
> change or leave in any later version. 2.0 promises the observation by patches and what Jared needs; the history,
> sync and plugins come after 2.0 (`ROADMAP.md`).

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

**Lot 3 written on 2026-12-28** (branch `spec/time-travel-lot3`, made from lot 2's head `f357de9`; **read,
nothing run**: the writer had no shell, so no test, no build and no measure stands behind any sentence of
it). The stamp: TL3 and TL4 rewritten in full, TL24 to TL29 new; the layout that keeps the step path of an
instance whose history is off, the tests, the guards and the measures: "Lot 3: the stamp"; what the views
change: `TIME-TRAVEL-VIEWS.md`, "Lot 3: the stamp" (TV25 to TV29). **Lot 3 is closed until lot 2 is green**
("Lots": lot 2's measures are owed). **Unlike lots 1 and 2, six points of this lot are put to Daniel**, on
the instruction given with the lot (what a user of Ravioli would see and that no decision of his fixes):
"Questions for Daniel (lot 3)", at the end. The contract is written on the recommended answer of each, and
every clause and test that depends on one carries its tag (`[Daniel-1]` to `[Daniel-6]`). **One point is owed
by the session before any code**: the reading of G-off-1 that the layout needs (G3-off-1). What this writing
changed in the clauses of lots 1 and 2 is "Edits of lot 3".

**Lot 3 arbitrated on 2026-12-28**, after commit `ce1a68e`, on the reading of an Opus contradictor
(`~/dev/_perf-ravioli/TT-LOT3-CONTRA-OPUS.md`: one blocker, six major points, twelve minor ones; the
rulings, one per objection: `~/dev/_perf-ravioli/TT-LOT3-RULINGS.md`). **Read, nothing run**, as the
writing. What it changed, each said in the second table of "Edits of lot 3": **the recommended answer to
question 1 is reversed**: an accepted proposal that changes nothing of the model stays `unchanged` when the
history is on, as it is when it is off (TL24), so the sentence "no `unchanged`" of the row of the lot and
of the first TL3 is withdrawn, until Daniel answers; **a seventh question** is added, for the blocker (a
state saved with its ids and restored in a new session: TL4, `[Daniel-7]`); **the reading of G-off-1 is
ruled by the arbiter** (G3-off-1, item 7: nine changed lines, none added, and why that is no relaxation),
so nothing is owed by the session any more; the measure of the stamp gains a case that mints.
**Three points go to Daniel, not six**, on the relay's instruction of the same day (only what a user of
Ravioli sees and has to choose): questions 1, 3 and 7, tagged `[Daniel-1]`, `[Daniel-3]` and
`[Daniel-7]`. The four others of the first writing (the fields of the stamp, a read of the stamp on the
instance, the public names, the error of a `restore` given the whole state) are ruled by the arbiter
("Lot 3: decided by the arbiter"); their tags `[Daniel-2]`, `[Daniel-4]`, `[Daniel-5]` and `[Daniel-6]`
stay on the clauses and the tests, so that what a later word of Daniel would change is found by a search.

**The relay's decisions, 2026-12-28, evening** (Daniel has not answered himself). The three recommended
answers are **retained by the relay, changeable by Daniel**: `unchanged` on as off (1); the facade shows
the model (3); a state saved with its ids is restored in a new session and goes on (7). None is Daniel's
decision. Each question says what another answer would change in the contract and in the tests
("Questions for Daniel (lot 3)"). On the relay's question about the limit of question 7, the failure was
traced on the code (never a wrong state; an action dropped or applied by half, quietly: Finding 24), and
**the rule of question 7 is made whole**: the count of the proposals is read in the ids of the state
that a `restore` or a `reset` is given, not in its `outcome` (TL4; Choice 64; test S34, rewritten). It
is the one place where Ravioli reads an id. **The test list is final** for the test author: S1 to S34,
TV-T59 to TV-T63, AS1 to AS3, and the tests of lots 1 and 2 read again.

**The relay's decision, 2026-12-28, night** (on behalf of Daniel; after `1c3e6d6`; **read, nothing
run**). Three clauses and two tests are added to lot 3, so that its format leaves room for a later
answer to lot 4's question on where the reactions run, whichever it is: **TL37** (the stamp is an open
record: a field that is not known is carried, never refused, and changes nothing), **TL38** (the end of
a key is reserved) and **TL39** (`origin` and `n` name a proposal, not one step); tests **S35** and
**S36**, and one case more in AS1 (`TIME-TRAVEL-VIEWS.md`). Nothing is stored in the room kept: no
field, no version number, no byte per step; one line of `src` is written (the second form of the
count read, TL38, arbitration M1). No rule of TL3 and TL24 to TL29 changes, one of TL4 does (the count
read also counts a key of the reserved form), and no guard or measure moves. The study that led to it is on the branch
`spec/time-travel-lot4` ("Room for C in lot 3's format"). **So lot 3's code waits for the merge of lot
2, and for nothing else**: that question stays open with Daniel and is settled before lot 4's code,
not lot 3's. The test list is S1 to S36.

No question is put to Daniel (his standing rule; lot 3 departs from it for three points, as said above).
**His points are the grid**, the newer over the older:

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
  Later lots add to an entry what they read: the proposal and its parent (lot 4). (Amended with lot 3: the
  first text had "the proposal id (lot 3)". Lot 3 adds no proposal id to an entry: the id is in the stamp,
  which the batch of the entry already holds by reference. What lot 3 adds is one reference on the entry of
  a step that a `fork()` was made on: the stamp of that fork, TL28.)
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
  `history.forkBase` of the first text are withdrawn (see the table). **Lot 3 adds no read** (TL25;
  provisional, `[Daniel-4]`): the stamp is read on the wire.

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

Rewritten in full on 2026-12-28, with the lot ("Lot 3: the stamp"). What the first text said and what
changed is in "Edits of lot 3". The line references are those of `f357de9`. In this part "on" and "off" are
said of an instance whose history is on, or off. A tag `[Daniel-N]` marks what stands on the answer to
point N of the first writing. Points 1, 3 and 7 are Daniel's to choose ("Questions for Daniel (lot 3)"):
what carries their tag stands on the answer **retained by the relay on 2026-12-28, changeable by
Daniel**; it is not his decision, and it is not provisional for the work, which goes on. Points 2, 4, 5
and 6 are ruled by the arbiter ("Lot 3: decided by the arbiter"): their tag marks what a later word of
Daniel on that point would change, and nothing waits for it.

- **TL3. The stamp, in a root model that Ravioli declares.** On, Ravioli gives Crafter a root model of its
  own, declared with Crafter's public constructors around the user's schema (`model`, `frozen`:
  `packages/crafter/src/dsl.ts:32`, `:86-91`), where today it gives the user's schema whatever the setting
  (`factory.ts:590`). The root model has two fields: `model`, the user's model, a node field; and `stamp`,
  one `frozen` field, compared by reference. `instance.model` is the node of the field `model`, the same
  object for the life of the instance (TL10).
  **What the stamp is** `[Daniel-2]`: one frozen plain object, `{ step, origin, n, from, on }`.
  - `step`: the step of the timeline the state is on. At rest it is `instance.stepId`.
  - `origin`, `n`: the `proposalId` of the proposal that made the step (TL4). Both `null` for a landing and
    at creation.
  - `from`: who made the step. `'reaction'`: the proposal is what the reactions of a step, of an arrival or
    of the creation called through `actions` or `compose` while they ran (the calls Ravioli gathers and
    presents as the next step: `factory.ts:996-1000`, `:1921-1926`, `:1950`). `'action'`: every other
    proposal: a bound action or `instance.compose` called by the application or by an observer, a call that
    waited in the queue, and the proposal of an asynchronous action whoever called it (it arrives when no
    reaction runs). `'fork'`: a landing, of `restore`, `reset` or `fork()` (TL27). `null` at creation.
  - `on`: `{ epoch, step }`, the position the step was made on. For a proposal: the position the instance
    stands on when the proposal is examined. In this lot it is always (`instance.epoch`, `step` − 1); what
    a replay keeps of it is lot 5's (TL12). For a landing: the position the instance stands on when the
    landing is made (TL27). `null` at creation.
  - At creation: `{ step: 0, origin: null, n: null, from: null, on: null }`.
  - No wall clock and no random value: two instances created alike and given the same calls hold equal
    stamps after each.
  - Lot 3 writes these five fields and no other. What a reader does with a stamp that holds one more:
    TL37 (added on the relay's decision of 2026-12-28, night). What the pair `origin`, `n` may be
    taken for: TL39.

  **When it is written.** In the root transaction of every step that stands and of every landing, and
  nowhere else. A step that stands carries exactly one patch whose path is `/stamp`, a `replace` whose value
  is the stamp, among the patches of its batch, and exactly one in its `inverse`, whose value is the stamp
  of before. A proposal of which nothing is accepted writes no stamp, and neither does one that is accepted
  and changes nothing of the model (TL24). A step that is undone, or refused at
  its commit, leaves the stamp of before: the stamp is state, and Crafter takes it back with the rest. A
  navigation writes no new stamp: it puts back the one of the step it lands on (TL28).
  **The invariant.** At rest, attached or detached, `stamp.step` is `instance.stepId`. So a hydration
  carries its position: its epoch is the hydration's own ("The pair of the batches"), its step is the
  stamp's (TL28).
  **Consequences, on an instance whose history is on**, each said in full by its clause: a proposal is a
  step exactly when it is one with the history off, and the stamp is written for a step only (TL24; the
  first text had "an accepted proposal always changes the state, so the outcome `unchanged` no longer
  occurs": withdrawn by the arbitration, `[Daniel-1]`); the application is
  still handed its model, and the wire is the root model's: every path of a patch of the model starts with
  `/model`, the state of a hydration is `{ $id, model, stamp }` (TL25); `factory.historySchema` gives the
  root model, for a mirror (TL26); an instance whose history is on and one whose history is off apply
  neither the batches nor the hydration of the other, and do not pass each other a wire form (TL26, TL27).
  **Lots 1 and 2 ship without the stamp**: until lot 3 the wire of an instance whose history is on is the
  alpha's, and it changes at lot 3. No test of lots 1 and 2 pins that wire, and the release notes of every
  version that ships them say so.
- **TL4. Proposals are identified: alpha.2's `proposalId`; the key of the step.** `{ origin, n }`: `origin`
  is the option `origin` of `create` (A2-P2; `factory.ts:589`, `'o'` when absent), `n` counts the proposals
  examined, from 1 (`factory.ts:1832`, `:1839`; given back with a step refused at its commit, `:1854`; kept
  by a held step that is undone, `:2045`). Ravioli builds no incarnation.
  **On, the root transaction of a step is opened with a key made from the proposal id alone**, where today
  it is opened with none (`factory.ts:1846-1847`; Crafter's `transaction(fn, { key })` and
  `hold(fn, { key })`: `packages/crafter/src/index.ts:51`, `:69`, `:75`; `core.ts:555-567`). The ids a step
  mints are `<origin of the container>:<key>:<rank>` (`core.ts:386-394`): they then depend on the proposal
  and on the order of its mints, never on the step number, the batch number or the epoch the proposal is
  examined in. That is what lets a replay of the proposal (lot 5) mint the ids it minted.
  **The key, rule K.** (1) The same (origin, n) gives the same key, and two different pairs give two
  different keys. (2) No key of a step is a key that Crafter gives by default, whatever the origin: a number
  (0 for the creation; the batch number in epoch 0), or `<epoch>.<number>` above epoch 0 (EP19; a landing
  takes `<epoch + 1>.<step>`, `fork.ts:39`). (3) It is built from the pair alone.
  **Its form is `<origin>#<n>`**: a default key holds digits and at most one dot, never `#`. It replaces
  `<origin>.<n>` of the first text, which rule 2 forbids when the origin is the decimal text of a positive
  integer (Finding 14, closed here). The ids stay texts that nothing parses (TL20), but for the one read
  written below, and no test compares one with a literal: a test reads rule K by what it gives (S18, S19).
  A landing and a navigation step keep Crafter's default key. Off, a step takes no key (TL29). The stamp
  carries the id, and `on` (TL3). The text after the last `#` is digits only; any other end is reserved
  (TL38, added on the relay's decision of 2026-12-28, night).
  **The count goes on from the ids of a state that is given** `[Daniel-7]` (added by the arbitration for
  the blocker B1; rewritten the same day on the relay's question: the first form read the count in the
  `outcome` of the `restore`, and left three moments unprotected, Finding 24). `n` starts at 0 in every
  instance (`factory.ts:513`) and a landing leaves it, so a second life of the application, created with
  the same origin and put by `restore` on a state saved with its ids, would give its first proposals the
  numbers of the first life, and a step that mints would meet a node that still holds that id. So:
  **on an instance whose history is on, a landing that takes a `data` (`restore`, `reset`) and lands
  leaves the count at the highest proposal number that an id of `data` names for the instance's own
  origin, when the count was below.** The next proposal takes the number after it.
  - **Which ids name a number.** The `$id` of every plain object of `data`, at any depth (a node, a cell
    of a list: the two places where a wire form carries an id, `packages/crafter/src/snapshot.ts:51`,
    `:61`), that has the form the key of this clause gives an id under Crafter's written form
    (`API.md`, section 6, "Ids": exactly `<origin>:<key>:<rank>`, `\` and `:` escaped by a backslash in
    origin and key): the escaped origin, `:`, the escaped origin, `#`, digits, `:`, digits; or the same
    with a reserved end (TL38): the escaped origin, `:`, the escaped origin, `#`, digits, `.`, any text,
    empty or not, that holds no `#`, no `:` and no `\`, `:`, digits. Its number is the run of digits that follows that
    `#` (the one after the second escaped origin: never a digit of the origin), up to the `:` or the
    `.`, when it is a safe integer. Nothing else of an id is read.
  - **It is the one place where Ravioli reads an id, and it reads only the key it wrote.** TL20's
    "nothing parses an id" stands for an application, for a test and for the rest of Ravioli. An id
    that only looks like one (an application gives the ids it wants) raises the count further than
    needed, which harms nothing: the count has no meaning but "above every number already used".
  - **The invariant it keeps.** On an instance whose history is on, at rest, the count is at or above
    the proposal number named by the id of every node and every cell of the model, for its own origin.
    At creation it holds (every node is minted under the key of the construction: `core.ts:247`,
    `build.ts:61-67`); a step keeps it (its ids take its own number); a landing keeps it by this rule (a
    node kept by its place was already there; a node made by the landing takes Crafter's default key,
    which holds no `#`). So **no step of such an instance meets `DUPLICATE_ID` for an id that a
    `restore` or a `reset` brought**, with or without an `outcome`, whenever the state was saved.
  - The count never goes down. A landing that is refused leaves it (RS7). Ids of another origin move
    nothing. The `outcome` of a `restore` is not read for the count: it gives the step number, as RS5
    says, and `lastProposal`.
  - **Off, nothing changes**: the count of an off instance is not moved by a landing, its ids do not
    read it, and the limit that F39 pins for it stays as it is (TL20, "Ids").
  - **What stays a limit, on as off, and is today's** (Choice 44): the ids that a landing itself mints,
    under Crafter's default key `<epoch>.<step>`. A later life that holds such an id and lands on the
    same pair with a `data` that makes a node is refused by the `restore` call itself, `DUPLICATE_ID`,
    nothing changed: an error thrown at the call.
  - **For lot 6** (TL19): an instance created from a hydration takes its count by the same read of the
    ids of the state it is given.
- **TL5. Acceptors are deterministic**: the rule is alpha.2's (A2-D1 to A2-D5). **In a replay the acceptors run,
  and the guards are asked** (lot 5): see TL12.
- **TL24. On, a proposal is a step exactly when it is one off** `[Daniel-1]` (rewritten by the arbitration
  of 2026-12-28: the first text had "an accepted proposal is always a step", and the row of the lot "no
  `unchanged`"). **The stamp is written when, and only when, the model has a net change**: at the end of
  a proposal the stamp of the proposal is in the state if what the proposal wrote in the model leaves a
  net change (Crafter's own answer, NC1 to NC4 of `API.md`), and the stamp of before is there otherwise.
  The status is read as today (`factory.ts:1816`, `:1834`), so it is the same on as off: `rejected` when
  nothing is accepted; `unchanged` when what is accepted leaves the model as it was (the value already
  there, or mutations of the proposal that cancel each other); `stepped` otherwise. An `unchanged`
  proposal, on as off: no step, no batch, no entry in the history, no stamp, no control state computed, no
  reaction, no run of the transformation; it takes its number `n` (A2-P3), so the numbers of the stamps
  may skip. **Turning `history` on changes neither the status of a proposal nor which reactions run.**
  *Why* (the contradictor's M1, read on the code): a chain of reactions ends today at the first proposal
  that changes nothing (`factory.ts:1878`, `:1886`: the reactions run for a step that stands only). Were
  such a proposal a step, a reaction that calls, at each step, an action whose value is already there
  would go on to the cascade limit and fail with `REACTIONS_DID_NOT_SETTLE` (`factory.ts:1141-1149`) on
  the day `history` is turned on; steps at which nothing shows would fill the history and push real ones
  out of it; each would make the cancelable calls in flight stale (U13). *What it leaves to lot 4*
  (Finding 25): an accepted proposal that changes nothing leaves nothing on the wire, so whoever proposed
  it is told that it was examined by another way than a batch.
  *How, with no line in `Engine`* (Choice 48): the stamp is written by the class of an instance whose
  history is on, after each accepted mutation, by Crafter's `hasNetChange()` read with the stamp of
  before in place; a refused group takes back what it wrote, the stamp with it.
- **TL25. What the instance shows, and what the wire shows** `[Daniel-3]`, `[Daniel-4]`.
  - **The application is handed its model, never the root model**: `instance.model`; the `data` of a
    reaction, of a transformation (a static one too) and of a control-state predicate; the first argument
    of an acceptor's `condition` and `mutator`; `instance.representation` when no transformation is
    declared (V3). Each is the root of the container today (`factory.ts:609`, `:622`, `:628`, `:660`,
    `:1290`, `:1426`, `:1665`, `:1698-1703`, `:1897`, `:1918`); on, each is the node of the field `model`.
  - **`instance.container`, the read facade, shows the model where it shows a tree** `[Daniel-3]`: `root`
    is `instance.model` and `getSnapshot()` is the snapshot of the model, on as off
    (`read-container.ts:51`, `:57`). Its type does not change (`ReadContainer<M>`), and with no
    transformation `instance.representationContainer.root` is still `instance.representation` (V3, V4).
  - **The wire is the root model's.** `getHydration().state` is `{ $id, model, stamp }`. Every path of a
    patch, in a batch given to `subscribe` or read by `lastBatch`, is `/stamp`, or starts with `/model/`,
    or is one of Crafter's own limbo paths (`/$limbo/…`, the two ends of a move through no place:
    `packages/crafter/src/emit.ts:311-320`), as with the history off.
    Crafter's `pathOf` of a node of the model starts with `/model`. `batchId`, `epoch`, `forkFrom`,
    `activity` and the observers are unchanged. So a path of a patch is resolved from the state of a
    hydration or on a mirror, not from `container.root`.
  - **So the facade is the model's for two reads and the container's for the rest**, and it is said
    (question 3): `root` and `getSnapshot()` are the model's; `getHydration()`, `subscribe`, `lastBatch`,
    `hasNetChange()` and `stepChanges()` are the container's (`read-container.ts:58-65`).
    `stepChanges()`, read inside a step, names the write of the stamp with the others. `hasNetChange()`
    answers as it does with the history off wherever the status is read (TL24 keeps the stamp out of the
    state while the model has no net change); read by an acceptor in the middle of a proposal whose
    earlier mutations it takes back, it may still count the stamp they wrote. No test pins that read.
  - **No member of the instance reads the stamp in this lot** `[Daniel-4]`. It is read in the state of a
    hydration, in the `/stamp` patch of a batch, and on a mirror (`mirror.root.stamp`, an observable
    read of the mirror). `getSnapshot(instance.model)` never shows it.
- **TL26. `factory.historySchema`, and the mirror** `[Daniel-5]`. A read of every factory: the root model,
  the one type Ravioli gives Crafter for each instance of that factory whose history is on. It is the same
  object at each read, it exists whether or not an instance was created, and reading it creates nothing
  else. **There is one root model per user schema**: each declaration makes a new factory
  (`factory.ts:263-355`), and every factory made from the same schema reads the same object. Its two
  fields are named `model` and `stamp`; the name of the type itself is no contract. The package exports
  the type `Stamp`. A mirror of an instance whose history is on (A2-F7) is:

  ```ts
  // createContainer is Crafter's
  const mirror = createContainer(factory.historySchema, { hydration: instance.container.getHydration() })
  const stop = instance.container.subscribe(batch => mirror.applyBatch(batch))
  mirror.root.model   // the model
  mirror.root.stamp   // the stamp
  ```

  It follows the steps, the navigation batches and the landings (TL20) with no `BATCH_GAP`. **Its position
  is (`mirror.epoch`, `mirror.root.stamp.step`), with no read of the instance**: what ENTORSE 1 left
  untold for a batch and for a hydration after a navigation. The stamp alone does not tell a navigation
  batch from a step of the timeline: `history.lastStepBatch` still does (TL16, "Who skips what").
  **On and off do not read each other**: a container made with the user's schema refuses the hydration of
  an instance whose history is on, and one made with `historySchema` refuses that of an instance whose
  history is off; each refuses the batches of the other. The errors are Crafter's, and nothing is applied.
  The sentence of A2-F7 "neither `factory.historySchema` nor `create(input, { hydration })` is added" is
  amended with the code of the lot: the first is added; the second is lot 6 (TL19).
- **TL27. A landing on an instance whose history is on** (`restore`, `reset`, `fork()`; TL11 and TL20 stand).
  - **Its stamp** is `{ step: k, origin: null, n: null, from: 'fork', on: { epoch: e, step: p } }`: k is
    the step landed on, (e, p) the position the instance stood on when the landing was made. For a
    `fork()`, p is k. For a `restore` or a `reset`, p is `stepId` at the call (neither is allowed while
    detached: Choice 7). It is the `base` of TL17: the state on which the patches of the fork batch apply.
  - **It is written in the fork transaction** (TL20), so the fork batch of such an instance always carries
    the `/stamp` patch. A `fork()` writes that one leaf and no node (`factory.ts:2116-2124` writes nothing
    today); a `restore` or a `reset` that changes nothing of the model sends the `/stamp` patch alone.
  - **What `restore` and `reset` take as `data`** `[Daniel-6]`: an entry of the user's model, as RS1 says
    (an Input, a snapshot, a wire form). On an instance whose history is on, the wire form of the model
    is `getHydration().state.model`. The node of the model takes the content and stays the node (TL10).
    **A top `$id`, when `data` has one, is the id of `instance.model`**: any other is `INVALID_VALUE`,
    nothing changed (RC4 of `API.md`, said of the node of the model; Ravioli judges it before it
    reconciles, because Crafter, given at a node field an entry whose `$id` no instance holds, would make
    a new node there: `API.md`, "Which node a model entry is for"). The whole state of a hydration,
    `{ $id, model, stamp }`, is therefore refused: its `$id` is the root model's. The message of the
    refusal names `state.model`. No stamp is ever taken from `data`. **A `data` that is not plain data**
    (`null`, a number, an array, an instance) is `INVALID_VALUE`, as with the history off
    (`packages/crafter/src/index.ts:257-261`): Ravioli judges it with the `$id`, before it reconciles,
    since Crafter, given it under the field `model`, would answer with another code. "An instance" is any
    instance but the node of the instance's own model: that one is taken as the root is with the history
    off (the lines cited accept `entry === root`), and the landing changes nothing in the model; only the
    stamp is written (ruled at lot 3's code review, 2026-12-28).
  - **The count of the proposals** goes on from the ids of the `data` of a `restore` or of a `reset`
    (TL4, `[Daniel-7]`): the `$id`s of `data` are read once, after Crafter has taken it.
  - **Ids, on and off** (Finding 17). The root model is one node more of the tree built at construction,
    so the nodes of the model do not have the ids they have in a twin whose history is off, and the id
    of the root of the container is not the id of the model. A wire form does not pass between
    the two, nor between any two containers that do not share their ids: with its top `$id` it is
    refused as above; without it the outcome is Crafter's (RC5) and is not a way. The way is the snapshot,
    `getSnapshot(instance.model)`, which carries no `$id`. **It still names ids where the model holds
    references** (`{ $ref: id }`): such a snapshot passes only between containers that hold those ids,
    which is the case of ids the application gives itself, and is not the case of minted ones.
  - A landing that is refused changes nothing, the stamp included (RS7); a `fork()` that is refused also
    gives the entry of its step the stamp of a fork it held before (TL28), as it gives the branch back.
- **TL28. A navigation, and the stamp.**
  - **A visit puts the stamp back.** The stamp is in the patches and in the inverse of each entry, so
    after a visit of step j the stamp is the one of step j. A navigation that moves `stepId` therefore
    always has a net change: one batch per navigation transaction, also when the steps it crossed cancel
    each other in the model (H29 and TV-T6 are read again). When no leaf of the model differs, no reader
    of the model wakes.
  - **One pair, one content, at a fork step** (TL16: "a pair that is definitive never takes a second
    content", the content being the state of a hydration). A `fork()` made on step k keeps the path below
    (TL6): the state of (e + 1, k) is the state of (e, k) with the stamp of the fork, and the patches of
    entry k lead to the stamp that epoch e gave step k. So **the entry of a step keeps the stamp of the
    last `fork()` made on it** (one reference; it leaves with the entry; none is kept for a fork made at
    `history.oldest`, which no walk reaches from below), **and a navigation that crosses that entry
    upward writes it after the patches of the entry, in the same transaction**. From above, the inverse
    of entry k + 1 already gives it. Below k, a position (e + 1, j) shows the content of (e, j), its
    stamp included (TL21, 3). **A `fork()` that is refused** (TL20: what it cut comes back,
    `factory.ts:2132`) gives the entry back what it held before the call: the stamp of an earlier fork
    made on that step, or none.
  - **A hydration carries its position.** At rest, attached or detached, (`hydration.epoch ?? 0`,
    `hydration.state.stamp.step`) is (`instance.epoch`, `instance.stepId`), whatever `hydration.batch`
    reads: ENTORSE 1 stays as written for `batch` and for the `id` of a batch, and the step is now told.
  - A navigation step takes no proposal id and no key (TL4), and writes no stamp of its own.
- **TL29. Off: nothing of this lot.** An instance whose history is off is made from the user's schema, as
  today: no root model, no stamp, no key; `unchanged` occurs; its wire is the one of lot 2, to the
  character. `factory.historySchema` can be read on its factory and describes no such instance. The
  guards are G3-off-1 to G3-off-3 ("Lot 3: the stamp").

**Three clauses added on the relay's decision of 2026-12-28, night: TL37, TL38, TL39.** (The numbers TL30
to TL36 are taken by the contract of lot 4, on the branch `spec/time-travel-lot4`; these three take the
next ones so that the two texts meet with no number used twice.) *Why they are here*: the question of lot
4 on where the reactions of a model run has an answer under which the step of a reaction is numbered from
the proposal that triggered it, with a rank; it would need one field more in the stamp and one suffix more
in the key. These clauses keep that room in the format of lot 3 **and store nothing in it**: no field, no
version number, no byte per step; one line of `src` is written (the second form of the count read,
TL38). They leave the three answers to that question open, so lot 3's code does not wait for it. They
change no rule of TL3 and TL24 to TL29, and one of TL4: the count read also counts a key of the
reserved form (TL38). Lot 3 writes exactly what those clauses say.

- **TL37. The stamp is an open record.** Lot 3 writes exactly the five fields of TL3, and `epoch` and
  `step` in `on`; it builds each stamp from those values, never from the stamp of before. A stamp may one
  day reach a reader of this lot with **a field it does not know**, at its top or inside `on`: written by
  a later version of Ravioli, it arrives in a batch or in a hydration. Then:
  - **It is not refused.** No reader of a stamp checks that the stamp holds only the fields it knows.
  - **It is carried**: the stamp is kept, shown and sent on as the one value it is, whole, the field
    with it; no reader rebuilds a stamp it was given from the fields it knows.
  - **The safety rule (the relay's, word for word): a field that is not known, and is carried without
    being refused, never changes the state, the order of the steps, or any decision of the reader (no
    comparison, check, landing or count reads it).** Made exact, for a stamp that Crafter takes (the
    last paragraph of this clause): with the field or without it, the
    model is the same (every node, every id, every value), the fields of the stamp that the reader
    knows are the same, the position is the same, the same batches are accepted and refused, in the
    same order, with the same errors, and every answer of the reader is the same. The one thing that
    differs is the content of the stamp where it is shown as data: the field is in it.
  - **A field that is absent reads as "none".** A later version that adds a field gives its absence a
    meaning, and a stamp of lot 3 is then a stamp of that version.

  **What "carried" means, reader by reader:**
  - *The mirror* (a Crafter container made with `factory.historySchema`: TL26). The stamp is the value
    of its `frozen` field, a JSON slot with no shape (`packages/crafter/src/dsl.ts:86-91`): the mirror
    holds the value it was given and `mirror.root.stamp` shows it, the field with it. Its position is
    (`mirror.epoch`, `mirror.root.stamp.step`), a field it knows. `mirror.root.model` is what it would
    be without the field.
  - *`applyBatch` and `applyPatches`* (Crafter's, on a mirror; and `applyPatches` as Ravioli uses it in a
    navigation: TL10). The `/stamp` patch is a `replace` of one frozen value: the value is written
    whole, scanned as plain data and frozen like any other, and the batch the container then gives its
    subscribers carries it whole. Whether a batch follows is judged by Crafter on `id`, `epoch` and
    `forkFrom`, never on a stamp: the field makes no `BATCH_GAP` and prevents none. A stamp is replaced
    whole by the next one: **the field of one step is not in the stamp of the next**. An entry of the
    history keeps its stamps by reference (TL6, TL28), so a visit puts back the stamp it was given.
  - *A hydration, `restore` and `reset`.* `getHydration().state.stamp` is the value held, the field
    with it, and a container made from that hydration holds it. **`restore` and `reset` take no stamp**
    (TL27: `data` is an entry of the model): the field cannot enter an instance by a landing, and the
    stamp a landing writes is lot 3's own, five fields. The whole state of a hydration given as `data`
    is refused as TL27 says, by its `$id`, with the same error whatever its stamp holds. (Lot 6, an
    instance made from a hydration: it reads `stamp.step` and holds the stamp whole until its first
    step.)
  - *The count read of TL4.* It reads the `$id`s of a `data`, and never a stamp: no field of a stamp,
    known or not, moves the count.
  - *The views.* They read no stamp (`TIME-TRAVEL-VIEWS.md`, TV26: the `/stamp` patch concerns no
    source): no function of a view runs, no row and no date changes, whatever the stamp holds.
  - *A comparison of two stamps* (none in lot 3 but by reference, which reads no field: Crafter's own
    when the `frozen` field is written, where a new stamp is a change whatever it holds, and the test
    of which stamp is in place while a proposal is examined; lot 4's `compareTo` and the check of
    `localFork(batch)` are the first): **the reader compares the fields it knows**, so two stamps that
    differ only by a field it does not know are equal for it. It binds lot 4.
    **What it costs, and who owes it** (arbitration, M2): such a reader cannot tell apart two steps that
    differ by that field alone: it answers `equal` for them and takes a batch made on one as following
    the other. No version of this contract writes such a field, so today this is the comparison of the
    whole stamp. **A later version that adds a field owes one of two things, and says which before its
    code**: either no two steps that an earlier reader can be asked to compare or judge differ by that
    field alone (they differ also in a field of TL3 or in their patches), or the field is written on no
    network where a node that does not know it compares or judges stamps. It is a debt of that
    version's design, whatever the field is for, and answers nothing of question 3 of lot 4.

  The type `Stamp` (TL26) is unchanged. A field whose value is not plain data is not a field of a
  stamp: Crafter refuses it as it refuses any `frozen` value that is not JSON, and no wire carries one.
  The field is walked with the rest of the stamp when it is written (the scan and the freeze of a
  `frozen` value, `packages/crafter/src/leaf.ts:78-118`, which have no bound of their own): its cost is
  its size, and a value nested too deep for that walk fails as it would anywhere in a `frozen` value. A
  stamp that Crafter refuses is refused whole, with its batch.
  Tests S35 and S36; with the views, one case more in AS1.
- **TL38. The end of a key is reserved.** A key of a step is `<origin>#<n>` (TL4): the text after its
  last `#` is digits only. **A key whose text after its last `#` is not digits only is reserved to
  Ravioli, for one later use: the key of a step derived from a proposal and a rank** (`<origin>#<n>.<r>`
  is the form it would take). Lot 3 writes no such key and gives none to Crafter, and no lot of this
  contract and no layer above it uses that form for anything else. Rule K stands with it: read from
  the right, a text is of one form or of the other, never of both, whatever the origin holds; and
  neither is a default key of Crafter (each holds a `#`). Rule K, 3 ("built from the pair alone") is
  said of the keys this lot writes: a reserved key is built from the pair and its end, and the version
  that writes one amends rule 3 with it.
  **What the readers of lot 3 do with an id whose key has the reserved form** (in a `data`, in a batch,
  in a hydration): it is an id like any other that was given. Crafter takes it as a text. **The count
  read of TL4 counts it by its proposal number, and reads nothing else of it** (arbitration of
  2026-12-28, M1; the first text did not count it): an id whose key is `<origin>#<digits>.<end>` names
  the number those digits write, as a plain key does (TL4, "Which ids name a number"). What follows the
  `.` is read by nothing: two such ids that differ only there count the same. A reserved key of any
  other shape names no number. *Why*: this lot never mints such an id, but a later node that derives a
  key from a proposal of this origin does; a reader of this lot that took the number again would have
  that node mint an id still in the state. Counting only raises the count, which harms nothing (TL4).
  **It binds the later use**: a reserved key derived from a proposal begins, after its last `#`, with
  the digits of that proposal's number and a `.`, and holds no `#`, `:` or `\` after it. So the end of
  such a key changes no count, no order and no decision (the rule of TL37, said of a key); its number,
  which this lot knows, moves the count upward only. Test S36.
- **TL39. `origin` and `n` name a proposal, not one step.** The pair (`origin`, `n`) of a stamp says
  which proposal a step comes from (TL4). In lot 3 a proposal makes at most one step, so on one path no
  two steps of proposals carry one pair: **that is a fact of this lot, and not a promise**. **No reader
  concludes from two equal pairs that two steps are one step, nor from a pair it has seen that a step
  is not new.** A step is told by its position, the epoch and `stamp.step`; the pair answers "which
  proposal", for the key of TL4, for `lastProposal.proposalId`, and for a proposal that arrives twice
  (lot 5, `DUPLICATE_ACTION`: said of a proposal to examine, not of a step). It binds lots 4 to 6 and
  the layers above (a link, a hub). Rule K, 1, is said of proposals and stands. Test S35, its last
  case.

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

## Edits of lot 3 (2026-12-28)

Written with "Lot 3: the stamp". The clauses of lots 1 and 2 are unchanged but where said.

| Place | Edit | Reason |
|---|---|---|
| Status | One paragraph: lot 3 | |
| TL3 | Rewritten in full. Kept: the root model `{ model, stamp }`, the five fields, the stamp at creation, the four consequences. Added: the meaning of `from` and of `on` in this lot; when the stamp is written and when it is not; the invariant `stamp.step` is `stepId` | The first text gave the form, not who writes what and when |
| TL4 | The key is `<origin>#<n>`, under rule K; the first text had `<origin>.<n>` | Finding 14: an origin that is the text of a positive integer met Crafter's default keys |
| TL24 to TL29 | New: no `unchanged`; what the instance shows and what the wire shows; `factory.historySchema`; a landing; a navigation; off | Each was one line of TL3 |
| TL6, last sentence | Lot 3 adds no proposal id to an entry; it adds the stamp of a fork to the entry of the step forked on | The id is in the batch of the entry; TL28 |
| TL8, "Later" | Lot 3 adds no read | TL25, `[Daniel-4]` |
| TL17, "`on: base`" | Read with TL27: the base is the position the instance stood on when the landing was made | Not edited in place: TL17 is lot 6's text |
| TL20, "which is always the case of a `fork()` until the stamp of lot 3" | From lot 3, on an instance whose history is on, the fork batch of every landing carries the `/stamp` patch | TL27. Not edited in place: the sentence says it |
| TL21, 3, "a position (e, j) with j at or below F shows the state the path had at step j" | At F itself that state carries the stamp of the fork, however F is reached; below F, the stamps the earlier epoch wrote | TL28: one pair, one content. Not edited in place |
| Finding 14 | Closed by TL4 | |
| Findings 17 to 23, Choices 48 to 62 | New | |
| "Lots", row 3 | The clauses, the tests, the views | |
| "Provisional choices, to show Daniel" | State on 2026-12-28; "Questions for Daniel (lot 3)", "Lot 3: decided by the writer", "Lot 3: the estimate" | |

**The arbitration of 2026-12-28** (after `ce1a68e`; the objections are those of
`~/dev/_perf-ravioli/TT-LOT3-CONTRA-OPUS.md`, the rulings `~/dev/_perf-ravioli/TT-LOT3-RULINGS.md`):

| Place | Edit | Objection |
|---|---|---|
| Status | One paragraph: the arbitration; three points to Daniel, not six | the relay's instruction |
| TL3, "When it is written", "Consequences" | No stamp for an accepted proposal that changes nothing; "no `unchanged`" withdrawn | M1, M2 |
| TL4 | New paragraph: the count of the proposals goes on from the `outcome` of a `restore` (rewritten the same evening: the table below) | B1 |
| TL24 | Rewritten: on, a proposal is a step exactly when it is one off; the stamp is written when the model has a net change, and only then | M1, M2 |
| TL25 | The limbo paths; the facade is the model's for two reads and the container's for the rest (`hasNetChange()`, `stepChanges()`) | minors 1, 2 |
| TL26 | One root model per user schema | minor 8 |
| TL27 | A `data` that is not plain data; the count; the snapshot still names ids where the model holds references; a refused `fork()` | minors 3, 4, 5; B1 |
| TL28 | A refused `fork()` gives the entry back the stamp it held | minor 5 |
| Findings 17, 21, 22 | 17: references in a snapshot. 21: ruled, with the two precedents. 22: rewritten on the new TL24 | minor 3; M5; M1 |
| Findings 24, 25 | New: a state saved and restored in a new life; an `unchanged` proposal leaves nothing on the wire | B1; M2 |
| Choices 48, 58, 62 | Rewritten | M2; minor 8; the relay |
| Choices 63, 64 | New: the reading of G-off-1; the count | M3, M5; B1 |
| "Lots", row 3 | `unchanged` stays; S1 to S34 | M1 |
| "Lot 3: the stamp": the gate | (b) is ruled; (c) names questions 1, 3 and 7 | |
| The same: `src` | Nine lines, `:660` among them; the landing takes `data` and `outcome`; the walk is `Engine.navigationStep`, which asks the timeline; item 8 writes the stamp by the net change; the twin copies `transform` too | M3; minors 4, 6; M2 |
| The same: the tests | S5, S6, S7, S26 rewritten; S3, S22 allow the limbo paths; S19, S20, S32 corrected; S34 new; H8 stays whole; T-c and the wider search | M1, M4; minors 1, 9, 10, 11; B1 |
| The same: G3-off-1 | Item 2: nine lines, worded as they are. Item 7: the ruling | M3, M5; minor 7 |
| The same: M-stamp-1 | The forecast corrected; "no user subscriber"; a case that mints | M6; minor 12 |
| "Questions for Daniel (lot 3)" | Three, in the relay's form; the four others to "Lot 3: decided by the arbiter" | the relay |
| "Lot 3: the estimate" | 34 to 50 hours | the contradictor's count |

**After the relay's decisions of 2026-12-28, evening** (the rulings: the same file, "Second sitting"):

| Place | Edit | Reason |
|---|---|---|
| Status; "What a step carries", the tags; the gate | The three answers are retained by the relay, changeable by Daniel; condition (c) of the gate is met | the relay |
| "Questions for Daniel (lot 3)" | Each question says "retained by the relay, changeable by Daniel", and lists what another answer changes in the contract and in the tests | the relay |
| TL4, the paragraph of the count | Rewritten: the count is read in the ids of the `data` of a `restore` or of a `reset`, not in the `outcome`; the invariant; the one exception to "nothing parses an id" | the relay's question on the limit of question 7 |
| TL20, "Ids": "nothing parses an id" | Read with TL4: Ravioli reads, in a state it is given, the key it wrote. Not edited in place | the same |
| TL27, the bullet of the count; Finding 24; Choice 64 | Rewritten on the same rule; Finding 24 holds the trace of what the user would have seen | the same |
| "What changes in `src`", item 10 | The walk of `data` after the reconcile; the count raised in `arrive` | the same |
| S34 | Rewritten, eleven cases, final | the same |
| "Not tested", "Not measured" | A discard record given as `outcome`; the walk of `data` at a landing | the same |

**After the tests of `d11ccc7` and their review** (the rulings: the same file, "Third
sitting"). No rule and no test changed; what the contract said of the tests before the code was wrong
in places, and is corrected:

| Place | Edit | Reason |
|---|---|---|
| "The tests to write", the head | The list of what is green before the code: S5, S19, S20, S21, S25, S26, S34 (c), (i), (k), and S33 by its content; S34's red cases named; the tests of lots 1 and 2 that the rig and the edits turn red until the code | the test author's premises 1 and 2, and the review |
| The same, the rig | `test/view-rig.ts` has a `wireOf` of its own, changed as that of `r5-rig.ts` | premise 3 |
| S16, S29 | One sentence each: why S16 holds; S29's codes stay unpinned until the first green run | premises 4, 5 |
| `TIME-TRAVEL-VIEWS.md`, "The tests to write" | TV-T62 is two tests, the first a pin; TV-T63 is a pin; the `wireOf` of `view-rig.ts` | premises 1, 3, 6 |

**After the relay's decision of 2026-12-28, night** (on behalf of Daniel; after `1c3e6d6`). Three
clauses and two tests are added; no rule of lot 3 changes, and no existing test:

| Place | Edit | Reason |
|---|---|---|
| Status | One paragraph: the decision; lot 3's code waits for lot 2's merge only | the relay |
| "What a step carries (lot 3)", after TL29 | TL37 (the stamp is an open record; the relay's safety rule, word for word; what "carried" means at each reader), TL38 (the end of a key is reserved), TL39 (`origin` and `n` name a proposal, not one step). The numbers TL30 to TL36 are lot 4's | the room kept for a later answer to question 3 of lot 4, whichever it is |
| TL3, TL4 | One sentence each, pointing to TL37, TL38 and TL39 | the same |
| "Lots", row 3 | TL37 to TL39; S1 to S36 | the same |
| "What changes in `src`" | Nothing more to write; one sentence in "What must not change": no line of lot 3 reads a field of a stamp other than those it writes, and no stamp is built from another | the safety rule |
| "The tests to write" | S35 (`test/history-mirror.test.ts`) and S36 (`test/history-stamp.test.ts`), both red by construction; S35 a pin by its content; what is red and green, one bullet | the relay: two tests that pin the rule |
| `TIME-TRAVEL-VIEWS.md`, AS1 | One case more, a pin: a stamp that holds a field more runs nothing | the views, among the readers of TL37 |
| "Lot 3: decided by the arbiter", item 10 | The decision, marked as the relay's; what was not taken | the relay |
| "Lot 3: the estimate" | About 1.5 hours more, in the tests; the figure to plan on does not move | |

**After the arbitration of 2026-12-28 (M1, M2; Opus review, Fable ruling).** The row "What changes in
`src`" above is history: there is now one line to write, the second form of TL4's count read (TL38),
and TL4 changes by that form. TL37 gains its last paragraph on the walk of the field and the debt of a
later version that adds one (M2); S36 (c) and (d) count a reserved key by its number; "Not bounded, and
said" gains the stamp given with a field more.

**Not edited in place, and owed by lot 4's text**: TL9 here still reads "value by value, the stamp
with them". The text of lot 4 is on the branch `spec/time-travel-lot4`, where TL9 and TL34 are rewritten
and say that two stamps are compared on the fields the reader knows (TL37, its last bullet). When the
two branches meet, lot 4's text of TL9 is the one that stands.

**Tests of lots 1 and 2 that lot 3 reads again** are listed with their new reading in "Lot 3: the stamp"
(H29, T-c, F17, F37, F38, TV-T6, and the rig; H8 stays as it is since the arbitration).

**To amend in `RAVIOLI-NEXT.md` with the code of the lot** (not in this writing: its text is true of the
code as it stands): A2-F7 (`factory.historySchema` is added; the mirror of an instance whose history is on
is made with it); RS1 (the wire form of the model on such an instance, the top `$id`, and the count of
the proposals read in the ids of the `data`: TL4); A2-F2 (what `root` and `getSnapshot` of the facade show, and that
the paths of the batches are the root model's); the note of F39 on the ids across two lives (TL4).
A2-P3 is not amended: `unchanged` occurs on as off (TL24). **In `API.md`: nothing.** Crafter gains nothing
in this lot.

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
    (Lot 3, closed: the key of a step is `<origin>#<n>`, which no default key can be: TL4, rule K; test
    S19. No origin is refused.)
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

Added with lot 3 (2026-12-28; read on the code of `f357de9`, nothing run):

17. **The ids of an instance whose history is on are not those of its twin whose history is off.** The
    root model is one node more in the tree that the container builds at construction, under the one key
    of the construction (`core.ts:247`: "the tree built at construction is minted with key 0"), and a
    node takes its id when it is made, before its fields (`build.ts:63-66`): the root model takes the id
    the model has in the twin, and the ranks of the nodes of the model are not those of the twin (read
    on the code, not run; no test reads a rank). A wire form taken from one is not an
    entry for the other (TL27); F39's way round "with another `origin`" already asks for the state
    without its top `$id`. Crafter gives no way to choose the id of a node at construction, and the lot
    asks nothing of Crafter: the limit is stated, and the way is the snapshot, which carries no `$id`.
    (Arbitration: a snapshot still names an id where the model holds a reference, `{ $ref: id }`,
    `packages/crafter/src/snapshot.ts:26`. So the way holds for a model with no reference, and for one
    whose references name ids the application gave; between two containers that minted their ids apart,
    a state that holds references to minted nodes does not pass, on or off. It is today's limit, said.)
18. **Without one reference more, a fork step would have two contents.** A `fork()` in place writes its
    stamp and is no entry (TL6); a walk that comes back to the fork step from below would then find the
    stamp of the step as the epoch before made it, under the pair that the fork gave another stamp. TL16
    forbids it ("the same wire content"). Closed by TL28: the entry of the step forked on keeps the stamp
    of the fork; test S14.
19. **In this lot `on` says nothing that `step` does not**, for a proposal: it is always the step before,
    in the epoch of the instance. It is written now so that the stamp does not change its form at lot 5,
    where a replayed proposal keeps the position it was first examined on.
20. **The key of a step is built for every step, also when the step mints nothing.** Choice 45 kept that
    cost out of Crafter for the default key; a key that Ravioli gives is a text built before the
    transaction opens, on an instance whose history is on only. It is in what M-stamp-1 bounds.
21. **The layout of the lot changes lines of `Engine` that an off instance runs, and adds none**
    (G3-off-1). G-off-1 as TL2 writes it counts lines "more" and tests; G2-off-1, lot 2's own guard, said
    "none is changed". The first writing left the reading to the session. **Ruled by the arbiter on
    2026-12-28** (G3-off-1, item 7; Choice 63): nine changed lines that only put the read of one field
    fixed at `create` where the root of the container was read, or pass one such field to a call the
    parent already makes, are no line more and no test. The two precedents are read there: `GOFF` 1.1,
    reason 3 (a reading that turns a miss into a pass is Daniel's), and L2-03 (Finding 11: a changed
    line of `Engine.call` that carried one comparison more was refused). The layout with no changed line
    is named with its price (the twin), and is where the lot goes if G3-off-2 reads a `LOSS`.
22. **Had an accepted proposal always been a step, turning the history on would have changed what an
    application does** (the first TL24, withdrawn): a chain of reactions that ends today on a proposal
    that changes nothing would have run to the cascade limit; an "undo" would have crossed steps at
    which nothing shows, and those steps would have pushed real ones out of the history. It is question
    1 for Daniel, written on the answer that keeps `unchanged`. What the other answer would have given
    is said there.
23. **The stamp alone does not tell a navigation batch from a step.** A navigation batch carries the
    stamp of the step visited, a step of the past. A follower that has no read of the instance needs
    more to publish (a rule on `step` and on the proposal ids it saw): it is lot 4's and the link's.
    Lot 3 keeps `history.lastStepBatch` as the way (TL26).

Added by the arbitration of lot 3 (2026-12-28):

24. **The key of TL4 moves the guard of the ids across two lives from the step onto the proposal
    number** (the contradictor's B1). Until lot 3 a second life of an application, created with the same
    origin and given by `restore` a state saved with its ids and its `outcome`, mints under keys that
    read the epoch and the step (`<epoch>.<step>`, EP19), which the landing put above those of the first
    life: F39's first way round ("give the `outcome` with the state",
    `test/history-fork-wire.test.ts:450-457`). With the key `<origin>#<n>` the step is no longer read,
    and `n` starts at 0 in every instance (`factory.ts:513`): the first step of the second life that
    mints would fail `DUPLICATE_ID`. "Save, reload, restore, act" is an ordinary flow.
    **What the user would see, traced on the code** (the relay's question, 2026-12-28). Never a wrong
    state, and never two nodes under one id: Crafter tests every id it mints against those it holds and
    refuses (`build.ts:67`, `reconcile.ts:382`, `:781`, `nodes.ts:453`, `:504`). But the refusal is
    quiet. It is raised inside the mutator, so it is a failed part of the proposal, not an error of the
    call (`factory.ts:1707-1708`, `:1742`): the promise of the action resolves; the proposal is
    `rejected` when nothing else was accepted, and the model is as it was; the error is at
    `lastProposal.failed[0].error`, code `DUPLICATE_ID`, with a message that names the id and not the
    cause; it goes to the journal when there is one, and otherwise to one `console.error`
    (`:1935`). F39 pins exactly that for an off instance ("the call resolves and the record holds the
    failed part"). Two things make it worse than a refusal: a proposal of several mutations that is
    not a group keeps those accepted before the one that fails, so **an action may be applied by
    half**; and it happens at the first later proposal whose number and rank are those of an id still
    in the state, the first action or the fortieth. To the user: a click that does nothing, now and
    then, after a reload.
    **The first remedy of the arbitration was not enough.** It read the count in the `outcome` given to
    `restore`. Three moments stayed open: a state restored with no `outcome` (it fails at the first
    reload from lot 3, where today it fails at the second: the landing of the second life puts its
    default keys in epoch 1); a state saved right after a `restore`, a `reset` or a `fork()`, when
    `lastProposal` is absent (`run-state.ts:93-97`); a state saved after a discarded call, whose record
    carries a step and no proposal number (`queue.ts:111-114`).
    **Closed by TL4, "The count goes on from the ids of a state that is given"** (`[Daniel-7]`; Choice
    64; test S34): the numbers are read where they are, in the ids of the state, so nothing depends on
    what the application saved beside it. The other protections were weighed: a `restore` that refuses
    such a state has to read the same ids and then helps nobody; an error that names the cause leaves
    the session broken. What stays a limit is the ids minted by a landing, which is today's and is an
    error thrown by the `restore` call (TL4).
25. **For lot 4: an accepted proposal that changes nothing leaves nothing on the wire** (TL24). No
    batch leaves, so a proposer that waits for the authority's step to learn that its proposal was
    examined waits for nothing. Lot 4 says how it is told (an answer to the proposal, not a step);
    lot 3 does not make a step for it, because that would change what an application does with no
    follower at all (Finding 22).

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

Added with lot 3 (2026-12-28). Those that stand on a recommended answer are tagged; the others are
internal, and the writer's:

48. (Rewritten by the arbitration.) The stamp is written by the class of an instance whose history is
    on, after each mutation that is accepted, and only when the model has a net change: Crafter's
    `hasNetChange()` is read with the stamp of before in place, and the stamp of the proposal is written
    when it answers true. *The status of the outcome is read from the same answer at the end of the
    items (`factory.ts:1816`): the stamp is in the state exactly when the model changed, so the status
    is the one of an off instance, with no line in `Engine.step`; a refused group takes the stamp back
    with its savepoint.* **It is exact**: when the stamp of the proposal is already in place and another
    mutation is accepted, the stamp of before is written back (the same reference: no net change of
    that field, NC2), the answer is read, and the stamp of the proposal is written again when it is
    true. So a proposal whose mutations cancel each other is `unchanged`, on as off (S7, e). The
    contradictor's version (write once, never take back) left such a proposal `stepped` on and
    `unchanged` off: refused, the two must not differ. *Declared before any figure:* the smallest step
    pays one read of `hasNetChange()` more; a proposal of several mutations pays, for each accepted
    mutation after the first that changed the model, two writes of a `frozen` field and that read. If
    G3-on-2 sends the lot back on that cost, the fallback the arbiter names is the contradictor's
    version, with its limit written in TL24 and S7 (e) pinned the other way on: it is the arbiter's to
    take, not the coder's.
49. One field of the engine, fixed at `create`, is the node the application is handed: the root of the
    container when the history is off, the node of `model` when it is on. *Ten places hand the root
    today; one rule, checked by a search, and one load where there were two.*
50. The key of a step is `<origin>#<n>` (TL4, rule K). *No origin is refused and no limit is stated; the
    ids are texts that nothing parses.* The other answers were to refuse, at `create`, an origin that is
    the text of a positive integer (an error for whoever numbers his nodes), or to pin the collision.
51. `from` is `'reaction'` for the calls the reactions made while they ran, and `'action'` for
    everything else, an asynchronous action started by a reaction included. *It is what the engine
    knows with no field more on a call: the list those calls are gathered in.*
52. `on`, for a proposal, is the position the instance stands on when the proposal is examined, not
    when its action was called. *A position is read where the state is; the call of an asynchronous
    action names no state that the proposal was judged on.* `[Daniel-2]`
53. `on`, for a landing, is the position the instance stood on. *It is the state the fork batch applies
    on, which TL18 rewinds to.*
54. A landing reconciles the model and writes the stamp in the one fork transaction; Ravioli judges the
    top `$id` of `data` itself. *RC4 protects the root of a container, and the model is no longer the
    root: without the judgment a foreign `$id` would replace the node of the model, against TL10.*
55. The entry of a step forked on keeps the stamp of the fork (TL28). *One pair, one content; one
    reference, on an instance whose history is on only.*
56. The facade shows the model at `root` and by `getSnapshot`. `[Daniel-3]` *Its type and V3, V4 stay
    true, and turning `history` on changes no read of the instance: only the wire.*
57. No read of the stamp on the instance. `[Daniel-4]` *"Lay the minimum now"; a read can be added
    later with no break.*
58. `factory.historySchema` is a read of every factory, built once per user schema and kept by the
    schema, not by the factory. *The option `history` is given at `create`, so a factory does not know
    it; a mirror needs the type before it has an instance; each declaration makes a new factory
    (`factory.ts:263-355`), and two factories of one schema must give one type, or a mirror made from
    one would not be the type of an instance made by the other.*
59. A wire form does not pass between an instance whose history is on and one whose history is off.
    *TL3 already says they do not apply each other's hydration; the ids differ (Finding 17).*
60. The tests of lot 3 pin the wire of the root model, in the two new files and nowhere else; no test
    compares an id with a literal. *The wire of an instance whose history is on is fixed by this lot;
    the older files keep the rule of lots 1 and 2, so that they need no edit.*
61. One threshold is new, the bytes the stamp allocates per step (M-stamp-1), and it is fixed before
    any figure; the others are lot 1's and lot 2's, taken by name. *No written threshold is moved.*
62. (Rewritten by the arbitration.) Three points go to Daniel: what an action that changes nothing
    does when the history is on (1), what `instance.container` shows (3), and a state saved and restored
    in a new life (7). The contract is written on the recommended answer of each, which the relay
    retained on 2026-12-28, changeable by Daniel. The fields of the
    stamp, a read of the stamp on the instance, the public names and the error of a `restore` given the
    whole state are the arbiter's. *The relay's instruction of 2026-12-28: only what a user of Ravioli
    sees and has to choose; the tags tell the tests that an answer would change.*
63. A changed line of `Engine`, on the step path, that only puts the read of one field fixed at `create`
    where the root of the container was read, or passes one such field to a call the parent already
    makes, is no line more (G3-off-1, item 7). The layout is the changed lines, nine of them, not the
    twin. *G-off-1 counts lines more and tests, and none of either is added; G3-off-2 still measures
    the path; the twin writes about 250 lines of the core twice, in the methods that lots 4 and 5 change
    next.* It is a choice of layout, which no user of Ravioli sees: the arbiter's, not a question.
64. On an instance whose history is on, the count of the proposals goes on from the ids of the `data`
    of a `restore` or of a `reset` (TL4). `[Daniel-7]` *The key of a step no longer reads the step;
    the numbers already used are written in the ids of the state itself, so reading them there needs
    nothing of the application and leaves no moment open (Finding 24). Read in the `outcome`, as the
    arbitration first had it, the count missed a state saved with no outcome, after a landing, or
    after a discarded call.* **Ravioli reads the key it wrote, in the form of an id that Crafter's
    `API.md` fixes; it is the one exception to "nothing parses an id", and it is written in TL4.** *The
    price: one walk of `data` per `restore` and per `reset` on an instance whose history is on, beside
    the reconcile that already walks it; and Ravioli's own two-character escape, which S34 pins against
    Crafter's by what it gives.* Not taken: asking Crafter for the read (the lot asks nothing of
    Crafter); a `restore` that refuses; an error code of its own.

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
| **3. The stamp** | The root model `{ model, stamp }`; the key of the step transaction, and the count of the proposals across a `restore`; `factory.historySchema`; `unchanged` stays, the stamp is written for a step only (the first row had "no `unchanged`": withdrawn by the arbitration, `[Daniel-1]`); the stamp of a landing and across a navigation; the guards G3-off and the measures M-stamp ("Lot 3: the stamp") | TL3, TL4, TL24 to TL29, and TL37 to TL39 (the relay's decision of 2026-12-28, night); TL6 (the stamp of a fork on its entry) | nothing (public constructors, `frozen`, the transaction key, `hasNetChange`) | S1 to S36: `test/history-stamp.test.ts`, `test/history-mirror.test.ts`, `test/types/history-stamp.ts`; the rig and the tests of lots 1 and 2 read again (H29, T-c, F17, F37, F38, TV-T6). The views (`TIME-TRAVEL-VIEWS.md`, "Lot 3: the stamp", TV25 to TV29): TV-T59 to TV-T63 in `test/history-view-stamp.test.ts`, and AS1 to AS3 in `packages/projections/test/adapter-stamp.test.ts` |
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

## Lot 3: the stamp

Written on 2026-12-28, on the code of `f357de9` (lot 2's head on this branch). **Read, nothing run.** The
rules are TL3, TL4 and TL24 to TL29, and from the night of 2026-12-28 TL37 to TL39 (the relay's
decision: three clauses that store nothing; one line of `src`, the second form of TL4's count read,
TL38); what the views change is `TIME-TRAVEL-VIEWS.md`,
"Lot 3: the stamp".
The line references are lines of `f357de9`.

**The gate, and the parent.** The parent of lot 3 is the head of lot 2 once green, called **`LOT2`** here
(today lot 2 has its code in and its suites green, and owes its measures). **No code of lot 3 starts and
no test of lot 3 is run before:** (a) lot 2 is green: its report is read and none of its guards or measures
sends it back; (b) (ruled on 2026-12-28, nothing owed: the reading that G3-off-1 needs is its item 7);
(c) (met on 2026-12-28: the relay retained the recommended answers to questions 1, 3 and 7, changeable
by Daniel; a later answer of his changes what each question lists, and nothing waits for it). So one
condition is left, (a). The tests may be written ahead as lot 2's were: committed alone, before any
code, nothing run before the gate; a test that an answer changes goes back to its author.

### What changes in `src`, and what must not

Written on the two classes of `GOFF` 1.4: an instance whose history is off is a plain `Engine`, one whose
history is on is a `TimedEngine` (`factory.ts:358-363`, `:2083`). A step of an instance whose history is
on needs three things that a step of today has not: the key at the open of the root transaction (TL4); the
stamp, in the state exactly when the model has a net change, and settled **before** Crafter's net change
is read for the status (`factory.ts:1816`; TL24); and the node of `model` handed to the application where
the root is handed today (TL25). None may cost an off instance a line or a test.

**In `Engine`, for every instance:**

1. **The constructor** (`factory.ts:581-597`; not a step path, and it already reads the size: `:585-587`,
   `:597`). When the size is above 0, the container is made from the root model of the factory, with the
   input `{ model: input ?? {} }` (Crafter reads an absent input of a root as `{}`,
   `packages/crafter/src/index.ts:158`, and refuses a node field that the input lacks, `build.ts:96`: the
   model must be created from what the root is created from today). Otherwise the call of `:590` is
   today's, to the character. Two fields are fixed there:
   - **the node**: what the application is handed. Off: the root of the container. On: the node of
     `model`;
   - **the options of the open of a step**. Off: `undefined`. On: one object `{ key }` owned by the
     instance, whose `key` the subclass sets before each step.
2. **The reads that hand the root to the application read the node**: `:609`, `:622`, `:628`, `:660`,
   `:1290`, `:1426`, `:1665`, `:1897`, `:1918`, and in `examine` the two calls of `:1700` and `:1703` (the
   parameter of `:1698` is no longer read). **Seven of those lines are on the step path of an off
   instance**: `:660` (`transform`, which the end of a chain runs: `finish`, `present` `:715`, `show`
   `:727`), `:1665`, `:1698`, `:1700`, `:1703`, `:1897` and `:1918`; with the two opens of item 3 they
   are the nine lines of G3-off-1. **Three places
   keep the container and its root**: `:677` and `:736` (`engine.judge` walks the path of a source from
   the root of the container), and `:688` (the views are given the container).
3. **The two opens of a step** (`:1846`, `:1847`) pass the options field as their second argument.
4. `private` becomes `protected` on what the subclass reads or overrides: `examine`, `step` or `stepOnce`,
   `nap`, `proposals`, `origin`, `state`, and nothing that is not read there.
5. **The landing** (`jump`, `:1378-1394`; not a step path): the reconcile of `:1382` is made by one
   protected method, given `data`, whose body in `Engine` is that line. No test of the history field is
   added. `arrive` (`:1414`) is protected already and is given the `outcome`.
6. **The walk** (`navigationStep`, `:1522-1563`; private, behind the test of `moveTo`, `:1457`, and on no
   step path; an off instance never runs it): after the patches of an entry crossed upward (`:1539`), it
   asks the timeline for the stamp of a fork that the entry keeps, and writes it when there is one. It
   stays in `Engine`, where the walk is; no override.
7. **Nothing else.** `step` and its root closure gain no line; `:1816`, `:1834` and `:1843` are
   untouched; the one test of the history field on the step path stays lot 1's push (`GOFF` 1.2, test 3).

**In `TimedEngine`, for an instance whose history is on:**

8. **Before a step**: the key is set to `<origin>#<n>`, n being the number the proposal is about to take
   (`proposals + 1`: what `:1832` will write), the stamp in place is noted as the stamp of before, and
   `from` is noted: `'reaction'` when the batch presented is the list the calls of the reactions were
   gathered in (`:998`, `:1921`, `:1950`), `'action'` otherwise. By an override of `step`, of `stepOnce`
   or of `submit`: the coder's choice among the three.
9. **`examine` is overridden** (TL24, Choice 48): when `super.examine` answers "accepted", the stamp is
   settled. If the stamp of the proposal is in place, the stamp of before is written back. Then
   `hasNetChange()` is read, and when it answers true the stamp of the proposal is written at `stamp`
   of the root. One stamp object per proposal at most, built at its first write. Which stamp is in
   place is read on the state, not kept in a flag: a refused group may have taken it back. Settled
   there, the stamp is inside the savepoint of a group (`:1798`), so a refused group takes it back, and
   it is before `:1816`: at that line the answer is true exactly when the model changed. A mutation that
   is refused or fails wrote nothing that stays (its own nested transaction, `:1698`), and settles
   nothing.
10. **The landing**: the override of item 5 judges `data` (plain data; its top `$id`: TL27), then
    reconciles `{ model: data, stamp }`. **The count** (TL4): once the reconcile has returned (so on a
    `data` that Crafter took: no cycle, no foreign instance), the override walks the plain objects and
    the arrays of `data`, reads each `$id` that is a string, and keeps the highest number named for the
    instance's origin; an instance met in `data` is skipped (it is a node of the container, already
    counted). The count itself is raised in an override of `arrive`, before the arrival is replayed:
    it runs only when the landing has committed, so a refused landing has nothing to give back, and
    the reactions of the arrival propose under the raised count. The escape of the origin is written
    once, where the key is built, by the two rules of `API.md` (`\` and `:`, by a backslash).
    `forkHere` (`:2116-2124`) writes the stamp of the fork and gives it to the entry of the step forked
    on (TL28); refused, it gives the entry back what it held (beside the `undrop` of `:2132`).

**Elsewhere:** `history.ts`: an entry may keep the stamp of a fork (`:25-29`), and gives it to the walk.
`read-container.ts`: the facade of an instance whose history is on shows the node at `root` and by `getSnapshot` (`:51`, `:57`;
`[Daniel-3]`), by a facade built so at `create`, not by a test at each read; the facade of an off instance
is today's, to the character. `Factory`: the read `historySchema`. `index.ts`: the type `Stamp`. A new
file may hold the root model and the stamp.

**What must not change.** No line of `packages/crafter/src`. No line of `packages/projections/src`, of
`view-engine.ts`, of `view-slot.ts`, of `views.ts` (G3-view-1). No line of `run-state.ts`. In `Engine`,
but for a `private` that becomes `protected`: `call`, `callAsync`, `enqueue`, `submit`, `drain`, the two
chains, `stepOnce`, `runPass`, `complete`, the release of a held step. No test of the history field, nor
of either new field, anywhere in `Engine` but in its constructor. Nothing computes a fingerprint or a
"provisional" mark (points 2 and 3 of "Provisional choices", held until lot 4). **No line of the lot
reads a field of a stamp other than the five it writes and the two of `on`; none lists the keys of a
stamp, checks its shape or copies one into another** (TL37, added on the relay's decision of
2026-12-28, night): the stamp of a proposal and the stamp of a landing are built from their own
values, and a stamp that is put back (the stamp of before in item 9, the stamp of a fork in item 6)
is put back by reference, as the value it is. The count of item 10 is read by the two forms of TL4,
and by no other (TL38): one alternative more in its pattern, the only line of `src` the three clauses
ask.

**The other layout, named with its price: the twin.** `TimedEngine` overrides `step`, `examine`,
`evaluate`, `plainPass` and `transform` whole, with their own copies. Then `Engine` has no changed line
on a step path, and lot 1's push can leave it too (no test at all for an off instance). The price: about
230 to 260 lines of the core written twice, in the methods that lots 4 and 5 change next; an equivalence
test off against on that must then be kept for good (S26, widened); 10 to 14 hours more. **Ruled by the
arbiter on 2026-12-28: the layout is the one above, the changed lines** (G3-off-1, item 7; Choice 63).
The twin is where the lot goes if G3-off-2 reads a `LOSS` on arm L or on arm M that the reruns leave.

### The tests to write

**The list is final since 2026-12-28, evening** (after the arbitration and the relay's decisions): S1 to
S34 here, TV-T59 to TV-T63 and AS1 to AS3 in `TIME-TRAVEL-VIEWS.md`, and the tests of lots 1 and 2 read
again. A later answer of Daniel to question 1, 3 or 7 changes the tests that the question lists, and no
other. **Two tests are added by the relay's decision of 2026-12-28, night: S35 and S36** (TL37 to TL39),
and one case in AS1; they are one more commit of tests, by the test author, alone, before any code.

A test author who is not the coder. One commit of tests alone, before any code; none is run before the
gate opens. Each title starts with its number and the clauses it pins; a test that stands on an answer
retained for Daniel carries its tag.

**What is red and what is green before the code** (corrected after the tests were written, on the tests of `d11ccc7`
and their review: the first list named three pins and called every case of S34 but (k) red; the test
author doubted it and was right on each point).
- **Red by construction**: every test that reads a stamp, `historySchema`, a path `/stamp` or a path
  under `/model`, and the cases (a), (b), (d), (e), (f), (g), (h) and (j) of S34 (with the rig of this
  lot, `wireOf` of an instance whose history is on reads `state.model`, which is absent before the
  code; and the proposals of a new life are then numbered from 1 whatever it restores).
- **Pins, green before any code and after**: the tests of what lot 3 must not change. With the answers
  retained for questions 1 and 3, turning the history on changes no read of the instance and no status,
  so a good part of the lot is proved by tests that pass today. They are, and no other: **S5** (on and
  off), **S19** (before the code a step takes Crafter's default key, which the landing does not meet;
  the test is there for a form the code must not take: it fails with the key `<origin>.<n>` of the
  first text), **S20** (two instances alike hold equal states: it holds with no stamp, and from the
  code on it holds of the stamp, which is in the state compared), **S21** (its four tests: the facade,
  what the functions are given, no read of the stamp), **S25**, **S26**, and of S34 the cases **(c)**
  (a snapshot names no id and is not read through `wireOf`), **(i)** (before the code the `data` the
  test gives is the one key `$id: 'nobody'`, which Crafter refuses as it refuses any top `$id` that is
  not the root's, `packages/crafter/src/index.ts:263-265`; after the code Ravioli refuses the same
  entry, TL27) and **(k)** (off). **S33** is a pin by its content, in a file that does not compile
  before the code (S32 reads `historySchema`). With the views: `TIME-TRAVEL-VIEWS.md` (TV-T60, the
  first test of TV-T62, TV-T63, AS1 to AS3).
- **S35 and S36** (added on 2026-12-28, night). **Both are red by construction**: S35 makes its
  containers with `TimedBoard`, which is absent before the code; S36 reads `state.stamp` and the `#` of
  an id, absent before the code (its case (a) is then not refused with the message that names
  `state.model`).
  **S35 is a pin by its content**: what it asserts is what Crafter does today with a `frozen` value of
  any shape, and no line of lot 3 is written for it; red after the code, it is a finding about Crafter
  and comes back to the arbiter. **S36 pins what lot 3's own code must not do** (take a stamp from a
  `data`; read anything of a reserved key but its number): red after the code, it is a miss of the
  lot. **The case
  added to AS1 is a pin, green before the code and after**, as AS1 is.
- **A pin that is red before the code is a finding** of the parent, and comes back to the arbiter. **A
  pin that is red after the code is a miss of the lot**, as any red test is.
- **Tests of lots 1 and 2 that are red between the commit of the tests and the code**, by the rig and
  by the edits of "Tests of lots 1 and 2 read again", and by nothing else. Named so that a red there
  is not read as a regression, and a red elsewhere is a finding. (1) Through `mirrorOf` with its
  default, which is now the root model, absent before the code: the helper `mirrored()` of
  `test/history-fork-wire.test.ts` and the tests that go through it or make such a mirror: F15, F17,
  F18, F22, F37, F38. (2) Through `wireOf` on an instance whose history is on, whose `data` is absent
  before the code: F19 on such an instance, and with the views TV-T55, TV-T56 and the tests of
  `history-view-landing`, `history-view-fork`, `history-view-fork-date`, `history-view-fork-entry`,
  `history-view-fork-equivalence`, `history-view-date`, `history-view-reader-call` and
  `history-views-entry` that restore. (3) By their own edit: H29, T-c, TV-T6. The list is the review's
  of `d11ccc7` and a search of `wireOf(` in the suites; the arbiter did not run it. After the code,
  G3-off-3 judges: all of them green.

**The rig.** In `test/history-rig.ts`, those of lots 1 and 2 are unchanged but the three said:
- `TimedBoard`: `boardBase().historySchema`, read once.
- `mirrorOf(f, schema)`: its default becomes `TimedBoard` when `f.history` is defined, and stays `Board`
  when it is not. (It is "the one place that lot 3 changes", as lot 2 announced; two more follow.)
- `same(f, m)`: expects `m.errors` empty, **`m.mirror.getHydration().state` equal to
  `f.container.getHydration().state`** (a hydration with a hydration: it replaces the comparison of the
  two `getSnapshot()`, which no longer read the same tree: TL25), and the pair and `forkFrom` equal.
- `modelOf(m)`: the snapshot of the model a mirror holds: `m.mirror.getSnapshot().model` for a mirror made
  with `TimedBoard`, `m.mirror.getSnapshot()` otherwise.
- `stampOf(f)`: a JSON copy of `f.container.getHydration().state.stamp`.
- `stampIn(batch)`: expects exactly one patch of `batch.patches` whose path is `/stamp`, a `replace`, and
  returns its value; `stampBefore(batch)`: the same on `batch.inverse`.
- `onlyStamp(batch)`: expects that `batch.patches` holds that one patch and no other.

In `test/r5-rig.ts` **and in `test/view-rig.ts`, which has a `wireOf` of its own** (added after the tests of `d11ccc7`:
the first text named `r5-rig.ts` alone; the tests with views that restore an instance whose history is
on read the second one): `wireOf` gives the wire form **of the model**: `getHydration().state.model`
when `f.history` is defined, `getHydration().state` otherwise (TL27). Every test that gives `wireOf(f)`
to `restore` stays as it is.

**What a test may pin.** In the two new files and in `test/history-view-stamp.test.ts`: the keys of the
state of a hydration; a stamp, by value; the path `/stamp`; that every other path of a patch starts with
`/model/` or with `/$limbo/` (TL25; "a path of the model" below). Nowhere: an id compared with a literal
or parsed (TL20; S34 (j) builds one id from another, and is the one exception); a whole batch or a whole
state compared with a literal. The older files keep the rule of lots 1 and 2 (no `patches`, no `state`).
`st[k]` is `stampOf(f)` taken after step k (`st[0]` at creation). The origin of the board is the default,
`'o'`.

**`test/history-stamp.test.ts`** (unless said: `hist(true)`)
- S1 [TL3, TL25] at creation. `stampOf(f)` equals `{ step: 0, origin: null, n: null, from: null,
  on: null }`. The sorted keys of `f.container.getHydration().state` are `['$id', 'model', 'stamp']`; the
  keys of `getHydration()` are `['batch', 'state']`. `getSnapshot(f.model)` has no key `stamp` and equals
  the snapshot of a twin whose history is off.
- S2 [TL3, TL4] a step. `await setCount(1)`: `stampOf(f)` equals `{ step: 1, origin: 'o', n: 1,
  from: 'action', on: { epoch: 0, step: 0 } }`; `n` is `f.lastProposal.proposalId.n` and `step` is
  `f.stepId`. On an instance created with `origin: 'x'`: `origin` is `'x'`.
- S3 [TL3, TL25] one `replace` per step. `kept = batchesOf(f.container)`; `setCount(1)`, `addTodo('d')`,
  `toggle(0)`. For each batch: `stampIn(batch)` equals the stamp read after its step;
  `stampBefore(batch)` equals the stamp read before it; every other patch of `patches` and of `inverse`
  has a path of the model.
- S4 [TL3, TL4] a rejected proposal. `await f.actions.never()`: no batch; `stampOf(f)` equals `st[0]`.
  Then `setCount(1)`: the stamp has `n` 2 and `step` 1.
- S5 [TL24] `[Daniel-1]` an accepted proposal that changes nothing: on as off (a pin; it reads no stamp).
  The same test run on `hist(true)` and on a board whose history is off. A reader `onModel` of `count`,
  one of `stepId`, a reaction counted, a control-state predicate that counts its runs,
  `kept = batchesOf(f.container)`. `await setCount(0)` on a count of 0: the last line of the journal is
  `unchanged` with `step` 0; `stepId` 0; no batch; neither reader ran; the reaction did not run; the
  predicate did not run. On: `history.length` 0 and `tip` 0. Then a reaction that calls
  `actions.setCount(1)` after every step (the case of the contradictor's M1): `await setCount(1)`,
  `settle()`: the journal holds one `stepped` line and one `unchanged` line, `errors` is empty (no
  `REACTIONS_DID_NOT_SETTLE`), on as off.
- S6 [TL24, TL3, TL4] the stamp across such a proposal. `await setCount(1)`; `await setCount(1)` again
  (`unchanged`): `stampOf(f)` equals `st[1]`, and the state of the hydration is what it was. `await
  setCount(2)`: the stamp is `{ step: 2, origin: 'o', n: 3, from: 'action', on: { epoch: 0, step: 1 } }`
  (the number 2 was taken by the proposal that changed nothing).
- S7 [TL24, TL3] lists and groups, with `f.compose` and `all`. (a) `compose(a => [a.never(),
  a.setCount(0)])` on a count of 0: `unchanged`; no batch; the stamp is what it was. (b)
  `compose(a => all(a.setCount(5), a.never()))`: `rejected`; no batch; the stamp is what it was; the
  count is what it was. (c) `compose(a => [all(a.setCount(5), a.never()), a.setTitle('t')])`: `stepped`;
  the count is what it was, the title is `t`; the batch has exactly one `/stamp` patch. (d)
  `compose(a => [a.setCount(1), a.setTitle('u')])`: exactly one `/stamp` patch. (e) mutations that
  cancel: on a count of c, `compose(a => [a.setCount(c + 4), a.setCount(c)])`: `unchanged`; no batch;
  the stamp is what it was; `stepId` is what it was. (f) the same inside a group, then a change:
  `compose(a => [all(a.setCount(c + 4), a.setCount(c)), a.setTitle('v')])`: `stepped`; exactly one
  `/stamp` patch, whose value is the stamp of that proposal. (g) a change, then a group that is refused:
  `compose(a => [a.setTitle('w'), all(a.setCount(c + 4), a.never())])`: `stepped`; exactly one `/stamp`
  patch; the count is c. Each of (a), (b) and (e) has the status of the same call on a board whose
  history is off.
- S8 [TL3] `from`. (a) A base with a reaction that calls `actions.setTitle('r')` once, after the first
  step that accepted a `setCount`. `kept = batchesOf(f.container)`; `await setCount(1)`, `settle()`: two
  batches; the stamps are `{ step: 1, origin: 'o', n: 1, from: 'action', on: { epoch: 0, step: 0 } }` and
  `{ step: 2, origin: 'o', n: 2, from: 'reaction', on: { epoch: 0, step: 1 } }`. (b) The same reaction
  calling through `compose`: `'reaction'`. (c) A reaction declared `runOnInit` that proposes at creation:
  the stamp of step 1 has `from: 'reaction'` and `on: { epoch: 0, step: 0 }`. (d) An `onModel` reader of
  `count` that calls `setTitle('o')` when the count is 1: the step it makes has `from: 'action'`. (e)
  `await f.compose(a => [a.setCount(2)])`: `'action'`.
- S9 [TL3] `[Daniel-2]` `on` is the position examined on. An asynchronous action whose function waits on
  a promise the test holds; called at step 0; `await setCount(1)`; the promise resolved, `settle()`: the
  stamp of the step it makes is `{ step: 2, …, from: 'action', on: { epoch: 0, step: 1 } }`.
- S10 [TL28] a visit puts the stamp back. `await counts(f, 5)`, `st[0]` to `st[5]`;
  `kept = batchesOf(f.container)`. `rewindTo(2)`: `stampOf(f)` equals `st[2]`, and `stampIn` of the batch
  of the visit equals it. `fastForward(4)`: `st[4]`. `rewindTo(0)`: `st[0]`. `fastForward()`: `st[5]`.
  After each, `stampOf(f).step` is `f.stepId`.
- S11 [TL28; H29 read again] steps that cancel. A reader of `count`. `setCount(1)`, `setCount(0)`;
  `rewindTo(0)`: one batch, and `onlyStamp` of it; `f.container.batchId` is one more; the reader did not
  run; `stepId` 0.
- S12 [TL27, TL17] a `fork()`. `s = await counts(f, 5)`; `rewindTo(2)`; a reader of `count`;
  `kept = batchesOf(f.container)`; `f.fork()`: `stampOf(f)` equals `{ step: 2, origin: null, n: null,
  from: 'fork', on: { epoch: 0, step: 2 } }`; the batch carries `forkFrom` 2, and `onlyStamp` of it;
  `getSnapshot(f.model)` equals `s[2]`; the reader did not run. A second `f.fork()`: `on` is
  `{ epoch: 1, step: 2 }`, `onlyStamp`. `await setCount(9)`: the stamp is `{ step: 3, origin: 'o', n: 6,
  from: 'action', on: { epoch: 2, step: 2 } }`.
- S13 [TL27] a `restore` and a `reset`. Three steps; `given = nowOf(f, { outcome: … })` taken after step
  1 (as H11). `f.restore(given)`: the stamp is `{ step: 1, origin: null, n: null, from: 'fork',
  on: { epoch: 0, step: 3 } }`, and `stampIn` of the fork batch equals it. `f.restore(wireOf(f))` (no
  outcome): `{ step: 0, …, on: { epoch: 1, step: 1 } }`, and `onlyStamp` of its batch (nothing of the
  model differs). `await setCount(4)`, `f.reset(boardInput())`: `{ step: 0, …, from: 'fork',
  on: { epoch: 2, step: 1 } }`.
- S14 [TL28, TL16; Finding 18] one pair, one content, at a fork step. `await counts(f, 5)`;
  `m = mirrorOf(f)`; `rewindTo(2)`; `f.fork()`; `h` is a JSON copy of the state of the hydration.
  `await setCount(9)`; `rewindTo(2)`: the state of the hydration equals `h`. `rewindTo(1)`: the stamp
  equals `st[1]`. `fastForward(2)`: the state equals `h` (its stamp says `from: 'fork'`, not the stamp of
  step 2 of epoch 0). `rewindTo(0)`, `fastForward()`: the stamp is the one read after `setCount(9)`.
  `same(f, m)` after each call. A second case, the fork at the tip then a walk: five steps, `f.fork()`,
  `rewindTo(3)`, `fastForward()`: the state equals the one read after the fork.
- S15 [TL27] `[Daniel-6]` what `restore` takes. `addTodo('d')`; `d = f.model.todos.at(3)`;
  `model = f.model`. (a) `f.restore(nowOf(f))`: lands. (b) `f.restore(wireOf(f))`: lands, and
  `f.model.todos.at(3)` is `d`. (c) `data` is the whole `f.container.getHydration().state`:
  `INVALID_VALUE`, the message contains `state.model`, checked with `still`. (d) `data` is the wire form of the model with its top `$id`
  replaced by `'nobody'`: `INVALID_VALUE`, `still`. (e) the wire form of the model less its top `$id`:
  lands. After every landing `f.model` is `model` (identity, by `is`), and the stamp is the stamp of a
  landing (TL27).
- S16 [TL27; Finding 17] on and off. `g` is a board whose history is off, with the same input.
  `f.restore(wireOf(g))`: `INVALID_VALUE`, `still`. `g.restore(wireOf(f))`: `INVALID_VALUE`, and `g` is
  unmoved. `f.restore(nowOf(g))` and `g.restore(nowOf(f))` land. (Why the two refusals hold, with the
  same input and origin: a node takes its id before its children are built,
  `packages/crafter/src/build.ts:63-66`, so on, the root model has the id the model has off, and the
  model has a later one: each top `$id` is not the id of the node it is given to. Finding 17.)
- S17 [TL3] a step that does not stand leaves the stamp. (a) A held step that is undone (the idiom of
  `test/undo-step.test.ts`): after the undo `stampOf(f)` equals the stamp of before; the next step that
  stands has the `step` that was given back and an `n` one above the `n` of the undone proposal. (b) A
  step refused at its commit (an exclusion broken, as the suite does it): the stamp is the one of before,
  and the next step that stands takes the same `n` the refused one had.
- S18 [TL4, rule K] the ids follow the proposal, not the step. Four instances, the same input and origin;
  `id(x)` is `x.idOf(x.model.todos.at(3))` after its `addTodo('d')`. A: `addTodo('d')`. B: `never()`,
  `addTodo('d')`. C: `setCount(1)`, `addTodo('d')`. D: `setCount(1)`, `rewindTo(0)`, `fastForward()`,
  `addTodo('d')`. `id(B)` is not `id(A)`; `id(C)` and `id(D)` are `id(B)` (the second proposal, made at
  step 1, at step 2, and when the batch number ran ahead). Then on B: `rewindTo(0)`, `f.fork()`,
  `addTodo('e')`: its id is none of the others. No id is compared with a literal.
- S19 [TL4, rule K; Finding 14] an origin that looks like an epoch. Created with `origin: '1'`.
  `setCount(1)`; `addTodo('d')` (the second proposal, at step 2); `d = f.model.todos.at(3)`.
  `given = nowOf(f, { outcome: f.lastProposal })`: a snapshot, which names no id anywhere; one todo more
  is appended to `given.data.todos`, a plain object of the shape of the others. `f.restore(given)`: it
  lands on (1, 2) and returns (the todo that is new is minted by the landing, under Crafter's default
  key for that pair); the todos are five, `f.model.todos.at(3)` is `d` (identity), and the ids of the
  five are five different texts. `await addTodo('f')`: `stepped`. (With the key `<origin>.<n>` the
  landing meets the id of `d` and is refused `DUPLICATE_ID`.)
- S20 [TL3] no clock, no chance. Two instances, the same input, the same origin, the same six actions of
  H16; around the second one, `Date.now` is stubbed to return another fixed time and `Math.random`
  another fixed value (restored after): after each action the two states of hydration are equal.
- S21 [TL25] `[Daniel-3]` what the instance shows. `is(f.container.root, f.model)`;
  `f.container.getSnapshot()` equals `getSnapshot(f.model)`; with no transformation
  `is(f.representation, f.model)` and `is(f.representationContainer.root, f.model)`. On bases that record
  what they are given: the `data` of a reaction, of a transformation, of a static transformation, of a
  control-state predicate, and the first argument of an acceptor's `condition` and of its `mutator`, are
  each `f.model`. `[Daniel-4]` `'stamp' in f` is `false`, and `f.history` has no key `stamp`.
- S22 [TL25] the paths. `addTodo('d')`, `toggle(0)`, `removeFirst()`, `reverse()`: every path of every
  patch, `from` of a `move` included, is `/stamp`, or starts with `/model/`, or starts with `/$limbo/`;
  none is a path of the user's model as an off instance writes it (`/count`, `/todos/…`).
- S34 [TL4, TL27; Finding 24; F39 read for an instance whose history is on] `[Daniel-7]` a state saved
  and restored in a new life. Its own `describe`, one `it` per case, in `test/history-stamp.test.ts`.
  The idiom is F39's (`test/history-fork-wire.test.ts:429-470`): `wireOf(f)` is the argument of a
  `restore` (its `data` is the wire form of the model), `copy` a JSON copy. Unless said, every life is
  `hist(true)` on `boardInput()`, with the default origin. **Life 1, for every case**: `await
  setCount(1)` (proposal 1, it mints nothing), `await addTodo('d')` (proposal 2), `await addTodo('e')`
  (proposal 3); `saved = wireOf(f)`; `outcome = f.lastProposal`. "It goes on" below means: `given` being
  the ids of the todos read right after the landing, `await addTodo('x')` is `stepped`, the last line
  of the journal has no failed part, the todos are one more, the id of the new todo is none of `given`,
  and `lastProposal.proposalId.n` is the number said.
  - (a) with no outcome. Life 2: `g.restore(copy(saved))`: it lands on (1, 0); the ids of its todos
    are those of the todos of life 1. It goes on, with `n` 4. `stampOf(g).n` is 4.
  - (b) with the outcome. `g.restore({ ...copy(saved), outcome })`: `[g.epoch, g.stepId]` is `[1, 3]`.
    It goes on, with `n` 4 (the outcome adds nothing to the count and takes nothing from it).
  - (c) no further than needed, and a state that names no number. A life that restores
    `nowOf(f)` of life 1 (a snapshot: no id): it goes on, with `n` 1.
  - (d) saved right after a landing. Life 1 goes on: `rewindTo(2)`, `f.fork()`;
    `f.lastProposal` is `undefined`; `saved2 = wireOf(f)`. A new life restores `copy(saved2)`: it goes
    on, with `n` 3 (the state of step 2 holds the todo of proposal 2 and not that of proposal 3).
  - (e) the count never goes down. A life makes five steps (`counts(g, 5)`), then restores
    `copy(saved)`: it goes on, with `n` 6.
  - (f) by `reset`. A new life: `g.reset(copy(saved).data)`: it lands; it goes on, with `n` 4.
  - (g) an origin that Crafter escapes. Both lives are created with `origin: 'a:b\\c'` (a colon and a
    backslash). The flow of (a): it goes on, with `n` 4. (It pins that Ravioli's escape of the origin
    is Crafter's, by what it gives.)
  - (h) another origin. Life 2 is created with `origin: 'other'`; `copy(saved)` less the top `$id` of
    its `data`: it lands; it goes on, with `lastProposal.proposalId` equal to `{ origin: 'other',
    n: 1 }` (the ids of another origin move nothing).
  - (i) a refused landing leaves the count. A new life: a `restore` of `copy(saved)` with the top
    `$id` of its `data` replaced by `'nobody'`: `INVALID_VALUE`; then `await setCount(1)`: its
    `proposalId.n` is 1.
  - (j) the highest number, also from an id the application made. A new life restores `copy(saved)`
    in whose `data` one cell more is appended to the list of todos: a JSON copy of its last cell, in
    which every `$id` equal to the id of that todo is replaced by the same text with the run of digits
    that follows its `#` replaced by `40`. (The one place where a test builds an id from another; it
    compares none with a literal.) It lands, and the todos are one more than in life 1; then it goes
    on, with `n` 41.
  - (k) off, a pin (green before the code and after): two boards whose history is off; the flow of
    (b): the step of the second life is `stepped` and its `proposalId.n` is 1. The flow of (a) off is
    what F39 pins, and is not written twice.
- S36 [TL37, TL38; TL27, TL4] (added on the relay's decision of 2026-12-28, night; red by
  construction) **on an instance: a field that is not known cannot enter by a landing, and an id of
  the reserved form is counted by its number only.** Its own `describe`, one `it` per case, in
  `test/history-stamp.test.ts`; life 1, `saved`, `copy` and "it goes on" are those of S34.
  `h = copy(f.container.getHydration())`, taken at the end of life 1.
  - (a) the whole state, with a stamp that holds a field more, is refused as the whole state is. On
    `f` itself, at the end of life 1. `whole = { ...h.state, stamp: { ...h.state.stamp, extra: 'x' } }`;
    `kept = batchesOf(f.container)`. `f.restore({ ...copy(saved), data: whole })` throws
    `INVALID_VALUE` and its message contains `state.model`; `f.restore({ ...copy(saved), data:
    h.state })` throws the same code with the same message (the test compares the two messages). After
    both: checked with `still`, as S15 (c); the hydration of `f` equals `h`; `kept` is empty; and
    `await setCount(6)` has `proposalId.n` 4 (the refusals moved no count), with a stamp whose keys are
    the five of (b).
  - (b) a landing writes its own stamp, and a step after it too. A new life: `g.restore(copy(saved))`
    lands. The keys of `stampOf(g)` are exactly `from`, `n`, `on`, `origin`, `step`, and those of its
    `on` exactly `epoch` and `step`; `await addTodo('x')`: the same keys. (No stamp is built from
    another, and none is taken from a `data`.)
  - (c) an id whose key has the reserved form is counted by its number. A new life restores
    `copy(saved)` in whose `data` one cell more is appended to the list of todos, built as in S34 (j)
    but with the digits replaced by `40.1` (the key then reads `<origin>#40.1`): it lands, the todos
    are one more, and it goes on with `n` 41, as S34 (j). The same with `40.zz`: 41 (the end is not
    read), and with `40.` (an empty end): 41. (With S34 (j), the second place where a test builds an id from another; it compares none
    with a literal.)
  - (d) keys that name no number: `x40` (reserved, not of the derived shape), and in another life
    `40.1#9` (by TL38 a plain key of another origin, `<origin>#40.1`; 9 is above the count, so a read
    that takes the digits after the last `#` without the origin gives 10): it goes on with `n` 4. With
    a second cell whose digits are `7` beside the `x40` one: `n` 8.
  - (e) an origin that holds digits and a `#`: the flow of S34 (a) with origin `'o7#9'`: it goes on
    with `n` 4 (a read of the first run of digits gives 8, a read after the first `#` gives 10; TL4:
    never a digit of the origin).

**`test/history-mirror.test.ts`**
- S23 [TL26] `[Daniel-5]` the read. `base.historySchema` is the same object at two reads, on a factory
  that created nothing; reading it throws nothing and changes nothing of an instance created before or
  after. A Crafter container made from it with the input `{ model: boardInput() }` reads at
  `root.stamp` the stamp of a creation, and at `root.model` a board equal to the input.
- S24 [TL26; A2-F7] a mirror follows the steps. `hist(true)`, `m = mirrorOf(f)`; the six actions of H16:
  `same(f, m)` after each; `m.mirror.root.stamp` equals `stampOf(f)`; `modelOf(m)` equals
  `getSnapshot(f.model)`.
- S25 [TL29] off: a pin. `build(boardBase(), boardInput())`, `m = mirrorOf(f)` (the schema `Board`),
  `kept = batchesOf(f.container)`; the same six actions: `same(f, m)` after each; the state of the
  hydration has no key `stamp`; the batch of `setCount(1)` has one patch, whose path is `/count`; no path
  of any batch starts with `/model` or is `/stamp`.
- S26 [TL24, TL29; H16 read again] `[Daniel-1]` off against on. The six actions of H16, then
  `setCount(1)` a second time, then `never()`. After each action the two `getSnapshot(f.model)` are
  equal. The two journals have the same `status`, the same `step` and the same `proposalId.n`, line by
  line, **every line**: the seventh is `unchanged` on both, the eighth `rejected` on both.
- S27 [TL26, TL27, TL28] a mirror follows the visits and the landings. Five steps; then, in order,
  `rewindTo(2)`, `fastForward(4)`, `rewindTo(1)`, `f.fork()`, `setCount(9)`, a `restore` of the state
  taken after step 1, `setCount(3)`, `f.reset(boardInput())`. After each: `same(f, m)`;
  `[m.mirror.epoch, m.mirror.root.stamp.step]` is `[f.epoch, f.stepId]`; `m.errors` is empty.
- S28 [TL28; ENTORSE 1] a hydration carries its position. Five steps, `rewindTo(2)`:
  `h = f.container.getHydration()`: `h.batch` is 6 and `h.state.stamp.step` is 2. `fastForward()`:
  `batch` 7, `stamp.step` 5. `c`, a Crafter container made from a JSON copy of that hydration with
  `TimedBoard`: `c.root.stamp.step` is 5; `await setCount(6)`: `c` applies its batch, and
  `c.root.stamp.step` is 6.
- S29 [TL26; TL3] on and off do not read each other. (a) Crafter's `createContainer(Board, { hydration })`
  with the hydration of an instance whose history is on: it throws. (b) `createContainer(TimedBoard,
  { hydration })` with the hydration of an instance whose history is off: it throws. (c) A mirror of an
  off instance, made with `Board`, given a JSON copy of the batch of the same step made by an instance
  whose history is on: `applyBatch` throws, and the snapshot of the mirror is what it was. The codes are
  Crafter's: the author reads them at the first run after the code and pins them as they are, with a
  note; before the code, (a) and (c) do not throw. (Confirmed on the tests: `d11ccc7` asserts the
  throw and no code, which is what this says. The pin is one later commit of the test file, by its
  author, alone.)
- S30 [TL26] a mirror made late. Five steps, `rewindTo(3)`; `m = mirrorOf(f)` made now, detached:
  `m.mirror.root.stamp.step` is 3; `fastForward()`, `setCount(6)`: `same(f, m)`.
- S31 [TL26, TL20] a mirror across an in-place fork and a walk back (S14 seen from the mirror):
  `m = mirrorOf(f)`; five steps, `rewindTo(2)`, `f.fork()`, `setCount(9)`, `rewindTo(1)`,
  `fastForward(2)`: `m.mirror.root.stamp.from` is `'fork'`; `same(f, m)`.
- S35 [TL37, TL39; TL26] (added on the relay's decision of 2026-12-28, night; red by construction, a
  pin by its content) **at a mirror: a field of a stamp that is not known is carried, and changes
  neither the state, nor the order of the steps, nor any answer.** `f = hist(true)`;
  `h0 = copy(f.container.getHydration())` at creation (`copy` is a JSON copy);
  `kept = batchesOf(f.container)`; three steps, `await setCount(1)`, `await addTodo('d')`,
  `await setTitle('t')`: `b1`, `b2`, `b3` are their batches, as the subscriber was given them. No
  mirror here follows `f` by itself: each container is Crafter's `createContainer(TimedBoard,
  { hydration: copy(h0) })`, fed by hand. `plain` is the control, fed the batches as they are; `open`
  is fed the edited ones. `e1` is `copy(b1)` in which the value of the `/stamp` patch of `patches`
  gains two fields the lot does not know: `extra: { deep: [1] }` at its top, and `more: 'x'` inside
  its `on`. "The known fields" of a stamp are `step`, `origin`, `n`, `from`, `on.epoch` and `on.step`.
  - (a) `applyBatch`. `sent = batchesOf(open)`; `plain.applyBatch(copy(b1))` and
    `open.applyBatch(e1)`: neither throws. *Carried*: `open.root.stamp.extra` equals `{ deep: [1] }`
    and `open.root.stamp.on.more` is `'x'`; `sent` holds one batch, with one `/stamp` patch whose
    value has both.
    *Nothing else moved*: the known fields of `open.root.stamp` equal those of `plain.root.stamp`;
    `open.getSnapshot().model` equals `plain.getSnapshot().model`; `[open.epoch, open.batchId]` equals
    `[plain.epoch, plain.batchId]`.
  - (b) a hydration. `h1 = copy(open.getHydration())`: `h1.state.stamp.extra` equals `{ deep: [1] }`;
    `h1.state.model` equals `plain.getHydration().state.model`. `late`, a container made from `h1`
    with `TimedBoard`: `late.root.stamp.extra` equals `{ deep: [1] }`.
  - (c) the order of the steps, and the next stamp. `plain`, `open` and `late` each apply `copy(b2)`,
    as `f` gave it: none throws (no `BATCH_GAP`). After it the three `root.stamp` are equal by value,
    whole, and none has a key `extra` nor an `on.more`: a stamp is replaced whole. The three
    `getSnapshot().model` are equal.
  - (d) `applyPatches`. `byPatches`, a fourth container made from `copy(h0)`:
    in a transaction of `byPatches`, `byPatches.applyPatches(copy(e1.patches))` does not throw (the
    copy: `e1` was given to `open.applyBatch` before, and its stamp value is frozen in place); `byPatches.root.stamp.extra` equals
    `{ deep: [1] }`; its known fields and its `getSnapshot().model` are those `plain` had after `b1`
    (kept by the test at (a)).
  - (e) [TL39] two steps that carry one pair are two steps. `e3` is `copy(b3)` in which the `origin`
    and the `n` of the stamp of `patches` are replaced by those of the stamp of `b2`.
    `plain.applyBatch(copy(b3))` and `open.applyBatch(e3)`: neither throws; `open.root.stamp.step` is
    3, as `plain`'s; `open.root.stamp.n` is the `n` of `b2`'s stamp; the two `getSnapshot().model` are
    equal.

**`test/types/history-stamp.ts`** (the idiom of `test/types/history.ts`)
- S32 [TL26] `factory.historySchema` is accepted as the first argument of Crafter's `createContainer`; on
  the container made, `root.model` is `Instance<M>`, and `root.stamp` **is assignable to** the exported
  type `Stamp` (Crafter types a `frozen` field as its own deep read-only form: the test is of
  assignability, in that direction, not of identity). `Stamp` is a type alias, and a value of the shape
  `{ step: number; origin: string | null; n: number | null; from: 'action' | 'reaction' | 'fork' | null;
  on: { epoch: number; step: number } | null }` is assignable to it; an assignment to `root.stamp.step`
  is an error, and so is one to the `step` of a value typed `Stamp`.
- S33 [TL25, TL24] `[Daniel-3]` `instance.container.root` is `Instance<M>` and `instance.container
  .getSnapshot()` is `SnapshotOf<M>`, as today; `[Daniel-4]` `instance.history` has no member `stamp`;
  the type of `status` of an outcome still holds `'unchanged'`.

**Tests of lots 1 and 2 read again** (edited by the test author in the same commit; each is a change of
the contract, not a regression):
- H8 **stays as it is, whole** (arbitration: an accepted proposal that changes nothing adds no entry,
  on as off; the first writing moved its second half to S5).
- H29: "no batch, `batchId` unmoved" becomes "one batch, `batchId` one more; `getSnapshot(f.model)`
  equals `s[0]`"; the rest stays. S11 pins what the batch holds.
- T-c (`test/history-rewind.test.ts:408-416`; the contradictor's M4): the patch it writes by hand on an
  instance whose history is on, `{ op: 'remove', path: '/meta' }`, becomes `{ op: 'remove',
  path: '/model/meta' }`, and its twin, the plain Crafter container of line 409, is made with
  `base.historySchema` and the input `{ model: input }`. Its expectation, `REQUIRED_SLOT_VACATED`,
  stays. Left as it is, the path names nothing under the root model and the test reads `BAD_PATCH`.
  `nope()` (the path `/nope`) stays: it is `BAD_PATCH` on both.
- F17, F38, and the counter-case of F37: the Crafter containers they make from a hydration take
  `TimedBoard`; where they compare a `getSnapshot()` of such a container with `f.container
  .getSnapshot()`, they compare the two states of hydration.
- F37: `m.mirror.getSnapshot()` becomes `modelOf(m)`; nothing else.
- TV-T6: `TIME-TRAVEL-VIEWS.md`, TV26.
- **Stay as they are**: H8 and H16; every test that expects `unchanged` on an instance whose history is
  on (TL24); H28 and F38's state compared with a twin's (a hydration with a hydration); H35 and TV-T11
  (`[Daniel-3]`, `[Daniel-4]`: they hold on the answers taken, and change with the other ones); F4
  (`fastForward()` at the head moves nothing); F19 and every test that gives `wireOf(f)` to `restore`
  (the rig); F39 (history off; S34 is its reading for an instance whose history is on).
- **The search** (widened by the arbitration). The author searches the suites of lots 1 and 2, and
  lists what he finds, with what he did, in the message of the commit: (1) every test that expects no
  batch from a navigation that moves `stepId`; (2) every path of a patch written by hand and given to
  an instance whose history is on, or to a container made from one (`applyPatches`, `applyBatch`, a
  batch built in the test); (3) every Crafter container made with the user's schema (`Board`, `Doc`, or
  the schema of a base of the file) from the hydration, the batches or the snapshot of an instance
  whose history is on; (4) every test that reads `getHydration().state` of such an instance as the
  state of the user's model. G3-off-3 holds him to that list: a test of lots 1 and 2 that is red after
  the code and is not on it is a finding, not an edit.

**Conditions of the lot, not jest tests.** The guards and the measures below.

**Not tested, and said.** A wire form without its top `$id` passed between an instance whose history is on
and one whose history is off (TL27: the outcome is Crafter's, by ids that no test may read). `stepChanges()`
and `hasNetChange()` on the facade, read inside a step (TL25). A snapshot that holds references to minted
nodes, passed between two containers (Finding 17). A state saved when `lastProposal` is the record of a
discarded call (TL4 does not read the `outcome` for the count: S34 (a) and (d) are the proof; whether
`restore` takes such a record as its `outcome` is not this lot's). The id of a cell of a list of
primitives in S34 (the board has none: the read is the same `$id`). The limit of the ids that a landing
mints (TL4; today's). The stamp of a navigation cut in two transactions (AP8):
its first batch carries the stamp of the step it stopped on, which follows from S10 and is not pinned
twice. What `on` reads after a replay
(lot 5). A mirror that publishes without a read of the instance (Finding 23). The message of the errors
Crafter gives at `create` when the input of the model is wrong: their code is today's, their text may name
the field `model`.

### Guards, conditions of the lot

Lot 1's and lot 2's guards stay; these are theirs, read on lot 3's diff.
- **(G3-off-1) On the diff**, `git diff LOT2 -- packages/ravioli-next/src packages/crafter/src
  packages/projections/src`, read by the reviewer on the uncommitted diff:
  1. `packages/crafter/src` and `packages/projections/src`: no line.
  2. Inside the methods of `Engine` that a step that stands runs (the reading of `GOFF` 1.1; the list of
     G2-off-1), **no line is added. The lines changed are these nine and no other**: in `transform`,
     `:660` (it is on the path: the end of a chain runs it by `finish`, `present`, `show`); in
     `evaluate`, `:1665`; in `examine`, `:1698`, `:1700`, `:1703`; in `step`, `:1846`, `:1847` and
     `:1897`; in `plainPass`, `:1918`. **What each change is, and nothing else**: at `:660`, `:1665`,
     `:1897` and `:1918`, the read `this.raw.root` becomes the read of one field fixed at `create`; at
     `:1700` and `:1703`, the parameter `root` of the closure becomes the read of that field, and at
     `:1698` the closure no longer names the parameter; at `:1846` and `:1847`, the call gains one
     argument, the read of one field fixed at `create`, which is `undefined` when the history is off.
     On none: a test, a call, an allocation or a `try` that `LOT2` has not.
  3. The tests of the history field on that path are one, lot 1's push, untouched (`GOFF` 1.2, test 3).
     Neither new field is tested anywhere on that path.
  4. `private` that becomes `protected` is no line of the path (`GOFF` 1.4, item 3).
  5. What an instance whose history is on does more in a step is in overrides of `TimedEngine`, in
     `history.ts` or in a new file.
  6. Off a step path, in `Engine`: the constructor, the one protected method of the landing, the stamp of
     a fork in the walk. No test of the history field is added but in the constructor.
  7. **The reading, ruled by the arbiter on 2026-12-28** (Finding 21, Choice 63; the first writing left
     it owed by the session). TL2 writes G-off-1 as "the step path of an instance that is off has no
     line more than its parent's, or one test of a field fixed at `create`"; `GOFF` 1.1 reads it over
     the whole path; G2-off-1 wrote, for lot 2, "no line is added and none is changed". Item 2 changes
     nine lines and adds none. **The ruling: a changed line that only substitutes the read of one field
     fixed at `create` for a read of the root of the container, or passes one such field as an argument
     to a call the parent already makes, is not a line more.** The layout of the lot is item 2, not the
     twin. Why it relaxes nothing, against the two precedents:
     - *The sentence.* G-off-1 counts lines more and tests. Item 2 adds no line and no test, and item 3
       keeps the tests of the history field at one. "None is changed" was lot 2's own guard, written
       for a lot that needed no line there; it was never the sentence of TL2.
     - *L2-03* (Finding 11) refused one changed line of `Engine.call` because the change was one
       comparison more, `|| this.clock !== clock`: a test, which the sentence counts. The nine lines
       carry no comparison, no branch and no call more. The two rulings agree: what a changed line
       adds is judged, not the fact that it changed.
     - *`GOFF` 1.1, reason 3* ("between two readings, the one that turns a miss into a pass is
       Daniel's to choose, not the arbiter's") was said of a reading that would have excused three
       tests already in the code. Here no code exists, no count of lines or of tests rises under either
       reading, and the ruling is written before any figure. `GOFF` 1.4 itself read a changed line
       that adds nothing, `private` into `protected`, as no line of the path (item 4).
     - *What still decides.* G3-off-2 measures the path on arm L and on arm M, time and bytes; item 2
       is checked on the diff by the reviewer, line by line, against this list. A tenth line, or a
       test, a call, an allocation or a `try` on one of the nine, is a miss of G3-off-1 that nobody
       rules away. A `LOSS` that the reruns leave brings the layout back to the arbiter, and the twin
       is then the way.
     - *Whose it is.* The sentence of G-off-1 is Daniel's to change (`GOFF` 1.3), and it is not
       changed. A layout of classes is no point a user of Ravioli sees: by Daniel's rule of
       functional-only questions and the relay's instruction of 2026-12-28, it is not put to him.
- **(G3-off-2) Against `LOT2`, by the protocol of `GOFF` 3, taken by name**, as G2-off-2 takes it (the
  arms: P is `LOT2`; L the lot, history off; M the lot, history off, beside an instance whose history is
  on; H the lot, `history: true`; the series, the aggregator, the words and the case list; at 2 000 and
  50 000 nodes; one sitting, one machine alone, never the Mac).
  - Time, L against P, t = 1.05: no `LOSS` left after the reruns, on every case, the jumps included.
  - Arm M, M against P, t = 1.05: no `LOSS` left.
  - Bytes, L against P: **each case `EQUAL` or `LESS`, the cases that jump included**. The allowances
    that G2-off-2 took for a landing were against `LOT1`; against `LOT2` an off instance builds nothing
    more, and none is carried here.
  - What each verdict does is the table of `GOFF` 3.8, read for lot 3.
- **(G3-off-3)** The whole suite of `LOT2` (crafter, ravioli-next, ravioli 1.x, projections) is green
  with no test changed but those listed in "Tests of lots 1 and 2 read again".
- **(G3-on-1)** M-on-1 is read again on the lot, by the formula of `GOFF` 3.6, `k <= 2 × J + 256`, on an
  instance in epoch 0 and on one in epoch 1, and holds. J is the JSON size of the batch as that instance
  emits it, the `/stamp` patch and its inverse included.
- **(G3-on-2)** M-on-2 is read again on the lot, `med(H) / med(L) <= 2.00` on the step that writes one
  root field, and holds; above, the lot comes back to the arbiter before it ships, and nobody moves the
  number. **Declared before any figure:** the stamp adds to the smallest step one read of
  `hasNetChange()` (TL24), one write of a `frozen` field (two objects scanned and frozen,
  `dsl.ts:86-91`), the text of a key, one patch and one inverse patch, and one segment more in the
  path of each patch of the model. The writer expects the ratio to rise and does not know that it
  stays under 2.00: lot 1's and lot 2's own readings of M-on-2 are not in. The remedies are the
  arbiter's to take, not the coder's, and are named now, in the order he would take them: the stamp
  written once and never taken back (Choice 48, its fallback: saves nothing on the smallest step, and
  is named for a proposal of several mutations); a stamp with no object inside, `on` as two fields
  `onEpoch` and `onStep` (it changes the form of the stamp, `[Daniel-2]`, which the arbiter rules: one
  object less scanned and frozen per step); a key taken only when a step mints, which asks something
  of Crafter and is not this lot's.
- M-on-3 to M-on-5 are read again and decide the default of `history` only, as in lot 1.

### The measures of the stamp, written before any figure is read

A board with no reaction and no transformation. The words, the passes and the machine are those of `GOFF`
3 (three passes for bytes, the two arms alternating). Every number is fixed here.
- **(M-stamp-1) The bytes the stamp allocates.** `root field`, `history: true`, with a user's batch
  subscriber and with none (the history itself always subscribes, `history.ts:80`: "without" is said
  of the user), at 2 000 and at 50 000 nodes. Arm H2 is `LOT2`, arm H3 the lot.
  `extra = med(H3) − med(H2)`, in bytes allocated per step. **Holds when `extra <= 256` on each of the
  four cases**; above, `MORE`, and the lot comes back with its figures. The forecast, made before any
  figure and corrected by the arbitration: the stamp, its object `on`, the text of the key, the patch
  and the inverse patch of the stamp: about 180; the paths of the patch and of the inverse of the
  model, one segment longer each (`/model/count`): two to four texts more, about 60. **About 180 to
  240, under 256 by a thin margin, and it is said before any figure.** The number is not raised for
  it: a threshold is not moved because a forecast comes near it. Above 256 the lot comes back with its
  figures, and the first remedy is the form of the stamp (G3-on-2).
  Printed beside it and no criterion: the ratio of the medians of the time of the two arms.
- **(M-stamp-1b) A step that mints** (added by the arbitration: the contradictor's M6). The key of a
  step is in every id the step mints (`<origin>:<origin>#<n>:<rank>`, TL4), where `LOT2` has a number
  or `<epoch>.<number>`. The case `push` of the bench (it mints one node: M-fork-3), `history: true`,
  with a user's subscriber and with none, at 2 000 and at 50 000 nodes; the origin of the bench
  instance is one character, in epoch 0. `extra = med(H3) − med(H2)`, in bytes per step. **Holds when
  `extra <= 256 + 24 × n`, n being the count of nodes the step mints: 280 for `push`**: the allowance
  of the smallest step, and 24 bytes per node minted, for its longer id and the longer path of its
  patch (the figure per node created that the relay ruled for G2-off-2 on 2026-12-27, taken by
  precedent, not measured). Above, `MORE`, and the lot comes back with its figures.
- **Not bounded, and said**: a step of several patches of the model (each pays its longer path); a
  long origin (the key holds it once per id). They are printed when the bench has the case, with no
  verdict.
- **Not bounded, and said**: a stamp given with a field more (TL37): its bytes are the giver's, held
  as long as the stamp is (a mirror: until the next step;
  lot 4: in the entry of a step written by `localFork(batch)` and in the inverse of the step after it,
  as long as the history keeps them). M-stamp-1 measures the stamps this lot writes, which hold none.
- **(M-stamp-2) A fork still writes no node.** M-fork-1, M-fork-2 and M-fork-4 are read again on the lot,
  as written, and hold: a `fork()` now writes one leaf, which does not follow the size of the model nor
  the length of the path.
- **Not measured, and said.** The time of a visit, which applies one patch more per entry crossed. The
  time of a landing, which writes one leaf more, and, for a `restore` or a `reset`, walks `data` once
  to read its ids (TL4: on an instance whose history is on only; the reconcile walks the same `data`). `noop, accepted` (a root field written with the value it
  has: `unchanged`, on as off, and on it now pays the read of `hasNetChange()` of TL24) is run on both
  arms and printed with no verdict: `GOFF` 2 found that the bench has no such case today.

One missed: the lot comes back to the arbiter before it ships; no threshold is moved by whoever measures.
The cases with a view are in `TIME-TRAVEL-VIEWS.md` (G3-view-1, G3-view-2).

**The bench commit of lot 3**, by a bench author who is not the author of the code, alone in its commit,
read before any figure counts (as `GOFF` 3.1 and 3.2). `history.js` gains `--mode stamp`: the cases
of M-stamp-1 and of M-stamp-1b, and `noop, accepted`; on the lot the bench fails when the state of the hydration of its rig
has no `stamp`, and on `LOT2` when it has one, so that each arm measures what its name says. Nothing is
added for an instance whose history is off: its cases are those of G2-off-2.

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

**State on 2026-12-28 (lot 3 written):** points 2 and 3 still wait for lot 4 and are not opened: the
stamp is no fingerprint (it names a step and who made it; it says nothing of the content, and nothing
compares two of them), and nothing of lot 3 computes or reads a "provisional" mark. Point 4 stands, and
lot 3 gives what it lacked: the step is told by the stamp, in a batch and in a hydration (TL28). Lot 3 has
its own questions, in "Questions for Daniel (lot 3)", at the end: three since the arbitration of the same
day, the rest in "Lot 3: decided by the arbiter".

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

### Questions for Daniel (lot 3)

Rewritten on 2026-12-28 by the arbitration, on the relay's instruction of that day: only the real
product choices, what a user of Ravioli will see; for each, one sentence, a short example, the
recommendation. **Three** (the first writing had six; the four others are in "Lot 3: decided by the
arbiter"). They keep the numbers of the first writing, which the tags carry: 1, 3 and 7. Each of the
three decides code.

**State on 2026-12-28, evening: the three recommended answers are retained by the relay, changeable by
Daniel.** Daniel has not answered himself: none of the three is his decision, and none is to be quoted
as one. The contract and the tests are written on the answers retained; the tags `[Daniel-1]`,
`[Daniel-3]` and `[Daniel-7]` mark every clause and every test that another answer would change, and
each question below lists them, so that a change costs a search and an edit while no code is written.
Nothing waits for him: the gate of the lot no longer names these questions.

**1. With the history on, is an action that asks for what is already there a step, or nothing?**

```ts
const f = base.create(input, { history: true })
await f.actions.rename('Report')   // the title is already 'Report'
f.lastProposal.status
// recommended: 'unchanged', exactly as with the history off: no step, nothing to undo, no reaction runs
// the other answer: 'stepped': one more step in the history, and the reactions run again
```

***Retained by the relay, changeable by Daniel: `unchanged`, the same as with the history off*** (in the
contract: TL24). Turning the history on must not change what an application does. With the other
answer, a press of "undo" could change nothing on the screen, such steps would push real ones out of
the history, and a reaction that asks again for a value already there, which settles today, would run
until it fails with `REACTIONS_DID_NOT_SETTLE`. What the answer retained leaves for later: when
instances follow each other (lot 4), a proposal that changed nothing sends nothing, so its proposer is
told by an answer, not by a step (Finding 25). (The first writing recommended the other answer; the
contradictor showed the loop, and the arbiter reversed it.)

*If he picks the other answer (`stepped`).* In the contract: TL24 goes back to "on, an accepted
proposal is always a step" (its first text is in `ce1a68e`); the two sentences of TL3 ("When it is
written", "Consequences"); Choice 48 and item 9 of "What changes in `src`" (the stamp is written at
each acceptance, with no read of `hasNetChange()`: simpler code); Findings 22 and 25; the row of the
lot; TV27 and the last sentence of TV26; A2-P3 of `RAVIOLI-NEXT.md` is then amended. In the tests: S5
(on: `stepped`, one batch that holds the stamp alone, the reaction runs; off stays the pin), S6 (the
stamp of that step, no number skipped), S7 (a) and (e) (`stepped`), S26 (the two journals differ at
the seventh line), H8 (its second half), TV-T60 (the transformation runs once more, one date more).
S7 (b), (c), (d), (f), (g), TV-T61 and every other test stay. The measure `noop, accepted` becomes a
step on. About 3 to 5 hours while no code is written.

**3. With the history on, does `instance.container` still show your model, or the wrapper that
travels?**

```ts
f.container.root                   // recommended: f.model           the other answer: { model: f.model, stamp }
f.container.getSnapshot()          // recommended: the model's       the other answer: { model: …, stamp: … }
f.container.getHydration().state   // both: { $id, model, stamp }
// a patch of a batch, both:          { op: 'replace', path: '/model/title', value: 'Report' }
```

***Retained by the relay, changeable by Daniel: your model, as with the history off*** (in the contract:
TL25). Code that reads `container.root` or `container.getSnapshot()` keeps working the day the history
is turned on. The price, said: what travels (the batches, the hydrations, and `stepChanges()`) speaks
of the wrapper, so a path of a patch starts with `/model/` and is resolved on a mirror made with
`factory.historySchema`, not from `container.root`. The other answer shows one thing everywhere, and
breaks every read of `container.root` when the option is turned on.

*If he picks the other answer (the wrapper).* In the contract: TL25, its second bullet and its fourth
(the facade is the container's for every read; `instance.model` is `container.root.model`); the stamp
is then read at `instance.container.root.stamp`, so item 3 of "Lot 3: decided by the arbiter" falls;
"Elsewhere" of "What changes in `src`" loses `read-container.ts`, which stays as it is; Choice 56; A2-F2
of `RAVIOLI-NEXT.md`; V3 and V4 are amended (with no transformation `representationContainer.root` is
no longer `representation`). In the tests: S21 (its first sentence), S33, TV-T63 (its last sentence),
H35; in the rig, `same` may compare the two `getSnapshot()` again. Nothing else. About 2 hours.

**7. A state saved with its ids in one session and restored in the next: does it work?**

```ts
// session 1 (history on): what the application saves
const saved = { data: f.container.getHydration().state.model, controlStates: f.controlStates }

// session 2, after a reload, same origin
const g = base.create(input, { history: true })
g.restore(saved)
await g.actions.addTodo('milk')
// retained: it works; Ravioli reads the ids of the restored state and numbers its proposals after them
// the other answer: now and then an action does nothing (DUPLICATE_ID in lastProposal.failed, one
// console.error); only a snapshot without ids, getSnapshot(f.model), may be saved and restored
```

***Retained by the relay, changeable by Daniel: it works*** (in the contract: TL4, TL27). The relay
retained "it works with the saved `outcome`"; on its question of the same evening (what does the user
see at the limit: Finding 24) the rule was made whole: **it works with or without the `outcome`,
whenever the state was saved**, because the count is read in the ids of the state itself. Without the
rule, the new ids of lot 3 make this ordinary flow fail quietly: the state is never wrong, but an
action is dropped, or applied by half, with one line in the console. What stays a limit is today's:
the ids that a `restore` itself creates, and there the `restore` call throws.

*If he picks the other answer (a stated limit, no rule).* In the contract: the paragraph "The count
goes on from the ids of a state that is given" of TL4 is removed, with its one exception to "nothing
parses an id"; the bullet of the count in TL27; the walk of `data` and the override of `arrive` in item
10 of "What changes in `src`"; Choice 64; Finding 24 then states the limit and what the user sees. In
the tests: S34 keeps one case on (the flow of (a), expecting the failed part `DUPLICATE_ID` at the
second `addTodo` of the new life, the limit pinned as F39 pins it off) and its case (k); its other
cases go, and so do S36 (c) and (d). The documentation then says that only
a snapshot passes between two sessions. About 2 hours less.

### Lot 3: decided by the arbiter

Added on 2026-12-28. What the first writing asked Daniel and the relay's instruction leaves to the
arbiter (names, forms, one error), and the choice of layout. Each keeps its tag in the clauses and the
tests; each goes in the release notes and is Daniel's to change.

1. **The stamp is `{ step, origin, n, from, on: { epoch, step } }`** (TL3; the tag `[Daniel-2]`). The
   wire changes once: lot 5 is the first to read `from` and `on`, and they are written now. Not taken:
   the least stamp `{ step, origin, n }` (the wire would change again at lot 5); `on` read at the call
   of an asynchronous action (one number kept per call in flight, and a position the proposal was not
   judged on). **A flat `on`** (`onEpoch`, `onStep`: the contradictor's option D) is not taken now, and
   is the remedy the arbiter names if G3-on-2 or M-stamp-1 sends the lot back: the form of the stamp
   then changes before it ships, never after.
2. **`from` says `'action'` for an asynchronous action, also when a reaction started it** (Choice 51).
   Its proposal arrives when no reaction runs, and the engine keeps no field on a call to say who made
   it. `'reaction'` means: proposed by the reactions of a step, in the step that follows.
3. **No read of the stamp on the instance** (TL25; `[Daniel-4]`). `stepId`, `epoch` and
   `lastProposal.proposalId` say the same but `from`; a read can be added later with no break.
4. **The names: `factory.historySchema`, the fields `model` and `stamp`, the type `Stamp`** (TL26;
   `[Daniel-5]`). `historySchema` is the name `RAVIOLI-NEXT.md` has carried since alpha.2 (A2-F7);
   `model` is the name of the instance's own read.
5. **`restore` given the whole state of a hydration is refused, `INVALID_VALUE`**, and the message
   names `state.model` (TL27; `[Daniel-6]`). `data` has one meaning, on as off: an entry of the user's
   model.
6. **The layout is the changed lines, nine of them, not the twin** (G3-off-1, item 7; Choice 63;
   Finding 21). No user of Ravioli sees it. The twin's price: about 230 to 260 lines of the core
   written twice, 10 to 14 hours, and lots 4 and 5 written twice from then on.
7. **The stamp is settled after each accepted mutation, exactly** (Choice 48): a proposal whose
   mutations cancel each other is `unchanged` on, as it is off. The contradictor's cheaper version is
   the named fallback, with its limit, if a measure sends the lot back.
8. **The bound of M-stamp-1 stays 256 bytes** with a forecast of 180 to 240; a case that mints is
   added with 24 bytes per node. A threshold is not moved because a forecast comes near it.
9. **The count of the proposals is read in the ids of a state that is given, not in the `outcome`**
   (TL4; Choice 64; Finding 24), and Ravioli reads there the key it wrote: the one exception to
   "nothing parses an id". How the protection of question 7 is built is the arbiter's; that the flow
   works is the answer retained for question 7.
10. **Decided by the relay on 2026-12-28, night, on behalf of Daniel, and not by the arbiter: the
    format of lot 3 keeps room for a later answer on where the reactions run, and stores nothing in
    it (one line of `src`: TL4's second form, arbitration M1).** The stamp is an open record (TL37), the end of a key is reserved (TL38), `origin` and `n`
    name a proposal and not one step (TL39); tests S35 and S36, one case in AS1. The relay's safety
    rule is in TL37, word for word: a field that is not known, and is carried without being refused,
    never changes the state, the order of the steps, or any decision of the reader. It leaves open the
    three answers to question 3 of lot 4 (the branch `spec/time-travel-lot4`), which stays with Daniel
    and is settled before lot 4's code; lot 3's code waits for lot 2's merge only. No user of Ravioli
    sees anything of it in this lot: no field, no version number, no byte. Not taken, with the reason:
    a version number in the stamp (about 8 bytes per step, by forecast, against M-stamp-1, whose
    forecast is already 180 to 240 for a bound of 256; and a reader that refuses a version it does
    not know is the break the room is kept to avoid); a field reserved and written empty (bytes per
    step for nothing: an absent field already reads as "none"). Changeable by Daniel, as the rest.

### Lot 3: decided by the writer

What an application can see of lot 3 and that follows from a rule Daniel already set, or from TL3 as it
has been announced since 2026-12-26. None is a question; they go in the release notes of the version that
ships the lot, and each is his to change.

1. **The wire of an instance whose history is on changes with this lot**: the paths start with `/model`,
   the state of a hydration is `{ $id, model, stamp }`, a mirror is made with `factory.historySchema`,
   and a mirror made with the user's schema no longer follows. *TL3, said in the release notes of lots 1
   and 2 (Finding 4).*
2. **A navigation always sends a batch**, also when the steps it crossed cancel each other. *The stamp is
   state, and a mirror shows what the instance shows (TL16).*
3. **Every landing of such an instance sends one patch at least**, a `fork()` included. *TL17: a fork
   writes its stamp.*
4. **The ids of the nodes a step creates are made from the proposal id**, not from the step number, on an
   instance whose history is on. Nothing parses an id. *TL4; "the action id, the origin and the logical
   time are fields of Ravioli's state" (2026-12-21).*
5. **A wire form does not pass between an instance whose history is on and one whose history is off**;
   the snapshot does, when it holds no reference to a node whose id was minted. *TL3: they do not read
   each other's hydration; Finding 17.*
6. **No origin is refused.** *Finding 14 is closed by the form of the key, not by a rule on origins.*
7. **At a step that a `fork()` was made on, the stamp says `from: 'fork'`, however the step is reached.**
   *TL16: a pair has one content.*
8. **`from` says `'reaction'` only for what the reactions called while they ran.** An asynchronous action
   that a reaction started says `'action'`. *What the engine knows of a call (Choice 51).*
9. (Withdrawn by the arbitration: there is no step that changes nothing of the model made by a
   proposal, TL24. What stays true: **a navigation and a landing that change nothing of the model
   still send a batch**, items 2 and 3.)
10. **A wrong input at `create`, with the history on, is refused with today's code**; the text of
    Crafter's message may name the field `model`.
11. **Nothing changes for an instance whose history is off.** *TL2; G3-off-1 to G3-off-3.*

### Lot 3: the estimate

In hours of session work, counted from the day the gate of "Lot 3: the stamp" opens. The yardsticks: lot
1, about 24 hours in all; lot 2, 42 planned, 50 to 66 with the views. Lot 3 asks nothing of Crafter and
nothing of the projections: it is one half, in Ravioli.

| Work | First writing | After the arbitration | What gates it |
|---|---|---|---|
| The contract read by a contradictor, its rulings; the reading of G3-off-1 | 3 | 3 (done) | the session |
| 34 tests, the rig, the tests of lots 1 and 2 read again and the search | 5 | 7 | red by construction |
| The root model, the node field, the constructor, the facade, `historySchema`, the types | 3 | 3 | G3-off-1 on the uncommitted diff |
| `TimedEngine`: the key, the stamp settled by the net change, `from`, the landings and the count, the stamp of a fork on its entry and in the walk | 5 | 7 to 10 | G3-off-1 |
| Review, fixes | 3 | 4 | |
| The views: 5 tests, 3 of the adapter, the cases with a view | 2 | 2 | G3-view-1 |
| The bench commit, by its own author, read | 2 | 2 | |
| Suites, then one sitting: G3-off-2, arm M, G3-on, M-stamp, the M-fork read again, with a view; the report | 4 | 4 | G3-off-2, G3-off-3, G3-on, M-stamp |
| `RAVIOLI-NEXT.md` (four clauses), the release notes | 2 | 2 | |
| **Total, nothing coming back** | **29** | **34 to 37** | |

**The figure to plan on: 34 to 50 hours** (the first writing had 29 to 43; the contradictor counted 34
to 50, and the arbiter takes his figure: the tests are about 7 hours, not 5, `TimedEngine` about 7, not
5, and the count of the proposals across a `restore` adds 2 to 3). It is about 4.5 to 6 working days of
8 hours. What makes the upper end: G3-on-2 or M-stamp-1 coming back (M-on-2 is the one measure the
writer does not expect to hold with certainty, and the forecast of M-stamp-1 is near its bound: 4 to 8
hours and a ruling), or a `LOSS` of G3-off-2 that sends the layout to the twin (10 to 14 hours more,
and the code of lots 4 and 5 written twice from then on: outside the figure). An answer of Daniel
other than the recommended one costs: question 1, the other answer: 3 to 5 hours (the stamp at every
acceptance is the simpler code; the tests S5, S6, S7, S26 and TV-T60 go back to their author);
question 3, the other answer: 2 hours and four tests; question 7, the other answer: 2 hours less, and
the documentation. Not counted: lot 2's own measures, which gate this lot.

**The relay's decision of 2026-12-28, night (TL37 to TL39), adds about 1.5 hours**: S35, S36 and the
case of AS1 written and reviewed, and three sentences in `RAVIOLI-NEXT.md` with the code. Nothing in
`src`, no guard and no measure: the total with nothing coming back is 35.5 to 38.5, and the figure to
plan on stays 34 to 50. What could cost more: S35 red after the code, which would be a finding about
Crafter's `frozen` and comes back to the arbiter.
