/**
 * The container adapter across a fork (spec of ravioli-next, TIME-TRAVEL-VIEWS.md, TV18; tests AF1 to AF6): the feed stands on a
 * pair (epoch, number) and takes a fork batch by its `base`. The world of adapter.test.ts. Written before any code: red until
 * Crafter has `fork` and the adapter has TV18. `fork` is read through `any`: it is not in Crafter's types yet.
 */
import { createContainer } from '@warfog/crafter'
import type { ReadonlyBatch } from '@warfog/crafter'
import { attachContainer } from '../src/adapters/container'
import type { ContainerFeed } from '../src/adapters/container'
import { chain, contentDiff, itemsOf, listOf, oracle, plainList, recSink, Root, rowOf, shape, unitInput } from './rig'
import type { RecSink } from './rig'
import { reportOf } from './bare'

function containerOf(units = 3): any {
  return createContainer(Root, {
    input: {
      units: Array.from({ length: units }, (_, i) => unitInput(i)),
      others: [], byKey: {}, byNum: {}, player: { level: 0 },
    } as any,
    origin: 'p',
  } as any)
}

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value))

interface Attached {
  c: any
  ad: ContainerFeed
  view: ReturnType<ContainerFeed['define']>
  sink: RecSink
  /** the names of the units the function of the chain was run on */
  ran: string[]
  /** while `false`, the batches are withheld from the adapter */
  give: boolean
}

/** An adapter on `c`, fed by `subscribe`, with one view of `units`, flushed once. */
function attach(c: any): Attached {
  const ad = attachContainer(c)
  const ran: string[] = []
  const sink = recSink()
  const a = { c, ad, sink, ran, give: true } as Attached
  c.subscribe((b: ReadonlyBatch) => { if (a.give) ad.feed(b) })
  a.view = ad.define(c.root.units, chain([shape((u: any) => { ran.push(u.name); return rowOf(u) })], listOf()), sink)
  ad.flush()
  ran.length = 0
  sink.calls.length = 0
  return a
}

/** A flush; returns the path of the view, and expects no fault. */
function flushed(a: Attached): string {
  const rep = a.ad.flush()
  expect(rep.faults).toEqual([])
  return reportOf(rep, a.view).path
}

/** The view, its sink and the recomputation agree with the container as it stands. */
function expectAt(a: Attached): void {
  expect(a.sink.errors).toEqual([])
  expect(a.view.state).toBe('live')
  const want = oracle(itemsOf(a.c, a.c.root.units), plainList())
  expect(contentDiff(a.view.content(), want)).toBeNull()
  expect(contentDiff(a.sink.content(), want)).toBeNull()
  expect(contentDiff(a.view.content(), a.ad.recompute(a.view))).toBeNull()
}

const setScore = (c: any, i: number, score: number): void => {
  c.transaction((r: any) => { r.units.at(i).score = score })
}

/** `n` steps, each flushed. */
function steps(a: Attached, n: number): void {
  for (let k = 1; k <= n; k++) {
    setScore(a.c, 0, 100 + k)
    a.ad.flush()
  }
  a.ran.length = 0
  a.sink.calls.length = 0
}

/** The state of the container as it stands, the score of one unit changed. */
function differing(c: any, i: number, score: number): any {
  const entry = copy(c.getHydration().state)
  entry.units.$list[i].value.score = score
  return entry
}

/** A fork that writes, as a jump does. */
const jump = (c: any, entry: any, step: number): void => {
  c.fork(() => { c.reconcile(entry) }, { step })
}

/** A fork that writes nothing. */
const fork = (c: any, step: number): void => {
  c.fork(() => undefined, { step })
}

/** The next step is fed on the delta path. */
function expectDeltaNext(a: Attached): void {
  setScore(a.c, 2, 555)
  expect(flushed(a)).toBe('delta')
  expectAt(a)
}

it('AF1 [TV18] a fork that writes nothing, from a lower step: idle, no function runs, the next step is delta', () => {
  const a = attach(containerOf())
  steps(a, 3)
  fork(a.c, 1)
  expect(flushed(a)).toBe('idle')
  expect(a.ran).toEqual([])
  expect(a.sink.calls).toEqual([])
  expectDeltaNext(a)
})

it('AF2 [TV18; DV24] a fork that writes, as a jump does: delta, the functions run for the item that differs alone', () => {
  const a = attach(containerOf())
  steps(a, 3)
  jump(a.c, differing(a.c, 1, 999), 0)
  expect(flushed(a)).toBe('delta')
  expect(a.ran).toEqual(['u1'])
  expectAt(a)
})

it('AF3 [TV18] a fork at the number the feed has, twice in a row: idle both times, the next step is delta', () => {
  const a = attach(containerOf())
  steps(a, 3)
  const n = a.c.batchId
  for (let time = 1; time <= 2; time++) {
    fork(a.c, n)
    expect(flushed(a)).toBe('idle')
    expect(a.ran).toEqual([])
    expect(a.sink.calls).toEqual([])
  }
  expectDeltaNext(a)
})

it.each<[string, (n: number) => number]>([
  ['below the number the feed has', () => 1],
  ['the number of the feed plus one', n => n + 1],
])('AF4 [TV18] judged by its base, never by its number: a step withheld, then a fork whose id is %s: build', (_what, step) => {
  const a = attach(containerOf())
  steps(a, 3)
  const n = a.c.batchId
  a.give = false
  setScore(a.c, 0, 777)
  a.give = true
  fork(a.c, step(n))
  expect(flushed(a)).toBe('build')
  expectAt(a)
  expectDeltaNext(a)
})

it('AF5 [TV18; EP14] a follower fed by applyBatch follows every step and fork with no build', () => {
  const a = attach(containerOf())
  const replica: any = createContainer(Root, { hydration: copy(a.c.getHydration()), origin: 'r' } as any)
  const b = attach(replica)
  const errors: unknown[] = []
  a.c.subscribe((batch: ReadonlyBatch) => {
    try { replica.applyBatch(copy(batch)) } catch (e) { errors.push(e) }
  })

  const paths: string[] = []
  const after = (): void => {
    flushed(a)
    paths.push(flushed(b))
    expect(errors).toEqual([])
    expectAt(a)
    expectAt(b)
    expect(contentDiff(a.view.content(), b.view.content())).toBeNull()
  }
  const stepTwice = (score: number): void => {
    setScore(a.c, 0, score)
    after()
    a.c.transaction((r: any) => { r.units.push(unitInput(score)) })
    after()
  }

  stepTwice(11)
  fork(a.c, 1)
  after()
  stepTwice(12)
  fork(a.c, a.c.batchId)
  after()
  jump(a.c, differing(a.c, 1, 999), 0)
  after()
  stepTwice(13)
  expect(paths).toHaveLength(9)
  expect(paths).not.toContain('build')
})

it('AF6 [TV18; AD3] a fork at the tip that writes one item, its batch never given: the next flush builds', () => {
  const a = attach(containerOf())
  steps(a, 3)
  a.give = false
  jump(a.c, differing(a.c, 1, 999), a.c.batchId)
  expect(flushed(a)).toBe('build')
  expectAt(a)
})
