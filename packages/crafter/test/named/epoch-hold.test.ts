/**
 * A held step and the fork (spec/API.md, choice 71 as lot 2 reads it: EP21). The numbers are those of "Tests to write" of
 * choice 71. Public API only, through `any`. Written before the code: red until `fork` exists.
 */
import { copyOf, expectCode } from './fixtures'
import { forkTo, fromHydration, last, LISTENING, MODES3, nameStep, pair, rig, run } from './epoch-rig'

describe('a held step and the fork (choice 71, EP21)', () => {
  describe.each(LISTENING)('[%s]', mode => {
    it('43 [EP21] hold after a fork to k: held.id is k + 1; undo gives back (epoch, k), forkFrom unmoved; no listener ever received the batch; the next step is (epoch, k + 1) and a replica applies it', () => {
      const r = rig(mode)
      run(r, 3)
      forkTo(r, 1)
      const replica = fromHydration(r.c.getHydration(), mode, 'r')
      const seen = r.got.length
      r.c.hold(() => { r.root.name = 'held' })
      expect(r.c.held.id).toBe(2)
      expect(r.c.held.undo()).toBe(true)
      expect(pair(r.c)).toEqual([1, 1])
      expect(r.c.forkFrom).toBe(1)
      expect(r.got).toHaveLength(seen)
      nameStep(r, 'next')
      expect(pair(r.c)).toEqual([1, 2])
      replica.c.applyBatch(copyOf(last(r)))
      expect(replica.c.getHydration()).toEqual(r.c.getHydration())
    })
  })

  describe.each(MODES3)('[%s]', mode => {
    it('44 [EP21, HS10] release in epoch 1: the batch carries the epoch; the twin that used transaction is the oracle', () => {
      const h = rig(mode)
      const p = rig(mode)
      for (const x of [h, p]) { run(x, 3); forkTo(x, 1) }
      h.c.hold(() => { h.root.name = 'held'; h.root.tags.push('z') })
      p.c.transaction(() => { p.root.name = 'held'; p.root.tags.push('z') })
      h.c.held.release()
      expect(last(h)).toEqual(last(p))
      expect(last(h).epoch).toBe(1)
      expect(h.got).toEqual(p.got)
      expect(h.c.getSnapshot()).toEqual(p.c.getSnapshot())
      expect(pair(h.c)).toEqual(pair(p.c))
    })
  })

  it('45 [EP21, HS8] a fork batch applied while a step is held (made by hand, its base the pair of the held step): applied, the undo closed; at the release the held batch, then the fork batch', () => {
    const r = rig('listener')
    run(r, 2)
    forkTo(r, 1)
    r.got.length = 0
    r.c.hold(() => { r.root.name = 'held' })
    const held = r.c.held
    expect(pair(r.c)).toEqual([1, 2])
    const far: any = {
      id: 5, epoch: 2, forkFrom: 5, base: { epoch: 1, id: 2 }, origin: 'x',
      patches: [{ op: 'replace', path: '/name', value: 'far' }],
    }
    r.c.applyBatch(far)
    expect(pair(r.c)).toEqual([2, 5])
    expect(r.c.forkFrom).toBe(5)
    expect(r.root.name).toBe('far')
    expect(held.undoable).toBe(false)
    expect(held.undo()).toBe(false)
    expect(r.got).toHaveLength(0)
    held.release()
    expect(r.got).toHaveLength(2)
    expect(r.got[0]).toMatchObject({ id: 2, epoch: 1 })
    expect(r.got[1]).toBe(far)
  })

  it('46 [EP21, HS9 b] in epoch 1: a listener that comes back after a number nobody listened to receives no batch from before that number', () => {
    const r = rig('none')
    run(r, 2)
    r.c.fork(() => undefined, { step: 1 })
    const first: any[] = []
    const off = r.c.subscribe((b: any) => first.push(b))
    r.c.hold(() => { r.root.name = 'held' })
    off()
    nameStep(r, 'unheard')
    const got: any[] = []
    r.c.subscribe((b: any) => got.push(b))
    r.c.held.release()
    expect(got).toEqual([])
    expect(pair(r.c)).toEqual([1, 3])
  })

  it('46b [EP21, HS9 b on pairs] the number nobody listened to is that of a fork batch at the number of the held step: the batch from before it is dropped all the same', () => {
    const r = rig('none')
    run(r, 2)
    r.c.fork(() => undefined, { step: 1 })
    const off = r.c.subscribe(() => undefined)
    r.c.hold(() => { r.root.name = 'held' })
    off()
    r.c.applyBatch({ id: 2, epoch: 2, forkFrom: 2, base: { epoch: 1, id: 2 }, origin: 'x', patches: [] })
    expect(pair(r.c)).toEqual([2, 2])
    const got: any[] = []
    r.c.subscribe((b: any) => got.push(b))
    r.c.held.release()
    expect(got).toEqual([])
    expectCode(() => r.c.applyBatch({ id: 2, epoch: 2, origin: 'x', patches: [] }), 'BATCH_GAP')
  })
})
