// `VIEWS-LINT.md`: the rule `@warfog/ravioli/unverified-view-function`, and the limits of `LN7`.
import { IMPORT, UNVERIFIED, at, holds, lint, plugin, rep, ruleTester } from './support'

const imports = (line: string): { imports: string } => ({ imports: IMPORT + line + '\n' })
const MODEL = imports("import { nomDe } from '@wizar/model'")
const verified = [{ verified: { '@wizar/model': ['nomDe'] } }]

const ok = (name: string, code: string, options?: unknown[]): any =>
  options ? { name, code, options } : { name, code }

type Expected = { id: string; where: string; nth?: number; parts?: string[] }
/** The id and the line; a second case for the names in the message, when given. */
function reported(name: string, code: string, expected: Expected[], options?: unknown[], filename?: string): any[] {
  const extra = { ...(options ? { options } : {}), ...(filename ? { filename } : {}) }
  const cases: any[] = [
    {
      name: `${name} [id, position]`,
      code,
      ...extra,
      errors: expected.map(e => ({ messageId: e.id, line: at(code, e.where, e.nth).line })),
    },
  ]
  if (expected.every(e => e.parts))
    cases.push({
      name: `${name} [message]`,
      code,
      ...extra,
      errors: expected.map(e => ({ message: holds(e.parts as string[]) })),
    })
  return cases
}

const invalid: any[] = [
  ...reported('LN11 imported-call: a named import', rep(`view(data.units).map(u => nomDe(u))`, MODEL), [
    { id: 'imported-call', where: 'nomDe(u)', parts: ['map[0]', 'nomDe', '@wizar/model'] },
  ]),
  ...reported('LN11 imported-call: a default import called', rep(`view(data.units).map(u => format(u.at))`, imports("import format from './format'")), [
    { id: 'imported-call', where: 'format(u', parts: ['map[0]', 'format', './format'] },
  ]),
  ...reported('LN11 imported-call: a member of a namespace import', rep(`view(data.units).map(u => dates.age(u.at))`, imports("import * as dates from './dates'")), [
    { id: 'imported-call', where: 'dates.age', parts: ['map[0]', 'age', './dates'] },
  ]),
  ...reported('LN11 imported-call: a member of a default import', rep(`view(data.units).map(u => _.sortBy(u.tags))`, imports("import _ from 'lodash'")), [
    { id: 'imported-call', where: '_.sortBy', parts: ['map[0]', 'sortBy', 'lodash'] },
  ]),
  ...reported('LN11 imported-call: in a function of the file that a view function calls', rep(`view(data.units).map(u => label(u))`, {
    ...MODEL,
    head: 'function label(u) { return nomDe(u) }\n',
  }), [{ id: 'imported-call', where: 'nomDe(u)', parts: ['nomDe', '@wizar/model'] }]),
  ...reported('LN11 imported-call: two calls of one name, two reports', rep(`view(data.units).map(u => [nomDe(u),\n nomDe(u.boss)])`, MODEL), [
    { id: 'imported-call', where: 'nomDe(u)' },
    { id: 'imported-call', where: 'nomDe(u.boss)' },
  ]),
  ...reported('LN11 imported-call: in the key of a join (JN7)', rep(`view(data.entities).join('p', data.prefabs, e => nomDe(e))`, MODEL), [
    { id: 'imported-call', where: 'nomDe(e)', parts: ['join[0]', 'nomDe'] },
  ]),
  ...reported('LN11 imported-call: a helper listed for another module is still reported', rep(`view(data.units).map(u => nomDe(u))`, imports("import { nomDe } from './other'")), [
    { id: 'imported-call', where: 'nomDe(u)', parts: ['nomDe', './other'] },
  ], verified),
  ...reported('LN11 imported-call: another name of a listed module is still reported', rep(`view(data.units).map(u => positionLue(u))`, imports("import { positionLue } from '@wizar/model'")), [
    { id: 'imported-call', where: 'positionLue(u)' },
  ], verified),

  ...reported('LN11 imported-word: a named import given to where', rep(`view(data.units).where(isOpen)`, imports("import { isOpen } from './open'")), [
    { id: 'imported-word', where: 'isOpen)', parts: ['where[0]', 'isOpen', './open'] },
  ]),
  ...reported('LN11 imported-word: a default import given as the key of a join', rep(`view(data.entities).join('p', data.prefabs, prefabOf)`, imports("import prefabOf from './keys'")), [
    { id: 'imported-word', where: 'prefabOf)', parts: ['join[0]', 'prefabOf'] },
  ]),

  ...reported('LN11 const-member: a method of a const of the module', rep(`view(data.units).map(u => cache.get(u.k))`, { head: 'const cache = new Map()\n' }), [
    { id: 'const-member', where: 'cache.get', parts: ['map[0]', 'cache'] },
  ]),
  ...reported('LN11 const-member: a comparator kept in a const', rep(`view(data.units).where(u => francais.compare(u.name, 'm') < 0)`, { head: "const francais = new Intl.Collator('fr')\n" }), [
    { id: 'const-member', where: 'francais.compare', parts: ['where[0]', 'francais'] },
  ]),
  ...reported('LN11 const-member: a method called on a literal const', rep(`view(data.units).where(u => KINDS.includes(u.kind))`, { head: "const KINDS = ['a']\n" }), [
    { id: 'const-member', where: 'KINDS.includes', parts: ['where[0]', 'KINDS'] },
  ]),
  ...reported('LN11 const-member: a member read of a const whose initialiser is not a literal', rep(`view(data.units).where(u => u.x < LIMITS.max)`, { head: 'const LIMITS = buildLimits()\n' }), [
    { id: 'const-member', where: 'LIMITS.max', parts: ['where[0]', 'LIMITS'] },
  ]),

  ...reported('LN11 const-member: a const made with new is not a literal', rep(`view(data.units).where(u => u.x < LIMITS.max)`, { head: 'const LIMITS = new Limits()\n' }), [
    { id: 'const-member', where: 'LIMITS.max', parts: ['where[0]', 'LIMITS'] },
  ]),
  ...reported('LN11 const-member: a frozen object is not a literal', rep(`view(data.units).where(u => u.x < LIMITS.max)`, { head: 'const LIMITS = Object.freeze({ max: 3 })\n' }), [
    { id: 'const-member', where: 'LIMITS.max', parts: ['where[0]', 'LIMITS'] },
  ]),

  ...reported('LN11 const-member: a method of a const that holds a regex literal', rep(`view(data.units).where(u => RE.test(u.name))`, { head: 'const RE = /a/g\n' }), [
    { id: 'const-member', where: 'RE.test', parts: ['where[0]', 'RE'] },
  ]),
  ...reported('LN11 const-member: a member read of a const that holds a regex literal, not an object or array literal', rep(`view(data.units).map(u => RE.source)`, { head: 'const RE = /a/g\n' }), [
    { id: 'const-member', where: 'RE.source', parts: ['map[0]', 'RE'] },
  ]),

  ...reported('LN11 unknown-order-key:orderBy given what may be a field name or a function', rep(`view(data.units).orderBy(data.sortKey)`), [
    { id: 'unknown-order-key', where: 'data.sortKey', parts: ['orderBy[0]', 'sortKey'] },
  ]),

  ...reported('LN11 chain-escapes: kept in a variable and continued',rep(`base.where(u => u.hp)`, { inside: '  const base = view(data.units)' }), [
    { id: 'chain-escapes', where: 'view(data.units)' },
  ]),
  ...reported('LN11 chain-escapes: given to a function', rep(`sorted(view(data.units).where(u => u.hp))`, { head: "const sorted = q => q.orderBy('name')\n" }), [
    { id: 'chain-escapes', where: 'view(data.units)' },
  ]),
  ...reported('LN11 chain-escapes: returned by a helper', rep(`alive(data.units).orderBy('name')`, { head: 'function alive(units) { return view(units).where(u => u.hp) }\n' }), [
    { id: 'chain-escapes', where: 'view(units)' },
  ]),

  ...reported('LN11 entry-renamed: kept under another name', IMPORT + 'const v = view\n', [
    { id: 'entry-renamed', where: 'view\n', nth: 0 },
  ]),
  ...reported('LN11 entry-renamed: put in an array', IMPORT + 'export const words = [view]\n', [
    { id: 'entry-renamed', where: 'view]' },
  ]),
  ...reported('LN11 entry-renamed: the member of a namespace import', "import * as R from '@warfog/ravioli-next/views'\nconst v = R.view\n", [
    { id: 'entry-renamed', where: 'R.view' },
  ]),
]

const valid: any[] = [
  ok('LN11 a method of the item, of the context and of a joined object', rep(
    `view(data.entities).with({ q: 'a' }).join('prefab', data.prefabs, e => e.prefab)
      .where((e, c) => e.name.toLowerCase().includes(c.q.trim()) && c.prefab?.tags.includes(c.q) !== false)
      .map((e, { prefab }) => prefab?.name.toUpperCase())`,
  )),
  ok('LN11 the globals of LN3 and their members', rep(`view(data.units).map(u => [Math.round(u.x), String(u.x), JSON.stringify(u), Object.keys(u)])`)),
  ok('LN11 a function of the same file', rep(`view(data.units).where(alive).map(u => label(u))`, {
    head: 'const alive = u => u.hp > 0\nfunction label(u) { return u.name }\n',
  })),
  ok('LN11 an imported table read', rep(`view(data.units).map(u => typeLabels[u.type])`, imports("import { typeLabels } from './labels'"))),
  ok('LN11 a name listed in verified for its module', rep(`view(data.units).map(u => nomDe(u))`, MODEL), verified),
  ok('LN11 a listed name given as a word', rep(`view(data.units).map(nomDe)`, MODEL), verified),
  ok('LN11 an import called in the value of with', rep(`view(data.units).with({ n: nomDe(data.player) }).where((u, c) => u.n !== c.n)`, MODEL)),
  ok('LN11 an import called in the collections of view and join', rep(
    `view(pick(data)).join('p', pick(data.prefabs), e => e.prefab)`,
    imports("import { pick } from './pick'"),
  )),
  ok('LN11 an import called outside any view function', rep(`view(data.units).where(u => u.hp),\n    other: nomDe(data.player)`, MODEL)),
  ok('LN11 a member read of a literal const', rep(`view(data.units).where(u => u.x < LIMITS.max && u.k !== KINDS[0])`, {
    head: "const LIMITS = { max: 3 }\nconst KINDS = ['a']\n",
  })),
  ok('LN11 a member read of a literal through as, as const and satisfies', rep(`view(data.units).where(u => u.x < A.max && u.x < B.max && u.k !== C[0] && u.x < D.max)`, {
    head: "type L = { max: number }\nconst A = { max: 3 } as L\nconst B = { max: 3 } as const\nconst C = ['a'] as const\nconst D = { max: 3 } satisfies L\n",
  })),
]

// ---------------------------------------------------------------- the pass on the review of the code (LN12)

const chainOn = (chain: string, head: string): string => rep(chain, { head })
const onRegistry = (chain: string): string => chainOn(chain, 'const registry = new Map()\n')
const TAGS = imports("import { formatTag } from './tags'")
const LODASH = imports("import _ from 'lodash'")
const H5_1 = rep('view(data.units).map(u => u.tags.map(formatTag))', TAGS)
const L4_1 = rep('view(data.units).where(_.isEmpty)', LODASH)
const M2_3 =
  "export async function q(data) {\n  const { view } = await import('@warfog/ravioli-next/views')\n  return view(data.units).where(u => u.x < data.max)\n}\n"
const M2_4 = "const R = require('@warfog/projections')\nexports.q = data => ({ a: R.view(data.units).where(u => u.x < data.max) })\n"

invalid.push(
  ...reported('LN11 H1-1 const-member: a set given to a function', chainOn(
    'view(data.units).where(u => has(seen, u.id))', 'const seen = new Set()\nfunction has(s, k) { return s.has(k) }\n',
  ), [{ id: 'const-member', where: 'seen,', parts: ['where[0]', 'seen'] }]),
  ...reported('LN11 H1-2 const-member: given to Array.from', onRegistry('view(data.units).map(u => Array.from(registry).length + u.x)'), [
    { id: 'const-member', where: 'registry)', parts: ['map[0]', 'registry'] },
  ]),
  ...reported('LN11 H1-3 const-member: spread', onRegistry('view(data.units).map(u => [...registry].length + u.x)'), [
    { id: 'const-member', where: 'registry]' },
  ]),
  ...reported('LN11 H1-4 const-member: iterated', onRegistry(
    'view(data.units).map(u => { let n = 0; for (const k of registry) n += 1; return n + u.x })',
  ), [{ id: 'const-member', where: 'registry)' }]),
  ...reported('LN11 H1-5 const-member: the right side of in', onRegistry('view(data.units).where(u => u.id in registry)'), [
    { id: 'const-member', where: 'registry)' },
  ]),
  ...reported('LN11 H1-6 const-member: put in a row', onRegistry('view(data.units).map(u => ({ id: u.id, all: registry }))'), [
    { id: 'const-member', where: 'registry }' },
  ]),
  ...reported('LN11 H1-7 const-member: kept in a variable, one report in all', onRegistry(
    'view(data.units).map(u => { const r = registry; return r.size + u.x })',
  ), [{ id: 'const-member', where: 'registry;' }]),
  ...reported('LN11 H1-8 const-member: handed to a method', chainOn(
    'view(data.units).map(u => u.tags.map(fmt))', 'const fmt = makeFormatter()\n',
  ), [{ id: 'const-member', where: 'fmt)', parts: ['map[0]', 'fmt'] }]),

  ...reported('LN11 H5-1 imported-call: an imported function handed to map', H5_1, [
    { id: 'imported-call', where: 'formatTag)', parts: ['map[0]', 'formatTag', './tags'] },
  ]),
  ...reported('LN11 H5-2 imported-call: an imported comparator handed to sort', rep(
    'view(data.units).map(u => [...u.tags].sort(byName))', imports("import { byName } from './sort'"),
  ), [{ id: 'imported-call', where: 'byName)', parts: ['map[0]', 'byName', './sort'] }]),
  ...reported('LN11 H5-3 imported-call: a member of a default import handed to map', rep(
    'view(data.units).map(u => u.tags.map(_.capitalize))', LODASH,
  ), [{ id: 'imported-call', where: '_.capitalize', parts: ['map[0]', 'capitalize', 'lodash'] }]),

  ...reported('LN11 L4-1 imported-word: a member of a default import given to where', L4_1, [
    { id: 'imported-word', where: '_.isEmpty', parts: ['where[0]', 'isEmpty', 'lodash'] },
  ]),
  ...reported('LN11 L4-2 imported-word: a member of a named import given to where', rep(
    'view(data.units).where(helpers.isOpen)', imports("import { helpers } from './h'"),
  ), [{ id: 'imported-word', where: 'helpers.isOpen', parts: ['where[0]', 'helpers', './h'] }]),

  ...reported('LN11 L8-1 chain-escapes: continued by a computed name', rep('view(data.units)[data.word](u => u.x < data.max)'), [
    { id: 'chain-escapes', where: 'view(data.units)' },
  ]),
  ...reported('LN11 L8-2 chain-escapes: continued by a member that is not a word', rep('view(data.units).where(u => u.hp).tap(log)'), [
    { id: 'chain-escapes', where: 'view(data.units)' },
  ]),

  ...reported('LN11 M2-1 entry-renamed: a namespace import kept under another name',
    "import * as R from '@warfog/ravioli-next/views'\nconst P = R\nexport const q = data => ({ a: P.view(data.units).where(u => u.x < data.max) })\n",
    [{ id: 'entry-renamed', where: 'R\n' }],
  ),
  ...reported('LN11 M2-2 entry-renamed: a namespace import given to a function',
    "import * as R from '@warfog/projections'\nexport const q = data => start(R, data)\n",
    [{ id: 'entry-renamed', where: 'R,' }],
  ),
  ...reported('LN11 entry-renamed: the entry taken from a namespace import by a quoted key',
    "import * as R from '@warfog/ravioli-next/views'\nconst { 'view': v } = R\nexport const q = data => ({ a: v(data.units).where(u => u.x < data.max) })\n",
    [{ id: 'entry-renamed', where: 'R\n' }],
  ),
  ...reported('LN11 M2-3 entry-not-imported: import()',M2_3, [
    { id: 'entry-not-imported', where: 'import(', parts: ["`import('@warfog/ravioli-next/views')`"] },
  ]),
  ...reported('LN11 M2-4 entry-not-imported: require()', M2_4, [
    { id: 'entry-not-imported', where: 'require(', parts: ["`require('@warfog/projections')`"] },
  ], undefined, 'views.js'),
)

// the fourth argument of join (VIEWS-JOIN, JK10)
invalid.push(
  ...reported('LN11 imported-call in a by', rep(
    `view(data.entities).join('p', data.prefabs, e => e.k, p => idDe(p))`, imports("import { idDe } from '@wizar/model'"),
  ), [{ id: 'imported-call', where: 'idDe(p)', parts: ['join[0]', 'idDe'] }]),
  ...reported('LN11 imported-word: an imported function given as the fourth argument', rep(
    `view(data.entities).join('p', data.prefabs, e => e.k, idDe)`, imports("import { idDe } from './keys'"),
  ), [{ id: 'imported-word', where: 'idDe)', parts: ['join[0]'] }]),
)

ruleTester().run('unverified-view-function', plugin.rules['unverified-view-function'], { valid, invalid })

describe('unverified-view-function, the pass on the review of the code (LN12)', () => {
  it('LN8 H5-4 an imported function handed to map: the whole message, word for word', () => {
    expect(lint(H5_1).map(m => m.message)).toEqual([
      'Not verifiable: `map[0]` calls `formatTag`, imported from `./tags`, which this rule cannot read. If `formatTag` ' +
        'uses anything but its arguments, rows will go stale with no error. Read it once; if it only uses its ' +
        'arguments, add it to `verified` in the ESLint configuration, or tag its declaration `@viewFunction`.',
    ])
  })

  it('LN8 M2-5 entry-not-imported: the whole message, word for word', () => {
    expect(lint(M2_4, {}, 'views.js').map(m => m.message)).toEqual([
      "Not verifiable: `require('@warfog/projections')` loads the views without an `import` declaration. The chains " +
        'made from it are not read by this rule, so rows will go stale with no error. Write `import { view } from ' +
        "'@warfog/projections'`; in a file that cannot, have each view function read by a reviewer.",
    ])
  })

  it('LN11 H5-v a helper listed in verified is silent when handed to map', () => {
    expect(lint(H5_1, { [UNVERIFIED]: ['warn', { verified: { './tags': ['formatTag'] } }] })).toEqual([])
  })

  it('LN11 L4-v a member listed in verified is silent when given to a word', () => {
    expect(lint(L4_1, { [UNVERIFIED]: ['warn', { verified: { lodash: ['isEmpty'] } }] })).toEqual([])
  })

  const accepted: [string, string][] = [
    ['LN11 M2-v another module loaded by require or import() is not reported',
      "const lib = require('some-library')\nexport const q = () => import('./late')\n"],
    ['LN7 2 an import used as a value is accepted', rep(
      'view(data.units).map(u => [u.tags.includes(DEFAULT_TAG), label(u, LOCALE), { all: TAGS }, apply(u, formatTag)])',
      {
        ...imports("import { DEFAULT_TAG, LOCALE, TAGS, formatTag } from './tags'"),
        head: 'function label(u, l) { return u.name + l }\nfunction apply(u, f) { return f(u) }\n',
      },
    )],
    ['LN7 2 an imported function kept in a variable is not seen', rep('view(data.units).map(u => { const f = nomDe; return f(u) })', MODEL)],
    ['LN7 3 a literal kept in a variable and written through it is not seen', chainOn(
      'view(data.units).map(u => { const c = counter; c.n++; return u.x })', 'const counter = { n: 0 }\n',
    )],
    ['LN7 4 import R = require is not known to be the entry',
      "import R = require('@warfog/ravioli-next/views')\nexport const q = (data: any) => ({ a: R.view(data.units).where((u: any) => u.x < data.max) })\n"],
    ['LN7 8 a getter in a literal runs unread', chainOn(
      'view(data.units).map(u => T.now - u.at)', 'const T = { get now() { return Date.now() } }\n',
    )],
    ['LN7 8 a static field of a class is read freely', chainOn(
      'view(data.units).where(u => u.owner === Session.user)', 'class Session { static user = null }\n',
    )],
    ['LN7 8 a property of a function of the file is read freely', chainOn(
      'view(data.units).map(u => label.cache[u.id])', 'function label(u) { return u.name }\n',
    )],
    ['LN7 8 a let exported by a namespace is read freely', chainOn(
      'view(data.units).where(u => u.hp > N.x)', 'namespace N { export let x = 1 }\n',
    )],
    ['LN7 9 import() inside a view function is not seen', rep("view(data.units).map(u => import('./late'))")],
  ]
  it.each(accepted)('%s', (_name, code) => {
    expect(lint(code)).toEqual([])
  })
})

// VIEWS-ENTRY.md, VE12: the main entry is no source of `view` any more.
describe('the main entry is no source of view (VE12)', () => {
  it('VE-T16 VE12 a faulty function in a chain of a view imported from the main entry is not reported', () => {
    const code = rep(`view(data.units).where(u => u.x < data.max).map(u => nomDe(u))`, {
      imports: "import { view } from '@warfog/ravioli-next'\nimport { nomDe } from '@wizar/model'\n",
    })
    expect(lint(code)).toEqual([])
  })

  it('VE-T16 VE12 a namespace import of the main entry used whole gives no entry-renamed', () => {
    expect(lint("import * as R from '@warfog/ravioli-next'\nconst P = R\n")).toEqual([])
  })
})

describe('unverified-view-function, whole', () => {
  it('LN8 imported-call: the whole message, word for word', () => {
    const found = lint(rep(`view(data.units).map(u => ({ name: nomDe(u) }))`, MODEL))
    expect(found.map(m => m.message)).toEqual([
      'Not verifiable: `map[0]` calls `nomDe`, imported from `@wizar/model`, which this rule cannot read. If `nomDe` ' +
        'uses anything but its arguments, rows will go stale with no error. Read it once; if it only uses its ' +
        'arguments, add it to `verified` in the ESLint configuration, or tag its declaration `@viewFunction`.',
    ])
  })

  it('LN1 recommended: this rule is a warning, pure-view-function an error', () => {
    const found = lint(rep(`view(data.units).map(u => [nomDe(u), Date.now()])`, MODEL))
    expect(found.map(m => [m.ruleId, m.severity]).sort()).toEqual([
      ['@warfog/ravioli/pure-view-function', 2],
      [UNVERIFIED, 1],
    ])
  })

  it('LN11 a project may set the rule to error', () => {
    const found = lint(rep(`view(data.units).map(u => nomDe(u))`, MODEL), { [UNVERIFIED]: 'error' })
    expect(found.map(m => [m.ruleId, m.severity])).toEqual([[UNVERIFIED, 2]])
  })

  it('LN11 the comment of ESLint, with its reason, settles a call in place', () => {
    const code = rep(
      `view(data.units)
      // eslint-disable-next-line ${UNVERIFIED} -- read: nomDe uses its argument only
      .map(u => nomDe(u))`,
      MODEL,
    )
    expect(lint(code)).toEqual([])
  })

  it('LN11 verified has no wildcard for a whole module', () => {
    const code = rep(`view(data.units).map(u => _.uniqueId(u.k))`, imports("import _ from 'lodash'"))
    let found: any[] | undefined
    try {
      found = lint(code, { [UNVERIFIED]: ['warn', { verified: { lodash: ['*'] } }] })
    } catch {
      return // refused by the schema of the option: as good
    }
    expect(found.map(m => m.messageId)).toEqual(['imported-call'])
  })

  // The limits: each is accepted, and wrong in silence. A change of what the rule sees is a change of the contract.
  it('LN7 2 an imported value that changes is accepted', () => {
    const code = rep(`view(data.units).where(u => u.hp > limit && typeLabels[u.type])`, imports("import { limit, typeLabels } from './live'"))
    expect(lint(code)).toEqual([])
  })

  it('LN7 3 a literal const that another module writes is accepted', () => {
    const code = rep(`view(data.units).where(u => u.hp > LIMITS.min)`, { head: 'export const LIMITS = { min: 1 }\n' })
    expect(lint(code)).toEqual([])
  })

  it('LN7 4 a wrapper around view in another module is not known to be a chain', () => {
    const code = rep(`liveView(data.units).where(u => u.x < data.max)`, imports("import { liveView } from './wrap'"))
    expect(lint(code)).toEqual([])
  })

  it('LN7 4 a re-export of view is not known to be the entry', () => {
    const code = rep(`view(data.units).where(u => u.x < data.max)`, { imports: "import { view } from './re-export'\n" })
    expect(lint(code)).toEqual([])
  })
})
