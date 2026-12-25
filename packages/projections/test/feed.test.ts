/**
 * FD0 to FD6 (spec/VIEWS.md section 9; section 19, lot L2b4): what a batch of a container marks dirty, and what a flush
 * does with it. Everything here goes through the container adapter; the copy alone is `copy.test.ts`'s.
 */
import { attachContainer } from '../src/adapters/container'
import type { FlushReport } from '../src/core'
import { createContainer } from '@warfog/crafter'
import {
  chain, contentDiff, expectCoherent, idOf, keysOf, Leaf, listOf, names, plainList, recSink, Root, shape, thrown, Unit,
  unitInput, world,
} from './rig'
import type { Defined, World } from './rig'
import { abc, bare, expectBare, feed, listWire, on, reportOf, unit } from './bare'

const wide = (u: any) => ({ name: u.name, score: u.score, n: u.sub.n, len: u.subs.length })
const wideList = chain([shape(wide)], listOf())

function setup(units = 6): { w: World; d: Defined } {
  const w = world({ units })
  const d = w.define(wideList)
  w.flush()
  d.sink.calls.length = 0
  return { w, d }
}
const entry = (rep: FlushReport, d: Defined): any => reportOf(rep, d.view)
const rows = (d: Defined): any[] => (d.view.content() as any).entries.map((x: any) => x.row)

describe('FD3: the table, one row at a time', () => {
  it('FD3 a leaf of an item: the item is dirty, nothing else is derived', () => {
    const { w, d } = setup()
    expect(entry(w.go(r => { r.units.at(2).score = 5 }), d)).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
    expectCoherent(w, d)
  })

  it('FD3 a leaf under a nested model: the item is dirty', () => {
    const { w, d } = setup()
    expect(entry(w.go(r => { r.units.at(2).sub.n = 99 }), d)).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
    expect(rows(d)[2].n).toBe(99)
  })

  it('FD3 an add under a nested list: the item is dirty', () => {
    const { w, d } = setup()
    const rep = w.go(r => { r.units.at(1).subs.push(w.c.create(Leaf, { n: 4 })) })
    expect(entry(rep, d)).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
    expect(rows(d)[1].len).toBe(1)
  })

  it('FD3 a leaf, a remove, a move and a reorder of a nested list: each marks the item dirty', () => {
    const w = world({ units: [unitInput(0, { subs: [{ n: 1 }, { n: 2 }, { n: 3 }, { n: 4 }] }), unitInput(1), unitInput(2)] })
    const d = w.define(chain([shape((u: any) => ({ s: u.subs.map((l: any) => l.n).join(',') }))], listOf()))
    w.flush()
    const run = (fn: (r: any) => void): void => {
      expect(entry(w.go(fn), d)).toMatchObject({ path: 'delta', derived: 1 })
    }
    run(r => { r.units.at(0).subs.at(0).n = 10 })
    run(r => { r.units.at(0).subs.pop() })
    run(r => { r.units.at(0).subs.move(0, 2) })
    run(r => { r.units.at(0).subs.reverse() })
    expectCoherent(w, d)
  })

  it('FD6 an instance assigned to a model field marks the item dirty', () => {
    const { w, d } = setup()
    const rep = w.go(r => { r.units.at(3).sub = w.c.create(Leaf, { n: 7 }) })
    expect(entry(rep, d)).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
    expect(rows(d)[3].n).toBe(7)
  })

  it('FD6 an entry assigned to a field of an item marks the item dirty', () => {
    const { w, d } = setup()
    expect(entry(w.go(r => { r.units.at(3).sub = { n: 8 } as any }), d)).toMatchObject({ path: 'delta', derived: 1 })
    expect(rows(d)[3].n).toBe(8)
  })

  it.each([
    ['push', (r: any, mk: any) => { r.units.push(mk()) }],
    ['insert', (r: any, mk: any) => { r.units.insert(2, mk()) }],
    ['unshift', (r: any, mk: any) => { r.units.unshift(mk()) }],
    ['an entry that brings an item', (r: any) => { r.units.push(unitInput(77) as any) }],
  ])('FD6 %s: an arrival, the head starts on it only', (_n, fn) => {
    const { w, d } = setup()
    expect(entry(w.go(fn), d)).toMatchObject({ path: 'delta', derived: 1 })
    expect(d.sink.lastPatches().map(p => p.op)).toEqual(['add'])
    expectCoherent(w, d)
  })

  it.each([
    ['pop', (r: any) => { r.units.pop() }],
    ['shift', (r: any) => { r.units.shift() }],
    ['splice out', (r: any) => { r.units.splice(2, 1) }],
    ['an item moved to another collection', (r: any) => { const [u] = r.units.splice(1, 1); r.others.push(u) }],
  ])('FD6 %s: a leaver, the head starts on nothing', (_n, fn) => {
    const { w, d } = setup()
    expect(entry(w.go(fn), d)).toMatchObject({ path: 'delta', derived: 0 })
    expect(d.sink.lastPatches().map(p => p.op)).toEqual(['remove'])
    expectCoherent(w, d)
  })

  it('FD6 replaceAt is a leaver and an arrival', () => {
    const { w, d } = setup()
    const oldId = w.idOfUnit(2)
    const rep = w.go(r => { r.units.replaceAt(2, w.c.create(Unit, unitInput(50) as any)) })
    expect(entry(rep, d)).toMatchObject({ path: 'delta', derived: 1 })
    expect(d.sink.lastPatches().map(p => p.op).sort()).toEqual(['add', 'remove'])
    expect(keysOf(d.view.content())).not.toContain(oldId)
    expectCoherent(w, d)
  })

  it('FD6 set with an instance is a leaver and an arrival', () => {
    const { w, d } = setup()
    w.go(r => { r.units.set(0, w.c.create(Unit, unitInput(51) as any)) })
    expect(names(d.view.content())[0]).toBe('u51')
    expectCoherent(w, d)
  })

  it('FD6 an array assigned to the collection: kept items, a new one, a gone one', () => {
    const { w, d } = setup()
    w.go(r => { r.units = [r.units.at(3), r.units.at(0), unitInput(60), r.units.at(1)] as any })
    expect(rows(d).map(x => x.name)).toEqual(['u3', 'u0', 'u60', 'u1'])
    expectCoherent(w, d)
  })

  it.each([
    ['move', (r: any) => { r.units.move(1, 4) }],
    ['swap', (r: any) => { r.units.swap(0, 5) }],
    ['reverse', (r: any) => { r.units.reverse() }],
    ['sort', (r: any) => { r.units.sort((a: any, b: any) => (a.score < b.score ? 1 : -1)) }],
  ])('FD6 %s: the order of the projection follows the live order', (_n, fn) => {
    const { w, d } = setup(12)
    w.go(fn)
    expect(keysOf(d.view.content())).toEqual(w.ids())
    expectCoherent(w, d)
  })

  it('FD3 FB2 a reorder of the source re-ranks and derives nothing', () => {
    const { w, d } = setup(30)
    const rep = w.go(r => { r.units.reverse() })
    expect(w.batches[w.batches.length - 1].patches.map(p => p.op)).toEqual(['reorder'])
    expect(entry(rep, d)).toMatchObject({ path: 'delta', reranked: true, derived: 0 })
    expect(keysOf(d.view.content())).toEqual(w.ids())
  })

  it('FD3 anything else: a write elsewhere in the model derives nothing and calls no sink', () => {
    const { w, d } = setup()
    const rep = w.go(r => { r.player.level = 5 })
    expect(entry(rep, d)).toMatchObject({ path: 'idle', derived: 0, patches: 0 })
    expect(d.sink.calls).toEqual([])
  })

  it('FD3 a write to another list of the model is nothing for a projection of this one', () => {
    const { w, d } = setup()
    const rep = w.go(r => { r.others.push(w.c.create(Unit, unitInput(70) as any)) })
    expect(entry(rep, d).path).toBe('idle')
    w.go(r => { r.others.at(0).score = 1 })
    expect(d.sink.calls).toEqual([])
  })

  it('FD3 a path that merely begins like the source is not the source (/units and /unitsX)', () => {
    const { w, d } = setup()
    w.engine.engine.feed({ patches: [{ op: 'replace', path: '/unitsX/abc/score', value: 1 }] })
    expect(entry(w.flush(), d).path).toBe('idle')
  })
})

describe('FD5: the source itself, and its ancestors', () => {
  const nested = (): { w: World; d: Defined } => {
    const w = world({ units: [unitInput(0, { subs: [{ n: 1 }, { n: 2 }] }), unitInput(1), unitInput(2)] })
    const d = w.define(chain([shape((l: any) => ({ n: l.n }))], listOf()), { source: r => r.units.at(0).subs })
    w.flush()
    d.sink.calls.length = 0
    return { w, d }
  }

  it('FD3 a projection on a nested list sees its elements change', () => {
    const { w, d } = nested()
    expect(entry(w.go(r => { r.units.at(0).subs.at(1).n = 20 }), d)).toMatchObject({ path: 'delta', derived: 1 })
    expect(rows(d).map(x => x.n)).toEqual([1, 20])
  })

  it('FD5 an ancestor that moves inside its list: idle, and the projection goes on', () => {
    const { w, d } = nested()
    expect(entry(w.go(r => { r.units.move(0, 2) }), d).path).toBe('idle')
    expect(d.sink.calls).toEqual([])
    w.go(r => { r.units.at(2).subs.at(0).n = 55 })
    expect(rows(d)[0].n).toBe(55)
    expectCoherent(w, d)
  })

  it.each([
    ['moved to another collection', (w: World) => w.go(r => { const [u] = r.units.splice(0, 1); r.others.push(u) })],
    ['removed', (w: World) => w.go(r => { r.units.shift() })],
    ['replaced (replaceAt)', (w: World) => w.go(r => { r.units.replaceAt(0, w.c.create(Unit, unitInput(80, { subs: [{ n: 9 }] }) as any)) })],
  ])('FD5 an ancestor that is %s: lost, the sink not called', (_n, act) => {
    const { w, d } = nested()
    expect(entry(act(w), d).path).toBe('lost')
    expect(d.view.state).toBe('lost')
    expect(d.sink.calls).toEqual([])
  })

  it('FD5 a value that arrives above the path is loaded: one assign', () => {
    const { e } = bare()
    const d = on(e, '/box/units', plainList())
    e.load('/box/units', abc())
    e.flush()
    d.sink.calls.length = 0
    feed(e, { op: 'replace', path: '/box', value: { $id: 'box2', units: listWire(unit('x'), unit('y')) } })
    expect(reportOf(e.flush(), d.view).path).toBe('build')
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expect(d.sink.keys()).toEqual(['x', 'y'])
    expectBare(e, d)
  })
})

describe('FD3: ids that hold / and ~ (the slot is read back from its RFC 6901 form)', () => {
  it('FD3 KY1 an item born with $id "a/b~c": arrival, a write under it, its removal', () => {
    const { w, d } = setup(3)
    w.go(r => { r.units.push({ $id: 'a/b~c', ...unitInput(9) } as any) })
    expect(keysOf(d.view.content())).toContain('a/b~c')
    expect(entry(w.go(r => { r.units.getById('a/b~c').score = 123 }), d)).toMatchObject({ path: 'delta', derived: 1 })
    expect(rows(d)[3].score).toBe(123)
    w.go(r => { r.units.pop() })
    expect(keysOf(d.view.content())).not.toContain('a/b~c')
    expectCoherent(w, d)
  })

  it('FD3 KY1 "~1" and "/" in two ids do not collide', () => {
    const { w, d } = setup(2)
    w.go(r => { r.units.push({ $id: 'a~1b', ...unitInput(8) } as any, { $id: 'a/b', ...unitInput(9) } as any) })
    w.go(r => { r.units.getById('a~1b').score = 1 })
    expect(entry(w.go(r => { r.units.getById('a/b').score = 2 }), d).derived).toBe(1)
    expectCoherent(w, d)
  })
})

describe('FD0 FD1 FD6: what is fed and what is not', () => {
  it('FD1 feed calls no developer function and no sink; nothing is computed before the flush', () => {
    const w = world({ units: 4, autoFeed: false })
    const fn = jest.fn((u: any) => ({ name: u.name }))
    const d = w.define(chain([shape(fn)], listOf()))
    w.flush()
    fn.mockClear()
    d.sink.calls.length = 0
    w.step(r => { r.units.at(0).score = 1; r.units.push(w.c.create(Unit, unitInput(9) as any)); r.units.shift() })
    w.feedPending()
    expect(fn).not.toHaveBeenCalled()
    expect(d.sink.calls).toEqual([])
    w.flush()
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('FD0 a refused step produces no batch: nothing is fed, the next flush is idle', () => {
    const { w, d } = setup()
    const n = w.batches.length
    expect(thrown(() => w.step(r => { r.units.at(0).score = 5; throw new Error('refused') }))).toBeInstanceOf(Error)
    expect(w.batches.length).toBe(n)
    expect(entry(w.flush(), d).path).toBe('idle')
    expectCoherent(w, d)
  })

  it('FD0 an abandoned nested transaction produces no patch: only the kept writes are fed', () => {
    const { w, d } = setup()
    const rep = w.go(r => {
      r.units.at(0).score = 5
      try { w.c.transaction(() => { r.units.at(1).score = 6; r.units.at(2).score = 7; throw new Error('abandoned') }) } catch (e) { /* abandoned */ }
    })
    expect(entry(rep, d).derived).toBe(1)
    expectCoherent(w, d)
  })

  it('FD6 a root reconciled with an entry in one root transaction is the next batch: the delta path, no assign', () => {
    const { w, d } = setup()
    const state = JSON.parse(JSON.stringify(w.c.getHydration().state))
    state.units.$list[1].value.score = 505
    const n = w.batches.length
    w.c.transaction(() => { w.c.reconcile(state) })
    expect(w.batches.length).toBe(n + 1)
    expect(entry(w.flush(), d)).toMatchObject({ path: 'delta' })
    expect(d.sink.calls.map(c => c.kind)).toEqual(['patch'])
    expect(rows(d)[1].score).toBe(505)
    expectCoherent(w, d)
  })

  it('FD6 AD3 a held step feeds nothing, then its batch at the release', () => {
    const { w, d } = setup()
    const n = w.batches.length
    w.c.hold((r: any) => { r.units.at(0).score = 5 })
    expect(w.batches.length).toBe(n)
    expect(entry(w.flush(), d).path).toBe('idle')
    w.c.held!.release()
    expect(w.batches.length).toBe(n + 1)
    expect(entry(w.flush(), d)).toMatchObject({ path: 'delta', derived: 1 })
    expectCoherent(w, d)
  })

  it('FD6 AD3 a held step that is undone feeds nothing', () => {
    const { w, d } = setup()
    const n = w.batches.length
    w.c.hold((r: any) => { r.units.at(0).score = 5 })
    expect(w.c.held!.undo()).toBe(true)
    expect(w.batches.length).toBe(n)
    expect(entry(w.flush(), d).path).toBe('idle')
    expectCoherent(w, d)
  })

  it('FD0 a replica fed by applyBatch gives the same content as the engine on the source', () => {
    const w = world({ units: 5 })
    const d = w.define(wideList)
    const replica: any = createContainer(Root, { hydration: JSON.parse(JSON.stringify(w.c.getHydration())), origin: 'r' } as any)
    const second = attachContainer(replica)
    const sink = recSink()
    const view = second.define(replica.root.units, wideList, sink)
    w.flush()
    second.flush()
    w.c.subscribe(b => { replica.applyBatch(b); second.feed(b) })
    w.step(r => { r.units.at(1).score = 3; r.units.push(w.c.create(Unit, unitInput(9) as any)) })
    w.step(r => { r.units.at(0).sub.n = 5; r.units.move(0, 2) })
    w.flush()
    expect(reportOf(second.flush(), view).path).toBe('delta')
    expect(contentDiff(d.view.content(), view.content())).toBeNull()
    expect(sink.errors).toEqual([])
    expect(idOf(replica.root.units.at(0))).toBe(w.idOfUnit(0))
  })
})
