/**
 * `alwaysEmit: true` and `container.lastBatch` (spec/API.md section 3, choice 51, provisional).
 * Twins: `a` is created with `alwaysEmit` and never has a subscriber; `b` is the reference, with a subscriber and no
 * option. After every step, `a.lastBatch` must be the batch `b`'s subscriber received (or unchanged when the step was
 * refused or changed nothing). Without the option nothing is built and `lastBatch` stays `undefined`.
 */
import { createContainer, CrafterError, custom, list, model, reference, str } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { Counter } from '../replay/tools/schema'
import { Board, copyOf, feed, replicaOf, Todo, todo, wireOf } from './fixtures'

const BOARD_INPUT = (): any => ({
  name: 'b',
  todos: [todo('t0'), todo('t1'), todo('t2'), todo('t3')],
  archive: [todo('old')],
  tags: ['d', 'b', 'c', 'a'],
  byKey: { first: todo('f') },
  scores: { s: 1 },
})

interface Twin {
  a: any
  b: any
  got: any[]
}

function twins(schema: any, input: any, inverse = false): Twin {
  const a = createContainer(schema, { input: copyOf(input), origin: 'o', inverse, alwaysEmit: true } as any)
  const b = createContainer(schema, { input: copyOf(input), origin: 'o', inverse } as any)
  const got: any[] = []
  b.subscribe((x: any) => got.push(x))
  return { a, b, got }
}

const outcome = (fn: () => void): string => {
  try {
    fn()
    return 'ok'
  } catch (e: any) {
    return e instanceof CrafterError ? e.code : `error:${e && e.message}`
  }
}

/** Runs the step on both. Returns the outcome; checks the parity of `lastBatch` with what b's subscriber got. */
function both(t: Twin, fn: (root: any, c: any) => void): string {
  const lastBefore = t.a.lastBatch
  const nGot = t.got.length
  const ra = outcome(() => t.a.transaction((root: any) => fn(root, t.a)))
  const rb = outcome(() => t.b.transaction((root: any) => fn(root, t.b)))
  expect(ra).toBe(rb)
  expect(t.a.batchId).toBe(t.b.batchId)
  if (t.got.length > nGot) {
    expect(t.got.length).toBe(nGot + 1)
    const ref = t.got[nGot]
    expect(t.a.lastBatch).toEqual(ref)
    expect(t.a.lastBatch.id).toBe(ref.id)
    expect(t.a.lastBatch.id).toBe(t.a.batchId)
    expect(t.a.lastBatch).not.toBe(lastBefore)
  } else {
    expect(t.a.lastBatch).toBe(lastBefore)
  }
  expect(fingerprint(t.a.getHydration().state)).toBe(fingerprint(t.b.getHydration().state))
  return ra
}

const newTodo = (c: any, title: string): any => c.create(Todo, todo(title))

describe('alwaysEmit: lastBatch is the batch a subscriber would get', () => {
  it('undefined before the first batch, with and without the option', () => {
    const t = twins(Board, BOARD_INPUT())
    expect(t.a.lastBatch).toBeUndefined()
    expect(t.b.lastBatch).toBeUndefined()
    expect(t.a.batchId).toBe(0)
  })

  it('leaves, lists, moves, reverse, sort, references: identical to the subscriber batch, step by step', () => {
    const t = twins(Board, BOARD_INPUT())
    const steps: Array<(root: any, c: any) => void> = [
      root => { root.name = 'one' },
      root => { root.todos.at(0).done = true; root.todos.at(1).title = 'T1' },
      (root, c) => { root.todos.push(newTodo(c, 'new')); root.tags.push('e') },
      root => { root.todos.pop(); root.tags.shift() },
      (root, c) => { root.todos.insert(1, newTodo(c, 'mid')) },
      root => { root.todos.swap(0, 2) },
      root => { root.todos.move(0, 3) },
      root => { root.todos.splice(1, 1) },
      root => { root.todos.reverse() },
      root => { root.tags.reverse() },
      root => { root.tags.sort((x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0)) },
      root => { root.todos.sort((x: any, y: any) => (x.title < y.title ? -1 : x.title > y.title ? 1 : 0)) },
      root => { root.archive.push(root.todos.at(0)) },
      root => { root.pinned = root.archive.at(0) },
      root => { root.pinned = null },
      (root, c) => { root.byKey.set('k', newTodo(c, 'k')); root.byKey.delete('first') },
      root => { root.scores.set('n', 5); root.scores.delete('s') },
      root => { root.labels.add('z') },
      root => { root.labels.delete('z') },
      root => { root.todos.clear() },
    ]
    for (const s of steps) expect(both(t, s)).toBe('ok')
    expect(t.got.length).toBe(steps.length)
    expect(t.a.batchId).toBe(steps.length)
  })

  it('with inverse: true, inverse is part of the batch and gives the previous state back', () => {
    const t = twins(Board, BOARD_INPUT(), true)
    for (let i = 0; i < 4; i++) {
      const before = wireOf(t.a)
      expect(both(t, (root, c) => { root.todos.push(newTodo(c, `p${i}`)); root.todos.swap(0, 1); root.scores.set(`k${i}`, i) })).toBe('ok')
      const last = t.a.lastBatch
      expect(Array.isArray(last.inverse)).toBe(true)
      expect(last.inverse.length).toBeGreaterThan(0)
      expect(fingerprint(applyPatches(wireOf(t.a), copyOf(last.inverse)))).toBe(fingerprint(before))
    }
  })

  it('without inverse: true, the batch has no inverse', () => {
    const t = twins(Board, BOARD_INPUT())
    expect(both(t, root => { root.name = 'x' })).toBe('ok')
    expect(t.a.lastBatch.inverse).toBeUndefined()
  })

  it('a refused step leaves lastBatch unchanged (same object), and the number too', () => {
    const t = twins(Board, BOARD_INPUT())
    expect(both(t, root => { root.name = 'first' })).toBe('ok')
    const last = t.a.lastBatch
    expect(both(t, root => { root.name = 'x'; root.todos.pop(); throw new Error('nope') })).toBe('error:nope')
    expect(both(t, root => { root.name = 'ok'; root.name = undefined })).toBe('INVALID_VALUE')
    expect(t.a.lastBatch).toBe(last)
    expect(t.a.batchId).toBe(1)
  })

  it('a step with no net effect leaves lastBatch unchanged (same object)', () => {
    const t = twins(Board, BOARD_INPUT())
    expect(both(t, () => undefined)).toBe('ok')
    expect(t.a.lastBatch).toBeUndefined()
    expect(both(t, root => { root.name = 'one' })).toBe('ok')
    const last = t.a.lastBatch
    expect(both(t, () => undefined)).toBe('ok')
    expect(both(t, root => { root.name = 'zzz'; root.name = 'one' })).toBe('ok')
    expect(both(t, root => { root.todos.swap(0, 1); root.todos.swap(0, 1) })).toBe('ok')
    expect(both(t, (root, c) => { root.todos.push(newTodo(c, 'tmp')); root.todos.pop() })).toBe('ok')
    expect(t.a.lastBatch).toBe(last)
    expect(t.a.batchId).toBe(1)
  })

  it('the batch holds its own step only, and is replaced at every batch', () => {
    const t = twins(Board, BOARD_INPUT())
    expect(both(t, (root, c) => { for (let i = 0; i < 20; i++) root.todos.push(newTodo(c, `big${i}`)) })).toBe('ok')
    const big = t.a.lastBatch
    expect(big.patches).toHaveLength(20)
    expect(both(t, root => { root.name = 'small' })).toBe('ok')
    expect(t.a.lastBatch).not.toBe(big)
    expect(t.a.lastBatch.patches).toEqual([{ op: 'replace', path: '/name', value: 'small' }])
    expect(t.a.lastBatch.id).toBe(2)
  })

  it('a queued step (after a commit, by an observer) gets its own batch; lastBatch is the last of them', () => {
    const t = twins(Board, BOARD_INPUT())
    let guardA = false
    let guardB = false
    t.a.autorun(() => { if (t.a.root.name === 'y' && !guardA) { guardA = true; t.a.transaction((r: any) => { r.tags.push('queued') }) } })
    t.b.autorun(() => { if (t.b.root.name === 'y' && !guardB) { guardB = true; t.b.transaction((r: any) => { r.tags.push('queued') }) } })
    t.a.transaction((r: any) => { r.name = 'y' })
    t.b.transaction((r: any) => { r.name = 'y' })
    expect(t.a.batchId).toBe(2)
    expect(t.got).toHaveLength(2)
    expect(t.a.lastBatch).toEqual(t.got[1])
  })

  it('a batch received by applyBatch is not a batch the container built: lastBatch is not touched', () => {
    const t = twins(Board, BOARD_INPUT())
    const rep: any = createContainer(Board, { hydration: copyOf(t.a.getHydration()), origin: 'r', alwaysEmit: true } as any)
    expect(rep.lastBatch).toBeUndefined()
    t.a.transaction((r: any) => { r.name = 'z' })
    rep.applyBatch(copyOf(t.a.lastBatch))
    expect(rep.batchId).toBe(1)
    expect(rep.lastBatch).toBeUndefined()
  })
})

const Person = model('Person', { name: str })
const Team = model('Team', {
  people: list(Person),
  lead: reference(Person, { onDelete: 'nullify' }),
  counter: custom('Counter', Counter as any),
})
const TEAM_INPUT = (): any => ({
  people: [{ name: 'ann' }, { name: 'bob' }, { name: 'cyd' }],
  counter: { $custom: 'Counter', state: { n: 0 } },
})

describe('alwaysEmit: references and custom', () => {
  it('a reference set, its target removed (nullify), a custom signal: same batches as the subscriber', () => {
    const t = twins(Team, TEAM_INPUT())
    expect(both(t, root => { root.lead = root.people.at(1) })).toBe('ok')
    expect(both(t, root => { root.counter.set(3) })).toBe('ok')
    expect(t.a.lastBatch.patches).toEqual([{ op: 'replace', path: '/counter', value: { $custom: 'Counter', state: { n: 3 } } }])
    expect(both(t, root => { root.counter.set(7); root.counter.set(3) })).toBe('ok') // net-empty
    expect(both(t, root => { root.people.splice(1, 1) })).toBe('ok')
    expect(t.a.lastBatch.patches.some((p: any) => p.op === 'replace' && p.path === '/lead' && p.value === null)).toBe(true)
    expect(both(t, root => { root.lead = root.people.at(0); root.people.shift() })).toBe('ok')
    expect(t.a.batchId).toBe(4)
  })

  it('a custom signal outside a step (implicit root step) also builds the batch', () => {
    const t = twins(Team, TEAM_INPUT())
    t.a.root.counter.set(2)
    t.b.root.counter.set(2)
    expect(t.a.batchId).toBe(1)
    expect(t.a.lastBatch).toEqual(t.got[0])
  })
})

describe('alwaysEmit: the batch replays and ids agree', () => {
  it('lastBatch, step after step, replays on a replica hydrated before the first step', () => {
    const t = twins(Board, BOARD_INPUT(), true)
    const replica = replicaOf(Board, t.a)
    const steps: Array<(root: any, c: any) => void> = [
      (root, c) => { root.todos.push(newTodo(c, 'n')); root.name = 'one' },
      root => { root.todos.reverse() },
      root => { root.tags.sort((x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0)) },
      root => { root.todos.move(0, 2) },
      root => { root.pinned = root.todos.at(1) },
      root => { root.todos.splice(0, 2) },
      (root, c) => { root.byKey.set('a/b', newTodo(c, 'slash')); root.scores.set('x~y', 2) },
    ]
    for (const s of steps) {
      expect(both(t, s)).toBe('ok')
      feed(replica, t.a.lastBatch)
      expect(replica.getSnapshot()).toEqual(t.a.getSnapshot())
      expect(replica.batchId).toBe(t.a.batchId)
    }
    expect(replica.getSnapshot()).toEqual(t.b.getSnapshot())
  })

  it('lastBatch.id equals batchId after every batch, and ids (minted by the step) are the same as the twin', () => {
    const t = twins(Board, BOARD_INPUT())
    for (let i = 0; i < 3; i++) {
      expect(both(t, (root, c) => { root.todos.push(newTodo(c, `x${i}`)) })).toBe('ok')
      expect(t.a.lastBatch.id).toBe(t.a.batchId)
      expect(t.a.lastBatch.origin).toBe('o')
    }
    expect(fingerprint(wireOf(t.a))).toBe(fingerprint(wireOf(t.b)))
  })
})

describe('alwaysEmit with a subscriber', () => {
  it('the subscriber receives the same object as lastBatch, with and without inverse', () => {
    for (const inverse of [false, true]) {
      const a: any = createContainer(Board, { input: BOARD_INPUT(), origin: 'o', inverse, alwaysEmit: true } as any)
      const seen: any[] = []
      a.subscribe((x: any) => { seen.push(x); expect(a.lastBatch).toBe(x) })
      a.transaction((r: any) => { r.name = 'one' })
      a.transaction((r: any) => { r.todos.reverse() })
      expect(outcome(() => a.transaction(() => { throw new Error('refused') }))).toBe('error:refused')
      expect(seen).toHaveLength(2)
      expect(a.lastBatch).toBe(seen[1])
      expect(a.lastBatch).not.toBe(seen[0])
    }
  })

  it('two subscribers receive the same object, which is lastBatch', () => {
    const a: any = createContainer(Board, { input: BOARD_INPUT(), origin: 'o', alwaysEmit: true } as any)
    const s1: any[] = []
    const s2: any[] = []
    a.subscribe((x: any) => s1.push(x))
    a.subscribe((x: any) => s2.push(x))
    a.transaction((r: any) => { r.name = 'one' })
    expect(s1[0]).toBe(s2[0])
    expect(a.lastBatch).toBe(s1[0])
  })

  it('subscribing and unsubscribing changes nothing: lastBatch keeps following the steps', () => {
    const a: any = createContainer(Board, { input: BOARD_INPUT(), origin: 'o', alwaysEmit: true } as any)
    a.transaction((r: any) => { r.name = 'one' })
    const off = a.subscribe(() => undefined)
    a.transaction((r: any) => { r.name = 'two' })
    off()
    a.transaction((r: any) => { r.name = 'three' })
    expect(a.lastBatch.id).toBe(3)
    expect(a.lastBatch.patches).toEqual([{ op: 'replace', path: '/name', value: 'three' }])
  })
})

describe('without the option: current behaviour unchanged', () => {
  it('lastBatch is always undefined, with or without a subscriber, and numbers go on', () => {
    const c: any = createContainer(Board, { input: BOARD_INPUT(), origin: 'o' })
    expect(c.lastBatch).toBeUndefined()
    c.transaction((r: any) => { r.name = 'one' })
    expect(c.batchId).toBe(1)
    expect(c.lastBatch).toBeUndefined()
    const got: any[] = []
    const off = c.subscribe((x: any) => got.push(x))
    c.transaction((r: any) => { r.name = 'two' })
    expect(got).toHaveLength(1)
    expect(c.lastBatch).toBeUndefined()
    off()
    c.transaction((r: any) => { r.name = 'three' })
    expect(c.batchId).toBe(3)
    expect(c.lastBatch).toBeUndefined()
  })

  it('alwaysEmit: false is the same as no option', () => {
    const c: any = createContainer(Board, { input: BOARD_INPUT(), origin: 'o', alwaysEmit: false } as any)
    c.transaction((r: any) => { r.name = 'one' })
    expect(c.batchId).toBe(1)
    expect(c.lastBatch).toBeUndefined()
  })

  it('a late subscriber still gets the right number and a complete batch, and lastBatch stays undefined', () => {
    const c: any = createContainer(Board, { input: BOARD_INPUT(), origin: 'o' })
    c.transaction((r: any) => { r.name = 'one' })
    const got: any[] = []
    c.subscribe((x: any) => got.push(x))
    c.transaction((r: any) => { r.name = 'two' })
    expect(got[0].id).toBe(2)
    expect(got[0].patches).toEqual([{ op: 'replace', path: '/name', value: 'two' }])
    expect(c.lastBatch).toBeUndefined()
  })
})
