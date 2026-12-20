/**
 * The batch number does not depend on the presence of a subscriber (spec/API.md sections 3 and 5): reorders with no net
 * effect advance nothing, a real reorder advances by one, in the mode with a subscriber and in the mode without one.
 * Also: a Set `delete` then `add` of the first value in one step moves it to the end (a real order change, one batch), and an instance created but never attached
 * behaves the same in both modes.
 */
import { createContainer, isAlive, list, model, num, set, str } from '../../src'

const Item = model('Item', { n: num, label: str })
const Bag = model('Bag', { items: list(Item), nums: list(num), tags: set(str), keep: list(Item) })

const input = (): any => ({
  items: [{ n: 3, label: 'c' }, { n: 1, label: 'a' }, { n: 2, label: 'b' }],
  nums: [3, 1, 2],
  tags: ['x', 'y'],
  keep: [],
})

type Mode = 'subscribed' | 'unsubscribed'
const MODES: Mode[] = ['subscribed', 'unsubscribed']

function rig(mode: Mode): { c: any; root: any; batches: any[] } {
  const c: any = createContainer(Bag, { input: input(), origin: 'o' })
  const batches: any[] = []
  if (mode === 'subscribed') c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}

const byN = (x: any, y: any): number => x.n - y.n

describe.each(MODES)('batch number, %s', mode => {
  it('reverse() twice in one step: no batch number, no batch', () => {
    const { c, root, batches } = rig(mode)
    c.transaction(() => { root.items.reverse(); root.items.reverse() })
    expect(c.batchId).toBe(0)
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.nums.reverse(); root.nums.reverse() })
    expect(c.batchId).toBe(0)
  })

  it('reverse() twice in two steps: the number advances by one each time', () => {
    const { c, root } = rig(mode)
    c.transaction(() => root.items.reverse())
    expect(c.batchId).toBe(1)
    c.transaction(() => root.items.reverse())
    expect(c.batchId).toBe(2)
  })

  it('one reverse() advances the number by 1 (nodes and primitives), and a delivered batch has that id', () => {
    const { c, root, batches } = rig(mode)
    c.transaction(() => root.items.reverse())
    expect(c.batchId).toBe(1)
    expect(root.items.toArray().map((i: any) => i.n)).toEqual([2, 1, 3])
    c.transaction(() => root.nums.reverse())
    expect(c.batchId).toBe(2)
    expect(root.nums.toArray()).toEqual([2, 1, 3])
    if (mode === 'subscribed') expect(batches.map(b => b.id)).toEqual([1, 2])
    else expect(batches).toHaveLength(0)
  })

  it('sorting a list that is already sorted advances nothing', () => {
    const { c, root, batches } = rig(mode)
    c.transaction(() => root.items.sort(byN))
    expect(c.batchId).toBe(1)
    c.transaction(() => root.items.sort(byN))
    expect(c.batchId).toBe(1)
    c.transaction(() => { root.items.sort(byN); root.items.sort(byN) })
    expect(c.batchId).toBe(1)
    c.transaction(() => root.nums.sort((x: number, y: number) => x - y))
    expect(c.batchId).toBe(2)
    c.transaction(() => root.nums.sort((x: number, y: number) => x - y))
    expect(c.batchId).toBe(2)
    if (mode === 'subscribed') expect(batches.map(b => b.id)).toEqual([1, 2])
  })

  it('a sort that leaves the order as it is, then a real sort: the numbers follow the net changes only', () => {
    const { c, root } = rig(mode)
    c.transaction(() => root.items.sort(() => 0))
    expect(c.batchId).toBe(0)
    c.transaction(() => root.items.sort(byN))
    expect(c.batchId).toBe(1)
  })

  it('a Set delete then add of the FIRST value in one step moves it to the end: one batch', () => {
    const { c, root, batches } = rig(mode)
    c.transaction(() => { root.tags.delete('x'); root.tags.add('x') })
    expect(c.batchId).toBe(1)
    expect(batches).toHaveLength(mode === 'subscribed' ? 1 : 0)
    expect(Array.from(root.tags)).toEqual(['y', 'x'])
    expect(root.tags.size).toBe(2)
    c.transaction(() => { root.tags.add('z'); root.tags.delete('z') })
    expect(c.batchId).toBe(1)
    c.transaction(() => { root.tags.delete('x'); root.tags.add('x'); root.tags.add('w') })
    expect(c.batchId).toBe(2)
  })

  it('a Set delete then add of the LAST value (insertion order really unchanged): no change, no batch', () => {
    const { c, root, batches } = rig(mode)
    c.transaction(() => { root.tags.delete('y'); root.tags.add('y') })
    expect(c.batchId).toBe(0)
    expect(batches).toHaveLength(0)
    expect(Array.from(root.tags)).toEqual(['x', 'y'])
  })

  it('an instance created and never attached, then a write in the same step: same number as without it', () => {
    const { c, root, batches } = rig(mode)
    let orphan: any
    c.transaction(() => { orphan = c.create(Item, { n: 9, label: 'o' }) })
    expect(c.batchId).toBe(0)
    expect(batches).toHaveLength(0)
    expect(isAlive(orphan)).toBe(false)
    c.transaction(() => {
      const o = c.create(Item, { n: 8, label: 'p' })
      o.n = 80
      root.items.reverse()
    })
    expect(c.batchId).toBe(1)
    c.transaction(() => {
      const o = c.create(Item, { n: 7, label: 'q' })
      o.label = 'qq'
      root.nums.push(4)
    })
    expect(c.batchId).toBe(2)
    expect(root.items.length).toBe(3)
    if (mode === 'subscribed') {
      expect(batches.map(b => b.id)).toEqual([1, 2])
      expect(JSON.stringify(batches[1].patches)).not.toContain('"qq"')
    }
  })
})

describe('the two modes agree', () => {
  it('the same steps give the same numbers and the same hydration with and without a subscriber', () => {
    const a = rig('subscribed')
    const b = rig('unsubscribed')
    const steps: Array<(r: any) => void> = [
      r => { r.items.reverse(); r.items.reverse() },
      r => r.items.reverse(),
      r => r.items.sort(byN),
      r => r.items.sort(byN),
      r => { r.tags.delete('x'); r.tags.add('x') },
      r => r.nums.reverse(),
      r => r.nums.sort((x: number, y: number) => x - y),
      r => r.nums.sort((x: number, y: number) => x - y),
    ]
    for (const s of steps) {
      a.c.transaction(() => s(a.root))
      b.c.transaction(() => s(b.root))
      expect(b.c.batchId).toBe(a.c.batchId)
      expect(JSON.stringify(b.c.getHydration())).toBe(JSON.stringify(a.c.getHydration()))
    }
    expect(a.c.batchId).toBe(5)
  })
})
