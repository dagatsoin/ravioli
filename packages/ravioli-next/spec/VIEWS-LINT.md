# The lint rule of the views: contract (`packages/eslint-plugin-ravioli`)

> **In 2.0.1.** The plugin is published as `@warfog/eslint-plugin-ravioli`, with the rules
> `@warfog/ravioli/pure-view-function` and `@warfog/ravioli/unverified-view-function`, the configuration
> `recommended` and the command `ravioli-lint-views`. The status line below ("design only: nothing run, no test, no
> code") is kept as it was written, before the code; the package README is the user documentation.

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

**Ruled 2026-12-27 on the review of the code of V1L** (Opus: fail, to be ruled; its findings H1 to H5, M1 to M4,
L1 to L8 and those on the command), **inside the frame the relay gave**: Daniel's words are « Les lint suffit
pour les reviews des agents », so the rule helps a review and need not be a complete proof. What people commonly
write is covered now (H1, H2, H5); what costs a line is covered (M1, a part of M2, M3, six of the lows); the
command installs what it runs on (M4); the rest is a limit written in `LN7`. Each ruling is in its clause, and
`LN12` lists them with their cases: what a `const` of the module holds and how it may be used (`LN3`, 2);
`written-content` (`LN4`); an imported function handed to `map`, `filter`, `sort` (`LN11`); the entry that is
not imported (`LN2`, `LN11`); the exit code 2 and the dependencies of the command (`LN1`); the limits 2, 3, 4,
8 and 9 (`LN7`). Nothing was run.

**Amended 2026-12-27 by the views entry** (`VIEWS-ENTRY.md`, VE12; the relay's decision, reversible; `VIEWS.md`,
AM20): the two modules a `view` is read from are `@warfog/ravioli-next/views` and `@warfog/projections`; the main
entry `@warfog/ravioli-next` is no source of `view` any more (`LN2`). Three cases of `LN12` change their module
and two are added. Nothing was run by the arbiter.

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
  lockfile resolves both to 4.9.5, the first version that parses `satisfies`). The tests run on ESLint 8.57: 9
  and 10 are declared, not run. The second part adds the older configuration
  format (which only ESLint 8 and 9 still read), `espree` alone, and the option `entries`.
  **What the package installs** (ruled on the review of the code, M4): the command must run in an app that set
  nothing up (Daniel's has neither ESLint nor TypeScript), under a package manager that installs no peer
  (yarn 1). So what the command requires is a
  **dependency**: the parser; `eslint`, in the range the tests ran on, `^8.57.0` today, widened to a major once
  the suite has run on it; `typescript`, in the range the parser asks for (`>=4.8.4 <6.1.0` with parser 8),
  which the lockfile keeps at 4.9.5. Neither is a devDependency any more. `eslint` stays a peer too, in the
  three ranges above, **marked optional** (`peerDependenciesMeta`): the rules require no ESLint, only the
  command does, so an app whose own ESLint 9 or 10 loads the plugin uses its own, and an app with none is told
  nothing.
  **The command (S5)**: `npx ravioli-lint-views <files or globs>`, a `bin` of the package. It runs ESLint with
  the plugin's `recommended` configuration and no other (the app's own ESLint configuration, if any, is not
  read), prints the reports, and exits 1 on a report of `pure-view-function`; with `--strict`, on a report of
  `unverified-view-function` too. *Reason*: the check Daniel chose must not depend on each app's set-up: his
  own app has no linter (`wizar-admin-build/package.json`), and a reviewing agent needs one line to run.
  **Its exit codes** (ruled on the review of the code, M3): 0, nothing to fix; 1, as above; **2, the check could
  not be made**: wrong arguments, an unknown flag, a file that does not parse, a pattern that matches no file,
  and **a file given by its own path that ESLint does not lint** (outside the folder where the command runs, of
  a kind the parser does not read such as `.vue`, under `node_modules`): the file is named on the error output.
  2 wins over 1, and the reports of the other files are still printed. *Reason*: a file that is not linted is
  the first limit of `LN7`, and a command that was given the file and answers 0 says it was checked.
  **It takes no option of the rules** (the same review; not in this pass): `verified` and `allowGlobals` live in
  an ESLint configuration, and the command reads none. So in an app with no ESLint a request to look is settled
  by ESLint's comment, with its reason, and by nothing else; the second part gives the command its own list.
  No `--json` and no `--version` either: a line of the output already holds the place, the level, the message
  and the rule.
- **LN2. What a view function is.** A *view chain* is a chain of calls whose first call is `view(…)`, where `view`
  is a binding imported from `@warfog/ravioli-next/views` or `@warfog/projections`, under whatever local name
  (`import { view as v }`, `import * as R` then `R.view`). Its *view functions* are the functions given to `where`,
  `map`, `orderBy`, to `sum`, to `groupBy` as its key function, to `g.sum` in the aggregates of a `groupBy`, and
  to `join` (its `key`, the third argument, and its `by`, the fourth: `VIEWS-JOIN.md`, lot V2 and `JK10`).
  **The fourth argument of `join` is a view function** (reworded 2026-12-28; `VIEWS-JOIN.md`, `JK10`, which
  rules): judged by `LN3` to `LN5` and `LN11` as the third is, under the same word (`join[0]`); a report
  stands at the reference, which shows which of the two functions it is. No new id, no new message.
  `undefined` written in its place is no function, and nothing is reported; an argument the rule cannot find
  is `which-function`. The rule has no types: a second parameter read in a `by` is the types' to refuse
  (`JK-T3`). **`sum` and `groupBy` are judged from the first part on**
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
  **The other ways to reach the entry** (ruled on the review of the code, M2): the rule follows `import`
  declarations and nothing else. One of the two modules **loaded by `import('…')` or by `require('…')`**, its
  name written in place, is `entry-not-imported`, and a namespace import of the two modules **used as a whole**
  (`const P = R`, `f(R)`) is `entry-renamed` (`LN11`): each is one line of code, and the file then says that
  its chains were not read. `import R = require('…')` is a limit (`LN7`, 4).
  **The two modules are the views entry of Ravioli and the projections; the main entry `@warfog/ravioli-next`
  is not one of them any more** (2026-12-27, `VIEWS-ENTRY.md`, VE12: this clause named it where it now names
  `@warfog/ravioli-next/views`). It exports no `view`: a chain whose `view` is imported from it is not read
  (TypeScript refuses that import; plain JS fails at the call, "view is not a function"), and a namespace
  import of it used as a whole is no `entry-renamed`. `MODULES` of the plugin's `names.ts` is exactly these
  two, pinned by `names.test.ts`.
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
     (`PREFIX.length`) is not reported; a method called on it is `const-member` as on any `const`.
     **What a `const` of the module holds, and how it may be used** (ruled on the review of the code, H1). The
     rule has no types, so it sorts a `const` by its initialiser, in three kinds.
     *A plain value* holds no object, and every use of it is free: a text, a number, a boolean, `null` or
     `undefined` written in place; a template; the result of an operator (`-1`, `2 * 60`, `a !== b`: an
     operator gives a text, a number or a boolean), but of `&&`, `||`, `??` and `? :`, which give one of their
     sides and are plain when each side is; a call of `Number`, `String`, `Boolean`, `BigInt`, `parseInt`,
     `parseFloat` or of a member of `Math`.
     *A literal* is read member by member, and used whole, freely (`Object.keys(LABELS)`, `[...KINDS]`,
     `k in LABELS`, given to a function): its content is written in place.
     *Any other `const` is of unknown content* (`new Map()`, a call, a name, a regular expression): it may
     hold a number, or a table that changes. It is free only where it can only be a plain value: as an operand
     of an operator (`u.hp > MAX`, `typeof X`; not the right side of `in`, which reads its keys), as a part of
     a template, as a condition (`if`, a loop, the test of `? :`, the left side of `&&`). `||`, `??`, the right
     side of `&&` and the branches of `? :` hand the value on: it is judged where their result goes. **Every
     other use is `const-member`** (`LN11`): a member read, a call, and the value used whole: given to a
     function (`has(seen, u.id)`, `Array.from(registry)`, `u.tags.map(fmt)`), spread, iterated, kept in a
     variable (`const r = registry`), put in a row. A developer who knows it is a number says so in a way that
     holds when the code runs: `const MAX = Number(load())`.
     A class, an `enum`, a `namespace` and a function of the file are read as before (the limit `LN7`, 8).
     **Whatever it holds, a `const` whose content a function of the file writes is `written-content`** (`LN4`);
  3. the globals of this list: `undefined`, `NaN`, `Infinity`, `Math` (but `Math.random`), `Number`, `String`,
     `Boolean`, `BigInt`, `Object`, `Array`, `JSON`, `Map`, `Set`, `RegExp`, `Intl`, `Symbol`, `URL`, `Error`,
     `TypeError`, `RangeError`, `isNaN`, `isFinite`, `parseInt`, `parseFloat`, `encodeURIComponent`,
     `decodeURIComponent`, `console`; and `Date` in three uses only (2026-12-27): constructed **with an
     argument** (`new Date(arg)`), `Date.parse` and `Date.UTC`, and as the right side of `instanceof`. Called
     without `new` it is the clock, whatever it is given; any other use of it is `global` (`LN4`). **`Math` is
     judged by its use too** (ruled on the review of the code, M1): a member of it written in place
     (`Math.abs(x)`, `Math.PI`) and its members taken by name (`const { abs } = Math`) are free; any other use
     of it (`const m = Math`, `pick(Math)`, `Math[k]`) is `global`, since `Math.random` is then out of sight.
     `import.meta` is read freely (L3): what it holds is set when the module loads;
  4. any member or method of its parameters, of what it declares, and of those globals.
- **LN4. What `pure-view-function` reports.** One report per reference, at the reference.

| id | what | the remedy the message ends with |
|---|---|---|
| `outer-variable` | a parameter or a variable of an enclosing function, read: `data`, `controlStates`, a `const` computed above the `return` (a local function is followed instead, `LN5`); the `arguments` of a function around, read in an arrow (L1: it was taken for a global) | "Pass the value with `.with({ … })` and read it from the second argument; if it is an object of another collection, use `.join(…)`." |
| `outer-write` | an assignment, an update (`++`) or a `delete` whose target is anything the function did not declare itself: a variable around it, a member of a `const` of the module (`counter.n++`, `cache[k] = v`); and such a target given first to `Object.assign` (H1: `Object.assign(counter, …)`; `Object.assign({}, a, b)` writes nothing of them) | "A view function writes nothing: compute the value in an action and store it in the model." |
| `written-content` | a `const` of the module, read in any way, when **a function of the same file writes its content** (H2: a cache filled elsewhere in the file). A write is: a member of it assigned, updated or deleted (`cache[k] = v`, `delete cache[k]`); the `const` given first to `Object.assign`; one of these methods called on it: `push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill`, `copyWithin`, `set`, `add`, `delete`, `clear`. A write that stands at the top level of the module, outside any function, runs once when the module loads and does not count. One report per read, in place of `const-member` if that read had one; the message gives the line of the first write | "Keep that content in the model, or pass what you read with `.with({ … })`." |
| `module-variable` | a binding of the top level of the module that can change: a `let` or a `var`, assigned again or not; a function or a class declaration that is assigned after its declaration (`label = other`), read, called or given to a word (2026-12-27: it is not followed, `LN5`) | "Declare it `const`, or pass its value with `.with({ … })`." |
| `clock` | `Date.now()`; `new Date()` with no argument; `Date(…)` called without `new`, **whatever its arguments** (it ignores them and answers the present time); `new Date(...xs)`, its first argument a spread (L7: with no element it is the present time); `performance.now()` | "Pass the time with `.with({ now })`." |
| `random` | `Math.random()`, `const { random } = Math`, `crypto.getRandomValues`, `crypto.randomUUID` | "Draw the value in an action and store it in the model." |
| `global` | any global that is not in the list of `LN3` (`window`, `document`, `globalThis`, `process`, `localStorage`, `navigator`, `fetch`, …): an unknown global is reported; and `Date` in any use that `LN3` and `clock` do not name (`u.kind === Date`); and `Math` in any use but a member written in place or taken by name (M1: `const m = Math`, `pick(Math)`, `Math[k]`), which `allowGlobals: ['Math']` allows, `Math.random` never | "Pass what you read with `.with({ … })`, or add the global to `allowGlobals` if it never changes." |
| `this` | `this` | "A view function has no `this`: pass the value with `.with({ … })`." |
| `dynamic` | `eval`, `new Function` | "Write the function in place." |
| `which-function` | the argument of a word of the chain is not a function the rule can find: a call (`makeFilter(me)`, `fn.bind(x)`), a conditional (`a ? f : g`), a member (`filters.alive`), a parameter; and, in the aggregates of a `groupBy`, a first parameter the rule cannot read, with a default or a computed key (L2: `({ sum: s = f }) => …` was passed over). Not for `orderBy`, whose argument may be a field name: `unknown-order-key` (`LN11`) | "Write the function in place, or name a function declared with `const` or `function`: the rule cannot tell which function this is." |
| `same-key-chains` | in one function, two view chains given to the same key, of the same shape (`VW3`) and of different texts: in two branches of a conditional expression, an `if` and its `else`, two cases of a `switch`, two `return`. **The shape the rule compares holds, for each `join`, whether it has a fourth argument** (reworded 2026-12-28; `VIEWS-JOIN.md`, `JK10`, as `JK8` says of the shape at run time; `undefined` written in its place is none): the same join with and without one are two shapes, not reported here and refused at run time; two chains that differ by their fourth argument alone are of one shape, and reported | "The engine takes these two for one view and keeps the functions of the first: pass the condition with `.with({ … })` and write one chain." |

- **LN5. What is followed.** (1) A function declared at the top level of the same file (`LN3`, 2), called in a
  view function, given to a word, or named there in any other way (H5: `u.tags.map(label)` runs `label` as
  `label(t)` does): its body is judged by the same rules, where it is declared, once, to any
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
  **Recognised, and reported** (`LN11`): a function of another module that is called, given to a word, or
  handed to `map`, `filter`, `sort` and the like; a method called on a `const` of the module, and any use of a
  `const` whose content the rule cannot know; a chain that leaves the expression in which it is written; the
  entry `view` given another name, or loaded without an `import` declaration; an argument of `orderBy` that may
  be a field name or a function.
  **Not recognisable, or not worth its cost, so not reported: the limits left**, each wrong in silence if it
  happens. The rule helps a review; it is not a proof (the relay's frame, on the review of the code).
  1. **A file that is not linted** (the command says so for a file it was given, `LN1`), a comment that
     silences a rule, code evaluated at run time.
  2. **An import used as a value** (rewritten on the review of the code, H5). An import is a live binding, and
     the rule reads one file with no types: it cannot tell an imported function from an imported table or
     number. An import read (`LIMIT`, `typeLabels[x]`), given to a function, or kept in a variable is accepted.
     So these are not seen: an `export let` of another module; the content of an imported table written in
     another file; and an imported function handed on elsewhere than to the methods of `imported-call`
     (`apply(u, formatTag)`, `const f = nomDe` then `f(u)`).
  3. **A literal `const` of the module whose content is written where the rule does not look** (the same
     review, H2): by another module that imports it; in this file by a method that `written-content` does not
     list; or after it was handed on (given to a function that writes through its parameter, kept in a
     variable and written through it: `const c = counter`, then `c.n++`).
  4. **A wrapper around `view` in another module**, and a re-export of it (until `entries`): the chain is not
     known to be one. **And `import R = require('…')`**, TypeScript's older form (M2): the rule reads `import`
     declarations.
  5. **A helper listed in `verified`, or tagged in a file nobody lints, that was changed since.**
  6. **What an allowed value reads of its environment**: `toLocaleString()` and `Intl` read the locale and the
     time zone of the process. They do not change while it runs; a server and a client may differ. **And the
     clock, through an allowed global** (2026-12-27): `new Intl.DateTimeFormat(…).format()` called with no
     argument formats the present time.
  7. **A computed name**: `Reflect.get(…)`, a member read by a text built at run time.
  8. **Code or content behind a member read** (H3, H4; ruled a limit on the review of the code: the binding is
     read as a literal is). A getter in a literal (`const T = { get now() { return Date.now() } }`, then
     `T.now`), and a function kept in a literal and handed on; a static field of a class (`Session.user`), a
     property of a function (`label.cache`), a `let` exported by a `namespace` (`N.x`); an object made
     elsewhere and kept in a literal (`const T = { r: registry }`, then `T.r.size`).
  9. **`import(…)` inside a view function** (L3): the module it loads is not read.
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

  The two ids added on the review of the code, as they are printed (`{{line}}` is the line of the first write;
  `{{source}}` the module):

  > `map[0]` reads `cache`, whose content this file writes at line 12. A row is computed again only when its own
  > item changes, so this list will keep showing rows made with the old content of `cache`. Keep that content in
  > the model, or pass what you read with `.with({ … })`.

  > Not verifiable: `require('@warfog/projections')` loads the views without an `import` declaration. The chains
  > made from it are not read by this rule, so rows will go stale with no error. Write `import { view } from
  > '@warfog/projections'`; in a file that cannot, have each view function read by a reviewer.
- **LN11. What cannot be verified is reported, not passed over** (the rule
  `@warfog/ravioli/unverified-view-function`; ruled with nothing run).

| id | what | how it is settled |
|---|---|---|
| `imported-call` | inside a view function, or a function it leads to (`LN5`), a call whose callee is an import: a named or default import (`nomDe(doc)`, `formatDate(e.at)`), a member of a namespace or of a default import (`_.sortBy(…)`). **And an import, or a member of an import, given as the first argument of a method that calls what it is given** (H5, ruled in the relay's frame: `u.tags.map(formatTag)` runs `formatTag` as `u.tags.map(t => formatTag(t))` does, and that one was reported): `map`, `filter`, `find`, `findIndex`, `findLast`, `findLastIndex`, `some`, `every`, `flatMap`, `forEach`, `reduce`, `reduceRight`, `sort`, `toSorted`. The same message, the same level, the same `verified`; given to any other function, an import may be a table or a number and is not reported (`LN7`, 2) | the option `verified`, or the tag |
| `imported-word` | an imported function given as a word of the chain (`.where(isOpen)`), and a member of an import, whatever the import (L4: `.where(_.isEmpty)`, `.where(helpers.isOpen)` were `which-function`), named as `imported-call` names it | the same |
| `const-member` | a method called on a `const` of the module, whatever its initialiser (`cache.get(k)`, `francais.compare(a, b)`, and `KINDS.includes(k)` on a literal: a literal may hold a function, and the rule keeps no list of the methods that are pure), and a member read of a `const` whose initialiser is not a literal (`LN3`, 2). **And every other use of a `const` of unknown content, but as a plain value** (H1; `LN3`, 2): given to a function, spread, iterated, the right side of `in`, kept in a variable, put in a row | ESLint's comment, with its reason; or `Number(…)`, `String(…)` around the initialiser of a `const` that holds a number or a text |
| `unknown-order-key` | the argument of `orderBy` when it is neither a text written in place, nor a function the rule finds (`LN5`), nor an import (`imported-word`): a member, a call, a conditional, a parameter (`orderBy(data.sortKey)`). It may be a field name, which is no function to judge, or a function nobody read (2026-12-27; its direction is never judged) | write the field name or the function in place |
| `chain-escapes` | a view chain that does not end in the expression where it starts: kept in a variable and continued, given to a function, returned by a helper; continued by a member that is not a word of the table, or whose name is computed (L8: `view(c)[k](f)`) | write the chain in one expression (the second part follows a `const`) |
| `entry-renamed` | the entry `view` named without being called (`const v = view`, `[view]`); a namespace import of the two modules used as a whole (M2: `const P = R`, `f(R)`) | call `view` directly |
| `entry-not-imported` | one of the two modules loaded by `import('…')` or by `require('…')`, its name written in place (M2), at the place of the call: the chains made from it are not read | an `import` declaration; in a file that cannot have one, a reviewer reads its view functions |

  - **Not reported**: a method of the item, of the context or of a joined object (`e.name.toLowerCase()`); the
    globals of `LN3`; what `LN5` follows; an import used as a value (`LN7`, 2).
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
  **Cases added on the review of the code** (2026-12-27): the list of `LN12`, and nothing else.
  **Cases added by the fourth argument of `join`** (reworded 2026-12-28; the list is `VIEWS-JOIN.md`, `JK14`,
  "The lint": twelve cases appended to the two files, none removed, none edited). In
  `pure-view-function.test.ts`, *valid*: a `by` that reads its record; one that reads a plain `const` of the
  module and a listed global, and `undefined` written as the fourth argument; a function declared at the
  top level, given as the fourth argument, followed (`LN5`); `same-key-chains`: a join with a fourth
  argument and the same join without are two shapes. *Invalid*: a `by` that reads a variable of the
  transformation, and one that reads the joined collection through the closure (`outer-variable`); a fourth
  argument the rule cannot find (`which-function`); a followed function given as a `by` that reads the
  clock; the word (`LN8`): the `by` of a second join is `join[1]`, and a `where` after a join with a `by`
  is `where[1]`; `same-key-chains`: two chains that differ by their `by` alone. In
  `unverified-view-function.test.ts`, *reported*: `imported-call` in a `by`; `imported-word` for an
  imported function given as the fourth argument.
- **LN10. The lot V1L.** Beside the lots V1a and V1b, not after them: another package, another tool, and it
  needs only the names of `VW2`. **No version that exports `view` is published without this plugin published
  with it** (`DC16`, as reworded): trust without the lint rule is the option Daniel did not choose, and since
  D17 the rule is the only check there is. Size [judgement]. First part, with the minimum version: 350 to 450
  lines for the two rules and the command, about 85 cases, the cases of the join included (R10); **2.5 to 3
  days**, the review included. Second part: the older configuration format and `espree`, `entries`, a chain
  followed through a `const`; 0.5 to 1 day. **The pass on the review of the code** (`LN12`): about 60 cases
  and one pass of fixes, then a review bounded to the points of `LN12`; half a day to a day [judgement]. The
  second part also gives the command its own list of `verified` and `allowGlobals` (`LN1`).

## The ruling on the review of the code (2026-12-27)

Opus reviewed the code of the first part on the uncommitted diff: fail, to be ruled. **The frame is the relay's**:
the rule helps a reviewing agent, it is not a proof; cover what people commonly write, cover what costs a line,
write the rest as a limit. No ruling here waits for Daniel: the one that adds warnings on common code, H5, was
settled by the relay (the rule and the level of an imported function that is called).

| finding | ruling | id, level | what a developer sees more |
|---|---|---|---|
| H1 a `const` of unknown content used whole | **in** (`LN3`, 2): every use but as a plain value | `const-member`, warn; `Object.assign(counter, …)`: `outer-write`, error | a warning where a `const` made by a call or a `new` is given to a function, spread, iterated or put in a row |
| H2 a `const` written elsewhere in the file | **in** (`LN4`) | `written-content`, **new**, error | an error on a read of a cache that a function of the same file fills: a fault |
| H3 a getter in a literal | **limit** (`LN7`, 8) | | nothing |
| H4 static fields, function properties, a `let` of a namespace | **limit** (`LN7`, 8) | | nothing |
| H5 an imported function handed on | **in** for the methods that call it (`LN11`); **limit** elsewhere and through a variable (`LN7`, 2) | `imported-call`, warn | a warning on `u.tags.map(formatTag)`, as on `u.tags.map(t => formatTag(t))`; none once the helper is in `verified` |
| M1 `Math` aliased or handed on | **in** (`LN3`, 3) | `global`, error | an error on `const m = Math`, `pick(Math)`: rare |
| M2 the entry not imported | **in** for `import('…')`, `require('…')` and a namespace used whole (`LN2`); **limit** for `import R = require('…')` (`LN7`, 4) | `entry-not-imported`, **new**, warn; `entry-renamed`, warn | one warning per such file |
| M3 a file given and not linted | **in** (`LN1`) | exit 2 | the command fails, and names the file |
| M4 what the package installs | **in** (`LN1`): `eslint`, the parser and `typescript` are dependencies | | the command runs in an app that has neither |
| L1 `arguments` of a function around | **in**, a line | `outer-variable`, not `global` | a truer message |
| L2 a parameter of the aggregates with a default or a computed key | **in**, a line | `which-function`, error | an error where there was silence |
| L3 `import.meta`; `import(…)` in a view function | `import.meta`: **allowed** (`LN3`, 3); `import(…)`: **limit** (`LN7`, 9) | | nothing |
| L4 a member of a default or named import given to a word | **in**, a line | `imported-word`, warn, not `which-function` | a warning in place of an error, settled by `verified` |
| L5 `typeof x` in a type | **in**, a line: a name in a type position is not a read | none | a false error less |
| L6 the message when `g` is misused | **out** of this pass: the id is right (`which-function`), only its words are poor | | nothing |
| L7 `new Date(...xs)` | **in**, a line | `clock`, error | rare |
| L8 `view(c)[k](f)` | **in**, a line | `chain-escapes`, warn | rare |
| the command takes no `verified`, no `--json`, no `--version` | **out** of this pass (`LN1`): written as a lack, for the second part | | in an app with no ESLint, a request to look is settled by a comment only |

- **LN12. The cases of this pass**: all of them, and only what is covered now. `head` is the `head` of `rep`
  (one line per `⏎`), `chain` its first argument; "at" is the text where the report starts (`where` of the
  helpers); "both" means that `lint(code)` gives `[]`, so neither rule reports.

`pure-view-function.test.ts`, refused (`R_WRITTEN` is the remedy of `written-content`, `LN4`):

```
H1   outer-write at `counter, {`; map[0], `counter`, R_WRITE
     head   const counter = { n: 0 }
     chain  view(data.units).map(u => { Object.assign(counter, { n: u.x }); return u.x })
H2-1 written-content at `cache[u.k]`; map[0], `cache`, R_WRITTEN; the message holds `line 3`
     head   const cache = {} ⏎ export function remember(k, v) { cache[k] = v }
     chain  view(data.units).map(u => cache[u.k])
H2-2 written-content at `LIST[0]`; where[0], `LIST`, R_WRITTEN
     head   const LIST = ['a'] ⏎ export const add = x => { LIST.push(x) }
     chain  view(data.units).where(u => u.kind === LIST[0])
H2-3 written-content at `LIST)`; where[0], `LIST`, R_WRITTEN            (the const used whole)
     head   as H2-2
     chain  view(data.units).where(u => new Set(LIST).has(u.kind))
H2-4 written-content at `cache[u.k]`; map[0], `cache`, R_WRITTEN
     head   const cache = {} ⏎ export function fill(all) { Object.assign(cache, all) }
     chain  view(data.units).map(u => cache[u.k])
H2-5 with lint(): one message in all, written-content at `seen.get` (no const-member beside it)
     head   const seen = new Map() ⏎ export function note(k, v) { seen.set(k, v) }
     chain  view(data.units).map(u => seen.get(u.id))
H5   clock at `Date.now`; `Date`, R_CLOCK        (a function of the file handed to a method is followed, LN5)
     head   function late(t) { return t.due < Date.now() }
     chain  view(data.units).map(u => u.tags.filter(late))
M1-1 global at `Math;`; where[0], `Math`, R_GLOBAL
     near('u => { const m = Math; return u.x < m.random() }')
M1-2 global at `Math,`; map[0], `Math`, R_GLOBAL
     head   function pick(m, u) { return m.random() * u.x }
     chain  view(data.units).map(u => pick(Math, u))
M1-3 global at `Math[`; where[0], `Math`, R_GLOBAL
     near('u => Math[u.fn](u.x) > 0')
M1-4 random at `Math;`; where[0], `Math.random`, R_RANDOM
     near('u => { const { random } = Math; return u.x < random() }')
M1-5 random at `Math.random`, with the options [{ allowGlobals: ['Math'] }]
     near('u => u.x < Math.random()')
L1   outer-variable at `arguments[0]`; where[0], `arguments`, R_OUTER
     code   IMPORT + 'export function q(data) { return { a: view(data.units).where(u => u.x < arguments[0].max) } }\n'
L2-1 which-function, its line only, at `sum: s`; groupBy[0], R_WHICH; one report in all
     chain  view(data.units).groupBy(u => u.team, ({ sum: s = null }) => ({ hp: s(u => u.hp * data.rate) }))
L2-2 which-function, its line only, at `['sum']`; groupBy[0], R_WHICH; one report in all
     chain  view(data.units).groupBy(u => u.team, ({ ['sum']: s }) => ({ hp: s(u => u.hp * data.rate) }))
L7   clock, its line only, at `new Date`; where[0], `Date`, R_CLOCK
     near('u => u.at < new Date(...u.parts).getTime()')
```

`pure-view-function.test.ts`, valid (the first three: both):

```
H1-v1 a const of unknown content used as a plain value                                          (both)
     head   const MAX = compute() ⏎ const TODAY = new Date() ⏎ const BASE = load() ⏎ const FLAG = load()
     chain  view(data.units).where(u => u.hp > MAX && u.at < TODAY && typeof BASE === 'string'
              && (FLAG ? u.a : u.b) && (FLAG && u.c) && (MAX ?? 5) > u.hp).map(u => `${BASE}/${u.id}`)
H1-v2 plain values used whole                                                                   (both)
     head   const MIN = -1 ⏎ const MAX = 2 * 60 ⏎ const KEY = `a${MIN}` ⏎ const N = Number(load())
            ⏎ const HALF = Math.floor(MAX / 2) ⏎ function clamp(x, m) { return x > m ? m : x }
     chain  view(data.units).map(u => [Math.max(u.x, MIN), clamp(u.x, MAX), u.name.startsWith(KEY),
              u.tags.slice(N), HALF, { max: MAX }])
H1-v3 a literal used whole                                                                      (both)
     head   const LABELS = { a: 'A' } ⏎ const KINDS = ['a'] ⏎ function pick(u, ks) { return ks.length + u.x }
     chain  view(data.units).map(u => [Object.keys(LABELS), new Set(KINDS), [...KINDS], u.kind in LABELS,
              pick(u, KINDS), { tags: KINDS }])
H1-v4 Object.assign on a new object and on a local one
     head   const DEFAULTS = { k: 0 }
     chain  view(data.units).map(u => { const row = Object.assign({}, DEFAULTS, u); Object.assign(row, { k: 1 }); return row })
H2-v1 a write at the top level of the module does not count                                     (both)
     head   const LABELS = {} ⏎ LABELS.a = 'A' ⏎ for (const k of ['b']) LABELS[k] = k
     chain  view(data.units).map(u => LABELS[u.type])
H2-v2 a method that writes nothing, called elsewhere                                            (both)
     head   const LIST = ['a'] ⏎ export const size = () => LIST.map(x => x).length
     chain  view(data.units).where(u => u.kind === LIST[0])
M1-v1 near('u => { const { abs, max } = Math; return max(abs(u.x), 1) > 2 }')
M1-v2 the chain and the head of M1-2, with the options [{ allowGlobals: ['Math'] }]
M2-v  the code of M2-1 below: the chain is not read, so this rule says nothing
L1-v  near('function (u) { return arguments.length > 0 && u.hp > 0 }')
L2-v  view(data.units).groupBy(u => u.team, ({ sum: total, count }) => ({ hp: total(u => u.hp), n: count() }))
L3-v  near('u => u.mode === import.meta.env.MODE')                                              (both)
L4-v  the code of L4-1 below: no which-function
L5-v1 rep('view(data.units).map((u: typeof proto) => u.x)', { inside: '  const proto = data.units[0]' })   (both)
L5-v2 the same with (u: typeof proto.sub)                                                       (both)
L7-v  near('u => u.at < new Date(u.y, ...u.rest).getTime()')
```

`unverified-view-function.test.ts`, reported (the names are the `parts` of the message):

```
H1-1 const-member at `seen,`; `where[0]`, `seen`
     head   const seen = new Set() ⏎ function has(s, k) { return s.has(k) }
     chain  view(data.units).where(u => has(seen, u.id))
     the five that follow: head  const registry = new Map()
H1-2 const-member at `registry)`; `map[0]`, `registry`     view(data.units).map(u => Array.from(registry).length + u.x)
H1-3 const-member at `registry]`                           view(data.units).map(u => [...registry].length + u.x)
H1-4 const-member at `registry)`     view(data.units).map(u => { let n = 0; for (const k of registry) n += 1; return n + u.x })
H1-5 const-member at `registry)`                           view(data.units).where(u => u.id in registry)
H1-6 const-member at `registry }`                          view(data.units).map(u => ({ id: u.id, all: registry }))
H1-7 const-member at `registry;`, one report in all        view(data.units).map(u => { const r = registry; return r.size + u.x })
H1-8 const-member at `fmt)`; `map[0]`, `fmt`
     head   const fmt = makeFormatter()
     chain  view(data.units).map(u => u.tags.map(fmt))
H5-1 imported-call at `formatTag)`; `map[0]`, `formatTag`, `./tags`
     imports import { formatTag } from './tags'
     chain   view(data.units).map(u => u.tags.map(formatTag))
H5-2 imported-call at `byName)`; `map[0]`, `byName`, `./sort`
     imports import { byName } from './sort'
     chain   view(data.units).map(u => [...u.tags].sort(byName))
H5-3 imported-call at `_.capitalize`; `map[0]`, `capitalize`, `lodash`
     imports import _ from 'lodash'
     chain   view(data.units).map(u => u.tags.map(_.capitalize))
H5-4 the whole message of H5-1, word for word: the sentence of `imported-call` (`LN8`) with `formatTag` and `./tags`
L4-1 imported-word at `_.isEmpty`; `where[0]`, `isEmpty`, `lodash`
     imports import _ from 'lodash'
     chain   view(data.units).where(_.isEmpty)
L4-2 imported-word at `helpers.isOpen`; `where[0]`, `helpers`, `./h`
     imports import { helpers } from './h'
     chain   view(data.units).where(helpers.isOpen)
L8-1 chain-escapes at `view(data.units)`     view(data.units)[data.word](u => u.x < data.max)
L8-2 chain-escapes at `view(data.units)`     view(data.units).where(u => u.hp).tap(log)
M2-1 entry-renamed at the `R` of line 2
     code   "import * as R from '@warfog/ravioli-next/views'\nconst P = R\nexport const q = data => ({ a: P.view(data.units).where(u => u.x < data.max) })\n"
M2-2 entry-renamed at `R,`
     code   "import * as R from '@warfog/projections'\nexport const q = data => start(R, data)\n"
M2-3 entry-not-imported at `import(`; `import('@warfog/ravioli-next/views')`
     code   "export async function q(data) {\n  const { view } = await import('@warfog/ravioli-next/views')\n  return view(data.units).where(u => u.x < data.max)\n}\n"
M2-4 entry-not-imported at `require(`; `require('@warfog/projections')`; the file is named `views.js`
     code   "const R = require('@warfog/projections')\nexports.q = data => ({ a: R.view(data.units).where(u => u.x < data.max) })\n"
M2-5 the whole message of M2-4, word for word (`LN8`)
```

`unverified-view-function.test.ts`, not reported, and the limits pinned (each: `lint(code)` gives `[]`):

```
H5-v  the code of H5-1 with the options [{ verified: { './tags': ['formatTag'] } }]
L4-v  the code of L4-1 with the options [{ verified: { lodash: ['isEmpty'] } }]
M2-v  "const lib = require('some-library')\nexport const q = () => import('./late')\n"
LN7 2 an import used as a value is accepted
     imports import { DEFAULT_TAG, LOCALE, TAGS, formatTag } from './tags'
     head    function label(u, l) { return u.name + l } ⏎ function apply(u, f) { return f(u) }
     chain   view(data.units).map(u => [u.tags.includes(DEFAULT_TAG), label(u, LOCALE), { all: TAGS }, apply(u, formatTag)])
LN7 2 an imported function kept in a variable is not seen
     imports MODEL        chain  view(data.units).map(u => { const f = nomDe; return f(u) })
LN7 3 a literal kept in a variable and written through it is not seen
     head   const counter = { n: 0 }      chain  view(data.units).map(u => { const c = counter; c.n++; return u.x })
LN7 4 import R = require is not known to be the entry
     code   "import R = require('@warfog/ravioli-next/views')\nexport const q = (data: any) => ({ a: R.view(data.units).where((u: any) => u.x < data.max) })\n"
LN7 8 a getter in a literal runs unread
     head   const T = { get now() { return Date.now() } }      chain  view(data.units).map(u => T.now - u.at)
LN7 8 a static field of a class is read freely
     head   class Session { static user = null }      chain  view(data.units).where(u => u.owner === Session.user)
LN7 8 a property of a function of the file is read freely
     head   function label(u) { return u.name }      chain  view(data.units).map(u => label.cache[u.id])
LN7 8 a let exported by a namespace is read freely
     head   namespace N { export let x = 1 }      chain  view(data.units).where(u => u.hp > N.x)
LN7 9 import() inside a view function is not seen
     chain  view(data.units).map(u => import('./late'))
VE12  a faulty function in a chain of a view imported from the main entry is not reported     (added by `VIEWS-ENTRY.md`, case 16)
     imports import { view } from '@warfog/ravioli-next' ⏎ import { nomDe } from '@wizar/model'
     chain   view(data.units).where(u => u.x < data.max).map(u => nomDe(u))
VE12  a namespace import of the main entry used whole gives no entry-renamed                  (added by `VIEWS-ENTRY.md`, case 16)
     code   "import * as R from '@warfog/ravioli-next'\nconst P = R\n"
```

`command.test.ts` (a new fixture `screen.vue`, one line of any text) and `package.test.ts`, new:

```
M3-1 run(['screen.vue'])                       status 2; the output names `screen.vue`
M3-2 run(['fault.ts', 'screen.vue'])           status 2; the output holds '`where[0]` reads `me`' and `screen.vue`
M3-3 run(['../fault.ts'], 'with-config')       status 2; the output names `fault.ts`     (a file outside the folder)
M3-4 run(['nothing-*.ts'])                     status 2                                  (a pattern that matches no file)
M3-5 run(['fault.ts', '--json'])               status 2                                  (an unknown flag)
M4-1 pkg.dependencies          equals { '@typescript-eslint/parser': '^8', eslint: '^8.57.0', typescript: '>=4.8.4 <6.1.0' }
M4-2 pkg.peerDependencies      equals { eslint: '^8.57.0 || ^9.0.0 || ^10.0.0' }
     pkg.peerDependenciesMeta  equals { eslint: { optional: true } }
M4-3 pkg.devDependencies holds neither `eslint` nor `typescript`
M4-4 the ESLint the tests run on, require('eslint/package.json').version, starts with `8.`: the range of M4-1
```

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
