/**
 * The container adapter (spec/VIEWS.md section 15, AD1 to AD4; section 19, lot L2b4): `define` by a live collection, the
 * position of the feed, a batch that is not the successor, a held step, the exit of the wait, a `feed` refused as
 * reentrant.
 */
import { createContainer, createFreeContainer } from '@warfog/crafter'
import type { Batch, Container, FreeContainer, ReadonlyBatch } from '@warfog/crafter'
import { attachContainer } from '../src/adapters/container'
import type { ContainerFeed, ContainerSurface } from '../src/adapters/container'
import type { FeedBatch, FlushReport, Sink } from '../src/core'
import {
  chain, contentDiff, countOf, expectCoherent, itemsOf, listOf, oracle, plainList, recSink, Root, rowOf, shape, thrown,
  Unit, unitInput, world,
} from './rig'
import type { RecSink, World } from './rig'
import { kindOf, reportOf } from './bare'

/** A container with `units` units and `others` others, with no adapter on it. */
function containerOf(units = 3, others = 2): any {
  return createContainer(Root, {
    input: {
      units: Array.from({ length: units }, (_, i) => unitInput(i)),
      others: Array.from({ length: others }, (_, i) => unitInput(20 + i)),
      byKey: {}, byNum: {}, player: { level: 0 },
    } as any,
    origin: 'p',
  } as any)
}

interface Attached {
  c: any
  ad: ContainerFeed
  define(source?: 'units' | 'others'): { view: ReturnType<ContainerFeed['define']>; sink: RecSink }
}

/** An adapter on `c`, fed by `subscribe`. */
function attach(c: any, after?: (ad: ContainerFeed, b: ReadonlyBatch) => void): Attached {
  const ad = attachContainer(c)
  c.subscribe((b: ReadonlyBatch) => { ad.feed(b); after?.(ad, b) })
  return {
    c, ad,
    define: (source = 'units') => {
      const sink = recSink()
      return { view: ad.define(c.root[source], plainList(), sink), sink }
    },
  }
}

const setScore = (c: any, source: 'units' | 'others', i: number, score: number): void => {
  c.transaction((r: any) => { r[source].at(i).score = score })
}

/** The projection, its mirror and the recomputation agree with the container as it stands now. */
function expectAt(c: any, ad: ContainerFeed, d: { view: any; sink: RecSink }, source: 'units' | 'others' = 'units'): void {
  expect(d.sink.errors).toEqual([])
  expect(d.view.state).toBe('live')
  const want = oracle(itemsOf(c, c.root[source]), plainList())
  expect(contentDiff(d.view.content(), want)).toBeNull()
  expect(contentDiff(d.sink.content(), want)).toBeNull()
  expect(contentDiff(d.view.content(), ad.recompute(d.view))).toBeNull()
}

const calls = (d: { sink: RecSink }): string[] => d.sink.calls.map(c => c.kind)

describe('AD1: define by a live collection', () => {
  it('AD1 RP4 with a name and without one', () => {
    const { define, c, ad } = attach(containerOf())
    const named = ad.define(c.root.units, plainList(), recSink(), undefined, 'team')
    expect(named.name).toBe('team')
    expect(define().view.name).toBe('/units#1')
    expect(named.path).toBe('/units')
  })

  it.each([
    ['a plain object', {}],
    ['an array', []],
    ['a number', 3],
  ])('AD1 %s is bad-source and nothing is registered', (_n, bad) => {
    const { ad } = attach(containerOf())
    expect(kindOf(() => ad.define(bad as any, plainList(), recSink()))).toBe('bad-source')
    expect(ad.flush().projections).toEqual([])
  })

  it('AD3 the snapshot is taken right before the flush, not at define', () => {
    const { c, ad, define } = attach(containerOf())
    const d = define()
    expect(ad.engine.sourceState('/units')).toBe('unloaded')
    expect(reportOf(ad.flush(), d.view).path).toBe('build')
    expect(calls(d)).toEqual(['assign'])
    expectAt(c, ad, d)
  })

  it('AD2 SR7 an item moved in from a collection no projection reads is resolved from the container', () => {
    const { c, ad, define } = attach(containerOf())
    const d = define()
    ad.flush()
    d.sink.calls.length = 0
    c.transaction((r: any) => { const [u] = r.others.splice(0, 1); r.units.push(u) })
    expect(ad.engine.sourceState('/units')).toBe('present')
    const rep = ad.flush()
    expect(rep.faults).toEqual([])
    expect(reportOf(rep, d.view).path).toBe('delta')
    expectAt(c, ad, d)
  })

  it('AD1 FD5 a collection moved to another path leaves the projection lost; one defined at the new place is built', () => {
    const c = containerOf()
    const { ad } = attach(c)
    c.transaction((r: any) => { r.units.at(0).subs.push({ n: 1 }) })
    const sink = recSink()
    const moved = ad.define(c.root.units.at(0).subs, chain([shape((l: any) => ({ n: l.n }))], listOf()), sink)
    ad.flush()
    sink.calls.length = 0
    c.transaction((r: any) => { const [u] = r.units.splice(0, 1); r.others.push(u) })
    const rep = ad.flush()
    expect(reportOf(rep, moved).path).toBe('lost')
    expect(sink.calls).toEqual([])
    const again = ad.define(c.root.others.at(2).subs, chain([shape((l: any) => ({ n: l.n }))], listOf()), recSink())
    ad.flush()
    expect(again.state).toBe('live')
    expect((again.content() as any).entries.map((e: any) => e.row)).toEqual([{ n: 1 }])
  })

  it('AD3 LC6 reset() called by the owner reloads by path', () => {
    const { c, ad, define } = attach(containerOf())
    const d = define()
    ad.flush()
    d.sink.calls.length = 0
    ad.reset()
    expect(reportOf(ad.flush(), d.view).path).toBe('build')
    expect(calls(d)).toEqual(['assign'])
    expectAt(c, ad, d)
  })

  it('AD4 nothing is tracked: an autorun that flushes is not woken by what the flush or a function read', () => {
    const c = containerOf()
    const { ad } = attach(c)
    ad.define(c.root.units, chain([shape((u: any) => ({ n: u.score + c.root.player.level }))], listOf()), recSink())
    let runs = 0
    c.autorun(() => { runs++; ad.flush() })
    expect(runs).toBe(1)
    c.transaction((r: any) => { r.player.level = 5 })
    c.transaction((r: any) => { r.units.at(0).score = 77 })
    expect(runs).toBe(1)
  })

  it('AD1 by types: a Batch is a FeedBatch; a Container and a FreeContainer are surfaces', () => {
    const batch = (b: Batch): FeedBatch => b
    const surface = (x: Container<any>): ContainerSurface => x
    const free = (x: FreeContainer<{ units: unknown[] }>): ContainerSurface => x
    expect([typeof batch, typeof surface, typeof free]).toEqual(['function', 'function', 'function'])
    const owner = createFreeContainer({ input: { units: [] } })
    expect(free(owner.container as any).batchId).toBe(0)
  })

  it('AD1 an object that holds the four members only is a surface', () => {
    const c = containerOf()
    const facade: ContainerSurface = {
      get batchId() { return c.batchId },
      get epoch() { return c.epoch },
      getHydration: () => c.getHydration(),
      untracked: fn => c.untracked(fn),
    }
    const ad = attachContainer(facade)
    c.subscribe((b: ReadonlyBatch) => ad.feed(b))
    const d = { sink: recSink() } as { view: any; sink: RecSink }
    d.view = ad.define(c.root.units, plainList(), d.sink)
    ad.flush()
    setScore(c, 'units', 1, 5)
    expect(reportOf(ad.flush(), d.view).path).toBe('delta')
    expectAt(c, ad, d)
  })

  it('SR4 a replica that is given the very batch objects after the engine froze them applies them', () => {
    const c = containerOf()
    const replica: any = createContainer(Root, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' } as any)
    const { ad, define } = attach(c)
    define()
    ad.flush()
    c.subscribe((b: ReadonlyBatch) => replica.applyBatch(b))
    c.transaction((r: any) => { r.units.push(unitInput(9)); r.units.at(0).sub.n = 8 })
    ad.flush()
    c.transaction((r: any) => { r.units.at(3).score = 4; r.units.move(0, 2) })
    ad.flush()
    expect(replica.getSnapshot()).toEqual(c.getSnapshot())
  })
})

describe('AD2: a batch that is not the successor', () => {
  /** A world fed by hand, projections on `units` and `others`, built. */
  function handFed(): { w: World; a: any; b: any } {
    const w = world({ units: 4, autoFeed: false })
    w.step((r, mk) => { r.others.push(mk({ score: 1 }, 30)) })
    w.feedPending()
    const a = w.define(plainList())
    const b = w.define(plainList(), { source: r => r.others })
    w.flush()
    a.sink.calls.length = 0
    b.sink.calls.length = 0
    return { w, a, b }
  }
  /** Both rebuilt by `assign`, equal to the container. */
  function expectRebuilt(w: World, rep: FlushReport, a: any, b: any): void {
    expect(rep.faults).toEqual([])
    for (const d of [a, b]) {
      expect(reportOf(rep, d.view).path).toBe('build')
      expect(calls(d)).toEqual(['assign'])
      expectCoherent(w, d)
    }
    expect(contentDiff(a.view.content(), oracle(itemsOf(w.c, w.root.units), plainList()))).toBeNull()
    expect(contentDiff(b.view.content(), oracle(itemsOf(w.c, w.root.others), plainList()))).toBeNull()
  }

  it('AD2 J1 reset() takes the container\'s number: a batch not given, the flush builds, the next is the successor', () => {
    const { w, a, b } = handFed()
    w.step(r => { r.units.at(0).score = 111 })
    w.engine.reset()
    expectRebuilt(w, w.flush(), a, b)
    a.sink.calls.length = 0
    w.step(r => { r.units.at(1).score = 222 })
    w.engine.feed(w.batches[w.batches.length - 1])
    expect(reportOf(w.flush(), a.view).path).toBe('delta')
    expect(calls(a)).toEqual(['patch'])
    expectCoherent(w, a)
  })

  it('AD2 J1 a batch never given and none after it is not seen: idle, the content of before', () => {
    const { w, a } = handFed()
    w.step(r => { r.units.at(0).score = 111 })
    const rep = w.flush()
    expect(reportOf(rep, a.view).path).toBe('idle')
    expect(a.sink.calls).toEqual([])
    expect((a.view.content() as any).entries[0].row.score).toBe(10)
  })

  it('AD2 a number skipped: not applied, reset at once, every projection built again by assign', () => {
    const { w, a, b } = handFed()
    w.step(r => { r.units.at(0).score = 111 })
    w.step(r => { r.units.at(1).score = 222 })
    w.engine.feed(w.batches[w.batches.length - 1])
    expect([w.engine.engine.sourceState('/units'), w.engine.engine.sourceState('/others')]).toEqual(['unloaded', 'unloaded'])
    expect([a.view.state, b.view.state]).toEqual(['invalid', 'invalid'])
    expectRebuilt(w, w.flush(), a, b)
  })

  it('AD2 a number given twice: not applied, reset, every projection built again, no fault', () => {
    const { w, a, b } = handFed()
    w.step((r, mk) => { r.units.push(mk({}, 40)) })
    const batch = w.batches[w.batches.length - 1]
    w.engine.feed(batch)
    w.flush()
    a.sink.calls.length = 0
    b.sink.calls.length = 0
    w.engine.feed(batch)
    expect(w.engine.engine.sourceState('/units')).toBe('unloaded')
    expectRebuilt(w, w.flush(), a, b)
  })

  it('AD2 the adapter takes the number of the batch: the one after it is fed as a successor', () => {
    const { w, a, b } = handFed()
    w.step(r => { r.units.at(0).score = 111 })
    w.step(r => { r.units.at(1).score = 222 })
    w.engine.feed(w.batches[w.batches.length - 1])
    expectRebuilt(w, w.flush(), a, b)
    a.sink.calls.length = 0
    w.step(r => { r.units.at(2).score = 333 })
    w.engine.feed(w.batches[w.batches.length - 1])
    expect(reportOf(w.flush(), a.view).path).toBe('delta')
    expect(calls(a)).toEqual(['patch'])
    expectCoherent(w, a)
  })

  it('AD2 AD3 a skip while the container stands further on: the sources wait, then are built', () => {
    const { w, a, b } = handFed()
    w.step(r => { r.units.at(0).score = 111 })
    w.step(r => { r.units.at(1).score = 222 })
    w.step(r => { r.units.at(2).score = 333 })
    const [second, third] = w.batches.slice(-2)
    w.engine.feed(second)
    const waiting = w.flush()
    expect(reportOf(waiting, a.view).path).toBe('wait')
    expect([...waiting.stale].sort()).toEqual(['/others', '/units'])
    expect(a.sink.calls).toEqual([])
    w.engine.feed(third)
    expectRebuilt(w, w.flush(), a, b)
  })

  it('AD2 a batch of another epoch is no successor: it is not applied', () => {
    const { w, a, b } = handFed()
    const id = w.idOfUnit(0)
    w.engine.feed({
      id: w.c.batchId + 1, epoch: 7, origin: 'x',
      patches: [{ op: 'replace', path: `/units/${id}/score`, value: 999 }],
    } as any)
    expect(w.engine.engine.sourceState('/units')).toBe('unloaded')
    // the number taken is above the container's: the wait has its exit in the same flush (AD3)
    expectRebuilt(w, w.flush(), a, b)
    expect((a.view.content() as any).entries[0].row.score).toBe(10)
  })
})

describe('AD3: a held step', () => {
  it('AD3 a flush while a step is held: a new source waits, no error, the loaded ones are served', () => {
    const c = containerOf()
    const { ad, define } = attach(c)
    const loaded = define()
    ad.flush()
    c.hold((r: any) => { r.units.at(0).score = 111 })
    const late = define('others')
    const rep = ad.flush()
    expect(rep.faults).toEqual([])
    expect(reportOf(rep, late.view).path).toBe('wait')
    expect(rep.stale).toEqual(['/others'])
    expect(reportOf(rep, loaded.view).path).toBe('idle')
    expect((loaded.view.content() as any).entries[0].row.score).toBe(10)
    c.held.release()
    const after = ad.flush()
    expect(reportOf(after, late.view).path).toBe('build')
    expect(reportOf(after, loaded.view).path).toBe('delta')
    expectAt(c, ad, late, 'others')
    expectAt(c, ad, loaded)
  })

  it('AD3 a release of two batches with a flush after the first: no snapshot there, the source built after the second', () => {
    const c = containerOf()
    let armed = false
    const during: FlushReport[] = []
    const { ad, define } = attach(c, a => { if (armed) { armed = false; during.push(a.flush()) } })
    const loaded = define()
    ad.flush()
    c.hold((r: any) => { r.units.at(0).score = 111 })
    c.transaction((r: any) => { r.others.at(0).score = 222 })
    const late = define('others')
    armed = true
    c.held.release()
    expect(during).toHaveLength(1)
    expect(reportOf(during[0], late.view).path).toBe('wait')
    expect(during[0].stale).toEqual(['/others'])
    expect(reportOf(during[0], loaded.view).path).toBe('delta')
    expect(late.sink.calls).toEqual([])
    expect(reportOf(ad.flush(), late.view).path).toBe('build')
    expectAt(c, ad, late, 'others')
    expectAt(c, ad, loaded)
  })

  it('AD3 FD6 a held step that is undone feeds nothing, and the next step is fed as the successor', () => {
    const c = containerOf()
    const fed: ReadonlyBatch[] = []
    const { ad, define } = attach(c, (_a, b) => { fed.push(b) })
    const d = define()
    ad.flush()
    d.sink.calls.length = 0
    c.hold((r: any) => { r.units.at(0).score = 111 })
    expect(c.held.undo()).toBe(true)
    expect(fed).toEqual([])
    expect(reportOf(ad.flush(), d.view).path).toBe('idle')
    setScore(c, 'units', 1, 222)
    expect(fed).toHaveLength(1)
    expect(reportOf(ad.flush(), d.view).path).toBe('delta')
    expect(calls(d)).toEqual(['patch'])
    expectAt(c, ad, d)
  })
})

describe('AD3: attached while a step is held, and the exit of the wait', () => {
  const heldContainer = (): any => {
    const c = containerOf()
    c.hold((r: any) => { r.units.at(0).score = 111 })
    return c
  }

  it('AD3 a flush while the step is held: STEP_HELD is read as wait, no error', () => {
    const c = heldContainer()
    const { ad, define } = attach(c)
    const d = define()
    let rep: FlushReport | undefined
    expect(thrown(() => { rep = ad.flush() })).toBeUndefined()
    expect(reportOf(rep!, d.view).path).toBe('wait')
    expect(rep!.stale).toEqual(['/units'])
  })

  it('AD3 the step undone and no batch after: the next flush loads and builds', () => {
    const c = heldContainer()
    const { ad, define } = attach(c)
    const d = define()
    expect(c.held.undo()).toBe(true)
    const rep = ad.flush()
    expect(reportOf(rep, d.view).path).toBe('build')
    expect(rep.stale).toEqual([])
    expectAt(c, ad, d)
  })

  it('AD3 after the undo the adapter stands at the number of the container: the next step is a successor', () => {
    const c = heldContainer()
    const { ad, define } = attach(c)
    const d = define()
    c.held.undo()
    ad.flush()
    d.sink.calls.length = 0
    setScore(c, 'units', 1, 222)
    expect(reportOf(ad.flush(), d.view).path).toBe('delta')
    expectAt(c, ad, d)
  })

  it('AD3 the step released: the flush after its batch builds', () => {
    const c = heldContainer()
    const { ad, define } = attach(c)
    const d = define()
    c.held.release()
    expect(reportOf(ad.flush(), d.view).path).toBe('build')
    expectAt(c, ad, d)
  })

  it('AD3 J2 attached during the hold with a listener already there: the batch is received, the next flush builds once', () => {
    const c = containerOf()
    c.subscribe(() => undefined)
    c.hold((r: any) => { r.units.at(0).score = 111 })
    const received: ReadonlyBatch[] = []
    const { ad, define } = attach(c, (_a, b) => { received.push(b) })
    const d = define()
    c.held.release()
    expect(received).toHaveLength(1)
    const rep = ad.flush()
    expect(reportOf(rep, d.view).path).toBe('build')
    expect(rep.faults).toEqual([])
    expect(calls(d)).toEqual(['assign'])
    expectAt(c, ad, d)
  })

  it('AD3 a container whose number is below the adapter\'s: reset, its number is taken, the same flush builds', () => {
    const c = containerOf()
    let back = 0
    const ad = attachContainer({
      get batchId() { return c.batchId - back },
      get epoch() { return c.epoch },
      getHydration: () => c.getHydration(),
      untracked: fn => c.untracked(fn),
    })
    c.subscribe((b: ReadonlyBatch) => ad.feed(b))
    const d = { sink: recSink() } as { view: any; sink: RecSink }
    d.view = ad.define(c.root.units, plainList(), d.sink)
    setScore(c, 'units', 0, 111)
    ad.flush()
    d.sink.calls.length = 0
    back = 1
    const rep = ad.flush()
    expect(reportOf(rep, d.view).path).toBe('build')
    expect(calls(d)).toEqual(['assign'])
    expectAt(c, ad, d)
  })

  it('AD3 any other error of getHydration is let through', () => {
    const c = containerOf()
    const boom = new Error('boom')
    const ad = attachContainer({
      get batchId() { return c.batchId },
      get epoch() { return c.epoch },
      getHydration: () => { throw boom },
      untracked: fn => c.untracked(fn),
    })
    ad.define(c.root.units, chain([], countOf), recSink())
    expect(thrown(() => ad.flush())).toBe(boom)
  })
})

describe('AD2 FL6: a feed refused as reentrant does not move the position of the feed', () => {
  /**
   * A projection whose sink writes into the container at its first call, inside the flush: each of the `writes` batches
   * is refused.
   */
  function refused(writes = 1) {
    const w = world({ units: 4, autoFeed: false })
    const errors: unknown[] = []
    w.c.subscribe(b => { try { w.engine.feed(b) } catch (e) { errors.push(e) } })
    const inner = recSink()
    let armed = true
    const sink: Sink = {
      assign: (s, date) => {
        inner.assign(s, date)
        if (armed) {
          armed = false
          for (let i = 0; i < writes; i++) setScore(w.c, 'units', i, 111 * (i + 1))
        }
      },
      patch: (p, date) => inner.patch(p, date),
    }
    const view = w.engine.define(w.root.units, chain([shape(rowOf)], listOf()), sink)
    w.flush()
    expect(errors.map(e => kindOf(() => { throw e }))).toEqual(Array(writes).fill('reentrant'))
    errors.length = 0
    return { w, view, inner, errors }
  }
  const expectCaughtUp = (w: World, view: any, inner: RecSink): void => {
    const want = oracle(itemsOf(w.c, w.root.units), plainList())
    expect(view.state).toBe('live')
    expect(inner.errors).toEqual([])
    expect(contentDiff(view.content(), want)).toBeNull()
    expect(contentDiff(inner.content(), want)).toBeNull()
  }

  it('AD2 J1 the refused batch and nothing after: the next flush builds from the container, then idle', () => {
    const { w, view, inner } = refused()
    inner.calls.length = 0
    const rep = w.flush()
    expect(reportOf(rep, view).path).toBe('build')
    expect(rep.faults).toEqual([])
    expect(rep.stale).toEqual([])
    expect(inner.calls.map(c => c.kind)).toEqual(['assign'])
    expectCaughtUp(w, view, inner)
    expect(reportOf(w.flush(), view).path).toBe('idle')
  })

  it('AD2 the refused batch given again is the successor still: the delta path', () => {
    const { w, view, inner, errors } = refused()
    w.engine.feed(w.batches[w.batches.length - 1])
    expect(errors).toEqual([])
    expect(reportOf(w.flush(), view).path).toBe('delta')
    expectCaughtUp(w, view, inner)
  })

  // J1, review L1 (two refused batches): neither can be taken alone, the copy would then miss the other
  it('AD2 J1 two refused batches, the first given again: not the delta path, the next flush builds', () => {
    const { w, view, inner, errors } = refused(2)
    inner.calls.length = 0
    w.engine.feed(w.batches[w.batches.length - 2])
    expect(errors).toEqual([])
    expect(w.engine.engine.sourceState('/units')).toBe('unloaded')
    const rep = w.flush()
    expect(rep.faults).toEqual([])
    expect(reportOf(rep, view).path).toBe('build')
    expect(inner.calls.map(c => c.kind)).toEqual(['assign'])
    expectCaughtUp(w, view, inner)
  })

  // J4, review L1 of the J4 look (a refused reset counts as refused)
  it('AD2 J4 a skipping batch whose reset is refused, then an earlier one: its number is taken, the flush builds', () => {
    const w = world({ units: 4, autoFeed: false })
    const errors: unknown[] = []
    const inner = recSink()
    let armed = true
    const sink: Sink = {
      assign: (s, date) => {
        inner.assign(s, date)
        if (!armed) return
        armed = false
        for (let i = 0; i < 3; i++) setScore(w.c, 'units', i, 111 * (i + 1))
        // the third batch: it skips two, so a reset is needed
        try { w.engine.feed(w.batches[2]) } catch (e) { errors.push(e) }
      },
      patch: (p, date) => inner.patch(p, date),
    }
    const view = w.engine.define(w.root.units, chain([shape(rowOf)], listOf()), sink)
    w.flush()
    expect(errors.map(e => kindOf(() => { throw e }))).toEqual(['reentrant'])
    inner.calls.length = 0
    // the second batch: earlier than the refused one, no successor either
    w.engine.feed(w.batches[1])
    expect(w.engine.engine.sourceState('/units')).toBe('unloaded')
    const rep = w.flush()
    expect(rep.faults).toEqual([])
    expect(rep.stale).toEqual([])
    expect(reportOf(rep, view).path).toBe('build')
    expect(inner.calls.map(c => c.kind)).toEqual(['assign'])
    expectCaughtUp(w, view, inner)
    // the number taken is the container's: the next batch is its successor
    setScore(w.c, 'units', 3, 444)
    w.engine.feed(w.batches[3])
    expect(reportOf(w.flush(), view).path).toBe('delta')
    expectCaughtUp(w, view, inner)
  })

  it('AD2 the next batch is then not a successor: the next flush catches the missed one up', () => {
    const { w, view, inner, errors } = refused()
    setScore(w.c, 'units', 1, 222)
    expect(errors).toEqual([])
    const rep = w.flush()
    expect(rep.faults).toEqual([])
    expectCaughtUp(w, view, inner)
  })
})
