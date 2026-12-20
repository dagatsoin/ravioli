/**
 * `list.replaceAt(index, item)` (spec/API.md section 5, "Replacing one element"; choice 64, tests 1 to 17): `splice(i, 1, x)`
 * said plainly: the occupant leaves, `item` takes the position, the old occupant is returned; the patches are `remove` then
 * `add` with `after`; the index is checked (`INVALID_VALUE`); an entry makes a new node (where `set(i, entry)` reconciles);
 * decision B for the readers of the slot. Public API only, rigs with `inverse: true`. Written before the code: red until the
 * member exists (every test fails with "replaceAt is not a function").
 */
import { idOf, isAlive, list, model, nullable, observable, refuse, resetShared, sharedContainer, str, update, autorun } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { Board, boardRig, copyOf, expectCode, feed, replicaOf, rigOf, todo, Todo, Tree, wireOf } from './fixtures'
import { holder, watch } from './instance-assign-rig'

const Squad = model('Squad', { name: str, lead: Todo, members: list(Todo), spare: nullable(Todo) })
const squadRig = () => rigOf(Squad, { name: 's', lead: todo('lead'), members: [todo('m0'), todo('m1')], spare: todo('spare') }, { inverse: true })
const opsOf = (b: any, which: 'patches' | 'inverse' = 'patches'): string[] => b[which].map((p: any) => p.op)
const entry = (title = 'e'): any => todo(title)

describe('choice 64: replaceAt, what it does', () => {
  it('64.1 replaceAt(i, created instance): the instance is at position i, the same object, with the id of its creation; the length is unchanged; the old occupant is returned, alive inside the step, dead after the commit with its subtree', () => {
    const { c, root } = rigOf(Tree, { name: 'r', kids: [{ name: 'a', kids: [{ name: 'a1' }] }, { name: 'b' }, { name: 'c' }] }, { inverse: true })
    const old = root.kids.at(1)
    const oldId = idOf(old)
    const a = root.kids.at(0)
    const a1 = a.kids.at(0)
    let made: any
    let madeId = ''
    let returned: any
    c.transaction(() => {
      made = c.create(Tree, { name: 'n', kids: [{ name: 'n1' }] })
      madeId = idOf(made)
      returned = root.kids.replaceAt(1, made)
      expect(returned).toBe(old)
      expect(isAlive(old)).toBe(true)
      expect(root.kids.at(1)).toBe(made)
      expect(root.kids.length).toBe(3)
    })
    expect(root.kids.at(1)).toBe(made)
    expect(idOf(made)).toBe(madeId)
    expect(madeId).not.toBe(oldId)
    expect(root.kids.length).toBe(3)
    expect(isAlive(old)).toBe(false)
    const n1 = made.kids.at(0)
    expect(isAlive(n1)).toBe(true)
    // the subtree of an old occupant dies with it
    c.transaction(() => { root.kids.replaceAt(0, c.create(Tree, { name: 'z' })) })
    expect(isAlive(a)).toBe(false)
    expect(isAlive(a1)).toBe(false)
  })

  it('64.2 the patches are remove then add with after (the left neighbour; null at position 0), the inverse undoes them; both replay on a JSON copy; never a replace', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    for (const index of [1, 0, 2]) {
      const before = wireOf(c)
      const oldId = idOf(root.todos.at(index))
      const left = index === 0 ? null : idOf(root.todos.at(index - 1))
      let madeId = ''
      c.transaction(() => { const x = c.create(Todo, todo(`n${index}`)); madeId = idOf(x); root.todos.replaceAt(index, x) })
      const batch = batches[batches.length - 1]
      expect(batch.patches).toHaveLength(2)
      expect(batch.patches[0]).toEqual({ op: 'remove', path: `/todos/${oldId}` })
      expect(batch.patches[1]).toMatchObject({ op: 'add', path: `/todos/${madeId}`, after: left })
      expect(opsOf(batch)).not.toContain('replace')
      expect(opsOf(batch, 'inverse')).not.toContain('replace')
      const after = wireOf(c)
      expect(fingerprint(applyPatches(before, copyOf(batch.patches)))).toBe(fingerprint(after))
      expect(fingerprint(applyPatches(after, copyOf(batch.inverse)))).toBe(fingerprint(before))
    }
  })

  it('64.3 an entry makes a new node: another id than the occupant\'s (where set(i, entry) keeps the occupant)', () => {
    const { c, root } = boardRig({ inverse: true })
    const occupant = root.todos.at(1)
    const id = idOf(occupant)
    c.transaction(() => { root.todos.set(1, entry('set')) })
    expect(root.todos.at(1)).toBe(occupant)
    expect(idOf(root.todos.at(1))).toBe(id)
    let returned: any
    c.transaction(() => { returned = root.todos.replaceAt(1, entry('replaced') as any) })
    expect(returned).toBe(occupant)
    expect(root.todos.at(1)).not.toBe(occupant)
    expect(idOf(root.todos.at(1))).not.toBe(id)
    expect(root.todos.at(1).title).toBe('replaced')
    expect(isAlive(occupant)).toBe(false)
    expect(root.todos.length).toBe(3)
  })

  it('64.4 a list of primitives: the cell is another one (remove and add), the value is at position i', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const before = wireOf(c)
    let returned: any
    c.transaction(() => { returned = root.tags.replaceAt(0, 'z') })
    expect(returned).toBe('x')
    expect(root.tags.toArray()).toEqual(['z', 'y'])
    expect(opsOf(batches[0])).toEqual(['remove', 'add'])
    expect(batches[0].patches[1]).toMatchObject({ op: 'add', value: 'z', after: null })
    expect(batches[0].patches[1].path).not.toBe(batches[0].patches[0].path)
    expect(fingerprint(applyPatches(before, copyOf(batches[0].patches)))).toBe(fingerprint(wireOf(c)))
    c.transaction(() => { root.tags.set(1, 'w') }) // set rewrites the cell in place
    expect(opsOf(batches[1])).toEqual(['replace'])
  })
})

describe('choice 64: the index and the instance', () => {
  it('64.5 an index out of range is INVALID_VALUE and nothing changes: -1, length, 1.5, NaN, any index on an empty list; the transaction is doomed as for any mutator error', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const ids = root.todos.toArray().map((t: any) => idOf(t))
    for (const bad of [-1, 3, 4, 1.5, NaN, Infinity, 1e9]) {
      expectCode(() => c.transaction(() => { root.todos.replaceAt(bad, c.create(Todo, todo('x'))) }), 'INVALID_VALUE')
    }
    expect(root.todos.toArray().map((t: any) => idOf(t))).toEqual(ids)
    expect(batches).toHaveLength(0)
    expectCode(() => c.transaction(() => {
      try { root.todos.replaceAt(-1, entry()) } catch (e) { /* caught inside */ }
      root.name = 'kept?'
    }), 'TRANSACTION_DOOMED')
    expect(root.name).toBe('b')
    c.transaction(() => { root.archive.clear() })
    expectCode(() => c.transaction(() => { root.archive.replaceAt(0, entry()) }), 'INVALID_VALUE')
    expect(root.archive.length).toBe(0)
  })

  it('64.6 the same instance: replaceAt(i, list.at(i)) returns it, no batch, nobody wakes', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const at = root.todos.at(1)
    const readers = [
      watch(c, () => root.todos.at(1)), watch(c, () => root.todos.at(1).title), watch(c, () => root.todos.toArray().length),
      watch(c, () => root.todos.getById(idOf(at))), watch(c, () => [...root.todos].map((t: any) => t.title)),
    ]
    let returned: any
    c.transaction(() => { returned = root.todos.replaceAt(1, at) })
    expect(returned).toBe(at)
    expect(root.todos.at(1)).toBe(at)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(readers.map(r => r.runs)).toEqual([1, 1, 1, 1, 1])
    expect(isAlive(at)).toBe(true)
  })

  it('64.7 an instance of the same list at another position: ALREADY_IN_LIST', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const first = root.todos.at(0)
    expectCode(() => c.transaction(() => { root.todos.replaceAt(2, first) }), 'ALREADY_IN_LIST')
    expectCode(() => c.transaction(() => { root.todos.replaceAt(0, root.todos.at(1)) }), 'ALREADY_IN_LIST')
    expect(root.todos.at(0)).toBe(first)
    expect(root.todos.length).toBe(3)
    expect(batches).toHaveLength(0)
  })

  it('64.8 a node that sits elsewhere is moved: from another list (which gets shorter), from a nullable field (which becomes null), from a required field (REQUIRED_SLOT_VACATED at the commit); the patches are remove then moves; its own readers stay with it', () => {
    const { c, root, batches } = squadRig()
    const fromList = root.members.at(0)
    // from another list
    const { c: bc, root: board, batches: bb } = boardRig({ inverse: true })
    const archived = board.archive.at(0)
    const readerOnMoved = watch(bc, () => archived.title)
    const oldOcc = board.todos.at(1)
    bc.transaction(() => { board.todos.replaceAt(1, archived) })
    expect(board.todos.at(1)).toBe(archived)
    expect(board.archive.length).toBe(0)
    expect(isAlive(archived)).toBe(true)
    expect(isAlive(oldOcc)).toBe(false)
    expect(opsOf(bb[0])[0]).toBe('remove')
    expect(opsOf(bb[0]).slice(1).every((o: string) => o === 'move')).toBe(true)
    expect(opsOf(bb[0]).length).toBeGreaterThan(1)
    bc.transaction(() => { archived.title = 'moved' })
    expect(readerOnMoved.runs).toBe(2)
    expect(readerOnMoved.last).toBe('moved')
    // from a nullable field
    const spare = root.spare
    c.transaction(() => { root.members.replaceAt(1, spare) })
    expect(root.members.at(1)).toBe(spare)
    expect(root.spare).toBeNull()
    expect(isAlive(spare)).toBe(true)
    expect(opsOf(batches[batches.length - 1])[0]).toBe('remove')
    // from a required field
    const lead = root.lead
    const stored = batches.length
    expectCode(() => c.transaction(() => { root.members.replaceAt(0, lead) }), 'REQUIRED_SLOT_VACATED')
    expect(root.lead).toBe(lead)
    expect(root.members.at(0)).toBe(fromList)
    expect(batches).toHaveLength(stored)
  })

  it('64.9 the old occupant put elsewhere in the same step is alive: archive.push(todos.replaceAt(0, x)) is a move, no remove', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const old = root.todos.at(0)
    const oldId = idOf(old)
    const before = wireOf(c)
    c.transaction(() => { root.archive.push(root.todos.replaceAt(0, c.create(Todo, todo('x')))) })
    expect(isAlive(old)).toBe(true)
    expect(root.archive.at(root.archive.length - 1)).toBe(old)
    expect(idOf(old)).toBe(oldId)
    expect(root.todos.at(0).title).toBe('x')
    expect(opsOf(batches[0])).not.toContain('remove')
    expect(opsOf(batches[0])).toContain('move')
    expect(fingerprint(applyPatches(before, copyOf(batches[0].patches)))).toBe(fingerprint(wireOf(c)))
    expect(fingerprint(applyPatches(wireOf(c), copyOf(batches[0].inverse)))).toBe(fingerprint(before))
  })

  it('64.10 CYCLE and CROSS_CONTAINER_MOVE as for splice', () => {
    const { c, root } = rigOf(Tree, { name: 'r', kids: [{ name: 'a', kids: [{ name: 'a1', kids: [{ name: 'a2' }] }] }] })
    const a = root.kids.at(0)
    const a1 = a.kids.at(0)
    expectCode(() => c.transaction(() => { a1.kids.replaceAt(0, a) }), 'CYCLE')
    expectCode(() => c.transaction(() => { a1.kids.replaceAt(0, a1) }), 'CYCLE')
    expect(root.kids.at(0)).toBe(a)
    expect(a1.kids.at(0).name).toBe('a2')
    const one = boardRig()
    const two = boardRig()
    expectCode(() => one.c.transaction(() => { one.root.archive.replaceAt(0, two.root.todos.at(0)) }), 'CROSS_CONTAINER_MOVE')
    expect(two.root.todos.length).toBe(3)
    expect(one.root.archive.length).toBe(1)
  })
})

describe('choice 64: what wakes (decision B)', () => {
  it('64.11 the readers of at(i), of at(i).title and of the iteration wake, with equal content too; the readers of another position and of length do not', () => {
    for (const same of [true, false]) {
      const { c, root } = boardRig({ inverse: true })
      const r = {
        at: watch(c, () => root.todos.at(1)),
        title: watch(c, () => root.todos.at(1).title),
        iter: watch(c, () => root.todos.toArray().map((t: any) => t.title)),
        spread: watch(c, () => [...root.todos].length),
        other: watch(c, () => root.todos.at(0)),
        otherTitle: watch(c, () => root.todos.at(2).title),
        length: watch(c, () => root.todos.length),
      }
      c.transaction(() => { root.todos.replaceAt(1, c.create(Todo, todo(same ? 't1' : 'different'))) })
      expect([same, r.at.runs, r.title.runs, r.iter.runs, r.spread.runs]).toEqual([same, 2, 2, 2, 2])
      expect([same, r.other.runs, r.otherTitle.runs, r.length.runs]).toEqual([same, 1, 1, 1])
    }
  })

  it('64.12 the reader of getById(old id) wakes and gets undefined', () => {
    const { c, root } = boardRig({ inverse: true })
    const old = root.todos.at(1)
    const oldId = idOf(old)
    const otherId = idOf(root.todos.at(2))
    const w = watch(c, () => root.todos.getById(oldId))
    const other = watch(c, () => root.todos.getById(otherId))
    let made: any
    c.transaction(() => { made = c.create(Todo, todo('t1')); root.todos.replaceAt(1, made) })
    expect(w.runs).toBe(2)
    expect(w.last).toBeUndefined()
    expect(other.runs).toBe(1)
    expect(root.todos.getById(idOf(made))).toBe(made)
  })

  it('64.13 a reader that holds the old element: not woken when what it read is equal, and handed over to the new one (a later write wakes it); woken when a value differs', () => {
    const { c, root } = boardRig({ inverse: true })
    // a holder: a variable that a parent reader of the position refreshes (a closure nobody refreshes would read the dead node)
    const held1 = holder(c, () => root.todos.at(1), t => t.title)
    let made: any
    c.transaction(() => { made = c.create(Todo, todo('t1')); root.todos.replaceAt(1, made) })
    expect(held1.runs).toBe(1)
    expect(held1.held()).toBe(made)
    c.transaction(() => { made.title = 'later' })
    expect(held1.runs).toBe(2)
    expect(held1.last).toBe('later')

    const holder2 = holder(c, () => root.todos.at(0), t => t.title)
    c.transaction(() => { root.todos.replaceAt(0, c.create(Todo, todo('other'))) })
    expect(holder2.runs).toBe(2)
  })

  it('64.14 inside a root transaction nothing wakes before the commit; two replaceAt of the same position: the old occupant against the last one, the first value is dead', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const old = root.todos.at(1)
    const oldId = idOf(old)
    const at = watch(c, () => root.todos.at(1))
    const title = watch(c, () => root.todos.at(1).title)
    let first: any
    let second: any
    let r1: any
    let r2: any
    c.transaction(() => {
      first = c.create(Todo, todo('first'))
      second = c.create(Todo, todo('second'))
      r1 = root.todos.replaceAt(1, first)
      expect([at.runs, title.runs]).toEqual([1, 1])
      r2 = root.todos.replaceAt(1, second)
      expect([at.runs, title.runs]).toEqual([1, 1])
      expect(isAlive(first)).toBe(true)
    })
    expect(r1).toBe(old)
    expect(r2).toBe(first)
    expect(root.todos.at(1)).toBe(second)
    expect(isAlive(first)).toBe(false)
    expect(isAlive(old)).toBe(false)
    expect([at.runs, title.runs]).toEqual([2, 2])
    expect(batches).toHaveLength(1)
    expect(opsOf(batches[0])).toEqual(['remove', 'add'])
    expect(batches[0].patches[0].path).toBe(`/todos/${oldId}`)
    expect(batches[0].patches[1].path).toBe(`/todos/${idOf(second)}`)
  })

  it('64.15 inside an abandoned nested transaction and a refused root one: the old occupant is at its position, the same object, with its readers; a value created inside is dead; no patch; nobody wakes; the ids minted afterwards are those of the transaction without it', () => {
    const run = (withAbandoned: boolean): any => {
      const { c, root, batches } = boardRig({ inverse: true })
      const old = root.todos.at(1)
      const readers = [watch(c, () => root.todos.at(1)), watch(c, () => root.todos.at(1).title), watch(c, () => root.todos.getById(idOf(old)))]
      let inside: any
      let refusedInside: any
      if (withAbandoned) {
        c.transaction(() => {
          const result = c.transaction(() => {
            inside = c.create(Todo, todo('inside'))
            root.todos.replaceAt(1, inside)
            return refuse('no')
          })
          expect(result.reason).toBe('no')
          expect(root.todos.at(1)).toBe(old)
          expect(isAlive(old)).toBe(true)
          expect(isAlive(inside)).toBe(false)
        })
        const result = c.transaction(() => { refusedInside = c.create(Todo, todo('r')); root.todos.replaceAt(1, refusedInside); return refuse('root') })
        expect(result.reason).toBe('root')
        expect(isAlive(refusedInside)).toBe(false)
        expect(batches).toHaveLength(0)
        expect(readers.map(r => r.runs)).toEqual([1, 1, 1])
        expect(root.todos.at(1)).toBe(old)
      }
      c.transaction(() => { old.title = 'still mine' }) // its readers are still on it
      expect(readers[1].runs).toBe(2)
      let made: any
      c.transaction(() => { made = c.create(Todo, todo('after')); root.todos.push(made) })
      return { id: idOf(made), ids: root.todos.toArray().map((t: any) => idOf(t)) }
    }
    const a = run(true)
    const b = run(false)
    expect(a.ids).toEqual(b.ids)
    expect(a.id).toBe(b.id) // nothing was minted by the abandoned calls
  })
})

describe('choice 64: replica and observable lists', () => {
  it('64.16 replica: the batch of a replaceAt applies, the element has the id of the wire, the readers of the replica wake as those of the source', () => {
    const { c, root } = boardRig({ inverse: true })
    const replica = replicaOf(Board, c)
    c.subscribe((b: any) => feed(replica, b))
    const rr = replica.root
    const oldId = idOf(root.todos.at(1))
    const src = [watch(c, () => root.todos.at(1)), watch(c, () => root.todos.at(0)), watch(c, () => root.todos.getById(oldId)), watch(c, () => root.todos.length)]
    const rep = [watch(replica, () => rr.todos.at(1)), watch(replica, () => rr.todos.at(0)), watch(replica, () => rr.todos.getById(oldId)), watch(replica, () => rr.todos.length)]
    c.transaction(() => { root.todos.replaceAt(1, c.create(Todo, todo('t1'))) })
    expect(rr.todos.length).toBe(3)
    expect(idOf(rr.todos.at(1))).toBe(idOf(root.todos.at(1)))
    expect(idOf(rr.todos.at(1))).not.toBe(oldId)
    expect(rr.todos.at(1).title).toBe('t1')
    expect(rr.todos.getById(oldId)).toBeUndefined()
    expect(wireOf(replica)).toEqual(wireOf(c))
    expect(rep.map(r => r.runs)).toEqual(src.map(r => r.runs))
    expect(src.map(r => r.runs)).toEqual([2, 1, 2, 1])
  })

  it('64.17 an observable list: replaceAt with a plain object makes a new object; with an observable object, that object', () => {
    resetShared({ origin: 'p', inverse: true })
    const o: any = observable({ rows: [{ v: 1 }, { v: 2 }, { v: 3 }] })
    const first = o.rows.at(0)
    let returned: any
    update(() => { returned = o.rows.replaceAt(0, { v: 9 }) })()
    expect(returned).toBe(first)
    expect(o.rows.at(0)).not.toBe(first)
    expect(o.rows.at(0).v).toBe(9)
    expect(isAlive(first)).toBe(false)
    const p: any = observable({ v: 7 })
    update(() => { o.rows.replaceAt(1, p) })()
    expect(o.rows.at(1)).toBe(p)
    expect(p.v).toBe(7)
    expect(isAlive(p)).toBe(true)
    expect(o.rows.length).toBe(3)
    expect(sharedContainer().root.toArray()).not.toContain(p) // moved out of the root list
    let runs = 0
    autorun(() => { runs++; void o.rows.at(2) })
    update(() => { o.rows.replaceAt(0, { v: 0 }) })()
    expect(runs).toBe(1)
  })
})
