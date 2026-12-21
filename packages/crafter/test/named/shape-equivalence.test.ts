/**
 * Equivalence of the two ways to declare a model (lot E1 of SPLIT-LOTS.md): the typed constructors of today
 * (`model`, `list`, `reference`, ...) and `shape(name, fields)` with the slot constants. A container made one way and a
 * container made the other way, driven by the same scripted sequence of steps, give the same snapshots, the same
 * hydrations, the same batches (patches and inverse) and the same wake-ups of `autorun` and `computed`.
 * Public API only. Red until `src/index.ts` exports `shape` and the twelve slot constants (import names assumed:
 * `shape`, `STR`, `NUM`, `BOOL`, `JSON`, `LOCAL`, `EXTERN`, `REF`, `NODE`, `LIST`, `MAP`, `SET`, and `DATE` of choice 56).
 * `date`, `DATE` and the number keys of a map (choice 56) are read through the namespace import `Crafter`, so that the
 * rest of the file compiles and stays green until they exist.
 */
import {
  BOOL, createContainer, custom, EXTERN, frozen, idOf, JSON as JSON_SLOT, lazy, LIST, list, LOCAL, MAP, map, model,
  NODE, nullable, NUM, num, opaque, REF, reference, SET, set, shape, STR, str,
} from '../../src'
import * as Crafter from '../../src'
import { Board as TypedBoard, expectCode, Todo as TypedTodo } from './fixtures'

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v))

interface Side {
  c: any
  Todo: any
  batches: any[]
  /** one line per observed change: snapshot-derived values seen by an autorun, and computed runs */
  wakes: any[]
  runs: { n: number }
}

// ---- the Board of the fixtures, declared with shape() -------------------------------------------------------------

const ShapeTodo = shape('Todo', { title: { slot: STR }, done: { slot: BOOL } })
const ShapeBoard = shape('Board', {
  name: { slot: STR },
  todos: { slot: LIST, shape: ShapeTodo },
  archive: { slot: LIST, shape: ShapeTodo },
  pinned: { slot: NODE, shape: ShapeTodo, nullable: true },
  tags: { slot: LIST, item: STR },
  scores: { slot: MAP, item: NUM },
  labels: { slot: SET, item: STR },
  byKey: { slot: MAP, shape: ShapeTodo },
})

const input = (): any => ({
  name: 'b',
  todos: [{ title: 't0', done: false }, { title: 't1', done: false }, { title: 't2', done: false }],
  archive: [{ title: 'old', done: true }],
  tags: ['x', 'y'],
})

function boardSide(kind: 'typed' | 'shape', options: { inverse?: boolean; alwaysEmit?: boolean }): Side {
  const Board: any = kind === 'typed' ? TypedBoard : ShapeBoard
  const Todo: any = kind === 'typed' ? TypedTodo : ShapeTodo
  const c: any = createContainer(Board, { input: input(), origin: 'eq', ...options })
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  const wakes: any[] = []
  const runs = { n: 0 }
  const total = c.computed(() => { runs.n++; return c.root.todos.length + c.root.archive.length })
  c.autorun(() => { wakes.push(['auto', c.root.name, total.get(), c.root.tags.length]) })
  return { c, Todo, batches, wakes, runs }
}

/** The scripted sequence: one entry per step; `null` marks a step that must change nothing or be refused. */
const boardScript: Array<(s: Side) => void> = [
  s => s.c.transaction(() => { s.c.root.todos.push(s.c.create(s.Todo, { title: 'n1', done: false })); s.c.root.name = 'b2' }),
  s => s.c.transaction(() => { s.c.root.todos.move(0, 2) }),
  s => s.c.transaction(() => { s.c.root.archive.push(s.c.root.todos.shift()) }),
  s => s.c.transaction(() => { s.c.root.pinned = s.c.create(s.Todo, { title: 'pin', done: false }) }),
  s => s.c.transaction(() => { s.c.root.pinned.done = true }),
  s => s.c.transaction(() => { s.c.root.pinned = null }),
  s => s.c.transaction(() => { s.c.root.tags.push('z'); s.c.root.tags.reverse() }),
  s => s.c.transaction(() => { s.c.root.scores.set('a', 1); s.c.root.scores.set('b', 2) }),
  s => s.c.transaction(() => { s.c.root.scores.delete('a'); s.c.root.scores.set('b', 3) }),
  s => s.c.transaction(() => { s.c.root.labels.add('q'); s.c.root.labels.add('r') }),
  s => s.c.transaction(() => { s.c.root.labels.delete('q') }),
  s => s.c.transaction(() => { s.c.root.byKey.set('k', s.c.create(s.Todo, { title: 'k', done: false })) }),
  s => s.c.transaction(() => { s.c.root.byKey.get('k').done = true; s.c.root.todos.at(0).title = 'renamed' }),
  s => s.c.transaction(() => { s.c.root.name = 'b2' }), // no change
  s => s.c.transaction(() => { s.c.root.todos.splice(0, 1, s.c.create(s.Todo, { title: 'sp', done: false })) }),
  s => s.c.transaction(() => { s.c.root.todos.reverse() }),
  s => s.c.transaction(() => { s.c.root.todos.sort((a: any, b: any) => (a.title < b.title ? -1 : 1)) }),
  s => { try { s.c.transaction(() => { s.c.root.name = 'doomed'; throw new Error('refused') }) } catch { /* the step is refused */ } },
  s => s.c.transaction(() => { s.c.root.archive.clear(); s.c.root.byKey.delete('k') }),
  s => s.c.transaction(() => { s.c.root.name = 'end' }, { key: 'last' }),
]

const options = [{ inverse: false }, { inverse: true }, { alwaysEmit: true }]

describe.each(options)('shape() against the typed constructors: the Board of the fixtures (%j)', opts => {
  it('every step gives the same snapshot, the same hydration and the same batches', () => {
    const typed = boardSide('typed', opts)
    const shaped = boardSide('shape', opts)
    expect(copy(shaped.c.getSnapshot())).toEqual(copy(typed.c.getSnapshot()))
    expect(copy(shaped.c.getHydration())).toEqual(copy(typed.c.getHydration()))
    boardScript.forEach((run, i) => {
      run(typed)
      run(shaped)
      expect({ i, snap: copy(shaped.c.getSnapshot()) }).toEqual({ i, snap: copy(typed.c.getSnapshot()) })
      expect({ i, hyd: copy(shaped.c.getHydration()) }).toEqual({ i, hyd: copy(typed.c.getHydration()) })
      expect({ i, n: shaped.batches.length }).toEqual({ i, n: typed.batches.length })
    })
    expect(copy(shaped.batches)).toEqual(copy(typed.batches))
    expect(typed.batches.length).toBeGreaterThan(10)
  })

  it('the autorun and the computed wake at the same moments, with the same values, and run as often', () => {
    const typed = boardSide('typed', opts)
    const shaped = boardSide('shape', opts)
    for (const run of boardScript) {
      run(typed)
      run(shaped)
    }
    expect(shaped.wakes).toEqual(typed.wakes)
    expect(shaped.runs.n).toBe(typed.runs.n)
    expect(typed.wakes.length).toBeGreaterThan(3)
  })

  it('the batches of one side replay on a twin of the other side and end on the same state', () => {
    const typed = boardSide('typed', opts)
    const shaped = boardSide('shape', opts)
    const fromTyped = copy(typed.c.getHydration())
    const fromShaped = copy(shaped.c.getHydration())
    for (const run of boardScript) {
      run(typed)
      run(shaped)
    }
    // the batches of the shape container applied to a typed replica, and the reverse
    const typedReplica: any = createContainer(TypedBoard, { hydration: fromShaped, origin: 'r1' })
    const shapedReplica: any = createContainer(ShapeBoard, { hydration: fromTyped, origin: 'r2' })
    for (const b of shaped.batches) typedReplica.applyBatch(copy(b))
    for (const b of typed.batches) shapedReplica.applyBatch(copy(b))
    expect(copy(typedReplica.getSnapshot())).toEqual(copy(shaped.c.getSnapshot()))
    expect(copy(shapedReplica.getSnapshot())).toEqual(copy(typed.c.getSnapshot()))
    expect(copy(typedReplica.getHydration().state)).toEqual(copy(shaped.c.getHydration().state))
  })
})

describe('shape() against the typed constructors: a node moved to another list', () => {
  it('is a move on both sides: same instance and id, same batches, same snapshots', () => {
    const typed = boardSide('typed', { inverse: true })
    const shaped = boardSide('shape', { inverse: true })
    const ids: string[] = []
    for (const s of [typed, shaped]) {
      const node = s.c.root.archive.at(0)
      ids.push(idOf(node))
      s.c.transaction(() => { s.c.root.todos.push(s.c.root.archive.at(0)) })
      expect(s.c.root.todos.at(3)).toBe(node)
      expect(s.c.root.archive.length).toBe(0)
      expect(idOf(s.c.root.todos.at(3))).toBe(idOf(node))
    }
    expect(ids[0]).toBe(ids[1])
    expect(copy(shaped.c.getSnapshot())).toEqual(copy(typed.c.getSnapshot()))
    expect(copy(shaped.batches)).toEqual(copy(typed.batches))
    expect(shaped.batches).toHaveLength(1)
    expect(shaped.batches[0].patches.some((p: any) => p.op === 'move')).toBe(true)
  })
})

describe('shape() against the typed constructors: errors', () => {
  // choice 55: `todos = []` is no longer a mistake, it is an ordinary write compared on both sides. It is a test of its
  // own (not a step of `boardScript`) so that the scripted tests above stay green on a core that still refuses it.
  it('todos = [] is an ordinary write: it empties the list on both sides, with the same batches', () => {
    const typed = boardSide('typed', { inverse: true })
    const shaped = boardSide('shape', { inverse: true })
    for (const s of [typed, shaped]) s.c.transaction(() => { s.c.root.todos = [] })
    expect(typed.c.root.todos.length).toBe(0)
    expect(shaped.c.root.todos.length).toBe(0)
    expect(copy(shaped.c.getSnapshot())).toEqual(copy(typed.c.getSnapshot()))
    expect(typed.batches).toHaveLength(1)
    expect(copy(shaped.batches)).toEqual(copy(typed.batches))
  })

  it('a refused step leaves both sides identical to what they were', () => {
    const typed = boardSide('typed', {})
    const shaped = boardSide('shape', {})
    const before = copy(shaped.c.getSnapshot())
    for (const s of [typed, shaped]) {
      expect(() => s.c.transaction(() => { s.c.root.name = 5 })).toThrow()
      expect(() => s.c.transaction(() => { s.c.root.tags.push(1) })).toThrow()
      // an instance already in this very list is refused (a node of another list would be moved, not refused)
      expect(() => s.c.transaction(() => { s.c.root.todos.push(s.c.root.todos.at(0)) })).toThrow()
    }
    expect(copy(shaped.c.getSnapshot())).toEqual(before)
    expect(copy(typed.c.getSnapshot())).toEqual(before)
    expect(shaped.batches).toHaveLength(0)
  })

  it('the error codes of the same mistakes are the same', () => {
    const typed = boardSide('typed', {})
    const shaped = boardSide('shape', {})
    const codeOf = (s: Side, fn: () => void): string => {
      try { s.c.transaction(fn) } catch (e: any) { return e.code }
      return 'none'
    }
    const mistakes: Array<(s: Side) => () => void> = [
      s => () => { s.c.root.name = 5 },
      s => () => { s.c.root.name = null },
      s => () => { s.c.root.tags.push(1) },
      s => () => { s.c.root.scores.set('k', 'v') },
      s => () => { s.c.root.labels.add(1) },
      s => () => { s.c.root.todos.push(s.c.root.todos.at(0)) }, // ALREADY_IN_LIST
      s => () => { s.c.root.todos.push(s.c.root.tags) }, // a list is not a Todo
      s => () => { s.c.root.todos.at(99) ; s.c.root.todos.move(0, 99) },
      s => () => { s.c.root.todos = 5 }, // INVALID_VALUE (an array is an entry since choice 55)
    ]
    for (const m of mistakes) expect(codeOf(shaped, m(shaped))).toBe(codeOf(typed, m(typed)))
    expect(codeOf(typed, mistakes[0](typed))).not.toBe('none')
  })
})

// ---- a model with every kind of leaf, declared both ways ----------------------------------------------------------

class Socket {
  constructor(public id = 0) {}
}

class Gauge {
  n = 0
  listeners = new Set<(s: { n: number }) => void>()
  hydrate(s: { n: number }): void { this.n = s.n }
  subscribe(l: (s: { n: number }) => void): () => void {
    this.listeners.add(l)
    return () => { this.listeners.delete(l) }
  }
  set(n: number): void {
    this.n = n
    for (const l of [...this.listeners]) l({ n })
  }
}

const TypedPerson = model('Person', { name: str })
const TypedMentor = model('Mentor', { who: reference(TypedPerson) })
const TypedDesk = model('Desk', {
  title: str,
  cfg: frozen({ theme: 'light', sizes: [1, 2] }),
  loose: frozen({ k: 1 } as { k: number }, { compare: 'content' }),
  sock: opaque('Socket', () => new Socket(1)),
  maybeSock: nullable(opaque('Socket', () => new Socket(7))),
  gauge: custom('Gauge', Gauge),
  maybeGauge: nullable(custom('Gauge', Gauge)),
  people: list(TypedPerson),
  lead: reference(TypedPerson, { onDelete: 'nullify' }),
  mentors: map(TypedMentor),
  nums: set(num),
})

const ShapePerson = shape('Person', { name: { slot: STR } })
const ShapeMentor = shape('Mentor', { who: { slot: REF, shape: ShapePerson } })
const ShapeDesk = shape('Desk', {
  title: { slot: STR },
  cfg: { slot: JSON_SLOT, init: { theme: 'light', sizes: [1, 2] } },
  loose: { slot: JSON_SLOT, init: { k: 1 }, eqContent: true },
  sock: { slot: LOCAL, name: 'Socket', create: () => new Socket(1) },
  maybeSock: { slot: LOCAL, name: 'Socket', create: () => new Socket(7), nullable: true },
  gauge: { slot: EXTERN, name: 'Gauge', cls: Gauge },
  maybeGauge: { slot: EXTERN, name: 'Gauge', cls: Gauge, nullable: true },
  people: { slot: LIST, shape: ShapePerson },
  lead: { slot: REF, shape: ShapePerson, nullable: true, nullify: true },
  mentors: { slot: MAP, shape: ShapeMentor },
  nums: { slot: SET, item: NUM },
})

function deskSide(kind: 'typed' | 'shape'): Side {
  const typed = kind === 'typed'
  const c: any = createContainer((typed ? TypedDesk : ShapeDesk) as any, {
    input: {
      title: 'd',
      gauge: { $custom: 'Gauge', state: { n: 3 } },
      people: [{ name: 'ann' }, { name: 'bob' }, { name: 'cy' }],
    } as any,
    origin: 'eq',
    inverse: true,
  })
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  const wakes: any[] = []
  c.autorun(() => { wakes.push([c.root.title, c.root.people.length, c.root.lead === null, c.root.gauge.n]) })
  return { c, Todo: typed ? TypedPerson : ShapePerson, batches, wakes, runs: { n: 0 } }
}

const deskScript: Array<(s: Side, M: any) => void> = [
  (s, M) => s.c.transaction(() => { s.c.root.title = 'd2'; s.c.root.cfg = { theme: 'dark', sizes: [3] } }),
  (s, M) => s.c.transaction(() => { s.c.root.loose = { k: 1 } }), // equal by content: no change
  (s, M) => s.c.transaction(() => { s.c.root.loose = { k: 2 } }),
  (s, M) => s.c.transaction(() => { s.c.root.sock = new Socket(5); s.c.root.maybeSock = new Socket(6) }),
  (s, M) => s.c.transaction(() => { s.c.root.maybeSock = null }),
  (s, M) => s.c.transaction(() => { s.c.root.gauge.set(9) }),
  (s, M) => s.c.transaction(() => { s.c.root.maybeGauge = new Gauge(); s.c.root.maybeGauge.set(1) }),
  (s, M) => s.c.transaction(() => { s.c.root.maybeGauge = null }),
  (s, M) => s.c.transaction(() => { s.c.root.gauge = new Gauge() }),
  (s, M) => s.c.transaction(() => { s.c.root.lead = s.c.root.people.at(1) }),
  (s, M) => s.c.transaction(() => {
    s.c.root.mentors.set('m', s.c.create(M.Mentor, { who: { $ref: idOf(s.c.root.people.at(0)) } }))
  }),
  (s, M) => s.c.transaction(() => { s.c.root.mentors.get('m').who = s.c.root.people.at(2) }),
  (s, M) => s.c.transaction(() => { s.c.root.nums.add(1); s.c.root.nums.add(2); s.c.root.nums.delete(1) }),
  (s, M) => { try { s.c.transaction(() => { s.c.root.people.splice(2, 1) }) } catch { /* dangling: refused */ } },
  (s, M) => s.c.transaction(() => { s.c.root.mentors.delete('m'); s.c.root.people.splice(1, 1) }), // the nullify fires
  (s, M) => s.c.transaction(() => { s.c.root.people.push(s.c.create(s.Todo, { name: 'dee' })) }),
]

describe('shape() against the typed constructors: a model with every kind of leaf', () => {
  const sides = (): [Side, Side] => [deskSide('typed'), deskSide('shape')]

  it('same snapshots, hydrations, batches and wake-ups on a scripted sequence', () => {
    const [typed, shaped] = sides()
    deskScript.forEach((run, i) => {
      run(typed, { Mentor: TypedMentor })
      run(shaped, { Mentor: ShapeMentor })
      expect({ i, snap: copy(shaped.c.getSnapshot()) }).toEqual({ i, snap: copy(typed.c.getSnapshot()) })
      expect({ i, hyd: copy(shaped.c.getHydration()) }).toEqual({ i, hyd: copy(typed.c.getHydration()) })
    })
    expect(copy(shaped.batches)).toEqual(copy(typed.batches))
    expect(shaped.wakes).toEqual(typed.wakes)
    expect(typed.batches.length).toBeGreaterThan(8)
  })

  it('the inverse patches of every batch restore the same state on both sides', () => {
    const [typed, shaped] = sides()
    const start = copy(typed.c.getSnapshot())
    expect(copy(shaped.c.getSnapshot())).toEqual(start)
    deskScript.forEach(run => {
      run(typed, { Mentor: TypedMentor })
      run(shaped, { Mentor: ShapeMentor })
    })
    expect(shaped.batches.map(b => copy(b.inverse))).toEqual(typed.batches.map(b => copy(b.inverse)))
  })
})

describe('shape() against the typed constructors: the entries take a model', () => {
  const M = model('EntryM', { n: num })
  const rig = (): any => createContainer(M, { input: { n: 1 } })

  it('a lazy type is not a root: createContainer(lazy(() => M)) is SCHEMA_ERROR', () => {
    expectCode(() => createContainer(lazy(() => M) as any), 'SCHEMA_ERROR')
  })

  it('create() of a lazy type, or of a type that is not a model, is SCHEMA_ERROR and dooms the transaction', () => {
    const types: any[] = [lazy(() => M), str, list(M), nullable(M)]
    for (const t of types) {
      const c = rig()
      expectCode(() => c.transaction(() => c.create(t, { n: 1 })), 'SCHEMA_ERROR')
      expectCode(() => c.transaction(() => {
        c.root.n = 2
        try { c.create(t, { n: 1 }) } catch { /* caught by the function */ }
      }), 'TRANSACTION_DOOMED')
      expect(copy(c.getSnapshot())).toEqual({ n: 1 })
      expect(c.batchId).toBe(0)
      // control: a model is accepted
      c.transaction(() => { c.create(M, { n: 1 }) })
    }
  })

  it('model() refuses props written with a literal __proto__ key: SCHEMA_ERROR', () => {
    expectCode(() => model('P', { a: str, __proto__: num } as any), 'SCHEMA_ERROR')
  })
})

// ---- choice 56: date and number keys --------------------------------------------------------------------------------

describe('shape() against the typed constructors: date and number keys (choice 56)', () => {
  const C: any = Crafter
  const T0 = 1766102400000
  const T1 = T0 + 1000

  const TypedAgenda = (): any => model('Agenda', {
    name: str,
    due: C.date,
    end: nullable(C.date),
    byId: C.map(str, { key: 'number' }),
    byName: map(str),
  })
  const ShapeAgenda = (): any => shape('Agenda', {
    name: { slot: STR },
    due: { slot: C.DATE },
    end: { slot: C.DATE, nullable: true },
    byId: { slot: MAP, item: STR, key: NUM } as any,
    byName: { slot: MAP, item: STR },
  })

  function side(kind: 'typed' | 'shape'): Side {
    const c: any = createContainer(kind === 'typed' ? TypedAgenda() : ShapeAgenda(), {
      input: { name: 'a', due: new Date(T0), byId: { 2: 'b' } } as any,
      origin: 'eq',
      inverse: true,
    })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    const wakes: any[] = []
    c.autorun(() => { wakes.push([c.root.name, c.root.due.getTime(), c.root.end === null, c.root.byId.get(1)]) })
    return { c, Todo: undefined, batches, wakes, runs: { n: 0 } }
  }

  const script: Array<(s: Side) => void> = [
    s => s.c.transaction(() => { s.c.root.due = new Date(T1) }),
    s => s.c.transaction(() => { s.c.root.due = new C.CrafterDate(T1) }), // the same time: no change
    s => s.c.transaction(() => { s.c.root.end = new C.CrafterDate(T0); s.c.root.name = 'b' }),
    s => s.c.transaction(() => { s.c.root.end = s.c.root.due }),
    s => s.c.transaction(() => { s.c.root.end = null }),
    s => s.c.transaction(() => { s.c.root.byId.set(1, 'a'); s.c.root.byId.set(10, 'j'); s.c.root.byName.set('1', 'x') }),
    s => s.c.transaction(() => { s.c.root.byId.set(1, 'A'); s.c.root.byId.delete(2) }),
    s => s.c.transaction(() => { s.c.root.byId.set(-0, 'z'); s.c.root.byId.set(2.5, 'h') }),
    s => { try { s.c.transaction(() => { s.c.root.byId.set('1', 'no') }) } catch { /* INVALID_VALUE */ } },
    s => { try { s.c.transaction(() => { s.c.root.due = new Date(NaN) }) } catch { /* INVALID_VALUE */ } },
    s => s.c.transaction(() => { s.c.root.byId.clear(); s.c.root.byId.set(10, 'j'); s.c.root.byId.set(0, 'z') }),
  ]

  it('same snapshots, hydrations, batches and wake-ups on a scripted sequence', () => {
    const typed = side('typed')
    const shaped = side('shape')
    script.forEach((run, i) => {
      run(typed)
      run(shaped)
      expect({ i, snap: copy(shaped.c.getSnapshot()) }).toEqual({ i, snap: copy(typed.c.getSnapshot()) })
      expect({ i, hyd: copy(shaped.c.getHydration()) }).toEqual({ i, hyd: copy(typed.c.getHydration()) })
    })
    expect(copy(shaped.batches)).toEqual(copy(typed.batches))
    expect(shaped.wakes).toEqual(typed.wakes)
    expect(typed.batches.length).toBeGreaterThan(6)
    expect(copy(typed.c.getHydration().state.byId.$keys)).toBe('number')
  })

  it('the inverse patches of every batch are the same on both sides', () => {
    const typed = side('typed')
    const shaped = side('shape')
    script.forEach(run => { run(typed); run(shaped) })
    expect(shaped.batches.map(b => copy(b.inverse))).toEqual(typed.batches.map(b => copy(b.inverse)))
  })
})
