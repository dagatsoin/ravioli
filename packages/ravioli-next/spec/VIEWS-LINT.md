# The lint rule of the views: contract (`packages/eslint-plugin-ravioli`)

Status: **written 2026-12-27 by the design arbiter, on Daniel's decision D14** (`VIEWS.md`: the functions of a view,
written in place, are trusted, « avec un contrôle au lint »). Design only: nothing run, no test, no code. Every name
is provisional (`NM1`). It is the lot V1L of `VIEWS.md` (part "Declaration", "Tests and lots of the amendment"): a
contradictor reads this file, then a test author who is not the coder writes the tests, then the code, reviewed by
Opus on the uncommitted diff. Read for it: `VIEWS.md` (`FN1` to `FN3`, `DV5` to `DV12`, `VW1` to `VW14`),
`VIEWS-GRAPH-STUDY.md` (H3, H4, H19), and Daniel's own example of a list
(`wizar-admin-build/packages/web/src/views/lignes.ts`, read only).

**Amended the same day on Daniel's decision D17** (« Pas a l'exécution. Les lint suffit pour les reviews des
agents. »): there is no check at run time, so this rule is the whole check of a view function, and its reader is
an agent that reviews code. Changed for it: `LN1` (a second rule), `LN5`, `LN6`, `LN7` (1), `LN8` (the format of
a message), `LN9`, `LN10`, the new `LN11` (a call that cannot be verified), and the last section, which was an
open question and is now closed.

## What it is for

A transformation makes the functions of its views again at each run, and the engine keeps those of the run in which
the view appeared (`VW4`). It keeps a row for as long as its item does not change. So a function that reads anything
but its item and the value given by `with` gives rows that go stale in silence: nothing throws, nothing is told.
**This rule is the check Daniel chose for that mistake.** It reads the source text; it runs in an editor and in a
build; it changes nothing at run time.

It can be a rule of text because of what a view function receives. Its item is a frozen plain copy (`FN2`): a
reference of the item is `{ $ref: id }`, a derived member is absent, a collection is an array. **Nothing of another
object can be read through the item**: a function that tries reads `undefined`, at once and at every row, which is
not a stale row. The types refuse it too (`VW12`; `VIEWS-JOIN.md`, `JN-T8`: held in a types-only mock-up, with the
holes listed there). What is left is what a function reads through its closure and through the globals, and both
are visible in the text of the function.

## The rule

- **LN1. The package.** A new workspace package, `packages/eslint-plugin-ravioli`, published as
  `@warfog/eslint-plugin-ravioli`: an ESLint plugin, for ESLint 8.57 and later, usable from both configuration
  formats. Two rules in this lot: **`@warfog/ravioli/pure-view-function`**, what the rule can see (`LN3` to
  `LN5`), and **`@warfog/ravioli/unverified-view-call`**, what it cannot read and says so (`LN11`). One
  configuration, `recommended`, sets the first to `error` and the second to `warn`. It needs the scopes of the
  parser and nothing else: `espree` for JavaScript, `@typescript-eslint/parser` for TypeScript, **with no type
  information** (no `parserOptions.project`), so it costs a walk of the file. It imports neither Ravioli nor the projections: it holds its own table of the public names,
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
  is declared, once, to any depth inside the file; a cycle stops. **A function that is imported is not read, and
  the second rule says so** (`LN11`).
- **LN6. Options of `pure-view-function`.** `allowGlobals: string[]`, added to the list of `LN3`; `entries:
  string[]`, modules whose export `view` is the entry too (an app that re-exports it). A report is silenced by
  ESLint's own comment, and by nothing of this plugin: the comment is the developer's word that the value never
  changes.
- **LN7. What it cannot see.** Each of these is wrong in silence at run time if the function does read something
  that changes, **and nothing at run time will say it** (D17).
  1. **A function of another module**, called in a view function or given to a word: its body is not read. It is
     the common case of a helper (`nomDe(doc)` in Daniel's example). It is not passed over in silence: `LN11`
     reports the call as not verifiable until someone has read the function.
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
- **LN8. The format of a message: three sentences, in plain words, for the agent that reviews** (D10, D17).
  1. **what is read**: the name as it is written, what it is (a variable of the function around, the clock, a
     global), and in which word of the chain (`where[0]`, as `RP4`);
  2. **why it is dangerous**: what the screen will show, not how the engine works;
  3. **the remedy**: `with` for a value, `join` for an object of another collection, or the one of the table.

  No word of the engine in it (no "flush", "fold", "closure"). ESLint also gets the id of `LN4` and the names as
  data, so a tool can sort the reports; the ids are stable. Three messages, as they are printed:

  > `where[0]` reads `me`, a variable of the function around it. A row is computed again only when its own item
  > changes, so this list will keep showing rows chosen with an old value of `me`. Pass the value with
  > `.with({ … })` and read it from the second argument; if it is an object of another collection, use `.join(…)`.

  > `map[1]` reads the clock (`Date.now()`). A row is computed again only when its own item changes, so the time
  > shown will be the time of that change, not the present one. Pass the time with `.with({ now })`.

  > Not verifiable: `map[0]` calls `nomDe`, imported from `@wizar/model`, which this rule cannot read. If `nomDe`
  > uses anything but its arguments, rows will go stale with no error. Read it once; if it only uses its
  > arguments, add it to `verified` in the ESLint configuration.
- **LN11. A call that cannot be verified is reported, not passed over** (the rule
  `@warfog/ravioli/unverified-view-call`; ruled on the coordinator's question, with nothing run).
  - **What is reported**: inside a view function, or a function of the file it leads to (`LN5`), a call whose
    callee is an import: a named or default import (`nomDe(doc)`, `formatDate(e.at)`), a member of a namespace
    or of a default import (`_.sortBy(…)`, `R.prop(…)`); and an imported function given as a word of the chain
    (`.where(isOpen)`). One report per call.
  - **What is not**: a method of the item, of the context or of a joined object (`e.name.toLowerCase()`); the
    globals of `LN3`; a function of the same file, which is read (`LN5`); an imported value that is read and not
    called (`typeLabels[type]`: `LN7`, 2).
  - **Level: `warn`**, in a rule of its own so that it has its own level: a call to a helper is ordinary code,
    not a fault, and the report is a request to go and look. A project that wants no unreviewed call sets it to
    `error`.
  - **Silenced once reviewed, in one of two ways.** In the configuration, the option `verified`: a record from a
    module to the names that were read and use only their arguments (`{ '@wizar/model': ['nomDe',
    'positionLue'] }`), which is the place to prefer: one list, versioned, that a reviewer reads in one go. Or
    in place, by ESLint's own comment with its reason (`// eslint-disable-next-line
    @warfog/ravioli/unverified-view-call -- reads its argument only`).
  - **No list of trusted libraries is shipped**, and a whole module cannot be listed by a wildcard: `lodash`
    has `now`, `random`, `uniqueId` and `sample`, `date-fns` has `isToday` and `formatDistanceToNow`. The names
    are listed one by one by whoever read them.
  - **Is it reasonable?** Yes. On code like Daniel's lists the reports are the helpers and nothing else:
    `nomDe`, `positionLue`, `definitionFor` would each be reported where a view function calls them, three
    names for the file read, listed once in `verified` and silent from then on. The count is bounded by the
    number of distinct helpers a project calls from its views, not by the number of views. What stays a false
    report is a helper that is in truth pure and not yet listed: one line of configuration. What it does not
    solve: a listed helper that is changed later to read something else; the list says what was read, not what
    is.
  - **Cost** [judgement]: about 50 lines and 10 cases in the plugin, half a day, counted in `LN10`.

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
  reads an outer variable, and a joined collection read inside a function (`data.prefabs.getById(…)`); one case
  per id of `LN4`, each asserting the id, the identifier and the position; a read two calls deep in the file
  (`LN5`); a write to an outer variable; `groupBy` and `g.sum`; `allowGlobals`. **The text of a message** (`LN8`):
  for `outer-variable`, `clock` and the report of `LN11`, the whole message is asserted, word for word; for the
  other ids, that it names the identifier and the word of the chain and ends with its remedy. *Not seen, pinned
  as valid with the title "LN7"*: one case per line of `LN7`, 2 to 4, so that a change of what the rule sees is a
  change of this contract. And `names.test.ts`: the table of names equals `names.ts`.
  `unverified-view-call.test.ts` (`LN11`), on both parsers. *Reported*: a named import called; a default import
  called; a member of a namespace import called; an imported function given as a word; an import called in a
  function of the file that a view function calls; two calls of one name, two reports. *Not reported*: a method of
  the item, of the context and of a joined object; a global of `LN3`; a function of the same file; an imported
  value read and not called; a name listed in `verified` for its module, and the same name from another module
  still reported; a call under ESLint's comment; an import called in the value of `with`.
- **LN10. The lot V1L.** Beside the lots V1a to V1c, not after them: another package, another tool, no code in
  common, and it needs only the names of `VW2`. **No version that exports `view` is published without this plugin
  published with it** (`DC16`, as reworded): trust without the lint rule is the option Daniel did not choose, and
  since D17 the rule is the only check there is. Size [judgement]: 300 to 400 lines for the two rules, about 70
  cases; 2.5 to 3.5 days, the contradiction and the review included (half a day of it is `LN11`).

## No check at run time (D17: `OPEN(N14)` is closed)

The question was put to Daniel here: is the check that computes each view again in full and compares it with the
rows the engine keeps (D9, `RC7` to `RC10`) still built beside the lint rule? The arbiter recommended yes, as a
lot V3. **Daniel's answer, relayed 2026-12-27: « Pas a l'exécution. Les lint suffit pour les reviews des
agents. »**

- **Nothing checks a view while the app runs**, in development, in tests of an app or in production. `verify`,
  `setCheck` and the probation are not built (`VIEWS.md`, the note at `RC7`); the lot V3 does not exist; `DC16`
  as it was written is withdrawn, and the first item of `DV33` with it.
- **The comparison with a full recomputation stays where it tests the engine and not the app**: `recompute`
  (`RC1` to `RC6`) is the oracle of the engine's own tests (the differential rigs of `packages/projections`, the
  equivalence tests of the views in `packages/ravioli-next`). It guards our code against our mistakes; it is never
  run on a developer's view.
- **So this rule is the whole check of a view function**, and what it cannot see (`LN7`) is found by a reviewer
  or not at all. That is why a call it cannot read is reported and not passed over (`LN11`), and why its messages
  are written for the agent that reviews (`LN8`).
