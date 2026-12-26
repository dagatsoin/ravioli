/**
 * The walk of the keys of a `frozen` value: the JSON check (`jsonScan`) and the deep freeze (`deepFreeze`), seen through
 * the public API only. They PIN what a developer can see, so that a change of the loop over the keys changes nothing.
 * "spec silent" in a title: spec/API.md says nothing of the case, the test pins what the core does today.
 */
import { createContainer, custom, frozen, model, num, opaque } from '../../src'
import { copyOf, expectCode, rigOf } from './fixtures'

const Cfg = model('Cfg', { n: num, cfg: frozen(null as any) })

class Box {
  private listener: ((s: any) => void) | null = null
  hydrate(_s: any): void {}
  subscribe(listener: (s: any) => void): () => void {
    this.listener = listener
    return () => { this.listener = null }
  }
  emit(s: any): void {
    this.listener!(s)
  }
}
const Owner = model('Owner', { box: custom('Box', Box), sock: opaque('Sock', () => ({ inner: { k: 1 } })) })
const owner = (): any => rigOf(Owner, { box: { $custom: 'Box', state: { k: 0 } } })

/**
 * The places a `frozen` value enters a container. Each entry prepares what it needs at once and returns the act, which
 * gives the value then held: a test may change the prototypes between the two.
 */
const PATHS: Array<[string, (value: any) => () => any]> = [
  ['an assignment', value => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    return () => {
      c.transaction(() => { root.cfg = value })
      return root.cfg
    }
  }],
  ['an input', value => () => rigOf(Cfg, { n: 1, cfg: value }).root.cfg],
  ['the initial value of the field', value => {
    const M = model('Initial', { cfg: frozen(value) })
    return () => rigOf(M, {}).root.cfg
  }],
  ['a hydration', value => {
    const hydration = copyOf(rigOf(Cfg, { n: 1 }).c.getHydration()) as any
    hydration.state.cfg = value
    return () => (createContainer(Cfg, { hydration, origin: 'r' }) as any).root.cfg
  }],
  ['a received batch', value => {
    const producer = rigOf(Cfg, { n: 1 })
    const replica: any = createContainer(Cfg, { hydration: copyOf(producer.c.getHydration()), origin: 'r' })
    producer.c.transaction(() => { producer.root.cfg = { placeholder: true } })
    const batch = copyOf(producer.batches[0])
    batch.patches[0].value = value
    return () => {
      replica.applyBatch(batch)
      return replica.root.cfg
    }
  }],
  ['a reconcile', value => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    return () => {
      c.transaction(() => { c.reconcile({ n: 1, cfg: value }) })
      return root.cfg
    }
  }],
]

/** Every object and array reached by the own enumerable string keys of `v`, `v` included, with its path. */
const levels = (v: any, path = '$'): Array<[string, any]> => {
  if (v === null || typeof v !== 'object') return []
  return [[path, v] as [string, any]].concat(...Object.keys(v).map(k => levels(v[k], `${path}.${k}`)))
}
const unfrozen = (v: any): string[] => levels(v).filter(([, x]) => !Object.isFrozen(x)).map(([p]) => p)
const nested = (): any => ({ a: 1, b: { c: [{ d: { e: [[2]] } }] }, f: [] })

const added: Array<[any, string]> = []
/** Adds an enumerable key to a shared prototype; removed after the test. */
function pollute(key: string, value: unknown, proto: any = Object.prototype): void {
  proto[key] = value
  added.push([proto, key])
}
afterEach(() => {
  for (const [proto, key] of added.splice(0)) delete proto[key]
})

describe('a polluted Object.prototype changes nothing for a frozen value', () => {
  it.each(PATHS)('%s: an inherited key is neither stored, nor frozen, and Object.prototype stays unfrozen', (_name, prepare) => {
    const value = nested()
    const act = prepare(value)
    const inherited = { deep: { k: 1 } }
    pollute('polluted', inherited)
    const held = act()
    expect(held).toBe(value)
    for (const [, level] of levels(held)) expect(Object.prototype.hasOwnProperty.call(level, 'polluted')).toBe(false)
    expect(unfrozen(held)).toEqual([])
    expect(Object.isFrozen(Object.prototype)).toBe(false)
    expect(Object.isFrozen(inherited)).toBe(false)
    expect(Object.isFrozen(inherited.deep)).toBe(false)
  })

  it.each(PATHS)('%s: an inherited function does not make a valid value refused', (_name, prepare) => {
    const value = nested()
    const act = prepare(value)
    pollute('polluted', () => 1)
    expect(act()).toBe(value)
  })

  it.each([
    ['undefined', undefined],
    ['NaN', NaN],
    ['an infinity', Infinity],
    ['a class instance', new Box()],
    ['a Date', new Date(0)],
    ['a symbol', Symbol('s')],
  ])('an inherited %s does not make a valid value refused', (_name, bad) => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const value = nested()
    pollute('polluted', bad)
    c.transaction(() => { root.cfg = value })
    expect(root.cfg).toBe(value)
  })

  it('an inherited -0 is not read: the very object given is held, not a normalized copy', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const value = nested()
    pollute('polluted', -0)
    c.transaction(() => { root.cfg = value })
    expect(root.cfg).toBe(value)
  })

  it('an array value: an inherited key of Object.prototype or Array.prototype is neither checked nor frozen', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const fromObject = { k: 1 }
    const fromArray = { k: 2 }
    pollute('polluted', fromObject)
    pollute('pollutedArray', fromArray, Array.prototype)
    const value = [[1], [[2]]]
    c.transaction(() => { root.cfg = value })
    expect(root.cfg).toBe(value)
    expect(Object.isFrozen(root.cfg[1][0])).toBe(true)
    expect(Object.isFrozen(fromObject)).toBe(false)
    expect(Object.isFrozen(fromArray)).toBe(false)
    expect(Object.isFrozen(Array.prototype)).toBe(false)
  })

  it('an own key of the same name as an inherited one is still checked and frozen', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    pollute('polluted', { inherited: true })
    expectCode(() => c.transaction(() => { root.cfg = { polluted: NaN } }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.cfg = { a: { polluted: () => 1 } } }), 'INVALID_VALUE')
    c.transaction(() => { root.cfg = { polluted: { own: [1] } } })
    expect(unfrozen(root.cfg)).toEqual([])
    expect(Object.keys(root.cfg)).toEqual(['polluted'])
  })

  it('the published state of a custom field: an inherited object is not frozen', () => {
    const { c, root } = owner()
    const inherited = { k: 1 }
    pollute('polluted', inherited)
    root.box.emit({ a: { b: [1] } })
    const state = c.getSnapshot().box.state
    expect(state).toEqual({ a: { b: [1] } })
    expect(unfrozen(state)).toEqual([])
    expect(Object.isFrozen(inherited)).toBe(false)
    expect(Object.isFrozen(Object.prototype)).toBe(false)
  })
})

describe('what the walk of the keys reads in a frozen value', () => {
  const refused: Array<[string, () => any]> = [
    ['a class instance', () => new Box()],
    ['an object whose prototype is a plain object', () => Object.create({ a: 1 })],
    ['a Map', () => new Map()],
    ['a Date', () => new Date(0)],
  ]

  it.each(refused)('%s (not a plain object) is INVALID_VALUE, at the top and nested, and nothing of the value is frozen', (_name, make) => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const top = make()
    expectCode(() => c.transaction(() => { root.cfg = top }), 'INVALID_VALUE')
    const sibling = { k: 1 }
    const wrapper = { sibling, bad: make() }
    expectCode(() => c.transaction(() => { root.cfg = wrapper }), 'INVALID_VALUE')
    expect(root.cfg).toBeNull()
    expect(Object.isFrozen(top)).toBe(false)
    expect(Object.isFrozen(wrapper)).toBe(false)
    expect(Object.isFrozen(sibling)).toBe(false)
  })

  it('an object with a null prototype is plain data: held as given, checked and frozen in depth', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const value = Object.assign(Object.create(null), { a: Object.assign(Object.create(null), { b: [1] }) })
    c.transaction(() => { root.cfg = value })
    expect(root.cfg).toBe(value)
    expect(unfrozen(root.cfg)).toEqual([])
    const bad = Object.assign(Object.create(null), { a: NaN })
    expectCode(() => c.transaction(() => { root.cfg = bad }), 'INVALID_VALUE')
  })

  it('spec silent: own keys named as members of Object.prototype (hasOwnProperty, constructor, toString) are data', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const value = { hasOwnProperty: { a: [1] }, constructor: { b: 1 }, toString: 's' }
    c.transaction(() => { root.cfg = value })
    expect(root.cfg).toBe(value)
    expect(unfrozen(root.cfg)).toEqual([])
    expectCode(() => c.transaction(() => { root.cfg = { hasOwnProperty: NaN } }), 'INVALID_VALUE')
  })

  it('spec silent: a non-enumerable own key is not checked and what it holds is not frozen', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const hidden = { k: 1 }
    const value: any = { a: 1 }
    Object.defineProperty(value, 'hidden', { value: hidden, enumerable: false })
    Object.defineProperty(value, 'bad', { value: () => 1, enumerable: false })
    c.transaction(() => { root.cfg = value })
    expect(root.cfg).toBe(value)
    expect(Object.isFrozen(value)).toBe(true)
    expect(Object.isFrozen(hidden)).toBe(false)
  })

  it('spec silent: a symbol key is not checked and what it holds is not frozen', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const held = { k: 1 }
    const value: any = { a: 1, [Symbol('object')]: held, [Symbol('function')]: () => 1 }
    c.transaction(() => { root.cfg = value })
    expect(root.cfg).toBe(value)
    expect(Object.isFrozen(value)).toBe(true)
    expect(Object.isFrozen(held)).toBe(false)
  })

  it('spec silent: an extra key of an array is not checked and what it holds is not frozen; the array is frozen', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const extra = { k: [1] }
    const instance = new Box()
    const value: any = [1]
    value.extra = extra
    value.instance = instance
    value.bad = () => 1
    value.nan = NaN
    c.transaction(() => { root.cfg = value })
    expect(root.cfg).toBe(value)
    expect(Object.isFrozen(value)).toBe(true)
    expect(Object.isFrozen(extra)).toBe(false)
    expect(Object.isFrozen(extra.k)).toBe(false)
    expect(Object.isFrozen(instance)).toBe(false)
  })

  it('a cycle reached only through an extra key of an array is accepted: the array is held as given and frozen, nothing throws', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const alone: any = []
    alone.self = alone
    c.transaction(() => { root.cfg = alone })
    expect(root.cfg).toBe(alone)
    expect(Object.isFrozen(alone)).toBe(true)
    const list: any = []
    list.self = list
    const value = { list }
    c.transaction(() => { root.cfg = value })
    expect(root.cfg).toBe(value)
    expect(root.cfg.list).toBe(list)
    expect(Object.isFrozen(value)).toBe(true)
    expect(Object.isFrozen(list)).toBe(true)
  })

  it('spec silent: an enumerable getter is read like a key: its result is checked, frozen, and the accessor stays', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const result = { k: [1] }
    let reads = 0
    const value = { get a() { reads++; return result } }
    c.transaction(() => { root.cfg = value })
    expect(reads).toBeGreaterThan(0)
    expect(root.cfg).toBe(value)
    expect(unfrozen(result)).toEqual([])
    expect(typeof Object.getOwnPropertyDescriptor(root.cfg, 'a')!.get).toBe('function')
    expectCode(() => c.transaction(() => { root.cfg = { get a() { return NaN } } }), 'INVALID_VALUE')
  })

  it('a value the caller deep-froze is held as given, and a frozen top that hides a NaN, a function or a class instance is INVALID_VALUE', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const inner = Object.freeze([1])
    const value = Object.freeze({ a: Object.freeze({ b: inner }) })
    c.transaction(() => { root.cfg = value })
    expect(root.cfg).toBe(value)
    expect(unfrozen(root.cfg)).toEqual([])
    for (const bad of [NaN, () => 1, new Box()]) {
      expectCode(() => c.transaction(() => { root.cfg = Object.freeze({ a: { b: bad } }) }), 'INVALID_VALUE')
    }
    expect(root.cfg).toBe(value)
  })

  it('the same object under two keys is accepted, held as given and frozen', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const shared = { k: [1] }
    const value = { a: shared, b: shared }
    c.transaction(() => { root.cfg = value })
    expect(root.cfg).toBe(value)
    expect(root.cfg.a).toBe(shared)
    expect(root.cfg.b).toBe(shared)
    expect(unfrozen(root.cfg)).toEqual([])
  })

  it('spec silent: a cyclic value throws, holds nothing and freezes nothing', () => {
    const { c, root, batches } = rigOf(Cfg, { n: 1 })
    const value: any = { a: { list: [1] } }
    value.a.back = value
    expect(() => c.transaction(() => { root.cfg = value })).toThrow(RangeError)
    expect(root.cfg).toBeNull()
    expect(batches).toHaveLength(0)
    expect(Object.isFrozen(value)).toBe(false)
    expect(Object.isFrozen(value.a)).toBe(false)
    expect(Object.isFrozen(value.a.list)).toBe(false)
  })

  it('spec silent: a Proxy with no trap around a plain value is read as its target: checked, held as given, frozen at every level', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const target = { a: { b: [1] } }
    const value = new Proxy(target, {})
    c.transaction(() => { root.cfg = value })
    expect(root.cfg).toBe(value)
    expect(unfrozen(root.cfg)).toEqual([])
    expect(unfrozen(target)).toEqual([])
    expectCode(() => c.transaction(() => { root.cfg = new Proxy({ a: { b: NaN } }, {}) }), 'INVALID_VALUE')
    expect(root.cfg).toBe(value)
  })

  it('an opaque value is stored as given: no check and no freeze at any level, polluted or not', () => {
    const { c, root } = owner()
    const inherited = { k: 1 }
    pollute('polluted', inherited)
    const value = { inner: { list: [NaN, () => 1] } }
    c.transaction(() => { root.sock = value })
    expect(root.sock).toBe(value)
    expect(Object.isFrozen(value)).toBe(false)
    expect(Object.isFrozen(value.inner)).toBe(false)
    expect(Object.isFrozen(value.inner.list)).toBe(false)
    expect(Object.isFrozen(inherited)).toBe(false)
  })
})

describe('a frozen value is frozen at every level', () => {
  it.each(PATHS)('%s: every nested object and array is frozen, and a write inside throws', (_name, prepare) => {
    const held = prepare(nested())()
    expect(unfrozen(held)).toEqual([])
    expect(() => { held.b.c[0].d.e[0][0] = 3 }).toThrow(TypeError)
    expect(() => { held.b.c[0].d.added = 1 }).toThrow(TypeError)
    expect(() => held.f.push(1)).toThrow(TypeError)
  })

  it('the normalized copy made for a -0 is frozen at every level, the given object is left alone', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const value = { a: { b: [-0] }, other: { c: [1] } }
    c.transaction(() => { root.cfg = value })
    expect(root.cfg).not.toBe(value)
    expect(unfrozen(root.cfg)).toEqual([])
    expect(Object.isFrozen(value)).toBe(false)
    expect(Object.isFrozen(value.a.b)).toBe(false)
    expect(Object.isFrozen(value.other)).toBe(false)
  })

  it('the published state of a custom field is frozen at every level', () => {
    const { c, root } = owner()
    root.box.emit(nested())
    expect(unfrozen(c.getSnapshot().box.state)).toEqual([])
  })
})

describe('a value the caller froze at the top only is still deep-frozen (spec/API.md, section 5, "Frozen")', () => {
  it.each(PATHS)('%s: the children of an object frozen at the top are frozen', (_name, prepare) => {
    const value = Object.freeze({ b: { c: [1] } })
    const held = prepare(value)()
    expect(held).toBe(value)
    expect(unfrozen(held)).toEqual([])
  })

  it.each(PATHS)('%s: an array frozen at the top with unfrozen children: its children are frozen', (_name, prepare) => {
    const value = Object.freeze([{ a: { b: 1 } }, [[2]]])
    const held = prepare(value)()
    expect(held).toBe(value)
    expect(unfrozen(held)).toEqual([])
  })

  it('an object frozen at one inner level only: what it holds is frozen too', () => {
    const { c, root } = rigOf(Cfg, { n: 1 })
    const value = { a: Object.freeze({ b: { c: [1] } }) }
    c.transaction(() => { root.cfg = value })
    expect(unfrozen(root.cfg)).toEqual([])
    expect(() => root.cfg.a.b.c.push(2)).toThrow(TypeError)
  })
})
