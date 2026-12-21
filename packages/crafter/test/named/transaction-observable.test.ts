/**
 * `update` of `observable()` (called `action` before Daniel renamed it, 2026-12-20) is
 * `transaction` and nothing more (spec/API.md section 4, rule T28; choice 58, tests 49 to 59). A root update is a root transaction; an update called inside an update is a nested transaction: undone alone when
 * it throws, returns `refuse(reason)` or is doomed; `observable()`, `destroy()`, added keys and pending types follow the
 * savepoint. Rig: observable-rig.ts. Public API only. Red until `transaction`, `refuse` and `isRefusal` exist.
 */
import {
  autorun, destroy, getSnapshot, idOf, isAlive, isRefusal, keys, observable, reaction, refuse, remove,
  sharedContainer, update,
} from '../../src'
import { expectCode } from './fixtures'
import { freshShared } from './observable-rig'

let rig: ReturnType<typeof freshShared>
beforeEach(() => { rig = freshShared() })

const boom = new Error('boom')
const write = (fn: () => void): void => update(fn)()

describe('update is transaction', () => {
  // 49
  it('49. an inner update that throws is undone alone; the outer update that catches the error goes on and commits', () => {
    const a: any = observable({ v: 1 })
    const inner = update(() => { a.v = 2; throw boom })
    const outer = update(() => {
      a.v = 5
      try { inner() } catch (e) { expect(e).toBe(boom) }
    })
    expect(() => outer()).not.toThrow()
    expect(a.v).toBe(5)
    expect(rig.batches).toHaveLength(2) // the creation, the update
  })

  // 50
  it('50. an update whose function returns refuse(reason) is undone and returns the refusal', () => {
    const a: any = observable({ v: 1 })
    let made: any
    const result = update(() => { a.v = 2; made = refuse('no'); return made })()
    expect(result).toBe(made)
    expect(isRefusal(result)).toBe(true)
    expect(a.v).toBe(1)
    expect(rig.batches).toHaveLength(1) // the creation only
    expect(rig.c.batchId).toBe(1)
  })

  // 51
  it('51. an inner update that returns a refusal is undone alone; the outer one reads the refusal and goes on', () => {
    const a: any = observable({ v: 1, w: 1 })
    const inner = update(() => { a.v = 2; return refuse('inner') })
    let seen: any
    update(() => {
      a.w = 5
      seen = inner()
      expect(a.v).toBe(1)
      a.w = 6
    })()
    expect(isRefusal(seen)).toBe(true)
    expect(seen.reason).toBe('inner')
    expect(getSnapshot(a)).toEqual({ v: 1, w: 6 })
    expect(rig.batches).toHaveLength(2)
  })

  // 52
  it('52. an invalid write caught in an inner update dooms that update only: TRANSACTION_DOOMED to the outer one', () => {
    const a: any = observable({ v: 1, w: 1 })
    const inner = update(() => {
      a.w = 2
      try { a.v = 'x' } catch (e) { /* caught */ }
    })
    let code: string | undefined
    update(() => {
      try { inner() } catch (e: any) { code = e.code }
      a.v = 7
    })()
    expect(code).toBe('TRANSACTION_DOOMED')
    expect(getSnapshot(a)).toEqual({ v: 7, w: 1 })
    expect(rig.batches).toHaveLength(2)
  })
})

describe('what an abandoned inner update leaves', () => {
  // 53
  it('53. observable() inside an abandoned inner update creates nothing', () => {
    const before: any = observable({ n: 0 })
    const length = sharedContainer().root.length
    let dead: any
    let deadId = ''
    let next: any
    const inner = update(() => { dead = observable({ n: 9 }); deadId = idOf(dead); return refuse('no') })
    update(() => {
      inner()
      expect(isAlive(dead)).toBe(false)
      expectCode(() => dead.n, 'DEAD_INSTANCE')
      expect(sharedContainer().root.length).toBe(length)
      next = observable({ n: 1 })
      expect(idOf(next)).toBe(deadId) // its rank is free
    })()
    expect(sharedContainer().root.toArray()).toEqual([before, next])
  })

  // 54
  it('54. destroy() in an abandoned inner update: the object is back in the root at its place, alive', () => {
    const a: any = observable({ n: 1 })
    const o: any = observable({ n: 2 })
    const b: any = observable({ n: 3 })
    const id = idOf(o)
    const inner = update(() => { destroy(o); return refuse('no') })
    update(() => {
      inner()
      expect(isAlive(o)).toBe(true)
      expect(sharedContainer().root.toArray()).toEqual([a, o, b])
      expect(idOf(o)).toBe(id)
    })()
    expect(sharedContainer().root.toArray()).toEqual([a, o, b])
    expect(o.n).toBe(2)
  })

  // 55
  it('55. a key added, removed or given another kind in an abandoned inner update is as before', () => {
    // `a` belongs to the layout of the object (it cannot be removed); `m` is a key added by a first update, which can
    const o: any = observable({ a: 1 })
    write(() => { o.m = 1 })
    const other: any = observable({ z: 1 })
    const seen: unknown[] = []
    autorun(() => { seen.push([keys(o), o.a, o.m, o.k]) })
    expect(seen).toHaveLength(1)
    const inner = update(() => {
      o.k = 5 // added
      remove(o, 'm') // removed
      o.m = 'text' // given another kind
      return refuse('no')
    })
    update(() => {
      inner()
      expect(keys(o)).toEqual(['a', 'm'])
      expect(o.a).toBe(1)
      expect(o.m).toBe(1)
      expect(o.k).toBeUndefined()
      other.z = 2
    })()
    expect(seen).toHaveLength(1) // a reader of keys(o) is not woken by the root commit
    expect(getSnapshot(o)).toEqual({ a: 1, m: 1 })
    expectCode(() => write(() => { o.m = 'x' }), 'INVALID_VALUE') // the old kind of `m` is back
    write(() => { o.m = 2 })
    expect(o.m).toBe(2)
    // an added key whose kind was fixed in the abandoned update is free again, in the same root update
    const p: any = observable({ a: 1 })
    const inner2 = update(() => { p.k = 5; return refuse('no') })
    update(() => { inner2(); p.k = 'now a string' })()
    expect(p.k).toBe('now a string')
  })

  // 56
  it('56. a pending type fixed in an abandoned inner update is pending again', () => {
    const o: any = observable({ v: null })
    const inner = update(() => { o.v = 5; return refuse('no') })
    update(() => {
      inner()
      expect(o.v).toBeNull()
      o.v = 'x'
    })()
    expect(o.v).toBe('x')
    expect(rig.batches).toHaveLength(2)
  })

  // 57
  it('57. a Map created empty whose first key is set in an abandoned inner update keeps a pending kind of keys', () => {
    const o: any = observable({ m: new Map() })
    const inner = update(() => { o.m.set(1, 'a'); return refuse('no') })
    update(() => {
      inner()
      o.m.set('b', 'x')
    })()
    expect(o.m.get('b')).toBe('x')
    expect(o.m.size).toBe(1)
    const last = rig.batches[rig.batches.length - 1]
    expect(last.patches.some((p: any) => p.keys === 'number')).toBe(false)
    expect(JSON.stringify(last)).not.toContain('"number"')
  })

  // 58
  it('58. a reaction created in an abandoned inner update never evaluates its expression', () => {
    const o: any = observable({ n: 1 })
    let evaluations = 0
    let effects = 0
    const inner = update(() => {
      reaction(() => { evaluations++; return o.n }, () => { effects++ })
      return refuse('no')
    })
    update(() => { inner(); o.n = 2 })()
    write(() => { o.n = 3 })
    expect(evaluations).toBe(0)
    expect(effects).toBe(0)
  })
})

describe('container.transaction on an observable container', () => {
  // 59
  it('59. container.transaction on an observable container is what update opens', () => {
    const o: any = observable({ n: 1 })
    const c: any = sharedContainer()
    expect(c.step).toBeUndefined()
    const result = c.transaction(() => { o.n = 2; return 'done' }, { key: 'k' })
    expect(result).toBe('done')
    expect(o.n).toBe(2)
    expect(rig.batches).toHaveLength(2)
    expect(rig.batches[1].id).toBe(2)
    expect(rig.batches[1].patches).toHaveLength(1)
  })
})
