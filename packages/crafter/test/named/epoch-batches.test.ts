/**
 * The fork batch and `applyBatch` on pairs (spec/API.md, choice 71 as lot 2 reads it: EP9 to EP15, EP22; tests 64 and 65
 * are new in lot 2). The numbers are those of "Tests to write" of choice 71. Public API only, through `any`. Written
 * before the code: red until `fork` exists.
 */
import { createContainer } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { Board, copyOf, expectBatchReplays, expectCode, replicaOf, todo, Todo, wireOf } from './fixtures'
import { thrownBy } from './c68-rig'
import { addTodo, ERig, forkTo, fromHydration, keysOf, last, LISTENING, MODES3, nameStep, pair, rig, run, shown } from './epoch-rig'

/** A hand-made ordinary batch and a hand-made fork batch (the fork step is the `id`). */
const ordinary = (id: number, epoch: number): any => ({ id, epoch, origin: 'x', patches: [] })
const forkBatch = (id: number, epoch: number, base: any): any => ({ id, epoch, origin: 'x', patches: [], forkFrom: id, base })

/** A replica of the source, from its hydration, with its own origin. */
const mirror = (source: ERig, mode: any = 'listener'): ERig => fromHydration(source.c.getHydration(), mode, 'r')

const same = (a: ERig, b: ERig): void => {
  expect(b.c.getHydration()).toEqual(a.c.getHydration())
  expect(pair(b.c)).toEqual(pair(a.c))
  expect(b.c.forkFrom).toBe(a.c.forkFrom)
}

describe('the fork batch and applyBatch on pairs (choice 71, EP9 to EP15, EP22)', () => {
  describe.each(MODES3)('[%s]', mode => {
    it('15 [EP10, A2-B3, amended by lot 2] no epoch key before any fork, the epoch after; an ordinary batch has neither forkFrom nor base', () => {
      const r = rig(mode)
      run(r, 2)
      const early = last(r)
      expect('epoch' in early).toBe(false)
      r.c.fork(() => undefined, { step: 1 })
      nameStep(r, 'after')
      const late = last(r)
      expect(late.epoch).toBe(1)
      for (const b of [early, late]) {
        expect('forkFrom' in b).toBe(false)
        expect('base' in b).toBe(false)
      }
    })

    it('16 [EP9] the fork batch: id and forkFrom are the step, epoch is one more, base is the pair of before, patches the net change, inverse when set; it is lastBatch with alwaysEmit', () => {
      const r = rig(mode)
      run(r, 3)
      const before = wireOf(r.c)
      forkTo(r, 1)
      const b = last(r)
      expect(b.id).toBe(1)
      expect(b.forkFrom).toBe(1)
      expect(b.epoch).toBe(1)
      expect(b.base).toEqual({ epoch: 0, id: 3 })
      expect(keysOf(b)).toEqual(
        mode === 'inverse'
          ? ['base', 'epoch', 'forkFrom', 'id', 'inverse', 'origin', 'patches']
          : ['base', 'epoch', 'forkFrom', 'id', 'origin', 'patches'],
      )
      const after = wireOf(r.c)
      expectBatchReplays(before, after, b.patches)
      if (mode === 'inverse') expect(fingerprint(applyPatches(after, b.inverse))).toBe(fingerprint(before))
      if (mode === 'always') expect(r.c.lastBatch).toBe(b)
    })

    it('17 [EP9] a fork in which nothing differs: one batch, patches [] (and inverse [])', () => {
      const r = rig(mode)
      run(r, 2)
      const n = r.got.length
      r.c.fork(() => undefined, { step: 2 })
      const b = last(r)
      expect(b).toMatchObject({ id: 2, epoch: 1, forkFrom: 2, base: { epoch: 0, id: 2 } })
      expect(b.patches).toEqual([])
      if (mode === 'inverse') expect(b.inverse).toEqual([])
      if (mode !== 'always') expect(r.got).toHaveLength(n + 1)
    })
  })

  describe.each(LISTENING)('[%s]', mode => {
    it('16b [EP9] a listener is called once for the fork batch, before the observers wake', () => {
      const r = rig(mode)
      run(r, 2)
      const log: string[] = []
      r.c.subscribe((b: any) => log.push(`batch ${b.id}`))
      r.c.autorun(() => { log.push(`run ${r.root.name}`) })
      log.length = 0
      r.c.fork(() => { r.root.name = 'back' }, { step: 1 })
      expect(log).toEqual(['batch 1', 'run back'])
    })

    it('19 [EP13, EP14] a replica follows a jump: after each batch (steps, the fork batch, steps) its hydration equals the source, pair and forkFrom included; the instances the fork state names are the same objects on it', () => {
      const r = rig(mode)
      run(r, 1)
      const replica = mirror(r)
      r.saved[1] = copyOf(r.c.getHydration().state)
      r.c.subscribe((b: any) => { replica.c.applyBatch(copyOf(b)); same(r, replica) })
      addTodo(r, 'x')
      run(r, 1)
      const kept = [replica.root.todos.at(0), replica.root.todos.at(1), replica.root.todos.at(2)]
      forkTo(r, 1)
      expect(pair(replica.c)).toEqual([1, 1])
      for (let i = 0; i < 3; i++) expect(replica.root.todos.at(i)).toBe(kept[i])
      nameStep(r, 'after')
      same(r, replica)
      expect(pair(replica.c)).toEqual([1, 2])
    })

    it('20 [EP14] a replica learns a fork in which nothing differs: pair and forkFrom moved, no observer ran, its listeners received the batch as is', () => {
      const r = rig(mode)
      run(r, 2)
      const replica = mirror(r)
      let runs = 0
      replica.c.autorun(() => { runs++; void replica.c.getSnapshot() })
      r.c.fork(() => undefined, { step: 2 })
      const received = copyOf(last(r))
      replica.c.applyBatch(received)
      expect(pair(replica.c)).toEqual([1, 2])
      expect(replica.c.forkFrom).toBe(2)
      expect(runs).toBe(1)
      expect(replica.got[0]).toBe(received)
    })
  })

  it('18 [EP9] no listener and no alwaysEmit: nothing is built and the pair moves; a listener subscribed afterwards receives the next step as (epoch, step + 1)', () => {
    const r = rig('none')
    run(r, 2)
    r.c.fork(() => { r.root.name = 'f' }, { step: 1 })
    expect(pair(r.c)).toEqual([1, 1])
    expect(r.c.lastBatch).toBeUndefined()
    const got: any[] = []
    r.c.subscribe((b: any) => got.push(b))
    nameStep(r, 'g')
    expect(got).toHaveLength(1)
    expect(got[0]).toMatchObject({ id: 2, epoch: 1 })
  })

  it('21 [EP13] BATCH_GAP: one case per refusing row of the table of EP13 (seven), nothing changed each time, and the message gives both pairs', () => {
    const source = rig('listener')
    run(source, 37)
    const replica = fromHydration({ ...copyOf(source.c.getHydration()), epoch: 4 }, 'listener', 'r')
    const rows: Array<[string, any, number[]]> = [
      ['ordinary, id above s + 1', ordinary(39, 4), [4, 37, 39]],
      ['ordinary, id s or below', ordinary(37, 4), [4, 37]],
      ['ordinary, epoch below e', ordinary(38, 3), [3, 4, 37, 38]],
      ['ordinary, epoch above e', ordinary(38, 5), [4, 5, 37, 38]],
      ['fork, base.id below s', forkBatch(20, 5, { epoch: 4, id: 35 }), [4, 5, 20, 35, 37]],
      ['fork, base.id above s', forkBatch(20, 5, { epoch: 4, id: 39 }), [4, 5, 20, 37, 39]],
      ['fork, another base.epoch', forkBatch(20, 5, { epoch: 3, id: 37 }), [3, 4, 5, 20, 37]],
    ]
    const before = shown(replica)
    for (const [, batch, numbers] of rows) {
      const e = thrownBy(() => replica.c.applyBatch(batch))
      expect(e.code).toBe('BATCH_GAP')
      for (const n of numbers) expect(e.message).toMatch(new RegExp(`(?<!\\d)${n}(?!\\d)`))
      expect(shown(replica)).toBe(before)
    }
    expect(replica.got).toHaveLength(0)
  })

  it('22 [EP13] after a fork batch to k: (epoch, k + 1) is applied; (epoch, k + 2), the next number of the branch left and the fork batch again are BATCH_GAP', () => {
    const r = rig('listener')
    run(r, 5)
    const replica = mirror(r)
    forkTo(r, 2)
    const fork = copyOf(last(r))
    replica.c.applyBatch(copyOf(fork))
    expect(pair(replica.c)).toEqual([1, 2])
    const before = shown(replica)
    expectCode(() => replica.c.applyBatch(ordinary(4, 1)), 'BATCH_GAP')
    expectCode(() => replica.c.applyBatch({ id: 6, origin: 'o', patches: [] }), 'BATCH_GAP')
    expectCode(() => replica.c.applyBatch(copyOf(fork)), 'BATCH_GAP')
    expect(shown(replica)).toBe(before)
    nameStep(r, 'next')
    replica.c.applyBatch(copyOf(last(r)))
    expect(pair(replica.c)).toEqual([1, 3])
  })

  it('23 [EP11] BAD_PATCH: one case per form, nothing changed; a batch malformed and out of sequence is BAD_PATCH', () => {
    const source = rig('listener')
    run(source, 3)
    const replica = fromHydration({ ...copyOf(source.c.getHydration()), epoch: 1 }, 'listener', 'r')
    const good = forkBatch(2, 2, { epoch: 1, id: 3 })
    const without = (o: any, key: string): any => { const x = { ...o }; delete x[key]; return x }
    const bad: any[] = []
    for (const epoch of [-1, 1.5, '1', null, NaN, 2 ** 53]) bad.push({ ...ordinary(4, 1), epoch }, { ...good, epoch })
    for (const forkFrom of [-1, 1.5, '2', null, NaN, 2 ** 53, 3]) bad.push({ ...good, forkFrom })
    bad.push(without(good, 'base'), without(good, 'forkFrom'))
    for (const base of [null, 'base', 5, {}, { epoch: 1 }, { id: 3 }, { epoch: -1, id: 3 }, { epoch: 1, id: 1.5 }, { epoch: '1', id: 3 }]) {
      bad.push({ ...good, base })
    }
    // an epoch that is not above base.epoch: equal, below, absent (0)
    bad.push({ ...good, epoch: 1 }, { ...good, base: { epoch: 3, id: 3 } }, without({ ...good, base: { epoch: 0, id: 3 } }, 'epoch'))
    // malformed and out of sequence
    bad.push(without(forkBatch(99, 2, undefined), 'base'), { ...forkBatch(99, 2, { epoch: 9, id: 9 }) }, { ...ordinary(99, 1), forkFrom: 99 })
    const before = shown(replica)
    for (const batch of bad) {
      expectCode(() => replica.c.applyBatch(batch), 'BAD_PATCH')
      expect(shown(replica)).toBe(before)
    }
    expect(replica.got).toHaveLength(0)
    replica.c.applyBatch(copyOf(good))
    expect(pair(replica.c)).toEqual([2, 2])
    expect(replica.c.forkFrom).toBe(2)
  })

  it('24 [EP12] a batch without epoch: applied in epoch 0, BATCH_GAP in epoch 1', () => {
    const r = rig('listener')
    run(r, 2)
    const replica = mirror(r)
    nameStep(r, 'n')
    replica.c.applyBatch(copyOf(last(r)))
    expect(pair(replica.c)).toEqual([0, 3])
    r.c.fork(() => undefined, { step: 3 })
    replica.c.applyBatch(copyOf(last(r)))
    expectCode(() => replica.c.applyBatch({ id: 4, origin: 'o', patches: [] }), 'BATCH_GAP')
    expect(pair(replica.c)).toEqual([1, 3])
  })

  it('25 [EP22] hash, and a field Crafter does not know, on a received batch: applied, the listeners receive them as they are; a batch Crafter builds has no hash', () => {
    const r = rig('listener')
    run(r, 2)
    const replica = mirror(r)
    forkTo(r, 1)
    const received: any = { ...copyOf(last(r)), hash: 'h-1', extra: { deep: 1 } }
    replica.c.applyBatch(received)
    expect(replica.got[0]).toBe(received)
    expect(replica.got[0]).toMatchObject({ hash: 'h-1', extra: { deep: 1 } })
    nameStep(r, 'next')
    for (const b of r.got) expect('hash' in b).toBe(false)
  })

  it('26 [EP9] the reference applier replays a fork batch on a JSON copy of the wire form and gives the fork state; its inverse gives the state of before', () => {
    const r = rig('inverse')
    run(r, 2)
    addTodo(r, 'x')
    const before = wireOf(r.c)
    forkTo(r, 1)
    const b = copyOf(last(r))
    const after = wireOf(r.c)
    expect(fingerprint(applyPatches(copyOf(before), b.patches))).toBe(fingerprint(after))
    expect(fingerprint(applyPatches(copyOf(after), b.inverse))).toBe(fingerprint(before))
  })

  it('27 [EP15] a replica that stepped locally, and one that forked locally, refuse the next batch of the source (BATCH_GAP) and stay as they are', () => {
    const r = rig('listener')
    run(r, 2)
    const stepped: any = replicaOf(Board, r.c, 's')
    const forked: any = replicaOf(Board, r.c, 'f')
    stepped.transaction((root: any) => { root.name = 'local' })
    forked.fork(() => undefined, { step: 2 })
    expect(pair(forked)).toEqual([1, 2])
    nameStep(r, 'source')
    const next = copyOf(last(r))
    for (const replica of [stepped, forked]) {
      const before = JSON.stringify([replica.getHydration(), replica.batchId, replica.epoch])
      expectCode(() => replica.applyBatch(copyOf(next)), 'BATCH_GAP')
      expect(JSON.stringify([replica.getHydration(), replica.batchId, replica.epoch])).toBe(before)
    }
  })

  it('64 [AP1, AP4, EP9] applyPatches inside a fork: the patches are written and the fork batch carries their net change, with forkFrom and base; a refused list leaves the fork open, and what its caller wrote before it lands', () => {
    const r = rig('listener')
    run(r, 1)
    const twin: any = createContainer(Board, { hydration: copyOf(r.c.getHydration()), origin: 't' })
    const taken: any[] = []
    twin.subscribe((b: any) => taken.push(b))
    twin.transaction((root: any) => { root.name = 'twin'; root.todos.push(twin.create(Todo, todo('n'))) })
    const before = wireOf(r.c)
    r.c.fork(() => {
      r.root.tags.push('before')
      expectCode(() => r.c.applyPatches([{ op: 'replace', path: '/nope', value: 1 }]), 'BAD_PATCH')
      r.c.applyPatches(copyOf(taken[0].patches))
      expect(r.root.name).toBe('twin')
    }, { step: 7 })
    const b = last(r)
    expect(b).toMatchObject({ id: 7, epoch: 1, forkFrom: 7, base: { epoch: 0, id: 1 } })
    expect(r.root.name).toBe('twin')
    expect(r.root.tags.toArray()).toEqual(['x', 'y', 'before'])
    expect(r.root.todos.length).toBe(4)
    expectBatchReplays(before, wireOf(r.c), b.patches)
  })

  it('65 [EP14, L2-08] a fork batch at the number the replica has (a fork made at the tip), no onError, a listener that throws: applyBatch throws the listener error, not BAD_PATCH, the pair moved, and the listener reads the new pair and forkFrom on the replica', () => {
    const r = rig('listener')
    run(r, 3)
    const replica: any = replicaOf(Board, r.c, 'r')
    const boom = new Error('boom')
    let seen: any
    replica.subscribe(() => {
      seen = [replica.epoch, replica.batchId, replica.forkFrom]
      throw boom
    })
    r.c.fork(() => { r.root.name = 'x' }, { step: 3 })
    const thrown = thrownBy(() => replica.applyBatch(copyOf(last(r))))
    expect(thrown).toBe(boom)
    expect(seen).toEqual([1, 3, 3])
    expect([replica.epoch, replica.batchId]).toEqual([1, 3])
    expect(replica.forkFrom).toBe(3)
    expect(replica.root.name).toBe('x')
  })
})
