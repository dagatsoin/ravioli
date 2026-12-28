/**
 * The step and its epoch in batches and in the hydration (spec/API.md section 6, choice 73, lot 2.0.0-alpha.2; rules
 * A2-B1 to A2-B10; the numbers 1 to 17 are those of its list; the type test is test/types/epoch-format.ts and the replay
 * is test/replay/epoch-format-replay.test.ts). Public API only, through `any` so that the suite compiles before the
 * members exist. Written before the code: every case that reads `epoch`, builds a batch in an epoch above 0 or applies a
 * batch of another pair is red today.
 * Lot 2 of time travel (choice 71) reads 12, 15 and 16 again: they are red until the fork exists.
 *
 * "At (e, s)" is a container made from `{ batch: s, epoch: e, state }`, the state copied from a twin that took s steps.
 * Each case that reads a batch runs with one listener, with `alwaysEmit` and no listener, and with `inverse: true`
 * (the cases that need a listener skip the `always` mode, where a replica keeps no `lastBatch`: choice 73 reads
 * "the listeners of the replica").
 */
import { createContainer, createObservableContainer, idOf, refuse } from '../../src'
import { Board, boardRig, copyOf, expectCode, Todo, todo } from './fixtures'
import { listen, lastOf, makeFree, Mode, modeOptions } from './c68-rig'

const MODES3: Mode[] = ['listener', 'always', 'inverse']
const LISTENING: Mode[] = ['listener', 'inverse']
const BAD_EPOCHS: any[] = [-1, 1.5, '1', null, NaN, 2 ** 53]

interface Rig { c: any; root: any; got: any[]; mode: Mode }

/** The state (wire) of a Board that took `s` steps, made by a twin of origin 'p'. */
function stateAfter(s: number, origin = 'p'): any {
  const twin = boardRig({ origin })
  for (let i = 0; i < s; i++) twin.c.transaction(() => { twin.root.name = `n${i}` })
  return copyOf(twin.c.getHydration().state)
}

/** A container at the pair (e, s); an epoch of 0 is left out of the hydration, as an alpha.1 would write it. */
function at(e: number, s: number, mode: Mode = 'listener', origin = 'p', extra: any = {}): Rig {
  const hydration: any = { batch: s, state: stateAfter(s) }
  if (e !== 0) hydration.epoch = e
  return fromHydration(hydration, mode, origin, extra)
}

function fromHydration(hydration: any, mode: Mode, origin = 'p', extra: any = {}): Rig {
  const c: any = createContainer(Board, { hydration, origin, ...modeOptions(mode), ...extra })
  return { c, root: c.root, got: listen(c, mode), mode }
}

const nameStep = (r: Rig, name: string): any => r.c.transaction(() => { r.root.name = name })

/** Everything a failed apply must leave as it was. */
const shown = (r: Rig): string => JSON.stringify({
  h: r.c.getHydration(), s: r.c.getSnapshot(), b: r.c.batchId, e: r.c.epoch, n: r.got.length,
})

/** The batches that a source at (e, s) builds for `n` steps, copied as if they had crossed a wire. */
function sourceBatches(e: number, s: number, n: number): any[] {
  const src = at(e, s, 'listener', 'p')
  for (let i = 0; i < n; i++) nameStep(src, `m${i}`)
  return src.got.map(copyOf)
}

const keysOf = (o: any): string[] => Object.keys(o).sort()

describe('the step and its epoch (choice 73)', () => {
  describe.each(MODES3)('[%s]', mode => {
    // 1
    it('1. a new container is at epoch 0; its batches have exactly the keys of the alpha and its hydration is { batch, state }: no epoch key anywhere', () => {
      const c: any = createContainer(Board, {
        input: { name: 'b', todos: [todo('t0')], archive: [], tags: ['x'] } as any, origin: 'p', ...modeOptions(mode),
      })
      const got = listen(c, mode)
      expect(c.epoch).toBe(0)
      expect(c.batchId).toBe(0)
      expect(keysOf(c.getHydration())).toEqual(['batch', 'state'])
      c.transaction(() => { c.root.name = 'one' })
      c.transaction(() => { c.root.todos.push(c.create(Todo, todo('t1'))) })
      const batches = mode === 'always' ? [c.lastBatch] : got
      expect(batches.length).toBeGreaterThan(0)
      for (const b of batches) {
        expect(keysOf(b)).toEqual(mode === 'inverse' ? ['id', 'inverse', 'origin', 'patches'] : ['id', 'origin', 'patches'])
        expect('epoch' in b).toBe(false)
        expect(JSON.stringify(b)).not.toContain('"epoch"')
      }
      expect(c.epoch).toBe(0)
      expect(keysOf(c.getHydration())).toEqual(['batch', 'state'])
      expect(JSON.stringify(c.getHydration())).not.toContain('"epoch"')
    })

    // 2
    it('2. created from { batch: 7, epoch: 3, state }: epoch 3, batchId 7; the next step builds { id: 8, epoch: 3 }; getHydration() gives { batch: 8, epoch: 3, state }', () => {
      const r = at(3, 7, mode)
      expect(r.c.epoch).toBe(3)
      expect(r.c.batchId).toBe(7)
      expect(keysOf(r.c.getHydration())).toEqual(['batch', 'epoch', 'state'])
      expect(r.c.getHydration()).toMatchObject({ batch: 7, epoch: 3 })
      nameStep(r, 'next')
      const b = lastOf(r.c, r.got)
      expect(b.id).toBe(8)
      expect(b.epoch).toBe(3)
      expect(typeof b.epoch).toBe('number')
      expect(keysOf(b)).toEqual(mode === 'inverse' ? ['epoch', 'id', 'inverse', 'origin', 'patches'] : ['epoch', 'id', 'origin', 'patches'])
      expect(r.c.epoch).toBe(3)
      expect(r.c.batchId).toBe(8)
      const h = r.c.getHydration()
      expect(keysOf(h)).toEqual(['batch', 'epoch', 'state'])
      expect(h.batch).toBe(8)
      expect(h.epoch).toBe(3)
      expect(h.state).toEqual(copyOf(h.state))
      // the hydration written is read again: a container made from it is at the same pair
      const again = fromHydration(copyOf(h), mode, 'q')
      expect([again.c.epoch, again.c.batchId]).toEqual([3, 8])
      expect(again.c.getSnapshot()).toEqual(r.c.getSnapshot())
    })

    // 3
    it('3. a hydration without epoch, with epoch: 0 and with epoch: undefined give epoch 0, and no epoch key in what is built after', () => {
      const state = stateAfter(2)
      const variants: any[] = [
        () => ({ batch: 2, state: copyOf(state) }),
        () => ({ batch: 2, epoch: 0, state: copyOf(state) }),
        () => ({ batch: 2, epoch: undefined, state: copyOf(state) }),
      ]
      for (const h of variants) {
        const x = fromHydration(h(), mode)
        expect(x.c.epoch).toBe(0)
        expect(x.c.batchId).toBe(2)
        nameStep(x, 'after')
        const b = lastOf(x.c, x.got)
        expect(b.id).toBe(3)
        expect('epoch' in b).toBe(false)
        expect(keysOf(x.c.getHydration())).toEqual(['batch', 'state'])
        expect(x.c.epoch).toBe(0)
      }
    })

    // 5
    it('5. a replica at (0, s) applies a batch without epoch and a batch with epoch 0 (or undefined), id s + 1; its listener receives the received object as it is', () => {
      const s = 2
      const [b3, b4, b5] = sourceBatches(0, s, 3)
      const replica = at(0, s, mode, 'r')
      expect('epoch' in b3).toBe(false)
      replica.c.applyBatch(b3)
      expect([replica.c.epoch, replica.c.batchId]).toEqual([0, 3])
      const withZero = { ...b4, epoch: 0 }
      replica.c.applyBatch(withZero)
      expect([replica.c.epoch, replica.c.batchId]).toEqual([0, 4])
      const withUndefined = { ...b5, epoch: undefined }
      replica.c.applyBatch(withUndefined)
      expect([replica.c.epoch, replica.c.batchId]).toEqual([0, 5])
      if (LISTENING.includes(mode)) {
        expect(replica.got).toHaveLength(3)
        expect(replica.got[0]).toBe(b3)
        expect('epoch' in replica.got[0]).toBe(false)
        expect(replica.got[1]).toBe(withZero)
        expect(replica.got[1].epoch).toBe(0)
        expect(replica.got[2]).toBe(withUndefined)
      }
      expect(replica.c.getHydration()).toEqual({ batch: 5, state: expect.anything() })
    })

    // 6
    it('6. a replica at (3, 7): { id: 8, epoch: 3 } is applied, (3, 8); from (3, 7) again, { id: 8 }, { id: 8, epoch: 2 }, { id: 8, epoch: 4 }, { id: 9, epoch: 3 } and { id: 7, epoch: 3 } are BATCH_GAP: state, pair, snapshot and listeners unchanged', () => {
      const [b8] = sourceBatches(3, 7, 1)
      expect(b8).toMatchObject({ id: 8, epoch: 3 })
      const ok = at(3, 7, mode, 'r')
      ok.c.applyBatch(copyOf(b8))
      expect([ok.c.epoch, ok.c.batchId]).toEqual([3, 8])
      if (LISTENING.includes(mode)) expect(ok.got).toHaveLength(1)

      const replica = at(3, 7, mode, 'r')
      const withoutEpoch = (({ epoch, ...rest }: any) => rest)(b8)
      const refused: any[] = [
        withoutEpoch,
        { ...b8, epoch: 2 },
        { ...b8, epoch: 4 },
        { ...b8, id: 9 },
        { ...b8, id: 7 },
      ]
      const before = shown(replica)
      for (const b of refused) {
        expectCode(() => replica.c.applyBatch(copyOf(b)), 'BATCH_GAP')
        expect(shown(replica)).toBe(before)
        expect([replica.c.epoch, replica.c.batchId]).toEqual([3, 7])
      }
      if (LISTENING.includes(mode)) expect(replica.got).toHaveLength(0)
      // nothing was consumed: the right batch still applies
      replica.c.applyBatch(copyOf(b8))
      expect([replica.c.epoch, replica.c.batchId]).toEqual([3, 8])
    })

    // 7
    it('7. a replica at (0, s) refuses { id: s + 1, epoch: 1 } with BATCH_GAP', () => {
      const s = 4
      const [b] = sourceBatches(0, s, 1)
      const replica = at(0, s, mode, 'r')
      const before = shown(replica)
      expectCode(() => replica.c.applyBatch({ ...copyOf(b), epoch: 1 }), 'BATCH_GAP')
      expect(shown(replica)).toBe(before)
      expect([replica.c.epoch, replica.c.batchId]).toEqual([0, s])
      // and an alpha batch (no epoch) is BATCH_GAP on a replica in an epoch above 0
      const above = at(2, s, mode, 'r')
      const aboveBefore = shown(above)
      expectCode(() => above.c.applyBatch(copyOf(b)), 'BATCH_GAP')
      expect(shown(above)).toBe(aboveBefore)
    })

    // 8
    it('8. a batch whose epoch is malformed is BAD_PATCH, also when its id is out of sequence; nothing changes', () => {
      for (const [e, s] of [[0, 2], [3, 7]]) {
        const [b] = sourceBatches(e, s, 1)
        const replica = at(e, s, mode, 'r')
        const before = shown(replica)
        for (const bad of BAD_EPOCHS) {
          for (const id of [s + 1, s + 5, s, s - 1]) {
            expectCode(() => replica.c.applyBatch({ ...copyOf(b), id, epoch: bad }), 'BAD_PATCH')
            expect(shown(replica)).toBe(before)
          }
        }
        // a well-formed batch still applies afterwards
        replica.c.applyBatch(copyOf(b))
        expect(replica.c.batchId).toBe(s + 1)
      }
    })

    // 9
    it('9. a source and a replica both made at (3, 7): ten steps of the source applied in order, equal hydrations, epoch 3 on both', () => {
      const source = at(3, 7, mode, 'p')
      const replica = at(3, 7, mode, 'r')
      for (let i = 0; i < 10; i++) {
        nameStep(source, `step${i}`)
        const b = lastOf(source.c, source.got)
        expect(b).toMatchObject({ id: 8 + i, epoch: 3 })
        replica.c.applyBatch(copyOf(b))
        expect(JSON.stringify(replica.c.getHydration())).toBe(JSON.stringify(source.c.getHydration()))
        expect(replica.c.epoch).toBe(3)
        expect(source.c.epoch).toBe(3)
      }
      expect(source.c.batchId).toBe(17)
      expect(replica.c.batchId).toBe(17)
    })

    // 12, read again by lot 2 (choice 71, EP11): forkFrom and base are judged from now on, hash still travels unread
    it('12. a batch of the expected pair that carries hash is applied and given as it is; a malformed forkFrom or base is BAD_PATCH, in any epoch; hash on a batch of another epoch changes nothing to BATCH_GAP', () => {
      const [b8] = sourceBatches(3, 7, 1)
      const malformed = { forkFrom: { epoch: 2, id: 5 }, base: 'abc' }
      const replica = at(3, 7, mode, 'r')
      const untouched = shown(replica)
      expectCode(() => replica.c.applyBatch({ ...copyOf(b8), ...malformed, hash: 'h-8' }), 'BAD_PATCH')
      expect(shown(replica)).toBe(untouched)
      const received = { ...copyOf(b8), hash: 'h-8' }
      replica.c.applyBatch(received)
      expect([replica.c.epoch, replica.c.batchId]).toEqual([3, 8])
      if (LISTENING.includes(mode)) {
        expect(replica.got[0]).toBe(received)
        expect(replica.got[0]).toMatchObject({ hash: 'h-8' })
      }
      const other = at(3, 7, mode, 'r')
      const before = shown(other)
      for (const e of [0, 2, 4, undefined]) {
        const b: any = { ...copyOf(b8), hash: 'h-8' }
        if (e === undefined) delete b.epoch
        else b.epoch = e
        expectCode(() => other.c.applyBatch(b), 'BATCH_GAP')
        expectCode(() => other.c.applyBatch({ ...b, ...malformed }), 'BAD_PATCH')
        expect(shown(other)).toBe(before)
      }
    })

    // 13
    it('13. an observable container: creation from a hydration with an epoch, the batches built, applyBatch on the pair, the read', () => {
      const make = (hydration: any, origin: string): any => {
        const c: any = createObservableContainer({ hydration, origin, ...modeOptions(mode) } as any)
        return { c, got: listen(c, mode) }
      }
      const fresh = make(undefined, 'p')
      expect(fresh.c.epoch).toBe(0)
      fresh.c.observable({ a: 1 })
      expect('epoch' in lastOf(fresh.c, fresh.got)).toBe(false)
      expect(keysOf(fresh.c.getHydration())).toEqual(['batch', 'state'])

      const hydration = (): any => ({ batch: 7, epoch: 3, state: { $list: [] } })
      const src = make(hydration(), 'p')
      expect([src.c.epoch, src.c.batchId]).toEqual([3, 7])
      src.c.observable({ a: 1 })
      const b = lastOf(src.c, src.got)
      expect(b).toMatchObject({ id: 8, epoch: 3 })
      const h = src.c.getHydration()
      expect(h).toMatchObject({ batch: 8, epoch: 3 })
      expect(keysOf(h)).toEqual(['batch', 'epoch', 'state'])

      const replica = make(hydration(), 'r')
      const refused = [{ ...copyOf(b), epoch: undefined }, { ...copyOf(b), epoch: 4 }, { ...copyOf(b), id: 9 }]
      for (const bad of refused) expectCode(() => replica.c.applyBatch(bad), 'BATCH_GAP')
      expect(expectCodeOf(() => replica.c.applyBatch({ ...copyOf(b), epoch: -1 }))).toBe('BAD_PATCH')
      expect([replica.c.epoch, replica.c.batchId]).toEqual([3, 7])
      replica.c.applyBatch(copyOf(b))
      expect([replica.c.epoch, replica.c.batchId]).toEqual([3, 8])
      expect(JSON.stringify(replica.c.getHydration())).toBe(JSON.stringify(src.c.getHydration()))
      for (const bad of BAD_EPOCHS) expectCode(() => createObservableContainer({ hydration: { batch: 0, epoch: bad, state: { $list: [] } }, origin: 'x' } as any), 'BAD_PATCH')
    })

    // 14
    it('14. a free container: the same, through its owner and its container', () => {
      const make = (hydration: any, origin: string): any => {
        const owner = makeFree({ hydration, origin, ...modeOptions(mode) })
        return { owner, c: owner.container, got: listen(owner.container, mode) }
      }
      const fresh = make(undefined, 'p')
      expect(fresh.c.epoch).toBe(0)
      fresh.owner.reconcile({ a: 1 })
      expect('epoch' in lastOf(fresh.c, fresh.got)).toBe(false)
      expect(keysOf(fresh.c.getHydration())).toEqual(['batch', 'state'])

      const hydration = (): any => ({ batch: 7, epoch: 3, state: { $id: 'p:0:0' } })
      const src = make(hydration(), 'p')
      expect([src.c.epoch, src.c.batchId]).toEqual([3, 7])
      src.owner.reconcile({ a: 1 })
      const b = lastOf(src.c, src.got)
      expect(b).toMatchObject({ id: 8, epoch: 3 })
      expect(src.c.getHydration()).toMatchObject({ batch: 8, epoch: 3 })

      const replica = make(hydration(), 'r')
      const refused = [{ ...copyOf(b), epoch: undefined }, { ...copyOf(b), epoch: 4 }, { ...copyOf(b), id: 9 }]
      for (const bad of refused) expectCode(() => replica.owner.applyBatch(bad), 'BATCH_GAP')
      expect(expectCodeOf(() => replica.owner.applyBatch({ ...copyOf(b), epoch: 1.5 }))).toBe('BAD_PATCH')
      expect([replica.c.epoch, replica.c.batchId]).toEqual([3, 7])
      replica.owner.applyBatch(copyOf(b))
      expect([replica.c.epoch, replica.c.batchId]).toEqual([3, 8])
      expect(JSON.stringify(replica.c.getHydration())).toBe(JSON.stringify(src.c.getHydration()))
      for (const bad of BAD_EPOCHS) expectCode(() => makeFree({ hydration: { batch: 0, epoch: bad, state: { $id: 'p:0:0' } } }), 'BAD_PATCH')
    })
  })

  // 4
  it('4. a hydration whose epoch is -1, 1.5, "1", null, NaN or 2^53 is BAD_PATCH: no container', () => {
    for (const bad of BAD_EPOCHS) {
      expectCode(() => fromHydration({ batch: 2, epoch: bad, state: stateAfter(2) }, 'listener'), 'BAD_PATCH')
    }
    // control: the same hydration with a good epoch makes a container
    expect(fromHydration({ batch: 2, epoch: 1, state: stateAfter(2) }, 'listener').c.epoch).toBe(1)
  })

  // 10
  it('10. the epoch never moves: after steps, a refused transaction, a transaction without net change, a held step released, a held step undone (batchId back by one, epoch the same) and a BATCH_GAP', () => {
    for (const e of [0, 3]) {
      const r = at(e, 7, 'listener', 'p')
      const { c } = r
      expect(c.epoch).toBe(e)
      nameStep(r, 'a')
      nameStep(r, 'b')
      expect([c.epoch, c.batchId]).toEqual([e, 9])
      c.transaction(() => { r.root.name = 'gone'; return refuse('no') })
      expect([c.epoch, c.batchId]).toEqual([e, 9])
      expect(() => c.transaction(() => { r.root.name = 'threw'; throw new Error('boom') })).toThrow('boom')
      expect([c.epoch, c.batchId]).toEqual([e, 9])
      c.transaction(() => undefined)
      c.transaction(() => { r.root.name = r.root.name })
      expect([c.epoch, c.batchId]).toEqual([e, 9])
      c.hold(() => { r.root.name = 'held' })
      expect([c.epoch, c.batchId]).toEqual([e, 10])
      c.held.release()
      expect([c.epoch, c.batchId]).toEqual([e, 10])
      c.hold(() => { r.root.name = 'to undo' })
      expect([c.epoch, c.batchId]).toEqual([e, 11])
      c.held.undo()
      expect([c.epoch, c.batchId]).toEqual([e, 10])
      expectCode(() => c.applyBatch({ id: 99, origin: 'x', patches: [] }), 'BATCH_GAP')
      expectCode(() => c.applyBatch({ id: 11, epoch: e + 1, origin: 'x', patches: [] }), 'BATCH_GAP')
      expect([c.epoch, c.batchId]).toEqual([e, 10])
      expect(r.got.every((b: any) => (e === 0 ? !('epoch' in b) : b.epoch === e))).toBe(true)
    }
  })

  // 11
  it('11. epoch is a plain read: an autorun that reads it never runs again; read inside a transaction, in a computed and while a step is held, it answers and adds no source', () => {
    const r = at(3, 7, 'listener', 'p')
    const { c } = r
    let runs = 0
    c.autorun(() => { runs++; void c.epoch })
    let tracked = 0
    const t = c.tracker(() => { tracked++ })
    expect(t.track(() => c.epoch)).toBe(3)
    const comp = c.computed(() => c.epoch)
    let viaComputed = 0
    c.autorun(() => { void comp.get(); viaComputed++ })
    expect(runs).toBe(1)
    expect(viaComputed).toBe(1)

    let inside: unknown
    nameStep(r, 'a')
    c.transaction(() => { inside = c.epoch; r.root.name = 'b' })
    expect(inside).toBe(3)
    c.hold(() => { r.root.name = 'held' })
    expect(c.epoch).toBe(3)
    expect(comp.get()).toBe(3)
    c.held.release()
    nameStep(r, 'c')

    expect(runs).toBe(1)
    expect(viaComputed).toBe(1)
    expect(tracked).toBe(0)
    // a read inside an autorun that also reads the name adds no source of its own: it wakes for the name only
    let both = 0
    c.autorun(() => { void c.epoch; void r.root.name; both++ })
    nameStep(r, 'd')
    expect(both).toBe(2)
    t.dispose()
  })

  // 15, read again by lot 2 (choice 71, EP19): the default key carries the epoch above 0
  it('15. ids: at (3, 7) a node created by the next step has the key 3.8; in epoch 0 it has the key 8', () => {
    for (const [e, key] of [[0, '8'], [3, '3.8']] as Array<[number, string]>) {
      const r = at(e, 7, 'listener', 'p')
      const ids = r.c.transaction(() => {
        const t = r.c.create(Todo, todo('new'))
        r.root.todos.push(t)
        return [idOf(t)]
      })
      expect(ids).toEqual([`p:${key}:0`])
      expect(r.c.epoch).toBe(e)
    }
  })

  // 16, read again by lot 2 (choice 71, EP19): the stated limit of A2-B9 is gone
  it('16. from { batch: 0, epoch: 1 } whose state holds the node o:1:0, a step that creates a node passes and mints o:1.1:0; the same step with a key given passes', () => {
    const twin = boardRig({ origin: 'o' })
    twin.c.transaction(() => { twin.root.todos.push(twin.c.create(Todo, todo('x'))) })
    expect(idOf(twin.root.todos.at(3))).toBe('o:1:0')
    const state = copyOf(twin.c.getHydration().state)
    const r = fromHydration({ batch: 0, epoch: 1, state }, 'listener', 'o')
    expect(r.c.epoch).toBe(1)
    const create = (options?: any): string => r.c.transaction(() => {
      const t = r.c.create(Todo, todo('again'))
      r.root.todos.push(t)
      return idOf(t)
    }, options)
    expect(create()).toBe('o:1.1:0')
    expect(r.c.batchId).toBe(1)
    expect(r.got[0]).toMatchObject({ id: 1, epoch: 1 })
    expect(create({ key: 'k' })).toBe('o:k:0')
    expect(r.c.batchId).toBe(2)
  })

  // 17
  it('17. alwaysEmit in epoch 3: lastBatch carries epoch 3 and is the object the listener receives', () => {
    const r = at(3, 7, 'always', 'p')
    const got: any[] = []
    r.c.subscribe((b: any) => got.push(b))
    expect(r.c.lastBatch).toBeUndefined()
    nameStep(r, 'x')
    expect(r.c.lastBatch).toMatchObject({ id: 8, epoch: 3 })
    expect(r.c.lastBatch).toBe(got[0])
    nameStep(r, 'y')
    expect(r.c.lastBatch.epoch).toBe(3)
    expect(r.c.lastBatch).toBe(got[1])
  })
})

/** The code of the error `fn` throws. */
function expectCodeOf(fn: () => unknown): string {
  try {
    fn()
  } catch (e: any) {
    return e.code
  }
  throw new Error('nothing was thrown')
}
