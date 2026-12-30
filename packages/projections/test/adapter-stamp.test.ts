/**
 * The container adapter on a root model beside a stamp (spec of ravioli-next, TIME-TRAVEL-VIEWS.md, TV25 and TV26; tests AS1 to
 * AS3). The world of adapter.test.ts and adapter-fork.test.ts, the container declared as Ravioli's root model will be:
 * `{ model, stamp }`, the view on a list under `root.model`. Pins, expected green before any code of lot 3 and after.
 */
import { createContainer, frozen, model } from '@warfog/crafter'
import type { ReadonlyBatch } from '@warfog/crafter'
import { attachContainer } from '../src/adapters/container'
import type { ContainerFeed } from '../src/adapters/container'
import { chain, contentDiff, itemsOf, listOf, oracle, plainList, recSink, Root, rowOf, shape, unitInput } from './rig'
import type { RecSink } from './rig'
import { reportOf } from './bare'

const Wrapped = model('Root', { model: Root, stamp: frozen({ step: 0 }) })

function containerOf(units = 3): any {
  return createContainer(Wrapped, {
    input: {
      model: {
        units: Array.from({ length: units }, (_, i) => unitInput(i)),
        others: [], byKey: {}, byNum: {}, player: { level: 0 },
      },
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

/** An adapter on `c`, fed by `subscribe`, with one view of `model.units`, flushed once. */
function attach(c: any): Attached {
  const ad = attachContainer(c)
  const ran: string[] = []
  const sink = recSink()
  const a = { c, ad, sink, ran, give: true } as Attached
  c.subscribe((b: ReadonlyBatch) => { if (a.give) ad.feed(b) })
  a.view = ad.define(c.root.model.units, chain([shape((u: any) => { ran.push(u.name); return rowOf(u) })], listOf()), sink)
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
  const want = oracle(itemsOf(a.c, a.c.root.model.units), plainList())
  expect(contentDiff(a.view.content(), want)).toBeNull()
  expect(contentDiff(a.sink.content(), want)).toBeNull()
  expect(contentDiff(a.view.content(), a.ad.recompute(a.view))).toBeNull()
}

const stamp = (c: any, step: number): void => {
  c.transaction((r: any) => { r.stamp = { step } })
}
const setScore = (c: any, i: number, score: number): void => {
  c.transaction((r: any) => { r.model.units.at(i).score = score })
}
const both = (c: any, i: number, score: number, step: number): void => {
  c.transaction((r: any) => { r.model.units.at(i).score = score; r.stamp = { step } })
}

it('AS1 [TV26] a step that writes the stamp alone: idle, no function runs; with one item too: delta, that item alone', () => {
  const a = attach(containerOf())
  stamp(a.c, 1)
  expect(flushed(a)).toBe('idle')
  expect(a.ran).toEqual([])
  expect(a.sink.calls).toEqual([])

  both(a.c, 1, 999, 2)
  expect(flushed(a)).toBe('delta')
  expect(a.ran).toEqual(['u1'])
  expectAt(a)
})

// a pin, green before the code of lot 3 and after
it('AS1 [TV26; TL37] a stamp that holds fields not known: idle, no function runs; with one item too: that item alone', () => {
  const open = (step: number): any => ({ step, extra: { deep: [1] }, on: { more: 'x' } })
  const a = attach(containerOf())
  const twin = attach(containerOf())

  a.c.transaction((r: any) => { r.stamp = open(1) })
  expect(flushed(a)).toBe('idle')
  expect(a.ran).toEqual([])
  expect(a.sink.calls).toEqual([])
  // the content is the one before the step: that of a world made alike that has not stepped
  expect(contentDiff(a.view.content(), twin.view.content())).toBeNull()

  a.c.transaction((r: any) => { r.model.units.at(1).score = 999; r.stamp = open(2) })
  expect(flushed(a)).toBe('delta')
  expect(a.ran).toEqual(['u1'])
  expectAt(a)

  stamp(twin.c, 1)
  flushed(twin)
  both(twin.c, 1, 999, 2)
  flushed(twin)
  expect(contentDiff(a.view.content(), twin.view.content())).toBeNull()
})

it('AS2 [TV26; TV18] a fork that writes the stamp alone, below the number and at it: idle, no function runs; the next step is delta', () => {
  const a = attach(containerOf())
  for (let k = 1; k <= 3; k++) {
    both(a.c, 0, 100 + k, k)
    a.ad.flush()
  }
  a.ran.length = 0
  a.sink.calls.length = 0

  const fork = (step: number): void => {
    a.c.fork((r: any) => { r.stamp = { step } }, { step })
  }
  // the number is read at each turn: after the first fork the container stands on 1
  for (const target of [() => 1, () => a.c.batchId]) {
    fork(target())
    expect(flushed(a)).toBe('idle')
    expect(a.ran).toEqual([])
    expect(a.sink.calls).toEqual([])
  }
  setScore(a.c, 2, 555)
  expect(flushed(a)).toBe('delta')
  expectAt(a)
})

it('AS3 [TV25; AD3] a source loaded from under /model: a batch withheld builds; a follower ends with the same content', () => {
  const a = attach(containerOf())
  a.give = false
  setScore(a.c, 0, 777)
  a.give = true
  setScore(a.c, 1, 888)
  expect(flushed(a)).toBe('build')
  expectAt(a)

  const replica: any = createContainer(Wrapped, { hydration: copy(a.c.getHydration()), origin: 'r' } as any)
  const b = attach(replica)
  const errors: unknown[] = []
  a.c.subscribe((batch: ReadonlyBatch) => {
    try { replica.applyBatch(copy(batch)) } catch (e) { errors.push(e) }
  })
  const after = (): void => {
    flushed(a)
    flushed(b)
    expect(errors).toEqual([])
    expectAt(a)
    expectAt(b)
    expect(contentDiff(a.view.content(), b.view.content())).toBeNull()
  }
  stamp(a.c, 9)
  after()
  setScore(a.c, 2, 321)
  after()
  both(a.c, 0, 654, 10)
  after()
})
