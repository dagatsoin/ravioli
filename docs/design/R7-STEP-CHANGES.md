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
- **S7 Limit.** A written reference, custom or date field, a touched map or set: `INVALID_VALUE`, on nodes S3 lists only — a node born in the transaction, or a write a refused nested transaction took out, raises nothing (decided at the review of cd21511). The call dooms nothing.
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
12. S7: a written `date`, a touched `map`: `INVALID_VALUE`.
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
   when conception moves to 2.0 (R10).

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
