# The views entry: `@warfog/ravioli-next/views` (VE1 to VE14)

> **In 2.0.1.** This entry ships in the published `@warfog/ravioli-next`: the rules below are what it does. The status
> line that follows is kept as it was written, before the entry was merged and released.

Decision of the relay, 2026-12-27; reversible; branch `wip/views-k` only. An app with no view ran about 5 % slower at
10 000 rows only because the main entry loads `@warfog/projections` (23 modules; mechanism unknown, the step path is
not the cause). So `view` moves to a second entry, and the main entry loads nothing of the projections. Amends
`VIEWS.md` (choice 103, `VW12` (3), `VW13`) and `VIEWS-LINT.md` (`LN2`). Nothing here reads, counts or wraps the
arguments of `join`: the room for a fourth one is untouched (`JN18`).

## Rules

**The two entries**
- **VE1.** `@warfog/ravioli-next/views` (`src/views.ts`, new) exports exactly: the values `view`, `rowId`, `rowKey`,
  re-exported by name from `@warfog/projections` (the same functions, never wrapped); the types `ViewCount`,
  `ViewJoinable`, `ViewList`, `ViewSorted`, `ViewStart`.
- **VE2.** The main entry loses these three values and five types, and nothing else. It keeps the types
  `ViewBelowTheRoot` and `ViewRowHoldsAReference` (they are types of `instance.representation`).
- **VE3.** No file reached from `src/index.ts` by a value import names `@warfog/projections` or
  `@warfog/projections/owner`; only `import type` / `export type` may (`shown.ts`, `view-slot.ts`). Requiring the
  main entry loads no module of the projections. The line `dependencies` of `package.json` stays (types need it).

**The slot**
- **VE4.** `src/view-slot.ts` (new, value imports from `@warfog/crafter` and `./errors` only) holds one module
  variable, the engine, empty at load, and what is free of the projections: `LAND`, `segment`, the mark of VE7, the
  error of VE8. Today's `src/views.ts` becomes `src/view-engine.ts` (`git mv`): it alone imports
  `@warfog/projections/owner`. Loading `src/views.ts` fills the slot with that engine (`rootChains`, `judge`,
  `belowRoot`, `withoutChains`, `viewError`, the maker of `Views`); filling it again changes nothing. **Nothing
  empties it**: it goes from empty to filled once, and no function takes the engine out or puts another in, not
  for a test either (a test that needs it empty has a module registry of its own, as `views-entry.test.ts`).
- **VE5.** `factory.ts` takes every value of the views from `./view-slot`, and from no other file, and reads the
  slot at each use, never a copy kept at creation. An `import type` from `./view-engine` is allowed (today `Views`,
  the type of one field): it is erased and loads nothing, and VE3 and case 10 judge value imports only.
  Slot filled: today's code path, clause for clause (`VW1` to `VW15`, `JN1` to `JN18`, one test per key: `VW13`).
- **VE6.** Slot empty: no key of a result is tested. Creation: `createFreeContainer({ input: first })`. Step:
  `owner.reconcile(result)`. This is the path of `d49665e`: no walk, no allocation, one read of a module variable.

**A chain that arrives while the slot is empty** (`view` taken from `@warfog/projections` directly, or the entry
loaded in another copy of the package)
- **VE7.** Every chain `view` and its words make carries an own, non-enumerable property whose key is
  `Symbol.for('@warfog/projections/chain')` and whose value is `true` (`packages/projections/src/names.ts`, in
  `make`). `isChain` is unchanged. `view-slot.ts` spells the same key; a test pins that the two agree.
- **VE8.** Slot empty, and the container refused the result (creation or step): the result is walked as `belowRoot`
  walks (plain objects, arrays, `Map`, `Set`; the root keys included; cycles safe). The first marked value, at pointer
  `at`, makes `ravioliError(RavioliCode.invalidValue, …)`, whose `cause` is the container's error and whose message is
  ``[RAVIOLI] A chain stands at `<at>`. The views are not loaded: import `view` from '@warfog/ravioli-next/views'.``
  No marked value: the container's error, untouched. At creation `create` throws it; at a step it goes where an error
  of the transformation goes today (`V21`) and the representation keeps what it showed.
- **VE9.** Slot empty, static representation: the root keys alone are tested for the mark, once, at creation; a marked
  one throws the error of VE8, with no `cause`.
- **VE10.** Accepted limits, no code. (a) A marked chain the container accepts lands as plain data: only a `count()`
  with no `where`, no `map`, on a source that is no collection of a model (any other chain holds a function or a
  collection of another container, which the container refuses). (b) Slot filled and a chain of another copy of the
  projections: as today, refused by the container (`VW12` (3)). (c) A Proxy in a result: the mark is an own
  property, so its test runs the `getOwnPropertyDescriptor` trap of a Proxy (slot filled, `isChain` asks a `WeakSet`
  and runs none). Only where VE8 and VE9 look. A trap that throws: in VE8 the walk ends and the container's error
  stands; in VE9 nothing catches it, `create` throws it.

**Types, lint, builds**
- **VE11.** `Shown`, `Factory` and `shown.ts` do not change. A program that imports the main entry alone compiles
  `setRepresentation` and reads `instance.representation` as before; `import { view } from '@warfog/ravioli-next'`
  is a type error.
- **VE12.** Lint: `MODULES` is `['@warfog/ravioli-next/views', '@warfog/projections']`. The main entry is no source
  of `view` any more: a `view` imported from it is not read, a namespace import of it used whole is no warning.
- **VE13.** `package.json`: `exports` gains `"./views": { "types": "./dist/views.d.ts", "default": "./dist/views.js" }`
  and `"typesVersions": { "*": { "views": ["dist/views.d.ts"] } }` (as the projections do for `owner`). No
  `sideEffects` key. `build` and `build:esm` keep their commands; `rollup.dts.config.mjs` does not change.
- **VE14.** One standalone bundle: `src/standalone.ts` gains `export * from './views'`. `dist/ravioli-next.mjs` exports
  what it exports today and its slot is filled at load. A second bundle would hold a second Crafter: not made.

## Tests (the author writes them before any code; VE6 is also checked by the measure, not by jest alone)

`packages/ravioli-next/test/views-entry.test.ts`, new. Its only static imports are `'../src'` and `@warfog/crafter`;
it never loads `view-rig.ts`. The cases run in this order; `view` is taken by `require('@warfog/projections')` after
case 1, and the entry is required in case 8, not before.
1. *VE3 the main entry loads no module of the projections*: `require.cache` holds a key that ends with
   `src/factory.ts` (the probe sees modules; if not, it is blind: say so, case 10 then covers VE3 alone) and no key
   that holds `/packages/projections/`.
2. *VE2 the main entry has no `view`, `rowId`, `rowKey`*.
3. *VE8 a chain at the root, at creation*: `create` throws a `CrafterError`, code `INVALID_VALUE`, message as VE8 with
   `` `/open` ``, `cause` a `CrafterError`.
4. *VE8 a chain below the root, at creation*: the same, with `` `/panel/open` ``.
5. *VE8 a chain at a later step*: an instance made with a plain result; the step whose result holds a chain tells the
   error to `onError`; the representation is what it was; the next step, plain again, lands.
6. *VE8 a result refused for another reason* (`{ f: () => 1 }`): the container's own error, not the one of VE8.
7. *VE9 a static representation that gives a chain*: `create` throws the error of VE8, no `cause`.
8. *VE6 `VW13` a key of a plain result is read once less while the slot is empty*: a result with one counted getter;
   the count of a step before `require('../src/views')`, then after it on a new instance: after = before + 1.
9. *VE1 VE4 once the entry is loaded*: its keys are exactly `rowId`, `rowKey`, `view`, each `===` the one of
   `@warfog/projections`; the transformation of case 3 now creates an instance that shows its rows.

Elsewhere:
10. `boundary.test.ts`, *VE3*: from `src/index.ts`, follow the relative specifiers of the `import` / `export … from`
    lines that are not `import type` / `export type`; no file reached has such a line naming `@warfog/projections…`;
    `factory.ts` and `view-slot.ts` are reached, `views.ts` and `view-engine.ts` are not.
11. `packages/projections/test/api-chain.test.ts`, *VE7*: a chain from `view`, after `with`, `join`, `where`, `map`,
    `orderBy`, `count` has the mark, own, not enumerable, `true`; `{}` has none; `Object.keys` of a chain is unchanged.
12. Imports only, no assertion changed: `view-rig.ts` reads `view` and `rowId` from `'../src/views'`;
    `view-fixed.test.ts` takes `rootChains` from `'../src/view-engine'`; `test/types/view.types.ts` and
    `view-join.types.ts` take `view` from `'../../src/views'` and keep the error types from `'../../src'`.
13. `test/types/views-entry.types.ts`, new, *VE2 VE11*: one `@ts-expect-error` line per name for `view`, `rowId`,
    `rowKey`, `ViewStart` imported from `'../../src'`; the five types are named from `'../../src/views'`.
    `test/types/representation.ts` stays as it is, with no import of the views: it is the case "compiles without them".
14. After `yarn build`, `test/dist/entries.test.mjs`, first case of the file: `require('@warfog/ravioli-next')` leaves
    no key of the real `require.cache` under `/projections/dist/`; then `require('@warfog/ravioli-next/views')`
    resolves, leaves some, and its `view` builds an instance that shows rows. `test/types-dist`: the path
    `@warfog/ravioli-next/views` in its `tsconfig.json`, and `view` typed from it in `public-api.ts`.
15. After `yarn build:esm`, `standalone.test.mjs`, test 20: the exports are those of `dist/index.js`, those of
    `dist/views.js`, and `crafter`; one more case: an instance with a view made from the bundle shows its rows.
16. `eslint-plugin-ravioli`: `names.test.ts` names the two modules of VE12 and refuses `'@warfog/ravioli-next'` in
    `MODULES`; `support.ts` (`IMPORT`), the fixtures and the `M2` cases switch to the new entry, nothing else changed;
    two new cases: a faulty function in a chain of a `view` imported from the main entry is not reported, and
    `import * as R from '@warfog/ravioli-next'; const P = R` gives no `entry-renamed`.

## The review of the code (`126ed86`, Opus: PASS; its three lows, ruled 2026-12-27 by the arbiter; nothing run)

1. *`factory.ts:29` has `import type { Views } from './view-engine'`, and VE5 said "imports `./view-slot` only".*
   The import stays and VE5 is reworded: its rule is on values, as VE3 and case 10 already read.
2. *`isMarked` uses `hasOwnProperty`, which runs a trap of a Proxy.* Accepted, no change of `src`, no test: VE10 (c).
   A mark is a property, so any way of reading it runs a trap (a plain read runs `get`), and the walk already runs
   others (`getPrototypeOf`, `ownKeys`), as `belowRoot` does. **Not in the review**: `refuseStrayRoot` (VE9) has no
   `catch`, so a trap that throws there is thrown by `create`; read in the code, not pinned.
3. *`show` tests the slot before the views of the instance* (`factory.ts:677`, `:681`). Right while a filled slot is
   never emptied: an instance that has views was created with the slot filled and never finds it empty. The
   invariant is now in VE4; whoever writes a function that empties the slot changes `show` first.

## What the contracts must say after this (the arbiter's; made 2026-12-27 on `126ed86`; the lines are those of `320af5f`)

- `VIEWS.md`: line 5245 (the example: two import lines); 5497 to 5502 (`VW12` (3): VE7 to VE10 replace "nothing
  now"); 5503 to 5504 (`VW13`: nothing paid while the entry is not loaded, one test per key once it is); 6486 to 6488
  (choice 103: "an app has one import" is no longer true); a row AM20 after line 551 naming this file.
- `VIEWS-LINT.md`: 100 to 101 and 118 to 119 (`LN2`, the two modules); the texts of the cases at 533, 537, 558.
  Added beside them: a paragraph in its head, and the two new cases of case 16 in the list of `LN12`.
- `VIEWS-JOIN.md`: line 656 only ("the entry" is now `./views`). `_perf-ravioli/VIEWS-V1B-RULINGS.md`, B8, third point.
- `test/view-rig.ts`, lines 4 to 5 of its header (it cites choice 103): made with the tests, `1fe55fd`.

## For Daniel (visible to a developer)

1. An app that uses views writes two imports: `createContainer` from `@warfog/ravioli-next`, `view` (and `rowId`,
   `rowKey`, the `View*` types) from `@warfog/ravioli-next/views`.
2. The sentence of VE8, proposed, under the code `INVALID_VALUE` (the code the container gives that result today).
3. The standalone module (Deno) does not change: `view` stays in it, and it still holds the projections.
4. The lint no longer reads a `view` imported from the main entry (TypeScript refuses that import; plain JS fails at
   the call, "view is not a function").
