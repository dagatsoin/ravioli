# Time travel and the views: the contract of their meeting (TV1 to TV29)

> **Experimental, outside what 2.0 promises (Daniel, 2026-12-30)**: see the head of `TIME-TRAVEL.md`.

Status: **a contract, by the designer (Fable), 2026-12-27**, on the branch `integ/time-travel-views` at `afbdb36`
(`spec/time-travel` `1d5c188`, lot 1 of `TIME-TRAVEL.md`, merged with `dev` `32250cc`: views lot 1, joins by
`$id`, the views entry). It settles the four points found when the merge was read, and names the tests.
**The designer read the code and ran nothing** (the Mac is shared): the tests below are the proof. They are
expected green with no change of `src`; **a red one is a finding and comes back to the arbiter before any fix**.
It adds no member, no option, no error code and no sentence. Where it is silent, `TIME-TRAVEL.md` (TL),
`VIEWS.md` (VW, DV), `VIEWS-JOIN.md` (JN) and `VIEWS-ENTRY.md` (VE) stand.

**State on 2026-12-27, after the review** (as the coordinator reported it; the designer ran nothing): TV-T1 to
TV-T34 are written (`d5a57f9`, `f659847`) and green on PC1 at `1de2f51`, 57 tests, with no change of `src`; DS3
is reworded (`1de2f51`). The review (Opus: PASS with changes) is arbitrated in "The arbitration of the review",
at the end: TV8 and TV9 are reworded, TV-T7, TV-T9, TV-T20, TV-T29 and TV-T30 are amended, **TV-T35 to TV-T40
are added and not written yet**, and the measure of TV14 stays owed.

**Lot 2 (`fork()`), written on 2026-12-27** on `spec/time-travel-lot2` at `400c080` (lot 2 of `TIME-TRAVEL.md`
merged with `integ/time-travel-views`, `cacd2b5`): the section "Lot 2: fork", at the end, TV16 to TV24, with its
tests (TV-T41 to TV-T58, AF1 to AF6), its guards and its measures. **Read, nothing run**: lot 2 is closed until
lot 1 is accepted (`TIME-TRAVEL.md`, "Lots", the gate), so no code of it exists and no test of it was run. TV1
to TV15 are unchanged. Unlike lot 1, **lot 2 asks one change of `src` for the views**, in the container adapter
of the projections (TV18).

**Lot 3 (the stamp), written on 2026-12-28** on `spec/time-travel-lot3` at `f357de9` (lot 2's head): the
section "Lot 3: the stamp", at the end, TV25 to TV29, with its tests (TV-T59 to TV-T63, AS1 to AS3) and its
guards. **Read, nothing run** (the writer had no shell). TV1 to TV24 are unchanged but two sentences, said
there. **Lot 3 asks no change of `src` for the views**: the root model and its stamp must not make a view
read them, run for them or be built again, and by reading they do not.
**Arbitrated on 2026-12-28** with lot 3 of `TIME-TRAVEL.md` (after `ce1a68e`; the rulings:
`~/dev/_perf-ravioli/TT-LOT3-RULINGS.md`). One thing changes here: an accepted proposal that changes
nothing of the model is `unchanged` on an instance whose history is on, as it is off (TL24, rewritten),
so **TV27 is rewritten** (nothing runs for it), and with it the last bullet of TV26, the tests TV-T60 and
TV-T61, and the first point of "For Daniel". The paths a test allows now name Crafter's limbo paths
(TL25). Nothing else of TV25 to TV29 moved.
**The relay's decision, 2026-12-28, night** (`TIME-TRAVEL.md`, TL37 to TL39): a stamp may one day hold a
field that a reader does not know; it is carried, and changes nothing. No rule changes here: a view
reads no stamp, whatever it holds (TV26). **AS1 gains one case**, a pin, which says it at the adapter.

## Words

A **jump** is the landing of a `restore` or a `reset` in the model (RS4). A **landing** is the one write of the
representation at the end of a chain (VW10); it **waits** when it is made at the end of a wake phase of the
representation's container (DV25). A **visit** is a navigation call (`rewindTo`, `fastForward`) that returned;
the step it stands on is the step **visited**. A **reader** is an `autorun`, a `subscribe` listener or a tracker
of `instance.representationContainer`.

## The rules

### A view shows the state visited (point 1)

- **TV1. The rows are those of the state visited.** After a visit, each view of the instance shows what the same
  list written with a plain array would show for the model as it stands: the same rows, in the same order, with
  the same fields; the id of each row is `rowId(key, idOf(item))` (DV16, JN8); a `count()` is the same number.
  Going back and going forward, whatever the distance, however many times a step is visited, and after any mix
  of steps and visits; with `where`, `map`, `orderBy`, `with`, and with joins. The one exception is TV7.
  Condition, unchanged: the functions of a view read their item, the value of `with` and their joined objects
  alone (FN1, VW4, JN7).
- **TV2. A navigation batch is a batch.** The views are fed every batch of the model's container, the batch of a
  navigation step as any other: it is the successor by its `id` (TL16: the `id` goes up at a navigation step,
  whatever `stepId` does) and by Crafter's epoch, and only its `patches` are read (FD0). (From lot 2 the feed
  stands on a pair, and the batch of a jump or of a `fork()` is its successor by its `base`, not by its `id`:
  TV18, TV20. This sentence stays true of a navigation batch, which carries no `forkFrom`.) The views read neither
  `stepId`, nor `instance.epoch`, nor `instance.history`, nor `detached`. So a step number that goes down or
  comes again changes nothing for them. **A visit is followed by its changes**: the functions of a view run
  once at most (OP-H6) for the items the navigation batch names, for the items whose joined object it names
  (JN5), and for every item when the value of `with` differs (VW5, 2); for no other item. No view is built
  again because of a visit, and no `PROJECTION_INTERNAL` is told.
- **TV3. One landing per navigation call.** The end of the chain runs once after the call (TL10): the
  transformation once, one flush, one landing; so at most one batch of the representation's container and one
  wake of its readers, whatever the distance and the number of navigation steps (TL10, AP8). When what is shown
  does not differ, no batch. A call that is refused (TL11, 1 to 7), or that fails and is put back on the step it
  left, runs none of the three.
- **TV4. Identity.** A row whose item is in the view before the call and after it, and lived through the walk, is
  the same object, written with what differs (TL10); a reader that read only fields that do not differ does not
  run. A row whose item is not in the view after a landing is dead; when a later landing shows that item again,
  its row is another object under the same id (as a node: AP5).
- **TV5. The date of a flush is the position**: `[instance.epoch, instance.stepId]`, read when the flush is
  made. After `rewindTo(k)` it is `[epoch, k]`; a step visited twice gives the same pair twice (TL16: the same
  pair, the same content). **This is the wording `VIEWS.md` DS3 owes** (`TIME-TRAVEL.md`, Choice 23); nothing
  reads the date in this lot.
- **TV6. The transformation of the position.** The transformation is chosen by the control states recorded for
  the step visited (V19, TL10), and `bound` is that of this run: VW15 is judged at a visit as at a step. A step
  whose control states choose a transformation bound to a control state, on an instance with views, is
  `PROJECTION_VIEWS_CHANGED` at each of its visits (TV7).
- **TV7. When the end of the chain of a visit fails** (the transformation throws; a chain is refused at step 2
  of VW9; a view faults, VW11; the result is invalid, DV26): the navigation stands (TL10): the model, `stepId`,
  `controlStates` and `detached` are those of the step visited, and the call returns. **The representation is
  whole as it was before the call**, fields and rows, with no batch. The error is told once, with the code and
  the sentence it has at a step, by S16 (`onError`, otherwise `console.error`). The next landing that lands, of
  a visit or of a step, shows the model as it then stands, and TV1 holds again.

### The cut of the history beside the landing of the views (point 2)

- **TV8. The order of a jump**, history on, on an instance with views:
  1. in the root transaction of the jump: the model is reconciled, then the path is cut (TL6, `timeline.cut`):
     the cut is the last act of the root function, before the commit. (From lot 2 that root transaction is
     Crafter's fork, and the batch of 2 is a fork batch, which the views take as their successor: TV18, TV20);
  2. the commit, then its batch leaves: `history.lastStepBatch` is set (TL8, pinned by H52) and the views are
     fed (DV24). Which of the two comes first is not a rule: the views read nothing of the history (TV2);
  3. the arrival is replayed (RS10);
  4. at the end of that chain: the transformation, the flush (its date: the new epoch and the step landed on),
     and the landing, **made at once or waiting** (DV25).

  From 1 on, `history.length` is 0 and `oldest` and `tip` are the step landed on, also while the landing waits
  and the representation still shows the rows of before.
- **TV9. What a failure does.** (a) *The jump is refused.* Two places, one result. **Before the cut**: detached
  (TL10b), busy (RS3), a bad argument, a reconcile that refuses its data in the call, an exclusion that a
  `reset` breaks (RS7): no cut was made, and there is nothing to give back. **At the commit**, after the cut: a
  commit check of Crafter refuses the transaction (a reference left on a node the jump removes,
  `DANGLING_REFERENCE`; a required field left empty, `REQUIRED_SLOT_VACATED`): **the cut is given back**
  (`uncut`), the entries with it, so every step the path held can still be visited. In both: the history reads
  as before, with no wake of a reader of `history` (the reports of the cut are undone with the transaction); no
  batch left, the views were fed nothing, no transformation ran, nothing was flushed; **a landing that already
  waited is not touched**, and lands what it held. (b) *The jump landed*: nothing gives the cut back. A failure
  at 3 or 4, at once or in a landing that waited, is told as today (S16; DV26; the table of DV25), the
  representation is whole as it was, the path stays cut, and the next landing that lands shows the model. No
  `uncut` is ever made after a batch left.
- **TV10. A landing that waits, with a history.** DV25 is unchanged; in its table, "a chain" reads "a chain or
  a navigation call". A navigation call made where a landing must wait (the first run of an `autorun` of the
  representation, a reader that a landing which waited woke) is made at once: the model, `stepId` and `detached`
  move before it returns; its landing is the one landing of that wake phase, which shows the last call of the
  phase that flushed, whole, or nothing. **A landing is made while the instance is detached, waiting or not**:
  TL10b refuses calls on the model; the representation's write is Ravioli's own (TL1, TL10).

### A reader's call in the past (point 3)

- **TV11. Refused: `DETACHED_READONLY`.** While the instance is detached, a function of `instance.actions` or
  `instance.compose` called by a reader throws `DETACHED_READONLY` into that reader, at the head of the call,
  with the sentence of TL10b ("this instance is detached at (epoch e, step k) and read-only: fastForward() goes
  back to the head"): the action function is not run, no record is made, **nothing is queued** and no step is
  taken later. It holds for the first run of a reader, for a reader that the landing of a visit woke, and for
  one that a landing which waited woke. Thrown by a woken reader, the error is told once by S16 and the landing
  that woke it stands (V23). `restore` and `reset` called there throw `DETACHED_READONLY` too (before
  `INSTANCE_BUSY`).
- **TV12. Allowed at the head.** A reader that the landing of a visit which returned to the tip woke calls an
  action: the call waits its turn and is a chain of its own, with its own landing, after the navigation call
  (S7; DV25, 1).
- **TV13. A reader that navigates.** `rewindTo` and `fastForward` called by a reader that a landing made
  inside a chain or inside a navigation call woke: `INSTANCE_BUSY` (TL11, 3), nothing changes. Called in the
  first run of a reader, or by a reader that a landing which waited woke: allowed, as a `restore` is there
  (DV25, 2 and 4), by TV10. From the function of a computed of the representation: as an action called there
  (DV25, 3), not changed.

### Memory (point 4)

- **TV14. The history keeps nothing for the views.** An entry is the control states and the batch of its step,
  by reference (TL6), with views as without: no row, no result of a transformation, no join index, no batch of
  the representation's container, no date. The representation's container has no history and takes no `inverse`
  from the option (TL1). What the views hold is of the state shown alone: one copy per source path, one cut and
  one join index per view, the mirrors of the sinks. **Its size follows the model and the views, never
  `history.size`, the number of steps taken or the number of visits**; M-on-1 and M-on-5 of TL2 hold with a view
  declared, with the same bounds. The batch is shared: the views read `batch.patches`, keep references into its
  values and freeze them (SR4); they never read nor write `batch.inverse`, and copy nothing. A batch whose
  values the feed froze is replayed by a visit to the same state.

### With no view (the entry loaded or not)

- **TV15. An instance with a history and no view is the instance of `TIME-TRAVEL.md`**, whether
  `@warfog/ravioli-next/views` is loaded or not: for the same calls, the same states, representation, batches of
  both containers, `lastStepBatch`, journal lines and errors; the tests H1 to H52 stay green with no test
  changed; the landing is `owner.reconcile` (VE6, VW13). Slot empty and a chain in the result of a visit: the
  error of VE8, told by TV7. History off and views: every call of TL2 throws `HISTORY_DISABLED`, and nothing
  of the views differs from `dev`.

## How the code of `afbdb36` meets them (read, not run)

| Rule | Where |
|---|---|
| TV2 | `view-engine.ts:151` feeds every batch; `projections/src/adapters/container.ts:164` judges the successor by `batch.id` and Crafter's epoch only; `core/feed.ts:308` reads `batch.patches` only; `history.ts:167` is the only reader of `navigating`, and it is the timeline's |
| TV1, TV3 | `factory.ts:1472-1475`: `navigate` sets `standing = 1` and calls `present` once, after the walk, only when the model moved; `present` → `show` → `views.show(result, bound, errors)` is the path of a step (`factory.ts:696-721`) |
| TV4 | the engine settles a dirty key against the member it holds (`core/cut.ts:179-205`); an equal row is left where it is |
| TV5 | `factory.ts:669`: `() => [this.state.epoch, this.state.peekStep()]`, called at each flush (`view-engine.ts:204`) |
| TV6 | `factory.ts:631-642` (`transform` reads the control states the navigation step put, sets `bound`); `view-engine.ts:188-200` |
| TV7 | `factory.ts:703` collects, `:1476` reports; a view that faulted is built again at the next flush (`core/projection.ts:133`) |
| TV8, TV9 | `factory.ts:1362-1372`: `reconcile` (`:1362`) and the exclusions of a `reset` (`:1367`) throw before `cut` (`:1372`), so `uncut` (`:1379`) runs only when the commit refuses: `crafter/src/core.ts:1080-1102` (`prepare`: `REQUIRED_SLOT_VACATED`, then `judgeRefs`, `slots.ts:117`, the one place that throws `DANGLING_REFERENCE`); a reference kept by `{ $ref }` is looked up in `ids`, which still hold a node removed in the transaction (`reconcile.ts:482-499`; AP8); a listener that throws never fails a commit (`core.ts:1290`), so `uncut` means no batch left. `uncut` does not give `under` back (`history.ts:146`, `:153-158`), and need not: see the arbitration, 2 |
| TV10 | `view-engine.ts:228-239` reads `activity` of the representation's container before every landing; `factory.ts:676-690` makes the landing that waited, under no gate |
| TV11, TV12 | `factory.ts:2055-2075` (`TimedEngine`: `call`, `composeCall`, `submit`); `:1312`, `:1336`; `:1481-1482` |
| TV13 | `factory.ts:1433`: `phase`, and `activity` of the model's container |
| TV14 | `history.ts:25-29` (`Entry`: `states`, `batch`); `core/source.ts:3` ("no value of before is kept"); `core/links.ts:44-54` |
| TV15 | `factory.ts:710-713`, `:714-720`; the timeline never reads the slot |

**What must change: nothing in `src`.** The step number appears nowhere in the views, and the meeting goes
through two existing seams: the batch of the container and the end of the chain. Three notes:
- **Not to add**: a test of `timeline.navigating` or of `detached` in `view-engine.ts` or in the projections; a
  reset of the views at a navigation. TV2 forbids both.
- **The fallback, if a test of TV2 is red** (the patches Crafter emits for an `applyPatches` transaction are
  first consumed here: lot 1 pins the state they give, not their text): one `feed.reset()` before `present` in
  `navigate` (`factory.ts:1472`, through a one-line `Views.reset()`). TV1 then holds by a rebuild from the
  model; the cost clause of TV2 is suspended and said, and the defect goes to Crafter's lane. The arbiter rules
  it; the coder does not take it alone.
- **The spec edit that was owed is made** (`1de2f51`): `VIEWS.md` DS3 reads "`step` being `instance.stepId`"
  (TV5). Optional, no behaviour: `factory.ts:669` may read `peekEpoch()`.

## The tests to write

A test author who is not the coder; committed alone. Each title starts with its number and its clauses. **No
test compares a batch of the model, a path of a patch or a hydration with a literal** (TL3).

**The rig, `test/history-view-rig.ts`.** It imports `./view-rig` and `./history-rig` (`code`, `unmoved`,
`sorted`; `settle` is that of `./queue-rig`) and adds nothing to the engine. No existing test file is edited.
- `timed(transformation = standard(), options = {}, extend = x => x, input = gameInput())`, as `game` of
  `view-rig` with a history: `extend(gameBase().setRepresentation(transformation)).create(input, { journal,
  onError, history: true, ...options })`; returns `{ f, errors, journal }` (`journal`: the lines received).
- `withViews`, `withArrays`, `draw`, `generator`, `noIds`: those of `view-equivalence.test.ts`, written again.
- `yard(transformation, options)`, `found`, `written`, `named(runs)`, `drawYard`: the world of
  `view-join.test.ts` written again, reduced to `title`, `entities` (`name`, `prefab` and `inside`, references
  with `onDelete: 'nullify'`) and `prefabs` (`name`), with its acceptors and actions on them.
- `go(f, step)`: `rewindTo` or `fastForward` by the side `step` is on; nothing when it is the position.
- `idsOf(f, key)`: `f.idOf` of each row of `f.representation[key]`. `wakeOnce(f, kind, act)`: that of
  `view-reader-call.test.ts`.
- `putTodo`: an acceptor `(m, entry) => { m.todos.push(entry) }`, added by `extend`, proposed through
  `f.actions.all({ type: 'putTodo', payload })`.
- **Added by the arbitration** (for TV-T35 and TV-T39). `nope()`: `{ op: 'replace', path: '/nope', value: 1 }`,
  the patch of `history-rewind.test.ts` that Crafter refuses in the call. `pinned(runs, options)`: a document
  with a **plain** reference (no `onDelete`): `Item { name }`, `Pin { item: reference(Item) }`,
  `Doc { title, pins: list(Pin), items: list(Item) }`; input: the items `a` and `b`, no pin; acceptors and
  actions `setTitle(t)`, `renameItem(i, name)`, `pin(i)` (a pin on the item of rank i, by `{ $ref }`, as
  `addFixture` of `view-join.test.ts`); the transformation gives `title` and `items: view(data.items).map(…)`
  to `{ name }`, its `map` pushing the name into `runs`, and counts its own runs; returns a `Timed`.

**`test/history-views.test.ts`** (`timed(standard(runs))`; unless said, five steps: `setText(1, 'B')`,
`toggle(0)`, `setDue(2, 0)`, `addTodo('d', 2)`, `removeTodo(1)`; after each, `r[k] = noIds(repOf(f))` and
`ids[k] = idsOf(f, 'open')`, `r[0]` and `ids[0]` before the first; `batches` of the representation's container)
- TV-T1 [TV1, TV3] back: `rewindTo(k)` for k from 4 down to 0: `noIds(repOf(f))` equals `r[k]`, `idsOf(f,
  'open')` equals `ids[k]`; exactly one batch more per call; `errors` is empty.
- TV-T2 [TV1, TV3] forward: after `rewindTo(0)`, `fastForward(k)` for k from 1 to 5: the same; at 5 `detached`
  is `false`. Step 4 is then visited a second and a third time (`rewindTo(4)`, `rewindTo(0)`, `fastForward(4)`):
  `r[4]`, `ids[4]`.
- TV-T3 [TV3] a long way: `rewindTo(0)` from 5: one batch; an `onRep` reader of `title`, of the texts of `open`
  and of `openCount` ran once more and read `r[0]`. `fastForward()`: once more, `r[5]`.
- TV-T4 [TV2] followed by its changes. Steps `setTitle('t')`, `setText(1, 'B')`, `toggle(2)`; `clear(runs)`
  before each call. `rewindTo(2)`: `runs.where`, `runs.map` and `runs.count` are each `['c']`. `rewindTo(1)`:
  each `['b']`. `rewindTo(0)`: the three are empty, and one batch left (the title). `fastForward()`: `where`
  and `count`, sorted, are `['B', 'c']`, `map` is `['B']`. `errors` is empty.
- TV-T5 [TV4] identity, on the five steps. At the tip, `rc` and `rd` are the rows of `open` whose texts are `c`
  and `d`, and an `onRep` reader reads `rc.text` alone. Then `rewindTo(3)`, `rewindTo(0)`, `fastForward()`.
  After each, the row of `c` is `rc`; the reader ran once in all. After `rewindTo(3)`, `isAlive(rd)` is
  `false`. After `fastForward()`, the row of `d` has the id `rd` had (`f.idOf`, read at the tip) and is not `rd`.
- TV-T6 [TV3] steps that cancel: `toggle(0)`, `toggle(0)`, `clear(runs)`, `rewindTo(0)`: no batch of the
  model's container, none of the representation's, no function of a view ran, and each row of `open` is the
  object it was.
- TV-T7 [TV3; AP8] two navigation steps, one landing. `idA = f.idOf(todos.at(0))`; steps `removeTodo(0)`, then
  `putTodo` of `{ $id: idA, text: 'a2', done: false, due: 9 }`. `rewindTo(0)`: two batches of the model's
  container, one of the representation's, an `onRep` reader of the texts of `open` ran once more,
  `noIds(repOf(f))` equals `r[0]`. `fastForward()`: the same counts, `r[2]`. `errors` is empty.
  **Amended by the arbitration**: the row that comes back has the id of its item. With `row = rowId('open',
  idA)`: at step 0, `idsOf(f, 'open')[0]` is `row`; at step 2 its last id is `row`; one visit more,
  `rewindTo(1)`: `idsOf(f, 'open')` does not hold `row`.
- TV-T8 [TV1; VW5] `with`: a view `near` as in `withViews`, and its twin with `withArrays`. Steps
  `movePlayer(60, 0)`, `moveUnit(0, 70, 0)`, `movePlayer(0, 0)`: at each step visited, 2 down to 0 then 1 to 3,
  `noIds` of `near` equals the twin's, navigated alike.
- TV-T9 [TV6, TV7; VW9, 2] (it is also the test of TV7 for a chain refused at step 2 of VW9: the match of VW15
  is made there) bound, a step visited twice. `timed(standard(), {}, x => x.setRepresentation('EDITING',
  ({ data }) => ({ title: data.title })))`; steps `setMode('edit')` (`errors` has one error,
  `PROJECTION_VIEWS_CHANGED`), `setMode('play')`, `toggle(0)`; `r[0]` taken at creation, `r[3]` at the tip.
  `rewindTo(1)`: it returns; `stepId` 1, `detached` `true`; `errors` has two, the second checked by
  `expectError(e, 'PROJECTION_VIEWS_CHANGED', Sentence.changed)`; `noIds(repOf(f))` is still `r[3]`; no batch.
  `rewindTo(0)`: `r[0]`, one batch. `fastForward(1)`: `errors` has three, still `r[0]`. `fastForward()`: `r[3]`.
- TV-T10 [TV3] a refused call runs nothing: `rewindTo(9)`, `fastForward(9)`, `rewindTo(5)` at step 5: checked
  with `unmoved`; the transformation (counted) did not run; no batch.
- TV-T11 [TV14] `Object.keys(f.history)` are the five of TL8; no batch of the representation's container
  carries `inverse`; every batch a subscriber of `f.container` received has an array `inverse`.
- **TV-T39 [TV3; TL10] a walk that fails, with views** (new; the idiom of T-b and T-d of
  `history-rewind.test.ts`: the test writes into the batch a subscriber received). `timed(standard(runs), {},
  putTodo)`, the transformation counted; `kept = batchesOf(f.container)` taken before the steps; steps
  `removeTodo(0)`, `putTodo` of `{ $id: idA, text: 'a2', done: false, due: 9 }`, `setTitle('x')`; `r[k]`.
  (a) *put back*: `kept[0].inverse.push(nope())`, `clear(runs)`, `before = repOf(f)`. `code(() =>
  f.rewindTo(0))` is `BAD_PATCH`; `stepId` 3; `detached` `false`; `f.container.batchId` went up by 2; no batch of
  the representation's container; the transformation did not run; `runs.where`, `runs.map` and `runs.count`
  are empty; `repOf(f)` equals `before`; `errors` is empty. Then `kept[0].inverse.pop()`, `rewindTo(0)`:
  `noIds(repOf(f))` equals `r[0]`, one batch; `fastForward()`: `r[3]`; `errors` is empty (the two batches fed
  with no flush did no harm).
  (b) *the walk back fails too*: `kept[0].inverse.push(nope())` and `kept[1].patches.push(nope())`. `code(() =>
  f.rewindTo(0))` is `BAD_PATCH`; the codes of `errors` are `['BAD_PATCH']`; `stepId` 1; `detached` `true`;
  `noIds(repOf(f))` equals `r[1]`; one batch of the representation's container.
- **TV-T40 [TV15; TL2] history off, with views** (new). `timed(standard(), { history: false })`: `f.history` is
  `undefined`, `f.detached` is `false`; `rewindTo(0)` and `fastForward()` throw `HISTORY_DISABLED`; then
  `toggle(0)`: the texts of `open` are `['b', 'c']`, one batch of the representation's container, and the batch
  a subscriber of `f.container` received carries no `inverse`.

**`test/history-view-date.test.ts`** (white box: `jest.mock('@warfog/projections/owner')` with the actual module,
`attachContainer` wrapped so that each `date` given to `flush` is recorded)
- TV-T12 [TV5] `start = wireOf(f)` at creation; three steps, `rewindTo(1)`, `fastForward()`, `rewindTo(1)`,
  `fastForward()`, `f.restore(start)`. The dates recorded from the first step on are `[0, 1]`, `[0, 2]`,
  `[0, 3]`, `[0, 1]`, `[0, 3]`, `[0, 1]`, `[0, 3]`, `[1, 0]`.

**`test/history-view-join.test.ts`** (`yard(named(runs))`, entities `a`, `b`; steps: `addPrefab('p1', 'One')`,
`setPrefab(0, 0)`, `renamePrefab(0, 'Uno')`, `removePrefab(0)`, `addPrefab('p1', 'Back')`, `setPrefab(0, 0)`;
`c[k]` is the column `prefab` after step k: for `a`, `'…'`, `'…'`, `'One'`, `'Uno'`, `'…'`, `'…'`, `'Back'`
from step 0 to step 6; for `b`, `'…'` throughout)
- TV-T13 [TV1, TV3; JN4, JN5] each step visited, 5 down to 0, then 1 to 6: the column equals `c[k]`; one batch
  of the representation when `c[k]` differs from the column before the call, none otherwise; `errors` is empty.
- TV-T14 [TV1, TV3; AP8] a target removed and added again under its id, crossed in one call: `rewindTo(3)` from
  6 (`'Uno'`), `fastForward()` (`'Back'`), `rewindTo(3)` again: at each, at least two batches of the model's
  container, exactly one of the representation's; `errors` is empty.
- TV-T15 [TV4; JN8] `idsOf(f, 'entities')` is the same list at every step visited; the row of `b` is the same
  object at every one, and a reader of its fields ran once in all.
- TV-T16 [TV2; JN5] a twin, with runs of its own, makes steps 1 to 3 and no visit, its runs cleared before
  step 3. On the first instance at step 3: `rewindTo(2)`, `clear(runs)`, `fastForward()`: `runs.key` and
  `runs.map` equal those the twin recorded for its step 3 (compared with the twin, not with a literal).

**`test/history-view-landing.test.ts`** (`timed()`; three steps `setText(0, 'A')`, `toggle(1)`, `setTitle('t')`;
`r[k]` as above; "the run" is the first run of an `autorun` of the representation that reads `title` and the
texts of `open`, and makes its calls once)
- TV-T17 [TV10; DV25, 2] the run calls `f.rewindTo(1)` and records `[f.stepId, f.detached,
  textsOf(f.representation.open)]`: `[1, true, ['A', 'c']]`. When `autorun` has returned: `noIds(repOf(f))`
  equals `r[1]`; one batch; `errors` is empty.
- TV-T18 [TV10] the run calls `f.rewindTo(0)` then `f.fastForward()`: afterwards `r[3]`, `detached` `false`, at
  most one batch, `errors` empty. The run calls `void f.actions.setTitle('u')` then `f.rewindTo(2)`: afterwards
  `r[2]`, `history.tip` 4, `detached` `true`, one batch.
- TV-T19 [TV8] `start = wireOf(f)` at creation. The run calls `f.restore(start)` and records
  `[f.history.length, f.history.oldest, f.history.tip, f.epoch, textsOf(f.representation.open)]`:
  `[0, 0, 0, 1, ['A', 'c']]`. Afterwards: the texts are `['a', 'b', 'c']`; one batch; `fastForward(1)` is
  `OUT_OF_BUFFER`; `errors` is empty.
- TV-T20 [TV9, a] **a restore refused before the cut** (amended by the arbitration: this call never reaches
  `uncut`; its title says "refused in its call: no cut is made, the landing that waits is not touched", and no
  longer "gives the cut back"). The run calls `void f.actions.toggle(0)` then `f.restore({ data: { title: 7 },
  controlStates: [] })` inside `thrown`: the error is a `CrafterError` whose `code` is the one the same call
  gets on a twin at rest (compared with the twin, as `view-reader-call.test.ts` does; not `toBeDefined`);
  `history.length` is 4 in the run and after it; afterwards the representation equals that of a twin that made
  the four steps; one batch; `rewindTo(1)` gives `r[1]`.
- **TV-T35 [TV9, a] a restore refused at its commit: the cut is given back** (new). `pinned(runs, { history:
  2 })`; steps `pin(0)`, `renameItem(1, 'B')`, `setTitle('t')`, so `oldest` is 1; `s[k]` and `r[k]` for k from
  1 to 3. `given`: the state the instance shows, with `items` emptied and the pin kept, in the form `restore`
  takes (`{ data: { ...getSnapshot(f.model), items: [] }, controlStates: [] }`, or the hydration edited alike).
  **The code is the proof that the cut was made**: `DANGLING_REFERENCE` is thrown by the commit judgement alone
  (`crafter/src/slots.ts:117`), after the root function of the jump, whose last act is the cut. Another code
  is a finding: the case is then reported, not rewritten to pass.
  (i) At rest. A reader of the model's container (`f.container.autorun`) that reads `history.length`,
  `history.oldest`, `history.tip` and `f.epoch`, counted; `kept` and `shown`, the batches of the two
  containers; `last = f.history.lastStepBatch`; the runs of the view and of the transformation cleared.
  `unmoved(f, () => expect(code(() => f.restore(given))).toBe('DANGLING_REFERENCE'))`. Then: `kept` and
  `shown` gained nothing; the reader did not run again; the transformation did not run; `runs` is empty;
  `lastStepBatch` is `last`; `errors` is empty. **The entries are back**: `rewindTo(2)` gives `s[2]` and
  `r[2]`; `rewindTo(1)` gives `s[1]` and `r[1]`; `rewindTo(0)` is `OUT_OF_BUFFER`; `fastForward()` gives
  `s[3]` and `r[3]`; `setTitle('u')`: `tip` 4, `oldest` 2, `length` 2.
  (ii) While a landing waits. On a new instance at step 3, the run calls `void f.actions.setTitle('u')`, then
  `f.restore(given)` inside `code`, and records `[f.history.tip, f.history.length]`: the code is
  `DANGLING_REFERENCE`, the record `[4, 2]`. Afterwards: the title of the representation is `u`; one batch;
  `errors` is empty; `rewindTo(3)` gives `r[3]`.
- TV-T21 [TV9, b] a transformation that throws while a flag `broken` is on. Three steps, `before = repOf(f)`,
  `broken` on, `f.restore(start)`: it returns; `history.length` 0, `epoch` 1, the model is that of `start`;
  `repOf(f)` equals `before`; `errors` has one error. `broken` off, `setTitle('n')`: one batch, the texts are
  `['a', 'b', 'c']`, the title `n`; `history.length` 1.
- TV-T22 [TV7] a view that faults at a step visited. `open` maps with a function that throws on the text
  `boom`. Steps `setText(0, 'boom')` (`errors` has one), `setText(0, 'ok')`; `before = repOf(f)`.
  `rewindTo(1)`: it returns; `stepId` 1, `detached` `true`, the text of the model is `boom`; `repOf(f)` equals
  `before`; no batch; `errors` has two, the second `PROJECTION_FUNCTION_THREW` with its `FaultSentence`.
  `rewindTo(0)`: the texts are `['a', 'b', 'c']`, one batch. `fastForward()`: `noIds(repOf(f))` equals
  `noIds(before)`; `errors` still has two.
- **TV-T38 [TV7; V21, DV26] the transformation throws, or gives an invalid result, at a step visited** (new;
  two cases by `it.each`, `inner = standard()`): (throws) `args => { if (args.data.title === 'bad') throw new
  Error('bad'); return inner(args) }`; (invalid) `args => args.data.title === 'bad' ? { ...inner(args), fn: ()
  => 1 } : inner(args)`. `r[0]` at creation; steps `setTitle('bad')` (`errors` has one, kept as `told`),
  `setTitle('ok')`, `toggle(0)`; `before = repOf(f)`. `rewindTo(1)`: it returns; `stepId` 1, `detached`
  `true`, the title of the model is `bad`; `errors` has two, the second with the `code` and the `message` of
  `told`; `repOf(f)` equals `before` (the row of `a` is not back); no batch. `rewindTo(0)`: `noIds(repOf(f))`
  equals `r[0]`, one batch. `fastForward()`: `noIds(repOf(f))` equals `noIds(before)`; `errors` still has two.

**`test/history-view-reader-call.test.ts`** (`timed()`, the base with one action more, `probe`, whose function
counts its runs; five steps, `s[k]` the snapshots of the model, `r[k]` as above)
- TV-T23 [TV11] for each of `autorun`, `subscribe`, `tracker`: the reader, armed, calls `f.actions.probe()`
  when the landing of `rewindTo(2)` wakes it. `rewindTo` returns; `errors` holds exactly one error, of code
  `DETACHED_READONLY`, whose message contains `(epoch 0, step 2)` and `fastForward`; `probe` did not run; the
  journal has no line more; `f.lastProposal` is the same object; `noIds(repOf(f))` equals `r[2]`; one batch.
  After `fastForward()` and `settle()`: the snapshot is `s[5]`, `stepId` 5.
- TV-T24 [TV11] the same reader calling, in turn, `f.compose(({ probe }) => [probe()])`, `f.restore(wireOf(f))`
  and `f.reset(gameInput())`: each tells one `DETACHED_READONLY`; `probe` did not run; `stepId` 2, `epoch` 0.
- TV-T25 [TV11] detached on step 2, the first run of a new `autorun` of the representation calls
  `f.actions.probe()` inside `thrown`: `DETACHED_READONLY`; `probe` did not run; checked with `unmoved`.
- TV-T26 [TV12] after `rewindTo(2)`, a reader, armed, calls `f.actions.setTitle('late')` when the landing of
  `fastForward()` wakes it. After `settle()`: the title of the model and of the representation is `late`;
  `stepId` 6; `detached` `false`; two batches since the call; `errors` is empty.
- TV-T27 [TV13] a reader, armed, calls `f.fastForward()` when the landing of `rewindTo(2)` wakes it: `errors`
  holds one `INSTANCE_BUSY`; `stepId` 2. At the tip, a reader calls `f.rewindTo(0)` when the landing of
  `setTitle('x')` wakes it: one `INSTANCE_BUSY`; `stepId` is that of the tip.
- TV-T28 [TV10, TV11; DV25, 4] a `subscribe` reader, armed, calls `f.actions.probe()`; then the first run of an
  `autorun` calls `f.rewindTo(2)`. Afterwards: `errors` holds one `DETACHED_READONLY`; `probe` did not run;
  `noIds(repOf(f))` equals `r[2]`; one batch.
- **TV-T36 [TV13, TV10; DV25, 4] a reader that a landing which waited woke navigates** (new; for each of
  `autorun`, `subscribe`, `tracker`). The reader, armed, calls `f.rewindTo(2)`; then the first run of an
  `autorun` of the representation calls, once, `void f.actions.setTitle('x')`. Afterwards: `errors` is empty;
  `stepId` 2; `detached` `true`; `history.tip` 6; `noIds(repOf(f))` equals `r[2]`; two batches of the
  representation's container: the landing that waited (the title `x`), then the landing of the visit.
- **TV-T37 [TV13; DV25, 3] a pin of what is: `rewindTo` from the function of a computed of the
  representation** (new; it changes with the pin of `view-reader-call.test.ts` the day the call itself
  throws). `f.representationContainer.computed(() => { f.rewindTo(2); return 1 }).get()`, then `settle()`:
  `stepId` 2; `detached` `true`; the codes of `errors` are `['TRANSACTION_IN_COMPUTED']`; `noIds(repOf(f))`
  equals `r[5]`; no batch. Then `f.rewindTo(0)`, called outside: `r[0]`, one batch; `errors` still has one.

**`test/history-view-equivalence.test.ts`** (the harness; seeds 1 to 5; a failure names its seed and its call)
- TV-T29 [TV1 to TV4, TV14] the game. A pair: `timed(withViews, { history: 32 })` and `timed(withArrays,
  { history: 32 })`. Three rounds, every call made on both: sixty actions drawn by `draw`; two hundred `go` to a
  step drawn in `[oldest, tip]`; `fastForward()`, then twenty times (a `go` to a drawn step, `fastForward()`,
  one action). After each action that stepped, `rec[stepId] = noIds(repOf(views.f))`. After **every** call:
  (1) `noIds(repOf(views.f))` equals `noIds(repOf(arrays.f))`; (2) after a `go`, it equals `rec[step]`; (3) for
  `open`, `latest` and `texts`, `idsOf` equals `rowId(key, f.idOf(item))` of the items the plain function
  keeps, in its order, computed from `views.f.model`; (4) at most one batch of the views' representation
  container; (5) a row whose id was in a list before a `go` and is in it after is the same object. At the end
  `views.errors` and `arrays.errors` are empty. **Coverage, judged over the five seeds together** (ratified by
  the arbitration, as `f659847` codes it): one test more, after the seeds, fails when in none of them a `go`
  went back over a `removeTodo`, when in none a `go` went forward over an `addTodo`, or when in none a `go`
  crossed ten steps. The checks (1) to (5) stay per seed, at every call.
- TV-T30 [TV1 to TV3; JN13] the yard, with `found` and `written` (two joins, one on the main list) and
  `drawYard`: the same three rounds and the checks (1), (2), (4), and (3) on `entities` in the order of the
  model's list. Coverage, over the five seeds together, by a test after them: it fails when in none of them a
  `go` crossed a prefab removed and added again under its id.

**`test/history-views-entry.test.ts`** (two module registries, by `jest.isolateModules`: A requires `./r5-rig`
and `./history-rig` only; B requires `../src/views` first)
- TV-T31 [TV15; VE8] the registries differ: in A, a transformation that gives `view(…)` of `@warfog/projections`
  at a root key makes `create` throw the sentence of VE8; in B the same `create` shows the rows.
- TV-T32 [TV15] one scenario, run in A and in B on the board with `show` and `history: 16`: the six actions of
  H16, `rewindTo(2)`, `fastForward(4)`, `rewindTo(0)`, `fastForward()`, `setCount(3)`, a `restore` of the state
  taken after step 1. After each call the trace takes: the snapshot, the sorted control states, `repOf(f)`,
  `stepId`, `epoch`, `detached`, `history.length`, `oldest`, `tip`, the number of batches each container gave,
  whether the `id` of the last model batch is `history.lastStepBatch`, the status and step of each journal
  line, the number of errors, the runs of `show`. **The two traces are equal** (with each other; no literal).
- TV-T33 [TV15] the same scenario and the same equality with no transformation, and with a static one.
- TV-T34 [TV15; VE8, TV7] in A, a transformation that gives a chain of `@warfog/projections` when the title is
  `v`: `setTitle('v')` tells the error of VE8, `setTitle('w')` lands. `rewindTo(1)`: it returns, `stepId` 1,
  one error more with the sentence of VE8, `repOf(f)` as before the call. `rewindTo(0)` lands.

**Conditions of the lot, not jest tests.** The suites `history-*.test.ts` (H1 to H52) and `view-*.test.ts` of
`afbdb36` stay green with no test changed. **The measure of TV14**, on the PC of ME0, never on the Mac: the
bench cases `step, history on` and `walk d3 back and forward` of TL2, each with one filtered and sorted view
declared; M-on-1 read as "bytes kept per step, history on less history off, the view declared in both"; M-on-5
read after 10 000 steps and after 10 000 visits. A figure out of bounds comes back to the arbiter.
**It is owed and was not run** (2026-12-27): the green suite proves the rows, not the memory. Until it is
read, TV14 stands on the reading of the code alone, and no release note says that the history with views is
measured.

**Left to the reading, with no test** (the arbitration, 4): TV8, the order of `lastStepBatch` and of the feed
(no longer a rule); TV9, a `reset` that an exclusion refuses (thrown at `factory.ts:1367`, before the cut, by
the path TV-T20 pins; `view-rig` declares no exclusion); TV7 for a bad source or a bad place in the result of
a visit (thrown where TV-T9's refusal is, before the flush: `view-engine.ts:179-180`).

## The arbitration of the review (2026-12-27)

The review of the tests (Opus: PASS with changes, escalate yes), ruled by the designer on the code of
`1de2f51`, read and not run.

1. **TV-T20 never reached `uncut`: true. The rule is narrowed and a case is added.** `reconcile`
   (`factory.ts:1362`) and the exclusions of a `reset` (`:1367`) throw inside the root function, before the cut
   (`:1372`): TV9 (a) now tells the two places apart. TV-T20 keeps its scenario under its true title (refused
   before the cut; the error compared with a twin's). **A scenario that refuses after the cut exists, by
   reading**: a reconcile that removes the target of a plain reference and keeps the referrer is taken by the
   call and refused by the commit (`DANGLING_REFERENCE`): TV-T35, whose error code is its own proof.
2. **`uncut` does not give `under` back: not a bug, no fix, no test.** `under` is read by `unpush` and by
   `push` alone, each time after an `add` that has just written it (`history.ts:99-108`, `:110-120`,
   `:123-132`, `:135`). An `unpush` comes in the catch of the very step that pushed (`factory.ts:1815`,
   `:1828`) or at the undo of a held step (`:2023`), and while a step is held the instance is busy, so no jump
   reaches `cut` between the two (`:1313`, `:1337`). After any `cut`, given back or not, the next read of
   `under` follows a write of it. Nothing observable depends on it, so no test can be red first. *Allowed,
   not asked*: `Cut` may carry `under` so that `uncut` is the exact inverse, with the next change of
   `history.ts`; until then one comment at `uncut` says why it is left.
3. **The coverage of TV-T29 and TV-T30 over the five seeds together: ratified.** The oracle is the
   equivalence, and it stays per seed at every call. The coverage is a property of the sample drawn, not of
   the engine; asked of each seed it would only make the seeds be picked to pass. The text is amended.
4. **Rules with no test.** Become tests: a reader that a landing which waited woke navigates (TV-T36); a
   navigation from a computed of the representation, as a pin (TV-T37); a transformation that throws and an
   invalid result at a visit (TV-T38); a walk that fails, put back and not, with views (TV-T39); history off
   with views (TV-T40); the id of the row that comes back (TV-T7, amended). Already tested: a chain refused
   at step 2 of VW9 at a visit is TV-T9. Left to the reading: the list above.
5. **The measure of TV14 stays owed on the PC**, as said above.

**What this changes in `src`: nothing.** TV-T35 to TV-T40 are expected green on `1de2f51`; a red one is a
finding.

## For Daniel (what a developer can see)

Each follows from a rule he already has; none is new behaviour. They are his to confirm or change.

1. **Going to a step whose screen cannot be computed** (TV7): time moves (`stepId`, the model, `detached`), the
   screen stays as it was, whole, and the error is reported to `onError`. It is what plain arrays do today.
2. **An action called by a reaction of the screen while in the past** (TV11): refused with
   `DETACHED_READONLY`, never kept for later; when the screen's update woke the reaction, the error goes to
   `onError`.
3. **A reaction of the screen may itself call `rewindTo` or `fastForward`** the first time it runs, as it may
   call `restore`; the screen follows when that run is over. Woken by an update of the screen, it gets
   `INSTANCE_BUSY` (TV13).
4. **A view whose function reads something else than its item** shows wrong rows after a visit, in silence, as
   after a step (VW4): only the lint catches it. Time travel will show it more often than steps do.
5. **A row that left and comes back by a visit is another object with the same id** (TV4): what an app keys by
   the id is kept, what it keys by the object is not.
6. **A step that binds a transformation to a control state, on an instance with views**, is refused at each
   visit as it was at the step (TV6): the limit of the minimum version, seen again when travelling.
7. **After a `restore` called from a reaction of the screen**, `history` is already cut while the screen still
   shows the rows of before, until that run is over (TV8).

## Internal choices (the designer's)

1. The views are told nothing of time travel: no branch on `navigating`, `detached` or `stepId`. *One path for a
   step and for a visit is what makes TV1 a consequence and not a second implementation.*
2. A visit is followed by its changes, not by a rebuild. *A rebuild costs one pass per source at each call; a
   scrubber calls once per step.* The rebuild is the named fallback, ruled by the arbiter.
3. The cut is never given back after a batch left. *The model landed: the history cannot say otherwise.*
4. Nothing is kept per step for the views; a stored row or index per entry is refused. *TL7: no stored state;
   the views are computed from the state shown.*
5. A landing is made while detached. *It is Ravioli's write of what the position shows, not a call.*
6. The date of a flush is tested by a spy, in a file of its own. *Nothing public reads it in this lot.*

## Lot 2: fork (TV16 to TV24)

Status: **a contract, by the design arbiter (Fable), 2026-12-27**, on `spec/time-travel-lot2` at `400c080`. It
says what the views change in lot 2 of `TIME-TRAVEL.md`: `fork()` (TL11), the cut of a fork (TL6), the landing
of every jump by Crafter's fork (TL20), the pair (TL21), the journal (TL22), no `opener` (TL23), and the guards
and measures of that lot. **The arbiter read the code of `400c080` and ran nothing; lot 2 has no code.** It adds
no member, no option, no error code and no sentence. Where it is silent, TV1 to TV15 stand, and where they speak
of the end of the chain of a visit, they hold for the end of the chain of a `fork()`.

**In short.** A `fork()` writes nothing in the model, so the views have nothing to compute: they show after it
what they showed before it, with the same objects. Of the points read, seven are "no change", each with its
reason, and two are new. (1) From lot 2 the batch of a jump or of a `fork()` takes the number of the step landed
on, not the next number, and Crafter's epoch moves: **the container adapter of the projections, which knows a
successor by the next number alone, would take every `restore`, `reset` and `fork()` for a gap and build every
view again, with no test turning red** (TV18). (2) The guards and the measures of lot 2 are read with a view
declared (TV24).

### Words

A **fork batch** is the one batch a `restore`, a `reset` or a `fork()` gives from lot 2 on (TL20):
`{ id: k, epoch: e + 1, forkFrom: k, base: { epoch: e, id: b }, patches }`, k being the step landed on and
(e, b) the pair the container had. The **arrival** is the replay of the reactions after it (RS10). The **feed**
is the container adapter of the projections (`VIEWS.md`, AD1 to AD4), to which Ravioli gives every batch of the
model's container (`view-engine.ts:149-151`); it **stands on** the batch it took last. In this section a
**landing** stays the write of the representation (the words of lot 1); on the model's side the text says "a
jump" or "a `fork()`".

### The rules

- **TV16. A view shows the state forked on** (TL11; RS11). After a `fork()`, made from a step visited, from the
  base or at the tip, each view shows what TV1 says for the model as it stands, and the fork did not write the
  model: **the rows it showed for the step the instance stood on, each the same object, in the same order**; a
  `count()` is the same number. The end of the chain runs once for the call, after the arrival (RS11): the
  transformation once, one flush, one landing (TV3). When the reactions of the arrival propose nothing, **no
  function of a view runs, no batch of the representation's container leaves, no reader of the representation
  wakes**, and `instance.representation` is the same object. When they propose, what stands is step
  `stepId` + 1 of the new epoch: it is followed by its changes as any step, and it lands in that one landing,
  with the fork. An awaited reaction makes `fork()` return at its first wait (U3); the landing is made when the
  chain is over.
  **The one exception is that of TV7.** When the landing of the visit did not land (the transformation threw,
  a view faulted, the views are refused at that step: TV6), the representation still shows what it showed
  before the visit, and the landing of the fork is the "next landing" of TV7. If it lands, it shows the model.
  If it fails for the same reason, the fork stands (RS13), the error is told once more by S16, and the
  representation stays whole as it was: **it may then show rows of the branch the fork has just dropped, on an
  instance that takes actions again**, until a landing lands. It is what a step whose transformation fails
  does at the head today (V21). A view that the visit left faulted is built again at the flush of the fork, as
  at any flush (`core/projection.ts:133`): its functions run then.
- **TV17. The date and the transformation of a fork.** The date of the flush is the position when the flush is
  made (TV5): `[e + 1, k]` after a `fork()` made on (e, k) whose arrival proposed nothing; `[e + 1, k + 1]`
  when the arrival made a step that stands. **A date never names two contents** (TL16): when the fork left a
  branch, `[e, k + 1]` was its first step, and `[e + 1, k + 1]` is the new one. One content may bear two dates: a step j at or below the
  fork step is dated `[e, j]` when it is visited before the fork and `[e + 1, j]` after it (TL21, 3). Nothing
  reads the date in this lot. **The transformation** is chosen by the control states of the position, which a
  fork does not move (the same frozen list): `bound` is what it was at the visit, and VW15 is judged at a fork
  as at a visit (TV6). A position whose control states choose a bound transformation, on an instance with
  views, tells `PROJECTION_VIEWS_CHANGED` at the fork as it did at the visit, and the fork stands. **From lot 2
  the two epochs of `VIEWS.md` DS3 are one number** (TL21, 1: `instance.epoch` is `instance.container.epoch`);
  the date still takes `instance.epoch`.
- **TV18. The feed follows a jump and a fork by their changes** (new; it amends `VIEWS.md` AD2 and AD3, and
  keeps DV24 and FD6 true; written there on 2026-12-28 as its amendment AM22).
  *What lot 2 breaks if nothing is done.* The feed keeps one number, and takes a batch only when its `id` is
  that number plus one and its epoch is the container's (`adapters/container.ts:164`; AD2: "Crafter's
  `container.epoch` is the one the container was born with and nothing moves it"). From lot 2 the batch of a
  jump or of a fork has the `id` of the step landed on, and Crafter's epoch moves with it. The `id` of the fork
  batch of a `fork()` is never the feed's number plus one (it is `stepId`, at most the number the container
  had); that of a `restore` is so only when the step it is given happens to be. So the adapter as it is calls
  the engine's `reset()` at every `restore`, `reset` and `fork()`, **on every instance that has a view, history
  off included**, and the next flush loads every source from a hydration of the whole model and builds every
  view. By reading, the rows are right and stay the same objects (the output writes an `assign` as its
  difference with what it wrote: `adapters/representation.ts:704-721`), so **no test of `cacd2b5` turns red**.
  But every function of every view then runs for every item, at each jump and at each fork: a `restore` that
  changes one item, which is the delta path today (`VIEWS.md:1563`, "no `reset()` of the engine"), becomes one
  pass over each source, and a `fork()`, which writes nothing, costs the size of the model.
  *The rule.* **The feed stands on a pair** (epoch, number): the container's at the attach, then that of each
  batch it takes. Standing on (e, n), its successor is:
  1. a batch with no `forkFrom` whose pair is (e, n + 1), an absent `epoch` read as 0: fed, as today;
  2. **a batch that carries `forkFrom` and whose `base` is (e, n)**, whatever its `id` is (lower, equal, or
     higher by any count): fed by its `patches`, which may be none, on the delta path; the feed then stands on
     (`batch.epoch`, `batch.id`). It is the rule of Crafter's `applyBatch` (EP13, EP14; TL20).

  Any other batch is not the successor, as today: it is not applied, the engine is `reset()`, and the feed
  takes the pair of that batch. **A batch that carries `forkFrom` is judged by its `base` alone, never by its
  number**; one whose `base` cannot be read is no successor. In AD3 and in the adapter's `resolve`, "the
  container stands where the feed stands" is the equality of the pair; a container that is in another epoch
  than the feed's, or below its number in the same epoch, makes the flush start again from the container (the
  branch of a number given back: `adapters/container.ts:133`). Rulings J1 and J4 are unchanged and read on
  pairs: "the highest number refused" is said of one epoch, as the code already keeps it (`:97-103`).
  *What follows.* A `restore` and a `reset` are followed by their changes, as today (DV24, FD6): the functions
  of a view run once at most for the items the fork batch names, and for the rows their joins name (JN5); a
  row whose item is in both states is the same object. A `fork()` feeds no change: no function runs (TV16). A
  jump that changes nothing, which now sends a batch (TL20), feeds none either. No view is built again because
  of a jump or of a fork, and no `PROJECTION_INTERNAL` is told. The rule is the adapter's, so it holds wherever
  the adapter is attached: on the model's container of an instance, and on a Crafter container that follows
  another by `applyBatch`, whose listeners are given the fork batch with the pair already moved (test 65 of
  the Crafter half). A free container builds no epoch and has no fork (EP18): there the pair is the number
  alone, and nothing changes.
  *Where.* `packages/projections/src/adapters/container.ts` alone: no file of the core of the projections
  (the engine still reads `batch.patches` only: FD0), and no file of `packages/ravioli-next/src`. Its guard
  and its measures are TV24.
  *The fallback, if it is not built.* Lot 2 then ships with the rebuild described above. TV16, TV17 and TV19
  to TV23 hold (the rows are right); the sentences "no function of a view runs" (TV16) and "by their changes"
  (this clause) are suspended, and the release notes say what a `restore` then costs. The arbiter rules it;
  the coder does not take it alone.
- **TV19. Ids: no change.** From lot 2 the default id of a node created after a jump or a fork carries the
  epoch (EP19; TL20, "Ids"). `rowId(place, id)` and `rowKey(place, id)` take any text as an id and escape `/`
  and `~` alone (SK9, DV16; `names.ts:346-352`): an id with an epoch is a text like another, **and nothing
  parses it** (TL20), the views included. A join finds its target by the text of its `$id` (JN16), read from a
  reference or given by `key`: the same. What EP19 gives the views is said here so that it is tested: **in the
  life of one container, a row never takes, by a default id, the id that the row of another item had.**
  Without EP19 the first item created at step k + 1 of the new epoch would take the id of the item that the
  branch left created at its own step k + 1, and its row with it: what an application keeps under the id of a
  row (a selection, an animation) would pass to another item. An id the application gives itself may come
  again, in any epoch: its row is then another object under the same id (TV4; H51). The limit of TL20 (two
  lives of a container: F39) is a step refused with `DUPLICATE_ID`: no batch, nothing fed (DV24).
- **TV20. The order of a fork, and a landing that waits.** The order of a `fork()`, on an instance with views:
  1. the root transaction, Crafter's fork (TL20): no node is written, the branch ahead leaves the buffer
     (TL6), the epoch opens;
  2. the commit, then the fork batch leaves: `history.lastStepBatch` is set and the views are fed it (TV18: no
     patch). Which of the two comes first is not a rule (TV8);
  3. the arrival is replayed (RS10); a step it makes is fed as any step;
  4. at the end of that chain: the transformation, the flush (its date: TV17), and the landing, made at once
     or waiting (DV25).

  From 1 on, `epoch` is one more, `detached` is `false` and `history.tip` is `stepId`, also while the landing
  waits and the representation still shows what it showed.
  **TV8 and TV9 stand, with Crafter's fork for the root transaction of a jump.** In TV8, 2, the batch that
  leaves is a fork batch, which the views take as their successor (TV18). In TV9 (a), a jump refused at its
  commit leaves the pair of the container where it was (EP7): the cut is given back, no batch left, and the
  feed still stands where the container stands, so nothing is reset. A `fork()` whose landing does not commit
  is the same (TL11); no documented call reaches it.
  **`landQueued` is not concerned by Crafter's fork.** A landing that waits is a write of the representation's
  own container (`view-engine.ts:222-239`; `factory.ts:686-690`), which has no epoch and no fork (EP18;
  TL20). Whether the model may be written is judged by Ravioli before it calls Crafter, for `fork` as for
  `transaction` (RS3; TL20; `factory.ts:1297-1300`, `:1313`), so the four cases of DV25 read as they are. In
  TV10, "a chain or a navigation call" reads "a chain, a navigation call or a `fork()`".
  **A reader that forks is a reader that navigates** (TV13). `fork()` called by a reader that a landing made
  inside a chain, a navigation call or a fork woke: `INSTANCE_BUSY` (TL11, 3; Finding 13), told once by S16,
  nothing changed. Called in the first run of a reader, or by a reader that a landing which waited woke:
  allowed, as a `restore` is there (DV25, 2 and 4): the model's side moves before the call returns, and its
  landing is the one landing of that wake phase (TV10).
- **TV21. A follower, the journal, `opener`: no change.** The views are the follower that TL16 asks for from
  lot 2 ("Who skips what"): they are given every batch, the navigation batches included, and apply them all
  (TV2). They read neither `lastStepBatch` nor the journal (TL22), and open no transaction (TL23). Of a fork
  batch, the adapter reads `forkFrom` and `base` to judge its place (TV18), and the engine its `patches`. The
  representation's container has no epoch and gives no fork batch: a replica of the representation (DV18)
  follows what is shown, and a `fork()` that changes nothing shown sends it nothing. **A fork received** (TL17,
  TL18) is lot 6: it is written by Crafter's `fork` on the node's own container, so it leaves as a fork batch,
  and TV18 is already its rule.
  *Left to the connection layer (L6 of the views, not built), to read again when it opens:* an epoch that
  moves with no change of rows reaches no sink, since a date is handed to the sink calls of its flush (DS3)
  and a `fork()` makes none; and by DS4, 5, "another `epoch`" is a new snapshot, here of rows that did not
  change.
- **TV22. With no view, the entry loaded or not; history off.** An instance with a history and no view is the
  instance of lot 2 of `TIME-TRAVEL.md`, whether `@warfog/ravioli-next/views` is loaded or not (TV15): for the
  same calls, forks and jumps included, the same states, representation, batches of both containers with
  their pairs, `forkFrom`, `lastStepBatch`, journal lines and errors; what F1 to F43 pin holds in both. The adapter
  is attached with the first view of an instance (`view-engine.ts:149`): TV18 costs an instance with no view
  nothing. Slot empty and a chain in the result at the arrival of a fork: the error of VE8, told by S16; the
  fork stands. History off and views: `fork()` throws `HISTORY_DISABLED` (TL2) and nothing of the views moves;
  **the `restore` and the `reset` of such an instance are the jumps of TV18**, which concerns every instance
  that has a view.
- **TV23. Memory across a fork.** TV14 stands. The branch a fork drops leaves nothing in the views: its
  entries and their batches are released at the commit (TL6), and the views hold what the state shown needs
  and nothing of a step that is not shown (the rows, the index entries and the copies of the items that only
  that branch held left when the visit crossed their steps back). The fork batch of a `fork()` has no value to
  keep or to freeze. **What the views hold follows the model and the views, never the number of forks made
  nor the length of the branches dropped**; M-fork-4 of `TIME-TRAVEL.md` holds with a view declared (TV24).
- **TV24. Guards and measures, with a view.** Conditions of the lot, beside G2-off and M-fork of
  `TIME-TRAVEL.md`; not jest tests. The parent, the protocol, the words and the machine are theirs (`LOT1`;
  `GOFF` 3; on the PC, never on the Mac). **Every number is fixed here, before any figure.** "With a view" is:
  one filtered and sorted view of the list the case writes, as in the measure of TV14.
  **The view, fixed on 2026-12-28 before any figure** (the first bench commit chose it; no text gave one):
  `view(list).where(t => t.id % 4 !== 3).map(t => ({ key: t.id, name: t.name })).orderBy('key')`, given as
  the representation, on the list of the bench model (`list` in `gate.js` and `history.js`, `items` in
  `abc.js`). One item in four is left out; a row is the id and the name, sorted by the id, so renaming an
  item changes one row and moves none. The measure of TV14 takes the same view.
  - **(G2-view-1) On the diff**, read by the reviewer on the uncommitted diff.
    `git diff LOT1 -- packages/projections/src`: `adapters/container.ts` alone differs. On the path of a step,
    against `LOT1`:
    - in `feed`, an ordinary batch costs **one read of `forkFrom`, kept in a local, and two tests of that
      local against `undefined`**: one where the successor is judged, one where the batch is fed (a fork batch
      is fed by a function of its own; with one test the feeding of a successor would be written twice). Its
      epoch is compared with the epoch the feed keeps where it was compared with the container's;
    - in `resolve`, **one comparison of the epoch more**: the equality of the pair, which TV18 asks for (a
      batch given late, the container standing at its number in a later epoch, would otherwise be answered
      with the state of another branch);
    - in `snapshots`, one comparison of the epoch more.

    Nothing else: for a successor that carries no `forkFrom`, no second read of `forkFrom`, no read of `base`,
    no write of the epoch the feed keeps, no call and no `try` that `LOT1` has not. What the list costs is
    measured by G2-view-2, whose threshold does not move.
    *Amended by the arbiter on 2026-12-28, on the review of `ee08309` (Opus: the code meets TV18).* The first
    writing counted the read of `forkFrom` and the comparison of `snapshots` alone. It left out the test of
    what is read, its second use, and the comparison in `resolve`, which TV18 itself asks for: the guard is
    brought to the rule, and the code drops nothing.
    *The parent, on 2026-12-28, after the merge `b4790b9`:* `LOT1` is dev `1e7b62b` (`TIME-TRAVEL.md`, "Lots"),
    which holds `join` with `by`. Against it `adapters/container.ts` alone differs, as written; against the
    commit this guard was first read on, eight more files of `packages/projections/src` would, and they are
    `join`'s. `join` added one line to that file, a field of the type `CollectionLink`, outside the path of a
    step and outside what lot 2 changed: the diff read on `ee08309` is the diff against `1e7b62b`, and the
    reading stands. The lines cited for TV18 below are one lower than in the file as it is now.
    `view-engine.ts`, `view-slot.ts` and `views.ts` of
    `packages/ravioli-next/src` are those of `LOT1`, and lot 2 adds to `factory.ts` no line that names the
    views: the end of the chain of a fork is `present`, as after a jump (`factory.ts:1404`, `:696-721`).
  - **(G2-view-2) An ordinary step with a view does not lose.** `step, history on`, and the same step with the
    history off, each with a view, at 2 000 and 50 000 nodes: the lot against `LOT1`, t = 1.05, no `LOSS`
    left after the reruns.
    **The cases (arbiter, 2026-12-28, before any figure; the threshold does not move).** The step of
    `step, history on` writes a root field, which the view does not read: it runs `feed` and nothing of the
    list of the view. The guard is therefore read on two sets, by the same rule: the two named cases
    (`history.js --mode nav --view`, with `--history true` and with `--history off`), and the seven step
    cases of `gate.js --view` (`root field`, `element field`, `push / pop`, `map value`,
    `set member of 1000 (toggle 7)`, `step without change`, `list sort`), with `--history true` and
    without. `creation` and the other cases of `gate.js` carry no verdict here.
  - **(G2-view-3) A `restore` with a view stays on the delta path.** A new case, `restore, one leaf differs`,
    history off, with a view, at 2 000 and 50 000 nodes, timed around `restore` alone: the lot against
    `LOT1`, t = 1.05, no `LOSS` left.
  - **(M-fork-1v) A fork with a view does not follow the size.** `fork() at the tip` and
    `rewindTo d1 then fork()`, timed around `fork()` alone, with a view and no reaction. x is 50 000, ref is
    2 000, t = 1.10: holds when no `LOSS` is left (TV16, TV18; DV21: a landing that changes nothing does not
    follow the size of the views).
  - **(M-fork-4v) The heap.** M-fork-4 as written, with a view declared in both arms, k being read with the
    view declared (the reading of TV14): holds when `g <= T5`.
    **Two cases (arbiter, 2026-12-28, before any figure).** `root field`, which is M-fork-4 as written, and
    `element field` (each of the ten steps of a round renames one item of the list). A branch that wrote
    nothing of the list leaves nothing in a view whatever the code does, so the first alone would not show
    TV23. Each holds when `g <= T5`, k being that of the same write, read with the view declared
    (`history.js --mode kept --view`, in epoch 0). Both arms have `history: 16` and the view; the arm off
    makes no `rewindTo` and no `fork()` (M-fork-4, as read on the same day).

  One missed: the lot comes back to the arbiter before it ships; no threshold is moved by whoever measures.
  The bench commit of lot 2 gains these cases, by its own author. The measure of TV14 stays owed and is not
  replaced by these. M-fork-2 is not asked with a view: nothing a view holds follows the length of the path
  (TV14).

### How the code of `400c080` meets them (read, not run)

| Rule | Where |
|---|---|
| TV16 | `factory.ts:1404`: a jump sets `standing = 1`, and its arrival ends in `present` (`:696-705`) → `show` → `views.show` (`:708-714`); the `fork()` of lot 2 lands the same way (TL11). `view-engine.ts:173-185`: with nothing fed the flush finds nothing changed, and `commitWith` writes nothing |
| TV17 | `factory.ts:669`, called at each flush (`view-engine.ts:204`); `:631-642` (`transform`, `bound`); `view-engine.ts:188-200` |
| TV18 | At `400c080`, before its code: `adapters/container.ts:90` (one number), `:117` (`resolve`), `:133-134` (`snapshots`), `:164-167` (the successor: the number plus one and the container's epoch; else `reset()`), `:160`, `:178-180` (J1, J4, already by epoch). **At `ee08309`, its code** (row added on 2026-12-28): `:90-91` (the pair), `:118` (`resolve`: the equality of the pair), `:124-129` (`restart` takes the container's pair), `:135-144` (a fork batch fed: the epoch moves before the engine reads, and a refused call gives it back), `:150-151` (`snapshots`: another epoch, or a number given back, starts again), `:182-185` (the successor: with no `forkFrom`, the number plus one and the feed's epoch; with one, its `base` alone), `:186-189` (what is not: `reset()`, the pair of that batch), `:191-193` (fed), `:177`, `:199-204` (J1, J4) |
| TV19 | `names.ts:346-352`; the segments of RFC 6901 in `adapters/representation.ts` |
| TV20 | `factory.ts:1358` (the root transaction of a jump, which becomes Crafter's fork), `:1372`, `:1379` (the cut, given back); `view-engine.ts:222-239`; `factory.ts:686-690`; `:1297-1300`, `:1313`, `:1433` (busy is read on the model's container) |
| TV22 | `view-engine.ts:149-151`; `factory.ts:710-721` |
| TV23 | `history.ts:25-29`; `core/source.ts:3` |

**What must change in `src` for the views: `packages/projections/src/adapters/container.ts`, and nothing
else.** *Not to add*: a test of `forkFrom`, of the epoch or of `detached` in `view-engine.ts`, in `factory.ts`
or in the core of the projections; a `feed.reset()` at a fork.

**To amend in `VIEWS.md` with the code of the lot** (**done on 2026-12-28: AM22, below**; not in this writing:
its text is true of the code as it stands): AD2 (the pair; its parenthesis "nothing moves it"; the successor of a fork batch) and AD3 (the pair);
the design choice at line 3000 ("one number kept by the adapter is enough, since Crafter's epoch never moves");
the row of the root reconciled, line 1563 ("one batch that is the next number"); the note of lines 3499 to
3503 and DS3 ("two epochs exist"); DV24 ("an ordinary batch of the model"). In this file, TV2 ("the successor
by its `id` and by Crafter's epoch", which stays true of a navigation batch: it carries no `forkFrom`) and
TV8, 1, take a pointer to TV18 and TV20.

**Owed on 2026-12-28, the adapter's code being in at `ee08309`, and done the same day (the next paragraph)**
(the arbiter's ruling). The list above
stays owed and is written once, as one amendment of `VIEWS.md` (its next number in the table of amendments,
AM21 if none came before; one did, on `feature/join-key`, so it is AM22), **with the code of the Ravioli half and before the lot is merged into `dev`**:
half of the list (line 1563, DS3, DV24) is still true until a jump of an instance lands by Crafter's fork,
and AD2 and AD3 are not amended alone. **From `ee08309` until that amendment, TV18 prevails over AD2, AD3 and
choice 25 of `VIEWS.md` for the container adapter**: where they say "the number", read the pair. The same
amendment takes the places that repeat them and that the list did not name: the row 3 of the summary (line
139, "the number of the last batch fed"), the rulings J1 and J4 (lines 303 and 306, read on pairs), the
comment of `reset()` in the surface (line 858) and the sentence of section 9 (line 1469). The row of TV18 in
the table above is done.

**Done on 2026-12-28: `VIEWS.md`, AM22**, written with the code of the Ravioli half (`41752e1`, fixes
`e8b86a0`) and before the merge into `dev`. *Its number is AM22, not the AM21 foreseen above*: AM21 is taken
in `VIEWS.md` by the row of `feature/join-key` (JK13, the fourth argument of `join`), merged into `dev` before
this lot. Every place of the two lists is written, found by its words (the line numbers above have moved),
each sentence read against `adapters/container.ts`, `factory.ts`, `history.ts` and
`read-container.ts` as they stand; nothing is decided there. With them, the places of `VIEWS.md` that repeat
the same sentences and that neither list named: the rows 4 and 17 of the summary, FD0 ("an ordinary batch"),
the last sentence of AD3 on a `restore`, the sentence of AD2 on a batch never given (a fork batch never given
is seen: AF6), VW5, the row of `feed.test.ts` in section 19, and the note of the part "API" on the date. TV2
and TV8, 1, have their pointer. **TV18 no longer prevails over AD2, AD3 and choice 25: they say the same.**

**The order of the work.** The Crafter half green; then the adapter (AF1 to AF6 red, its code, its review
under G2-view-1; the first case of AF4 turns green as soon as Crafter's `fork` exists, since today's adapter
rebuilds on any number that is not the next: the second case, `n + 1`, is the one that tells the rules apart); then the Ravioli half, F1 to F43 with TV-T41 to TV-T58.

### The tests to write

A test author who is not the coder; committed alone, before the code. None is run before the gate of
`TIME-TRAVEL.md` ("Lots") opens, and Ravioli's are run for the first time once the Crafter half is green, as
F1 to F43 are. **Red by construction**: every test that calls `fork()`. **Pins, expected green on the branch
as it is** (read, not run; one that is red before any code of lot 2 is a finding): TV-T47 and part (b) of
TV-T48: what lot 2 must not break has no red phase. No test compares a batch of the model, a path of a patch
or a hydration with a literal (TL3), **and none parses an id or compares it with a literal** (TL20). The
tests that the two points of lot 2 for Daniel decide carry the tags of F1 to F43: `[Daniel-1]` (what the
reactions of a fork are given), `[Daniel-2]` (`fork()` at the head).

**The rig.** `test/history-view-rig.ts` gains one function; those of lot 1 are unchanged, and no existing
test file is edited.
- `arriving(name, ...args)`: an `extend` for `timed`, `x => x.addStepReaction({ runOnInit: false,
  when: ({ outcome }) => outcome === undefined, do: ({ actions }) => { void actions[name](...args) } })`: a
  reaction that proposes at every arrival and at no step.

`mirrorOf`, `same`, `pair` and `still` are those of `test/history-rig.ts`. "Counted" is a transformation
wrapped so that its runs are counted. `rowKey` is taken from `../src/views`.

**`test/history-view-fork.test.ts`** (`timed(standard(runs))`, counted; unless said, the five steps of
`history-views.test.ts`, with `r[k]` and `ids[k]` as there; `shown` is `batchesOf(f.representationContainer)`)
- TV-T41 [TV16, TV18] a fork from the past. `rewindTo(2)`; `rows = rowsOf(f.representation.open)`,
  `rep = f.representation`; an `onRep` reader of `title`, of the texts of `open` and of `openCount`;
  `clear(runs)`. `f.fork()`: `[f.epoch, f.stepId, f.detached]` is `[1, 2, false]`; `noIds(repOf(f))` equals
  `r[2]`; `idsOf(f, 'open')` equals `ids[2]`; each row of `open` is the object of `rows` at its rank;
  `f.representation` is `rep`; `shown` gained nothing; the reader did not run; `runs.where`, `runs.map` and
  `runs.count` are empty; the transformation ran once more; `errors` is empty. Then `clear(runs)`,
  `await f.actions.setText(1, 'Z')`: each of the three runs is `['Z']`; one batch. `rewindTo(2)`: `r[2]`.
  `rewindTo(0)`: `r[0]` (across the fork step). `fastForward()`: the texts of `open` are `['Z', 'c']`.
  `fastForward(4)` is `OUT_OF_BUFFER`.
- TV-T42 [TV16] `[Daniel-2]` at the tip, twice. No navigation; `rows`, `clear(runs)`; `f.fork()`:
  `noIds(repOf(f))` equals `r[5]`; the rows are the same objects; `shown` gained nothing; the three runs are
  empty; `epoch` 1. A second `f.fork()`: the same, `epoch` 2.
- TV-T43 [TV16; RS11] `[Daniel-1]` the arrival proposes: one landing for the fork and the step.
  `timed(standard(runs), {}, arriving('setTitle', 'r'))`, counted; steps `setText(1, 'B')`, `toggle(0)`,
  `setTitle('t')`; `rewindTo(1)`; `rows`; a reader of `title` and of the texts of `open`; `clear(runs)`.
  `f.fork()`, `settle()`: `[f.epoch, f.stepId]` is `[1, 2]`; `f.representation.title` is `r`; `shown` gained
  exactly one batch; the reader ran once more; the transformation ran once more; the three runs are empty;
  each row of `open` is the object of `rows` at its rank; `errors` is empty.
- TV-T44 [TV16, TV17, TV7; VW15] a fork on a step whose views are refused: bound. The instance and the steps
  of TV-T9 (`setMode('edit')`, one error; `setMode('play')`; `toggle(0)`; `r[0]` at creation, `r[3]` at the
  tip). `rewindTo(1)`: `errors` has two; `noIds(repOf(f))` is `r[3]`. `f.fork()`: it returns;
  `[f.epoch, f.stepId, f.detached, f.history.tip]` is `[1, 1, false, 1]`; `errors` has three, the third
  checked by `expectError(e, 'PROJECTION_VIEWS_CHANGED', Sentence.changed)`; `noIds(repOf(f))` is still
  `r[3]`, the rows of a branch that is gone; `shown` gained nothing. `await f.actions.setMode('play')`:
  `stepId` 2; one batch; `noIds(repOf(f))` equals `r[0]`; `errors` still has three.
- TV-T45 [TV16, TV7; V21, RS13] the transformation throws at the arrival of a fork (the twin of F43 and of
  TV-T38). `inner = standard()` and a flag `broken`: `args => { if (broken) throw new Error('bad'); return
  inner(args) }`. Steps `setText(1, 'B')`, `toggle(0)`, `setTitle('t')`; `rewindTo(1)`: `noIds(repOf(f))`
  equals `r[1]`; `before = repOf(f)`; `broken` on. `f.fork()`: it returns; `[f.epoch, f.stepId, f.detached]`
  is `[1, 1, false]`; `errors` has one error; `repOf(f)` equals `before`; `shown` gained nothing. `broken`
  off, `await f.actions.setTitle('n')`: one batch; the title is `n`; the texts of `open` are those of `r[1]`.
- TV-T46 [TV16, TV7; VW11] a view that faulted at the visit faults again at the fork. `open` maps with a
  function that throws on the text `boom` (as TV-T22). Steps `setText(0, 'boom')` (`errors` has one),
  `setText(0, 'ok')`; `before = repOf(f)`. `rewindTo(1)`: `errors` has two; `repOf(f)` equals `before`.
  `f.fork()`: it returns; `[f.epoch, f.stepId, f.detached]` is `[1, 1, false]`; `errors` has three, the third
  `PROJECTION_FUNCTION_THREW` with its `FaultSentence`; `repOf(f)` equals `before`; `shown` gained nothing.
  `await f.actions.setText(0, 'fine')`: one batch; the texts of `open` are `['fine', 'b', 'c']`; `errors`
  still has three.
- TV-T47 [TV18; DV24, FD6] **a pin**: a `restore` and a `reset` are followed by their changes, the history
  off and on (`it.each([false, true])`, `timed(standard(runs), { history })`). `start = wireOf(f)` at
  creation; steps `setText(1, 'B')`, `toggle(0)`; `kept` is the row of `c`; `clear(runs)`. `f.restore(start)`:
  the texts of `open` are `['a', 'b', 'c']`; `sorted(runs.where)`, `sorted(runs.map)` and
  `sorted(runs.count)` are each `['a', 'b']` (the two items that differ; `c` did not run); the row of `c` is
  `kept`; `shown` gained one batch; `errors` is empty. `clear(runs)`, `f.reset(start.data)`, which changes
  nothing: the three runs are empty; `shown` gained nothing; `f.epoch` is 2. `clear(runs)`,
  `await f.actions.setText(2, 'C')`: each run is `['C']`.
- TV-T48 [TV19; EP19] ids that carry the epoch. (a) `timed(standard())`: `addTodo('d', 4)`
  (`idD = f.idOf(f.model.todos.at(3))`), `setTitle('t')`; `rewindTo(0)`; `f.fork()`; `addTodo('e', 4)`:
  `idE = f.idOf(f.model.todos.at(3))` is not `idD`; `idsOf(f, 'open')` holds `rowId('open', idE)` and not
  `rowId('open', idD)`; `f.representation.open.getById(rowId('open', idE))` is the row whose text is `e`, and
  `rowKey('open', f.idOf(row))` is `idE`. `rewindTo(0)`, `fastForward()`: `idsOf(f, 'open')` is the list it
  was before the two calls. (b) **A pin**, `timed(standard(), { history: false })`: `addTodo('d', 4)` (`idD`);
  `f.restore(wireOf(f))`; `addTodo('e', 5)`: the last line of the journal is `stepped`; `idE` is not `idD`;
  `idsOf(f, 'open')` has five different ids, and holds `rowId('open', idD)` and `rowId('open', idE)`.
- TV-T49 [TV22; TL2] history off, with views. `timed(standard(), { history: false })`, one step;
  `code(() => f.fork())` is `HISTORY_DISABLED`; the texts of `open`, `stepId`, `epoch` and
  `f.container.batchId` are unmoved; no batch of either container.

**`test/history-view-fork-join.test.ts`**
- TV-T50 [TV16, TV18; JN5] a fork with a join. `yard(named(runs))` and the six steps of
  `history-view-join.test.ts`, `c[k]` as there. `rewindTo(3)`: the column of `a` is `'Uno'`; the rows of
  `entities` are kept; `runs.key` and `runs.map` are emptied. `f.fork()`: the column equals `c[3]`; the rows
  are the same objects; `runs.key` and `runs.map` are empty; no batch of the representation's container;
  `errors` is empty. The runs emptied, `await f.actions.renamePrefab(0, 'Eins')`: the column of `a` is
  `'Eins'`; `runs.key` and `runs.map` equal those a twin recorded for the same call made as its step 4, after
  steps 1 to 3, with no visit and no fork (compared with the twin, not with a literal).
- TV-T51 [TV19; JN16, EP19] a join finds a target whose id carries the epoch. `yard(found)`, and a twin
  `yard(written)`. On the first: `addEntity('x')` (`idX = f.idOf(f.model.entities.at(2))`),
  `setInside(0, 2)`; `rewindTo(0)`; `f.fork()`; `addEntity('y')`, `setInside(0, 2)`. On the twin:
  `addEntity('y')`, `setInside(0, 2)`. `f.idOf(f.model.entities.at(2))` is not `idX`; `noIds(repOf(f))`
  equals the twin's (the row of `a` reads `inside: 'y'`). Then `rewindTo(1)`, `rewindTo(0)`, `fastForward()`
  on both: equal after each. `errors` is empty on both.

**`test/history-view-fork-date.test.ts`** (the spy of `history-view-date.test.ts`, written again in this file)
- TV-T52 [TV17] the dates. `start = wireOf(f)` at creation; three steps; `rewindTo(1)`; `fork()`;
  `setTitle('x')`; `rewindTo(0)`; `fastForward()`; `fork()`; `f.restore(start)`. The dates recorded from the
  first step on are `[0, 1]`, `[0, 2]`, `[0, 3]`, `[0, 1]`, `[1, 1]`, `[1, 2]`, `[1, 0]`, `[1, 2]`, `[2, 2]`,
  `[3, 0]` (`[Daniel-2]`: the ninth). On a second instance, made with `arriving('setTitle', 'r')`
  (`[Daniel-1]`): three steps, `rewindTo(1)`; then `fork()` and `settle()` record exactly one date, `[1, 2]`.

**`test/history-view-fork-landing.test.ts`** (`timed()`; "the run" as in `history-view-landing.test.ts`)
- TV-T53 [TV20, TV10; DV25, 2] the first run of a reader rewinds, then forks. Steps `setText(0, 'A')`,
  `toggle(1)`, `setTitle('t')`, `r[k]`. The run calls `f.rewindTo(1)` then `f.fork()`, and records
  `[f.stepId, f.epoch, f.detached, f.history.tip, textsOf(f.representation.open)]`:
  `[1, 1, false, 1, ['A', 'c']]`. When `autorun` has returned: `noIds(repOf(f))` equals `r[1]`; one batch;
  `errors` is empty; `code(() => f.fastForward(2))` is `OUT_OF_BUFFER`.
- TV-T54 [TV20, TV13; DV25, 1 and 4] a reader that forks (the five steps of `history-views.test.ts`; for each
  of `autorun`, `subscribe`, `tracker`, by `wakeOnce`). (a) *Woken inside a navigation call*: the reader,
  armed, calls `f.fork()` when the landing of `rewindTo(2)` wakes it. `rewindTo` returns; `errors` holds
  exactly one error, of code `INSTANCE_BUSY`, whose message contains `fork`; `epoch` 0; `detached` `true`;
  `history.tip` 5; `noIds(repOf(f))` equals `r[2]`. (b) *Woken by a landing that waited*: on a new instance,
  the reader, armed, calls `f.fork()`; then the first run of an `autorun` of the representation calls, once,
  `f.rewindTo(2)`. Afterwards: `errors` is empty; `[f.epoch, f.stepId, f.detached, f.history.tip]` is
  `[1, 2, false, 2]`; `noIds(repOf(f))` equals `r[2]`; one batch of the representation's container in all.

**`test/history-view-fork-equivalence.test.ts`** (the harness of `history-view-equivalence.test.ts`, written
again with forks and jumps; seeds 1 to 5, and three more for the yard (TV-T56); a failure names its seed and
its move)
- TV-T55 [TV16, TV18, TV19, TV23] the game. A pair, `timed(withViews, { history: 32 })` and
  `timed(withArrays, { history: 32 })`, every move made on both. Four hundred moves drawn among: an action
  (`draw`); a `go` to a step drawn in `[oldest, tip]`; `fork()` (one move in ten); and, when attached,
  `f.restore(wireOf(f))`, each instance given its own state (one move in thirty; no outcome, so it lands on
  step 0). An action drawn while detached is expected to throw `DETACHED_READONLY` on both.
  `rec[step] = noIds(repOf(views.f))` after each action that stepped; the records above the position are
  dropped at a `fork()`; at a `restore` the one record left is what it showed, under step 0. After **every**
  move: (1) `noIds(repOf(views.f))` equals `noIds(repOf(arrays.f))`; (2) it equals `rec[stepId]`; (3) for
  `open`, `latest` and `texts`, `idsOf` equals `rowId(key, f.idOf(item))` of the items the plain function
  keeps, in its order, computed from `views.f.model`; (4) at most one batch of the views' representation
  container; (5) when the move is a `go`, a `fork()` or a `restore`, a row whose id was in a list before it
  and is in it after is the same object; (6) after a `fork()`, no batch of the views' representation container
  at all; (7) `views.f.epoch` is the count of forks and restores made. At the end both `errors` are empty.
  Coverage, over the five seeds together, by a test after them: it fails when in none of them a fork was made
  from the past, none at the tip (`[Daniel-2]`), no `go` crossed a fork step, no `go` went back over an
  `addTodo` made after a fork or a `restore`, or no `restore` was drawn.
- TV-T56 [TV16, TV18; JN13] the yard, with `found`, `written` and `drawYard`: the same moves, the checks (1),
  (2), (4), (6), (7), and (3) on `entities` in the order of the model's list. **Seeds 1 to 5, and 27, 28 and
  36.** Coverage, over the eight seeds together: it fails when in none of them a fork was made from the past,
  or no `go` made after a fork crossed a prefab removed and added again under its id.
  *Amended by the arbiter on 2026-12-28, on the run of `41752e1` (the first text had seeds 1 to 5).* With
  these moves a fork from the past cuts the branch one move in ten and a `restore` empties the history, so a
  path seldom holds a prefab removed and then added again under its id: of seeds 1 to 40, three have such a
  `go` (27, 28, 36) and seeds 1 to 5 have none (the coder's count on PC2; the arbiter ran nothing, and the
  five cases per seed pass). The criterion stands, and the sample is what was short
  (the arbitration of lot 1, 3: the coverage is a property of the sample drawn, not of the engine). **The
  sample is widened and no seed leaves it**: the three are added because they cover, and each runs the
  checks at every move as the five do. A seed whose checks are red is a finding and comes back to the
  arbiter; it is never taken out, and no seed is exchanged for another to make a check pass. The moves
  and their shares are those of TV-T55, unchanged: a draw bent towards the case would no longer be "the
  same moves". If the rig's draw changes, the coverage test says so, and the seeds are drawn again the same
  way (the lowest seeds that cover, added to 1 to 5).

**`test/history-view-fork-entry.test.ts`** (the two module registries of `history-views-entry.test.ts`: A
without the views entry, B with it)
- TV-T57 [TV22] one scenario, run in A and in B, on the board with `show`, with no transformation, and with a
  static one (three cases), `history: 16`: the six actions of H16, `rewindTo(2)`, `fork()`, `setCount(3)`,
  `rewindTo(1)`, `fastForward()`, `fork()`, a `restore` of the state taken after step 1, `setCount(4)`. After
  each call the trace of TV-T32, and besides `f.container.epoch`, `f.container.batchId` and
  `f.container.forkFrom`. **The two traces are equal** (with each other; no literal).
- TV-T58 [TV22; VE8, RS13] in A, a transformation that gives a chain of `@warfog/projections` when the title
  is `v` (as TV-T34): `setTitle('v')` tells the error of VE8, `setTitle('w')` lands. `rewindTo(1)`: one error
  more. `f.fork()`: it returns; `[f.epoch, f.stepId, f.detached]` is `[1, 1, false]`; one error more, with the
  sentence of VE8; `repOf(f)` as before the call. `setTitle('z')` lands.

**`packages/projections/test/adapter-fork.test.ts`** (new; the adapter on a Crafter container with its `fork`,
fed by `container.subscribe`, in the world of `adapter.test.ts` and with its `reportOf`; red until the Crafter
half and the code of TV18)
- AF1 [TV18] a fork that writes nothing, from a lower step. n steps, the view flushed;
  `container.fork(() => undefined, { step: k })`, k below n: the flush reports `idle`; no function of the
  chain ran; the next step is `delta`.
- AF2 [TV18; DV24] a fork that writes, as a jump does: `container.fork(() => { container.reconcile(entry) },
  { step: 0 })`, `entry` differing by one item: `delta`; the functions ran for that item alone; the content
  equals `recompute`.
- AF3 [TV18] a fork at the number the feed has, twice in a row (`{ step: n }`): `idle` both times, no function
  ran; the next step is `delta`.
- AF4 [TV18] judged by its `base`, never by its number. The batch of one step is withheld from the adapter,
  then a fork is made: the flush reports `build`, with no fault, and the content equals `recompute`; the next
  step is `delta`. The same when the `id` of the fork batch is the feed's number plus one (`{ step: n + 1 }`,
  the batch of step n + 1 having been withheld): `build`, not `delta`.
- AF5 [TV18; EP14] a follower. A second container made from a JSON copy of the hydration, fed by `applyBatch`
  with JSON copies, with an adapter of its own fed by its `subscribe` and the same chain. Steps, a fork from a
  lower step, steps, a fork at the tip, a fork that writes, steps: after each, both sides flushed, the two
  contents are equal; the follower's view reports no `build` after its first flush.
- AF6 [TV18; AD3] the pair where the feed stands. A fork at the tip that writes one item, its batch never
  given to the adapter, and none after it: the next flush reports `build`, and the content equals `recompute`
  (the container is in another epoch than the feed's; by the number alone the flush would say `idle`, with
  the content of before).

**Conditions of the lot, not jest tests.** The guards and the measures of TV24. The suites of `cacd2b5`
(`history-view*.test.ts`, `view-*.test.ts`, `packages/projections/test`) stay green with no test changed; the
tests of `adapter.test.ts` on a number skipped, a number given twice and a batch of another epoch stay as they
are (they give batches with no `forkFrom`). A test of them that turns red with the code comes to the arbiter;
it is not changed.

**Left to the reading, with no test.** `fork()` from the function of a computed of the representation: as
`rewindTo` there (TV-T37; the model's side moves and the error of the landing is told), not pinned twice. J1
and J4 with a fork batch: no call of an instance makes a jump or a fork while a flush runs (the instance is
busy from the transaction to the end of the landing). A `fork()` whose landing does not commit (TL11: no
documented call). TV21: no code of the views reads the journal or `lastStepBatch`; the reviewer checks it on
the diff (G2-view-1). TV23: its proof is the measure M-fork-4v.

### For Daniel (what a developer can see)

**No new question.** Lot 2 keeps its two (`TIME-TRAVEL.md`, "Lot 2: two points for Daniel"), and their answers
decide the tests tagged above. Each point below follows from a rule he already has; they are his to confirm or
change, and they go in the release notes of the version that ships the lot.

1. **After `fork()` the screen does not move**: the same rows, the same objects, no update sent, from the past
   as at the head. What the reactions of the fork do next is shown with it, in one update (TV16).
2. **A fork made on a step whose screen could not be computed** (TV16, TV7): the instance takes actions again
   while the screen still shows what it showed before the visit, which may be rows of the steps just dropped,
   until an update lands; the error is reported once more to `onError`. It is what a transformation that
   fails does at the head today.
3. **The id of a row created after a `restore`, a `reset` or a `fork()` carries the epoch**, as the id of its
   item does (TV19; decided in `TIME-TRAVEL.md`, TL20): it shows in `idOf(row)`, in `rowId` and `rowKey`, and
   in the paths of the batches of the representation. Nothing must parse it. In return a new row never takes
   the id of a row that showed another item.
4. **A reaction of the screen may call `fork()` the first time it runs**, as it may call `restore`; woken by an
   update made inside a call, it gets `INSTANCE_BUSY` (TV20).
5. **A step that binds a transformation to a control state, on an instance with views, is refused at a fork**
   as at its visits (TV17): the limit of the minimum version.
6. **Nothing changes for a `restore` or a `reset` with views**, the history on or off: the same rows, the same
   objects, at the cost of what differs (TV18). It is listed because lot 2 would have changed that cost in
   silence.

### Internal choices (the arbiter's)

1. The container adapter learns the pair, and takes a fork batch by its `base` (TV18). *Otherwise every jump
   and every fork builds every view again, on every instance with a view, with no test turning red;
   `applyBatch` already has the rule.*
2. A fork batch is judged by its `base` alone, at the price of one read of `forkFrom` and two tests of it per
   batch fed (G2-view-1, as amended on 2026-12-28). *With numbers that come again, the number alone can take a
   wrong batch for the successor after a loss; the read is measured (G2-view-2).*
3. The change is in the adapter, not in Ravioli: no `feed.reset()` at a fork, no branch on `forkFrom` in
   `view-engine.ts`. *One path for a step, a visit, a jump and a fork (choice 1 of lot 1); a follower is
   served by the same code.*
4. `VIEWS.md` is amended with the code, not now. *Its text is true of the code as it stands.* Ruled again on
   2026-12-28, the adapter's code in: one amendment, with the Ravioli half and before the merge into `dev`;
   until then TV18 prevails for the adapter. *Half of what is owed is still true until that half is in, and a
   clause amended twice in two days is read wrong once.* Done on 2026-12-28: `VIEWS.md`, AM22.
5. A fork is not told to the views, and they keep nothing of it. *They show a state; a fork changes none.*
6. The rebuild is the named fallback of TV18, ruled by the arbiter. *As the fallback of TV2.*
7. Two cases are pins that are green today (TV-T47, TV-T48 b). *What lot 2 must not break has no red phase;
   said, so that their author does not look for one.*
8. No point is sent to Daniel. *Each visible point follows from TV1, TV7, V21, DV25 or TL20; the relay's
   instruction of 2026-12-27 keeps for him the choices where two answers can be defended.*

### The estimate, added to that of lot 2

About 8 hours of session work more than the 42 of `TIME-TRAVEL.md`, nothing coming back: the adapter (AF1 to
AF6, its code, its review) 3; TV-T41 to TV-T58 and the rig 4; the cases with a view in the bench commit and in
the sitting 1. **To plan on for lot 2 with the views: 50 to 66 hours.**

## Lot 3: the stamp (TV25 to TV29)

Written on 2026-12-28, on `spec/time-travel-lot3` at `f357de9`, with lot 3 of `TIME-TRAVEL.md` (TL3, TL4,
TL24 to TL29; "Lot 3: the stamp"). **Read, nothing run.** From lot 3 the container of an instance whose
history is on holds a root model that Ravioli declares, `{ model, stamp }`: the user's model is the node of
the field `model`, and Ravioli writes `stamp` in the root transaction of every step and of every landing
(TL3). This section says what that changes for the views: **nothing that a developer can see, and no line
of their code.** It is written so that the tests prove it and the guards keep it. The line references are
lines of `f357de9`. The tags `[Daniel-1]` and `[Daniel-3]` are those of "Questions for Daniel (lot 3)" of
`TIME-TRAVEL.md`: what carries them stands on the answer **retained by the relay on 2026-12-28,
changeable by Daniel** (not his decision); each question there lists what another answer changes, the
tests of this file included. (`[Daniel-4]` marks a point the arbiter ruled: "Lot 3: decided by the
arbiter" there.)

### The rules

- **TV25. The views read the model, never the root model nor the stamp.** A source of a view is a list or a
  map of `instance.model`, as today (VW8); the `data` a transformation is given is `instance.model` (TL25),
  so a chain is written as it is written with the history off. **On an instance whose history is on, the
  path of a source in the container starts with `/model`.** Nothing in the views names that segment: the
  path of a source is taken from the node (Crafter's `pathOf`) and walked from the root of the container
  (`view-engine.ts:92-115`), and a source that waits is loaded at that path in the state of a hydration
  (`adapters/container.ts:109`, `:158`), which is the root model's. So the views are given **the container
  and its root, not the node of the model**: the three places of `factory.ts` that do it (`:677`, `:688`,
  `:736`) stay as they are when lot 3 changes what the application is handed (TL25; G3-view-1). The id of a
  row is `rowId(key, idOf(item))` as before (TV1, TV19): the ids of the items differ from those of a twin
  whose history is off (`TIME-TRAVEL.md`, Finding 17), and nothing parses them.
- **TV26. The stamp feeds nothing.** From lot 3 every batch of the model's container that the timeline or a
  navigation makes carries one patch whose path is `/stamp` (TL3, TL27, TL28). It concerns no source: the
  feed passes a patch whose path has no relation with a source (`VIEWS.md`, FD2, FD3; `core/feed.ts:286-300`).
  **No function of a view runs for it, no row changes, no view is built again, no `PROJECTION_INTERNAL` is
  told, and the views keep and freeze nothing of it.** So a batch whose only patch is the stamp feeds no
  change at all, and its flush finds nothing changed. Such batches are new with lot 3, and each is said:
  - the fork batch of a `fork()`: TV16 stands word for word ("the fork did not write the model"), and its
    sentence "no function of a view runs, no batch of the representation's container leaves" now holds for
    a batch that carries a patch. In TV20, 2, "the views are fed it (TV18: no patch)" reads "one patch,
    which concerns no source". In TV23, "the fork batch of a `fork()` has no value to keep or to freeze"
    reads "holds one value, the stamp, which the views neither keep nor freeze";
  - a `restore` or a `reset` that changes nothing of the model (TV18: "feeds none either");
  - a navigation whose steps cancel each other in the model (TL28): **TV-T6 is read again**: one batch of
    the model's container where it expected none; none of the representation's, no function of a view,
    the same rows, as it says.

  An accepted proposal that changes nothing of the model is not among them: it sends no batch at all
  (TV27).

  The adapter judges a batch by its pair and by its `base`, never by its patches (TV18;
  `adapters/container.ts:176-208`): the stamp changes no judgment of a successor.
- **TV27. A proposal that changes nothing of the model, with views** `[Daniel-1]` (TL24; rewritten by the
  arbitration of 2026-12-28). On an instance whose history is on it is `unchanged`, as it is with the
  history off: no step, no batch of the model's container, no stamp. **So nothing runs for it**: the end
  of the chain does not run (`factory.ts:1872`, `:1878`: for a step that stands only), the transformation
  does not run, the views are not flushed, no date is made, no function of a view runs, no batch of the
  representation's container leaves and no reader wakes. With views, turning the history on changes
  nothing of what such a call does. (The first text made it a step: the transformation ran once more
  and one date more named equal rows. Withdrawn with the first TL24; it is what the other answer to
  question 1 would give.) A navigation that crosses steps whose changes cancel each other is another
  thing, and still sends its batch (TV26; TV-T61).
- **TV28. With no view; history off.** An instance with a history and no view is the instance of lot 3 of
  `TIME-TRAVEL.md`, whether `@warfog/ravioli-next/views` is loaded or not (TV15, TV22): for the same calls
  the same states, stamps, representation, batches of both containers and errors; what S1 to S34 pin holds
  in both. An instance whose history is off has no root model and no stamp (TL29): with views, nothing of
  it differs from lot 2, to the character.
- **TV29. Memory.** TV14 and TV23 stand. The stamp of a step is in the batch of its entry, by reference,
  and the stamp of a fork is one reference on the entry of the step forked on (TL28): the history keeps
  them, the views nothing. **What the views hold follows the model and the views, never the number of
  steps, of visits, of forks, nor the stamps.** M-on-1, M-on-5 and M-fork-4 hold with a view declared, with
  the same bounds (G3-view-3).

### Guards, with a view

Conditions of the lot, beside G3-off and G3-on of `TIME-TRAVEL.md`; not jest tests. The parent is `LOT2`;
the protocol, the words and the machine are those of `GOFF` 3 (on the PC, never on the Mac). Every number
is one already written, taken by name. "With a view" is that of TV24.

- **(G3-view-1) On the diff**, `git diff LOT2`, read by the reviewer on the uncommitted diff: no line of
  `packages/projections/src`; no line of `view-engine.ts`, `view-slot.ts`, `views.ts` of
  `packages/ravioli-next/src`. In `factory.ts`: `:677`, `:688` and `:736` are untouched (the views are
  given the container and its root); the `data` of a transformation (`:609`, `:660`) is the node of the
  model. No line anywhere tests a path against `/stamp` or `/model` for the views, and none calls
  `feed.reset()` for the stamp.
- **(G3-view-2) An ordinary step with a view, history off, does not lose.** The case of G2-view-2 with the
  history off, the lot against `LOT2`, t = 1.05: no `LOSS` left after the reruns, at 2 000 and 50 000
  nodes.
- **(G3-view-3) History on, with a view.** M-on-1 with a view declared (TV14) is read again on the lot,
  `k <= 2 × J + 256`, and holds. M-stamp-1 of `TIME-TRAVEL.md` is read with a view declared in both arms:
  `extra <= 256`, as without a view (the views allocate nothing for the stamp). M-fork-1v and M-fork-4v
  are read again as written, and hold.

One missed: the lot comes back to the arbiter before it ships; no threshold is moved by whoever measures.
The bench commit of lot 3 gains the two cases with a view, by its own author.

### How the code of `f357de9` meets them (read, not run)

| Rule | Where |
|---|---|
| TV25 | `factory.ts:688`: the views are given the container; `view-engine.ts:92-115` (`sourcePath`: `pathOf(source)`, walked from the root it is given: `view-engine.ts:179`, `factory.ts:677`, `:736`); `adapters/container.ts:167-173` (the path of a source), `:109`, `:158` (`wireAt` in the state of a hydration). With a root model the path starts with `/model`, the walk goes through the field `model`, and the state holds the model under `model` |
| TV26 | `view-engine.ts:149-151` (every batch is fed); `core/feed.ts:286-300` (`relation(s, p.path) === null`: the patch is passed); `adapters/container.ts:176-208` (the successor, by the pair and by `base`) |
| TV27 | `factory.ts:1816`, `:1834` (the status, from Crafter's net change, which the stamp does not make true: TL24), `:1872`, `:1878` (the end of the chain and the reactions run for a step that stands only) |
| TV28 | `factory.ts:671-675`, `:729-732` (the slot empty); `view-engine.ts:149` (the adapter is attached with the first view) |
| TV29 | `core/feed.ts:286-300`: nothing is kept of a patch that is passed; `history.ts:25-29` |

**What must change in `src` for the views: nothing.** *What would break them, so that the coder knows:*
handing the views the node of the model in place of the root of the container at `:677`, `:688` or `:736`
(the walk of a path that starts with `/model` would then find nothing, and every chain would be refused
as a source: `view-engine.ts:120-121`, the error of kind `source`); `create` throws, and every test of
`test/history-view-stamp.test.ts` is red then.

**Declared, of this reading.** `relation` itself was not read: that a path with no relation is passed is
`VIEWS.md` FD2 and FD3 and the line `core/feed.ts:293`. AS1 pins it at the adapter, before any code of
lot 3: if it is red, it is a finding of the projections, and comes back to the arbiter before any fix.

### The tests to write

A test author who is not the coder; committed alone, with S1 to S34, before the code; none is run before
the gate of lot 3 opens. (The case added to AS1 on 2026-12-28, night, goes with S35 and S36, in their
commit; it is a pin, as AS1 is.) **Red by construction**: TV-T59 and TV-T61 (they read a stamp; before
lot 3 a visit over steps that cancel sends no batch), and the second test of TV-T62 (the paths). **Pins, green
before any code and after** (corrected on the tests of `d11ccc7` and their review: the first list
lacked TV-T63 and did not say that TV-T62 is two tests): AS1 to AS3 (the adapter on a Crafter
container whose root is declared as Ravioli's root model will be), TV-T60 (nothing runs for a proposal
that changes nothing, on as off), **the first test of TV-T62** (on against off: the same
representation, runs and batches of the representation), and **TV-T63** (its two tests: what the views
and the transformation are given is the model today, and must stay so). **TV-T62 is written as two
tests**, so that its pin is read green by itself: "TV-T62 but for its last sentence" could not be a
pin inside one test. A pin that is red before the code is a finding; red after the code, a miss of the
lot.
The rig is that of lots 1 and 2 (`test/history-view-rig.ts`, `test/view-rig.ts`) with `stampIn` and
`onlyStamp` of `test/history-rig.ts`, **and one change: the `wireOf` of `test/view-rig.ts`** gives the
wire form of the model, `getHydration().state.model`, when `f.history` is defined, as that of
`test/r5-rig.ts` does (`TIME-TRAVEL.md`, "The rig"; TL27). The tests with views that restore an instance
whose history is on read it: TV-T55, TV-T56, and those of `history-view-landing`, `history-view-fork`,
`history-view-fork-date`, `history-view-fork-entry`, `history-view-fork-equivalence`,
`history-view-date`, `history-view-reader-call` and `history-views-entry`. They are unchanged, **red
between the commit of the tests and the code** (the `data` they give is absent until the wire is the
root model's), and green after it. No id is parsed or compared with a literal.

**`test/history-view-stamp.test.ts`** (`timed(standard(runs))`, counted; unless said, the five steps of
`history-views.test.ts`; `shown` is `batchesOf(f.representationContainer)`, `kept` is
`batchesOf(f.container)`)
- TV-T59 [TV25, TV26] a step is followed by its changes, with the stamp in its batch. `clear(runs)`,
  `await f.actions.setText(1, 'Z')`: each of the three runs is `['Z']`; `shown` gained one batch; the last
  batch of `kept` holds one `/stamp` patch (`stampIn`) and its other paths start with `/model/` (or
  with `/$limbo/`: TL25); `errors` is empty. Then `rewindTo(2)`: `noIds(repOf(f))` equals `r[2]`; `fastForward()`: the texts of `open` hold
  `Z`.
- TV-T60 [TV27; TL24] `[Daniel-1]` a proposal that changes nothing of the model: nothing runs, on as off
  (a pin). The same test on `timed(standard(runs))` and on `timed(standard(runs), { history: false })`.
  `rows = rowsOf(f.representation.open)`, `rep = f.representation`; an `onRep` reader of `title`, of the
  texts of `open` and of `openCount`; the spy of the dates of `history-view-date.test.ts`; a count of the
  runs of the transformation; `clear(runs)`. `await f.actions.setTitle(t)`, `t` being the title the
  model has: the last line of the journal is `unchanged`; `stepId` is what it was; `kept` gained
  nothing and `shown` gained nothing; the transformation did not run; the three runs are empty; the
  reader did not run; each row of `open` is the object of `rows` at its rank; `f.representation` is
  `rep`; no date more; `errors` is empty.
- TV-T61 [TV26; TL28] a visit that changes the stamp alone. Two steps that cancel each other in the
  model: `await f.actions.setTitle('x')`, then `await f.actions.setTitle(t)`, `t` being the title before.
  `clear(runs)`, `rewindTo(f.stepId - 2)`: one batch of the model's container, `onlyStamp` of it; none of
  the representation's; the three runs are empty; the rows are the same objects; `detached` is `true`.
  `fastForward()`: the same, and `detached` is `false`.
- TV-T62 [TV25, TV28] on against off, with views. Two instances, `timed(standard(runsOn))` and
  `timed(standard(runsOff), { history: false })`, the same eight calls (`setText`, `toggle`, `addTodo`,
  `setTitle`, `removeTodo`, and three more of the author's choice, none that changes nothing): after each
  call, `noIds(repOf(f))` is equal on both, the three runs are equal on both, and `shown` gained the same
  count on both. The same with `yard(named(runs))` and the six steps of `history-view-join.test.ts`:
  `runs.key` and `runs.map` are equal on both after each. Last, on the instance whose history is on: the
  path of every patch of `kept` is `/stamp`, or starts with `/model/`, or starts with `/$limbo/`.
- TV-T63 [TV25; TL25] `[Daniel-3]` what the views are given. A transformation that records its `data`:
  it is `f.model` (by `is`), at creation, after a step, after a visit and after a `fork()`.
  `is(f.container.root, f.model)` and `is(f.container.root.todos, f.model.todos)`: the list a chain is
  written on is the same node by either read.

**`packages/projections/test/adapter-stamp.test.ts`** (new; the world of `adapter.test.ts` and of
`adapter-fork.test.ts`, with their `reportOf`; a Crafter container whose root is `model('Root', { model:
<the model of adapter.test.ts>, stamp: frozen({ step: 0 }) })`, the view defined on the list under
`root.model`)
- AS1 [TV26] a step that writes `stamp` alone (`root.stamp = { step: n }`): the flush reports `idle`; no
  function of the chain ran. A step that writes one item and the stamp: `delta`; the functions ran for
  that item alone; the content equals `recompute`. **One case more, added on the relay's decision of
  2026-12-28, night** [`TIME-TRAVEL.md`, TL37]: a step that writes alone a stamp holding fields that
  are not known (`root.stamp = { step: n, extra: { deep: [1] }, on: { more: 'x' } }`): `idle`; no
  function of the chain ran; the content is the one before the step. Then a step that writes one item
  and such a stamp: `delta`, the functions ran for that item alone, and the content equals `recompute`
  and equals the content of a second container and adapter, made alike, whose same step wrote
  `{ step: n }`. A pin, green before the code and after, as AS1 is. It is here, and not in S35 or S36,
  that the views are pinned: no instance of lot 3 can hold such a stamp (a landing takes none: TL27),
  and only this world can hand a view a stamp made by hand. (The `frozen` of this world names `step`
  alone in its type: the value is written through a cast.)
- AS2 [TV26; TV18] a fork that writes `stamp` alone (`container.fork(() => { root.stamp = … },
  { step: k })`, k below the number, and at the number): `idle` both times; no function ran; the next
  step is `delta`.
- AS3 [TV25; AD3] a source loaded from under `/model`. The batch of one step is withheld from the
  adapter, then a step is made: the flush reports `build`, with no fault, and the content equals
  `recompute`. A follower made from a JSON copy of the hydration and fed by `applyBatch`, with an adapter
  of its own: after steps that write the stamp alone, items alone, and both, the two contents are equal.

**Tests of lots 1 and 2 read again.** TV-T6: "no batch of the model's container" becomes "one batch of the
model's container"; the rest of its sentence stays. **Stay as they are**: TV-T11 (`[Daniel-4]` of
`TIME-TRAVEL.md`: `history` keeps its five reads); TV-T41 and TV-T42 (a fork: "`shown` gained nothing",
"the three runs are empty": they now hold for a fork batch that carries the stamp, and are the proof of
TV26 for a fork); TV-T47 (a `reset` that changes nothing); TV-T55 and TV-T56 (the game: `restore(wireOf(f))`
by the rig); TV-T57 (the two traces, with no view).

**Conditions of the lot, not jest tests.** G3-view-1 to G3-view-3. The suites of `LOT2`
(`history-view*.test.ts`, `view-*.test.ts`, `packages/projections/test`) stay green with no test changed
but TV-T6.

### For Daniel (what a developer can see)

**No question of its own.** Two of the three questions of lot 3 (`TIME-TRAVEL.md`, "Questions for Daniel
(lot 3)") show with views, and the tests they decide are tagged:

1. **Question 1.** With the answer retained by the relay, changeable by Daniel (`unchanged`, on as off), an
   action that proposes what is already there runs nothing: no transformation, no view, no date (TV27).
   With the other answer, on an instance whose history is on, the transformation runs once more and
   nothing is updated on the screen.
2. **Question 3.** With the answer retained by the relay, changeable by Daniel, a transformation and a view are written the same with the
   history on or off: `data` is the model. With the other answer too: `data` stays the model; only
   `instance.container.root` differs.

And one point that follows from a rule he has: **nothing of the stamp shows on the screen** (TV26): no row,
no update, no rebuild, at a step, a visit or a fork.

### Internal choices (the writer's)

1. The views are given the container and its root, not the node of the model. *The path of a source is the
   container's; one code for an instance whose history is on, one whose history is off, and a follower.*
2. Nothing filters the stamp before the feed. *The feed already passes what concerns no source; a filter
   would be a test per batch on every instance with a view.*
3. The adapter is pinned on a root model before any code of lot 3 (AS1 to AS3). *What lot 3 must not
   break in the projections has no red phase; said, so that their author does not look for one.*
4. No measure of its own: the bounds are lot 1's and lot 2's and M-stamp-1, read with a view. *No new
   number where a written one judges the same thing.*

### The estimate, inside that of lot 3

About 2 hours of the 34 to 50 of `TIME-TRAVEL.md` ("Lot 3: the estimate"): TV-T59 to TV-T63 and AS1 to AS3, and
the two cases with a view in the bench commit and in the sitting. No code.
