/**
 * Tests for the state of a `custom` field (spec/API.md section 5 "Custom" and "Ownership of the state", choice 53;
 * test/named/custom-subscribe.test.ts and values.test.ts cover the lifecycle). Public API only. Crafter owns the known
 * state as its JSON text: net-equality of the signalled state, the published `replace {$custom, state}`, the rollback,
 * and what happens when the caller keeps a reference to a state object and mutates it after the fact (nothing moves
 * until the object signals).
 *
 * Two objects are used. `Store` copies the state it is given in `hydrate`. `Alias` keeps the very object it is given
 * (a legal, common way to write `hydrate`): Crafter gives it a copy made for the call, so nothing is shared.
 */
import { createContainer, custom, list, model, str } from '../../src'
import { copyOf, expectCode, feed, replicaOf } from './fixtures'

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
    c.transaction(() => { root.c.put({ n: 1, xs: [1, { y: 2 }] }) })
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
    c.transaction(() => {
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
    c.transaction(() => {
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
    c.transaction(() => {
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
    expect(() => c.transaction(() => {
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
    expect(() => c.transaction(() => { root.c.put({ n: 2 }); root.c.put({ n: 1 }); throw new Error('refused') })).toThrow('refused')
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 1 }))
    expect(root.c.state).toEqual({ n: 1 })
    expect(batches).toHaveLength(0)
  })

  it('with an object that shares its state object with Crafter (Alias), the same exactness', () => {
    const start = { n: 1, xs: [1] }
    const { c, root } = rig(copyOf(start), AliasDoc)
    expect(() => c.transaction(() => { root.c.put({ n: 2, xs: [] }); throw new Error('refused') })).toThrow('refused')
    expect(c.getSnapshot().c).toEqual(stateOf(start))
    expect(root.c.state).toEqual(start)
  })
})

describe('the caller mutates the state it handed over', () => {
  it('the input state object of the creation is not kept: a later mutation of it reaches nothing, and nothing is emitted', () => {
    const { c, root, batches, input } = rig({ n: 1 })
    const given = input.c.state
    expect(root.c.hydrateCalls[0]).not.toBe(given)
    expect(root.c.hydrateCalls[0]).toEqual({ n: 1 })
    given.n = 99
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 1 }))
    expect(c.getHydration().state.c).toEqual(stateOf({ n: 1 }))
    expect(root.c.state).toEqual({ n: 1 })
    expect(batches).toHaveLength(0)
    expect(c.lastBatch).toBeUndefined()
    expect(c.batchId).toBe(0)
  })

  it('then the object signals its own state, equal to the original one: no change (the known state never moved)', () => {
    const { c, root, batches, input } = rig({ n: 1 })
    input.c.state.n = 99
    root.c.signal()
    expect(batches).toHaveLength(0)
    expect(c.lastBatch).toBeUndefined()
    expect(c.batchId).toBe(0)
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 1 }))
  })

  it('then the object signals the mutated state: it is a change against the known state', () => {
    const { c, root, batches, input } = rig({ n: 1 })
    input.c.state.n = 99
    root.c.put({ n: 99 })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 99 }) }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 1 }) }])
    expect(c.lastBatch).toEqual(batches[0])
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
    c.transaction(() => { root.c = fresh })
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
    c.transaction(() => {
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

  it('an object that keeps the state it is hydrated with (Alias) shares no object with the known state: an in-place change shows only at the signal, as a change', () => {
    const { c, root, batches, input } = rig({ n: 1 }, AliasDoc)
    const obj = root.c
    expect(obj.state).not.toBe(input.c.state)
    expect(c.getSnapshot().c.state).not.toBe(obj.state)
    obj.state.n = 2
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 1 }))
    expect(batches).toHaveLength(0)
    obj.signal()
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 2 }) }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 1 }) }])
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

  it('a rollback gives back to hydrate a copy of the known state, not frozen, held by nobody else (Alias)', () => {
    const { c, root, batches } = rig({ n: 1 }, AliasDoc)
    expect(() => c.transaction(() => { root.c.put({ n: 2 }); throw new Error('refused') })).toThrow('refused')
    const last = root.c.hydrateCalls[root.c.hydrateCalls.length - 1]
    expect(last).toEqual({ n: 1 })
    expect(Object.isFrozen(last)).toBe(false)
    expect(last).not.toBe(c.getSnapshot().c.state)
    expect(root.c.state).toBe(last)
    root.c.state.n = 7
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 1 }))
    expect(batches).toHaveLength(0)
    root.c.signal()
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 7 }) }])
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 1 }) }])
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

  it('the state received by hydrate is a copy, not the one of the batch: mutating it later reaches neither the replica snapshot nor the batch (Alias)', () => {
    const { c, root, batches } = rig({ n: 1 }, AliasDoc)
    const replica: any = createContainer(AliasDoc, { hydration: copyOf(c.getHydration()), origin: 'r', inverse: true } as any)
    const got: any[] = []
    replica.subscribe((b: any) => got.push(b))
    root.c.put({ n: 2 })
    const wire = copyOf(batches[0])
    replica.applyBatch(wire)
    const received = replica.root.c.hydrateCalls[replica.root.c.hydrateCalls.length - 1]
    expect(received).toEqual({ n: 2 })
    expect(received).not.toBe(wire.patches[0].value.state)
    expect(replica.root.c.state).toBe(received)
    received.n = 77
    expect(replica.getSnapshot().c).toEqual(stateOf({ n: 2 }))
    expect(wire.patches[0].value.state).toEqual({ n: 2 })
    const before = got.length
    replica.root.c.signal()
    expect(got).toHaveLength(before + 1)
    expect(got[before].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 77 }) }])
    expect(got[before].inverse).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 2 }) }])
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

  it('the same content with the keys in another order is a change (the equality is that of the JSON text); the batch carries the new order', () => {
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
    c.transaction(() => { root.c.put({ b: 2, a: 1 }); root.c.put({ a: 1, b: 2 }) })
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

  it('the published state is deep-frozen (snapshot, hydration, patch, inverse): a write throws a TypeError and changes nothing', () => {
    const { c, root, batches } = rig({ n: 1, xs: [1, { y: 2 }] })
    root.c.put({ n: 2, xs: [1, { y: 2 }] })
    const snap = c.getSnapshot()
    const places: any[] = [
      snap.c.state,
      c.getHydration().state.c.state,
      batches[0].patches[0].value.state,
      batches[0].inverse[0].value.state,
    ]
    for (const s of places) {
      expect(deepFrozen(s)).toBe(true)
      expect(() => { 'use strict'; s.n = 50 }).toThrow(TypeError)
      expect(() => { 'use strict'; s.xs.push(3) }).toThrow(TypeError)
      expect(() => { 'use strict'; s.xs[1].y = 9 }).toThrow(TypeError)
    }
    expect(c.getSnapshot().c.state).toEqual({ n: 2, xs: [1, { y: 2 }] })
    expect(c.getHydration().state.c.state).toEqual({ n: 2, xs: [1, { y: 2 }] })
    expect(root.c.state).toEqual({ n: 2, xs: [1, { y: 2 }] })
    expect(batches).toHaveLength(1)
  })

  it('the objects Crafter is given are never frozen: the input state, the signalled state, the state of a received batch', () => {
    const { c, root, input } = rig({ n: 1, xs: [1] })
    const signalled = { n: 2, xs: [1, 2] }
    root.c.put(signalled)
    expect(deepFrozen(input.c.state)).toBe(false)
    expect(Object.isFrozen(input.c.state)).toBe(false)
    expect(Object.isFrozen(signalled)).toBe(false)
    expect(Object.isFrozen(signalled.xs)).toBe(false)
    const replica = replicaOf(Doc, c)
    const wire = { id: replica.batchId + 1, origin: 'o', patches: [{ op: 'replace', path: '/c', value: stateOf({ n: 3, xs: [3] }) }] }
    replica.applyBatch(wire)
    expect(Object.isFrozen(wire.patches[0].value.state)).toBe(false)
    expect(Object.isFrozen(wire.patches[0].value.state.xs)).toBe(false)
    signalled.n = 5
    signalled.xs.push(9)
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 2, xs: [1, 2] }))
  })

  it('the argument of hydrate is not frozen, at construction and at reception', () => {
    const { c, root, batches } = rig({ n: 1, xs: [1] }, AliasDoc)
    const first = root.c.hydrateCalls[0]
    expect(Object.isFrozen(first)).toBe(false)
    expect(Object.isFrozen(first.xs)).toBe(false)
    const replica = replicaOf(AliasDoc, c)
    root.c.put({ n: 2, xs: [2] })
    feed(replica, batches[0])
    const received = replica.root.c.hydrateCalls[replica.root.c.hydrateCalls.length - 1]
    expect(received).toEqual({ n: 2, xs: [2] })
    expect(Object.isFrozen(received)).toBe(false)
    expect(Object.isFrozen(received.xs)).toBe(false)
    first.xs.push(5)
    received.xs.push(5)
  })

  it('the object that signals keeps writing in its state: Crafter does not freeze what it was given', () => {
    const { c, root, batches } = rig({ n: 1 })
    root.c.put({ n: 2 })
    root.c.state.n = 3
    root.c.signal()
    expect(batches).toHaveLength(2)
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 3 }))
  })

  it('two containers built from one input object, with a class that keeps what hydrate gives it, share no state object', () => {
    const input: any = { title: 't', c: stateOf({ n: 1, xs: [1] }) }
    const a: any = createContainer(AliasDoc, { input, inverse: true } as any)
    const b: any = createContainer(AliasDoc, { input, inverse: true } as any)
    const ba: any[] = []
    const bb: any[] = []
    a.subscribe((x: any) => ba.push(x))
    b.subscribe((x: any) => bb.push(x))
    expect(a.root.c.state).not.toBe(b.root.c.state)
    expect(a.root.c.state).not.toBe(input.c.state)
    a.root.c.state.n = 2
    a.root.c.state.xs.push(2)
    expect(b.root.c.state).toEqual({ n: 1, xs: [1] })
    expect(b.getSnapshot().c).toEqual(stateOf({ n: 1, xs: [1] }))
    expect(input.c.state).toEqual({ n: 1, xs: [1] })
    a.root.c.signal()
    expect(ba).toHaveLength(1)
    expect(bb).toHaveLength(0)
    expect(a.getSnapshot().c).toEqual(stateOf({ n: 2, xs: [1, 2] }))
    expect(b.getSnapshot().c).toEqual(stateOf({ n: 1, xs: [1] }))
  })
})

describe('a state inside an add', () => {
  const Item = model('Item', { c: custom('Store', Alias) })
  const Bag = model('Bag', { items: list(Item) })

  it('an emitted add carries a deep-frozen state; the object that signals is not frozen', () => {
    const c: any = createContainer(Bag, { input: { items: [] } as any, inverse: true } as any)
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    c.transaction(() => { c.root.items.push(c.create(Item, { c: stateOf({ n: 1, xs: [1] }) })) })
    expect(batches).toHaveLength(1)
    const add = batches[0].patches.find((p: any) => p.op === 'add')
    const state = add.value.c.state
    expect(state).toEqual({ n: 1, xs: [1] })
    expect(deepFrozen(state)).toBe(true)
    expect(() => { 'use strict'; state.n = 2 }).toThrow(TypeError)
    const obj = c.root.items.toArray()[0].c
    expect(Object.isFrozen(obj.state)).toBe(false)
    obj.state.n = 5
    expect(state).toEqual({ n: 1, xs: [1] })
  })

  it('a received add does not keep the state of the batch: hydrate gets a copy, writing in the batch reaches nothing', () => {
    const c: any = createContainer(Bag, { input: { items: [] } as any, inverse: true } as any)
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    c.transaction(() => { c.root.items.push(c.create(Item, { c: stateOf({ n: 1 }) })) })
    const replica: any = createContainer(Bag, { input: { items: [] } as any, origin: 'r' } as any)
    const wire = copyOf(batches[0])
    replica.applyBatch(wire)
    const add = wire.patches.find((p: any) => p.op === 'add')
    const obj = replica.root.items.toArray()[0].c
    expect(obj.hydrateCalls[0]).toEqual({ n: 1 })
    expect(obj.hydrateCalls[0]).not.toBe(add.value.c.state)
    expect(Object.isFrozen(add.value.c.state)).toBe(false)
    add.value.c.state.n = 99
    obj.state.n = 7
    expect(replica.getSnapshot().items[0].c).toEqual(stateOf({ n: 1 }))
  })
})

describe('a state that has no JSON text', () => {
  const noText: Array<[string, () => any]> = [
    ['undefined', () => undefined],
    ['a cycle', () => { const s: any = { n: 1 }; s.self = s; return s }],
    ['a BigInt', () => ({ n: BigInt(1) })],
  ]

  it.each(noText)('%s in an input: INVALID_VALUE', (_name, make) => {
    expectCode(() => createContainer(Doc, { input: { title: 't', c: stateOf(make()) } } as any), 'INVALID_VALUE')
  })

  it.each(noText)('%s in a signal: INVALID_VALUE, the step is refused and nothing is published', (_name, make) => {
    const { c, root, batches } = rig({ n: 1 })
    expectCode(() => c.transaction(() => { root.c.put(make()) }), 'INVALID_VALUE')
    expect(batches).toHaveLength(0)
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 1 }))
    expect(c.batchId).toBe(0)
  })

  it.each(noText)('%s in a received batch: BAD_PATCH, nothing applied', (_name, make) => {
    const { c } = rig({ n: 1 })
    const replica = replicaOf(Doc, c)
    expectCode(
      () => replica.applyBatch({ id: 1, origin: 'o', patches: [{ op: 'replace', path: '/c', value: stateOf(make()) }] }),
      'BAD_PATCH',
    )
    expect(replica.getSnapshot().c).toEqual(stateOf({ n: 1 }))
  })

  it('a published state given back as an input is accepted', () => {
    const { c, root } = rig({ n: 1, xs: [1] })
    root.c.put({ n: 2, xs: [2] })
    const given = c.getSnapshot().c
    const again: any = createContainer(Doc, { input: { title: 't', c: given } } as any)
    expect(again.getSnapshot().c).toEqual(stateOf({ n: 2, xs: [2] }))
    expect(again.root.c.state).toEqual({ n: 2, xs: [2] })
  })
})

/**
 * Choice 53, the text is taken during the listener call (not at commit, not when a queue runs), and a signal that
 * fails leaves no listener of Crafter behind. Written before the core follows: the groups marked RED are red on the
 * core of e010ba8; the others pass already and pin the behaviour.
 */
describe('the text is taken during the listener call', () => {
  const cyc = (): any => { const s: any = { n: 1 }; s.self = s; return s }

  it('RED: a signal in a batch subscriber (wake-up phase) takes the text at the call, not when the queue runs', () => {
    const { c, root, batches } = rig({ n: 0 })
    let fired = false
    c.subscribe(() => {
      if (fired) return
      fired = true
      const obj = root.c
      obj.state.n = 1
      obj.signal() // the state object is the same one the class keeps
      obj.state.n = 2 // written after the call, never signalled
    })
    c.transaction(() => { root.title = 'x' })
    expect(batches).toHaveLength(2)
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 1 }) }])
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 1 }))
  })

  it('RED: a signal in an autorun takes the text at the call, not when the queue runs', () => {
    const { c, root, batches } = rig({ n: 0 })
    let go = false
    c.autorun(() => {
      void root.title
      if (!go) return
      go = false
      const obj = root.c
      obj.state.n = 1
      obj.signal()
      obj.state.n = 2
    })
    go = true
    c.transaction(() => { root.title = 'x' })
    expect(batches).toHaveLength(2)
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 1 }))
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/c', value: stateOf({ n: 1 }) }])
  })

  it.each([
    ['undefined', () => undefined],
    ['a cycle', cyc],
    ['a BigInt', () => ({ n: BigInt(1) })],
  ])('RED: %s signalled in the wake-up phase fails during the listener call (INVALID_VALUE), not later in onError', (_n, make) => {
    const errors: any[] = []
    const input: any = { title: 't', c: stateOf({ n: 0 }) }
    const c: any = createContainer(Doc, { input, onError: (e: unknown) => errors.push(e) } as any)
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    let thrown: any = null
    let fired = false
    c.subscribe(() => {
      if (fired) return
      fired = true
      try { c.root.c.put(make()) } catch (e) { thrown = e }
    })
    c.transaction(() => { c.root.title = 'x' })
    expect(thrown).not.toBeNull()
    expect(thrown.code).toBe('INVALID_VALUE')
    expect(errors).toHaveLength(0)
    expect(batches).toHaveLength(1)
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 0 }))
  })
})

describe('no JSON text: a signal outside any step, an add, a hydration', () => {
  const Item = model('Item', { c: custom('Store', Alias) })
  const Bag = model('Bag', { items: list(Item) })
  const cyc = (): any => { const s: any = { n: 1 }; s.self = s; return s }
  const noText: Array<[string, () => any]> = [
    ['undefined', () => undefined],
    ['a cycle', cyc],
    ['a BigInt', () => ({ n: BigInt(1) })],
  ]

  it.each(noText)('(green) %s signalled outside a step (implicit root step): INVALID_VALUE, nothing published', (_n, make) => {
    const { c, root, batches } = rig({ n: 1 })
    expectCode(() => root.c.put(make()), 'INVALID_VALUE')
    expect(batches).toHaveLength(0)
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 1 }))
    expect(c.batchId).toBe(0)
    // the container is still usable
    root.c.put({ n: 2 })
    expect(batches).toHaveLength(1)
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 2 }))
  })

  it.each(noText)('(green) %s in the state of a received add: BAD_PATCH, nothing applied', (_n, make) => {
    const src: any = createContainer(Bag, { input: { items: [] } as any, inverse: true } as any)
    const batches: any[] = []
    src.subscribe((b: any) => batches.push(b))
    src.transaction(() => { src.root.items.push(src.create(Item, { c: stateOf({ n: 1 }) })) })
    const replica: any = createContainer(Bag, { input: { items: [] } as any, origin: 'r' } as any)
    const wire = copyOf(batches[0])
    wire.patches.find((p: any) => p.op === 'add').value.c.state = make()
    expectCode(() => replica.applyBatch(wire), 'BAD_PATCH')
    expect(replica.getSnapshot().items).toEqual([])
  })

  it.each(noText)('(green) %s in the state of options.hydration: BAD_PATCH', (_n, make) => {
    const { c } = rig({ n: 1 })
    const h = copyOf(c.getHydration())
    h.state.c.state = make()
    expectCode(() => createContainer(Doc, { hydration: h, origin: 'r' } as any), 'BAD_PATCH')
  })
})

describe('a signal without JSON text during subscribe leaves no listener behind', () => {
  /** signals a state with no JSON text from inside `subscribe`, while `bad` is set */
  class Eager extends Store {
    static bad = true
    static all: Eager[] = []
    constructor() {
      super()
      Eager.all.push(this)
    }
    subscribe(l: (s: any) => void): () => void {
      const un = super.subscribe(l)
      if (Eager.bad) {
        const s: any = { n: 1 }
        s.self = s
        l(s)
      }
      return un
    }
  }
  const EDoc = model('EDoc', { title: str, c: custom('Store', Eager) })
  const Item = model('EItem', { c: custom('Store', Eager) })
  const Bag = model('EBag', { items: list(Item) })

  beforeEach(() => {
    Eager.bad = false
    Eager.all = []
  })

  it('RED: assigning the object fails (INVALID_VALUE), the step is refused, the object has no listener of Crafter', () => {
    const c: any = createContainer(EDoc, { input: { title: 't', c: stateOf({ n: 0 }) } as any, alwaysEmit: true } as any)
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    const fresh = new Eager()
    Eager.bad = true
    expectCode(() => c.transaction(() => { c.root.c = fresh }), 'INVALID_VALUE')
    expect(batches).toHaveLength(0)
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 0 }))
    expect(fresh.listeners.size).toBe(0)
  })

  it('RED: a later signal of that object, valid or not, has no effect on the container (no TRANSACTION_DOOMED on an unrelated transaction)', () => {
    const c: any = createContainer(EDoc, { input: { title: 't', c: stateOf({ n: 0 }) } as any, alwaysEmit: true } as any)
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    const fresh = new Eager()
    Eager.bad = true
    expectCode(() => c.transaction(() => { c.root.c = fresh }), 'INVALID_VALUE')
    Eager.bad = false
    // an unrelated step in which the orphan signals a state with no text
    c.transaction(() => {
      c.root.title = 'u'
      fresh.state = undefined
      fresh.signal()
    })
    expect(batches).toHaveLength(1)
    expect(c.getSnapshot().title).toBe('u')
    // a valid signal outside a step: nothing moves
    fresh.put({ n: 9 })
    expect(batches).toHaveLength(1)
    expect(c.getSnapshot().c).toEqual(stateOf({ n: 0 }))
    // and the object can be attached again later, once it behaves
    c.transaction(() => { c.root.c = fresh })
    expect(fresh.listeners.size).toBe(1)
  })

  it('RED: on a replica an add whose object signals a state without text during subscribe is BAD_PATCH (what is received is BAD_PATCH), no listener left', () => {
    // reading of the spec: "BAD_PATCH in a received batch": the failure of a received add is a reception failure,
    // whoever signals the bad state; INVALID_VALUE is for what the caller writes
    const src: any = createContainer(Bag, { input: { items: [] } as any, inverse: true } as any)
    const batches: any[] = []
    src.subscribe((b: any) => batches.push(b))
    src.transaction(() => { src.root.items.push(src.create(Item, { c: stateOf({ n: 1 }) })) })
    const replica: any = createContainer(Bag, { input: { items: [] } as any, origin: 'r' } as any)
    const made = Eager.all.length
    Eager.bad = true
    expectCode(() => replica.applyBatch(copyOf(batches[0])), 'BAD_PATCH')
    Eager.bad = false
    expect(replica.getSnapshot().items).toEqual([])
    for (const o of Eager.all.slice(made)) expect(o.listeners.size).toBe(0)
  })
})

function deepFrozen(v: any): boolean {
  if (v === null || typeof v !== 'object') return true
  if (!Object.isFrozen(v)) return false
  return Object.values(v).every(deepFrozen)
}
