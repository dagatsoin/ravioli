/**
 * Guard tests of the validation of computed values (spec/API.md section 5, "Computed": net value, diamond, rollback;
 * section 4, "Transactions and nesting": rule B1, test 17). They pass on the core as it is and must keep passing when
 * (1) `Computed.stale()` remembers the clock of its last validation and (2) the sources of a computed are tracked in
 * arrays with a per-run buffer and a final diff. The risk of both is a stale read after an event that does not move
 * the clock: a rollback, an abandoned nested transaction, a hydration, a sweep of dead channels, a node that dies and a
 * new one at the same place, a source dropped or added by a recompute, a reader disposed.
 *
 * Every test counts the runs of the function it gives to `computed`. The exact count is pinned only where the
 * contract pins it (a second read in one step, a diamond, the IVM case); after an abandon T17 allows one run more.
 * `restore` is not in the public API yet (spec section 5, D4, "to come"): the hydration cases use `applyBatch` and
 * `createContainer({ hydration })`, the two ways a state is installed from outside.
 */
import { createContainer, list, model, num } from '../../src'
import { Board, boardRig, expectCode, feed, replicaOf } from './fixtures'

/** A computed over `name` and the number of tags, with a run counter. */
function counted(c: any, root: any): { comp: { get(): string }; runs: () => number } {
  let runs = 0
  const comp = c.computed(() => {
    runs++
    return `${root.name}/${root.tags.length}`
  })
  return { comp, runs: () => runs }
}

const Cell = model('ValCell', { x: num })
const Cells = model('ValCells', { items: list(Cell), a: num, b: num, k: num })

function cellsRig(items: number[] = [1, 2, 3]): { c: any; root: any } {
  const c: any = createContainer(Cells, { input: { items: items.map((x) => ({ x })), a: 1, b: 10, k: 0 } as any })
  return { c, root: c.root }
}

const show = (fn: () => unknown): string => {
  try { return String(fn()) } catch (e: any) { return String(e.code ?? e.message) }
}

describe('computed validation: a read twice in one step', () => {
  it('the second read after a write is fresh and does not run fn again', () => {
    const { c, root } = boardRig()
    const { comp, runs } = counted(c, root)
    comp.get()
    c.transaction(() => {
      root.name = 'x'
      expect(comp.get()).toBe('x/2')
      expect(runs()).toBe(2)
      expect(comp.get()).toBe('x/2')
      expect(runs()).toBe(2)
    })
    expect(comp.get()).toBe('x/2')
    expect(runs()).toBe(2)
  })

  it('a write between two reads in one step makes the second read run fn, once', () => {
    const { c, root } = boardRig()
    const { comp, runs } = counted(c, root)
    c.transaction(() => {
      root.name = 'p'
      expect(comp.get()).toBe('p/2')
      root.tags.push('t')
      expect(comp.get()).toBe('p/3')
      expect(comp.get()).toBe('p/3')
    })
    expect(runs()).toBe(2)
  })

  it('a write elsewhere between two reads does not run fn again', () => {
    const { c, root } = boardRig()
    const { comp, runs } = counted(c, root)
    c.transaction(() => {
      comp.get()
      root.todos.at(0).title = 'elsewhere'
      root.scores.set('k', 1)
      expect(comp.get()).toBe('b/2')
    })
    expect(runs()).toBe(1)
  })

  it('a computed of a computed read twice in a step after a write of the leaf: fresh, each fn run once', () => {
    const { c, root } = cellsRig()
    let innerRuns = 0
    let outerRuns = 0
    const inner = c.computed(() => { innerRuns++; return root.a * 2 })
    const outer = c.computed(() => { outerRuns++; return inner.get() + 1 })
    expect(outer.get()).toBe(3)
    c.transaction(() => {
      root.a = 5
      expect(outer.get()).toBe(11)
      expect(outer.get()).toBe(11)
      expect(inner.get()).toBe(10)
    })
    expect(innerRuns).toBe(2)
    expect(outerRuns).toBe(2)
  })
})

describe('computed validation: a refused or rolled-back step', () => {
  it('read after a refused step: the value of before, fn not run again', () => {
    const { c, root } = boardRig()
    const { comp, runs } = counted(c, root)
    comp.get()
    expect(() => c.transaction(() => { root.name = 'x'; throw new Error('refused') })).toThrow('refused')
    expect(comp.get()).toBe('b/2')
    expect(runs()).toBe(1)
  })

  it('read inside the refused step, then after it: the value of before', () => {
    const { c, root } = boardRig()
    const { comp } = counted(c, root)
    comp.get()
    expect(() => c.transaction(() => {
      root.name = 'x'
      expect(comp.get()).toBe('x/2')
      throw new Error('refused')
    })).toThrow('refused')
    expect(comp.get()).toBe('b/2')
  })

  it('after the rollback, a later write still invalidates it', () => {
    const { c, root } = boardRig()
    const { comp } = counted(c, root)
    comp.get()
    expect(() => c.transaction(() => { root.name = 'x'; comp.get(); throw new Error('refused') })).toThrow()
    expect(comp.get()).toBe('b/2')
    c.transaction(() => { root.name = 'y' })
    expect(comp.get()).toBe('y/2')
  })

  it('first read inside the refused step: after it, the value of the state and later writes are seen', () => {
    const { c, root } = boardRig()
    const { comp } = counted(c, root)
    expect(() => c.transaction(() => { root.name = 'x'; comp.get(); throw new Error('refused') })).toThrow()
    expect(comp.get()).toBe('b/2')
    c.transaction(() => { root.tags.push('t') })
    expect(comp.get()).toBe('b/3')
  })

  it('a refused step after a read, the clock having moved by an earlier commit: still the value of before', () => {
    const { c, root } = boardRig()
    const { comp } = counted(c, root)
    c.transaction(() => { root.name = 'one' })
    expect(comp.get()).toBe('one/2')
    expect(() => c.transaction(() => { root.name = 'two'; comp.get(); throw new Error('refused') })).toThrow()
    expect(comp.get()).toBe('one/2')
    c.transaction(() => { root.name = 'three' })
    expect(comp.get()).toBe('three/2')
  })

  it('a reader of a computed is not woken by a refused step and is woken by the next write', () => {
    const { c, root } = boardRig()
    const { comp } = counted(c, root)
    const seen: string[] = []
    c.autorun(() => { seen.push(comp.get()) })
    expect(() => c.transaction(() => { root.name = 'x'; comp.get(); throw new Error('refused') })).toThrow()
    expect(seen).toEqual(['b/2'])
    c.transaction(() => { root.name = 'y' })
    expect(seen).toEqual(['b/2', 'y/2'])
  })
})

describe('computed validation: an abandoned nested transaction (B1)', () => {
  it('cache, sources and registrations are restored: the reader wakes on a source of before', () => {
    const { c, root } = cellsRig()
    const worth = c.computed(() => (root.a >= 5 ? root.b : 0))
    root.a // not read: just the field
    c.transaction(() => { root.a = 9 })
    const seen: number[] = []
    c.autorun(() => { seen.push(worth.get()) })
    expect(seen).toEqual([10])
    c.transaction(() => {
      expect(() => c.transaction(() => { root.a = 1; expect(worth.get()).toBe(0); throw new Error('abandon') })).toThrow('abandon')
      expect(worth.get()).toBe(10)
      root.b = 20
    })
    expect(seen).toEqual([10, 20])
    expect(worth.get()).toBe(20)
  })

  it('a computed first read in the abandoned transaction gives the value of the restored state, then follows', () => {
    const { c, root } = cellsRig()
    const comp = c.computed(() => root.a + root.b)
    c.transaction(() => {
      try { c.transaction(() => { root.a = 100; expect(comp.get()).toBe(110); throw new Error('abandon') }) } catch { /* caught */ }
      expect(comp.get()).toBe(11)
      root.b = 20
      expect(comp.get()).toBe(21)
    })
    expect(comp.get()).toBe(21)
  })

  it('warm before, abandoned after a read, then written: the value of the end, at most one run more (T17)', () => {
    const { c, root } = boardRig()
    const { comp, runs } = counted(c, root)
    comp.get()
    c.transaction(() => {
      try { c.transaction(() => { root.name = 'inner'; comp.get(); throw new Error('abandon') }) } catch { /* caught */ }
      root.tags.push('t')
    })
    expect(comp.get()).toBe('b/3')
    expect(runs()).toBeGreaterThanOrEqual(2)
    expect(runs()).toBeLessThanOrEqual(4)
  })

  it('an abandon repeated: each time the value of the restored state, a later commit is seen', () => {
    const { c, root } = cellsRig()
    const comp = c.computed(() => root.a * 3)
    comp.get()
    c.transaction(() => {
      for (let i = 0; i < 3; i++) {
        try { c.transaction(() => { root.a = 50 + i; expect(comp.get()).toBe((50 + i) * 3); throw new Error('abandon') }) } catch { /* caught */ }
        expect(comp.get()).toBe(3)
      }
      root.a = 2
    })
    expect(comp.get()).toBe(6)
  })

  it('a kept nested transaction inside an abandoned one: the value of before the outer one', () => {
    const { c, root } = cellsRig()
    const comp = c.computed(() => root.a + root.b)
    comp.get()
    c.transaction(() => {
      try {
        c.transaction(() => {
          c.transaction(() => { root.a = 7; expect(comp.get()).toBe(17) })
          expect(comp.get()).toBe(17)
          throw new Error('abandon')
        })
      } catch { /* caught */ }
      expect(comp.get()).toBe(11)
    })
    expect(comp.get()).toBe(11)
  })

  it('a reader created before, an abandon that changes the branch, then the old source changes: woken once', () => {
    const { c, root } = cellsRig()
    const worth = c.computed(() => (root.a >= 1 ? root.b : 0))
    const seen: number[] = []
    c.autorun(() => { seen.push(worth.get()) })
    c.transaction(() => {
      try { c.transaction(() => { root.a = 0; worth.get(); throw new Error('abandon') }) } catch { /* caught */ }
      root.b = 30
    })
    expect(seen).toEqual([10, 30])
  })
})

describe('computed validation: a state installed from outside (hydration, batch)', () => {
  it('a computed on a replica follows applyBatch, not before it, and fn runs once per batch', () => {
    const { c, root, batches } = boardRig()
    const replica = replicaOf(Board, c)
    let runs = 0
    const comp = replica.computed(() => { runs++; return `${replica.root.name}/${replica.root.tags.length}` })
    expect(comp.get()).toBe('b/2')
    expect(comp.get()).toBe('b/2')
    expect(runs).toBe(1)
    c.transaction(() => { root.name = 'n' })
    expect(comp.get()).toBe('b/2') // the batch is not applied yet
    feed(replica, batches[0])
    expect(comp.get()).toBe('n/2')
    expect(comp.get()).toBe('n/2')
    expect(runs).toBe(2)
  })

  it('a refused batch leaves the computed valid, and the next good batch is seen', () => {
    const { c, root, batches } = boardRig()
    const replica = replicaOf(Board, c)
    let runs = 0
    const comp = replica.computed(() => { runs++; return replica.root.name })
    comp.get()
    expectCode(() => replica.applyBatch({ id: 1, origin: 'p', patches: [{ op: 'replace', path: '/name', value: 'half' }, { op: 'remove', path: '/todos/none' }] }), 'BAD_PATCH')
    expect(comp.get()).toBe('b')
    expect(runs).toBe(1)
    c.transaction(() => { root.name = 'good' })
    feed(replica, batches[0])
    expect(comp.get()).toBe('good')
  })

  it('a computed read before a refused batch, with a reader: the reader is not woken, then is', () => {
    const { c, root, batches } = boardRig()
    const replica = replicaOf(Board, c)
    const comp = replica.computed(() => replica.root.name)
    const seen: string[] = []
    replica.autorun(() => { seen.push(comp.get()) })
    expectCode(() => replica.applyBatch({ id: 1, origin: 'p', patches: [{ op: 'replace', path: '/name', value: 'half' }, { op: 'remove', path: '/todos/none' }] }), 'BAD_PATCH')
    expect(seen).toEqual(['b'])
    c.transaction(() => { root.name = 'z' })
    feed(replica, batches[0])
    expect(seen).toEqual(['b', 'z'])
  })

  it('a container built from a hydration: a computed reads it, and follows writes', () => {
    const { c, root } = boardRig()
    c.transaction(() => { root.name = 'before' })
    const replica = replicaOf(Board, c)
    const comp = replica.computed(() => `${replica.root.name}/${replica.root.tags.length}`)
    expect(comp.get()).toBe('before/2')
    replica.applyBatch({ id: 2, origin: 'p', patches: [{ op: 'replace', path: '/name', value: 'after' }] }) // the hydration carries batch 1
    expect(comp.get()).toBe('after/2')
  })
})

describe('computed validation: a sweep of dead channels', () => {
  it('a source node removed, then a new one at the same place: the computed reads the new one and follows it', () => {
    const { c, root } = cellsRig([1, 2])
    let runs = 0
    const first = c.computed(() => { runs++; const n = root.items.at(0); return n ? n.x : -1 })
    expect(first.get()).toBe(1)
    const old = root.items.at(0)
    c.transaction(() => { root.items.shift() })
    c.transaction(() => { root.a = 2 }) // other commits: the sweep runs
    expect(show(() => old.x)).toBe('DEAD_INSTANCE')
    expect(first.get()).toBe(2) // position 0 is now the former second node
    c.transaction(() => { root.items.unshift(c.create(Cell, { x: 7 })) })
    expect(first.get()).toBe(7)
    const fresh = root.items.at(0)
    c.transaction(() => { fresh.x = 8 })
    expect(first.get()).toBe(8)
    c.transaction(() => { fresh.x = 9 })
    expect(first.get()).toBe(9)
    expect(runs).toBe(5)
  })

  it('the reader of that computed is woken once per real change across the removal and the new node', () => {
    const { c, root } = cellsRig([1, 2])
    const first = c.computed(() => { const n = root.items.at(0); return n ? n.x : -1 })
    const seen: number[] = []
    c.autorun(() => { seen.push(first.get()) })
    c.transaction(() => { root.items.shift() })
    expect(seen).toEqual([1, 2])
    c.transaction(() => { root.items.shift() })
    expect(seen).toEqual([1, 2, -1])
    c.transaction(() => { root.items.push(c.create(Cell, { x: 4 })) })
    expect(seen).toEqual([1, 2, -1, 4])
    c.transaction(() => { root.items.at(0).x = 5 })
    expect(seen).toEqual([1, 2, -1, 4, 5])
  })

  it('a computed whose only reader is disposed, a sweep, then a new reader: the value is exact', () => {
    const { c, root } = cellsRig([1, 2, 3])
    let runs = 0
    const total = c.computed(() => { runs++; let s = 0; for (let i = 0; i < root.items.length; i++) s += root.items.at(i).x; return s })
    const stop = c.autorun(() => { total.get() })
    stop()
    c.transaction(() => { root.items.at(0).x = 10 })
    c.transaction(() => { root.items.pop() })
    c.transaction(() => { root.a = 3 })
    const seen: number[] = []
    c.autorun(() => { seen.push(total.get()) })
    expect(seen).toEqual([12])
    c.transaction(() => { root.items.at(1).x = 5 })
    expect(seen).toEqual([12, 15])
    expect(runs).toBeLessThanOrEqual(3)
  })

  it('channels dropped by a sweep and read again later: the computed does not keep a dead channel valid', () => {
    const { c, root } = cellsRig()
    const comp = c.computed(() => root.a + root.b)
    const stop = c.autorun(() => { comp.get() })
    stop()
    c.transaction(() => { root.k = 1 })
    c.transaction(() => { root.a = 5 })
    expect(comp.get()).toBe(15)
    c.transaction(() => { root.b = 1 })
    expect(comp.get()).toBe(6)
  })
})

describe('computed validation: the sources of a run', () => {
  it('a source read twice in one run is counted once: its change wakes the reader once, fn runs once', () => {
    const { c, root } = cellsRig()
    let runs = 0
    const twice = c.computed(() => { runs++; return root.a + root.a + root.a })
    const seen: number[] = []
    c.autorun(() => { seen.push(twice.get()) })
    expect(runs).toBe(1)
    c.transaction(() => { root.a = 2 })
    expect(seen).toEqual([3, 6])
    expect(runs).toBe(2)
    c.transaction(() => { root.a = 3 })
    expect(seen).toEqual([3, 6, 9])
    expect(runs).toBe(3)
  })

  it('the same source read in separate runs of a branch: still one wake-up per change', () => {
    const { c, root } = cellsRig()
    const comp = c.computed(() => (root.k === 0 ? root.a * 10 + root.a : root.a))
    const seen: number[] = []
    c.autorun(() => { seen.push(comp.get()) })
    c.transaction(() => { root.k = 1 })
    c.transaction(() => { root.k = 0 })
    c.transaction(() => { root.a = 2 })
    expect(seen).toEqual([11, 1, 11, 22])
  })

  it('a source dropped by a recompute no longer wakes it; a source added does', () => {
    const { c, root } = cellsRig()
    let runs = 0
    const alt = c.computed(() => { runs++; return root.k === 0 ? root.a : root.b })
    const seen: number[] = []
    c.autorun(() => { seen.push(alt.get()) })
    c.transaction(() => { root.a = 2 })
    expect(seen).toEqual([1, 2])
    c.transaction(() => { root.k = 1 }) // a is dropped, b is added
    expect(seen).toEqual([1, 2, 10])
    const before = runs
    c.transaction(() => { root.a = 3 })
    expect(seen).toEqual([1, 2, 10])
    expect(alt.get()).toBe(10)
    expect(runs).toBe(before) // the dropped source did not even invalidate it
    c.transaction(() => { root.b = 11 })
    expect(seen).toEqual([1, 2, 10, 11])
    c.transaction(() => { root.k = 0 }) // a is back
    expect(seen).toEqual([1, 2, 10, 11, 3])
    c.transaction(() => { root.a = 4 })
    expect(seen).toEqual([1, 2, 10, 11, 3, 4])
  })

  it('sources that change order between runs: the set is what counts', () => {
    const { c, root } = cellsRig()
    const comp = c.computed(() => (root.k === 0 ? `${root.a}-${root.b}` : `${root.b}-${root.a}`))
    const seen: string[] = []
    c.autorun(() => { seen.push(comp.get()) })
    c.transaction(() => { root.k = 1 })
    c.transaction(() => { root.a = 2 })
    c.transaction(() => { root.b = 11 })
    expect(seen).toEqual(['1-10', '10-1', '10-2', '11-2'])
  })

  it('a list read by index and by length: a push wakes, an unrelated write does not', () => {
    const { c, root } = cellsRig()
    let runs = 0
    const comp = c.computed(() => { runs++; return root.items.length + root.items.length })
    const seen: number[] = []
    c.autorun(() => { seen.push(comp.get()) })
    c.transaction(() => { root.a = 9 })
    expect(runs).toBe(1)
    c.transaction(() => { root.items.push(c.create(Cell, { x: 1 })) })
    expect(seen).toEqual([6, 8])
  })
})

describe('computed validation: a reader disposed, then its source changes', () => {
  it('the disposed autorun does not run; the computed is lazy and exact at the next read', () => {
    const { c, root } = cellsRig()
    let runs = 0
    const comp = c.computed(() => { runs++; return root.a * 2 })
    let autoRuns = 0
    const stop = c.autorun(() => { autoRuns++; comp.get() })
    expect(autoRuns).toBe(1)
    stop()
    c.transaction(() => { root.a = 5 })
    expect(autoRuns).toBe(1)
    expect(runs).toBe(1) // nobody asked
    expect(comp.get()).toBe(10)
    expect(runs).toBe(2)
  })

  it('one of two readers disposed: the other is still woken, once', () => {
    const { c, root } = cellsRig()
    const comp = c.computed(() => root.a * 2)
    const one: number[] = []
    const two: number[] = []
    const stop = c.autorun(() => { one.push(comp.get()) })
    c.autorun(() => { two.push(comp.get()) })
    stop()
    c.transaction(() => { root.a = 5 })
    expect(one).toEqual([2])
    expect(two).toEqual([2, 10])
  })

  it('a disposer called twice, and a change after: harmless, the computed is exact', () => {
    const { c, root } = cellsRig()
    const comp = c.computed(() => root.a + 1)
    const stop = c.autorun(() => { comp.get() })
    stop()
    stop()
    c.transaction(() => { root.a = 7 })
    expect(comp.get()).toBe(8)
  })

  it('a reader of a computed of a computed disposed: the inner one still follows its sources', () => {
    const { c, root } = cellsRig()
    const inner = c.computed(() => root.a * 2)
    const outer = c.computed(() => inner.get() + 1)
    const stop = c.autorun(() => { outer.get() })
    stop()
    c.transaction(() => { root.a = 4 })
    expect(inner.get()).toBe(8)
    expect(outer.get()).toBe(9)
    const seen: number[] = []
    c.autorun(() => { seen.push(outer.get()) })
    c.transaction(() => { root.a = 5 })
    expect(seen).toEqual([9, 11])
  })
})

describe('computed validation: many computed sources', () => {
  const N = 100
  const Leaves = model('ValLeaves', Object.fromEntries(Array.from({ length: N }, (_, i) => [`f${i}`, num])) as any)

  /** 100 leaf computeds, 10 mid ones summing 10 leaves each, one top summing the 10 mids and the leaf 0 (a diamond). */
  function tree(): { c: any; root: any; leafRuns: number[]; midRuns: number[]; top: { get(): number }; topRuns: () => number } {
    const input: Record<string, number> = {}
    for (let i = 0; i < N; i++) input[`f${i}`] = i
    const c: any = createContainer(Leaves, { input: input as any })
    const root = c.root
    const leafRuns = new Array(N).fill(0)
    const midRuns = new Array(10).fill(0)
    const leaves = Array.from({ length: N }, (_, i) => c.computed(() => { leafRuns[i]++; return root[`f${i}`] * 2 }))
    const mids = Array.from({ length: 10 }, (_, m) => c.computed(() => {
      midRuns[m]++
      let s = 0
      for (let i = 0; i < 10; i++) s += leaves[m * 10 + i].get()
      return s
    }))
    let topRuns = 0
    const top = c.computed(() => { topRuns++; let s = leaves[0].get(); for (const m of mids) s += m.get(); return s })
    return { c, root, leafRuns, midRuns, top, topRuns: () => topRuns }
  }

  const expected = (f: (i: number) => number): number => {
    let s = f(0) * 2
    for (let i = 0; i < N; i++) s += f(i) * 2
    return s
  }

  it('the right value, and one run of each computed on the way up, none on the siblings', () => {
    const { c, root, leafRuns, midRuns, top, topRuns } = tree()
    expect(top.get()).toBe(expected((i) => i))
    expect(leafRuns.every((n) => n === 1)).toBe(true)
    c.transaction(() => { root.f37 = 1000 })
    expect(top.get()).toBe(expected((i) => (i === 37 ? 1000 : i)))
    expect(leafRuns.map((n, i) => (i === 37 ? n - 2 : n - 1))).toEqual(new Array(N).fill(0))
    expect(midRuns.map((n, m) => (m === 3 ? n - 2 : n - 1))).toEqual(new Array(10).fill(0))
    expect(topRuns()).toBe(2)
    expect(top.get()).toBe(expected((i) => (i === 37 ? 1000 : i)))
    expect(topRuns()).toBe(2)
  })

  it('the diamond leaf (read by the top and by its mid): changed, still exact, the top runs once', () => {
    const { c, root, leafRuns, top, topRuns } = tree()
    top.get()
    c.transaction(() => { root.f0 = 50 })
    expect(top.get()).toBe(expected((i) => (i === 0 ? 50 : i)))
    expect(leafRuns[0]).toBe(2)
    expect(leafRuns[1]).toBe(1)
    expect(topRuns()).toBe(2)
  })

  it('a change that comes back inside the step: nothing runs again above the leaf, the reader is not woken', () => {
    const { c, root, midRuns, top, topRuns } = tree()
    const seen: number[] = []
    c.autorun(() => { seen.push(top.get()) })
    c.transaction(() => { root.f55 = 9; root.f55 = 55 })
    expect(seen).toHaveLength(1)
    expect(midRuns[5]).toBe(1)
    expect(topRuns()).toBe(1)
  })

  it('a step changing one leaf in two mids: exactly those two mids recompute', () => {
    const { c, root, midRuns, top } = tree()
    const seen: number[] = []
    c.autorun(() => { seen.push(top.get()) })
    c.transaction(() => { root.f5 = 0; root.f95 = 0 })
    expect(seen).toEqual([expected((i) => i), expected((i) => (i === 5 || i === 95 ? 0 : i))])
    expect(midRuns.map((n) => n - 1)).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 1])
  })
})

describe('computed validation: one computed over 2 000 items read by 20 readers (IVM case)', () => {
  it('one recompute per change, not 20; each reader woken only if the value changed', () => {
    const Item = model('ValIvmItem', { hp: num })
    const Field = model('ValIvmField', { items: list(Item), bar: num })
    const c: any = createContainer(Field, {
      input: { items: Array.from({ length: 2000 }, (_, i) => ({ hp: i % 10 })), bar: 7 } as any,
    })
    const root = c.root
    let runs = 0
    const visible = c.computed(() => {
      runs++
      let n = 0
      for (let i = 0; i < root.items.length; i++) if (root.items.at(i).hp >= root.bar) n++
      return n
    })
    const seen: number[][] = Array.from({ length: 20 }, () => [])
    for (let r = 0; r < 20; r++) c.autorun(() => { seen[r].push(visible.get()) })
    expect(runs).toBe(1)
    const start = visible.get()
    expect(start).toBe(600)
    c.transaction(() => { root.items.at(0).hp = 9 })
    expect(runs).toBe(2)
    expect(seen.every((s) => s.length === 2 && s[1] === 601)).toBe(true)
    c.transaction(() => { root.items.at(1).hp = 0 }) // hp 1 -> 0: below the bar, the count stays: one run, nobody woken
    expect(runs).toBe(3)
    expect(seen.every((s) => s.length === 2)).toBe(true)
    c.transaction(() => { root.items.at(7).hp = 2 }) // 7 -> 2: leaves the count
    expect(runs).toBe(4)
    expect(seen.every((s) => s.length === 3 && s[2] === 600)).toBe(true)
    c.transaction(() => { root.items.at(5).hp = 6; root.items.at(6).hp = 6 }) // two writes, one step: one run, same count
    expect(runs).toBe(5)
    expect(visible.get()).toBe(600)
    expect(runs).toBe(5)
    c.transaction(() => { root.bar = 8 })
    expect(runs).toBe(6)
    expect(seen.every((s) => s[s.length - 1] === visible.get())).toBe(true)
    expect(runs).toBe(6)
  })
})
