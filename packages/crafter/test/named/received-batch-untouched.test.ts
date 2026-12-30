/**
 * K1, read-only received batches (spec/K1-OPEN-HISTORY.md, g)): the guard that a mirror does not write into the batch it
 * receives, so that handing that very object to its listeners, typed read-only, is true at run time too. The test freezes
 * each batch deeply before the replica gets it (nothing in Crafter does): a write would throw. Green before and after the
 * types change.
 */
import { createContainer, createFreeContainer, createObservableContainer, frozen, list, model, num, str } from '../../src'

const Item = model('Item', { title: str, cfg: frozen<{ sizes: number[] }>({ sizes: [1] }) })
const Root = model('Root', { name: str, todos: list(Item), ranked: list(Item), nums: list(num) })

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const item = (title: string): any => ({ title, cfg: { sizes: [title.length] } })
const input = (): any => ({
  name: 'start',
  todos: [item('a'), item('bb')],
  ranked: [item('c'), item('dd'), item('eee')],
  nums: [1, 2, 3, 4, 5, 6, 7, 8],
})

function deepFreeze(value: any): void {
  if (value === null || typeof value !== 'object') return
  // the children too of an object that is frozen already
  for (const key of Object.keys(value)) deepFreeze(value[key])
  Object.freeze(value)
}

/** A container and every batch its listener received. */
function recorded(c: any): { c: any; batches: any[] } {
  const batches: any[] = []
  c.subscribe((b: any) => { batches.push(b) })
  return { c, batches }
}

/** Freezes each batch, gives it to `apply`, and checks that the listener of the replica got that object, unchanged. */
function handOver(batches: any[], apply: (b: any) => void, got: any[]): void {
  expect(batches.length).toBeGreaterThan(0)
  for (const batch of batches) {
    const json = JSON.stringify(batch)
    deepFreeze(batch)
    const before = got.length
    expect(() => apply(batch)).not.toThrow()
    expect(got).toHaveLength(before + 1)
    expect(got[before]).toBe(batch)
    expect(JSON.stringify(batch)).toBe(json)
  }
}

const source = (): { c: any; batches: any[] } =>
  recorded(createContainer(Root, { input: input(), origin: 's', inverse: true }))

function replicaOf(c: any): { c: any; batches: any[]; errors: unknown[] } {
  const errors: unknown[] = []
  const replica = createContainer(Root, {
    hydration: copy(c.getHydration()),
    origin: 'r',
    onError: (e: unknown) => { errors.push(e) },
  })
  return { ...recorded(replica), errors }
}

describe('a mirror does not write into a received batch', () => {
  it('a plain batch: replace, add of a node with a frozen field, remove, move, reorder', () => {
    const s = source()
    const r = replicaOf(s.c)

    s.c.transaction((root: any) => {
      root.name = 'changed'
      root.todos.splice(0, 1)
      root.todos.push(item('fresh'))
      root.ranked.move(0, 2)
      root.nums.reverse()
    })
    const ops = s.batches[0].patches.map((p: any) => p.op)
    for (const op of ['replace', 'add', 'remove', 'move', 'reorder']) expect(ops).toContain(op)

    handOver(s.batches, b => r.c.applyBatch(b), r.batches)
    expect(r.errors).toEqual([])
    expect(r.c.getSnapshot()).toEqual(s.c.getSnapshot())
  })

  it('a fork batch', () => {
    const s = source()
    const r = replicaOf(s.c)

    s.c.transaction((root: any) => { root.name = 'one' })
    s.c.transaction((root: any) => { root.todos.push(item('two')) })
    s.c.fork((root: any) => { root.todos.push(item('forked')); root.nums.reverse() }, { step: 1 })
    expect(s.batches[2].forkFrom).toBe(1)

    handOver(s.batches, b => r.c.applyBatch(b), r.batches)
    expect(r.errors).toEqual([])
    expect(r.c.getSnapshot()).toEqual(s.c.getSnapshot())
  })

  it('a replica that holds a step while the batch waits for its release', () => {
    const s = source()
    const r = replicaOf(s.c)

    // the held step of the replica is the first step of the source, so that the second one follows it
    s.c.transaction((root: any) => { root.name = 'one' })
    s.c.transaction((root: any) => { root.todos.push(item('two')); root.ranked.move(0, 2) })
    r.c.hold((root: any) => { root.name = 'one' })

    const batch = s.batches[1]
    const json = JSON.stringify(batch)
    deepFreeze(batch)
    expect(() => r.c.applyBatch(batch)).not.toThrow()
    expect(r.batches).toHaveLength(0)
    expect(() => r.c.held.release()).not.toThrow()

    expect(r.batches).toHaveLength(2)
    expect(r.batches[1]).toBe(batch)
    expect(JSON.stringify(batch)).toBe(json)
    expect(r.errors).toEqual([])
    expect(r.c.getSnapshot()).toEqual(s.c.getSnapshot())
  })

  it('an ObservableContainer', () => {
    const errors: unknown[] = []
    const s = recorded(createObservableContainer({ origin: 's', inverse: true }))
    const r = recorded(createObservableContainer({
      hydration: copy(s.c.getHydration()),
      origin: 'r',
      onError: (e: unknown) => { errors.push(e) },
    }))

    const o: any = s.c.observable({ name: 'a', nums: [1, 2, 3, 4, 5, 6, 7, 8], child: { n: 1 } })
    s.c.transaction(() => {
      o.name = 'b'
      o.nums.reverse()
      o.child = { n: 2 }
    })

    handOver(s.batches, b => r.c.applyBatch(b), r.batches)
    expect(errors).toEqual([])
    expect(r.c.getSnapshot()).toEqual(s.c.getSnapshot())
  })

  it('a FreeOwner', () => {
    const errors: unknown[] = []
    const owner = createFreeContainer<any>({
      input: { title: 'a', rows: [{ $id: 'x', v: 1 }, { $id: 'y', v: 2 }] },
      origin: 's',
      inverse: true,
    })
    const s = recorded(owner.container)
    const replica = createFreeContainer<any>({
      hydration: copy(s.c.getHydration()),
      origin: 'r',
      onError: (e: unknown) => { errors.push(e) },
    })
    const r = recorded(replica.container)

    owner.reconcile({ title: 'b', rows: [{ $id: 'y', v: 2 }, { $id: 'x', v: 3 }, { $id: 'z', v: 4 }], extra: { deep: [1] } })
    owner.reconcile({ title: 'b', rows: [{ $id: 'z', v: 4 }] })

    handOver(s.batches, b => replica.applyBatch(b), r.batches)
    expect(errors).toEqual([])
    expect(r.c.getSnapshot()).toEqual(s.c.getSnapshot())
  })
})
