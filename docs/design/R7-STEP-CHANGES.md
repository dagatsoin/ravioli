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
- **S3 What.** Only nodes that were in the model when the root transaction began. `slots`: one entry per field written, grouped by node — nodes in order of first write, and within a node its fields in order of first write (the notebook keeps no order across nodes; review of cd21511); `before` is the very value `node[key]` read then (a leaf's object, an instance or `null`, a list itself). `lists`: one entry per list whose lines were touched, in order of first touch — a list touched then restored stays listed (no net-change test; the reader compares `linesBefore`); `owner[key]` is the list; `linesBefore`: its lines then, by identity.
- **S4 Nested, refused.** A nested transaction refused or thrown takes its first writes out of the reading. A Ravioli mutator runs in one: it reads the writes of the mutations accepted before it, none of a refused one.
- **S5** `transactionId`: the same at every depth, greater at each root transaction, refused and empty ones included.
- **S6 No effect.** A new plain object per call; not a tracked read; batch and `hasNetChange()` as without the call.
- **S7 Limit.** A written reference, custom or date field, a touched map or set: `INVALID_VALUE`, on nodes S3 lists only — a node born in the transaction, or a write a refused nested transaction took out, raises nothing (decided at the review of cd21511). The call dooms nothing. **To be lifted: section 6**, which replaces this point and widens S3 once its code is in.
- **S8** `isNode(v: unknown): boolean`, a new Crafter export: `true` for a model instance or collection of any Crafter container, dead ones included; never throws.
- **S9** Crafter's `keys(instance)`, extended to a declared model: its fields in declaration order.

Replacements in Jared's `src/engine2.mjs`:

- `stepOf` (`root.$c`, `$c.stepNo`): `rec.instance.container` as WeakMap key; `transactionId`. `stepNotebook`'s `null`: both arrays empty.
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

**Ravioli side.** N1 to N10: the ten tests of Jared's `test/engine2-crafter-notebook.test.mjs`, in order, the oracle. Rig: its `make()`.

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

## 4. What is user-visible: provisional, shown to Daniel before any merge into `dev`

Decided by the session for now (relay, 2026-12-25: Daniel left technical choices to the session). Each point below is
provisional and reversible while nothing is published. This is the single list to show Daniel before the branch is merged
into `dev`:

1. **Names**: `transactionId`, `isNode`, `./standalone` (`stepChanges` is the plan's).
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
   - **`kind` is a number, the one `FieldSpec.slot` declares** (`REF`, `EXTERN`, `DATE`, `NODE`...), not a name such as
     `'reference'`. Reversible: the other reading is the name of the typed constructor.
   - **A custom field's state of before is given**, frozen, as `stateBefore`; the object itself stays in `before`.

**No version change.** The branch stays at 2.0.0-alpha.4: no alpha.5, no tag, no release notes, no merge into `dev`
without Daniel's accord (relay, 2026-12-25).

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
  constructors are a layer that may leave the package (lot B2).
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
