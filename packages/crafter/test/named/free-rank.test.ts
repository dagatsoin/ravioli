/**
 * Free rank: under the default key, an id already held takes the next free rank (spec/FREE-RANK.md, FR1 to FR11; tests
 * FR-T1 to FR-T12 and FR-T15 of section 5, and one of FR4). Public API only, through `any`. Written before the code.
 *
 * "State S" is a hydration `{ batch: 0, state }` whose state holds ids `o:1:<r>` (and others where said): it is made by
 * transactions given a key, then its batch number is put back to 0, so that the next step with no key is key 1.
 *
 * Green today (pins, which an implementation must keep): the three tests of FR-T6, the two `{ key: 1 }` tests of FR-T11,
 * the one of FR-L2 (the names are not read where the id is free) and the `{ key: 1 }` half of FR-T15. Everything else is red today (`DUPLICATE_ID`). The tests of FR-T5 hold a half that is green today (the key given
 * stays loud) and a half that is red (the same step with no key passes).
 *
 * FR-T13 and FR-T14 (a landing, FR9) are not here: they need `fork` (lot 2) and go in epoch-ids.test.ts.
 */
import { createContainer, createObservableContainer, idOf, list, model, str } from '../../src'
import { Board, boardRig, copyOf, expectCode, idsOf, todo, Todo } from './fixtures'

const Lists = model('Lists', { a: list(str), b: list(str) })

/** A hydration of a Board (origin "o") at batch 0, whose state holds what `steps` made under their keys. */
function boardState(...steps: Array<[number, (c: any, root: any) => void]>): any {
  const { c, root } = boardRig({ origin: 'o' })
  for (const [key, fn] of steps) c.transaction(() => fn(c, root), { key })
  const h = copyOf(c.getHydration()) as any
  h.batch = 0
  return h
}

const pushTodos = (n: number) => (c: any, root: any): void => {
  for (let i = 0; i < n; i++) root.todos.push(c.create(Todo, todo(`held${i}`)))
}

/** Removes the elements of a list whose ids are given (in a step of their own, so that they die at its commit). */
const dropIds = (pick: (root: any) => any, field: string, ids: string[]) => (c: any, _root: any): void => {
  const l = pick(c.root)
  for (const id of ids) {
    const at = cellKeys(c, field).indexOf(id)
    l.splice(at, 1)
  }
}

/** The keys of the cells of the list `field` of the root, from the wire form. */
function cellKeys(c: any, field: string): string[] {
  // getHydration is not allowed while a step is held; none is here
  return c.getHydration().state[field].$list.map((e: any) => e.$id)
}

/** A container made from a state, with the batches it emits. */
function from(state: any, type: any = Board, origin = 'o'): { c: any; root: any; batches: any[] } {
  const c: any = createContainer(type, { hydration: copyOf(state), origin })
  const batches: any[] = []
  c.subscribe((b: any) => { batches.push(b) })
  return { c, root: c.root, batches }
}

/** State S: one node holds `o:1:0`, `pinned` is null. */
const S = (): any => boardState([1, pushTodos(1)])
/** A list of primitives (`tags`) holds the cell `o:1:0`; no node holds it. */
const cellState = (): any => boardState([1, (_c, root) => { root.tags.push('z') }])

const addsOf = (batch: any): any[] => batch.patches.filter((p: any) => p.op === 'add')

describe('a node by create', () => {
  it('[FR1, FR3] FR-T1: S holds o:1:0; the step with no key creates o:1:1, one batch of id 1 whose add carries it', () => {
    const { c, root, batches } = from(S())
    const id = c.transaction(() => {
      const t = c.create(Todo, todo('new'))
      root.todos.push(t)
      return idOf(t)
    })
    expect(id).toBe('o:1:1')
    expect(c.batchId).toBe(1)
    expect(batches).toHaveLength(1)
    expect(batches[0].id).toBe(1)
    expect(addsOf(batches[0]).map(p => p.value.$id)).toEqual(['o:1:1'])
    expect(idsOf(root.todos).slice(-2)).toEqual(['o:1:0', 'o:1:1'])
  })

  it('[FR4] transaction(fn, {}), transaction(fn, { key: undefined }) and hold(fn) with no key are "with no key"', () => {
    const forms: Array<[string, (c: any, fn: () => any) => any]> = [
      ['{}', (c, fn) => c.transaction(fn, {})],
      ['{ key: undefined }', (c, fn) => c.transaction(fn, { key: undefined })],
      ['hold(fn)', (c, fn) => { const r = c.hold(fn); c.held.release(); return r }],
      ['hold(fn, {})', (c, fn) => { const r = c.hold(fn, {}); c.held.release(); return r }],
    ]
    for (const [name, run] of forms) {
      const { c, root } = from(S())
      const id = run(c, () => { const t = c.create(Todo, todo('new')); root.todos.push(t); return idOf(t) })
      expect([name, id]).toEqual([name, 'o:1:1'])
    }
  })
})

describe('a node made by an entry, at an empty place', () => {
  it('[FR1] FR-T2: plain data pushed in a list takes o:1:1', () => {
    const { c, root } = from(S())
    c.transaction(() => { root.todos.push(todo('new')) })
    expect(idsOf(root.todos).slice(-2)).toEqual(['o:1:0', 'o:1:1'])
    expect(root.todos.at(root.todos.length - 1).title).toBe('new')
  })

  it('[FR1] FR-T2: plain data assigned to a model field that S left null takes o:1:1', () => {
    const { c, root } = from(S())
    c.transaction(() => { root.pinned = todo('pin') })
    expect(idOf(root.pinned)).toBe('o:1:1')
    expect(root.pinned.title).toBe('pin')
  })

  it('[FR1] FR-T2: container.reconcile of an entry that fills such a field takes o:1:1', () => {
    const { c, root } = from(S())
    const entry = { ...c.getSnapshot(), pinned: todo('pin') }
    c.transaction(() => { c.reconcile(entry) })
    expect(idOf(root.pinned)).toBe('o:1:1')
    expect(root.pinned.title).toBe('pin')
  })
})

describe('a cell of a list of primitives', () => {
  /** `a` holds the cell o:1:0; `b` holds no such cell. */
  const listsState = (): any => {
    const c: any = createContainer(Lists, { input: { a: ['i'], b: ['j'] } as any, origin: 'o' })
    c.transaction(() => { c.root.a.push('z') }, { key: 1 })
    const h = copyOf(c.getHydration()) as any
    h.batch = 0
    return h
  }

  const writes: Array<[string, (root: any) => void, (keys: string[]) => string]> = [
    ['push', r => { r.a.push('new') }, k => k[k.length - 1]],
    ['unshift', r => { r.a.unshift('new') }, k => k[0]],
    ['splice', r => { r.a.splice(1, 0, 'new') }, k => k[1]],
    ['the by-value reconcile of the list', r => { r.a = ['i', 'z', 'new'] }, k => k[2]],
  ]

  it.each(writes)('[FR1, FR3] FR-T3: %s gives the new cell o:1:1, the cells in place keep theirs', (_name, write, newOne) => {
    const { c, root } = from(listsState(), Lists)
    const before = cellKeys(c, 'a')
    expect(before[1]).toBe('o:1:0')
    c.transaction(() => { write(root) })
    const after = cellKeys(c, 'a')
    expect(newOne(after)).toBe('o:1:1')
    expect(after.filter(k => k !== 'o:1:1')).toEqual(before)
  })

  it('[FR3] FR-T3: the cell held by another list does not count; a push in b gives o:1:0, a push in a gives o:1:1', () => {
    const one = from(listsState(), Lists)
    one.c.transaction(() => { one.root.b.push('new') })
    expect(cellKeys(one.c, 'b')[1]).toBe('o:1:0')
    const two = from(listsState(), Lists)
    two.c.transaction(() => { two.root.a.push('new') })
    expect(cellKeys(two.c, 'a')[2]).toBe('o:1:1')
  })
})

describe('the counter of the ranks', () => {
  it('[FR2] FR-T4a: S holds o:1:0 and o:1:2; three creations give o:1:1, o:1:3, o:1:4', () => {
    const state = boardState([1, pushTodos(3)], [2, dropIds(r => r.todos, 'todos', ['o:1:1'])])
    const { c, root } = from(state)
    expect(idsOf(root.todos).filter(i => i.startsWith('o:1:'))).toEqual(['o:1:0', 'o:1:2'])
    const ids = c.transaction(() => [0, 1, 2].map(i => {
      const t = c.create(Todo, todo(`n${i}`))
      root.todos.push(t)
      return idOf(t)
    }))
    expect(ids).toEqual(['o:1:1', 'o:1:3', 'o:1:4'])
  })

  it('[FR2, FR3] FR-T4b: a rank below the counter that is free in the list is not taken: the node is o:1:0, the cell o:1:2', () => {
    const state = boardState(
      [1, (_c, root) => { root.tags.push('p'); root.tags.push('q') }],
      [2, dropIds(r => r.tags, 'tags', ['o:1:0'])],
    )
    const { c, root } = from(state)
    expect(cellKeys(c, 'tags').filter(k => k.startsWith('o:1:'))).toEqual(['o:1:1'])
    const id = c.transaction(() => {
      const t = c.create(Todo, todo('n'))
      root.todos.push(t)
      root.tags.push('new')
      return idOf(t)
    })
    expect(id).toBe('o:1:0')
    expect(cellKeys(c, 'tags').filter(k => k.startsWith('o:1:'))).toEqual(['o:1:1', 'o:1:2'])
  })

  it('[FR2, FR-L3] FR-T4c: cells o:1:0, o:1:1, o:1:3 held: a push gives o:1:2, the cell o:1:0 is removed, the next push gives o:1:4', () => {
    const state = boardState(
      [1, (_c, root) => { for (const x of ['p', 'q', 'r', 's']) root.tags.push(x) }],
      [2, dropIds(r => r.tags, 'tags', ['o:1:2'])],
    )
    const { c, root } = from(state)
    const own = (): string[] => cellKeys(c, 'tags').filter(k => k.startsWith('o:1:'))
    expect(own()).toEqual(['o:1:0', 'o:1:1', 'o:1:3'])
    const at = cellKeys(c, 'tags').indexOf('o:1:0')
    c.transaction(() => {
      root.tags.push('first')
      root.tags.splice(at, 1)
      root.tags.push('second')
    })
    expect(own()).toEqual(['o:1:1', 'o:1:3', 'o:1:2', 'o:1:4'])
  })

  it('[FR2] the counter is left one above the rank a cell search took: a holds o:1:0 and o:1:1, a push in a gives o:1:2, the next push, in b, o:1:3', () => {
    const src: any = createContainer(Lists, { input: { a: ['i'], b: ['j'] } as any, origin: 'o' })
    src.transaction(() => { src.root.a.push('y'); src.root.a.push('z') }, { key: 1 })
    const state = copyOf(src.getHydration()) as any
    state.batch = 0
    const { c, root } = from(state, Lists)
    expect(cellKeys(c, 'a').slice(1)).toEqual(['o:1:0', 'o:1:1'])
    c.transaction(() => {
      root.a.push('new')
      root.b.push('other')
    })
    expect(cellKeys(c, 'a')[3]).toBe('o:1:2')
    expect(cellKeys(c, 'b')[1]).toBe('o:1:3')
  })

  it('[FR2] the counter is left one above the rank a node search took: S holds o:1:0, a create gives o:1:1, the next push of a primitive o:1:2', () => {
    const { c, root } = from(S())
    const id = c.transaction(() => {
      const t = c.create(Todo, todo('new'))
      root.todos.push(t)
      root.tags.push('after')
      return idOf(t)
    })
    expect(id).toBe('o:1:1')
    expect(cellKeys(c, 'tags').slice(-1)).toEqual(['o:1:2'])
  })
})

describe('a key given by the caller stays loud', () => {
  /**
   * Under `run` (a step given a key): DUPLICATE_ID, state, batch number and listeners unchanged. Then the same step with no
   * key passes, and `check` reads the id it took.
   */
  function loud(state: any, run: (c: any, fn: () => void) => void, act: (c: any, root: any) => void, check: (c: any, root: any) => void): void {
    const { c, root, batches } = from(state)
    const before = JSON.stringify(c.getHydration())
    expectCode(() => run(c, () => act(c, root)), 'DUPLICATE_ID')
    expect(JSON.stringify(c.getHydration())).toBe(before)
    expect(c.batchId).toBe(0)
    expect(batches).toHaveLength(0)
    c.transaction(() => act(c, root))
    expect(c.batchId).toBe(1)
    check(c, root)
  }

  const keyed = (c: any, fn: () => void): void => { c.transaction(fn, { key: 1 }) }
  const created = (c: any, root: any): void => { root.todos.push(c.create(Todo, todo('new'))) }
  const nodeTaken = (_c: any, root: any): void => { expect(idsOf(root.todos).slice(-1)).toEqual(['o:1:1']) }

  const creations: Array<[string, (c: any, fn: () => void) => void]> = [
    ['{ key: 1 } (the very text of the default)', keyed],
    ["{ key: '1' }", (c, fn) => { c.transaction(fn, { key: '1' }) }],
    ['hold(fn, { key: 1 })', (c, fn) => { c.hold(fn, { key: 1 }) }],
  ]

  it.each(creations)('[FR5] FR-T5 create, under %s: DUPLICATE_ID; with no key it passes', (_name, run) => {
    loud(S(), run, created, nodeTaken)
  })

  it('[FR5] FR-T5 the mint of an entry (plain data pushed at an empty place)', () => {
    loud(S(), keyed, (_c, root) => { root.todos.push(todo('new')) }, nodeTaken)
  })

  const cells: Array<[string, (root: any) => void]> = [
    ['push', r => { r.tags.push('new') }],
    ['unshift', r => { r.tags.unshift('new') }],
    ['insert', r => { r.tags.insert(1, 'new') }],
    ['splice', r => { r.tags.splice(1, 0, 'new') }],
    ['the by-value reconcile', r => { r.tags = ['x', 'y', 'z', 'new'] }],
  ]

  it.each(cells)('[FR5] FR-T5 a primitive by %s', (_name, write) => {
    loud(cellState(), keyed, (_c, root) => write(root), c => {
      expect(cellKeys(c, 'tags')).toContain('o:1:1')
    })
  })

  it('[FR5] FR-T5 a nested transaction follows its root: a key given to it changes nothing, and a keyed root stays loud through a keyless nested one', () => {
    const open = from(S())
    const id = open.c.transaction(() => open.c.transaction(() => {
      const t = open.c.create(Todo, todo('new'))
      open.root.todos.push(t)
      return idOf(t)
    }, { key: 1 }))
    expect(id).toBe('o:1:1')

    const closed = from(S())
    expectCode(() => closed.c.transaction(() => {
      closed.c.transaction(() => { closed.root.todos.push(closed.c.create(Todo, todo('new'))) })
    }, { key: 1 }), 'DUPLICATE_ID')
    expect(closed.c.batchId).toBe(0)
  })
})

describe('set of a primitive mints a key it does not use', () => {
  /** `a[0]` is the cell o:1:0. */
  const setState = (): any => {
    const c: any = createContainer(Lists, { input: { a: [], b: [] } as any, origin: 'o' })
    c.transaction(() => { c.root.a.push('z') }, { key: 1 })
    const h = copyOf(c.getHydration()) as any
    h.batch = 0
    return h
  }

  it('[FR1, FR-L4] FR-T15: with no key, set(0, x) then a push: the cell keeps o:1:0 and holds x, the pushed cell is o:1:2', () => {
    const { c, root } = from(setState(), Lists)
    expect(cellKeys(c, 'a')).toEqual(['o:1:0'])
    c.transaction(() => {
      root.a.set(0, 'x')
      root.a.push('new')
    })
    expect(cellKeys(c, 'a')).toEqual(['o:1:0', 'o:1:2'])
    expect(root.a.toArray()).toEqual(['x', 'new'])
  })

  it('[FR5, FR-L4] FR-T15: under { key: 1 } the set alone is DUPLICATE_ID and writes nothing (green today)', () => {
    const { c, root, batches } = from(setState(), Lists)
    const before = JSON.stringify(c.getHydration())
    expectCode(() => c.transaction(() => { root.a.set(0, 'x') }, { key: 1 }), 'DUPLICATE_ID')
    expect(JSON.stringify(c.getHydration())).toBe(before)
    expect(c.batchId).toBe(0)
    expect(batches).toHaveLength(0)
  })
})

describe('an id that is given is never changed', () => {
  /** The add of a node `o:1:0` in `archive`, as a container of the same first tree emits it. */
  const addOfHeldId = (): any => {
    const src = boardRig({ origin: 'o' })
    src.c.transaction(() => { src.root.archive.push(src.c.create(Todo, todo('other'))) }, { key: 1 })
    const batch = copyOf(src.batches[0])
    expect(batch.patches.map((p: any) => p.value.$id)).toEqual(['o:1:0'])
    return batch
  }

  it('[FR6] FR-T6: an entry whose $id is o:1:0 is the node of S, no new node (green today)', () => {
    const { c, root } = from(S())
    const held = root.todos.at(root.todos.length - 1)
    const n = root.todos.length
    c.transaction(() => { root.archive.push({ $id: 'o:1:0', title: 'held0', done: false }) })
    expect(root.archive.at(root.archive.length - 1) === held).toBe(true)
    expect(idOf(held)).toBe('o:1:0')
    expect(root.todos.length).toBe(n - 1)
    expect(root.archive.length).toBe(2)
  })

  it('[FR6] FR-T6: a replica of S applying an add whose id is o:1:0 is BAD_PATCH (green today)', () => {
    const replica = from(S(), Board, 'r')
    const before = JSON.stringify(replica.c.getHydration())
    expectCode(() => replica.c.applyBatch(addOfHeldId()), 'BAD_PATCH')
    expect(JSON.stringify(replica.c.getHydration())).toBe(before)
  })

  it('[FR6] FR-T6: applyPatches of the same add inside a step with no key is BAD_PATCH (green today)', () => {
    const { c } = from(S())
    const before = JSON.stringify(c.getHydration())
    const patches = addOfHeldId().patches
    expectCode(() => c.transaction(() => { c.applyPatches(patches) }), 'BAD_PATCH')
    expect(JSON.stringify(c.getHydration())).toBe(before)
  })
})

describe('two containers alike, and a mirror', () => {
  /** Nodes hold o:1:0, o:2:0, o:3:0 and o:4:0: each of the four steps to come meets a held id at its first mint. */
  const fourHeld = (): any => boardState([1, pushTodos(1)], [2, pushTodos(1)], [3, pushTodos(1)], [4, pushTodos(1)])

  const steps: Array<(c: any, root: any) => void> = [
    (c, root) => { root.todos.push(c.create(Todo, todo('one'))); root.tags.push('t1') },
    (_c, root) => { root.todos.push(todo('two')); root.tags = ['x', 'y', 't1', 't2'] },
    (_c, root) => { root.pinned = todo('three') },
  ]

  it('[FR8, section 4] FR-T7: the same steps give equal hydrations and batches; a step that takes free ranks and throws leaves no trace, and takes the same ids again', () => {
    const a = from(fourHeld())
    const b = from(copyOf(a.c.getHydration()))
    for (const step of steps) {
      a.c.transaction(() => step(a.c, a.root))
      b.c.transaction(() => step(b.c, b.root))
      expect(a.c.getHydration()).toEqual(b.c.getHydration())
      expect(a.batches[a.batches.length - 1]).toEqual(b.batches[b.batches.length - 1])
    }
    expect(a.batches).toHaveLength(3)
    expect(idsOf(a.root.todos).slice(-2)).toEqual(['o:1:1', 'o:2:1'])
    expect(idOf(a.root.pinned)).toBe('o:3:1')

    const two = (c: any, root: any): string[] => [0, 1].map(i => {
      const t = c.create(Todo, todo(`f${i}`))
      root.todos.push(t)
      return idOf(t)
    })
    let first: string[] = []
    const before = JSON.stringify(a.c.getHydration())
    expect(() => a.c.transaction(() => { first = two(a.c, a.root); throw new Error('no') })).toThrow('no')
    expect(first).toEqual(['o:4:1', 'o:4:2'])
    expect(JSON.stringify(a.c.getHydration())).toBe(before)
    const again = a.c.transaction(() => two(a.c, a.root))
    const twin = b.c.transaction(() => two(b.c, b.root))
    expect(again).toEqual(first)
    expect(twin).toEqual(first)
    expect(a.c.getHydration()).toEqual(b.c.getHydration())
  })

  it('[section 4] FR-T8: a replica with another origin applies every batch: no refusal, the same wire form after each, no id of its own origin', () => {
    const a = from(fourHeld())
    const mirror = from(copyOf(a.c.getHydration()), Board, 'r')
    for (const step of steps) {
      a.c.transaction(() => step(a.c, a.root))
      mirror.c.applyBatch(copyOf(a.batches[a.batches.length - 1]))
      expect(mirror.c.getHydration()).toEqual(a.c.getHydration())
      expect(JSON.stringify(mirror.c.getHydration())).not.toContain('"r:')
    }
    expect(a.batches).toHaveLength(3)
    expect(idsOf(mirror.root.todos).slice(-2)).toEqual(['o:1:1', 'o:2:1'])
  })
})

describe('inside the step', () => {
  it('[FR2, FR3] FR-T9: a node removed earlier in the step still holds its id, so the new node takes the next rank', () => {
    const { c, root } = from(S())
    const id = c.transaction(() => {
      root.todos.pop() // o:1:0, held until the commit
      const t = c.create(Todo, todo('new'))
      root.todos.push(t)
      return idOf(t)
    })
    expect(id).toBe('o:1:1')
    expect(idsOf(root.todos).slice(-1)).toEqual(['o:1:1'])
  })

  it('[FR2] FR-T9: a nested transaction that took free ranks and is abandoned gives them back: the next mint takes the first of them', () => {
    const { c, root } = from(S())
    const inner: string[] = []
    let after = ''
    c.transaction(() => {
      try {
        c.transaction(() => {
          for (let i = 0; i < 2; i++) {
            const t = c.create(Todo, todo(`n${i}`))
            root.todos.push(t)
            inner.push(idOf(t))
          }
          throw new Error('inner')
        })
      } catch { /* caught: the root goes on */ }
      const t = c.create(Todo, todo('m'))
      root.todos.push(t)
      after = idOf(t)
    })
    expect(inner).toEqual(['o:1:1', 'o:1:2'])
    expect(after).toBe('o:1:1')
    expect(idsOf(root.todos).slice(-2)).toEqual(['o:1:0', 'o:1:1'])
  })

  it('[FR1, hold] FR-T10: a held step with no key takes free ranks; after undo() the same step gives the same ids', () => {
    const { c, root } = from(S())
    const step = (): string[] => [0, 1].map(i => {
      const t = c.create(Todo, todo(`h${i}`))
      root.todos.push(t)
      return idOf(t)
    })
    const first = c.hold(step)
    expect(first).toEqual(['o:1:1', 'o:1:2'])
    expect(c.held.undo()).toBe(true)
    expect(c.batchId).toBe(0)
    expect(c.transaction(step)).toEqual(first)
    expect(c.batchId).toBe(1)
  })
})

describe('the search never takes an id that the entry in hand names', () => {
  const first = { title: 'no id', done: false }
  const second = { $id: 'o:1:1', title: 'named', done: true }

  const forms: Array<[string, (root: any) => void, (root: any) => any]> = [
    ['two items pushed in one call', r => { r.archive.push({ ...first }, { ...second }) }, r => r.archive],
    ['a list assigned', r => { r.archive = [{ ...first }, { ...second }] }, r => r.archive],
  ]

  it.each(forms)('[FR11] FR-T11 %s: the node with no $id is o:1:2, the named one o:1:1, each with its content', (_name, write, pick) => {
    const { c, root } = from(S())
    c.transaction(() => { write(root) })
    const items = pick(root).toArray().slice(-2)
    expect(items.map((t: any) => idOf(t))).toEqual(['o:1:2', 'o:1:1'])
    expect(items.map((t: any) => [t.title, t.done])).toEqual([['no id', false], ['named', true]])
    expect(items[0] === items[1]).toBe(false)
  })

  it.each(forms)('[FR5, FR11] FR-T11 %s under { key: 1 } is DUPLICATE_ID and writes nothing (green today)', (_name, write) => {
    const { c, root } = from(S())
    const before = JSON.stringify(c.getHydration())
    expectCode(() => c.transaction(() => { write(root) }, { key: 1 }), 'DUPLICATE_ID')
    expect(JSON.stringify(c.getHydration())).toBe(before)
  })
})

describe('where the id is free, the names of the entry are not read', () => {
  // FR-L2, stated and not closed: a lot that closes it rewrites this pin.
  it('[FR11, FR-L2] on a state that holds no id of the step, the mint takes o:1:0 although the entry names it further on: the second item is that node, ALREADY_IN_LIST (green today)', () => {
    const { c, root } = from(boardState())
    const before = JSON.stringify(c.getHydration())
    expectCode(
      () => c.transaction(() => { root.archive.push({ title: 'no id', done: false }, { $id: 'o:1:0', title: 'named', done: true }) }),
      'ALREADY_IN_LIST',
    )
    expect(JSON.stringify(c.getHydration())).toBe(before)
  })
})

describe('an observable() container', () => {
  /** A hydration at batch 0 whose state holds o:1:0 (the object) and o:1:1 (its row). */
  const observableState = (): any => {
    const c: any = createObservableContainer({ origin: 'o' })
    c.transaction(() => { c.observable({ rows: [{ v: 0 }] }) }, { key: 1 })
    const h = copyOf(c.getHydration()) as any
    h.batch = 0
    return h
  }

  function obs(state: any): { c: any; replica: any; batches: any[] } {
    const c: any = createObservableContainer({ origin: 'o', hydration: copyOf(state) })
    const replica: any = createObservableContainer({ origin: 'r', hydration: copyOf(state) })
    const batches: any[] = []
    c.subscribe((b: any) => { batches.push(b) })
    return { c, replica, batches }
  }

  const follows = (c: any, replica: any, batches: any[]): void => {
    expect(batches).toHaveLength(1)
    replica.applyBatch(copyOf(batches[0]))
    expect(replica.getHydration()).toEqual(c.getHydration())
  }

  it('[FR4, FR7] FR-T12: observable() outside a step, on a state that holds the id it would mint, takes the next rank; a replica follows', () => {
    const { c, replica, batches } = obs(observableState())
    expect(idOf(c.root.at(0))).toBe('o:1:0')
    expect(idOf(c.root.at(0).rows.at(0))).toBe('o:1:1')
    const made = c.observable({ n: 2 })
    expect(idOf(made)).toBe('o:1:2')
    expect(made.n).toBe(2)
    follows(c, replica, batches)
  })

  it('[FR4, FR7] FR-T12: plain data pushed by an update() takes the next rank; a replica follows', () => {
    const { c, replica, batches } = obs(observableState())
    c.update(() => { c.root.at(0).rows.push({ v: 1 }) })()
    const rows = c.root.at(0).rows
    expect(idOf(rows.at(1))).toBe('o:1:2')
    expect(rows.at(1).v).toBe(1)
    follows(c, replica, batches)
  })
})
