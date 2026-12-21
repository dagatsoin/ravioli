/**
 * The id index (`Core.ids`, a `SlotIdx`) through a held step, read on its internals: `Core.markIds`, the private Map `m` and
 * the counters `live` / `dead` (as slot-idx.test.ts reads `m`). Companion of held-id-index.test.ts, which stays on the public
 * API. Pins the undo-cost fix: while a held step commits, a killed node leaves a marker (-1) in the index instead of a
 * deleted key; the marker goes at the release and on the no-net exit; the undo gives the key back; and none of it may outlive
 * the step or let the Map grow.
 *
 * `list.getById` reads the list's own `$idx`, not `Core.ids`: the index is exercised here through entries that carry `$id`
 * (a node that holds the id is moved, else a node is born with it), `create` and the Map itself.
 *
 * Tests marked [FIX] read the marker itself and need the fix; the others describe what a plain removal also gives.
 */
import { createContainer, idOf, isAlive, refuse } from '../../src'
import { Board, expectCode } from './fixtures'
import { boom, R, rig } from './hold-undo-rig'

const fresh = (id: string, title = 'new'): any => ({ $id: id, title, done: false })
const idsOf = (l: any): string[] => l.toArray().map((x: any) => idOf(x))

const idx = (c: any): any => c.core.ids
const mapOf = (c: any): Map<string, number> => idx(c).m
const stateOf = (c: any): { size: number; live: number; dead: number } => {
  const i = idx(c)
  return { size: i.m.size, live: i.live, dead: i.dead }
}
const noMarker = (c: any): boolean => {
  for (const v of mapOf(c).values()) if (v < 0) return false
  return true
}

describe('Core.markIds is false after every exit of a held step', () => {
  const flag = (r: R): boolean => r.c.core.markIds

  it('is false at rest, before any step', () => {
    expect(flag(rig('listener'))).toBe(false)
  })

  it('a refusal returned by the function', () => {
    const r = rig('listener')
    r.c.hold((root: any) => { root.todos.splice(1, 1); return refuse('no') })
    expect(flag(r)).toBe(false)
    expect(r.c.held).toBeUndefined()
    expect(noMarker(r.c)).toBe(true)
  })

  it('a throw in the function', () => {
    const r = rig('listener')
    expect(() => r.c.hold((root: any) => { root.todos.splice(1, 1); throw boom })).toThrow(boom)
    expect(flag(r)).toBe(false)
    expect(noMarker(r.c)).toBe(true)
  })

  it('TRANSACTION_DOOMED', () => {
    const r = rig('listener')
    expectCode(() => r.c.hold((root: any) => {
      root.todos.splice(1, 1)
      try { root.name = 5 } catch (_) { /* caught: the step is doomed */ }
    }), 'TRANSACTION_DOOMED')
    expect(flag(r)).toBe(false)
    expect(noMarker(r.c)).toBe(true)
  })

  it('a throw inside prepare (REQUIRED_SLOT_VACATED): the flag is down, the removed id is back', () => {
    const r = rig('listener')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    expectCode(() => r.c.hold((root: any) => { root.todos.splice(1, 1); root.pinned = root.widgets.at(0).kid }), 'REQUIRED_SLOT_VACATED')
    expect(flag(r)).toBe(false)
    expect(r.c.held).toBeUndefined()
    expect(isAlive(t1)).toBe(true)
    expect(idx(r.c).get(id)).toBe(t1)
    expect(noMarker(r.c)).toBe(true)
  })

  it('a step with no net change', () => {
    const r = rig('listener')
    r.c.hold((root: any) => { root.archive.push(fresh('nn')); root.archive.pop() })
    expect(flag(r)).toBe(false)
    expect(r.c.held).toBeUndefined()
    expect(noMarker(r.c)).toBe(true)
  })

  it('a net commit, then its undo and its release', () => {
    const r = rig('listener')
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    expect(flag(r)).toBe(false)
    expect(r.c.held.undo()).toBe(true)
    expect(flag(r)).toBe(false)
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    r.c.held.release()
    expect(flag(r)).toBe(false)
  })

  it('a hold queued while observers wake', () => {
    const r = rig('listener')
    const id = idOf(r.root.todos.at(1))
    let armed = false
    r.c.autorun(() => {
      void r.root.name
      if (armed) r.c.hold((root: any) => { root.todos.splice(1, 1) })
    })
    armed = true
    r.c.transaction((root: any) => { root.name = 'z' })
    expect(r.c.held).toBeDefined()
    expect(flag(r)).toBe(false)
    expect(idx(r.c).get(id)).toBeUndefined()
    r.c.held.release()
    expect(flag(r)).toBe(false)
    expect(mapOf(r.c).has(id)).toBe(false)
  })
})

describe('after a held removal is released, the index is as after a plain removal', () => {
  const removal = (root: any): void => { root.todos.splice(0, 2); root.archive.shift(); root.widgets.shift() }
  const idsRemoved = (r: R): string[] => {
    const w = r.root.widgets.at(0)
    return [...idsOf(r.root.todos).slice(0, 2), idOf(r.root.archive.at(0)), idOf(w), idOf(w.kid)]
  }

  it('the keys are absent (not -1) and the live / dead counters equal the twin that removed plainly', () => {
    const h = rig('listener')
    const twin = rig('listener')
    const ids = idsRemoved(h)
    h.c.hold(removal)
    h.c.held.release()
    twin.c.transaction(removal)
    for (const id of ids) {
      expect(mapOf(h.c).has(id)).toBe(false)
      expect(mapOf(twin.c).has(id)).toBe(false)
    }
    expect(stateOf(h.c)).toEqual(stateOf(twin.c))
    expect(noMarker(h.c)).toBe(true)
  })

  it('[FIX] while the step is held the removed keys are markers (-1), so that the undo gives them back in place', () => {
    const r = rig('listener')
    const ids = idsRemoved(r)
    r.c.hold(removal)
    for (const id of ids) expect(mapOf(r.c).get(id)).toBe(-1)
    expect(r.c.held.undo()).toBe(true)
    for (const id of ids) expect(mapOf(r.c).get(id)).toBeGreaterThanOrEqual(0)
    expect(noMarker(r.c)).toBe(true)
  })

  it('a held removal undone, then done again and released: same index as the twin', () => {
    const h = rig('listener')
    const twin = rig('listener')
    h.c.hold(removal)
    h.c.held.undo()
    h.c.hold(removal)
    h.c.held.release()
    twin.c.transaction(removal)
    expect(stateOf(h.c)).toEqual(stateOf(twin.c))
    expect(noMarker(h.c)).toBe(true)
  })
})

describe('no-net exit with a real kill', () => {
  it('a node born with an explicit $id and discarded in the same held step: the id is free for a plain step', () => {
    const r = rig('listener')
    const before = stateOf(r.c)
    r.c.hold((root: any) => { root.archive.push(fresh('ghost', 'ghost')); root.archive.pop() })
    expect(r.c.held).toBeUndefined()
    expect(mapOf(r.c).has('ghost')).toBe(false)
    expect(stateOf(r.c)).toEqual(before)
    r.c.transaction((root: any) => { root.pinned = fresh('ghost', 'real') })
    expect(idOf(r.root.pinned)).toBe('ghost')
    expect(r.root.pinned.title).toBe('real')
    expect(idx(r.c).get('ghost')).toBe(r.root.pinned)
  })

  it('a node of the model removed and put back by an entry in the same held step: nothing held, the key still resolves to it', () => {
    const r = rig('listener')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    const before = stateOf(r.c)
    r.c.hold((root: any) => { root.todos.splice(1, 1); root.todos.splice(1, 0, fresh(id, 't1')) })
    expect(r.c.held).toBeUndefined()
    expect(idx(r.c).get(id)).toBe(t1)
    expect(stateOf(r.c)).toEqual(before)
  })
})

describe('the sweep of the index during a held commit', () => {
  /** 100 more todos, all removed by the held step: the markers outnumber the live keys by 16 and the Map is rebuilt. */
  function bigRig(): { r: R; ids: string[]; nodes: any[] } {
    const r = rig('listener')
    r.c.transaction((root: any) => { for (let i = 0; i < 100; i++) root.todos.push(fresh(`s${i}`, `s${i}`)) })
    const nodes = r.root.todos.toArray()
    return { r, ids: nodes.map((n: any) => idOf(n)), nodes }
  }
  const removeAll = (root: any): void => { root.todos.splice(0, root.todos.length) }

  it('the Map was rebuilt while held (it does not keep a marker per removed node)', () => {
    const { r } = bigRig()
    r.c.hold(removeAll)
    expect(r.c.held).toBeDefined()
    expect(mapOf(r.c).size).toBeLessThan(60)
  })

  it('undone: every id resolves again, to the same node, through an entry', () => {
    const { r, ids, nodes } = bigRig()
    r.c.hold(removeAll)
    expect(r.c.held.undo()).toBe(true)
    for (const n of nodes) expect(isAlive(n)).toBe(true)
    for (let i = 0; i < ids.length; i++) expect(idx(r.c).get(ids[i])).toBe(nodes[i])
    r.c.transaction((root: any) => { root.archive = ids.map(id => fresh(id, 'moved')) })
    const moved = r.root.archive.toArray()
    expect(moved).toHaveLength(ids.length)
    for (let i = 0; i < ids.length; i++) expect(moved[i]).toBe(nodes[i])
    expect(noMarker(r.c)).toBe(true)
  })

  it('undone: every id resolves again through a reference', () => {
    const { r, nodes } = bigRig()
    r.c.hold((root: any) => { root.fav = null; removeAll(root) })
    expect(r.c.held.undo()).toBe(true)
    for (const n of nodes) r.c.transaction((root: any) => { root.fav = n })
    expect(r.root.fav).toBe(nodes[nodes.length - 1])
  })

  it('released: every id is free, an entry with it is a new node', () => {
    const { r, ids, nodes } = bigRig()
    r.c.hold(removeAll)
    r.c.held.release()
    for (const n of nodes) expect(isAlive(n)).toBe(false)
    for (const id of ids) expect(mapOf(r.c).has(id)).toBe(false)
    expect(noMarker(r.c)).toBe(true)
    r.c.transaction((root: any) => { root.archive = ids.map(id => fresh(id, 'again')) })
    const born = r.root.archive.toArray()
    for (let i = 0; i < ids.length; i++) {
      expect(born[i]).not.toBe(nodes[i])
      expect(idOf(born[i])).toBe(ids[i])
      expect(idx(r.c).get(ids[i])).toBe(born[i])
    }
  })
})

describe('release keeps an id that a later step took again', () => {
  it('a new node put under the id while the step is held is moved, not duplicated, by an entry after the release', () => {
    const r = rig('listener')
    const t1 = r.root.todos.at(1)
    const id = idOf(t1)
    r.c.hold((root: any) => { root.todos.splice(1, 1) })
    const handle = r.c.held
    // the step is held and no longer undoable (HS8), but the id is free for a plain step (see held-id-index.test.ts, HS5)
    r.c.transaction((root: any) => { root.archive.push(fresh(id, 'again')) })
    expect(handle.undoable).toBe(false)
    const again = idx(r.c).get(id)
    expect(again).toBeDefined()
    expect(again).not.toBe(t1)
    handle.release()
    expect(isAlive(t1)).toBe(false)
    expect(idx(r.c).get(id)).toBe(again)
    expect(isAlive(again)).toBe(true)
    r.c.transaction((root: any) => { root.pinned = fresh(id, 'moved') })
    expect(r.root.pinned).toBe(again)
    expect(again.title).toBe('moved')
    const holders = [...idsOf(r.root.todos), ...idsOf(r.root.archive), idOf(r.root.pinned)].filter(x => x === id)
    expect(holders).toEqual([id])
  })
})

describe('G4 for the id index: held-and-released and held-and-undone removals with fresh ids do not grow the Map', () => {
  const N = 100000
  const make = (): any => createContainer(Board, {
    input: { name: 'b', todos: [{ title: 't0', done: false }], archive: [], tags: [] } as any,
    origin: 'g',
  } as any)

  it('100 000 held then released', () => {
    const c: any = make()
    const base = stateOf(c).size
    const slots = idx(c).a.length
    for (let i = 0; i < N; i++) {
      c.transaction((root: any) => { root.todos.push(fresh(`f${i}`)) })
      c.hold((root: any) => { root.todos.pop() })
      c.held.release()
      if (i % 5000 === 0) expect(mapOf(c).size).toBeLessThanOrEqual(base + 4)
    }
    expect(mapOf(c).size).toBe(base)
    expect(idx(c).a.length).toBeLessThanOrEqual(slots + 4)
    expect(noMarker(c)).toBe(true)
  })

  it('100 000 held then undone, then removed for good', () => {
    const c: any = make()
    const base = stateOf(c).size
    const slots = idx(c).a.length
    for (let i = 0; i < N; i++) {
      c.transaction((root: any) => { root.todos.push(fresh(`u${i}`)) })
      c.hold((root: any) => { root.todos.pop() })
      c.held.undo()
      c.transaction((root: any) => { root.todos.pop() })
      if (i % 5000 === 0) expect(mapOf(c).size).toBeLessThanOrEqual(base + 4)
    }
    expect(mapOf(c).size).toBe(base)
    expect(idx(c).a.length).toBeLessThanOrEqual(slots + 4)
    expect(noMarker(c)).toBe(true)
  })
})
