/**
 * OUT5: the output is a legal input (spec/VIEWS.md section 8; section 19, lot L2b4). A second engine whose source at `''`
 * is loaded by the `assign` of a first projection and fed by its `patch`; after each flush of both, the second projection
 * equals its recomputation on the content of the first.
 */
import { createEngine, stateOf } from '../src/core'
import type { Chain, Engine, Projection, Sink } from '../src/core'
import { chain, contentDiff, countAgg, countOf, groupOf, listOf, plainList, recSink, shape, sumAgg, sumOf, world } from './rig'
import type { World } from './rig'

function piped(w: World, first: Chain, second: Chain) {
  const downstream: Engine = createEngine()
  const out = recSink()
  const next: Projection = downstream.define('', second, out)
  const sent = recSink()
  const sink: Sink = {
    assign: (s, date) => { sent.assign(s, date); downstream.load('', s) },
    patch: (p, date) => { sent.patch(p, date); downstream.feed({ patches: p }) },
  }
  const view = w.engine.define(w.root.units, first, sink)
  const flush = (): void => {
    expect(w.flush().faults).toEqual([])
    expect(downstream.flush().faults).toEqual([])
    expect(sent.errors).toEqual([])
    expect(out.errors).toEqual([])
    expect(next.state).toBe('live')
    // the second projection against a recomputation made on a fresh load of the content of the first
    const fresh = createEngine()
    const again = fresh.define('', second, recSink())
    fresh.load('', stateOf(view.content()))
    expect(contentDiff(next.content(), fresh.recompute(again))).toBeNull()
    expect(contentDiff(next.content(), downstream.recompute(next))).toBeNull()
    expect(contentDiff(out.content(), next.content())).toBeNull()
  }
  return { view, next, sent, flush }
}

/** Arrivals, leavers, replacements, a move, a reorder, a change of group. */
function steps(w: World, flush: () => void): void {
  flush()
  const run = (fn: (r: any, mk: any) => void): void => { w.step(fn); flush() }
  run(r => { r.units.at(1).score = 999 })
  run((r, mk) => { r.units.push(mk({ score: 7, group: 'g0' }, 40)) })
  run((r, mk) => { r.units.insert(0, mk({ score: 8, group: 'g9' }, 41)) })
  run(r => { r.units.shift() })
  run(r => { r.units.move(0, 3) })
  run(r => { r.units.reverse() })
  run(r => { r.units.at(2).group = 'g1'; r.units.pop(); r.units.at(0).name = 'zz' })
  run(r => { r.units.splice(0, r.units.length) })
  run((r, mk) => { r.units.push(mk({}, 42)) })
}

const second: Array<[string, Chain]> = [
  ['a list', chain([shape((x: any) => ({ x }))], listOf())],
  ['a count', chain([], countOf)],
]

describe('OUT5: a sink may be a feeder', () => {
  it.each(second)('OUT5 FD3 the patches of a list in source order feed %s', (_n, ch) => {
    const w = world({ units: 6 })
    const p = piped(w, plainList(), ch)
    steps(w, p.flush)
  })

  it.each(second)('OUT5 FD3 the patches of a sorted list feed %s', (_n, ch) => {
    const w = world({ units: 6 })
    const p = piped(w, plainList((r: any) => r.score, -1), ch)
    steps(w, p.flush)
  })

  it('OUT5 a list fed by a list: a sum over the rows of the first', () => {
    const w = world({ units: 6 })
    const p = piped(w, plainList(), chain([], sumOf((r: any) => r.score)))
    steps(w, p.flush)
  })

  it('OUT5 SR3 the rows of the groups are a source: the $id of an entry is the text of the key', () => {
    const w = world({ units: 6 })
    const p = piped(w, chain([], groupOf((u: any) => u.group, [countAgg, sumAgg((u: any) => u.score)])), chain([], sumOf((r: any) => r[1])))
    steps(w, p.flush)
  })
})
