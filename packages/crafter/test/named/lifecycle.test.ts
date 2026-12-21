/** Attach, detach, move, death at commit, and the collection APIs (spec/API.md sections 4 and 5). */
import { createContainer, idOf, isAlive, list, model, nullable, set, str } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import {
  Board, boardRig, boardTable, expectBatchReplays, expectCode, expectSameIdentities, feed, idsOf, Pair, replicaOf,
  rigOf, Todo, todo, Tree, wireOf,
} from './fixtures'

describe('death at commit', () => {
  it('an element removed for good is alive during the step and dead after the commit; reads and writes throw', () => {
    const { c, root } = boardRig()
    const t = root.todos.at(1)
    let aliveInside = false
    c.transaction(() => {
      root.todos.splice(1, 1)
      aliveInside = isAlive(t)
      expect(t.title).toBe('t1') // still readable before the commit
    })
    expect(aliveInside).toBe(true)
    expect(isAlive(t)).toBe(false)
    expectCode(() => t.title, 'DEAD_INSTANCE')
    expectCode(() => idOf(t), 'DEAD_INSTANCE')
    expectCode(() => c.transaction(() => { t.title = 'x' }), 'DEAD_INSTANCE')
  })

  it('the whole subtree dies with its root', () => {
    const rig = rigOf(Tree, { name: 'root', kids: [{ name: 'a', kids: [{ name: 'a1' }] }, { name: 'b' }] })
    const a = rig.root.kids.at(0)
    const a1 = a.kids.at(0)
    rig.c.transaction(() => { rig.root.kids.shift() })
    expect(isAlive(a)).toBe(false)
    expect(isAlive(a1)).toBe(false)
    expectCode(() => a1.name, 'DEAD_INSTANCE')
    expectCode(() => a1.kids.length, 'DEAD_INSTANCE')
  })

  it('an element replaced by a created instance of equal content: the old one dies, the instance has a new id, patches are remove then add', () => {
    const { c, root, batches } = boardRig()
    const old = root.todos.at(0)
    const oldId = idOf(old)
    c.transaction(() => { root.todos.set(0, c.create(Todo, c.getSnapshot().todos[0])) })
    const copy = root.todos.at(0)
    expect(copy).not.toBe(old)
    expect(idOf(copy)).not.toBe(oldId)
    expect(isAlive(old)).toBe(false)
    expect(batches[0].patches.map((p: any) => p.op)).toEqual(['remove', 'add'])
  })

  it('a created instance that is never attached is dead after the commit and produces no batch', () => {
    const { c, batches } = boardRig()
    let ghost: any
    c.transaction(() => { ghost = c.create(Todo, todo('ghost')) })
    expect(isAlive(ghost)).toBe(false)
    expect(batches).toHaveLength(0)
  })

  it('removed and re-inserted in the same step is a move: same instance, still alive, no add, no remove', () => {
    const { c, root, batches } = boardRig()
    const t = root.todos.at(0)
    const id = idOf(t)
    c.transaction(() => {
      const removed = root.todos.shift()
      root.archive.push(removed)
    })
    expect(isAlive(t)).toBe(true)
    expect(idOf(t)).toBe(id)
    expect(root.archive.at(1)).toBe(t)
    const ops = batches[0].patches.map((p: any) => p.op)
    expect(ops).not.toContain('add')
    expect(ops).not.toContain('remove')
    expect(ops).toContain('move')
    expect(batches[0].patches).toHaveLength(2) // to the limbo and back, nothing else
  })

  it('a refused step that removed an element leaves it alive', () => {
    const { c, root } = boardRig()
    const t = root.todos.at(2)
    expect(() => c.transaction(() => { root.todos.pop(); throw new Error('x') })).toThrow()
    expect(isAlive(t)).toBe(true)
    expect(root.todos.at(2)).toBe(t)
  })
})

describe('moves keep the instance', () => {
  it('between two lists: same instance, same id, children and values kept; the old list is shorter', () => {
    const rig = rigOf(Tree, { name: 'root', kids: [{ name: 'a', kids: [{ name: 'a1' }] }, { name: 'b' }] })
    const a = rig.root.kids.at(0)
    const a1 = a.kids.at(0)
    const bId = idOf(rig.root.kids.at(1))
    const before = wireOf(rig.c)
    rig.c.transaction(() => { rig.root.kids.at(1).kids.push(rig.root.kids.at(0)) })
    expect(rig.root.kids.length).toBe(1)
    expect(rig.root.kids.at(0).name).toBe('b')
    expect(idOf(rig.root.kids.at(0))).toBe(bId)
    expect(rig.root.kids.at(0).kids.at(0)).toBe(a)
    expect(a.kids.at(0)).toBe(a1)
    expect(isAlive(a)).toBe(true)
    expect(isAlive(a1)).toBe(true)
    expectBatchReplays(before, wireOf(rig.c), rig.batches[0].patches)
    expect(rig.batches[0].patches.some((p: any) => p.op === 'add' || p.op === 'remove')).toBe(false)
  })

  it('a node moved to another list keeps its observers; they wake on later writes, not on the move', () => {
    const { c, root } = boardRig()
    const t = root.todos.at(0)
    let runs = 0
    c.autorun(() => { runs++; void t.title })
    expect(runs).toBe(1)
    c.transaction(() => { root.archive.push(root.todos.shift()) })
    expect(runs).toBe(1)
    c.transaction(() => { t.title = 'renamed' })
    expect(runs).toBe(2)
    c.transaction(() => { root.archive.push(root.archive.shift()) })
    c.transaction(() => { root.archive.move(0, 1) })
    expect(runs).toBe(2)
  })

  it('list.set with an instance of another list moves it and shrinks the source', () => {
    const { c, root } = boardRig()
    const old = root.archive.at(0)
    const mover = root.todos.at(2)
    c.transaction(() => { root.archive.set(0, mover) })
    expect(root.archive.at(0)).toBe(mover)
    expect(root.todos.length).toBe(2)
    expect(isAlive(old)).toBe(false)
    expect(isAlive(mover)).toBe(true)
  })

  describe('set(i, x) with x taken from the same list is a move (plan Q3: list[0] = list[2])', () => {
    const four = (): any => {
      const rig = boardRig({ inverse: true })
      rig.c.transaction(() => { rig.root.todos.push(rig.c.create(Todo, todo('t3'))) })
      rig.batches.length = 0
      return rig
    }
    const titles = (root: any): string[] => root.todos.toArray().map((t: any) => t.title)

    it('from a later slot: the occupant dies, the source slot disappears, x ends at index i', () => {
      const { c, root, batches } = four()
      const [a, b, , d] = root.todos.toArray()
      const before = wireOf(c)
      c.transaction(() => { root.todos.set(0, root.todos.at(3)) })
      expect(titles(root)).toEqual(['t3', 't1', 't2'])
      expect(root.todos.at(0)).toBe(d)
      expect(root.todos.at(1)).toBe(b)
      expect(isAlive(a)).toBe(false)
      expect(isAlive(d)).toBe(true)
      expect(root.todos.length).toBe(3)
      expectBatchReplays(before, wireOf(c), batches[0].patches)
      expect(batches[0].patches.some((p: any) => p.op === 'add')).toBe(false) // the moved node is not re-added
    })

    it('from an earlier slot: x ends at index i - 1', () => {
      const { c, root, batches } = four()
      const [a, b, c2, d] = root.todos.toArray()
      const before = wireOf(c)
      c.transaction(() => { root.todos.set(3, root.todos.at(0)) })
      expect(root.todos.length).toBe(3)
      expect(root.todos.at(0)).toBe(b)
      expect(root.todos.at(1)).toBe(c2)
      expect(root.todos.at(2)).toBe(a)
      expect(isAlive(d)).toBe(false)
      expect(isAlive(a)).toBe(true)
      expectBatchReplays(before, wireOf(c), batches[0].patches)
    })

    it('the list of the plan example: list[0] = list[2] on [a, b, c] gives [c, b]', () => {
      const { c, root } = boardRig()
      const [a, b, c2] = root.todos.toArray()
      c.transaction(() => { root.todos.set(0, root.todos.at(2)) })
      expect(root.todos.length).toBe(2)
      expect(root.todos.at(0)).toBe(c2)
      expect(root.todos.at(1)).toBe(b)
      expect(isAlive(a)).toBe(false)
    })

    it('set(i, at(i)) is no change: no batch, nothing dies', () => {
      const { c, root, batches } = four()
      const second = root.todos.at(1)
      c.transaction(() => { root.todos.set(1, root.todos.at(1)) })
      expect(batches).toHaveLength(0)
      expect(isAlive(second)).toBe(true)
      expect(root.todos.length).toBe(4)
    })

    it('the replica keeps the identity of the moved node and sees the occupant die', () => {
      const rig = four()
      const replica = replicaOf(Board, rig.c)
      const before = boardTable(replica.root)
      rig.c.transaction(() => { rig.root.todos.set(1, rig.root.todos.at(3)) })
      feed(replica, rig.batches[0])
      expectSameIdentities(before, boardTable(replica.root))
      expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
    })

    it('the inverse gives the previous list back, ids and order included', () => {
      const { c, root, batches } = four()
      const before = wireOf(c)
      c.transaction(() => { root.todos.set(0, root.todos.at(3)) })
      expect(fingerprint(applyPatches(wireOf(c), batches[0].inverse))).toBe(fingerprint(before))
    })
  })

  it('a move between a list, a nullable field and a map keeps the instance', () => {
    const { c, root } = boardRig()
    const t = root.todos.at(0)
    c.transaction(() => { root.pinned = t })
    expect(root.pinned).toBe(t)
    expect(root.todos.length).toBe(2)
    c.transaction(() => { root.byKey.set('k', root.pinned) })
    expect(root.pinned).toBeNull()
    expect(root.byKey.get('k')).toBe(t)
    c.transaction(() => { root.todos.insert(1, root.byKey.get('k')) })
    expect(root.byKey.size).toBe(0)
    expect(root.todos.at(1)).toBe(t)
    expect(isAlive(t)).toBe(true)
  })

  it('assigning an instance held by a nullable field to another nullable field empties the first', () => {
    const Holder = model('Holder', { left: nullable(Todo), right: nullable(Todo) })
    const c: any = createContainer(Holder, { input: { left: todo('l') } as any })
    const l = c.root.left
    c.transaction(() => { c.root.right = c.root.left })
    expect(c.root.left).toBeNull()
    expect(c.root.right).toBe(l)
    expect(isAlive(l)).toBe(true)
  })
})

describe('required slots and moves', () => {
  const mk = (): any => rigOf(Pair, { a: todo('A'), b: todo('B') })

  it('moving the content of a required field away without refilling it is refused: REQUIRED_SLOT_VACATED, state intact', () => {
    const rig = mk()
    const a = rig.root.a
    const b = rig.root.b
    expectCode(() => rig.c.transaction(() => { rig.root.b = rig.root.a }), 'REQUIRED_SLOT_VACATED')
    expect(rig.root.a).toBe(a)
    expect(rig.root.b).toBe(b)
    expect(isAlive(b)).toBe(true)
    expect(rig.batches).toHaveLength(0)
  })

  it('a swap through a temporary is accepted: both slots filled at the end, same two instances', () => {
    const rig = mk()
    const a = rig.root.a
    const b = rig.root.b
    rig.c.transaction(() => {
      const t = rig.root.a
      rig.root.a = rig.root.b
      rig.root.b = t
    })
    expect(rig.root.a).toBe(b)
    expect(rig.root.b).toBe(a)
    expect(isAlive(a)).toBe(true)
    expect(isAlive(b)).toBe(true)
    expect(rig.batches[0].patches.every((p: any) => p.op === 'move')).toBe(true)
  })

  it('replacing the content of a required field with a new node kills the old one', () => {
    const rig = mk()
    const a = rig.root.a
    rig.c.transaction(() => { rig.root.a = rig.c.create(Todo, todo('A2')) })
    expect(isAlive(a)).toBe(false)
    expect(rig.root.a.title).toBe('A2')
    expect(rig.batches[0].patches.map((p: any) => p.op)).toEqual(['replace']) // choice 62: one replace for a node replaced in a model field
  })

  it('null is not accepted in a required node field', () => {
    const rig = mk()
    expectCode(() => rig.c.transaction(() => { rig.root.a = null }), 'INVALID_VALUE')
  })
})

describe('structure errors', () => {
  it('CYCLE: moving a node into its own subtree', () => {
    const rig = rigOf(Tree, { name: 'root', kids: [{ name: 'a', kids: [{ name: 'a1' }] }] })
    const a = rig.root.kids.at(0)
    const a1 = a.kids.at(0)
    expectCode(() => rig.c.transaction(() => { a1.kids.push(a) }), 'CYCLE')
    expect(rig.root.kids.at(0)).toBe(a)
    expect(a.kids.at(0)).toBe(a1)
  })

  it('ALREADY_IN_LIST: push, unshift, insert and splice of an instance the same list already holds (set is a move)', () => {
    const { c, root } = boardRig()
    const first = root.todos.at(0)
    expectCode(() => c.transaction(() => { root.todos.push(first) }), 'ALREADY_IN_LIST')
    expectCode(() => c.transaction(() => { root.todos.unshift(root.todos.at(1)) }), 'ALREADY_IN_LIST')
    expectCode(() => c.transaction(() => { root.todos.insert(2, first) }), 'ALREADY_IN_LIST')
    expectCode(() => c.transaction(() => { root.todos.splice(1, 0, first) }), 'ALREADY_IN_LIST')
    expect(root.todos.length).toBe(3)
    expect(root.todos.at(0)).toBe(first)
  })

  it('CROSS_CONTAINER_MOVE: an instance of another container cannot be attached', () => {
    const one = boardRig()
    const two = boardRig()
    expectCode(() => one.c.transaction(() => { one.root.archive.push(two.root.todos.at(0)) }), 'CROSS_CONTAINER_MOVE')
    expect(two.root.todos.length).toBe(3)
  })

  it('SCHEMA_ERROR: reserved prop name, bad list item type, object in a set', () => {
    // the error may be raised by model() or by createContainer(): both are inside the callback
    expectCode(() => createContainer(model('Bad1', { $x: str } as any) as any), 'SCHEMA_ERROR')
    expectCode(() => createContainer(model('Bad2', { l: list(list(str) as any) }) as any), 'SCHEMA_ERROR')
    expectCode(() => createContainer(model('Bad3', { s: set(Todo as any) }) as any), 'SCHEMA_ERROR')
  })
})

describe('list API', () => {
  const rigWithTags = (): any => {
    const rig = boardRig()
    rig.c.transaction(() => { rig.root.tags.clear(); rig.root.tags.push('a', 'b', 'c', 'd') })
    return rig
  }

  it('push, pop, shift, unshift, insert, at, indexOf, length, iteration', () => {
    const { c, root } = rigWithTags()
    const t = root.tags
    expect(t.length).toBe(4)
    expect(t.at(0)).toBe('a')
    expect(t.at(4)).toBeUndefined()
    expect(t.indexOf('c')).toBe(2)
    expect(t.indexOf('zz')).toBe(-1)
    c.transaction(() => {
      expect(t.push('e', 'f')).toBe(6)
      expect(t.pop()).toBe('f')
      expect(t.shift()).toBe('a')
      expect(t.unshift('x', 'y')).toBe(6)
      t.insert(2, 'm')
    })
    expect(t.toArray()).toEqual(['x', 'y', 'm', 'b', 'c', 'd', 'e'])
    expect(Array.from(t)).toEqual(t.toArray())
  })

  it('splice, move, swap, set, clear', () => {
    const { c, root } = rigWithTags()
    const t = root.tags
    c.transaction(() => { expect(t.splice(1, 2, 'p', 'q', 'r')).toEqual(['b', 'c']) })
    expect(t.toArray()).toEqual(['a', 'p', 'q', 'r', 'd'])
    c.transaction(() => { t.move(0, 3) })
    expect(t.toArray()).toEqual(['p', 'q', 'r', 'a', 'd'])
    c.transaction(() => { t.swap(0, 4) })
    expect(t.toArray()).toEqual(['d', 'q', 'r', 'a', 'p'])
    c.transaction(() => { t.set(2, 'Z') })
    expect(t.toArray()).toEqual(['d', 'q', 'Z', 'a', 'p'])
    c.transaction(() => { t.clear() })
    expect(t.length).toBe(0)
  })

  it('out of range indexes throw INVALID_VALUE and doom nothing when not swallowed', () => {
    const { c, root } = rigWithTags()
    expectCode(() => c.transaction(() => { root.tags.set(9, 'x') }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.tags.insert(9, 'x') }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.tags.move(0, 9) }), 'INVALID_VALUE')
    expect(root.tags.length).toBe(4)
  })
})

describe('map and set API', () => {
  it('Map: get, set, has, delete, size, order; delete then set puts the key at the end', () => {
    const { c, root } = boardRig()
    c.transaction(() => { root.scores.set('a', 1); root.scores.set('b', 2); root.scores.set('c', 3) })
    expect(Array.from(root.scores.keys())).toEqual(['a', 'b', 'c'])
    expect(root.scores.get('b')).toBe(2)
    expect(root.scores.has('z')).toBe(false)
    c.transaction(() => { root.scores.delete('a'); root.scores.set('a', 9) })
    expect(Array.from(root.scores.entries())).toEqual([['b', 2], ['c', 3], ['a', 9]])
    c.transaction(() => { root.scores.set('b', 5) })
    expect(Array.from(root.scores.keys())).toEqual(['b', 'c', 'a'])
    expect(root.scores.size).toBe(3)
  })

  it('Map of models: replacing a key kills the old model, moving it between keys keeps it', () => {
    const { c, root } = boardRig()
    c.transaction(() => { root.byKey.set('x', c.create(Todo, todo('X'))) })
    const x = root.byKey.get('x')
    c.transaction(() => { root.byKey.set('y', root.byKey.get('x')) })
    expect(root.byKey.has('x')).toBe(false)
    expect(root.byKey.get('y')).toBe(x)
    const y = c.transaction(() => { const old = root.byKey.get('y'); root.byKey.set('y', c.create(Todo, todo('Y2'))); return old })
    expect(isAlive(y)).toBe(false)
    expect(root.byKey.get('y').title).toBe('Y2')
  })

  it('Set: add, has, delete, size, insertion order; an object is refused with INVALID_VALUE', () => {
    const { c, root } = boardRig()
    c.transaction(() => { root.labels.add('b'); root.labels.add('a'); root.labels.add('b') })
    expect(Array.from(root.labels)).toEqual(['b', 'a'])
    expect(root.labels.size).toBe(2)
    expect(root.labels.has('a')).toBe(true)
    c.transaction(() => { root.labels.delete('b') })
    expect(Array.from(root.labels)).toEqual(['a'])
    expectCode(() => c.transaction(() => { root.labels.add({} as any) }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.labels.add(1 as any) }), 'INVALID_VALUE')
  })

  it('ids of list elements are stable: after other elements change, an element keeps its id and path', () => {
    const { c, root, batches } = boardRig()
    const ids = idsOf(root.todos)
    c.transaction(() => { root.todos.shift(); root.todos.push(c.create(Todo, todo('new'))) })
    expect(idsOf(root.todos).slice(0, 2)).toEqual([ids[1], ids[2]])
    c.transaction(() => { root.todos.at(0).title = 'edited' })
    expect(batches[1].patches).toEqual([{ op: 'replace', path: `/todos/${ids[1]}/title`, value: 'edited' }])
  })
})
