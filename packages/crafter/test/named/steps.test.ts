/** Steps, batches, hydration and replicas: the named rules of spec/API.md sections 3, 4, 6 and 7. */
import { createContainer, CrafterError, getSnapshot, idOf, isAlive } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import {
  Board, boardRig, boardTable, byPath, copyOf, expectBatchReplays, expectCode, expectSameIdentities, feed, idsOf,
  replicaOf, Todo, todo, wireOf,
} from './fixtures'

describe('writes and reads', () => {
  it('a write outside a step throws WRITE_OUTSIDE_STEP, a read is always allowed', () => {
    const { root } = boardRig()
    expect(root.name).toBe('b')
    expectCode(() => { root.name = 'x' }, 'WRITE_OUTSIDE_STEP')
    expectCode(() => root.todos.push({}), 'WRITE_OUTSIDE_STEP')
    expect(root.name).toBe('b')
  })

  it('create outside a step throws WRITE_OUTSIDE_STEP', () => {
    const { c } = boardRig()
    expectCode(() => c.create(Board, { name: 'z' }), 'WRITE_OUTSIDE_STEP')
  })

  it('a wrong runtime value throws INVALID_VALUE (type, undefined, null in a non-nullable field)', () => {
    const { c, root } = boardRig()
    expectCode(() => c.transaction(() => { root.name = 5 }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.name = undefined }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.name = null }), 'INVALID_VALUE')
    expectCode(() => c.transaction(() => { root.pinned = undefined }), 'INVALID_VALUE')
    expect(root.name).toBe('b')
  })
})

describe('accepted steps and batches', () => {
  it('step returns what the function returns', () => {
    const { c } = boardRig()
    expect(c.transaction((r: any) => r.todos.length)).toBe(3)
  })

  it('a leaf write emits exactly one replace, numbered 1, with the container origin', () => {
    const { c, root, batches } = boardRig({ origin: 'p' })
    c.transaction(() => { root.name = 'renamed' })
    expect(batches).toHaveLength(1)
    expect(batches[0].id).toBe(1)
    expect(batches[0].origin).toBe('p')
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/name', value: 'renamed' }])
    expect(c.batchId).toBe(1)
    expect(getSnapshot(root).name).toBe('renamed')
  })

  it('push of a created item emits one add: path /todos/<id>, final wire with its id, after = previous last id', () => {
    const { c, root, batches } = boardRig()
    const lastId = idOf(root.todos.at(2))
    let created: any
    c.transaction((r: any) => {
      created = c.create(Todo, todo('t3'))
      r.todos.push(created)
    })
    const id = idOf(created)
    expect(batches[0].patches).toEqual([
      { op: 'add', path: `/todos/${id}`, value: { $id: id, title: 't3', done: false }, after: lastId },
    ])
    expect(root.todos.at(3)).toBe(created)
  })

  it('add then fill: one add carrying the final state, no replace after it', () => {
    const { c, root, batches } = boardRig()
    let created: any
    c.transaction((r: any) => {
      created = c.create(Todo, todo('draft'))
      r.todos.insert(0, created)
      created.title = 'final'
      created.done = true
    })
    const id = idOf(created)
    expect(batches[0].patches).toEqual([
      { op: 'add', path: `/todos/${id}`, value: { $id: id, title: 'final', done: true }, after: null },
    ])
  })

  it('removing an element emits a single remove at /todos/<id>; later neighbours are untouched', () => {
    const { c, root, batches } = boardRig()
    const ids = idsOf(root.todos)
    c.transaction((r: any) => { r.todos.splice(1, 1) })
    expect(batches[0].patches).toEqual([{ op: 'remove', path: `/todos/${ids[1]}` }])
    expect(idsOf(root.todos)).toEqual([ids[0], ids[2]])
  })

  it('a list of primitives: set replaces in place, same element id, patch replace', () => {
    const { c, root, batches } = boardRig()
    const wire = wireOf(c)
    const tagId = wire.tags.$list[1].$id
    c.transaction((r: any) => { r.tags.set(1, 'z') })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: `/tags/${tagId}`, value: 'z' }])
    expect(wireOf(c).tags.$list[1]).toEqual({ $id: tagId, value: 'z' })
    expect(root.tags.toArray()).toEqual(['x', 'z'])
  })

  it('map and set writes emit add/remove with after and String(value) segments', () => {
    const { c, root, batches } = boardRig()
    c.transaction((r: any) => { r.scores.set('math', 3); r.scores.set('art', 1); r.labels.add('red') })
    // exact content: no patch more, no patch less (only the order between unrelated collections is free)
    expect(byPath(batches[0].patches)).toEqual([
      { op: 'add', path: '/labels/red', value: 'red', after: null },
      { op: 'add', path: '/scores/art', value: 1, after: 'math' },
      { op: 'add', path: '/scores/math', value: 3, after: null },
    ])
    c.transaction((r: any) => { r.scores.delete('math'); r.labels.delete('red') })
    expect(byPath(batches[1].patches)).toEqual([
      { op: 'remove', path: '/labels/red' },
      { op: 'remove', path: '/scores/math' },
    ])
    expect(Array.from(root.scores.keys())).toEqual(['art'])
  })

  it('a batch replays on the previous wire and its inverse gives it back', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const before = wireOf(c)
    c.transaction((r: any) => {
      r.name = 'n'
      r.todos.swap(0, 2)
      r.archive.push(r.todos.pop())
      r.pinned = r.todos.at(0)
      r.tags.push('w')
    })
    const after = wireOf(c)
    expectBatchReplays(before, after, batches[0].patches)
    expect(fingerprint(applyPatches(after, batches[0].inverse))).toBe(fingerprint(before))
    expect(root.pinned).not.toBeNull()
  })

  it('a pure reordering of instances emits moves through /$limbo and keeps the instances', () => {
    const { c, root, batches } = boardRig()
    const [a, , z] = root.todos.toArray()
    const before = wireOf(c)
    c.transaction((r: any) => { r.todos.swap(0, 2) })
    expect(root.todos.at(0)).toBe(z)
    expect(root.todos.at(2)).toBe(a)
    const ops = batches[0].patches.map((p: any) => p.op)
    expect(ops.every((o: string) => o === 'move')).toBe(true)
    expect(JSON.stringify(batches[0].patches)).toContain('$limbo')
    // exactly the two moved nodes: each goes to the limbo and comes back, nothing else
    expect(batches[0].patches).toHaveLength(4)
    expect(batches[0].patches.filter((p: any) => String(p.path).startsWith('/$limbo/'))).toHaveLength(2)
    expect(batches[0].patches.filter((p: any) => String(p.from).startsWith('/$limbo/'))).toHaveLength(2)
    expectBatchReplays(before, wireOf(c), batches[0].patches)
  })
})

describe('empty net change', () => {
  it('writing the same value, writing and restoring, adding then removing: no batch, no number', () => {
    const { c, root, batches } = boardRig()
    c.transaction(() => { root.name = 'b' })
    c.transaction(() => { root.name = 'other'; root.name = 'b' })
    c.transaction(() => { root.tags.push('q'); root.tags.pop() })
    c.transaction(() => {
      root.todos.push(c.create(Todo, todo('ghost')))
      root.todos.pop()
    })
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  it('moving an element away and back to the same place is empty', () => {
    const { c, root, batches } = boardRig()
    c.transaction(() => {
      const t = root.todos.at(0)
      root.todos.splice(0, 1)
      root.todos.insert(0, t)
    })
    expect(batches).toHaveLength(0)
  })
})

describe('refused steps', () => {
  it('an error in the function is rethrown, nothing is emitted, state, identities and numbers are untouched', () => {
    const { c, root, batches } = boardRig()
    const ids = idsOf(root.todos)
    const first = root.todos.at(0)
    const boom = new Error('boom')
    expect(() => c.transaction(() => { root.name = 'x'; root.todos.shift(); root.tags.push('t'); throw boom })).toThrow(boom)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(root.name).toBe('b')
    expect(idsOf(root.todos)).toEqual(ids)
    expect(root.todos.at(0)).toBe(first)
    expect(first.title).toBe('t0')
    expect(root.tags.toArray()).toEqual(['x', 'y'])
    c.transaction(() => { root.name = 'after' })
    expect(batches[0].id).toBe(1)
  })

  it('a refused step does not consume a batch number; numbers go 1, 2, 3', () => {
    const { c, root, batches } = boardRig()
    c.transaction(() => { root.name = '1' })
    expect(() => c.transaction(() => { root.name = '2'; throw new Error('x') })).toThrow()
    c.transaction(() => { root.name = '3' })
    c.transaction(() => { root.name = '4' })
    expect(batches.map(b => b.id)).toEqual([1, 2, 3])
  })

  it('an element removed in a refused step is alive and in place afterwards', () => {
    const { c, root } = boardRig()
    const t = root.todos.at(1)
    expect(() => c.transaction(() => { root.todos.splice(1, 1); throw new Error('x') })).toThrow()
    expect(root.todos.at(1)).toBe(t)
    expect(t.title).toBe('t1')
  })
})

describe('nested transactions', () => {
  it('a kept nested transaction: one root transaction, one batch', () => {
    const { c, root, batches } = boardRig()
    c.transaction(() => {
      root.name = 'a'
      c.transaction(() => { root.todos.pop() })
      root.tags.push('n')
    })
    expect(batches).toHaveLength(1)
    expect(batches[0].id).toBe(1)
  })

  it('a failing nested transaction is undone alone when the outer function catches the error', () => {
    const { c, root, batches } = boardRig()
    expect(() => c.transaction(() => {
      root.name = 'a'
      try {
        c.transaction(() => { root.tags.push('t'); throw new Error('inner') })
      } catch (e) {
        /* caught: the enclosing transaction goes on */
      }
    })).not.toThrow()
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/name', value: 'a' }])
    expect(root.name).toBe('a')
    expect(root.tags.toArray()).toEqual(['x', 'y'])
  })

  it('a mutator error swallowed by the function dooms the root transaction; unswallowed it propagates as is', () => {
    const { c, root } = boardRig()
    expectCode(() => c.transaction(() => {
      try { root.name = 5 } catch (e) { /* swallowed */ }
      root.tags.push('t')
    }), 'TRANSACTION_DOOMED')
    expect(root.tags.toArray()).toEqual(['x', 'y'])
    expectCode(() => c.transaction(() => { root.name = 5 }), 'INVALID_VALUE')
  })
})

describe('subscribe', () => {
  it('delivers each batch once, stops after unsubscribe, and numbers advance without any subscriber', () => {
    const c: any = createContainer(Board, { input: { name: 'n' } as any })
    const seen: number[] = []
    c.transaction((r: any) => { r.name = 'a' })
    expect(c.batchId).toBe(1)
    const off = c.subscribe((b: any) => seen.push(b.id))
    c.transaction((r: any) => { r.name = 'b' })
    off()
    c.transaction((r: any) => { r.name = 'c' })
    expect(seen).toEqual([2])
    expect(c.batchId).toBe(3)
  })

  it('the inverse is only present when the container asked for it', () => {
    const plain = boardRig()
    plain.c.transaction(() => { plain.root.name = 'x' })
    expect(plain.batches[0].inverse).toBeUndefined()
    const withInverse = boardRig({ inverse: true })
    withInverse.c.transaction(() => { withInverse.root.name = 'x' })
    expect(withInverse.batches[0].inverse).toEqual([{ op: 'replace', path: '/name', value: 'b' }])
  })
})

describe('snapshots, hydration, ids', () => {
  it('the user snapshot has no ids; asking twice gives equal values', () => {
    const { c } = boardRig()
    const s = c.getSnapshot()
    expect(s.todos).toEqual([todo('t0'), todo('t1'), todo('t2')])
    expect(s.tags).toEqual(['x', 'y'])
    expect(s.pinned).toBeNull()
    expect(s.scores).toEqual({})
    expect(c.getSnapshot()).toEqual(s)
    expect(JSON.stringify(s)).not.toContain('$id')
  })

  it('the hydration carries ids and the batch number; a container built from it keeps ids and numbers', () => {
    const a = boardRig({ origin: 'a' })
    a.c.transaction(() => { a.root.name = 'moved' })
    const h = a.c.getHydration()
    expect(h.batch).toBe(1)
    expect(h.state.$id).toBe(idOf(a.root))
    expect(h.state.todos.$list.map((x: any) => x.$id)).toEqual(idsOf(a.root.todos))
    const b: any = createContainer(Board, { hydration: JSON.parse(JSON.stringify(h)), origin: 'b' })
    expect(b.batchId).toBe(1)
    expect(idsOf(b.root.todos)).toEqual(idsOf(a.root.todos))
    expect(b.getSnapshot()).toEqual(a.c.getSnapshot())
  })

  it('ids are unique across containers with different origins', () => {
    const a = boardRig({ origin: 'a' })
    const b = boardRig({ origin: 'b' })
    const all = [...idsOf(a.root.todos), idOf(a.root), ...idsOf(b.root.todos), idOf(b.root)]
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('replica: applyBatch', () => {
  function pair() {
    const p = boardRig({ origin: 'p' })
    const replica: any = replicaOf(Board, p.c)
    const heard: any[] = []
    replica.subscribe((b: any) => heard.push(b))
    return { p, replica, heard }
  }

  it('applies a batch, keeps ids, calls its own subscribers with the same batch, produces no batch of its own', () => {
    const { p, replica, heard } = pair()
    p.c.transaction(() => { p.root.name = 'n'; p.root.todos.swap(0, 1); p.root.archive.push(p.root.todos.pop()) })
    replica.applyBatch(JSON.parse(JSON.stringify(p.batches[0])))
    expect(replica.getSnapshot()).toEqual(p.c.getSnapshot())
    expect(idsOf(replica.root.todos)).toEqual(idsOf(p.root.todos))
    expect(replica.batchId).toBe(1)
    expect(heard).toHaveLength(1)
    expect(heard[0]).toEqual(p.batches[0])
  })

  it('a replica instance keeps its identity when the batch only moves it', () => {
    const { p, replica } = pair()
    const mirror = replica.root.todos.at(0)
    p.c.transaction(() => { p.root.archive.push(p.root.todos.shift()) })
    replica.applyBatch(JSON.parse(JSON.stringify(p.batches[0])))
    expect(replica.root.archive.at(1)).toBe(mirror)
  })

  it('BATCH_GAP for an id other than batchId + 1, nothing changes', () => {
    const { p, replica } = pair()
    p.c.transaction(() => { p.root.name = '1' })
    p.c.transaction(() => { p.root.name = '2' })
    expectCode(() => replica.applyBatch(p.batches[1]), 'BATCH_GAP')
    expect(replica.batchId).toBe(0)
    expect(replica.root.name).toBe('b')
    replica.applyBatch(p.batches[0])
    expectCode(() => replica.applyBatch(p.batches[0]), 'BATCH_GAP')
  })

  it('BAD_PATCH when a patch does not apply: nothing changes, the number does not move', () => {
    const { p, replica, heard } = pair()
    const bad = { id: 1, origin: 'p', patches: [
      { op: 'replace', path: '/name', value: 'half-applied' },
      { op: 'remove', path: '/todos/not-an-id' },
    ] }
    expectCode(() => replica.applyBatch(bad), 'BAD_PATCH')
    expect(replica.root.name).toBe('b')
    expect(replica.batchId).toBe(0)
    expect(heard).toHaveLength(0)
    expect(p.c.batchId).toBe(0)
  })

  it('no read-only replica (fifth decision): a local step runs like anywhere, and it still needs a step to write', () => {
    const { replica, heard } = pair()
    replica.transaction((r: any) => { r.name = 'local' })
    expect(replica.root.name).toBe('local')
    expect(replica.batchId).toBe(1)
    expect(heard).toHaveLength(1)
    expectCode(() => { replica.root.name = 'again' }, 'WRITE_OUTSIDE_STEP')
  })

  it('a container that stepped locally refuses the next batch of the server with BATCH_GAP and changes nothing', () => {
    const { p, replica, heard } = pair()
    replica.transaction((r: any) => { r.name = 'local' })
    const snapshot = copyOf(replica.getSnapshot())
    const wire = wireOf(replica)
    expect(replica.batchId).toBe(1)
    expect(heard).toHaveLength(1)
    p.c.transaction(() => { p.root.name = 'from the server' }) // the server's batch 1: the replica expects 2
    expectCode(() => replica.applyBatch(copyOf(p.batches[0])), 'BATCH_GAP')
    expect(replica.batchId).toBe(1)
    expect(replica.root.name).toBe('local')
    expect(copyOf(replica.getSnapshot())).toEqual(snapshot)
    expect(wireOf(replica)).toEqual(wire)
    expect(heard).toHaveLength(1)
  })

  it('a container built from a hydration stays writable (a server restarted from a snapshot)', () => {
    const p = boardRig({ origin: 'p' })
    const restarted: any = createContainer(Board, { hydration: copyOf(p.c.getHydration()), origin: 'q' })
    restarted.transaction((r: any) => { r.name = 'back' })
    expect(restarted.root.name).toBe('back')
    expect(restarted.batchId).toBe(1)
  })

  it('every instance that survives a batch keeps its identity on the replica; the ones that left are dead', () => {
    const { p, replica } = pair()
    const before = boardTable(replica.root)
    p.c.transaction(() => {
      const moved = p.root.todos.at(0)
      p.root.archive.push(moved) // moved to another list
      p.root.todos.swap(0, 1) // reordered inside a list
      p.root.pinned = p.root.todos.at(1) // moved into a nullable field
      p.root.todos.splice(0, 1) // one removed for good
    })
    feed(replica, p.batches[0])
    expectSameIdentities(before, boardTable(replica.root))
    expect(replica.getSnapshot()).toEqual(p.c.getSnapshot())
  })

  it('an add that carries the id of an instance that died earlier is accepted: a new instance, the id back in the index', () => {
    const { p, replica } = pair()
    const deadId = idOf(replica.root.todos.at(1))
    const old = replica.root.todos.at(1)
    p.c.transaction(() => { p.root.todos.splice(1, 1) })
    feed(replica, p.batches[0])
    expect(isAlive(old)).toBe(false)
    // the primary never reuses an id, so this batch is written by hand (an application-level undo, or a replay)
    replica.applyBatch({
      id: 2,
      origin: 'p',
      patches: [{ op: 'add', path: `/todos/${deadId}`, value: { $id: deadId, title: 'back', done: true }, after: null }],
    })
    const back = replica.root.todos.at(0)
    expect(idOf(back)).toBe(deadId)
    expect(back.title).toBe('back')
    expect(back).not.toBe(old)
    expect(isAlive(back)).toBe(true)
    expect(isAlive(old)).toBe(false)
    // and the index knows it again: a later patch can address it by id
    replica.applyBatch({ id: 3, origin: 'p', patches: [{ op: 'replace', path: `/todos/${deadId}/title`, value: 'again' }] })
    expect(back.title).toBe('again')
  })
})

// Decision (A), spec section 6 "Ids": ids are a function of origin, step key and creation rank. They used to be
// "never reused, even after a rollback"; now a refused step leaves no trace and the same step mints the same ids.
describe('ids are deterministic (formerly: never reused)', () => {
  it('an id minted inside a refused step is minted again by the next step of the same key, with no conflict', () => {
    const { c, root } = boardRig()
    const minted: string[] = []
    expect(() => c.transaction(() => {
      const a = c.create(Todo, todo('a'))
      const b = c.create(Todo, todo('b'))
      minted.push(idOf(a), idOf(b))
      root.todos.push(a, b)
      throw new Error('refused')
    })).toThrow()
    const later: string[] = []
    c.transaction(() => {
      for (let i = 0; i < 4; i++) {
        const t = c.create(Todo, todo(`t${i}`))
        later.push(idOf(t))
        root.todos.push(t)
      }
    })
    expect(new Set(minted).size).toBe(2)
    expect(later.slice(0, 2)).toEqual(minted) // the refused step left no trace: same key, same ranks
    expect(new Set(later).size).toBe(4)
  })

  it('an instance that dies at commit (created, never attached) leaves its id free for the next step', () => {
    const { c } = boardRig()
    let ghost = ''
    c.transaction(() => { ghost = idOf(c.create(Todo, todo('ghost'))) })
    let next = ''
    c.transaction((r: any) => {
      const t = c.create(Todo, todo('real'))
      next = idOf(t)
      r.todos.push(t)
    })
    // the first step had no net change: no batch number consumed, same default key, same rank, no live holder
    expect(next).toBe(ghost)
  })
})

describe('errors', () => {
  it('CrafterError carries a code and is an Error', () => {
    const { c, root } = boardRig()
    try {
      c.transaction(() => { root.name = 1 })
    } catch (e: any) {
      expect(e).toBeInstanceOf(Error)
      expect(e).toBeInstanceOf(CrafterError)
      expect(typeof e.code).toBe('string')
      expect(e.message.length).toBeGreaterThan(0)
      return
    }
    throw new Error('expected a throw')
  })
})
