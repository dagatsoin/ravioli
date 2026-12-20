/**
 * Transactions, computed values and observers (spec/API.md section 4, rules T17 and T18; choice 58, tests 31 to 43).
 * Nothing wakes at the close of a nested transaction; observers wake once, after the root commit, on the net change; an
 * abandoned transaction gives back to every computed value the cache, the clock and the sources it had at the savepoint
 * (rule B1). Public API only. Red until `transaction`, `refuse` and the new codes exist.
 */
import { getSnapshot, model, num, refuse } from '../../src'
import { boardRig, expectCode, rigOf, Todo, todo } from './fixtures'

const Purse = model('Purse', { gold: num, price: num })
const purseRig = (): any => rigOf(Purse, { gold: 100, price: 60 } as any)
const boom = new Error('boom')

describe('observers and nested transactions', () => {
  // 31
  it('31. nothing wakes at the close of a nested transaction, kept or abandoned; one wake-up after the root commit', () => {
    const { c, root, batches } = boardRig()
    let runs = 0
    c.autorun(() => { runs++; void root.name; void root.tags.length })
    let subscriberCalls = 0
    c.subscribe(() => { subscriberCalls++ })
    const marks: Array<[number, number, number]> = []
    const mark = (): void => { marks.push([runs, batches.length, subscriberCalls]) }
    c.transaction(() => {
      mark()
      c.transaction(() => { root.name = 'kept' })
      mark()
      c.transaction(() => { root.tags.push('gone'); return refuse('no') })
      mark()
      try { c.transaction(() => { root.tags.push('gone'); throw boom }) } catch (e) { /* caught */ }
      mark()
      c.transaction(() => { c.transaction(() => { root.tags.push('t') }) })
      mark()
    })
    for (const m of marks) expect(m).toEqual([1, 0, 0])
    expect(runs).toBe(2)
    expect(batches).toHaveLength(1)
    expect(subscriberCalls).toBe(1)
  })

  // 32
  it('32. a slot written only in abandoned transactions wakes nobody and emits nothing', () => {
    const { c, root, batches } = boardRig()
    let nameRuns = 0
    c.autorun(() => { nameRuns++; void root.name })
    c.transaction(() => {
      c.transaction(() => { root.name = 'z'; return refuse('no') })
      try { c.transaction(() => { root.name = 'y'; throw boom }) } catch (e) { /* caught */ }
      root.tags.push('t')
    })
    expect(nameRuns).toBe(1)
    expect(batches).toHaveLength(1)
    expect(batches[0].patches.some((p: any) => String(p.path).startsWith('/name'))).toBe(false)
    expect(root.name).toBe('b')
  })
})

describe('B1: computed values given back at an abandon', () => {
  // 33
  it('33. B1: a computed first read in an abandoned transaction gives the value of the restored state', () => {
    const { c, root } = purseRig()
    const canAfford = c.computed(() => root.gold >= 50)
    c.transaction(() => {
      root.gold = 90
      c.transaction(() => {
        root.gold = 40
        expect(canAfford.get()).toBe(false)
        return refuse('no')
      })
      expect(canAfford.get()).toBe(true)
    })
    expect(canAfford.get()).toBe(true)
  })

  // 34
  it('34. B1: the sources of before the transaction still wake the readers', () => {
    const { c, root } = purseRig()
    const worth = c.computed(() => (root.gold >= 50 ? root.price : 0))
    const seen: number[] = []
    c.autorun(() => { seen.push(worth.get()) })
    expect(seen).toEqual([60])
    c.transaction(() => {
      c.transaction(() => {
        root.gold = 40
        expect(worth.get()).toBe(0)
        return refuse('no')
      })
      root.price = 70
    })
    expect(seen).toEqual([60, 70])
  })

  // 35
  it('35. a branch that changes inside an abandoned transaction: the value and the wake-ups are those of the restored branch', () => {
    const { c, root } = purseRig()
    const worth = c.computed(() => (root.gold >= 50 ? root.price : 0))
    const seen: number[] = []
    c.autorun(() => { seen.push(worth.get()) })
    c.transaction(() => {
      c.transaction(() => {
        expect(worth.get()).toBe(60) // read before the write
        root.gold = 40
        expect(worth.get()).toBe(0) // read after it
        return refuse('no')
      })
      expect(worth.get()).toBe(60)
    })
    expect(seen).toEqual([60]) // nothing changed at the end: nobody woke
    c.transaction(() => {
      c.transaction(() => { root.gold = 40; worth.get(); return refuse('no') })
      root.price = 70
    })
    expect(seen).toEqual([60, 70])
    c.transaction(() => { root.gold = 10 })
    expect(seen).toEqual([60, 70, 0])
  })

  // 36
  it('36. a computed created in an abandoned transaction over a node born in it: DEAD_INSTANCE at the next get()', () => {
    const { c, root } = boardRig()
    let comp: any
    c.transaction(() => {
      c.transaction(() => {
        const born = c.create(Todo, todo('z'))
        root.todos.push(born)
        comp = c.computed(() => born.title)
        expect(comp.get()).toBe('z')
        return refuse('no')
      })
      expectCode(() => comp.get(), 'DEAD_INSTANCE')
    })
    expectCode(() => comp.get(), 'DEAD_INSTANCE')
  })

  // 37
  it('37. a computed recomputed in a kept inner transaction, the outer one abandoned: the value of before the outer one', () => {
    const { c, root } = purseRig()
    const double = c.computed(() => root.gold * 2)
    expect(double.get()).toBe(200)
    c.transaction(() => {
      c.transaction(() => {
        c.transaction(() => { root.gold = 10 })
        expect(double.get()).toBe(20)
        return refuse('outer')
      })
      expect(double.get()).toBe(200)
    })
    expect(double.get()).toBe(200)
  })

  // 38
  it('38. a root refusal after abandons gives every computed its cache of before the root', () => {
    const { c, root } = purseRig()
    let runs = 0
    const double = c.computed(() => { runs++; return root.gold * 2 })
    expect(double.get()).toBe(200)
    expect(runs).toBe(1)
    expect(() => c.transaction(() => {
      root.gold = 5
      c.transaction(() => { root.gold = 7; double.get(); return refuse('no') })
      c.transaction(() => { root.gold = 8; double.get(); return refuse('no') })
      throw boom
    })).toThrow(boom)
    const before = runs
    expect(double.get()).toBe(200)
    expect(runs).toBe(before) // the cache of before the root was given back: fn did not run
  })

  // 39
  it('39. a map key and a list position first read inside an abandoned transaction: their readers wake on a later change', () => {
    const { c, root } = boardRig()
    const score = c.computed(() => root.scores.get('k') ?? -1)
    const first = c.computed(() => root.todos.at(0).title)
    const seenScore: number[] = []
    const seenFirst: string[] = []
    c.transaction(() => {
      c.transaction(() => {
        root.scores.set('k', 1)
        root.todos.unshift(c.create(Todo, todo('born')))
        expect(score.get()).toBe(1)
        expect(first.get()).toBe('born')
        return refuse('no')
      })
    })
    c.autorun(() => { seenScore.push(score.get()) })
    c.autorun(() => { seenFirst.push(first.get()) })
    expect(seenScore).toEqual([-1])
    expect(seenFirst).toEqual(['t0'])
    c.transaction(() => { root.scores.set('k', 5); root.todos.unshift(c.create(Todo, todo('later'))) })
    expect(seenScore).toEqual([-1, 5])
    expect(seenFirst).toEqual(['t0', 'later'])
  })

  // 40
  it('40. the value is exact, the number of runs is not pinned', () => {
    const run = (withNested: boolean): { value: number; runs: number } => {
      const { c, root } = purseRig()
      let runs = 0
      const double = c.computed(() => { runs++; return root.gold * 2 })
      double.get()
      let value = 0
      c.transaction(() => {
        root.price = 61
        if (withNested) c.transaction(() => { root.gold = 1; double.get(); return refuse('no') })
        value = double.get()
      })
      value = double.get()
      return { value, runs }
    }
    const without = run(false)
    const withNested = run(true)
    expect(withNested.value).toBe(200)
    expect(without.value).toBe(200)
    expect(withNested.runs).toBeGreaterThanOrEqual(without.runs)
    expect(withNested.runs).toBeLessThanOrEqual(without.runs + 1 + 1) // once more at most for the abandoned read, once for the read inside
  })
})

describe('autoruns created in a transaction', () => {
  // 41
  it('41. an autorun created in an abandoned transaction never runs, and its disposer is harmless (refusal, throw caught, doom)', () => {
    const variants: Array<[string, (c: any, root: any) => any]> = [
      ['refusal', () => refuse('no')],
      ['throw caught', () => { throw boom }],
      ['doom', (c, root) => { try { root.name = 5 } catch (e) { /* caught */ } }],
    ]
    for (const [label, end] of variants) {
      const { c, root } = boardRig()
      let runs = 0
      let dispose: any
      c.transaction(() => {
        try {
          c.transaction(() => {
            dispose = c.autorun(() => { runs++; void root.name })
            return end(c, root)
          })
        } catch (e) { /* caught: throw and doom */ }
        root.name = 'changed' // what the autorun reads changes in the root
      })
      expect([label, runs]).toEqual([label, 0])
      c.transaction(() => { root.name = 'again' })
      expect([label, runs]).toEqual([label, 0])
      expect(() => dispose()).not.toThrow()
      expect(() => dispose()).not.toThrow()
    }
  })

  // 42
  it('42. an autorun created in a kept nested transaction first runs after the root commit, once', () => {
    const { c, root } = boardRig()
    const seen: string[] = []
    c.transaction(() => {
      c.transaction(() => { c.autorun(() => { seen.push(root.name) }) })
      expect(seen).toEqual([])
      root.name = 'final'
    })
    expect(seen).toEqual(['final'])
  })

  // 43
  it('43. getSnapshot() read in an autorun: a root with an abandoned transaction wakes it once, on the net change', () => {
    const { c, root } = boardRig()
    const seen: any[] = []
    c.autorun(() => { seen.push(getSnapshot(root)) })
    c.transaction(() => {
      root.name = 'a'
      c.transaction(() => { root.name = 'z'; root.tags.push('t'); root.todos.pop(); return refuse('no') })
    })
    expect(seen).toHaveLength(2)
    expect(seen[1].name).toBe('a')
    expect(seen[1].tags).toEqual(['x', 'y'])
    expect(seen[1].todos).toHaveLength(3)
  })
})
