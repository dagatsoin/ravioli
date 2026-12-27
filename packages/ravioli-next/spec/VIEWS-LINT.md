# The lint rule of the views: contract (`packages/eslint-plugin-ravioli`)

Status: **written 2026-12-27 by the design arbiter, on Daniel's decision D14** (`VIEWS.md`: the functions of a view,
written in place, are trusted, « avec un contrôle au lint »). Design only: nothing run, no test, no code. Every name
is provisional (`NM1`). It is the lot V1L of `VIEWS.md` (part "Declaration", "Tests and lots of the amendment"): a
contradictor reads this file, then a test author who is not the coder writes the tests, then the code, reviewed by
Opus on the uncommitted diff. Read for it: `VIEWS.md` (`FN1` to `FN3`, `DV5` to `DV12`, `VW1` to `VW14`),
`VIEWS-GRAPH-STUDY.md` (H3, H4, H19), and Daniel's own example of a list
(`wizar-admin-build/packages/web/src/views/lignes.ts`, read only).

## What it is for

A transformation makes the functions of its views again at each run, and the engine keeps those of the run in which
the view appeared (`VW4`). It keeps a row for as long as its item does not change. So a function that reads anything
but its item and the value given by `with` gives rows that go stale in silence: nothing throws, nothing is told.
**This rule is the check Daniel chose for that mistake.** It reads the source text; it runs in an editor and in a
build; it changes nothing at run time.

It can be a rule of text because of what a view function receives. Its item is a frozen plain copy (`FN2`): a
reference of the item is an id, a derived member is absent, a collection is an array. **Nothing of another object can
be read through the item**: a function that tries reads `undefined`, at once and at every row, which is not a
stale row. The types are to refuse it too (`DV13`; `VIEWS-JOIN.md`, `JN-T8`: asked, not verified yet). What is left
is what a function reads through its closure and through the globals, and both are visible in the text of the
function.

## The rule

- **LN1. The package.** A new workspace package, `packages/eslint-plugin-ravioli`, published as
  `@warfog/eslint-plugin-ravioli`: an ESLint plugin, for ESLint 8.57 and later, usable from both configuration
  formats. One rule in this lot, **`@warfog/ravioli/pure-view-function`**, and one configuration, `recommended`,
  which sets it to `error`. It needs the scopes of the parser and nothing else: `espree` for JavaScript,
  `@typescript-eslint/parser` for TypeScript, **with no type information** (no `parserOptions.project`), so it costs
  a walk of the file. It imports neither Ravioli nor the projections: it holds its own table of the public names,
  and one test of the plugin compares that table with `names.ts` (`NM1`). The repository has no ESLint today; this
  lot lints nothing of it but the plugin's own fixtures.
- **LN2. What a view function is.** A *view chain* is a chain of calls whose first call is `view(…)`, where `view`
  is a binding imported from `@warfog/ravioli-next` or `@warfog/projections`, under whatever local name
  (`import { view as v }`, `import * as R` then `R.view`). Its *view functions* are the functions given to `where`,
  `map`, `orderBy`, `sum`, to `groupBy` (the key function and the aggregates function), to `g.sum` inside the
  aggregates function, and to `join` (its `key`; `VIEWS-JOIN.md`, lot V2). The rule does not ask where the chain
  stands: inside `setRepresentation` or not, it is judged. **What is given to `with` is not a view function**: it
  is a value, computed by the transformation at each run, and it may read anything. The collection given to
  `view` and to `join` is not one either.
- **LN3. What a view function may name.**
  1. its own parameters and what it declares itself. **The second parameter is the context and the joined
     objects** (`JN3`): every read of it is allowed, a field of a joined object as a field of the item
     (`(e, { prefab }) => prefab?.name`);
  2. a binding of the top level of its module that is never assigned after its declaration: an import, a `const`,
     a function or a class declaration;
  3. the globals of this list: `undefined`, `NaN`, `Infinity`, `Math` (but `Math.random`), `Number`, `String`,
     `Boolean`, `BigInt`, `Object`, `Array`, `JSON`, `Map`, `Set`, `RegExp`, `Intl`, `isNaN`, `isFinite`,
     `parseInt`, `parseFloat`, `encodeURIComponent`, `decodeURIComponent`, `console`; and `Date` when it is called
     or constructed **with an argument**, `Date.parse` and `Date.UTC`;
  4. any member or method of those values.
- **LN4. What it reports.** One report per reference, at the reference.

| id | what | the remedy the message ends with |
|---|---|---|
| `outer-variable` | a parameter or a variable of an enclosing function, read or written: `data`, `controlStates`, a `const` computed above the `return` | "Give this value through `with` and read it from the second argument: the view keeps the function of its first run." |
| `module-variable` | a `let` or a `var` of the top level of the module | "Declare it `const`, or give its value through `with`." |
| `clock` | `Date.now()`, `new Date()` and `Date()` with no argument, `performance.now()` | "Give the time through `with`: a row is computed again only when its item changes." |
| `random` | `Math.random()`, `crypto.getRandomValues`, `crypto.randomUUID` | "Draw the value in an action and store it in the model." |
| `global` | any global that is not in the list of `LN3` (`window`, `document`, `globalThis`, `process`, `localStorage`, `navigator`, `fetch`, …): an unknown global is reported | "Give what you read through `with`, or add the global to `allowGlobals` if it never changes." |
| `this` | `this` | "A view function has no `this`: give the value through `with`." |
| `dynamic` | `eval`, `new Function` | "Write the function in place." |
| `which-function` | the argument of a word of the chain is neither a function written in place nor a name of `LN3`, 2: a call (`makeFilter(me)`, `fn.bind(x)`), a conditional (`a ? f : g`), a member (`filters.alive`), a parameter | "Write the function in place, or name a `const` function of this module: the view keeps the function of its first run, so one that may differ from run to run is never called." |
| `same-shape-branches` | two view chains of one shape (`VW3`) in the two branches of one conditional expression (`?:`, `&&`, <code>&#124;&#124;</code>, `??`) that is the value of one key | "The engine takes these two for one view and keeps the rows of the first: give the condition through `with` and write one chain." |

- **LN5. A function of the same file is followed.** A view function may call, or a word of the chain may be given,
  a function declared at the top level of the same file (`LN3`, 2). Its body is judged by the same rules, where it
  is declared, once, to any depth inside the file; a cycle stops. **A function that is imported is not read**
  (`LN7`, 1).
- **LN6. Options.** `allowGlobals: string[]`, added to the list of `LN3`; `entries: string[]`, modules whose export
  `view` is the entry too (an app that re-exports it); `imported: 'trust' | 'report'`, default `'trust'`: with
  `'report'`, an imported function called in a view function or given to a word is reported (`imported-function`).
  A report is silenced by ESLint's own comment, and by nothing of this plugin: the comment is the developer's
  word that the value never changes.
- **LN7. What it cannot see.** Each of these is wrong in silence at run time if the function does read something
  that changes.
  1. **A function of another module**, called in a view function or given to a word: its body is not read. It is
     the common case of a helper (`nomDe(doc)` in Daniel's example).
  2. **The content of a constant**: `const settings = { limit: 3 }` at the top level is a binding that never
     changes, and `settings.limit` may be written elsewhere.
  3. **A chain that is not one expression**: a chain kept in a variable and continued later, a chain built by a
     helper, two chains of one shape given at one key by two `return` statements. Only the chain written in one
     expression is judged, and only a conditional expression is compared.
  4. **Another name for the entry**: `const v = view`, a wrapper, a re-export that `entries` does not list.
  5. **What an allowed value reads of its environment**: `toLocaleString()` and `Intl` read the locale and the time
     zone of the process. They do not change while it runs; a server and a client may differ.
  6. **A computed name**: `Reflect.get(…)`, a member read by a text built at run time.
  7. **A file that is not linted**, a comment that silences the rule, code evaluated at run time.
  It never needs to see a read through the item: there is none (`FN2`).
- **LN8. Made for an agent** (D10). Each message names the identifier, the word of the chain and its rank as the
  reports do (`where[0]`, `RP4`), says in one clause why the row would go stale, and ends with the remedy of the
  table. The ids of `LN4` are stable.

## Two examples

Accepted:

```ts
const MIN_HP = 1                                                  // a constant of the module
const label = (u: { name: string; hp: number }) => `${u.name} (${u.hp})`   // same file: followed (LN5)

setRepresentation(({ data }) => ({
  near: view(data.units)
    .with({ px: data.player.x, py: data.player.y })               // a value: it may read anything
    .where((u, c) => u.hp >= MIN_HP && Math.abs(u.x - c.px) < 50 && Math.abs(u.y - c.py) < 50)
    .map(u => ({ label: label(u), hp: u.hp })),
}))
```

Refused, three reports:

```ts
setRepresentation(({ data, controlStates }) => {
  const me = data.player
  return {
    near: view(data.units)
      .where(u => Math.abs(u.x - me.x) < 50)                      // outer-variable: `me`
      .map(u => ({ name: u.name, seen: Date.now() })),            // clock
    foes: view(data.units).where(controlStates.includes('war') ? isFoe : isRival),   // which-function
  }
})
```

## Tests, and the lot

- **LN9. Tests** (`packages/eslint-plugin-ravioli/test/pure-view-function.test.ts`, ESLint's `RuleTester`, run on
  both parsers). *Valid*: each line of `LN3`; a followed function of the file; the value of `with` reading `data`;
  a renamed and a namespace import; a chain outside `setRepresentation`; a function named `view` that is not the
  entry; `new Date(u.due.state)`; with the lot V2, a joined object read from the second parameter, destructured
  or not, and the collection of a `join` read from `data`. *Invalid*: with the lot V2, a `key` of a `join` that
  reads an outer variable, and a joined collection read inside a function (`data.prefabs.getById(…)`); one case per id of `LN4`, each asserting the id, the identifier and
  the position; a read two calls deep in the file (`LN5`); a write to an outer variable; `groupBy` and `g.sum`;
  `imported: 'report'`; `allowGlobals`. *Not seen, pinned as valid with the title "LN7"*: one case per line of
  `LN7`, 1 to 4, so that a change of what the rule sees is a change of this contract. And `names.test.ts`: the
  table of names equals `names.ts`.
- **LN10. The lot V1L.** Beside the lots V1a to V1c, not after them: another package, another tool, no code in
  common, and it needs only the names of `VW2`. **No version that exports `view` is published without this plugin
  published with it**: trust without the lint rule is the option Daniel did not choose. Size [judgement]: 250 to
  350 lines of rule, about 60 cases; 2 to 3 days, the contradiction and the review included.

## Open question for Daniel: the development check beside the lint rule (`OPEN(N14)`)

**Not decided here, and not built by the lots V1a to V1L.** The question, for Daniel, with what he needs to answer.

*What it is.* The check the contract already describes (`RC7` to `RC10`, D9 of 2026-12-20, when the functions were
to be declared once and no lint was planned): in development and in tests, Ravioli computes each view again in
full and compares the result with the rows the engine keeps; a difference is reported with the row, the field and
a remedy (`PROJECTION_DIVERGED`, `RP3`), and the view is built again. It is off in production.

*Is it still useful beside the lint rule?* Yes, as a complement: it finds what `LN7` lists. The rule reads the
text of one file; the check reads the result, whatever built the function: a helper of another module, a constant
whose content changes, a chain built by a wrapper, a file nobody lints. Its own limits: it finds a mistake only on
the data a test or a session exercises, only where the difference shows in a row, and never in production.

*What it costs.*
- **At run time**, in development and in tests: one full pass over the source of each view at the end of each
  chain, so there a view costs about what the plain array costs. In production, off: one test of a number per view
  and per flush (`RC9`). Not measured: the check has never been timed.
- **Code**: the check half of the engine's lot L2c (`verify`, `setCheck`, the probation: inert stubs today), about
  150 to 250 lines, and about 80 to 120 lines in Ravioli (the defaults by mode, the report, and two rules that
  trust adds: the comparison is made with the functions of the current run and at each run, since a view that
  nothing changed is exactly where a captured value goes stale; a view found different is built again from the
  chain of the current run).
- **Tests**: `check.test.ts` of the engine (listed in section 19 of `VIEWS.md`, about 15 to 20 cases), 10 to 12
  cases in Ravioli, two mutants.
- **Days** [judgement]: 2.5 to 3.5, as a lot V3 after V1.

*Recommendation.* **Yes: build it, as the lot V3, on by default in development and in tests, off in production,
before the first publication that carries `view`.** The lint rule cannot follow a call into another module, and a
row function that calls a helper is the ordinary way to write one. A stale row is the one fault of a view that
nothing else reports.

*The other answer.* The lint rule alone. Then `DC16` ("no version ships a declaration without the check of
development") is withdrawn, the lines of `LN7` are documented as the developer's to watch, and the lot V3 is not
built.
