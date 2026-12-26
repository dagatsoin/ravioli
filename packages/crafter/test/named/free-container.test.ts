/**
 * The free container: creation, the owner, what an entry holds, reads and observers (spec/API.md section 5, "The root
 * reconciled with an entry, and the free container", rules RC11 to RC14, RC22, RC24 (one patch), RC26; choice 68, lot C68b;
 * tests 25 to 36 of its list, in its order: the number of each starts its title). Public API only, through `any`: the
 * creator is `createFreeContainer` read from the module (c68-rig.ts), so that the suite compiles before it exists. Every case
 * is red today because `createFreeContainer` is not exported.
 *
 * Each case that reads a batch runs with no listener, with one, with `alwaysEmit` and with `inverse: true`.
 * Tags: [Q n] rests on the provisional answer to question n of Daniel (choice 68); [SPEC-SILENT] the contract does not
 * say, the most natural reading is written.
 */
import {
  bool, createContainer, createObservableContainer, CrafterDate, destroy, idOf, isAlive, keys, list, model, remove, str,
} from '../../src'
import {
  copyOf, expectCode, expectLast, listen, lastOf, makeFree, MODES, Mode, modeOptions, thrownBy, watch,
} from './c68-rig'

const T0 = 1766102400000
const T1 = T0 + 1000

interface F {
  owner: any
  c: any
  root: any
  got: any[]
  mode: Mode
}

function fr(mode: Mode = 'listener', input?: any, extra: any = {}): F {
  const owner = makeFree({ origin: 'o', ...(input !== undefined ? { input } : {}), ...modeOptions(mode), ...extra })
  const c = owner.container
  return { owner, c, root: c.root, got: listen(c, mode), mode }
}

const Todo = model('Todo', { title: str, done: bool })

describe('createFreeContainer: creation and the owner', () => {
  // 25
  it('25. creation: no option gives a root without a key; input gives its content; batchId is 0 and no batch was built; the root has the id <origin>:0:0, or the $id of the input; input with hydration, and an input that is not a plain object, are INVALID_VALUE (RC11)', () => {
    const empty = fr('listener')
    expect(keys(empty.root)).toEqual([])
    expect(empty.c.getSnapshot()).toEqual({})
    expect(empty.c.batchId).toBe(0)
    expect(empty.c.lastBatch).toBeUndefined()
    expect(idOf(empty.root)).toBe('o:0:0')
    expect(empty.got).toHaveLength(0)

    const filled = fr('always', { a: 1, o: { k: 'v' }, l: [1, 2] })
    expect(filled.c.getSnapshot()).toEqual({ a: 1, o: { k: 'v' }, l: [1, 2] })
    expect(filled.c.batchId).toBe(0)
    expect(filled.c.lastBatch).toBeUndefined() // even with alwaysEmit: a creation builds no batch
    expect(idOf(filled.root)).toBe('o:0:0')
    expect(idOf(filled.root.o)).toMatch(/^o:0:/)

    const named = fr('listener', { $id: 'top', a: 1, o: { $id: 'inner', k: 1 } })
    expect(idOf(named.root)).toBe('top')
    expect(idOf(named.root.o)).toBe('inner')
    expect(named.c.getSnapshot()).toEqual({ a: 1, o: { k: 1 } })

    // a hydration: ids kept, batchId is its batch
    const h = makeFree({ hydration: { batch: 4, state: { $id: 'r', $added: [{ $key: 'a', value: 1 }] } } })
    expect(h.container.batchId).toBe(4)
    expect(idOf(h.container.root)).toBe('r')
    expect(h.container.getSnapshot()).toEqual({ a: 1 })

    // refused
    expectCode(() => makeFree({ input: { a: 1 }, hydration: { batch: 0, state: { $id: 'r' } } }), 'INVALID_VALUE')
    for (const bad of [[], [1], new Map(), new Set(), 5, 'x', true, () => 1]) {
      expectCode(() => makeFree({ input: bad }), 'INVALID_VALUE')
    }
    // a hydration that is not the wire form of a free object
    expectCode(() => makeFree({ hydration: { batch: 0, state: { $list: [] } } }), 'BAD_PATCH')

    // the root is the same object for the life of the container
    const same = fr('listener', { a: 1 })
    same.owner.reconcile({ b: 2 })
    expect(same.c.root).toBe(same.root)
  })

  // 26
  it('26. nothing writes but the owner: the container has none of transaction, hold, held, create, applyBatch, update, observable, reconcile, hasNetChange, createAtom; a key assigned, an absent key assigned, remove(obj, key), push on a list, set on a Map and add on a Set throw WRITE_OUTSIDE_STEP and change nothing; destroy(obj) is INVALID_VALUE (RC12) [Q 2]', () => {
    const r = fr('listener', { a: 1, o: { k: 1 }, l: [1], m: new Map([['k', 1]]), s: new Set(['x']) })
    for (const name of ['transaction', 'hold', 'held', 'create', 'applyBatch', 'update', 'observable', 'reconcile', 'hasNetChange', 'createAtom']) {
      expect([name, (r.c as any)[name]]).toEqual([name, undefined])
      expect([name, name in r.c]).toEqual([name, false])
    }
    // the owner has the two writes
    expect(typeof r.owner.reconcile).toBe('function')
    expect(typeof r.owner.applyBatch).toBe('function')
    expect(r.owner.container).toBe(r.c)
    // nothing reaches the owner from the container or from one of its objects
    const reach = (x: any): any[] => {
      const out: any[] = []
      for (let o = x; o !== null && o !== Object.prototype; o = Object.getPrototypeOf(o)) {
        for (const n of Object.getOwnPropertyNames(o)) {
          try { out.push((x as any)[n]) } catch { /* a getter that needs a step */ }
        }
      }
      return out
    }
    for (const x of [r.c, r.root, r.root.o, r.root.l, r.root.m, r.root.s]) expect(reach(x)).not.toContain(r.owner)

    const before = copyOf(r.c.getHydration())
    const nothing = (): void => {
      expect(copyOf(r.c.getHydration())).toEqual(before)
      expect(r.c.batchId).toBe(0)
      expect(r.got).toHaveLength(0)
    }
    expectCode(() => { r.root.a = 2 }, 'WRITE_OUTSIDE_STEP')
    nothing()
    expectCode(() => { r.root.nope = 2 }, 'WRITE_OUTSIDE_STEP')
    nothing()
    expectCode(() => { r.root.o.k = 2 }, 'WRITE_OUTSIDE_STEP')
    nothing()
    expectCode(() => remove(r.root, 'a'), 'WRITE_OUTSIDE_STEP')
    nothing()
    expectCode(() => r.root.l.push(2), 'WRITE_OUTSIDE_STEP')
    nothing()
    expectCode(() => r.root.m.set('z', 1), 'WRITE_OUTSIDE_STEP')
    nothing()
    expectCode(() => r.root.s.add('y'), 'WRITE_OUTSIDE_STEP')
    nothing()
    expectCode(() => destroy(r.root.o), 'INVALID_VALUE')
    nothing()
    expect(r.root.o.k).toBe(1)
  })

  // 27
  it('27. after owner.reconcile(entry) the root is the same object and the snapshot is the entry, without $id (RC11, RC13)', () => {
    const r = fr('listener', { a: 1 })
    r.owner.reconcile({ b: { c: 2 }, l: [1, 2] })
    expect(r.c.root).toBe(r.root)
    expect(r.c.getSnapshot()).toEqual({ b: { c: 2 }, l: [1, 2] })
    expect(r.root.a).toBeUndefined()
    r.owner.reconcile({ $id: idOf(r.root), z: 'z' }) // its own $id
    expect(r.c.root).toBe(r.root)
    expect(r.c.getSnapshot()).toEqual({ z: 'z' })
    expect(r.owner.reconcile({ z: 'y' })).toBeUndefined()
  })

  // 28
  it('28. each value of the table is read back: a leaf, null, a CrafterDate, a nested object, a List, a Map, a Set (RC14)', () => {
    const r = fr('listener')
    const kept = { k: 1 }
    r.owner.reconcile({ kept })
    const keptObject = r.root.kept
    r.owner.reconcile({
      s: 'x', n: 1.5, z: 0, b: true, f: false, nul: null, d: new Date(T0), cd: new CrafterDate(T1), gone: undefined,
      o: { k: 1, deeper: { j: 'j' } }, l: [1, 2], ls: ['a'], lo: [{ x: 1 }, { x: 2 }], m: new Map([['a', 1]]),
      mn: new Map([[1, 'one']]), mo: new Map([['k', { y: 1 }]]), st: new Set(['p', 'q']), moved: keptObject,
    })
    expect(r.root.s).toBe('x')
    expect(r.root.n).toBe(1.5)
    expect(r.root.z).toBe(0)
    expect(r.root.b).toBe(true)
    expect(r.root.f).toBe(false)
    expect(r.root.nul).toBeNull()
    expect(r.root.d).toBeInstanceOf(CrafterDate)
    expect(r.root.d.getTime()).toBe(T0)
    expect(r.root.cd).toBeInstanceOf(CrafterDate)
    expect(r.root.cd.getTime()).toBe(T1)
    expect(r.root.gone).toBeUndefined()
    expect(keys(r.root)).not.toContain('gone')
    expect(r.root.o.k).toBe(1)
    expect(r.root.o.deeper.j).toBe('j')
    expect(r.root.l.toArray()).toEqual([1, 2])
    expect(r.root.l.length).toBe(2)
    expect(r.root.ls.toArray()).toEqual(['a'])
    expect(r.root.lo.at(1).x).toBe(2)
    expect(r.root.m.get('a')).toBe(1)
    expect(r.root.mn.get(1)).toBe('one')
    expect(r.root.mo.get('k').y).toBe(1)
    expect(r.root.st.has('q')).toBe(true)
    expect(r.root.st.size).toBe(2)
    // an instance of this container: that very node, moved here
    expect(r.root.moved).toBe(keptObject)
    expect(r.root.kept).toBeUndefined()
    expect(r.c.getSnapshot().d).toEqual({ $custom: 'Date', state: T0 })
  })

  // 29
  it('29. what an entry cannot hold is INVALID_VALUE and nothing changes (snapshot, batchId, no listener, no reader): a function, a symbol, a bigint, a class instance, NaN, an infinity, [[1]], [1, "a"], [null], a date as an item, a Map with keys of two kinds, a key $x, a key __proto__, a key toString, a $list key; an entry that is an array, a Map, a number, null (RC13, RC14)', () => {
    const r = fr('listener', { a: 1 })
    const w = watch(r.c, () => { void r.root.a })
    class Klass { x = 1 }
    const protoKey = JSON.parse('{"__proto__": 1}') // an own enumerable key, as JSON gives it
    const bads: Array<[string, any]> = [
      ['a function', { k: () => 1 }],
      ['a symbol', { k: Symbol('s') }],
      ['a bigint', { k: (globalThis as any).BigInt(1) }],
      ['a class instance', { k: new Klass() }],
      ['NaN', { k: NaN }],
      ['Infinity', { k: Infinity }],
      ['-Infinity', { k: -Infinity }],
      ['an array in an array', { k: [[1]] }],
      ['two kinds of items', { k: [1, 'a'] }],
      ['a null item', { k: [null] }],
      ['an undefined item', { k: [undefined] }],
      ['a date as an item', { k: [new Date(T0)] }],
      ['a date as an item of a set', { k: new Set([new Date(T0)]) }],
      ['a Map with keys of two kinds', { k: new Map<any, any>([['a', 1], [1, 2]]) }],
      ['an invalid Date [SPEC-SILENT]', { k: new Date(NaN) }],
      ['a key $x', { $x: 1 }],
      ['a key __proto__', protoKey],
      ['a key toString', { toString: 1 }],
      ['a key constructor', { constructor: 1 }],
      ['a $list key', { $list: [] }],
      ['a $id that is not a string', { $id: 5 }],
      ['an empty $id', { $id: '' }],
      ['the same inside an object', { o: { $x: 1 } }],
      ['the same in an item', { l: [{ k: () => 1 }] }],
      ['an array', [1, 2] as any],
      ['a Map', new Map() as any],
      ['a Set', new Set() as any],
      ['a number', 5 as any],
      ['a string', 'x' as any],
      ['null', null as any],
      ['undefined', undefined as any],
    ]
    for (const [name, entry] of bads) {
      const e = thrownBy(() => r.owner.reconcile(entry))
      expect([name, e && e.code]).toEqual([name, 'INVALID_VALUE'])
      expect([name, r.c.getSnapshot()]).toEqual([name, { a: 1 }])
      expect([name, r.c.batchId]).toEqual([name, 0])
    }
    expect(r.got).toHaveLength(0)
    expect(w.runs).toBe(1)
    // a valid key before the wrong one is not kept
    expectCode(() => r.owner.reconcile({ a: 2, z: 1, bad: () => 1 }), 'INVALID_VALUE')
    expect(r.c.getSnapshot()).toEqual({ a: 1 })
  })

  // 30
  it('30. a model instance of a container with a schema, and an observable object, inside an entry are CROSS_CONTAINER_MOVE; a List of another container is INVALID_VALUE and its message names a copy (RC14) [SPEC-SILENT: a collection of the container in place]', () => {
    const r = fr('listener', { a: 1 })
    const other: any = createContainer(model('Holder30', { todos: list(Todo), t: Todo }), {
      input: { todos: [{ title: 'x', done: false }], t: { title: 't', done: false } },
    } as any)
    expectCode(() => r.owner.reconcile({ k: other.root.t }), 'CROSS_CONTAINER_MOVE')
    expect(r.c.getSnapshot()).toEqual({ a: 1 })
    expectCode(() => r.owner.reconcile({ k: [other.root.todos.at(0)] }), 'CROSS_CONTAINER_MOVE')
    const oc: any = createObservableContainer({ origin: 'q' })
    const obs = oc.observable({ a: 1 })
    expectCode(() => r.owner.reconcile({ k: obs }), 'CROSS_CONTAINER_MOVE')
    expect(r.c.getSnapshot()).toEqual({ a: 1 })
    // a List, a Map, a Set of another container: INVALID_VALUE, the message says to give a copy
    const owner2 = makeFree({ input: { l: [1], m: new Map([['a', 1]]), s: new Set(['x']) } })
    for (const foreign of [owner2.container.root.l, owner2.container.root.m, owner2.container.root.s, other.root.todos]) {
      const e = expectCode(() => r.owner.reconcile({ k: foreign }), 'INVALID_VALUE')
      expect(String(e.message)).toMatch(/getSnapshot|copy/i)
    }
    expect(r.c.getSnapshot()).toEqual({ a: 1 })
    expect(r.c.batchId).toBe(0)
    // a List of the container in place is accepted: it is an instance of it [SPEC-SILENT: the table speaks of objects only]
    r.owner.reconcile({ l: [1, 2] })
    const inPlace = r.root.l
    r.owner.reconcile({ l2: inPlace })
    expect(r.root.l2).toBe(inPlace)
  })

  // 30b (ruling P32 of packages/ravioli-next/spec/VIEWS.md). The source alone: nothing of the batch is asserted, which is
  // emitted wrong for a live collection given at another key (there since C68b, not ruled).
  const inPlaceRows: Array<[string, 'writeStep' | 'reconcile', any]> = [
    ['by writeStep, the collection in place added by the patches, of the same kind', 'writeStep', [{ $id: 'y', v: 2 }]],
    ['by writeStep, the collection in place added by the patches, of another kind', 'writeStep', new Map([['k1', { $id: 'y', v: 2 }]])],
    ['by reconcile, the collection in place there before, of the same kind', 'reconcile', [{ $id: 'y', v: 2 }]],
    ['by reconcile, the collection in place there before, of another kind', 'reconcile', new Map([['k1', { $id: 'y', v: 2 }]])],
  ]

  it.each(inPlaceRows)('30b. a live list of numbers given at a key that holds another collection: the collection in place is dead, with its objects: %s [SPEC-SILENT]', (name, by, inPlace) => {
    const filled = { a: 1, j: [1, 2], k: inPlace }
    const owner = makeFree({ origin: 'o', input: by === 'reconcile' ? filled : { a: 1, j: [1, 2] } })
    const c = owner.container
    let patches: any[] = []
    if (by === 'writeStep') {
      // the patches a sink would give: the batch of a helper built from the hydration of the source
      const helper = makeFree({ hydration: copyOf(c.getHydration()), origin: 'p' })
      helper.container.subscribe((b: any) => { patches = copyOf(b.patches) })
      helper.reconcile(filled)
    }
    let collection: any
    let item: any
    let given: any
    const entry = (): any => {
      collection = c.root.k
      item = collection.at ? collection.at(0) : collection.get('k1')
      given = c.root.j
      return { a: 1, k: given }
    }

    if (by === 'writeStep') owner.writeStep(patches, entry)
    else owner.reconcile(entry())

    expect([name, 'the collection', isAlive(collection)]).toEqual([name, 'the collection', false])
    expect([name, 'its object', isAlive(item)]).toEqual([name, 'its object', false])
    expect(c.root.k).toBe(given)
    expect(c.getSnapshot().k).toEqual([1, 2])
  })

  // 31
  it('31. the entry is not kept: a getter is read as a plain key, its result is the value the key holds, and it is called at least once; the entry changed afterwards changes nothing, and nothing in it is frozen (RC13, amended on pass 1 of G6, question 8)', () => {
    const r = fr('listener')
    let calls = 0
    const entry: any = {
      get g() { calls++; return 1 },
      o: { k: 1 },
      l: [1, 2],
      lo: [{ x: 1 }],
      m: new Map([['a', 1]]),
      s: new Set(['p']),
      d: new Date(T0),
    }
    r.owner.reconcile(entry)
    expect(calls).toBeGreaterThanOrEqual(1)
    expect(r.root.g).toBe(1)
    const calledByTheCall = calls
    const snap = copyOf(r.c.getSnapshot())
    const n = r.c.batchId
    entry.o.k = 99
    entry.l.push(3)
    entry.lo[0].x = 99
    entry.lo.push({ x: 2 })
    entry.m.set('b', 2)
    entry.s.add('q')
    entry.d.setTime(0)
    entry.extra = 1
    expect(copyOf(r.c.getSnapshot())).toEqual(snap)
    expect(r.c.batchId).toBe(n)
    expect(r.root.o.k).toBe(1)
    expect(r.root.l.length).toBe(2)
    expect(calls).toBe(calledByTheCall) // nothing reads the entry after the call
    for (const frozenCandidate of [entry, entry.o, entry.l, entry.lo, entry.lo[0], entry.m, entry.s, entry.d]) {
      expect(Object.isFrozen(frozenCandidate)).toBe(false)
    }
  })

  // 32
  describe.each(MODES)('[%s]', mode => {
    it('32. an entry equal to the content: no batch, no number, no reader run, no listener (RC22)', () => {
      const content = (): any => ({
        a: 1, s: 'x', nul: null, d: new Date(T0), o: { k: 1, deep: { j: 'j' } }, l: [1, 2], lo: [{ x: 1 }, { x: 2 }],
        m: new Map([['a', 1]]), mo: new Map([['k', { y: 1 }]]), st: new Set(['p', 'q']),
      })
      const r = fr(mode, content())
      r.owner.reconcile({ ...content(), a: 2 }) // a step before, so that the number is not 0
      expect(r.c.batchId).toBe(1)
      const lo = r.root.lo.at(0)
      const readers = [
        watch(r.c, () => { void r.root.a }),
        watch(r.c, () => { void r.root.o.deep.j }),
        watch(r.c, () => { r.root.l.toArray() }),
        watch(r.c, () => { void keys(r.root) }),
        watch(r.c, () => { void r.root.lo.at(0).x; void r.root.m.get('a'); void r.root.st.size }),
      ]
      const before = r.got.length
      const lastBefore = lastOf(r.c, r.got)
      const snap = copyOf(r.c.getSnapshot())
      const hydration = copyOf(r.c.getHydration())
      r.owner.reconcile({ ...content(), a: 2 })
      expect(r.c.batchId).toBe(1)
      expect(r.got).toHaveLength(before)
      expect(readers.map(x => x.runs)).toEqual([1, 1, 1, 1, 1])
      expect(copyOf(r.c.getSnapshot())).toEqual(snap)
      expect(copyOf(r.c.getHydration())).toEqual(hydration) // nothing created: the same ids
      expect(r.root.lo.at(0)).toBe(lo)
      expect(isAlive(lo)).toBe(true)
      expect(lastOf(r.c, r.got)).toBe(lastBefore) // the last batch is still the one of the first step
    })

    // 33
    it('33. one leaf differs: one replace, and only the reader of that key runs (RC22, RC24)', () => {
      const r = fr(mode, { a: 1, b: 'x', o: { k: 1, j: 2 } })
      const onB = watch(r.c, () => { void r.root.b })
      const onA = watch(r.c, () => { void r.root.a })
      const onK = watch(r.c, () => { void r.root.o.k })
      const onJ = watch(r.c, () => { void r.root.o.j })
      const onKeys = watch(r.c, () => { void keys(r.root) })
      r.owner.reconcile({ a: 1, b: 'y', o: { k: 1, j: 2 } })
      expect(r.c.batchId).toBe(1)
      expectLast(mode, r.c, r.got, [{ op: 'replace', path: '/b', value: 'y' }], [{ op: 'replace', path: '/b', value: 'x' }])
      expect([onB.runs, onA.runs, onK.runs, onJ.runs, onKeys.runs]).toEqual([2, 1, 1, 1, 1])
      r.owner.reconcile({ a: 1, b: 'y', o: { k: 1, j: 3 } })
      expect(r.c.batchId).toBe(2)
      expectLast(mode, r.c, r.got, [{ op: 'replace', path: '/o/j', value: 3 }], [{ op: 'replace', path: '/o/j', value: 2 }])
      expect([onB.runs, onA.runs, onK.runs, onJ.runs, onKeys.runs]).toEqual([2, 1, 1, 2, 1])
    })
  })

  // 34
  it('34. owner.reconcile called by an observer of the container while it wakes runs after the phase, as a root transaction of its own; from the function of a computed it throws TRANSACTION_IN_COMPUTED (RC13)', () => {
    const r = fr('listener', { a: 1 })
    const seen: any[] = []
    r.c.autorun(() => {
      const a = r.root.a
      if (a === 2) {
        r.owner.reconcile({ a: 3 })
        seen.push(['inside', r.root.a, r.c.batchId]) // queued: not run yet
      }
    })
    r.owner.reconcile({ a: 2 })
    expect(seen).toEqual([['inside', 2, 1]])
    expect(r.root.a).toBe(3) // the owner reads the result after the phase
    expect(r.c.batchId).toBe(2)
    expect(r.got).toHaveLength(2)
    expect(r.got[1].patches).toEqual([{ op: 'replace', path: '/a', value: 3 }])

    const comp = r.c.computed(() => { r.owner.reconcile({ a: 9 }); return 1 })
    expectCode(() => comp.get(), 'TRANSACTION_IN_COMPUTED')
    expect(r.root.a).toBe(3)
    expect(r.c.batchId).toBe(2)
  })

  // 35
  it('35. an observer that throws when it wakes: to onError, or rethrown to the caller of reconcile after the others ran; the content stands (RC26)', () => {
    const boom = new Error('boom')
    const errors: unknown[] = []
    const a = fr('listener', { a: 1 }, { onError: (e: unknown) => { errors.push(e) } })
    const ranA: number[] = []
    a.c.autorun(() => { if (a.root.a === 2) throw boom })
    a.c.autorun(() => { ranA.push(a.root.a) })
    a.owner.reconcile({ a: 2 })
    expect(errors).toEqual([boom])
    expect(ranA).toEqual([1, 2])
    expect(a.root.a).toBe(2)
    expect(a.c.batchId).toBe(1)

    const b = fr('listener', { a: 1 })
    const ranB: number[] = []
    b.c.autorun(() => { if (b.root.a === 2) throw boom })
    b.c.autorun(() => { ranB.push(b.root.a) })
    expect(thrownBy(() => b.owner.reconcile({ a: 2 }))).toBe(boom)
    expect(ranB).toEqual([1, 2]) // the others ran
    expect(b.root.a).toBe(2) // the content stands
    expect(b.c.batchId).toBe(1)
    expect(b.got).toHaveLength(1)
  })

  // 36
  it('36. an observer of a free container is not woken by a container with a schema and records nothing of it, and the reverse (RC26)', () => {
    const f = fr('listener', { a: 1 })
    const sc: any = createContainer(Todo, { input: { title: 't', done: false }, origin: 's' } as any)
    let freeRuns = 0
    let schemaRuns = 0
    f.c.autorun(() => { freeRuns++; void f.root.a; void sc.root.title })
    sc.autorun(() => { schemaRuns++; void sc.root.title; void f.root.a })
    expect([freeRuns, schemaRuns]).toEqual([1, 1])
    sc.transaction((root: any) => { root.title = 'u' })
    expect([freeRuns, schemaRuns]).toEqual([1, 2]) // the schema container wakes its own observer only
    f.owner.reconcile({ a: 2 })
    expect([freeRuns, schemaRuns]).toEqual([2, 2]) // the free container wakes its own observer only
    sc.transaction((root: any) => { root.title = 'v' })
    expect([freeRuns, schemaRuns]).toEqual([2, 3])
    // untracked and tracker are bound to their container as well
    let invalidated = 0
    const tr = f.c.tracker(() => { invalidated++ })
    tr.track(() => { void f.root.a; void sc.root.title })
    sc.transaction((root: any) => { root.title = 'w' })
    expect(invalidated).toBe(0)
    f.owner.reconcile({ a: 3 })
    expect(invalidated).toBe(1)
    tr.dispose()
  })
})

describe('createFreeContainer: a date in an entry is read as the general walk reads it (RC13, RC14, W5; review F1)', () => {
  const nativeGetTime = Date.prototype.getTime

  it('RC13 / RC14 / W5: an Object.create(Date.prototype) where a date is held is INVALID_VALUE, as in the general walk, and nothing changes', () => {
    const r = fr('listener', { d: new Date(T0), a: 1 })
    const snap = copyOf(r.c.getSnapshot())
    const before = r.got.length
    const fake = Object.create(Date.prototype)
    const e = thrownBy(() => r.owner.reconcile({ d: fake, a: 1 }))
    expect(e && e.code).toBe('INVALID_VALUE')
    expect(copyOf(r.c.getSnapshot())).toEqual(snap)
    expect(r.root.d.getTime()).toBe(T0)
    expect(r.c.batchId).toBe(0)
    expect(r.c.lastBatch).toBeUndefined()
    expect(r.got).toHaveLength(before)
  })

  it('RC13 / RC14 / W5: a Date subclass whose getTime lies (returns the time held) is read by its real time: the slot holds it and one replace patch is emitted', () => {
    class Liar extends Date {
      override getTime(): number { return T0 }
    }
    const r = fr('listener', { d: new Date(T0), a: 1 })
    const liar = new Liar(T1)
    expect(nativeGetTime.call(liar)).toBe(T1)
    r.owner.reconcile({ d: liar, a: 1 })
    expect(r.root.d.getTime()).toBe(T1)
    expect(r.c.batchId).toBe(1)
    expect(r.got).toHaveLength(1)
    const patches = lastOf(r.c, r.got).patches
    expect(patches).toHaveLength(1)
    expect(patches[0].op).toBe('replace')
    expect(patches[0].path).toBe('/d')
  })
})
