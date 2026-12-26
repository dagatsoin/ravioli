/**
 * Lever 1 of the gap arbitration: what the readers of the "touched" lists give (`stepChanges()`, patches, rollback, nested
 * abandon, hold and undo) is that of the step in progress alone. A large step comes first everywhere: once the stores are
 * counted instead of emptied, an entry above the count, or a mark taken on the wrong length, shows in the small step after.
 */
import { isRefusal, refuse } from '../../src'
import { copyOf, expectCode, replicaOf } from './fixtures'
import { Item, Leaf, Shelf, shelf } from './touched-lists-rig'

const boom = new Error('boom')

/** Names of the nodes of the setup, taken before any write. */
function named(root: any): Map<unknown, string> {
  const names = new Map<unknown, string>([[root, 'shelf'], [root.items.at(0), 'a']])
  for (let i = 0; i < 3; i++) names.set(root.leaves.at(i), `l${i}`)
  return names
}

/** `stepChanges()` as text: `node.key<-before`, and the collections with what they held. */
function read(c: any, names: Map<unknown, string>): { slots: string[]; lists: any[]; maps: any[]; sets: any[] } {
  const s = c.stepChanges()
  const n = (v: any): any => names.get(v) ?? v
  return {
    slots: s.slots.map((x: any) => `${n(x.node)}.${x.key}<-${String(n(x.before))}`),
    lists: s.lists.map((x: any) => [`${n(x.owner)}.${x.key}`, x.linesBefore.map(n)]),
    maps: s.maps.map((x: any) => [`${n(x.owner)}.${x.key}`, x.entriesBefore]),
    sets: s.sets.map((x: any) => [`${n(x.owner)}.${x.key}`, x.valuesBefore]),
  }
}

const NOTHING = { slots: [], lists: [], maps: [], sets: [] }

/** Every list of the step gets many entries; 20 pairs are born, refer to one another and go. */
function big(c: any, root: any): void {
  root.name = 'big'
  const a = root.items.at(0)
  a.title = 'big-a'
  a.tags.push('y')
  for (let i = 0; i < 3; i++) root.leaves.at(i).title = `L${i}`
  a.to = root.leaves.at(2)
  root.fav = root.leaves.at(1)
  root.scores.set('k', 2)
  root.scores.set('m', 3)
  root.labels.add('blue')
  for (let i = 0; i < 20; i++) {
    const leaf = c.create(Leaf, { title: `b${i}` })
    const item = c.create(Item, { title: `b${i}`, tags: [], to: null })
    root.leaves.push(leaf)
    root.items.push(item)
    item.tags.push('t')
    item.to = leaf
    root.items.splice(root.items.length - 1, 1)
    root.leaves.splice(root.leaves.length - 1, 1)
  }
}

/** Two writes: a field and a list. */
function small(root: any): void {
  root.leaves.at(0).title = 'small'
  root.items.at(0).tags.push('z')
}

const snap = (c: any): string => JSON.stringify(c.getSnapshot())

type End = [string, (c: any) => void, boolean]

/** The ways the large step ends; the flag says whether its writes stay. */
const ENDS: End[] = [
  ['committed', c => { c.transaction((root: any) => { big(c, root) }) }, true],
  ['refused', c => { c.transaction((root: any) => { big(c, root); return refuse('no') }) }, false],
  ['thrown', c => { expect(() => c.transaction((root: any) => { big(c, root); throw boom })).toThrow(boom) }, false],
  ['refused by the commit checks', c => {
    expectCode(() => c.transaction((root: any) => {
      big(c, root)
      root.items.at(0).to = root.leaves.at(0)
      root.leaves.splice(0, 1)
    }), 'DANGLING_REFERENCE')
  }, false],
]

describe('lever 1 — stepChanges() carries nothing from the previous step', () => {
  it.each(ENDS)('lever 1 — after a large step %s, the next step reads only its own writes, and the one after nothing', (_what, end, stays) => {
    const { c, root } = shelf()
    const names = named(root)
    end(c)
    expect(c.stepChanges()).toBeUndefined()
    c.transaction((rt: any) => {
      expect(read(c, names)).toEqual(NOTHING)
      expect(c.hasNetChange()).toBe(false)
      small(rt)
      expect(read(c, names)).toEqual({
        slots: [`l0.title<-${stays ? 'L0' : 'l0'}`],
        lists: [['a.tags', stays ? ['x', 'y'] : ['x']]],
        maps: [],
        sets: [],
      })
    })
    c.transaction(() => { expect(read(c, names)).toEqual(NOTHING) })
  })

  it('lever 1 — a large step reads each of its writes once, maps and sets included (the reference for the steps after)', () => {
    const { c, root } = shelf()
    const names = named(root)
    c.transaction((rt: any) => {
      big(c, rt)
      expect(read(c, names)).toEqual({
        slots: ['shelf.name<-s', 'shelf.fav<-null', 'a.title<-a', 'a.to<-null', 'l0.title<-l0', 'l1.title<-l1', 'l2.title<-l2'],
        lists: [['a.tags', ['x']], ['shelf.leaves', ['l0', 'l1', 'l2']], ['shelf.items', ['a']]],
        maps: [['shelf.scores', [['k', 1]]]],
        sets: [['shelf.labels', ['red']]],
      })
    })
  })

  it('lever 1 — an empty step after a large one publishes no batch and takes no number', () => {
    const { c } = shelf()
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    c.transaction((root: any) => { big(c, root) })
    const id = c.batchId
    c.transaction(() => { expect(c.hasNetChange()).toBe(false) })
    expect([batches.length, c.batchId]).toEqual([1, id])
  })

  it('lever 1 — the batch of the small step after a large one holds its two patches and replays on a replica', () => {
    const { c } = shelf({ inverse: true })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    c.transaction((root: any) => { big(c, root) })
    const replica = replicaOf(Shelf, c)
    c.transaction((root: any) => { small(root) })
    expect(batches.length).toBe(2)
    expect(batches[1].patches).toHaveLength(2)
    expect(batches[1].inverse).toHaveLength(2)
    replica.applyBatch(copyOf(batches[1]))
    expect(snap(replica)).toBe(snap(c))
  })

  it('lever 1 — after a large step, a small one wakes only the readers of what it wrote', () => {
    const { c } = shelf()
    const runs: Record<string, number> = { l0: 0, l1: 0, m: 0, blue: 0, fav: 0 }
    c.autorun(() => { void c.root.leaves.at(0).title; runs.l0++ })
    c.autorun(() => { void c.root.leaves.at(1).title; runs.l1++ })
    c.autorun(() => { c.root.scores.get('m'); runs.m++ })
    c.autorun(() => { c.root.labels.has('blue'); runs.blue++ })
    c.autorun(() => { void c.root.fav; runs.fav++ })
    c.transaction((root: any) => { big(c, root) })
    for (const k of Object.keys(runs)) runs[k] = 0
    c.transaction((root: any) => { small(root) })
    expect(runs).toEqual({ l0: 1, l1: 0, m: 0, blue: 0, fav: 0 })
  })
})

describe('lever 1 — a refused small step after a large one undoes only its own writes', () => {
  it('lever 1 — the state is that of the large step, and the inverse index still judges its references', () => {
    const { c, root } = shelf()
    c.transaction((rt: any) => { big(c, rt) })
    const before = snap(c)
    const r = c.transaction((rt: any) => {
      rt.name = 'no'
      rt.items.at(0).to = rt.leaves.at(0)
      rt.fav = rt.leaves.at(2)
      rt.items.at(0).tags.push('no')
      rt.scores.delete('m')
      return refuse('no')
    })
    expect(isRefusal(r)).toBe(true)
    expect(snap(c)).toBe(before)
    // a.to is l2 (refused to remove), fav is l1 (nullified), nothing points at l0
    expectCode(() => c.transaction((rt: any) => { rt.leaves.splice(2, 1) }), 'DANGLING_REFERENCE')
    c.transaction((rt: any) => { rt.leaves.splice(0, 1) })
    c.transaction((rt: any) => { rt.leaves.splice(0, 1) })
    expect(root.fav).toBeNull()
    expect(root.leaves.length).toBe(1)
    expect(root.items.at(0).to).toBe(root.leaves.at(0))
  })
})

describe('lever 1 — a nested abandon inside a step that commits', () => {
  const inner = (rt: any): void => {
    rt.name = 'inner'
    rt.leaves.at(2).title = 'inner'
    rt.items.at(0).title = 'inner'
    rt.items.at(0).tags.push('i')
    rt.items.at(0).to = rt.leaves.at(2)
    rt.fav = rt.leaves.at(2)
    rt.scores.set('i', 1)
    rt.labels.add('i')
    rt.leaves.push({ title: 'i' })
  }
  const abandons: Array<[string, (c: any) => void]> = [
    ['a refusal', c => { c.transaction((rt: any) => { inner(rt); return refuse('n') }) }],
    ['a throw', c => { expect(() => c.transaction((rt: any) => { inner(rt); throw boom })).toThrow(boom) }],
  ]

  it.each(abandons)('lever 1 — abandoned by %s: stepChanges() is that of before the level, then grows with the outer writes only', (_what, abandon) => {
    const { c, root } = shelf()
    const names = named(root)
    c.transaction((rt: any) => { big(c, rt); rt.fav = null; rt.items.at(0).to = null })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    const replica = replicaOf(Shelf, c)
    c.transaction((rt: any) => {
      rt.name = 'outer'
      rt.items.at(0).tags.push('o')
      rt.fav = rt.leaves.at(1)
      const before = read(c, names)
      expect(before).toEqual({ slots: ['shelf.name<-big', 'shelf.fav<-null'], lists: [['a.tags', ['x', 'y']]], maps: [], sets: [] })
      abandon(c)
      expect(read(c, names)).toEqual(before)
      // nodes the abandoned level touched first are touched again: listed once, with their before of the root
      rt.leaves.at(2).title = 'after'
      rt.scores.set('k', 9)
      expect(read(c, names)).toEqual({
        slots: ['shelf.name<-big', 'shelf.fav<-null', 'l2.title<-L2'],
        lists: [['a.tags', ['x', 'y']]],
        maps: [['shelf.scores', [['k', 2], ['m', 3]]]],
        sets: [],
      })
    })
    expect(batches.length).toBe(1)
    expect(JSON.stringify(batches[0].patches)).not.toContain('inner')
    replica.applyBatch(copyOf(batches[0]))
    expect(snap(replica)).toBe(snap(c))
  })

  it.each(abandons)('lever 1 — abandoned by %s after a large step: the inverse index keeps the outer reference, not the inner one', (_what, abandon) => {
    const { c, root } = shelf()
    c.transaction((rt: any) => { big(c, rt); rt.fav = null; rt.items.at(0).to = null })
    c.transaction((rt: any) => {
      rt.items.at(0).to = rt.leaves.at(0)
      abandon(c)
    })
    expect(root.items.at(0).to).toBe(root.leaves.at(0))
    expectCode(() => c.transaction((rt: any) => { rt.leaves.splice(0, 1) }), 'DANGLING_REFERENCE')
    c.transaction((rt: any) => { rt.leaves.splice(2, 1) })
    expect(root.leaves.length).toBe(2)
  })

  it('lever 1 — a kept level, an abandoned one, then the outer step refused: nothing of the three remains', () => {
    const { c, root } = shelf()
    const names = named(root)
    c.transaction((rt: any) => { big(c, rt) })
    const before = snap(c)
    const r = c.transaction((rt: any) => {
      rt.name = 'outer'
      c.transaction((mid: any) => { small(mid) })
      c.transaction((other: any) => { inner(other); return refuse('n') })
      expect(read(c, names)).toEqual({ slots: ['shelf.name<-big', 'l0.title<-L0'], lists: [['a.tags', ['x', 'y']]], maps: [], sets: [] })
      return refuse('o')
    })
    expect(isRefusal(r)).toBe(true)
    expect(snap(c)).toBe(before)
    expect(root.fav).toBe(root.leaves.at(1))
    expectCode(() => c.transaction((rt: any) => { rt.leaves.splice(2, 1) }), 'DANGLING_REFERENCE')
  })
})

describe('lever 1 — a held step, its release and its undo', () => {
  /** A shelf after the large step (`fav` is l1, `a.to` is l2), with a listener. */
  function after(): { c: any; root: any; names: Map<unknown, string>; got: any[] } {
    const { c, root } = shelf()
    const names = named(root)
    c.transaction((rt: any) => { big(c, rt) })
    const got: any[] = []
    c.subscribe((b: any) => got.push(b))
    return { c, root, names, got }
  }
  const SMALL = { slots: ['l0.title<-L0'], lists: [['a.tags', ['x', 'y']]], maps: [], sets: [] }

  it('lever 1 — while held a second hold is refused (STEP_HELD), and the held step still undoes', () => {
    const { c } = after()
    const before = snap(c)
    c.hold((rt: any) => { small(rt) })
    expectCode(() => c.hold((rt: any) => { rt.name = 'second' }), 'STEP_HELD')
    expect(c.held.undoable).toBe(true)
    expect(c.held.undo()).toBe(true)
    expect(snap(c)).toBe(before)
  })

  it('lever 1 — a held step after a large one reads its own writes; after the release the next step reads only its own', () => {
    const { c, names, got } = after()
    c.hold((rt: any) => {
      expect(read(c, names)).toEqual(NOTHING)
      small(rt)
      expect(read(c, names)).toEqual(SMALL)
    })
    expect(c.stepChanges()).toBeUndefined()
    c.held.release()
    expect(c.stepChanges()).toBeUndefined()
    expect(got.map((b: any) => b.patches.length)).toEqual([2])
    c.transaction((rt: any) => {
      expect(read(c, names)).toEqual(NOTHING)
      rt.name = 'next'
      expect(read(c, names)).toEqual({ slots: ['shelf.name<-big'], lists: [], maps: [], sets: [] })
    })
    expect(got[1].patches).toHaveLength(1)
  })

  it('lever 1 — after the undo of a held step the next step reads only its own, and publishes as a twin that never held', () => {
    const h = after()
    const twin = after()
    const before = snap(h.c)
    h.c.hold((rt: any) => { rt.name = 'held'; rt.labels.delete('red'); rt.scores.delete('k'); small(rt) })
    expect(h.c.held.undo()).toBe(true)
    expect(snap(h.c)).toBe(before)
    for (const x of [h, twin]) {
      x.c.transaction((rt: any) => {
        expect(read(x.c, x.names)).toEqual(NOTHING)
        small(rt)
        expect(read(x.c, x.names)).toEqual(SMALL)
      })
    }
    expect(snap(h.c)).toBe(snap(twin.c))
    expect(h.got.map((b: any) => b.patches)).toEqual(twin.got.map((b: any) => b.patches))
  })

  it('lever 1 — the undo gives back the references, a nullify written by the commit included, and can be done again', () => {
    const { c, root } = after()
    const before = snap(c)
    const l1 = root.leaves.at(1)
    for (let i = 0; i < 3; i++) {
      c.hold((rt: any) => { rt.items.at(0).to = rt.leaves.at(0); rt.leaves.splice(1, 1) })
      expect(root.fav).toBeNull()
      expect(c.held.undo()).toBe(true)
      expect(snap(c)).toBe(before)
      expect(root.fav).toBe(l1)
      expect(root.items.at(0).to).toBe(root.leaves.at(2))
    }
    expectCode(() => c.transaction((rt: any) => { rt.leaves.splice(2, 1) }), 'DANGLING_REFERENCE')
    c.transaction((rt: any) => { rt.leaves.splice(0, 1) })
    c.transaction((rt: any) => { rt.leaves.splice(0, 1) })
    expect(root.fav).toBeNull()
  })

  it('lever 1 — a root transaction run while a step is held reads only its own writes, and the release delivers both', () => {
    const { c, names, got } = after()
    c.hold((rt: any) => { small(rt) })
    c.transaction((rt: any) => {
      expect(read(c, names)).toEqual(NOTHING)
      rt.name = 'while'
      expect(read(c, names)).toEqual({ slots: ['shelf.name<-big'], lists: [], maps: [], sets: [] })
    })
    expect(c.held.undoable).toBe(false)
    expect(c.held.undo()).toBe(false)
    c.held.release()
    expect(got.map((b: any) => b.patches.length)).toEqual([2, 1])
  })
})
