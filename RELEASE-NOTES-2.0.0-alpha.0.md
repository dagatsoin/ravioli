# Release notes: 2.0.0-alpha.0

Alpha of Ravioli 2.0 and of its new core, Crafter. Branch `feature/crafter-coeur`, code-complete at `da74aee`.
Nothing is published: no npm release, no tag, no push to `master`. Publishing is Daniel's.

## What is in this alpha, and what is not

- `packages/crafter` (`@warfog/crafter`) and `packages/ravioli-next` (`@warfog/ravioli-next`) both read
  `2.0.0-alpha.0`. Both stay `private: true`. They have no dependency on each other in their `package.json`
  (Ravioli 2.0 imports Crafter from the workspace), so no range needed to change.
- **No swap for the alpha.** The folders and the names stay as they are: `packages/ravioli-next` is not moved into
  `packages/ravioli`, and the 1.9 package `packages/ravioli` (`@warfog/ravioli`, 1.9.0-beta.0) is untouched. The swap
  is for the stable 2.0.
- The root `package.json` scripts still target `@warfog/ravioli`, except `test:crafter`. Run
  `yarn workspace @warfog/ravioli-next test` for the 2.0 package.
- Acceptance rule (Daniel, 2026-12-21, head of `packages/crafter/spec/API.md`): a lot is accepted once its tests pass
  and its blocking review is done. Speed blocks nothing; the one blocking memory condition, AM1 (the free container
  no longer copies its entry at each step), is met on all 12 rows (worst ratio to the declared twin 1.055).
- Tests at `da74aee`: `ravioli-next` 569 passed, 2 todo, 0 failed. The Crafter suite count was not read again for
  these notes. The final suites and the one MobX record (`FINAL-CHECK.md`) were still to be read when this was written.

## Crafter: the reactive core without MobX

- **Declared models.** A model is declared by a schema (`API.md` section 2, the Shape API) and its types are inferred
  by construction. `lazy()` (was `late`) marks a field that refers to its own model.
- **`observable()`.** A MobX-like interface for objects without a schema (inferred shape, open shape, updates, tracker).
- **Computed by content.** A computed value wakes its readers only when its content changed (`sameContent`), not
  when a new reference to the same content appears.
- **Steps, patches, batches.** One atomic step, RFC 6902 patches, batches with ids and numbers, replicas fed by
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
  chosen by the arbiter and may change before the stable release. Ravioli reads it for its own locks.
- **`getSnapshot` rules.** A snapshot never holds a dead instance: `DEAD_INSTANCE` is thrown as soon as the walk meets
  a dead instance under a live one (choice 69).

## Ravioli 2.0 on Crafter

- **The model is a Crafter schema**: `createContainer(schema)` returns a factory; `create(input, options?)` makes an
  instance. Every builder call (`addAcceptor`, `addControlState`, `addExclusion`, `addActions`, `setRepresentation`,
  `setStaticRepresentation`, `addStepReaction`) returns a new factory and leaves the one it was called on unchanged
  (F1, F2). In 1.9 they returned `this`.
- **The SAM step.** An action proposes, the acceptors write, the representation is derived, the next action is decided
  after the step. Partial acceptance of 1.9 is kept (D3).
- **The intent queue.** Proposals are processed one at a time, in order; Ravioli is the only writer (D2). A discarded
  call gets a numbered `discarded` outcome in the journal and in `lastProposal`.
- **NAP** (next-action predicate), composed as a plain list.
- **Awaited reactions, and undo of a failed save.** A step whose awaited reaction fails is taken back through a held
  step: status `undone`, what waited behind it is discarded `PRECEDING_STEP_UNDONE`, the save's error goes to
  `onError` or rejects, another write during the save gives `STEP_NOT_UNDONE`.
- **`restore` and `reset` with epochs.** A jump lands in a new epoch: restore to the state of step k gives `stepId` k,
  next step k + 1; reset gives 0, next step 1; `instance.epoch` is 0 at creation and +1 per jump. A jump takes no step
  number. The step number follows Ravioli's state, not Crafter's `batchId`.
- **The representation.** `setRepresentation` and `setStaticRepresentation`, carried by a free container, reconciled
  by id; a representation may be bound to a control state; it is passed to the reactions.
- **Errors.** `CrafterError` everywhere, Ravioli with its own codes (D13).

## What changes for 1.9 users

- **No deprecated name** (D12, Daniel 2026-12-19): the aliases deprecated in 1.8 are gone, with no compatibility
  layer. Only the 1.8 names exist: `setRepresentation`, `setStaticRepresentation`, `representation`, `restore`,
  `addControlState`, `awaited`, `attempt.stepId`. `addTransformation`, `addStaticTransformation`, `rollback`,
  `representationRef` and `awaitAsync` are removed. `late` became `lazy`; `step` became `transaction`.
- **Builder calls copy**, instead of returning `this` (F1).
- **The model is declared by a schema**, not by a type parameter and a plain object. Reactions get a read-only live
  model (a direct write throws `WRITE_OUTSIDE_STEP`); they propose only through actions.
- **Equal copy is a change; Map and Set order counts** (D6, D7), where 1.9 ignored order and treated an equal copy as
  no step. Refused values (`undefined`, `-0`, `NaN`, `Date`, non-string Map keys, D8) are settled by `INVALID_VALUE`.
- **Behaviours decided on 2026-12-20 and 2026-12-21** and applied as recommended:
  - `isCancelable` actions are discarded by any step since their call, including one from an action they call (Q10);
  - an instance fed by another's batches takes no local step; the call is discarded with a reason (Q11, not applied
    before R5);
  - a listener never receives a missing batch number; a listener called at release reads the container after the last
    batch; a rethrowing `onError` does not cut a release or an undo (choice 67);
  - an instance removed by a held step is dead at once and revives on `undo()`;
  - `restore` or `reset` inside a foreign transaction or while busy: `INSTANCE_BUSY`;
  - a list, map or set of the model given to a representation is `INVALID_VALUE`; only a node is `CROSS_CONTAINER_MOVE`;
  - a state without `outcome` lands at step 0 (1.9 refused it);
  - batches are placed by (epoch, step) from 2.0; the optional signed hash is for a later release.
  - A refused transaction undoes 60 ns per field written (question 1.5, accepted).
- **A bound action returns a `Promise<void>`** that resolves once its proposal is processed, without the outcome
  (N20); its cost is to be measured after 2.0.

## Known limits

- **Proxy, and an accessor on an array index.** A `Proxy` in a model is not supported. An accessor on an array
  index is a documented limit, like a Proxy: `sameContent` never calls it for plain objects (a getter on an own
  enumerable string key is a leaf), but an array is its length and its elements through ordinary reads, so a getter
  on an index is called (ruling `c4c1c1f`, subject 4 bis for Daniel, option 2 applied).
- **S5c, idle only.** In a transaction Ravioli did not open, a called action is discarded `STEP_LOCKED` only when
  nothing of Ravioli runs. While a chain runs or a step is parked it waits its turn and becomes its own step after
  that transaction returns. No state is lost or mixed. The one rule needs a Crafter read (an answer to commit that is
  not `'transaction'`, or a member that tells who opened the root transaction).
- A step is atomic inside a container only; nothing is atomic across two (unchanged from 1.9).
- Not in the alpha: the projections and incremental views, peer-to-peer and signed steps, the statechart container,
  and `ravioli-next` taking the place of `ravioli`.

## After the alpha

None of these blocks the alpha. Figures are the last read (`API.md`, "After the alpha").

| Item | Last figure | Where |
|---|---|---|
| Walker, criterion 1a | 1.13 times `e9598d3` (`crafter-before`) | choice 62 |
| Case C, one leaf, C = 100 | ratio 3.06; 1.79 with `fix2`, not merged | choice 62, criterion 4 |
| `refuseSame` | +3.0 to +3.9 µs for 100 fields undone, inside the 60 ns per field accepted | choice 61, point 7 |
| The walker's share of `list splice` | 1.047 against `6882cbe`; +5 to +6 % against `crafter-before` at 2 000 nodes; verdict series not run | choices 61 and 62 |
| C68b against its declared twin, in time | pass 1: `same` 4.11 with `$id`, 2.97 without at 2 000; 6.48 and 3.15 at 50 000; `one` 1.58 to 1.79; `all` 1.46 to 1.65. Pass 1b (in-place walk, 1 to 2 passes): `same` 1.12 to 1.23 | choice 68 |
| Ravioli S5c, one rule in every phase | no figure; see the limit above | `RAVIOLI-NEXT.md`, S5c; choice 70, AC5 |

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
- Procedure: one final check against MobX is a record, not a condition (not found at the time of writing).
