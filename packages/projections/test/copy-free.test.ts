/**
 * The copy of a source on a real free container (spec/VIEWS.md section 19, lot L2a; AR2, FN2, SR9), written by sequences
 * of `owner.reconcile(entry)`. A bare core is loaded from `wireAt` of the hydration and fed by `subscribe`; after each
 * batch the copy equals what the new hydration holds at the path. It is the feed of a client's engine.
 */
import { createFreeContainer } from '@warfog/crafter'
import type { ReadonlyBatch } from '@warfog/crafter'
import { createEngine, wireAt } from '../src/core'
import type { Chain, Engine, Sink } from '../src/core'
import { copyWire, isCollectionWire, walkWire } from './rig'

const COUNT: Chain = { head: [], terminal: { kind: 'count' } }
const sink: Sink = { assign: () => undefined, patch: () => undefined }

interface Client {
  write(entry: any): void
  /** the source agrees with the hydration of now */
  agrees(label: string): void
  engine: Engine
  state(): any
  batches: ReadonlyBatch[]
}

function client(input: any, paths: string[]): Client {
  const owner: any = createFreeContainer({ input, origin: 'o' } as any)
  const c = owner.container
  const state = (): any => copyWire(c.getHydration().state)
  const engine = createEngine({ resolve: path => wireAt(state(), path) })
  for (const path of paths) {
    engine.define(path, COUNT, sink)
    const found = wireAt(state(), path)
    engine.load(path, found === undefined ? null : found)
  }
  const batches: ReadonlyBatch[] = []
  c.subscribe((b: ReadonlyBatch) => { batches.push(b); engine.feed(b) })
  const me: Client = {
    engine, state, batches,
    write: entry => { owner.reconcile(entry) },
    agrees: label => {
      for (const path of paths) {
        const expected = walkWire(state(), path)
        const kind = isCollectionWire(expected) ? 'present' : 'absent'
        expect([label, path, engine.sourceState(path)]).toEqual([label, path, kind])
        if (kind === 'present') expect([label, path, engine.sourceWire(path)]).toEqual([label, path, expected])
      }
    },
  }
  return me
}

/** Writes the entries in turn; after each, the batch was sealed and the copy agrees. */
const play = (w: Client, entries: any[]): void => {
  w.agrees('at the load')
  entries.forEach((entry, i) => {
    const before = w.batches.length
    w.write(entry)
    expect([i, w.batches.length]).toEqual([i, before + 1])
    w.agrees(`after write ${i}`)
  })
}

const item = (id: string, over: Record<string, unknown> = {}): any => ({ $id: id, name: id, n: 1, ...over })

describe('AR2 FN2 SR9: the copy follows a real free container', () => {
  it('AR2 FD5 a key that holds the source appears, disappears, and changes kind (remove then add)', () => {
    const w = client({ tick: 0 }, ['/units'])
    play(w, [
      { tick: 1, units: [item('a')] },
      { tick: 2 },
      { tick: 3, units: [item('b'), item('c')] },
      { tick: 4, units: 5 },
      { tick: 5, units: [item('d')] },
      { tick: 6, units: null },
      { tick: 7, units: { k: 'an object, no collection' } },
      { tick: 8, units: [] },
    ])
  })

  it('AR2 FD3 SR6 the items of a list named by $id: added, removed, moved, changed', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(id => item(id))
    const w = client({ units: [a, b, c] }, ['/units'])
    play(w, [
      { units: [a, b, c, d] },
      { units: [a, c, d] },
      { units: [d, a, c] },
      { units: [d, item('a', { n: 2 }), c] },
      { units: [c, item('e'), d, item('a', { n: 2 })] },
      { units: [] },
      { units: [b, a] },
    ])
  })

  it('AR2 FD3 an object under an item gains and loses keys, and a key changes kind', () => {
    const at = (inner: any): any => ({ units: [item('a', { inner }), item('b')] })
    const w = client(at({ $id: 'in', x: 1 }), ['/units'])
    play(w, [
      at({ $id: 'in', x: 1, y: 2 }),
      at({ $id: 'in', y: 2 }),
      at({ $id: 'in', y: 'two', z: [1, 2] }),
      at({ $id: 'in', y: { $id: 'deep', k: 1 }, z: [2] }),
      at({ $id: 'in', y: null }),
      at({ $id: 'in' }),
      at(3),
    ])
  })

  it('AR2 FD5 SR9 a source down a path of objects: the parent leaves, takes a leaf, comes back', () => {
    const w = client({ board: { $id: 'bd', units: [item('a')] } }, ['/board/units'])
    play(w, [
      { board: { $id: 'bd', units: [item('a'), item('b')] } },
      {},
      { board: { $id: 'bd2', units: [item('c')] } },
      { board: 'gone' },
      { board: { $id: 'bd3', units: [] } },
    ])
  })

  it('AR2 a Map and a list as sources of one free container, each fed its own patches', () => {
    const w = client({ byKey: new Map([['x', item('a')]]), units: [item('b')] }, ['/byKey', '/units'])
    play(w, [
      { byKey: new Map([['x', item('a', { n: 2 })], ['y', item('c')]]), units: [item('b')] },
      { byKey: new Map([['y', item('c')]]), units: [item('b', { n: 3 })] },
    ])
  })
})
