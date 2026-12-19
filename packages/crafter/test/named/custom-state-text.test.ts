/**
 * Guard tests for the state of a `custom` field (spec/API.md section 5 "Custom"; test/named/custom-subscribe.test.ts and
 * values.test.ts cover the lifecycle). Public API only. They pin what the core does today with the known state of a
 * `custom` field: net-equality of the signalled state, the published `replace {$custom, state}`, the rollback, and above
 * all what happens when the caller keeps a reference to a state object and mutates it after the fact. A change of the
 * way the core keeps that state (for example its JSON text) must leave all of this green, or change it knowingly.
 *
 * Two objects are used. `Store` copies the state it is given in `hydrate`. `Alias` keeps the very object it is given
 * (a legal, common way to write `hydrate`), so that the object and Crafter may share one state object.
 *
 * Sections marked "current core" pin behaviour that is not written in the spec (it follows from the implementation).
 */
import { createContainer, custom, model, str } from '../../src'
import { copyOf, feed, replicaOf } from './fixtures'

class Store {
  state: any = { n: 0 }
  listeners = new Set<(s: any) => void>()
  hydrateCalls: any[] = []
  hydrate(s: any): void {
    this.hydrateCalls.push(s)
    this.state = JSON.parse(JSON.stringify(s))
  }
  subscribe(l: (s: any) => void): () => void {
    this.listeners.add(l)
    return () => { this.listeners.delete(l) }
  }
  /** signals the current state object itself (the caller may have mutated it in place) */
  signal(): void {
    for (const l of [...this.listeners]) l(this.state)
  }
  /** replaces the state by a new object and signals it */
  put(s: any): void {
    this.state = s
    this.signal()
  }
}

class Alias extends Store {
  hydrate(s: any): void {
    this.hydrateCalls.push(s)
    this.state = s
  }
}

const Doc = model('Doc', { title: str, c: custom('Store', Store) })
const AliasDoc = model('AliasDoc', { title: str, c: custom('Store', Alias) })

const stateOf = (state: any): any => ({ $custom: 'Store', state })

interface Rig { c: any; root: any; batches: any[]; input: any }

function rig(state: any, schema: any = Doc): Rig {
  const input: any = { title: 't', c: stateOf(state) }
  const c: any = createContainer(schema, { input, inverse: true, alwaysEmit: true } as any)
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches, input }
}

const text = (v: any): string => JSON.stringify(v)

describe('a signal of the known state, or of another one', () => {
  it('the same state (same JSON, another object): no batch, no batch number, no wake-up, no lastBatch', () => {
    const { c, root, batches } = rig({ n: 1, xs: [1, { y: 2 }] })
    let runs = 0
    c.autorun(() => { runs++; void root.c })
    root.c.put({ n: 1, xs: [1, { y: 2 }] })
    c.step(() => { root.c.put({ n: 1, xs: [1, { y: 2 }] }) })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(c.lastBatch).toBeUndefined()
    expect(runs).toBe(1)
  })

  it('another state: one replace with the exact {$custom, state}, the previous state as inverse, one wake-up', () => {
    const { c, root, batches } = rig({ n: 1, xs: [1] })
    let runs = 0
    c.autorun(() => { runs++; void root.c })
    root.c.put({ n: 2, xs: [1, 2] })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 2, xs: [1, 2] }) }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 1, xs: [1] }) }])
    expect(c.lastBatch).toEqual(batches[0])
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 2, xs: [1, 2] }))
    expect(runs).toBe(2)
  })

  it('the batch holds exactly the keys of the signalled state (undefined members do not exist in JSON)', () => {
    const { c, root, batches } = rig({ n: 1 })
    root.c.put({ n: 1, gone: undefined })
    expect(batches).toHaveLength(0)
    root.c.put({ n: 2, gone: undefined })
    expect(batches).toHaveLength(1)
    expect('gone' in batches[0].patches[0].value.state).toBe(false)
    expect(c.getSnapshot().c.state).toEqual({ n: 2 })
  })
})

describe('several signals in one step', () => {
  it('back to the starting state: nothing (no batch, no number, no wake-up)', () => {
    const { c, root, batches } = rig({ n: 1, xs: [1] })
    let runs = 0
    c.autorun(() => { runs++; void root.c })
    c.step(() => {
      root.c.put({ n: 2, xs: [1, 2] })
      root.c.put({ n: 3, xs: [] })
      root.c.put({ n: 1, xs: [1] })
    })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(runs).toBe(1)
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 1, xs: [1] }))
  })

  it('ending elsewhere: a single replace with the final state, the starting state as inverse', () => {
    const { c, root, batches } = rig({ n: 1, xs: [1] })
    let runs = 0
    c.autorun(() => { runs++; void root.c })
    c.step(() => {
      root.c.put({ n: 2, xs: [1, 2] })
      root.c.put({ n: 1, xs: [1] })
      root.c.put({ n: 4, xs: [4] })
    })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 4, xs: [4] }) }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 1, xs: [1] }) }])
    expect(runs).toBe(2)
  })

  it('an in-place mutation between two signals of one step: the last signal wins, as one replace', () => {
    const { c, root, batches } = rig({ n: 1, xs: [1] })
    c.step(() => {
      root.c.state = { n: 2, xs: [1] }
      root.c.signal()
      root.c.state.xs.push(2)
      root.c.signal()
    })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 2, xs: [1, 2] }) }])
  })
})

describe('rollback after a signal', () => {
  it('restores the exact previous state: snapshot, getSnapshot, the object after its rehydration, no batch', () => {
    const start = { n: 1, deep: { xs: [1, [2, 3]], s: 'a' } }
    const { c, root, batches } = rig(copyOf(start))
    const obj = root.c
    const snapBefore = copyOf(c.getSnapshot())
    expect(() => c.step(() => {
      obj.put({ n: 2, deep: { xs: [], s: 'b' } })
      obj.state.deep.xs.push(9)
      obj.signal()
      throw new Error('refused')
    })).toThrow('refused')
    expect(root.c).toBe(obj)
    expect(c.getSnapshot()).toEqual(snapBefore)
    expect(c.getSnapshot().c).toEqual(stateOf(start))
    expect(obj.state).toEqual(start)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(c.lastBatch).toBeUndefined()
    // the object is live again and the previous state is the one a later change is measured against
    obj.put({ n: 5, deep: { xs: [], s: 'c' } })
    expect(batches).toHaveLength(1)
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/c', value: stateOf(start) }])
  })

  it('a rollback after a signal that came back to the start is still the start', () => {
    const { c, root, batches } = rig({ n: 1 })
    expect(() => c.step(() => { root.c.put({ n: 2 }); root.c.put({ n: 1 }); throw new Error('refused') })).toThrow('refused')
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 1 }))
    expect(root.c.state).toEqual({ n: 1 })
    expect(batches).toHaveLength(0)
  })

  it('with an object that shares its state object with Crafter (Alias), the same exactness', () => {
    const start = { n: 1, xs: [1] }
    const { c, root } = rig(copyOf(start), AliasDoc)
    expect(() => c.step(() => { root.c.put({ n: 2, xs: [] }); throw new Error('refused') })).toThrow('refused')
    expect(c.getSnapshot().c).toEqual(stateOf(start))
    expect(root.c.state).toEqual(start)
  })
})

describe('the caller mutates the state it handed over (current core)', () => {
  it('the input state object of the creation is kept as the known state: a later mutation of it shows in the snapshot, and nothing is emitted', () => {
    const { c, root, batches, input } = rig({ n: 1 })
    const given = input.c.state
    expect(root.c.hydrateCalls[0]).toBe(given)
    expect(c.getSnapshot().c.state).toBe(given)
    given.n = 99
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 99 }))
    expect(root.c.state).toEqual({ n: 1 })
    expect(batches).toHaveLength(0)
    expect(c.lastBatch).toBeUndefined()
    expect(c.batchId).toBe(0)
  })

  it('then the object signals its own state, equal to the original one: it is a change against the mutated known state', () => {
    const { c, root, batches, input } = rig({ n: 1 })
    input.c.state.n = 99
    root.c.signal()
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 1 }) }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 99 }) }])
    expect(c.lastBatch).toEqual(batches[0])
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 1 }))
  })

  it('then the object signals the mutated state: no change', () => {
    const { c, root, batches, input } = rig({ n: 1 })
    input.c.state.n = 99
    root.c.put({ n: 99 })
    expect(batches).toHaveLength(0)
    expect(c.lastBatch).toBeUndefined()
  })

  it('after a signal Crafter holds its own copy: a later mutation of the signalled object reaches nothing until it signals again', () => {
    const { c, root, batches } = rig({ n: 1, xs: [1] })
    root.c.put({ n: 2, xs: [1] })
    const published = batches[0].patches[0].value.state
    root.c.state.n = 3
    root.c.state.xs.push(2)
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 2, xs: [1] }))
    expect(published).toEqual({ n: 2, xs: [1] })
    expect(batches).toHaveLength(1)
    root.c.signal()
    expect(batches).toHaveLength(2)
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 3, xs: [1, 2] }) }])
    expect(batches[1].inverse).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 2, xs: [1] }) }])
  })

  it('an object assigned to the field without any signal changes nothing published (the known state stays the previous one)', () => {
    const { c, root, batches } = rig({ n: 1 })
    const fresh = new Store()
    fresh.state = { n: 5 }
    c.step(() => { root.c = fresh })
    expect(root.c).toBe(fresh)
    expect(batches).toHaveLength(0)
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 1 }))
    // signalling it afterwards is measured against the state that was known before the assignment
    fresh.signal()
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 5 }) }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 1 }) }])
  })

  it('an assigned object mutated in place and signalled in the same step: the batch carries the state of the signal, not a later mutation', () => {
    const { c, root, batches } = rig({ n: 1 })
    const fresh = new Store()
    fresh.state = { n: 5, tags: [] }
    c.step(() => {
      root.c = fresh
      fresh.state.tags.push('x')
      fresh.signal()
      fresh.state.tags.push('y')
    })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 5, tags: ['x'] }) }])
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 5, tags: ['x'] }))
    fresh.signal()
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 5, tags: ['x', 'y'] }) }])
    expect(batches[1].inverse).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 5, tags: ['x'] }) }])
  })

  it('an object that keeps the state it is hydrated with (Alias) shares one object with the known state: an in-place change then a signal is no change', () => {
    const { c, root, batches, input } = rig({ n: 1 }, AliasDoc)
    const obj = root.c
    expect(obj.state).toBe(input.c.state)
    expect(c.getSnapshot().c.state).toBe(obj.state)
    obj.state.n = 2
    obj.signal()
    expect(batches).toHaveLength(0)
    expect(c.lastBatch).toBeUndefined()
    expect(c.batchId).toBe(0)
    // the snapshot reads the same object, so it already shows the mutation
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 2 }))
  })

  it('an Alias object that signals a new object is a change, and Crafter keeps a copy of it', () => {
    const { c, root, batches } = rig({ n: 1 }, AliasDoc)
    const next = { n: 2 }
    root.c.put(next)
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 2 }) }])
    next.n = 3
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 2 }))
  })

  it('a rollback gives back to hydrate the known state object itself: the snapshot and the object share it afterwards (Alias)', () => {
    const { c, root } = rig({ n: 1 }, AliasDoc)
    expect(() => c.step(() => { root.c.put({ n: 2 }); throw new Error('refused') })).toThrow('refused')
    const last = root.c.hydrateCalls[root.c.hydrateCalls.length - 1]
    expect(last).toBe(c.getSnapshot().c.state)
    expect(root.c.state).toBe(last)
  })
})

describe('a replica', () => {
  it('after a replace received by applyBatch, its object mutates its own state and signals: a conforming batch of its own', () => {
    const { c, root, batches } = rig({ n: 1, xs: [1] })
    const replica = replicaOf(Doc, c)
    const got: any[] = []
    replica.subscribe((b: any) => got.push(b))
    root.c.put({ n: 2, xs: [1, 2] })
    feed(replica, batches[0])
    expect(replica.root.c.state).toEqual({ n: 2, xs: [1, 2] })
    expect(replica.getSnapshot().c).toEqual(stateOf({ n: 2, xs: [1, 2] }))
    expect(got).toHaveLength(1)
    replica.root.c.state.xs.push(3)
    replica.root.c.signal()
    expect(got).toHaveLength(2)
    expect(got[1].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 2, xs: [1, 2, 3] }) }])
    expect(replica.getSnapshot().c).toEqual(stateOf({ n: 2, xs: [1, 2, 3] }))
    // the batch that was received was not touched, and a signal back to the received state is a change again
    expect(batches[0].patches[0].value.state).toEqual({ n: 2, xs: [1, 2] })
    replica.root.c.put({ n: 2, xs: [1, 2] })
    expect(got).toHaveLength(3)
  })

  it('a received state equal to the known one wakes nobody and emits no replace', () => {
    const { c, batches } = rig({ n: 1 })
    const replica = replicaOf(Doc, c)
    let runs = 0
    replica.autorun(() => { runs++; void replica.root.c })
    feed(replica, { id: 1, origin: 'o', patches: [{ op: 'replace', path: '/c', value: stateOf({ n: 1 }) }] })
    expect(runs).toBe(1)
    expect(batches).toHaveLength(0)
    expect(replica.getSnapshot().c).toEqual(stateOf({ n: 1 }))
  })

  it('the state received by hydrate is the one of the batch (current core): mutating that object later changes the replica snapshot (Alias)', () => {
    const { c, root, batches } = rig({ n: 1 }, AliasDoc)
    const replica = replicaOf(AliasDoc, c)
    root.c.put({ n: 2 })
    const wire = copyOf(batches[0])
    replica.applyBatch(wire)
    const received = replica.root.c.hydrateCalls[replica.root.c.hydrateCalls.length - 1]
    expect(received).toBe(wire.patches[0].value.state)
    expect(replica.root.c.state).toBe(received)
    received.n = 77
    expect(replica.getSnapshot().c).toEqual(stateOf({ n: 77 }))
  })
})

describe('sizes and shapes of the state', () => {
  const big = { items: Array.from({ length: 300 }, (_, i) => ({ id: i, tags: ['a', 'b'], pos: [i, i + 1] })), meta: { v: 1 } }
  const deep = { a: { b: { c: { d: { e: [1, [2, [3, { f: 'g' }]]] } } } } }
  const cases: Array<[string, any, (s: any) => void]> = [
    ['small', { n: 1 }, s => { s.n = 2 }],
    ['deep', deep, s => { s.a.b.c.d.e[1][1][1].f = 'h' }],
    ['arrays', big, s => { s.items[299].pos.push(7) }],
    ['empty containers', { xs: [], o: {} }, s => { s.xs.push({}) }],
  ]
  it.each(cases)('%s: an equal copy is no change, a change is one replace with the whole state', (_name, state, mutate) => {
    const { c, root, batches } = rig(copyOf(state))
    root.c.put(copyOf(state))
    expect(batches).toHaveLength(0)
    const next = copyOf(state)
    mutate(next)
    root.c.put(next)
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf(next) }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/c', value: stateOf(state) }])
    expect(c.getSnapshot().c).toEqual(stateOf(next))
    expect(text(c.getSnapshot().c.state)).toBe(text(next))
  })

  it('the same content with the keys in another order is a change today (the equality is that of the JSON text); the batch carries the new order', () => {
    const { c, root, batches } = rig({ a: 1, b: { x: 1, y: 2 } })
    let runs = 0
    c.autorun(() => { runs++; void root.c })
    root.c.put({ b: { y: 2, x: 1 }, a: 1 })
    expect(batches).toHaveLength(1)
    expect(text(batches[0].patches[0].value.state)).toBe('{"b":{"y":2,"x":1},"a":1}')
    expect(text(batches[0].inverse[0].value.state)).toBe('{"a":1,"b":{"x":1,"y":2}}')
    expect(runs).toBe(2)
    // and back: again one change
    root.c.put({ a: 1, b: { x: 1, y: 2 } })
    expect(batches).toHaveLength(2)
    // the very same order again: nothing
    root.c.put({ a: 1, b: { x: 1, y: 2 } })
    expect(batches).toHaveLength(2)
  })

  it('two signals in a step that only reorder keys and come back to the starting order: nothing', () => {
    const { c, root, batches } = rig({ a: 1, b: 2 })
    c.step(() => { root.c.put({ b: 2, a: 1 }); root.c.put({ a: 1, b: 2 }) })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })
})

describe('the published state and the snapshots', () => {
  it('a snapshot taken before a signal is not changed by it', () => {
    const { c, root } = rig({ n: 1, xs: [1] })
    const before = c.getSnapshot()
    root.c.put({ n: 2, xs: [1, 2] })
    expect(before.c).toEqual(stateOf({ n: 1, xs: [1] }))
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 2, xs: [1, 2] }))
  })

  it('a batch already emitted is not changed by a later signal', () => {
    const { root, batches } = rig({ n: 1, xs: [1] })
    root.c.put({ n: 2, xs: [1, 2] })
    root.c.put({ n: 3, xs: [3] })
    expect(batches[0].patches[0].value.state).toEqual({ n: 2, xs: [1, 2] })
    expect(batches[0].inverse[0].value.state).toEqual({ n: 1, xs: [1] })
    expect(batches[1].inverse[0].value.state).toEqual({ n: 2, xs: [1, 2] })
  })

  it('the state of the snapshot is never the state object of the live custom object', () => {
    const { c, root } = rig({ n: 1, xs: [1] })
    root.c.put({ n: 2, xs: [1] })
    expect(c.getSnapshot().c.state).not.toBe(root.c.state)
    expect(c.getSnapshot().c.state).toEqual(root.c.state)
  })

  it('current core: the state in a snapshot is the known state itself, so writing into it writes the known state (not a contract)', () => {
    const { c, root, batches } = rig({ n: 1 })
    root.c.put({ n: 2 })
    const snap = c.getSnapshot()
    expect(c.getSnapshot().c.state).toBe(snap.c.state)
    expect(batches[0].patches[0].value.state).toBe(snap.c.state)
    snap.c.state.n = 50
    expect(c.getSnapshot().c.state.n).toBe(50)
    expect(c.getHydration().state.c.state.n).toBe(50)
    expect(root.c.state.n).toBe(2)
    expect(batches).toHaveLength(1)
  })
})
