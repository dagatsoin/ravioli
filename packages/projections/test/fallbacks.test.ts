/**
 * The fallbacks of lot L2b3 (spec/VIEWS.md sections 11 and 12): the context and its flag (LC5), the fold (FB1), the
 * re-rank of a reordered source and what it emits (FB2, OP-L6, OUT3 5, rulings V3 and W2), the build that the context
 * meets (FB3), no threshold (FB4).
 */
import { abc, add, bare, expectBare, feed, listWire, on, reorder, reportOf, unit } from './bare'
import {
  chain, contentDiff, countAgg, countOf, cutDeltas, DeltaChecker, economyErrors, expectCoherent, groupOf, itemsOf, keep, keysOf,
  listOf, names, oracle, plainList, rowOf, shape, sumAgg, sumOf, Unit, unitInput, valueOf, world,
} from './rig'
import type { Defined, Patch, World } from './rig'

const ctxChain = (seen?: (u: any) => void) =>
  chain([shape((u: any, c: any) => { seen?.(u); return { name: u.name, v: u.score + c.add } })], listOf())
const values = (d: Defined): number[] => (d.view.content() as any).entries.map((e: any) => e.row.v)
const ops = (p: readonly Patch[]): string[] => p.map(x => x.op)
const keyOf = (p: any): string => p.path.slice(1)

describe('LC5: the context and its flag belong to the projection', () => {
  it('LC5 FL3 a context equal by content raises nothing: the next flush is idle', () => {
    const w = world({ units: 3 })
    const d = w.define(ctxChain(), { context: { add: 1, deep: { a: [1, 2] } } })
    w.flush()
    d.view.setContext({ add: 1, deep: { a: [1, 2] } })
    expect(reportOf(w.flush(), d.view)).toMatchObject({ path: 'idle', derived: 0 })
  })

  it('LC5 EQ1 a context equal by content keeps the object held', () => {
    const w = world({ units: 2 })
    const seen: unknown[] = []
    const d = w.define(chain([shape((u: any, c: any) => { seen.push(c); return rowOf(u) })], listOf()), { context: { k: 1 } })
    w.flush()
    d.view.setContext({ k: 1 })
    w.go(r => { r.units.at(0).score = 3 })
    expect(seen).toHaveLength(3)
    expect(seen[2]).toBe(seen[0])
  })

  it('LC5 FL3 a different context raises the flag: the next flush folds, and lowers it', () => {
    const w = world({ units: 3 })
    const d = w.define(ctxChain(), { context: { add: 1 } })
    w.flush()
    d.view.setContext({ add: 2 })
    expect(reportOf(w.flush(), d.view)).toMatchObject({ path: 'fold', derived: 3, patches: 3 })
    expect(reportOf(w.flush(), d.view).path).toBe('idle')
    expect(values(d)).toEqual([12, 22, 32])
  })

  it('LC5 the context is copied: a later change of the caller\'s object is not seen', () => {
    const w = world({ units: 3 })
    const ctx = { add: 1, deep: { a: [1] } }
    let got: any
    const d = w.define(chain([shape((u: any, c: any) => { got = c; return { v: u.score + c.add + c.deep.a[0] } })], listOf()), { context: { add: 0, deep: { a: [0] } } })
    w.flush()
    d.view.setContext(ctx)
    w.flush()
    ctx.add = 100
    ctx.deep.a[0] = 100
    w.go(r => { r.units.at(0).score = 7 })
    expect(values(d)[0]).toBe(9)
    expect(got).not.toBe(ctx)
  })

  it('LC5 FN1 the context given to setContext is frozen, deep', () => {
    const w = world({ units: 1 })
    let got: any
    const d = w.define(chain([shape((u: any, c: any) => { got = c; return rowOf(u) })], listOf()))
    w.flush()
    d.view.setContext({ add: 1, deep: { a: [1] } })
    w.flush()
    expect(Object.isFrozen(got)).toBe(true)
    expect(Object.isFrozen(got.deep)).toBe(true)
    expect(Object.isFrozen(got.deep.a)).toBe(true)
  })

  it('LC5 the flag of one projection is not lowered by the build of another on another source (correction 9b)', () => {
    const w = world({ units: 3 })
    const a = w.define(ctxChain(), { context: { add: 1 } })
    w.flush()
    a.view.setContext({ add: 2 })
    const b = w.define(plainList(), { source: r => r.others })
    const rep = w.flush()
    expect(reportOf(rep, a.view).path).toBe('fold')
    expect(reportOf(rep, b.view).path).toBe('build')
    expect(values(a)[0]).toBe(12)
  })

  it('LC5 a fold of one projection does not fold another of the same source', () => {
    const w = world({ units: 3 })
    const a = w.define(ctxChain(), { context: { add: 1 } })
    const b = w.define(ctxChain(), { context: { add: 1 } })
    w.flush()
    a.view.setContext({ add: 2 })
    const rep = w.flush()
    expect(reportOf(rep, a.view).path).toBe('fold')
    expect(reportOf(rep, b.view).path).toBe('idle')
    expect(values(b)[0]).toBe(11)
  })

  it('LC5 FB3 a context set on an unbuilt projection is used by its build, which lowers the flag', () => {
    const w = world({ units: 3 })
    const d = w.define(ctxChain(), { context: { add: 1 } })
    d.view.setContext({ add: 2 })
    expect(reportOf(w.flush(), d.view).path).toBe('build')
    expect(values(d)[0]).toBe(12)
    expect(reportOf(w.flush(), d.view).path).toBe('idle')
  })

  it('LC5 AT5 a fold that faults does not lower the flag: the rebuild uses the current context and no fold follows', () => {
    const w = world({ units: 3 })
    const d = w.define(chain([shape((u: any, c: any) => { if (c.bad) throw new Error('x'); return { v: u.score + c.add } })], listOf()), { context: { add: 1 } })
    w.flush()
    d.view.setContext({ add: 2, bad: true })
    expect(reportOf(w.flush(), d.view).path).toBe('fault')
    expect(d.view.state).toBe('invalid')
    d.view.setContext({ add: 3 })
    expect(reportOf(w.flush(), d.view).path).toBe('build')
    expect(values(d)[0]).toBe(13)
    expect(reportOf(w.flush(), d.view).path).toBe('idle')
  })
})

describe('LC5: the rows use the context, never a context-free result', () => {
  /** the bench's shape of a player: the head picks and computes by the player, sorted by id */
  const player = chain(
    [keep((u: any, c: any) => c === undefined || Number(u.name.slice(1)) % 2 === c.player), shape((u: any, c: any) => ({ name: u.name, pick: u.score * 10 + (c === undefined ? 0 : c.player) }))],
    listOf((r: any) => r.name),
  )
  const picked = (d: Defined): unknown[] => (d.view.content() as any).entries.map((e: any) => e.row)
  const ofPlayer1 = [{ name: 'u1', pick: 201 }, { name: 'u3', pick: 401 }, { name: 'u5', pick: 601 }]

  it.each([
    ['before the first build', false],
    ['on a live projection', true],
  ])('LC5 FB1 FB3 RC5 a context set %s gives the rows that use it, to the sink and to recompute alike', (_n, built) => {
    const w = world({ units: 6 })
    const d = w.define(player)
    if (built) w.flush()
    d.view.setContext({ player: 1 })
    w.flush()
    expect(picked(d)).toEqual(ofPlayer1)
    expect(d.sink.rows()).toEqual(ofPlayer1)
    expect((w.engine.recompute(d.view) as any).entries.map((e: any) => e.row)).toEqual(ofPlayer1)
    expect(contentDiff(d.view.content(), oracle(itemsOf(w.c, w.root.units), player, { player: 1 }))).toBeNull()
    expectCoherent(w, d)
    // and the context stays in use on the delta path that follows
    w.go(r => { r.units.at(1).score = 7 })
    expect(picked(d)[0]).toEqual({ name: 'u1', pick: 71 })
    expectCoherent(w, d)
  })
})

describe('FB1: the context changed, the fold', () => {
  it('FB1 OP-H6 the fold runs the head once per element in source order and covers the dirty keys; the path is fold', () => {
    const w = world({ units: 6 })
    const seen: string[] = []
    const d = w.define(ctxChain(u => seen.push(u.name)), { context: { add: 0 } })
    w.flush()
    seen.length = 0
    w.step(r => { r.units.at(2).score = 1 })
    d.view.setContext({ add: 100 })
    const rep = w.flush()
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'fold', derived: 6, reranked: false })
    expect(seen).toEqual(['u0', 'u1', 'u2', 'u3', 'u4', 'u5'])
    expect(values(d)).toEqual([110, 120, 101, 140, 150, 160])
    expectCoherent(w, d)
  })

  it('FB1 OUT3 5 the fold emits patches for what changed only: replacements, no add, no remove, no move', () => {
    const w = world({ units: 4 })
    const d = w.define(ctxChain(), { context: { add: 0 } })
    w.flush()
    d.view.setContext({ add: 1 })
    w.flush()
    expect(ops(d.sink.lastPatches())).toEqual(['replace', 'replace', 'replace', 'replace'])
    expectCoherent(w, d)
  })

  it('FB1 EQ1 EQ2 a fold with no real change emits no delta and does not call the sink', () => {
    const w = world({ units: 4 })
    const d = w.define(chain([shape((u: any) => ({ name: u.name })), keep(() => true)], listOf()), { context: { add: 0 } })
    w.flush()
    const rows = (d.view.content() as any).entries.map((e: any) => e.row)
    d.sink.calls.length = 0
    w.takeTraces()
    d.view.setContext({ add: 5 })
    const rep = w.flush()
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'fold', derived: 4, patches: 0 })
    expect(d.sink.calls).toEqual([])
    expect(w.takeTraces()).toEqual([])
    ;(d.view.content() as any).entries.forEach((e: any, i: number) => expect(e.row).toBe(rows[i]))
  })

  it('FB1 LC5 a context changed and changed back before the flush: a fold with no patch', () => {
    const w = world({ units: 3 })
    const d = w.define(ctxChain(), { context: { add: 0 } })
    w.flush()
    d.sink.calls.length = 0
    d.view.setContext({ add: 5 })
    d.view.setContext({ add: 0 })
    expect(reportOf(w.flush(), d.view)).toMatchObject({ path: 'fold', patches: 0 })
    expect(d.sink.calls).toEqual([])
  })

  it('FB1 the fold sees the arrivals and the leavers of the same step: a member that the pass did not meet leaves', () => {
    const w = world({ units: 4 })
    const d = w.define(ctxChain(), { context: { add: 0 } })
    w.flush()
    w.step(r => { r.units.splice(1, 1); r.units.push(w.c.create(Unit, unitInput(9) as any)) })
    d.view.setContext({ add: 1 })
    expect(reportOf(w.flush(), d.view).path).toBe('fold')
    expect(names(d.view.content())).toEqual(['u0', 'u2', 'u3', 'u9'])
    expectCoherent(w, d)
  })

  it('FB1 OP-H2 the fold applies keep with the new context: members leave and arrive, the arrivals at their place', () => {
    const w = world({ units: 6 })
    const d = w.define(chain([keep((u: any, c: any) => u.score > c.min), shape(rowOf)], listOf()), { context: { min: 35 } })
    w.flush()
    expect(names(d.view.content())).toEqual(['u3', 'u4', 'u5'])
    d.view.setContext({ min: 15 })
    w.flush()
    expect(names(d.view.content())).toEqual(['u1', 'u2', 'u3', 'u4', 'u5'])
    expectCoherent(w, d)
    d.view.setContext({ min: 55 })
    w.flush()
    expect(names(d.view.content())).toEqual(['u5'])
    expect(d.view.held).toBe(1)
    expectCoherent(w, d)
  })

  it('FB1 FL3 the flush after a fold is an ordinary one', () => {
    const w = world({ units: 5 })
    const d = w.define(ctxChain(), { context: { add: 0 } })
    w.flush()
    d.view.setContext({ add: 7 })
    expect(reportOf(w.flush(), d.view).path).toBe('fold')
    const rep = w.go(r => { r.units.at(3).score = 1 })
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
    expect(reportOf(w.flush(), d.view).path).toBe('idle')
    expectCoherent(w, d)
  })

  it('FB1 OP-L6 OUT3 5 a fold on a sorted list: no move, one reorder that carries every key, rows unchanged get no patch', () => {
    const w = world({ units: 4 })
    const d = w.define(chain([shape((u: any) => ({ name: u.name, score: u.score }))], listOf((r: any) => r.score)), { context: { n: 0 } })
    const sorted = w.define(chain([shape((u: any, c: any) => ({ name: u.name, k: c.sign * u.score }))], listOf((r: any) => r.k)), { context: { sign: 1 } })
    w.flush()
    const before = keysOf(sorted.view.content())
    sorted.view.setContext({ sign: -1 })
    d.view.setContext({ n: 1 })
    const rep = w.flush()
    expect(reportOf(rep, sorted.view)).toMatchObject({ path: 'fold', reranked: false })
    expect(names(sorted.view.content())).toEqual(['u3', 'u2', 'u1', 'u0'])
    const p = sorted.sink.lastPatches()
    expect(p.filter(x => x.op === 'move')).toEqual([])
    expect(p.filter(x => x.op === 'reorder')).toHaveLength(1)
    expect(economyErrors(p, 'fold', before, keysOf(sorted.view.content()))).toEqual([])
    expect(sorted.sink.calls.map(c => c.kind)).toEqual(['assign', 'patch'])
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign'])
    expectCoherent(w, sorted)
  })

  it('OP-H4 FB1 a context change folds the terminal functions too: sortKey, of and by run again', () => {
    const w = world({ units: 3 })
    const sortKey = jest.fn((r: any) => r.score)
    const of = jest.fn((x: any) => x.score)
    const by = jest.fn((x: any) => x.group)
    const l = w.define(chain([shape(rowOf)], listOf(sortKey)), { context: { n: 0 } })
    const s = w.define(chain([], sumOf(of)), { context: { n: 0 } })
    const g = w.define(chain([], groupOf(by, [countAgg])), { context: { n: 0 } })
    w.flush()
    sortKey.mockClear()
    of.mockClear()
    by.mockClear()
    ;[l, s, g].forEach(x => x.view.setContext({ n: 1 }))
    const rep = w.flush()
    expect([sortKey.mock.calls.length, of.mock.calls.length, by.mock.calls.length]).toEqual([3, 3, 3])
    for (const x of [l, s, g]) expect(reportOf(rep, x.view)).toMatchObject({ path: 'fold', derived: 3, patches: 0 })
  })

  it('FB1 OP-C1 OP-S1 OP-G4 a fold on a count, a sum and a group', () => {
    const w = world({ units: 6 })
    const head = [keep((u: any, c: any) => u.score > c.min)]
    const a = w.define(chain(head, countOf), { context: { min: 0 } })
    const b = w.define(chain(head, sumOf((u: any) => u.score)), { context: { min: 0 } })
    const g = w.define(chain(head, groupOf((u: any) => u.group, [countAgg])), { context: { min: 0 } })
    w.flush()
    ;[a, b, g].forEach(x => x.view.setContext({ min: 35 }))
    const rep = w.flush()
    for (const x of [a, b, g]) expect(reportOf(rep, x.view)).toMatchObject({ path: 'fold', derived: 6, reranked: false })
    expect(valueOf(a.view.content())).toBe(3)
    expect(valueOf(b.view.content())).toBe(150)
    expect(keysOf(g.view.content())).toEqual(['g0', 'g1', 'g2'])
    ;[a, b, g].forEach(x => expectCoherent(w, x))
  })

  it('FB1 SR5 an item that no patch touched gives the very same item value at a fold', () => {
    const w = world({ units: 3 })
    const seen: any[] = []
    const d = w.define(chain([shape((u: any) => { seen.push(u); return rowOf(u) })], listOf()), { context: { n: 0 } })
    w.flush()
    d.view.setContext({ n: 1 })
    w.flush()
    expect(seen).toHaveLength(6)
    for (let i = 0; i < 3; i++) expect(seen[3 + i]).toBe(seen[i])
  })

  it('FB1 KY1 a fold with a shape that keeps no field of the item: the keys stay the ids, at the fold and after', () => {
    const w = world({ units: 4 })
    const d = w.define(chain([shape((u: any, c: any) => ({ v: u.score * c.m }))], listOf()), { context: { m: 1 } })
    w.flush()
    d.view.setContext({ m: 2 })
    expect(reportOf(w.flush(), d.view).path).toBe('fold')
    expect(keysOf(d.view.content())).toEqual(w.ids())
    w.go(r => { r.units.at(2).score = 1 })
    expect(keysOf(d.view.content())).toEqual(w.ids())
    expectCoherent(w, d)
  })

  it('FB1 IN1 IN2 IN3 the deltas of a fold are against the rows emitted before it', () => {
    const w = world({ units: 4 })
    const d = w.define(ctxChain(), { context: { add: 0 } })
    const chk = new DeltaChecker()
    w.flush()
    chk.forget('v') // ruling T1: a build is not traced, its rows are not known to the checker
    w.go(r => { r.units.at(1).score = 5 })
    w.takeTraces().forEach(t => chk.check(t, () => 'v'))
    d.view.setContext({ add: 1 })
    w.flush()
    const traces = w.takeTraces()
    expect(traces).toHaveLength(1)
    traces.forEach(t => chk.check(t, () => 'v'))
    w.go(r => { r.units.at(1).score = 6 })
    w.takeTraces().forEach(t => chk.check(t, () => 'v'))
    expect(chk.errors).toEqual([])
  })

  it('FB1 W2 a fold of a reordered source: reranked false, no move, one reorder, the source order', () => {
    const w = world({ units: 6 })
    const d = w.define(ctxChain(), { context: { add: 0 } })
    w.flush()
    const before = keysOf(d.view.content())
    w.step(r => { r.units.reverse() })
    expect(ops(w.batches[w.batches.length - 1].patches as any)).toEqual(['reorder'])
    d.view.setContext({ add: 1 })
    const rep = w.flush()
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'fold', reranked: false, derived: 6 })
    const p = d.sink.lastPatches()
    expect(economyErrors(p, 'fold', before, w.ids())).toEqual([])
    expect(p.filter(x => x.op === 'reorder')).toHaveLength(1)
    expect(keysOf(d.view.content())).toEqual(w.ids())
    expectCoherent(w, d)
    expect(reportOf(w.flush(), d.view).path).toBe('idle')
  })
})

describe('FB1 Z1: in a fold, a group key that changes kind with the context', () => {
  /** `g<i>` read as the number `i + base`, or as its text */
  const kinds = () => chain(
    [shape((u: any, c: any) => { const n = c.base + Number(u.group.slice(1)); return { g: c.text ? String(n) : n, s: u.score } })],
    groupOf((r: any) => r.g, [countAgg, sumAgg((r: any) => r.s)]),
  )
  const built = (base: number) => {
    const w = world({ units: [0, 1, 1].map((g, i) => unitInput(i, { group: `g${g}`, score: i + 1 })) })
    const d = w.define(kinds(), { context: { base, text: false } })
    w.flush()
    d.sink.calls.length = 0
    return { w, d }
  }
  const keys = (d: Defined): unknown[] => (d.view.content() as any).entries.map((e: any) => e.key)

  it('Z1 nothing else changes: the line is fold, the sink is not called, the very rows', () => {
    const { w, d } = built(1)
    const rows = (d.view.content() as any).entries.map((e: any) => e.row)
    d.view.setContext({ base: 1, text: true })
    const rep = w.flush()
    expect(rep.faults).toEqual([])
    expect(reportOf(rep, d.view).path).toBe('fold')
    expect(d.sink.calls).toEqual([])
    expect(keys(d)).toEqual(['1', '2'])
    ;(d.view.content() as any).entries.forEach((e: any, i: number) => expect(e.row).toBe(rows[i]))
    expect(contentDiff(d.sink.content(), w.engine.recompute(d.view))).toBeNull()
  })

  it('Z1 the order changes with the kind: one reorder and nothing else', () => {
    const { w, d } = built(9)
    expect(keys(d)).toEqual([9, 10])
    d.view.setContext({ base: 9, text: true })
    w.flush()
    expect(d.sink.calls.map((c: any) => c.patches)).toEqual([[{ op: 'reorder', path: '', order: ['10', '9'] }]])
    expect(keys(d)).toEqual(['10', '9'])
    expect(d.sink.errors).toEqual([])
    expect(contentDiff(d.sink.content(), w.engine.recompute(d.view))).toBeNull()
  })
})

/** 30 units, a `list` with no sort key, built; `fn` counted. */
function reranked(n = 30) {
  const w = world({ units: n })
  const fn = jest.fn((u: any) => rowOf(u))
  const d = w.define(chain([shape(fn)], listOf()))
  w.flush()
  fn.mockClear()
  d.sink.calls.length = 0
  return { w, d, fn }
}

/** The premise of ruling T5: a reverse of four elements or more is one `reorder`. */
function reverseStep(w: World): void {
  w.step(r => { r.units.reverse() })
  expect(ops(w.batches[w.batches.length - 1].patches as any)).toEqual(['reorder'])
}

/** What V3 asks of the patches of a re-rank: no move, one reorder, last, naming every key of the content. */
function expectReorderLast(d: Defined, p: readonly Patch[]): void {
  expect(p.filter(x => x.op === 'move')).toEqual([])
  expect(p.filter(x => x.op === 'reorder')).toHaveLength(1)
  const last = p[p.length - 1] as any
  expect(last.op).toBe('reorder')
  expect(last.path).toBe('')
  expect(last.order).toEqual(keysOf(d.view.content()))
}

describe('FB2: the source was reordered, the re-rank', () => {
  it('FB2 OP-L2 OP-L6 OUT3 5 a reverse alone: one reorder, no function runs, the order of the source', () => {
    const { w, d, fn } = reranked()
    reverseStep(w)
    const rep = w.flush()
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'delta', reranked: true, derived: 0, patches: 1 })
    expect(fn).not.toHaveBeenCalled()
    expect(ops(d.sink.lastPatches())).toEqual(['reorder'])
    expect(keysOf(d.view.content())).toEqual(w.ids())
    expectCoherent(w, d)
  })

  it('FB2 the dirty keys are derived as on the delta path, and no other key runs a function', () => {
    const { w, d, fn } = reranked()
    reverseStep(w)
    w.step(r => { r.units.at(4).score = 3 })
    const rep = w.flush()
    expect(fn).toHaveBeenCalledTimes(1)
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'delta', reranked: true, derived: 1 })
    expectCoherent(w, d)
  })

  it('V3 FB2 a reverse and an arrival in one flush: the add as on the delta path, no move, the reorder last and naming the arrival', () => {
    const { w, d } = reranked(6)
    reverseStep(w)
    w.step(r => { r.units.push(w.c.create(Unit, unitInput(9) as any)) })
    const id = w.ids()[6]
    const rep = w.flush()
    const p = d.sink.lastPatches()
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'delta', reranked: true })
    const adds = p.filter(x => x.op === 'add')
    expect(adds.map(keyOf)).toEqual([id])
    expect((adds[0] as any).after).not.toBeUndefined()
    expect(ops(p)).toEqual(['add', 'reorder'])
    expectReorderLast(d, p)
    expect(keysOf(d.view.content())).toEqual(w.ids())
    expectCoherent(w, d)
  })

  it('V3 FB2 an arrival at the head after a reverse, no sortKey: the mirror equals the recomputation', () => {
    const { w, d } = reranked(6)
    reverseStep(w)
    w.step(r => { r.units.unshift(w.c.create(Unit, unitInput(9) as any)) })
    const rep = w.flush()
    expect(rep.faults).toEqual([])
    const p = d.sink.lastPatches()
    expect(ops(p)).toEqual(['add', 'reorder'])
    expectReorderLast(d, p)
    expect(keysOf(d.view.content())).toEqual(w.ids())
    expectCoherent(w, d)
  })

  it('V3 FB2 a reverse and a leaver: one remove, no move, the reorder last', () => {
    const { w, d } = reranked(6)
    reverseStep(w)
    const gone = w.idOfUnit(1)
    w.step(r => { r.units.splice(1, 1) })
    const rep = w.flush()
    const p = d.sink.lastPatches()
    expect(reportOf(rep, d.view).reranked).toBe(true)
    expect(p.filter(x => x.op === 'remove').map(keyOf)).toEqual([gone])
    expect(ops(p)).toEqual(['remove', 'reorder'])
    expectReorderLast(d, p)
    expect(keysOf(d.view.content())).toEqual(w.ids())
    expectCoherent(w, d)
  })

  it('V3 FB2 a reverse and a replacement: one replace, no move, the reorder last', () => {
    const { w, d } = reranked(6)
    reverseStep(w)
    const id = w.idOfUnit(2)
    w.step(r => { r.units.at(2).score = 999 })
    const rep = w.flush()
    const p = d.sink.lastPatches()
    expect(reportOf(rep, d.view).reranked).toBe(true)
    expect(p.filter(x => x.op === 'replace').map(keyOf)).toEqual([id])
    expect(ops(p)).toEqual(['replace', 'reorder'])
    expectReorderLast(d, p)
    expectCoherent(w, d)
  })

  it('V3 FB2 OUT3 an arrival, a leaver and a replacement with a reverse: one patch each, the reorder last', () => {
    const { w, d } = reranked(8)
    const before = keysOf(d.view.content())
    reverseStep(w)
    w.step(r => {
      r.units.splice(1, 1)
      r.units.at(3).score = 999
      r.units.splice(2, 0, w.c.create(Unit, unitInput(9) as any))
    })
    w.flush()
    const p = d.sink.lastPatches()
    expect(ops(p).slice(0, -1).sort()).toEqual(['add', 'remove', 'replace'])
    expectReorderLast(d, p)
    expect(economyErrors(p, 'fold', before, keysOf(d.view.content()))).toEqual([])
    expect(keysOf(d.view.content())).toEqual(w.ids())
    expectCoherent(w, d)
  })

  it.each([
    ['the add before the reorder', [add('/units/z', unit('z'), 'c'), reorder('/units', ['z', 'c', 'b', 'a'])]],
    ['the reorder before the add', [reorder('/units', ['c', 'b', 'a']), add('/units/z', unit('z'), null)]],
  ] as const)('V3 FB2 on a bare core, %s in one batch, no sortKey: the reorder is the last patch and names the arrival', (_n, patches) => {
    const { e } = bare()
    const d = on(e, '/units', plainList())
    e.load('/units', abc())
    e.flush()
    feed(e, ...patches)
    const rep = e.flush()
    const p = d.sink.lastPatches()
    expect(reportOf(rep, d.view).reranked).toBe(true)
    expect(ops(p)).toEqual(['add', 'reorder'])
    expect((p[1] as any).order).toEqual(['z', 'c', 'b', 'a'])
    expectBare(e, d)
  })

  it('V3 W2 FB2 the members keep their relative order and one arrives: no reorder, the add alone after the member before it, reranked true', () => {
    // only units 0 to 3 are members: the sort below moves the four others, which the head rejects
    const w = world({ units: Array.from({ length: 8 }, (_, i) => unitInput(i, { on: i < 4 })) })
    const d = w.define(chain([keep((u: any) => u.on), shape(rowOf)], listOf()))
    w.flush()
    d.sink.calls.length = 0
    w.step(r => { r.units.sort((a: any, b: any) => (a.on === b.on ? (a.on ? a.score - b.score : b.score - a.score) : a.on ? -1 : 1)) })
    expect(ops(w.batches[w.batches.length - 1].patches as any)).toEqual(['reorder'])
    expect(names({ kind: 'list', entries: (itemsOf(w.c, w.root.units) as any[]).map(row => ({ key: row.$id, row })) }))
      .toEqual(['u0', 'u1', 'u2', 'u3', 'u7', 'u6', 'u5', 'u4'])
    w.step(r => { r.units.splice(2, 0, w.c.create(Unit, unitInput(9, { on: true }) as any)) })
    const rep = w.flush()
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'delta', reranked: true, derived: 1, patches: 1 })
    const p = d.sink.lastPatches()
    expect(ops(p)).toEqual(['add'])
    expect((p[0] as any).after).toBe(w.idOfUnit(1))
    expectCoherent(w, d)
  })

  it('W2 FB2 OUT3 5 a sort that leaves a sorted list as it is emits no reorder and no call, and reranked is true', () => {
    const w = world({ units: 30 })
    const d = w.define(plainList((r: any) => r.score))
    w.flush()
    d.sink.calls.length = 0
    reverseStep(w)
    const rep = w.flush()
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'delta', reranked: true, patches: 0 })
    expect(d.sink.calls).toEqual([])
    expectCoherent(w, d)
  })

  it('OP-L2 V3 with a sort key, equal sort keys read in the new source order after the re-rank, ties descending too', () => {
    for (const dir of [1, -1] as const) {
      const w = world({ units: 9 })
      const ch = plainList((r: any) => r.group, dir)
      const d = w.define(ch)
      w.flush()
      d.sink.calls.length = 0
      reverseStep(w)
      const rep = w.flush()
      expect(reportOf(rep, d.view)).toMatchObject({ reranked: true })
      expect(contentDiff(d.view.content(), oracle(itemsOf(w.c, w.root.units), ch))).toBeNull()
      expectReorderLast(d, d.sink.lastPatches())
      expectCoherent(w, d)
    }
  })

  it('V3 FB2 with a sort key, a reorder, an arrival and a replacement that changes its sort key: the reorder is last', () => {
    const w = world({ units: 9 })
    const ch = plainList((r: any) => r.group)
    const d = w.define(ch)
    w.flush()
    reverseStep(w)
    w.step(r => { r.units.at(0).group = 'g0'; r.units.push(w.c.create(Unit, unitInput(9, { group: 'g1' }) as any)) })
    w.flush()
    const p = d.sink.lastPatches()
    expect(p.filter(x => x.op === 'add')).toHaveLength(1)
    expect(p.filter(x => x.op === 'replace')).toHaveLength(1)
    expectReorderLast(d, p)
    expect(contentDiff(d.view.content(), oracle(itemsOf(w.c, w.root.units), ch))).toBeNull()
    expectCoherent(w, d)
  })

  it('W2 FB2 a count, a sum and a group ignore a reorder: line delta, reranked false, no call, no function', () => {
    const w = world({ units: 30 })
    const fn = jest.fn(() => true)
    const a = w.define(chain([keep(fn)], countOf))
    const s = w.define(chain([keep(fn)], sumOf((u: any) => u.score)))
    const g = w.define(chain([keep(fn)], groupOf((u: any) => u.group, [countAgg])))
    w.flush()
    fn.mockClear()
    ;[a, s, g].forEach(x => { x.sink.calls.length = 0 })
    reverseStep(w)
    const rep = w.flush()
    for (const x of [a, s, g]) {
      expect(reportOf(rep, x.view)).toMatchObject({ path: 'delta', reranked: false, derived: 0, patches: 0 })
      expect(x.sink.calls).toEqual([])
    }
    expect(fn).not.toHaveBeenCalled()
  })

  it('W2 FB2 reranked is false on the build of a reordered source', () => {
    const w = world({ units: 6 })
    const d = w.define(plainList())
    reverseStep(w)
    const rep = w.flush()
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'build', reranked: false })
    expect(keysOf(d.view.content())).toEqual(w.ids())
  })

  it('FB2 IN2 the flush after a re-rank is an ordinary one, in the new order', () => {
    const { w, d } = reranked(6)
    reverseStep(w)
    w.flush()
    const rep = w.go(r => { r.units.push(w.c.create(Unit, unitInput(9) as any)) })
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'delta', reranked: false, patches: 1 })
    expect(cutDeltas(w, d.view).length).toBeGreaterThan(0)
    expect(keysOf(d.view.content())).toEqual(w.ids())
    expectCoherent(w, d)
  })

  it('OP-L5 FB2 a move and a later arrival after a re-rank are placed in the new order', () => {
    const { e } = bare()
    const d = on(e, '/units', plainList())
    e.load('/units', listWire(unit('a'), unit('b'), unit('c'), unit('d')))
    e.flush()
    feed(e, reorder('/units', ['d', 'c', 'b', 'a']))
    e.flush()
    feed(e, add('/units/z', unit('z'), 'c'))
    e.flush()
    expect(keysOf(d.view.content())).toEqual(['d', 'c', 'z', 'b', 'a'])
    expectBare(e, d)
  })
})

describe('FB3 FB4: the build, and no threshold', () => {
  it('FB3 LC6 the build compares with nothing: a rebuilt equal content is assigned again', () => {
    const { e } = bare()
    const d = on(e, '/units', plainList())
    e.load('/units', abc())
    e.flush()
    e.reset()
    e.load('/units', abc())
    e.flush()
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign', 'assign'])
    expectBare(e, d)
  })

  it('FB4 fullThreshold is Infinity', () => {
    const w = world({ units: 1 })
    expect(w.engine.fullThreshold).toBe(Infinity)
    expect(w.engine.engine.fullThreshold).toBe(Infinity)
  })
})
