// `VIEWS-LINT.md`: the rule `@warfog/ravioli/pure-view-function`. Each title starts with its clause.
import { IMPORT, PURE, UNVERIFIED, at, holds, lint, plugin, rep, ruleTester } from './support'

const R_OUTER =
  'Pass the value with `.with({ … })` and read it from the second argument; if it is an object of another collection, use `.join(…)`.'
const R_WRITE = 'A view function writes nothing: compute the value in an action and store it in the model.'
const R_MODULE = 'Declare it `const`, or pass its value with `.with({ … })`.'
const R_CLOCK = 'Pass the time with `.with({ now })`.'
const R_RANDOM = 'Draw the value in an action and store it in the model.'
const R_GLOBAL = 'Pass what you read with `.with({ … })`, or add the global to `allowGlobals` if it never changes.'
const R_THIS = 'A view function has no `this`: pass the value with `.with({ … })`.'
const R_DYNAMIC = 'Write the function in place.'
const R_WHICH =
  'Write the function in place, or name a function declared with `const` or `function`: the rule cannot tell which function this is.'
const R_SAME =
  'The engine takes these two for one view and keeps the functions of the first: pass the condition with `.with({ … })` and write one chain.'

type Valid = { name: string; code: string; options?: unknown[]; filename?: string }
const ok = (name: string, code: string, options?: unknown[]): Valid =>
  options ? { name, code, options } : { name, code }

type Expected = {
  id: string
  /** text of the code where the report starts */
  where: string
  nth?: number
  /** left out when the start column of the node is not fixed by the contract */
  lineOnly?: boolean
  word?: string
  ident?: string
  remedy: string
  /** what else the message holds */
  more?: string[]
}

/** Two cases for one fault: the id and the position; then the text of the message. */
function refused(name: string, code: string, expected: Expected[], options?: unknown[]): any[] {
  const extra = options ? { options } : {}
  return [
    {
      name: `${name} [id, position]`,
      code,
      ...extra,
      errors: expected.map(e => {
        const p = at(code, e.where, e.nth)
        return e.lineOnly ? { messageId: e.id, line: p.line } : { messageId: e.id, line: p.line, column: p.column }
      }),
    },
    {
      name: `${name} [message]`,
      code,
      ...extra,
      errors: expected.map(e => ({
        message: holds([e.word, e.ident, ...(e.more ?? [])].filter((s): s is string => s !== undefined), e.remedy),
      })),
    },
  ]
}

// ---------------------------------------------------------------- what may be named (LN2, LN3, LN5)

const valid: Valid[] = [
  ok('LN3 1 the item, the second argument and what the function declares', rep(
    `view(data.units).with({ px: data.player.x }).where((u, c) => { const d = u.x - c.px; return d < 5 })
      .map(({ name, tags }, ...rest) => { let n = 0; for (const t of tags) n += 1
        try { n++ } catch (e) { return e }
        return { name, n, rest, some: tags.some(t => t === name) } })`,
  )),
  ok('LN3 1 a JN3 field of a joined object, destructured', rep(
    `view(data.entities).join('prefab', data.prefabs, e => e.prefab).map((e, { prefab }) => prefab?.name)`,
  )),
  ok('LN3 1 a JN3 field of a joined object, not destructured, after with', rep(
    `view(data.entities).with({ q: 'a' }).join('prefab', data.prefabs, (e, c) => c.q ? e.prefab : null)
      .where((e, j) => j.prefab?.archived !== true).map((e, j) => ({ p: j.prefab?.name ?? '…', q: j.q }))`,
  )),
  ok('LN3 2 a const, a function and a class of the module', rep(
    `view(data.units).where(u => u.hp >= MIN && u instanceof Kind === false).map(u => label(u))`,
    { head: `const MIN = 1\nfunction label(u) { return u.name }\nclass Kind {}\n` },
  )),
  ok('LN3 2 an import read as a value', rep(`view(data.units).where(u => u.hp > LIMIT)`, {
    imports: IMPORT + "import { LIMIT } from './limits'\n",
  })),
  ok('LN3 2 a TypeScript enum and a namespace of the module', rep(
    `view(data.units).where(u => u.team === Team.Red && u.hp > Rules.min)`,
    { head: `enum Team { Red, Blue }\nnamespace Rules { export const min = 1 }\n` },
  )),
  ok('LN3 2 a member of a literal const of the module', rep(`view(data.units).map(u => LABELS[u.type] ?? LIMITS.none)`, {
    head: `const LABELS = { a: 'A' }\nconst LIMITS = { none: '-' }\n`,
  })),
  ok('LN3 2 the type names of a TypeScript annotation are not reads', rep(
    `view(data.units).map((u: Unit): Row => { const n = u.name as Name; const row: Row = { n }; return row as Row })`,
    { inside: `type Name = string\ninterface Unit { name: string }\ntype Row = { n: Name }` },
  )),
  ok('LN3 3 undefined, NaN, Infinity', rep(`view(data.units).map(u => [undefined, NaN, Infinity, u])`)),
  ok('LN3 3 Math but Math.random', rep(`view(data.units).map(u => Math.abs(u.x) + Math.PI)`)),
  ok('LN3 3 Number, String, Boolean, BigInt, Symbol', rep(
    `view(data.units).map(u => [Number(u.x), String(u.x), Boolean(u.x), BigInt(u.x), Symbol(u.name)])`,
  )),
  ok('LN3 3 Object, Array, JSON, Map, Set, RegExp', rep(
    `view(data.units).map(u => [Object.keys(u), Array.from(u.tags), JSON.stringify(u), new Map(), new Set(u.tags), new RegExp(u.name)])`,
  )),
  ok('LN3 3 Intl, URL, Error, TypeError, RangeError, console', rep(
    `view(data.units).map(u => { console.log(u); if (!u.url) throw new Error('a'); if (!u.x) throw new TypeError('b'); if (!u.y) throw new RangeError('c')
      return [new Intl.Collator('fr'), new URL(u.url)] })`,
  )),
  ok('LN3 3 isNaN, isFinite, parseInt, parseFloat and the URI functions', rep(
    `view(data.units).map(u => [isNaN(u.x), isFinite(u.x), parseInt(u.s, 10), parseFloat(u.s), encodeURIComponent(u.s), decodeURIComponent(u.s)])`,
  )),
  ok('LN3 3 Date with an argument, Date.parse, Date.UTC, on a date of the item', rep(
    `view(data.units).map(u => [new Date(u.born.state), Date.parse(u.s), Date.UTC(u.y, 0)])`,
  )),
  ok('LN3 3 Date.parse', rep(`view(data.units).where(u => Date.parse(u.s) > 0)`)),
  ok('LN3 3 Date.UTC', rep(`view(data.units).map(u => Date.UTC(u.y, 0, 1))`)),
  ok('LN2 a followed aggregates function may read anything itself; its g.sum function reads its item', rep(
    `view(data.units).groupBy(u => u.team, sums)`,
    { inside: '  const sums = ({ sum }) => ({ at: Date.now(), t: data.title, hp: sum(u => u.hp) })' },
  )),
  ok('LN3 3 x instanceof Date',rep(`view(data.units).where(u => u.born instanceof Date)`)),
  ok('LN5 a local const function of the transformation called in a view function', rep(
    `view(data.units).map(u => label(u))`, { inside: '  const label = u => u.name' },
  )),
  ok('LN5 a local function declaration of the transformation given to a word', rep(
    `view(data.units).where(alive)`, { inside: '  function alive(u) { return u.hp > 0 }' },
  )),
  ok('LN5 a local function declaration of the transformation called in a view function', rep(
    `view(data.units).map(u => label(u))`, { inside: '  function label(u) { return u.name }' },
  )),
  ok('LN11 orderBy given a member is not a report of this rule', rep(`view(data.units).orderBy(data.sortKey)`)),
  ok('LN3 4 any member or method of the parameters, the locals and the listed globals', rep(
    `view(data.units).map((u, c) => { const s = u.name.toLowerCase(); return [s.localeCompare(c.q), u.tags.includes(c.q), Math.max(...u.n)] })`,
  )),

  ok('LN5 a function of the file called in a view function, and one given to a word', rep(
    `view(data.units).where(alive).map(u => label(u))`,
    { head: `const alive = u => u.hp > 0\nfunction label(u) { return short(u.name) }\nconst short = s => s.slice(0, 3)\n` },
  )),
  ok('LN5 a cycle of functions of the file stops', rep(`view(data.units).where(u => even(u.x))`, {
    head: `function even(n) { return n === 0 || odd(n - 1) }\nfunction odd(n) { return n !== 0 && even(n - 1) }\n`,
  })),
  ok('LN5 a const function of the transformation given to a word', rep(`view(data.units).where(alive)`, {
    inside: `const alive = u => u.hp > 0`,
  })),
  ok('LN5 a global function of LN3 given to a word', rep(`view(data.units).map(u => u.name).where(Boolean)`)),
  ok('LN5 a function of the file that no view function reaches is not judged', rep(`view(data.units).where(u => u.hp)`, {
    head: `let n = 0\nfunction other() { n++; return Date.now() }\n`,
  })),

  ok('LN2 the value of with may read anything', rep(
    `view(data.units).with({ px: data.player.x, now: Date.now(), me: controlStates, w: window.innerWidth }).where((u, c) => u.x < c.px)`,
  )),
  ok('LN2 the collections given to view and to join may read anything', rep(
    `view(window.pick(data)).join('p', data.all[Math.random()], e => e.prefab).map((e, { p }) => p?.name)`,
  )),
  ok('LN2 orderBy with a field name and a direction, and count, are not functions to find', rep(
    `view(data.units).orderBy('name', data.dir),\n    n: view(data.units).where(u => u.hp).count()`,
  )),
  ok('LN2 the aggregates function of groupBy is not a view function', rep(
    `view(data.units).groupBy(u => u.team, g => ({ n: g.count(), at: Date.now(), t: data.title }))`,
  )),
  ok('LN2 a function named view that is not the entry', rep(`view(data.units).where(u => u.x < data.max)`, {
    imports: '',
    head: `const view = x => x\n`,
  })),
  ok('LN2 an import named view from another module is not the entry', rep(`view(data.units).where(u => u.x < data.max)`, {
    imports: "import { view } from 'some-library'\n",
  })),
  ok('LN2 a chain outside setRepresentation that reads its item only', IMPORT + `export const q = data => ({ a: view(data.units).where(u => u.hp) })\n`),
  ok('LN2 a renamed import, functions that read their item only', rep(`v(data.units).where(u => u.hp)`, {
    imports: "import { view as v } from '@warfog/ravioli-next/views'\n",
  })),
  ok('LN2 a namespace import, functions that read their item only', rep(`R.view(data.units).where(u => u.hp)`, {
    imports: "import * as R from '@warfog/projections'\n",
  })),
  ok('LN2 a tagged function that reads its arguments only', `const TAG = '#'\n/** @viewFunction */\nexport function nom(doc) { return TAG + Math.abs(doc.n) }\n`),
  { name: 'LN1 a JavaScript file is read by the same parser', code: rep(`view(data.units).where(u => u.hp)`), filename: 'views.js' },

  ok('LN6 allowGlobals adds to the list', rep(`view(data.units).map(u => window.APP + translate(u))`), [
    { allowGlobals: ['window', 'translate'] },
  ]),

  ok('LN4 same-key-chains: equal texts in two return are one view', IMPORT + `setRepresentation(({ data, controlStates }) => {
  if (controlStates.includes('a')) return { near: view(data.units).where(u => u.hp > 0), t: 1 }
  return { near: view(data.units).where(u => u.hp > 0) }
})
`),
  ok('LN4 same-key-chains: another collection is another shape', rep(
    `data.all ? view(data.units).where(u => u.hp > 0) : view(data.foes).where(u => u.hp > 1)`,
  )),
  ok('LN4 same-key-chains: another direction of orderBy is another shape', rep(
    `data.up ? view(data.units).orderBy('name', 'asc') : view(data.units).orderBy('name', 'desc')`,
  )),
  ok('LN4 same-key-chains: with a with and without it are two shapes', rep(
    `data.all ? view(data.units).where(u => u.hp > 0) : view(data.units).with({ m: 1 }).where((u, c) => u.hp > c.m)`,
  )),
  ok('LN4 same-key-chains: other words are another shape', rep(
    `data.all ? view(data.units).where(u => u.hp > 0) : view(data.units).map(u => u.name)`,
  )),
  ok('LN4 same-key-chains: the same key in two transformations is two views', IMPORT +
    `setRepresentation(({ data }) => ({ near: view(data.units).where(u => u.hp > 0) }))
addRepresentation('b', ({ data }) => ({ near: view(data.units).where(u => u.hp > 1) }))
`),

  ok('LN11 an imported function called is not a report of this rule', rep(`view(data.units).map(u => nomDe(u))`, {
    imports: IMPORT + "import { nomDe } from '@wizar/model'\n",
  })),
  ok('LN11 an imported function given to a word is not a report of this rule', rep(`view(data.units).where(isOpen)`, {
    imports: IMPORT + "import { isOpen } from './open'\n",
  })),
]

// ---------------------------------------------------------------- what is reported (LN4)

const near = (fn: string, opts: Parameters<typeof rep>[1] = {}): string => rep(`view(data.units).where(${fn})`, opts)
const me = { inside: '  const me = data.player' }
const outerMe: Expected[] = [{ id: 'outer-variable', where: 'me.x', word: 'where[0]', ident: 'me', remedy: R_OUTER }]

const invalid: any[] = [
  ...refused('LN4 outer-variable: a const computed above the return', near('u => u.x < me.x', me), outerMe),
  ...refused('LN4 outer-variable: data', near('u => u.x < data.max'), [
    { id: 'outer-variable', where: 'data.max', word: 'where[0]', ident: 'data', remedy: R_OUTER },
  ]),
  ...refused('LN4 outer-variable: controlStates', near(`u => controlStates.includes(u.k)`), [
    { id: 'outer-variable', where: 'controlStates.includes', word: 'where[0]', ident: 'controlStates', remedy: R_OUTER },
  ]),
  ...refused('LN4 one report per reference', near('u => u.x > me.x && u.x < me.x + 9', me), [
    { id: 'outer-variable', where: 'me.x', word: 'where[0]', ident: 'me', remedy: R_OUTER },
    { id: 'outer-variable', where: 'me.x', nth: 1, word: 'where[0]', ident: 'me', remedy: R_OUTER },
  ]),
  ...refused('LN3 the second argument is allowed, the variable around it is not', rep(
    `view(data.units).with({ m: 1 }).where((u, c) => u.x > c.m + me.x)`, me,
  ), [{ id: 'outer-variable', where: 'me.x', ident: 'me', remedy: R_OUTER }]),
  ...refused('LN2 the function of map is judged', rep(`view(data.units).map(u => u.x - data.max)`), [
    { id: 'outer-variable', where: 'data.max', word: 'map[0]', ident: 'data', remedy: R_OUTER },
  ]),
  ...refused('LN2 the function of orderBy is judged', rep(`view(data.units).orderBy(u => u.x - data.max)`), [
    { id: 'outer-variable', where: 'data.max', word: 'orderBy[0]', ident: 'data', remedy: R_OUTER },
  ]),
  ...refused('LN8 an end comes after the stages: orderBy[1]', rep(
    `view(data.units).where(u => u.hp).orderBy(u => u.x - data.max)`,
  ), [{ id: 'outer-variable', where: 'data.max', word: 'orderBy[1]', ident: 'data', remedy: R_OUTER }]),
  ...refused('LN2 the key of a join that reads an outer variable', rep(
    `view(data.entities).join('prefab', data.prefabs, e => e.prefab ?? fallback)`,
    { inside: '  const fallback = data.def' },
  ), [{ id: 'outer-variable', where: 'fallback)', word: 'join[0]', ident: 'fallback', remedy: R_OUTER }]),
  ...refused('LN3 a joined collection read inside a function (JN7)', rep(
    `view(data.entities).map(e => data.prefabs.getById(e.prefab.$ref)?.name)`,
  ), [{ id: 'outer-variable', where: 'data.prefabs', word: 'map[0]', ident: 'data', remedy: R_OUTER }]),
  ...refused('LN2 a renamed import is the entry', rep(`v(data.units).where(u => u.x < data.max)`, {
    imports: "import { view as v } from '@warfog/ravioli-next/views'\n",
  }), [{ id: 'outer-variable', where: 'data.max', ident: 'data', remedy: R_OUTER }]),
  ...refused('LN2 a namespace import is the entry', rep(`R.view(data.units).where(u => u.x < data.max)`, {
    imports: "import * as R from '@warfog/projections'\n",
  }), [{ id: 'outer-variable', where: 'data.max', ident: 'data', remedy: R_OUTER }]),
  ...refused('LN2 a chain outside setRepresentation is judged', IMPORT + `export function q(data) { return { a: view(data.units).where(u => u.x < data.max) } }\n`, [
    { id: 'outer-variable', where: 'data.max', word: 'where[0]', ident: 'data', remedy: R_OUTER },
  ]),

  ...refused('LN4 outer-write: an update of a variable around', rep(`view(data.units).map(u => { total++; return u.x })`, {
    inside: '  let total = 0',
  }), [{ id: 'outer-write', where: 'total++', word: 'map[0]', ident: 'total', remedy: R_WRITE }]),
  ...refused('LN4 outer-write: an assignment of a variable around', rep(`view(data.units).map(u => { last = u.x; return u.x })`, {
    inside: '  let last = 0',
  }), [{ id: 'outer-write', where: 'last = u.x', word: 'map[0]', ident: 'last', remedy: R_WRITE }]),
  ...refused('LN4 outer-write: a member of a const of the module', rep(`view(data.units).map(u => { counter.n++; return u.x })`, {
    head: 'const counter = { n: 0 }\n',
  }), [{ id: 'outer-write', where: 'counter.n++', word: 'map[0]', ident: 'counter', remedy: R_WRITE }]),
  ...refused('LN4 outer-write: a computed member assigned', rep(`view(data.units).map(u => { cache[u.k] = u.x; return u.x })`, {
    head: 'const cache = {}\n',
  }), [{ id: 'outer-write', where: 'cache[u.k]', word: 'map[0]', ident: 'cache', remedy: R_WRITE }]),
  ...refused('LN4 outer-write: a delete', rep(`view(data.units).map(u => { delete cache[u.k]; return u.x })`, {
    head: 'const cache = {}\n',
  }), [{ id: 'outer-write', where: 'delete', lineOnly: true, word: 'map[0]', ident: 'cache', remedy: R_WRITE }]),

  ...refused('LN4 module-variable: a let of the module', near('u => u.x > seuil', { head: 'let seuil = 1\n' }), [
    { id: 'module-variable', where: 'seuil)', word: 'where[0]', ident: 'seuil', remedy: R_MODULE },
  ]),
  ...refused('LN4 module-variable: a var of the module', near('u => u.x > seuil', { head: 'var seuil = 1\n' }), [
    { id: 'module-variable', where: 'seuil)', word: 'where[0]', ident: 'seuil', remedy: R_MODULE },
  ]),

  ...refused('LN4 clock: Date.now()', near('u => u.due < Date.now()'), [
    { id: 'clock', where: 'Date.now', word: 'where[0]', ident: 'Date', remedy: R_CLOCK },
  ]),
  ...refused('LN4 clock: new Date() with no argument', near('u => u.due < new Date().getTime()'), [
    { id: 'clock', where: 'new Date', lineOnly: true, word: 'where[0]', ident: 'Date', remedy: R_CLOCK },
  ]),
  ...refused('LN4 clock: Date() with no argument', near('u => u.s < Date()'), [
    { id: 'clock', where: 'Date()', word: 'where[0]', ident: 'Date', remedy: R_CLOCK },
  ]),
  ...refused('LN4 clock: Date() with an argument, without new', near('u => u.s < Date(u.born.state)'), [
    { id: 'clock', where: 'Date(u', word: 'where[0]', ident: 'Date', remedy: R_CLOCK },
  ]),
  ...refused('LN3 3 any other bare use of Date is a global', near('u => u.kind === Date'), [
    { id: 'global', where: 'Date)', word: 'where[0]', ident: 'Date', remedy: R_GLOBAL },
  ]),
  ...refused('LN3 2 a function of the module reassigned after its declaration', rep(`view(data.units).map(u => label(u))`, {
    head: 'function label(u) { return u.name }\nfunction other(u) { return u.id }\nlabel = other\n',
  }), [{ id: 'module-variable', where: 'label(u))', word: 'map[0]', ident: 'label', remedy: R_MODULE }]),
  ...refused('LN5 a local const function called in a view function is judged', rep(`view(data.units).where(u => late(u))`, {
    inside: '  const late = u => u.due < Date.now()',
  }), [{ id: 'clock', where: 'Date.now', ident: 'Date', remedy: R_CLOCK }]),
  ...refused('LN5 a local function declaration given to a word is judged', rep(`view(data.units).where(late)`, {
    inside: '  function late(u) { return u.due < Date.now() }',
  }), [{ id: 'clock', where: 'Date.now', ident: 'Date', remedy: R_CLOCK }]),
  ...refused('LN2 the key function of groupBy is judged', rep(`view(data.units).groupBy(u => u.x - data.max)`), [
    { id: 'outer-variable', where: 'data.max', word: 'groupBy[0]', ident: 'data', remedy: R_OUTER },
  ]),
  ...refused('LN2 a function given to g.sum is judged, and named by its groupBy', rep(
    `view(data.units).groupBy(u => u.team, g => ({ t: data.title, hp: g.sum(u => u.hp * data.rate) }))`,
  ), [{ id: 'outer-variable', where: 'data.rate', word: 'groupBy[0]', ident: 'data', remedy: R_OUTER }]),
  ...refused('LN2 a function given to a destructured sum is judged', rep(
    `view(data.units).groupBy(u => u.team, ({ sum }) => ({ hp: sum(u => u.hp * data.rate) }))`,
  ), [{ id: 'outer-variable', where: 'data.rate', word: 'groupBy[0]', ident: 'data', remedy: R_OUTER }]),
  ...refused('LN2 an aggregates function that the rule cannot find', rep(
    `view(data.units).groupBy(u => u.team, makeAggregates('hp'))`,
  ), [{ id: 'which-function', where: `makeAggregates('hp')`, word: 'groupBy[0]', remedy: R_WHICH }]),
  ...refused('LN2 the function of sum is judged', rep(`view(data.units).sum(u => u.hp * data.rate)`), [
    { id: 'outer-variable', where: 'data.rate', word: 'sum[0]', ident: 'data', remedy: R_OUTER },
  ]),
  ...refused('LN4 module-variable: a function assigned again, given to a word', rep(`view(data.units).where(alive)`, {
    head: 'function alive(u) { return u.hp }\nfunction other(u) { return u.id }\nalive = other\n',
  }), [{ id: 'module-variable', where: 'alive)', word: 'where[0]', ident: 'alive', remedy: R_MODULE }]),
  ...refused('LN8 with is not counted: the where after it is where[0]', rep(
    `view(data.units).with({ m: 1 }).where((u, c) => u.x > c.m + data.max)`,
  ), [{ id: 'outer-variable', where: 'data.max', word: 'where[0]', ident: 'data', remedy: R_OUTER }]),
  ...refused('LN4 clock: performance.now()',near('u => u.due < performance.now()'), [
    { id: 'clock', where: 'performance', word: 'where[0]', ident: 'performance', remedy: R_CLOCK },
  ]),

  ...refused('LN4 random: Math.random()', near('u => u.x < Math.random()'), [
    { id: 'random', where: 'Math.random', word: 'where[0]', ident: 'Math.random', remedy: R_RANDOM },
  ]),
  ...refused('LN4 random: crypto.getRandomValues', near('u => crypto.getRandomValues(u.bytes)'), [
    { id: 'random', where: 'crypto', word: 'where[0]', ident: 'getRandomValues', remedy: R_RANDOM },
  ]),
  ...refused('LN4 random: crypto.randomUUID', near('u => u.id !== crypto.randomUUID()'), [
    { id: 'random', where: 'crypto', word: 'where[0]', ident: 'randomUUID', remedy: R_RANDOM },
  ]),

  ...['window', 'document', 'globalThis', 'process', 'localStorage', 'navigator', 'somethingElse'].flatMap(name =>
    refused(`LN4 global: ${name}`, near(`u => u.x < ${name}.max`), [
      { id: 'global', where: `${name}.max`, word: 'where[0]', ident: name, remedy: R_GLOBAL },
    ]),
  ),
  ...refused('LN4 global: fetch', rep(`view(data.units).map(u => fetch(u.url))`), [
    { id: 'global', where: 'fetch(', word: 'map[0]', ident: 'fetch', remedy: R_GLOBAL },
  ]),
  ...refused('LN6 allowGlobals adds only what it names', near('u => u.x < window.a + document.b'), [
    { id: 'global', where: 'document', word: 'where[0]', ident: 'document', remedy: R_GLOBAL },
  ], [{ allowGlobals: ['window'] }]),
  ...refused('LN6 allowGlobals does not allow a variable around of the same name', near('u => u.x < window.x', {
    inside: '  const window = data.box',
  }), [{ id: 'outer-variable', where: 'window.x', ident: 'window', remedy: R_OUTER }], [{ allowGlobals: ['window'] }]),

  ...refused('LN4 this', IMPORT + `class A { rows(data) { return { list: view(data.units).where(u => u.x < this.max) } } }\n`, [
    { id: 'this', where: 'this.max', word: 'where[0]', ident: 'this', remedy: R_THIS },
  ]),
  ...refused('LN4 dynamic: eval', near(`u => eval('u.x')`), [
    { id: 'dynamic', where: 'eval', word: 'where[0]', ident: 'eval', remedy: R_DYNAMIC },
  ]),
  ...refused('LN4 dynamic: new Function', near(`u => new Function('return 1')()`), [
    { id: 'dynamic', where: 'new Function', lineOnly: true, word: 'where[0]', ident: 'Function', remedy: R_DYNAMIC },
  ]),

  ...refused('LN4 which-function: a call', near('makeFilter(me)', {
    inside: '  const me = data.player',
    head: 'const makeFilter = p => u => u.x < p.x\n',
  }), [{ id: 'which-function', where: 'makeFilter(me)', word: 'where[0]', remedy: R_WHICH }]),
  ...refused('LN4 which-function: a bind', near('alive.bind(null)', { head: 'const alive = u => u.hp\n' }), [
    { id: 'which-function', where: 'alive.bind', word: 'where[0]', remedy: R_WHICH },
  ]),
  ...refused('LN4 which-function: a conditional', near('data.war ? foe : rival', {
    head: 'const foe = u => u.f\nconst rival = u => u.r\n',
  }), [{ id: 'which-function', where: 'data.war', word: 'where[0]', remedy: R_WHICH }]),
  ...refused('LN4 which-function: a member', near('filters.alive', { head: 'const filters = { alive: u => u.hp }\n' }), [
    { id: 'which-function', where: 'filters.alive)', word: 'where[0]', remedy: R_WHICH },
  ]),
  ...refused('LN4 which-function: a parameter', IMPORT + `function q(data, keep) { return { a: view(data.units).where(keep) } }\n`, [
    { id: 'which-function', where: 'keep) }', word: 'where[0]', remedy: R_WHICH },
  ]),
  ...refused('LN4 which-function: the key of a join', rep(`view(data.entities).join('p', data.prefabs, makeKey('a'))`), [
    { id: 'which-function', where: `makeKey('a')`, word: 'join[0]', remedy: R_WHICH },
  ]),

  // LN5
  ...refused('LN5 a read two calls deep in the file', rep(`view(data.units).map(u => label(u))`, {
    head: 'let unit = "hp"\nfunction label(u) { return short(u) }\nconst short = u => u.name + unit\n',
  }), [{ id: 'module-variable', where: 'unit\n', ident: 'unit', remedy: R_MODULE }]),
  ...refused('LN5 a function of the file given to a word is judged where it is declared', rep(
    `view(data.units).where(late)`,
    { head: 'function late(u) { return u.due < Date.now() }\n' },
  ), [{ id: 'clock', where: 'Date.now', ident: 'Date', remedy: R_CLOCK }]),
  ...refused('LN5 a function of the file used by two words is judged once', rep(
    `view(data.units).where(u => late(u)).map(u => late(u))`,
    { head: 'function late(u) { return u.due < Date.now() }\n' },
  ), [{ id: 'clock', where: 'Date.now', ident: 'Date', remedy: R_CLOCK }]),
  ...refused('LN5 a const function of the transformation that reads a variable around', rep(`view(data.units).where(close)`, {
    inside: '  const me = data.player\n  const close = u => u.x < me.x',
  }), [{ id: 'outer-variable', where: 'me.x', ident: 'me', remedy: R_OUTER }]),

  // LN2, the tag
  ...refused('LN2 a tagged function that reads a let of its module', `let locale = 'fr'\n/** @viewFunction */\nexport function nom(doc) { return doc[locale] }\n`, [
    { id: 'module-variable', where: 'locale]', ident: 'locale', remedy: R_MODULE },
  ]),
  ...refused('LN2 a tagged const arrow is judged', `/** @viewFunction */\nexport const age = doc => Date.now() - doc.born\n`, [
    { id: 'clock', where: 'Date.now', ident: 'Date', remedy: R_CLOCK },
  ]),
  ...refused('LN2 a tagged function that a view function calls is judged once', rep(`view(data.units).map(u => age(u))`, {
    head: '/** @viewFunction */\nfunction age(u) { return Date.now() - u.born }\n',
  }), [{ id: 'clock', where: 'Date.now', ident: 'Date', remedy: R_CLOCK }]),
]

// ---------------------------------------------------------------- two chains, one key (LN4, same-key-chains)

const sameKey = (name: string, body: string): any[] => {
  const code = IMPORT + `setRepresentation(({ data, controlStates }) => {\n${body}\n})\n`
  return [
    { name: `LN4 same-key-chains: ${name} [id]`, code, errors: [{ messageId: 'same-key-chains' }] },
    { name: `LN4 same-key-chains: ${name} [message]`, code, errors: [{ message: holds(['near'], R_SAME) }] },
  ]
}
const A = 'view(data.units).where(u => u.hp > 0)'
const B = 'view(data.units).where(u => u.hp > 9)'

invalid.push(
  ...sameKey('the two branches of a conditional expression', `  return { near: controlStates.includes('a') ? ${A} : ${B} }`),
  ...sameKey('an if and its else', `  if (data.a) { return { near: ${A} } } else { return { near: ${B} } }`),
  ...sameKey('two cases of a switch', `  switch (data.k) {\n    case 1: return { near: ${A} }\n    default: return { near: ${B} }\n  }`),
  ...sameKey('two return', `  if (data.a) return { near: ${A} }\n  return { near: ${B} }`),
)

// ---------------------------------------------------------------- the pass on the review of the code (LN12)

const R_WRITTEN = 'Keep that content in the model, or pass what you read with `.with({ … })`.'
const chainOn = (chain: string, head: string): string => rep(chain, { head })

const counterHead = 'const counter = { n: 0 }\n'
const cacheHead = 'const cache = {}\nexport function remember(k, v) { cache[k] = v }\n'
const listHead = "const LIST = ['a']\nexport const add = x => { LIST.push(x) }\n"
const pickHead = 'function pick(m, u) { return m.random() * u.x }\n'
const pickChain = 'view(data.units).map(u => pick(Math, u))'
const allowMath = [{ allowGlobals: ['Math'] }]

invalid.push(
  ...refused('LN4 H1 outer-write: Object.assign on a const of the module', chainOn(
    'view(data.units).map(u => { Object.assign(counter, { n: u.x }); return u.x })', counterHead,
  ), [{ id: 'outer-write', where: 'counter, {', word: 'map[0]', ident: 'counter', remedy: R_WRITE }]),
  ...refused('LN4 H2-1 written-content: a cache filled by a function of the file', chainOn(
    'view(data.units).map(u => cache[u.k])', cacheHead,
  ), [{ id: 'written-content', where: 'cache[u.k]', word: 'map[0]', ident: 'cache', more: ['line 3'], remedy: R_WRITTEN }]),
  ...refused('LN4 H2-2 written-content: a list pushed to, a member read', chainOn(
    'view(data.units).where(u => u.kind === LIST[0])', listHead,
  ), [{ id: 'written-content', where: 'LIST[0]', word: 'where[0]', ident: 'LIST', remedy: R_WRITTEN }]),
  ...refused('LN4 H2-3 written-content: the const used whole', chainOn(
    'view(data.units).where(u => new Set(LIST).has(u.kind))', listHead,
  ), [{ id: 'written-content', where: 'LIST)', word: 'where[0]', ident: 'LIST', remedy: R_WRITTEN }]),
  ...refused('LN4 H2-4 written-content: filled by Object.assign', chainOn(
    'view(data.units).map(u => cache[u.k])', 'const cache = {}\nexport function fill(all) { Object.assign(cache, all) }\n',
  ), [{ id: 'written-content', where: 'cache[u.k]', word: 'map[0]', ident: 'cache', remedy: R_WRITTEN }]),
  ...refused('LN5 H5 clock: a function of the file handed to a method is followed', chainOn(
    'view(data.units).map(u => u.tags.filter(late))', 'function late(t) { return t.due < Date.now() }\n',
  ), [{ id: 'clock', where: 'Date.now', ident: 'Date', remedy: R_CLOCK }]),
  ...refused('LN3 M1-1 global: Math kept in a variable', near('u => { const m = Math; return u.x < m.random() }'), [
    { id: 'global', where: 'Math;', word: 'where[0]', ident: 'Math', remedy: R_GLOBAL },
  ]),
  ...refused('LN3 M1-2 global: Math handed to a function', chainOn(pickChain, pickHead), [
    { id: 'global', where: 'Math,', word: 'map[0]', ident: 'Math', remedy: R_GLOBAL },
  ]),
  ...refused('LN3 M1-3 global: a computed member of Math', near('u => Math[u.fn](u.x) > 0'), [
    { id: 'global', where: 'Math[', word: 'where[0]', ident: 'Math', remedy: R_GLOBAL },
  ]),
  ...refused('LN4 M1-4 random: random taken from Math by name', near('u => { const { random } = Math; return u.x < random() }'), [
    { id: 'random', where: 'Math;', word: 'where[0]', ident: 'Math.random', remedy: R_RANDOM },
  ]),
  ...refused('LN4 M1-5 random: allowGlobals Math does not allow Math.random', near('u => u.x < Math.random()'), [
    { id: 'random', where: 'Math.random', word: 'where[0]', ident: 'Math.random', remedy: R_RANDOM },
  ], allowMath),
  ...refused('LN4 L1 outer-variable: the arguments of a function around', IMPORT +
    'export function q(data) { return { a: view(data.units).where(u => u.x < arguments[0].max) } }\n', [
    { id: 'outer-variable', where: 'arguments[0]', word: 'where[0]', ident: 'arguments', remedy: R_OUTER },
  ]),
  ...refused('LN4 L2-1 which-function: a parameter of the aggregates with a default', rep(
    'view(data.units).groupBy(u => u.team, ({ sum: s = null }) => ({ hp: s(u => u.hp * data.rate) }))',
  ), [{ id: 'which-function', where: 'sum: s', lineOnly: true, word: 'groupBy[0]', remedy: R_WHICH }]),
  ...refused('LN4 L2-2 which-function: a parameter of the aggregates with a computed key', rep(
    "view(data.units).groupBy(u => u.team, ({ ['sum']: s }) => ({ hp: s(u => u.hp * data.rate) }))",
  ), [{ id: 'which-function', where: "['sum']", lineOnly: true, word: 'groupBy[0]', remedy: R_WHICH }]),
  ...refused('LN4 L7 clock: new Date with a spread first argument', near('u => u.at < new Date(...u.parts).getTime()'), [
    { id: 'clock', where: 'new Date', lineOnly: true, word: 'where[0]', ident: 'Date', remedy: R_CLOCK },
  ]),
)

// a quoted key in a destructuring names the same member
invalid.push(
  ...refused('LN4 random: random taken from Math by a quoted key', near("u => { const { 'random': r } = Math; return u.x < r() }"), [
    { id: 'random', where: 'Math;', word: 'where[0]', ident: 'Math.random', remedy: R_RANDOM },
  ]),
  ...refused('LN2 a function given to a sum destructured by a quoted key is judged', rep(
    "view(data.units).groupBy(u => u.team, ({ 'sum': s }) => ({ hp: s(u => u.hp * data.rate) }))",
  ), [{ id: 'outer-variable', where: 'data.rate', word: 'groupBy[0]', ident: 'data', remedy: R_OUTER }]),
)

valid.push(
  ok('LN4 H1-v4Object.assign on a new object and on a local one', chainOn(
    'view(data.units).map(u => { const row = Object.assign({}, DEFAULTS, u); Object.assign(row, { k: 1 }); return row })',
    'const DEFAULTS = { k: 0 }\n',
  )),
  ok('LN3 M1-v1 members of Math taken by name', near('u => { const { abs, max } = Math; return max(abs(u.x), 1) > 2 }')),
  ok('LN6 M1-v2 allowGlobals Math allows Math handed to a function', chainOn(pickChain, pickHead), allowMath),
  ok(
    'LN2 M2-v a namespace used whole: the chain is not read by this rule',
    "import * as R from '@warfog/ravioli-next/views'\nconst P = R\nexport const q = data => ({ a: P.view(data.units).where(u => u.x < data.max) })\n",
  ),
  ok('LN3 L1-v the arguments of the view function itself', near('function (u) { return arguments.length > 0 && u.hp > 0 }')),
  ok('LN2 L2-v a renamed sum of the aggregates is read', rep(
    'view(data.units).groupBy(u => u.team, ({ sum: total, count }) => ({ hp: total(u => u.hp), n: count() }))',
  )),
  ok('LN11 L4-v a member of an import given to a word is not which-function', rep('view(data.units).where(_.isEmpty)', {
    imports: IMPORT + "import _ from 'lodash'\n",
  })),
  ok('LN4 L7-v new Date with a spread after its first argument', near('u => u.at < new Date(u.y, ...u.rest).getTime()')),
)

// ---------------------------------------------------------------- the fourth argument of join (VIEWS-JOIN, JK10)

valid.push(
  ok('JK10 LN2 a by that reads its record', rep(
    `view(data.entities)
      .join('prefab', data.prefabs, e => e.doc.prefab, p => p._id)
      .map((e, { prefab }) => ({ nom: e.doc.nom, prefab: prefab?.doc.nom ?? 'prefab introuvable' }))`,
  )),
  ok('LN3 a by that reads a plain const of the module and a listed global; undefined as the fourth argument', rep(
    `view(data.entities).join('a', data.prefabs, e => e.k, p => PREFIX + String(p.code)).join('b', data.prefabs, e => e.k, undefined)`,
    { head: "const PREFIX = 'x'\n" },
  )),
  ok('LN5 a function declared at the top level, given as the fourth argument, is followed', rep(
    `view(data.entities).join('p', data.prefabs, e => e.k, textOf)`,
    { head: 'function textOf(p) { return p._id }\n' },
  )),
  ok('LN4 same-key-chains: a join with a fourth argument and the same join without are two shapes', rep(
    `data.all ? view(data.units).join('p', data.prefabs, e => e.p, p => p._id) : view(data.units).join('p', data.prefabs, e => e.p)`,
  )),
)

invalid.push(
  ...refused('JK10 a by that reads a variable of the transformation', rep(
    `view(data.entities).join('p', data.prefabs, e => e.k, p => p._id + suffix)`, { inside: '  const suffix = data.suffix' },
  ), [{ id: 'outer-variable', where: 'suffix)', word: 'join[0]', ident: 'suffix', remedy: R_OUTER }]),
  ...refused('JN7 a by that reads the joined collection through the closure', rep(
    `view(data.entities).join('p', data.prefabs, e => e.k, p => (data.prefabs.length > 1 ? p._id : null))`,
  ), [{ id: 'outer-variable', where: 'data.prefabs.length', word: 'join[0]', ident: 'data', remedy: R_OUTER }]),
  ...refused('LN4 which-function: the fourth argument of a join', rep(
    `view(data.entities).join('p', data.prefabs, e => e.k, makeBy('a'))`,
  ), [{ id: 'which-function', where: `makeBy('a')`, word: 'join[0]', remedy: R_WHICH }]),
  ...refused('LN5 a followed function given as a by that reads the clock', rep(
    `view(data.entities).join('p', data.prefabs, e => e.k, stamped)`,
    { head: 'function stamped(p) { return p._id + Date.now() }\n' },
  ), [{ id: 'clock', where: 'Date.now', word: 'join[0]', ident: 'Date', remedy: R_CLOCK }]),
  ...sameKey('two chains that differ by their by alone',
    `  return { near: data.a ? view(data.units).join('p', data.prefabs, e => e.p, p => p._id) : view(data.units).join('p', data.prefabs, e => e.p, p => p.name) }`),
)

ruleTester().run('pure-view-function', plugin.rules['pure-view-function'], { valid, invalid })

// Accepted by both rules.
describe('pure-view-function, accepted by both rules (LN12)', () => {
  const accepted: [string, string][] = [
    ['LN3 H1-v1 a const of unknown content used as a plain value', chainOn(
      "view(data.units).where(u => u.hp > MAX && u.at < TODAY && typeof BASE === 'string' && (FLAG ? u.a : u.b) && (FLAG && u.c) && (MAX ?? 5) > u.hp).map(u => `${BASE}/${u.id}`)",
      'const MAX = compute()\nconst TODAY = new Date()\nconst BASE = load()\nconst FLAG = load()\n',
    )],
    ['LN3 H1-v2 plain values used whole', chainOn(
      'view(data.units).map(u => [Math.max(u.x, MIN), clamp(u.x, MAX), u.name.startsWith(KEY), u.tags.slice(N), HALF, { max: MAX }])',
      'const MIN = -1\nconst MAX = 2 * 60\nconst KEY = `a${MIN}`\nconst N = Number(load())\nconst HALF = Math.floor(MAX / 2)\nfunction clamp(x, m) { return x > m ? m : x }\n',
    )],
    ['LN3 H1-v3 a literal used whole', chainOn(
      'view(data.units).map(u => [Object.keys(LABELS), new Set(KINDS), [...KINDS], u.kind in LABELS, pick(u, KINDS), { tags: KINDS }])',
      "const LABELS = { a: 'A' }\nconst KINDS = ['a']\nfunction pick(u, ks) { return ks.length + u.x }\n",
    )],
    ['LN4 H2-v1 a write at the top level of the module does not count', chainOn(
      'view(data.units).map(u => LABELS[u.type])',
      "const LABELS = {}\nLABELS.a = 'A'\nfor (const k of ['b']) LABELS[k] = k\n",
    )],
    ['LN4 H2-v2 a method that writes nothing, called elsewhere', chainOn(
      'view(data.units).where(u => u.kind === LIST[0])',
      "const LIST = ['a']\nexport const size = () => LIST.map(x => x).length\n",
    )],
    ['LN3 L3-v import.meta is read freely', near('u => u.mode === import.meta.env.MODE')],
    ['LN4 L5-v1 typeof in a type position is not a read', rep('view(data.units).map((u: typeof proto) => u.x)', {
      inside: '  const proto = data.units[0]',
    })],
    ['LN4 L5-v2 typeof of a member in a type position is not a read', rep(
      'view(data.units).map((u: typeof proto.sub) => u.x)', { inside: '  const proto = data.units[0]' },
    )],
  ]
  it.each(accepted)('%s', (_name, code) => {
    expect(lint(code)).toEqual([])
  })

  it('LN4 H2-5 one message in all: written-content, with no const-member beside it', () => {
    const code = chainOn(
      'view(data.units).map(u => seen.get(u.id))',
      'const seen = new Map()\nexport function note(k, v) { seen.set(k, v) }\n',
    )
    const p = at(code, 'seen.get')
    expect(lint(code).map(m => [m.ruleId, m.messageId, m.line, m.column])).toEqual([
      [PURE, 'written-content', p.line, p.column],
    ])
  })
})

// ---------------------------------------------------------------- the whole messages, the examples, the config

describe('pure-view-function, whole', () => {
  const only = (code: string): any[] => lint(code).filter(m => m.ruleId === PURE)

  it('LN8 outer-variable: the whole message, word for word', () => {
    const code = near('u => Math.abs(u.x - me.x) < 50', me)
    expect(only(code).map(m => m.message)).toEqual([
      '`where[0]` reads `me`, a variable of the function around it. A row is computed again only when its own item ' +
        'changes, so this list will keep showing rows chosen with an old value of `me`. Pass the value with ' +
        '`.with({ … })` and read it from the second argument; if it is an object of another collection, use `.join(…)`.',
    ])
  })

  it('LN8 clock: the whole message, word for word', () => {
    const code = rep(`view(data.units).where(u => u.hp).map(u => ({ seen: Date.now() }))`)
    expect(only(code).map(m => m.message)).toEqual([
      '`map[1]` reads the clock (`Date.now()`). A row is computed again only when its own item changes, so the time ' +
        'shown will be the time of that change, not the present one. Pass the time with `.with({ now })`.',
    ])
  })

  it('LN8 the index of a where that follows a join', () => {
    const code = rep(`view(data.entities).join('p', data.prefabs, e => e.prefab).where(e => e.x < data.max)`)
    const messages = only(code).map(m => m.message)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('`where[1]` reads `data`')
  })

  it('LN8 the by of a second join is join[1], and a where after a join with a by is where[1]', () => {
    const second = only(rep(
      `view(data.entities).join('a', data.prefabs, e => e.k, p => p._id).join('b', data.prefabs, e => e.k, p => p._id + data.x)`,
    )).map(m => m.message)
    expect(second).toHaveLength(1)
    expect(second[0]).toContain('`join[1]` reads `data`')
    const after = only(rep(
      `view(data.entities).join('a', data.prefabs, e => e.k, p => p._id).where(e => e.x < data.max)`,
    )).map(m => m.message)
    expect(after).toHaveLength(1)
    expect(after[0]).toContain('`where[1]` reads `data`')
  })

  it('LN8 no message holds a word of the engine', () => {
    for (const rule of ['pure-view-function', 'unverified-view-function']) {
      const messages: string[] = Object.values(plugin.rules[rule].meta.messages)
      expect(messages.length).toBeGreaterThan(0)
      for (const message of messages) expect(message).not.toMatch(/\b(flush|fold|closure)/i)
    }
  })

  it('LN3 the accepted example of the contract gives no report of either rule', () => {
    const code =
      IMPORT +
      `const MIN_HP = 1
const label = (u: { name: string; hp: number }) => \`\${u.name} (\${u.hp})\`

setRepresentation(({ data }) => ({
  near: view(data.units)
    .with({ px: data.player.x, py: data.player.y })
    .where((u, c) => u.hp >= MIN_HP && Math.abs(u.x - c.px) < 50 && Math.abs(u.y - c.py) < 50)
    .map(u => ({ label: label(u), hp: u.hp })),
}))
`
    expect(lint(code)).toEqual([])
  })

  it('LN4 LN11 the refused example of the contract: three errors and one warning', () => {
    const code =
      IMPORT +
      `import { nomDe } from '@wizar/model'

setRepresentation(({ data, controlStates }) => {
  const me = data.player
  return {
    near: view(data.units)
      .where(u => Math.abs(u.x - me.x) < 50)
      .map(u => ({ name: nomDe(u), seen: Date.now() })),
    foes: view(data.units).where(controlStates.includes('war') ? isFoe : isRival),
  }
})
`
    const found = lint(code)
      .map(m => [m.ruleId, m.messageId, m.severity, m.line])
      .sort((a, b) => a[3] - b[3] || String(a[1]).localeCompare(String(b[1])))
    expect(found).toEqual([
      [PURE, 'outer-variable', 2, at(code, 'me.x').line],
      [PURE, 'clock', 2, at(code, 'Date.now').line],
      [UNVERIFIED, 'imported-call', 1, at(code, 'nomDe(u)').line],
      [PURE, 'which-function', 2, at(code, "controlStates.includes").line],
    ])
  })

  it('LN6 the comment of ESLint, with its reason, silences a report', () => {
    const code = rep(
      `view(data.units)
      // eslint-disable-next-line ${PURE} -- the maximum never changes
      .where(u => u.x < data.max)`,
    )
    expect(lint(code)).toEqual([])
  })

  it('LN6 the tag @viewFunction silences nothing', () => {
    const code = near('u => late(u)', { head: '/** @viewFunction */\nfunction late(u) { return u.due < Date.now() }\n' })
    expect(only(code).map(m => m.messageId)).toEqual(['clock'])
  })
})
