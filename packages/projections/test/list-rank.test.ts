/**
 * The ties of a list follow the source order (spec/VIEWS.md OP-L2, OP-L4, SR6, SR8) after each kind of structural
 * patch, on the delta path, where the positions of the source are asked again. Every case first makes one comparison
 * of positions, so that the patch under test follows positions already known. A bare core, hand-written batches.
 */
import { createEngine } from '../src/core'
import type { Engine, Patch, Projection } from '../src/core'
import { chain, contentDiff, keep, keysOf, listOf, recSink, shape } from './rig'
import type { RecSink } from './rig'

const unit = (id: string, on = true, k = 0): any => ({ $id: id, on, k, n: 0 })
const listWire = (...values: any[]): any => ({ $list: values.map(value => ({ $id: value.$id, value })) })

const add = (id: string, after: string | null, on = true, k = 0): Patch =>
  ({ op: 'add', path: `/units/${id}`, value: unit(id, on, k), after })
const remove = (id: string): Patch => ({ op: 'remove', path: `/units/${id}` })
const set = (id: string, on: boolean): Patch => ({ op: 'replace', path: `/units/${id}/on`, value: on })
const reorder = (...order: string[]): Patch => ({ op: 'reorder', path: '/units', order })
/** A move as Crafter writes it: out to the limbo, then back after `after`. */
const move = (id: string, after: string | null, from = `/units/${id}`, to = `/units/${id}`): Patch[] => [
  { op: 'move', from, path: '/$limbo/1' },
  { op: 'move', from: '/$limbo/1', path: to, after },
]

const row = (k = 0): any => ({ k, n: 0 })
const added = (id: string, after: string | null, k = 0): any => ({ op: 'add', path: `/${id}`, value: row(k), after })
const moved = (id: string, after: string | null): any => ({ op: 'move', from: `/${id}`, path: `/${id}`, after })
const removed = (id: string): any => ({ op: 'remove', path: `/${id}` })

interface Held { view: Projection; sink: RecSink }

type Terminal = ReturnType<typeof listOf>
/** `keep` on `on`, a row without it: a write of `on` is an arrival or a leaver with no structural patch. */
function define(e: Engine, terminal: Terminal, path = '/units', all = false): Held {
  const sink = recSink()
  const head = [shape((u: any) => ({ k: u.k, n: u.n }))]
  const view = e.define(path, chain(all ? head : [keep((u: any) => u.on), ...head], terminal), sink)
  return { view, sink }
}

/** The list reads `keys`, for the sink as for the projection and its recomputation. */
function reads(e: Engine, held: Held, keys: string): void {
  const want = keys === '' ? [] : keys.split(' ')
  expect(held.sink.errors).toEqual([])
  expect(keysOf(held.view.content())).toEqual(want)
  expect(held.sink.keys()).toEqual(want)
  expect(contentDiff(held.view.content(), e.recompute(held.view))).toBeNull()
}

/** One flush; the patches it issued to one sink, `[]` when it did not call it. */
function flushed(e: Engine, held: Held): readonly Patch[] {
  const before = held.sink.calls.length
  e.flush()
  return held.sink.calls.length === before ? [] : held.sink.lastPatches()
}

describe.each<[string, Terminal]>([
  ['no sortKey', listOf()],
  ['one sort key for all', listOf(() => 0)],
  ['one sort key for all, dir -1', listOf(() => 0, -1)],
])('ties in source order after a structural patch: %s', (_name, terminal) => {
  /** `a b c d`, `d` having arrived by a patch: positions have been compared. */
  function primed(): { e: Engine; held: Held; feed: (...p: Array<Patch | Patch[]>) => void } {
    const e = createEngine()
    const held = define(e, terminal)
    e.load('/units', listWire(unit('a'), unit('b'), unit('c')))
    e.flush()
    const feed = (...p: Array<Patch | Patch[]>): void => e.feed({ patches: ([] as Patch[]).concat(...p) })
    feed(add('d', 'c'))
    e.flush()
    reads(e, held, 'a b c d')
    return { e, held, feed }
  }

  it('OP-L2 OP-L4 an add first, in the middle and last', () => {
    const { e, held, feed } = primed()
    feed(add('x', null))
    expect(flushed(e, held)).toEqual([added('x', null)])
    reads(e, held, 'x a b c d')
    feed(add('y', 'b'))
    expect(flushed(e, held)).toEqual([added('y', 'b')])
    reads(e, held, 'x a b y c d')
    feed(add('z', 'd'))
    expect(flushed(e, held)).toEqual([added('z', 'd')])
    reads(e, held, 'x a b y c d z')
  })

  it('OP-L4 a remove, then arrivals; a remove and an add of one id in one flush is one move', () => {
    const { e, held, feed } = primed()
    feed(add('x', 'a'))
    e.flush()
    feed(remove('b'))
    expect(flushed(e, held)).toEqual([removed('b')])
    feed(add('y', 'x'))
    expect(flushed(e, held)).toEqual([added('y', 'x')])
    reads(e, held, 'a x y c d')
    feed(remove('c'), add('c', null))
    expect(flushed(e, held)).toEqual([moved('c', null)])
    reads(e, held, 'c a x y d')
  })

  it('OP-L2 OP-L4 a move through the limbo: to the head, to the middle, to the tail', () => {
    const { e, held, feed } = primed()
    feed(move('d', null))
    expect(flushed(e, held)).toEqual([moved('d', null)])
    reads(e, held, 'd a b c')
    feed(move('d', 'b'))
    expect(flushed(e, held)).toEqual([moved('d', 'b')])
    reads(e, held, 'a b d c')
    feed(move('a', 'c'))
    expect(flushed(e, held)).toEqual([moved('a', 'c')])
    reads(e, held, 'b d c a')
  })

  it('OUT3 several structural patches in one batch', () => {
    const { e, held, feed } = primed()
    feed(add('e', 'd'))
    e.flush()
    feed(add('x', null), remove('b'), move('e', 'x'), add('y', 'c'), add('z', 'd'))
    expect(flushed(e, held)).toEqual([removed('b'), added('x', null), moved('e', 'x'), added('y', 'c'), added('z', 'd')])
    reads(e, held, 'x e a c y d z')
  })

  it('FD4 OUT3 structural patches in two batches with no flush between', () => {
    const { e, held, feed } = primed()
    feed(add('x', 'a'))
    feed(move('d', null), add('y', 'x'))
    expect(flushed(e, held)).toEqual([moved('d', null), added('x', 'a'), added('y', 'x')])
    reads(e, held, 'd a x y b c')
  })

  it('SR6 structural patches and a flush that compares nothing, then an arrival by a write', () => {
    const { e, held, feed } = primed()
    feed(add('x', 'a', false))
    expect(flushed(e, held)).toEqual([])
    feed(remove('c'))
    expect(flushed(e, held)).toEqual([removed('c')])
    feed(set('x', true))
    expect(flushed(e, held)).toEqual([added('x', 'a')])
    reads(e, held, 'a x b d')

    feed(add('y', null, false))
    expect(flushed(e, held)).toEqual([])
    feed(set('y', true))
    expect(flushed(e, held)).toEqual([added('y', null)])

    feed(set('d', false))
    e.flush()
    feed(move('d', 'a'))
    expect(flushed(e, held)).toEqual([])
    feed(set('d', true))
    expect(flushed(e, held)).toEqual([added('d', 'a')])
    reads(e, held, 'y a d x b')
  })

  it('FB2 SR6 after a reorder and its re-rank, arrivals and a move read the new order', () => {
    const { e, held, feed } = primed()
    feed(reorder('d', 'c', 'b', 'a'))
    e.flush()
    reads(e, held, 'd c b a')
    feed(add('x', 'c'))
    expect(flushed(e, held)).toEqual([added('x', 'c')])
    feed(set('b', false))
    e.flush()
    feed(reorder('a', 'b', 'x', 'c', 'd'))
    e.flush()
    reads(e, held, 'a x c d')
    feed(set('b', true))
    expect(flushed(e, held)).toEqual([added('b', 'a')])
    feed(move('a', 'x'))
    expect(flushed(e, held)).toEqual([moved('a', 'x')])
    reads(e, held, 'b x a c d')
  })

  it('SR6 after a load, arrivals and a move read the order of the snapshot', () => {
    const { e, held, feed } = primed()
    e.load('/units', listWire(unit('d'), unit('b'), unit('y'), unit('a')))
    e.flush()
    reads(e, held, 'd b y a')
    feed(add('x', 'b'))
    expect(flushed(e, held)).toEqual([added('x', 'b')])
    feed(move('a', null))
    expect(flushed(e, held)).toEqual([moved('a', null)])
    reads(e, held, 'a d b x y')
  })

  it('SR6 OUT1 two projections of one source: one compares, the other only later', () => {
    const { e, held, feed } = primed()
    const all = define(e, terminal, '/units', true)
    e.flush()
    feed(add('x', 'a', false))
    expect(flushed(e, all)).toEqual([added('x', 'a')])
    reads(e, held, 'a b c d')
    feed(add('y', 'x'))
    e.flush()
    expect(all.sink.lastPatches()).toEqual([added('y', 'x')])
    expect(held.sink.lastPatches()).toEqual([added('y', 'a')])
    feed(set('x', true))
    expect(flushed(e, held)).toEqual([added('x', 'a')])
    reads(e, held, 'a x y b c d')
    reads(e, all, 'a x y b c d')
  })

  it('SR8 OP-L2 a Map source: an add, a remove, a value replaced, a key change, a reorder', () => {
    const e = createEngine()
    const held = define(e, terminal, '/byKey')
    const entry = (id: string): any => ({ $key: `k${id}`, value: unit(id) })
    const put = (id: string, after: string | null): Patch =>
      ({ op: 'add', path: `/byKey/k${id}`, value: unit(id), after: after === null ? null : `k${after}` })
    const feed = (...p: Array<Patch | Patch[]>): void => e.feed({ patches: ([] as Patch[]).concat(...p) })
    e.load('/byKey', { $map: ['a', 'b', 'c'].map(entry) })
    e.flush()
    feed(put('d', 'c'))
    e.flush()
    feed(put('x', 'a'))
    expect(flushed(e, held)).toEqual([added('x', 'a')])
    feed({ op: 'remove', path: '/byKey/kb' })
    expect(flushed(e, held)).toEqual([removed('b')])
    // another item under the key `kc`: it takes the place of the slot
    feed({ op: 'replace', path: '/byKey/kc', value: unit('f') })
    expect(flushed(e, held)).toEqual([removed('c'), added('f', 'x')])
    reads(e, held, 'a x f d')
    // the item `a` goes to another key, at the tail: it stays a member
    feed(move('a', 'kd', '/byKey/ka', '/byKey/kz'))
    expect(flushed(e, held)).toEqual([moved('a', 'd')])
    reads(e, held, 'x f d a')
    feed(put('y', 'd'))
    expect(flushed(e, held)).toEqual([added('y', 'd')])
    feed({ op: 'reorder', path: '/byKey', order: ['kz', 'ky', 'kd', 'kc', 'kx'] })
    e.flush()
    reads(e, held, 'a y d f x')
    feed({ op: 'add', path: '/byKey/kg', value: unit('g'), after: 'kd' })
    expect(flushed(e, held)).toEqual([added('g', 'd')])
    reads(e, held, 'a y d g f x')
  })
})

describe('ties between equal sort keys, among keys that differ (OP-L2)', () => {
  it('OP-L2 OP-L4 arrivals and moves read the source order inside one sort key, ascending and descending', () => {
    const e = createEngine()
    const up = define(e, listOf((r: any) => r.k))
    const down = define(e, listOf((r: any) => r.k, -1))
    const feed = (...p: Array<Patch | Patch[]>): void => e.feed({ patches: ([] as Patch[]).concat(...p) })
    e.load('/units', listWire(unit('a', true, 1), unit('b', true, 2), unit('c', true, 1)))
    e.flush()
    feed(add('d', 'c', true, 2))
    e.flush()
    reads(e, up, 'a c b d')
    reads(e, down, 'b d a c')
    feed(add('x', 'b', true, 1))
    e.flush()
    reads(e, up, 'a x c b d')
    reads(e, down, 'b d a x c')
    feed(move('c', null))
    e.flush()
    expect(up.sink.lastPatches()).toEqual([moved('c', null)])
    expect(down.sink.lastPatches()).toEqual([moved('c', 'd')])
    reads(e, up, 'c a x b d')
    reads(e, down, 'b d c a x')
    feed(move('d', null))
    e.flush()
    expect(up.sink.lastPatches()).toEqual([moved('d', 'x')])
    expect(down.sink.lastPatches()).toEqual([moved('d', null)])
    reads(e, up, 'c a x d b')
    reads(e, down, 'd b c a x')
  })
})

describe('ties under drawn structural patches (OP-L2, SR6)', () => {
  it.each([1, 2, 3, 4, 5, 6])('OP-L2 SR6 seed %p: each flush reads the sort keys, then the source order', seed => {
    let state = seed
    const draw = (n: number): number => {
      state = (state * 48271) % 2147483647
      return state % n
    }
    interface Item { id: string; on: boolean; k: number }
    let made = 0
    const fresh = (): Item => ({ id: `u${made++}`, on: draw(4) > 0, k: draw(2) })
    const source: Item[] = []
    for (let i = 0; i < 8; i++) source.push(fresh())

    const e = createEngine()
    const plain = define(e, listOf())
    const keyed = define(e, listOf((r: any) => r.k, -1))
    const wire = (): any => listWire(...source.map(i => unit(i.id, i.on, i.k)))
    e.load('/units', wire())
    e.flush()

    const afterOf = (at: number): string | null => (at === 0 ? null : source[at - 1].id)
    const one = (): void => {
      const kind = source.length < 3 ? 0 : draw(10)
      if (kind < 3) {
        const item = fresh()
        const at = draw(source.length + 1)
        const patch = add(item.id, afterOf(at), item.on, item.k)
        source.splice(at, 0, item)
        e.feed({ patches: [patch] })
      } else if (kind === 3) {
        const [item] = source.splice(draw(source.length), 1)
        e.feed({ patches: [remove(item.id)] })
      } else if (kind < 7) {
        const [item] = source.splice(draw(source.length), 1)
        const at = draw(source.length + 1)
        const patches = move(item.id, afterOf(at))
        source.splice(at, 0, item)
        e.feed({ patches })
      } else if (kind < 9) {
        const item = source[draw(source.length)]
        item.on = !item.on
        e.feed({ patches: [set(item.id, item.on)] })
      } else if (draw(2) === 0) {
        source.push(source.shift()!)
        e.feed({ patches: [reorder(...source.map(i => i.id))] })
      } else {
        source.reverse()
        e.load('/units', wire())
      }
    }

    for (let step = 0; step < 80; step++) {
      for (let n = 1 + draw(3); n > 0; n--) one()
      e.flush()
      const members = source.filter(i => i.on)
      reads(e, plain, members.map(i => i.id).join(' '))
      // `sort` is stable: equal keys keep the source order
      reads(e, keyed, members.slice().sort((a, b) => b.k - a.k).map(i => i.id).join(' '))
    }
  })
})
