# K1: the open history

> **Experimental, outside what 2.0 promises (Daniel, 2026-12-30)**: see the head of `TIME-TRAVEL.md`. K2
> (`present`) is dropped for 2.0.

Status: **a contract on paper, no code and no test written by it**, by the architect (Fable),
2026-12-29. Branch `feature/k1-open-history`, made from `dev` at `ff4c268`. It writes operations 1
to 4 of `PLUGIN-BOUNDARY.md` (branch `spec/time-travel-lot4`, commit `8e576c5`). `present` (K2) is
not in it. Nothing of the 1.x is touched.

**Read, nothing run.** No test, no build and no measure stands behind a sentence of this file. Every
line reference is a line of `ff4c268`. What was read is listed at the end.

**Revised the same day, after its contradiction** (Opus, `OPUS-K1-CONTRA.md`: PASS with changes, on
commit `5acfd41`). All of its corrections are applied, none refused: the sort of lot 4's tests, read
this time on their bodies (j); what the core takes of a batch that is given (b, g); the place of the
cut in `src` (i); the rule of the travel (k); the hours (m). Three rulings of the relay are written
in: gap 1 is settled (two commits, two notifications); gap 2 is the relay's choice, which Daniel
can change; **the freeze is PENDING DANIEL** (g): a freeze at run time, or read-only types only.

## Gaps with Daniel's sentences, named first

Daniel, 29/12: « Je veux savoir si on est bien OK sur ce que garde le cœur, c'est-à-dire vraiment la
gestion atomique du temps. Comment après c'est manipulé, ça regarde les couches au-dessus. Mais
malgré cette manipulation atomique, qu'on ait quand même les sécurités de base qui permettent de ne
pas faire n'importe quoi. »

Daniel, the same day, aloud: « Est-ce qu'on est d'accord que pendant le voyage dans le temps, on est
en fait en lecture seule ? Les actions ne peuvent pas être trigger. Et rien ne peut changer. »

Daniel, on a plugin that is badly coded: « Ça, c'est le plugin, un élément extérieur. Si le mec a mal
codé, tant pis pour lui. » The core's basic safeties are two: the past is read-only, and the past
cannot be modified.

**K1 holds the three sentences. Two gaps are left, and the relay ruled both, so that the tests can
be written.** Gap 1 is settled. Gap 2 is a choice that Daniel can change. A third point, the freeze,
waits for Daniel (g).

1. **A cut that also writes is two commits, so two notifications. It is the rule, settled by the
   relay**: nothing is added to Crafter, and one sentence of the documentation says it (b).
   `localFork(step, batch)` is one call of the core, made at the head, all or nothing.
   When it both leaves a branch and writes a step, an observer of the model wakes twice: once on
   step `step` as the new head, once on the step written. The state in between is a state of the
   instance's own path, shown as the head: a real present, not a past. **The instance is never
   detached, the past is never modified, and nobody sees a write made from the past.** What is not
   held is "one wake".
   - **Never painted: one synchronous call.** Both commits happen inside `localFork`, in one task of
     JavaScript, and a browser paints only between tasks. The state in between is seen by code,
     never by the eye.
   - **`dev` already does it.** A navigation that crosses an id removed and added again is several
     commits, and its observers see the steps between (`factory.ts:1541-1544`, `:1564`).
   - A reader of `instance.representation` behind a transformation sees one landing.
   - The reason is two facts of Crafter, read in its code and confirmed by the contradiction (b,
     "Why two commits").

   The rule, and the two ways that are not built. Their hours are Opus's, inferred, and are not in
   the figure of m).

   | Way | What an observer of the model sees | Hours more |
   |---|---|---|
   | **Two notifications: the rule** | Two wakes; between them, step `step` as the head | 0 |
   | One notification, two commits: **not built** | One wake, by a wake deferred in Crafter: the commits gather their batches and wake once. A subscriber of `container` is still given both batches, which a mirror needs | 9 to 13: 8 to 12 of Crafter, with its tests and its speed gate, and 1 of Ravioli |
   | One commit: **not built** | One wake and one batch, by a lot of Crafter: an id freed at its removal inside a transaction, and the batch of a part of a transaction | 20 to 35 |

2. **`fork()` stays as it is in `dev`. It is the relay's choice, and Daniel can change it.**
   `fork()` is called while the instance is detached, and it changes something: it opens an epoch,
   writes the stamp and leaves the branch ahead (`:2176`, `:2194-2241`). Daniel validated it on
   2026-12-26 as the way to write from a step of the past. Read to the letter, his sentence of today
   forbids it. The relay's reading: **the only write permitted from the past is to leave it, and the
   step looked at becomes the present.** K1 writes the rule that holds both (k): *while the instance
   travels, a permitted act changes nothing of the path or of the model, or it ends the travel in
   the same commit.* `fork()` ends it. `trim` and `localFork` would not, and K1 refuses them there.
   **K1 does not touch `fork()`**: an open history refuses it anyway.
   **The other way stays cheap**: `fork(step)`, called at the head as K1's `localFork` is. K1 puts
   the engine part of its cut in `TimedEngine`, where `fork` lives (i), so `fork(step)` is "K1's
   cut, then the fork at the head": a change of lot 2's call and of its tests, about 3 to 5 hours
   (Opus, inferred), not planned.

**Said, so that he is not surprised. None is a gap.**

- **A step written by `localFork(step, batch)` passes no acceptor and no guard.** It is what the
  operation is for. The core checks that the batch respects the type of the model, computes the
  control states itself and judges the exclusions (f). The switch `open`, chosen at `create` by the
  application, is what keeps this door closed on every other instance.
- **Holding the second sentence has a price for a developer**: on an open history, going on from a
  step one is looking at is `fastForward()`, then `localFork(step)`. Nothing is written from where
  one looks. **And for a plugin**: `trim` is refused while the instance travels (d), so a
  confirmation that arrives while the user looks at the past waits for `fastForward()`.
- **The freeze costs every step of a history**, on a measure (M-on-2) that is already over its
  bound. Its threshold is written in l), line 3a, before any figure. **PENDING DANIEL**: the relay
  proposes read-only types with no freeze at run time; both ways are written in g).

## What binds this file

1. The three sentences above.
2. `PLUGIN-BOUNDARY.md`, sections b), c), f), g): the five operations, the two holes of `dev`, the
   measures, what the test author edits.
3. `TIME-TRAVEL.md` (branch `spec/time-travel-lot4`): TL11 (`localFork`), TL30 to TL36, TL44, as
   amended here (k).
4. **Names marked *(p)* are provisional and the session's.**

**The words.** *The head*: the last step of the path, `history.tip`. *Detached*: `stepId` is not
`history.tip`. *A commit*: the end of one root transaction of the model's container: one batch at
most, then one wake of the observers. *The buffer*: `Timeline` (`src/history.ts`). *An open
history*: the history of an instance created with `history: { open: true }`. *Stand-alone*: the
history is on and not open. *A layer*: any code that holds the instance: the application, a plugin.

## a) Operation 1: the settings of the history

`create(input, { history })`. Read once, in `create`; fixed for the life of the instance.

| `history` | The history |
|---|---|
| absent, `false`, `0` | Off (TL1, TL2). Unchanged |
| `true` | On, 256 steps, no calls kept, not open. Unchanged |
| a positive safe integer | On, that many steps. Unchanged |
| a plain object `{ size?, calls?, open? }` *(p)* | On. Below |
| anything else | `INVALID_VALUE`. Unchanged |

**The object form.**

- `size`: absent, or a positive safe integer. Absent: 256. Anything else, `true`, `false` and `0`
  included: `INVALID_VALUE`, the message naming `size`.
- `calls`: absent, `true` or `false`. `true`: the buffer keeps, with each step, the calls that made
  it (c). Anything else: `INVALID_VALUE`, the message naming `calls`.
- `open`: absent, `true` or `false`. Anything else: `INVALID_VALUE`, the message naming `open`.
- A key that is none of the three: `INVALID_VALUE`, the message naming the key.
- `open: true` with `size` given: `INVALID_VALUE`, the message naming `size`. An open history has no
  size.
- `open: true` with `calls: false`: `INVALID_VALUE`, the message naming `calls`. An open history
  keeps the calls.
- `{}` is `true`.

All are refusals of `create`: nothing is created. **`open` does not ask for `checkProposals`**: the
core keeps no proposal, only the calls, whose arguments it keeps by reference and does not judge
(TL32).

**What an open history is.** Five sentences, and nothing else.

1. It keeps the calls, as `calls: true` does.
2. **No step leaves because of a size.** A step leaves by `history.trim` (d) or with a branch that
   `localFork` leaves (b). `history.size` reads `Infinity`. An application that never trims keeps
   every step.
3. `localFork` is allowed (b). On any other instance it is refused.
4. **It makes no landing**: `restore`, `reset` and `fork()` throw `INVALID_VALUE`, the message
   naming `open` and the call, judged before anything else of the call. Its epoch never moves. (TL35.)
5. **It refuses `instance.compose`**, and the `compose` its reactions are handed: `INVALID_VALUE`,
   the message naming `open` and saying "call an action"; the function given is not run. (TL35: a
   composition is a function, and only a call is kept.)

On a detached open history the message of `DETACHED_READONLY` names `fastForward()` and nothing
else: neither `fork()`, which it does not make, nor `localFork`, which is refused there (b).

**The classes.** Three, chosen once in `Factory.create` (`:370`): off is a plain `Engine`; `true` or
a size, with no calls, is a `TimedEngine`; **a history that keeps the calls, open or not, is a third
class that extends `TimedEngine`**. `open` is a field of the third class, read by `localFork` and by
the four refusals, never on a step. Never a fourth class. The fallback, if arm M reads a `LOSS`
(l, line 2), is lot 4's: two classes and a flag.

**With the history off**: `localFork` throws `HISTORY_DISABLED`; `instance.history` is `undefined`,
so `trim` and `at` do not exist. No line and no test on a step.

## b) Operation 2: `localFork(step, batch?)` *(p)*

`instance.localFork(step: number, batch?: ReadonlyBatch): void`.

**What it does, in one sentence.** Called at the head, it makes step `step` of the path the last
step that stands, and, when a batch is given, writes the step of that batch after it; the result is
the present.

It replaces TL11's `localFork(batch?)`, which was called from a detached position after a
`rewindTo`. **Nothing is written from the past any more: the call takes the step as an argument, and
is refused while the instance is detached.**

**Judged in this order. A refusal changes nothing** (the model, `stepId`, `epoch`, the pair of the
container, the buffer, `detached`, `lastProposal`, the journal, the counter of stale calls; no
transaction, no batch, no wake).

| # | Judgment | Code |
|---|---|---|
| 1 | The history is off | `HISTORY_DISABLED` |
| 2 | The history is not open, with a batch or with none | `INVALID_VALUE`, the message naming `open` |
| 3 | Called from the function of a computed | `TRANSACTION_IN_COMPUTED` |
| 4 | **The instance is detached** | `DETACHED_READONLY`, the message naming `fastForward()` |
| 5 | The instance is busy (a chain runs, a step is held, observers wake, a transaction is open) | `INSTANCE_BUSY`, the message naming `localFork` |
| 6 | `step` is not a non-negative safe integer | `INVALID_VALUE` |
| 7 | `batch` is neither `undefined` nor the batch of a step (TL11, judgment 4, as written: a plain object; `patches` an array that holds exactly one `replace` of `/stamp` whose value is the stamp of a proposal; `inverse` an array that holds exactly one patch of `/stamp`; no `forkFrom`). An array is refused here (e) | `INVALID_VALUE` |
| 8 | `step` is below `history.oldest` or above `history.tip` | `OUT_OF_BUFFER` |
| 9 | With a batch: it does not follow step `step` | `BATCH_GAP` |

Judgment 4 comes before 5, as for `restore` (`:1349-1350`): a detached instance on which something
also runs answers `DETACHED_READONLY`.

**The batch follows step `step` when** (TL34, read for a step given as an argument): its epoch
(`batch.epoch ?? 0`) is `instance.epoch`; the stamp of its `/stamp` patch has `step` equal to
`step` + 1 and `on` equal to (`instance.epoch`, `step`); and the `/stamp` patch of its `inverse` has
for value **the stamp the path holds at step `step`**, equal on the fields of a stamp that this
version knows and on no other (TL9, TL37 of lot 3). The stamp the path holds at `step` is the stamp
in place when `step` is the head, and otherwise the value of the `/stamp` patch of the `inverse` of
the entry of `step` + 1: the buffer's own batch. So the judgment is made before anything is
written.

**TL11's judgment 5 is gone**: "below `history.confirmed`". The core has no confirmed step. The
floor is `history.oldest`: nothing is kept below it.

**What it does.** By what the call asks:

| Call | Commits | What is written |
|---|---|---|
| `localFork(tip)` | none | Nothing: no transaction, no batch, no wake |
| `localFork(tip, batch)` | one | **The write** |
| `localFork(step)`, `step` below the tip | one, as a rule | **The cut** |
| `localFork(step, batch)`, `step` below the tip | two, as a rule | **The cut**, then **the write** |

**The cut**: one root transaction of Ravioli, in which

1. the model is written by `applyPatches`, one call per entry crossed, its `inverse`, the newest
   entry first, as a navigation does (TL10);
2. the control states are those recorded for `step`;
3. `stepId` is `step`;
4. **the entries above `step` leave the path in that same transaction: `history.tip` is `step`**;
5. the counter of stale calls moves (RS14).

One batch leaves, with the net change; none when the steps crossed cancel each other.
`history.lastStepBatch` is its `id`: the head moved, so it is a batch of the timeline, not of a
navigation. No stamp is written by Ravioli: the stamp in place is the one step `step` had. **It is
more than one transaction where Crafter refuses an id added again** (TL10, AP8): each of them is a
cut to a step between, with the tip on it. **The cut is a method of its own, in `TimedEngine`**
(i): `localFork` calls it, and it reads neither `open` nor the batch given.

**The write**: one root transaction of Ravioli, opened with no key, as TL34 has it: the patches of
the batch by one call of `applyPatches`, the `/stamp` patch with the others; the control states
computed by the predicates from the state written and the control states of the step before; the
exclusions judged at the commit; `stepId` is one more; the entry of the step is added; the counter
of stale calls moves (TL34, "Calls in flight"). The batch that leaves is this container's own. **The
entry keeps that batch, never the one given.** The entry has no calls (c).

**What the core takes of the batch given.** The batch object, its two lists and its patches are
read; they are neither kept, nor written, nor frozen. **One part is taken**: the value of a patch of
a `frozen` field, the `/stamp` patch included, is taken by Crafter by reference, deep-frozen in
place and held by the model (`apply.ts:425-428`, `freezeScanned`, `leaf.ts:44`). When that value
holds a `-0`, a normalized copy is held and the caller's object is left alone. So after a write,
`Object.isFrozen` is true of the value of the `/stamp` patch of the batch given, and the caller can
no longer write into what the model holds. It is Crafter's own freeze of a `frozen` field, and does
not wait for the ruling of g). **No test asserts that a batch given is left unfrozen**: under way 1
of g), a batch that comes from a subscriber of another instance whose history is on is frozen whole
already.

**The count of the proposals stays above what the batch names** *(the session's ruling)*: when the
stamp written names the instance's own origin with a number above the count, the count becomes that
number, as after a landing (TL4, `:2171`). **It moves only after the commit of the write: a write
that fails leaves it.** Once moved it is never taken back. So the instance never makes a key
that a step of its path already carries. In a round it changes nothing: the authority's copy of a
proposal of this node carries a number the node already took.

**The arrival** (TL34, unchanged): when the stamp written names another origin than the instance's
own, the reactions are asked once after the write, as after a landing: no `outcome`, the control
states of the step before as `previousControlStates`. When it names the instance's own origin, none
is asked. After a cut alone, none is asked.

**The end of the chain runs once per call** that changed something: after the chain of the arrival
when the reactions are asked, after the last commit otherwise.

**No proposal is examined**: no acceptor and no guard is asked, no proposal number is taken, no
record is made, `lastProposal` is the same object, the journal gets no line.

**What an observer sees, during and after `localFork(k, B)` called at the head `T`, `k` below `T`.**

| Moment | `stepId` | `history.tip` | `detached` | The model | Who is told |
|---|---|---|---|---|---|
| Before | `T` | `T` | `false` | the state of `T` | |
| The cut has committed | `k` | `k` | `false` | **the state of `k`, as the path held it** | The subscribers of `container`, one batch (the net change from `T` to `k`); then the observers, once |
| The write has committed | `k` + 1 | `k` + 1 | `false` | the state the batch makes | The subscribers, one batch (this container's); then the observers, once |
| After | `k` + 1 | `k` + 1 | `false` | the same | The reactions, when the stamp names another origin; the transformation, once; then what waited |

- **`detached` is `false` at every commit, and no reader of `detached` wakes.**
- **No state is shown that the path did not hold**, but the last, which is the step written.
- **Nothing of the state in between is painted**: `localFork` returns `void` and is synchronous, so
  both commits are in one task (inferred from the signature and the path, not run).
- Between the two commits `history.at(k + 1)` is `OUT_OF_BUFFER`: the branch has left.
- The instance is busy from the first transaction to the end of the call. A call made by an
  observer that the cut woke waits its turn and is presented after the write, on the state written;
  cancelable, it is discarded `STALE_PROPOSAL` (TL34, "Calls in flight"). `rewindTo`,
  `fastForward`, `trim` and `localFork` called by such an observer are `INSTANCE_BUSY`.
- No reaction runs between the two commits.
- **A reader of `instance.representation` behind a transformation, and a view, see one landing**:
  the end of the chain runs once, after the write (TL10, V6, V7). With no transformation the
  representation is the model, and its readers are observers of the model: two wakes. A view is
  given both batches (`view-engine.ts:151`) and settles once, when it is shown (`:173-185`); the
  flush of the projections was not read.
- A mirror fed by `container.subscribe` applies both batches and stands on the state written.

**Why two commits, and not one** (gap 1). Two facts of Crafter, read in `packages/crafter/src`, and
read again by the contradiction, which confirms both.

1. **The batch of a transaction is its net change**, computed once at the commit:
   `emit(beforeView, afterView)`, and the inverse the other way (`core.ts:1170-1178`). A single
   transaction that cuts and writes gives one batch from the state of `T` to the state written. The
   entry of the step written needs the batch from `k` to `k` + 1 and its inverse, which that
   transaction never computes. Taking the inverse from the batch the caller gave would put in the
   buffer a way back that the core did not compute: refused.
2. **An id removed inside a transaction stays taken until its commit** (`build.ts:252`: "id already
   exists"; the key is given back at `kill`, `core.ts:1188-1193` and `:1240-1245`; inside one
   `applyPatches`, a remove then an add of the same id is refused, `apply.ts:278`, `:352`). With lot
   3's key
   (`<origin>#<n>`), the authority's step for a proposal of this node names the same ids as the
   prediction it replaces. One transaction that removes the predicted row and adds the authority's
   is `BAD_PATCH` in the case a round meets most: a row created by a prediction, whose content the
   authority computed otherwise. Lot 5's contract already says it of `correct`
   (`TIME-TRAVEL-LOT5.md`, TL12: "Back and forward are two navigations, never one transaction").

**The precedent in `dev`.** A navigation is already more than one commit when an id comes back: a
walk ends its transaction before the entry that Crafter refuses and opens the next one with it
(`factory.ts:1541-1544`, `:1564`). The observers of `dev` already see the steps between of such a
walk.

**The rule: two commits, two notifications** (settled by the relay; nothing is added to Crafter).
Who is told of the state in between, read by the contradiction: the subscribers of `container`
(`read-container.ts:63`; `core.ts:1332`, `:1350`) and the observers of the model, of `stepId` and of
`history.tip` (`core.ts:1361-1366`), which read a real present: `stepId` is `k`, `history.tip` is
`k`, `detached` is `false`. Not the representation behind a transformation, not a view, and never
the screen.

**The sentence owed to the documentation**, and all that is owed: *`localFork(step, batch)` called
with a step below the tip notifies twice, once on step `step` as the head and once on the step
written; it is one synchronous call, so nothing is painted between the two.*

**The two other ways, not built**, neither in K1 nor in its hours; the figures are Opus's, inferred.

- **One notification, two commits: 9 to 13 hours.** A wake deferred in Crafter: the commits gather
  their batches and what changed, then wake once. 8 to 12 hours of Crafter, with its tests and its
  speed gate on the commit, and 1 hour of Ravioli. **It cannot be done without Crafter**: the wake
  is called in the commit (`core.ts:1332`) with nothing to defer it, a transaction opened during a
  wake is queued after it (`core.ts:599-601`), and a hold holds the subscribers only
  (`hold.ts:107`, `:147-153`). A relay in the facade's `subscribe` (2 to 3 hours) would hold the
  subscribers and leave the observers woken twice: it is not "one notification", and is not
  proposed.
- **One commit: 20 to 35 hours.** A lot of Crafter that frees an id at its removal inside a
  transaction and emits the batch of a part of a transaction, with its own speed gate.

**All or nothing.** A write fails when `applyPatches` refuses the patches (`BAD_PATCH`: f), when a
check of Crafter's commit refuses them (`REQUIRED_SLOT_VACATED`: f) or when an exclusion is broken
at the commit (`EXCLUSION_VIOLATED`). Its transaction is undone. When a cut
committed before it, **Ravioli puts the branch back**: the entries that left come back on the path
and the model walks forward to `T`, in one root transaction as a rule, with the tip on the step it
stands on at each commit. Then the end of the chain runs once, and the call throws the error of the
write. After it: the model, `stepId`, the path (the same entries, the same batches), the control
states, `lastProposal` and the journal are as before the call; **`container.batchId` is higher**, by
the cut and by the way back, and the observers woke for each; the counter of stale calls moved. A
cut that fails is a navigation that fails (TL10): the container is put back the same way. A put-back
that fails itself is a fault of the engine: the instance stays, attached, on the step it reached,
and the error is told by S16.

**Who wakes**, at each commit, once: the readers of the model that the patches concern; those of
`stepId`, of `history.tip` and of `history.length`; those of `controlStates` when they changed.

## c) Operation 4: `history.at(step)` *(p)*, and the calls kept

`instance.history.at(step: number): { stamp, calls, batch }`. A read of one step of the path.

- `stamp`: the stamp of the step (TL3): the value of the `/stamp` patch of its batch; while the step
  is held, the stamp in place.
- `calls`: the calls that made the step, in the order they were made: a frozen list of frozen
  `{ name, args }` (TL32, as written: `args` is a frozen list made by Ravioli, whose items are the
  values the caller gave, by reference). **Only the entries that were presented**: a call discarded
  at its turn is not in it (`:1622-1623`, `:1648-1660`). **`undefined`** when the buffer does not
  keep the calls; when the step was written by `localFork`; when a composition is among what made
  the step.
- `batch`: the buffer's own batch of the step: frozen under way 1 of g), typed read-only under way
  2. `undefined` while the step is held.

The object returned is frozen. `calls` and `batch` are the same objects at every read.

**Refusals**: `step` is not a non-negative safe integer: `INVALID_VALUE`. `step` is at or below
`history.oldest`, or above `history.tip`: `OUT_OF_BUFFER` (nothing is kept at the base).

It writes nothing, opens no transaction, wakes nobody; it is a plain read, not an observable. It is
allowed from the function of a computed, while the instance is busy, and **while it is detached**:
every entry of the path is read, above the position too.

**How the calls are kept.** The third class notes the entries that are presented, by an override of
`stepOnce` (which empties the note) and of `judged` (`:839`; `private` becomes `protected`), as lot
4's item 10 has it. The list is built and frozen in the root transaction of a step that stands and
kept on the entry, so it moves with `history.tip` in one wake; it leaves with the entry (`unpush`)
and comes back with it (`repush`). One call for a call of an action, by the application or by a
reaction; one per call for the calls that the reactions of a step made together.

**The function form.** The call of an action declared in the function form
(`addActions(({ actions }) => ({ ... }))`) is one call, under its own name and with its own
arguments. The actions it is handed, and calls to build its proposal, are not calls: they are not
presented. So `both`, which returns `compose(actions.setCount(7), actions.setTitle('h'))`, gives
`calls` equal to `[{ name: 'both', args: [] }]`. Only `instance.compose`, and the `compose` a
reaction is handed, make `calls` `undefined`.

## d) Operation 3: `history.trim(step)` *(p)*

`instance.history.trim(step: number): void`. The path forgets what is below `step`, and
`history.oldest` becomes `step`. On every history, open or not.

**Judged in this order; a refusal changes nothing.**

| # | Judgment | Code |
|---|---|---|
| 1 | Called from the function of a computed | `TRANSACTION_IN_COMPUTED` |
| 2 | **The instance is detached** | `DETACHED_READONLY`, the message naming `fastForward()` |
| 3 | The instance is busy | `INSTANCE_BUSY`, the message naming `trim` |
| 4 | `step` is not a non-negative safe integer | `INVALID_VALUE` |
| 5 | `step` is below `history.oldest` or above `history.tip` | `OUT_OF_BUFFER` |
| 6 | `step` is `history.oldest` | Nothing happens: no transaction, no wake |

Otherwise, in one root transaction of Ravioli that writes no node: the entries at or below `step`
leave the path and their batches are released; the base is `step`, with the control states recorded
for it and for the step before it (TL6). **Nothing else moves**: no batch leaves and
`container.batchId` does not move; the model, `stepId`, `epoch`, the control states, `lastProposal`,
the journal and the counter of stale calls are as before; no reaction runs and the end of the chain
does not run. **Who wakes**, once: the readers of `history.oldest` and of `history.length`.

**Judgment 2 is this contract's** (`PLUGIN-BOUNDARY.md` allowed `trim` up to the position of a
detached instance). Nothing changes while the instance travels, the length of its past included: it
is the rule of the travel (k), and `trim` does not end the travel. Attached, the position is the
tip: the instance never loses the step it stands on. **Its price is the plugin's**: a confirmation
received while the user travels cannot trim; the plugin keeps it and trims after `fastForward()`.
The plugin's P45 is written again on this rule (j).

On a stand-alone history the size goes on pushing the oldest step out, as today.

## e) `localFork(step, batches[])`, examined for lot 5b

`PLUGIN-BOUNDARY.md`, g): lot 5b's `correct` writes into time several times and asks the reactions
once (TL42). Is a `localFork` that takes a list enough, so that `correct` is a function of a plugin?

**It is enough for the writes, and not for the replay.**

- *The writes.* A list fits the shape of b): the cut, then one write per batch, each its own commit
  and its own entry, the reactions asked once after the last when one stamp at least names another
  origin. The put-back gains one move: back over the writes that stood, then the branch. About 2 to
  3 hours, with its tests. **Not built in K1**: a round made of one `localFork` per batch holds the
  guarantee, with the reactions asked at each arrival (TL44). **The second argument is kept free for
  it**: K1 refuses an array, `INVALID_VALUE`, and a test pins that refusal, so that lot 5b widens it
  on purpose.
- *The replay.* TL42 has `correct` present again, after its writes, the proposals of this node that
  waited, each **under the id it had**, with no reaction between them and no line in the journal.
  No operation of K1 examines a proposal under an id that is given, and K2's `present` refuses the
  instance's own origin, by an invariant of the core. So the replay asks for one of two things:
  `present` taking the node's own pending ids inside a correction, or a sixth operation. Both are
  temporal logic, so both are the core's (rule 1).

**So: `correct` cannot be a plugin function made of K1's operations.** If lot 5b keeps the replay,
G-core-3 is opened again for it, as `PLUGIN-BOUNDARY.md` foresaw. If lot 5b drops the replay, a list
of batches is all it needs: a prediction that waits is then taken off the screen by a correction
and comes back with the authority's answer, as in lot 5a. That is seen by the end user, and is
Daniel's to choose when lot 5b is opened. Nothing of K1 waits for it.

## f) What the core checks of a batch that is written

Asked by the brief: does the core check that the batch respects the type of the model, and should
it?

**It does, and it adds no check of its own.** The write is one call of Crafter's `applyPatches`, the
same that a navigation and a mirror go through (`apply.ts:110-456`). It refuses, whole, a path that
names no field (`:141`, `:363`), a value that is not of the type of its field (`:194-196`,
`:430-432`), a node of another model (`:209`, `:224`), an id that already exists (`build.ts:252`), a
required field left empty (`core.ts:1142-1143`), a node with no `$id` (`build.ts:247`). The
contradiction read each of these lines again. What it asks of a reference was not read, by either
reading. The code is `BAD_PATCH`, but for a required field left empty, which is a check of the
commit and has Crafter's code `REQUIRED_SLOT_VACATED`; nothing is written (AP4), and b) gives the
branch back.

**What it also checks**: the form of the batch and of its stamp (judgment 7); that the batch follows
(judgment 9); the exclusions between control states, on control states the core computes itself.

**What it does not check, and must not**: the condition of an acceptor, and the guard of an action.
A written step is no proposal: it has patches, and no mutation to give an acceptor. Examining it
would be running the action again, which is `present` (K2). **So a step written by a layer can hold
a state that no acceptor of the instance would have accepted**: a count below zero where the
acceptor refuses one. The type holds; the rules that the acceptors hold do not. It is the meaning of
`open`.

## g) The past cannot be modified: the freeze

> **DECIDED BY DANIEL (2026-12-30, through the relay): way 2, read-only types only. Nothing at run
> time, and no option of a check at run time.** So:
> - the batch handed out to listeners is typed read-only in depth, as the right column below says,
>   **the value of a patch included when it does not break the inference**; if it does, the type
>   test says which write is not refused, and this note is amended to say it. **Amended
>   (2026-12-30): it does.** A patch value is read today as its own type (`const n: number =
>   patch.value`); a read-only type for it would refuse that read. So the property `value` of a
>   patch is read-only (it cannot be replaced), and **a write inside a value (`value.label = …`)
>   is not refused**, said to Daniel. The type test `test/types/history-batch-read-only.ts` pins it;
>   an application that keeps received batches in a mutable `Batch[]` must now type that list
>   read-only. **2026-12-30, ruling `K1-MIRROR-RULING.md`, option A**: the listeners of `subscribe`
>   and `lastBatch` of every Crafter container hand out a `ReadonlyBatch` too, a mirror included;
> - one type test in `test/types`, written before the code, takes the place of KT1 to KT5; KT1's
>   file `test/history-batch-tamper.test.ts` (`6e20cf3`) leaves the branch, through RM Guard; the
>   helper `deepFrozen`, the freeze commit, the `lastBatch` getter, the measure lines 3a and 3d,
>   the arm Hf and the PC2 line 3 are not written;
> - **the documentation says, in one sentence: writing into a received batch past the types
>   corrupts the history, with no error.**
>
> **What follows "What follows is way 1" below is kept as the record of way 1; it is not to be
> coded.**

**The two ways.**

| | Way 1: the freeze at run time (this section, as written) | Way 2: read-only types only (the relay's proposal) |
|---|---|---|
| What is done | The buffer freezes each batch it receives, down to the leaves | The batch that the facade hands out is typed read-only in depth: the batch, its `patches` and `inverse`, each patch and its value. `ReadContainer.lastBatch` and the listener of `subscribe` (`read-container.ts:18`, `:22`), `history.at(step).batch`. **Nothing at run time** |
| What holds | No listener can change what `rewindTo` and `fastForward` apply | A listener written in TypeScript that writes into a batch does not compile. One that writes on purpose (a cast, plain JavaScript) changes the past: the hole of `dev` stays, by Daniel's word on a plugin that is badly coded |
| Its tests | KT1 (written), KT2, KT3, KT4, and the pin KT5 | One type test in `test/types`: a `@ts-expect-error` line for each write (`batch.patches.length = 0`, `batch.patches.push(...)`, `batch.inverse[0].value = ...`, a write in a patch value). KT1 to KT5 are withdrawn; KT1's file, committed as `6e20cf3`, leaves |
| Its cost | Every step of a history: forecast 1.03 to 1.09 (below) | None at run time. No measure line |
| Hours | 1.5 to 2.5, and the lines 3a, 3b, 3d of the sitting | About 1 to 2 |
| What it changes in k) | Safety 2 as written | Safety 2 reads "by the types"; one line more in "What a layer can still break": write into a batch it was given, past the types |

**Was not read, for way 2; answered (2026-12-30)**: Crafter's `applyBatch` did not take a batch
typed read-only. Its types changed in `packages/crafter/src`, none at run time: `applyBatch` and
`applyPatches` take a `ReadonlyBatch` or `ReadonlyPatch`es, and `subscribe` and `lastBatch` hand
out a `ReadonlyBatch`, so a mirror does not give the batch it received back as writable.

**What follows is way 1 (not chosen; kept as the record).**

**The hole, confirmed.** `test/history-batch-tamper.test.ts` (commit `6325f9f`, cherry-picked here
as `6e20cf3`): on PC2, four of its five tests fail on `dev`. The buffer keeps each batch by
reference (`history.ts:225`); `container.subscribe` hands that object to every listener
(`read-container.ts:63`); a listener that writes `batch.inverse` or `batch.patches` changes what
`rewindTo` and `fastForward` apply.

**The fix, at the source.** The buffer freezes each batch it receives, in `received`
(`history.ts:219`), before anything else. Its listener is the first of the container (`:82`;
registered at `factory.ts:615`, before the views at `:706`), so every other listener is given the
batch frozen.

- **What is frozen**: the batch; its `patches` and its `inverse`; each patch; and, in each patch,
  every object and array it holds (`value`, `order`), **down to the leaves**. A patch value is built
  new by Crafter for each batch (`emit.ts:269-280`), so the batch owns it.
- **Where the walk stops**: at an object that is already frozen. Before the buffer's listener only
  Crafter can have frozen a part of a batch, and what it freezes it freezes whole: the state of a
  `custom` field (`leaf.ts:140-146`), the value of a `frozen` field (`leaf.ts:44`,
  `freezeScanned`), the stamp among them (`stamp.ts:35`). Crafter's own walk does not stop at a
  frozen object (`leaf.ts:107-109`: "the caller may have frozen the top only"), and that is why the
  buffer's may: a value an application froze at the top only is frozen whole by Crafter before it
  reaches a batch. **The stop is safe by this reading, and is tested** on a `frozen` field that
  holds a nested value, a `custom` field, a `date` field and a `map` field, which the test board
  has not (j, KT2).
- **Every batch of an instance whose history is on**: a step, a landing, a fork, a navigation, a
  cut. One rule, one test. A navigation batch is not kept, and is frozen all the same: a later
  listener cannot be lied to by an earlier one.
- **A second door, confirmed by a second reading and not reproduced by a run**:
  `instance.container.lastBatch` (`read-container.ts:59`). With `alwaysEmit: true`, the batch of a
  held step is readable there from its commit (`core.ts:1180`, called by `hold.ts:95`); the
  observers wake then (`hold.ts:153`), before its release hands the batch to the buffer
  (`hold.ts:367-374`). An observer woken by the held step can write into it. **Fix**: with the history on, the facade's
  `lastBatch` freezes what it returns, by the same function. One getter, off every step. A test
  first (j, KT4); if it does not reproduce, the getter is not written.
- **What the core holds of a caller's object**: of a batch given to `localFork`, the values of its
  patches of `frozen` fields, the stamp among them, and nothing else (b). Crafter deep-freezes them
  in place at the write, so the caller cannot write into them afterwards. The batch itself, its
  lists and its patches are not kept. `history.at(step).batch` is the buffer's own, frozen here.
- **What is not frozen deep, said**: the arguments of a call kept with a step (`calls[i].args[j]`)
  are the caller's own values, by reference (TL32). No navigation reads them: the states of the past
  do not depend on them. An application that writes later into an object it gave as an argument
  changes what `history.at` shows of that call. Freezing the caller's object would break an
  application that uses it again; copying it costs every step.
- **An instance whose history is off keeps no batch and freezes none.**

**Its cost.** On every step of a history. `Object.freeze` allocates nothing. For a step that writes
one root field: the batch, two lists, four patches (the field and the stamp, each way): **seven
calls**. The value of the stamp, each way: one test when the patch carries Crafter's own frozen
object, two calls more otherwise (`leafWire` was not read). For a step that adds a node: one call
more per object of its wire form, each way. **Forecast, made before any figure: 0.15 to 0.40 µs on a
step of 4.40 µs, a ratio of 1.03 to 1.09.** Near its bound, and said. The thresholds are in l),
lines 3a to 3c.

**Two things the forecast does not hold.**

- **A large batch.** On a stand-alone history a `restore` or a `reset` gives a batch of the whole
  model, so the walk of the freeze is as long as the model. It is one call, not a step. It is
  measured at 50 000 nodes and printed, with no verdict (l, line 3d).
- **The shapes.** A batch that is frozen and one that is not are read at the same sites when an
  instance with a history and one without live side by side. Arm M covers it (l, line 2).

**The order.** The test is committed (`6e20cf3`). The fix is the first code commit of K1, alone, so
that it can go to `dev` by itself. **Not before Daniel's answer.**

## h) The gate of a detached instance at the turn of every entry: not due

`PLUGIN-BOUNDARY.md`, c), hole 2, asked for the read-only gate in `whyNot` (`:1596`), for every
entry, by the classes that have a history. It was inferred. The trial `history-detached-queue`
(commit `c730fe7`, three tests) is green three times out of three on PC2 on `dev`, and its author
found no path.

**Ruling: the gate in `whyNot` is not built. The reading of the code gives the reason.**

An entry reaches its turn by `drain` only. In `dev`, whenever `drain` takes an entry, the instance
stands on its head:

1. **A navigation begins only at rest**: `moveTo` refuses unless `phase` is idle and nothing is
   parked (`:1484`). `drain` gives the idle phase back only with the queue empty or the instance
   parked (`:1061-1081`, `:1096-1119`). So when an instance becomes detached, nothing waits.
2. **While it is detached, nothing enters the queue.** A call throws at its head (`:2244-2255`).
   The proposal of an asynchronous action that resolves then is rejected in `submit` (`:2259`):
   the instance is idle there, since a navigation is synchronous and nothing else runs on a detached
   instance.
3. **A call queued during a navigation was made at the head.** An observer that a navigation step
   woke calls while `phase` is busy; the gate at the call lets it through only when that step landed
   on the tip (`:2246`), which is then the last step of the walk. `navigate` takes it after the walk
   (`:1532-1533`), on the head.
4. **A step held, a chain that waits, a parked step: the instance is busy**, and a navigation is
   refused (`:1484`).

**K1 opens no new path**: `localFork` and `trim` are refused while detached, and neither ever leaves
the instance detached (b, d). `history.at` is a read. The cuts between of a `localFork`, where an
id comes back, keep the head on the step they stand on, as those of a walk do: `past()` is `false`
at each. **The contradiction read the four points again and accepts the ruling**: G-K1-queue and
KT39 are enough.

**Why not build it anyway.** A test in `whyNot` is a line on the step of every instance whose
history is on, on a measure that is over its bound, for a path that does not exist. A branch that no
test can reach is not written.

**What is due in its place.**

- **The invariant, written**: *an entry is taken from the queue only while the instance stands on
  its head.*
- **The trial is kept as a guard**: `c730fe7` is cherry-picked by the test author, and gains the
  cases of K1 (j, KT39 to KT41).
- **A guard on the diff (G-K1-queue)**: K1 adds no site that puts an entry in the queue or takes one
  from it, but the end of `localFork`, which takes what waited as `navigate` does (`:1532-1533`),
  on the head by construction.
- **Owed to K2's contract**: the entries that `present` makes go through `submit`, so that its
  gate (`:2259`) judges an asynchronous one that resolves while the instance is detached. Opus's
  case (a presented `slow()`, then `rewindTo(0)`) is K2's, and is closed there by that sentence,
  with its test.

## i) What changes in `src`, and the guards

**The freeze** (first commit, alone; **PENDING DANIEL**, g): `history.ts`, `received`; one function
that freezes a batch. `read-container.ts`: the `lastBatch` getter when the history is on, if KT4
reproduces. Under way 2 of g), in its place: the types of `read-container.ts:18` and `:22` and of
`history.at`, and no line at run time.

**In `Engine`, off every step**: the object form of `history` in the constructor (`:594-600`;
`historySize` in `history.ts`); `localFork`, which throws `HISTORY_DISABLED` as `fork` does
(`:1468`); the types `CreateOptions` and `RavioliInstance`. `private` becomes `protected` on what
`TimedEngine`'s cut reuses of the navigation (`walk`, `navigationStep`, `:1537-1545`, or what the
coder takes of them) and on what the third class reads or overrides (`judged`; `whyNot` is not
among them), and on nothing else.

**In `TimedEngine`, off every step**: `localFork` throws `INVALID_VALUE`. **And the engine part of
the cut**: one `protected` method, `cutTo(step)` *(p)*, beside `fork` (`:2176`) and `forkHere`
(`:2194`). It is the cut of b) and its put-back: the transactions, the control states, `stepId`,
the entries that leave with the tip, the counter of stale calls. It judges nothing, reads neither
`open` nor a batch, runs no reaction and does not run the end of the chain: its caller does. **No
step path reaches it, and in K1 `localFork` of the third class is its only caller.** It is placed
there, and not in the third class, so that `fork(step)` called at the head, if Daniel asks for it,
is "`cutTo(step)`, then `forkHere`" on any history, open or not (gap 2).

**In the third class**: the note of the calls (`stepOnce`, `judged`); `localFork`, both forms: the
judgments, the call of `cutTo`, the write, the call of the put-back when the write fails, and the
arrival (`arrive` is called, not changed, as `forkHere` calls it, `:2240`); the four refusals of an
open history (`restore`, `reset`, `fork`, `composeCall`); the message of the gate (`readOnlyPast`).

**In `history.ts`**: an entry may keep its calls; `at` and `trim` on the view; a size that never
pushes out (`Infinity`: `add`, `:139`, needs no test more); the cut and its put-back, which move the
tip with the position and do not report `detached`. `errors.ts`: `BATCH_GAP` among the codes Ravioli
raises. `index.ts`: no new export but types.

**What must not change.** No line of `packages/crafter/src` nor of `packages/projections/src`. In
`Engine`, no line of a step path, added or changed, but a `private` that becomes `protected` (the
list of G4-off-1). In `TimedEngine` and `Timeline`, what a step of a stand-alone instance runs gains
the freeze in `received`, and nothing else; under way 2 of g) it gains no line at all. `cutTo` is
on no step path.

**The guards.**

- **G-K1-off-1**: G4-off-1, read on K1's diff against `ff4c268`. Allowed to become `protected` in
  `Engine`, besides those of i): `def`, `queue`, `standing`, `drain`, `present`, `evaluate`, `judged`,
  `makeTimeline`.
- **G-K1-on-0**: on the diff, a step of a stand-alone instance gains the freeze and no other line
  (**PENDING DANIEL**: under way 2 of g), no line). It also reads that no step path of `TimedEngine`
  calls `cutTo`.
- **G-K1-queue**: above (h).
- **G-K1-read-only**: every member that K1 adds to the instance or to `history` and that is not a
  plain read answers `DETACHED_READONLY` while detached; a test lists the members of both objects
  and fails on one that no test of j), group 5, names.
- **G-core-1** (`PLUGIN-BOUNDARY.md`): the exported names, the members of the instance and of
  `history`, the keys of `CreateOptions` and the error codes hold none of: `predicts`, `confirm`,
  `confirmed`, `provisional`, `pending`, `PendingProposal`, `compareTo`, `DUPLICATE_ACTION`,
  `snapshot`, `correct`, `trajectory`.

## j) The tests

A test author who is not the coder, and who does not read `src`. One commit of tests alone, before
any code, nothing run on the Mac. Where a test file and this contract differ, the contract is right.
The rigs are `test/history-rig.ts`, `test/r5-rig.ts` and `test/awaited-rig.ts`, as they are on
`spec/time-travel-lot4`; the board is `r5-rig`'s (`count`, `title`, `note`, `todos`; `setCount`,
`setTitle`, `setNote`, `addTodo`).

**The rule of the rig** (`LOT4-TESTS-HELD.md`): a reaction declared in the object form is declared
`runOnInit: false`, unless the test says it runs at creation.

**How a call is written here.** `setCount(1)`, `f.setCount(1)` and `t.setCount(5)` in this section
are short for `f.actions.setCount(1)` and `t.actions.setCount(5)`, awaited. "The batch of" a call
is what `stepOf(t, t => t.actions.setCount(5))` returns. `copy` is the rig's JSON copy.

**Two instances with no `origin` have the same origin** (`'o'`, `:602`), and every instance has the
same stamp at step 0. So two instances with no `origin` that make the same first call have the same
stamp at step 1, and the batch of the second step of one follows step 1 of the other. A batch of
another origin follows a step of `f` only at step 0, or after a step that `f` took from that same
instance.

**Waiting for Daniel** (g): KT1 to KT5, the helper `deepFrozen` and the measure of the freeze are
left aside by the test author until the answer. Nothing else in this section depends on the freeze.

**The rig, edited first** (`test/history-rig.ts`):

- `pred` becomes `open(options, base, input)`: `build(base, input, { history: { open: true }, ...options })`.
- `twin` loses `checkProposals`: `{ history: true, ...options }`.
- New: `keeps(options, base, input)`: `{ history: { calls: true }, ...options }`.
- `quiet` and `pendingOf` leave: `still` is what a refusal is checked with. (`quiet as silence`,
  imported from `r5-rig`, is another function and stays.)
- New: `sees(f)`: an `autorun` of `f.container` that reads `f.stepId`, `f.history.tip`,
  `f.detached`, `getSnapshot(f.model)` and pushes the four in a list at each run; it returns
  `{ seen, stop }`. Its first entry is the state at the call of `sees`.
- New, **PENDING DANIEL** (g): `deepFrozen(value)`: true when `value` and every object and array
  reachable from it by own enumerable keys is frozen.

### The 68 tests of lot 4 (commits `fede040`, `e9c508e`)

68 declarations, not 67: `history-local-fork.test.ts` has 27 (P40, an `it.each` of two cases, was
missed), `history-pending.test.ts` 25, `history-compare.test.ts` 12, `history-view-predict.test.ts`
4. Sorted on the bodies of the first two files, on the titles of the two others.

| Where | Count | Which |
|---|---|---|
| **The core, edited** | **34** | `history-local-fork`: 25 (all but P38 and P42). `history-pending`: 9 (P1 twice, P2, P4, P5, P13, P14, P16, P18) |
| **The plugin**, with P1's lot | **29** | `history-local-fork`: P42. `history-pending`: 16 (P3, P6, P7 (a) to (e), P8, P9, P10 twice, P11, P12, P15, P45 twice). `history-compare`: 12 |
| **Held** | **4** | `history-view-predict` |
| **Withdrawn** | **1** | P38 |

**Everywhere in what stays in the core:**

- `pred(` becomes `open(`; a message that names `predicts` names `open`;
- `quiet(run, call)` becomes `still(run, call)`;
- `f.rewindTo(k)` followed by `f.localFork(x)` becomes `f.localFork(k, x)`: the `rewindTo` goes, and
  so does an assertion that stood between the two calls; what was placed between them to observe
  the call (`batchesOf`, readers) is placed before it;
- `f.localFork(x)` at the tip becomes `f.localFork(f.history.tip, x)`; `f.localFork()` at the tip
  becomes `f.localFork(f.history.tip)`;
- every read of `pending`, `provisional` and `history.confirmed`, every call of `confirm` **and
  every call of `history.compareTo`** is taken out, with the assertion it served; the helper `ns`
  goes; in a list of readers, the reader goes and its count goes from the list expected.

The edits of `LOT4-TESTS-HELD.md` ("Written already, and to edit") and the two corrections of Opus's
second report on the sync are applied first.

**A test that is kept keeps its P number in its title.** Four are also a KT below, and are written
once, under both numbers: P1's two tests are KT6 and KT7, P16 is KT9, P36's second test is KT48.

**`history-local-fork.test.ts`, test by test.** What is not said is "as written, with the rules
above".

- **P27, first test** (from a computed; from an observer a step woke): as written.
- **P27, second test** (a step is held): **on `open({}, boardBase().addStepReaction(persist(writes)))`,
  not on `twin`.** On a history that is not open, judgment 2 answers `INVALID_VALUE` before the
  instance is seen busy. `f.localFork(f.history.tip)`: `INSTANCE_BUSY`, the message naming
  `localFork`. The title loses "on a stand-alone instance". It is the held-step case that
  `LOT4-TESTS-HELD.md` asked to add to P27. The detached case is KT33.
- **P27, third test** (what is no batch of a step): as written; the tip is 0.
- **P28, first test**: on `twin()`, five steps, the head at 5: `f.localFork(2)` and
  `f.localFork(2, b)` are `INVALID_VALUE`, the message naming `open`, checked by `still`. Then
  `f.rewindTo(2)`, and the same two calls give the same answer: judgment 2 comes before judgment 4.
  The lines on `fastForward()` and `fork()` go.
- **P28, second test**: written again. `open()`, five steps, `f.history.trim(3)`: `f.localFork(2)`
  is `OUT_OF_BUFFER`, checked by `still`; `f.localFork(3)`, on `history.oldest` itself, returns, and
  then `history.tip` is 3 and `history.length` is 0.
- **P29** (the cut): `const s = await counts(f, 5)`; the `confirm(1)` and the `rewindTo(3)` go. The
  readers are six, in this order: `f.detached`, `f.history.tip`, `f.history.length`, `f.stepId`,
  `f.epoch`, `f.model.count`. Then `f.localFork(3)`. After it:
  - `f.detached` is `false`; `[f.history.tip, f.history.length]` is `[3, 3]`; `[f.stepId, f.epoch]`
    is `[3, 0]`; the snapshot of the model equals `s[3]`;
  - `kept` has one batch, whose `id` is `f.history.lastStepBatch`; `f.container.batchId` is no
    longer `id`; `f.lastProposal` is `p` itself;
  - the readers ran `[1, 2, 2, 2, 1, 2]` times: **the reader of `detached` zero times more**, that
    of `epoch` zero times more, each of the four others once more;
  - **`c.calls.n` is `transformed + 1`**: the end of the chain ran once;
  - `f.fastForward(4)` and `f.history.at(4)` are `OUT_OF_BUFFER`;
  - then `setCount(9)`: `f.stepId` is 4, and the stamp has `n` 6 and `on` `{ epoch: 0, step: 3 }`.
- **P30**: on `open()` only; the loop over two instances becomes one instance.
- **P31, first test**: the lines on `pending`, `provisional` and `confirmed` go, and the last three
  lines (`confirm`, `provisional`, `compareTo`) go.
- **P34**: the `compareTo` line goes. `const kept = batchesOf(f.container)`, then
  `f.localFork(0, b)`: **`kept` has two batches, not one** (the cut, then the write).
- **P35 (a) to (g)**: each `f.localFork(x)` is `f.localFork(f.history.tip, x)`. The `describe` is
  titled "the batch must follow the step given".
- **P36, first test** (the put-back): no `rewindTo`. Before the call, keep
  `[2, 3, 4, 5].map(k => f.history.at(k).batch)` and the snapshot. `thrown(() => f.localFork(1, b))`
  has the code `BAD_PATCH`. After it: the snapshot is the same, `f.stepId` and `f.history.tip` are
  5, and `f.history.at(k).batch` is the same object as before for each `k`. `container.batchId` is
  not compared, and `still` is not used: the cut and the way back each left a batch. The
  `fastForward()` and the line on `pending` go.
- **P36, second test**: KT48.
- **P37**: `f.localFork(0, b)` both times. The second is the cut and the write of a row of the same
  id (b, fact 2).
- **P38: withdrawn.** It writes on `twin()`, which judgment 2 refuses. What it pinned of a
  stand-alone instance is in P2 and in P28's first test.
- **P39**: on `open()` the message contains `fastForward()`, does not contain `localFork` and does
  not contain `fork()`. The part on `twin()` stays as written.
- **P40** (both cases): `f.localFork(f.history.tip, b)`; the tip is 0. Cancelable: the line on
  `pending` goes. Not cancelable: `f.stepId` is 2 and `f.history.at(2).stamp.on` equals
  `{ epoch: 0, step: 1 }`.
- **P41**, in full: `setCount(1)`, `same`; `f.localFork(0, b)`, `same`; `setCount(2)`, `same`;
  `f.localFork(1)`, `same`. Both `rewindTo`, the `same(f, m)` that followed each, and the `confirm`
  with its `same`, go.
- **P42**: the plugin's; the round by hand needs `confirm`.
- **P43**: the readers are six: `f.stepId`, `f.history.tip`, `f.history.length`, `f.controlStates`,
  `f.detached`, `f.model.title`; they ran `[2, 2, 2, 1, 1, 1]` times.

**`history-pending.test.ts`: the nine of the core**, moved to `history-open.test.ts` (P1, P2, P14,
P16) and to `history-at.test.ts` (P4, P5, P13, P18). **An item of `pending` had the keys `actions`,
`from`, `id`, `on` and `proposal`, and no `calls`.** Where a test read an item, it reads
`f.history.at(step)`: `stamp.origin` and `stamp.n` for `id.origin` and `id.n`, `stamp.on` and
`stamp.from` for `on` and `from`, and `calls` in the place of `actions` and `proposal` together. The
helpers `frozen`, `frozenItem`, `declared`, `stands` and `given` leave the core.

- **P1, both tests**: replaced by KT6 and KT7. `predicts` and `provisional` are no options.
- **P2**: history off: `off.history` is `undefined` and `off.localFork(0)` throws
  `HISTORY_DISABLED`. On `twin()`, two steps: `f.localFork(0)` and `f.localFork(0, b)`, `b` being
  any batch of a step, are `INVALID_VALUE` naming `open`, by `still`.
- **P4**: on `open()`, `setCount(1)`. `const e = f.history.at(1)`: its keys are `batch`, `calls`,
  `stamp`; `e.stamp` equals `stampOf(f)`; `e.stamp.origin` and `e.stamp.n` are those of
  `f.lastProposal.proposalId`; `e.calls` equals `[{ name: 'setCount', args: [1] }]`; `e`, `e.calls`,
  `e.calls[0]` and `e.calls[0].args` are frozen; `f.history.at(1).calls` is `e.calls` itself.
- **P5**: after `never()` and after `setCount(0)`, `f.history.tip` is 0. After `setCount(1)` it is
  1, and `f.history.at(1).stamp.n` is 3.
- **P13**: the `confirm(1)` and the reader go; `read()` loses `confirmed`. After the refused
  `setCount(7)`: `read()` equals `before`, `kept` is empty, `f.history.at(2)` is `OUT_OF_BUFFER`.
  After `setCount(2)`: `f.history.at(2).stamp.n` is 2.
- **P14**: `open({}, base())` against `twin({}, base())`. **Seven calls: the `compose` goes from the
  list**, an open history refuses it. The line on `confirmed` goes.
- **P16**: KT9.
- **P18**: after the two steps, `f.history.tip` is 2; `f.history.at(2).stamp.on` equals
  `{ epoch: 0, step: 1 }`; `f.history.at(2).calls` equals `[{ name: 'slow', args: [] }]`;
  `f.history.at(1).calls` equals `[{ name: 'setCount', args: [1] }]`.

**What goes to the plugin, and why it is not the core's.**

- **P7 (a) to (e)** check the copies of the proposal that `pending` kept (`isnt`), and the names of
  the handed actions. The core keeps neither: it keeps the calls. (b), (c) and (d) call
  `f.compose(...)`, which an open history refuses (a, sentence 5). They go to the plugin, or are
  withdrawn with TL32's form of a proposal: the plugin's contract says. What the core owes of the
  function form is KT18's second test.
- **P45, both tests, are written again by the plugin** on d), judgment 2: a confirmation received
  while the instance is detached trims nothing; the plugin keeps it and trims after `fastForward()`.
- P3, P6, P8 to P12, P15, P42 and `history-compare`: they read `pending`, `provisional`,
  `confirmed`, `confirm` or `compareTo`, which the core has not.

**The two other files.**

| File | Tests | Where, and what changes |
|---|---|---|
| `history-view-predict.test.ts` | 4 | **Held**: read again with `TIME-TRAVEL-VIEWS.md`, TV30 to TV33, after this contract's contradiction. What is known: `confirm` leaves TV-T64; a cut feeds the views, as a navigation does; TV-T66 has one landing, not two |
| `test/types/history-predict.ts` | P44 | **Core**, written again: the type of `history.at(step)`; `localFork(step, batch?)`; the object form of `history`. `confirm`, `pending`, `provisional`, `compareTo` and `PendingProposal` do not exist: one `@ts-expect-error` line each. It asserts nothing on whether `history.at(step).batch` can be written: that is g)'s, PENDING DANIEL |

**To write, from `LOT4-TESTS-HELD.md`, with the edits above**: P17 (read by `history.at(step).calls`
and `stamp.from`), P32 (four cases), P46 (one step, `calls` holds the two calls, `stamp.from` is
`'reaction'`). The case to add to P27 is its second test, as edited above; those of P10 and P25 go
with their tests.

### The new tests, in the order to write them

Each title starts with its number and the section it pins. **A test is red before the code, unless
it is marked "(a pin, green)"**: a pin passes on `dev` (`ff4c268`) as it is written, and must stay
green. The pins: KT5; the second half of KT8; KT14; KT28 to KT31, KT34 and KT35 on `hist(true)`.
**A pin has an `it` of its own**, apart from a red case of the same number, so that it is green by
itself.

**1. The past cannot be modified** (g). File `history-batch-tamper.test.ts`, which holds KT1.
**PENDING DANIEL: runtime freeze, or read-only types only. KT1 to KT5 are not written until he
answers.** Under way 2 of g), KT1 to KT5 are withdrawn, and one type test takes their place (g).
KT5 is a pin that is green under both ways; it has no object under way 2.

- **KT1** (written, 5 tests; 4 red on `dev`): a subscriber that writes into the batch it receives.
- **KT2**, first test: on `hist(true)`, a subscriber keeps every batch of: `setCount(1)`,
  `addTodo('d')`, `rewindTo(0)`, `fastForward()`, `fork()`. `deepFrozen` is true of each.
- **KT2**, second test (where the walk stops): a base of the test's own, whose model has, beside a
  `count`, **four fields**: a `frozen` field that holds a nested value (`{ a: { b: [1] } }`), a
  `custom` field, a `date` field and a `map` field, declared as `packages/crafter/spec/API.md` gives
  them; one acceptor and one action for each, which replaces its value. On `hist(true, base, input)`
  a subscriber keeps every batch. One step per field, then `rewindTo(0)` and `fastForward()`:
  `deepFrozen` is true of each batch. **Then one step more per field writes it again**: none
  throws, the snapshot shows the four new values, and `rewindTo(0)` gives the snapshot of step 0.
- **KT3**: on `open()`, the same as KT2's first test for a step, a cut and a write.
- **KT4** (the second door): `hist` with `true`, a base whose awaited reaction holds the step of
  `setTitle` (`persist`, as `history-detached-queue` builds it), and the option `alwaysEmit: true`.
  An `autorun` that reads `f.model.title` tries, at the run the held step wakes,
  `f.container.lastBatch.inverse.length = 0` in a `try`. After the release and `f.rewindTo(0)`, the
  snapshot is that of step 0. And at rest `deepFrozen(f.container.lastBatch)`.
- **KT5** (a pin, green): on an instance whose history is off, `Object.isFrozen` of a batch is
  `false`.

**2. The settings** (a). File `history-open.test.ts`.

- **KT6**: `it.each`: `create` throws `INVALID_VALUE`, the message containing the word: `{ size: 0 }`
  `size`; `{ size: true }` `size`; `{ size: 1.5 }` `size`; `{ calls: 1 }` `calls`; `{ open: 'yes' }`
  `open`; `{ keep: 3 }` `keep`; `{ open: true, size: 8 }` `size`; `{ open: true, calls: false }`
  `calls`; `[]` and `null` (any message).
- **KT7**: created, and what they read: `{}`: `size` 256; `{ size: 4 }`: 4; `{ calls: true }`: 256;
  `{ open: true }`: `Infinity`; `{ open: true, calls: true }`: created; `{ open: true }` with no
  `checkProposals`: created.
- **KT8**: an open history is never pushed out: `open()`, 300 steps: `history.oldest` is 0,
  `history.length` is 300, `rewindTo(0)` gives the snapshot of step 0. In an `it` of its own, on
  `hist(4)`, 6 steps: `oldest` is 2 (a pin, green).
- **KT9** (P16, kept): `restore`, `reset`, `fork()` and `compose` on `open()`: `INVALID_VALUE`
  naming `open`; the function given to `compose` did not run; `still`.

**3. `history.at` and the calls** (c). File `history-at.test.ts`.

- **KT10**: `keeps()`, `setCount(1)`: `at(1)` has exactly the keys `batch`, `calls`, `stamp`;
  `calls` equals `[{ name: 'setCount', args: [1] }]`; the object, `calls`, `calls[0]` and its `args`
  are frozen; `batch` is the batch a subscriber was given; two reads give the same `calls` and the
  same `batch`.
- **KT11**: `hist(true)`: `at(1).calls` is `undefined`; `stamp` and `batch` are there.
- **KT12**: refusals on `keeps()` after 2 steps: `at(0)`, `at(3)`: `OUT_OF_BUFFER`; `at(-1)`,
  `at(1.5)`, `at('1')`, `at()`: `INVALID_VALUE`.
- **KT13**: a plain read: a `computed` of `f.container` that calls `at(1)` does not run again at a
  later step; it is allowed in an observer a step woke; and while detached, `at(2)` from step 0
  returns.
- **KT14** (a pin, green): on `hist(true)`, what makes no step keeps nothing: after `never()`, a
  rejected proposal, and after `blocked()`, a call whose guard says no (the test catches what the
  call throws or rejects with, and does not assert on it), `history.tip` is 0.
- **KT15**: a call discarded at its turn is not in `calls`: a base with two reactions after
  `setCount`, one calling `setTitle('r')`, one calling a guarded action whose guard says no on that
  state: `at(2).calls` equals `[{ name: 'setTitle', args: ['r'] }]`.
- **KT16**: a held step: `batch` is `undefined` and `calls` is there while it is held; after the
  release `batch` is there; after an undo `at(step)` is `OUT_OF_BUFFER`.
- **KT17**: on `keeps()`, a step refused at its commit (an exclusion, as P13 makes it) leaves no
  entry: `OUT_OF_BUFFER`, and the next step has the calls of its own call only.
- **KT18**, first test: on `keeps()`, a step made by `f.compose(...)`: `calls` is `undefined`.
- **KT18**, second test (the function form): on `keeps({}, base)`, the base being
  `boardBase().addActions(({ actions }) => ({ both: () => compose(actions.setCount(7), actions.setTitle('h')) }))`
  with `compose` imported from `./rig`, as P7 declared it. After `f.actions.both()`:
  `f.history.at(1).calls` equals `[{ name: 'both', args: [] }]`, and the count is 7 and the title
  `'h'`.
- **KT19**: on `open()`, a step written by `localFork(tip, b)`: `calls` is `undefined`, `stamp`
  equals the stamp of `b`.
- **KT20**: the arguments are the caller's: `setNote` called with an object `o` (through an action
  of the test's base that takes one): `at(1).calls[0].args[0]` is `o` itself, not frozen.

**4. `trim`** (d). File `history-trim.test.ts`.

- **KT21**: `hist(true)`, 5 steps, `trim(3)`: `oldest` 3, `length` 2, `tip` 5; `rewindTo(3)`
  gives the snapshot of step 3; `rewindTo(2)` is `OUT_OF_BUFFER`; `at(3)` is `OUT_OF_BUFFER`,
  `at(4)` returns.
- **KT22**: nothing else moves: `container.batchId`, the snapshot, `stepId`, `epoch`,
  `lastProposal` (the same object), the journal; no subscriber was called; a counted reaction did
  not run.
- **KT23**: who wakes, once: one reader of `oldest`, one of `length`; a reader of `tip`, of
  `stepId` and of the model: not at all.
- **KT24**: refusals, `still`: from a `computed`: `TRANSACTION_IN_COMPUTED`; from an observer a step
  woke: `INSTANCE_BUSY`; while a step is held: `INSTANCE_BUSY`; `trim(-1)`, `trim(1.5)`, `trim()`:
  `INVALID_VALUE`; `trim(6)` at tip 5: `OUT_OF_BUFFER`; after `trim(3)`, `trim(2)`: `OUT_OF_BUFFER`.
- **KT25**: `trim(oldest)` does nothing: no reader runs.
- **KT26**: `trim(tip)`: `length` 0; the next step is `tip` + 1 and can be rewound to `tip`.
- **KT27**: on `open()`: the same as KT21.

**5. The past is read-only** (k). File `history-read-only.test.ts`. Each case on `hist(true)` and,
where the member exists, on `open()`; three steps, then `rewindTo(1)`; each refusal checked by
`still`. **On `hist(true)`, KT28 to KT31, KT34 and KT35 are pins, green; on `open()` the same cases
are red until the class exists.** One `it` for each kind of instance.

- **KT28**: an action: `DETACHED_READONLY`, thrown at the call; its function did not run.
- **KT29**: `compose` (on `hist(true)`): `DETACHED_READONLY`; its function did not run.
- **KT30**: an asynchronous action called at the head, resolved while detached: its promise rejects
  `DETACHED_READONLY`; no record; after `fastForward()` nothing of it is presented.
- **KT31**: `restore` and `reset` (on `hist(true)`): `DETACHED_READONLY`.
- **KT32**: `trim(1)`, `trim(0)`: `DETACHED_READONLY`.
- **KT33**: on `open()`: `localFork(1)`, `localFork(1, b)`, `localFork(3)`: `DETACHED_READONLY`, the
  message containing `fastForward()` and not `localFork`.
- **KT34**: no reaction runs: a base with a counted reaction whose `when` is always true: its count
  does not move across `rewindTo(1)`, `fastForward(2)`, `fastForward()`.
- **KT35**: a reaction that keeps `actions` and calls later: called while detached, the call throws
  `DETACHED_READONLY`.

**6. `localFork`, the observer** (b). File `history-local-fork.test.ts`, after the edited tests.

- **KT36** (the cut): `open()`, 3 steps, `s = sees(f)`, `f.localFork(1)`. `s.seen` gained exactly
  one entry: `stepId` 1, `tip` 1, `detached` false, the snapshot of step 1. One batch left. A reader
  of `f.detached` alone ran zero times more.
- **KT37** (the cut and the write). **The setup, which KT38 to KT40, KT42 and KT44 take again**:
  `t = twin()` and `f = open()`, neither with an `origin`; both make `setCount(1)` as their first
  step, so step 1 has the same stamp on both; `b` is the batch of `t.setTitle('a')`, the second
  step of `t`; `f` makes `setCount(7)` then `setCount(8)` and stands at the head 3. Then
  `s = sees(f)` and `f.localFork(1, b)`. `s.seen` gained exactly two entries: (1, 1, false, the
  snapshot of step 1), then (2, 2, false, the snapshot of `t`). Two batches left; a reader of
  `f.detached` ran zero times more; `f.history.at(2).stamp` equals the stamp of `b`. The stamp of
  `b` names `f`'s own origin: no reaction is asked.
- **KT38**: the setup of KT37. Between the two commits: an observer woken by the cut (an `autorun`
  that reads `f.model.count` and acts once, when it reads 1 after being armed) reads
  `f.history.at(2)`: `OUT_OF_BUFFER`; calls `f.rewindTo(0)`, `f.history.trim(1)`, `f.localFork(1)`:
  each `INSTANCE_BUSY`.
- **KT39** (h): the setup of KT37. An observer woken by the cut, as in KT38, calls
  `f.actions.setNote('late')`: the call does not throw; after `localFork` returns and `settle()`,
  `stepId` is 3, the note is `'late'`, and the stamp of step 3 has `on.step` 2.
- **KT40** (h, the cut; P40 holds the same at the tip): the setup of KT37, on P40's base with
  `slow`, for both instances; `it.each` on `isCancelable`. `slow()` is called before
  `f.localFork(1, b)` and resolved after. Cancelable: the last line of the journal is `discarded`,
  `STALE_PROPOSAL`, and `stepId` is 2. Not cancelable: it is presented on the state written:
  `stepId` is 3 and `f.history.at(3).stamp.on` equals `{ epoch: 0, step: 2 }`.
- **KT41** (h, the arrival): `t = twin({ origin: 'a' })`, and `b` is the batch of its first step,
  `setCount(4)`. `f = open({}, base)`, with no `origin`, the base being P40's with `slow` not
  cancelable, plus
  `addStepReaction(persist(writes, { when: ({ outcome }) => outcome === undefined }))`: an awaited
  reaction that runs at an arrival, which has no `outcome`, and at no step. No step is made on `f`.
  `s = sees(f)`, `const call = f.actions.slow()`, then `f.localFork(0, b)`: the stamp names another
  origin, so the reactions are asked, and after `settle()` `writes` has one entry: the chain waits.
  `gate.resolve()` and `settle()`: `f.stepId` is still 1, the call is queued. `writes[0].done()`,
  `await call`, `settle()`: `f.stepId` is 2, the title is `'s'`, `f.history.at(2).stamp.on` equals
  `{ epoch: 0, step: 1 }`, `writes` still has one entry, and no entry of `s.seen` has `detached`
  true.
- **KT42** (the representation): the setup of KT37, the base of `f` being
  `boardBase().setRepresentation(c.fn)` with `c = counting()`: across `f.localFork(1, b)`,
  `c.calls.n` grows by one.
- **KT43** (the same id): `f = open({ origin: 'a' })` makes `addTodo('d')` as its first step;
  `t = twin({ origin: 'a' })` makes `addTodo('e')` as its first step, `b` being its batch: the two
  rows have the same id. `f.localFork(0, b)` returns, and the row of that id has the label `'e'`.
- **KT44** (the put-back): the setup of KT37, but `b` is a `copy` of the batch of `t.setCount(5)`,
  the second step of `t`, in which the value of the patch whose path ends with `/count` is the
  string `'five'`. `f.localFork(1, b)` throws `BAD_PATCH`. After it: the snapshot, `stepId`, `tip`, and
  `at(2).batch`, `at(3).batch` (the same objects as before) are as before; `s.seen` gained two
  entries, the second being the state before the call; `detached` was never `true`.
- **KT45** (an array is refused): `f.localFork(1, [b])`: `INVALID_VALUE`, `still`.

**7. What a written batch is checked for** (f).

- **KT46**: the type: at the tip, `b` with a path that names no field: `BAD_PATCH`, `still`; with an
  added todo that lacks its `$id`: `BAD_PATCH`, `still`.
- **KT47**: not the acceptors: on a base whose acceptor of `setCount` refuses a negative number,
  `t` is a twin of a base with no such condition; the batch of `t.setCount(-5)` is written on `f`:
  `f.model.count` is -5.
- **KT48**: the exclusions: P36's second test, kept.
- **KT49** (the count): `t = twin({ origin: 'a' })` examines two proposals that make no step, as P5
  makes them, then `setCount(5)`, `b` being its batch: its stamp has `step` 1 and `n` 3.
  `f = open({ origin: 'a' })`, no step made. After `f.localFork(0, b)` and
  `await f.actions.setCount(1)`, `f.history.at(2).stamp.n` is 4. A second test: on `g`, made as
  `f`, `b2` is a `copy` of `b` in which the value of the patch whose path ends with `/count` is a
  string: `g.localFork(0, b2)` throws `BAD_PATCH`, and after `await g.actions.setCount(1)`,
  `g.history.at(1).stamp.n` is 1: a write that fails leaves the count.

**8. The types and the boundary.** P44, written again. `test/boundary.test.ts`: G-core-1 and
G-K1-read-only.

**The count**: 34 kept and edited, 3 to write from the held list, KT1 to KT49 (KT1 is written): 86
by the numbers, 82 distinct, since four of the 34 are also a KT (P1 twice, P16, P36's second test);
some have several cases. **Five of them wait for Daniel**: KT1 to KT5.

## k) Daniel's sentence

**The core keeps the atomic handling of time.** Four acts, each one call, each all or nothing: move
along the path (`rewindTo`, `fastForward`: `dev`); make a step of the past the head of a new epoch
(`fork()`: `dev`); make a step of the path the head and write the next one (`localFork`: K1);
forget the oldest steps (`trim`: K1). One read (`history.at`: K1).

**How it is handled is the layers'.** The core has no confirmed step, no pending proposal, no mark,
no round, no link. It does not know why a branch is left, nor why a step is forgotten.

### The safeties the core holds, whatever a layer does

| # | The safety | `dev` or K1 |
|---|---|---|
| 1 | **The past is read-only**: the table below | `dev`, and K1 for its own calls |
| 2 | **The past cannot be modified**: every batch of the buffer is frozen, down to the leaves, before any listener has it. **PENDING DANIEL** (g): under way 2, the batch is typed read-only and nothing is frozen; the safety then holds against a mistake, not against code that writes on purpose | **K1** (a hole of `dev`, confirmed, fixed first) |
| 3 | No write reaches the model but by a step of the core: `instance.container` is read-only (`CONTAINER_READ_ONLY`), a node written outside a step is `WRITE_OUTSIDE_STEP` | `dev` |
| 4 | A call passes its guard and its acceptors; a step is one transaction, all or nothing; the exclusions are judged at its commit | `dev` |
| 5 | A step that is written, not examined, respects the type of the model; its control states are computed by the core; its exclusions are judged | **K1**, by Crafter's `applyPatches` as `dev` has it |
| 6 | A step is written only where it follows: `BATCH_GAP` otherwise. The path never has a hole | **K1** |
| 7 | **A step is written past the acceptors only on an instance that the application created open.** On any other, `localFork` is refused | **K1** |
| 8 | One thing at a time: every act on time is refused while the instance is busy (`INSTANCE_BUSY`) and from a computed (`TRANSACTION_IN_COMPUTED`) | `dev`; K1 for `localFork` and `trim` |
| 9 | A cut and a write are all or nothing: a write that fails gives the branch back | **K1** |
| 10 | The numbers are the core's: the step number; the count of the proposals, never taken back by a walk or a cut, and kept above what a written stamp names for the instance's own origin. The count moves only after the commit of the write; a write that fails leaves it | `dev` (`:1865`, `:2171`); the last two clauses **K1** |
| 11 | A refusal changes nothing, and has a code | `dev`; K1 for its own |
| 12 | With the history off none of this exists, and none can be reached: `HISTORY_DISABLED` | `dev`; K1 for `localFork` |

### Safety 1, case by case: while the instance is detached

**The rule of the travel.** *While the instance travels, a permitted act changes nothing of the path
or of the model, or it ends the travel in the same commit.* Moving and looking change nothing.
`fork()` ends the travel: the step looked at becomes the present. `trim` and `localFork` would
change the path and leave the instance in the past: refused. Daniel's sentence, "rien ne peut
changer", is held to the letter by everything but `fork()`, which is the relay's choice (gap 2).

| What is tried | What happens | `dev` or K1 |
|---|---|---|
| **An action** is called | `DETACHED_READONLY`, thrown at the call; its function does not run; no record; nothing is queued | `dev` (`:2244-2248`) |
| **`compose`** | The same; its function does not run | `dev` (`:2251-2255`) |
| **A reaction** | None runs: a navigation asks no reaction (TL10), and an awaited one that waits keeps the instance busy, so no navigation begins. A reaction that kept `actions` and calls later is an action called | `dev`. K1 adds no site that runs a reaction on a detached instance: the arrival runs after a write, at the head |
| **An asynchronous action** called at the head, which resolves while the instance is detached | Its proposal is not presented; its promise rejects `DETACHED_READONLY`; no record | `dev` (`:2258-2259`). Resolved after the return to the head, it is judged as after a jump (RS14) |
| **`restore`** | `DETACHED_READONLY`, before `INSTANCE_BUSY` | `dev` (`:1349`) |
| **`reset`** | The same | `dev` (`:1373`) |
| **`trim`** | `DETACHED_READONLY` | **K1** (d, judgment 2) |
| **`localFork`** | On an open instance: `DETACHED_READONLY`, with a batch or with none, whatever the step. On any other: `INVALID_VALUE` first, detached or not | **K1** (b, judgments 2 and 4) |
| A write on `instance.container`, or straight on a node | `CONTAINER_READ_ONLY`, `WRITE_OUTSIDE_STEP`, detached or not | `dev` |
| `rewindTo`, `fastForward`, `history.at`, every read | Allowed: moving and looking | `dev`; K1 for `at` |
| **`fork()`**, on a history that is not open | **Allowed: it ends the travel in the same commit.** It opens an epoch, writes the stamp and leaves the branch ahead; the step looked at becomes the present (gap 2) | `dev` |

### What a layer can still break, said plainly

By Daniel's word the core adds no protection against a layer that breaks its own sync. Each line is
the consequence, and all that is owed is this line in the documentation.

1. **Write a state that no acceptor would accept**, on an open instance (f). The type holds; the
   rules of the acceptors and the guards do not.
2. **Cut below the step it counts as confirmed, or trim before it is done with a step.** Its next
   batch is `BATCH_GAP`, its next read is `OUT_OF_BUFFER`. The instance's own time stays whole; the
   layer has lost its place.
3. **Two layers on one instance, each writing in time.** The core takes their calls one at a time
   and judges each against the path. It names no owner. One layer's cut or trim takes away steps the
   other counts on: `BATCH_GAP` or `OUT_OF_BUFFER` at its next call. No state is corrupted; both
   have lost their place.
4. **Lie in a stamp**: a batch whose stamp names an origin or a number that is not its maker's. The
   core reads the stamp to judge that the batch follows, and writes it whole. The ids of the rows
   are those the patches carry.
5. **Leave the instance in the past.** A layer that rewinds and does not come back keeps every
   action refused.
6. **Never trim an open history.** It grows with every step.
7. **Write into an object it gave as an argument of a call** (g): what `history.at` shows of that
   call changes. No state of the past does.
8. **Under way 2 of g) only (PENDING DANIEL): write into a batch it was given, past the types.**
   What `rewindTo` and `fastForward` apply changes: the hole of `dev`, left to the layer.

### The two points the brief asks to rule

**Does the core check that a written batch respects the type of the model? Must it?** It does, by
Crafter's `applyPatches`, and it adds nothing (f). It must: a state that the type refuses is not a
state of the model, and no layer above could repair it. It must not go further: the acceptors judge
proposals, and a batch is not one.

**Two layers on the same instance, each writing in time.** Nothing is added (3 above): no owner, no
token, no refusal. What the core holds is what it holds for one layer: one call at a time, each
judged against the path, each all or nothing.

## l) The measures, with every threshold written before any figure

The protocol, the words (`LOSS`, `EQUAL`, `LESS`, `MORE`), t = 1.05 and the reruns are those of
`GOFF` 3. Nobody who measures moves a threshold. A board with no reaction and no transformation.

**The arms.** P: `ff4c268`, history off. H3: `ff4c268`, `history: true`. Hf: `ff4c268` plus the
freeze commit alone, `history: true`. L: K1, off. H: K1, `history: true`. Hc: K1,
`history: { calls: true }`. F: K1, `history: { open: true }`. M: K1, off, beside one stand-alone and
one open instance, each stepped before the measure. P2: P in the same setting, beside one
stand-alone instance.

**PENDING DANIEL (g): runtime freeze, or read-only types only.** The lines of the freeze are 3a and
3d below, the arm Hf, line 3 of PC2 and "`history-batch-tamper` green" in its line 1. Under way 2
they leave, and line 3b reads H against H3.

**On PC2 first. It gives no verdict.**

1. Every suite green: crafter, ravioli-next, projections. `history-batch-tamper` green five of
   five, three runs; `history-detached-queue` green, three runs.
2. `root field` at 2 000 nodes, L against P: **a ratio above 1.10 sends the diff back** before PC1
   is used.
3. `root field` at 2 000 nodes, Hf against H3: **a ratio above 1.20 sends the freeze back** before
   PC1 is used.

**On PC1, one sitting, the machine alone, never the Mac.**

| # | Measure | Arms and cases | Threshold | A miss |
|---|---|---|---|---|
| 1 | The history off pays nothing | L against P, the cases of G-off-2, at 2 000 and 50 000 nodes | Time: no `LOSS` left after the reruns. Bytes: each case `EQUAL` or `LESS` | K1 does not merge |
| 2 | An off instance beside the three classes | M against P2, both in each run. Printed beside, no verdict: M against an off instance alone | No `LOSS` left | Two classes and a flag; line 3b is then measured again |
| 3a | **The freeze. PENDING DANIEL** | Hf against H3, `root field` and `push`, with a subscriber and with none, at 2 000 and 50 000 nodes | **Time: `med(Hf) / med(H3)` at most 1.10 on each case.** Forecast: 1.03 to 1.09. **Bytes: `EQUAL` or `LESS`** | **The freeze is not removed**: it is a basic safety, by Daniel's word. The miss comes back to the arbiter, who has two ways: lower its cost (freeze only when a door is open: another listener, `lastBatch`, `history.at`), or tell Daniel its price per step |
| 3b | A stand-alone history pays nothing more | H against Hf, the same cases | Time: no `LOSS` left. Bytes: `EQUAL` or `LESS` | K1 comes back |
| 3c | M-on-2, read again | H against L, `root field` | `med(H) / med(L)` at most 2.00. **It is over its bound in `dev` (2.0 to 2.45)**: printed "held" or "missed", with what the freeze adds beside. No verdict of K1 | Said to Daniel |
| 3d | **The freeze of a large batch. PENDING DANIEL** | Hf against H3: one `restore` of the whole model on a stand-alone history, at 50 000 nodes; the same at 2 000 beside | **Printed, no verdict**: the walk of the freeze is as long as the batch (g) | None. Said to Daniel with line 3c |
| 4 | A step of a history that keeps the calls | F against H, and Hc against H, `root field`, at 2 000 and 50 000 nodes | **Bytes more per step: at most 256.** Forecast: 60 to 110. **Time: at most 1.25.** Forecast: 1.05 to 1.15 | K1 comes back |
| 5 | `history.at(step)` | One read, at 2 000 and 50 000 nodes | At most 64 bytes a call. `med(50 000) / med(2 000)` at most 1.10, or the ranges overlap | K1 comes back |
| 6 | `trim` | M-trim-1: arm F, `root field`, `trim(history.tip)` after every 100 steps, less an arm with the history off (the relay, after the first sitting). **Judged from step 20 000 to step 40 000**: the heap after 40 000 steps less the heap after 20 000, over 20 000 steps. **This window was chosen after seeing the diagnosis, so the third sitting confirms and does not discover; the figure of steps 2 000 to 10 000 and its `MISSED` stay printed beside** (the window first written here: the heap after 10 000 steps less the heap after 2 000, over 8 000 steps; 9.14 B at 50 000 nodes in the second sitting, `MISSED`). The same run with no `trim`: printed, no verdict. Source: `K1-FIGURES-RULING-2.md`, sections 11 and 12; the relay's yes of 2026-12-30 | **At most 8 bytes per step** | K1 comes back |
| 7a | A step that arrives | `localFork(tip, batch)`, the batch of a `root field` step of a twin, against that step made on H | At most 1.50, at 2 000 and 50 000 nodes; `med(50 000) / med(2 000)` at most 1.10, or the ranges overlap | K1 comes back |
| 7b | The cut | `localFork(tip - k)` against `rewindTo(tip - k)` on H, `k` 1 and 100 | At most 1.25 | K1 comes back |
| 7c | The cut and the write | `localFork(tip - 1, batch)` against `rewindTo(tip - 1)` then that step, on H | At most 1.50 | K1 comes back |
| 8 | What an application loads | The bytes of `dist` of the main entry, before and after | Printed, not bounded | None |

**The bench commit**, by an author who is not the coder, alone in its commit, read before any figure
counts.

## m) The hours

Hours of session work, nothing coming back. `PLUGIN-BOUNDARY.md` had 37 to 48 for K1.

| Work | Hours |
|---|---|
| This contract (done) | 4 |
| Its contradiction, and the rulings | 3 to 4 |
| The corrections of the sort: the bodies read, this contract revised, P40, P7, P27 and P38 for the test author | 1 |
| The freeze: the fix after its test, the second door, the PC2 run. **PENDING DANIEL**; way 2 of g) is 1 to 2 in its place | 1.5 to 2.5 |
| The tests: 34 edited, 3 from the held list, 49 new, the rig, the types file | 10 to 13 |
| The object form of `history`, the third class at `create`, the members that throw, the types | 3 |
| The calls noted, `history.at` | 2 to 3 |
| `trim` | 1.5 to 2 |
| `localFork`: the judgments, the cut, the write, the control states, the arrival, the put-back | 7 to 9 |
| The four refusals of an open history, the message of the gate | 1 |
| Review on the uncommitted diff, fixes | 4 to 5 |
| The views: TV30 to TV33 read again, the 4 held tests | 2 to 3 |
| The bench commit, by its own author, read; with the `restore` case of line 3d | 3 to 4 |
| PC2, then the sitting on PC1, the report | 5 |
| `RAVIOLI-NEXT.md`, the release notes, with the sentence on the two notifications | 2 |
| **Total** | **50 to 62** |

**The first figure of this contract was 47 to 58.** The contradiction adds 3 to 4: the tests are
counted at 10 to 13 hours, not 8 to 11, which was 6 to 7 minutes a test and short (2); the
corrections of the sort (1); the `restore` case of the bench (0 to 1, this revision's: Opus's own
lines sum to 50 to 61, and it wrote 50 to 62). The cut placed in `TimedEngine` adds nothing.

**Against 37 to 48 of `PLUGIN-BOUNDARY.md`, about 13 more**: the cut made part of `localFork`, with
its put-back (2 to 3); the tests of the read-only past and of what an observer sees (2 to 3); this
contract and its contradiction, which the earlier figure took as done (7 to 8); what the
contradiction adds (3 to 4); less the gate in `whyNot`, not built (1). **What makes the upper end go
further**: a `LOSS` on arm M, which sends the layout to the flag (4 to 6); a miss of line 3a (3 to
4).

**If Daniel chooses read-only types for the freeze** (g, way 2): 1 to 2 hours in the place of 1.5
to 2.5, the bench commit back to 3, the lines 3a and 3d out of the sitting: **49 to 60**.

**Not in the figure, and not built**: `fork(step)` called at the head (gap 2): 3 to 5; one
notification for the cut and the write, by a wake deferred in Crafter: 9 to 13; one commit, by a lot
of Crafter: 20 to 35; `localFork` with a list (lot 5b): 2 to 3.

## n) What this contract changes in the other files

Owed, not written here.

- `TIME-TRAVEL.md`, TL11, "`localFork(batch?)`": the call is `localFork(step, batch?)`; judgment 1b
  names `open`; judgment 5 goes; a judgment `DETACHED_READONLY` enters; "Without a batch" is the cut.
  TL34: "below the tip, the branch ahead leaves" is the cut of b); the rest stands. TL35: the
  refusals name `open`; "`localFork()` leaves the branch ahead" from a detached position is
  withdrawn. TL36: an off instance has `localFork` alone. TL10b: the message on an open history.
  TL30 to TL33, TL9, TL31's rule of what the history keeps: the plugin's.
- `PLUGIN-BOUNDARY.md`: b), operation 2: the signature, and "refused while detached"; operation 3:
  `trim` refused while detached; c), hole 2: not built, the invariant in its place (h); f), line 3:
  split in 3a to 3d, the freeze judged at 1.10 (PENDING DANIEL); g): K1 is 50 to 62, and its lot 4
  tests are 68, of which 34 are the core's and 29 the plugin's; `localFork(batches[])` is examined,
  and is not enough for the replay.
- The plugin's contract (P1's lot): P7 (a) to (e) are its own, or withdrawn with TL32's form of a
  proposal; P45 is written again: a confirmation received while the instance travels trims after
  `fastForward()`.
- `LOT4-TESTS-HELD.md`: superseded by j) for what stays in the core.
- `RAVIOLI-NEXT.md`: the sentence on the two notifications of `localFork(step, batch)` (b).
- K2's contract: the entries of `present` go through `submit` (h). The private method `present` of
  `Engine` (`:1525`, the landing of the representation) is renamed before K2 adds the public one.

## Where this contract is weakest

1. **Gap 1**: two commits, two notifications. Settled by the relay; one notification is 9 to 13
   hours of Crafter, one commit 20 to 35, neither built.
2. **The freeze waits for Daniel** (g): a freeze at run time, forecast near its bound on a path
   already over M-on-2, or read-only types that leave the hole of `dev` to a layer that writes on
   purpose. Five tests, one commit and two measure lines wait with it.
3. **The put-back is seen**: a write that fails wakes the observers twice more. It happens only when
   a layer gives a batch that the type or an exclusion refuses.
4. **The second door of the freeze is confirmed by two readings and by no run; the walk that stops
   at a frozen object is safe by reading.** KT4 and KT2 judge them.
5. **The projections were not read** (`view-engine.ts:151` feeds them each batch). Whether they hand
   a batch to code of the application is not known; a frozen batch would then throw there. The
   suites on PC2 say.
6. **`TIME-TRAVEL-VIEWS.md` was not read**: the four tests with views wait.
7. **The replay of lot 5b** needs the core again (e).

## What was read

Whole: `PLUGIN-BOUNDARY.md` (`8e576c5`); `LOT4-TESTS-HELD.md`; `OPUS-SYNC-CONTRA-2.md`;
`OPUS-PLUGIN-CONTRA.md`; `OPUS-PLUGIN-CONTRA-2.md`; `test/history-batch-tamper.test.ts`;
`test/history-detached-queue.test.ts` (`c730fe7`); `test/history-rig.ts` (lot 4);
`src/history.ts`; `src/read-container.ts`; `src/stamp.ts`; `src/errors.ts`.
In part: `TIME-TRAVEL.md`, TL1, TL2, TL6 to TL11, TL30 to TL36, TL44, "Lot 4: predicting" ("What
changes in `src`", the guards, the measures, the estimate); `TIME-TRAVEL-LOT5.md`, TL12 ("A rewind
or a write that fails") and TL42; `src/factory.ts` 236-255, 355-372, 505-664, 780-1130, 1330-1680,
1760-2000, 2040-2264; `packages/crafter/src`: `apply.ts` whole, `core.ts` 838-855 and 1090-1365,
`hold.ts` 1-250, `emit.ts` 196-285, `leaf.ts` 30-152, `build.ts` 236-257, `step-changes.ts`.
**For the revision**: `OPUS-K1-CONTRA.md`, whole; the bodies of `history-local-fork.test.ts` and
`history-pending.test.ts`, and `history-rig.ts`, `r5-rig.ts` and `awaited-rig.ts` (`e9c508e`);
`history-detached-queue.test.ts` (`c730fe7`); `factory.ts` 1476-1575 and 2150-2264 again;
`apply.ts` 405-439 again. The lines that Opus cites and that are not in these ranges are quoted on
its reading: `core.ts:599-601`, `hold.ts:367-374`, `view-engine.ts:151` and `:173-185`,
`factory.ts:615` and `:706`, `apply.ts:278` and `:352`.
**Not read**: `TIME-TRAVEL-VIEWS.md`; `packages/projections`; `src/view-engine.ts`; the bodies of
`history-compare.test.ts` and `history-view-predict.test.ts` (12 and 4 tests, counted on their
titles); Crafter's types of `Batch` and of `applyBatch` (g, way 2); `GUARDS-CONTRACT.md`;
`HISTORY-ON-TIME-STUDY.md` (its figures are quoted as `PLUGIN-BOUNDARY.md` took them).
