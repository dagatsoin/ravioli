/**
 * Wire form, patches, replicas, deaths, memory and isolation of the free container (spec/API.md section 5, rules RC23 to
 * RC25, RC27, RC13; choice 68, lot C68b; tests 54 to 61 of its list, in its order). Public API only, through `any`
 * (c68-rig.ts). Red today: `createFreeContainer` is not exported. Each case that reads a batch runs with no listener, with
 * one, with `alwaysEmit` and with `inverse: true`.
 *
 * Tags: [Q n] rests on the provisional answer to question n of Daniel (choice 68); [SPEC-SILENT] the contract does not say.
 */
import * as v8 from 'v8'
import * as vm from 'vm'
import { createObservableContainer, idOf, isAlive, keys, observable, update } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { boardRig } from './fixtures'
import {
  batchOf, copyOf, expectCode, listen, lastOf, makeFree, MODES, Mode, modeOptions, opsOf, watch, wireOf,
} from './c68-rig'

const T0 = 1766102400000
const anyString = (): any => expect.any(String)
const stringMatching = (re: RegExp): any => expect.stringMatching(re)

describe('54. the wire form of a free container (RC23)', () => {
  it('54. { $id, $added: [{ $key, value }] } in the order of the keys, null as a value, no $added for an object without a key, no $nullable; lists, maps with $keys, sets and dates as in section 6', () => {
    const empty = makeFree({ origin: 'o' })
    expect(empty.container.getHydration()).toEqual({ batch: 0, state: { $id: 'o:0:0' } })

    const owner = makeFree({ origin: 'o' })
    owner.reconcile({
      s: 'x', n: 1, nul: null, d: new Date(T0), o: { k: 1 }, e: {}, l: [1, 2], lo: [{ $id: 'i1', v: 1 }],
      m: new Map([['a', 1]]), mn: new Map([[1, 'one'], [2.5, 'two']]), st: new Set(['p']), b: true,
    })
    const h = owner.container.getHydration()
    expect(h.batch).toBe(1)
    const idRe = stringMatching(/^o:1:\d+$/)
    expect(h.state).toEqual({
      $id: 'o:0:0',
      $added: [
        { $key: 's', value: 'x' },
        { $key: 'n', value: 1 },
        { $key: 'nul', value: null },
        { $key: 'd', value: { $custom: 'Date', state: T0 } },
        { $key: 'o', value: { $id: idRe, $added: [{ $key: 'k', value: 1 }] } },
        { $key: 'e', value: { $id: idRe } },
        { $key: 'l', value: { $list: [{ $id: idRe, value: 1 }, { $id: idRe, value: 2 }] } },
        { $key: 'lo', value: { $list: [{ $id: 'i1', value: { $id: 'i1', $added: [{ $key: 'v', value: 1 }] } }] } },
        { $key: 'm', value: { $map: [{ $key: 'a', value: 1 }] } },
        { $key: 'mn', value: { $map: [{ $key: '1', value: 'one' }, { $key: '2.5', value: 'two' }], $keys: 'number' } },
        { $key: 'st', value: { $set: ['p'] } },
        { $key: 'b', value: true },
      ],
    })
    // no $added on an object without a key, no $nullable anywhere, no $ref, no $opaque
    expect(h.state.$added[5].value.$added).toBeUndefined()
    const text = JSON.stringify(h.state)
    for (const form of ['$nullable', '$ref', '$opaque']) expect([form, text.includes(form)]).toEqual([form, false])
    // the user snapshot drops $id and gives the keys as plain members, in order
    expect(Object.keys(owner.container.getSnapshot())).toEqual(['s', 'n', 'nul', 'd', 'o', 'e', 'l', 'lo', 'm', 'mn', 'st', 'b'])
    // a free container made from that hydration has the same state
    const copy = makeFree({ hydration: copyOf(h), origin: 'r' })
    expect(copyOf(copy.container.getHydration())).toEqual(copyOf(h))
  })
})

/** A rig with a source in a mode, and the hydration before and after a reconcile. */
function player(mode: Mode, input: any): { owner: any; c: any; got: any[]; play: (to: any) => { batch: any; before: any; after: any } } {
  const owner = makeFree({ origin: 'o', input, ...modeOptions(mode) })
  const c = owner.container
  const got = listen(c, mode)
  const play = (to: any): { batch: any; before: any; after: any } => {
    const before = wireOf(c)
    const n = c.batchId
    owner.reconcile(to)
    const after = wireOf(c)
    if (fingerprint(before) === fingerprint(after)) {
      expect(c.batchId).toBe(n)
      return { batch: undefined, before, after }
    }
    expect(c.batchId).toBe(n + 1)
    const batch = batchOf(c, got)
    if (mode !== 'none') {
      expect(batch).toBeDefined()
      expect(fingerprint(applyPatches(copyOf(before), copyOf(batch.patches)))).toBe(fingerprint(after))
      if (mode === 'inverse') expect(fingerprint(applyPatches(copyOf(after), copyOf(batch.inverse)))).toBe(fingerprint(before))
    } else {
      expect(batch).toBeUndefined()
    }
    return { batch, before, after }
  }
  return { owner, c, got, play }
}

describe.each(MODES)('[%s]', mode => {
  // 55
  it('55. patches: one case per row of the table of RC24, with its inverse; the reference applier replays each batch on the hydration before and gets the hydration after, and the inverse gives the first back (RC24)', () => {
    const initial = (): any => ({
      a: 1, k: 5, z: 1, o: { j: 1 }, l: [1, 2, 3], m: new Map([['a', 1], ['b', 2]]), st: new Set(['p']),
      open: [{ $id: 'x', v: 1 }, { $id: 'y', v: 2 }], done: [],
    })
    const p = player(mode, initial())
    let state: any = initial()
    /** The whole entry is the state with `to` written over it (`undefined` removes a key); the patches of the step. */
    const next = (to: any): any[] => {
      state = { ...state, ...to }
      for (const key of Object.keys(state)) if (state[key] === undefined) delete state[key]
      const r = p.play(state)
      return r.batch === undefined ? [] : r.batch.patches
    }
    const live = mode !== 'none'

    // a key appears: add, with `after` the key at its left; null included; at the head after is null
    let ps = next({ q: 'new' })
    if (live) expect(ps).toEqual([{ op: 'add', path: '/q', value: 'new', after: 'done' }])
    ps = next({ n0: null })
    if (live) expect(ps).toEqual([{ op: 'add', path: '/n0', value: null, after: 'q' }])
    // a key disappears: remove
    ps = next({ n0: undefined })
    if (live) expect(ps).toEqual([{ op: 'remove', path: '/n0' }])
    // a leaf takes another value of its kind: replace
    ps = next({ a: 2 })
    if (live) expect(ps).toEqual([{ op: 'replace', path: '/a', value: 2 }])
    // a key takes a value of another kind: remove then add at the same rank, never a replace
    ps = next({ k: 'text' })
    if (live) expect(ps).toEqual([{ op: 'remove', path: '/k' }, { op: 'add', path: '/k', value: 'text', after: 'a' }])
    ps = next({ z: null })
    if (live) expect(ps.map((x: any) => x.op)).toEqual(['remove', 'add'])
    if (live) expect(ps[1]).toEqual({ op: 'add', path: '/z', value: null, after: 'k' })
    ps = next({ z: { zz: 1 } }) // null then an object
    if (live) expect(ps.map((x: any) => x.op)).toEqual(['remove', 'add'])
    ps = next({ k: [1] }) // a leaf then a list
    if (live) {
      expect(ps.map((x: any) => x.op)).toEqual(['remove', 'add'])
      expect(ps[1].path).toBe('/k')
      expect(ps[1].after).toBe('a')
      expect(ps[1].value).toEqual({ $list: [{ $id: anyString(), value: 1 }] })
    }
    // another object than the one it held: remove then add
    ps = next({ o: { $id: 'other-o', j: 1 } })
    if (live) {
      expect(ps.map((x: any) => x.op)).toEqual(['remove', 'add'])
      expect(ps[1].value).toEqual({ $id: 'other-o', $added: [{ $key: 'j', value: 1 }] })
    }
    // the same object with another value of a key: a replace one level down
    ps = next({ o: { $id: 'other-o', j: 2 } })
    if (live) expect(ps).toEqual([{ op: 'replace', path: '/o/j', value: 2 }])
    // the items of a list, the keys of a map, the members of a set
    ps = next({ l: [0, 1, 2, 3] })
    if (live) expect(ps.map((x: any) => x.op)).toEqual(['add'])
    ps = next({ l: [3, 2, 1, 0] })
    if (live) {
      const ops = opsOf({ patches: ps })
      expect(ops.filter((o: string) => o === 'remove')).toHaveLength(3)
      expect(ops.filter((o: string) => o === 'add')).toHaveLength(3)
      expect(ops).toHaveLength(6)
    }
    ps = next({ m: new Map([['b', 2], ['a', 1], ['c', 3]]) })
    if (live) expect(ps.map((x: any) => x.op)).toContain('add')
    ps = next({ m: new Map([['b', 2]]) })
    if (live) expect(ps.map((x: any) => x.op)).toEqual(['remove', 'remove'])
    ps = next({ st: new Set(['p', 'q']) })
    if (live) expect(ps.map((x: any) => x.op)).toEqual(['add'])
    ps = next({ st: new Set() })
    if (live) expect(ps.map((x: any) => x.op)).toEqual(['remove', 'remove'])
    // a map of number keys: `keys: 'number'` on the first key
    ps = next({ mn: new Map([[1, 'a']]) })
    if (live) {
      expect(ps[0].op).toBe('add')
      expect(ps[0].path).toBe('/mn')
    }
    ps = next({ mn: new Map([[1, 'a'], [2, 'b']]) })
    if (live) expect(ps).toEqual([{ op: 'add', path: '/mn/2', value: 'b', after: '1' }])
    // an object kept that changes place: the moves
    ps = next({ open: [{ $id: 'y', v: 2 }], done: [{ $id: 'x', v: 1 }] })
    if (live) {
      expect(opsOf({ patches: ps })).toContain('move')
      expect(opsOf({ patches: ps })).not.toContain('add')
      expect(opsOf({ patches: ps })).not.toContain('remove')
    }
    // an object that leaves a key for another place, and comes to a key from a list
    ps = next({ open: [], done: [], z: { $id: 'x', v: 1 } })
    if (live) expect(opsOf({ patches: ps })).toContain('move')
    // no reorder at the path of an object: a reconcile never emits it for the keys (RC24)
    ps = next({ z: { $id: 'x', v: 1 }, a: 2, k: [1], o: { $id: 'other-o', j: 2 } })
    if (live) expect(ps.filter((x: any) => x.op === 'reorder' && x.path === '')).toEqual([])
  })

  // 56
  it('56. nothing is built with no listener and no alwaysEmit, and the number advances; with alwaysEmit lastBatch is the batch a listener receives (RC24)', () => {
    const p = player(mode, { a: 1 })
    p.owner.reconcile({ a: 2 })
    expect(p.c.batchId).toBe(1)
    p.owner.reconcile({ a: 2 }) // nothing changed: none
    expect(p.c.batchId).toBe(1)
    expect(() => p.owner.reconcile({ a: () => 1 })).toThrow() // refused: none
    expect(p.c.batchId).toBe(1)
    if (mode === 'none') {
      expect(p.c.lastBatch).toBeUndefined()
      expect(p.got).toHaveLength(0)
    } else {
      expect(lastOf(p.c, p.got).patches).toEqual([{ op: 'replace', path: '/a', value: 2 }])
      if (mode === 'inverse') expect(lastOf(p.c, p.got).inverse).toEqual([{ op: 'replace', path: '/a', value: 1 }])
      if (mode === 'listener' || mode === 'inverse') expect(p.got).toHaveLength(1)
    }
    // alwaysEmit with a listener: lastBatch is the batch the listener received
    const both = makeFree({ input: { a: 1 }, alwaysEmit: true })
    const seen: any[] = []
    both.container.subscribe((b: any) => { seen.push(b) })
    both.reconcile({ a: 2 })
    expect(seen).toHaveLength(1)
    expect(both.container.lastBatch).toEqual(seen[0])
    // a listener subscribed after a step gets the next ones only
    const late: any[] = []
    const stop = both.container.subscribe((b: any) => { late.push(b) })
    both.reconcile({ a: 3 })
    expect(late).toHaveLength(1)
    stop()
    both.reconcile({ a: 4 })
    expect(late).toHaveLength(1)
    // after the commit and before the observers wake
    const order: string[] = []
    const w = makeFree({ input: { a: 1 } })
    w.container.subscribe(() => { order.push('batch') })
    w.container.autorun(() => { void w.container.root.a; order.push('run') })
    order.length = 0
    w.reconcile({ a: 2 })
    expect(order).toEqual(['batch', 'run'])
  })
})

// 55b
describe('55b. a kind that changes to and from a date (B2; RC24)', () => {
  it('55b. a kind that changes to and from a date, with a listener and inverse: true: a string then a date, a date then a string, null then a date, a date then a number: the batch and its inverse hold a remove and an add at the key and no replace; the reference applier replays both ways', () => {
    const initial = (): any => ({ s: 'x', d1: new Date(T0), n: null, d2: new Date(T0 + 1), z: 1 })
    const steps: Array<[string, any, any]> = [
      ['a string then a date', { s: new Date(T0 + 2) }, { $custom: 'Date', state: T0 + 2 }],
      ['a date then a string', { d1: 'text' }, 'text'],
      ['null then a date', { n: new Date(T0 + 3) }, { $custom: 'Date', state: T0 + 3 }],
      ['a date then a number', { d2: 7 }, 7],
    ]
    for (const [name, change, wire] of steps) {
      const p = player('inverse', initial())
      const key = Object.keys(change)[0]
      const { batch } = p.play({ ...initial(), ...change }) // player: replays the batch and its inverse on the hydrations
      expect([name, batch.patches.map((x: any) => x.op)]).toEqual([name, ['remove', 'add']])
      expect([name, batch.inverse.map((x: any) => x.op)]).toEqual([name, ['remove', 'add']])
      expect([name, batch.patches.map((x: any) => x.path)]).toEqual([name, ['/' + key, '/' + key]])
      expect([name, batch.inverse.map((x: any) => x.path)]).toEqual([name, ['/' + key, '/' + key]])
      expect([name, batch.patches[1].value]).toEqual([name, wire])
      expect([name, opsOf(batch).includes('replace'), batch.inverse.some((x: any) => x.op === 'replace')]).toEqual([name, false, false])
    }
  })
})

// ---- a replica --------------------------------------------------------------------------------------------------------

function pair(extra: any = {}): { src: any; rep: any; fed: any[]; feed: (to: any) => void; seen: any[] } {
  const src = makeFree({ origin: 'o', inverse: true, ...extra })
  const rep = makeFree({ hydration: copyOf(src.container.getHydration()), origin: 'r' })
  const fed: any[] = []
  const seen: any[] = []
  rep.container.subscribe((b: any) => { seen.push(b) })
  src.container.subscribe((b: any) => { fed.push(copyOf(b)) })
  const feed = (to: any): void => {
    const n = fed.length
    src.reconcile(to)
    for (const b of fed.slice(n)) rep.applyBatch(copyOf(b))
  }
  return { src, rep, fed, feed, seen }
}

describe('replicas of a free container', () => {
  // 57
  it('57. a replica made from the hydration and fed by owner.applyBatch has, after each batch, a hydration equal as JSON, the same ids, and its observers woke (RC25)', () => {
    const { src, rep, feed, seen, fed } = pair()
    const woke = { a: 0, keys: 0, rows: 0, deep: 0 }
    rep.container.autorun(() => { woke.a++; void rep.container.root.a })
    rep.container.autorun(() => { woke.keys++; void keys(rep.container.root) })
    const steps: any[] = [
      { a: 1, k: 'v', o: { j: 1 }, rows: [{ $id: 'r1', v: 1 }, { $id: 'r2', v: 2 }] },
      { a: 2, k: 'v', o: { j: 1 }, rows: [{ $id: 'r2', v: 2 }, { $id: 'r1', v: 1 }] },
      { a: 2, k: 5, o: null, rows: [{ $id: 'r2', v: 3 }], d: new Date(T0) },
      { a: null, k: [1, 2], o: { j: 1, deep: { x: 1 } }, rows: [], m: new Map([['q', 1]]), st: new Set(['s']) },
      { k: ['a'], o: { deep: { x: 2 } }, d: new Date(T0 + 1), m: new Map([[1, 'n']]), st: new Set() },
      {},
    ]
    for (const to of steps) {
      feed(to)
      expect(JSON.stringify(rep.container.getHydration())).toBe(JSON.stringify(src.container.getHydration()))
      expect(rep.container.batchId).toBe(src.container.batchId)
    }
    expect(seen).toHaveLength(fed.length) // the listeners receive the batches as they came
    expect(seen.map((b: any) => b.patches)).toEqual(fed.map((b: any) => b.patches))
    expect(woke.a).toBeGreaterThan(1)
    expect(woke.keys).toBeGreaterThan(1)
    // the same ids: the same instance by id after a move
    feed({ k: ['a'], o: { deep: { x: 2 } }, rows: [{ $id: 'r1', v: 1 }, { $id: 'r2', v: 2 }], other: [] })
    const r1 = rep.container.root.rows.getById('r1')
    expect(idOf(r1)).toBe('r1')
    feed({ k: ['a'], o: { deep: { x: 2 } }, rows: [{ $id: 'r2', v: 2 }, { $id: 'r1', v: 1 }], other: [] })
    expect(rep.container.root.rows.getById('r1')).toBe(r1)
    expect(isAlive(r1)).toBe(true)
    // a replica is a free container like another: its owner may reconcile it, a local step
    const n = rep.container.batchId
    rep.reconcile({ local: 1 })
    expect(rep.container.root.local).toBe(1)
    expect(rep.container.batchId).toBe(n + 1)
  })

  // 58
  it('58. the replica refuses: BATCH_GAP; BAD_PATCH for an add of a key the object has, a remove and a replace of a key it lacks, a replace by a value of another kind, a hydration with a $list root, with $nullable, with a member beside $id and $added; a free hydration given to createObservableContainer and the reverse (RC25, RC11)', () => {
    const { src, rep, feed } = pair()
    feed({ a: 1, s: 'x', o: { j: 1 } })
    const before = copyOf(rep.container.getHydration())
    const id = rep.container.batchId + 1
    const batch = (patches: any[], at = id): any => ({ id: at, origin: 'o', patches })
    const nothing = (): void => {
      expect(copyOf(rep.container.getHydration())).toEqual(before)
      expect(rep.container.batchId).toBe(id - 1)
    }
    expectCode(() => rep.applyBatch(batch([{ op: 'replace', path: '/a', value: 2 }], id + 1)), 'BATCH_GAP')
    nothing()
    expectCode(() => rep.applyBatch(batch([{ op: 'replace', path: '/a', value: 2 }], id - 1)), 'BATCH_GAP')
    nothing()
    const bad: Array<[string, any]> = [
      ['an add of a key the object has', { op: 'add', path: '/a', value: 2, after: null }],
      ['a remove of a key it lacks', { op: 'remove', path: '/nope' }],
      ['a replace of a key it lacks', { op: 'replace', path: '/nope', value: 1 }],
      ['a replace by a value of another kind', { op: 'replace', path: '/a', value: 'text' }],
      ['a replace of a leaf by null', { op: 'replace', path: '/a', value: null }],
      ['a node wire in a replace', { op: 'replace', path: '/o', value: { $id: 'zz' } }],
      ['an add of a $nullable form', { op: 'add', path: '/q', value: { $id: 'q1', $nullable: ['x'] }, after: 'o' }],
      ['an add of a $ref', { op: 'add', path: '/q', value: { $ref: 'o' }, after: 'o' }],
      ['an add of an $opaque', { op: 'add', path: '/q', value: { $opaque: 'S' }, after: 'o' }],
      ['an add of another $custom', { op: 'add', path: '/q', value: { $custom: 'Gauge', state: {} }, after: 'o' }],
      ['an add of a member beside $id and $added', { op: 'add', path: '/q', value: { $id: 'q1', extra: 1 }, after: 'o' }],
    ]
    for (const [name, patch] of bad) {
      expect([name, (() => { try { rep.applyBatch(batch([patch])) } catch (e: any) { return e.code } return 'nothing' })()]).toEqual([name, 'BAD_PATCH'])
      nothing()
    }
    // the hydrations
    const root = (state: any): any => ({ batch: 0, state })
    expectCode(() => makeFree({ hydration: root({ $list: [] }) }), 'BAD_PATCH')
    expectCode(() => makeFree({ hydration: root({ $id: 'r', $nullable: ['x'] }) }), 'BAD_PATCH')
    expectCode(() => makeFree({ hydration: root({ $id: 'r', extra: 1 }) }), 'BAD_PATCH')
    expectCode(() => makeFree({ hydration: root({ $id: 'r', $added: [{ $key: 'k', value: { $ref: 'r' } }] }) }), 'BAD_PATCH')
    expectCode(() => makeFree({ hydration: root({ $id: 'r', $added: [{ $key: 'k', value: { $opaque: 'S' } }] }) }), 'BAD_PATCH')
    expectCode(() => makeFree({ hydration: root({ $id: 'r', $added: [{ $key: 'k', value: { $custom: 'Gauge', state: {} } }] }) }), 'BAD_PATCH')
    // a free hydration given to createObservableContainer, and the reverse
    expectCode(() => createObservableContainer({ hydration: copyOf(src.container.getHydration()) }), 'BAD_PATCH')
    const oc: any = createObservableContainer({ origin: 'q' })
    oc.observable({ a: 1 })
    expectCode(() => makeFree({ hydration: copyOf(oc.getHydration()) }), 'BAD_PATCH')
  })

  // 58b
  it('58b. the replica refuses a replace at a key that holds an object: the wire of an object, a leaf, null, a date form: BAD_PATCH, nothing changed (B3; RC25)', () => {
    const { rep, feed } = pair()
    feed({ a: 1, o: { j: 1, deep: { x: 1 } } })
    const before = copyOf(rep.container.getHydration())
    const id = rep.container.batchId + 1
    const forms: Array<[string, any]> = [
      ['the wire of an object', { $id: 'zz', $added: [{ $key: 'j', value: 1 }] }],
      ['the wire of an empty object', { $id: 'zz' }],
      ['a leaf', 5],
      ['null', null],
      ['a date form', { $custom: 'Date', state: T0 }],
    ]
    for (const path of ['/o', '/o/deep']) {
      for (const [name, value] of forms) {
        const code = (() => { try { rep.applyBatch({ id, origin: 'o', patches: [{ op: 'replace', path, value }] }) } catch (e: any) { return e.code } return 'nothing' })()
        expect([path, name, code]).toEqual([path, name, 'BAD_PATCH'])
        expect(copyOf(rep.container.getHydration())).toEqual(before)
        expect(rep.container.batchId).toBe(id - 1)
      }
    }
  })

  // 59
  it('59. what left is dead on the source and on the replica: an object no entry names, a list replaced by a change of kind, a list whose key disappeared (RC27)', () => {
    const { src, rep, feed } = pair()
    feed({ gone: { j: 1 }, kind: [1, 2], vanish: ['a'], keep: { j: 2 }, rows: [{ $id: 'r1', v: 1 }, { $id: 'r2', v: 2 }] })
    const both = (read: (root: any) => any): any[] => [read(src.container.root), read(rep.container.root)]
    const gone = both(r => r.gone)
    const kind = both(r => r.kind)
    const vanish = both(r => r.vanish)
    const keep = both(r => r.keep)
    const row = both(r => r.rows.getById('r1'))
    const dead = both(r => r.rows.getById('r1'))
    const onGone = watch(src.container, () => { void gone[0].j })
    // an object no entry names (it is a key that disappears), a list replaced by another kind, a list whose key disappears
    feed({ kind: ['now', 'strings'], keep: { j: 2 }, rows: [{ $id: 'r2', v: 2 }] })
    for (const pairOf of [gone, vanish, kind, row, dead]) {
      expect(isAlive(pairOf[0])).toBe(false)
      expect(isAlive(pairOf[1])).toBe(false)
    }
    expect(isAlive(keep[0])).toBe(true)
    expect(isAlive(keep[1])).toBe(true)
    expectCode(() => gone[0].j, 'DEAD_INSTANCE')
    expectCode(() => gone[1].j, 'DEAD_INSTANCE')
    expectCode(() => vanish[1].toArray(), 'DEAD_INSTANCE')
    expect(onGone.runs).toBe(1) // its reader is released
    expect(JSON.stringify(rep.container.getHydration())).toBe(JSON.stringify(src.container.getHydration()))
    // the same id comes back as a new object
    feed({ kind: ['now', 'strings'], keep: { j: 2 }, rows: [{ $id: 'r1', v: 1 }, { $id: 'r2', v: 2 }] })
    expect(src.container.root.rows.getById('r1')).not.toBe(row[0])
    expect(rep.container.root.rows.getById('r1')).not.toBe(row[1])
  })
})

// 60
describe('60. memory', () => {
  it('60. an object that left is collectable after the commit, and the entry after the call (RC13, RC27)', async () => {
    v8.setFlagsFromString('--expose-gc')
    const gc: () => void = vm.runInNewContext('gc')
    expect(typeof gc).toBe('function')
    const WeakRefCtor = (globalThis as any).WeakRef
    expect(typeof WeakRefCtor).toBe('function')
    const owner = makeFree({ origin: 'o', input: { o: { j: 1, deep: { x: 1 } }, l: [{ v: 1 }], keep: 1 } })
    const refs: any[] = []
    const run = (): void => {
      const c = owner.container
      refs.push(new WeakRefCtor(c.root.o))
      refs.push(new WeakRefCtor(c.root.o.deep))
      refs.push(new WeakRefCtor(c.root.l))
      refs.push(new WeakRefCtor(c.root.l.at(0)))
      c.autorun(() => { try { void c.root.o.j } catch { /* dead */ } })
      const entry: any = { keep: 1, extra: { deep: { x: 1 } }, items: [{ v: 1 }] }
      refs.push(new WeakRefCtor(entry))
      refs.push(new WeakRefCtor(entry.extra))
      refs.push(new WeakRefCtor(entry.items))
      owner.reconcile(entry) // o and l leave; the entry is not kept
      owner.reconcile({ keep: 1 })
    }
    run()
    for (let i = 0; i < 5; i++) {
      await new Promise(resolve => setImmediate(resolve))
      gc()
    }
    expect(refs.map(x => x.deref())).toEqual(refs.map(() => undefined))
    owner.reconcile({ keep: 2 })
    expect(owner.container.root.keep).toBe(2)
  })
})

// 61
describe('61. a free container alive in the process changes nothing for the others (G2, pinned by behaviour)', () => {
  const write = (fn: () => void): void => update(fn)()

  it('61. observable({}) still refuses null at an added key and another kind, the classes of observable() are one per signature, the ids of a container with a schema are those of a process without it', () => {
    // ids of a container with a schema, taken before any free container exists in this test
    const boardIds = (): string[] => {
      const rig = boardRig({ origin: 'q' })
      const ids = [idOf(rig.root), ...rig.root.todos.toArray().map((x: any) => idOf(x)), ...rig.root.archive.toArray().map((x: any) => idOf(x))]
      rig.c.transaction((root: any) => { root.todos.push({ title: 'n', done: false }) })
      ids.push(idOf(rig.root.todos.at(3)))
      return ids
    }
    const without = boardIds()

    // a free container, big and diverse, alive and reconciled
    const owner = makeFree({ origin: 'f' })
    const rows: any[] = []
    for (let i = 0; i < 200; i++) rows.push({ ['k' + (i % 7)]: i, [`n${i % 5}`]: null, o: { [`x${i % 3}`]: [i] } })
    owner.reconcile({ rows, m: new Map([['a', { v: 1 }]]), s: new Set([1, 2]), d: new Date(T0) })
    owner.reconcile({ rows: rows.slice(50).map((r: any) => ({ ...r, extra: 1 })), z: 1 })
    expect(owner.container.root.rows.length).toBe(150)

    // observable({}): an added key takes no null and no other kind
    const o: any = observable({})
    write(() => { o.k = 1 })
    expect(o.k).toBe(1)
    expectCode(() => write(() => { o.k = null }), 'INVALID_VALUE')
    expectCode(() => write(() => { o.k = 'text' }), 'INVALID_VALUE')
    expect(o.k).toBe(1)
    const p: any = observable({})
    expectCode(() => write(() => { p.k = null }), 'INVALID_VALUE')
    expect(p.k).toBeUndefined()
    const field: any = observable({ v: 1 })
    expectCode(() => write(() => { field.v = null }), 'INVALID_VALUE')

    // one class per signature, as before
    const a: any = observable({ a: 1, b: 'x' })
    const b: any = observable({ a: 2, b: 'y' })
    const c: any = observable({ b: 'y', a: 2 })
    const d: any = observable({ a: 1, b: 2 })
    expect(Object.getPrototypeOf(a)).toBe(Object.getPrototypeOf(b))
    expect(Object.getPrototypeOf(a)).not.toBe(Object.getPrototypeOf(c))
    expect(Object.getPrototypeOf(a)).not.toBe(Object.getPrototypeOf(d))
    const protos = new Set<any>()
    for (let i = 0; i < 200; i++) protos.add(Object.getPrototypeOf(observable({ i, name: 'n' })))
    expect(protos.size).toBe(1)

    // the ids of a container with a schema are those of a process without a free container
    expect(boardIds()).toEqual(without)
  })
})
