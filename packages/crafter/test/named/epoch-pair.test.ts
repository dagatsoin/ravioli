/**
 * The pair (epoch, step) and `container.fork` (spec/API.md, choice 71 as lot 2 reads it: EP1 to EP8, and OW1/OW4 for test
 * 63). The numbers are those of "Tests to write" of choice 71. Public API only, through `any` so that the suite compiles
 * before `fork` and `forkFrom` exist. Written before the code: red until they exist.
 */
import { createContainer, custom, idOf, isAlive, isRefusal, model, refuse, str } from '../../src'
import { copyOf, expectCode, Pair, Todo, todo } from './fixtures'
import { listen, lastOf, modeOptions } from './c68-rig'
import { addTodo, keysOf, LISTENING, MODES3, nameStep, pair, rig, run, shown } from './epoch-rig'

const boom = new Error('boom')
const BAD_STEPS: any[] = [undefined, -1, 1.5, NaN, Infinity, 2 ** 53, '3', null]

describe('the pair and the fork (choice 71, EP1 to EP8)', () => {
  describe.each(MODES3)('[%s]', mode => {
    it('1 [EP1, EP3] a new container is at (0, 0) with forkFrom undefined; three steps: (0, 3); a refused transaction and one without net change move nothing', () => {
      const r = rig(mode)
      expect(pair(r.c)).toEqual([0, 0])
      expect('forkFrom' in r.c).toBe(true)
      expect(r.c.forkFrom).toBeUndefined()
      run(r, 3)
      expect(pair(r.c)).toEqual([0, 3])
      r.c.transaction(() => { r.root.name = 'gone'; return refuse('no') })
      r.c.transaction(() => undefined)
      r.c.transaction(() => { r.root.name = r.root.name })
      expect(pair(r.c)).toEqual([0, 3])
      expect(r.c.forkFrom).toBeUndefined()
    })

    it('2 [EP3, EP6] fork lands on (epoch + 1, step): below the number it has, on it, above it, and on 0; forkFrom is the step; the next step is step + 1 in that epoch', () => {
      const r = rig(mode)
      run(r, 3)
      const landings: Array<[number, number]> = [[1, 1], [2, 2], [3, 9], [4, 0]]
      for (const [epoch, step] of landings) {
        r.c.fork(() => { r.root.name = `landing ${epoch}` }, { step })
        expect(pair(r.c)).toEqual([epoch, step])
        expect(r.c.forkFrom).toBe(step)
        nameStep(r, `after ${epoch}`)
        expect(pair(r.c)).toEqual([epoch, step + 1])
        expect(r.c.forkFrom).toBe(step)
      }
    })

    it('3 [EP4] fork returns what its function returns; a refusal is returned and nothing moved: the pair, forkFrom, lastBatch, the snapshot', () => {
      const r = rig(mode)
      run(r, 2)
      const value = { kept: 1 }
      expect(r.c.fork(() => value, { step: 1 })).toBe(value)
      expect(pair(r.c)).toEqual([1, 1])
      const before = shown(r)
      const lastBefore = r.c.lastBatch
      const out = r.c.fork(() => { r.root.name = 'refused'; return refuse('no') }, { step: 0 })
      expect(isRefusal(out)).toBe(true)
      expect(shown(r)).toBe(before)
      expect(r.c.forkFrom).toBe(1)
      expect(r.c.lastBatch).toBe(lastBefore)
    })

    it('4 [EP7] a fork whose function throws, or that is doomed, moves nothing; the next step has the number, the batch and the ids of the twin that never forked', () => {
      const failures: Array<[string, (r: ReturnType<typeof rig>) => void]> = [
        ['throws', r => {
          expect(() => r.c.fork(() => { addTodo(r, 'lost'); throw boom }, { step: 1 })).toThrow(boom)
        }],
        ['doomed', r => {
          expectCode(() => r.c.fork(() => { try { r.root.name = 5 } catch (e) { /* caught */ } }, { step: 1 }), 'TRANSACTION_DOOMED')
        }],
      ]
      for (const [, fail] of failures) {
        const r = rig(mode)
        const twin = rig(mode)
        run(r, 2)
        run(twin, 2)
        const before = shown(r)
        const lastBefore = r.c.lastBatch
        fail(r)
        expect(shown(r)).toBe(before)
        expect(r.c.forkFrom).toBeUndefined()
        expect(r.c.lastBatch).toBe(lastBefore)
        const a = addTodo(r, 'next')
        const b = addTodo(twin, 'next')
        expect(a).toBe(b)
        expect(pair(r.c)).toEqual(pair(twin.c))
        expect(lastOf(r.c, r.got)).toEqual(lastOf(twin.c, twin.got))
      }
    })

    it('4b [EP7] a fork that misses a commit check (a required field left empty) moves nothing; the next step is that of the twin', () => {
      const make = (): any => {
        const c: any = createContainer(Pair, { input: { a: todo('a'), b: todo('b') } as any, origin: 'o', ...modeOptions(mode) })
        return { c, got: listen(c, mode) }
      }
      const r = make()
      const twin = make()
      expectCode(() => r.c.fork(() => { r.c.root.a = r.c.root.b }, { step: 4 }), 'REQUIRED_SLOT_VACATED')
      expect(pair(r.c)).toEqual([0, 0])
      expect(r.c.forkFrom).toBeUndefined()
      expect(r.c.root.a.title).toBe('a')
      r.c.transaction(() => { r.c.root.a.title = 'z' })
      twin.c.transaction(() => { twin.c.root.a.title = 'z' })
      expect(lastOf(r.c, r.got)).toEqual(lastOf(twin.c, twin.got))
    })

    it('5 [EP6, EP8] a fork with nothing written lands all the same: no observer of the model wakes, the observers of an atom it reported changed wake once', () => {
      const r = rig(mode)
      run(r, 2)
      const atom = r.c.createAtom('epoch')
      let model = 0
      let atomRuns = 0
      r.c.autorun(() => { model++; void r.c.getSnapshot() })
      r.c.autorun(() => { atomRuns++; atom.reportObserved() })
      r.c.fork(() => { atom.reportChanged() }, { step: 1 })
      expect(pair(r.c)).toEqual([1, 1])
      expect(model).toBe(1)
      expect(atomRuns).toBe(2)
    })

    it('6 [EP8, RC7] a fork that reconciles: one wake phase on the net change, a reader of a field and of an atom runs once; the instances the entry still names are the same objects, the others are dead', () => {
      const r = rig(mode)
      run(r, 1)
      const [t0, t1] = [r.root.todos.at(0), r.root.todos.at(1)]
      const id0 = idOf(t0)
      let born: any
      r.c.transaction(() => {
        r.root.name = 'two'
        born = r.c.create(Todo, todo('born'))
        r.root.todos.push(born)
        r.root.todos.shift()
      })
      const atom = r.c.createAtom('epoch')
      let runs = 0
      r.c.autorun(() => { runs++; atom.reportObserved(); void r.root.name })
      // before the fork: t0 left with the step above, the node born in it is alive
      expect(isAlive(t0)).toBe(false)
      expect(isAlive(born)).toBe(true)
      r.c.fork(() => { r.c.reconcile(copyOf(r.saved[1])); atom.reportChanged() }, { step: 1 })
      expect(runs).toBe(2)
      expect(r.root.name).toBe('s1')
      expect(r.root.todos.at(1)).toBe(t1)
      expect(isAlive(born)).toBe(false)
      expect(isAlive(t1)).toBe(true)
      // the fork brings the id of t0 back on a new instance: the dead one stays dead
      const back = r.root.todos.at(0)
      expect(idOf(back)).toBe(id0)
      expect(back).not.toBe(t0)
      expect(isAlive(t0)).toBe(false)
    })
  })

  describe.each(LISTENING)('[%s]', mode => {
    it('7 [EP2, EP3] two forks in a row: epochs 1 then 2; the pairs a listener reads, batch after batch, only grow by the order of EP2', () => {
      const r = rig(mode)
      const seen: Array<[number, number]> = []
      r.c.subscribe((b: any) => {
        seen.push([b.epoch ?? 0, b.id])
        expect(pair(r.c)).toEqual([b.epoch ?? 0, b.id])
      })
      run(r, 3)
      r.c.fork(() => undefined, { step: 1 })
      expect(r.c.epoch).toBe(1)
      r.c.fork(() => undefined, { step: 0 })
      expect(r.c.epoch).toBe(2)
      nameStep(r, 'z')
      expect(seen).toEqual([[0, 1], [0, 2], [0, 3], [1, 1], [2, 0], [2, 1]])
      for (let i = 1; i < seen.length; i++) {
        const [e0, s0] = seen[i - 1]
        const [e1, s1] = seen[i]
        expect(e1 > e0 || (e1 === e0 && s1 > s0)).toBe(true)
      }
    })

    it('8 [EP4] nested transactions inside a fork, kept and abandoned: one landing, and the fork batch of the same fork without the abandoned one', () => {
      const r = rig(mode)
      const twin = rig(mode)
      run(r, 2)
      run(twin, 2)
      r.c.fork(() => {
        r.c.transaction(() => { r.root.tags.push('kept') })
        r.c.transaction(() => { r.root.tags.push('abandoned'); r.root.name = 'no'; return refuse('no') })
      }, { step: 1 })
      twin.c.fork(() => { twin.root.tags.push('kept') }, { step: 1 })
      expect(pair(r.c)).toEqual([1, 1])
      expect(lastOf(r.c, r.got)).toEqual(lastOf(twin.c, twin.got))
      expect(r.got).toHaveLength(3)
    })
  })

  it('9 [EP5] the step absent, -1, 1.5, NaN, Infinity, 2^53, "3", null: INVALID_VALUE, the function not run, nothing moved', () => {
    const r = rig('listener')
    run(r, 2)
    const before = shown(r)
    let ran = 0
    for (const step of BAD_STEPS) {
      expectCode(() => r.c.fork(() => { ran++ }, { step }), 'INVALID_VALUE')
    }
    expectCode(() => r.c.fork(() => { ran++ }, {}), 'INVALID_VALUE')
    expectCode(() => r.c.fork(() => { ran++ }), 'INVALID_VALUE')
    expect(ran).toBe(0)
    expect(shown(r)).toBe(before)
  })

  it('10 [EP5] inside a transaction, a nested one, hold and another fork: FORK_NOT_AT_REST, the function not run, the open transaction goes on and commits; from a computed: TRANSACTION_IN_COMPUTED', () => {
    const r = rig('listener')
    let ran = 0
    const refused = (): void => expectCode(() => r.c.fork(() => { ran++ }, { step: 1 }), 'FORK_NOT_AT_REST')
    r.c.transaction(() => {
      r.root.name = 'root'
      refused()
      // the refusals are judged in the order of `hold`: with a transaction open, FORK_NOT_AT_REST before the step
      expectCode(() => r.c.fork(() => { ran++ }, { step: -1 }), 'FORK_NOT_AT_REST')
      r.c.transaction(() => { refused(); r.root.tags.push('nested') })
    })
    expect(r.root.name).toBe('root')
    expect(r.root.tags.toArray()).toEqual(['x', 'y', 'nested'])
    expect(pair(r.c)).toEqual([0, 1])
    r.c.hold(() => { r.root.name = 'held'; refused() })
    r.c.held.release()
    expect(pair(r.c)).toEqual([0, 2])
    r.c.fork(() => { r.root.name = 'outer'; refused() }, { step: 7 })
    expect(pair(r.c)).toEqual([1, 7])
    expect(r.root.name).toBe('outer')
    expect(ran).toBe(0)
    const comp = r.c.computed(() => r.c.fork(() => { ran++ }, { step: 1 }))
    expectCode(() => comp.get(), 'TRANSACTION_IN_COMPUTED')
    expect(ran).toBe(0)
    expect(pair(r.c)).toEqual([1, 7])
  })

  it('11 [EP5, EP21] while a step is held: STEP_HELD, the function not run, the step still held and undoable', () => {
    const r = rig('listener')
    run(r, 1)
    r.c.hold(() => { r.root.name = 'held' })
    const held = r.c.held
    let ran = 0
    expectCode(() => r.c.fork(() => { ran++ }, { step: 0 }), 'STEP_HELD')
    expect(ran).toBe(0)
    expect(r.c.held).toBe(held)
    expect(held.undoable).toBe(true)
    expect(held.undo()).toBe(true)
    expect(pair(r.c)).toEqual([0, 1])
  })

  it('12 [EP4, EP5] while observers wake it is queued: undefined returned, landed once the phase is over', () => {
    const errors: any[] = []
    const r = rig('listener', { onError: (e: unknown) => { errors.push(e) } })
    let done = false
    let returned: any = 'not called'
    let seenDuringWake: any
    let badStep: any
    r.c.autorun(() => {
      if (r.root.name !== 'go' || done) return
      done = true
      returned = r.c.fork(() => { r.root.name = 'landed' }, { step: 9 })
      seenDuringWake = pair(r.c)
      try { r.c.fork(() => undefined, { step: -1 }) } catch (e: any) { badStep = e.code }
    })
    nameStep(r, 'go')
    expect(returned).toBeUndefined()
    expect(seenDuringWake).toEqual([0, 1])
    expect(badStep).toBe('INVALID_VALUE')
    expect(pair(r.c)).toEqual([1, 9])
    expect(r.root.name).toBe('landed')
    expect(errors).toEqual([])
  })

  it('12b [EP5] a queued fork that finds a step held goes to onError with STEP_HELD', () => {
    const errors: any[] = []
    const r = rig('listener', { onError: (e: unknown) => { errors.push(e) } })
    let done = false
    let ran = 0
    r.c.autorun(() => {
      if (r.root.name !== 'go' || done) return
      done = true
      r.c.fork(() => { ran++ }, { step: 0 })
    })
    r.c.hold(() => { r.root.name = 'go' })
    expect(errors.map(e => e.code)).toEqual(['STEP_HELD'])
    expect(ran).toBe(0)
    expect(pair(r.c)).toEqual([0, 1])
    expect(r.c.held).toBeDefined()
  })

  it('13 [EP1] epoch, forkFrom and batchId are not tracked: an autorun that reads them runs at no step and no fork', () => {
    const r = rig('listener')
    let runs = 0
    r.c.autorun(() => { runs++; void r.c.epoch; void r.c.forkFrom; void r.c.batchId })
    run(r, 2)
    r.c.fork(() => undefined, { step: 1 })
    nameStep(r, 'after')
    expect(pair(r.c)).toEqual([1, 2])
    expect(runs).toBe(1)
  })

  it('14 [EP4] hasNetChange() inside a fork answers for the model; false, the fork lands all the same', () => {
    const r = rig('listener')
    run(r, 1)
    const reads: boolean[] = []
    r.c.fork(() => { reads.push(r.c.hasNetChange()) }, { step: 4 })
    r.c.fork(() => { r.root.name = 'other'; reads.push(r.c.hasNetChange()) }, { step: 5 })
    expect(reads).toEqual([false, true])
    expect(pair(r.c)).toEqual([2, 5])
  })

  it('63 [EP4; OW1, OW4] on a container created with owned: true, fork lands and gives its batch; in the new epoch the signal of a custom object outside a transaction is still refused WRITE_OUTSIDE_STEP', () => {
    class Gauge {
      n = 0
      private listeners = new Set<(s: any) => void>()
      hydrate(s: { n: number }): void { this.n = s.n }
      subscribe(listener: (s: any) => void): () => void {
        this.listeners.add(listener)
        return () => { this.listeners.delete(listener) }
      }
      set(n: number): void {
        this.n = n
        for (const l of [...this.listeners]) l({ n })
      }
    }
    const Panel = model('Panel', { title: str, gauge: custom('Gauge', Gauge) })
    const c: any = createContainer(Panel, {
      input: { title: 't', gauge: { $custom: 'Gauge', state: { n: 1 } } } as any, origin: 'o', owned: true,
    } as any)
    const got: any[] = []
    c.subscribe((b: any) => got.push(b))
    c.fork(() => { c.root.title = 'u' }, { step: 4 })
    expect(pair(c)).toEqual([1, 4])
    expect(got).toHaveLength(1)
    expect(got[0]).toMatchObject({ id: 4, epoch: 1, forkFrom: 4, base: { epoch: 0, id: 0 } })
    expect(keysOf(got[0])).toEqual(['base', 'epoch', 'forkFrom', 'id', 'origin', 'patches'])
    expectCode(() => c.root.gauge.set(5), 'WRITE_OUTSIDE_STEP')
    expect(c.root.gauge.n).toBe(1)
    expect(pair(c)).toEqual([1, 4])
    expect(got).toHaveLength(1)
  })
})
