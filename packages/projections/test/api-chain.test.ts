/**
 * The chain of a view, lot V1a (spec/VIEWS.md: VW1, VW2, VW8, VW11, VW15; DV5 to DV10 as VW2 keeps them).
 *
 * A view at run time (VW3): a frozen object that IS a `Chain` of section 3 (`head`, `terminal`, so that `define` takes
 * it), and that carries beside it `source`, the collection given to `view`, `context`, the value given to `with`
 * (`undefined` with none), and `shape`, a text of its words. `chainOf`, `sourceOf`, `contextOf` and `shapeOf` below are
 * the one place that reads them. `isChain` is the owner's entry's.
 *
 * The entry is read through `any`: a word that is missing is a failure of its own test, not of the file.
 */
import { CrafterError, isAlive } from '@warfog/crafter'
import * as entry from '../src'
import { viewError } from '../src/names'
import { expectCoherent, idOf, thrown, world } from './rig'
import type { World } from './rig'

const view = (collection: unknown): any => (entry as any).view(collection)

/** The `Chain` of section 3 that a view is, the collection it was given, the value of its `with`. */
const chainOf = (v: any): any => v
const sourceOf = (v: any): any => v.source
const contextOf = (v: any): any => v.context
const shapeOf = (v: any): any => v.shape

/** The chain `v` run on a bare engine over the collection it was given, with the value of its `with`. */
function run(w: World, v: any): any {
  const d = w.define(chainOf(v), { source: () => sourceOf(v), context: contextOf(v) })
  w.flush()
  return d
}
const rows = (d: any): any[] => d.view.content().entries.map((e: any) => e.row)
const units = (w: World): any[] => Array.from(w.root.units as Iterable<any>)

/** The `CrafterError` of this code that `fn` throws (VW15, R2). */
function refused(fn: () => unknown, code: string): any {
  const e = thrown(fn)
  expect(e).toBeInstanceOf(CrafterError)
  expect(e.code).toBe(code)
  return e
}
/** VW15: the message of a refusal ends with its sentence, word for word. */
const endsWith = (e: any, sentence: string): void => expect(e.message.slice(-sentence.length)).toBe(sentence)

const WORDS = ['with', 'where', 'map', 'orderBy', 'count', 'sum', 'groupBy']
const wordsOf = (chain: any): string[] => WORDS.filter(w => typeof chain[w] === 'function')

describe('view: an inert value (VW1, VW8)', () => {
  it('VW1 view computes nothing: no function runs at the declaration, and the model is not written', () => {
    const w = world({ units: 3 })
    let calls = 0
    const f = (): any => { calls++; return true }
    view(w.root.units).where(f).map(f).orderBy(f)
    view(w.root.units).where(f).count()
    expect(calls).toBe(0)
    expect(w.batches).toEqual([])
  })

  it('VW1 a view and each chain made from it are frozen objects', () => {
    const w = world({ units: 1 })
    const base = view(w.root.units)
    for (const v of [base, base.with({ a: 1 }), base.where(() => true), base.map(() => 1), base.orderBy('name'), base.count()]) {
      expect(Object.isFrozen(v)).toBe(true)
    }
  })

  it('VW1 the stages and the end of a chain are frozen too', () => {
    const w = world({ units: 1 })
    const some = view(w.root.units).where(() => true)
    for (const v of [some, some.map(() => 1)]) {
      for (const stage of chainOf(v).head) expect(Object.isFrozen(stage)).toBe(true)
      expect(Object.isFrozen(chainOf(v).terminal)).toBe(true)
    }
  })

  it('VW1 a write on a stage of one chain changes nothing of what a chain sharing it runs', () => {
    const w = world({ units: 4 })
    const some = view(w.root.units).where((u: any) => u.score > 20)
    const named = some.map((u: any) => u.name)
    // answers false on a frozen object, and throws nothing
    Reflect.set(chainOf(some).head[0], 'fn', () => false)
    expect(rows(run(w, named))).toEqual(['u2', 'u3'])
    expect(rows(run(w, some)).map(r => r.name)).toEqual(['u2', 'u3'])
  })

  it('VW2 view keeps the collection it was given, and no value of with when there is none', () => {
    const w = world({ units: 1 })
    const v = view(w.root.units)
    expect(sourceOf(v)).toBe(w.root.units)
    expect(contextOf(v)).toBeUndefined()
    expect(sourceOf(v.where(() => true).count())).toBe(w.root.units)
  })

  it('VW8 a view of a Map of the model is the chain over its items', () => {
    const w = world({ units: 0 })
    w.step((r, mk) => {
      r.byKey.set('k1', mk({ name: 'one' }))
      r.byKey.set('k2', mk({ name: 'two' }))
    })
    const d = run(w, view(w.root.byKey).map((u: any) => u.name))
    expect(rows(d)).toEqual(['one', 'two'])
    expectCoherent(w, d)
  })

  it('VW8 view does not judge its source: a bad source is a failure of the run, not a throw of view', () => {
    expect(() => view([1, 2])).not.toThrow()
    expect(Object.isFrozen(view([1, 2]))).toBe(true)
  })
})

describe('one chain, read from left to right (DV5)', () => {
  it('DV5 each call answers a new chain and changes none', () => {
    const w = world({ units: 6 })
    const base = view(w.root.units)
    const some = base.where((u: any) => u.score > 30)
    const named = some.map((u: any) => u.name)
    const sorted = named.orderBy((n: any) => n, 'desc')
    const counted = some.count()
    expect(new Set([base, some, named, sorted, counted]).size).toBe(5)
    expect(chainOf(base).head).toHaveLength(0)
    expect(chainOf(some).head).toHaveLength(1)
    expect(chainOf(named).head).toHaveLength(2)
    expect(chainOf(base).terminal.kind).toBe('list')
    expect(chainOf(named).terminal.sortKey).toBeUndefined()
    expect(rows(run(w, base))).toHaveLength(6)
    expect(rows(run(w, named))).toEqual(['u3', 'u4', 'u5'])
    expect(rows(run(w, sorted))).toEqual(['u5', 'u4', 'u3'])
    expect(run(w, counted).view.content()).toEqual({ kind: 'scalar', value: 3 })
  })

  it('DV5 a chain with no end is the list in source order', () => {
    const w = world({ units: 4 })
    const v = view(w.root.units)
    expect(chainOf(v).head).toEqual([])
    expect(chainOf(v).terminal.kind).toBe('list')
    expect(chainOf(v).terminal.sortKey).toBeUndefined()
    const d = run(w, v)
    expect(d.view.content().entries.map((e: any) => e.key)).toEqual(w.ids())
    w.go(r => { r.units.move(0, 3) })
    expect(d.view.content().entries.map((e: any) => e.key)).toEqual(w.ids())
    expectCoherent(w, d)
  })

  it('DV5 what the grammar excludes is not a method: nothing follows an end', () => {
    const w = world({ units: 1 })
    expect(wordsOf(view(w.root.units).count())).toEqual([])
    expect(wordsOf(view(w.root.units).orderBy('name'))).toEqual([])
    expect(wordsOf(view(w.root.units).where(() => true).map(() => 1).orderBy((x: any) => x))).toEqual([])
  })

  it('VW2 with is first and once: it is not a method after a with, a where or a map', () => {
    const w = world({ units: 1 })
    const base = view(w.root.units)
    expect(typeof base.with).toBe('function')
    for (const v of [base.with({}), base.where(() => true), base.map(() => 1), base.with({}).where(() => true)]) {
      expect(v.with).toBeUndefined()
      expect(typeof v.where).toBe('function')
      expect(typeof v.map).toBe('function')
      expect(typeof v.orderBy).toBe('function')
      expect(typeof v.count).toBe('function')
    }
  })
})

describe('the shape of a chain, its words kept as data (VW3)', () => {
  it('VW3 shape is a text, on view and on every chain made from it', () => {
    const w = world({ units: 1 })
    const base = view(w.root.units)
    for (const v of [base, base.with({}), base.where(() => true), base.map(() => 1), base.orderBy('name'), base.count()]) {
      expect(typeof shapeOf(v)).toBe('string')
    }
  })

  it('VW3 shape holds no function, no value of with and no collection', () => {
    const w = world({ units: 1 })
    const chain = (collection: unknown, value: unknown): any => view(collection)
      .with(value)
      .where(() => true)
      .map(() => 1)
      .orderBy((x: any) => x)
    const one = shapeOf(chain(w.root.units, { a: 1 }))
    expect(shapeOf(chain(w.root.units, { a: 1 }))).toBe(one)
    expect(shapeOf(chain(w.root.others, { a: 1 }))).toBe(one)
    expect(shapeOf(chain(w.root.units, { b: 'two' }))).toBe(one)
  })

  it('VW3 the direction asc, written or not, is one shape', () => {
    const w = world({ units: 1 })
    const base = view(w.root.units)
    expect(shapeOf(base.orderBy('name', 'asc'))).toBe(shapeOf(base.orderBy('name')))
  })

  const yes = (): boolean => true
  const one = (): number => 1
  it.each<[string, (base: any) => any, (base: any) => any]>([
    ['another field', b => b.orderBy('name'), b => b.orderBy('score')],
    ['the direction desc', b => b.orderBy('name'), b => b.orderBy('name', 'desc')],
    ['a function against a field name', b => b.orderBy(one), b => b.orderBy('name')],
    ['a with against none', b => b.where(yes), b => b.with({}).where(yes)],
    ['one stage more', b => b.where(yes), b => b.where(yes).where(yes)],
    ['where then map against map then where', b => b.where(yes).map(one), b => b.map(one).where(yes)],
    ['count against a list', b => b.where(yes), b => b.where(yes).count()],
  ])('VW3 shape differs: %s', (_what, left, right) => {
    const w = world({ units: 1 })
    const base = view(w.root.units)
    const a = shapeOf(left(base))
    const b = shapeOf(right(base))
    expect(typeof a).toBe('string')
    expect(typeof b).toBe('string')
    expect(a).not.toBe(b)
  })
})

describe('the mark of a chain (VIEWS-ENTRY.md, VE7)', () => {
  it('VE-T11 VE7 every chain carries the mark, own and not enumerable; Object.keys of a chain is unchanged', () => {
    const w = world({ units: 1 })
    const mark = Symbol.for('@warfog/projections/chain')
    const yes = (): boolean => true
    const base = view(w.root.units)
    const data = ['head', 'terminal', 'source', 'context', 'shape']
    const open = ['where', 'map', 'orderBy', 'count', 'sum', 'groupBy']
    const chains: Array<[any, string[]]> = [
      [base, [...data, 'with', ...open, 'join']],
      [base.with({ a: 1 }), [...data, ...open, 'join']],
      [base.join('other', w.root.others, () => null), [...data, ...open, 'join', 'links']],
      [base.where(yes), [...data, ...open]],
      [base.map(() => 1), [...data, ...open]],
      [base.orderBy('name'), data],
      [base.count(), data],
    ]
    for (const [chain, keys] of chains) {
      expect(Object.getOwnPropertyDescriptor(chain, mark)).toMatchObject({ value: true, enumerable: false })
      expect(Object.keys(chain).sort()).toEqual([...keys].sort())
    }
    expect(Object.getOwnPropertyDescriptor({}, mark)).toBeUndefined()
  })
})

describe('isChain, of the owner entry (VW3, choice 104)', () => {
  const isChain = (value: unknown): boolean => require('../src/owner').isChain(value)

  it('VW3 isChain is true for view and for every chain made from it', () => {
    const w = world({ units: 1 })
    const base = view(w.root.units)
    const chains = [
      base, base.with({}), base.where(() => true), base.map(() => 1), base.orderBy('name'), base.count(),
      base.with({}).where(() => true).map(() => 1).orderBy((x: any) => x),
    ]
    for (const v of chains) expect(isChain(v)).toBe(true)
  })

  it('VW3 isChain is false for anything else, an object with the members of a chain included', () => {
    const w = world({ units: 1 })
    const v = view(w.root.units)
    for (const value of [{ head: [], terminal: { kind: 'list' } }, { ...v }, null, () => v]) {
      expect(isChain(value)).toBe(false)
    }
  })
})

describe('with(value) (VW2)', () => {
  it('VW2 where and map receive the value of with as their second argument', () => {
    const w = world({ units: 6 })
    const v = view(w.root.units)
      .with({ min: 30, plus: 1 })
      .where((u: any, c: any) => u.score > c.min)
      .map((u: any, c: any) => u.score + c.plus)
    expect(contextOf(v)).toEqual({ min: 30, plus: 1 })
    const d = run(w, v)
    expect(rows(d)).toEqual([41, 51, 61])
    expectCoherent(w, d)
  })

  it('VW2 with no with, the second argument of where and map is undefined', () => {
    const w = world({ units: 2 })
    const seen: unknown[] = []
    run(w, view(w.root.units)
      .where((_u: any, c: unknown) => { seen.push(c); return true })
      .map((u: any, c: unknown) => { seen.push(c); return u.name }))
    expect(seen).toEqual([undefined, undefined, undefined, undefined])
  })

  it('VW2 with takes plain data: texts, numbers, booleans, null, plain objects and arrays of them', () => {
    const w = world({ units: 1 })
    const bare = Object.assign(Object.create(null), { k: 1 })
    const value = { t: 'a', n: 2, b: false, z: null, o: { deep: { list: [1, 'x', null, { y: true }] } }, bare }
    expect(contextOf(view(w.root.units).with(value))).toEqual(value)
    expect(() => view(w.root.units).with({})).not.toThrow()
    expect(() => view(w.root.units).with(bare)).not.toThrow()
  })

  it('VW2 a key of with given as undefined is absent', () => {
    const w = world({ units: 1 })
    let has: boolean | undefined
    const v = view(w.root.units)
      .with({ gone: undefined, here: 1, o: { gone: undefined } })
      .where((_u: any, c: any) => { has = 'gone' in c || 'gone' in c.o; return true })
    run(w, v)
    expect(has).toBe(false)
  })

  class Box { n = 1 }
  it.each<[string, unknown]>([
    ['a number', 1],
    ['a text', 'a'],
    ['a boolean', true],
    ['null', null],
    ['undefined', undefined],
    ['an array', [1]],
    ['a function (with takes a value)', () => ({ a: 1 })],
    ['a date', new Date(0)],
    ['a class instance', new Box()],
    ['a Map', new Map()],
    ['a Set', new Set()],
    ['a function inside', { f: () => 1 }],
    ['a date inside', { o: { at: new Date(0) } }],
    ['a class instance inside an array', { l: [new Box()] }],
  ])('VW2 with refuses %s: PROJECTION_BAD_CONTEXT, thrown by the method', (_what, value) => {
    const w = world({ units: 1 })
    const base = view(w.root.units)
    refused(() => base.with(value), 'PROJECTION_BAD_CONTEXT')
  })

  it('VW2 with refuses an object or a collection of the model, itself or inside: PROJECTION_BAD_CONTEXT', () => {
    const w = world({ units: 1 })
    const base = view(w.root.units)
    for (const value of [w.root.player, w.root.units, { p: w.root.player }, { l: [w.unit(0)] }, { c: w.root.units }]) {
      refused(() => base.with(value), 'PROJECTION_BAD_CONTEXT')
    }
  })

  it('VW2 with names a removed instance an object of the model, as a live one, given directly or held', () => {
    const w = world({ units: 2 })
    const base = view(w.root.units)
    const dead = w.unit(0)
    w.step(r => { r.units.shift() })
    expect(isAlive(dead)).toBe(false)
    const cases: Array<[unknown, string]> = [
      [dead, '`with` was given an object of the model.'],
      [{ p: dead }, '`with` was given a value that holds an object of the model at `/p`.'],
    ]
    for (const [value, opening] of cases) {
      const e = refused(() => base.with(value), 'PROJECTION_BAD_CONTEXT')
      expect(e.message.slice(0, opening.length)).toBe(opening)
      endsWith(e, '`with` takes a plain object whose values are plain data: give the fields you need, not the object itself.')
    }
  })

  it('VW15 the message of PROJECTION_BAD_CONTEXT ends with its sentence', () => {
    const w = world({ units: 1 })
    for (const value of [7, { f: () => 1 }]) {
      const e = refused(() => view(w.root.units).with(value), 'PROJECTION_BAD_CONTEXT')
      endsWith(e, '`with` takes a plain object whose values are plain data: give the fields you need, not the object itself.')
    }
  })
})

describe('the words (DV6 to DV10, kept by VW2)', () => {
  it('DV6 a function receives the frozen plain copy of its item, $id kept', () => {
    const w = world({ units: 1 })
    let got: any
    run(w, view(w.root.units).where((u: any) => { got = u; return true }))
    expect(got.$id).toBe(idOf(w.unit(0)))
    expect(got).not.toBe(w.unit(0))
    expect(Object.isFrozen(got)).toBe(true)
    expect(Object.isFrozen(got.sub)).toBe(true)
  })

  it('DV7 where passes on a truthy result', () => {
    const w = world({ units: 6 })
    const results: unknown[] = [0, 1, '', 'x', null, {}]
    const d = run(w, view(w.root.units).where((u: any) => results[(u.score / 10) - 1]).map((u: any) => u.name))
    expect(rows(d)).toEqual(['u1', 'u3', 'u5'])
  })

  it('DV8 map answers the row, against the plain function', () => {
    const w = world({ units: 4 })
    const row = (u: any): any => ({ id: u.$id, label: u.name, twice: u.score * 2 })
    const d = run(w, view(w.root.units).map(row))
    const plain = (): any[] => units(w).map(u => ({ id: idOf(u), label: u.name, twice: u.score * 2 }))
    expect(rows(d)).toEqual(plain())
    w.go(r => { r.units.at(2).score = 1 })
    expect(rows(d)).toEqual(plain())
    expectCoherent(w, d)
  })

  it('DV8 a list with no map hands the item', () => {
    const w = world({ units: 2 })
    const d = run(w, view(w.root.units).where(() => true))
    expect(rows(d)[0]).toMatchObject({ $id: idOf(w.unit(0)), name: 'u0', score: 10, sub: { n: 0 } })
  })

  it('DV8 where after map receives the row, and map after map the row before', () => {
    const w = world({ units: 4 })
    const seen: any[] = []
    const d = run(w, view(w.root.units)
      .map((u: any) => ({ s: u.score }))
      .where((r: any) => { seen.push(Object.keys(r)); return r.s > 20 })
      .map((r: any) => r.s + 1))
    expect(rows(d)).toEqual([31, 41])
    expect(seen).toEqual([['s'], ['s'], ['s'], ['s']])
  })

  it('DV9 orderBy by a field name: asc by default, asc and desc; equal keys in source order whatever dir', () => {
    const w = world({ units: 6 })
    // groups g0 g1 g2 g0 g1 g2
    const named = view(w.root.units).map((u: any) => ({ name: u.name, group: u.group }))
    const names = (v: any): string[] => rows(run(w, v)).map(r => r.name)
    const asc = ['u0', 'u3', 'u1', 'u4', 'u2', 'u5']
    expect(names(named.orderBy('group'))).toEqual(asc)
    expect(names(named.orderBy('group', 'asc'))).toEqual(asc)
    expect(names(named.orderBy('group', 'desc'))).toEqual(['u2', 'u5', 'u1', 'u4', 'u0', 'u3'])
  })

  it('DV9 orderBy by a field name of the item, with no map', () => {
    const w = world({ units: 4 })
    const d = run(w, view(w.root.units).orderBy('score', 'desc'))
    expect(rows(d).map(r => r.name)).toEqual(['u3', 'u2', 'u1', 'u0'])
    w.go(r => { r.units.at(0).score = 100 })
    expect(rows(d).map(r => r.name)).toEqual(['u0', 'u3', 'u2', 'u1'])
    expectCoherent(w, d)
  })

  it('DV9 orderBy by a function of the row, which receives the row and nothing else', () => {
    const w = world({ units: 4 })
    const counts = new Set<number>()
    const d = run(w, view(w.root.units)
      .with({ sign: -1 })
      .map((u: any) => u.score)
      .orderBy((...args: any[]) => { counts.add(args.length); return -args[0] }))
    expect(rows(d)).toEqual([40, 30, 20, 10])
    expect(Array.from(counts)).toEqual([1])
  })

  it('DV10 count makes a number, against the plain function', () => {
    const w = world({ units: 6 })
    const d = run(w, view(w.root.units).where((u: any) => u.on).count())
    const plain = (): number => units(w).filter(u => u.on).length
    expect(d.view.content()).toEqual({ kind: 'scalar', value: plain() })
    w.go(r => { r.units.at(1).on = true })
    expect(d.view.content()).toEqual({ kind: 'scalar', value: plain() })
    expect(plain()).toBe(4)
    expectCoherent(w, d)
  })
})

describe('the word of a fault is its position in the chain (RP4)', () => {
  const yes = (): boolean => true
  const throws = (): never => { throw new Error('boom') }

  /** The message of the error made from the fault of the first build of the chain that `make` gives. */
  function messageOf(make: (start: any) => any): string {
    const w = world({ units: 2 })
    const v = make(view(w.root.units))
    run(w, v)
    expect(w.faults).toHaveLength(1)
    return viewError({ kind: 'fault', place: 'open', chain: v, fault: w.faults[0] }).message
  }

  it.each<[string, string, (start: any) => any]>([
    ['a map after a where', '`map[1]`', s => s.where(yes).map(throws)],
    ['a where after a map', '`where[1]`', s => s.map((u: any) => u).where(throws)],
    ['a second where', '`where[1]`', s => s.where(yes).where(throws)],
    ['a with is not counted', '`map[1]`', s => s.with({}).where(yes).map(throws)],
    ['an orderBy after a where', '`orderBy[1]`', s => s.where(yes).orderBy(throws)],
    ['an orderBy after two stages', '`orderBy[2]`', s => s.where(yes).map((u: any) => u).orderBy(throws)],
  ])('RP4 %s is %s in the message', (_what, word, make) => {
    expect(messageOf(make)).toContain(word)
  })

  it('RP4 the word of a row that is missing is its position too', () => {
    expect(messageOf(s => s.where(yes).map(() => undefined))).toContain('`map[1]`')
  })
})

describe('the refusals thrown by the methods (VW11, VW15)', () => {
  const NOT_FUNCTIONS: unknown[] = [undefined, null, 1, 'name', {}, true]

  it.each(['where', 'map'])('VW11 %s refuses what is not a function: PROJECTION_BAD_CHAIN', word => {
    const w = world({ units: 1 })
    const base = view(w.root.units)
    const after = base.where(() => true)
    const sentence = `\`${word}\` takes a function: give the function itself, not its result.`
    for (const value of NOT_FUNCTIONS) {
      endsWith(refused(() => base[word](value), 'PROJECTION_BAD_CHAIN'), sentence)
      endsWith(refused(() => after[word](value), 'PROJECTION_BAD_CHAIN'), sentence)
    }
  })

  it('VW11 orderBy refuses what is neither a function nor a field name: PROJECTION_BAD_CHAIN', () => {
    const w = world({ units: 1 })
    const base = view(w.root.units)
    const sentence = '`orderBy` takes the name of a field of the row, or a function of the row: give one of the two.'
    for (const value of [undefined, null, 1, {}, [], true]) {
      endsWith(refused(() => base.orderBy(value), 'PROJECTION_BAD_CHAIN'), sentence)
    }
  })

  it('VW11 orderBy refuses a dir that is neither asc nor desc: PROJECTION_BAD_CHAIN', () => {
    const w = world({ units: 1 })
    const base = view(w.root.units)
    const sentence = "The direction of `orderBy` is 'asc' or 'desc': give one of the two, or none for 'asc'."
    for (const dir of ['up', 'ASC', '', null, 1, -1, true]) {
      endsWith(refused(() => base.orderBy('name', dir), 'PROJECTION_BAD_CHAIN'), sentence)
    }
    expect(() => base.orderBy('name', undefined)).not.toThrow()
  })

  it.each([
    ['sum', '`sum` is not in this version: compute the total in the transformation and return it as a plain value.'],
    ['groupBy', '`groupBy` is not in this version: compute the groups in the transformation and return them as a plain array.'],
  ])('VW15 %s is not in this version: PROJECTION_BAD_CHAIN, wherever it is called', (word, sentence) => {
    const w = world({ units: 1 })
    const base = view(w.root.units)
    const f = (): number => 1
    for (const chain of [base, base.with({}), base.where(f), base.map(f)]) {
      const e = refused(() => chain[word](f), 'PROJECTION_BAD_CHAIN')
      expect(e.message).toContain('not in this version')
      endsWith(e, sentence)
    }
  })
})
