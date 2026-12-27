# The lint rule of the views: contract (`packages/eslint-plugin-ravioli`)

Status: **written 2026-12-27 by the design arbiter, on Daniel's decision D14** (`VIEWS.md`: the functions of a view,
written in place, are trusted, « avec un contrôle au lint »). Design only: nothing run, no test, no code. Every name
is provisional (`NM1`). It is the lot V1L of `VIEWS.md` (part "Declaration", "Tests and lots of the amendment"): a
contradictor reads this file, then a test author who is not the coder writes the tests, then the code, reviewed by
Opus on the uncommitted diff. Read for it: `VIEWS.md` (`FN1` to `FN3`, `DV5` to `DV12`, `VW1` to `VW15`),
`VIEWS-GRAPH-STUDY.md` (H3, H4, H19), and Daniel's own example of a list
(`wizar-admin-build/packages/web/src/views/lignes.ts`, read only).

**Amended the same day on Daniel's decision D17** (« Pas a l'exécution. Les lint suffit pour les reviews des
agents. »): there is no check at run time, so this rule is the whole check of a view function, and its reader is
an agent that reviews code.

**Amended again after the contradiction** (`_perf-ravioli/VIEWS-SETREP-ATTACK.md`, objections B3, S2, S3, S5, m2,
and the reduction R3; the rulings are `_perf-ravioli/VIEWS-SETREP-RULINGS.md`). One principle, the relay's ruling:
**what the rule can recognise and cannot verify, it reports; it never passes it** (`LN7`, `LN11`). The second rule
is renamed `unverified-view-function`. A first part is built with the minimum version (`VW15`): one parser, one
configuration format, and a command that runs the rules where no ESLint is set up (`LN1`).

**Amended 2026-12-27 on the review of the tests of V1L** (Opus; the session's decisions and two questions of the
test author, written here by the arbiter, who objects to none): the parser and the ranges (`LN1`); `sum`, the key
of `groupBy` and the functions given to `g.sum` are judged from the first part on (`LN2`); `Date` and what a
literal is (`LN3`); `module-variable` and `clock` widened (`LN4`); a local function that is called is followed
(`LN5`); one limit more (`LN7`, 6); the index of a word (`LN8`); the names compared in both directions (`LN9`);
`unknown-order-key` (`LN11`). Nothing was run.

**Ruled 2026-12-27 on the code of V1L**: a regular expression written in place is not a literal, and a `const`
that holds a text, a number, a boolean or `null` is read freely (`LN3`, 2). The contract stands; the code is
mended. Nothing was run.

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

- **LN1. The package, and the command.** A new workspace package, `packages/eslint-plugin-ravioli`, published as
  `@warfog/eslint-plugin-ravioli`: an ESLint plugin. Two rules: **`@warfog/ravioli/pure-view-function`**, what
  the rule can judge (`LN3` to `LN5`), and **`@warfog/ravioli/unverified-view-function`**, what it recognises
  and cannot verify (`LN11`). One configuration, `recommended`, sets the first to `error` and the second to
  `warn`. It needs the scopes of the parser and nothing else, **with no type information** (no
  `parserOptions.project`), so it costs a walk of the file. It imports neither Ravioli nor the projections: it
  holds its own table of the public names, and one test of the plugin compares that table with `names.ts`
  (`NM1`): that table is the one thing it shares with them. The repository has no ESLint today; this lot lints
  nothing of it but the plugin's own fixtures.
  **The first part (R3)**: ESLint 8.57 and later, the flat configuration format only, and one parser,
  `@typescript-eslint/parser`, which reads JavaScript files too. **The ranges** (2026-12-27): the parser is a
  dependency of the plugin, `^8`; ESLint is a peer, `^8.57.0 || ^9.0.0 || ^10.0.0`; that parser needs TypeScript
  4.8.4 or later, so the plugin's own `typescript` range is `^4.8.4` (the other packages keep `^4.7.4`; the
  lockfile resolves both to 4.9.5, the first version that parses `satisfies`). The tests run on ESLint 8.57, the
  plugin's devDependency: 9 and 10 are declared, not run. The second part adds the older configuration
  format (which only ESLint 8 and 9 still read), `espree` alone, and the option `entries`.
  **The command (S5)**: `npx ravioli-lint-views <files or globs>`, a `bin` of the package. It runs ESLint with
  the plugin's `recommended` configuration and no other (the app's own ESLint configuration, if any, is not
  read), prints the reports, and exits 1 on a report of `pure-view-function`; with `--strict`, on a report of
  `unverified-view-function` too. *Reason*: the check Daniel chose must not depend on each app's set-up: his
  own app has no linter (`wizar-admin-build/package.json`), and a reviewing agent needs one line to run.
- **LN2. What a view function is.** A *view chain* is a chain of calls whose first call is `view(…)`, where `view`
  is a binding imported from `@warfog/ravioli-next` or `@warfog/projections`, under whatever local name
  (`import { view as v }`, `import * as R` then `R.view`). Its *view functions* are the functions given to `where`,
  `map`, `orderBy`, to `sum`, to `groupBy` as its key function, to `g.sum` in the aggregates of a `groupBy`, and
  to `join` (its `key`; `VIEWS-JOIN.md`, lot V2). **`sum` and `groupBy` are judged from the first part on**
  (2026-12-27): their methods throw in the minimum version (`VW15`), but the rule reads a text, and its table
  holds every method of a chain (`LN9`). **The aggregates function of `groupBy` is not one** (S3): its own body
  runs when the chain is made, in the run, as the value of `with` does, and may read anything. **A function
  given to `g.sum` inside it is one** (2026-12-27): it is kept and runs later, per item, as the key does. `g` is
  the first parameter of the aggregates function, by its name or destructured (`({ sum }) => ({ hp: sum(fn) })`).
  So the aggregates function is found as the function of a word is (written in place, or followed, `LN5`; if
  not, `which-function`): the rule must read it to find the functions it gives to `g.sum`. The rule does not
  ask where the chain stands: inside `setRepresentation` or not, it is judged. **What is given to `with` is not
  a view function**: it is a value, computed by the transformation at each run, and it may read anything. The
  collection given to `view` and to `join` is not one either.
  **A function declared with the JSDoc tag `@viewFunction` is judged as a view function where it is declared**
  (B3): it is how a helper of another file, or of another package, is verified by the rule and not by a reader.
- **LN3. What a view function may name.**
  1. its own parameters and what it declares itself. **The second parameter is the context and the joined
     objects** (`JN3`): every read of it is allowed, a field of a joined object as a field of the item
     (`(e, { prefab }) => prefab?.name`);
  2. a binding of the top level of its module that is never assigned after its declaration: an import, a `const`,
     a function or a class declaration, a TypeScript `enum` or `namespace` (m2). Of a `const` that holds an
     object, it may read the members when the initialiser is a literal (`LN11` otherwise). **A literal**
     (2026-12-27) is an object or an array written in place (`{ … }`, `[ … ]`), also under `as`, `as const` or
     `satisfies`; not a `new …`, and not a call, `Object.freeze({ … })` included. **A regular expression
     written in place (`/a/g`) is not a literal** (ruling of 2026-12-27, on the code of V1L, whose `isLiteral`
     took it for one: the contract stands and the code is mended): it is an object with a state, `lastIndex`,
     which `test` and `exec` write under the flags `g` and `y`, so the same item may get two answers. `RE.source`
     and `RE.test(x)` are both `const-member` (`LN11`). A `const` that holds a text, a number, a boolean or
     `null` written in place holds no object: nothing of it can change, and a member read of it
     (`PREFIX.length`) is not reported; a method called on it is `const-member` as on any `const`;
  3. the globals of this list: `undefined`, `NaN`, `Infinity`, `Math` (but `Math.random`), `Number`, `String`,
     `Boolean`, `BigInt`, `Object`, `Array`, `JSON`, `Map`, `Set`, `RegExp`, `Intl`, `Symbol`, `URL`, `Error`,
     `TypeError`, `RangeError`, `isNaN`, `isFinite`, `parseInt`, `parseFloat`, `encodeURIComponent`,
     `decodeURIComponent`, `console`; and `Date` in three uses only (2026-12-27): constructed **with an
     argument** (`new Date(arg)`), `Date.parse` and `Date.UTC`, and as the right side of `instanceof`. Called
     without `new` it is the clock, whatever it is given; any other use of it is `global` (`LN4`);
  4. any member or method of its parameters, of what it declares, and of those globals.
- **LN4. What `pure-view-function` reports.** One report per reference, at the reference.

| id | what | the remedy the message ends with |
|---|---|---|
| `outer-variable` | a parameter or a variable of an enclosing function, read: `data`, `controlStates`, a `const` computed above the `return` (a local function is followed instead, `LN5`) | "Pass the value with `.with({ … })` and read it from the second argument; if it is an object of another collection, use `.join(…)`." |
| `outer-write` | an assignment, an update (`++`) or a `delete` whose target is anything the function did not declare itself: a variable around it, a member of a `const` of the module (`counter.n++`, `cache[k] = v`) | "A view function writes nothing: compute the value in an action and store it in the model." |
| `module-variable` | a binding of the top level of the module that can change: a `let` or a `var`, assigned again or not; a function or a class declaration that is assigned after its declaration (`label = other`), read, called or given to a word (2026-12-27: it is not followed, `LN5`) | "Declare it `const`, or pass its value with `.with({ … })`." |
| `clock` | `Date.now()`; `new Date()` with no argument; `Date(…)` called without `new`, **whatever its arguments** (it ignores them and answers the present time); `performance.now()` | "Pass the time with `.with({ now })`." |
| `random` | `Math.random()`, `crypto.getRandomValues`, `crypto.randomUUID` | "Draw the value in an action and store it in the model." |
| `global` | any global that is not in the list of `LN3` (`window`, `document`, `globalThis`, `process`, `localStorage`, `navigator`, `fetch`, …): an unknown global is reported; and `Date` in any use that `LN3` and `clock` do not name (`u.kind === Date`) | "Pass what you read with `.with({ … })`, or add the global to `allowGlobals` if it never changes." |
| `this` | `this` | "A view function has no `this`: pass the value with `.with({ … })`." |
| `dynamic` | `eval`, `new Function` | "Write the function in place." |
| `which-function` | the argument of a word of the chain is not a function the rule can find: a call (`makeFilter(me)`, `fn.bind(x)`), a conditional (`a ? f : g`), a member (`filters.alive`), a parameter. Not for `orderBy`, whose argument may be a field name: `unknown-order-key` (`LN11`) | "Write the function in place, or name a function declared with `const` or `function`: the rule cannot tell which function this is." |
| `same-key-chains` | in one function, two view chains given to the same key, of the same shape (`VW3`) and of different texts: in two branches of a conditional expression, an `if` and its `else`, two cases of a `switch`, two `return` | "The engine takes these two for one view and keeps the functions of the first: pass the condition with `.with({ … })` and write one chain." |

- **LN5. What is followed.** (1) A function declared at the top level of the same file (`LN3`, 2), called in a
  view function or given to a word: its body is judged by the same rules, where it is declared, once, to any
  depth inside the file; a cycle stops. (2) **A `const` of an enclosing function initialised by a function, or a
  function declaration of an enclosing function, given to a word or called in a view function** (S2: `const
  alive = u => u.hp > 0`, then `.where(alive)`; 2026-12-27: a declaration too, and a call too): it is a view
  function written a few lines higher, judged as one, where it is declared, once; what it reads of the function
  around it is reported there (`outer-variable`). *Reason for the call*: the remedy of `outer-variable` is
  `with`, and `with` cannot carry a function (`VW2`). (3) A global function of `LN3` given to a word
  (`where(Boolean)`). Nothing else is followed: the rest is reported (`LN11`).
- **LN6. Options.** Of `pure-view-function`: `allowGlobals: string[]`, added to the list of `LN3`. Of
  `unverified-view-function`: `verified` (`LN11`). In the second part: `entries: string[]`, modules whose export
  `view` is the entry too (an app that re-exports it). A report of `pure-view-function` is silenced by ESLint's
  own comment, and by nothing of this plugin: the comment is the developer's word that the value never changes.
- **LN7. What it cannot verify: reported when it can be recognised.** *The principle* (B3; the relay's ruling):
  **a view function is either judged whole, or reported.** A report of `unverified-view-function` is a point a
  reviewing agent must open; silence means the rule read everything the function runs in its file. Nothing at
  run time will say it (D17).
  **Recognised, and reported** (`LN11`): a function of another module that is called or given to a word; a
  method called on a `const` of the module, and a member read of a `const` whose content the rule cannot know;
  a chain that leaves the expression in which it is written; the entry `view` given another name; an argument
  of `orderBy` that may be a field name or a function.
  **Not recognisable, so not reported: the limits left**, each wrong in silence if it happens.
  1. **A file that is not linted**, a comment that silences a rule, code evaluated at run time.
  2. **An imported value that changes**: an import is a live binding, so an `export let` of another module, or
     the content of an imported table (`typeLabels[x]`) written elsewhere, is not seen. An imported value read
     as a table is accepted.
  3. **A literal `const` of the module whose content is written by another module** that imports it.
  4. **A wrapper around `view` in another module**, and a re-export of it (until `entries`): the chain is not
     known to be one.
  5. **A helper listed in `verified`, or tagged in a file nobody lints, that was changed since.**
  6. **What an allowed value reads of its environment**: `toLocaleString()` and `Intl` read the locale and the
     time zone of the process. They do not change while it runs; a server and a client may differ. **And the
     clock, through an allowed global** (2026-12-27): `new Intl.DateTimeFormat(…).format()` called with no
     argument formats the present time.
  7. **A computed name**: `Reflect.get(…)`, a member read by a text built at run time.
  It never needs to see a read through the item: there is none (`FN2`).
- **LN8. The format of a message: three sentences, in plain words, for the agent that reviews** (D10, D17).
  1. **what is read**: the name as it is written, what it is (a variable of the function around, the clock, a
     global), and in which word of the chain (`where[0]`, as `RP4`);
  2. **why it is dangerous**: what the screen will show, not how the engine works;
  3. **the remedy**: `with` for a value, `join` for an object of another collection, or the one of the table.

  **The index of a word** (2026-12-27) is its position among the words of the chain, from 0, `with` not counted
  (`view(c).with(v).where(f)`: `where[0]`). It is the index of `RP4`: a stage has its index in the head, and an
  end comes after the stages (`view(c).where(f).orderBy(g)`: `orderBy[1]`). A function given to `g.sum` is named
  by its `groupBy`. **Whether a `join` counts** in the index of the words after it, and what a second join is
  called, is the lot V2's to say, once for these messages and for the reports at run time (`VIEWS-JOIN.md`):
  until then the tests pin `join[0]` for a first join, and no index after a join.

  No word of the engine in it (no "flush", "fold", "closure"). ESLint also gets the id of `LN4` and the names as
  data, so a tool can sort the reports; the ids are stable. Three messages, as they are printed:

  > `where[0]` reads `me`, a variable of the function around it. A row is computed again only when its own item
  > changes, so this list will keep showing rows chosen with an old value of `me`. Pass the value with
  > `.with({ … })` and read it from the second argument; if it is an object of another collection, use `.join(…)`.

  > `map[1]` reads the clock (`Date.now()`). A row is computed again only when its own item changes, so the time
  > shown will be the time of that change, not the present one. Pass the time with `.with({ now })`.

  > Not verifiable: `map[0]` calls `nomDe`, imported from `@wizar/model`, which this rule cannot read. If `nomDe`
  > uses anything but its arguments, rows will go stale with no error. Read it once; if it only uses its
  > arguments, add it to `verified` in the ESLint configuration, or tag its declaration `@viewFunction`.
- **LN11. What cannot be verified is reported, not passed over** (the rule
  `@warfog/ravioli/unverified-view-function`; ruled with nothing run).

| id | what | how it is settled |
|---|---|---|
| `imported-call` | inside a view function, or a function it leads to (`LN5`), a call whose callee is an import: a named or default import (`nomDe(doc)`, `formatDate(e.at)`), a member of a namespace or of a default import (`_.sortBy(…)`) | the option `verified`, or the tag |
| `imported-word` | an imported function given as a word of the chain (`.where(isOpen)`) | the same |
| `const-member` | a method called on a `const` of the module, whatever its initialiser (`cache.get(k)`, `francais.compare(a, b)`, and `KINDS.includes(k)` on a literal: a literal may hold a function, and the rule keeps no list of the methods that are pure), and a member read of a `const` whose initialiser is not a literal (`LN3`, 2) | ESLint's comment, with its reason |
| `unknown-order-key` | the argument of `orderBy` when it is neither a text written in place, nor a function the rule finds (`LN5`), nor an import (`imported-word`): a member, a call, a conditional, a parameter (`orderBy(data.sortKey)`). It may be a field name, which is no function to judge, or a function nobody read (2026-12-27; its direction is never judged) | write the field name or the function in place |
| `chain-escapes` | a view chain that does not end in the expression where it starts: kept in a variable and continued, given to a function, returned by a helper | write the chain in one expression (the second part follows a `const`) |
| `entry-renamed` | the entry `view` named without being called (`const v = view`, `[view]`) | call `view` directly |

  - **Not reported**: a method of the item, of the context or of a joined object (`e.name.toLowerCase()`); the
    globals of `LN3`; what `LN5` follows; an imported value read and not called (`LN7`, 2).
  - **Level: `warn`**, in a rule of its own so that it has its own level: a call to a helper is ordinary code,
    not a fault, and the report is a request to go and look. A project that wants no unreviewed call sets it to
    `error`; the command has `--strict`.
  - **Settled once reviewed.** In the configuration, the option `verified`: a record from a module to the names
    that were read and use only their arguments (`{ '@wizar/model': ['nomDe', 'positionLue'] }`): one list,
    versioned, that a reviewer reads in one go. **Better, the tag**: the helper's declaration carries
    `/** @viewFunction */` and the rule judges it in its own file (`LN2`); its name is still listed in
    `verified`, since the rule reads one file at a time, and the reviewer checks one thing: that the listed
    helper carries the tag. Or in place, by ESLint's own comment with its reason.
  - **No list of trusted libraries is shipped**, and a whole module cannot be listed by a wildcard: `lodash`
    has `now`, `random`, `uniqueId` and `sample`, `date-fns` has `isToday` and `formatDistanceToNow`.
  - **Is it reasonable?** Yes. On code like Daniel's lists the reports are the helpers and nothing else:
    `nomDe`, `positionLue`, `definitionFor` would each be reported where a view function calls them, three
    names for the file read, listed once and silent from then on; `typeLabels[type]` is a table read and is
    not reported. The count is bounded by the number of distinct helpers a project calls from its views, not
    by the number of views.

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

Refused, three reports, and one request to look:

```ts
import { nomDe } from '@wizar/model'

setRepresentation(({ data, controlStates }) => {
  const me = data.player
  return {
    near: view(data.units)
      .where(u => Math.abs(u.x - me.x) < 50)                      // outer-variable: `me`
      .map(u => ({ name: nomDe(u), seen: Date.now() })),          // clock; and imported-call: `nomDe` (warn)
    foes: view(data.units).where(controlStates.includes('war') ? isFoe : isRival),   // which-function
  }
})
```

## Tests, and the lot

- **LN9. Tests** (ESLint's `RuleTester`). `pure-view-function.test.ts`. *Valid*: each line of `LN3`; a followed
  function of the file, and a `const` function of the transformation given to a word; `where(Boolean)`; the
  value of `with` reading `data`; a renamed and a namespace import; a chain outside `setRepresentation`; a
  function named `view` that is not the entry; `new Date(u.born.state)` on a date of the item; a joined object
  read from the second parameter, destructured or not, and the collection of a `join` read from `data`; a
  function tagged `@viewFunction` that reads its arguments only. *Invalid*: a `key` of a `join` that reads an
  outer variable, and a joined collection read inside a function (`data.prefabs.getById(…)`); one case per id
  of `LN4`, each asserting the id, the identifier and the position; a read two calls deep in the file (`LN5`);
  `outer-write` on a variable around and on a member of a module `const`; `same-key-chains` in a conditional
  expression, in an `if` and its `else`, in two `return`, and its two valid twins (equal texts, different
  shapes); a tagged function that reads a `let` of its module; `allowGlobals`. **The text of a message**
  (`LN8`): for `outer-variable`, `clock` and `imported-call`, the whole message is asserted, word for word; for
  the other ids, that it names the identifier and the word of the chain and ends with its remedy.
  `unverified-view-function.test.ts`. *Reported*: one case per id of `LN11`; a default import called; a member
  of a namespace import called; an import called in a function of the file that a view function calls; two
  calls of one name, two reports. *Not reported*: a method of the item, of the context and of a joined object;
  a global of `LN3`; a function of the same file; an imported table read; a name listed in `verified` for its
  module, and the same name from another module still reported; a call under ESLint's comment; an import called
  in the value of `with`; a member read of a literal `const`.
  **The limits, pinned with the title "LN7"**: one valid case per line 2 to 4 of `LN7`, so that a change of what
  the rule sees is a change of this contract. `names.test.ts`: the table of names equals `names.ts`, **in both
  directions** (2026-12-27): every word of the table is the entry or a method of the chain that `view([])`
  answers (`join` once its lot lands), and every member of that chain that is a function is a word of the
  table, but those of a list written in the test (none today: the parts a chain carries, `VW3`, are data).
  **Cases added on the review** (2026-12-27): `Date(arg)` without `new` is `clock`, `x instanceof Date` is
  valid, `u.kind === Date` is `global`; a top-level function assigned again is `module-variable`; a local
  `const` function and a local function declaration, given to a word and called, valid, and judged when they
  read the clock; the key of `groupBy`, the function of `sum` and a function given to `g.sum` judged, the
  aggregates function itself valid; `with` not counted in an index, and the index of an end; a literal under
  `as`, `as const` and `satisfies` valid, a `new`, a call and `Object.freeze` reported, `KINDS.includes(…)`
  reported; `unknown-order-key`, and the same line valid for `pure-view-function`.
  `command.test.ts`: the command on a fixture with one fault exits 1 and prints the message; on a fixture with
  one request to look, exits 0, and 1 with `--strict`; it does not read a configuration of the fixture's folder.
- **LN10. The lot V1L.** Beside the lots V1a and V1b, not after them: another package, another tool, and it
  needs only the names of `VW2`. **No version that exports `view` is published without this plugin published
  with it** (`DC16`, as reworded): trust without the lint rule is the option Daniel did not choose, and since
  D17 the rule is the only check there is. Size [judgement]. First part, with the minimum version: 350 to 450
  lines for the two rules and the command, about 85 cases, the cases of the join included (R10); **2.5 to 3
  days**, the review included. Second part: the older configuration format and `espree`, `entries`, a chain
  followed through a `const`; 0.5 to 1 day.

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
- **So this rule is the whole check of a view function**, and what it cannot recognise (`LN7`) is found by a
  reviewer or not at all. That is why what it cannot verify is reported and not passed over (`LN11`), and why its
  messages are written for the agent that reviews (`LN8`).
