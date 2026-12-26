# Release notes: 2.0.0-alpha.5

An alpha of Ravioli 2.0 and Crafter, on branch `dev` (local tag `2.0.0-alpha.5`). Everything in the notes of
`2.0.0-alpha.0` to `2.0.0-alpha.4` still holds, except where this file says otherwise. Nothing is published: no npm
release, no push, `main` and `master` untouched. Both packages stay `private: true`; publishing is Daniel's.

## What changes since 2.0.0-alpha.4

- `packages/crafter` and `packages/ravioli-next` read `2.0.0-alpha.5`.
- **`container.stepChanges()`, the public reading of a step** (Crafter, and Ravioli's read facade
  `instance.container`). Inside an open root transaction it returns what the transaction wrote so far: `slots`
  (`{ node, key, before, kind, stateBefore? }`), `lists`, `maps` (`entriesBefore`) and `sets` (`valuesBefore`); outside
  one, `undefined`. Every field kind is read; it raises nothing. A new plain object at each call, not a tracked read, no
  effect on the step; a write costs nothing more when nobody reads (measured on PC1 against alpha.4: no change past
  the spread of the bench). Design: `docs/design/R7-STEP-CHANGES.md`.
- **`transaction`**: the reading names the open root transaction by an object, frozen and empty, the same at every
  depth and at each call, another one at each root transaction (refused and empty ones included). It carries no
  number: the step number, the tick of the logical clock, stays `container.batchId` in Crafter and `instance.stepId`
  in Ravioli. Inside `held.undo()`, code Crafter calls back (a custom object's `hydrate`) reads the held transaction.
- **`kind` is a word**: `'str'`, `'num'`, `'bool'`, `'date'`, `'frozen'`, `'opaque'`, `'custom'`, `'reference'`,
  `'model'`, or the word of a typed constructor; `'list'`, `'map'`, `'set'` for a nullable collection set to `null`.
  New exported types: `StepChanges`, `StepKind`, `StepSlot`, `StepList`, `StepMap`, `StepSet`.
- A reference's `before` is the target instance (`idOf(before)` gives its id); a custom field gives its frozen state
  of before as `stateBefore`, the object itself in `before`.
- **A stand-alone ES module for Deno**: `@warfog/ravioli-next/standalone` (`dist/ravioli-next.mjs` with
  `dist/ravioli-next.d.ts`, `yarn build:esm`). It imports nothing, carries one copy of Crafter as `crafter`, and its
  build is deterministic (same bytes built twice and from another path). Take Crafter from it only: mixing `.` and
  `./standalone` makes two copies of Crafter.
- **`isNode(v)`**: is `v` a model instance or a collection of a Crafter container, alive or dead. Never throws.
- **`keys()` answers on a declared model instance** (its fields in declaration order, not tracked); it threw before.
- **Types checked**: the package type check of `ravioli-next` (`tsc -p tsconfig.json`) leaves out `test/dist`,
  `test/types-dist` and `test/types-standalone`, which have their own checks. It gave 13 errors after the merge
  (R7's folders), and 9 on a fresh clone since alpha.4 (`test/types-dist` reads the built `dist`); 0 now.

## Migration

| 2.0.0-alpha.4 | 2.0.0-alpha.5 |
|---|---|
| reading the step through Crafter internals | `container.stepChanges()` |
| `keys()` on a declared model instance threw `INVALID_VALUE` | it returns the declared fields |

## What is not guaranteed

- **Writing a field the model does not declare** raises nothing and survives an undo (unchanged since alpha.4; see
  the roadmap).
- The names of the reading are retained (Daniel, 2026-12-25) but still reversible while nothing is published.

## Checks

Run on commit `aa038e7` (the code of this alpha) on PC1 (Ryzen 5 2600, WSL, Node 22.21.1), from a fresh clone,
2026-12-25 18:31–18:39 UTC:

- Jest: `packages/ravioli` 33 suites, 939 / 939; `packages/crafter` 97 suites, 3 367 / 3 367; `packages/ravioli-next`
  40 suites, 821 passed, 3 `todo`, 0 failure. Type tests `test/types` of crafter and ravioli-next run with them.
- Type checks: `packages/ravioli` `tsc --noEmit`, crafter `tsc -p tsconfig.json`, green.
- Build: `build:esm` green; `test/types-dist` and `test/types-standalone` against the built declarations, green; dist
  tests 7 / 7; deterministic build 1 / 1; sha256 `dist/ravioli-next.mjs` `ba7be5af…`, `dist/ravioli-next.d.ts`
  `18c6c749…` (the same bytes as the R7 branch's run on PC2).
- ravioli-next `tsc -p tsconfig.json` failed there on the fresh clone (9 errors in `test/types-dist`, see above):
  fixed by `b825660`, the only change after `aa038e7` besides versions and this file. Checked on the Mac: 0 errors,
  and `--listFilesOnly` reads `src`, the Jest tests and `test/types` only (neither `dist` nor `test/types-dist`).

Before them, `container.stepChanges()`'s branch passed the same suites on PC2 (`394cbec`), and the speed bench against
alpha.4 on PC1: r7 / alpha.4 per-pair medians 0.94 to 1.10 over 42 measures, no write path changed.
