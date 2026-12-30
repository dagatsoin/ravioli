/**
 * The engine on a real free container through the adapter (spec/VIEWS.md section 19, lot L2b4: AD1, AR2, RC5, FD5): a
 * `FreeContainer` is a surface, a projection is defined by a live list of it.
 */
import { createFreeContainer } from '@warfog/crafter'
import type { ReadonlyBatch } from '@warfog/crafter'
import { attachContainer } from '../src/adapters/container'
import type { Chain, FlushReport } from '../src/core'
import {
  chain, contentDiff, contentIdentityDiff, countAgg, countOf, groupOf, itemsAt, listOf, oracle, recSink, shape, sumAgg,
} from './rig'
import type { RecSink } from './rig'
import { reportOf } from './bare'

const item = (id: string, over: Record<string, unknown> = {}): any => ({ $id: id, name: id, n: 1, ...over })

const CHAINS: Chain[] = [
  chain([shape((u: any) => ({ name: u.name, n: u.n }))], listOf()),
  chain([], countOf),
  chain([], groupOf((u: any) => u.n, [countAgg, sumAgg((u: any) => u.n)])),
]

function client(input: any) {
  const owner: any = createFreeContainer({ input, origin: 'o' } as any)
  const c = owner.container
  const ad = attachContainer(c)
  c.subscribe((b: ReadonlyBatch) => ad.feed(b))
  const views = CHAINS.map(ch => {
    const sink = recSink()
    return { ch, sink, view: ad.define(c.root.units, ch, sink) }
  })
  const me = {
    owner, c, ad, views,
    /** every projection equals its recomputation, the hand oracle and the mirror */
    agrees(): void {
      const items = itemsAt(c.getHydration().state, '/units')
      for (const v of views) {
        expect(v.sink.errors).toEqual([])
        expect(v.view.state).toBe('live')
        expect(contentDiff(v.view.content(), oracle(items, v.ch))).toBeNull()
        expect(contentDiff(v.view.content(), ad.recompute(v.view))).toBeNull()
        expect(contentIdentityDiff(v.sink.content(), v.view.content())).toBeNull()
      }
    },
    /** one write of the owner, one flush, no fault */
    write(entry: any): FlushReport {
      owner.reconcile(entry)
      const rep = ad.flush()
      expect(rep.faults).toEqual([])
      return rep
    },
  }
  return me
}

const paths = (rep: FlushReport, views: ReadonlyArray<{ view: any }>): string[] => views.map(v => reportOf(rep, v.view).path)

describe('AR2 AD1: projections on a list of a real free container', () => {
  it('AD1 RC5 define by a live list, built at the first flush', () => {
    const w = client({ units: [item('a'), item('b')] })
    expect(w.views[0].view.path).toBe('/units')
    expect(paths(w.ad.flush(), w.views)).toEqual(['build', 'build', 'build'])
    w.agrees()
  })

  it('AR2 FD3 RC5 items added, removed, moved and changed: after each flush the delta path agrees', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(id => item(id))
    const w = client({ units: [a, b, c] })
    w.ad.flush()
    for (const units of [
      [a, b, c, d], [a, c, d], [d, a, c], [d, item('a', { n: 2 }), c], [c, item('e', { n: 3 }), d, item('a', { n: 2 })], [], [b, a],
    ]) {
      const rep = w.write({ units })
      expect(rep.projections.map(p => p.path)).not.toContain('build')
      w.agrees()
    }
  })

  it.each<[string, any]>([
    ['disappears', { tick: 1 }],
    ['takes a leaf', { units: 5 }],
  ])('FD5 the key that holds the source %s: lost; it holds a list again: built, by assign', (_n, gone) => {
    const w = client({ units: [item('a')] })
    w.ad.flush()
    w.views.forEach(v => { v.sink.calls.length = 0 })
    expect(paths(w.write(gone), w.views)).toEqual(['lost', 'lost', 'lost'])
    w.views.forEach(v => expect(v.sink.calls).toEqual([]))
    expect(w.views.map(v => v.view.state)).toEqual(['lost', 'lost', 'lost'])
    expect(paths(w.write({ units: [item('b'), item('c')] }), w.views)).toEqual(['build', 'build', 'build'])
    w.views.forEach(v => expect(v.sink.calls.map(x => x.kind)).toEqual(['assign']))
    w.agrees()
  })
})
