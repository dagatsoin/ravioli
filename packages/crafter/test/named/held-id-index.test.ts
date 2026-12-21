/**
 * The id index through a held step (spec/API.md section 3, "A held step", HS1 to HS17; choice 67): what a developer sees
 * of an id while a step that removed its node is held, after `undo()`, after `release()`. Pins the behaviour that the
 * undo-cost fix (a marker kept in the container's id index during a held step instead of deleting the key) must keep.
 * Public API only, through `any`. Green on the code before the fix. The rig is in hold-undo-rig.ts.
 *
 * Where an id is resolved by the API: `list.getById` (section 5, choice 63), `idOf`, `isAlive`, an entry that carries
 * `$id` (section 4: a `$id` that no instance holds, or a dead one, is a node born with that id), `create` (DUPLICATE_ID),
 * references, `getSnapshot()`, `getHydration()`.
 *
 * No test counts work through a public hook: API.md and the existing tests offer none, so there is no size-independence
 * test here (G3 of choice 67 is a bench, not a test).
 *
 * [SPEC-SILENT] marks a reading the spec does not state.
 */
import { CrafterError, idOf, isAlive, refuse } from '../../src'
import { expectCode, Todo, todo } from './fixtures'
import { boom, docTable, R, rig, show, stateOf } from './hold-undo-rig'

const idsOf = (l: any): string[] => l.toArray().map((x: any) => idOf(x))
const fresh = (id: string, title = 'new'): any => ({ $id: id, title, done: false })

/** The state a reader sees: the whole snapshot as text, the ids of the lists and the references. */
function look(r: R): any {
  return {
    snapshot: JSON.stringify(r.c.getSnapshot()),
    todos: idsOf(r.root.todos),
    archive: idsOf(r.root.archive),
    widgets: idsOf(r.root.widgets),
    fav: r.root.fav === null ? null : idOf(r.root.fav),
    wref: r.root.wref === null ? null : idOf(r.root.wref),
    batchId: r.c.batchId,
  }
}

describe('while a step that removed a node with an id is held (HS5, HS13 b; section 5 getById)', () => {
  it('HS5. the id resolves to nothing: getById on every list, the snapshot, isAlive; the instance is dead', () => {
    const r = rig('both')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    expect(r.c.held).toBeDefined()
    expect(r.root.todos.getById(id)).toBeUndefined()
    expect(r.root.archive.getById(id)).toBeUndefined()
    expect(isAlive(t1)).toBe(false)
    expectCode(() => t1.title, 'DEAD_INSTANCE')
    expect(idsOf(r.root.todos)).not.toContain(id)
    expect(JSON.stringify(r.c.getSnapshot())).not.toContain('"t1"')
    expectCode(() => r.c.getHydration(), 'STEP_HELD')
  })

  it('HS5, HS13 b. a reference to it behaves as to a removed item: nullified at the commit, read as null', () => {
    const r = rig('listener')
    expect(idOf(r.root.fav)).toBe(idOf(r.root.todos.at(1)))
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    expect(r.root.fav).toBeNull()
    expect(r.root.todos.length).toBe(2)
  })

  it('HS5. a removed node whose subtree has ids: parent and child ids resolve to nothing (nested ids)', () => {
    const r = rig('listener')
    const w = r.root.widgets.at(0)
    const wid = idOf(w)
    const kidNode = w.kid
    const kid = idOf(kidNode)
    r.c.hold((root: any) => { root.widgets.shift() })
    expect(r.root.widgets.getById(wid)).toBeUndefined()
    expect(r.root.widgets.getById(kid)).toBeUndefined()
    expect(isAlive(w)).toBe(false)
    expect(isAlive(kidNode)).toBe(false)
    expect(r.root.wref).toBeNull()
    expect(idsOf(r.root.widgets)).toEqual([])
  })

  it('HS5, HS13 c. a node born in the held step has its id resolved while held, and none after undo', () => {
    const r = rig('listener')
    let id = ''
    r.c.hold((root: any) => {
      const t = r.c.create(Todo, todo('born'))
      id = idOf(t)
      root.todos.push(t)
    })
    expect(r.root.todos.getById(id)).toBeDefined()
    expect(r.c.held.undo()).toBe(true)
    expect(r.root.todos.getById(id)).toBeUndefined()
  })
})

describe('after undo() (HS13 a, b, e; HS14)', () => {
  it('HS13 a, b. the item, its id and every reference to it are back exactly as before; no batch left', () => {
    const r = rig('both')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    const before = look(r)
    const hyd = show(r.c)
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    expect(r.c.held.undo()).toBe(true)
    expect(look(r)).toEqual(before)
    expect(show(r.c)).toEqual(hyd)
    expect(r.root.todos.getById(id)).toBe(t1)
    expect(isAlive(t1)).toBe(true)
    expect(idOf(t1)).toBe(id)
    expect(r.root.fav).toBe(t1)
    expect(r.got).toHaveLength(0)
    expect(r.c.held).toBeUndefined()
  })

  it('HS13 a, e. after the undo the removal can be done again (and undone again): the same results every time', () => {
    const r = rig('listener')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    const before = look(r)
    for (let i = 0; i < 3; i++) {
      r.c.hold((root: any) => { root.todos.splice(1, 1) })
      expect(r.root.todos.getById(id)).toBeUndefined()
      expect(r.c.held.undo()).toBe(true)
      expect(r.root.todos.getById(id)).toBe(t1)
      expect(look(r)).toEqual(before)
    }
  })

  it('HS13 b. the same removal after an undo, then released: the id is free', () => {
    const r = rig('listener')
    const id = idOf(r.root.todos.at(1))
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    r.c.held.undo()
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    r.c.held.release()
    expect(r.root.todos.getById(id)).toBeUndefined()
    r.c.transaction((root: any) => { root.pinned = fresh(id) })
    expect(idOf(r.root.pinned)).toBe(id)
  })

  it('HS13 b. patches and listeners: an undone step gave no batch, the next step has the number of the undone one', () => {
    const r = rig('both')
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    r.c.held.undo()
    r.c.transaction((root: any) => { root.name = 'x' })
    expect(r.got).toHaveLength(1)
    expect(r.got[0].id).toBe(2)
    expect(r.got[0].patches.every((p: any) => !String(p.path).includes('todos'))).toBe(true)
  })

  it('HS13 a, b. a node moved in a list by the step and removed with a nested id removal: undo gives the table back', () => {
    const r = rig('listener')
    const table = docTable(r.root)
    r.c.hold((root: any) => { root.todos.splice(0, 2); root.widgets.shift(); root.archive.shift() })
    expect(r.c.held.undo()).toBe(true)
    const after = docTable(r.root)
    expect([...after.keys()].sort()).toEqual([...table.keys()].sort())
    for (const [id, inst] of table) {
      expect(after.get(id)).toBe(inst)
      expect(isAlive(inst)).toBe(true)
    }
    expect(r.root.wref).toBe(r.root.widgets.at(0))
  })
})

describe('after release() (HS9 a, b; T20; section 4 entries with $id)', () => {
  it('HS9 a. the id is free: an item with the same id is created in a later step and resolves to the new item', () => {
    const r = rig('both')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    r.c.held.release()
    expect(r.c.held).toBeUndefined()
    expect(r.root.todos.getById(id)).toBeUndefined()
    r.c.transaction((root: any) => { root.archive = [fresh(id, 'again')] })
    const again = r.root.archive.getById(id)
    expect(again).toBeDefined()
    expect(again).not.toBe(t1)
    expect(again.title).toBe('again')
    expect(idOf(again)).toBe(id)
    expect(isAlive(t1)).toBe(false)
    expect(r.root.todos.getById(id)).toBeUndefined()
    expect(idsOf(r.root.archive)).toContain(id)
  })

  it('HS9 a. references follow the spec: the nullified reference stays null, a new reference to the new node is valid', () => {
    const r = rig('listener')
    const id = idOf(r.root.todos.at(1))
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    r.c.held.release()
    expect(r.root.fav).toBeNull()
    r.c.transaction((root: any) => { root.pinned = fresh(id); root.fav = root.pinned })
    expect(r.root.fav).toBe(r.root.pinned)
    expect(idOf(r.root.fav)).toBe(id)
    r.c.transaction((root: any) => { root.pinned = null })
    expect(r.root.fav).toBeNull()
  })

  it('HS9 a, T20. the released container equals the twin that committed the step plainly (HS10): same hydration, same later ids', () => {
    const h = rig('both')
    const twin = rig('both')
    const id = idOf(h.root.todos.at(1))
    h.c.hold((root: any) => { root.todos.splice(1, 1) })
    h.c.held.release()
    twin.c.transaction((root: any) => { root.todos.splice(1, 1) })
    expect(show(h.c)).toEqual(show(twin.c))
    for (const x of [h, twin]) x.c.transaction((root: any) => { root.pinned = fresh(id); root.todos.push(x.c.create(Todo, todo('z'))) })
    expect(show(h.c)).toEqual(show(twin.c))
    expect(h.got).toEqual(twin.got)
  })

  it('HS9 a. create mints the id of a removed node again without DUPLICATE_ID after the release only if it is free (minting is deterministic)', () => {
    const r = rig('listener')
    r.c.hold((root: any) => { root.todos.push(r.c.create(Todo, todo('born'))) })
    const id = idOf(r.root.todos.at(3))
    r.c.held.release()
    // the id of a live node is still taken: an entry carrying it moves that node, it creates no second one
    r.c.transaction((root: any) => { root.pinned = fresh(id, 'moved') })
    expect(r.root.pinned.title).toBe('moved')
    expect(r.root.todos.getById(id)).toBeUndefined()
    expect(idsOf(r.root.todos)).not.toContain(id)
  })
})

describe('removal and re-adding of the same id in one held step (HS1, section 4 entries; T20)', () => {
  it('HS13 a. removed from one list and pushed to another in the same step: a move, the node stays alive; undo restores', () => {
    const r = rig('both')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    const before = look(r)
    r.c.hold((root: any) => { const x = root.todos.at(1); root.todos.splice(1, 1); root.archive.push(x) })
    expect(r.root.archive.getById(id)).toBe(t1)
    expect(r.root.todos.getById(id)).toBeUndefined()
    expect(isAlive(t1)).toBe(true) // moved, not removed
    expect(r.c.held.undo()).toBe(true)
    expect(look(r)).toEqual(before)
    expect(r.root.todos.getById(id)).toBe(t1)
    expect(r.root.archive.getById(id)).toBeUndefined()
  })

  it('HS13 a, HS9 a. removed then re-added by an entry with its $id in the same step, then undo', () => {
    const r = rig('both')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    const before = look(r)
    r.c.hold((root: any) => { root.todos.splice(1, 1); root.archive.push(fresh(id, 'moved')) })
    expect(r.root.archive.getById(id)).toBe(t1) // the detached node comes back: same object
    expect(t1.title).toBe('moved')
    expect(r.c.held.undo()).toBe(true)
    expect(look(r)).toEqual(before)
    expect(t1.title).toBe('t1')
    expect(r.root.todos.getById(id)).toBe(t1)
  })

  it('HS9 a. the same step, released instead: the node stays alive at its new place and keeps its id', () => {
    const r = rig('both')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    r.c.hold((root: any) => { root.todos.splice(1, 1); root.archive.push(fresh(id, 'moved')) })
    r.c.held.release()
    expect(r.root.archive.getById(id)).toBe(t1)
    expect(isAlive(t1)).toBe(true)
    expect(r.root.todos.getById(id)).toBeUndefined()
    // a second removal, now for good, frees the id
    r.c.transaction((root: any) => { root.archive.splice(root.archive.length - 1, 1) })
    expect(isAlive(t1)).toBe(false)
    r.c.transaction((root: any) => { root.pinned = fresh(id, 'later') })
    expect(r.root.pinned.title).toBe('later')
    expect(r.root.pinned).not.toBe(t1)
  })

  it('HS1, T20. removed and re-added with no net change holds nothing and leaves every id where it was (HS4)', () => {
    const r = rig('listener')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    r.c.hold((root: any) => { const x = root.todos.at(1); root.todos.splice(1, 1); root.todos.splice(1, 0, x) })
    expect(r.c.held).toBeUndefined()
    expect(r.root.todos.getById(id)).toBe(t1)
    expect(isAlive(t1)).toBe(true)
    expect(r.c.batchId).toBe(1)
  })

  it('HS5 [SPEC-SILENT]. removed in a held step, an entry with the dead id in a later step is a new node (row "a $id no instance holds, or dead"); undo is closed (HS8, HS12)', () => {
    const r = rig('listener')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    const handle = r.c.held
    r.c.transaction((root: any) => { root.pinned = fresh(id, 'born later') })
    expect(handle.undoable).toBe(false)
    expect(handle.undo()).toBe(false)
    expect(idOf(r.root.pinned)).toBe(id)
    expect(r.root.pinned).not.toBe(t1)
    expect(isAlive(t1)).toBe(false)
    handle.release()
    expect(r.root.pinned.title).toBe('born later')
    expect(idOf(r.root.pinned)).toBe(id)
    expect(isAlive(r.root.pinned)).toBe(true)
  })
})

describe('several removals in one held step (HS13 a, b; HS17)', () => {
  const ids = (r: R): string[] => {
    const w = r.root.widgets.at(0)
    return [...idsOf(r.root.todos), ...idsOf(r.root.archive), idOf(r.root.pinned), idOf(w), idOf(w.kid)]
  }

  it('HS13 a, b. todos, archive, pinned and a widget with its child removed together: undo gives all of them back', () => {
    const r = rig('both')
    const table = docTable(r.root)
    const all = ids(r)
    const before = look(r)
    r.c.hold((root: any) => {
      root.todos.splice(0, 3)
      root.archive.shift()
      root.pinned = null
      root.widgets.shift()
    })
    for (const id of all) {
      expect(r.root.todos.getById(id)).toBeUndefined()
      expect(r.root.archive.getById(id)).toBeUndefined()
      expect(r.root.widgets.getById(id)).toBeUndefined()
    }
    const kept = r.root.byKey.get('k') // the one node of the table the step did not remove
    for (const inst of table.values()) if (inst !== r.root && inst !== kept) expect(isAlive(inst)).toBe(false)
    expect(isAlive(kept)).toBe(true)
    expect(r.root.fav).toBeNull()
    expect(r.root.wref).toBeNull()
    expect(r.c.held.undo()).toBe(true)
    expect(look(r)).toEqual(before)
    for (const [id, inst] of table) {
      expect(isAlive(inst)).toBe(true)
      expect(idOf(inst)).toBe(id)
    }
    expect(r.root.todos.getById(all[1])).toBe(table.get(all[1]))
    expect(r.root.fav).toBe(r.root.todos.at(1))
    expect(r.root.wref).toBe(r.root.widgets.at(0))
    expect(r.got).toHaveLength(0)
  })

  it('HS9 a. the same removals released: every id is free, each can be taken again by an entry', () => {
    const r = rig('both')
    const w = r.root.widgets.at(0)
    const widgetId = idOf(w)
    const kidId = idOf(w.kid)
    const todoIds = idsOf(r.root.todos)
    const archiveId = idOf(r.root.archive.at(0))
    r.c.hold((root: any) => { root.todos.splice(0, 3); root.archive.shift(); root.widgets.shift() })
    r.c.held.release()
    for (const id of [...todoIds, archiveId, widgetId, kidId]) {
      expect(r.root.todos.getById(id)).toBeUndefined()
      expect(r.root.archive.getById(id)).toBeUndefined()
      expect(r.root.widgets.getById(id)).toBeUndefined()
    }
    r.c.transaction((root: any) => {
      root.todos = [...todoIds, archiveId, kidId].map(id => fresh(id, `n-${id}`))
      root.widgets = [{ $id: widgetId, label: 'nw', g: stateOf(2), kid: fresh('o:k:fresh', 'kk') }]
    })
    expect(idsOf(r.root.todos)).toEqual([...todoIds, archiveId, kidId])
    expect(idOf(r.root.widgets.at(0))).toBe(widgetId)
    expect(r.root.todos.getById(todoIds[0]).title).toBe(`n-${todoIds[0]}`)
    expect(r.root.widgets.getById(widgetId).label).toBe('nw')
  })

  it('HS13 b. a removed parent whose children have ids: the children are reached by no id while held, back after undo, free after release', () => {
    const r = rig('listener')
    const w = r.root.widgets.at(0)
    const kid = w.kid
    const kidId = idOf(kid)
    r.c.hold((root: any) => { root.widgets.shift() })
    expect(isAlive(kid)).toBe(false)
    expect(r.c.held.undo()).toBe(true)
    expect(isAlive(kid)).toBe(true)
    expect(idOf(w.kid)).toBe(kidId)
    expect(w.kid).toBe(kid)
    r.c.hold((root: any) => { root.widgets.shift() })
    r.c.held.release()
    expect(isAlive(kid)).toBe(false)
    r.c.transaction((root: any) => { root.pinned = fresh(kidId, 'reborn') })
    expect(idOf(r.root.pinned)).toBe(kidId)
    expect(r.root.pinned).not.toBe(kid)
  })
})

describe('steps that fail or are refused around a held step: the id index never leaks (HS2, HS3, HS4, HS8, HS15)', () => {
  it('HS4. a hold that throws holds nothing: the id it removed still resolves, the node is alive', () => {
    const r = rig('listener')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    expect(() => r.c.hold((root: any) => { root.todos.splice(1, 1); throw boom })).toThrow(boom)
    expect(r.c.held).toBeUndefined()
    expect(r.root.todos.getById(id)).toBe(t1)
    expect(isAlive(t1)).toBe(true)
    expect(r.root.fav).toBe(t1)
    // and a plain removal then works: the id is free at once
    r.c.transaction((root: any) => { root.todos.splice(1, 1) })
    r.c.transaction((root: any) => { root.pinned = fresh(id) })
    expect(idOf(r.root.pinned)).toBe(id)
  })

  it('HS4. a hold that is refused (a refusal returned) holds nothing; the id still resolves', () => {
    const r = rig('listener')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    r.c.hold((root: any) => { root.todos.splice(1, 1); return refuse('no') })
    expect(r.c.held).toBeUndefined()
    expect(r.root.todos.getById(id)).toBe(t1)
    expect(isAlive(t1)).toBe(true)
  })

  it('HS8, HS12. a transaction that throws after a held removal closes the undo; the step stays held; release frees the id', () => {
    const r = rig('both')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    const handle = r.c.held
    const pin = r.root.pinned
    expect(() => r.c.transaction((root: any) => { root.pinned = fresh(id); throw boom })).toThrow(boom)
    expect(handle.undoable).toBe(false)
    expect(handle.undo()).toBe(false)
    expect(r.c.held).toBe(handle)
    expect(r.root.pinned).toBe(pin) // what the failed step wrote is not there, its born node is dead
    expect(r.root.todos.getById(id)).toBeUndefined()
    handle.release()
    expect(r.root.todos.getById(id)).toBeUndefined()
    r.c.transaction((root: any) => { root.pinned = fresh(id, 'ok') })
    expect(idOf(r.root.pinned)).toBe(id)
    expect(r.root.pinned.title).toBe('ok')
  })

  it('HS8, T20. a transaction abandoned inside after a held removal leaves the id free of the dead node', () => {
    const r = rig('listener')
    const id = idOf(r.root.todos.at(1))
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    const handle = r.c.held
    const pin = r.root.pinned
    r.c.transaction((root: any) => {
      try {
        r.c.transaction((_: any) => { root.pinned = fresh(id, 'inner'); throw boom })
      } catch (e) {
        expect(e).toBe(boom)
      }
    })
    expect(r.root.pinned).toBe(pin)
    handle.release()
    r.c.transaction((root: any) => { root.pinned = fresh(id, 'after') })
    expect(r.root.pinned.title).toBe('after')
  })

  it('HS3. a second hold while one is held throws STEP_HELD, runs nothing, changes nothing; the first undoes whole', () => {
    const r = rig('both')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    const t0 = r.root.todos.at(0)
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    let ran = false
    expectCode(() => r.c.hold((root: any) => { ran = true; root.todos.splice(0, 1) }), 'STEP_HELD')
    expect(ran).toBe(false)
    expect(isAlive(t0)).toBe(true)
    expect(r.c.held.undoable).toBe(true) // the refused call is no root transaction: HS3 "nothing changes"
    expect(r.c.held.undo()).toBe(true)
    expect(r.root.todos.getById(id)).toBe(t1)
    expect(r.root.todos.at(0)).toBe(t0)
  })

  it('HS2. hold inside a transaction throws HOLD_NOT_AT_REST; the outer transaction goes on and its own removal is a plain one: the id is free after the commit', () => {
    const r = rig('listener')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    r.c.transaction((root: any) => {
      root.todos.splice(1, 1)
      expectCode(() => r.c.hold((x: any) => { x.name = 'never' }), 'HOLD_NOT_AT_REST')
    })
    expect(r.c.held).toBeUndefined()
    expect(r.root.name).toBe('b')
    expect(r.root.todos.getById(id)).toBeUndefined()
    expect(isAlive(t1)).toBe(false)
    r.c.transaction((root: any) => { root.pinned = fresh(id) })
    expect(idOf(r.root.pinned)).toBe(id)
  })

  it('HS15. undo() and release() inside a transaction throw HOLD_NOT_AT_REST and do nothing: the id stays unresolved, the step held', () => {
    const r = rig('listener')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    const handle = r.c.held
    expect(() => r.c.transaction((root: any) => {
      expectCode(() => handle.undo(), 'HOLD_NOT_AT_REST')
      expectCode(() => handle.release(), 'HOLD_NOT_AT_REST')
      root.name = 'x'
    })).not.toThrow()
    expect(r.c.held).toBe(handle)
    expect(r.root.todos.getById(id)).toBeUndefined()
    expect(isAlive(t1)).toBe(false)
    expect(handle.undoable).toBe(false) // the transaction that ran closes the undo (HS8)
    handle.release()
    r.c.transaction((root: any) => { root.archive = [fresh(id)] })
    expect(r.root.archive.getById(id)).toBeDefined()
  })

  it('HS11. a spent handle after an undo: undo() is false, release() does nothing, the id stays resolved', () => {
    const r = rig('listener')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    const handle = r.c.held
    expect(handle.undoable).toBe(true)
    expect(handle.undo()).toBe(true)
    expect(r.root.todos.getById(id)).toBe(t1)
    // spent handle: judged before HS15 (HS11), nothing thrown, nothing changed
    expect(handle.undo()).toBe(false)
    expect(() => handle.release()).not.toThrow()
    expect(r.root.todos.getById(id)).toBe(t1)
  })

  it('HS11. release() twice: the second does nothing; the id stays free and can be reused', () => {
    const r = rig('listener')
    const id = idOf(r.root.todos.at(1))
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    const handle = r.c.held
    handle.release()
    handle.release()
    expect(handle.undo()).toBe(false)
    r.c.transaction((root: any) => { root.pinned = fresh(id) })
    expect(idOf(r.root.pinned)).toBe(id)
    // and a new held step can take it away again and give it back
    r.c.hold((root: any) => { root.pinned = null })
    expect(r.root.pinned).toBeNull()
    expect(r.c.held.undo()).toBe(true)
    expect(idOf(r.root.pinned)).toBe(id)
  })

  it('HS6, HS16. a CrafterError from a later refused step during the hold is an ordinary one; nothing of the marker shows in it', () => {
    const r = rig('listener')
    const id = idOf(r.root.todos.at(1))
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    let caught: unknown
    try {
      r.c.transaction((root: any) => { root.todos.push(r.c.create(Todo, todo('a'))); root.name = 12 as any })
    } catch (e) {
      caught = e
    }
    expect(caught).toBeInstanceOf(CrafterError)
    expect(r.c.held.undoable).toBe(false)
    r.c.held.release()
    expect(r.root.todos.getById(id)).toBeUndefined()
    r.c.transaction((root: any) => { root.pinned = fresh(id) })
    expect(idOf(r.root.pinned)).toBe(id)
  })
})
