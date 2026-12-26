/**
 * `pathOf(node)` (spec/API.md section 6, "Place of a node: `pathOf`, and the content equality `sameContent`"; choice 65, lot
 * P0 of the incremental views plan): the path the patches of the container carry for a node, JSON Pointer with ids and keys,
 * never positions; `''` for the root; `DEAD_INSTANCE` for a dead node; `undefined` for a detached one; `INVALID_VALUE` for
 * anything that is not a node; not a tracked read. Public API only. Written before the code: the function is read through
 * the namespace, so the file compiles and every test is red on its assertion ("pathOf is not a function") until it exists.
 */
import { createContainer, createObservableContainer, idOf, isAlive, list, map, model, nullable, observable, remove, resetShared, sharedContainer, str, update } from '../../src'
import * as api from '../../src'
import { Board, boardRig, expectCode, replicaOf, rigOf, todo, Todo, Tree } from './fixtures'

const pathOf = (node: unknown): string | undefined => (api as unknown as { pathOf: (n: unknown) => string | undefined }).pathOf(node)

const Nest = model('Nest', { label: str, inner: nullable(Todo), tags: list(str) })
const Deep = model('Deep', { nests: list(Nest), byName: map(Nest) })

describe('choice 65: pathOf, what it answers', () => {
  it('65.1 the root instance is the empty string; a field model, a list, a map and a set are /<field>', () => {
    const { c, root } = boardRig()
    c.transaction(() => { root.pinned = todo('p') })
    expect(pathOf(root)).toBe('')
    expect(pathOf(root.todos)).toBe('/todos')
    expect(pathOf(root.archive)).toBe('/archive')
    expect(pathOf(root.byKey)).toBe('/byKey')
    expect(pathOf(root.labels)).toBe('/labels')
    expect(pathOf(root.tags)).toBe('/tags')
    expect(pathOf(root.pinned)).toBe('/pinned')
  })

  it('65.2 an element of a list is /<list>/<id>, never a position; the answer does not change when an element before it goes', () => {
    const { c, root } = boardRig()
    const third = root.todos.at(2)
    expect(pathOf(third)).toBe(`/todos/${idOf(third)}`)
    expect(pathOf(third)).not.toBe('/todos/2')
    c.transaction(() => { root.todos.shift() })
    expect(root.todos.indexOf(third)).toBe(1)
    expect(pathOf(third)).toBe(`/todos/${idOf(third)}`)
  })

  it('65.3 a reorder of the list does not change the path of an element; a move to another list changes the list, not the id', () => {
    const { c, root } = boardRig()
    const first = root.todos.at(0)
    c.transaction(() => { root.todos.reverse() })
    expect(pathOf(first)).toBe(`/todos/${idOf(first)}`)
    c.transaction(() => { root.archive.push(first) })
    expect(pathOf(first)).toBe(`/archive/${idOf(first)}`)
    expect(root.todos.length).toBe(2)
  })

  it('65.4 a map value is /<map>/<key>, and a key is escaped as in a patch (/ is ~1, ~ is ~0)', () => {
    const { c, root } = boardRig()
    c.transaction(() => {
      root.byKey.set('k', todo('m'))
      root.byKey.set('a/b', todo('n'))
      root.byKey.set('a~b', todo('o'))
    })
    expect(pathOf(root.byKey.get('k'))).toBe('/byKey/k')
    expect(pathOf(root.byKey.get('a/b'))).toBe('/byKey/a~1b')
    expect(pathOf(root.byKey.get('a~b'))).toBe('/byKey/a~0b')
  })

  it('65.5 nested places: a model inside a model inside a list, a collection under an element', () => {
    const c: any = createContainer(Deep, {
      input: { nests: [{ label: 'n0', inner: todo('i0'), tags: ['x'] }], byName: { z: { label: 'nz', inner: null, tags: [] } } } as any,
    })
    const root = c.root
    const n0 = root.nests.at(0)
    const id = idOf(n0)
    expect(pathOf(n0)).toBe(`/nests/${id}`)
    expect(pathOf(n0.inner)).toBe(`/nests/${id}/inner`)
    expect(pathOf(n0.tags)).toBe(`/nests/${id}/tags`)
    expect(pathOf(root.byName.get('z'))).toBe('/byName/z')
    expect(pathOf(root.byName.get('z').tags)).toBe('/byName/z/tags')
  })

  it('65.6 a tree: the path of a child is the path of its parent, then /kids/<id>', () => {
    const { root } = rigOf(Tree, { name: 'r', kids: [{ name: 'a', kids: [{ name: 'b', kids: [] }] }] })
    const a = root.kids.at(0)
    const b = a.kids.at(0)
    expect(pathOf(root.kids)).toBe('/kids')
    expect(pathOf(a)).toBe(`/kids/${idOf(a)}`)
    expect(pathOf(a.kids)).toBe(`/kids/${idOf(a)}/kids`)
    expect(pathOf(b)).toBe(`/kids/${idOf(a)}/kids/${idOf(b)}`)
  })
})

describe('choice 65: pathOf is the path of the patches', () => {
  it('65.7 it is the path of the add that created the node, of the remove that took it away, and a prefix of the path of what changes under it', () => {
    const { c, root, batches } = boardRig()
    c.transaction(() => { root.todos.push(todo('new')) })
    const added = root.todos.at(root.todos.length - 1)
    const place = pathOf(added)
    expect(batches[batches.length - 1].patches.some((p: any) => p.op === 'add' && p.path === place)).toBe(true)
    c.transaction(() => { added.title = 'changed' })
    const replace = batches[batches.length - 1].patches.find((p: any) => p.op === 'replace')
    expect(replace.path).toBe(`${place}/title`)
    const old = root.todos.at(0)
    const oldPlace = pathOf(old)
    c.transaction(() => { root.todos.shift() })
    expect(batches[batches.length - 1].patches.some((p: any) => p.op === 'remove' && p.path === oldPlace)).toBe(true)
  })

  it('65.8 the path of a collection is the prefix of the paths of its patches (the routing of a batch)', () => {
    const { c, root, batches } = boardRig()
    c.transaction(() => { root.todos.at(1).done = true; root.todos.push(todo('p')); root.archive.pop() })
    const todosPlace = pathOf(root.todos)!
    const mine = batches[batches.length - 1].patches.filter((p: any) => p.path === todosPlace || p.path.startsWith(todosPlace + '/'))
    expect(mine.length).toBe(2)
    for (const p of batches[batches.length - 1].patches) {
      const owner = p.path.startsWith(pathOf(root.todos)! + '/') ? 'todos' : p.path.startsWith(pathOf(root.archive)! + '/') ? 'archive' : '?'
      expect(owner).not.toBe('?')
    }
  })

  it('65.9 a replica answers the paths of its source', () => {
    const { c, root } = boardRig({ origin: 's' })
    const replica = replicaOf(Board, c)
    expect(pathOf(replica.root)).toBe('')
    expect(pathOf(replica.root.todos)).toBe('/todos')
    expect(pathOf(replica.root.todos.at(1))).toBe(`/todos/${idOf(root.todos.at(1))}`)
  })
})

describe('choice 65: pathOf, the states with no place', () => {
  it('65.10 a dead node throws DEAD_INSTANCE: a removed element and a descendant of a removed node', () => {
    const c: any = createContainer(Deep, { input: { nests: [{ label: 'n', inner: todo('i'), tags: ['x'] }], byName: {} } as any })
    const n = c.root.nests.at(0)
    const inner = n.inner
    const tags = n.tags
    c.transaction(() => { c.root.nests.pop() })
    expect(isAlive(n)).toBe(false)
    expectCode(() => pathOf(n), 'DEAD_INSTANCE')
    expectCode(() => pathOf(inner), 'DEAD_INSTANCE')
    expectCode(() => pathOf(tags), 'DEAD_INSTANCE')
  })

  it('65.11 a detached node answers undefined and throws nothing: created and not attached, removed in the same transaction', () => {
    const { c, root } = boardRig()
    const kept = root.todos.at(0)
    c.transaction(() => {
      const loose = c.create(Todo, todo('loose'))
      expect(pathOf(loose)).toBeUndefined()
      const taken = root.todos.pop()
      expect(isAlive(taken)).toBe(true)
      expect(pathOf(taken)).toBeUndefined()
      expect(pathOf(kept)).toBe(`/todos/${idOf(kept)}`)
    })
  })

  it('65.12 a detached node that is attached in the same transaction answers its new place; after the commit a detached one is dead', () => {
    const { c, root } = boardRig()
    let loose: any
    c.transaction(() => {
      loose = c.create(Todo, todo('loose'))
      expect(pathOf(loose)).toBeUndefined()
      root.archive.push(loose)
      expect(pathOf(loose)).toBe(`/archive/${idOf(loose)}`)
    })
    expect(pathOf(loose)).toBe(`/archive/${idOf(loose)}`)
    let gone: any
    c.transaction(() => { gone = c.create(Todo, todo('never attached')) })
    expect(isAlive(gone)).toBe(false)
    expectCode(() => pathOf(gone), 'DEAD_INSTANCE')
  })

  it('65.13 anything that is not a node throws INVALID_VALUE', () => {
    for (const v of [undefined, null, 1, 'x', true, {}, [], new Date(), () => 1, Symbol('s')]) {
      expectCode(() => pathOf(v), 'INVALID_VALUE')
    }
  })
})

describe('choice 65: pathOf inside transactions', () => {
  it('65.14 inside a transaction it reads the state of the transaction: a moved node answers its new place at once', () => {
    const { c, root } = boardRig()
    const t = root.todos.at(0)
    c.transaction(() => {
      expect(pathOf(t)).toBe(`/todos/${idOf(t)}`)
      root.archive.push(t)
      expect(pathOf(t)).toBe(`/archive/${idOf(t)}`)
    })
    expect(pathOf(t)).toBe(`/archive/${idOf(t)}`)
  })

  it('65.15 an abandoned nested transaction gives the old place back', () => {
    const { c, root } = boardRig()
    const t = root.todos.at(0)
    c.transaction(() => {
      c.transaction(() => { root.archive.push(t); expect(pathOf(t)).toBe(`/archive/${idOf(t)}`); return api.refuse('no') })
      expect(pathOf(t)).toBe(`/todos/${idOf(t)}`)
    })
    expect(pathOf(t)).toBe(`/todos/${idOf(t)}`)
  })

  it('65.16 a refused root transaction leaves the place as it was', () => {
    const { c, root } = boardRig()
    const t = root.todos.at(0)
    expect(() => c.transaction(() => { root.archive.push(t); throw new Error('boom') })).toThrow('boom')
    expect(pathOf(t)).toBe(`/todos/${idOf(t)}`)
  })
})

describe('choice 65: pathOf has no effect', () => {
  it('65.17 it is not a tracked read: an autorun that calls it is not woken by a move or a removal of what it asked about', () => {
    const { c, root } = boardRig()
    const t = root.todos.at(1)
    const place = pathOf(t)
    let runs = 0
    let seen: unknown
    c.autorun(() => { runs++; seen = pathOf(root.todos) })
    c.autorun(() => { pathOf(t) })
    expect(runs).toBe(1)
    c.transaction(() => { root.archive.push(t); root.todos.shift() })
    expect(runs).toBe(1)
    expect(seen).toBe('/todos')
    expect(place).toBe(`/todos/${idOf(t)}`)
  })

  it('65.18 no patch, no batch, no wake-up, no id minted by a call', () => {
    const { c, root, batches } = boardRig()
    let wakes = 0
    c.autorun(() => { wakes++; root.todos.length })
    const before = { batches: batches.length, batchId: c.batchId, wakes }
    for (let i = 0; i < 5; i++) pathOf(root.todos.at(1))
    expect(() => pathOf(7)).toThrow()
    expect(batches.length).toBe(before.batches)
    expect(c.batchId).toBe(before.batchId)
    expect(wakes).toBe(before.wakes)
    c.transaction(() => { root.todos.push(todo('after')) })
    expect(batches.length).toBe(before.batches + 1)
    expect(c.batchId).toBe(before.batchId + 1)
  })
})

describe('choice 65: pathOf on observable()', () => {
  beforeEach(() => { resetShared({ origin: 'p' }) })

  it('65.19 a top-level object is /<id>, a nested object is /<id>/<key>, and they are the paths of the batches', () => {
    const got: any[] = []
    sharedContainer().subscribe((b: any) => got.push(b))
    const o: any = observable({ n: 1, child: { m: 2 }, items: [{ k: 3 }] })
    const add = got[got.length - 1].patches.find((p: any) => p.op === 'add')
    expect(pathOf(o)).toBe(`/${idOf(o)}`)
    expect(add.path).toBe(pathOf(o))
    expect(pathOf(o.child)).toBe(`/${idOf(o)}/child`)
    expect(pathOf(o.items)).toBe(`/${idOf(o)}/items`)
    expect(pathOf(o.items.at(0))).toBe(`/${idOf(o)}/items/${idOf(o.items.at(0))}`)
  })

  it('65.20 a destroyed object is dead: DEAD_INSTANCE', () => {
    const o: any = observable({ n: 1 })
    update(() => { api.destroy(o) })()
    expectCode(() => pathOf(o), 'DEAD_INSTANCE')
  })
})

describe('choice 65: pathOf on observable(), a collection dropped in the transaction', () => {
  beforeEach(() => { resetShared({ origin: 'p' }) })

  const withItems = (): any => {
    const o: any = observable({ items: null })
    update(() => { o.items = [1] })()
    return o
  }

  it('65.21 a collection set to null in the transaction answers undefined before the commit, never its old path', () => {
    const o = withItems()
    const l = o.items
    expect(pathOf(l)).toBe(`/${idOf(o)}/items`)
    update(() => {
      o.items = null
      expect(pathOf(l)).toBeUndefined()
    })()
  })

  it('65.22 null then a new collection in the same transaction: the old one has no place, the new one has the slot', () => {
    const o = withItems()
    const old = o.items
    update(() => {
      o.items = null
      o.items = [2]
      expect(pathOf(old)).toBeUndefined()
      expect(pathOf(o.items)).toBe(`/${idOf(o)}/items`)
    })()
    expect(pathOf(o.items)).toBe(`/${idOf(o)}/items`)
  })

  it('65.23 an added key holding a collection, removed in the transaction: its collection answers undefined', () => {
    const o: any = observable({ a: 1 })
    update(() => { o.k = [1] })()
    const l = o.k
    expect(pathOf(l)).toBe(`/${idOf(o)}/k`)
    update(() => {
      expect(remove(o, 'k')).toBe(true)
      expect(pathOf(l)).toBeUndefined()
    })()
  })

  // spec/API.md section 2 (lifecycle): "a created instance never attached is simply dead after the commit"; "Death: an
  // instance removed for good is dead after the commit, with its whole subtree".
  const deadAfter = (nl: any, item: any): void => {
    expect(isAlive(nl)).toBe(false)
    expectCode(() => nl.length, 'DEAD_INSTANCE')
    expectCode(() => pathOf(nl), 'DEAD_INSTANCE')
    expect(isAlive(item)).toBe(false)
    expectCode(() => pathOf(item), 'DEAD_INSTANCE')
  }

  const withModels = (): any => {
    const o: any = observable({ items: null })
    update(() => { o.items = [{ k: 0 }] })()
    return o
  }

  it('65.25 a collection created in a refused nested transaction is dead after the commit, with its model items', () => {
    const o = withModels()
    const old = o.items
    let nl: any
    let item: any
    update(() => {
      sharedContainer().transaction(() => {
        o.items = null
        o.items = [{ k: 1 }]
        nl = o.items
        item = nl.at(0)
        return api.refuse('no')
      })
      expect(o.items).toBe(old)
    })()
    expect(o.items).toBe(old)
    expect(pathOf(old)).toBe(`/${idOf(o)}/items`)
    deadAfter(nl, item)
  })

  it('65.26 a collection created in a refused root transaction is dead after it, with its model items', () => {
    const o = withModels()
    let nl: any
    let item: any
    expect(() => sharedContainer().transaction(() => {
      o.items = null
      o.items = [{ k: 1 }]
      nl = o.items
      item = nl.at(0)
      throw new Error('boom')
    })).toThrow('boom')
    expect(pathOf(o.items)).toBe(`/${idOf(o)}/items`)
    deadAfter(nl, item)
  })

  it('65.27 the same for a collection of an added key, created in a refused nested transaction', () => {
    const o: any = observable({ a: 1 })
    let nl: any
    let item: any
    update(() => {
      sharedContainer().transaction(() => {
        o.k = [{ k: 1 }]
        nl = o.k
        item = nl.at(0)
        return api.refuse('no')
      })
    })()
    expect(o.k).toBeUndefined()
    deadAfter(nl, item)
  })

  /** Replaces the slot three times (an array given to a slot that holds a collection is assigned in place: null first),
   *  keeping every collection met on the way and the first model item of each. */
  const churn = (o: any, seen: Array<[any, any]>): void => {
    for (const k of [1, 2, 3]) {
      o.items = null
      o.items = [{ k }]
      seen.push([o.items, o.items.at(0)])
    }
  }

  it('65.28 a refused nested transaction: every intermediate collection of a slot replaced twice is dead after the commit, with its items', () => {
    const o = withModels()
    const old = o.items
    const seen: Array<[any, any]> = []
    update(() => {
      sharedContainer().transaction(() => { churn(o, seen); return api.refuse('no') })
    })()
    expect(o.items).toBe(old)
    expect(seen).toHaveLength(3)
    for (const [l, item] of seen) deadAfter(l, item)
  })

  it('65.29 a refused root transaction: the same', () => {
    const o = withModels()
    const old = o.items
    const seen: Array<[any, any]> = []
    expect(() => sharedContainer().transaction(() => { churn(o, seen); throw new Error('boom') })).toThrow('boom')
    expect(o.items).toBe(old)
    for (const [l, item] of seen) deadAfter(l, item)
  })

  it('65.30 an added key replaced, removed, then added again in a refused nested transaction: every collection met is dead', () => {
    const o: any = observable({ a: 1 })
    const seen: Array<[any, any]> = []
    const met = (): void => { seen.push([o.k, o.k.at(0)]) }
    update(() => {
      sharedContainer().transaction(() => {
        o.k = [{ k: 1 }]; met()
        remove(o, 'k')
        o.k = [{ k: 2 }]; met()
        remove(o, 'k')
        o.k = [{ k: 3 }]; met()
        return api.refuse('no')
      })
    })()
    expect(o.k).toBeUndefined()
    expect(seen).toHaveLength(3)
    for (const [l, item] of seen) deadAfter(l, item)
  })

  it('65.31 an added key added, removed, added again in a refused root transaction: the same', () => {
    const o: any = observable({ a: 1 })
    const seen: Array<[any, any]> = []
    const met = (): void => { seen.push([o.k, o.k.at(0)]) }
    expect(() => sharedContainer().transaction(() => {
      o.k = [{ k: 1 }]; met()
      remove(o, 'k')
      o.k = [{ k: 2 }]; met()
      throw new Error('boom')
    })).toThrow('boom')
    expect(o.k).toBeUndefined()
    for (const [l, item] of seen) deadAfter(l, item)
  })

  it('65.32 control, a kept transaction: the intermediate collections are dead, only the last one lives', () => {
    const o = withModels()
    const old = o.items
    const seen: Array<[any, any]> = []
    update(() => { churn(o, seen) })()
    expect(isAlive(old)).toBe(false)
    expectCode(() => pathOf(old), 'DEAD_INSTANCE')
    const last = seen.pop()!
    for (const [l, item] of seen) deadAfter(l, item)
    expect(o.items).toBe(last[0])
    expect(pathOf(last[0])).toBe(`/${idOf(o)}/items`)
  })

  it('65.33 control, a kept transaction on an added key replaced and removed: the intermediate collections are dead', () => {
    const o: any = observable({ a: 1 })
    const seen: Array<[any, any]> = []
    const met = (): void => { seen.push([o.k, o.k.at(0)]) }
    update(() => {
      o.k = [{ k: 1 }]; met()
      remove(o, 'k')
      o.k = [{ k: 2 }]; met()
    })()
    const last = seen.pop()!
    for (const [l, item] of seen) deadAfter(l, item)
    expect(pathOf(last[0])).toBe(`/${idOf(o)}/k`)
  })

  /** A replica of two objects: `a.child` holds a node (with a collection of model items), `b.child` is null, its type fixed. */
  const replicaPair = (): { r: any; a: any; b: any; x: any; coll: any; item: any } => {
    const a: any = observable({ child: null })
    const b: any = observable({ child: null })
    update(() => { a.child = { n: 1, list: [{ k: 1 }] }; b.child = { n: 0, list: [{ k: 0 }] } })()
    update(() => { b.child = null })()
    const r: any = createObservableContainer({ hydration: JSON.parse(JSON.stringify(sharedContainer().getHydration())), origin: 'r' })
    const ra: any = r.root.at(0)
    const rb: any = r.root.at(1)
    return { r, a: ra, b: rb, x: ra.child, coll: ra.child.list, item: ra.child.list.at(0) }
  }

  it('65.34 a replica batch that moves a node holding a collection, then fails (BAD_PATCH), is refused whole: all of it alive and in place', () => {
    const { r, a, b, x, coll, item } = replicaPair()
    const place = `/${idOf(a)}/child`
    expect(pathOf(x)).toBe(place)
    const batch = {
      id: r.batchId + 1,
      origin: 'p',
      patches: [
        { op: 'move', from: place, path: `/${idOf(b)}/child` },
        { op: 'remove', path: `/${idOf(a)}/nope` },
      ],
    }
    expectCode(() => r.applyBatch(batch), 'BAD_PATCH')
    expect(a.child).toBe(x)
    expect(b.child).toBeNull()
    expect(isAlive(x)).toBe(true)
    expect(pathOf(x)).toBe(place)
    expect(x.n).toBe(1)
    expect(isAlive(coll)).toBe(true)
    expect(x.list).toBe(coll)
    expect(pathOf(coll)).toBe(`${place}/list`)
    expect(coll.length).toBe(1)
    expect(isAlive(item)).toBe(true)
    expect(item.k).toBe(1)
    expect(pathOf(item)).toBe(`${place}/list/${idOf(item)}`)
  })

  it('65.35 the same batch without the bad patch (control): the node moves with its collection and its items, all alive', () => {
    const { r, a, b, x, coll, item } = replicaPair()
    r.applyBatch({ id: r.batchId + 1, origin: 'p', patches: [{ op: 'move', from: `/${idOf(a)}/child`, path: `/${idOf(b)}/child` }] })
    expect(a.child).toBeNull()
    expect(b.child).toBe(x)
    expect(pathOf(x)).toBe(`/${idOf(b)}/child`)
    expect(isAlive(coll)).toBe(true)
    expect(pathOf(coll)).toBe(`/${idOf(b)}/child/list`)
    expect(item.k).toBe(1)
  })

  it('65.36 a replica batch that moves a collection is refused (a collection is not a node): BAD_PATCH, nothing changes', () => {
    const { r, a, b, x, coll, item } = replicaPair()
    const place = `/${idOf(a)}/child/list`
    const batch = { id: r.batchId + 1, origin: 'p', patches: [{ op: 'move', from: place, path: `/${idOf(b)}/child` }] }
    expectCode(() => r.applyBatch(batch), 'BAD_PATCH')
    expect(x.list).toBe(coll)
    expect(isAlive(coll)).toBe(true)
    expect(pathOf(coll)).toBe(place)
    expect(item.k).toBe(1)
  })

  const replicaNow = (): any => createObservableContainer({ hydration: JSON.parse(JSON.stringify(sharedContainer().getHydration())), origin: 'r' })
  const batchOf = (r: any, patches: any[]): any => ({ id: r.batchId + 1, origin: 'p', patches })
  const BAD = { op: 'remove', path: '/nowhere/nope' }

  /** S1: added keys. A.k = [1, 2] committed; the replica holds the same. */
  const addedKeys = (): { r: any; a: any; b: any; x: any; A: string; B: string } => {
    const a: any = observable({})
    const b: any = observable({})
    update(() => { a.k = [1, 2] })()
    const r = replicaNow()
    const ra: any = r.root.at(0)
    const rb: any = r.root.at(1)
    return { r, a: ra, b: rb, x: ra.k, A: idOf(ra), B: idOf(rb) }
  }

  const stillInPlace = (x: any, place: string): void => {
    expect(isAlive(x)).toBe(true)
    expect(pathOf(x)).toBe(place)
    expect(x.toArray()).toEqual([1, 2])
  }

  it('65.37 S1 a refused batch that moved an added-key collection to another object restores it alive and in place', () => {
    const { r, a, b, x, A, B } = addedKeys()
    expectCode(() => r.applyBatch(batchOf(r, [{ op: 'move', from: `/${A}/k`, path: `/${B}/k2`, after: null }, { op: 'remove', path: `/${A}/nope` }])), 'BAD_PATCH')
    expect(a.k).toBe(x)
    expect(b.k2).toBeUndefined()
    stillInPlace(x, `/${A}/k`)
  })

  it('65.38 S1 the same, moved to another key of the same object', () => {
    const { r, a, x, A } = addedKeys()
    expectCode(() => r.applyBatch(batchOf(r, [{ op: 'move', from: `/${A}/k`, path: `/${A}/k2`, after: null }, { op: 'remove', path: `/${A}/nope` }])), 'BAD_PATCH')
    expect(a.k).toBe(x)
    expect(a.k2).toBeUndefined()
    stillInPlace(x, `/${A}/k`)
  })

  it('65.39 S1 the same, through the limbo (two moves, then the bad patch)', () => {
    const { r, a, b, x, A, B } = addedKeys()
    expectCode(() => r.applyBatch(batchOf(r, [
      { op: 'move', from: `/${A}/k`, path: '/$limbo/0' },
      { op: 'move', from: '/$limbo/0', path: `/${B}/k2`, after: null },
      { op: 'remove', path: `/${A}/nope` },
    ])), 'BAD_PATCH')
    expect(a.k).toBe(x)
    expect(b.k2).toBeUndefined()
    stillInPlace(x, `/${A}/k`)
  })

  it('65.40 S1 control: the batches without the bad patch are applied, the collection is alive at its new path', () => {
    const one = addedKeys()
    one.r.applyBatch(batchOf(one.r, [{ op: 'move', from: `/${one.A}/k`, path: `/${one.B}/k2`, after: null }]))
    expect(one.b.k2).toBe(one.x)
    expect(one.a.k).toBeUndefined()
    stillInPlace(one.x, `/${one.B}/k2`)
    const two = addedKeys()
    two.r.applyBatch(batchOf(two.r, [{ op: 'move', from: `/${two.A}/k`, path: `/${two.A}/k2`, after: null }]))
    expect(two.a.k2).toBe(two.x)
    stillInPlace(two.x, `/${two.A}/k2`)
    const three = addedKeys()
    three.r.applyBatch(batchOf(three.r, [
      { op: 'move', from: `/${three.A}/k`, path: '/$limbo/0' },
      { op: 'move', from: '/$limbo/0', path: `/${three.B}/k2`, after: null },
    ]))
    expect(three.b.k2).toBe(three.x)
    stillInPlace(three.x, `/${three.B}/k2`)
  })

  /** S2: nullable collection fields. A.list = [1], B.list = [2] then B.list = null (its type is fixed by the first commit). */
  const nullableFields = (): { r: any; a: any; b: any; x: any; A: string; B: string } => {
    const a: any = observable({ list: null })
    const b: any = observable({ list: null })
    update(() => { a.list = [1, 2]; b.list = [2] })()
    update(() => { b.list = null })()
    const r = replicaNow()
    const ra: any = r.root.at(0)
    const rb: any = r.root.at(1)
    return { r, a: ra, b: rb, x: ra.list, A: idOf(ra), B: idOf(rb) }
  }

  it('65.41 S2 a refused batch that moved a nullable-field collection to another null field restores it alive and in place', () => {
    const { r, a, b, x, A, B } = nullableFields()
    expectCode(() => r.applyBatch(batchOf(r, [{ op: 'move', from: `/${A}/list`, path: `/${B}/list` }, { op: 'remove', path: `/${A}/nope` }])), 'BAD_PATCH')
    expect(a.list).toBe(x)
    expect(b.list).toBeNull()
    stillInPlace(x, `/${A}/list`)
  })

  it('65.42 S2 control: the move alone is itself refused on a replica ("only a node can be placed in field"), so 65.41 passes through that refusal, not through a rollback; nothing changes', () => {
    const { r, a, b, x, A, B } = nullableFields()
    expectCode(() => r.applyBatch(batchOf(r, [{ op: 'move', from: `/${A}/list`, path: `/${B}/list` }])), 'BAD_PATCH')
    expect(a.list).toBe(x)
    expect(b.list).toBeNull()
    stillInPlace(x, `/${A}/list`)
  })

  it('isAlive never throws: false on a revoked proxy, and on one whose getPrototypeOf trap throws', () => {
    const revoked = Proxy.revocable({}, {})
    revoked.revoke()
    const hostile = new Proxy({}, { getPrototypeOf() { throw new Error('no prototype') } })
    for (const other of [revoked.proxy, hostile]) {
      expect(() => isAlive(other)).not.toThrow()
      expect(isAlive(other)).toBe(false)
    }
  })

  it('65.24 after the commit, the dropped collection is dead: DEAD_INSTANCE', () => {
    const o = withItems()
    const l = o.items
    update(() => { o.items = null })()
    expectCode(() => pathOf(l), 'DEAD_INSTANCE')
    const p: any = observable({ a: 1 })
    update(() => { p.k = [1] })()
    const m = p.k
    update(() => { remove(p, 'k') })()
    expectCode(() => pathOf(m), 'DEAD_INSTANCE')
  })
})
