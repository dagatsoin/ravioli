# Time travel and the views: the contract of their meeting (TV1 to TV15)

Status: **a contract, by the designer (Fable), 2026-12-27**, on the branch `integ/time-travel-views` at `afbdb36`
(`spec/time-travel` `1d5c188`, lot 1 of `TIME-TRAVEL.md`, merged with `dev` `32250cc`: views lot 1, joins by
`$id`, the views entry). It settles the four points found when the merge was read, and names the tests.
**The code was read, nothing was run** (the Mac is shared): the tests below are the proof. They are expected
green on `afbdb36`; **a red one is a finding and comes back to the arbiter before any fix**.
It adds no member, no option, no error code and no sentence. Where it is silent, `TIME-TRAVEL.md` (TL),
`VIEWS.md` (VW, DV), `VIEWS-JOIN.md` (JN) and `VIEWS-ENTRY.md` (VE) stand.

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
  whatever `stepId` does) and by Crafter's epoch, and only its `patches` are read (FD0). The views read neither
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
  1. in the root transaction of the jump: the model is reconciled and the path is cut (TL6, `timeline.cut`);
  2. its batch leaves: `history.lastStepBatch` is set first (TL8), then the views are fed (DV24);
  3. the arrival is replayed (RS10);
  4. at the end of that chain: the transformation, the flush (its date: the new epoch and the step landed on),
     and the landing, **made at once or waiting** (DV25).

  From 1 on, `history.length` is 0 and `oldest` and `tip` are the step landed on, also while the landing waits
  and the representation still shows the rows of before.
- **TV9. What a failure does.** (a) *The jump is refused* (detached, TL10b; busy, RS3; a bad argument; the
  reconcile or an exclusion refuses, RS7): the cut is given back (`uncut`): the history is as before, no batch
  left, the views were fed nothing, no transformation ran, nothing was flushed; **a landing that already waited
  is not touched**, and lands what it held. (b) *The jump landed*: nothing gives the cut back. A failure at 3 or
  4, at once or in a landing that waited, is told as today (S16; DV26; the table of DV25), the representation is
  whole as it was, the path stays cut, and the next landing that lands shows the model. No `uncut` is ever made
  after a batch left.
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
| TV8, TV9 | `factory.ts:1372` (`cut` inside the transaction), `:1379` (`uncut` in its catch only); `history.ts:72` subscribes before `view-engine.ts:151`; a listener that throws never fails a commit (`crafter/src/core.ts:1290`), so `uncut` means no batch left |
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
- **A spec edit owed**: `VIEWS.md` DS3, "`step` being the last batch of the document the flush covers" becomes
  "`step` being `instance.stepId`" (TV5). Optional, no behaviour: `factory.ts:669` may read `peekEpoch()`.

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
- TV-T8 [TV1; VW5] `with`: a view `near` as in `withViews`, and its twin with `withArrays`. Steps
  `movePlayer(60, 0)`, `moveUnit(0, 70, 0)`, `movePlayer(0, 0)`: at each step visited, 2 down to 0 then 1 to 3,
  `noIds` of `near` equals the twin's, navigated alike.
- TV-T9 [TV6, TV7] bound, a step visited twice. `timed(standard(), {}, x => x.setRepresentation('EDITING',
  ({ data }) => ({ title: data.title })))`; steps `setMode('edit')` (`errors` has one error,
  `PROJECTION_VIEWS_CHANGED`), `setMode('play')`, `toggle(0)`; `r[0]` taken at creation, `r[3]` at the tip.
  `rewindTo(1)`: it returns; `stepId` 1, `detached` `true`; `errors` has two, the second checked by
  `expectError(e, 'PROJECTION_VIEWS_CHANGED', Sentence.changed)`; `noIds(repOf(f))` is still `r[3]`; no batch.
  `rewindTo(0)`: `r[0]`, one batch. `fastForward(1)`: `errors` has three, still `r[0]`. `fastForward()`: `r[3]`.
- TV-T10 [TV3] a refused call runs nothing: `rewindTo(9)`, `fastForward(9)`, `rewindTo(5)` at step 5: checked
  with `unmoved`; the transformation (counted) did not run; no batch.
- TV-T11 [TV14] `Object.keys(f.history)` are the five of TL8; no batch of the representation's container
  carries `inverse`; every batch a subscriber of `f.container` received has an array `inverse`.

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
- TV-T20 [TV9, a] the run calls `void f.actions.toggle(0)` then `f.restore({ data: { title: 7 }, controlStates:
  [] })` inside `thrown`: an error is thrown; `history.length` is 4 in the run and after it; afterwards the
  representation equals that of a twin that made the four steps; one batch; `rewindTo(1)` gives `r[1]`.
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

**`test/history-view-equivalence.test.ts`** (the harness; seeds 1 to 5; a failure names its seed and its call)
- TV-T29 [TV1 to TV4, TV14] the game. A pair: `timed(withViews, { history: 32 })` and `timed(withArrays,
  { history: 32 })`. Three rounds, every call made on both: sixty actions drawn by `draw`; two hundred `go` to a
  step drawn in `[oldest, tip]`; `fastForward()`, then twenty times (a `go` to a drawn step, `fastForward()`,
  one action). After each action that stepped, `rec[stepId] = noIds(repOf(views.f))`. After **every** call:
  (1) `noIds(repOf(views.f))` equals `noIds(repOf(arrays.f))`; (2) after a `go`, it equals `rec[step]`; (3) for
  `open`, `latest` and `texts`, `idsOf` equals `rowId(key, f.idOf(item))` of the items the plain function
  keeps, in its order, computed from `views.f.model`; (4) at most one batch of the views' representation
  container; (5) a row whose id was in a list before a `go` and is in it after is the same object. At the end
  `views.errors` and `arrays.errors` are empty. The run fails when no `go` went back over a `removeTodo`, none
  went forward over an `addTodo`, or none crossed ten steps.
- TV-T30 [TV1 to TV3; JN13] the yard, with `found` and `written` (two joins, one on the main list) and
  `drawYard`: the same three rounds and the checks (1), (2), (4), and (3) on `entities` in the order of the
  model's list. The run fails when no `go` crossed a prefab removed and added again under its id.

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
