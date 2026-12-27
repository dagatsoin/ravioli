/**
 * The links of a chain, the engine side of the join (spec/VIEWS.md, part "Engine", LK1 to LK6 and the paragraphs "With
 * links"; the cases are those of spec/VIEWS-JOIN.md, JN17, part J1, in their order). The minimum version: a linked
 * source is a list and a target is found by its `$id`.
 */
import { idOf } from '@warfog/crafter'
import { attachContainer } from '../src/adapters/container'
import { createEngine } from '../src/core'
import type { Chain, Projection, Stage } from '../src/core'
import { bare, expectBare, feed, kindOf, on, remove, reorder, replace, reportOf } from './bare'
import {
  contentDiff, countAgg, countOf, economyErrors, groupOf, listOf, recSink, shape, sumOf, thrown,
} from './rig'
import {
  bareEntities, barePrefabs, bareRows, byName, byTag, clearRuns, collAt, Entity, entityInput, expected, fullRow,
  inOrder, insideLink, joinWorld, keepStage, link, linked, log, note, notArchived, pathChain, plainPrefabs, Prefab,
  prefabInput, prefabLink, prefabWire, ran, rowsOf, shapeStage, theList,
} from './join-rig'
import type { JoinDefined, JoinWorld, Spec } from './join-rig'
import { Rng } from './replay-tools'

beforeEach(() => clearRuns())

const listTerminal = listOf()
const loadBoth = (e: ReturnType<typeof bare>['e']): void => {
  e.load('/entities', bareEntities())
  e.load('/prefabs', barePrefabs())
}
/** `theList` on a bare core, defined, loaded and built. */
function bareBuilt() {
  const { e, faults } = bare()
  const d = on(e, '/entities', pathChain(theList()))
  loadBoth(e)
  e.flush()
  expectBare(e, d)
  clearRuns()
  return { e, faults, d }
}

describe('the chain and define', () => {
  it('LC2 LK1 a chain with no links member, and one with an empty list, is the projection of before: the same content, the same calls, the context as the second argument', () => {
    const w = joinWorld()
    const run = (links: 'none' | 'empty') => {
      const seen: unknown[] = []
      const head: Stage[] = [shape((e: any, c: any) => { seen.push(c); return { name: e.name, n: e.score + c.add } })]
      const sink = recSink()
      const chain = links === 'none' ? { head, terminal: listTerminal } : linked(head, listTerminal, [])
      const view = w.engine.define(w.root.entities, chain as Chain, sink, { add: 1 })
      return { view, sink, seen }
    }
    const none = run('none')
    const empty = run('empty')
    w.go()
    w.go(r => { r.entities.at(2).score = 50 })
    expect(contentDiff(empty.view.content(), none.view.content())).toBeNull()
    expect(empty.sink.calls).toEqual(none.sink.calls)
    expect(empty.seen).toEqual(none.seen)
    expect(empty.seen).toHaveLength(9)
    for (const c of empty.seen) expect(c).toEqual({ add: 1 })
    expect(w.faults).toEqual([])
  })

  const key = (): null => null
  const good = { name: 'prefab', path: '/prefabs', key }
  it.each<[string, unknown]>([
    ['links is an object', {}],
    ['links is a string', 'prefab'],
    ['a link is null', [null]],
    ['a link is a number', [7]],
    ['a name is a number', [{ ...good, name: 7 }]],
    ['a name is absent', [{ path: '/prefabs', key }]],
    ['a name is __proto__', [{ ...good, name: '__proto__' }]],
    ['a path is a number', [{ ...good, path: 7 }]],
    ['a path is absent', [{ name: 'prefab', key }]],
    ['a key is absent', [{ name: 'prefab', path: '/prefabs' }]],
    ['a key is a string', [{ ...good, key: 'prefab' }]],
    ['two links of one name', [good, { ...good, path: '/spares' }]],
  ])('LC2 a malformed link is bad-chain, and registers nothing: %s', (_n, links) => {
    const e = createEngine()
    expect(kindOf(() => e.define('/entities', linked([], listTerminal, links), recSink()))).toBe('bad-chain')
    expect(e.sourceState('/entities')).toBeUndefined()
    expect(e.sourceState('/prefabs')).toBeUndefined()
  })

  it('LC2 a link path that is not a JSON Pointer is bad-source, judged after the shape of the chain; the main path is judged before both', () => {
    const e = createEngine()
    const key = (): null => null
    const badShape = [{ name: 'a', path: 'nope', key }, { name: 'b', path: '/prefabs' }]
    const define = (path: string, links: unknown) => () => e.define(path, linked([], listTerminal, links), recSink())
    expect(kindOf(define('entities', badShape))).toBe('bad-source')
    expect(kindOf(define('/entities', badShape))).toBe('bad-chain')
    expect(kindOf(define('/entities', [{ name: 'a', path: '/prefabs', key }, { name: 'b', path: 'nope', key }]))).toBe('bad-source')
    expect(e.sourceState('/entities')).toBeUndefined()
    expect(e.sourceState('/prefabs')).toBeUndefined()
  })

  it('LC2 accepted: a link named with the empty text, two links on one path, a link on the main path', () => {
    const e = createEngine()
    const key = (): null => null
    const links = [
      { name: '', path: '/prefabs', key },
      { name: 'b', path: '/prefabs', key },
      { name: 'self', path: '/entities', key },
    ]
    expect(kindOf(() => e.define('/entities', linked([], listTerminal, links), recSink()))).toBeUndefined()
    expect(e.sourceState('/entities')).toBe('unloaded')
    expect(e.sourceState('/prefabs')).toBe('unloaded')
  })

  it.each<[string, unknown]>([
    ['a number', 7],
    ['null', null],
    ['an array', []],
    ['a key named as a link', { prefab: 1 }],
  ])('LC2 LC5 a context that is not undefined nor a plain object, or that has a key named as a link: define throws bad-chain and registers nothing: %s', (_n, context) => {
    const e = createEngine()
    expect(kindOf(() => e.define('/entities', pathChain(theList()), recSink(), context))).toBe('bad-chain')
    expect(e.sourceState('/entities')).toBeUndefined()
    expect(e.sourceState('/prefabs')).toBeUndefined()
  })

  it('LC5 setContext with such a context throws bad-chain and changes nothing: no flag, the next flush is idle', () => {
    const w = joinWorld()
    const d = w.built(theList(), { min: 0 })
    for (const context of [7, null, [], { prefab: 1 }, { inside: 1 }]) {
      expect(kindOf(() => d.view.setContext(context))).toBe('bad-chain')
    }
    const t = w.turn(d)
    expect(t.line).toMatchObject({ path: 'idle', derived: 0, patches: 0 })
    expect(t.ran).toEqual({})
    expect(t.calls).toEqual([])
  })

  it('LC2 SR2 define registers the linked source: unloaded, in the order of FL2 after the main path; a second projection that links the same path shares it', () => {
    const { e } = bare()
    const first = on(e, '/entities', pathChain(byTag()))
    expect(e.sourceState('/entities')).toBe('unloaded')
    expect(e.sourceState('/prefabs')).toBe('unloaded')
    expect(e.flush().stale).toEqual(['/entities', '/prefabs'])
    const second = on(e, '/others', pathChain(byTag({ main: '/others' })))
    const rep = e.flush()
    expect(rep.stale).toEqual(['/entities', '/prefabs', '/others'])
    expect(reportOf(rep, first.view).path).toBe('wait')
    expect(reportOf(rep, second.view).path).toBe('wait')
  })

  it('AD1 the adapter reads the path of each link\'s collection: projection.chain has links with paths, the head and the terminal are the objects given', () => {
    const w = joinWorld()
    const spec = theList()
    const d = w.define(spec)
    const chain = d.view.chain as any
    expect(chain.head).toBe(spec.head)
    expect(chain.terminal).toBe(spec.terminal)
    expect(chain.links.map((l: any) => l.path)).toEqual(['/prefabs', '/entities'])
    expect(chain.links.map((l: any) => l.name)).toEqual(['prefab', 'inside'])
    chain.links.forEach((l: any, i: number) => expect(l.key).toBe(spec.links[i].key))
  })

  it('AD1 a link given with a path is taken as it is; a link source that has no path in the container is bad-source, and nothing is registered', () => {
    const w = joinWorld()
    const spec = byTag()
    const key = spec.links[0].key
    const refused = linked(spec.head, spec.terminal, [
      { name: 'prefab', source: w.root.prefabs, key },
      { name: 'other', source: {}, key },
    ])
    expect(kindOf(() => w.engine.define(w.root.entities, refused, recSink()))).toBe('bad-source')
    expect(w.engine.engine.sourceState('/entities')).toBeUndefined()
    expect(w.engine.engine.sourceState('/prefabs')).toBeUndefined()

    const sink = recSink()
    const view = w.engine.define(w.root.entities, linked(spec.head, spec.terminal, [{ name: 'prefab', path: '/spares', key }]), sink)
    expect((view.chain as any).links[0].path).toBe('/spares')
    expect(w.engine.engine.sourceState('/spares')).toBe('unloaded')
    w.go()
    const d: JoinDefined = { view, sink, ctx: undefined, spec: { ...spec, links: [{ name: 'prefab', at: '/spares', key }] } }
    w.check(d)
    expect(byName(d).e0).toEqual({ name: 'e0', prefab: null })
  })

  it('AD3 the adapter loads the linked sources with the main one, from one hydration', () => {
    const w = joinWorld()
    let hydrations = 0
    const c = w.c
    const feed = attachContainer({
      get batchId(): number { return c.batchId },
      get epoch(): number { return c.epoch },
      getHydration() { hydrations++; return c.getHydration() },
      untracked<R>(fn: () => R): R { return c.untracked(fn) },
    })
    const spec = theList()
    const sink = recSink()
    const links = spec.links.map(l => ({ name: l.name, source: collAt(w.root, l.at), key: l.key }))
    const view = feed.define(w.root.entities, linked(spec.head, spec.terminal, links), sink)
    const rep = feed.flush()
    expect(hydrations).toBe(1)
    expect(rep.stale).toEqual([])
    expect(reportOf(rep, view).path).toBe('build')
    expect(feed.engine.sourceState('/prefabs')).toBe('present')
    expect(contentDiff(view.content(), expected(w.doc(), spec))).toBeNull()
    expect(contentDiff(view.content(), feed.recompute(view))).toBeNull()
  })
})

describe('the build, the record, the target', () => {
  it('FB3 LK2 a build runs each key once per element, in the order of the links, all before the first stage', () => {
    const w = joinWorld()
    w.step(() => { w.p(0).archived = true })
    const d = w.define(theList())
    const t = w.go()
    const of = (name: string): string[] => log.filter(l => l[1] === name).map(l => l[0])
    expect(of('e3')).toEqual(['prefab', 'inside', 'keep', 'shape'])
    expect(of('e0')).toEqual(['prefab', 'inside', 'keep'])
    const all = ['e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7']
    expect(t.ran).toEqual({ prefab: all, inside: all, keep: all, shape: all.slice(3) })
    w.check(d)
  })

  it('LK2 a key receives the item value and the context alone: not the record, never the row of a shape', () => {
    const w = joinWorld()
    const seen: Record<string, unknown[][]> = { bare: [], given: [] }
    const spec = (into: unknown[][]): Spec => ({
      main: '/entities',
      head: [shape((e: any) => ({ name: e.name }))],
      terminal: listOf(),
      links: [{ name: 'prefab', at: '/prefabs', key: (...args: any[]) => { into.push(args); return args[0].prefab } }],
    })
    const none = w.define(spec(seen.bare))
    const some = w.define(spec(seen.given), { n: 1 })
    w.go()
    const first = seen.given.splice(0)
    w.setContext(some, { n: 2 })
    w.go()
    const folded = seen.given.splice(0)
    const item = (args: unknown[]): any => args[0]
    const phases: Array<[unknown[][], unknown]> = [[seen.bare.slice(), undefined], [first, { n: 1 }], [folded, { n: 2 }]]
    for (const [calls, context] of phases) {
      expect(calls).toHaveLength(8)
      for (const args of calls) {
        expect(args).toHaveLength(2)
        expect(args[1]).toEqual(context)
        expect(Object.keys(item(args)).sort()).toEqual(['$id', 'inside', 'name', 'prefab', 'score', 'tag'])
      }
    }
    w.check(none, some)
  })

  it.each<[string, (e: any) => unknown, Array<string | null>]>([
    ['a reference', e => e.prefab, ['P0', 'P0', 'P0', 'P1', null, null, null, null]],
    ['the text of a reference, or undefined', e => e.prefab?.$ref, ['P0', 'P0', 'P0', 'P1', null, null, null, null]],
    ['a text, the empty one included', e => e.tag, ['P0', 'P0', 'P0', 'P1', null, null, null, null]],
    ['null', () => null, [null, null, null, null, null, null, null, null]],
    ['undefined', () => undefined, [null, null, null, null, null, null, null, null]],
  ])('LK2 a key gives a reference, a text, the empty text, null, undefined: the target is found by that id, or there is nothing to find: %s', (_n, key, names) => {
    const w = joinWorld()
    const d = w.built(byTag({ links: [prefabLink(key)] }))
    expect(rowsOf(d.view.content()).map((r: any) => r.prefab)).toEqual(names)
  })

  it('LK3 SR5 the joined object is the frozen item value of the target, its $id kept, a reference inside it as { $ref }; the same object for two rows that name one target, and at the next flush while the target did not change', () => {
    const w = joinWorld()
    w.step(() => { w.e(4).prefab = w.p(2) })
    const seen: Record<string, { prefab: any; inside: any }> = {}
    const grab = shapeStage((e, { prefab, inside }) => { seen[e.name] = { prefab, inside }; return { name: e.name, score: e.score } })
    const d = w.define(theList({ head: [grab] }))
    w.go()
    const target = seen.e5.inside
    expect(target).toEqual({ $id: w.eid(4), name: 'e4', tag: '', score: 5, prefab: { $ref: w.pid(2) }, inside: null })
    expect(Object.isFrozen(target)).toBe(true)
    expect(Object.isFrozen(target.prefab)).toBe(true)
    expect(seen.e6.inside).toBe(target)
    expect(seen.e1.prefab).toBe(seen.e0.prefab)
    expect(seen.e0.prefab.$id).toBe(w.pid(0))
    const prefab = seen.e0.prefab
    w.check(d)
    w.go(() => { w.e(5).score = 90; w.e(0).score = 91 })
    expect(seen.e5.inside).toBe(target)
    expect(seen.e0.prefab).toBe(prefab)
    w.check(d)
  })

  it('LK4 the second argument of a stage is a frozen record: each joined object under its name; with a context, its fields beside them; a write into it or into a joined object is a fault threw', () => {
    const w = joinWorld()
    const seen: Record<string, unknown[]> = {}
    const read = shapeStage((e, rec) => {
      seen[e.name] = [Object.isFrozen(rec), rec.prefab?.name, rec.inside?.name, rec.min]
      return { name: e.name }
    })
    const d = w.define(theList({ head: [read] }), { min: 4 })
    const writers = [
      (rec: any): void => { rec.prefab = null },
      (rec: any): void => { rec.min = 5 },
      (rec: any): void => { rec.prefab.name = 'x' },
    ].map(write => w.define(theList({ head: [shape((e: any, rec: any) => { write(rec); return { name: e.name } })] }), { min: 4 }))
    w.go()
    expect(seen.e0).toEqual([true, 'P0', undefined, 4])
    expect(seen.e7).toEqual([true, undefined, 'e0', 4])
    for (const writer of writers) {
      expect(writer.view.state).toBe('invalid')
      const fault = w.faults.find(f => f.projection === writer.view)!
      expect(fault).toMatchObject({ kind: 'threw', stage: 0 })
      expect(fault.error).toBeInstanceOf(TypeError)
    }
    w.check(d)
  })

  it('LK3 JN4 nothing found: the joined object is undefined and the row is still computed', () => {
    const w = joinWorld()
    w.step(() => { w.e(5).tag = 'nobody' })
    const row = shapeStage((e, rec) => ({ name: e.name, ref: rec.prefab === undefined, text: rec.tagged === undefined }))
    const d = w.built(theList({ head: [row], links: [prefabLink(), link('tagged', '/prefabs', e => e.tag)] }))
    expect(byName(d).e4).toEqual({ name: 'e4', ref: true, text: true })
    expect(byName(d).e5).toEqual({ name: 'e5', ref: true, text: true })
    expect(byName(d).e0).toEqual({ name: 'e0', ref: false, text: false })
    expect(d.view.held).toBe(8)
  })

  it('LK1 several links in one chain, two of them on one collection: each under its own name, each with its own key', () => {
    const w = joinWorld()
    w.step(() => { w.e(0).tag = w.pid(2) })
    const row = shapeStage((e, rec) => ({ name: e.name, a: rec.prefab?.name ?? null, b: rec.tagged?.name ?? null, c: rec.inside?.name ?? null }))
    const d = w.define(theList({ head: [row], links: [prefabLink(), link('tagged', '/prefabs', e => e.tag), insideLink()] }))
    const t = w.go()
    expect(t.ran.prefab).toHaveLength(8)
    expect(t.ran.tagged).toHaveLength(8)
    expect(t.ran.inside).toHaveLength(8)
    expect(byName(d).e0).toEqual({ name: 'e0', a: 'P0', b: 'P2', c: null })
    expect(byName(d).e7).toEqual({ name: 'e7', a: null, b: null, c: 'e0' })
    w.check(d)
  })

  it('LK3 a list linked to itself: an element finds another, and one finds itself', () => {
    const w = joinWorld()
    w.step(() => { w.e(6).inside = w.e(6) })
    const d = w.built(theList())
    expect(byName(d).e5.inside).toBe('e4')
    expect(byName(d).e6.inside).toBe('e6')
  })

  it('LK3 M8 a target that the head of this projection rejects is still found', () => {
    const w = joinWorld()
    const d = w.built(theList({ head: [keepStage(e => e.name !== 'e4'), fullRow()] }))
    expect(byName(d).e4).toBeUndefined()
    expect(byName(d).e5.inside).toBe('e4')
  })

  it('LK1 SR8 the main source may be a Map: the keys are the ids of its items, the link finds in a list', () => {
    const w = joinWorld()
    w.step(r => {
      r.byId.set('k1', w.c.create(Entity, entityInput('m1', { prefab: { $ref: w.pid(0) } })))
      r.byId.set('k2', w.c.create(Entity, entityInput('m2')))
    })
    const d = w.built(theList({ main: '/byId', links: [prefabLink()] }))
    expect(d.sink.keys()).toEqual([idOf(w.root.byId.get('k1')), idOf(w.root.byId.get('k2'))])
    expect(byName(d).m1.prefab).toBe('P0')
    const t = w.turn(d, () => { w.p(0).name = 'Q0' })
    expect(t.ran).toEqual({ keep: ['m1'], shape: ['m1'] })
    expect(byName(d).m1.prefab).toBe('Q0')
  })

  it('FL3 a projection waits while a linked source is unloaded: the line wait, stale holds that path, no function runs; loaded, it is built once', () => {
    const { e } = bare()
    const d = on(e, '/entities', pathChain(theList()))
    e.load('/entities', bareEntities())
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('wait')
    expect(rep.stale).toEqual(['/prefabs'])
    expect(ran()).toEqual({})
    expect(d.sink.calls).toEqual([])
    e.load('/prefabs', barePrefabs())
    expect(reportOf(e.flush(), d.view).path).toBe('build')
    expect(rowsOf(d.view.content())).toEqual(bareRows)
    expect(reportOf(e.flush(), d.view).path).toBe('idle')
    expect(d.sink.calls).toHaveLength(1)
    expectBare(e, d)
  })

  it('FL3 LC1 JN9 a linked source that is absent: lost, the sink not called, not in the next report; a list lands at the path: built', () => {
    const { e } = bare()
    const d = on(e, '/entities', pathChain(theList()))
    e.load('/entities', bareEntities())
    e.load('/prefabs', null)
    expect(reportOf(e.flush(), d.view).path).toBe('lost')
    expect(d.view.state).toBe('lost')
    expect(d.sink.calls).toEqual([])
    expect(reportOf(e.flush(), d.view)).toBeUndefined()
    e.load('/prefabs', barePrefabs())
    expect(reportOf(e.flush(), d.view).path).toBe('build')
    expect(rowsOf(d.view.content())).toEqual(bareRows)
    expectBare(e, d)
  })

  it('FL3 one source unloaded and another absent: wait first, then lost', () => {
    const { e } = bare()
    const d = on(e, '/entities', pathChain(theList()))
    e.load('/prefabs', null)
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('wait')
    expect(rep.stale).toEqual(['/entities'])
    e.load('/entities', bareEntities())
    expect(reportOf(e.flush(), d.view).path).toBe('lost')
    expect(d.sink.calls).toEqual([])
  })

  it('LK3 FB3 AT3 a linked source that is a map: fault bad-link-source, stage link, link the index, key null, derived 0, the sink not called; again at the next flush', () => {
    const w = joinWorld()
    w.step(r => { r.byKey.set('k', w.c.create(Prefab, prefabInput('K'))) })
    const d = w.define(theList({ links: [prefabLink(), link('other', '/byKey', e => e.tag)] }))
    for (let n = 1; n <= 2; n++) {
      const t = w.go()
      expect(reportOf(t.report, d.view)).toMatchObject({ path: 'fault', derived: 0, patches: 0 })
      expect(t.ran).toEqual({})
      expect(w.faults).toHaveLength(n)
      expect(w.faults[n - 1]).toMatchObject({
        projection: d.view, kind: 'bad-link-source', stage: 'link', link: 1, key: null, internal: false, swap: false,
      })
    }
    expect(d.sink.calls).toEqual([])
    expect(d.view.state).toBe('invalid')
  })
})

describe('the delta path: the table of JN5', () => {
  it('JN5 LK6 an item of the main collection changes: its keys and its row, no other', () => {
    const w = joinWorld()
    const d = w.built(theList())
    const id = w.eid(3)
    const t = w.turn(d, () => { w.e(3).name = 'e3b' })
    expect(t.ran).toEqual({ prefab: ['e3b'], inside: ['e3b'], keep: ['e3b'], shape: ['e3b'] })
    expect(t.ops).toEqual([`replace /${id}`])
    expect(t.line).toMatchObject({ path: 'delta', derived: 1, patches: 1 })
  })

  it('JN5 LK5 the reference changes: the row reads the new target; then the old target changes and nothing runs, the new one changes and the row runs', () => {
    const w = joinWorld()
    const d = w.built(theList())
    const id = w.eid(3)
    const moved = w.turn(d, () => { w.e(3).prefab = w.p(2) })
    expect(moved.ran).toEqual({ prefab: ['e3'], inside: ['e3'], keep: ['e3'], shape: ['e3'] })
    expect(moved.ops).toEqual([`replace /${id}`])
    expect(byName(d).e3.prefab).toBe('P2')
    const old = w.turn(d, () => { w.p(1).name = 'Q1' })
    expect(old.ran).toEqual({})
    expect(old.line).toMatchObject({ path: 'delta', derived: 0, patches: 0 })
    expect(old.calls).toEqual([])
    const now = w.turn(d, () => { w.p(2).name = 'Q2' })
    expect(now.ran).toEqual({ keep: ['e3'], shape: ['e3'] })
    expect(now.ops).toEqual([`replace /${id}`])
  })

  it('JN5 LK5 the reference is emptied: the joined object is undefined; then the old target changes and nothing runs', () => {
    const w = joinWorld()
    const d = w.built(theList())
    const id = w.eid(3)
    const emptied = w.turn(d, () => { w.e(3).prefab = null })
    expect(emptied.ran).toEqual({ prefab: ['e3'], inside: ['e3'], keep: ['e3'], shape: ['e3'] })
    expect(emptied.ops).toEqual([`replace /${id}`])
    expect(byName(d).e3.prefab).toBeNull()
    const old = w.turn(d, () => { w.p(1).name = 'Q1' })
    expect(old.ran).toEqual({})
    expect(old.calls).toEqual([])
  })

  it('JN5 LK6 OP-H6 the target changes: the head runs once for each row that named it and for no other, no key runs, one replace per row that reads the field', () => {
    const w = joinWorld()
    const d = w.built(theList())
    const ids = [w.eid(0), w.eid(1), w.eid(2)]
    const t = w.turn(d, () => { w.p(0).name = 'Q0' })
    expect(t.ran).toEqual({ keep: ['e0', 'e1', 'e2'], shape: ['e0', 'e1', 'e2'] })
    expect(t.ops).toEqual(ids.map(id => `replace /${id}`).sort())
    expect(t.line).toMatchObject({ path: 'delta', derived: 3, patches: 3 })
  })

  it('JN5 EQ2 the target changes a field no row reads: the same rows run, the line is delta with patches 0, the sink is not called', () => {
    const w = joinWorld()
    const d = w.built(theList())
    const t = w.turn(d, () => { w.p(0).weight = 5 })
    expect(t.ran).toEqual({ keep: ['e0', 'e1', 'e2'], shape: ['e0', 'e1', 'e2'] })
    expect(t.line).toMatchObject({ path: 'delta', derived: 3, patches: 0 })
    expect(t.calls).toEqual([])
  })

  it('JN5 LK5 the target is deleted, named by a text: the rows that named it run once without their key, and read undefined', () => {
    const w = joinWorld({ refs: false })
    const d = w.built(byTag())
    const t = w.turn(d, r => { r.prefabs.splice(0, 1) })
    expect(t.ran).toEqual({ keep: ['e0', 'e1', 'e2'], shape: ['e0', 'e1', 'e2'] })
    expect(t.line).toMatchObject({ derived: 3, patches: 3 })
    for (const name of ['e0', 'e1', 'e2']) expect(byName(d)[name].prefab).toBeNull()
  })

  it('JN5 the target is deleted, named by a nullify reference: the model empties the reference in the same step; the row is derived once, its key runs once', () => {
    const w = joinWorld()
    const d = w.built(theList())
    const ids = [w.eid(0), w.eid(1), w.eid(2)]
    const t = w.turn(d, r => { r.prefabs.splice(0, 1) })
    // e0 is emptied too, so it is a changed target of e7, which runs without its keys
    expect(t.ran).toEqual({
      prefab: ['e0', 'e1', 'e2'],
      inside: ['e0', 'e1', 'e2'],
      keep: ['e0', 'e1', 'e2', 'e7'],
      shape: ['e0', 'e1', 'e2', 'e7'],
    })
    expect(t.line).toMatchObject({ derived: 4, patches: 3 })
    expect(t.ops).toEqual(ids.map(id => `replace /${id}`).sort())
  })

  it('JN5 JN4 LK5 the target comes back under the same id: the rows that named that id run, no key runs', () => {
    const w = joinWorld({ refs: false })
    const d = w.built(byTag())
    const id = w.pid(0)
    w.turn(d, r => { r.prefabs.splice(0, 1) })
    const t = w.turn(d, r => { r.prefabs.push({ $id: id, ...prefabInput('P0') }) })
    expect(t.ran).toEqual({ keep: ['e0', 'e1', 'e2'], shape: ['e0', 'e1', 'e2'] })
    for (const name of ['e0', 'e1', 'e2']) expect(byName(d)[name].prefab).toBe('P0')
  })

  it('JN4 LK5 a target that arrives after the rows that name it', () => {
    const w = joinWorld({ refs: false })
    w.step(() => { w.e(4).tag = 'later'; w.e(5).tag = 'later' })
    const d = w.built(byTag())
    expect(byName(d).e4.prefab).toBeNull()
    const t = w.turn(d, r => { r.prefabs.push({ $id: 'later', ...prefabInput('L') }) })
    expect(t.ran).toEqual({ keep: ['e4', 'e5'], shape: ['e4', 'e5'] })
    expect(byName(d).e4.prefab).toBe('L')
    expect(byName(d).e5.prefab).toBe('L')
  })

  it('JN5 FD6 an array assigned to the linked collection: only the rows that name a target that changed, left or arrived run', () => {
    const w = joinWorld({ refs: false })
    w.step(() => { w.e(4).tag = 'new'; w.e(5).tag = w.pid(2) })
    const d = w.built(byTag())
    const [p0, p1] = [w.pid(0), w.pid(1)]
    const t = w.turn(d, r => {
      r.prefabs = [{ $id: p0, ...prefabInput('P0') }, { $id: p1, ...prefabInput('Q1') }, { $id: 'new', ...prefabInput('N') }]
    })
    expect(t.ran).toEqual({ keep: ['e3', 'e4', 'e5'], shape: ['e3', 'e4', 'e5'] })
    expect([byName(d).e3.prefab, byName(d).e4.prefab, byName(d).e5.prefab]).toEqual(['Q1', 'N', null])
  })

  it('JN5 LC1 an object above the linked collection is replaced: invalid when the feed returns, then one build, every row once, the keys again, one assign', () => {
    const w = joinWorld()
    const b0 = idOf(w.root.box.prefabs.at(0))
    w.step(() => { w.e(0).tag = b0; w.e(3).tag = 'b1' })
    const d = w.built(byTag({ links: [link('prefab', '/box/prefabs', e => e.tag)] }))
    expect([byName(d).e0.prefab, byName(d).e3.prefab]).toEqual(['B0', null])
    w.step(r => { r.box = { $id: 'box2', prefabs: [{ $id: 'b1', ...prefabInput('B1') }] } })
    expect(d.view.state).toBe('invalid')
    const t = w.turn(d)
    const all = ['e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7']
    expect(t.line).toMatchObject({ path: 'build', derived: 8 })
    expect(t.ran).toEqual({ prefab: all, keep: all, shape: all })
    expect(t.calls.map(c => c.kind)).toEqual(['assign'])
    expect([byName(d).e0.prefab, byName(d).e3.prefab]).toEqual([null, 'B1'])
  })

  it('FB2 LK6 a reorder of the linked source: no function runs, the line is idle, reranked is false', () => {
    const { e, d } = bareBuilt()
    feed(e, reorder('/prefabs', ['p2', 'p1']))
    const rep = e.flush()
    expect(reportOf(rep, d.view)).toMatchObject({ path: 'idle', reranked: false, derived: 0, patches: 0 })
    expect(ran()).toEqual({})
    expect(d.sink.calls).toHaveLength(1)
    expectBare(e, d)
  })

  it('FB2 LK6 a target moved in its list: the rows that named it run, nothing is written', () => {
    const w = joinWorld()
    const d = w.built(theList())
    const t = w.turn(d, r => { r.prefabs.move(0, 2) })
    expect(t.ran).toEqual({ keep: ['e0', 'e1', 'e2'], shape: ['e0', 'e1', 'e2'] })
    expect(t.line).toMatchObject({ path: 'delta', reranked: false, derived: 3, patches: 0 })
    expect(t.calls).toEqual([])
  })

  it('FB1 LC5 the context changes: every key and every row once, in the order of the main source, one patch call; a key that reads the context names another target, and the index follows', () => {
    const w = joinWorld({ refs: false })
    const spec = byTag({ links: [prefabLink((e, c) => (e.name === 'e0' ? c.pick : null))] })
    const d = w.built(spec, { pick: w.pid(0) })
    const id = w.eid(0)
    const before = d.sink.calls.length
    w.setContext(d, { pick: w.pid(1) })
    const t = w.go()
    const all = ['e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7']
    expect([inOrder('prefab'), inOrder('keep'), inOrder('shape')]).toEqual([all, all, all])
    expect(reportOf(t.report, d.view)).toMatchObject({ path: 'fold', derived: 8, patches: 1 })
    expect(d.sink.calls.slice(before).map(c => c.kind)).toEqual(['patch'])
    expect(d.sink.lastPatches().map(p => `${p.op} ${(p as any).path}`)).toEqual([`replace /${id}`])
    w.check(d)
    const old = w.turn(d, () => { w.p(0).name = 'Q0' })
    expect(old.ran).toEqual({})
    const now = w.turn(d, () => { w.p(1).name = 'Q1' })
    expect(now.ran).toEqual({ keep: ['e0'], shape: ['e0'] })
  })

  it('FB1 a fold with no real change: the keys and the head run, no delta, the sink is not called', () => {
    const w = joinWorld()
    const d = w.built(theList(), { n: 1 })
    w.traces.length = 0
    w.setContext(d, { n: 2 })
    const t = w.turn(d)
    const all = ['e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7']
    expect(t.ran).toEqual({ prefab: all, inside: all, keep: all, shape: all })
    expect(t.line).toMatchObject({ path: 'fold', derived: 8, patches: 0 })
    expect(t.calls).toEqual([])
    expect(w.traces).toEqual([])
  })

  it('JN5 LK6 a list linked to itself: an element that is also a target changes: its own row once with its keys, the rows that named it once without theirs', () => {
    const w = joinWorld()
    const d = w.built(theList())
    const ids = [w.eid(4), w.eid(5), w.eid(6)]
    const t = w.turn(d, () => { w.e(4).name = 'e4b' })
    expect(t.ran).toEqual({
      prefab: ['e4b'], inside: ['e4b'], keep: ['e4b', 'e5', 'e6'], shape: ['e4b', 'e5', 'e6'],
    })
    expect(t.line).toMatchObject({ derived: 3, patches: 3 })
    expect(t.ops).toEqual(ids.map(id => `replace /${id}`).sort())
  })

  it('OP-H6 IN1 a key dirty in both ways, its item and its target changed in one step: derived once, its keys run once, one delta', () => {
    const w = joinWorld()
    const d = w.built(theList())
    const id = w.eid(2)
    w.traces.length = 0
    const t = w.turn(d, () => { w.p(0).name = 'Q0'; w.e(2).name = 'e2b' })
    expect(t.ran).toEqual({
      prefab: ['e2b'], inside: ['e2b'], keep: ['e0', 'e1', 'e2b'], shape: ['e0', 'e1', 'e2b'],
    })
    expect(t.line).toMatchObject({ derived: 3, patches: 3 })
    const deltas = w.traces.filter(x => x.at === 'cut').flatMap(x => [...x.deltas])
    expect(deltas).toHaveLength(3)
    expect(deltas.filter(x => x.key === id)).toHaveLength(1)
  })

  it('OP-H6 LK1 two links on one collection and a row that names one target by both: derived once', () => {
    const w = joinWorld()
    const row = shapeStage((e, rec) => ({ name: e.name, a: rec.prefab?.name ?? null, b: rec.tagged?.name ?? null }))
    const d = w.built(theList({ head: [row], links: [prefabLink(), link('tagged', '/prefabs', e => e.tag)] }))
    const t = w.turn(d, () => { w.p(0).name = 'Q0' })
    expect(t.ran).toEqual({ shape: ['e0', 'e1', 'e2'] })
    expect(t.line).toMatchObject({ derived: 3, patches: 3 })
    expect(byName(d).e0).toEqual({ name: 'e0', a: 'Q0', b: 'Q0' })
  })

  it('FL5 LK6 a target written by three batches before one flush: each row that names it derived once', () => {
    const w = joinWorld()
    const d = w.built(theList())
    w.step(() => { w.p(0).name = 'Q1' })
    w.step(() => { w.p(0).name = 'Q2' })
    const t = w.turn(d, () => { w.p(0).name = 'Q3' })
    expect(t.ran).toEqual({ keep: ['e0', 'e1', 'e2'], shape: ['e0', 'e1', 'e2'] })
    expect(t.line).toMatchObject({ derived: 3, patches: 3 })
    expect(byName(d).e0.prefab).toBe('Q3')
  })

  it('FL3 LK6 a dirty slot of the linked source that no row names: the line is delta, derived 0, no function runs, the sink is not called', () => {
    const w = joinWorld()
    const d = w.built(theList())
    const t = w.turn(d, () => { w.p(2).name = 'Q2' })
    expect(t.line).toMatchObject({ path: 'delta', derived: 0, patches: 0 })
    expect(t.ran).toEqual({})
    expect(t.calls).toEqual([])
  })

  it('FL3 a projection of the same main source with no link is idle when only a target changed', () => {
    const w = joinWorld()
    const d = w.built(theList())
    const plain = w.built({ main: '/entities', head: [shapeStage(e => ({ name: e.name }))], terminal: listOf(), links: [] })
    const calls = plain.sink.calls.length
    const t = w.go(() => { w.p(0).name = 'Q0' })
    expect(reportOf(t.report, plain.view)).toMatchObject({ path: 'idle', derived: 0, patches: 0 })
    expect(reportOf(t.report, d.view)).toMatchObject({ path: 'delta', derived: 3 })
    expect(t.ran).toEqual({ keep: ['e0', 'e1', 'e2'], shape: ['e0', 'e1', 'e2'] })
    expect(plain.sink.calls).toHaveLength(calls)
    w.check(d, plain)
  })

  it('LK5 an element that leaves the main source drops its entries: its former target changes and nothing runs; an element that arrives runs its keys and then follows its target', () => {
    const w = joinWorld()
    w.step(() => { w.e(7).prefab = w.p(2) })
    const d = w.built(theList())
    const gone = w.turn(d, r => { r.entities.splice(7, 1) })
    expect(gone.ran).toEqual({})
    const after = w.turn(d, () => { w.p(2).name = 'Q2' })
    expect(after.ran).toEqual({})
    expect(after.calls).toEqual([])
    const arrived = w.turn(d, r => { r.entities.push(w.c.create(Entity, entityInput('e8', { prefab: { $ref: w.pid(2) } }))) })
    expect(arrived.ran).toEqual({ prefab: ['e8'], inside: ['e8'], keep: ['e8'], shape: ['e8'] })
    expect(byName(d).e8.prefab).toBe('Q2')
    const follows = w.turn(d, () => { w.p(2).name = 'R2' })
    expect(follows.ran).toEqual({ keep: ['e8'], shape: ['e8'] })
    expect(byName(d).e8.prefab).toBe('R2')
  })

  it('LK5 JN6 an element that the head rejects keeps its entry: its target changes and the row enters; it changes back and the row leaves', () => {
    const w = joinWorld()
    w.step(() => { w.p(1).archived = true })
    const d = w.built(theList())
    const id = w.eid(3)
    expect(byName(d).e3).toBeUndefined()
    const enters = w.turn(d, () => { w.p(1).archived = false })
    expect(enters.ran).toEqual({ keep: ['e3'], shape: ['e3'] })
    expect(enters.ops).toEqual([`add /${id}`])
    const leaves = w.turn(d, () => { w.p(1).archived = true })
    expect(leaves.ran).toEqual({ keep: ['e3'] })
    expect(leaves.ops).toEqual([`remove /${id}`])
  })

  it('JN6 an order through the row: the target is renamed and the rows that named it move', () => {
    const w = joinWorld()
    const sortKey = (r: any): string => { note('sort', r.name); return r.prefab ?? '' }
    const d = w.built(theList({ terminal: listOf(sortKey) }))
    const keys = d.sink.keys()
    const ids = [w.eid(4), w.eid(5), w.eid(6), w.eid(7), w.eid(0), w.eid(1), w.eid(2), w.eid(3)]
    expect(keys).toEqual(ids)
    const t = w.turn(d, () => { w.p(0).name = 'Z' })
    expect(d.sink.keys()).toEqual([w.eid(4), w.eid(5), w.eid(6), w.eid(7), w.eid(3), w.eid(0), w.eid(1), w.eid(2)])
    const patches = t.calls.flatMap(c => (c.kind === 'patch' ? [...c.patches] : []))
    expect(economyErrors(patches, 'delta', keys, d.sink.keys())).toEqual([])
    expect(t.ran).toEqual({ keep: ['e0', 'e1', 'e2'], shape: ['e0', 'e1', 'e2'], sort: ['e0', 'e1', 'e2'] })
  })

  it('LK6 a count with a keep on the joined object moves when a target changes; a sum and a group over a field of the joined object put in the row follow it', () => {
    const w = joinWorld()
    const count = w.built(theList({ head: [notArchived()], terminal: countOf, links: [prefabLink()] }))
    const weight = shapeStage((e, { prefab }) => ({ name: e.name, weight: prefab?.weight ?? 0, prefab: prefab?.name ?? 'none' }))
    const sum = w.built(theList({ head: [weight], terminal: sumOf(r => r.weight), links: [prefabLink()] }))
    const group = w.built(theList({ head: [weight], terminal: groupOf(r => r.prefab, [countAgg]), links: [prefabLink()] }))
    expect(count.view.content()).toEqual({ kind: 'scalar', value: 8 })
    w.go(() => { w.p(0).archived = true })
    expect(count.view.content()).toEqual({ kind: 'scalar', value: 5 })
    w.check(count, sum, group)
    w.go(() => { w.p(0).weight = 10 })
    expect(sum.view.content()).toEqual({ kind: 'scalar', value: 30 })
    w.check(count, sum, group)
    w.go(() => { w.p(0).name = 'Q0' })
    expect(groupKeys(group.view)).toContain('Q0')
    expect(groupKeys(group.view)).not.toContain('P0')
    w.check(count, sum, group)
  })

  it.each(['the projection on the linked path first', 'the list first'])(
    'FL4 FL2 a projection that links to a source whose own projections run before it still sees the change of a target; and in the other order of definition: %s',
    order => {
      const w = joinWorld()
      let own: JoinDefined
      let d: JoinDefined
      if (order === 'the list first') {
        d = w.define(theList())
        own = w.define(plainPrefabs())
      } else {
        own = w.define(plainPrefabs())
        d = w.define(theList())
      }
      w.go()
      w.check(own, d)
      w.go(() => { w.p(0).name = 'Q0' })
      expect(byName(d).e0.prefab).toBe('Q0')
      expect(byName(own).Q0).toEqual({ name: 'Q0' })
      w.check(own, d)
    })

  it('LC3 defining a projection that links to a present source builds no other projection', () => {
    const w = joinWorld()
    const own = w.built(plainPrefabs())
    const d = w.define(theList())
    const t = w.go()
    expect(reportOf(t.report, own.view)).toMatchObject({ path: 'idle', derived: 0 })
    expect(reportOf(t.report, d.view).path).toBe('build')
    expect(own.sink.calls).toHaveLength(1)
    w.check(own, d)
  })
})

/** The group keys of a content. */
function groupKeys(view: Projection): string[] {
  const content = view.content()
  return content.kind === 'list' ? content.entries.map(e => String(e.key)) : []
}

describe('faults', () => {
  /** `theList` whose `inside` key, link 1, does `bad()` for e2 while the flag is up. */
  const faulty = (flag: { on: boolean }, bad: () => unknown): Spec =>
    theList({ links: [prefabLink(), insideLink(e => (flag.on && e.name === 'e2' ? bad() : e.inside))] })

  it.each<[string, unknown]>([
    ['a number', 7],
    ['a boolean', true],
    ['an array', ['x']],
    ['an object that is not a reference', { id: 'x' }],
    ['a reference with one member more', { $ref: 'x', other: 1 }],
    ['a reference whose $ref is not a text', { $ref: 7 }],
  ])('AT2 AT3 LK2 a key that gives %s: fault bad-link-key, stage link, link the index, key the item, the error a TypeError; the projection invalid, the sink not called', (_n, value) => {
    const w = joinWorld()
    const d = w.define(faulty({ on: true }, () => value))
    const t = w.go()
    expect(reportOf(t.report, d.view)).toMatchObject({ path: 'fault', patches: 0 })
    expect(w.faults).toHaveLength(1)
    expect(w.faults[0]).toMatchObject({
      projection: d.view, kind: 'bad-link-key', stage: 'link', link: 1, key: w.eid(2), internal: false, swap: false,
    })
    expect(w.faults[0].error).toBeInstanceOf(TypeError)
    expect(d.view.state).toBe('invalid')
    expect(d.sink.calls).toEqual([])
  })

  it.each<['build' | 'delta' | 'fold', number]>([['build', 3], ['delta', 1], ['fold', 3]])(
    'AT2 AT3 a key that throws: kind threw, stage link, link the index, the very value thrown: on the path %s',
    (path, derived) => {
      const w = joinWorld()
      const boom = { boom: path }
      const flag = { on: path === 'build' }
      const d = w.define(faulty(flag, () => { throw boom }), { n: 1 })
      if (path !== 'build') {
        w.go()
        w.check(d)
        flag.on = true
      }
      const calls = d.sink.calls.length
      if (path === 'fold') d.view.setContext({ n: 2 })
      const t = w.go(path === 'delta' ? () => { w.e(2).score = 1000 } : undefined)
      expect(reportOf(t.report, d.view)).toMatchObject({ path: 'fault', patches: 0, derived })
      expect(w.faults).toHaveLength(1)
      expect(w.faults[0]).toMatchObject({ kind: 'threw', stage: 'link', link: 1, key: w.eid(2), internal: false })
      expect(w.faults[0].error).toBe(boom)
      expect(d.view.state).toBe('invalid')
      expect(d.sink.calls).toHaveLength(calls)
    })

  it('AT3 AT5 after a fault of a link the next flush builds, the index anew: a target then changes and the rows follow', () => {
    const w = joinWorld()
    const flag = { on: false }
    const d = w.built(faulty(flag, () => 7))
    flag.on = true
    const fault = w.go(() => { w.e(2).score = 1000 })
    expect(reportOf(fault.report, d.view).path).toBe('fault')
    flag.on = false
    expect(w.turn(d).line.path).toBe('build')
    const t = w.turn(d, () => { w.p(0).name = 'Q0' })
    expect(t.ran).toEqual({ keep: ['e0', 'e1', 'e2'], shape: ['e0', 'e1', 'e2'] })
    expect(byName(d).e2.prefab).toBe('Q0')
  })

  it('AT2 a stage that throws for a key derived through a link: stage its index in the head, key the item of the main source, no member link', () => {
    const w = joinWorld()
    const boom = new Error('boom')
    const row = shapeStage((e, { prefab }) => {
      if (prefab?.name === 'boom') throw boom
      return { name: e.name }
    })
    const d = w.built(theList({ head: [notArchived(), row] }))
    const t = w.go(() => { w.p(1).name = 'boom' })
    expect(reportOf(t.report, d.view).path).toBe('fault')
    expect(t.ran).toEqual({ keep: ['e3'], shape: ['e3'] })
    expect(w.faults).toHaveLength(1)
    expect(w.faults[0]).toMatchObject({ kind: 'threw', stage: 1, key: w.eid(3) })
    expect(w.faults[0].error).toBe(boom)
    expect('link' in w.faults[0]).toBe(false)
  })

  it('AT3 a fault of a chain with no link has no member link, not even undefined', () => {
    const w = joinWorld()
    w.define({ main: '/entities', head: [shape(() => { throw new Error('x') })], terminal: listOf(), links: [] })
    w.go()
    expect(w.faults).toHaveLength(1)
    expect('link' in w.faults[0]).toBe(false)
  })

  it('AT4 the other projections of the main source and of the linked source receive what they would have without the fault', () => {
    const w = joinWorld()
    const flag = { on: false }
    const bad = w.built(faulty(flag, () => { throw new Error('x') }))
    const good = w.built(theList())
    const own = w.built(plainPrefabs())
    flag.on = true
    const t = w.go(() => { w.p(0).name = 'Q0'; w.e(2).score = 1000 })
    expect(reportOf(t.report, bad.view).path).toBe('fault')
    expect(reportOf(t.report, good.view)).toMatchObject({ path: 'delta', patches: 3 })
    expect(reportOf(t.report, own.view)).toMatchObject({ path: 'delta', patches: 1 })
    flag.on = false
    w.check(good, own)
  })

  it('IE3 an internal error of a linked source: the projection that links to it is invalid, one Fault with internal true in its own turn, the line wait; loaded again, it is built', () => {
    const { e, faults, d } = bareBuilt()
    feed(e, remove('/prefabs/zz'))
    expect(d.view.state).toBe('invalid')
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('wait')
    expect(rep.stale).toEqual(['/prefabs'])
    expect(rep.faults).toHaveLength(1)
    expect(faults).toHaveLength(1)
    expect(faults[0]).toMatchObject({ projection: d.view, internal: true, kind: 'unknown-key', stage: null, key: null })
    expect('link' in faults[0]).toBe(false)
    e.load('/prefabs', barePrefabs())
    expect(reportOf(e.flush(), d.view).path).toBe('build')
    expect(rowsOf(d.view.content())).toEqual(bareRows)
    expectBare(e, d)
  })
})

describe('the life of a projection', () => {
  it('LC1 a load of the linked source makes the projection invalid when the call returns: held 0, content throws lifecycle; one build at the next flush, however many loads', () => {
    const { e, d } = bareBuilt()
    e.load('/prefabs', barePrefabs())
    expect([d.view.state, d.view.held]).toEqual(['invalid', 0])
    expect(kindOf(() => d.view.content())).toBe('lifecycle')
    e.load('/prefabs', barePrefabs())
    const rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('build')
    expect(rep.faults).toEqual([])
    expect(d.sink.calls.map(c => c.kind)).toEqual(['assign', 'assign'])
    expect(reportOf(e.flush(), d.view).path).toBe('idle')
    expectBare(e, d)
  })

  it('LC1 a linked source that becomes absent in a batch: the state is unchanged until the flush, which gives lost', () => {
    const { e } = bare()
    const d = on(e, '/entities', pathChain(theList({ links: [link('prefab', '/box/prefabs', x => x.prefab), insideLink()] })))
    e.load('/entities', bareEntities())
    e.load('/box/prefabs', barePrefabs())
    e.flush()
    expectBare(e, d)
    feed(e, remove('/box'))
    expect([d.view.state, d.view.held]).toEqual(['live', 3])
    expect(rowsOf(d.view.content())).toEqual(bareRows)
    expect(reportOf(e.flush(), d.view).path).toBe('lost')
    expect(d.view.state).toBe('lost')
    expect(d.sink.calls).toHaveLength(1)
  })

  it('LC6 after reset: wait, then one build once every source is loaded, the index anew', () => {
    const { e, d } = bareBuilt()
    e.reset()
    expect(d.view.state).toBe('invalid')
    let rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('wait')
    expect(rep.stale).toEqual(['/entities', '/prefabs'])
    e.load('/entities', bareEntities())
    rep = e.flush()
    expect(reportOf(rep, d.view).path).toBe('wait')
    e.load('/prefabs', barePrefabs())
    expect(reportOf(e.flush(), d.view).path).toBe('build')
    expectBare(e, d)
    clearRuns()
    feed(e, replace('/prefabs/p1/name', 'X'))
    expect(reportOf(e.flush(), d.view)).toMatchObject({ path: 'delta', derived: 2, patches: 2 })
    expect(ran()).toEqual({ keep: ['a', 'b'], shape: ['a', 'b'] })
    expectBare(e, d)
  })

  it('LC7 dispose leaves the linked source: with no other reader its copy is dropped, sourceState is undefined; with another reader, by a link or as its main source, it stays', () => {
    const alone = bare().e
    const a = on(alone, '/entities', pathChain(byTag()))
    loadBoth(alone)
    alone.flush()
    a.view.dispose()
    expect(alone.sourceState('/prefabs')).toBeUndefined()
    expect(alone.sourceState('/entities')).toBeUndefined()

    const byLink = bare().e
    const b = on(byLink, '/entities', pathChain(byTag()))
    on(byLink, '/others', pathChain(byTag({ main: '/others' })))
    loadBoth(byLink)
    byLink.flush()
    b.view.dispose()
    expect(byLink.sourceState('/prefabs')).toBe('present')
    expect(byLink.sourceState('/entities')).toBeUndefined()

    const asMain = bare().e
    const c = on(asMain, '/entities', pathChain(byTag()))
    on(asMain, '/prefabs', pathChain(plainPrefabs()))
    loadBoth(asMain)
    asMain.flush()
    c.view.dispose()
    expect(asMain.sourceState('/prefabs')).toBe('present')
  })
})

describe('the recomputation', () => {
  it('RC1 RC4 recompute with links on an unbuilt and on an invalid projection answers the content and changes no state; with a linked source that is not present, or that is a map: lifecycle', () => {
    const { e } = bare()
    const d = on(e, '/entities', pathChain(theList()))
    e.load('/entities', bareEntities())
    expect(kindOf(() => e.recompute(d.view))).toBe('lifecycle')
    e.load('/prefabs', barePrefabs())
    expect(rowsOf(e.recompute(d.view))).toEqual(bareRows)
    expect(d.view.state).toBe('unbuilt')
    e.flush()
    e.load('/prefabs', barePrefabs())
    expect(rowsOf(e.recompute(d.view))).toEqual(bareRows)
    expect(d.view.state).toBe('invalid')
    e.load('/prefabs', null)
    expect(kindOf(() => e.recompute(d.view))).toBe('lifecycle')
    e.load('/prefabs', { $map: [{ $key: 'k', value: prefabWire('p1') }] })
    expect(kindOf(() => e.recompute(d.view))).toBe('lifecycle')
    expect(d.view.state).toBe('invalid')
  })

  it('RC1 recompute reads no dirty set and no index: called between a feed and its flush it answers the content as the copies are, and the flush still emits its patches', () => {
    const { e, d } = bareBuilt()
    feed(e, replace('/prefabs/p1/name', 'X'), replace('/entities/c/prefab', { $ref: 'p2' }))
    const now = rowsOf(e.recompute(d.view)).map((r: any) => r.prefab)
    expect(now).toEqual(['X', 'X', 'P-p2'])
    expect(rowsOf(d.view.content())).toEqual(bareRows)
    expect(reportOf(e.flush(), d.view)).toMatchObject({ path: 'delta', derived: 3, patches: 3 })
    expectBare(e, d)
  })

  it('RC2 a chain given: its keys are the ones called, not the projection\'s; links that differ by number or by path: bad-chain', () => {
    const w = joinWorld()
    const d = w.built(theList())
    const given = theList()
    const given1 = jest.fn(() => null)
    const given2 = jest.fn((x: any) => x.inside)
    const links = [{ name: 'prefab', path: '/prefabs', key: given1 }, { name: 'inside', path: '/entities', key: given2 }]
    clearRuns()
    const content = w.engine.recompute(d.view, linked(given.head, given.terminal, links))
    expect([given1.mock.calls.length, given2.mock.calls.length]).toEqual([8, 8])
    // the keys of the projection's own links push their names: none ran
    expect(ran().prefab).toBeUndefined()
    expect(ran().inside).toBeUndefined()
    expect(rowsOf(content).map((r: any) => r.prefab)).toEqual(Array(8).fill(null))

    for (const differ of [[links[0]], [...links, { name: 'x', path: '/prefabs', key: given1 }], [{ ...links[0], path: '/spares' }, links[1]]]) {
      expect(kindOf(() => w.engine.recompute(d.view, linked(given.head, given.terminal, differ)))).toBe('bad-chain')
    }
    expect(kindOf(() => w.engine.recompute(d.view, { head: given.head, terminal: given.terminal }))).toBe('bad-chain')
    w.check(d)
  })

  it('RC4 a key that gives a number throws a TypeError to the caller, and a key that throws is thrown as it comes: no fault, no state changed', () => {
    const w = joinWorld()
    const d = w.built(theList())
    const given = (key: (e: any) => unknown): Chain => linked([], listOf(), [
      { name: 'prefab', path: '/prefabs', key },
      { name: 'inside', path: '/entities', key: () => null },
    ])
    expect(thrown(() => w.engine.recompute(d.view, given(() => 7)))).toBeInstanceOf(TypeError)
    const boom = new Error('boom')
    expect(thrown(() => w.engine.recompute(d.view, given(() => { throw boom })))).toBe(boom)
    expect(w.faults).toEqual([])
    expect(d.view.state).toBe('live')
    w.check(d)
  })
})

// ---- the differential ----------------------------------------------------------------------------------------------
const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89]
const STEPS = 60

/** One random step of the list of JN17. It answers `context` when the step is a change of context. */
function randomStep(w: JoinWorld, rng: Rng, serial: number): 'context' | void {
  const r = w.root
  const pickOne = (coll: any): any => (coll.length === 0 ? undefined : coll.at(rng.int(coll.length)))
  const entity = pickOne(r.entities)
  const prefab = pickOne(r.prefabs)
  const chosen = (): string => `x${rng.int(3)}`
  const prefabEntry = (p: any): any => ({ $id: idOf(p), name: p.name, archived: p.archived, weight: p.weight })
  const kind = rng.int(16)
  if (kind === 15) return 'context'
  w.step(() => {
    switch (kind) {
      case 0: if (entity) { if (rng.bool(0.5)) entity.name = `n${serial}`; else entity.score = rng.int(10) } break
      case 1:
        if (prefab) {
          const field = rng.int(3)
          if (field === 0) prefab.name = `q${rng.int(5)}`
          else if (field === 1) prefab.archived = !prefab.archived
          else prefab.weight = rng.int(10)
        }
        break
      case 2: if (entity && prefab) entity.prefab = prefab; break
      case 3: if (entity) entity.prefab = null; break
      case 4: if (entity) entity.inside = rng.bool(0.3) ? null : pickOne(r.entities); break
      case 5:
        if (entity) {
          const other = pickOne(r.entities)
          entity.tag = rng.pick([prefab ? idOf(prefab) : '', idOf(other), chosen(), '', 'nobody', `b${rng.int(serial + 1)}`])
        }
        break
      case 6: r.entities.push(w.c.create(Entity, entityInput(`n${serial}`, { score: rng.int(10), tag: chosen() }))); break
      case 7: if (r.entities.length > 1) r.entities.splice(rng.int(r.entities.length), 1); break
      case 8: if (r.entities.length > 1) r.entities.move(0, 1 + rng.int(r.entities.length - 1)); break
      case 9: {
        const id = chosen()
        if (!Array.from(r.prefabs as Iterable<any>).some(p => idOf(p) === id)) r.prefabs.push({ $id: id, ...prefabInput(`q${serial}`) })
        break
      }
      case 10: if (r.prefabs.length > 0) r.prefabs.splice(rng.int(r.prefabs.length), 1); break
      case 11: if (r.prefabs.length > 1) r.prefabs.move(0, 1 + rng.int(r.prefabs.length - 1)); break
      case 12: {
        const kept = Array.from(r.prefabs as Iterable<any>).filter(() => rng.bool(0.7)).map(prefabEntry)
        if (rng.bool(0.5)) kept.reverse()
        r.prefabs = kept
        break
      }
      case 13:
        r.box = { $id: `box${serial}`, prefabs: [{ $id: `b${serial}`, ...prefabInput(`B${serial}`, { archived: rng.bool(0.5) }) }] }
        if (entity) entity.tag = `b${serial}`
        break
      default: if (entity) entity.tag = prefab ? idOf(prefab) : ''
    }
  })
}

describe('the differential', () => {
  it.each(SEEDS)('RC5 on random steps, with links: held content == recomputation == oracle, the mirror == content, after each flush: seed %p', seed => {
    const w = joinWorld()
    const rng = new Rng(seed)
    const own = w.define(plainPrefabs())
    const sorted = w.define(theList({
      head: [notArchived(), shapeStage((e, rec) => ({ name: e.name + rec.suffix, prefab: rec.prefab?.name ?? '', inside: rec.inside?.name ?? null }))],
      terminal: listOf(r => r.prefab),
    }), { suffix: '' })
    const count = w.define(theList({
      head: [keepStage((e, { prefab, boxed, min }) => prefab?.archived !== true && boxed?.archived !== true && e.score >= min)],
      terminal: countOf,
      links: [prefabLink(e => e.tag), link('boxed', '/box/prefabs', e => e.tag)],
    }), { min: 0 })
    const self = w.define(theList({
      head: [shapeStage((e, { peer }) => ({ name: e.name, peer: peer?.name ?? null }))],
      links: [link('peer', '/entities', e => e.tag)],
    }))
    const all = [own, sorted, count, self]
    w.go()
    w.check(...all)
    for (let i = 0; i < STEPS; i++) {
      const n = rng.bool(0.2) ? 2 : 1
      for (let k = 0; k < n; k++) {
        if (randomStep(w, rng, i * 2 + k) === 'context') {
          w.setContext(sorted, { suffix: rng.pick(['', '!']) })
          w.setContext(count, { min: rng.int(5) })
        }
      }
      w.go()
      expect(w.faults).toEqual([])
      w.check(...all)
    }
  })
})
