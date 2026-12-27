/**
 * `container.applyPatches(patches)` (spec/API.md, choice 72, AP1 to AP8; lot C72, the Crafter half of lot 1 of the
 * time-travel contract). Public API only. Written before the code: red until the member exists. The numbers are those
 * of "Tests to write" of choice 72; 14 is `test/types/apply-patches.ts`, 15 is `test/replay/apply-patches-replay.test.ts`.
 *
 * Rigs: the `Board` of the transaction tests (`boardRig`: `name` is 'b', `todos` holds t0, t1, t2, `tags` is ['x', 'y'])
 * with a listener and `inverse: true`; `Doc` of hold-undo-rig.ts where a field of a given kind is needed (frozen,
 * custom, a `nullify` reference).
 */
import { CrafterError, idOf, isAlive, list, model, nullable, opaque, reference, refuse, str } from '../../src'
import {
  Board, boardRig, copyOf, expectBatchReplays, expectCode, idsOf, Pair, replicaOf, rigOf, Todo, todo, wireOf,
} from './fixtures'
import type { Rig } from './fixtures'
import { Doc, Gauge, rig as docRig, Socket } from './hold-undo-rig'

const boom = new Error('boom')

const board = (): Rig => boardRig({ inverse: true, origin: 'p' })

/** Runs one local step and returns its batch (with its inverse). */
function step(r: { c: any; root: any }, batches: any[], fn: (root: any) => void): any {
  const n = batches.length
  r.c.transaction(() => { fn(r.root) })
  expect(batches).toHaveLength(n + 1)
  return batches[n]
}

/** Writes the list of patches in one transaction of its own. */
const write = (c: any, patches: any[]): void => c.transaction(() => { c.applyPatches(patches) })

function thrownBy(fn: () => unknown): any {
  try {
    fn()
  } catch (e) {
    return e
  }
  throw new Error('nothing was thrown')
}

const rename = (value: string): any => ({ op: 'replace', path: '/name', value })

describe('applyPatches: a write of the open transaction', () => {
  it('1 [AP1, AP3] inside a transaction: the patches of a batch taken on a twin are written; one batch leaves, numbered by the container, its patches the net change', () => {
    const r = board()
    const twin: any = replicaOf(Board, r.c, 't')
    const taken: any[] = []
    twin.subscribe((b: any) => taken.push(b))
    twin.transaction((root: any) => {
      root.name = 'twin'
      root.todos.push(twin.create(Todo, todo('n')))
      root.todos.shift()
    })
    // the container moves on its own count before the call: the id of the twin's batch is not its number
    step(r, r.batches, root => { root.tags.push('z') })
    const before = wireOf(r.c)
    r.c.transaction(() => {
      r.root.name = 'mine' // overwritten by the call: it is not in the net change
      r.c.applyPatches(copyOf(taken[0].patches))
      expect(r.root.name).toBe('twin')
      expect(r.batches).toHaveLength(1)
    })
    expect(r.batches).toHaveLength(2)
    const batch = r.batches[1]
    expect(taken[0].id).toBe(1)
    expect(batch.id).toBe(2)
    expect(batch.origin).toBe('p')
    expect(r.c.batchId).toBe(2)
    expect(batch.patches.filter((p: any) => p.path === '/name')).toEqual([rename('twin')])
    expect(Array.isArray(batch.inverse)).toBe(true)
    expectBatchReplays(before, wireOf(r.c), batch.patches)
    expect(wireOf(r.c)).toEqual({ ...wireOf(twin), tags: wireOf(r.c).tags })
    expect(r.root.tags.toArray()).toEqual(['x', 'y', 'z'])
  })

  it('2 [AP2] outside a transaction: WRITE_OUTSIDE_STEP, nothing changed', () => {
    const r = board()
    const before = wireOf(r.c)
    expectCode(() => r.c.applyPatches([rename('out')]), 'WRITE_OUTSIDE_STEP')
    expect(wireOf(r.c)).toEqual(before)
    expect(r.batches).toHaveLength(0)
    expect(r.c.batchId).toBe(0)
  })

  it('3 [AP3] the inverse of the last batch: the hydration state equals the state saved before that step; the batch number went up by one, never down', () => {
    const r = board()
    step(r, r.batches, root => { root.name = 'one' })
    const saved = wireOf(r.c)
    const last = step(r, r.batches, root => {
      root.name = 'two'
      root.todos.push(r.c.create(Todo, todo('n')))
      root.todos.shift()
      root.archive.push(root.todos.shift())
      root.tags.push('t')
      root.scores.set('a', 1)
    })
    expect(r.c.batchId).toBe(2)
    write(r.c, copyOf(last.inverse))
    expect(wireOf(r.c).name).toBe('one')
    expect(wireOf(r.c)).toEqual(saved)
    expect(r.c.batchId).toBe(3)
    expect(r.batches).toHaveLength(3)
    expect(r.batches[2].id).toBe(3)
  })

  it('4 [AP1, AP8] three steps taken back in one transaction, one call per step, the newest first: one batch, one wake phase, the state of three steps before', () => {
    const r = board()
    step(r, r.batches, root => { root.tags.push('kept') })
    const saved = wireOf(r.c)
    const a = step(r, r.batches, root => { root.todos.push(r.c.create(Todo, todo('n'))) })
    const b = step(r, r.batches, root => { root.todos.shift() })
    const d = step(r, r.batches, root => { root.name = 'renamed' })
    let runs = 0
    r.c.autorun(() => {
      runs++
      void r.root.name
      void r.root.todos.toArray().map((t: any) => t.title)
    })
    r.c.transaction(() => {
      r.c.applyPatches(copyOf(d.inverse))
      r.c.applyPatches(copyOf(b.inverse))
      r.c.applyPatches(copyOf(a.inverse))
      expect(runs).toBe(1)
    })
    expect(runs).toBe(2)
    expect(r.batches).toHaveLength(5)
    expect(r.c.batchId).toBe(5)
    expect(wireOf(r.c)).toEqual(saved)
  })

  it('5 [AP5] back, then forward by the same patches: the state of the head again, the ids unchanged', () => {
    const r = board()
    const a = step(r, r.batches, root => { root.todos.push(r.c.create(Todo, todo('n'))) })
    const b = step(r, r.batches, root => { root.archive.push(root.todos.shift()); root.name = 'h' })
    const d = step(r, r.batches, root => { root.todos.pop() })
    const head = wireOf(r.c)
    const todos = idsOf(r.root.todos)
    const archive = idsOf(r.root.archive)
    r.c.transaction(() => {
      for (const s of [d, b, a]) r.c.applyPatches(copyOf(s.inverse))
    })
    expect(r.root.name).toBe('b')
    expect(r.root.todos.length).toBe(3)
    r.c.transaction(() => {
      for (const s of [a, b, d]) r.c.applyPatches(copyOf(s.patches))
    })
    expect(wireOf(r.c)).toEqual(head)
    expect(idsOf(r.root.todos)).toEqual(todos)
    expect(idsOf(r.root.archive)).toEqual(archive)
    expect(r.c.batchId).toBe(5)
  })

  it('6 [AP5] a node removed by a step and put back by its inverse: the same id, another object; a reader of the old object holds a dead node', () => {
    const r = board()
    const old = r.root.todos.at(0)
    const id = idOf(old)
    const s = step(r, r.batches, root => { root.todos.shift() })
    write(r.c, s.inverse)
    const back = r.root.todos.at(0)
    expect(idOf(back)).toBe(id)
    expect(back).not.toBe(old)
    expect(back.title).toBe('t0')
    expect(isAlive(back)).toBe(true)
    expect(isAlive(old)).toBe(false)
    expectCode(() => old.title, 'DEAD_INSTANCE')
  })

  it('7 [AP4] a patch that does not apply, third of five: BAD_PATCH, the first two are not written, the enclosing transaction goes on and commits what it wrote before the call', () => {
    const r = board()
    const first = r.root.todos.at(0)
    const five = [
      rename('p1'),
      { op: 'remove', path: `/todos/${idOf(first)}` },
      { op: 'replace', path: '/nope', value: 1 },
      { op: 'add', path: '/scores/a', value: 1, after: null },
      { op: 'add', path: '/labels/l', value: 'l', after: null },
    ]
    let caught: any
    r.c.transaction(() => {
      r.root.tags.push('before')
      try {
        r.c.applyPatches(five)
      } catch (e) {
        caught = e
      }
      expect(r.root.name).toBe('b')
      expect(r.root.todos.at(0)).toBe(first)
      r.root.tags.push('after')
    })
    expect(caught).toBeInstanceOf(CrafterError)
    expect(caught.code).toBe('BAD_PATCH')
    expect(r.root.name).toBe('b')
    expect(r.root.todos.at(0)).toBe(first)
    expect(isAlive(first)).toBe(true)
    expect(r.root.todos.length).toBe(3)
    expect(r.root.scores.size).toBe(0)
    expect(r.root.labels.size).toBe(0)
    expect(r.root.tags.toArray()).toEqual(['x', 'y', 'before', 'after'])
    expect(r.batches).toHaveLength(1)
    expect(r.batches[0].patches.every((p: any) => String(p.path).startsWith('/tags/'))).toBe(true)
  })

  it('8 [AP4] not an array: INVALID_VALUE; an empty array: no write, hasNetChange() unmoved', () => {
    const r = board()
    const before = wireOf(r.c)
    for (const bad of [undefined, null, 'x', 1, {}, { patches: [rename('n')] }]) {
      expectCode(() => r.c.transaction(() => { r.c.applyPatches(bad) }), 'INVALID_VALUE')
    }
    expect(wireOf(r.c)).toEqual(before)
    r.c.transaction(() => {
      r.c.applyPatches([])
      expect(r.c.hasNetChange()).toBe(false)
    })
    expect(r.batches).toHaveLength(0)
    expect(r.c.batchId).toBe(0)
    r.c.transaction(() => {
      r.root.name = 'w'
      expect(r.c.hasNetChange()).toBe(true)
      r.c.applyPatches([])
      expect(r.c.hasNetChange()).toBe(true)
    })
    expect(r.batches).toHaveLength(1)
  })

  it('9 [AP5] an opaque field under an inverse patch: with `create`, a new value of `create()`; nullable without it, null; neither, the current value stays; a node put back holds `create()` or null in each opaque field, never the old object', () => {
    const Box = model('Box', {
      label: str,
      made: opaque('Sock', () => new Socket()),
      free: nullable(opaque('Sock')),
      kept: opaque('Sock'),
    })
    const Crate = model('Crate', { boxes: list(Box) })
    const r = rigOf(Crate, { boxes: [{ label: 'a' }] } as any, { inverse: true })
    const box = r.root.boxes.at(0)
    const s = [1, 2, 3, 4, 5, 6].map(n => new Socket(n))
    step(r, r.batches, () => { box.made = s[0]; box.free = s[1]; box.kept = s[2] })
    const b = step(r, r.batches, () => { box.made = s[3]; box.free = s[4]; box.kept = s[5] })

    write(r.c, b.inverse)
    expect(box.made).toBeInstanceOf(Socket)
    expect(box.made).not.toBe(s[0])
    expect(box.made).not.toBe(s[3])
    expect(box.free).toBeNull()
    expect(box.kept).toBe(s[5])

    step(r, r.batches, () => { box.free = s[1] })
    const made = box.made
    const gone = step(r, r.batches, root => { root.boxes.shift() })
    write(r.c, gone.inverse)
    const back = r.root.boxes.at(0)
    expect(back).not.toBe(box)
    expect(back.made).toBeInstanceOf(Socket)
    expect(back.made).not.toBe(made)
    for (const old of s) expect(back.made).not.toBe(old)
    expect(back.free).toBeNull()
    expect(back.kept).toBeNull()
  })

  it('10 [AP1] in a nested transaction that is abandoned: nothing stays; in one that is kept: it stays', () => {
    const r = board()
    const first = r.root.todos.at(0)
    const patches = [rename('n'), { op: 'remove', path: `/todos/${idOf(first)}` }]
    const before = wireOf(r.c)
    r.c.transaction(() => {
      r.c.transaction(() => { r.c.applyPatches(patches); return refuse('no') })
      expect(r.root.name).toBe('b')
      expect(r.root.todos.at(0)).toBe(first)
      expect(() => r.c.transaction(() => { r.c.applyPatches(patches); throw boom })).toThrow(boom)
      expect(r.root.name).toBe('b')
      expect(r.root.todos.at(0)).toBe(first)
    })
    expect(wireOf(r.c)).toEqual(before)
    expect(r.batches).toHaveLength(0)
    r.c.transaction(() => {
      r.c.transaction(() => { r.c.applyPatches(patches) })
      expect(r.root.name).toBe('n')
    })
    expect(r.batches).toHaveLength(1)
    expect(r.root.name).toBe('n')
    expect(r.root.todos.length).toBe(2)
    expect(isAlive(first)).toBe(false)
  })

  it('11 [AP1] inside `hold`: written; `undo` of the held step takes it back', () => {
    const r = board()
    const first = r.root.todos.at(0)
    const before = wireOf(r.c)
    r.c.hold(() => { r.c.applyPatches([rename('held'), { op: 'remove', path: `/todos/${idOf(first)}` }]) })
    expect(r.root.name).toBe('held')
    expect(r.root.todos.length).toBe(2)
    expect(r.c.held).toBeDefined()
    expect(r.c.held.undo()).toBe(true)
    expect(wireOf(r.c)).toEqual(before)
    expect(r.root.todos.at(0)).toBe(first)
    expect(r.c.batchId).toBe(0)
    expect(r.batches).toHaveLength(0)
  })

  it('12 [AP3, AP7] after it, the next batch of the source is BATCH_GAP; the container is at its own pair', () => {
    const source = board()
    const follower: any = replicaOf(Board, source.c)
    const a = step(source, source.batches, root => { root.name = 'one' })
    follower.applyBatch(copyOf(a))
    expect(follower.batchId).toBe(1)
    write(follower, copyOf(a.inverse))
    expect(follower.batchId).toBe(2)
    expect(follower.epoch).toBe(0)
    const b = step(source, source.batches, root => { root.name = 'two' })
    expect(b.id).toBe(2)
    expectCode(() => follower.applyBatch(copyOf(b)), 'BATCH_GAP')
    expect(follower.batchId).toBe(2)
    expect(follower.root.name).toBe('b')
  })

  it('13 [AP1] observers: one wake at the commit of the root transaction, on the net change; patches that cancel each other wake nobody', () => {
    const r = board()
    let runs = 0
    r.c.autorun(() => { runs++; void r.root.name; void r.root.todos.length })
    r.c.transaction(() => {
      r.c.applyPatches([rename('a1'), { op: 'remove', path: `/todos/${idOf(r.root.todos.at(0))}` }])
      r.c.applyPatches([rename('a2')])
      expect(runs).toBe(1)
    })
    expect(runs).toBe(2)
    expect(r.batches).toHaveLength(1)
    write(r.c, [rename('q'), rename('a2')])
    r.c.transaction(() => {
      r.c.applyPatches([rename('z')])
      r.c.applyPatches([rename('a2')])
    })
    expect(runs).toBe(2)
    expect(r.batches).toHaveLength(1)
    expect(r.c.batchId).toBe(1)
  })

  it('16 [AP2] in the function of a computed read inside a transaction: TRANSACTION_IN_COMPUTED, nothing written; from an observer while observers wake: WRITE_OUTSIDE_STEP, nothing queued', () => {
    const r = board()
    const comp = r.c.computed(() => { r.c.applyPatches([rename('computed')]); return 1 })
    r.c.transaction(() => {
      const e = thrownBy(() => comp.get())
      expect(e).toBeInstanceOf(CrafterError)
      expect(e.code).toBe('TRANSACTION_IN_COMPUTED')
      expect(r.root.name).toBe('b')
      r.root.tags.push('t') // the enclosing transaction is not doomed
    })
    expect(r.root.name).toBe('b')
    expect(r.root.tags.toArray()).toEqual(['x', 'y', 't'])
    expect(r.batches).toHaveLength(1)

    let armed = false
    let seen: any
    r.c.autorun(() => {
      void r.root.name
      if (!armed) return
      armed = false
      seen = thrownBy(() => r.c.applyPatches([rename('observer')]))
    })
    armed = true
    r.c.transaction(() => { r.root.name = 'x' })
    expect(seen).toBeInstanceOf(CrafterError)
    expect(seen.code).toBe('WRITE_OUTSIDE_STEP')
    expect(r.root.name).toBe('x')
    expect(r.batches).toHaveLength(2)
    expect(r.c.batchId).toBe(2)
  })

  it('17 [AP4] an inner error that is not BAD_PATCH (a value the schema refuses, a `custom` state its class refuses): BAD_PATCH with the inner message, the nested transaction abandoned, the enclosing one not doomed', () => {
    const value = board()
    value.c.transaction(() => {
      const e = thrownBy(() => value.c.applyPatches([
        rename('half'),
        { op: 'add', path: '/todos/bad', value: { $id: 'bad', title: 5, done: false }, after: null },
      ]))
      expect(e).toBeInstanceOf(CrafterError)
      expect(e.code).toBe('BAD_PATCH')
      expect(e.message).toContain('title')
      expect(value.root.name).toBe('b')
      value.root.tags.push('t')
    })
    expect(value.root.todos.length).toBe(3)
    expect(value.batches).toHaveLength(1)

    for (const inner of [new Error('class says no'), new CrafterError('INVALID_VALUE', 'class says no')]) {
      const r = docRig('both')
      const gauge = r.gauge
      Gauge.onHydrate = (_g, s) => { if (s.n === 9) throw inner }
      r.c.transaction(() => {
        const e = thrownBy(() => r.c.applyPatches([
          rename('half'),
          { op: 'replace', path: '/g', value: { $custom: 'Gauge', state: { n: 9 } } },
        ]))
        expect(e).toBeInstanceOf(CrafterError)
        expect(e.code).toBe('BAD_PATCH')
        expect(e.message).toContain('class says no')
        expect(r.root.name).toBe('b')
        r.root.tags.push('t')
      })
      Gauge.onHydrate = null
      expect(r.root.g).toBe(gauge)
      expect(gauge.n).toBe(1)
      expect(r.root.name).toBe('b')
      expect(r.root.tags.toArray()).toEqual(['x', 'y', 't'])
      expect(r.got).toHaveLength(1)
    }
  })

  it('18 [AP4] the checks of a received batch: a removal whose `nullify` reference stays is nullified where `applyBatch` of the same patches answers BAD_PATCH; a node added with an empty required node field: the call throws BAD_PATCH, nothing of it stays, and the enclosing transaction is not doomed', () => {
    const r = docRig('both')
    const target = r.root.todos.at(1)
    expect(r.root.fav).toBe(target)
    const patches = [{ op: 'remove', path: `/todos/${idOf(target)}` }]
    const twin: any = replicaOf(Doc, r.c)
    expectCode(() => twin.applyBatch({ id: twin.batchId + 1, origin: 'x', patches: copyOf(patches) }), 'BAD_PATCH')
    write(r.c, patches)
    expect(r.root.fav).toBeNull()
    expect(isAlive(target)).toBe(false)
    expect(r.got).toHaveLength(1)

    const Holder = model('Holder', { pairs: list(Pair) })
    const h = rigOf(Holder, { pairs: [] } as any, { inverse: true })
    const value = { $id: 'n1', a: null, b: { $id: 'n2', title: 'b', done: false } }
    let caught: any
    h.c.transaction(() => {
      try {
        h.c.applyPatches([{ op: 'add', path: '/pairs/n1', value, after: null }])
      } catch (e) {
        caught = e
      }
    })
    expect(caught).toBeInstanceOf(CrafterError)
    expect(caught.code).toBe('BAD_PATCH')
    expect(h.root.pairs.length).toBe(0)
    expect(h.batches).toHaveLength(0)
    expect(h.c.batchId).toBe(0)
  })

  it('19 [AP5] a frozen value under an inverse patch: the same object while the batch is in memory, an equal copy after JSON; a custom field: the same object, hydrated with the old state', () => {
    for (const json of [false, true]) {
      const r = docRig('both')
      const cfg = r.root.cfg
      const gauge = r.gauge
      const s = step(r, r.got, root => { root.cfg = { theme: 'dark', sizes: [3] }; root.g.set(7) })
      write(r.c, json ? copyOf(s.inverse) : s.inverse)
      expect(r.root.cfg).toEqual(cfg)
      if (json) expect(r.root.cfg).not.toBe(cfg)
      else expect(r.root.cfg).toBe(cfg)
      expect(r.root.g).toBe(gauge)
      expect(gauge.n).toBe(1)
      expect(gauge.hydrateCalls[gauge.hydrateCalls.length - 1]).toEqual({ n: 1 })
    }
    // a replaced object is not restored: the current one is given the old state
    const r = docRig('both')
    const old = r.gauge
    const next = new Gauge()
    const s = step(r, r.got, root => { root.g = next; next.set(6) })
    write(r.c, s.inverse)
    expect(r.root.g).toBe(next)
    expect(r.root.g).not.toBe(old)
    expect(next.n).toBe(1)
  })

  it('20 [AP8] two steps, the first removes the todo X, the second adds a todo under the id of X: the two inverses given as one list: BAD_PATCH; taken back by two calls in one transaction, the second call throws BAD_PATCH and writes nothing, the first is committed; the second inverse, first in a new transaction, applies: the state before the two steps, X under its id as a new instance', () => {
    const r = board()
    const x0 = r.root.todos.at(0)
    const idX = idOf(x0)
    const saved = wireOf(r.c)
    const first = step(r, r.batches, root => { root.todos.shift() })
    const addX = first.inverse.find((p: any) => p.op === 'add')
    expect(addX.value.$id).toBe(idX)
    const afterFirst = wireOf(r.c)
    const second = step(r, r.batches, () => { r.c.applyPatches([copyOf(addX)]) })
    const x1 = r.root.todos.at(0)
    expect(idOf(x1)).toBe(idX)
    const head = wireOf(r.c)

    expectCode(() => write(r.c, [...copyOf(second.inverse), ...copyOf(first.inverse)]), 'BAD_PATCH')
    expect(wireOf(r.c)).toEqual(head)
    expect(r.root.todos.at(0)).toBe(x1)
    expect(r.batches).toHaveLength(2)

    let caught: any
    r.c.transaction(() => {
      r.c.applyPatches(copyOf(second.inverse))
      try {
        r.c.applyPatches(copyOf(first.inverse))
      } catch (e) {
        caught = e
      }
    })
    expect(caught).toBeInstanceOf(CrafterError)
    expect(caught.code).toBe('BAD_PATCH')
    expect(wireOf(r.c)).toEqual(afterFirst)
    expect(isAlive(x1)).toBe(false)
    expect(r.batches).toHaveLength(3)

    write(r.c, copyOf(first.inverse))
    expect(wireOf(r.c)).toEqual(saved)
    const x2 = r.root.todos.at(0)
    expect(idOf(x2)).toBe(idX)
    expect(x2).not.toBe(x0)
    expect(x2).not.toBe(x1)
    expect(isAlive(x2)).toBe(true)
    expect(r.batches).toHaveLength(4)
    expect(r.c.batchId).toBe(4)
  })

  it('21 [AP8] two steps, the first adds the todo Y, the second removes it: taken back in one transaction by two calls, the state is the one before the two steps and no batch leaves; forward again by two calls: the same', () => {
    const r = board()
    const saved = wireOf(r.c)
    const first = step(r, r.batches, root => { root.todos.push(r.c.create(Todo, todo('y'))) })
    const second = step(r, r.batches, root => { root.todos.pop() })

    r.c.transaction(() => {
      r.c.applyPatches(copyOf(second.inverse))
      expect(r.root.todos.length).toBe(4)
      r.c.applyPatches(copyOf(first.inverse))
    })
    expect(wireOf(r.c)).toEqual(saved)
    expect(r.batches).toHaveLength(2)
    expect(r.c.batchId).toBe(2)

    r.c.transaction(() => {
      r.c.applyPatches(copyOf(first.patches))
      expect(r.root.todos.length).toBe(4)
      r.c.applyPatches(copyOf(second.patches))
    })
    expect(wireOf(r.c)).toEqual(saved)
    expect(r.batches).toHaveLength(2)
    expect(r.c.batchId).toBe(2)
  })

  /**
   * A list of patches that writes a reference and then an opaque field, whose `create` (user code, run in the middle of
   * the list) makes a call of its own that fails. The reference of the outer list is still to be resolved at that moment.
   */
  const reentrant = (): { r: Rig; write: (ref: string) => void; inner: () => any } => {
    let hook: (() => void) | null = null
    const Pick = model('Pick', {
      todos: list(Todo),
      fav: reference(Todo, { onDelete: 'nullify' }),
      sock: opaque('Sock', () => { hook?.(); return new Socket() }),
    })
    const r = rigOf(Pick, { todos: [todo('t0'), todo('t1')] } as any)
    let caught: any
    return {
      r,
      inner: () => caught,
      write: (ref: string) => {
        hook = () => {
          hook = null
          caught = thrownBy(() => r.c.applyPatches([{ op: 'replace', path: '/nope', value: 1 }]))
        }
        write(r.c, [
          { op: 'replace', path: '/fav', value: { $ref: ref } },
          { op: 'replace', path: '/sock', value: { $opaque: 'Sock' } },
        ])
      },
    }
  }

  it('22 [AP4] a call that fails inside another call (from the `create` of an opaque field) leaves the references of the outer list to be resolved: the reference has its target', () => {
    const t = reentrant()
    const target = t.r.root.todos.at(1)
    t.write(idOf(target))
    expect(t.inner().code).toBe('BAD_PATCH')
    expect(t.r.root.fav === target).toBe(true)
  })

  it('23 [AP4] the same, the outer reference having no target: the outer call still throws BAD_PATCH and writes nothing', () => {
    const t = reentrant()
    expectCode(() => t.write('ghost'), 'BAD_PATCH')
    expect(t.inner().code).toBe('BAD_PATCH')
    expect(t.r.root.fav).toBeNull()
    expect(t.r.batches).toHaveLength(0)
  })
})
