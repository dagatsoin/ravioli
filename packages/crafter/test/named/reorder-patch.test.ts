/**
 * The `reorder` patch (spec/API.md section 6, "Reordering inside a collection"; choice 52, which revises choice 36).
 * Written from the specification alone: red until the core emits and applies `reorder`.
 *
 * What is under test:
 *  - the form of a change of order is chosen from the tree before and the tree after (residents `r`, residents to move
 *    `m`; `reorder` when `m >= 3` and `16 * m > r`, else the `move` round trips), never from the methods called;
 *  - lists of models, lists of primitives (the key is the id of the cell), maps, sets;
 *  - the place of the Order phase (after the attach, before the values), the `after` of the arrivals, the path of a
 *    collection whose owner moved or sits under a newborn node;
 *  - the inverse (same collections, order before), exact on a JSON copy and through `applyBatch`;
 *  - `applyBatch` of a `reorder`: every `BAD_PATCH` case with a complete rollback, the accepted degenerate cases,
 *    identity of the instances, wake-ups identical to those of an equivalent batch of `move`;
 *  - `order` belongs to the batch (never a live view).
 *
 * The expectations on the form are written on `patches` and `inverse` exactly, so that a core that keeps the moves
 * form for a bulk change, or that emits a `reorder` for a small change, fails here.
 */
import { idOf, isAlive, lazy, list, map, model, num, set, str } from '../../src'
import { applyPatches, escapeSegment, fingerprint } from '../replay/tools/applier'
import { byPath, copyOf, expectCode, expectSameIdentities, feed, normalizeLimbo, replicaOf, rigOf, wireOf } from './fixtures'

const Item = model('Item', { n: num, label: str })
const Cell = model('Cell', { items: list(Item) })
const Nest: any = model('Nest', { items: list(Item), kids: list(lazy(() => Nest)) })
const Bag = model('Bag', {
  items: list(Item),
  more: list(Item),
  nums: list(num),
  words: list(str),
  scores: map(num),
  byKey: map(Item),
  tags: set(str),
  levels: set(num),
  cells: list(Cell),
  spare: list(Cell),
})

// ---------------------------------------------------------------------------------------------------------------------
// builders

const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i)
const mkItems = (count: number, prefix = 'i'): Array<{ n: number; label: string }> =>
  range(0, count).map(i => ({ n: i, label: `${prefix}${i}` }))

interface Sizes { items?: number; more?: number; nums?: number; words?: number; scores?: number; byKey?: number; tags?: number; levels?: number }

/** The key of the i-th entry of `scores`: one of them holds a slash, which a path must escape and `order` must not. */
const scoreKey = (i: number): string => (i === 2 ? 'a/b' : `s${i}`)

function bagInput(s: Sizes = {}, extra: Record<string, unknown> = {}): any {
  const n = (k: keyof Sizes, d: number): number => (s[k] === undefined ? d : (s[k] as number))
  const scores: Record<string, number> = {}
  range(0, n('scores', 6)).forEach(i => { scores[scoreKey(i)] = i * 10 })
  const byKey: Record<string, any> = {}
  range(0, n('byKey', 6)).forEach(i => { byKey[`k${i}`] = { n: i, label: `k${i}` } })
  return {
    items: mkItems(n('items', 8)),
    more: mkItems(n('more', 5), 'm'),
    nums: range(0, n('nums', 6)).map(i => 100 + i * 10),
    words: range(0, n('words', 6)).map(i => `w${i}`),
    scores,
    byKey,
    tags: range(0, n('tags', 6)).map(i => `t${i}`),
    levels: range(1, n('levels', 6) + 1),
    cells: [],
    spare: [],
    ...extra,
  }
}

interface Rig { schema: any; c: any; root: any; batches: any[] }
const mk = (schema: any, input: any): Rig => ({ schema, ...rigOf(schema, input, { inverse: true }) })
const bagRig = (s: Sizes = {}, extra: Record<string, unknown> = {}): Rig => mk(Bag, bagInput(s, extra))

/** Keys of a top-level collection of the root, read from the wire form (`$id`, `$key`, `String(value)`). */
function keysOf(c: any, field: string): string[] {
  const w = wireOf(c)[field]
  if (w.$list !== undefined) return w.$list.map((x: any) => x.$id)
  if (w.$map !== undefined) return w.$map.map((x: any) => x.$key)
  return w.$set.map((v: any) => String(v))
}

const idsOf = (l: any): string[] => l.toArray().map((x: any) => idOf(x))

/** Every model instance reachable from a root of `Bag` or `Nest`, by id. */
function collect(m: any, into: Map<string, any> = new Map()): Map<string, any> {
  into.set(idOf(m), m)
  for (const f of ['items', 'more', 'cells', 'spare', 'kids']) {
    const coll = m[f]
    if (coll !== undefined && coll !== null && typeof coll.toArray === 'function') for (const x of coll.toArray()) collect(x, into)
  }
  if (m.byKey !== undefined) for (const x of m.byKey.values()) collect(x, into)
  return into
}

// permutations: `perm[i]` is the index, in the order before, of the element that ends at position `i`
const reversedPerm = (r: number): number[] => range(0, r).reverse()
const lastToHead = (r: number, k: number): number[] => [...range(r - k, r).reverse(), ...range(0, r - k)]
const halvesPerm = (r: number): number[] => [...range(r / 2, r), ...range(0, r / 2)]

type Kind = 'list' | 'map' | 'set'

/** Gives the collection the order `perm` says, with the same members: `sort` on a list, `clear` then refill on a map and a set. */
function applyPerm(coll: any, kind: Kind, perm: number[]): void {
  if (kind === 'list') {
    const cur: any[] = coll.toArray()
    const rank = new Map<any, number>()
    perm.forEach((from, to) => rank.set(cur[from], to))
    coll.sort((a: any, b: any) => (rank.get(a) as number) - (rank.get(b) as number))
  } else if (kind === 'map') {
    const entries: Array<[string, any]> = Array.from(coll.entries())
    coll.clear()
    perm.forEach(i => coll.set(entries[i][0], entries[i][1]))
  } else {
    const values: any[] = Array.from(coll)
    coll.clear()
    perm.forEach(i => coll.add(values[i]))
  }
}

const reorders = (ps: any[]): any[] => ps.filter(p => p.op === 'reorder')
const limboOut = (ps: any[]): any[] => ps.filter(p => p.op === 'move' && String(p.path).startsWith('/$limbo/'))
const withoutValue = (ps: any[]): any[] => ps.map(p => { const { value, ...rest } = p; return rest })

/**
 * Runs `body` as one step on the rig and checks what must hold for any batch with a `reorder` in it or not:
 * the batch replays on a JSON copy of the wire form before the step, the inverse gives it back, a replica fed with the
 * batch ends in the same state and the same order (snapshot and wire), no instance of the replica is replaced, and the
 * inverse applied through `applyBatch` gives the wire form before the step back. `pure` says that the step creates and
 * kills nothing, so that the instances are the same after the inverse too.
 */
function play(rig: Rig, body: (root: any, c: any) => void, pure = false): { batch: any; patches: any[]; inverse: any[]; wireBefore: any; wireAfter: any } {
  const wireBefore = wireOf(rig.c)
  const replica = replicaOf(rig.schema, rig.c)
  const before = collect(replica.root)
  rig.c.transaction(() => body(rig.root, rig.c))
  expect(rig.batches).toHaveLength(1)
  const batch = rig.batches[0]
  const wireAfter = wireOf(rig.c)
  expect(fingerprint(applyPatches(wireBefore, copyOf(batch.patches)))).toBe(fingerprint(wireAfter))
  expect(fingerprint(applyPatches(wireAfter, copyOf(batch.inverse)))).toBe(fingerprint(wireBefore))
  feed(replica, batch)
  expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
  expect(fingerprint(wireOf(replica))).toBe(fingerprint(wireAfter))
  expectSameIdentities(before, collect(replica.root))
  replica.applyBatch({ id: replica.batchId + 1, origin: 'inv', patches: copyOf(batch.inverse) })
  expect(fingerprint(wireOf(replica))).toBe(fingerprint(wireBefore))
  if (pure) expectSameIdentities(before, collect(replica.root))
  return { batch, patches: batch.patches, inverse: batch.inverse, wireBefore, wireAfter }
}

/** The moves form for a collection of `n` residents: `m` round trips and nothing else; `n >= m`, and `n` never meets the reorder condition. */
function expectMovesForm(ps: any[], r: number, m: number, exact: boolean): void {
  expect(reorders(ps)).toHaveLength(0)
  expect(ps.every(p => p.op === 'move')).toBe(true)
  const n = limboOut(ps).length
  expect(ps).toHaveLength(2 * n)
  expect(n).toBeGreaterThanOrEqual(m)
  expect(n <= 2 || 16 * n <= r).toBe(true)
  if (exact) expect(n).toBe(m)
}

// ---------------------------------------------------------------------------------------------------------------------
describe('the threshold: m >= 3 and 16 * m > r (the table of the specification)', () => {
  type Row = { name: string; r: number; perm: number[]; m: number; form: 'moves' | 'reorder'; how?: 'reverse' }
  const rows: Row[] = [
    { name: 'r = 2, reversed: one move', r: 2, perm: reversedPerm(2), m: 1, form: 'moves' },
    { name: 'r = 3, reversed (m = 2): moves', r: 3, perm: reversedPerm(3), m: 2, form: 'moves' },
    { name: 'r = 3, reverse(): moves', r: 3, perm: reversedPerm(3), m: 2, form: 'moves', how: 'reverse' },
    { name: 'r = 4, reversed (m = 3, 24 > 4): reorder', r: 4, perm: reversedPerm(4), m: 3, form: 'reorder' },
    { name: 'r = 4, reverse(): reorder', r: 4, perm: reversedPerm(4), m: 3, form: 'reorder', how: 'reverse' },
    { name: 'r = 5, a b c d e becomes d e b c a (m = 3): reorder', r: 5, perm: [3, 4, 1, 2, 0], m: 3, form: 'reorder' },
    { name: 'r = 16, the two halves exchanged (k = 8, m = 8): reorder', r: 16, perm: halvesPerm(16), m: 8, form: 'reorder' },
    // (these two were the old boundary of ratio 8: with ratio 16 the last three at the head are a reorder up to r = 47)
    { name: 'r = 23, the last three at the head in reverse order (48 > 23): reorder', r: 23, perm: lastToHead(23, 3), m: 3, form: 'reorder' },
    { name: 'r = 24, the last three at the head in reverse order (48 > 24): reorder', r: 24, perm: lastToHead(24, 3), m: 3, form: 'reorder' },
    { name: 'r = 24, the last four at the head in reverse order (64 > 24): reorder', r: 24, perm: lastToHead(24, 4), m: 4, form: 'reorder' },
    { name: 'r = 47, the last three at the head in reverse order (48 > 47): reorder', r: 47, perm: lastToHead(47, 3), m: 3, form: 'reorder' },
    { name: 'r = 48, the last three at the head in reverse order (48 > 48 is false): moves', r: 48, perm: lastToHead(48, 3), m: 3, form: 'moves' },
    { name: 'r = 48, the last four at the head in reverse order (64 > 48): reorder', r: 48, perm: lastToHead(48, 4), m: 4, form: 'reorder' },
    { name: 'r = 49, the last three at the head in reverse order (48 > 49 is false): moves', r: 49, perm: lastToHead(49, 3), m: 3, form: 'moves' },
    { name: 'r = 49, the last four at the head in reverse order (64 > 49): reorder', r: 49, perm: lastToHead(49, 4), m: 4, form: 'reorder' },
    { name: 'r = 64, three residents moved (48 > 64 is false): moves', r: 64, perm: lastToHead(64, 3), m: 3, form: 'moves' },
    { name: 'r = 64, four residents moved (64 > 64 is false): moves', r: 64, perm: lastToHead(64, 4), m: 4, form: 'moves' },
    { name: 'r = 64, five residents moved (80 > 64): reorder', r: 64, perm: lastToHead(64, 5), m: 5, form: 'reorder' },
    { name: 'r = 100, 6 residents moved (96 > 100 is false): moves', r: 100, perm: lastToHead(100, 6), m: 6, form: 'moves' },
    { name: 'r = 100, 7 residents moved (112 > 100): reorder', r: 100, perm: lastToHead(100, 7), m: 7, form: 'reorder' },
    { name: 'r = 100, 12 residents moved (192 > 100; moves under the ratio 8): reorder', r: 100, perm: lastToHead(100, 12), m: 12, form: 'reorder' },
    { name: 'r = 6 250, reversed (m = 6 249): reorder', r: 6250, perm: reversedPerm(6250), m: 6249, form: 'reorder' },
    { name: 'r = 6 250, reverse(): reorder', r: 6250, perm: reversedPerm(6250), m: 6249, form: 'reorder', how: 'reverse' },
    { name: 'r = 6 250, the last 389 at the head in reverse order (6 224 > 6 250 is false): moves', r: 6250, perm: lastToHead(6250, 389), m: 389, form: 'moves' },
    { name: 'r = 6 250, the last 390 at the head in reverse order (6 240 > 6 250 is false): moves', r: 6250, perm: lastToHead(6250, 390), m: 390, form: 'moves' },
    { name: 'r = 6 250, the last 391 at the head in reverse order (6 256 > 6 250): reorder', r: 6250, perm: lastToHead(6250, 391), m: 391, form: 'reorder' },
    { name: 'r = 6 250, the last 392 at the head in reverse order (6 272 > 6 250): reorder', r: 6250, perm: lastToHead(6250, 392), m: 392, form: 'reorder' },
    { name: 'r = 6 250, the last 781 at the head in reverse order (12 496 > 6 250; moves under the ratio 8): reorder', r: 6250, perm: lastToHead(6250, 781), m: 781, form: 'reorder' },
    { name: 'r = 6 250, the last 782 at the head in reverse order (12 512 > 6 250): reorder', r: 6250, perm: lastToHead(6250, 782), m: 782, form: 'reorder' },
  ]

  it.each(rows)('$name', ({ r, perm, m, form, how }) => {
    const rig = bagRig({ items: r, more: 0 })
    const before = keysOf(rig.c, 'items')
    const order = perm.map(i => before[i])
    const out = play(rig, root => (how === 'reverse' ? root.items.reverse() : applyPerm(root.items, 'list', perm)), true)
    expect(idsOf(rig.root.items)).toEqual(order)
    if (form === 'reorder') {
      expect(out.patches).toEqual([{ op: 'reorder', path: '/items', order }])
      expect(out.inverse).toEqual([{ op: 'reorder', path: '/items', order: before }])
    } else {
      expectMovesForm(out.patches, r, m, true)
      expectMovesForm(out.inverse, r, m, false)
    }
  })

  it('reverse() of 2 or 3 elements gives 1 or 2 moves, of 4 elements or more one reorder', () => {
    for (const [r, moves] of [[2, 1], [3, 2]] as Array<[number, number]>) {
      const rig = bagRig({ items: r })
      const { patches } = play(rig, root => root.items.reverse())
      expect(patches).toHaveLength(2 * moves)
      expect(reorders(patches)).toHaveLength(0)
    }
    for (const r of [4, 7, 30]) {
      const rig = bagRig({ items: r })
      const before = keysOf(rig.c, 'items')
      const { patches } = play(rig, root => root.items.reverse())
      expect(patches).toEqual([{ op: 'reorder', path: '/items', order: before.slice().reverse() }])
    }
  })

  it('a reorder has no `from`, no `after`, no `value`: three keys only', () => {
    const rig = bagRig({ items: 6 })
    const { patches } = play(rig, root => root.items.reverse())
    expect(Object.keys(patches[0]).sort()).toEqual(['op', 'order', 'path'])
  })
})

describe('move, swap and set(i, x) never give a reorder, whatever the size of the list', () => {
  const steps: Array<[string, (l: any) => void]> = [
    ['move the first element to the end', l => l.move(0, 199)],
    ['move the last element to the head', l => l.move(199, 0)],
    ['move an element in the middle', l => l.move(150, 3)],
    ['swap two elements that are not neighbours', l => l.swap(5, 150)],
    ['swap the ends', l => l.swap(0, 199)],
    ['swap two neighbours', l => l.swap(7, 8)],
    ['set(i, x) with x taken from the same list', l => l.set(3, l.at(120))],
    ['set(i, x) with x taken from the same list, towards the head', l => l.set(150, l.at(2))],
  ]

  it.each(steps)('%s (200 elements)', (_name, step) => {
    const rig = bagRig({ items: 200, more: 0 })
    const { patches, inverse } = play(rig, root => step(root.items))
    expect(reorders(patches)).toHaveLength(0)
    expect(reorders(inverse)).toHaveLength(0)
    expect(limboOut(patches).length).toBeLessThanOrEqual(2)
  })

  it('a single move in a list of 1 000 elements is one round trip, not a whole-list patch', () => {
    const rig = bagRig({ items: 1000, more: 0 })
    const { patches } = play(rig, root => root.items.move(10, 900), true)
    expect(patches).toHaveLength(2)
    expect(patches.every((p: any) => p.op === 'move')).toBe(true)
  })

  it('a swap in a list of 4 elements: two round trips at most, no reorder', () => {
    const rig = bagRig({ items: 4 })
    const { patches } = play(rig, root => root.items.swap(0, 3), true)
    expect(reorders(patches)).toHaveLength(0)
    expect(limboOut(patches).length).toBeLessThanOrEqual(2)
  })

  it('the net rule, not the call: three moves that put the last three at the head of 47 elements make a reorder; of 48, they do not', () => {
    const threeMoves = (root: any): void => { root.items.move(46, 0); root.items.move(46, 1); root.items.move(46, 2) }
    const small = bagRig({ items: 47, more: 0 })
    const smallBefore = keysOf(small.c, 'items')
    const a = play(small, threeMoves, true)
    expect(a.patches).toEqual([{ op: 'reorder', path: '/items', order: lastToHead(47, 3).map(i => smallBefore[i]) }])
    const big = bagRig({ items: 48, more: 0 })
    const b = play(big, root => { root.items.move(47, 0); root.items.move(47, 1); root.items.move(47, 2) }, true)
    expectMovesForm(b.patches, 48, 3, true)
  })

  it('a reorder step followed by moves that undo it is no change at all: no batch', () => {
    const rig = bagRig({ items: 10 })
    rig.c.transaction(() => { rig.root.items.reverse(); rig.root.items.reverse() })
    expect(rig.batches).toHaveLength(0)
    expect(rig.c.batchId).toBe(0)
  })
})

describe('residents count, not the length of the list', () => {
  it('an arrival appended to 47 residents does not raise r: the last three residents at the head still make a reorder (48 > 47)', () => {
    const rig = bagRig({ items: 47, more: 0 })
    const before = keysOf(rig.c, 'items')
    let x: any
    const { patches } = play(rig, (root, c) => {
      x = c.create(Item, { n: 99, label: 'x' })
      root.items.push(x)
      root.items.move(46, 0); root.items.move(46, 1); root.items.move(46, 2)
    })
    const order = [...lastToHead(47, 3).map(i => before[i]), idOf(x)]
    expect(reorders(patches)).toEqual([{ op: 'reorder', path: '/items', order }])
    expect(patches.filter(p => p.op === 'add')).toHaveLength(1)
    expect(limboOut(patches)).toHaveLength(0)
  })

  it('a leaver among 48 elements leaves 47 residents: the last three residents at the head make a reorder, as with 47 elements', () => {
    const rig = bagRig({ items: 48, more: 0 })
    const before = keysOf(rig.c, 'items')
    const { patches } = play(rig, root => {
      root.items.splice(0, 1)
      root.items.move(46, 0); root.items.move(46, 1); root.items.move(46, 2)
    })
    const order = lastToHead(47, 3).map(i => before[i + 1])
    expect(reorders(patches)).toEqual([{ op: 'reorder', path: '/items', order }])
    expect(patches.filter(p => p.op === 'remove')).toHaveLength(1)
  })

  it('the same three moves with no leaver (48 residents) stay moves', () => {
    const rig = bagRig({ items: 48, more: 0 })
    const { patches } = play(rig, root => { root.items.move(47, 0); root.items.move(47, 1); root.items.move(47, 2) })
    expect(reorders(patches)).toHaveLength(0)
  })

  it('a model that left the list and came back inside the step is a resident', () => {
    const rig = bagRig({ items: 6, more: 0 })
    const before = keysOf(rig.c, 'items')
    const { patches } = play(rig, root => {
      const xs: any[] = root.items.toArray()
      root.items.clear()
      root.items.push(...xs.reverse())
    }, true)
    expect(patches).toEqual([{ op: 'reorder', path: '/items', order: before.slice().reverse() }])
  })

  it('a model replaced by another one in a map is not a resident: it is a leaver and an arrival', () => {
    const rig = bagRig({ byKey: 6 })
    const before = keysOf(rig.c, 'byKey')
    let fresh: any
    const { patches } = play(rig, (root, c) => {
      const entries: Array<[string, any]> = Array.from(root.byKey.entries())
      root.byKey.clear()
      fresh = c.create(Item, { n: 77, label: 'fresh' })
      const perm = reversedPerm(6)
      perm.forEach(i => root.byKey.set(entries[i][0], entries[i][0] === 'k3' ? fresh : entries[i][1]))
    })
    // k3 is a leaver and an arrival; the five others are residents, reversed (m = 4 of 5): reorder
    expect(reorders(patches)).toEqual([{ op: 'reorder', path: '/byKey', order: before.slice().reverse() }])
    expect(idOf(rig.root.byKey.get('k3'))).toBe(idOf(fresh))
  })
})

describe('every kind of collection', () => {
  it('a list of primitives: the key is the id of the cell, and the values are not rewritten', () => {
    const rig = bagRig({ nums: 6 })
    const before = keysOf(rig.c, 'nums')
    const { patches, inverse } = play(rig, root => root.nums.reverse(), true)
    expect(patches).toEqual([{ op: 'reorder', path: '/nums', order: before.slice().reverse() }])
    expect(inverse).toEqual([{ op: 'reorder', path: '/nums', order: before }])
    expect(rig.root.nums.toArray()).toEqual([150, 140, 130, 120, 110, 100])
    expect(before.every(k => !/^1[0-9]0$/.test(k))).toBe(true) // a cell id is not the value it holds
  })

  it('a list of primitives sorted, and a list of strings', () => {
    const rig = bagRig({ nums: 6, words: 6 })
    const nums = keysOf(rig.c, 'nums')
    const words = keysOf(rig.c, 'words')
    const { patches } = play(rig, root => {
      root.nums.sort((a: number, b: number) => b - a)
      root.words.sort((a: string, b: string) => (a < b ? 1 : -1))
    }, true)
    expect(byPath(patches)).toEqual([
      { op: 'reorder', path: '/nums', order: nums.slice().reverse() },
      { op: 'reorder', path: '/words', order: words.slice().reverse() },
    ])
  })

  it('a list of primitives with a value written in the same step: the reorder, then the replace', () => {
    const rig = bagRig({ nums: 6 })
    const before = keysOf(rig.c, 'nums')
    const { patches } = play(rig, root => {
      root.nums.reverse()
      root.nums.set(0, 999) // the cell now at the head
    }, true)
    expect(patches).toEqual([
      { op: 'reorder', path: '/nums', order: before.slice().reverse() },
      { op: 'replace', path: `/nums/${before[5]}`, value: 999 },
    ])
  })

  it('a map of numbers cleared and filled again in another order: the key is the map key, unescaped even with a slash', () => {
    const rig = bagRig({ scores: 6 })
    const before = keysOf(rig.c, 'scores')
    expect(before).toContain('a/b')
    const { patches, inverse } = play(rig, root => applyPerm(root.scores, 'map', reversedPerm(6)), true)
    expect(patches).toEqual([{ op: 'reorder', path: '/scores', order: before.slice().reverse() }])
    expect(inverse).toEqual([{ op: 'reorder', path: '/scores', order: before }])
    expect(Array.from(rig.root.scores.keys())).toEqual(before.slice().reverse())
    expect(rig.root.scores.get('a/b')).toBe(20)
  })

  it('a map of models: residents have the same key and the same instance, which survives on the replica', () => {
    const rig = bagRig({ byKey: 6 })
    const before = keysOf(rig.c, 'byKey')
    const members = Array.from(rig.root.byKey.values())
    const { patches } = play(rig, root => applyPerm(root.byKey, 'map', [5, 3, 1, 0, 2, 4]), true)
    expect(patches).toEqual([{ op: 'reorder', path: '/byKey', order: [5, 3, 1, 0, 2, 4].map(i => before[i]) }])
    Array.from(rig.root.byKey.values()).forEach((x: any, i: number) => expect(x).toBe(members[[5, 3, 1, 0, 2, 4][i]]))
  })

  it('a set of strings: the key is the value', () => {
    const rig = bagRig({ tags: 6 })
    const { patches, inverse } = play(rig, root => applyPerm(root.tags, 'set', reversedPerm(6)), true)
    expect(patches).toEqual([{ op: 'reorder', path: '/tags', order: ['t5', 't4', 't3', 't2', 't1', 't0'] }])
    expect(inverse).toEqual([{ op: 'reorder', path: '/tags', order: ['t0', 't1', 't2', 't3', 't4', 't5'] }])
    expect(Array.from(rig.root.tags)).toEqual(['t5', 't4', 't3', 't2', 't1', 't0'])
  })

  it('a set of numbers: the key is String(value), a string', () => {
    const rig = bagRig({ levels: 6 })
    const { patches } = play(rig, root => applyPerm(root.levels, 'set', [5, 4, 3, 2, 1, 0]), true)
    expect(patches).toEqual([{ op: 'reorder', path: '/levels', order: ['6', '5', '4', '3', '2', '1'] }])
    expect(Array.from(rig.root.levels)).toEqual([6, 5, 4, 3, 2, 1])
  })

  it('a map or a set that is deleted from and set again element by element: same net effect, same batch', () => {
    const rig = bagRig({ scores: 6, tags: 6 })
    const { patches } = play(rig, root => {
      for (const k of ['s0', 's1', 'a/b', 's3', 's4', 's5']) { const v = root.scores.get(k); root.scores.delete(k); root.scores.set(k, v) }
      for (const t of ['t0', 't1', 't2']) { root.tags.delete(t); root.tags.add(t) }
      // scores: every key went to the end in turn: same order as before, no change; tags: t3 t4 t5 t0 t1 t2
    }, true)
    expect(patches).toEqual([{ op: 'reorder', path: '/tags', order: ['t3', 't4', 't5', 't0', 't1', 't2'] }])
  })

  it('small maps and sets keep the move form: a reversed set of 3 is two round trips at most', () => {
    const rig = bagRig({ tags: 3 })
    const { patches } = play(rig, root => applyPerm(root.tags, 'set', [2, 1, 0]), true)
    expect(reorders(patches)).toHaveLength(0)
    expect(limboOut(patches).length).toBeLessThanOrEqual(2)
  })

  describe('maps and sets follow the same threshold as lists: m >= 3 and 16 * m > r', () => {
    type KRow = { r: number; m: number; form: 'moves' | 'reorder' }
    const krows: KRow[] = [
      { r: 47, m: 3, form: 'reorder' },
      { r: 48, m: 3, form: 'moves' },
      { r: 48, m: 4, form: 'reorder' },
      { r: 49, m: 3, form: 'moves' },
      { r: 100, m: 6, form: 'moves' },
      { r: 100, m: 7, form: 'reorder' },
      { r: 100, m: 12, form: 'reorder' },
      { r: 6250, m: 390, form: 'moves' },
      { r: 6250, m: 391, form: 'reorder' },
    ]
    const kinds: Array<[Kind, 'scores' | 'byKey' | 'tags' | 'levels']> = [['map', 'scores'], ['map', 'byKey'], ['set', 'tags'], ['set', 'levels']]
    const cases = kinds.flatMap(([kind, field]) => krows.map(row => ({ kind, field, ...row })))
    it.each(cases)('$field: r = $r, m = $m: $form', ({ kind, field, r, m, form }) => {
      const rig = bagRig({ [field]: r, more: 0 } as Sizes)
      const before = keysOf(rig.c, field)
      const perm = lastToHead(r, m)
      const order = perm.map(i => before[i])
      const out = play(rig, root => applyPerm(root[field], kind, perm), true)
      expect(keysOf(rig.c, field)).toEqual(order)
      if (form === 'reorder') {
        expect(out.patches).toEqual([{ op: 'reorder', path: `/${field}`, order }])
        expect(out.inverse).toEqual([{ op: 'reorder', path: `/${field}`, order: before }])
      } else {
        expectMovesForm(out.patches, r, m, false)
        expectMovesForm(out.inverse, r, m, false)
      }
    })
  })

  it('two collections reordered in one step: two reorders, whatever their order in the batch', () => {
    const rig = bagRig({ items: 6, nums: 6, tags: 6 })
    const items = keysOf(rig.c, 'items')
    const nums = keysOf(rig.c, 'nums')
    const { patches } = play(rig, root => {
      root.items.reverse()
      root.nums.reverse()
      applyPerm(root.tags, 'set', reversedPerm(6))
    }, true)
    expect(byPath(patches)).toEqual([
      { op: 'reorder', path: '/items', order: items.slice().reverse() },
      { op: 'reorder', path: '/nums', order: nums.slice().reverse() },
      { op: 'reorder', path: '/tags', order: ['t5', 't4', 't3', 't2', 't1', 't0'] },
    ])
  })
})

describe('the same net effect by different suites of calls gives the same batch', () => {
  const N = 8
  const reversed = (root: any): void => root.items.reverse()
  const variants: Array<[string, (root: any) => void]> = [
    ['reverse()', reversed],
    ['reverse() three times', root => { reversed(root); reversed(root); reversed(root) }],
    ['sort with a rank comparator', root => applyPerm(root.items, 'list', reversedPerm(N))],
    ['clear() then push the same instances reversed', root => { const xs: any[] = root.items.toArray(); root.items.clear(); root.items.push(...xs.reverse()) }],
    ['splice out the whole list, then push the same instances reversed', root => { const xs: any[] = root.items.splice(0, N); root.items.push(...xs.reverse()) }],
    ['swaps of the ends', root => { for (let i = 0; i < N / 2; i++) root.items.swap(i, N - 1 - i) }],
    ['move of the last element to each position in turn', root => { for (let i = 0; i < N - 1; i++) root.items.move(N - 1, i) }],
    ['a sort that scrambles, then a sort that restores the target', root => {
      root.items.sort((a: any, b: any) => (a.n % 3) - (b.n % 3))
      applyPerm(root.items, 'list', range(0, N).map(i => N - 1 - i).map(i => root.items.toArray().findIndex((x: any) => x.n === i)))
    }],
  ]

  it.each(variants)('%s', (_name, step) => {
    const rig = bagRig({ items: N })
    const before = keysOf(rig.c, 'items')
    const { patches, inverse } = play(rig, root => step(root), true)
    expect(patches).toEqual([{ op: 'reorder', path: '/items', order: before.slice().reverse() }])
    expect(inverse).toEqual([{ op: 'reorder', path: '/items', order: before }])
  })

  it('the batches are identical, field by field, once the ids are replaced by their rank', () => {
    const shapes = variants.map(([, step]) => {
      const rig = bagRig({ items: N })
      const before = keysOf(rig.c, 'items')
      const { batch } = play(rig, root => step(root), true)
      const rank = (p: any): any => (Array.isArray(p.order) ? { ...p, order: p.order.map((k: string) => before.indexOf(k)) } : p)
      return JSON.stringify({ id: batch.id, patches: batch.patches.map(rank), inverse: batch.inverse.map(rank) })
    })
    shapes.forEach(s => expect(s).toBe(shapes[0]))
  })

  it('a map: clear and set again, or delete and set again each key in the new order', () => {
    const perm = [3, 0, 5, 1, 4, 2]
    const forms: Array<(root: any) => void> = [
      root => applyPerm(root.byKey, 'map', perm),
      root => {
        const entries: Array<[string, any]> = Array.from(root.byKey.entries())
        entries.forEach(([k]) => root.byKey.delete(k))
        perm.forEach(i => root.byKey.set(entries[i][0], entries[i][1]))
      },
    ]
    const patches = forms.map(step => {
      const rig = bagRig({ byKey: 6 })
      return play(rig, root => step(root), true).patches
    })
    expect(patches[0]).toEqual(patches[1])
    expect(patches[0]).toEqual([{ op: 'reorder', path: '/byKey', order: perm.map(i => `k${i}`) }])
  })

  it('a set: clear and add again, or delete and add again', () => {
    const perm = [4, 2, 0, 5, 3, 1]
    const forms: Array<(root: any) => void> = [
      root => applyPerm(root.tags, 'set', perm),
      root => { const vs: string[] = Array.from(root.tags); vs.forEach(v => root.tags.delete(v)); perm.forEach(i => root.tags.add(vs[i])) },
    ]
    const patches = forms.map(step => play(bagRig({ tags: 6 }), root => step(root), true).patches)
    expect(patches[0]).toEqual(patches[1])
    expect(patches[0]).toEqual([{ op: 'reorder', path: '/tags', order: perm.map(i => `t${i}`) }])
  })

  it('a step that reaches the same net order through a longer way (reorder, add, remove of a third) emits the same reorder', () => {
    const plain = bagRig({ items: 8 })
    const detour = bagRig({ items: 8 })
    const a = play(plain, root => root.items.reverse(), true)
    const b = play(detour, (root, c) => {
      root.items.reverse()
      const extra = c.create(Item, { n: 50, label: 'tmp' })
      root.items.insert(3, extra)
      root.items.reverse()
      root.items.reverse()
      root.items.splice(root.items.indexOf(extra), 1)
    })
    expect(b.patches).toEqual(a.patches)
  })
})

describe('with arrivals, leavers and other collections', () => {
  const phase = (p: any): number => {
    if (p.op === 'remove') return 1
    if (p.op === 'move') return String(p.path).startsWith('/$limbo/') ? 1 : 2
    if (p.op === 'add') return 2
    if (p.op === 'reorder') return 3
    return 4 // replace
  }
  const expectPhasesInOrder = (ps: any[]): void => {
    const seq = ps.map(phase)
    expect(seq).toEqual(seq.slice().sort((a, b) => a - b))
  }
  /** Every `add` and every move out of the limbo directly into `field` has the left neighbour of the final order as `after`. */
  const expectArrivalsAfter = (ps: any[], field: string, finalKeys: string[]): number => {
    let seen = 0
    for (const p of ps) {
      const segs = String(p.path).split('/')
      const direct = segs.length === 3 && segs[1] === field
      const arrival = p.op === 'add' || (p.op === 'move' && String(p.from).startsWith('/$limbo/'))
      if (!direct || !arrival) continue
      const key = segs[2].replace(/~1/g, '/').replace(/~0/g, '~')
      const i = finalKeys.indexOf(key)
      expect(i).toBeGreaterThanOrEqual(0)
      expect(p.after).toBe(i === 0 ? null : finalKeys[i - 1])
      seen++
    }
    return seen
  }

  it('the example of the specification: remove b, reverse, add x at the head and y at index 5 of a b c d e f', () => {
    const rig = bagRig({ items: 0 }, { items: ['a', 'b', 'c', 'd', 'e', 'f'].map((label, n) => ({ n, label })) })
    const [a, b, c, d, e, f] = keysOf(rig.c, 'items')
    let x: any
    let y: any
    const { patches, inverse } = play(rig, (root, cn) => {
      x = cn.create(Item, { n: 100, label: 'x' })
      y = cn.create(Item, { n: 101, label: 'y' })
      root.items.splice(1, 1)
      root.items.reverse()
      root.items.unshift(x)
      root.items.insert(5, y)
    })
    const xId = idOf(x)
    const yId = idOf(y)
    expect(rig.root.items.toArray().map((i: any) => i.label)).toEqual(['x', 'f', 'e', 'd', 'c', 'y', 'a'])
    expect(withoutValue(patches)).toEqual([
      { op: 'remove', path: `/items/${b}` },
      { op: 'add', path: `/items/${xId}`, after: null },
      { op: 'add', path: `/items/${yId}`, after: c },
      { op: 'reorder', path: '/items', order: [xId, f, e, d, c, yId, a] },
    ])
    expect(inverse).toHaveLength(4)
    expect(inverse.slice(0, 2).map(p => p.op)).toEqual(['remove', 'remove'])
    expect(inverse.slice(0, 2).map(p => p.path).sort()).toEqual([`/items/${xId}`, `/items/${yId}`].sort())
    expect(withoutValue(inverse.slice(2))).toEqual([
      { op: 'add', path: `/items/${b}`, after: a },
      { op: 'reorder', path: '/items', order: [a, b, c, d, e, f] },
    ])
  })

  it('arrivals come with the left neighbour of the final order, in the batch and in the inverse; the reorder is the last of the collection', () => {
    const rig = bagRig({ items: 8, more: 5 })
    const items0 = keysOf(rig.c, 'items')
    const more0 = keysOf(rig.c, 'more')
    let e: any
    let z: any
    const out = play(rig, root => {
      e = root.items.at(2)
      z = root.more.at(0)
      root.items.splice(2, 1)
      root.more.shift()
      root.more.push(e)
      root.items.unshift(z)
      root.items.reverse()
      root.more.reverse()
      root.items.at(0).label = 'edited'
    })
    const itemsAfter = keysOf(rig.c, 'items')
    const moreAfter = keysOf(rig.c, 'more')
    expect(itemsAfter).toEqual([items0[7], items0[6], items0[5], items0[4], items0[3], items0[1], items0[0], idOf(z)])
    expect(moreAfter).toEqual([idOf(e), more0[4], more0[3], more0[2], more0[1]])
    expect(byPath(reorders(out.patches))).toEqual([
      { op: 'reorder', path: '/items', order: itemsAfter },
      { op: 'reorder', path: '/more', order: moreAfter },
    ])
    expectPhasesInOrder(out.patches)
    expect(expectArrivalsAfter(out.patches, 'items', itemsAfter)).toBe(1)
    expect(expectArrivalsAfter(out.patches, 'more', moreAfter)).toBe(1)
    // the value comes last, at the final path, after the reorder it depends on
    expect(out.patches[out.patches.length - 1]).toEqual({ op: 'replace', path: `/items/${items0[7]}/label`, value: 'edited' })
    // the inverse: same collections, order before, same phases
    expectPhasesInOrder(out.inverse)
    expect(byPath(reorders(out.inverse))).toEqual([
      { op: 'reorder', path: '/items', order: items0 },
      { op: 'reorder', path: '/more', order: more0 },
    ])
    expect(expectArrivalsAfter(out.inverse, 'items', items0)).toBe(1)
    expect(expectArrivalsAfter(out.inverse, 'more', more0)).toBe(1)
    // nothing of the reordered residents goes through the limbo, only the two that changed collection
    expect(limboOut(out.patches)).toHaveLength(2)
  })

  it('two arrivals side by side: the second names the first as its left neighbour', () => {
    const rig = bagRig({ items: 6, more: 0 })
    const before = keysOf(rig.c, 'items')
    let p: any
    let q: any
    const out = play(rig, (root, c) => {
      p = c.create(Item, { n: 1, label: 'p' })
      q = c.create(Item, { n: 2, label: 'q' })
      root.items.reverse()
      root.items.insert(2, p, q)
    })
    const finalKeys = keysOf(rig.c, 'items')
    expect(finalKeys).toEqual([before[5], before[4], idOf(p), idOf(q), before[3], before[2], before[1], before[0]])
    expect(expectArrivalsAfter(out.patches, 'items', finalKeys)).toBe(2)
    expect(reorders(out.patches)).toEqual([{ op: 'reorder', path: '/items', order: finalKeys }])
    expectPhasesInOrder(out.patches)
  })

  it('a reorder with a leaf written on a resident: reorder first, replace last (phase 3 before phase 4)', () => {
    const rig = bagRig({ items: 6 })
    const before = keysOf(rig.c, 'items')
    const { patches } = play(rig, root => {
      root.items.at(1).label = 'changed'
      root.items.reverse()
      root.nums.set(0, 5)
    }, true)
    expect(patches).toEqual([
      { op: 'reorder', path: '/items', order: before.slice().reverse() },
      { op: 'replace', path: `/items/${before[1]}/label`, value: 'changed' },
      { op: 'replace', path: `/nums/${keysOf(rig.c, 'nums')[0]}`, value: 5 },
    ])
  })

  it('a resident that changes collection while its old list is reordered: moves for it, a reorder for what is left', () => {
    const rig = bagRig({ items: 8, more: 3 })
    const items0 = keysOf(rig.c, 'items')
    const out = play(rig, root => {
      const gone = root.items.at(0)
      root.items.shift()
      root.more.push(gone)
      root.items.reverse()
    })
    expect(reorders(out.patches)).toEqual([{ op: 'reorder', path: '/items', order: items0.slice(1).reverse() }])
    expect(limboOut(out.patches)).toHaveLength(1)
    expectPhasesInOrder(out.patches)
  })

  it('a collection whose owner moves to another list: the reorder is at the final path, and the inverse at the path before', () => {
    const rig = bagRig({}, { cells: range(0, 5).map(k => ({ items: mkItems(6, `c${k}_`) })) })
    const first = rig.root.cells.at(0)
    const cellId = idOf(first)
    const itemIds = idsOf(first.items)
    const { patches, inverse } = play(rig, root => {
      const cell = root.cells.at(0)
      root.cells.splice(0, 1)
      root.spare.push(cell)
      cell.items.reverse()
    }, true)
    expect(normalizeLimbo(patches)).toEqual([
      { op: 'move', from: `/cells/${cellId}`, path: '/$limbo/L0' },
      { op: 'move', from: '/$limbo/L0', path: `/spare/${cellId}`, after: null },
      { op: 'reorder', path: `/spare/${cellId}/items`, order: itemIds.slice().reverse() },
    ])
    expect(normalizeLimbo(inverse)).toEqual([
      { op: 'move', from: `/spare/${cellId}`, path: '/$limbo/L0' },
      { op: 'move', from: '/$limbo/L0', path: `/cells/${cellId}`, after: null },
      { op: 'reorder', path: `/cells/${cellId}/items`, order: itemIds },
    ])
  })

  it('a list of owners reordered and, inside one of them, a list reordered: two reorders at two paths', () => {
    const rig = bagRig({}, { cells: range(0, 5).map(k => ({ items: mkItems(6, `c${k}_`) })) })
    const cells0 = idsOf(rig.root.cells)
    const items0 = idsOf(rig.root.cells.at(1).items)
    const { patches, inverse } = play(rig, root => {
      root.cells.reverse()
      root.cells.at(3).items.reverse() // the cell that was second
    }, true)
    expect(byPath(patches)).toEqual([
      { op: 'reorder', path: '/cells', order: cells0.slice().reverse() },
      { op: 'reorder', path: `/cells/${cells0[1]}/items`, order: items0.slice().reverse() },
    ])
    expect(byPath(inverse)).toEqual([
      { op: 'reorder', path: '/cells', order: cells0 },
      { op: 'reorder', path: `/cells/${cells0[1]}/items`, order: items0 },
    ])
  })

  it('a collection under a node placed from the limbo under a newborn node: add (without it), move, then reorder at the final path', () => {
    const rig = mk(Nest, { items: [], kids: [{ items: mkItems(5, 'e'), kids: [] }, { items: [], kids: [] }] })
    const E = rig.root.kids.at(0)
    const F = rig.root.kids.at(1)
    const eId = idOf(E)
    const fId = idOf(F)
    const eItems = idsOf(E.items)
    let nId = ''
    const { patches, inverse } = play(rig, (root, c) => {
      const n = c.create(Nest, { items: [], kids: [] })
      nId = idOf(n)
      root.kids.push(n)
      n.kids.push(E)
      E.items.reverse()
    }, true)
    expect(withoutValue(normalizeLimbo(patches))).toEqual([
      { op: 'move', from: `/kids/${eId}`, path: '/$limbo/L0' },
      { op: 'add', path: `/kids/${nId}`, after: fId },
      { op: 'move', from: '/$limbo/L0', path: `/kids/${nId}/kids/${eId}`, after: null },
      { op: 'reorder', path: `/kids/${nId}/kids/${eId}/items`, order: eItems.slice().reverse() },
    ])
    expect(withoutValue(normalizeLimbo(inverse))).toEqual([
      { op: 'move', from: `/kids/${nId}/kids/${eId}`, path: '/$limbo/L0' },
      { op: 'remove', path: `/kids/${nId}` },
      { op: 'move', from: '/$limbo/L0', path: `/kids/${eId}`, after: null },
      { op: 'reorder', path: `/kids/${eId}/items`, order: eItems },
    ])
  })

  it('a collection born in the step has no reorder of its own: the add carries its final order', () => {
    const rig = mk(Nest, { items: [], kids: [] })
    let n: any
    const { patches } = play(rig, (root, c) => {
      n = c.create(Nest, { items: mkItems(6, 'b'), kids: [] })
      root.kids.push(n)
      n.items.reverse()
    })
    expect(patches).toHaveLength(1)
    expect(patches[0].op).toBe('add')
    expect(patches[0].value.items.$list.map((x: any) => x.$id)).toEqual(idsOf(n.items))
  })

})

describe('inverse: same collections, the order before, exact on a JSON copy and through applyBatch', () => {
  it('a long chain of steps, each undone by its inverse through applyBatch on a replica, restores every order', () => {
    const rig = bagRig({ items: 10, nums: 7, tags: 6, scores: 6, byKey: 6 })
    const replica = replicaOf(Bag, rig.c)
    const steps: Array<(root: any) => void> = [
      root => root.items.reverse(),
      root => applyPerm(root.items, 'list', [3, 1, 4, 0, 2, 9, 8, 7, 6, 5]),
      root => root.nums.sort((a: number, b: number) => b - a),
      root => { applyPerm(root.tags, 'set', reversedPerm(6)); applyPerm(root.scores, 'map', [5, 4, 3, 2, 1, 0]) },
      root => applyPerm(root.byKey, 'map', [1, 3, 5, 0, 2, 4]),
    ]
    const wires: any[] = [wireOf(rig.c)]
    for (const step of steps) {
      rig.c.transaction(() => step(rig.root))
      wires.push(wireOf(rig.c))
    }
    expect(rig.batches).toHaveLength(steps.length)
    rig.batches.forEach(b => { expect(reorders(b.patches).length).toBeGreaterThan(0); expect(reorders(b.inverse)).toHaveLength(reorders(b.patches).length) })
    rig.batches.forEach(b => feed(replica, b))
    expect(fingerprint(wireOf(replica))).toBe(fingerprint(wires[steps.length]))
    for (let i = steps.length - 1; i >= 0; i--) {
      replica.applyBatch({ id: replica.batchId + 1, origin: 'inv', patches: copyOf(rig.batches[i].inverse) })
      expect(fingerprint(wireOf(replica))).toBe(fingerprint(wires[i]))
      expect(fingerprint(applyPatches(wires[i + 1], copyOf(rig.batches[i].inverse)))).toBe(fingerprint(wires[i]))
    }
  })

  it('the inverse of a list with arrivals and leavers is exact, ids and positions included', () => {
    const rig = bagRig({ items: 9, more: 0 })
    const before = keysOf(rig.c, 'items')
    const out = play(rig, (root, c) => {
      root.items.splice(2, 2)
      root.items.reverse()
      root.items.unshift(c.create(Item, { n: 70, label: 'u' }))
      root.items.insert(4, c.create(Item, { n: 71, label: 'v' }))
    })
    expect(reorders(out.inverse)).toEqual([{ op: 'reorder', path: '/items', order: before }])
    expect(out.inverse.slice(-1)[0].op).toBe('reorder')
  })

  it('the inverse is not a reorder where the batch is not: a single move is a round trip both ways', () => {
    const rig = bagRig({ items: 50, more: 0 })
    const out = play(rig, root => root.items.move(3, 40), true)
    expect(reorders(out.patches)).toHaveLength(0)
    expect(reorders(out.inverse)).toHaveLength(0)
  })

  it('a refused step leaves no batch and no inverse', () => {
    const rig = bagRig({ items: 8 })
    expect(() => rig.c.transaction(() => { rig.root.items.reverse(); throw new Error('no') })).toThrow('no')
    expect(rig.batches).toHaveLength(0)
    expect(rig.c.batchId).toBe(0)
  })
})

// ---------------------------------------------------------------------------------------------------------------------
describe('applyBatch of a reorder', () => {
  function twin(s: Sizes = {}, extra: Record<string, unknown> = {}): any {
    const rig = bagRig(s, extra)
    const replica = replicaOf(Bag, rig.c)
    const heard: any[] = []
    replica.subscribe((b: any) => heard.push(b))
    const runs = { order: 0, all: 0 }
    replica.autorun(() => { runs.order++; replica.root.items.toArray().map((x: any) => idOf(x)) })
    replica.autorun(() => {
      runs.all++
      replica.root.items.toArray(); replica.root.nums.toArray(); Array.from(replica.root.scores.keys()); Array.from(replica.root.tags)
      Array.from(replica.root.levels); replica.root.cells.toArray()
    })
    const state = (): any => ({
      id: replica.batchId,
      wire: fingerprint(wireOf(replica)),
      snap: JSON.stringify(replica.getSnapshot()),
      heard: heard.length,
      runs: { ...runs },
      table: collect(replica.root),
    })
    const batchOf = (patches: any[]): any => ({ id: replica.batchId + 1, origin: 'p', patches })
    const refuse = (patches: any[]): void => {
      const s0 = state()
      expectCode(() => replica.applyBatch(batchOf(copyOf(patches))), 'BAD_PATCH')
      const s1 = state()
      expect({ ...s1, table: undefined }).toEqual({ ...s0, table: undefined })
      expect(s1.table.size).toBe(s0.table.size)
      for (const [id, inst] of s0.table) { expect(s1.table.get(id)).toBe(inst); expect(isAlive(inst)).toBe(true) }
    }
    return { rig, replica, heard, runs, state, batchOf, refuse }
  }

  describe('BAD_PATCH, the whole batch refused with no trace', () => {
    it.each([
      ['the root', ''],
      ['a model', '/items/KEY0'],
      ['a leaf of a model', '/items/KEY0/n'],
      ['a primitive list cell', '/nums/CELL0'],
      ['a leaf of a map', '/scores/s0'],
      ['an element of a set', '/tags/t0'],
      ['a field that does not exist', '/nowhere'],
      ['a path under a list element that does not exist', '/items/nothing/items'],
      ['the limbo', '/$limbo/0'],
    ])('path is %s', (_name, template) => {
      const t = twin()
      const path = template.replace('KEY0', keysOf(t.rig.c, 'items')[0]).replace('CELL0', keysOf(t.rig.c, 'nums')[0])
      t.refuse([{ op: 'reorder', path, order: [] }])
      t.refuse([{ op: 'reorder', path, order: keysOf(t.rig.c, 'items') }])
    })

    it.each([
      ['a string', 'abc'],
      ['null', null],
      ['a number', 3],
      ['an object', { 0: 'a' }],
      ['missing', undefined],
    ])('order is not an array: %s', (_name, bad) => {
      const t = twin()
      t.refuse([{ op: 'reorder', path: '/items', order: bad }])
    })

    it('order is an array that holds something other than strings', () => {
      const t = twin()
      const keys = keysOf(t.rig.c, 'items')
      t.refuse([{ op: 'reorder', path: '/items', order: [...keys.slice(0, -1), 5] }])
      t.refuse([{ op: 'reorder', path: '/items', order: [...keys.slice(0, -1), null] }])
      t.refuse([{ op: 'reorder', path: '/items', order: [...keys.slice(0, -1), { $id: keys[keys.length - 1] }] }])
      t.refuse([{ op: 'reorder', path: '/items', order: [...keys.slice(0, -1), [keys[keys.length - 1]]] }])
      t.refuse([{ op: 'reorder', path: '/levels', order: [1, 2, 3, 4, 5, 6] }]) // numbers, not String(value)
    })

    it.each([
      ['items', 'a list of models'],
      ['nums', 'a list of primitives'],
      ['scores', 'a map of numbers'],
      ['byKey', 'a map of models'],
      ['tags', 'a set of strings'],
      ['levels', 'a set of numbers'],
    ])('order is not exactly the keys present: %s (%s)', (field, _what) => {
      const t = twin()
      const keys = keysOf(t.rig.c, field)
      const path = `/${field}`
      t.refuse([{ op: 'reorder', path, order: keys.slice(0, -1) }]) // one missing
      t.refuse([{ op: 'reorder', path, order: [] }]) // all missing
      t.refuse([{ op: 'reorder', path, order: [...keys, 'unknown'] }]) // one too many
      t.refuse([{ op: 'reorder', path, order: [...keys.slice(0, -1), 'unknown'] }]) // one unknown instead of the last
      t.refuse([{ op: 'reorder', path, order: [...keys.slice(0, -1), keys[0]] }]) // a key twice, one missing
      t.refuse([{ op: 'reorder', path, order: [...keys, keys[0]] }]) // a key twice
      t.refuse([{ op: 'reorder', path, order: keys.slice().reverse().map(k => `${k} `) }]) // not the keys
      expect(t.state().heard).toBe(0)
      // and the batch that is right is still accepted with the same number: the refusals consumed none
      t.replica.applyBatch(t.batchOf([{ op: 'reorder', path, order: keys.slice().reverse() }]))
      expect(t.replica.batchId).toBe(1)
    })

    it('a map key is given as it is, never escaped: "a~1b" is not the key "a/b"', () => {
      const t = twin()
      const keys = keysOf(t.rig.c, 'scores')
      expect(keys).toContain('a/b')
      t.refuse([{ op: 'reorder', path: '/scores', order: keys.map(k => escapeSegment(k)) }])
      t.replica.applyBatch(t.batchOf([{ op: 'reorder', path: '/scores', order: keys.slice().reverse() }]))
      expect(Array.from(t.replica.root.scores.keys())).toEqual(keys.slice().reverse())
    })

    it('rollback is complete: patches that came first in the batch are undone, and the next batch number is still free', () => {
      const t = twin({ items: 6, nums: 6 })
      const items = keysOf(t.rig.c, 'items')
      const nums = keysOf(t.rig.c, 'nums')
      t.refuse([
        { op: 'reorder', path: '/items', order: items.slice().reverse() }, // fine
        { op: 'replace', path: '/nums/' + nums[0], value: 1 }, // fine
        { op: 'reorder', path: '/nums', order: nums.slice(1) }, // not the keys
      ])
      expect(idsOf(t.replica.root.items)).toEqual(items)
      expect(t.replica.root.nums.toArray()).toEqual([100, 110, 120, 130, 140, 150])
      t.refuse([
        { op: 'reorder', path: '/items', order: items.slice().reverse() },
        { op: 'reorder', path: '/items', order: items.slice().reverse() }, // twice is fine, but then:
        { op: 'reorder', path: '/items/nothing', order: [] },
      ])
      t.refuse([
        { op: 'remove', path: `/items/${items[0]}` },
        { op: 'reorder', path: '/items', order: items.slice().reverse() }, // the removed key is still in order
      ])
      t.replica.applyBatch(t.batchOf([{ op: 'reorder', path: '/items', order: items.slice().reverse() }]))
      expect(t.replica.batchId).toBe(1)
    })

    it('a key counted at that point of the batch: after a remove and an add that come first, the order must name them as they are', () => {
      const t = twin({ items: 6 })
      const items = keysOf(t.rig.c, 'items')
      const fresh = { $id: 'fresh', n: 1, label: 'fresh' }
      t.refuse([
        { op: 'remove', path: `/items/${items[0]}` },
        { op: 'add', path: '/items/fresh', value: fresh, after: null },
        { op: 'reorder', path: '/items', order: items.slice().reverse() },
      ])
      const good = [
        { op: 'remove', path: `/items/${items[0]}` },
        { op: 'add', path: '/items/fresh', value: fresh, after: null },
        { op: 'reorder', path: '/items', order: ['fresh', ...items.slice(1).reverse()] },
      ]
      t.replica.applyBatch(t.batchOf(good))
      expect(t.replica.root.items.toArray().map((x: any) => x.label)).toEqual(['fresh', 'i5', 'i4', 'i3', 'i2', 'i1'])
    })

    it('at or under a node added by the same batch (outside the exception of the limbo)', () => {
      const t = twin()
      const q = (id: string): any => ({ $id: id, value: { $id: id, n: 1, label: id } })
      const cell = { $id: 'zc', items: { $list: [q('q1'), q('q2'), q('q3')] } }
      t.refuse([
        { op: 'add', path: '/cells/zc', value: cell, after: null },
        { op: 'reorder', path: '/cells/zc/items', order: ['q3', 'q2', 'q1'] },
      ])
      // next to the newborn node it is fine
      const items = keysOf(t.rig.c, 'items')
      t.replica.applyBatch(t.batchOf([
        { op: 'add', path: '/cells/zc', value: cell, after: null },
        { op: 'reorder', path: '/items', order: items.slice().reverse() },
      ]))
      expect(idsOf(t.replica.root.items)).toEqual(items.slice().reverse())
    })

    it('under a node added by the same batch, and a node placed from the limbo is not that node', () => {
      const rig = mk(Nest, { items: [], kids: [{ items: mkItems(5, 'e'), kids: [] }] })
      const replica = replicaOf(Nest, rig.c)
      const E = replica.root.kids.at(0)
      const eId = idOf(E)
      const eItems = idsOf(E.items)
      const fresh = { $id: 'nn', items: { $list: [] }, kids: { $list: [] } }
      const before = fingerprint(wireOf(replica))
      // the newborn node itself: refused
      expectCode(() => replica.applyBatch({ id: 1, origin: 'p', patches: [
        { op: 'add', path: '/kids/nn', value: { ...fresh, items: { $list: [{ $id: 'y1', value: { $id: 'y1', n: 0, label: 'y' } }, { $id: 'y2', value: { $id: 'y2', n: 0, label: 'y' } }] } }, after: eId },
        { op: 'reorder', path: '/kids/nn/items', order: ['y2', 'y1'] },
      ] }), 'BAD_PATCH')
      expect(fingerprint(wireOf(replica))).toBe(before)
      expect(replica.batchId).toBe(0)
      // the node placed from the limbo under it: accepted, and E keeps its instance
      replica.applyBatch({ id: 1, origin: 'p', patches: [
        { op: 'move', from: `/kids/${eId}`, path: '/$limbo/0' },
        { op: 'add', path: '/kids/nn', value: fresh, after: null },
        { op: 'move', from: '/$limbo/0', path: `/kids/nn/kids/${eId}`, after: null },
        { op: 'reorder', path: `/kids/nn/kids/${eId}/items`, order: eItems.slice().reverse() },
      ] })
      expect(replica.root.kids.at(0).kids.at(0)).toBe(E)
      expect(idsOf(E.items)).toEqual(eItems.slice().reverse())
      expect(isAlive(E)).toBe(true)
    })

    it('a batch that does not name the keys of a collection that has been emptied by the same batch', () => {
      const t = twin({ more: 2 })
      const more = keysOf(t.rig.c, 'more')
      t.refuse([
        { op: 'remove', path: `/more/${more[0]}` },
        { op: 'remove', path: `/more/${more[1]}` },
        { op: 'reorder', path: '/more', order: more },
      ])
      t.replica.applyBatch(t.batchOf([
        { op: 'remove', path: `/more/${more[0]}` },
        { op: 'remove', path: `/more/${more[1]}` },
        { op: 'reorder', path: '/more', order: [] },
      ]))
      expect(t.replica.root.more.length).toBe(0)
    })
  })

  describe('what is accepted', () => {
    it('an order identical to the present one: accepted, nothing changes, nobody who reads the order wakes', () => {
      const t = twin({ items: 6, nums: 6 })
      const items = keysOf(t.rig.c, 'items')
      const nums = keysOf(t.rig.c, 'nums')
      const table = collect(t.replica.root)
      const wire = fingerprint(wireOf(t.replica))
      const before = { ...t.runs }
      const batch = t.batchOf([{ op: 'reorder', path: '/items', order: items }, { op: 'reorder', path: '/nums', order: nums }])
      t.replica.applyBatch(batch)
      expect(fingerprint(wireOf(t.replica))).toBe(wire)
      expect(t.replica.batchId).toBe(1)
      expect(t.heard).toHaveLength(1)
      expect(t.heard[0]).toEqual(batch)
      expect(t.runs).toEqual(before)
      for (const [id, inst] of table) expect(collect(t.replica.root).get(id)).toBe(inst)
    })

    it('a reorder of two elements: accepted (the applier checks no threshold)', () => {
      const t = twin({ items: 2 })
      const items = keysOf(t.rig.c, 'items')
      const members: any[] = t.replica.root.items.toArray()
      t.replica.applyBatch(t.batchOf([{ op: 'reorder', path: '/items', order: [items[1], items[0]] }]))
      expect(idsOf(t.replica.root.items)).toEqual([items[1], items[0]])
      expect(t.replica.root.items.at(0)).toBe(members[1])
      expect(t.replica.root.items.at(1)).toBe(members[0])
      expect(t.runs.order).toBe(2)
    })

    it('a reorder of an empty collection and of a collection of one element', () => {
      const t = twin({ items: 1, more: 0 })
      t.replica.applyBatch(t.batchOf([
        { op: 'reorder', path: '/more', order: [] },
        { op: 'reorder', path: '/items', order: keysOf(t.rig.c, 'items') },
      ]))
      expect(t.replica.batchId).toBe(1)
    })

    it('a list, a map, a set, a list of primitives, in one batch, with the instances kept', () => {
      const t = twin({ items: 5, nums: 4, scores: 4, tags: 4, levels: 3, byKey: 4 })
      const table = collect(t.replica.root)
      const items = keysOf(t.rig.c, 'items')
      const nums = keysOf(t.rig.c, 'nums')
      const scores = keysOf(t.rig.c, 'scores')
      const tags = keysOf(t.rig.c, 'tags')
      const byKey = keysOf(t.rig.c, 'byKey')
      t.replica.applyBatch(t.batchOf([
        { op: 'reorder', path: '/items', order: items.slice().reverse() },
        { op: 'reorder', path: '/nums', order: [nums[2], nums[0], nums[3], nums[1]] },
        { op: 'reorder', path: '/scores', order: scores.slice().reverse() },
        { op: 'reorder', path: '/tags', order: tags.slice().reverse() },
        { op: 'reorder', path: '/levels', order: ['3', '1', '2'] },
        { op: 'reorder', path: '/byKey', order: byKey.slice().reverse() },
      ]))
      expect(idsOf(t.replica.root.items)).toEqual(items.slice().reverse())
      expect(t.replica.root.nums.toArray()).toEqual([120, 100, 130, 110])
      expect(Array.from(t.replica.root.scores.keys())).toEqual(scores.slice().reverse())
      expect(Array.from(t.replica.root.tags)).toEqual(tags.slice().reverse())
      expect(Array.from(t.replica.root.levels)).toEqual([3, 1, 2])
      expect(Array.from(t.replica.root.byKey.keys())).toEqual(byKey.slice().reverse())
      const after = collect(t.replica.root)
      expect(after.size).toBe(table.size)
      for (const [id, inst] of table) { expect(after.get(id)).toBe(inst); expect(isAlive(inst)).toBe(true) }
    })

    it('a reorder of a collection that sits under a model of a list (an element reached by its id)', () => {
      const rig = bagRig({}, { cells: [{ items: mkItems(5, 'a') }, { items: mkItems(5, 'b') }] })
      const replica = replicaOf(Bag, rig.c)
      const second = replica.root.cells.at(1)
      const keys = idsOf(second.items)
      const members: any[] = second.items.toArray()
      replica.applyBatch({ id: 1, origin: 'p', patches: [{ op: 'reorder', path: `/cells/${idOf(second)}/items`, order: [keys[4], keys[0], keys[2], keys[3], keys[1]] }] })
      expect(replica.root.cells.at(1)).toBe(second)
      expect(second.items.toArray()).toEqual([members[4], members[0], members[2], members[3], members[1]])
      second.items.toArray().forEach((x: any, i: number) => expect(x).toBe([members[4], members[0], members[2], members[3], members[1]][i]))
      expect(idsOf(replica.root.cells.at(0).items)).toEqual(idsOf(rig.root.cells.at(0).items)) // the other cell is untouched
    })

    it('the instances keep their identity, their id, their descendants and their observers', () => {
      const rig = bagRig({ items: 6 })
      const replica = replicaOf(Bag, rig.c)
      const members: any[] = replica.root.items.toArray()
      const ids = members.map(x => idOf(x))
      const labels: string[] = []
      replica.autorun(() => { labels.push(members[2].label) })
      rig.c.transaction(() => { rig.root.items.reverse() })
      feed(replica, rig.batches[0])
      members.forEach((x, i) => {
        expect(isAlive(x)).toBe(true)
        expect(idOf(x)).toBe(ids[i])
        expect(replica.root.items.at(5 - i)).toBe(x)
      })
      rig.c.transaction(() => { rig.root.items.at(3).label = 'seen' }) // members[2] sits at 3 after the reverse
      feed(replica, rig.batches[1])
      expect(labels).toEqual(['i2', 'seen'])
    })
  })

  describe('wake-ups: those of an equivalent batch of moves', () => {
    /** The batch of moves that gives the same order: every element goes through the limbo and comes back left to right. */
    function allMoves(path: string, before: string[], after: string[]): any[] {
      const seg = (k: string): string => escapeSegment(k)
      return [
        ...before.map((k, i) => ({ op: 'move', from: `${path}/${seg(k)}`, path: `/$limbo/${i}` })),
        ...after.map((k, i) => ({ op: 'move', from: `/$limbo/${before.indexOf(k)}`, path: `${path}/${seg(k)}`, after: i === 0 ? null : after[i - 1] })),
      ]
    }

    function listCounts(r: any, n: number): any {
      const members: any[] = r.root.items.toArray()
      const counts: any = { iter: 0, spread: 0, length: 0, label0: 0, indexOf: 0, at: range(0, n).map(() => 0) }
      r.autorun(() => { counts.iter++; r.root.items.toArray().map((x: any) => idOf(x)) })
      r.autorun(() => { counts.spread++; ;[...r.root.items].length })
      r.autorun(() => { counts.length++; void r.root.items.length })
      r.autorun(() => { counts.label0++; void members[0].label })
      range(0, n).forEach(i => r.autorun(() => { counts.at[i]++; r.root.items.at(i) }))
      return counts
    }

    it('a list reordered by a reorder wakes what the same change in moves wakes, and what the net rule says', () => {
      const rig = bagRig({ items: 6 })
      const before = keysOf(rig.c, 'items')
      const a = replicaOf(Bag, rig.c)
      const b = replicaOf(Bag, rig.c)
      const ca = listCounts(a, 6)
      const cb = listCounts(b, 6)
      rig.c.transaction(() => applyPerm(rig.root.items, 'list', [0, 4, 3, 2, 1, 5]))
      const batch = rig.batches[0]
      expect(reorders(batch.patches)).toHaveLength(1) // a real reorder is under test
      const after = keysOf(rig.c, 'items')
      feed(a, batch)
      feed(b, { ...batch, patches: allMoves('/items', before, after) })
      expect(fingerprint(wireOf(a))).toBe(fingerprint(wireOf(b)))
      expect(fingerprint(wireOf(a))).toBe(fingerprint(wireOf(rig.c)))
      expect(ca).toEqual(cb)
      // the net rule: the order channel once, length never, at(i) where the occupant changed, a leaf of an element never
      expect(ca.iter).toBe(2)
      expect(ca.spread).toBe(2)
      expect(ca.length).toBe(1)
      expect(ca.label0).toBe(1)
      expect(ca.at).toEqual([1, 2, 2, 2, 2, 1])
    })

    it('a list reversed: at(i) of the middle element does not wake when the occupant is the same (odd length)', () => {
      const rig = bagRig({ items: 5 })
      const before = keysOf(rig.c, 'items')
      const a = replicaOf(Bag, rig.c)
      const b = replicaOf(Bag, rig.c)
      const ca = listCounts(a, 5)
      const cb = listCounts(b, 5)
      rig.c.transaction(() => rig.root.items.reverse())
      feed(a, rig.batches[0])
      feed(b, { ...rig.batches[0], patches: allMoves('/items', before, before.slice().reverse()) })
      expect(ca).toEqual(cb)
      expect(ca.at).toEqual([2, 2, 1, 2, 2])
    })

    it('a list of primitives: iteration wakes once, at(i) by value', () => {
      const rig = bagRig({ nums: 4 })
      const before = keysOf(rig.c, 'nums')
      const counts = (r: any): any => {
        const c: any = { iter: 0, at: [0, 0, 0, 0] }
        r.autorun(() => { c.iter++; r.root.nums.toArray() })
        range(0, 4).forEach(i => r.autorun(() => { c.at[i]++; r.root.nums.at(i) }))
        return c
      }
      const a = replicaOf(Bag, rig.c)
      const b = replicaOf(Bag, rig.c)
      const ca = counts(a)
      const cb = counts(b)
      // [100, 110, 120, 130] sorted into [130, 120, 110, 100]: r = 4 cells, the longest common subsequence of the two
      // orders has length 1 (any single cell), so m = 4 - 1 = 3; m >= 3 and 16 * 3 > 4: the spec (choice 52) wants a `reorder`.
      // (The former target [110, 100, 130, 120] kept `110 130` in place: m = 2, so moves.)
      rig.c.transaction(() => rig.root.nums.sort((x: number, y: number) => y - x))
      expect(reorders(rig.batches[0].patches)).toHaveLength(1)
      const after = keysOf(rig.c, 'nums')
      feed(a, rig.batches[0])
      feed(b, { ...rig.batches[0], patches: allMoves('/nums', before, after) })
      expect(ca).toEqual(cb)
      expect(ca.iter).toBe(2)
      expect(ca.at).toEqual([2, 2, 2, 2])
      expect(a.root.nums.toArray()).toEqual([130, 120, 110, 100])
    })

    it('a map: iteration (keys, values, entries) wakes once, size, get and has never', () => {
      const rig = bagRig({ byKey: 6 })
      const before = keysOf(rig.c, 'byKey')
      const counts = (r: any): any => {
        const c: any = { keys: 0, values: 0, entries: 0, size: 0, get: 0, has: 0 }
        r.autorun(() => { c.keys++; Array.from(r.root.byKey.keys()) })
        r.autorun(() => { c.values++; Array.from(r.root.byKey.values()).map((x: any) => idOf(x)) })
        r.autorun(() => { c.entries++; Array.from(r.root.byKey.entries()) })
        r.autorun(() => { c.size++; void r.root.byKey.size })
        r.autorun(() => { c.get++; r.root.byKey.get('k2'); r.root.byKey.get('k0') })
        r.autorun(() => { c.has++; r.root.byKey.has('k1'); r.root.byKey.has('nope') })
        return c
      }
      const a = replicaOf(Bag, rig.c)
      const b = replicaOf(Bag, rig.c)
      const ca = counts(a)
      const cb = counts(b)
      rig.c.transaction(() => applyPerm(rig.root.byKey, 'map', [4, 1, 5, 0, 3, 2]))
      expect(reorders(rig.batches[0].patches)).toHaveLength(1)
      const after = keysOf(rig.c, 'byKey')
      feed(a, rig.batches[0])
      feed(b, { ...rig.batches[0], patches: allMoves('/byKey', before, after) })
      expect(ca).toEqual(cb)
      expect(ca).toEqual({ keys: 2, values: 2, entries: 2, size: 1, get: 1, has: 1 })
    })

    it('a set: iteration wakes once, size and has never', () => {
      const rig = bagRig({ tags: 6 })
      const before = keysOf(rig.c, 'tags')
      const counts = (r: any): any => {
        const c: any = { iter: 0, size: 0, has: 0 }
        r.autorun(() => { c.iter++; Array.from(r.root.tags) })
        r.autorun(() => { c.size++; void r.root.tags.size })
        r.autorun(() => { c.has++; r.root.tags.has('t0'); r.root.tags.has('t9') })
        return c
      }
      const a = replicaOf(Bag, rig.c)
      const b = replicaOf(Bag, rig.c)
      const ca = counts(a)
      const cb = counts(b)
      rig.c.transaction(() => applyPerm(rig.root.tags, 'set', [5, 4, 3, 2, 1, 0]))
      expect(reorders(rig.batches[0].patches)).toHaveLength(1)
      const after = keysOf(rig.c, 'tags')
      feed(a, rig.batches[0])
      feed(b, { ...rig.batches[0], patches: allMoves('/tags', before, after) })
      expect(ca).toEqual(cb)
      expect(ca).toEqual({ iter: 2, size: 1, has: 1 })
    })

    it('a reorder that leaves the order as it is wakes nobody', () => {
      const t = bagRig({ items: 6 })
      const same = keysOf(t.c, 'items')
      const a = replicaOf(Bag, t.c)
      const ca = listCounts(a, 6)
      a.applyBatch({ id: 1, origin: 'p', patches: [{ op: 'reorder', path: '/items', order: same }] })
      expect(ca.iter).toBe(1)
      expect(ca.at).toEqual([1, 1, 1, 1, 1, 1])
    })

    it('an observer of a leaf of an element, and a reader of an element by key, are not woken by a reorder', () => {
      const t = bagRig({ items: 6, byKey: 6 })
      const a = replicaOf(Bag, t.c)
      const el = a.root.byKey.get('k1')
      let leaf = 0
      let byKey = 0
      a.autorun(() => { leaf++; void el.label })
      a.autorun(() => { byKey++; void a.root.byKey.get('k4').n })
      a.applyBatch({ id: 1, origin: 'p', patches: [
        { op: 'reorder', path: '/byKey', order: keysOf(t.c, 'byKey').reverse() },
        { op: 'reorder', path: '/items', order: keysOf(t.c, 'items').reverse() },
      ] })
      expect(leaf).toBe(1)
      expect(byKey).toBe(1)
    })

    it('the producer wakes the same whichever form its batch takes (a reorder of 6, moves of 48, a reorder of 48)', () => {
      const wake = (r: number, perm: number[]): number => {
        const rig = bagRig({ items: r, more: 0 })
        let runs = 0
        rig.c.autorun(() => { runs++; rig.root.items.toArray().map((x: any) => idOf(x)) })
        rig.c.transaction(() => applyPerm(rig.root.items, 'list', perm))
        return runs
      }
      expect(wake(6, reversedPerm(6))).toBe(2)
      expect(wake(48, lastToHead(48, 3))).toBe(2)
      expect(wake(48, lastToHead(48, 4))).toBe(2)
    })
  })

  describe('a lot that holds a reorder keeps the container consistent afterwards', () => {
    it('the next local batch on the replica is a BATCH_GAP for the server batch, as after any batch', () => {
      const t = twin({ items: 6 })
      const items = keysOf(t.rig.c, 'items')
      t.replica.applyBatch(t.batchOf([{ op: 'reorder', path: '/items', order: items.slice().reverse() }]))
      expectCode(() => t.replica.applyBatch({ id: 1, origin: 'p', patches: [] }), 'BATCH_GAP')
      t.replica.transaction((r: any) => { r.items.swap(0, 1) })
      expect(t.replica.batchId).toBe(2)
    })

    it('a reorder then a move, an add and a replace on the new order, in one batch', () => {
      const t = twin({ items: 6 })
      const items = keysOf(t.rig.c, 'items')
      const rev = items.slice().reverse()
      t.replica.applyBatch(t.batchOf([
        { op: 'reorder', path: '/items', order: rev },
        { op: 'add', path: '/items/late', value: { $id: 'late', n: 9, label: 'late' }, after: rev[0] },
        { op: 'replace', path: `/items/${rev[1]}/label`, value: 'after' },
      ]))
      expect(t.replica.root.items.toArray().map((x: any) => x.label)).toEqual(['i5', 'late', 'after', 'i3', 'i2', 'i1', 'i0'])
    })
  })
})

// ---------------------------------------------------------------------------------------------------------------------
describe('order is a plain array that belongs to the batch', () => {
  it('a later step does not change it, nor the inverse', () => {
    const rig = bagRig({ items: 6 })
    rig.c.transaction(() => rig.root.items.reverse())
    const first = rig.batches[0]
    const orderP: string[] = first.patches[0].order
    const orderI: string[] = first.inverse[0].order
    const snapshotP = orderP.slice()
    const snapshotI = orderI.slice()
    rig.c.transaction(() => rig.root.items.reverse())
    rig.c.transaction(() => { rig.root.items.splice(0, 1); rig.root.items.push(rig.c.create(Item, { n: 1, label: 'z' })); rig.root.items.sort((a: any, b: any) => a.n - b.n) })
    expect(orderP).toEqual(snapshotP)
    expect(orderI).toEqual(snapshotI)
    expect(first.patches[0].order).toBe(orderP)
  })

  it('it is a real array, apart from the collection and from the inverse, and writing into it does not touch the collection', () => {
    const rig = bagRig({ items: 6, tags: 6 })
    rig.c.transaction(() => { rig.root.items.reverse(); applyPerm(rig.root.tags, 'set', reversedPerm(6)) })
    const batch = rig.batches[0]
    const [p, q] = byPath(reorders(batch.patches))
    for (const order of [p.order, q.order, ...reorders(batch.inverse).map(x => x.order)]) {
      expect(Array.isArray(order)).toBe(true)
      expect(Object.getPrototypeOf(order)).toBe(Array.prototype)
      expect(order.every((k: unknown) => typeof k === 'string')).toBe(true)
    }
    expect(reorders(batch.inverse)[0].order).not.toBe(p.order)
    const items = idsOf(rig.root.items)
    const tags = Array.from(rig.root.tags)
    try { p.order.reverse(); p.order.push('x'); q.order.length = 0 } catch { /* a frozen array is no live view either */ }
    expect(idsOf(rig.root.items)).toEqual(items)
    expect(Array.from(rig.root.tags)).toEqual(tags)
    rig.c.transaction(() => rig.root.items.at(0).label = 'again')
    expect(idsOf(rig.root.items)).toEqual(items)
  })

  it('the batch survives a JSON round trip as it is (what a consumer on the wire gets)', () => {
    const rig = bagRig({ items: 6, nums: 6, scores: 6 })
    rig.c.transaction(() => { rig.root.items.reverse(); rig.root.nums.reverse(); applyPerm(rig.root.scores, 'map', reversedPerm(6)) })
    expect(JSON.parse(JSON.stringify(rig.batches[0]))).toEqual(rig.batches[0])
  })

  it('a replica that is fed a batch keeps the order it received independent of its own collection', () => {
    const rig = bagRig({ items: 6 })
    const replica = replicaOf(Bag, rig.c)
    rig.c.transaction(() => rig.root.items.reverse())
    const batch = copyOf(rig.batches[0])
    const order = batch.patches[0].order.slice()
    replica.applyBatch(batch)
    replica.transaction((r: any) => r.items.reverse())
    expect(batch.patches[0].order).toEqual(order)
    expect(replica.root.items.toArray().map((x: any) => idOf(x))).toEqual(order.slice().reverse())
  })
})
