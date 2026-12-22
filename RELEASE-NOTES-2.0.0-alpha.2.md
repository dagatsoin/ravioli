# Release notes: 2.0.0-alpha.2

An alpha of Ravioli 2.0 and Crafter, on branch `dev` (local tag `2.0.0-alpha.2`). Everything in
`RELEASE-NOTES-2.0.0-alpha.0.md` and `RELEASE-NOTES-2.0.0-alpha.1.md` still holds; this file lists what changed since
`2.0.0-alpha.1`. Nothing is published: no npm release, no push, `main` and `master` untouched. Both packages stay
`private: true`; publishing is Daniel's.

The scope is four points and nothing else (contract: `packages/crafter/spec/API.md` choice 73,
`packages/ravioli-next/spec/RAVIOLI-NEXT.md` section "2.0.0-alpha.2"). History, time travel, fork, prediction and the
link package are a separate track (branch `feature/crafter-epoques`, see `ROADMAP.md`).

## What changes since 2.0.0-alpha.1

- `packages/crafter` and `packages/ravioli-next` read `2.0.0-alpha.2`.
- **Breaking: `instance.container` is a read facade** (`ReadContainer<M>`, exported by Ravioli). It keeps every read
  and observer (`root`, `batchId`, `epoch`, `lastBatch`, `activity`, `getSnapshot`, `getHydration`, `subscribe`,
  `autorun`, `computed`, `untracked`, `tracker`, `hasNetChange`, `createAtom`, `create`). `transaction`, `hold`,
  `held`, `applyBatch` and `reconcile` are gone from the type and throw `CONTAINER_READ_ONLY` at run time; the
  message names the member and what to use instead. Every write of the model goes through Ravioli.
- **The epoch in batches and hydrations (Crafter).** A batch is `{ id, epoch?, origin, patches, inverse? }`, a
  hydration `{ batch, epoch?, state }`. `epoch` is written only when it is above 0 and read as 0 when absent, so in
  epoch 0 a batch or a snapshot is the alpha.1's to the character, and one stored with the alpha.1 is read as it is.
  `applyBatch` judges the pair (epoch, step) and throws `BATCH_GAP` naming it. A hydration of an epoch above 0 is
  accepted and its batches carry that epoch; nothing in this alpha changes the epoch of a container.
- **Identified proposals (Ravioli).** Every examined proposal's record carries `proposalId: { origin, n }` (in
  `lastProposal`, in the journal line, in the outcome a reaction gets): `origin` is the existing `origin` option
  (default `'o'`), `n` counts the proposals the instance examined, 1, 2, 3, with no clock and no randomness. A
  discarded call has none. `seq`, `step` and `meta` are unchanged. Nothing is added to the model, the state or the
  batches.
- **Proposals are plain data.** A mutation is its `type` and its `payload`, and the payload must go through JSON
  unchanged: `null`, booleans, finite numbers, strings, plain arrays without holes, plain objects. Otherwise the
  mutation is rejected with `NOT_SERIALISABLE`, `meta: { at, found }` (the path to the value, starting with
  `'payload'`, and what it is), and its acceptor is not called; in a group, the group is refused before any member
  runs, and the first member that is not plain data is the cause. The check is **always on, the same in every
  build** (no development-only mode, no option). An absent, `null`, boolean, string or finite-number payload costs
  one inline type test; an object payload costs one pass, measured at 0.35 to 0.61 of a `JSON.stringify` of the
  same mutation on large payloads (1 000 objects, 10 000 numbers).

  **What is not checked, so not guaranteed:** the object that carries `type` and `payload` is not examined — its
  other members are ignored (neither checked nor refused) and may hold anything, and a class instance may carry
  the mutation; JSON keeps only what it writes, so a record's mutation is promised to come back equal through JSON
  for `type` and `payload` only. Inside the payload, a symbol key, a key that is not enumerable and a named key of
  an array are not looked at (JSON does not write them either), and `-0` comes back as `0`. Write mutations as
  `{ type, payload }` and nothing is lost.

## Migration

| 2.0.0-alpha.1 | 2.0.0-alpha.2 |
|---|---|
| `instance.container.transaction(fn)` to write the model | an acceptor and an action: `await instance.actions.x(payload)`; several writes that hold together: `all(...)` in the proposal |
| the same, from a step reaction | `actions.x(payload)` in the reaction: it is the next step |
| the same, in a test, to put the model in a state | `factory.create(input)` with that state, or `instance.restore({ data, controlStates })` |
| `instance.container.hold(fn)` | an `awaited` step reaction: Ravioli holds the step itself |
| `instance.container.held`, `held.release()`, `held.undo()` | none: the held step is Ravioli's; "is a step held": `getHydration()` throws `STEP_HELD` |
| `instance.container.reconcile(entry)` | `instance.restore({ data: entry, controlStates })`, or `instance.reset(entry)` |
| `instance.container.applyBatch(batch)`, an instance that follows another | a mirror: a Crafter container made from `getHydration()` and fed by `subscribe`; to put an instance on a received state: `restore` |
| `instance.container.create(type, input)` in a mutator | unchanged |
| the type `Container<M>` for `instance.container` and `instance.representationContainer` | `ReadContainer<M>` (a Crafter `Container<M>` is one too) |
| a payload that is not plain data (a `Date`, a `Map`, a class instance, a node of the model, a function) | plain data: a number for a date, `idOf(node)` or `getSnapshot(node)` for a node |
| a `refuse(...)` value in a payload | pass the reason as data; the acceptor calls `refuse(reason)` itself |

Jared is on Ravioli 1.x and is not concerned.

## Rules for application code

> An acceptor (its condition and its mutator) must be deterministic: it reads the model and the payload, and
> nothing else. No clock, no random number, no call outside. What varies (a time, a draw, a new id, a server's
> answer) is computed by the action and travels in the payload, as plain data. Side effects (saving, sending,
> logging, timers) belong in step reactions.

The same holds for a control state predicate, evaluated inside the step. Ravioli does not check the rule at run
time: an acceptor that breaks it works on one machine and gives another state when its proposals are examined again.

## Known, and moved after the alpha

- **A `custom` object changed outside an action gives a second content to the same `instance.stepId`.** Crafter opens
  its own root step for the signal (a new batch, so batch numbers never repeat), while Ravioli's step number does
  not move and no journal line is written. The facade closes the `transaction` / `applyBatch` path, not this one.
  Correction proposed for a later lot: an owner on the model container in Crafter, so that a signal outside the
  owner's step is refused (`WRITE_OUTSIDE_STEP`) and the object put back to its known state.
- **`instance.epoch` and the batches' epoch differ after a `restore` or `reset`**, as `stepId` and `batchId` already
  did: `instance.epoch` counts Ravioli's jumps, the container stays in epoch 0. Making them one pair needs the fork
  of the other track.
- **The public API keeps one number, the step with its epoch.** A model with no counter beside it was studied and
  does not hold as it stands; detecting a lost batch stays a transport matter, never a public version.

## Checks

The test figures of this alpha are those of the commit that carries this file, run on a clean copy, and the
benches against `2.0.0-alpha.1` and MobX: see the progress log of the session (`CRAFTER-PLAN.md`) for the exact
counts and figures.
