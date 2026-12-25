# R7 — the public reading of a step, and the ES module for Deno

Source: `feature/r7-step-changes` from `dev` `3576d10`. Plan: Jared `spec-validate/design/ENGINE2-PORT-PLAN.md`, R7 and 5.4. M1 to M4 are defined in `~/dev/_nuit-alpha/RAVIOLI-2-PLAN-CONCEPTION.md` §9; M2 and M4 are answered by `dc76073`, an ancestor here.

## 1. The public reading

```ts
interface StepSlot { node: object; key: string; before: unknown }
interface StepList { list: List<unknown>; owner: object; key: string; linesBefore: unknown[] }
interface StepChanges { transactionId: number; slots: StepSlot[]; lists: StepList[] }
stepChanges(): StepChanges | undefined   // Container<M>, ravioli-next's ReadContainer<M>
```

- **S1 Where.** On `Container`; `readFacade` passes it through, as `hasNetChange`. Not on observable or free containers.
- **S2 When.** Inside a root transaction, at any depth, `hold` included: the reading of the whole root transaction so far. With none open, also after a refusal or a throw: `undefined`.
  **Completed by section 8** (S2b): what user code reads while a root transaction is taken back, the undo of a held step included.
- **S3 What.** Only nodes that were in the model when the root transaction began. `slots`: one entry per field written, grouped by node — nodes in order of first write, and within a node its fields in order of first write (the notebook keeps no order across nodes; review of cd21511); `before` is the very value `node[key]` read then (a leaf's object, an instance or `null`, a list itself). `lists`: one entry per list whose lines were touched, in order of first touch — a list touched then restored stays listed (no net-change test; the reader compares `linesBefore`); `owner[key]` is the list; `linesBefore`: its lines then, by identity.
- **S4 Nested, refused.** A nested transaction refused or thrown takes its first writes out of the reading. A Ravioli mutator runs in one: it reads the writes of the mutations accepted before it, none of a refused one.
- **S5** `transactionId`: the same at every depth, greater at each root transaction, refused and empty ones included.
  **Replaced by section 7.3**: the reading names its root transaction by an object, `transaction`, and gives no number.
- **S6 No effect.** A new plain object per call; not a tracked read; batch and `hasNetChange()` as without the call.
- **S7 Limit.** A written reference, custom or date field, a touched map or set: `INVALID_VALUE`, on nodes S3 lists only — a node born in the transaction, or a write a refused nested transaction took out, raises nothing (decided at the review of cd21511). The call dooms nothing. **To be lifted: section 6**, which replaces this point and widens S3 once its code is in.
- **S8** `isNode(v: unknown): boolean`, a new Crafter export: `true` for a model instance or collection of any Crafter container, dead ones included; never throws.
- **S9** Crafter's `keys(instance)`, extended to a declared model: its fields in declaration order.

Replacements in Jared's `src/engine2.mjs`:

- `stepOf` (`root.$c`, `$c.stepNo`): `rec.instance.container` as WeakMap key; `transactionId` (section 7.3: `transaction`). `stepNotebook`'s `null`: both arrays empty.
- `records`, `slots(n)` (`modelsTouched`, `$touched`, `$tn`): `slots`, grouped by `node`.
- `lists`, `linesBefore`, `lengthBefore`, `placeOf`: the `lists` entry (`linesBefore.length`, `owner`, `key`).
- `before(n, key)`: the entry's `before`, else `n[key]`; an unlisted list: `toArray()`.
- `stays(n)`: `pathOf(n) !== undefined`, asked of listed nodes only (S3).
- `keys(n)` (`$t.keys`): `keys(n)`.
- `plainCopy`'s `v.$c`: `isNode(v)`. Open point 5: Crafter has only `isAlive`; a dead node would pass as a foreign instance, where `getSnapshot` throws today.

A reading is a snapshot: the adapter reads again after its lists pass.

## 2. The ES module for Deno

- **Added**, beside the CommonJS `dist/` that stays, by ravioli-next's script `build:esm`: `dist/ravioli-next.mjs`, one file, the bundle of a new `src/standalone.ts` (`export * from './index'; export * as crafter from '@warfog/crafter'`), nothing external; and `dist/ravioli-next.d.ts`, one file, named by the module's first line `// @ts-self-types="./ravioli-next.d.ts"` (M3). Recipe: `tsc` emits ES modules, esbuild joins them. Tools, devDependencies of ravioli-next at exact versions: esbuild 0.28.2 (the module), rollup 3.30.0 with rollup-plugin-dts 5.3.1 (the one `.d.ts`).
- **`exports`** of ravioli-next: `"."` (`dist/index.d.ts`, `dist/index.js`) and `"./standalone"` (`dist/ravioli-next.d.ts`, `dist/ravioli-next.mjs`). No `import` condition on `"."`: a second ES build would be a second Crafter.
- **M1.** Crafter knows its nodes by class (`instanceof ModelNode`): another copy's `getSnapshot` does not know them. One file holds one copy; the caller takes Crafter from `crafter` only.
- **Deno imports a vendored file path**, not an npm specifier: `deno.json` maps `@warfog/ravioli-next` to `spec-validate/vendor/ravioli-next-<version>-<commit>/ravioli-next.mjs`; `src/engine2.mjs` imports it by a relative, **static** `import`. Under an SI's permissions `createRequire` fails `NotCapable`.

## 3. Tests

**Ravioli side.** N1 to N10: the ten tests of Jared's `test/engine2-crafter-notebook.test.mjs`, in order, the oracle. Rig: its `make()`. Section 7.4 replaces what 2, 7, 8, 15, 16, 17 and 21 say of `transactionId`.

`packages/crafter/test/named/step-changes.test.ts`:
1. At rest, after a committed, a refused, a throwing transaction: `undefined`.
2. (N1) Nothing written: both arrays `[]`.
3. (N2) `root.leaf = {a:2}`: `slots` is `[{root, 'leaf', old}]`, by identity; after `{a:1}`, `before` still `old`; after `old`, no net change.
4. (N3) `rec = null`, `rec = {x:1}`, `fresh.x = 2`: `slots` is `[{root, 'rec', old}]`, nothing names `fresh`, `pathOf(old)` `undefined`; after `rec = old`: `'/rec'`.
5. (N4, N5) `pop`, `push`: `lists` is `[{book, root, 'book', [l0, l1]}]`, by identity; `root.book = linesBefore`: no net change.
6. (N6) `line.tag = 'z'`: `slots` is `[{line, 'tag', 'a'}]`, `lists` `[]`.
7. (N7) The next transaction starts empty.
8. (N8, N9) `transactionId`: equal across nested transactions; greater over root ones: written, refused, written then refused, empty, written.
9. (N10) A nested transaction writes, pops, is refused: both `[]`; a slot written before it stays.
10. Order of first write: `leaf`, `rec`, `line.tag`.
11. S6: a kept reading ignores a later write; the batch equals a twin container's that never calls.
12. S7: a written `date`, a touched `map`: `INVALID_VALUE`. (Replaced by 12a to 12m, section 6.4.)
13. `isNode`: true for root, list, a dead line; false for `{}`, `[]`, a `Date`, `null`.
14. `keys(root)` is `['leaf', 'rec', 'book']`; `keys({})` throws.

`packages/crafter/test/named/step-changes-internals.test.ts`:
15. **Agreement.** Wherever 2 to 10 read, the public reading equals the internal one (a copy of `stepNotebook`, `engine2.mjs:132-146`), kept to the nodes `pub(beforeView)` holds; `transactionId` is `$c.stepNo`; `pathOf(n) !== undefined` equals `pub(afterView, n)`; `keys(n)` equals `$t.keys`.

`packages/crafter/test/types/step-changes.ts`:
16. The types above; `undefined` must be handled; S1's absences.

`packages/ravioli-next/test/container-facade.test.ts`:
17. `stepChanges` joins the member list. Mutations accepted, refused, accepted: the third mutator lists the first's slot, none of the second's; `transactionId` greater in the next proposal.

`packages/ravioli-next/test/dist/standalone.test.mjs` (`node --test`):
18. **No `require`.** Under the TypeScript parser: no import declaration, no export from a specifier, no `import()`, no identifier `require`, `__require`, `createRequire`.
19. **One instance.** `refuse`, `isRefusal`, `model` are `crafter`'s; the text declares `ModelNode` once; Jared's `engine2-ravioli-t0.test.mjs:17-25` scenario passes; `crafter.isNode(instance.model)`.
20. The exports of `dist/index.js`, plus `crafter`.

`packages/ravioli-next/test/types-standalone/public-api.ts`:
21. Against `dist/ravioli-next.d.ts`, `skipLibCheck` off: `test/types-dist`'s assertions, plus `stepChanges`.

`packages/ravioli-next/test/dist/deno-probe.ts`:
22. `deno run --check --no-prompt`, no permission flag: one step, exit 0.

**Jared side.**

- J1. `spec-validate/test/engine2-ravioli-t0.test.mjs`: the new copy, static import.
- J2. `test/engine2-crafter-notebook.test.mjs` on `stepNotebook(container)`, built on `stepChanges()`: N1 to N10, same assertions, `$c.stepNo` read as `transactionId`. One changes: N3's `stays(fresh) === false` becomes "nothing names `fresh`".
- J3. `test/engine2-no-internals.test.mjs`: no `$c`, `$t`, `$tn`, `$touched`, `stepNo`, `createRequire` in `src/`.
- J4. `test/packaging-engine2.test.mjs`: the new folder, commit and sha256 in `PROVENANCE.md`.
- J5. **E6**, `server/core/src/si/engine2-load.test.ts`: `deno` with `processArgs`' flags, a probe importing `src/engine2.mjs` takes one step: exit 0. Control: a `createRequire` probe fails `NotCapable`.
- J6. `test/engine2-callers.test.mjs`: the default engine is 2.

## 4. What is user-visible: retained (Daniel, 2026-12-25)

**Retained.** The list below was shown to Daniel (`R7-CHOIX-DANIEL.md`, 12 items, each with its recommendation) and he
answered in writing « Oui pour la fusion » (relay, 2026-12-25): the branch is merged into `dev` with every point as
recommended. The names are now these: `stepChanges`, `transaction`, `isNode`, `./standalone`; on a slot `node`, `key`,
`before`, `kind` (a `StepKind` word), `stateBefore`; on the reading `slots`, `lists`, `maps`, `sets`; the types
`StepMap` and `StepSet` with `map`, `entriesBefore`, `set`, `valuesBefore`. Still reversible while nothing is published
(no tag, no release: Daniel was asked again about alpha.5). Point 5 below is history: both were coded in `22dd423`.

Decided by the session first (relay, 2026-12-25: Daniel left technical choices to the session), then shown to Daniel:

1. **Names**: `transaction`, `isNode`, `./standalone` (`stepChanges` is the plan's). `transaction` replaces
   `transactionId` (ruled 2026-12-25, section 7.3): **the reading gives no number.** It names the open root transaction
   by an object, the same at every depth, another one at each root transaction, refused and empty ones included; it
   has no order and carries nothing. The step number, the tick of the logical clock, is read where it already is:
   `container.batchId` in Crafter, `instance.stepId` in Ravioli. Reversible: the other reading is the number, under a
   name that does not say "step".
2. **`keys()`** answers for a declared model instance, where it threw.
3. **S7 is a limit to lift, not a contract.** A step that wrote a reference, custom or date field, or touched a map or a
   set, gets `INVALID_VALUE`: a clear refusal rather than a wrong reading. It is to be lifted once `before` has a defined
   form for those kinds. Jared does not meet it today: the spec-validate adapter declares only `frozen` leaves, lists and
   models (`src/engine2.mjs:203-227`), and no reference, custom, date, map or set type is declared in `conception/src`,
   `server/core/si-process` or `server/spike` (checked 2026-12-25, at Jared `feature/ravioli2-r6` 5269fee3). To check again
   when conception moves to 2.0 (R10). **Daniel's relay asked to lift it (2026-12-25): section 6. Lifted in `7f3b9a3`;
   full suites, build and dist tests green on PC2 at `21e3138`.**
4. **The lifted reading (section 6), provisional like the rest.**
   - **New names**: on a slot, `kind` and `stateBefore`; on the reading, `maps` and `sets`; the types `StepMap` and
     `StepSet`; their members `map`, `entriesBefore`, `set`, `valuesBefore` (`owner` and `key` as on a list entry).
   - **`stepChanges()` raises nothing any more**: the `INVALID_VALUE` of S7 goes.
   - **Every reading has two more arrays**, `maps` and `sets`, empty when no map or set was touched.
   - **A reference's `before` is the target instance, not its id** (`idOf(before)` gives the id; nothing gives the
     instance from an id). Reversible: the other reading is the id.
   - **`kind` is a word** (ruled 2026-12-25, section 7.2; it was the number `FieldSpec.slot` declares): `'str'`,
     `'num'`, `'bool'`, `'frozen'`, `'opaque'`, `'custom'`, `'reference'`, `'model'`, `'date'`, the word of the typed
     constructor; `'list'`, `'map'`, `'set'` for one corner (7.2). A new exported type, `StepKind`. Reversible: the
     other reading is the number.
   - **A custom field's state of before is given**, frozen, as `stateBefore`; the object itself stays in `before`.
5. **Ruled, not in the code yet**: `transaction` (point 1) and `kind` as a word (point 4). The code of `9e5fb50` still
   gives `transactionId` and a number; section 7.5 is the order of the commits that change it.
6. **Inside the undo of a held step** (ruled 2026-12-25, section 8): a custom object's `hydrate` that asks
   `stepChanges()` while `held.undo()` runs gets the reading of the held transaction, named by the object that
   transaction had, every entry already given back. It is what the code does; nothing changes. Reversible: the other
   reading is `undefined`, by a flag in `hold.ts` read in `index.ts`.

**No version change.** The branch stays at 2.0.0-alpha.4: no alpha.5, no tag, no release notes. Merged into `dev` on
Daniel's written yes (2026-12-25); the tag is a separate question, asked again.

Internal: S3's filter, `owner` and `key` on a list entry, the recipe.

## 5. Order of commits

Ravioli, nothing pushed:
1. docs: this file; section 1 in `packages/crafter/spec/API.md`.
2. test: 1 to 17, red.
3. feat: the code of section 1, reviewed on the uncommitted diff.
4. test: 18 to 22, red.
5. build: section 2.

Jared:
6. vendor: `ravioli-next-<version>-<commit>/` and `PROVENANCE.md`.
7. test: J1 to J5, red.
8. feat: the adapter on the public reading, the static import.
9. R1 run again whole, goldens equal to R6's. Then J6 and the default of `src/engine.mjs` becoming 2: a gate decision of the plan, its own commit, not part of 8.

## 6. Lifting S7 (relay, 2026-12-25): design, before any test

S7 goes: `stepChanges()` reads a step that wrote any kind of field or touched any collection, and raises nothing. This
section replaces S7 and widens S3; S1, S2 and S5 do not move. Decided by the session; what is user-visible is point 4 of
section 4. From `24bce65`.

### 6.1 The interfaces

```ts
interface StepSlot { node: object; key: string; before: unknown; kind: number; stateBefore?: unknown }
interface StepList { list: List<unknown>; owner: object; key: string; linesBefore: unknown[] }   // unchanged
interface StepMap { map: Map<string | number, unknown>; owner: object; key: string; entriesBefore: [string | number, unknown][] }
interface StepSet { set: Set<unknown>; owner: object; key: string; valuesBefore: unknown[] }
interface StepChanges { transactionId: number; slots: StepSlot[]; lists: StepList[]; maps: StepMap[]; sets: StepSet[] }
```

**Section 7.1 replaces two members**: `kind: number` by `kind: StepKind`, a word, and `transactionId: number` by
`transaction: object`.

`maps` and `sets` are always there, `[]` when nothing of the kind was touched. Crafter exports `StepMap` and `StepSet` as
it does `StepList`. `Map` and `Set` are the types the typed constructors already give a map and a set field.

### 6.2 The form of the reading, kind by kind

**Fields: one law, S3's, unchanged.** `before` is the very value `node[key]` read when the root transaction began. A
date, a reference and a custom field are slots like the others, in the same array, in the same order (nodes by first
write, fields of a node by first write). Two members say what that law cannot:

- **`kind`**, on every slot: the kind of the field, as the number `FieldSpec.slot` declares it (Crafter's constants `STR`,
  `NUM`, `BOOL`, `JSON`, `LOCAL`, `EXTERN`, `REF`, `NODE`, `DATE`; `nullable` is not a kind). Why it is needed: the
  `before` of a child record and of a reference are both an instance. A reader goes down into the first and must not go
  into the second. The oracle does go down: `contentBefore` (`engine2.mjs:154-156`) walks every instance it is given, so a
  reference read as a record would be compared by the content of its target, and two targets of equal content would pass
  for "no change". A number and not a name: the shape API is the one vocabulary of the engine, and the typed
  constructors are a layer that may leave the package (lot B2). **Replaced by section 7.2: a word.** In the table and
  the text below, read `DATE`, `REF`, `EXTERN` and `NODE` as `'date'`, `'reference'`, `'custom'` and `'model'`.
- **`stateBefore`**, on a custom slot that held an object: see below.

| kind | `before` | what a reader compares | how it gives back |
|---|---|---|---|
| date (`DATE`) | the `CrafterDate` held, or `null` | `before.getTime()` | `node[key] = before` |
| reference, plain or `nullify` (`REF`) | the target instance, or `null` | `before === node[key]`; `idOf(before)` for the `{ $ref }` form | `node[key] = before` |
| custom (`EXTERN`) | the object held, or `null`; its state in `stateBefore` | `stateBefore` against `getSnapshot(node)[key].state` | the object's own protocol |
| map | an entry of `maps` | `entriesBefore` against the map | `owner[key] = { $map: [{ $key, value }] }` |
| set | an entry of `sets` | `valuesBefore` against the set | `owner[key] = valuesBefore` |

Crafter's own net-change test already judges the three field kinds by content (`sameLeaf`, `leaf.ts:158`: the id, the
state text, the time). So a reader such as the adapter's `settle` (`engine2.mjs:182-205`) has nothing to give back for
them: it leaves the slots of kind `REF`, `EXTERN` and `DATE` alone, and needs their `before` only to rebuild the content
of a record above them, in the form the snapshot has.

**Date.** A `CrafterDate` never changes, so the object of before is the state of before. A date written with the time it
had is no write: no slot.

**Reference, plain or `nullify`** (the "safe reference": `reference(T, { onDelete: 'nullify' })`, Crafter has no other).

- **The target, not its id.** It is S3's law (`node[key]` reads the target). The id comes from the instance
  (`idOf(before)`), the instance from an id by no public function. To give back is `node[key] = before`, to compare is
  identity, which is Crafter's own test (the same id).
- **A target that left.** Inside an open root transaction no node of the model of before is dead: a node dies at the
  commit (`core.ts:1160`) or with the refused transaction that bore it (`:787`, `:1025`). So `before` is alive and its
  fields read. It may be out of the model: `pathOf(before) === undefined` says so. Written back into the field while out
  of the model, it is what the commit judges (`DANGLING_REFERENCE`, or the `null` of a `nullify`). A reading kept after
  the transaction may name a dead node, as a record's `before` does today (test 4).
- **In the model then.** No commit leaves a reference held in the model with a target outside it, so the `before` of a
  reference was in the model when the root transaction began: S3 holds for it without a filter.
- **Unresolved.** A reference has no target only while a received batch is applied (`RRec.target === null`, set at
  `apply.ts:341`, resolved at `:412`), and `stepChanges()` can be called then, from the `hydrate` of a custom object
  (`apply.ts:363`). `before` is never such a record: what the field held before the batch is resolved. The unresolved
  value is the present one, which the reading does not carry: `node[key]` reads `null` until the batch ends, as today.
- **`nullify`.** The `null` the commit writes comes after the function of the transaction returned: no reading shows it.
  A target removed writes no slot of its referrer, whose `node[key]` still reads it: the reading says what was written,
  not what the commit will write.

**Custom.** `before` is the object the field held: the same object as now after a signal, another one after the field
was given a new object. `stateBefore` is the state Crafter knew for it when the root transaction began: the deep-frozen
value the snapshot of before carried (`CRec.state`: built once from the state text, the same object for every reader).
The key is there only when `before` is an object: a state may be `null`, and `before === null` is what tells "no
object". Giving the object back to the field does not give it its state (the field keeps the state it has,
`slots.ts:394`): the state goes back by the object's own protocol, its signal.

**Map.** One entry of `maps` per map touched, in the order of first touch: a value set in place, a key added or removed,
`clear`, an order changed by an assignment. `entriesBefore`: the pairs `[key, value]` of before, in the order of before;
the key as `map.keys()` gives it (a number in a number map), the value by identity (an instance that left stays
readable). Pairs and not a record: the order of a map is state, and a record does not keep the order of keys that read
as numbers.

**Set.** One entry of `sets` per set touched; `valuesBefore`: its values of before, in the order of before.

A map or a set field is never a slot, as a list field is not: assigning it reconciles the same collection. Each of
`lists`, `maps`, `sets` is in the order of first touch; no order is kept across the three.

**S3 widened.** Still only the nodes that were in the model when the root transaction began (the same `pub` test of the
before view): a node born in the transaction lists no slot, and its maps and sets no entry.

**S6 kept.** The reading, its arrays, its entries and each pair are new at each call; `before`, the values of the pairs
and `stateBefore` are by identity (`stateBefore` is frozen). No tracked read: the reading reads `$touched`, the before
view and `CRec.state`, never a channel. The batch and `hasNetChange()` are those of the same transaction without the
call.

### 6.3 Nested transactions, refused or thrown (S4)

One notebook, so one rule for every kind: an abandoned nested transaction (refused, thrown, doomed) takes its first
writes out of `$touched` and its first touches out of `collsTouched` (`abandon`, `core.ts:665`).

- A date, a reference (plain or `nullify`) or a custom field first written inside it: no slot afterwards. A map or a set
  first touched inside it: no entry.
- Written or touched before it, and again inside it: the entry stays, with the `before`, `stateBefore`, `entriesBefore`
  or `valuesBefore` of the root transaction.
- **Custom.** The abandon gives the object the state it had, by `hydrate` (T21), once the level is closed
  (`giveBackCustom`, `core.ts:822`): a reading asked from inside that `hydrate` is already without the write. A `hydrate`
  that throws there dooms the root transaction, as today; the reading still answers.
- A nested transaction that is kept changes nothing to the reading.

### 6.4 Tests, red first

Section 7.4 replaces what the rows below say of `kind` (12b, 12c, 12e, 12f, 12l, 12m, 12n, 15b, 16, 17, 21) and of
`transactionId` (2, 7).

Rig: the `Kit` of case 12, widened: `lead: reference(Todo)`, `byKey: map(Todo)`, `ranks: map(num, { key: 'number' })`,
`spare: nullable(custom('Dial', Dial))`, `late: nullable(date)`; the root's `todos` hold the targets.

`packages/crafter/test/named/step-changes.test.ts` (case 12, 12b, 12c and 12d of today go; 2 and 7 change):
- 2, 7. The empty reading is `{ transactionId, slots: [], lists: [], maps: [], sets: [] }`.
- 12a. **Nothing is refused.** After each of the five writes of the old case 12, `stepChanges()` answers; the transaction
  commits.
- 12b. **Date.** `due` written: `slots` is `[{ root, 'due', old }]` by identity, `kind` `DATE`, no `stateBefore` key; a
  second write keeps `old`; `due = old`: `root.due` is `old`, no net change, still listed. The same time written: no
  slot. `late`, `null` before: `before` is `null`.
- 12c. **Reference.** `lead = t1`: `before` is `t0` by identity, `kind` `REF`, `idOf(before)` is the `$ref` of the
  snapshot taken before; `lead = before`: no net change. `who` (`nullify`, `null` before) given `t0`: `before` is `null`.
- 12d. **Reference, the target left.** `lead = t1`, then `t0` taken out of `todos`: `before` is `t0`, `isAlive` true,
  `pathOf` `undefined`, its `title` reads; `t0` put back in the list and in the field: no net change. The target of an
  unwritten `nullify` reference removed: no slot of the referrer, `root.who` still reads it.
- 12e. **Custom, a signal.** `dial.set(2)`: `before` is the dial, which `root.dial` still is; `kind` `EXTERN`;
  `stateBefore` equals `{ n: 1 }`, is frozen, and is the same object at the next call; a second signal keeps it;
  `dial.set(1)`: no net change, still listed.
- 12f. **Custom, the object replaced.** `root.dial = other`: `before` is the first object, `stateBefore` `{ n: 1 }`;
  `root.dial = before`: `root.dial` is it again. `spare`, `null` before, given an object: `before` `null`, no
  `stateBefore` key.
- 12g. **Map.** `scores` set at a new key, a key deleted and set again: `maps` is `[{ map, owner: root, key: 'scores',
  entriesBefore }]`, the pairs of before in their order; `slots`, `lists`, `sets` `[]`. A value set in place lists the
  map too. Put back as `{ $map }` from `entriesBefore`: the same pairs in the same order, no net change, still listed.
  `byKey`: the values by identity, one that left reads, `pathOf` `undefined`. `ranks`: the keys are numbers.
- 12h. **Set.** `labels` deleted from, added to: `sets` is `[{ set, owner: root, key: 'labels', valuesBefore }]`;
  `root.labels = valuesBefore`: no net change.
- 12i. **S4, per kind** (a date, a reference, a `nullify` reference, a custom signal, a custom object replaced, a map, a
  set). Inside a nested transaction refused, then one that throws: the empty reading afterwards. Written before it and
  again inside: the entry stays with the before of the root. The custom signal: read from the `hydrate` that gives the
  state back, the reading is already empty.
- 12j. **S3, per kind.** A node born in the transaction that holds one field of each kind, written before and after it is
  attached: nothing names it, its map or its set (today's 12c, widened).
- 12k. **S6, per kind** (11a to 11c, widened). A kept reading ignores later writes; emptying its `entriesBefore` and
  `valuesBefore` changes nothing at the next call; the batch and `hasNetChange()` equal a twin container's that never
  reads, one write of each kind; no computed, autorun or tracker that only read `stepChanges()` runs again.
- 12l. **The state of before, rebuilt.** One write of each kind and a list line moved: the snapshot of the root taken
  before the transaction equals the snapshot of now where each listed field, list, map and set is given its form of
  before (`{ $ref: idOf(before) }`, `{ $custom: 'Dial', state: stateBefore }`, `{ $custom: 'Date', state:
  before.getTime() }`, the pairs, the values); the keys of each map and the values of the set in the order read before.
- 12m. **While a batch is applied.** A reading asked from the `hydrate` of a custom object, the batch arranged so that a
  reference's patch came first: the reference's slot holds the target of before, a node in the model; nothing is thrown.

`packages/crafter/test/named/step-changes-internals.test.ts`:
- 15b. **Agreement, the new kinds.** On the `Kit`, wherever 12b to 12i read: a reference's `before` is the `target` of
  `D.leaf(n, key)`, a custom's `before` its `obj` and `stateBefore` its `state` (the same object), a date's `before` is
  `D.leaf(n, key)`; `kind` is the `FieldSpec.slot` of the field's type; `entriesBefore` is `D.cells(c)` as `[key,
  D.val(cell)]`, `valuesBefore` as `D.val(cell)`; every listed node, every listed collection and every `before` of a
  reference is in `pub(beforeView)`. The copy of `stepNotebook` has no word for a map or a set (the adapter reads lists
  only): `D.cells` and `D.val` are the calls its `linesBefore` makes.

`packages/crafter/test/types/step-changes.ts`:
- 16. The interfaces of 6.1, `StepMap` and `StepSet` exported; `kind` is a `number`, `stateBefore` may be absent; a
  `linesBefore` asked of a map entry is an error (positive control above it).

`packages/ravioli-next/test/container-facade.test.ts`:
- 17. The facade's code is not touched (it passes the reading through). Test 13 gains: `maps` and `sets` are `[]`, the
  `title` slot's `kind` is `STR`.

`packages/ravioli-next/test/types-standalone/public-api.ts`:
- 21. `crafter.StepMap`, `crafter.StepSet`, `reading?.maps`, `reading?.sets`: red until the build is run again.

**Read, not run.** The three forms of "how it gives back" for a map (`{ $map }`, instances as values), a set (an array)
and a custom object are read in `rcMap` (`reconcile.ts:805`), `rcSet` (`:902`) and `writeSlot` (`slots.ts:388`); the
one probe allowed to this design failed on its own input before any write. They need no new code: the author of the red
tests runs each alone first, and a form that does not hold is a finding to bring back, not a test to bend.

### 6.5 Order of commits

Nothing pushed, no version change, no merge into `dev` (section 4).
1. docs: this section (this commit).
2. docs: `packages/crafter/spec/API.md`, "The public reading of a step": the interfaces of 6.1, S3 widened, S7 replaced
   by 6.2 and 6.3.
3. test: 2, 7, 12a to 12m, 15b, 16, 17, red; written by an agent that will not write the code. Each new case fails for
   its reason (`INVALID_VALUE`, or a member that is not there); 1, 3 to 11, 13 to 15 stay green.
4. feat: `readStep`, reviewed on the uncommitted diff, then committed. A bug of the review: its test commit, then its
   fix commit.
5. test: 21, red.
6. The build: `build:esm` of ravioli-next (the `.d.ts` changes), then the dist tests 18 to 22 and `test/types-dist`.
   `dist/` is not versioned: a run, not a commit.

Jared: nothing now. The adapter meets none of these kinds; the next vendored copy carries the lift, and `stepNotebook`
reads it unchanged (it names `slots` and `lists` only). When a document type declares one of them (R10): `settle` leaves
the slots of kind `REF`, `EXTERN` and `DATE` alone, and `contentBefore` gives them their snapshot form.

### 6.6 What it costs

**On a write: nothing.** The notebook has kept, since before R7, what the lift reads, because the rollback needs it: at
the first write of a field in a step the raw value it held (`putSlot`, `slots.ts:290-294`: the reference's record, the
custom's record, the `CrafterDate`), and per header and per cell of a collection its state of before (`touchHead`,
`touchCell`, `colls.ts:12`, `:30`). The lift is in `readStep` only.

- **Gate, at the review of commit 4**: under `packages/crafter/src` the diff names `step-changes.ts`, and one `export
  type` line of `index.ts`, nothing else; no member is added to a node, a cell or a collection. The write path is then
  the same compiled code, and there is nothing to measure.
- **At the call**: O(fields written + cells of before of each touched collection), as `lists` today. A custom slot
  parses its state text once per record; the snapshot shares that value.
- **To confirm, and mandatory if the gate does not hold**: `bench/judge/judge.sh --before <commit 3> --after <commit 4>`,
  existing cases, its 5 % rule: `reference write`, `reference retarget`, `custom signal`, `custom replace object`, `map
  value`, `set member`, `set member (rotating)`, `root field` (a date write is a `putSlot` as `root field` is; it has no
  case of its own). On GLaDOS, by an agent in the background, not on the shared Mac. No new case: one that calls
  `stepChanges()` would measure the reader, which the rule "no cost when nobody reads" does not bound.

### 6.7 What needs Daniel

Only point 4 of section 4: the names, and the five behaviours a user sees. Everything else here is internal and the
session's: the notebook read as it is, the gate, the order of commits, the rig.

## 7. Two rulings (relay, 2026-12-25): `kind` is a word, and the reading gives no number

Relayed from Daniel's session, which leaves both to the sessions. Design, before any test; from `9e5fb50`, whose code
still gives a number for each. What is user-visible is in points 1, 4 and 5 of section 4.

### 7.1 The interfaces

```ts
type StepKind = 'str' | 'num' | 'bool' | 'frozen' | 'opaque' | 'custom' | 'reference' | 'model' | 'date' | 'list' | 'map' | 'set'
interface StepSlot { node: object; key: string; before: unknown; kind: StepKind; stateBefore?: unknown }
interface StepChanges { transaction: object; slots: StepSlot[]; lists: StepList[]; maps: StepMap[]; sets: StepSet[] }
```

`StepList`, `StepMap` and `StepSet` do not move. `transactionId` goes. Crafter exports the type `StepKind` beside the
others, on the `export type` line `index.ts` already has.

### 7.2 `kind`, a word

A union of string literals, not an enum and not exported constants: a reader writes `slot.kind === 'reference'`, and a
word outside the union is a type error. One word per kind of field:

| word | what the model declares | `FieldSpec.slot` | `before` |
|---|---|---|---|
| `'str'` | `str` | `STR` | the text, or `null` |
| `'num'` | `num` | `NUM` | the number, or `null` |
| `'bool'` | `bool` | `BOOL` | the boolean, or `null` |
| `'frozen'` | `frozen(...)` | `JSON` | the frozen value |
| `'opaque'` | `opaque(...)` | `LOCAL` | the object held, or `null` |
| `'custom'` | `custom(...)` | `EXTERN` | the object held, or `null`; `stateBefore` |
| `'reference'` | `reference(T)`, plain or `nullify` | `REF` | the target instance, or `null` |
| `'model'` | a model, as a child record | `NODE` | the instance, or `null` |
| `'date'` | `date` | `DATE` | the `CrafterDate`, or `null` |
| `'list'`, `'map'`, `'set'` | `nullable(list(...))` and the like, given `null` | `LIST`, `MAP`, `SET` | the collection |

- **Why these words.** They are the ones a user writes to declare the field (`str`, `frozen`, `custom`, `reference`),
  the ones of the snapshot (`$custom`, `$opaque`), of Crafter's messages ("a set only holds str, num or bool") and of
  the engine's descriptors (`RT.kind`). Section 6.2 chose the number because the typed constructors may leave the
  package (lot B2): the words would stay, they are the engine's own. A second vocabulary (`'string'`, `'json'`,
  `'local'`, `'extern'`, `'node'`) would be one more table to learn for the same nine things.
- **Nullable and lazy, as today.** `leafType` resolves a `lazy` field and takes `nullable` off: `nullable(str)` is
  `'str'`, `nullable(Sub)` and `lazy(() => Sub)` are `'model'`, a `nullify` reference is `'reference'`.
- **Where the table lives.** `KIND`, in `packages/crafter/src/step-changes.ts`, where it is today: from the kind of the
  descriptor (`leafType(n.$t.props[key]).kind`) to the public word, typed `Record<string, StepKind>`. Each word is the
  descriptor's own today; the table stays written out, so that a rename inside the engine does not change a public
  word in silence, and test 12n pins every word. The imports of `STR` to `DATE` leave the file.
- **The last three words: a finding.** A list, map or set field is never a slot (S3), with one exception read in the
  code, not run: a collection field declared `nullable` and given `null` goes through `putSlot` (`slots.ts:377-381`),
  so it is a slot whose `before` is the collection, and `KIND` has no entry for it: **at `9e5fb50` its `kind` is
  `undefined`**, against the type. No test and no line of `API.md` covers a nullable collection on a declared model
  (given an array again, such a field answers `INVALID_VALUE`, `slots.ts:406-409`). The union holds the twelve words so
  that the table is total whatever that corner does; test 12p is run alone first. If the corner is closed at the
  declaration, the three words leave the union.

### 7.3 `transaction`, an object: the reading gives no number

**The tick.** Daniel (relay, 2026-12-25): the step is the tick of the logical clock. The documents say the same:
"`step` is the name of the clock unit: the step number. The clock that never goes back is the pair (epoch, step)"
(`RAVIOLI-NEXT.md`, "Transactions"); "the step of a container is its step number, which `batchId` and `batch.id`
already name" (`API.md`, A2-B, "Words"); "logical time is the position (epoch, step) the proposal was proposed on. No
clock in Ravioli" (`CONSOLIDATION-TRIPLET.md`, D16).

**Where it is in this code.**

- Crafter: `Core.batchId` (`core.ts:238`), public as `container.batchId`, a plain read allowed inside a transaction
  (A2-B1). It moves at the end of a commit only, when a batch leaves or a net change is kept (`core.ts:1248-1251`);
  the undo of a held step gives the number back (`hold.ts:323`).
- Ravioli: `instance.stepId` (`factory.ts:551`), written as the last act of the root transaction, `before + 1` only
  when `hasNetChange()` (`factory.ts:1377-1386`), and given back when the commit refuses (`:1394-1399`). It is one
  number with `batchId` until the first `restore` or `reset`, two after it (RS5b, A2-B12).
- Not in this code: the stamp of R4 (action id, provenance, the time `on`), `position`, the confirmed step. In
  `packages/ravioli-next/src`, `stamp` (`queue.ts:33`) is the step number read at the call of a cancelable action, and
  `clock` (`factory.ts:434`) a private count that makes such an action stale (U13); `Core.clock` (`core.ts:243`) dates
  the channels for the computed values. None of the three is public, none is the logical clock.

**What `transactionId` was.** `Core.stepNo` (`core.ts:252`): one more at every `begin` (`:857`), which every root
transaction and every `hold` calls, whatever becomes of it. The notebook uses it to tell its entries of this
transaction from older ones.

| a root transaction that... | the tick (`batchId`, `stepId`) | `stepNo` |
|---|---|---|
| wrote, and is kept | one more | one more |
| is refused or throws | the same | one more |
| wrote nothing, or nothing that differs at the end | the same | one more |

After one step kept and two refused, the tick has moved by 1 and `stepNo` by 3.

**Is the tick known while the root transaction is open?** No. `batchId` and `stepId` read the last step taken, which
is the `on` of D16. The transaction in progress has only a candidate, `batchId + 1` (its default key for the ids it
mints, `core.ts:858`), which becomes its number if the commit keeps a net change; and the same candidate is offered to
every root transaction until one is kept. It tells no transaction from the next.

**Ruling.**

1. **`stepChanges()` does not give the tick, neither instead of the number nor beside it.** Instead: a refused
   transaction and the one after it would read the same number, which breaks the one use the member has (below).
   Beside: it would be a second place for what `container.batchId` answers in the same transaction, and on a Ravioli
   instance that jumped it would be the container's number where the step is `instance.stepId` (RS5b): a wrong tick
   under the right name.
2. **`transactionId` goes, and no number replaces it.** A counter that grows by one at each root transaction is, on a
   container whose transactions are all kept, `batchId` plus a constant: code that takes one for the other passes every
   test until the first refusal. A new name would leave that trap. The reading says which root transaction it reads by
   an object:
   - **T1.** `transaction` is the same object at every call and at every depth of one root transaction, `hold`
     included.
   - **T2.** It is another object at each root transaction, refused, thrown and empty ones included; none comes twice.
   - **T3.** It is a frozen object with no key: it carries nothing and has no order. It is compared with `===` and
     used as the key of a `WeakMap`. It is not a handle: nothing is called on it.
   - **T4.** S6 holds: no tracked read; a reading that is kept keeps its object, which no later transaction gives.
3. **The names.** `transaction`: the reading is what the open root transaction did so far, and this member is that
   transaction. Not a name in `Id` (`batchId` and `stepId` are step numbers), not `key` (the key of a transaction is
   what its ids are minted with, `TransactionOptions.key`), not `step`. The tick keeps the two names it has,
   `container.batchId` and `instance.stepId`; the reading adds none.

**In the code**, `step-changes.ts` only: a `WeakMap` from the `Core` to `{ no, id }`; `readStep` makes a new entry,
with a new `Object.freeze({})`, when `no` is not `k.stepNo`. Nothing is added to `begin` or to a write, and a
container that is never asked makes no object: the gate of 6.6 holds as written.

**Who reads it.** Jared's adapter only, `markStep` (`engine2.mjs:49-56`): per container it keeps `{ no, origin }` and
starts a new `origin` when `no` is not the one it kept. It is a test of identity; no order is read. With `transaction`,
line 52 reads the object and `m?.no !== no` stays as it is. A refused root transaction and an empty one each have
their own object (T2), so what a refused proposal marked does not pass to the next one, which is what N8 and N9 hold.
The tick would fail exactly there. Nothing in Ravioli's own `src` reads the member (the facade passes the reading
through).

### 7.4 Tests, red first

`packages/crafter/test/named/step-changes.test.ts`:
- 2, 7. The empty reading is `{ transaction: expect.any(Object), slots: [], lists: [], maps: [], sets: [] }`; it has no
  key `transactionId`.
- 8. `transaction` is a frozen object with no key; the same object (`toBe`) at each call and at every depth, after a
  nested transaction kept and one refused; over six root transactions (written, refused, written then refused, empty,
  written, `hold`) six different objects. No assertion of order.
- 8b (new). **Not the tick.** Over the same six, `c.batchId` read inside each is the number of the last step taken and
  the reading does not move it; it is one more after each of the three that are kept, the same after the three others;
  `transaction` differed each time.
- 12b. `kind` is `'date'` (`due`, `late`).
- 12c. `kind` is `'reference'` (`lead`, `who`).
- 12e, 12f. `kind` is `'custom'` (`dial`, `spare`).
- 12l. The rebuild chooses its form on `'reference'`, `'custom'`, `'date'`.
- 12m. `kind` is `'reference'`.
- 12n. The pairs are `['s', 'str']`, `['n', 'num']`, `['b', 'bool']`, `['j', 'frozen']`, `['l', 'opaque']`,
  `['child', 'model']`, `['maybe', 'model']`, `['word', 'str']`; the model gains `again: lazy(() => Sub)`, written:
  `['again', 'model']`.
- 12o (new). Every `kind` of every reading of 12a to 12n is a string, one of the twelve words; none is a number or
  `undefined`.
- 12p (new, run alone first). A model with `tags: nullable(list(str))`, `tags` holding a list, `root.tags = null`: the
  slot is `{ root, 'tags', before: the list }` with `kind` `'list'`. What the run shows instead (a declaration refused,
  a write refused) is the finding of 7.2 to bring back, not a test to bend.

`packages/crafter/test/named/step-changes-internals.test.ts`:
- 15. `internal()` returns no number. Agreement: two readings have the same `transaction` exactly when `$c.stepNo` was
  the same at both (a map from `stepNo` to the object, filled wherever 2 to 10 read).
- 15b. The same agreement in place of `transactionId`; the test's `KIND` table holds words (`dial: 'custom'`,
  `due: 'date'`, `who: 'reference'`, `lead: 'reference'`, `spare: 'custom'`, `late: 'date'`, `title: 'str'`) and its
  branches read `'reference'` and `'custom'`.

`packages/crafter/test/types/step-changes.ts`:
- 16. `StepKind` is exported and equal to the union of the twelve literals; `StepSlot['kind']` is `StepKind`; a slot
  with `kind: 'str'` compiles, with `kind: 1` or `kind: 'string'` is an error. `StepChanges['transaction']` is
  `object`; `c.stepChanges()?.transaction` is `object | undefined`; assigning it to a `number`, and reading
  `transactionId`, are errors; the control "`undefined` must be handled" reads `.transaction`.

`packages/ravioli-next/test/container-facade.test.ts`:
- 17. Test 13: the `title` slot's `kind` is `'str'`; the reading of the next proposal has another `transaction`
  (`not.toBe`), where it asserted a greater number. It gains: `f.stepId` is one more after `mixed` and the same after
  `look`, which changes nothing; a second `look` leaves `f.stepId` again and its reading has a third `transaction`.

`packages/ravioli-next/test/types-standalone/public-api.ts`:
- 21. `crafter.StepKind`; `reading?.slots[0]?.kind` is `crafter.StepKind | undefined`; `reading?.transaction` is
  `object | undefined`; the unhandled control reads `.transaction`. Red until the build is run again.

Jared, with the next vendored copy:
- J2. `test/engine2-crafter-notebook.test.mjs:154-188`: `typeof no` is `'object'`, where it was `'number'`; the five
  root transactions give five different objects, where each number was greater than the one before.
  `src/engine2.mjs:52` reads `.transaction`.

### 7.5 Order of commits

Nothing pushed, no version change, no merge into `dev` (section 4).
1. docs: this section (this commit).
2. docs: `packages/crafter/spec/API.md`, "The public reading of a step": the interfaces of 7.1, "S3, a slot's `kind`"
   by 7.2, S5 by T1 to T4.
3. test: the rows of 7.4, red, by an agent that will not write the code; 12p run alone first.
4. feat: `KIND` and the `WeakMap` in `step-changes.ts`, `StepKind` on the `export type` line of `index.ts`; reviewed on
   the uncommitted diff, then committed. Gate: under `packages/crafter/src` the diff names those two files only.
5. test: 21, red; then `build:esm` and the dist tests, a run and not a commit.

Jared: the adapter's line and J2, with the vendored copy that carries commit 4, not before.

## 8. Inside `held.undo()`: the reading of the held transaction (review of `22dd423`, M1; 2026-12-25)

Design, before any test. **The ruling changes no code: it is what `22dd423` does**, read in the code, not run (8.4).
What is user-visible is point 6 of section 4.

### 8.1 The finding

`held.undo()` takes the held step back with the kernel's own `rollback`, at `depth` 1 (`hold.ts:251-257`), and
`rollback` calls user code: the `hydrate` of each custom object it gives its state back (`core.ts:1013`; T21, HS13 d),
the `subscribe` and the unsubscribe function of a custom object (`:985`, `:1007`, `:939`), and `onError` for what
they throw. `stepChanges()` called from there answers a reading (`index.ts:234`) and names it by the object of the held
transaction, because `stepNo` has not moved (`step-changes.ts:44`; an undo is possible only then, HS12). S2 did not
say it, and T2 and T4 read as if the object of a committed transaction were never given again. Nothing else reaches
it: the observers the undo wakes run at depth 0. A root transaction refused at once goes through the same `rollback`
and the same `hydrate`, and S2 did not say what is read there either.

### 8.2 Ruling: the reading of the transaction that is taken back, with its own object

**Taking a root transaction back is the end of that transaction: not another one, and not rest.** It is taken back
at once (refused, thrown, a commit that fails) or later (held, then undone); it is one act, T21's, by one code. The
undo is the refusal of the held transaction, said late: HS13 b and d already word it "as for a refused step".

- **S2b. While a root transaction is taken back.** From user code Crafter calls while it takes a root transaction
  back (the `hydrate` of a custom object, its `subscribe`, its unsubscribe function, `onError` for what they throw),
  `stepChanges()` answers the reading of that root transaction; inside `held.undo()` it is the held one. It lists
  what that transaction wrote, by S3 and S4 (nothing of a nested transaction that was abandoned) and, at an undo,
  what its commit wrote too: the `null` a `nullify` reference was given is a slot there, of kind `'reference'`, whose
  `before` is the target. It is the one reading that shows it. The entries are the same from each of those calls. In
  `hydrate` the tree is entirely back (HS13 d): `node[key]` is `before` for every slot, and each list, map and set
  holds its lines, pairs or values of before. Everything is listed and nothing differs, which is S3's "given back
  what it held stays listed".
- **Elsewhere, `undefined`, as S2 says**: while the step is held and the container is at rest, after the undo, in the
  observers the undo wakes (HS13 f, i), in the listeners of a `release()`. None of them is inside a transaction.
- **T5. An undo is not a root transaction** (HS12: none ran since the commit of the held step). `transaction` inside
  it is the object the held transaction has: the one its readings gave inside the `hold` (T1); when none was asked
  there, a new one, the same at each call inside the undo. T2 and T4 hold as written: no other root transaction gives
  that object. Since an undo is possible only while no root transaction ran since the commit, a reader never meets an
  older object after a newer one, which is all a test of identity needs.
- **`activity`** answers `'transaction'` there (`index.ts:169`): the two members agree. It stays unspecified for
  `activity`, as AC5 leaves the same window of a commit; no test of this section reads it.
- **Not ruled here**: a write made from that user code. It is T21's matter, as in a refusal, and older than R7.

**Why not the others.**

- **`undefined`.** It needs a flag, set in `hold.ts` around the `rollback` and read in `index.ts` (`stepNo` cannot
  move: the before view, `$vstep`, `cs`, `$hs` and `undoable` read it). No cost on a write, so the cost rule would
  hold. But `activity` would say a transaction is open where `stepChanges()` says none is; the same `hydrate` would
  get a reading at a refusal and none at an undo, and it cannot tell the two; and a reader that keeps notes per
  `transaction` would lose the held one's at the moment that transaction is taken back.
- **A throw.** Against S7. Thrown inside `hydrate` it goes to `onError`, and an undo is never cut (HS13 d): the
  caller learns nothing.
- **A new object for the undo.** The same flag, and it says a root transaction ran where HS12 says none did.

**Jared.** `markStep` reads identity only: the undo has the object of the held proposal, so its `origin`, and the
marks of that proposal stay its own. It cannot reach the case today: the adapter declares no custom field (section 4,
point 3), so no `hydrate` runs, and `onError` is called there only for what a custom object throws.

**Cost.** Nothing on a write, nothing when unread, and no object made at the undo: the entry of the `WeakMap` is the
one the `hold` left.

### 8.3 Tests

Each new row is run alone first; one that does not hold is a finding to bring back, not a test to bend. 8d to 8g
pin what the code does and are expected green on `22dd423`. 8c, 12q and 15c are the rows two mutants of the review
must turn red: the author applies each mutant with Edit, sees the row fail, and takes it out the same way.

`packages/crafter/test/named/step-changes.test.ts`:
- 8c (M2: one cache for the module instead of one per core). Two containers of `make()`, `a` and `b`. Each in its
  first root transaction, `b`'s opened inside `a`'s: read `a`, `b`, `a`, `b`. Then `a` in its third root transaction
  and `b` in its second, the same four reads. In both: the two readings of `a` have the same `transaction` (`toBe`),
  the two of `b` too, and `a`'s is not `b`'s.
- 8d (M1). On the `Kit`, `who` holding a todo that `lead` does not hold. A `hold` writes `dial.set(2)` and `due`, takes the target of `who` out
  of `todos`, and keeps its reading `r0`, which has no slot `who`. `held.undo()` returns `true`. From the `hydrate` it
  calls (`Dial.onHydrate`): the reading is not `undefined`; its `transaction` is `r0.transaction` (`toBe`), and the
  same at a second call; `slots` hold `{ root, 'dial', before: the dial, kind: 'custom' }` with `stateBefore`
  `{ n: 1 }`, `{ root, 'due', old, kind: 'date' }` and `{ root, 'who', before: the target, kind: 'reference' }`; for
  every slot `node[key]` is `before` (`toBe`); `lists` names `todos`, whose lines are `linesBefore`, by identity.
  After the undo: `undefined`; the next root transaction has another `transaction`.
- 8e. The same `hold` with no reading asked inside: at the undo `transaction` is a frozen object with no key, none of
  those the container gave before, the same at each call inside the undo; the next root transaction has another.
- 8f (the twin, at once). The same writes in a root transaction that returns a refusal, its reading `r0` kept: from
  the `hydrate` of the refusal, `transaction` is `r0.transaction` (`toBe`), the slots `dial` and `due` are listed
  and `node[key]` is `before`; there is no slot `who` (no commit ran). After it: `undefined`.
- 8g. `undefined`: while the step is held, at rest; in an autorun the undo wakes; in a listener called by
  `release()`.
- 12q (L1: the words `'map'` and `'set'`). A model with `byName: nullable(map(num))` and `marks: nullable(set(str))`,
  each holding its collection, each given `null`: two slots, `before` the map and the set, `kind` `'map'` and
  `'set'`. If such a field cannot be declared or given `null`, that is the finding of 7.2 for the word.

`packages/crafter/test/named/step-changes-internals.test.ts`:
- 15c. At 8c's first four reads the two cores have the same `$c.stepNo`, at the next four they differ (the two forms
  the mutant takes). At 8d and 8e, `$c.stepNo` read from the `hydrate` of the undo is the one read inside the
  `hold`, and `$c.depth` is 1.

No row for the types, the facade or the dist: no type moves, and the facade passes the reading through.

### 8.4 The code

- **For the ruling: none.** Read, not run: `Hold.undo` puts the journal back in `modelsTouched` and `collsTouched`
  (`hold.ts:200-204`), and `rollback` empties them only after its `hydrate` calls (`core.ts:1029`), so `readStep`
  finds the notebook of the held step; the before view reads the same values whether a slot is given back or not
  (`core.ts:114-118`); the `null` of a `nullify` is written at the commit by `putSlot` (`slots.ts:109`, `:58`), so it
  is in `$touched`; and `transactionOf` finds the entry of the `hold`, `stepNo` being the same.
- **For L1: one type, `packages/crafter/src/step-changes.ts`, in its own commit.** `KIND` is typed
  `{ readonly [K in StepKind]: K }` where 7.2 said `Record<string, StepKind>`, and the lookup at line 63 reads
  `leafType(...).kind as StepKind`. A word given to another kind, a word missing and a word added are then compile
  errors. The emitted code is the same. Gate: under `packages/crafter/src` the diff names those two lines only.
- **M2: no code.** The cache is per core today; 8c and 15c keep it so.

### 8.5 Order of commits

Nothing pushed, no version change, no merge into `dev` (section 4).
1. docs: this section (this commit).
2. docs: `packages/crafter/spec/API.md`, "The public reading of a step": S2b after S2, T5 after T4; a line at HS13 d
   that names S2b.
3. test: 8c to 8g, 12q, 15c, by an agent that will not write the code.
4. refactor: the type of `KIND` (8.4), reviewed on the uncommitted diff, then committed.
