/**
 * Behaviour guards for fixes 9 and 10 of the second nested arbitration (`NESTED-ARBITRATION-2.md` section 4):
 * - fix 9: a node killed in a commit leaves the id index for good (`Idx.drop`); an abandoned or rolled-back birth keeps its
 *   marker. Seen from the public API: ids after deaths, `DUPLICATE_ID` and the reuse of an explicit key after a death,
 *   ids and ranks after an abandon or a rollback, deterministic ids.
 * - fix 10: an abandon touches the indexes of a cell only if the cell changes side, and does not park in `$gone` a cell
 *   the level created. Seen from the public API: `getById`, `indexOf`, map keys, batches and hydration after an abandoned
 *   level that created and removed cells.
 * Public API only; no timing and no heap reading (the cost itself is the bench's job).
 */
import { idOf, isAlive, isRefusal, refuse } from '../../src'
import { boardRig, copyOf, expectCode, idsOf, Todo, todo } from './fixtures'

const stateOf = (c: any): string => JSON.stringify(c.getHydration())
const entry = (id: string, title = 'e'): any => ({ $id: id, title, done: false })

function addTodos(c: any, root: any, n: number, label = 't'): string[] {
  const out: string[] = []
  for (let i = 0; i < n; i++) {
    const t = c.create(Todo, todo(`${label}${i}`))
    root.todos.push(t)
    out.push(idOf(t))
  }
  return out
}

describe('fix 9: ids after deaths', () => {
  it('the id of a node that dies in a commit is free again, at every cycle, and clashes while the node lives', () => {
    const { c, root } = boardRig({ origin: 'p' })
    for (let cycle = 0; cycle < 40; cycle++) {
      const ids = c.transaction(() => addTodos(c, root, 3), { key: 'k' })
      expect(ids).toEqual(['p:k:0', 'p:k:1', 'p:k:2'])
      expectCode(() => c.transaction(() => addTodos(c, root, 1), { key: 'k' }), 'DUPLICATE_ID')
      c.transaction(() => { root.todos.pop(); root.todos.pop(); root.todos.pop() })
      expect(root.todos.length).toBe(3)
    }
    for (const id of ['p:k:0', 'p:k:1', 'p:k:2']) expect(root.todos.getById(id)).toBeUndefined()
  })

  it('many deaths in one step, then the explicit ids of the dead come back as new elements', () => {
    const { c, root } = boardRig()
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'].map((s) => `x${s}`)
    c.transaction(() => { for (const id of ids) root.todos.push(entry(id)) })
    const dead = ids.map((id) => root.todos.getById(id))
    c.transaction(() => { while (root.todos.length > 3) root.todos.pop() })
    for (const d of dead) expect(isAlive(d)).toBe(false)
    for (const id of ids) expect(root.todos.getById(id)).toBeUndefined()
    c.transaction(() => { for (const id of ids) root.todos.push(entry(id, 'again')) })
    for (let i = 0; i < ids.length; i++) {
      const again = root.todos.getById(ids[i])
      expect(again).toBeDefined()
      expect(again).not.toBe(dead[i])
      expect(isAlive(again)).toBe(true)
      expect(again.title).toBe('again')
    }
    expect(new Set(idsOf(root.todos)).size).toBe(root.todos.length)
  })

  it('a key whose ids are still held is DUPLICATE_ID, state untouched; once the nodes died, it mints the same ids again', () => {
    const { c, root } = boardRig({ origin: 'p' })
    c.transaction(() => addTodos(c, root, 2), { key: 'held' })
    const before = stateOf(c)
    expectCode(() => c.transaction(() => addTodos(c, root, 2), { key: 'held' }), 'DUPLICATE_ID')
    expect(stateOf(c)).toBe(before)
    c.transaction(() => { root.todos.pop(); root.todos.pop() })
    expect(c.transaction(() => addTodos(c, root, 2), { key: 'held' })).toEqual(['p:held:0', 'p:held:1'])
    expect(root.todos.getById('p:held:1')).toBe(root.todos.at(root.todos.length - 1))
  })

  it('a node removed and killed by a step does not stay in getById, and a replica-style batch carrying its id again is accepted', () => {
    const { c, root } = boardRig({ origin: 'p' })
    const [id] = c.transaction(() => addTodos(c, root, 1), { key: 'k' })
    c.transaction(() => { root.todos.splice(root.todos.indexOf(root.todos.getById(id)), 1) })
    expect(root.todos.getById(id)).toBeUndefined()
    c.transaction(() => { root.todos.push(entry(id, 'back')) })
    expect(root.todos.getById(id).title).toBe('back')
  })
})

describe('fix 9: abandon and rollback keep what fix 5 was for', () => {
  const run = (refusedLevels: number): { ids: string[]; lost: string[]; batches: any[]; hydration: any; held: string[] } => {
    const { c, root, batches } = boardRig({ origin: 'p' })
    const ids: string[] = []
    const lost: string[] = []
    c.transaction(() => {
      ids.push(...addTodos(c, root, 1, 'a'))
      for (let i = 0; i < refusedLevels; i++) {
        c.transaction(() => {
          lost.push(...addTodos(c, root, 2, 'lost'))
          return refuse('no')
        })
      }
      ids.push(...addTodos(c, root, 2, 'b'))
    }, { key: 'k' })
    return { ids, lost, batches, hydration: copyOf(c.getHydration()), held: idsOf(root.todos) }
  }

  it('an abandoned level that created nodes leaves no id held: the ranks go on as if it had not run, however often it is refused', () => {
    const plain = run(0)
    expect(plain.ids).toEqual(['p:k:0', 'p:k:1', 'p:k:2'])
    for (const n of [1, 2, 50]) {
      const withRefusals = run(n)
      expect(withRefusals.ids).toEqual(plain.ids)
      expect(withRefusals.held).toEqual(plain.held)
      expect(withRefusals.batches).toEqual(plain.batches)
      expect(withRefusals.hydration).toEqual(plain.hydration)
      expect(withRefusals.lost).toHaveLength(2 * n)
    }
  })

  it('the id of an abandoned birth can be taken again by an explicit element of the same step, and by a later step of the same key', () => {
    const { c, root } = boardRig({ origin: 'p' })
    let abandoned: any
    let abandonedId = ''
    c.transaction(() => {
      c.transaction(() => { abandoned = c.create(Todo, todo('gone')); abandonedId = idOf(abandoned); root.todos.push(abandoned); return refuse('no') })
      root.todos.push(entry(abandonedId, 'taken'))
    }, { key: 'k' })
    expect(root.todos.getById(abandonedId).title).toBe('taken')
    expect(root.todos.getById(abandonedId)).not.toBe(abandoned)
    // and a step that dies with its own work leaves the ids reusable
    expect(() => c.transaction(() => { addTodos(c, root, 2); throw new Error('x') }, { key: 'z' })).toThrow('x')
    expect(c.transaction(() => addTodos(c, root, 2), { key: 'z' })).toEqual(['p:z:0', 'p:z:1'])
  })

  it('a rolled-back root step, repeated, leaves the index and the ranks as at the start', () => {
    const { c, root, batches } = boardRig({ origin: 'p' })
    const before = stateOf(c)
    for (let i = 0; i < 200; i++) {
      const r = c.transaction(() => { addTodos(c, root, 3); root.todos.shift(); return refuse('x') }, { key: 'k' })
      expect(isRefusal(r)).toBe(true)
    }
    expect(stateOf(c)).toBe(before)
    expect(batches).toHaveLength(0)
    expect(c.transaction(() => addTodos(c, root, 1), { key: 'k' })).toEqual(['p:k:0'])
  })
})

describe('fix 10: getById, indexOf and keys after an abandoned level that created and removed cells', () => {
  const snapshot = (root: any): any => ({
    ids: idsOf(root.todos),
    byId: idsOf(root.todos).map((id) => root.todos.getById(id) === root.todos.at(idsOf(root.todos).indexOf(id))),
    ranks: root.todos.toArray().map((t: any) => root.todos.indexOf(t)),
    archive: idsOf(root.archive),
    scores: [...root.scores.entries()],
  })

  it('a level that pushes, pops, shifts, moves and removes existing cells, then is refused, leaves every id and rank as it was', () => {
    const { c, root } = boardRig({ origin: 'p' })
    const t0 = root.todos.at(0)
    const t1 = root.todos.at(1)
    const t2 = root.todos.at(2)
    const t0Id = idOf(t0)
    const before = snapshot(root)
    expect(before.ranks).toEqual([0, 1, 2])
    const born: any[] = []
    const bornIds: string[] = []
    c.transaction(() => {
      c.transaction(() => {
        const a = c.create(Todo, todo('a'))
        const b = c.create(Todo, todo('b'))
        born.push(a, b)
        bornIds.push(idOf(a), idOf(b))
        root.todos.push(a)
        root.todos.push(b)
        root.todos.pop() // b is created and removed in the level
        root.todos.shift() // t0 is removed
        root.todos.splice(0, 1) // t1 is removed
        const d = c.create(Todo, todo('d'))
        born.push(d)
        bornIds.push(idOf(d))
        root.todos.unshift(d)
        root.archive.push(t2)
        return refuse('no')
      })
    }, { key: 'k' })
    expect(snapshot(root)).toEqual(before)
    expect(root.todos.at(0)).toBe(t0)
    expect(root.todos.at(1)).toBe(t1)
    expect(root.todos.at(2)).toBe(t2)
    expect(root.todos.indexOf(t1)).toBe(1)
    expect(root.todos.getById(idOf(t0))).toBe(t0)
    for (const b of born) {
      expect(root.todos.indexOf(b)).toBe(-1)
    }
    for (const id of bornIds) expect(root.todos.getById(id)).toBeUndefined()
    // the container keeps working on the same lists
    c.transaction(() => { root.todos.push(c.create(Todo, todo('n'))); root.todos.shift() })
    expect(idsOf(root.todos)).toHaveLength(3)
    expect(root.todos.indexOf(t1)).toBe(0)
    expect(root.todos.getById(t0Id)).toBeUndefined()
  })

  it('a level that removes and re-adds an existing element, refused, restores its place and its id', () => {
    const { c, root } = boardRig({ origin: 'p' })
    const t1 = root.todos.at(1)
    c.transaction(() => {
      c.transaction(() => {
        root.todos.splice(1, 1)
        root.todos.push(t1)
        root.todos.splice(0, 1)
        return refuse('no')
      })
    })
    expect(root.todos.indexOf(t1)).toBe(1)
    expect(root.todos.getById(idOf(t1))).toBe(t1)
    expect(root.todos.length).toBe(3)
  })

  const keyed = (withRefusedLevel: boolean, observed: boolean): { batches: any[]; hydration: any; scores: any[]; ids: string[] } => {
    const { c, root, batches } = boardRig({ inverse: true, origin: 'p' })
    if (observed) c.autorun(() => { void root.scores.has('n'); void root.scores.get('n'); void root.todos.length })
    c.transaction(() => {
      root.scores.set('keep', 1)
      if (withRefusedLevel) {
        c.transaction(() => {
          root.scores.set('n', 1) // created by the level
          root.scores.delete('n') // removed again
          root.scores.set('n', 2) // created again
          root.scores.delete('keep') // an existing key removed
          root.scores.set('keep', 9) // and set again
          root.todos.push(c.create(Todo, todo('x')))
          root.todos.pop()
          return refuse('no')
        })
      }
      root.scores.set('n', 5) // the same key, at the root, after the refused level
      root.todos.push(c.create(Todo, todo('after')))
    }, { key: 'k' })
    return { batches, hydration: copyOf(c.getHydration()), scores: [...root.scores.entries()], ids: idsOf(root.todos) }
  }

  it.each([[false], [true]])('a key created, removed and created again in a refused level, then set at the root, equals the same writes with no refused level (subscriber: %s)', (observed) => {
    const a = keyed(true, observed)
    const b = keyed(false, observed)
    expect(a.batches).toEqual(b.batches)
    expect(a.batches).toHaveLength(1)
    expect(a.hydration).toEqual(b.hydration)
    expect(a.scores).toEqual(b.scores)
    expect(a.ids).toEqual(b.ids)
    expect(a.scores).toEqual([['keep', 1], ['n', 5]])
  })

  it('the same level refused over and over leaves the lists and the maps as they were, and a later step still reads them right', () => {
    const { c, root, batches } = boardRig({ origin: 'p' })
    const before = stateOf(c)
    c.transaction(() => {
      for (let i = 0; i < 3000; i++) {
        c.transaction(() => {
          root.todos.push(c.create(Todo, todo(`n${i}`)))
          root.todos.push(c.create(Todo, todo(`m${i}`)))
          root.todos.pop()
          root.todos.shift()
          root.scores.set(`k${i % 7}`, i)
          root.scores.delete(`k${i % 7}`)
          return refuse('no')
        })
      }
    })
    expect(stateOf(c)).toBe(before)
    expect(batches).toHaveLength(0)
    expect(root.todos.length).toBe(3)
    expect(root.scores.size).toBe(0)
    expect(root.todos.indexOf(root.todos.at(2))).toBe(2)
    expect(root.todos.getById(idOf(root.todos.at(2)))).toBe(root.todos.at(2))
    c.transaction(() => { root.todos.push(c.create(Todo, todo('end'))); root.scores.set('k0', 1) })
    expect(root.todos.length).toBe(4)
    expect([...root.scores.entries()]).toEqual([['k0', 1]])
  })
})
