# Release notes: 2.0.0-alpha.0

Alpha of Ravioli 2.0 and of its new core, Crafter. Branch `feature/crafter-coeur`, code-complete at `da74aee`;
after these notes were first written, one product commit was added on Daniel's decision: `ed28567` (the
end-of-transaction cleanup empties its touched-cell arrays in place; tests `393f031`, `d8df49a`; full Crafter suite
3 214 / 3 214 green, tsc clean).
Nothing is published: no npm release, no tag, no push to `master`. Publishing is Daniel's.

## What is in this alpha, and what is not

- `packages/crafter` (`@warfog/crafter`) and `packages/ravioli-next` (`@warfog/ravioli-next`) both read
  `2.0.0-alpha.0`. Both packages are `private: true`: npm refuses to publish them as they are, and they cannot be
  installed from a registry. Use them from the workspace. Publishing is Daniel's decision. They have no dependency on each other in their `package.json`
  (Ravioli 2.0 imports Crafter from the workspace), so no range needed to change.
- **No swap for the alpha.** The folders and the names stay as they are: `packages/ravioli-next` is not moved into
  `packages/ravioli`, and the 1.9 package `packages/ravioli` (`@warfog/ravioli`, 1.9.0-beta.0) is untouched. The swap
  is for the stable 2.0.
- The root `package.json` scripts still target `@warfog/ravioli`, except `test:crafter`. Run
  `yarn workspace @warfog/ravioli-next test` for the 2.0 package.
- Acceptance rule (Daniel, 2026-12-21, head of `packages/crafter/spec/API.md`): a lot is accepted once its tests pass
  and its blocking review is done. Speed blocks nothing; the one blocking memory condition, AM1 (the free container
  no longer copies its entry at each step), is met on all 12 rows (worst ratio to the declared twin 1.055).
- Final check on a clean copy of `da74aee`: `packages/crafter`, 90 suites and 3 198 / 3 198 tests passed.
  `packages/ravioli-next`, 30 suites, 569 passed and 2 todo (571), 0 failed. `tsc --noEmit` is clean on all four
  projects (crafter, crafter/test/types, ravioli-next, ravioli-next/test/types). No package has a lint script, so no
  lint was run.

## Crafter: the reactive core without MobX

- **Declared models.** A model is declared by a schema (`API.md` section 2, the Shape API) and its types are inferred
  by construction. `lazy()` marks a field that refers to its own model. (Names changed during development, never released: `late` is
  now `lazy`, the container's `step` is now `transaction`.)
- **`observable()`.** A MobX-like interface for objects without a schema (inferred shape, open shape, updates, tracker).
- **Computed by content.** A computed value wakes its readers only when its content changed (`sameContent`), not
  when a new reference to the same content appears.
- **Steps, patches, batches.** One atomic step, patches in RFC 6902 form extended by Crafter (`reorder`, `after`, wire markers); a path segment is an
  id or a key, never a position (D14). 1.9's `applyPatch` and `jsonCopy` are not in 2.0. Batches with ids and numbers, replicas fed by
  `applyBatch`. Native `reverse` and `sort`, `move` and `reorder` patches, `replaceAt`, direct access by id.
- **Nested transactions.** `container.transaction` nests (rules T1 to T29): an inner failure takes back its own level;
  `hasNetChange()` and `createAtom(name)` (`reportObserved()`, `reportChanged()`) read and signal inside one.
- **A held step and undo.** `container.hold(fn)` returns `container.held` (`id`, `undoable`, `release()`, `undo()`).
  Readers see the step, no batch leaves until the release; `undo()` gives back state, instances and number.
  `getHydration()` throws `STEP_HELD` while a step is held.
- **`container.reconcile(entry)`.** The root is reconciled with an entry: what is equal stays, what differs is
  written, with ids kept.
- **The free container.** `createFreeContainer`: a container without a schema, which carries the representation.
  Its keys, ids, batches and replay follow the same rules as a declared one.
- **`container.activity`.** `'rest' | 'computed' | 'waking' | 'transaction'`: where the container is. The name was
  chosen by the arbiter and may change before the stable release. Ravioli reads it for its own locks. It is not
  available on `observable()` containers in this alpha (AC5).
- **`getSnapshot` rules.** A snapshot never holds a dead instance: `DEAD_INSTANCE` is thrown as soon as the walk meets
  a dead instance under a live one (choice 69).

## Ravioli 2.0 on Crafter

- **The model is a Crafter schema**: `createContainer(schema)` returns a factory; `create(input, options?)` makes an
  instance. Every builder call (`addAcceptor`, `addControlState`, `addExclusion`, `addActions`, `setRepresentation`,
  `setStaticRepresentation`, `addStepReaction`) returns a new factory and leaves the one it was called on unchanged
  (F1, F2). In 1.9 they returned `this`. The short form `addStepReaction(fn)` is still in the code although question 9
  recommended removing it: it is kept in the alpha and to be removed after the alpha.
- **The SAM step.** An action proposes, the acceptors write, the representation is derived, the next action is decided
  after the step. Partial acceptance of 1.9 is kept (D3).
- **The intent queue.** Proposals are processed one at a time, in order; Ravioli is the only writer (D2). A discarded
  call gets a numbered `discarded` outcome in the journal and in `lastProposal`, except a call discarded
  `STEP_LOCKED` under a lock or inside a transaction Ravioli did not open, which is journaled only and is not
  `lastProposal` (S19, S5c).
- **NAP** (next-action predicate), composed as a plain list.
- **Awaited reactions, and undo of a failed save.** A step whose awaited reaction fails is taken back through a held
  step: status `undone`, what waited behind it is discarded `PRECEDING_STEP_UNDONE`, the save's error goes to
  `onError` or rejects, another write during the save gives `STEP_NOT_UNDONE`: the step stands and is journaled
  `stepped` (U12).
- **`restore` and `reset` open a new epoch.** `restore(step)` lands on step k = `step.outcome.step` (0 when `outcome`
  is absent), and the next step is k + 1. `reset(data)` lands on step 0, and the next step is 1. The jump takes no
  step number of its own. `instance.epoch` is 0 at creation and grows by 1 for each `restore` or `reset` that landed.
  A jump that throws does not move it, and neither does the undo of a held step, which gives the number back in the
  same epoch. `stepId` stays the step number alone. The pair (`epoch`, `stepId`) never goes back. The batch number goes
  on: the jump's batch takes `batchId + 1`, so after a jump the batch number (`batch.id`, `container.batchId`,
  `getHydration().batch`) is no longer the step number. After a jump, `lastProposal` is `undefined`, the journal gets
  no line, and `seq` is not reset. In 2.0 the epoch lives on the instance only: no batch, record, snapshot or hydration
  carries it, and a replica does not learn it. `restore` takes
  `{ data, controlStates, previousControlStates?, outcome? }`, where 1.9 took `{ data, delta }`. 2.0 has no
  `initialStepId`.
- **The representation.** `setRepresentation` and `setStaticRepresentation`, carried by a free container, reconciled
  by id; a representation may be bound to a control state; it is passed to the reactions.
  With a transformation, the representation lives in its own container, `instance.representationContainer`. Observe
  it with that container's `autorun`, `computed` and `tracker`. `stepId`, `controlStates`, `lastProposal` and `epoch`
  are observed on `instance.container`, so one observer does not follow both (V5). There is no MobX: a MobX `observer`
  or `autorun` sees nothing of 2.0. Arrays are Crafter lists: `representation.todos[0]` becomes
  `representation.todos.at(0)` (V13). A transformation must return copies. Returning a node, list, map or set of the
  model fails the run with `CROSS_CONTAINER_MOVE` or `INVALID_VALUE`, and the step stands (V10, V21). Returning
  `undefined` is `INVALID_VALUE`. A bound transformation needs a default one, or `create` throws
  `INVALID_DECLARATION` (V19). The static representation is called once, at creation, and never again (V4).
- **Errors.** `CrafterError` everywhere, Ravioli with its own codes (D13).

## What changes for 1.9 users

- **No deprecated name** (D12): the names deprecated in 1.8 are removed, with no compatibility layer:
  `addTransformation`, `addStaticTransformation`, `addControlStatePredicate`, `rollback`, `representationRef`,
  `awaitAsync`, `IContainerFactory`, `IInstance`, `IAttempt`. Also removed in 2.0: `attempt` and `lastAttempt` (await
  the bound action, then read `lastProposal`: N20), `lastProposalBox` (use the `journal` option of `create`: N27, V5),
  and `instance.compose(cb)` (use the functions `compose(...)` and `all(...)`: N5b).
- **Builder calls copy**, instead of returning `this` (F1).
- **The model is declared by a schema**, not by a type parameter and a plain object. Reactions get a read-only live
  model (a direct write throws `WRITE_OUTSIDE_STEP`); they propose only through actions.
- **Map and Set order counts** (D6): insertion order is content everywhere; the 1.9 options `orderedPaths` and
  `warnOnIgnoredChanges` are removed. **Assigning plain data reconciles** (D7): only what differs is written, so
  content equal to what is there wakes nobody and sends no patch. Assigning a model instance replaces the node even
  when its content is equal. A `frozen` field compares by reference unless declared `{ compare: 'content' }`.
- **Refused values** (D8): `undefined` (as a value; a key given as `undefined` in an input is absent), `NaN`,
  `Infinity` and `-Infinity` throw `INVALID_VALUE`. `-0` is accepted and stored as `0`. The empty value is `null`,
  only where the type allows it. Dates are accepted: a `date` field holds an immutable `CrafterDate`, and a native
  `Date` is copied into one. Number map keys are accepted on a map declared `map(V, { key: 'number' })`. Other
  non-string keys are refused.
- **Behaviours decided on 2026-12-20 and 2026-12-21** and applied as recommended:
  - `isCancelable` actions are discarded by any step since their call, including one from an action they call (Q10);
  - a listener never receives a missing batch number; a listener called at release reads the container after the last
    batch; a rethrowing `onError` does not cut a release or an undo (choice 67);
  - an instance removed by a held step is dead at once and revives on `undo()`;
  - `restore` or `reset` inside a foreign transaction or while busy: `INSTANCE_BUSY`;
  - a list, map or set of the model given to a representation is `INVALID_VALUE`; only a node is `CROSS_CONTAINER_MOVE`;
  - a state without `outcome` lands at step 0 (1.9 refused it);
  - the epoch lives on the instance only in 2.0 (`instance.epoch`): no batch, record, snapshot or hydration carries it
    yet; placing batches by (epoch, step) and the optional signed hash come in a later release.
- **Also changed in the 2.0 API** (to migrate):
  - conditions return `true` or `refuse(reason)` (1.9 `boolean | Reason` no longer compiles; `false`, a missing return
    or a bare Reason gives CONDITION_FAILED, N15; a mutator may `return refuse(reason)`, N17);
  - an acceptor that throws undoes only its own writes (mutation in `outcome.failed`, the rest goes on; 1.9 undid the
    whole proposal, N21; a failed commit check undoes the whole proposal and rejects, N21b);
  - proposals are composed with `compose(...)` (partial) and `all(...)` (all or nothing); a list nested in a plain
    list is `MALFORMED_ITEM` (N5);
  - reactions receive `{ data, controlStates, previousControlStates, outcome, actions, representation }`; `outcome`
    replaces `delta` (S11, V9); `REACTION_THREW` and `ACTION_WHILE_WAKING` are gone (S17, S8); a reaction error goes
    to `onError`, else rejects the promise of the call that started the chain (S15);
  - `create` options are `journal`, `onError`, `origin`, `inverse`, `alwaysEmit`; `initialStepId`, `orderedPaths` and
    `warnOnIgnoredChanges` are removed;
  - a cancelable action is also made stale by a jump or an undone step (U13, RS14);
  - not in 2.0 yet: `createContainerFromJSON` and the registry, the `regex` / `error` value helpers, statecharts (D11).
- **A bound action returns a `Promise<void>`** that resolves once its proposal is processed, without the outcome
  (N20); its cost is to be measured after 2.0.

## Known limits

- **Content comparison: a `Proxy`, and an accessor on an array index.** The content comparison of `computed(fn)` (the
  default) and `sameContent` runs no user code, except in two documented cases the contract does not cover: a value
  that holds a user `Proxy` (its traps run during the walk), and an array with a getter on an index
  (`Object.defineProperty(arr, i, { get })`), which is called and may throw. A getter on a plain object's key is never
  called: that object is compared by identity. Use `{ compare: 'reference' }` for such values.
- **S5c, idle only.** In a transaction Ravioli did not open, a called action is discarded `STEP_LOCKED` only when
  nothing of Ravioli runs. While a chain runs or a step is parked it waits its turn and becomes its own step after
  that transaction returns. No state is lost or mixed. When discarded, its `STEP_LOCKED` record is journaled only (it
  is not `lastProposal`), or written to `console.warn` when there is no journal. With a parked step the outcome
  depends on the order in which Crafter runs queued transactions: the call waits in a transaction run before the
  parked step's function, and is discarded in one run after it. The single rule needs a read from Crafter: either
  `activity` given one answer during the commit that is not `'transaction'`, or a member that tells who opened the
  root transaction.
- **An instance fed by another's batches (`applyBatch`) still takes local steps** (question 11 is not applied in the
  alpha). An action called on it takes a local step: the container's batch number moves, the source's next batch is
  refused with `BATCH_GAP`, and the instance no longer follows its source. Do not call actions on a replica.
- A jump is not undone when the save that follows it fails (RS12); there is no buffer of recent steps and no jump to
  a step by number (D4). An awaited reaction has no time limit (U15).
- Writes made outside a step are not ruled: a transaction opened on `instance.container`, a batch applied to it, a
  `custom` signal fired by a reaction (S12b).
- A step is atomic inside a container only; nothing is atomic across two (unchanged from 1.9).
- Not in the alpha: the projections and incremental views, peer-to-peer and signed steps, the statechart container,
  and `ravioli-next` taking the place of `ravioli`.

## After the alpha

None of these blocks the alpha. Figures are the last read (`API.md`, "After the alpha").

| Item | Last figure | Where |
|---|---|---|
| Walker, criterion 1a | 1.13 times `e9598d3` (`crafter-before`) | choice 62 |
| Case C, one leaf, C = 100 | ratio 3.06; 1.79 with `fix2`, not merged | choice 62, criterion 4 |
| `refuseSame` | +3.0 to +3.9 µs for 100 fields undone, inside the 60 ns per field accepted (question 1.5) | choice 61, point 7 |
| The walker's share of `list splice` | 1.047 against `6882cbe`; +5 to +6 % against `crafter-before` at 2 000 nodes; verdict series not run | choices 61 and 62 |
| C68b against its declared twin, in time | pass 1: `same` 4.11 with `$id`, 2.97 without at 2 000; 6.48 and 3.15 at 50 000; `one` 1.58 to 1.79; `all` 1.46 to 1.65. Pass 1b (in-place walk, 1 to 2 passes): `same` 1.12 to 1.23 | choice 68 |
| Ravioli S5c, one rule in every phase | no figure; see the limit above | `RAVIOLI-NEXT.md`, S5c; choice 70, AC5 |
| MobX record, set member (rotating), 50 000 nodes | 2.10× (0 readers), 2.51× (1 000 readers); all others ≤ 1.78× | `FINAL-CHECK.md` |
| `addStepReaction(fn)` short form | kept in the alpha although question 9 recommended removing it; to be removed after the alpha | question 9 |
| `packages/ravioli-next` packaging | `src/index.ts` still exports `RAVIOLI_NEXT = 'skeleton'`; `main` points at `dist/` and there is no build script (use from the workspace) | `package.json` |

Review notes recorded on 2026-12-21, none blocking:

- Free container (C68b): `freeKept` and `freeRelayout` read `e[k]` up to three times (a changing getter can leave a
  layout mismatched; read once); shared layouts aliased in one route (a write from an entry's getter during
  reconcile); Map and Set iteration allocates in the in-place walk; the replica path copies a layout per patch; a
  collection moved between keys depends on key order; `FR_NONE` constant against LY1; `this.free` read on
  `observable()` top-level paths; a non-integer `batch` accepted; W2 (e) not coded (keys and null steps take the
  general walk). Reserved: the guards G4 (g), G5 (b), G6 beyond AM1 were not run again.
- `date.ts`: the `dateToForm` guard `d instanceof CrafterDate` is a free-container exception under G1.
- Choice 69: wording of the invariant comment and `@implements choice 69`; stale comment at `core.ts:1129`; tighten the
  first kill-channels test; `Coll.$check` in the walk believed unreachable.
- Representation (R5): `AddRep` keeps a replaced type and is wider than V13; a `R | Free<R2>` type after static;
  `RepContainerOf` loses the root type; an unknown bound name goes unchecked when a static representation exists; no
  `origin` for the representation container; `standing` not reset in the drain catches (`:686`, `:723`).
- Restore and reset: a jump inside the user's own open transaction waits on Crafter (L1); outcome shallow-copied
  (L2); `reset(data)` narrower than RS1 (L3).
- C67c: a computed of the representation container is not seen by `this.container.activity` (M4); probably dead
  `TRANSACTION_IN_COMPUTED` catches and a `cancelled` branch of the jump (M3).
- Computed fixes 0001 and 0003 (memory against 5 to 8 % on branch replace with woken readers): not taken before the
  alpha, a question for Daniel.
- To measure after 2.0 (`ROADMAP.md`, "After 2.0"): the promise of a bound action; the chain optimiser for
  projections; node state in one class, slots by rank; signed steps with peer-to-peer; the projections milestone
  (`VIEWS.md`, `IVM-2.0-PLAN.md`).

## One check against MobX: a record, not a condition

The run was on GLaDOS, Node 22.23.4, MobX 6.15.0, with 9 cases × 0 and 1 000 readers (500 at 2 000 nodes) × 2 000 and
50 000 nodes, and the median of 5 passes. Crafter is faster than MobX on 27 of the 36 rows. Everything else is at or
below 1.78× MobX, except two rows above 2×: "set member (rotating)" at 50 000 nodes, 2.10× with 0 readers and 2.51×
with 1 000 readers (worst).

Diagnosis of that case (`SET-MEMBER.md`): the cost of a step does not grow with the model (the set holds at most
1 000 members whatever the size); most of the excess comes from the bench protocol, which forces a full garbage
collection before each window, after which steps cost about double for a while (a warm-up after it is on the
roadmap). `ed28567` removed a per-step allocation of the cleanup: measured before / after in one series, the time
of a step does not change and a rotating step allocates 32 bytes less (664 → 632 B). The ratio to MobX at 50 000
nodes reads 1.91× (0 readers) and 1.99× (1 000 readers) after it, under the same protocol; the flag stays on the
after-the-alpha list.
