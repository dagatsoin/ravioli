/**
 * Native `reverse()` and `sort(compare)` on lists (spec/API.md section 5, lot T2; choices 35 to 38).
 * Red until the core has them, and for that reason only: every other member used here exists already.
 *
 * Rules under test: moves (same instances, same ids, no death); the id of a primitive cell follows its value; the
 * patches are chosen from the net change (choice 52, which revises choice 36): the existing `move` through the limbo,
 * as few as the net change needs, when at most 2 residents (or one in 16) must move, else one `reorder` carrying the
 * new order (the thresholds and the other collections are in reorder-patch.test.ts); a reorder with no net effect
 * emits nothing and wakes nobody; the order channel wakes, `length` never, `at(i)` follows the occupant; a refused
 * step gives the order and the identities back; a comparator error leaves the list intact and does not doom the step.
 */
import { idOf, isAlive, list, map, model, num, set, str } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { expectCode, feed, replicaOf, rigOf, wireOf } from './fixtures'

const Item = model('Item', { n: num, label: str })
const Bag = model('Bag', {
  name: str,
  items: list(Item),
  other: list(Item),
  nums: list(num),
  words: list(str),
  scores: map(num),
  tags: set(str),
})

const Cell = model('Cell', { items: list(Item) })
const Holder = model('Holder', { cells: list(Cell) })

const item = (n: number, label: string): { n: number; label: string } => ({ n, label })

/** Items 0..4 with a visible order (n = 5, 3, 4, 1, 2) and ties in `grp`-style sorts built by the tests. */
const bagRig = (extra: { items?: any[]; nums?: number[]; words?: string[] } = {}): any =>
  rigOf(
    Bag,
    {
      name: 'bag',
      items: extra.items ?? [item(5, 'a'), item(3, 'b'), item(4, 'c'), item(1, 'd'), item(2, 'e')],
      other: [item(9, 'z')],
      nums: extra.nums ?? [30, 10, 20, 40],
      words: extra.words ?? ['pear', 'apple', 'fig'],
      scores: { s: 1 },
      tags: ['t'],
    },
    { inverse: true },
  )

const byN = (a: any, b: any): number => a.n - b.n
const numAsc = (a: number, b: number): number => a - b
const ids = (l: any): string[] => l.toArray().map((x: any) => idOf(x))
const labels = (l: any): string[] => l.toArray().map((x: any) => x.label)

/** The cells `{ id, value }` of a list field, read from the wire form of a container. Works for primitives too. */
const cells = (c: any, field: string): Array<{ id: string; value: any }> =>
  wireOf(c)[field].$list.map((x: any) => ({ id: x.$id, value: x.value.$id !== undefined ? x.value.$id : x.value }))

/** Length of the longest increasing subsequence. */
function lis(seq: number[]): number {
  const tails: number[] = []
  for (const x of seq) {
    let lo = 0
    let hi = tails.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (tails[mid] < x) lo = mid + 1
      else hi = mid
    }
    tails[lo] = x
  }
  return tails.length
}

const limboMoves = (patches: any[]): any[] => patches.filter(p => p.op === 'move' && String(p.path).startsWith('/$limbo/'))

/**
 * Runs `reorder` on `list`, checks what must hold for any reorder, and returns the pieces.
 * `field` is the list field of the Bag; `rig` has `inverse: true`.
 */
function play(field: string, reorder: (l: any) => void, rig: any = bagRig()): { rig: any; before: string[]; after: string[]; patches: any[] } {
  const wireBefore = wireOf(rig.c)
  const before = cells(rig.c, field).map(x => x.id)
  const replica = replicaOf(Bag, rig.c)
  rig.c.transaction(() => reorder(rig.root[field]))
  expect(rig.batches).toHaveLength(1)
  const batch = rig.batches[0]
  const after = cells(rig.c, field).map(x => x.id)

  // the form follows the net change (choice 52): with `m` residents to move out of `r` (n minus the longest run of cells
  // that keep their relative order), one `reorder` when m >= 3 and 16 * m > r, else only moves, as few as `m`
  expect(batch.patches.length).toBeGreaterThan(0)
  const r = before.length
  const m = r - lis(after.map(id => before.indexOf(id)))
  if (m >= 3 && 16 * m > r) {
    expect(batch.patches).toEqual([{ op: 'reorder', path: `/${field}`, order: after }])
    expect(batch.inverse).toEqual([{ op: 'reorder', path: `/${field}`, order: before }])
  } else {
    expect(batch.patches.every((p: any) => p.op === 'move')).toBe(true)
    expect(limboMoves(batch.patches)).toHaveLength(m)
  }
  // replays on the previous wire, the inverse gives it back (strict applier)
  expect(fingerprint(applyPatches(wireBefore, batch.patches))).toBe(fingerprint(wireOf(rig.c)))
  expect(fingerprint(applyPatches(wireOf(rig.c), batch.inverse))).toBe(fingerprint(wireBefore))
  // a replica fed with the batch ends in the same state, with the same cells in the same order
  const replicaItems: any[] = replica.root.items.toArray()
  feed(replica, batch)
  expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
  expect(cells(replica, field).map(x => x.id)).toEqual(after)
  // identities survive on the replica: every item instance is still alive, and is still the instance of its id
  const byId = new Map<string, any>(replicaItems.map(x => [idOf(x), x]))
  replicaItems.forEach(x => expect(isAlive(x)).toBe(true))
  replica.root.items.toArray().forEach((x: any) => expect(x).toBe(byId.get(idOf(x))))
  return { rig, before, after, patches: batch.patches }
}

describe('reverse(): a move of the same instances', () => {
  it('reverses a list of models: same instances, same ids, nothing dies, length unchanged', () => {
    const rig = bagRig()
    const was = rig.root.items.toArray()
    const wasIds = ids(rig.root.items)
    rig.c.transaction(() => { rig.root.items.reverse() })
    expect(rig.root.items.toArray()).toEqual(was.slice().reverse())
    rig.root.items.toArray().forEach((x: any, i: number) => expect(x).toBe(was[was.length - 1 - i]))
    expect(ids(rig.root.items)).toEqual(wasIds.slice().reverse())
    was.forEach((x: any) => expect(isAlive(x)).toBe(true))
    expect(rig.root.items.length).toBe(5)
    expect(rig.root.items.at(0)).toBe(was[4])
  })

  it('returns undefined and works on an even and an odd length, and on one and zero elements', () => {
    const rig = bagRig({ items: [item(1, 'a'), item(2, 'b')] })
    let result: any = 'unset'
    rig.c.transaction(() => { result = rig.root.items.reverse() })
    expect(result).toBeUndefined()
    expect(labels(rig.root.items)).toEqual(['b', 'a'])
    const one = bagRig({ items: [item(1, 'a')] })
    one.c.transaction(() => { one.root.items.reverse() })
    expect(labels(one.root.items)).toEqual(['a'])
    expect(one.batches).toHaveLength(0)
    const none = bagRig({ items: [] })
    none.c.transaction(() => { none.root.items.reverse() })
    expect(none.root.items.length).toBe(0)
    expect(none.batches).toHaveLength(0)
  })

  it('emits one reorder (5 cells reversed: 4 of 5 must move, 64 > 5); the batch replays, the inverse undoes, a replica follows', () => {
    const { patches, before, after } = play('items', l => l.reverse())
    // 5 cells reversed: only the middle one can stay, 4 would move through the limbo: that is a reorder now
    expect(patches).toEqual([{ op: 'reorder', path: '/items', order: after }])
    expect(limboMoves(patches)).toHaveLength(0)
    expect(after).toEqual(before.slice().reverse())
  })

  it('a reverse of 3 elements is still two round trips through the limbo (m = 2)', () => {
    const { patches } = play('items', l => l.reverse(), bagRig({ items: [item(1, 'a'), item(2, 'b'), item(3, 'c')] }))
    expect(limboMoves(patches)).toHaveLength(2)
    expect(patches.every((p: any) => p.op === 'move')).toBe(true)
  })

  it('reverse of two elements moves one of them', () => {
    const { patches } = play('items', l => l.reverse(), bagRig({ items: [item(1, 'a'), item(2, 'b')] }))
    expect(limboMoves(patches)).toHaveLength(1)
  })

  it('a list of primitives: the id of a cell follows its value; one reorder of the cell ids, no replace, no remove, no add', () => {
    const rig = bagRig()
    const before = cells(rig.c, 'nums')
    const { patches } = play('nums', l => l.reverse(), rig)
    expect(cells(rig.c, 'nums')).toEqual(before.slice().reverse())
    expect(rig.root.nums.toArray()).toEqual([40, 20, 10, 30])
    // 4 cells reversed: 3 must move (48 > 4), the key of a cell is its id
    expect(patches).toEqual([{ op: 'reorder', path: '/nums', order: before.map(x => x.id).reverse() }])
  })

  it('a list of strings too', () => {
    const rig = bagRig()
    const before = cells(rig.c, 'words')
    play('words', l => l.reverse(), rig)
    expect(cells(rig.c, 'words')).toEqual(before.slice().reverse())
    expect(rig.root.words.toArray()).toEqual(['fig', 'apple', 'pear'])
  })

  it('reverse does not touch another list of the same model', () => {
    const rig = bagRig()
    const other = ids(rig.root.other)
    rig.c.transaction(() => { rig.root.items.reverse() })
    expect(ids(rig.root.other)).toEqual(other)
  })
})

describe('sort(compare): a stable move of the same instances', () => {
  it('sorts a list of models by the comparator: same instances, same ids, nothing dies', () => {
    const rig = bagRig()
    const was = rig.root.items.toArray()
    const wasIds = ids(rig.root.items)
    let result: any = 'unset'
    rig.c.transaction(() => { result = rig.root.items.sort(byN) })
    expect(result).toBeUndefined()
    expect(rig.root.items.toArray().map((x: any) => x.n)).toEqual([1, 2, 3, 4, 5])
    expect(labels(rig.root.items)).toEqual(['d', 'e', 'b', 'c', 'a'])
    expect(ids(rig.root.items)).toEqual(['d', 'e', 'b', 'c', 'a'].map(l => wasIds[was.findIndex((x: any) => x.label === l)]))
    rig.root.items.toArray().forEach((x: any) => expect(was).toContain(x))
    was.forEach((x: any) => expect(isAlive(x)).toBe(true))
    expect(rig.root.items.length).toBe(5)
  })

  it('emits one reorder; replays, inverse, replica', () => {
    // positions after the sort, in the old numbering: d=3 e=4 b=1 c=2 a=0 -> longest kept run 3,4 or 1,2: 2, so 3 residents
    // move out of 5: 3 >= 3 and 48 > 5, a reorder (not three round trips through the limbo)
    const { patches, after } = play('items', l => l.sort(byN))
    expect(patches).toEqual([{ op: 'reorder', path: '/items', order: after }])
  })

  it('a sort that needs one or two residents to move stays in moves', () => {
    // n = 1 3 2 4: a c b d, the two middle ones swap: 1 move
    const { patches } = play('items', l => l.sort(byN), bagRig({ items: [item(1, 'a'), item(3, 'b'), item(2, 'c'), item(4, 'd')] }))
    expect(limboMoves(patches)).toHaveLength(1)
    expect(patches.every((p: any) => p.op === 'move')).toBe(true)
  })

  it('a descending comparator, and a comparator on a text field', () => {
    play('items', l => l.sort((a: any, b: any) => b.n - a.n))
    const rig = bagRig()
    play('items', l => l.sort((a: any, b: any) => b.label.localeCompare(a.label)), rig)
    expect(labels(rig.root.items)).toEqual(['e', 'd', 'c', 'b', 'a'])
  })

  it('a list of numbers and a list of strings: the id of a cell follows its value', () => {
    const rig = bagRig()
    const nums = cells(rig.c, 'nums')
    const words = cells(rig.c, 'words')
    const sortedNums = nums.slice().sort((a, b) => a.value - b.value)
    const sortedWords = words.slice().sort((a, b) => a.value.localeCompare(b.value))
    const a = play('nums', l => l.sort(numAsc), rig)
    expect(cells(rig.c, 'nums')).toEqual(sortedNums)
    expect(a.patches.some((p: any) => p.op !== 'move')).toBe(false)
    const rig2 = bagRig()
    const b = play('words', l => l.sort((x: string, y: string) => x.localeCompare(y)), rig2)
    expect(cells(rig2.c, 'words')).toEqual(sortedWords)
    expect(b.patches.some((p: any) => p.op !== 'move')).toBe(false)
  })

  it('the comparator receives elements of the list (instances for models, values for primitives), never undefined', () => {
    const rig = bagRig()
    const seen: any[] = []
    const members = rig.root.items.toArray()
    rig.c.transaction(() => { rig.root.items.sort((a: any, b: any) => { seen.push(a, b); return a.n - b.n }) })
    expect(seen.length).toBeGreaterThan(0)
    seen.forEach(x => expect(members).toContain(x))
    const seenNums: any[] = []
    rig.c.transaction(() => { rig.root.nums.sort((a: number, b: number) => { seenNums.push(a, b); return a - b }) })
    seenNums.forEach(x => expect([10, 20, 30, 40]).toContain(x))
  })

  it('is stable on a list of models: equal elements keep their relative order, ascending and descending', () => {
    const rows = [item(2, 'a'), item(1, 'b'), item(2, 'c'), item(1, 'd'), item(3, 'e'), item(2, 'f')]
    const asc = bagRig({ items: rows })
    asc.c.transaction(() => { asc.root.items.sort(byN) })
    expect(labels(asc.root.items)).toEqual(['b', 'd', 'a', 'c', 'f', 'e'])
    const desc = bagRig({ items: rows })
    desc.c.transaction(() => { desc.root.items.sort((a: any, b: any) => b.n - a.n) })
    expect(labels(desc.root.items)).toEqual(['e', 'a', 'c', 'f', 'b', 'd'])
  })

  it('is stable on a long list (n mod 3 over 60 elements)', () => {
    const rows = Array.from({ length: 60 }, (_, i) => item(i % 3, `r${i}`))
    const rig = bagRig({ items: rows })
    rig.c.transaction(() => { rig.root.items.sort(byN) })
    const expected = rows.slice().sort(byN).map(r => r.label)
    expect(labels(rig.root.items)).toEqual(expected)
  })

  it('is stable on a list of primitives: equal values keep the relative order of their cells', () => {
    const rig = bagRig({ words: ['b', 'a', 'b', 'a', 'c'] })
    const before = cells(rig.c, 'words')
    rig.c.transaction(() => { rig.root.words.sort((x: string, y: string) => x.localeCompare(y)) })
    const [b0, a1, b2, a3, c4] = before
    expect(cells(rig.c, 'words')).toEqual([a1, a3, b0, b2, c4])
  })

  it('a comparator that always says 0 changes nothing: no batch', () => {
    const rig = bagRig()
    const was = rig.root.items.toArray()
    rig.c.transaction(() => { rig.root.items.sort(() => 0) })
    expect(rig.root.items.toArray()).toEqual(was)
    rig.root.items.toArray().forEach((x: any, i: number) => expect(x).toBe(was[i]))
    expect(rig.batches).toHaveLength(0)
  })

  it('sort and reverse combine with the other list operations of the step', () => {
    const rig = bagRig()
    const was = rig.root.items.toArray()
    const replica = replicaOf(Bag, rig.c)
    const replicaWas = replica.root.items.toArray()
    rig.c.transaction(() => {
      rig.root.items.sort(byN) // d e b c a
      rig.root.items.reverse() // a c b e d
      rig.root.items.pop() // d dies
      rig.root.items.at(0).label = 'A'
    })
    expect(labels(rig.root.items)).toEqual(['A', 'c', 'b', 'e'])
    expect(isAlive(was[3])).toBe(false)
    ;[was[0], was[1], was[2], was[4]].forEach((x: any) => expect(isAlive(x)).toBe(true))
    feed(replica, rig.batches[0])
    expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
    expect(isAlive(replicaWas[3])).toBe(false)
    expect(replica.root.items.at(0)).toBe(replicaWas[0])
    expect(replica.root.items.at(3)).toBe(replicaWas[4])
  })
})

describe('a reorder with no net effect is no change: no batch, no batch number, no wake-up', () => {
  it('sort on a list that is already in order', () => {
    const rig = bagRig({ items: [item(1, 'a'), item(2, 'b'), item(3, 'c')], nums: [1, 2, 3] })
    let runs = 0
    rig.c.autorun(() => { runs++; rig.root.items.toArray(); rig.root.nums.toArray() })
    rig.c.transaction(() => { rig.root.items.sort(byN); rig.root.nums.sort(numAsc) })
    expect(rig.batches).toHaveLength(0)
    expect(rig.c.batchId).toBe(0)
    expect(runs).toBe(1)
  })

  it('reverse twice in the same step', () => {
    const rig = bagRig()
    const was = rig.root.items.toArray()
    let runs = 0
    rig.c.autorun(() => { runs++; rig.root.items.toArray(); rig.root.nums.toArray() })
    rig.c.transaction(() => {
      rig.root.items.reverse()
      rig.root.items.reverse()
      rig.root.nums.reverse()
      rig.root.nums.reverse()
    })
    expect(rig.batches).toHaveLength(0)
    expect(rig.c.batchId).toBe(0)
    expect(runs).toBe(1)
    rig.root.items.toArray().forEach((x: any, i: number) => expect(x).toBe(was[i]))
  })

  it('a chain of reorders that ends elsewhere than it began is one change, one batch, one wake', () => {
    const rig = bagRig()
    let runs = 0
    rig.c.autorun(() => { runs++; rig.root.items.toArray() })
    rig.c.transaction(() => {
      rig.root.items.sort(byN)
      rig.root.items.sort((a: any, b: any) => b.n - a.n)
      rig.root.items.sort(byN)
      rig.root.items.reverse()
    })
    // n = 5 3 4 1 2 ends as 5 4 3 2 1: a real change
    expect(labels(rig.root.items)).toEqual(['a', 'c', 'b', 'e', 'd'])
    expect(rig.batches).toHaveLength(1)
    expect(runs).toBe(2)
  })

  it('a sort and its opposite sort in one step', () => {
    const rig = bagRig({ items: [item(1, 'a'), item(2, 'b'), item(3, 'c')] })
    let runs = 0
    rig.c.autorun(() => { runs++; rig.root.items.toArray() })
    rig.c.transaction(() => { rig.root.items.sort((a: any, b: any) => b.n - a.n); rig.root.items.sort(byN) })
    expect(rig.batches).toHaveLength(0)
    expect(runs).toBe(1)
  })

  it('a reorder that comes back to the starting order through other moves in the same step', () => {
    const rig = bagRig()
    let runs = 0
    rig.c.autorun(() => { runs++; rig.root.items.toArray() })
    rig.c.transaction(() => {
      rig.root.items.reverse()
      rig.root.items.swap(0, 4)
      rig.root.items.swap(1, 3)
    })
    expect(rig.batches).toHaveLength(0)
    expect(runs).toBe(1)
  })

  it('a list of 0 or 1 elements, and a reorder inside a step that wrote nothing else', () => {
    const rig = bagRig({ items: [item(1, 'a')], nums: [] })
    let runs = 0
    rig.c.autorun(() => { runs++; rig.root.items.toArray(); rig.root.nums.toArray() })
    rig.c.transaction(() => { rig.root.items.reverse(); rig.root.items.sort(byN); rig.root.nums.reverse(); rig.root.nums.sort(numAsc) })
    expect(rig.batches).toHaveLength(0)
    expect(rig.c.batchId).toBe(0)
    expect(runs).toBe(1)
  })
})

describe('a refused step gives the order and the identities back', () => {
  const failing = (rig: any, body: () => void): void => {
    expect(() => rig.c.transaction(() => { body(); throw new Error('refused') })).toThrow('refused')
  }

  it('reverse and sort on models: same order, same instances, same ids, no batch, no number', () => {
    const rig = bagRig()
    const was = rig.root.items.toArray()
    const wasIds = ids(rig.root.items)
    failing(rig, () => { rig.root.items.reverse(); rig.root.items.sort(byN); rig.root.items.reverse() })
    rig.root.items.toArray().forEach((x: any, i: number) => expect(x).toBe(was[i]))
    expect(ids(rig.root.items)).toEqual(wasIds)
    was.forEach((x: any) => expect(isAlive(x)).toBe(true))
    expect(rig.batches).toHaveLength(0)
    expect(rig.c.batchId).toBe(0)
  })

  it('reverse and sort on primitives: same values at the same places, same cell ids', () => {
    const rig = bagRig()
    const nums = cells(rig.c, 'nums')
    const words = cells(rig.c, 'words')
    failing(rig, () => { rig.root.nums.reverse(); rig.root.words.sort((a: string, b: string) => a.localeCompare(b)) })
    expect(cells(rig.c, 'nums')).toEqual(nums)
    expect(cells(rig.c, 'words')).toEqual(words)
    expect(rig.root.nums.toArray()).toEqual([30, 10, 20, 40])
    expect(rig.batches).toHaveLength(0)
  })

  it('the next step starts from the restored state: the batch is the one of that step alone', () => {
    const rig = bagRig()
    failing(rig, () => { rig.root.items.reverse() })
    rig.c.transaction(() => { rig.root.items.swap(0, 1) })
    expect(rig.batches).toHaveLength(1)
    expect(rig.c.batchId).toBe(1)
    expect(labels(rig.root.items)).toEqual(['b', 'a', 'c', 'd', 'e'])
  })

  it('a refused step wakes nobody', () => {
    const rig = bagRig()
    let runs = 0
    rig.c.autorun(() => { runs++; rig.root.items.toArray(); rig.root.items.at(0) })
    failing(rig, () => { rig.root.items.reverse() })
    expect(runs).toBe(1)
  })
})

describe('wake-ups of a reorder', () => {
  it('the order channel wakes once per commit, by iteration, toArray and spread, when the net order changes', () => {
    const readers: Array<[string, (l: any) => unknown]> = [
      ['toArray()', l => l.toArray().map((x: any) => idOf(x))],
      ['for...of', l => { const r: string[] = []; for (const x of l) r.push(idOf(x)); return r }],
      ['spread', l => [...l].map((x: any) => idOf(x))],
    ]
    for (const [, read] of readers) {
      const rig = bagRig()
      let runs = 0
      rig.c.autorun(() => { runs++; read(rig.root.items) })
      rig.c.transaction(() => { rig.root.items.reverse() })
      expect(runs).toBe(2)
      rig.c.transaction(() => { rig.root.items.sort(byN) })
      expect(runs).toBe(3)
      rig.c.transaction(() => { rig.root.items.reverse(); rig.root.items.sort(byN); rig.root.items.reverse() })
      expect(runs).toBe(4) // three reorders, one wake
    }
  })

  it('a list of primitives read by iteration wakes too', () => {
    const rig = bagRig()
    let runs = 0
    rig.c.autorun(() => { runs++; rig.root.nums.toArray() })
    rig.c.transaction(() => { rig.root.nums.reverse() })
    expect(runs).toBe(2)
    rig.c.transaction(() => { rig.root.nums.sort(numAsc) })
    expect(runs).toBe(3)
  })

  it('length is never woken: a reorder does not change it', () => {
    const rig = bagRig()
    let runs = 0
    rig.c.autorun(() => { runs++; void rig.root.items.length; void rig.root.nums.length })
    rig.c.transaction(() => { rig.root.items.reverse(); rig.root.nums.reverse() })
    rig.c.transaction(() => { rig.root.items.sort(byN); rig.root.nums.sort(numAsc) })
    expect(runs).toBe(1)
  })

  it('at(i) follows the occupant: reverse of 5 changes positions 0, 1, 3, 4 and not the middle one', () => {
    const rig = bagRig()
    const seen: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 }
    for (let i = 0; i < 5; i++) rig.c.autorun(() => { seen[i]++; rig.root.items.at(i) })
    rig.c.transaction(() => { rig.root.items.reverse() })
    expect(seen).toEqual({ 0: 2, 1: 2, 2: 1, 3: 2, 4: 2 })
  })

  it('at(i) after a sort: woken only where the occupant is another instance', () => {
    // n = 1 3 2 4 (a b c d), sorted: a c b d: positions 0 and 3 keep theirs
    const rig = bagRig({ items: [item(1, 'a'), item(3, 'b'), item(2, 'c'), item(4, 'd')] })
    const seen: number[] = [0, 0, 0, 0]
    for (let i = 0; i < 4; i++) rig.c.autorun(() => { seen[i]++; rig.root.items.at(i) })
    rig.c.transaction(() => { rig.root.items.sort(byN) })
    expect(seen).toEqual([1, 2, 2, 1])
  })

  it('at(i) on a list of primitives follows the value at i', () => {
    const rig = bagRig({ nums: [1, 3, 2] })
    const seen: number[] = [0, 0, 0]
    for (let i = 0; i < 3; i++) rig.c.autorun(() => { seen[i]++; rig.root.nums.at(i) })
    rig.c.transaction(() => { rig.root.nums.sort(numAsc) }) // 1 2 3: positions 1 and 2 change
    expect(seen).toEqual([1, 2, 2])
  })

  it('a leaf read through a fixed position and a reader of an element field are woken by the occupant only', () => {
    const rig = bagRig()
    const titles: string[] = []
    rig.c.autorun(() => { titles.push(rig.root.items.at(2).label) })
    rig.c.transaction(() => { rig.root.items.reverse() }) // the middle one stays
    expect(titles).toEqual(['c'])
    rig.c.transaction(() => { rig.root.items.swap(0, 4) })
    expect(titles).toEqual(['c']) // position 2 untouched
    rig.c.transaction(() => { rig.root.items.sort(byN) })
    expect(titles.length).toBeGreaterThan(1)
  })

  it('a reader of another list is not woken', () => {
    const rig = bagRig()
    let runs = 0
    rig.c.autorun(() => { runs++; rig.root.other.toArray(); rig.root.words.toArray(); void rig.root.name })
    rig.c.transaction(() => { rig.root.items.reverse(); rig.root.nums.reverse() })
    expect(runs).toBe(1)
  })

  it('an observer of the leaves of the elements is not woken by a reorder (it does not read the order)', () => {
    const rig = bagRig()
    const members = rig.root.items.toArray()
    let runs = 0
    rig.c.autorun(() => { runs++; members.forEach((x: any) => x.label) })
    rig.c.transaction(() => { rig.root.items.reverse(); rig.root.items.sort(byN) })
    expect(runs).toBe(1)
  })

  it('a replica: the batch of a reorder wakes the iterating autorun once; the batch of a no-op reorder does not exist', () => {
    const rig = bagRig()
    const replica = replicaOf(Bag, rig.c)
    let runs = 0
    let lengthRuns = 0
    replica.autorun(() => { runs++; replica.root.items.toArray().map((x: any) => idOf(x)) })
    replica.autorun(() => { lengthRuns++; void replica.root.items.length })
    rig.c.transaction(() => { rig.root.items.reverse() })
    feed(replica, rig.batches[0])
    expect(runs).toBe(2)
    expect(lengthRuns).toBe(1)
    rig.c.transaction(() => { rig.root.items.reverse(); rig.root.items.reverse() })
    expect(rig.batches).toHaveLength(1)
    expect(runs).toBe(2)
  })

  it('a computed that reads the order is recomputed after a reorder, not after a no-op one', () => {
    const rig = bagRig()
    let runs = 0
    const first = rig.c.computed(() => { runs++; return rig.root.items.at(0).label })
    expect(first.get()).toBe('a')
    rig.c.transaction(() => { rig.root.items.reverse() })
    expect(first.get()).toBe('e')
    expect(runs).toBe(2)
    rig.c.transaction(() => { rig.root.items.reverse(); rig.root.items.reverse() })
    expect(first.get()).toBe('e')
    expect(runs).toBe(2)
  })
})

describe('the comparator fails', () => {
  const boom = new Error('comparator failed')

  it('the error reaches the caller as it is; the list keeps its order, its instances and its ids', () => {
    const rig = bagRig()
    const was = rig.root.items.toArray()
    const wasIds = ids(rig.root.items)
    let thrown: any
    rig.c.transaction(() => {
      try {
        rig.root.items.sort(() => { throw boom })
      } catch (e) {
        thrown = e
      }
      rig.root.name = 'went on'
    })
    expect(thrown).toBe(boom)
    rig.root.items.toArray().forEach((x: any, i: number) => expect(x).toBe(was[i]))
    expect(ids(rig.root.items)).toEqual(wasIds)
    was.forEach((x: any) => expect(isAlive(x)).toBe(true))
  })

  it('it does not doom the step: the step goes on and commits what else it did', () => {
    const rig = bagRig()
    let thrown: any
    rig.c.transaction(() => {
      try {
        rig.root.items.sort(() => { throw boom })
      } catch (e) {
        thrown = e // swallowed
      }
      rig.root.name = 'went on'
    })
    expect(thrown).toBe(boom)
    expect(rig.root.name).toBe('went on')
    expect(rig.batches).toHaveLength(1)
    expect(rig.batches[0].patches).toEqual([{ op: 'replace', path: '/name', value: 'went on' }])
  })

  it('a failure on the third comparison leaves the list as it was, on models and on primitives', () => {
    const rig = bagRig()
    const was = rig.root.items.toArray()
    const nums = cells(rig.c, 'nums')
    let calls = 0
    const third = (a: any, b: any): number => {
      if (++calls === 3) throw boom
      return typeof a === 'number' ? a - b : a.n - b.n
    }
    rig.c.transaction(() => {
      expect(() => rig.root.items.sort(third)).toThrow(boom)
      calls = 0
      expect(() => rig.root.nums.sort(third)).toThrow(boom)
    })
    rig.root.items.toArray().forEach((x: any, i: number) => expect(x).toBe(was[i]))
    expect(cells(rig.c, 'nums')).toEqual(nums)
    expect(rig.batches).toHaveLength(0)
  })

  it('what the step reordered before the failure stays reordered (the failure undoes only itself)', () => {
    const rig = bagRig()
    const wasIds = ids(rig.root.items)
    rig.c.transaction(() => {
      rig.root.items.reverse()
      expect(() => rig.root.items.sort(() => { throw boom })).toThrow(boom)
      expect(ids(rig.root.items)).toEqual(wasIds.slice().reverse())
    })
    expect(ids(rig.root.items)).toEqual(wasIds.slice().reverse())
    expect(rig.batches).toHaveLength(1)
  })

  it('an error left uncaught refuses the step like any error of the step function, state intact', () => {
    const rig = bagRig()
    const wasIds = ids(rig.root.items)
    expect(() => rig.c.transaction(() => { rig.root.items.sort(() => { throw boom }) })).toThrow(boom)
    expect(ids(rig.root.items)).toEqual(wasIds)
    expect(rig.batches).toHaveLength(0)
    rig.c.transaction(() => { rig.root.items.reverse() }) // the container is healthy afterwards
    expect(rig.batches).toHaveLength(1)
  })
})

describe('where they exist and where they do not', () => {
  it('Map and Set have neither', () => {
    const rig = bagRig()
    expect((rig.root.scores as any).reverse).toBeUndefined()
    expect((rig.root.scores as any).sort).toBeUndefined()
    expect((rig.root.tags as any).reverse).toBeUndefined()
    expect((rig.root.tags as any).sort).toBeUndefined()
    expect(typeof rig.root.items.reverse).toBe('function')
    expect(typeof rig.root.items.sort).toBe('function')
  })

  it('outside a step they throw WRITE_OUTSIDE_STEP and change nothing', () => {
    const rig = bagRig()
    const wasIds = ids(rig.root.items)
    expectCode(() => rig.root.items.reverse(), 'WRITE_OUTSIDE_STEP')
    expectCode(() => rig.root.items.sort(byN), 'WRITE_OUTSIDE_STEP')
    expectCode(() => rig.root.nums.reverse(), 'WRITE_OUTSIDE_STEP')
    expect(ids(rig.root.items)).toEqual(wasIds)
    expect(rig.batches).toHaveLength(0)
  })

  it('on a replica they run like anywhere (no read-only replica), and the next server batch is then a BATCH_GAP', () => {
    const rig = bagRig()
    const replica = replicaOf(Bag, rig.c)
    replica.transaction(() => { replica.root.items.reverse() })
    expect(replica.batchId).toBe(1)
    rig.c.transaction(() => { rig.root.items.reverse() })
    expectCode(() => feed(replica, rig.batches[0]), 'BATCH_GAP')
  })

  it('on a dead list (its owner left the tree): DEAD_INSTANCE', () => {
    const rig = rigOf(Holder, { cells: [{ items: [item(1, 'a'), item(2, 'b')] }] })
    const inner = rig.root.cells.at(0).items
    rig.c.transaction(() => { rig.root.cells.clear() })
    expectCode(() => rig.c.transaction(() => { inner.reverse() }), 'DEAD_INSTANCE')
    expectCode(() => rig.c.transaction(() => { inner.sort(byN) }), 'DEAD_INSTANCE')
  })

  it('work on a list nested in a model that is itself moved in the same step', () => {
    const rig = rigOf(Holder, { cells: [{ items: [item(2, 'a'), item(1, 'b')] }, { items: [item(3, 'c')] }] }, { inverse: true })
    const first = rig.root.cells.at(0)
    const replica = replicaOf(Holder, rig.c)
    const wire = wireOf(rig.c)
    rig.c.transaction(() => {
      first.items.sort(byN)
      rig.root.cells.reverse()
    })
    expect(rig.root.cells.at(1)).toBe(first)
    expect(labels(first.items)).toEqual(['b', 'a'])
    feed(replica, rig.batches[0])
    expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
    expect(fingerprint(applyPatches(wire, rig.batches[0].patches))).toBe(fingerprint(wireOf(rig.c)))
    expect(fingerprint(applyPatches(wireOf(rig.c), rig.batches[0].inverse))).toBe(fingerprint(wire))
  })
})
