/**
 * The dated hydration (spec/API.md, choice 71 as lot 2 reads it: EP16 to EP18). The numbers are those of "Tests to
 * write" of choice 71. Public API only, through `any`. Written before the code: red until `fork` and `forkFrom` exist.
 */
import { createObservableContainer } from '../../src'
import { copyOf, expectCode, wireOf } from './fixtures'
import { listen, lastOf, makeFree, Mode, modeOptions } from './c68-rig'
import { addTodo, forkTo, fromHydration, keysOf, last, LISTENING, MODES3, nameStep, pair, rig, run, shown } from './epoch-rig'

describe('the dated hydration (choice 71, EP16 to EP18)', () => {
  describe.each(MODES3)('[%s]', mode => {
    it('28 [EP16, amended by lot 2] getHydration: { batch, state } with no epoch and no forkFrom key in epoch 0; { batch, epoch, forkFrom, state } after a fork and steps', () => {
      const r = rig(mode)
      run(r, 2)
      expect(keysOf(r.c.getHydration())).toEqual(['batch', 'state'])
      forkTo(r, 1)
      run(r, 2)
      const h = r.c.getHydration()
      expect(keysOf(h)).toEqual(['batch', 'epoch', 'forkFrom', 'state'])
      expect(h).toMatchObject({ batch: 3, epoch: 1, forkFrom: 1 })
    })
  })

  describe.each(LISTENING)('[%s]', mode => {
    it('29 [EP17] a container made from it is at that pair with that forkFrom; its next step gives the batch and the ids the source gives; it applies the next batch of the source and refuses the last one the hydration holds', () => {
      const r = rig(mode)
      run(r, 2)
      forkTo(r, 1)
      addTodo(r, 'held by the hydration')
      const held = copyOf(last(r))
      const h = copyOf(r.c.getHydration())
      const twin = fromHydration(h, mode)
      const other = fromHydration(h, mode, 'z')
      expect(pair(twin.c)).toEqual(pair(r.c))
      expect(twin.c.forkFrom).toBe(1)
      const a = addTodo(r, 'next')
      const b = addTodo(twin, 'next')
      expect(b).toBe(a)
      expect(last(twin)).toEqual(last(r))
      const before = shown(other)
      expectCode(() => other.c.applyBatch(held), 'BATCH_GAP')
      expect(shown(other)).toBe(before)
      other.c.applyBatch(copyOf(last(r)))
      expect(pair(other.c)).toEqual(pair(r.c))
    })

    it('30 [EP16, EP17] taken right after a fork to k: { batch: k, epoch, forkFrom: k }; the container made from it applies (epoch, k + 1) and refuses the fork batch', () => {
      const r = rig(mode)
      run(r, 3)
      forkTo(r, 1)
      const fork = copyOf(last(r))
      const h = copyOf(r.c.getHydration())
      expect(h).toMatchObject({ batch: 1, epoch: 1, forkFrom: 1 })
      const replica = fromHydration(h, mode, 'r')
      expectCode(() => replica.c.applyBatch(fork), 'BATCH_GAP')
      nameStep(r, 'n')
      replica.c.applyBatch(copyOf(last(r)))
      expect(pair(replica.c)).toEqual([1, 2])
      expect(replica.c.forkFrom).toBe(1)
    })
  })

  it('31 [EP12, EP17] a hydration without epoch: epoch 0, forkFrom undefined; a hydration of an epoch above 0 without forkFrom (one of alpha.2) is accepted: forkFrom undefined', () => {
    const state = wireOf(rig('listener').c)
    const plain = fromHydration({ batch: 2, state })
    expect(pair(plain.c)).toEqual([0, 2])
    expect('forkFrom' in plain.c).toBe(true)
    expect(plain.c.forkFrom).toBeUndefined()
    expect(keysOf(plain.c.getHydration())).toEqual(['batch', 'state'])
    const older = fromHydration({ batch: 2, epoch: 3, state })
    expect(pair(older.c)).toEqual([3, 2])
    expect(older.c.forkFrom).toBeUndefined()
    expect(keysOf(older.c.getHydration())).toEqual(['batch', 'epoch', 'state'])
  })

  it('32 [EP17] malformed: epoch -1, 1.5, "1"; forkFrom -1, 1.5, "1"; forkFrom above batch; forkFrom with epoch 0 (or absent): BAD_PATCH, no container', () => {
    const state = wireOf(rig('listener').c)
    const bad: any[] = [
      { batch: 2, epoch: -1 },
      { batch: 2, epoch: 1.5 },
      { batch: 2, epoch: '1' },
      { batch: 2, epoch: 1, forkFrom: -1 },
      { batch: 2, epoch: 1, forkFrom: 1.5 },
      { batch: 2, epoch: 1, forkFrom: '1' },
      { batch: 2, epoch: 1, forkFrom: 3 },
      { batch: 2, epoch: 0, forkFrom: 1 },
      { batch: 2, forkFrom: 1 },
    ]
    for (const h of bad) {
      expectCode(() => fromHydration({ ...h, state }), 'BAD_PATCH')
    }
    // control: the same with a good forkFrom makes a container
    const ok = fromHydration({ batch: 2, epoch: 1, forkFrom: 2, state })
    expect(ok.c.forkFrom).toBe(2)
  })

  it('33 [EP16, HS6] STEP_HELD while a step is held, in epoch 1 as in epoch 0; after the release the hydration carries the pair', () => {
    for (const forked of [false, true]) {
      const r = rig('listener')
      run(r, 1)
      if (forked) forkTo(r, 1)
      r.c.hold(() => { r.root.name = 'held' })
      expectCode(() => r.c.getHydration(), 'STEP_HELD')
      r.c.held.release()
      const h = r.c.getHydration()
      expect(h.batch).toBe(2)
      expect(h.epoch).toBe(forked ? 1 : undefined)
      expect(h.forkFrom).toBe(forked ? 1 : undefined)
      expect(keysOf(h)).toEqual(forked ? ['batch', 'epoch', 'forkFrom', 'state'] : ['batch', 'state'])
    }
  })

  // green today, the whole of it: a guard, as test 35 of epoch-ids.test.ts, that lot 2 leaves these containers alone
  it('34 [EP18, amended by lot 2] the free container and the observable container build no epoch key, in their batches and hydration, accept a hydration without one, and have no fork nor forkFrom', () => {
    const mode: Mode = 'listener'
    const freeOwner: any = makeFree(modeOptions(mode))
    const freeGot = listen(freeOwner.container, mode)
    freeOwner.reconcile({ a: 1 })
    const obs: any = createObservableContainer(modeOptions(mode) as any)
    const obsGot = listen(obs, mode)
    obs.observable({ a: 1 })
    for (const [c, got] of [[freeOwner.container, freeGot], [obs, obsGot]] as Array<[any, any[]]>) {
      expect('epoch' in lastOf(c, got)).toBe(false)
      expect('epoch' in c.getHydration()).toBe(false)
      expect('forkFrom' in c.getHydration()).toBe(false)
      expect(c.epoch).toBe(0)
      expect('fork' in c).toBe(false)
      expect(c.forkFrom).toBeUndefined()
    }
    const back: any = makeFree({ hydration: { batch: 3, state: { $id: 'p:0:0' } } })
    expect([back.container.epoch, back.container.batchId]).toEqual([0, 3])
    const obsBack: any = createObservableContainer({ hydration: { batch: 3, state: { $list: [] } }, origin: 'x' } as any)
    expect([obsBack.epoch, obsBack.batchId]).toEqual([0, 3])
  })
})
