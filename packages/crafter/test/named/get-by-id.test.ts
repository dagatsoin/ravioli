/**
 * `list.getById(id)` (spec/API.md section 5, "Direct access by id" and "Passing an element to a child"; choice 63, tests 1 to
 * 16): the element of this very list that has this id, else `undefined`, in `O(1)`; its reader is subscribed to the presence of
 * that id in that list and to nothing else of the list. Public API only. Written before the code: red until the member exists
 * (every test fails with "getById is not a function").
 */
import { destroy, idOf, isAlive, observable, refuse, resetShared, sharedContainer, update, autorun } from '../../src'
import { Board, boardRig, copyOf, expectCode, feed, replicaOf, rigOf, todo, Todo, Tree } from './fixtures'
import { Hero, Party, rigFromWire, watch, weaponInput, weaponWire } from './instance-assign-rig'

const entry = (id: string, title = 'e'): any => ({ $id: id, title, done: false })

describe('choice 63: getById, what it answers', () => {
  it('63.1 it returns the element of the list that has the id: the same object as at(i), for every position', () => {
    const { root } = boardRig()
    for (let i = 0; i < root.todos.length; i++) expect(root.todos.getById(idOf(root.todos.at(i)))).toBe(root.todos.at(i))
    expect(root.archive.getById(idOf(root.archive.at(0)))).toBe(root.archive.at(0))
  })

  it('63.2 undefined, and no error: an unknown id, an element of another list, the node of a field, a descendant, the owner, a dead element, an instance attached nowhere, an argument that is not a string', () => {
    const { c, root } = boardRig()
    c.transaction(() => { root.pinned = { title: 'p', done: false } })
    const dead = root.todos.at(2)
    const deadId = idOf(dead)
    c.transaction(() => { root.todos.pop() })
    expect(isAlive(dead)).toBe(false)
    c.transaction(() => {
      const loose = c.create(Todo, todo('loose'))
      expect(root.todos.getById(idOf(loose))).toBeUndefined()
    })
    expect(root.todos.getById('nope')).toBeUndefined()
    expect(root.todos.getById(idOf(root.archive.at(0)))).toBeUndefined()
    expect(root.todos.getById(idOf(root.pinned))).toBeUndefined()
    expect(root.todos.getById(idOf(root))).toBeUndefined()
    expect(root.todos.getById(deadId)).toBeUndefined()
    expect(root.todos.getById(undefined as any)).toBeUndefined()
    expect(root.todos.getById(5 as any)).toBeUndefined()
    expect(root.todos.getById(null as any)).toBeUndefined()
    expect(root.todos.getById({} as any)).toBeUndefined()
  })

  it('63.2b a descendant of an element is not an element; an instance created and attached nowhere is not found', () => {
    const hero = (id: string): any => ({ $id: id, name: id, weapon: weaponWire(`${id}w`) })
    const { c, root } = rigFromWire(Party, { $id: 'party', front: { $list: [{ $id: 'h1', value: hero('h1') }] }, back: { $list: [] } })
    expect(root.front.getById('h1')).toBe(root.front.at(0))
    expect(root.front.getById('h1w')).toBeUndefined()
    expect(root.front.getById('h1w.g')).toBeUndefined()
    let made: any
    c.transaction(() => {
      made = c.create(Hero, { name: 'x', weapon: weaponInput() })
      expect(root.front.getById(idOf(made))).toBeUndefined()
      expect(root.back.getById(idOf(made))).toBeUndefined()
    })
  })

  it('63.3 a list of primitives always answers undefined; a dead list throws DEAD_INSTANCE', () => {
    const { root } = boardRig()
    expect(root.tags.getById('x')).toBeUndefined()
    expect(root.tags.getById(idOf(root.todos.at(0)))).toBeUndefined()
    const { c: c2, root: r2 } = rigOf(Tree, { name: 'r', kids: [{ name: 'a', kids: [{ name: 'a1' }] }] })
    const a = r2.kids.at(0)
    const kids = a.kids
    c2.transaction(() => { r2.kids.pop() })
    expect(isAlive(a)).toBe(false)
    expectCode(() => kids.getById('x'), 'DEAD_INSTANCE')
  })
})

describe('choice 63: getById inside transactions', () => {
  it('63.4 inside a transaction it reads the state of the transaction: found after a push and after a move in, not found after a remove and after a move out, though the node is alive until the commit', () => {
    const { c, root } = boardRig()
    const t0 = root.todos.at(0)
    const t0Id = idOf(t0)
    const old = root.archive.at(0)
    c.transaction(() => {
      root.todos.push(entry('fresh'))
      expect(root.todos.getById('fresh')).toBe(root.todos.at(3))
      root.todos.push(old)
      expect(root.todos.getById(idOf(old))).toBe(old)
      expect(root.archive.getById(idOf(old))).toBeUndefined()
      const gone = root.todos.shift()
      expect(gone).toBe(t0)
      expect(isAlive(t0)).toBe(true)
      expect(root.todos.getById(t0Id)).toBeUndefined()
      root.archive.push(root.todos.at(0)) // moved out of todos
      expect(root.todos.getById(idOf(root.archive.at(root.archive.length - 1)))).toBeUndefined()
    })
    expect(root.todos.getById('fresh')).toBeDefined()
    expect(root.todos.getById(t0Id)).toBeUndefined()
  })

  it('63.5 after an abandoned nested transaction and after a refused root transaction it answers as before', () => {
    const { c, root } = boardRig()
    const t1 = root.todos.at(1)
    const id1 = idOf(t1)
    c.transaction(() => {
      c.transaction(() => { root.todos.splice(1, 1); root.todos.push(entry('inner')); return refuse('no') })
      expect(root.todos.getById(id1)).toBe(t1)
      expect(root.todos.getById('inner')).toBeUndefined()
    })
    const result = c.transaction(() => {
      root.todos.splice(1, 1)
      root.todos.push(entry('outer'))
      return refuse('no')
    })
    expect(result.reason).toBe('no')
    expect(root.todos.getById(id1)).toBe(t1)
    expect(root.todos.getById('outer')).toBeUndefined()
  })
})

describe('choice 63: what wakes the reader of getById', () => {
  it('63.6 its reader wakes when its element is removed (it then gets undefined) and when it comes back with the same id (an entry that carries the $id, in a later step)', () => {
    const { c, root } = boardRig()
    const id = idOf(root.todos.at(1))
    const w = watch(c, () => root.todos.getById(id))
    expect(w.runs).toBe(1)
    c.transaction(() => { root.todos.splice(1, 1) })
    expect(w.runs).toBe(2)
    expect(w.last).toBeUndefined()
    c.transaction(() => { root.todos.push(entry(id, 'back')) })
    expect(w.runs).toBe(3)
    expect((w.last as any).title).toBe('back')
    expect(w.last).toBe(root.todos.getById(id))
  })

  it('63.7 its reader is not woken by a push, an unshift, the removal of another element, a move, a swap, a sort, a reverse, nor by a move of its own element inside the list', () => {
    const { c, root } = boardRig()
    c.transaction(() => { root.todos.push(todo('t3'), todo('t4')) })
    const mine = root.todos.at(2)
    const mineId = idOf(mine)
    const w = watch(c, () => root.todos.getById(mineId))
    const steps: Array<[string, () => void]> = [
      ['push', () => root.todos.push(todo('p'))],
      ['unshift', () => root.todos.unshift(todo('u'))],
      ['removal of another', () => root.todos.splice(0, 1)],
      ['move of another', () => root.todos.move(0, 2)],
      ['swap of others', () => root.todos.swap(0, 1)],
      ['sort', () => root.todos.sort((a: any, b: any) => a.title.localeCompare(b.title))],
      ['reverse', () => root.todos.reverse()],
      ['move of its own', () => root.todos.move(root.todos.indexOf(mine), 0)],
      ['swap of its own', () => root.todos.swap(root.todos.indexOf(mine), root.todos.length - 1)],
      ['insert', () => root.todos.insert(1, todo('i'))],
      // the swap of its own element left it at the tail: bring it to the front so that the pop removes another one
      ['pop of another', () => { if (root.todos.at(root.todos.length - 1) === mine) root.todos.move(root.todos.length - 1, 0); root.todos.pop() }],
    ]
    for (const [name, step] of steps) {
      c.transaction(step)
      expect([name, w.runs]).toEqual([name, 1])
    }
    expect(w.last).toBe(mine)
  })

  it('63.8 an absent id is watched: the reader wakes when an element with that id arrives (moved in from another list, born from an entry with that $id), and at no other arrival', () => {
    const { c, root } = boardRig()
    const w = watch(c, () => root.todos.getById('ghost'))
    const moved = root.archive.at(0)
    const x = watch(c, () => root.todos.getById(idOf(moved)))
    c.transaction(() => { root.todos.push(entry('other')) })
    c.transaction(() => { root.archive.push(entry('ghost2')) })
    expect([w.runs, x.runs]).toEqual([1, 1])
    c.transaction(() => { root.todos.push(moved) })
    expect([w.runs, x.runs]).toEqual([1, 2])
    expect(x.last).toBe(moved)
    c.transaction(() => { root.todos.push(entry('ghost', 'boo')) })
    expect(w.runs).toBe(2)
    expect((w.last as any).title).toBe('boo')
  })

  it('63.9 what the reader reads on the element is read as usual: a write of its title wakes it, a write of the title of another element does not', () => {
    const { c, root } = boardRig()
    const mine = root.todos.at(1)
    const w = watch(c, () => root.todos.getById(idOf(mine))?.title)
    c.transaction(() => { root.todos.at(0).title = 'other' })
    expect(w.runs).toBe(1)
    c.transaction(() => { mine.title = 'mine' })
    expect(w.runs).toBe(2)
    expect(w.last).toBe('mine')
  })

  it('63.10 an element moved to another list: the reader of the first list wakes and gets undefined, the reader of the second wakes and gets the same object', () => {
    const { c, root } = boardRig()
    const el = root.todos.at(1)
    const first = watch(c, () => root.todos.getById(idOf(el)))
    const second = watch(c, () => root.archive.getById(idOf(el)))
    expect(second.last).toBeUndefined()
    c.transaction(() => { root.archive.push(el) })
    expect([first.runs, second.runs]).toEqual([2, 2])
    expect(first.last).toBeUndefined()
    expect(second.last).toBe(el)
    expect(isAlive(el)).toBe(true)
  })

  it('63.11 a replaced element is a removed one: after replaceAt(i, x) and after set(i, instance) the reader of getById(old id) wakes and gets undefined; getById(idOf(x)) gives x', () => {
    const { c, root } = boardRig()
    for (const how of ['replaceAt', 'set'] as const) {
      const old = root.todos.at(1)
      const oldId = idOf(old)
      const w = watch(c, () => root.todos.getById(oldId))
      let x: any
      c.transaction(() => {
        x = c.create(Todo, todo(`x-${how}`))
        if (how === 'replaceAt') root.todos.replaceAt(1, x)
        else root.todos.set(1, x)
      })
      expect([how, w.runs]).toEqual([how, 2])
      expect(w.last).toBeUndefined()
      expect(root.todos.getById(idOf(x))).toBe(x)
      expect(root.todos.getById(oldId)).toBeUndefined()
    }
  })

  it('63.12 plain data merged into the element (set(i, entry) without $id, an array assigned to the field that keeps it): the reader of getById is not woken, the reader of a changed field is', () => {
    const { c, root } = boardRig()
    const mine = root.todos.at(1)
    const byId = watch(c, () => root.todos.getById(idOf(mine)))
    const title = watch(c, () => root.todos.getById(idOf(mine))?.title)
    c.transaction(() => { root.todos.set(1, todo('merged')) })
    expect(root.todos.at(1)).toBe(mine)
    expect([byId.runs, title.runs]).toEqual([1, 2])
    c.transaction(() => { root.todos = [todo('t0'), todo('again'), todo('t2')] })
    expect(root.todos.at(1)).toBe(mine)
    expect([byId.runs, title.runs]).toEqual([1, 3])
    expect(title.last).toBe('again')
  })

  it('63.13 the child pattern: one reader per element through getById(id) and one parent that iterates the ids; a write of one title runs one child; a push runs the parent and no child; a removal runs the parent and the child of the removed element, which gets undefined; no reader ever reads a dead node', () => {
    const { c, root } = boardRig()
    const parent = watch(c, () => root.todos.toArray().map((t: any) => idOf(t)))
    const children = new Map<string, { runs: number; last: unknown }>()
    for (const id of parent.last as string[]) {
      const child = { runs: 0, last: undefined as unknown }
      children.set(id, child)
      c.autorun(() => {
        child.runs++
        const t = root.todos.getById(id)
        if (t !== undefined) expect(isAlive(t)).toBe(true)
        child.last = t?.title
      })
    }
    const ids = [...children.keys()]
    const runsOfChildren = (): number[] => ids.map(id => children.get(id)!.runs)
    c.transaction(() => { root.todos.at(1).title = 'changed' })
    expect([parent.runs, runsOfChildren()]).toEqual([1, [1, 2, 1]])
    c.transaction(() => { root.todos.push(todo('new')) })
    expect([parent.runs, runsOfChildren()]).toEqual([2, [1, 2, 1]])
    c.transaction(() => { root.todos.splice(0, 1) })
    expect([parent.runs, runsOfChildren()]).toEqual([3, [2, 2, 1]])
    expect(children.get(ids[0])!.last).toBeUndefined()
  })

  it('63.14 replica: getById gives on the replica the element of the same id as on the source, and its reader wakes for the same batches', () => {
    const { c, root } = boardRig()
    const replica = replicaOf(Board, c)
    c.subscribe((b: any) => feed(replica, b))
    const id = idOf(root.todos.at(1))
    expect(replica.root.todos.getById(id)).toBe(replica.root.todos.at(1))
    const src = watch(c, () => root.todos.getById(id))
    const rep = watch(replica, () => replica.root.todos.getById(id))
    c.transaction(() => { root.todos.push(todo('p')); root.todos.move(0, 2) })
    expect([src.runs, rep.runs]).toEqual([1, 1])
    c.transaction(() => { root.todos.at(1).title = 'w' })
    expect([src.runs, rep.runs]).toEqual([1, 1]) // the reader read only the presence
    c.transaction(() => { root.todos.splice(root.todos.indexOf(root.todos.getById(id)), 1) })
    expect([src.runs, rep.runs]).toEqual([2, 2])
    expect(rep.last).toBeUndefined()
    c.transaction(() => { root.todos.push(entry(id)) })
    expect([src.runs, rep.runs]).toEqual([3, 3])
    expect(idOf(rep.last)).toBe(id)
  })
})

describe('choice 63: the root list of an observable() container', () => {
  beforeEach(() => { resetShared({ origin: 'p', inverse: true }) })

  it('63.15 getById(idOf(obj)) is the object, undefined after its removal, and its reader follows the same rule', () => {
    const root: any = sharedContainer().root
    const a: any = observable({ n: 1 })
    const b: any = observable({ n: 2 })
    const aId = idOf(a)
    expect(root.getById(aId)).toBe(a)
    expect(root.getById('nope')).toBeUndefined()
    expect(root.getById(7)).toBeUndefined()
    let runs = 0
    let last: unknown
    autorun(() => { runs++; last = root.getById(aId) })
    const other = observable({ n: 3 }) // an arrival of another object
    expect(runs).toBe(1)
    update(() => { b.n = 5 })()
    expect(runs).toBe(1)
    update(() => { destroy(a) })()
    expect(runs).toBe(2)
    expect(last).toBeUndefined()
    expect(root.getById(aId)).toBeUndefined()
    expect(root.getById(idOf(other))).toBe(other)
  })
})

describe('choice 63: untracked', () => {
  it('63.16 inside container.untracked, getById subscribes to nothing', () => {
    const { c, root } = boardRig()
    const id = idOf(root.todos.at(1))
    const w = watch(c, () => c.untracked(() => root.todos.getById(id)))
    expect(w.last).toBe(root.todos.at(1))
    c.transaction(() => { root.todos.splice(1, 1) })
    expect(w.runs).toBe(1)
    const absent = watch(c, () => c.untracked(() => root.todos.getById('ghost')))
    c.transaction(() => { root.todos.push(entry('ghost')) })
    expect(absent.runs).toBe(1)
    expect(copyOf(absent.runs)).toBe(1)
  })
})
