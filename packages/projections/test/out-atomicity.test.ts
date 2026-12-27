/**
 * Atomicity through the engine (spec/VIEWS.md, part "Output", lot L3c: SK23, SK25, SK26, and the type test of SK2). A
 * model container, `attachContainer`, three projections that each hold a sink of one output on a real free container. A
 * `shape` gives a row that cannot be written for the item whose score is -1.
 */
import { createFreeContainer } from '@warfog/crafter'
import type { FreeOwner } from '@warfog/crafter'
import { ProjectionOutputError } from '../src/adapters/representation'
import type { OwnerSurface } from '../src/adapters/representation'
import { reportOf } from './bare'
import { rowNode, setup, snapAt } from './out-rig'
import { chain, listOf, shape, sumOf, world } from './rig'

const poisoned = chain(
  [shape((u: any, c: any) => (u.score === -1 ? { name: u.name, bad: NaN, k: c.k } : { name: u.name, score: u.score, k: c.k }))],
  listOf(),
)
const sound = chain([shape((u: any, c: any) => ({ name: u.name, score: u.score, k: c.k }))], listOf())
const total = chain([], sumOf((u: any) => u.score))

const scene = () => {
  const w = world({ units: 6 })
  const r = setup()
  const a = w.engine.define(w.root.units, poisoned, r.output.sink('/a'), { k: 0 })
  const b = w.engine.define(w.root.units, sound, r.output.sink('/b'), { k: 0 })
  const n = w.engine.define(w.root.units, total, r.output.sink('/n'))
  const units = (): any[] => Array.from(w.root.units as Iterable<any>)
  const rows = (k: number): unknown[] => units().map(u => ({ name: u.name, score: u.score, k }))
  const sum = (): number => units().reduce((s, u) => s + u.score, 0)
  const flush = () => {
    const report = w.flush()
    const before = r.batches.length
    r.output.commit()
    return { report, batches: r.batches.slice(before) }
  }
  const poison = (i: number): void => { w.step(root => { root.units.at(i).score = -1 }) }
  const mend = (i: number): void => { w.step(root => { root.units.at(i).score = 100 }) }
  const nodes = (): any[] => w.ids().map(key => rowNode(r, '/a', key))
  return { w, r, a, b, n, rows, sum, flush, poison, mend, nodes }
}

const positions: Array<[string, number]> = [['first', 0], ['middle', 3], ['last', 5]]
const paths: Array<['build' | 'delta' | 'fold']> = [['build'], ['delta'], ['fold']]

describe.each(paths)('a row that cannot be written, on the %s path', path => {
  it.each(positions)('SK23 SK25 SK26 the %s item: one fault of its projection, the others land in one batch, the row mended writes the difference', (_name, i) => {
    const s = scene()
    let held: any[] = []
    if (path !== 'build') {
      s.flush()
      held = s.nodes()
      expect(held).toHaveLength(6)
      for (const node of held) expect(node).toBeDefined()
    }
    const before = s.r.c.getSnapshot() as any
    s.poison(i)
    let k = 0
    if (path === 'fold') {
      k = 1
      s.a.setContext({ k })
      s.b.setContext({ k })
    }
    const key = s.w.idOfUnit(i)
    const bad = s.flush()

    expect(bad.report.faults).toHaveLength(1)
    const fault = bad.report.faults[0]
    expect(fault.projection).toBe(s.a)
    expect(fault).toMatchObject({ internal: false, swap: false, kind: 'sink', stage: null, key: null })
    const error = fault.error as ProjectionOutputError
    expect(error).toBeInstanceOf(ProjectionOutputError)
    expect([error.kind, error.reason, error.at, error.place, error.key]).toEqual(['unwritable', 'not-finite', '/bad', '/a', key])
    expect(reportOf(bad.report, s.a)).toMatchObject({ path: 'fault', patches: 0 })
    expect(reportOf(bad.report, s.b)).toMatchObject({ path })
    expect(s.a.state).toBe('invalid')

    const after = s.r.c.getSnapshot() as any
    expect(after.a).toEqual(before.a)
    expect(after.b).toEqual(s.rows(k))
    expect(after.n).toBe(s.sum())
    expect(bad.batches).toHaveLength(1)
    expect(bad.batches[0].patches.filter((p: any) => p.path === '/a' || p.path.startsWith('/a/'))).toEqual([])
    held.forEach((node, j) => expect(rowNode(s.r, '/a', s.w.ids()[j])).toBe(node))

    s.mend(i)
    const good = s.flush()
    expect(good.report.faults).toEqual([])
    expect(reportOf(good.report, s.a)).toMatchObject({ path: 'build' })
    expect(snapAt(s.r, '/a')).toEqual(s.rows(k))
    expect(good.batches).toHaveLength(1)
    const written = good.batches[0].patches.filter((p: any) => p.path === '/a' || p.path.startsWith('/a/')) as any[]
    if (path === 'build') {
      expect(written.map(p => [p.op, p.path])).toEqual([['add', '/a']])
    } else {
      // the difference only: the score of the mended row, and with a new context one key of each row
      expect(written).toHaveLength(path === 'delta' ? 1 : 7)
      expect(written.every(p => p.op === 'replace')).toBe(true)
      held.forEach((node, j) => expect(rowNode(s.r, '/a', s.w.ids()[j])).toBe(node))
    }
  })
})

describe('a row that stays unwritable', () => {
  it('SK25 SK26 faults at each flush, its node stays as it was, and the others advance', () => {
    const s = scene()
    s.flush()
    const before = snapAt(s.r, '/a')
    const held = s.nodes()
    expect(held).toHaveLength(6)
    for (const node of held) expect(node).toBeDefined()
    s.poison(2)
    const steps: Array<() => void> = [
      () => {},
      () => { s.w.step(root => { root.units.at(0).score = 11 }) },
      () => {},
      () => { s.w.step(root => { root.units.at(4).name = 'renamed' }) },
    ]
    for (const step of steps) {
      step()
      const { report } = s.flush()
      expect(report.faults.map(f => [f.projection === s.a, f.kind, (f.error as ProjectionOutputError).key])).toEqual([[true, 'sink', s.w.idOfUnit(2)]])
      expect(snapAt(s.r, '/a')).toEqual(before)
      expect(snapAt(s.r, '/b')).toEqual(s.rows(0))
      expect(s.r.c.root.n).toBe(s.sum())
    }
    held.forEach((node, j) => expect(rowNode(s.r, '/a', s.w.ids()[j])).toBe(node))
  })
})

describe('SK2: the owner', () => {
  it('SK2 the FreeOwner<any> of Crafter is assignable to OwnerSurface (checked by the compiler)', () => {
    const surface = (owner: FreeOwner<any>): OwnerSurface => owner
    const owner = createFreeContainer<any>({ input: {} })
    expect(surface(owner)).toBe(owner)
  })
})
