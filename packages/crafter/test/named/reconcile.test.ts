/**
 * An assignment reconciles (spec/API.md section 5, "Assigning an entry"; choice 55; decision D7 of Daniel, 2026-12-19).
 * Plain data given where a node is expected is reconciled with the node in place: matched by `$id` when it carries one,
 * by place when it does not; only what differs is written; identical content is an empty step; an instance given at the
 * same place stays a move. Public API only, helpers of `fixtures.ts`.
 *
 * The 46 tests are the list of choice 55, in its order (the number of each is in a comment above it). They are red on a
 * core that refuses plain data at a node place, except the ones that the choice calls a pin or a control (7, 30 for its
 * first half, 40). Tests 47 to 57 (last group) are the precision of that choice: a node that the entry names is never
 * matched by place.
 */
import {
  createContainer, custom, frozen, getSnapshot, idOf, isAlive, lazy, list, map, model, nullable, num, opaque, reference,
  str,
} from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import {
  Board, boardRig, boardTable, byPath, copyOf, expectBatchReplays, expectCode, expectSameIdentities, feed, idsOf, Pair,
  replicaOf, rigOf, Todo, todo, Tree, wireOf,
} from './fixtures'

/** The same instances, in the same order (no deep comparison of instances). */
function expectSame(actual: any[], expected: any[]): void {
  expect(actual).toHaveLength(expected.length)
  actual.forEach((x, i) => expect(x).toBe(expected[i]))
}

// ---- local models -----------------------------------------------------------------------------------------------------

class Socket {
  constructor(public n = 0) {}
}
let socketsMade = 0

class Gauge {
  n = 0
  hydrateCalls: any[] = []
  listeners = new Set<(s: { n: number }) => void>()
  hydrate(s: { n: number }): void {
    this.hydrateCalls.push(s)
    this.n = s.n
  }
  subscribe(l: (s: { n: number }) => void): () => void {
    this.listeners.add(l)
    return () => { this.listeners.delete(l) }
  }
}

const Outer = model('Outer', { n: num, inner: Pair })
const Leafy = model('Leafy', {
  cfg: frozen({ a: 1 }),
  cfgC: frozen({ a: 1 }, { compare: 'content' }),
  sock: opaque('Socket', () => { socketsMade++; return new Socket() }),
  gauge: custom('Gauge', Gauge),
  lead: reference(Todo, { onDelete: 'nullify' }),
})
const Team = model('Team', { lead: reference(Todo, { onDelete: 'nullify' }), members: list(Todo) })
const Holder = model('Holder', { leafy: Leafy, todos: list(Todo), who: reference(Todo), outer: Outer, team: Team })

const todoWire = (id: string, title: string): any => ({ $id: id, title, done: false })
const cell = (id: string, title: string): any => ({ $id: id, value: todoWire(id, title) })
/** An entry with the `$id` of a todo of the holder. */
const named = (id: string, title: string): any => ({ $id: id, title, done: false })

/** The holder is built from a hydration, so that every id is known: todos a, b, c; `who` is a; `leafy.lead` is b. */
const holderWire = (): any => ({
  $id: 'h',
  leafy: {
    $id: 'l', cfg: { a: 1 }, cfgC: { a: 1 }, sock: { $opaque: 'Socket' },
    gauge: { $custom: 'Gauge', state: { n: 0 } }, lead: { $ref: 'b' },
  },
  todos: { $list: [cell('a', 'A'), cell('b', 'B'), cell('c', 'C')] },
  who: { $ref: 'a' },
  outer: { $id: 'o1', n: 1, inner: { $id: 'i1', a: todoWire('ia', 'A'), b: todoWire('ib', 'B') } },
  team: { $id: 'tm', lead: null, members: { $list: [] } },
})

interface HolderRig { c: any; root: any; batches: any[] }

function holderRig(): HolderRig {
  const c: any = createContainer(Holder, { hydration: { batch: 0, state: holderWire() }, inverse: true } as any)
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}

const watch = (c: any, read: () => void): { runs: number } => {
  const w = { runs: 0 }
  c.autorun(() => { w.runs++; read() })
  return w
}

const opsOf = (batch: any): string[] => batch.patches.map((p: any) => p.op)

const pairRig = (): any => rigOf(Pair, { a: todo('A'), b: todo('B') }, { inverse: true })

/** A board with something in every collection. */
const richRig = (options: { origin?: string } = {}): any =>
  rigOf(Board, {
    name: 'b',
    todos: [todo('t0'), todo('t1'), todo('t2')],
    archive: [todo('old')],
    tags: ['x', 'y'],
    scores: { a: 1, b: 2, c: 3 },
    labels: ['a', 'b', 'c'],
    byKey: { k1: todo('x'), k2: todo('y') },
  } as any, { inverse: true, ...options })

/** The step replays on the wire before, its inverse gives the wire before back. Returns the batch. */
function play(rig: any, body: (root: any, c: any) => void): { batch: any; before: any; after: any } {
  const before = wireOf(rig.c)
  const n = rig.batches.length
  rig.c.transaction((root: any) => body(root, rig.c))
  expect(rig.batches).toHaveLength(n + 1)
  const batch = rig.batches[n]
  const after = wireOf(rig.c)
  expectBatchReplays(before, after, copyOf(batch.patches))
  expectBatchReplays(after, before, copyOf(batch.inverse))
  return { batch, before, after }
}

// ---- a model field given an entry -------------------------------------------------------------------------------------

describe('a model field given an entry', () => {
  // 1
  it('identical content is an empty step: no batch, no number, the same instance, nobody woken', () => {
    const { c, root, batches } = pairRig()
    const a = root.a
    const id = idOf(a)
    const w = watch(c, () => { void root.a.title })
    c.transaction(() => { root.a = { title: 'A', done: false } })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(root.a).toBe(a)
    expect(idOf(root.a)).toBe(id)
    expect(w.runs).toBe(1)
  })

  // 2
  it('one leaf differs: one replace at the path of the leaf, only its readers wake', () => {
    const { c, root, batches } = pairRig()
    const a = root.a
    const onTitle = watch(c, () => { void root.a.title })
    const onDone = watch(c, () => { void root.a.done })
    const onB = watch(c, () => { void root.b.title })
    c.transaction(() => { root.a = { title: 'A2', done: false } })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/a/title', value: 'A2' }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/a/title', value: 'A' }])
    expect(root.a).toBe(a)
    expect(onTitle.runs).toBe(2)
    expect(onDone.runs).toBe(1)
    expect(onB.runs).toBe(1)
  })

  // 3
  it('its own snapshot and its own wire form change nothing', () => {
    const { c, root, batches } = pairRig()
    const a = root.a
    c.transaction(() => { root.a = getSnapshot(root.a) })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    c.transaction(() => { root.a = copyOf(c.getHydration().state.a) }) // it carries $id
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(root.a).toBe(a)
  })

  // 4
  it('an empty nullable field: the entry builds a node with the next id of the step, one add', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    c.transaction(() => { root.pinned = todo('P') })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'add', path: '/pinned', value: { $id: 'o:1:0', title: 'P', done: false } }])
    expect(idOf(root.pinned)).toBe('o:1:0')
    expect(batches[0].inverse).toEqual([{ op: 'remove', path: '/pinned' }])
  })

  // 5
  it('an entry with the $id of a node that sits elsewhere moves it in, then gives it the content', () => {
    const rig = boardRig({ inverse: true })
    const { root } = rig
    const t1 = root.todos.at(1)
    const { batch } = play(rig, () => { root.pinned = { $id: idOf(t1), title: 'moved', done: true } })
    expect(root.pinned).toBe(t1)
    expect(root.todos.length).toBe(2)
    expect(t1.title).toBe('moved')
    expect(t1.done).toBe(true)
    expect(opsOf(batch)).not.toContain('add')
    expect(opsOf(batch)).not.toContain('remove')
    expect(opsOf(batch)).toContain('move')
  })

  // 6
  it('an entry with an unknown $id: the occupant dies, a node is born with that id, no rank is used', () => {
    const { c, root, batches } = pairRig()
    const old = root.a
    let created: any
    c.transaction(() => {
      root.a = { $id: 'ext:9:9', title: 'N', done: false }
      created = c.create(Todo, todo('z'))
      expect(idOf(created)).toBe('o:1:0')
    })
    expect(isAlive(old)).toBe(false)
    expect(idOf(root.a)).toBe('ext:9:9')
    expect(opsOf(batches[0])).toEqual(['replace']) // choice 62, section 6: one replace on a model field
    expect(batches[0].patches[0]).toEqual({ op: 'replace', path: '/a', value: { $id: 'ext:9:9', title: 'N', done: false } })
  })

  // 7 (pin)
  it('a created instance still replaces the occupant, whatever its content (control)', () => {
    const { c, root, batches } = pairRig()
    const old = root.a
    const oldId = idOf(old)
    let created: any
    c.transaction(() => {
      created = c.create(Todo, getSnapshot(root.a))
      root.a = created
    })
    expect(isAlive(old)).toBe(false)
    expect(root.a).toBe(created)
    expect(idOf(root.a)).not.toBe(oldId)
    expect(opsOf(batches[0])).toEqual(['replace']) // choice 62, section 6
  })

  // 8
  it('nested models are reconciled too: a deep leaf is one replace at its deep path', () => {
    const { c, root, batches } = holderRig()
    const [outer, inner, a, b] = [root.outer, root.outer.inner, root.outer.inner.a, root.outer.inner.b]
    c.transaction(() => { root.outer = { n: 1, inner: { a: todo('A'), b: todo('B2') } } })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/outer/inner/b/title', value: 'B2' }])
    expect(root.outer).toBe(outer)
    expect(root.outer.inner).toBe(inner)
    expect(root.outer.inner.a).toBe(a)
    expect(root.outer.inner.b).toBe(b)
  })

  // 9
  it('a refused step gives everything back', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const ts = root.todos.toArray()
    const [a, b] = ts.map((t: any) => idOf(t))
    const snapshot = copyOf(c.getSnapshot())
    const hydration = copyOf(c.getHydration())
    const attempt = (fail: boolean): void => c.transaction(() => {
      root.todos = [named(a, 't0x'), named(b, 't1'), todo('new')] // a title changed, c dropped, a node added
      if (fail) throw new Error('boom')
    })
    expect(() => attempt(true)).toThrow('boom')
    expect(copyOf(c.getSnapshot())).toEqual(snapshot)
    expect(copyOf(c.getHydration())).toEqual(hydration)
    expect(root.todos.toArray().every((t: any, i: number) => t === ts[i] && isAlive(t))).toBe(true)
    expect(root.todos.length).toBe(3)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    attempt(false)
    expect(idOf(root.todos.at(2))).toBe('o:1:0')
    expect(isAlive(ts[2])).toBe(false)
    expect(idsOf(root.todos)).toEqual([a, b, 'o:1:0'])
  })
})

// ---- a list of models given an array without ids: by position ----------------------------------------------------------

describe('a list of models given an array without ids: by position', () => {
  // 10
  it('the same content: an empty step', () => {
    const { c, root, batches } = boardRig()
    const was = root.todos.toArray()
    c.transaction(() => { root.todos = [todo('t0'), todo('t1'), todo('t2')] })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(root.todos.toArray().every((t: any, i: number) => t === was[i])).toBe(true)
    expect(root.todos.length).toBe(3)
  })

  // 11
  it('the instance at a position stays and takes the content given for that position', () => {
    const rig = boardRig({ inverse: true })
    const { root } = rig
    const [a, b, cc] = root.todos.toArray()
    const [ida, idb, idc] = [a, b, cc].map(idOf)
    const { batch } = play(rig, () => { root.todos = [todo('t1'), todo('t2')] })
    expect(root.todos.at(0)).toBe(a)
    expect(root.todos.at(1)).toBe(b)
    expect(a.title).toBe('t1')
    expect(b.title).toBe('t2')
    expect(isAlive(cc)).toBe(false)
    expect(byPath(batch.patches)).toEqual(byPath([
      { op: 'remove', path: `/todos/${idc}` },
      { op: 'replace', path: `/todos/${ida}/title`, value: 't1' },
      { op: 'replace', path: `/todos/${idb}/title`, value: 't2' },
    ]))
  })

  // 12
  it('a longer array appends new nodes with the next ranks, in order', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const last = idOf(root.todos.at(2))
    c.transaction(() => { root.todos = [todo('t0'), todo('t1'), todo('t2'), todo('n1'), todo('n2')] })
    expect(batches[0].patches).toEqual([
      { op: 'add', path: '/todos/o:1:0', value: { $id: 'o:1:0', title: 'n1', done: false }, after: last },
      { op: 'add', path: '/todos/o:1:1', value: { $id: 'o:1:1', title: 'n2', done: false }, after: 'o:1:0' },
    ])
    expect(idsOf(root.todos).slice(3)).toEqual(['o:1:0', 'o:1:1'])
  })

  // 13
  it('an empty array empties the list', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const l = root.todos
    const was = l.toArray()
    c.transaction(() => { root.todos = [] })
    expect(opsOf(batches[0])).toEqual(['remove', 'remove', 'remove'])
    expect(was.every((t: any) => !isAlive(t))).toBe(true)
    expect(root.todos).toBe(l)
    expect(l.length).toBe(0)
  })

  // 14
  it('wake-ups: length, at(i).title and the order channel each wake for their own change only', () => {
    const { c, root } = boardRig()
    const onLength = watch(c, () => { void root.todos.length })
    const onTitle = watch(c, () => { void root.todos.at(1).title })
    const onOrder = watch(c, () => { void root.todos.toArray() })
    c.transaction(() => { root.todos = [todo('t0'), todo('T1'), todo('t2')] }) // one title changes
    expect([onLength.runs, onTitle.runs, onOrder.runs]).toEqual([1, 2, 1])
    c.transaction(() => { root.todos = [todo('t0'), todo('T1')] }) // shorter
    expect([onLength.runs, onTitle.runs, onOrder.runs]).toEqual([2, 2, 2])
  })
})

// ---- a list of models given instances or $id: by identity ---------------------------------------------------------------

describe('a list of models given instances or $id: by identity', () => {
  // 15
  it('the instances filtered: the others leave, the kept ones are the same instances', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const [a, b, cc] = root.todos.toArray()
    const idb = idOf(b) // read before the step: a dead node has no id (DEAD_INSTANCE)
    c.transaction(() => { root.todos = root.todos.toArray().filter((t: any) => t.title !== 't1') })
    expect(batches[0].patches).toEqual([{ op: 'remove', path: `/todos/${idb}` }])
    expectSame(root.todos.toArray(), [a, cc])
    expect(isAlive(b)).toBe(false)
  })

  // 16
  it('the instances in another order: moves below the threshold, one reorder above it', () => {
    const three = boardRig({ inverse: true })
    const was = three.root.todos.toArray()
    const r3 = play(three, (root: any) => { root.todos = root.todos.toArray().reverse() })
    expect(r3.batch.patches.length).toBeGreaterThan(0)
    expect(opsOf(r3.batch).every((o: string) => o === 'move')).toBe(true)
    expectSame(three.root.todos.toArray(), was.slice().reverse())

    const four = rigOf(Board, { name: 'b', todos: [todo('w'), todo('x'), todo('y'), todo('z')] } as any, { inverse: true })
    const ids = idsOf(four.root.todos)
    const r4 = play(four, (root: any) => { root.todos = root.todos.toArray().reverse() })
    expect(r4.batch.patches).toEqual([{ op: 'reorder', path: '/todos', order: ids.slice().reverse() }])
  })

  // 17
  it('entries with $id keep their node and take the content; an element without $id is a new node', () => {
    const rig = boardRig({ inverse: true })
    const { root } = rig
    const [a, b, cc] = root.todos.toArray()
    const [ida, , idc] = [a, b, cc].map(idOf)
    play(rig, () => {
      root.todos = [named(idc, 't2x'), todo('new'), named(ida, 't0')]
    })
    expect(isAlive(b)).toBe(false)
    expect(cc.title).toBe('t2x')
    expect(a.title).toBe('t0')
    expect(idsOf(root.todos)).toEqual([idc, 'o:1:0', ida])
    expect(root.todos.at(0)).toBe(cc)
    expect(root.todos.at(2)).toBe(a)
    expect(root.todos.at(1).title).toBe('new')
  })

  // 18
  it('the wire form of the list is an entry: given back it changes nothing; with a cell taken out it removes that element', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const [a, b, cc] = root.todos.toArray()
    const idb = idOf(b) // read before the step: a dead node has no id (DEAD_INSTANCE)
    c.transaction(() => { root.todos = copyOf(c.getHydration().state.todos) })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    const w = copyOf(c.getHydration().state.todos)
    w.$list.splice(1, 1)
    c.transaction(() => { root.todos = w })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'remove', path: `/todos/${idb}` }])
    expectSame(root.todos.toArray(), [a, cc])
    expect(isAlive(b)).toBe(false)
  })

  // 19
  it('an instance from another list is moved in', () => {
    const rig = boardRig({ inverse: true })
    const { root } = rig
    const old = root.archive.at(0)
    const { batch } = play(rig, () => { root.todos = [...root.todos.toArray(), root.archive.at(0)] })
    expect(root.archive.length).toBe(0)
    expect(root.todos.at(3)).toBe(old)
    expect(isAlive(old)).toBe(true)
    expect(opsOf(batch).every((o: string) => o === 'move')).toBe(true)
    expect(batch.patches.length).toBeGreaterThan(0)
  })

  // 20
  it('the same node named twice is INVALID_VALUE', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const t = root.todos.at(0)
    const id = idOf(t)
    const before = copyOf(c.getHydration())
    expectCode(() => c.transaction(() => { root.todos = [t, t] }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.todos = [named(id, 'x'), named(id, 'y')] }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.todos = [t, named(id, 'x')] }), 'INVALID_VALUE')
    expect(copyOf(c.getHydration())).toEqual(before)
    expect(batches).toHaveLength(0)
    expect(root.todos.at(0)).toBe(t)
    expect(isAlive(t)).toBe(true)
    // named once, the same node is fine (control: the refusals above are about the repetition, not about plain data)
    c.transaction(() => { root.todos = [named(id, 'x')] })
    expect(root.todos.length).toBe(1)
    expect(root.todos.at(0)).toBe(t)
    expect(t.title).toBe('x')
  })

  // 21
  it('a node the entry drops while a plain reference points at it: DANGLING_REFERENCE; with nullify the reference becomes null', () => {
    const { c, root, batches } = holderRig()
    const [a, b] = root.todos.toArray()
    expect(root.who).toBe(a)
    expect(root.leafy.lead).toBe(b)
    const before = copyOf(c.getHydration())
    expectCode(() => c.transaction(() => { root.todos = [named('b', 'B'), named('c', 'C')] }), 'DANGLING_REFERENCE')
    expect(copyOf(c.getHydration())).toEqual(before)
    expect(isAlive(a)).toBe(true)
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.todos = [named('a', 'A'), named('c', 'C')] }) // b is the nullify target
    expect(isAlive(b)).toBe(false)
    expect(root.leafy.lead).toBe(null)
    expect(root.who).toBe(a)
    expect(batches[0].patches).toEqual(expect.arrayContaining([
      { op: 'remove', path: '/todos/b' },
      { op: 'replace', path: '/leafy/lead', value: null },
    ]))
  })

  // 22
  it('a kept node keeps its referrers: no patch for the reference', () => {
    const { c, root, batches } = holderRig()
    const a = root.todos.at(0)
    expect(root.who).toBe(a)
    c.transaction(() => { root.todos = [todo('A2'), todo('B'), todo('C')] }) // by position: a stays and takes 'A2'
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/todos/a/title', value: 'A2' }])
    expect(root.who).toBe(a)
    expect(root.todos.at(0)).toBe(a)
    expect(a.title).toBe('A2')
  })
})

// ---- lists of primitives, maps, sets ------------------------------------------------------------------------------------

describe('lists of primitives, maps, sets', () => {
  // 23
  // Changed by decision D7 final (choice 60, 2026-12-20): scalars are matched by value with a Myers diff, no longer by
  // position. The cell of 'x' is kept; 'y' leaves; 'z' and 'w' are new cells (a change of value is a removal and an
  // insertion, never a replace).
  it('a list of primitives given an array: matched by value (Myers), the kept cells keep their ids, a changed value is a new cell', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const [idX, idY] = c.getHydration().state.tags.$list.map((x: any) => x.$id)
    c.transaction(() => { root.tags = ['x', 'z', 'w'] })
    expect(byPath(batches[0].patches)).toEqual(byPath([
      { op: 'remove', path: `/tags/${idY}` },
      { op: 'add', path: '/tags/o:1:0', value: 'z', after: idX },
      { op: 'add', path: '/tags/o:1:1', value: 'w', after: 'o:1:0' },
    ]))
    expect(root.tags.toArray()).toEqual(['x', 'z', 'w'])
    expect(c.getHydration().state.tags.$list.map((x: any) => x.$id)).toEqual([idX, 'o:1:0', 'o:1:1'])
  })

  // 24
  it('the same array is an empty step; a shorter one removes cells from the end', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const ids = c.getHydration().state.tags.$list.map((x: any) => x.$id)
    c.transaction(() => { root.tags = ['x', 'y'] })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    c.transaction(() => { root.tags = ['x'] })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'remove', path: `/tags/${ids[1]}` }])
    expect(root.tags.toArray()).toEqual(['x'])
    c.transaction(() => { root.tags = [] })
    expect(batches[1].patches).toEqual([{ op: 'remove', path: `/tags/${ids[0]}` }])
    expect(root.tags.length).toBe(0)
  })

  // 25
  it('a map given a record: by key; absent keys deleted, new keys appended, kept keys stay in place', () => {
    const { c, root, batches } = richRig()
    c.transaction(() => { root.scores = { c: 3, a: 10, d: 4 } })
    expect(Array.from(root.scores.keys())).toEqual(['a', 'c', 'd'])
    expect(byPath(batches[0].patches)).toEqual(byPath([
      { op: 'replace', path: '/scores/a', value: 10 },
      { op: 'remove', path: '/scores/b' },
      { op: 'add', path: '/scores/d', value: 4, after: 'c' },
    ]))
    expect(root.scores.get('a')).toBe(10)
    expect(root.scores.get('d')).toBe(4)
  })

  // 26
  it('a map of models given a record: the model under a key is kept and takes the content', () => {
    const { c, root, batches } = richRig()
    const [k1, k2] = [root.byKey.get('k1'), root.byKey.get('k2')]
    c.transaction(() => { root.byKey = { k2: todo('y2'), k1: todo('x'), k3: todo('z') } })
    expect(root.byKey.get('k1')).toBe(k1)
    expect(root.byKey.get('k2')).toBe(k2)
    expect(k2.title).toBe('y2')
    expect(idOf(root.byKey.get('k3'))).toBe('o:1:0')
    expect(Array.from(root.byKey.keys())).toEqual(['k1', 'k2', 'k3'])
    expect(byPath(batches[0].patches)).toEqual(byPath([
      { op: 'replace', path: '/byKey/k2/title', value: 'y2' },
      { op: 'add', path: '/byKey/k3', value: { $id: 'o:1:0', title: 'z', done: false }, after: 'k2' },
    ]))
  })

  // 27
  it('a map given its wire form takes its order too', () => {
    const rig = rigOf(Board, { name: 'b', byKey: { k1: todo('1'), k2: todo('2'), k3: todo('3'), k4: todo('4') } } as any, { inverse: true })
    const { c, root } = rig
    const kept = Array.from(root.byKey.values())
    const w = copyOf(c.getHydration().state.byKey)
    w.$map.reverse()
    const { batch } = play(rig, () => { root.byKey = w })
    expect(batch.patches).toEqual([{ op: 'reorder', path: '/byKey', order: ['k4', 'k3', 'k2', 'k1'] }])
    expect(Array.from(root.byKey.keys())).toEqual(['k4', 'k3', 'k2', 'k1'])
    expectSame(Array.from(root.byKey.values()), kept.slice().reverse())
  })

  // 28
  it('a set given an array: added, removed, in the order of the array; the same array is an empty step', () => {
    const rig = richRig()
    const { c, root, batches } = rig
    const { batch } = play(rig, () => { root.labels = ['c', 'd', 'a'] })
    expect(Array.from(root.labels.values())).toEqual(['c', 'd', 'a'])
    expect(batches).toHaveLength(1)
    expect(batch.patches.find((p: any) => p.op === 'remove').path).toBe('/labels/b')
    expect(batch.patches.find((p: any) => p.op === 'add').path).toBe('/labels/d')
    c.transaction(() => { root.labels = ['c', 'd', 'a'] })
    c.transaction(() => { root.labels = ['c', 'd', 'd', 'a'] }) // a value given twice counts once
    expect(batches).toHaveLength(1)
    expect(c.batchId).toBe(1)
  })

  // 29
  it('a collection is never replaced: the same collection instance before and after', () => {
    const { c, root } = richRig()
    const held = { todos: root.todos, tags: root.tags, scores: root.scores, labels: root.labels, byKey: root.byKey }
    c.transaction(() => {
      root.todos = [todo('n')]
      root.tags = ['q']
      root.scores = { z: 1 }
      root.labels = ['z']
      root.byKey = { k: todo('k') }
    })
    expect(root.todos).toBe(held.todos)
    expect(root.tags).toBe(held.tags)
    expect(root.scores).toBe(held.scores)
    expect(root.labels).toBe(held.labels)
    expect(root.byKey).toBe(held.byKey)
    expect(held.todos.length).toBe(1)
    expect(held.byKey.get('k').title).toBe('k')
  })

  // 30
  it('a collection instance of another field is not an entry: INVALID_VALUE; the collection it holds is no change', () => {
    const { c, root, batches } = boardRig()
    const was = root.todos
    expectCode(() => c.transaction(() => { root.todos = root.archive }), 'INVALID_VALUE') // pin
    c.transaction(() => { root.todos = root.todos })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(root.todos).toBe(was)
    expect(root.todos.length).toBe(3)
  })
})

// ---- the leaves of a kept node ------------------------------------------------------------------------------------------

describe('the leaves of a kept node', () => {
  const entryOf = (root: any, change: Record<string, any> = {}): any => ({
    ...getSnapshot(root.leafy), cfg: root.leafy.cfg, cfgC: root.leafy.cfgC, ...change,
  })

  // 31
  it('frozen by reference: the same object is no change, an equal copy is a replace; by content an equal copy is no change', () => {
    const { c, root, batches } = holderRig()
    c.transaction(() => { root.leafy = entryOf(root) })
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.leafy = entryOf(root, { cfg: { a: 1 } }) })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/leafy/cfg', value: { a: 1 } }])
    c.transaction(() => { root.leafy = entryOf(root, { cfgC: { a: 1 } }) }) // content: equal copy
    expect(batches).toHaveLength(1)
    c.transaction(() => { root.leafy = entryOf(root, { cfgC: { a: 2 } }) })
    expect(batches).toHaveLength(2)
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/leafy/cfgC', value: { a: 2 } }])
    expect(root.leafy.cfgC).toEqual({ a: 2 })
  })

  // 32
  it('opaque: an absent key or the marker keeps the value and does not call the factory; null empties the field; another object is a replace with the marker', () => {
    const { c, root, batches } = holderRig()
    const sock = root.leafy.sock
    const made = socketsMade
    const withoutSock = (): any => { const e = entryOf(root); delete e.sock; return e }
    c.transaction(() => { root.leafy = withoutSock() })
    c.transaction(() => { root.leafy = entryOf(root, { sock: { $opaque: 'Socket' } }) })
    expect(batches).toHaveLength(0)
    expect(root.leafy.sock).toBe(sock)
    expect(socketsMade).toBe(made)
    const other = new Socket(7)
    c.transaction(() => { root.leafy = entryOf(root, { sock: other }) })
    expect(root.leafy.sock).toBe(other)
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/leafy/sock', value: { $opaque: 'Socket' } }])
    c.transaction(() => { root.leafy = entryOf(root, { sock: other }) }) // the same object: no change
    expect(batches).toHaveLength(1)
    c.transaction(() => { root.leafy = entryOf(root, { sock: null }) })
    expect(root.leafy.sock).toBe(null)
    expect(batches).toHaveLength(2)
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/leafy/sock', value: null }])
    expect(socketsMade).toBe(made)
  })

  // 33
  it('custom: a state of the same text changes nothing and hydrate is not called', () => {
    const { c, root, batches } = holderRig()
    const g: Gauge = root.leafy.gauge
    const calls = g.hydrateCalls.length
    c.transaction(() => { root.leafy = entryOf(root, { gauge: { $custom: 'Gauge', state: { n: 0 } } }) })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(root.leafy.gauge).toBe(g)
    expect(g.hydrateCalls).toHaveLength(calls)
  })

  // 34
  it('custom: another state goes to the object held through hydrate, one replace, no signal back; a refused step hydrates the previous state back', () => {
    const { c, root, batches } = holderRig()
    const g: Gauge = root.leafy.gauge
    const calls = g.hydrateCalls.length
    const state = { n: 5 }
    c.transaction(() => { root.leafy = entryOf(root, { gauge: { $custom: 'Gauge', state } }) })
    expect(root.leafy.gauge).toBe(g)
    expect(g.n).toBe(5)
    expect(g.hydrateCalls).toHaveLength(calls + 1)
    expect(g.hydrateCalls[calls]).toEqual({ n: 5 })
    expect(g.hydrateCalls[calls]).not.toBe(state) // a copy
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/leafy/gauge', value: { $custom: 'Gauge', state: { n: 5 } } }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/leafy/gauge', value: { $custom: 'Gauge', state: { n: 0 } } }])
    expect(c.batchId).toBe(1)
    // a refused step: the object is given its previous state back
    const calls2 = g.hydrateCalls.length
    expect(() => c.transaction(() => {
      root.leafy = entryOf(root, { gauge: { $custom: 'Gauge', state: { n: 7 } } })
      throw new Error('boom')
    })).toThrow('boom')
    expect(root.leafy.gauge).toBe(g)
    expect(g.n).toBe(5)
    expect(g.hydrateCalls.slice(calls2)).toEqual([{ n: 7 }, { n: 5 }])
    expect(batches).toHaveLength(1)
    expect(c.getSnapshot().leafy.gauge).toEqual({ $custom: 'Gauge', state: { n: 5 } })
  })

  // 35
  it('reference: the same $ref is no change; another one is one replace; the instance is accepted in place of the marker', () => {
    const { c, root, batches } = holderRig()
    const [a, , cc] = root.todos.toArray()
    c.transaction(() => { root.leafy = entryOf(root, { lead: { $ref: 'b' } }) })
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.leafy = entryOf(root, { lead: { $ref: 'c' } }) })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/leafy/lead', value: { $ref: 'c' } }])
    expect(root.leafy.lead).toBe(cc)
    c.transaction(() => { root.leafy = entryOf(root, { lead: a }) })
    expect(batches).toHaveLength(2)
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/leafy/lead', value: { $ref: 'a' } }])
    expect(root.leafy.lead).toBe(a)
    c.transaction(() => { root.leafy = entryOf(root, { lead: cc }) })
    c.transaction(() => { root.leafy = entryOf(root, { lead: cc }) })
    expect(batches).toHaveLength(3)
  })

  // 36
  it('a $ref to a node that the same entry creates with its $id is resolved at the end; a $ref with no instance is INVALID_VALUE', () => {
    const { c, root, batches } = holderRig()
    c.transaction(() => {
      root.team = { lead: { $ref: 'n:1' }, members: [{ $id: 'n:1', title: 'n', done: false }] }
    })
    expect(root.team.lead).toBe(root.team.members.at(0))
    expect(idOf(root.team.members.at(0))).toBe('n:1')
    expect(batches).toHaveLength(1)
    const before = copyOf(c.getHydration())
    expectCode(() => c.transaction(() => {
      root.team = { lead: { $ref: 'nope' }, members: [{ $id: 'n:1', title: 'n', done: false }] }
    }), 'INVALID_VALUE')
    expect(copyOf(c.getHydration())).toEqual(before)
    expect(batches).toHaveLength(1)
  })
})

// ---- set, map.set and the insertions ----------------------------------------------------------------------------------

describe('set, map.set and the insertions', () => {
  // 37
  it('list.set(i, entry) reconciles the occupant of the position', () => {
    const rig = boardRig({ inverse: true })
    const { c, root, batches } = rig
    const [a, b, cc] = root.todos.toArray()
    const idb = idOf(b)
    c.transaction(() => { root.todos.set(1, todo('t1')) }) // identical
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.todos.set(1, named(idb, 't1')) }) // the $id of the occupant, identical
    expect(batches).toHaveLength(0)
    play(rig, () => { root.todos.set(1, todo('S')) })
    expect(root.todos.at(1)).toBe(b)
    expect(b.title).toBe('S')
    expect(batches[0].patches).toEqual([{ op: 'replace', path: `/todos/${idb}/title`, value: 'S' }])
    expectSame(root.todos.toArray(), [a, b, cc])
  })

  // 38
  it('map.set(key, entry): the occupant of the key is kept; a new key builds a node', () => {
    const { c, root, batches } = richRig()
    const k1 = root.byKey.get('k1')
    c.transaction(() => { root.byKey.set('k1', todo('x')) }) // identical
    expect(batches).toHaveLength(0)
    c.transaction(() => {
      root.byKey.set('k1', todo('x2'))
      root.byKey.set('k9', todo('new'))
    })
    expect(root.byKey.get('k1')).toBe(k1)
    expect(k1.title).toBe('x2')
    expect(idOf(root.byKey.get('k9'))).toBe('o:1:0')
    expect(byPath(batches[0].patches)).toEqual(byPath([
      { op: 'replace', path: '/byKey/k1/title', value: 'x2' },
      { op: 'add', path: '/byKey/k9', value: { $id: 'o:1:0', title: 'new', done: false }, after: 'k2' },
    ]))
  })

  // 39
  it('push, unshift, insert and splice build a node from an entry, ids in order; an entry with the $id of an element of the same list is ALREADY_IN_LIST', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const [a, b, cc] = root.todos.toArray()
    c.transaction(() => {
      root.todos.push(todo('p'))
      root.todos.unshift(todo('u'))
      root.todos.insert(1, todo('i'))
      root.todos.splice(2, 0, todo('s'))
    })
    expect(root.todos.toArray().map((t: any) => t.title)).toEqual(['u', 'i', 's', 't0', 't1', 't2', 'p'])
    expect(idOf(root.todos.at(6))).toBe('o:1:0') // p
    expect(idOf(root.todos.at(0))).toBe('o:1:1') // u
    expect(idOf(root.todos.at(1))).toBe('o:1:2') // i
    expect(idOf(root.todos.at(2))).toBe('o:1:3') // s
    expect(root.todos.at(3)).toBe(a)
    expect(root.todos.at(4)).toBe(b)
    expect(root.todos.at(5)).toBe(cc)
    expect(batches).toHaveLength(1)
    expect(opsOf(batches[0])).toEqual(['add', 'add', 'add', 'add'])
    const before = copyOf(c.getHydration())
    expectCode(() => c.transaction(() => { root.todos.push(named(idOf(a), 'x')) }), 'ALREADY_IN_LIST')
    expectCode(() => c.transaction(() => { root.todos.unshift(named(idOf(a), 'x')) }), 'ALREADY_IN_LIST')
    expectCode(() => c.transaction(() => { root.todos.insert(0, named(idOf(a), 'x')) }), 'ALREADY_IN_LIST')
    expectCode(() => c.transaction(() => { root.todos.splice(0, 0, named(idOf(a), 'x')) }), 'ALREADY_IN_LIST')
    expect(copyOf(c.getHydration())).toEqual(before)
  })
})

// ---- errors -----------------------------------------------------------------------------------------------------------

describe('errors', () => {
  // 40 (pin)
  it('what is neither an instance nor plain data is INVALID_VALUE', () => {
    const { c, root, batches } = boardRig()
    class Thing { x = 1 }
    const bad: any[] = [5, 'text', () => 1, new Thing(), new Map(), new Set()]
    for (const v of bad) {
      expectCode(() => c.transaction(() => { root.pinned = v }), 'INVALID_VALUE')
      expectCode(() => c.transaction(() => { root.todos = v }), 'INVALID_VALUE')
    }
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(root.todos.length).toBe(3)
    expect(root.pinned).toBe(null)
  })

  // 41
  it('a missing required key is SCHEMA_ERROR, a value of the wrong type INVALID_VALUE; the step is refused and nothing changed', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const before = copyOf(c.getHydration())
    expectCode(() => c.transaction(() => { root.pinned = { title: 'x' } }), 'SCHEMA_ERROR') // a new node
    expectCode(() => c.transaction(() => { root.todos = [{ title: 't0' }, todo('t1'), todo('t2')] }), 'SCHEMA_ERROR') // a kept node
    expectCode(() => c.transaction(() => { root.pinned = { title: 5, done: false } }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.todos = [todo('t0'), { title: 'x', done: 'no' }, todo('t2')] }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.todos = [todo('t0'), todo('t1'), todo('t2'), { title: 5, done: false }] }), 'INVALID_VALUE') // a new node
    expect(copyOf(c.getHydration())).toEqual(before)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  // 42
  it('a $id of another model, or that is not a non-empty string, is INVALID_VALUE; of an ancestor, CYCLE', () => {
    const { c, root } = holderRig()
    const before = copyOf(c.getHydration())
    expectCode(() => c.transaction(() => { root.outer = { $id: 'l', n: 1, inner: { a: todo('A'), b: todo('B') } } }), 'INVALID_VALUE') // a Leafy
    for (const bad of ['', 5, null, true, {}]) {
      expectCode(() => c.transaction(() => { root.todos = [{ $id: bad, title: 'x', done: false }] }), 'INVALID_VALUE')
    }
    expect(copyOf(c.getHydration())).toEqual(before)

    const tree = rigOf(Tree, { name: 'r', kids: [{ name: 'k', kids: [] }] } as any)
    const kid = tree.root.kids.at(0)
    const treeBefore = copyOf(tree.c.getHydration())
    expectCode(() => tree.c.transaction(() => { kid.kids.push({ $id: idOf(tree.root), name: 'x' }) }), 'CYCLE')
    expectCode(() => tree.c.transaction(() => { kid.kids = [{ $id: idOf(kid), name: 'x' }] }), 'CYCLE')
    expect(copyOf(tree.c.getHydration())).toEqual(treeBefore)
  })

  // 43
  it('an error caught inside the transaction dooms it: TRANSACTION_DOOMED; outside a transaction: WRITE_OUTSIDE_STEP', () => {
    const { c, root, batches } = boardRig()
    expectCode(() => c.transaction(() => {
      try { root.pinned = 5 } catch { /* caught, the transaction is doomed all the same */ }
      root.name = 'other'
    }), 'TRANSACTION_DOOMED')
    expectCode(() => c.transaction(() => {
      try { root.todos = [{ title: 'x' }] } catch { /* caught */ }
    }), 'TRANSACTION_DOOMED')
    expect(root.name).toBe('b')
    expect(batches).toHaveLength(0)
    // control: a valid entry inside a step, with the same try/catch, raises nothing and the step commits
    expect(() => c.transaction(() => { try { root.pinned = todo('ok') } catch { /* none expected */ } })).not.toThrow()
    expect(root.pinned.title).toBe('ok')
    expectCode(() => { root.pinned = todo('x') }, 'WRITE_OUTSIDE_STEP')
    expectCode(() => { root.todos = [] }, 'WRITE_OUTSIDE_STEP')
    expectCode(() => { root.todos = [todo('t0'), todo('t1'), todo('t2')] }, 'WRITE_OUTSIDE_STEP') // even identical content
    expectCode(() => { root.tags = ['x', 'y'] }, 'WRITE_OUTSIDE_STEP')
    expectCode(() => { root.todos.push(todo('x')) }, 'WRITE_OUTSIDE_STEP')
    expect(root.todos.length).toBe(3)
  })
})

// ---- replica, inverse, ids ----------------------------------------------------------------------------------------------

describe('replica, inverse, ids', () => {
  const cases: Array<[string, (root: any) => void]> = [
    ['an empty nullable field', root => { root.pinned = todo('P') }],
    ['a node moved in by its $id', root => { root.pinned = { $id: idOf(root.todos.at(1)), title: 'moved', done: true } }],
    ['a list by position, shorter, one title changed', root => { root.todos = [todo('t0'), todo('T1')] }],
    ['a list by position, longer', root => { root.todos = [todo('t0'), todo('t1'), todo('t2'), todo('n1'), todo('n2')] }],
    ['a list by identity, reversed', root => { root.todos = root.todos.toArray().reverse() }],
    ['a list by identity, with a new node and a node from another list', root => {
      root.todos = [named(idOf(root.todos.at(2)), 't2x'), todo('new'), root.archive.at(0)]
    }],
    ['a list of primitives', root => { root.tags = ['x', 'z', 'w'] }],
    ['a map of primitives', root => { root.scores = { c: 3, a: 10, d: 4 } }],
    ['a set', root => { root.labels = ['c', 'd', 'a'] }],
    ['a map of models', root => { root.byKey = { k2: todo('y2'), k1: todo('x'), k3: todo('z') } }],
  ]

  // 44
  it('every batch of a reconciliation replays on the wire before, applies on a replica that keeps its identities, and its inverse gives the wire before back', () => {
    expect(cases).toHaveLength(10)
    for (const [name, body] of cases) {
      const rig = richRig()
      const { c, root } = rig
      const replica = replicaOf(Board, c)
      const tableBefore = boardTable(replica.root)
      const before = wireOf(c)
      c.transaction(() => { body(root) })
      expect({ name, batches: rig.batches.length }).toEqual({ name, batches: 1 })
      const batch = rig.batches[0]
      const after = wireOf(c)
      expectBatchReplays(before, after, copyOf(batch.patches))
      expectBatchReplays(after, before, copyOf(batch.inverse))
      feed(replica, batch)
      expect({ name, wire: fingerprint(wireOf(replica)) }).toEqual({ name, wire: fingerprint(after) })
      expectSameIdentities(tableBefore, boardTable(replica.root))
      // the inverse, through applyBatch, gives the wire before back
      replica.applyBatch({ id: replica.batchId + 1, origin: 'inv', patches: copyOf(batch.inverse) })
      expect({ name, wire: fingerprint(wireOf(replica)) }).toEqual({ name, wire: fingerprint(before) })
      // and the inverse applied by the reference applier on the wire after does too
      expect(fingerprint(applyPatches(after, copyOf(batch.inverse)))).toBe(fingerprint(before))
    }
  })

  // 45
  it('the same step on the same state mints the same ids; a refused step leaves no trace', () => {
    const entry = (): any[] => [todo('t0'), todo('t1'), todo('t2'), todo('n1'), todo('n2'), todo('n3')]
    const one = richRig({ origin: 'same' })
    const two = richRig({ origin: 'same' })
    expect(() => one.c.transaction(() => { one.root.todos = entry(); throw new Error('boom') })).toThrow('boom')
    expect(one.batches).toHaveLength(0)
    one.c.transaction(() => { one.root.todos = entry() })
    two.c.transaction(() => { two.root.todos = entry() })
    const minted = idsOf(one.root.todos).slice(3)
    expect(minted).toEqual(['same:1:0', 'same:1:1', 'same:1:2'])
    expect(idsOf(two.root.todos)).toEqual(idsOf(one.root.todos))
    expect(copyOf(one.batches[0].patches)).toEqual(copyOf(two.batches[0].patches))
  })

  // 46
  it('identical content with alwaysEmit: lastBatch stays undefined', () => {
    const c: any = createContainer(Board, {
      input: { name: 'b', todos: [todo('t0'), todo('t1')], tags: ['x'] } as any, alwaysEmit: true,
    } as any)
    const root = c.root
    c.transaction(() => {
      root.todos = [todo('t0'), todo('t1')]
      root.tags = ['x']
      root.name = 'b'
    })
    expect(c.lastBatch).toBeUndefined()
    expect(c.batchId).toBe(0)
    c.transaction(() => { root.todos = [todo('t0'), todo('T1')] })
    expect(c.lastBatch).toBeDefined()
    expect(c.lastBatch.patches).toHaveLength(1)
  })
})

// ---- a node named elsewhere in the entry is never matched by place --------------------------------------------------------
// (choice 55, "Precision, decided by the design arbiter, 2026-12-19"; tests 47 to 57)

const Row = model('Row', { cell: Todo })
const Grid = model('Grid', { rows: list(Row), spare: list(Row) })
const Shelf = model('Shelf', { first: nullable(Todo), items: list(Todo), last: nullable(Todo) })
const Room = model('Room', { shelf: Shelf })
const Box = model('Box', { cfg: frozen({}), item: Todo })
const Crate = model('Crate', { box: Box })

const roomRig = (): any =>
  rigOf(Room, { shelf: { first: null, items: [todo('t0'), todo('t1'), todo('t2')], last: null } }, { inverse: true })

const gridRig = (): any =>
  rigOf(Grid, { rows: [{ cell: todo('c0') }, { cell: todo('c1') }], spare: [] }, { inverse: true })

const hasNoneOf = (batch: any, ops: string[]): void => {
  for (const op of opsOf(batch)) expect(ops).not.toContain(op)
}

describe('a node named elsewhere in the entry is never matched by place', () => {
  // 47
  it('a field whose occupant is named later in the entry takes a new node; the occupant moves and is written once', () => {
    const rig = rigOf(Outer, { n: 1, inner: { a: todo('A'), b: todo('B') } }, { inverse: true })
    const { root } = rig
    const a0 = root.inner.a
    const b0 = root.inner.b
    play(rig, r => { r.inner = { a: todo('N'), b: { $id: idOf(a0), title: 'A', done: false } } })
    expect(root.inner.b).toBe(a0)
    expect(a0.title).toBe('A')
    expect(root.inner.a).not.toBe(a0)
    expect(root.inner.a).not.toBe(b0)
    expect(idOf(root.inner.a)).toBe('o:1:0')
    expect(root.inner.a.title).toBe('N')
    expect(isAlive(b0)).toBe(false)
  })

  // 48
  it('the same with the name read before the place: the same result', () => {
    const rig = rigOf(Outer, { n: 1, inner: { a: todo('A'), b: todo('B') } }, { inverse: true })
    const { root } = rig
    const a0 = root.inner.a
    const b0 = root.inner.b
    play(rig, r => { r.inner = { a: { $id: idOf(b0), title: 'B', done: false }, b: todo('N') } })
    expect(root.inner.a).toBe(b0)
    expect(b0.title).toBe('B')
    expect(root.inner.b).not.toBe(a0)
    expect(root.inner.b).not.toBe(b0)
    expect(idOf(root.inner.b)).toBe('o:1:0')
    expect(root.inner.b.title).toBe('N')
    expect(isAlive(a0)).toBe(false)
  })

  // 49
  it('a list read by position sets aside the occupants named elsewhere: the others keep their node, whether the name is read before or after the list', () => {
    const one = roomRig()
    const [t0, t1, t2] = one.root.shelf.items.toArray()
    const first = play(one, r => {
      r.shelf = { first: { $id: idOf(t0), title: 't0', done: false }, items: [todo('t1'), todo('t2')], last: null }
    })
    expect(one.root.shelf.first).toBe(t0)
    expectSame(one.root.shelf.items.toArray(), [t1, t2])
    hasNoneOf(first.batch, ['add', 'remove', 'replace'])

    const two = roomRig()
    const [u0, u1, u2] = two.root.shelf.items.toArray()
    const second = play(two, r => {
      r.shelf = { first: null, items: [todo('t0'), todo('t2')], last: { $id: idOf(u1), title: 't1', done: false } }
    })
    expectSame(two.root.shelf.items.toArray(), [u0, u2])
    expect(two.root.shelf.last).toBe(u1)
    hasNoneOf(second.batch, ['add', 'remove', 'replace'])
    for (const t of [u0, u1, u2]) expect(isAlive(t)).toBe(true)
  })

  // 50
  it('by position, with an occupant named elsewhere and as many elements as before: the last element is a new node', () => {
    const rig = roomRig()
    const [t0, t1, t2] = rig.root.shelf.items.toArray()
    play(rig, r => {
      r.shelf = {
        first: null, items: [todo('x'), todo('y'), todo('z')], last: { $id: idOf(t0), title: 't0', done: false },
      }
    })
    const items = rig.root.shelf.items.toArray()
    expect(items).toHaveLength(3)
    expect(items[0]).toBe(t1)
    expect(items[1]).toBe(t2)
    expect(items.map((t: any) => t.title)).toEqual(['x', 'y', 'z'])
    expect(idOf(items[2])).toBe('o:1:0')
    expect(rig.root.shelf.last).toBe(t0)
    expect(t0.title).toBe('t0')
  })

  // 51
  it('a map key whose occupant is named under another key takes a new node and keeps its rank', () => {
    const boardOf = (): any =>
      rigOf(Board, { name: 'b', byKey: { k1: todo('v1'), k2: todo('v2'), k3: todo('v3') } } as any, { inverse: true })
    const one = boardOf()
    const [v1, v2, v3] = ['k1', 'k2', 'k3'].map(k => one.root.byKey.get(k))
    play(one, r => {
      r.byKey = { k1: todo('n'), k2: { $id: idOf(v1), title: 'v1', done: false }, k3: todo('v3') }
    })
    expect(one.root.byKey.get('k2')).toBe(v1)
    expect(one.root.byKey.get('k1')).not.toBe(v1)
    expect(idOf(one.root.byKey.get('k1'))).toBe('o:1:0')
    expect(one.root.byKey.get('k1').title).toBe('n')
    expect(isAlive(v2)).toBe(false)
    expect(one.root.byKey.get('k3')).toBe(v3)
    expect(Array.from(one.root.byKey.keys())).toEqual(['k1', 'k2', 'k3'])

    const two = boardOf()
    const [w1, w2, w3] = ['k1', 'k2', 'k3'].map(k => two.root.byKey.get(k))
    play(two, r => {
      r.byKey = { k1: { $id: idOf(w2), title: 'v2', done: false }, k2: todo('n'), k3: todo('v3') }
    })
    expect(two.root.byKey.get('k1')).toBe(w2)
    expect(two.root.byKey.get('k2')).not.toBe(w2)
    expect(idOf(two.root.byKey.get('k2'))).toBe('o:1:0')
    expect(two.root.byKey.get('k2').title).toBe('n')
    expect(isAlive(w1)).toBe(false)
    expect(two.root.byKey.get('k3')).toBe(w3)
    expect(Array.from(two.root.byKey.keys())).toEqual(['k1', 'k2', 'k3'])
  })

  // 52
  it('a node named twice is INVALID_VALUE wherever the two names stand, known or not', () => {
    const rig = roomRig()
    const { c, root, batches } = rig
    const items = root.shelf.items.toArray()
    const before = copyOf(c.getHydration())
    const id0 = idOf(items[0])
    // the same known $id in a field and in an element of a list
    expectCode(() => c.transaction(() => {
      root.shelf = { first: named(id0, 't0'), items: [named(id0, 't0'), todo('x')], last: null }
    }), 'INVALID_VALUE')
    // the three instances in the list, and the $id of one of them in a field
    expectCode(() => c.transaction(() => {
      root.shelf = { first: null, items: [items[0], items[1], items[2]], last: named(idOf(items[1]), 't1') }
    }), 'INVALID_VALUE')
    // an unknown $id, twice in the list
    expectCode(() => c.transaction(() => {
      root.shelf = { first: null, items: [named('ext:1:1', 'u'), named('ext:1:1', 'v')], last: null }
    }), 'INVALID_VALUE')
    // an unknown $id, once in a field and once in the list
    expectCode(() => c.transaction(() => {
      root.shelf = { first: named('ext:1:1', 'u'), items: [named('ext:1:1', 'v')], last: null }
    }), 'INVALID_VALUE')
    expect(copyOf(c.getHydration())).toEqual(before)
    expect(batches).toHaveLength(0)
    expectSame(root.shelf.items.toArray(), items)
    for (const t of items) expect(isAlive(t)).toBe(true)

    // two lists: the same node under two kids
    const tree = rigOf(Tree, {
      name: 'r', kids: [{ name: 'k0', kids: [{ name: 'g', kids: [] }] }, { name: 'k1', kids: [] }],
    } as any)
    const [k0, k1] = tree.root.kids.toArray()
    const g = k0.kids.at(0)
    const G = (): any => ({ $id: idOf(g), name: 'g', kids: [] })
    const treeBefore = copyOf(tree.c.getHydration())
    expectCode(() => tree.c.transaction(() => {
      tree.root.kids = [{ $id: idOf(k0), name: 'k0', kids: [G()] }, { $id: idOf(k1), name: 'k1', kids: [G()] }]
    }), 'INVALID_VALUE')
    expect(copyOf(tree.c.getHydration())).toEqual(treeBefore)
    expect(tree.batches).toHaveLength(0)
    for (const x of [k0, k1, g]) expect(isAlive(x)).toBe(true)
  })

  // 53
  it('a name that empties a required field outside the entry is still REQUIRED_SLOT_VACATED; filled again in the same step it passes', () => {
    const { c, root, batches } = holderRig()
    const a = root.outer.inner.a
    const idA = idOf(a)
    const before = copyOf(c.getHydration())
    expectCode(() => c.transaction(() => {
      root.todos = [...root.todos.toArray(), { $id: idA, title: 'A', done: false }]
    }), 'REQUIRED_SLOT_VACATED')
    expect(copyOf(c.getHydration())).toEqual(before)
    expect(batches).toHaveLength(0)
    c.transaction(() => {
      root.todos = [...root.todos.toArray(), { $id: idA, title: 'A', done: false }]
      root.outer.inner.a = todo('f')
    })
    expect(root.todos.at(3)).toBe(a)
    expect(root.outer.inner.a).not.toBe(a)
    expect(root.outer.inner.a.title).toBe('f')
    expect(isAlive(a)).toBe(true)
  })

  // 54
  it('a node named under a new node while its old place is read by position (replay seed 1337)', () => {
    const one = gridRig()
    const [r0, r1] = one.root.rows.toArray()
    const c0 = r0.cell
    const c1 = r1.cell
    play(one, r => {
      r.rows = [{ cell: todo('n') }, { cell: todo('c0') }, { cell: { $id: idOf(c1), title: 'c1', done: false } }]
    })
    expect(one.root.rows.length).toBe(3)
    expect(one.root.rows.at(0)).toBe(r0)
    expect(one.root.rows.at(1)).toBe(r1)
    expect(r0.cell).toBe(c0)
    expect(c0.title).toBe('n')
    expect(r1.cell).not.toBe(c1)
    expect(idOf(r1.cell)).toBe('o:1:0')
    expect(r1.cell.title).toBe('c0')
    const third = one.root.rows.at(2)
    expect(idOf(third)).toBe('o:1:1')
    expect(third.cell).toBe(c1)
    expect(c1.title).toBe('c1')
    expect(isAlive(c1)).toBe(true)

    const two = gridRig()
    const [s0, s1] = two.root.rows.toArray()
    const d0 = s0.cell
    const d1 = s1.cell
    play(two, r => {
      r.rows = [{ cell: { $id: idOf(d1), title: 'c1', done: false } }, { cell: todo('x') }]
    })
    expect(two.root.rows.length).toBe(2)
    expect(s0.cell).toBe(d1)
    expect(isAlive(d0)).toBe(false)
    expect(idOf(s1.cell)).toBe('o:1:0')
    expect(s1.cell.title).toBe('x')
  })

  // 55
  it('a name below the old place of its node wraps it under a new node: no CYCLE', () => {
    const rig = rigOf(Tree, { name: 'r', kids: [{ name: 'k0', kids: [] }] } as any, { inverse: true })
    const { root } = rig
    const k = root.kids.at(0)
    play(rig, r => {
      r.kids.set(0, { name: 'w', kids: [{ $id: idOf(k), name: 'k', kids: [] }] })
    })
    const w = root.kids.at(0)
    expect(w).not.toBe(k)
    expect(idOf(w)).toBe('o:1:0')
    expect(w.name).toBe('w')
    expect(w.kids.at(0)).toBe(k)
    expect(isAlive(k)).toBe(true)
  })

  // 56
  it('the names are read with the types: a $id key inside a frozen value names nothing', () => {
    const rig = rigOf(Crate, { box: { cfg: {}, item: todo('I') } } as any, { inverse: true })
    const { root } = rig
    const it0 = root.box.item
    // `play` is not used here: the schema-free reference applier of the tests reads any object that carries a `$id` as a
    // node, so it refuses a `replace` of a frozen value that has one (a fault of the tool, not of the core). The batch is
    // replayed by a replica instead, which reads the wire with the schema.
    const replica = replicaOf(Crate, rig.c)
    rig.c.transaction((r: any) => { r.box = { cfg: { $id: idOf(it0) }, item: todo('I') } })
    expect(rig.batches).toHaveLength(1)
    const batch = rig.batches[0]
    feed(replica, batch)
    expect(wireOf(replica)).toEqual(wireOf(rig.c))
    expect(root.box.item).toBe(it0)
    expect(root.box.cfg).toEqual({ $id: idOf(it0) })
    expect(batch.patches).toHaveLength(1)
    expect(batch.patches[0].op).toBe('replace')
    expect(batch.patches[0].path).toBe('/box/cfg')
  })

  // 57
  it('the items of one push share their names', () => {
    const rig = rigOf(Grid, { rows: [{ cell: todo('r') }], spare: [{ cell: todo('d0') }] }, { inverse: true })
    const { root } = rig
    const r0 = root.rows.at(0)
    const s0 = root.spare.at(0)
    const d0 = s0.cell
    play(rig, r => {
      r.rows.push(
        { $id: idOf(s0), cell: todo('n') },
        { cell: { $id: idOf(d0), title: 'd0', done: false } },
      )
    })
    expect(root.rows.length).toBe(3)
    expect(root.rows.at(0)).toBe(r0)
    expect(root.rows.at(1)).toBe(s0)
    expect(root.spare.length).toBe(0)
    expect(s0.cell).not.toBe(d0)
    expect(s0.cell.title).toBe('n')
    expect(root.rows.at(2).cell).toBe(d0)
    expect(isAlive(d0)).toBe(true)
  })
})

// ---- findings of the review of 838d2b5 --------------------------------------------------------------------------------
// (the four tests below are red on 838d2b5 and say what the core must do; spec/API.md section 5)

const Cabinet = model('Cabinet', { first: nullable(Todo), byKey: map(Todo) })
const CabinetBack = model('CabinetBack', { byKey: map(Todo), first: nullable(Todo) })
const Press = model('Press', { m: Cabinet })
const PressBack = model('PressBack', { m: CabinetBack })

describe('review findings of the first reconcile code', () => {
  const threeKeys = (): any => ({ k1: todo('v1'), k2: todo('v2'), k3: todo('v3') })

  // B1
  it('a map key that the map held when the assignment began keeps its rank, even if a name took its node away before the key was read', () => {
    // `first` is read before `byKey` and names the node of k1: k1 builds a new node, and keeps the first rank
    const rig = rigOf(Press, { m: { first: null, byKey: threeKeys() } } as any, { inverse: true })
    const v1 = rig.root.m.byKey.get('k1')
    play(rig, r => {
      r.m = {
        first: { $id: idOf(v1), title: 'v1', done: false },
        byKey: { k1: todo('n'), k2: todo('v2'), k3: todo('v3') },
      }
    })
    expect(rig.root.m.first).toBe(v1)
    expect(rig.root.m.byKey.get('k1')).not.toBe(v1)
    expect(rig.root.m.byKey.get('k1').title).toBe('n')
    expect(Array.from(rig.root.m.byKey.keys())).toEqual(['k1', 'k2', 'k3'])

    // the order of the properties of the entry does not matter
    const back = rigOf(Press, { m: { first: null, byKey: threeKeys() } } as any, { inverse: true })
    const w1 = back.root.m.byKey.get('k1')
    play(back, r => {
      r.m = {
        byKey: { k1: todo('n'), k2: todo('v2'), k3: todo('v3') },
        first: { $id: idOf(w1), title: 'v1', done: false },
      }
    })
    expect(back.root.m.first).toBe(w1)
    expect(Array.from(back.root.m.byKey.keys())).toEqual(['k1', 'k2', 'k3'])
  })

  // B1, the fields declared in the other order
  it('the same when the map field is declared before the field that names the node', () => {
    const rig = rigOf(PressBack, { m: { first: null, byKey: threeKeys() } } as any, { inverse: true })
    const v1 = rig.root.m.byKey.get('k1')
    play(rig, r => {
      r.m = {
        first: { $id: idOf(v1), title: 'v1', done: false },
        byKey: { k1: todo('n'), k2: todo('v2'), k3: todo('v3') },
      }
    })
    expect(rig.root.m.first).toBe(v1)
    expect(Array.from(rig.root.m.byKey.keys())).toEqual(['k1', 'k2', 'k3'])
  })

  // B2
  describe('the ids of the entries of one push, unshift, insert or splice are in depth first order, as written by hand', () => {
    const rowsRig = (): any => rigOf(Grid, { rows: [], spare: [] }, { inverse: true })
    const entries = (): any[] => [{ cell: todo('a') }, { cell: todo('b') }]
    /** Row a, its cell, Row b, its cell. */
    const idsOfRows = (root: any): string[] => root.rows.toArray().flatMap((r: any) => [idOf(r), idOf(r.cell)])
    const depthFirst = ['o:1:0', 'o:1:1', 'o:1:2', 'o:1:3']

    const calls: Array<[string, (rows: any, items: any[]) => void]> = [
      ['push', (rows, items) => { rows.push(...items) }],
      ['unshift', (rows, items) => { rows.unshift(...items) }],
      ['insert', (rows, items) => { rows.insert(0, ...items) }],
      ['splice', (rows, items) => { rows.splice(0, 0, ...items) }],
    ]
    for (const [name, call] of calls) {
      it(`${name} of two entries`, () => {
        const rig = rowsRig()
        play(rig, r => { call(r.rows, entries()) })
        expect(rig.root.rows.toArray().map((r: any) => r.cell.title)).toEqual(['a', 'b'])
        expect(idsOfRows(rig.root)).toEqual(depthFirst)
      })
      it(`${name} of two created instances (control: the same ids)`, () => {
        const rig = rowsRig()
        play(rig, (r, c) => { call(r.rows, entries().map(e => c.create(Row, e))) })
        expect(idsOfRows(rig.root)).toEqual(depthFirst)
      })
    }
    it('root.rows = [...] gives the same ids (control)', () => {
      const rig = rowsRig()
      play(rig, r => { r.rows = entries() })
      expect(idsOfRows(rig.root)).toEqual(depthFirst)
    })
  })

  // B3
  it('a key given as undefined in a record of a map is an absent key: the key is removed', () => {
    const rig = richRig()
    const [x, y] = [rig.root.byKey.get('k1'), rig.root.byKey.get('k2')]
    const { batch } = play(rig, r => { r.byKey = { k1: undefined, k2: todo('y2'), k3: todo('z') } })
    expect(Array.from(rig.root.byKey.keys())).toEqual(['k2', 'k3'])
    expect(isAlive(x)).toBe(false)
    expect(rig.root.byKey.get('k2')).toBe(y)
    expect(y.title).toBe('y2')
    expect(opsOf(batch)).toContain('remove')
  })

  it('a key given as undefined in a record of a map of primitives is an absent key too', () => {
    const rig = richRig()
    play(rig, r => { r.scores = { a: 1, b: undefined, c: 30 } })
    expect(Array.from(rig.root.scores.keys())).toEqual(['a', 'c'])
    expect(rig.root.scores.get('c')).toBe(30)
  })

  it('a record given only undefined keys empties the map; a key that was not there and is undefined is not added', () => {
    const rig = richRig()
    play(rig, r => { r.byKey = { k1: undefined, k2: undefined, k9: undefined } })
    expect(rig.root.byKey.size).toBe(0)
  })

  // B4
  it('push(a, a) with a already in the list is ALREADY_IN_LIST, not INVALID_VALUE; the step leaves no trace', () => {
    const { c, root } = boardRig({ inverse: true })
    const a = root.todos.at(0)
    const before = copyOf(c.getHydration())
    expectCode(() => c.transaction(() => { root.todos.push(a, a) }), 'ALREADY_IN_LIST')
    expectCode(() => c.transaction(() => { root.todos.unshift(a, a) }), 'ALREADY_IN_LIST')
    expectCode(() => c.transaction(() => { root.todos.insert(1, a, a) }), 'ALREADY_IN_LIST')
    expectCode(() => c.transaction(() => { root.todos.splice(1, 0, a, a) }), 'ALREADY_IN_LIST')
    expect(copyOf(c.getHydration())).toEqual(before)
  })
})

// ---- review of the D7 fixes (f6d5e29, 773df25) ------------------------------------------------------------------------

const Carton: any = model('Carton', { name: str, sub: nullable(lazy(() => Drawer)) })
const Drawer: any = model('Drawer', { byKey: map(lazy(() => Carton)) })
const Yard = model('Yard', { cab: nullable(Drawer), crates: list(Carton) })

const crate = (name: string): any => ({ name, sub: null })

describe('review of the D7 fixes: the rank of a map key when its node is named by an instance item', () => {
  // spec section 5, "A node that the entry names..." and "the items that are instances included"
  const yardRig = (): any =>
    rigOf(Yard, { cab: { byKey: { k1: crate('x'), k2: crate('y') } }, crates: [] } as any, { inverse: true })
  /** The entry that carries the drawer `q` with its keys written in the order k2, k1. */
  const carrier = (q: any): any => ({
    name: 'carrier',
    sub: { $id: idOf(q), byKey: { k2: crate('y2'), k1: crate('x2') } },
  })

  const calls: Array<[string, (l: any, items: any[]) => void]> = [
    ['push', (l, items) => { l.push(...items) }],
    ['unshift', (l, items) => { l.unshift(...items) }],
    ['insert', (l, items) => { l.insert(0, ...items) }],
    ['splice', (l, items) => { l.splice(0, 0, ...items) }],
  ]
  for (const [name, call] of calls) {
    for (const instanceFirst of [true, false]) {
      it(`${name}(${instanceFirst ? 'x, entry' : 'entry, x'}): the key k1 whose node x is named by the call keeps its rank, keys k1, k2`, () => {
        const rig = yardRig()
        const q = rig.root.cab
        const x = q.byKey.get('k1')
        const y = q.byKey.get('k2')
        play(rig, r => {
          const items = instanceFirst ? [x, carrier(q)] : [carrier(q), x]
          call(r.crates, items)
        })
        expect(rig.root.crates.toArray().includes(x)).toBe(true)
        expect(rig.root.cab).toBe(null)
        expect(Array.from(q.byKey.keys())).toEqual(['k1', 'k2'])
        expect(q.byKey.get('k2')).toBe(y)
        expect(q.byKey.get('k1')).not.toBe(x)
        expect(q.byKey.get('k1').name).toBe('x2')
        expect(q.byKey.get('k2').name).toBe('y2')
      })
    }
  }
})

describe('review of the D7 fixes: the order of the errors in one call (provisional reading (session, 2026-12-20))', () => {
  // provisional reading (session, 2026-12-20): the items are validated in order, the first fault met gives its code
  const treeRig = (): any => rigOf(Tree, { name: 'r', kids: [{ name: 'k', kids: [] }] } as any)
  const listCalls: Array<[string, (l: any, items: any[]) => void]> = [
    ['push', (l, items) => { l.push(...items) }],
    ['unshift', (l, items) => { l.unshift(...items) }],
    ['insert', (l, items) => { l.insert(0, ...items) }],
    ['splice', (l, items) => { l.splice(0, 0, ...items) }],
  ]
  for (const [name, call] of listCalls) {
    it(`${name}: an ancestor is CYCLE whether or not an entry or a bad item comes after it (provisional reading (session, 2026-12-20))`, () => {
      const { c, root } = treeRig()
      const kid = root.kids.at(0)
      const before = copyOf(c.getHydration())
      const fine = { name: 'ok', kids: [] }
      expectCode(() => c.transaction(() => { call(kid.kids, [root, 'x']) }), 'CYCLE')
      expectCode(() => c.transaction(() => { call(kid.kids, [root, fine, 'x']) }), 'CYCLE')
      expectCode(() => c.transaction(() => { call(kid.kids, [fine, root, 'x']) }), 'CYCLE')
      expect(copyOf(c.getHydration())).toEqual(before)
    })

    it(`${name}: a bad item before an ancestor gives its own code, the first fault met (provisional reading (session, 2026-12-20))`, () => {
      const { c, root } = treeRig()
      const kid = root.kids.at(0)
      expectCode(() => c.transaction(() => { call(kid.kids, ['x', root]) }), 'INVALID_VALUE')
    })

    it(`${name}: a bad entry before an instance already in the list is INVALID_VALUE, after it ALREADY_IN_LIST (provisional reading (session, 2026-12-20))`, () => {
      const { c, root } = boardRig({ inverse: true })
      const a = root.todos.at(0)
      const before = copyOf(c.getHydration())
      const bad = { $id: '', title: 'x', done: false }
      expectCode(() => c.transaction(() => { call(root.todos, [bad, a]) }), 'INVALID_VALUE')
      expectCode(() => c.transaction(() => { call(root.todos, [a, bad]) }), 'ALREADY_IN_LIST')
      expect(copyOf(c.getHydration())).toEqual(before)
    })

    it(`${name}: the same instance twice, with or without a third item, is ALREADY_IN_LIST (provisional reading (session, 2026-12-20))`, () => {
      const { c, root } = boardRig({ inverse: true })
      const a = root.todos.at(0)
      const before = copyOf(c.getHydration())
      expectCode(() => c.transaction(() => { call(root.todos, [a, a]) }), 'ALREADY_IN_LIST')
      expectCode(() => c.transaction(() => { call(root.todos, [a, a, todo('z')]) }), 'ALREADY_IN_LIST')
      expectCode(() => c.transaction(() => { call(root.todos, [todo('z'), a, a]) }), 'ALREADY_IN_LIST')
      expect(copyOf(c.getHydration())).toEqual(before)
    })
  }
})
