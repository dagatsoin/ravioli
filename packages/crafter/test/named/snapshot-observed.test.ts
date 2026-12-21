/**
 * `getSnapshot()` read inside an autorun or a computed (spec/API.md section 5, "Snapshots read inside an observer",
 * choice 31): the observer subscribes to the whole subtree it reads (every slot, every length, every order, every
 * collection value) and to nothing else. A refused step never wakes it.
 */
import { getSnapshot } from '../../src'
import { boardRig, Todo, todo } from './fixtures'

/** An autorun that reads the snapshot of `node()` and records each one. */
function watch(c: any, node: () => any): { seen: any[] } {
  const seen: any[] = []
  c.autorun(() => { seen.push(node().getSnapshot ? node().getSnapshot() : getSnapshot(node())) })
  return { seen }
}

describe('getSnapshot in an autorun: woken by any change of the subtree it read', () => {
  const writes: Array<[string, (c: any, root: any) => void]> = [
    ['a leaf of the root', (_c, root) => { root.name = 'renamed' }],
    ['a leaf of an element of a list of models', (_c, root) => { root.todos.at(0).title = 'T0' }],
    ['a boolean leaf of an element', (_c, root) => { root.todos.at(1).done = true }],
    ['a list length (push of a primitive)', (_c, root) => { root.tags.push('z') }],
    ['a list length (pop)', (_c, root) => { root.tags.pop() }],
    ['a list length (push of a model)', (c, root) => { root.todos.push(c.create(Todo, todo('new'))) }],
    ['the order of a list of models (swap)', (_c, root) => { root.todos.swap(0, 2) }],
    ['the order of a list of models (move)', (_c, root) => { root.todos.move(0, 2) }],
    ['the order of a list of primitives (swap)', (_c, root) => { root.tags.swap(0, 1) }],
    ['a primitive replaced in place in a list', (_c, root) => { root.tags.set(0, 'other') }],
    ['a value of a map of primitives', (_c, root) => { root.scores.set('k', 1) }],
    ['a member added to a set', (_c, root) => { root.labels.add('l') }],
    ['an element put in a map of models', (c, root) => { root.byKey.set('a', c.create(Todo, todo('m'))) }],
    ['a nullable node field set', (c, root) => { root.pinned = c.create(Todo, todo('p')) }],
    ['the other list of models', (c, root) => { root.archive.push(c.create(Todo, todo('z'))) }],
  ]

  it.each(writes)('root snapshot: %s', (_label, write) => {
    const { c, root } = boardRig()
    const { seen } = watch(c, () => c)
    expect(seen).toHaveLength(1)
    c.transaction(() => write(c, root))
    expect(seen).toHaveLength(2)
    expect(seen[1]).toEqual(c.getSnapshot())
    expect(seen[1]).not.toEqual(seen[0])
  })

  it('a deleted map entry and a removed set member wake it too', () => {
    const { c, root } = boardRig()
    c.transaction(() => { root.scores.set('k', 1); root.labels.add('l') })
    const { seen } = watch(c, () => c)
    c.transaction(() => { root.scores.delete('k') })
    expect(seen).toHaveLength(2)
    c.transaction(() => { root.labels.delete('l') })
    expect(seen).toHaveLength(3)
  })

  it('a node snapshot: woken by the leaves, the lengths and the order inside that node', () => {
    const { c, root } = boardRig()
    const { seen } = watch(c, () => root.todos)
    expect(seen[0].map((t: any) => t.title)).toEqual(['t0', 't1', 't2'])
    c.transaction(() => { root.todos.at(2).title = 'deep' })
    expect(seen).toHaveLength(2)
    c.transaction(() => { root.todos.swap(0, 1) })
    expect(seen).toHaveLength(3)
    c.transaction(() => { root.todos.pop() })
    expect(seen).toHaveLength(4)
    expect(seen[3].map((t: any) => t.title)).toEqual(['t1', 't0'])
  })

  it('one commit with several writes under the node runs it once, with the final snapshot', () => {
    const { c, root } = boardRig()
    const { seen } = watch(c, () => c)
    c.transaction(() => { root.name = 'a'; root.tags.push('t'); root.todos.at(0).done = true; root.name = 'b' })
    expect(seen).toHaveLength(2)
    expect(seen[1].name).toBe('b')
    expect(seen[1].tags).toEqual(['x', 'y', 't'])
  })
})

describe('getSnapshot in an autorun: not woken by what it did not read', () => {
  it('a write outside the node it snapshotted does not run it', () => {
    const { c, root } = boardRig()
    const { seen } = watch(c, () => root.todos)
    c.transaction(() => { root.name = 'elsewhere' })
    c.transaction(() => { root.tags.push('t'); root.scores.set('k', 1); root.labels.add('l') })
    c.transaction(() => { root.archive.at(0).title = 'also elsewhere' })
    c.transaction(() => { root.archive.push(c.create(Todo, todo('z'))) })
    expect(seen).toHaveLength(1)
  })

  it('a snapshot of one element is not woken by its siblings', () => {
    const { c, root } = boardRig()
    const first = root.todos.at(0)
    const { seen } = watch(c, () => first)
    c.transaction(() => { root.todos.at(1).title = 'sibling'; root.todos.at(2).done = true })
    expect(seen).toHaveLength(1)
    c.transaction(() => { first.title = 'mine' })
    expect(seen).toHaveLength(2)
    expect(seen[1]).toEqual({ title: 'mine', done: false })
  })

  it('a write that ends on the net same value does not run it', () => {
    const { c, root } = boardRig()
    const { seen } = watch(c, () => c)
    c.transaction(() => { root.name = 'tmp'; root.name = 'b' })
    c.transaction(() => { root.name = 'b'; root.tags.push('t'); root.tags.pop() })
    c.transaction(() => { root.todos.swap(0, 1); root.todos.swap(0, 1) })
    expect(seen).toHaveLength(1)
  })

  it('a step that writes nothing, and a step that only reads the snapshot, do not run it', () => {
    const { c, root } = boardRig()
    const { seen } = watch(c, () => c)
    c.transaction(() => { void root.name })
    c.transaction(() => { void c.getSnapshot() })
    expect(seen).toHaveLength(1)
  })
})

describe('getSnapshot in an autorun: refused steps', () => {
  it('a refused step never runs it, and the next accepted write does', () => {
    const { c, root } = boardRig()
    const { seen } = watch(c, () => c)
    expect(() => c.transaction(() => { root.name = 'x'; root.tags.push('t'); root.todos.swap(0, 1); throw new Error('refused') })).toThrow()
    expect(seen).toHaveLength(1)
    expect(c.getSnapshot().name).toBe('b')
    c.transaction(() => { root.name = 'ok' })
    expect(seen).toHaveLength(2)
    expect(seen[1].name).toBe('ok')
    expect(seen[1].tags).toEqual(['x', 'y'])
  })

  it('a failed nested transaction caught by the root: the autorun runs once, on the net change', () => {
    const { c, root } = boardRig()
    const { seen } = watch(c, () => c)
    expect(() => c.transaction(() => {
      root.name = 'kept'
      try { c.transaction(() => { root.tags.push('lost'); throw new Error('inner') }) } catch (e) { /* caught */ }
    })).not.toThrow()
    expect(seen).toHaveLength(2)
    expect(seen[1].name).toBe('kept')
    expect(seen[1].tags).toEqual(['x', 'y'])
  })

  it('the snapshot read inside a step shows the step state, and the autorun runs only after the commit', () => {
    const { c, root } = boardRig()
    const { seen } = watch(c, () => c)
    c.transaction(() => {
      root.name = 'mid'
      expect(c.getSnapshot().name).toBe('mid')
      expect(seen).toHaveLength(1)
    })
    expect(seen).toHaveLength(2)
  })
})

describe('getSnapshot in a computed', () => {
  it('re-runs at the next get after any change under the node, and not after a write elsewhere', () => {
    const { c, root } = boardRig()
    let runs = 0
    const comp = c.computed(() => { runs++; return JSON.stringify(root.todos.getSnapshot ? root.todos.getSnapshot() : getSnapshot(root.todos)) })
    const first = comp.get()
    expect(comp.get()).toBe(first)
    expect(runs).toBe(1)
    c.transaction(() => { root.name = 'elsewhere'; root.tags.push('t') })
    expect(comp.get()).toBe(first)
    expect(runs).toBe(1)
    c.transaction(() => { root.todos.at(1).title = 'deep' })
    expect(comp.get()).not.toBe(first)
    expect(runs).toBe(2)
    c.transaction(() => { root.todos.swap(0, 2) })
    expect(runs).toBe(2)
    comp.get()
    expect(runs).toBe(3)
    c.transaction(() => { root.todos.push(c.create(Todo, todo('n'))) })
    comp.get()
    expect(runs).toBe(4)
  })

  it('on the container snapshot: collections of every kind are sources', () => {
    const { c, root } = boardRig()
    let runs = 0
    const comp = c.computed(() => { runs++; return c.getSnapshot() })
    comp.get()
    c.transaction(() => { root.scores.set('k', 1) })
    comp.get()
    c.transaction(() => { root.labels.add('l') })
    comp.get()
    c.transaction(() => { root.tags.swap(0, 1) })
    comp.get()
    expect(runs).toBe(4)
  })

  it('an autorun reading such a computed runs once per commit that changed the snapshot, never on a refused step', () => {
    const { c, root } = boardRig()
    const comp = c.computed(() => c.getSnapshot())
    const seen: any[] = []
    c.autorun(() => { seen.push(comp.get()) })
    c.transaction(() => { root.todos.at(0).done = true })
    expect(seen).toHaveLength(2)
    expect(() => c.transaction(() => { root.name = 'x'; throw new Error('refused') })).toThrow()
    expect(seen).toHaveLength(2)
    expect(comp.get()).toEqual(seen[1])
  })

  it('a refused step gives the cache back: the next get does not re-run', () => {
    const { c, root } = boardRig()
    let runs = 0
    const comp = c.computed(() => { runs++; return c.getSnapshot() })
    comp.get()
    expect(() => c.transaction(() => { root.name = 'q'; comp.get(); throw new Error('refused') })).toThrow()
    expect(runs).toBe(2)
    expect(comp.get().name).toBe('b')
    expect(runs).toBe(2)
  })
})
