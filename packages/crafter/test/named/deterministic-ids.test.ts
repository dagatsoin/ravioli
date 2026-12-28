/**
 * Decision (A) of Daniel, 2026-12-17 (spec/API.md section 6 "Ids", section 4 "Step key", choices 42 to 47):
 * id = origin + step key + creation rank in the root step. A refused step leaves no trace, a replay or a later step
 * of the same key mints the same ids, and a duplicate of an id still held by the container is `DUPLICATE_ID` under a key
 * given (with no key the id takes the next free rank: spec/FREE-RANK.md).
 * Public API only. Written before the core follows the decision: some tests are red until it does.
 */
import { createContainer, idOf, isAlive } from '../../src'
import { Board, boardRig, copyOf, expectCode, idsOf, replicaOf, Todo, todo } from './fixtures'

/** Creates `n` todos in the running step and pushes them in `root.todos`; returns their ids. */
function addTodos(c: any, root: any, n: number, label = 't'): string[] {
  const out: string[] = []
  for (let i = 0; i < n; i++) {
    const t = c.create(Todo, todo(`${label}${i}`))
    root.todos.push(t)
    out.push(idOf(t))
  }
  return out
}

const stateOf = (c: any): string => JSON.stringify(c.getHydration())

describe('the form of an id: <origin>:<key>:<rank>', () => {
  it('origin, caller key and creation rank, the rank counting from 0 inside the root step', () => {
    const { c, root } = boardRig({ origin: 'p' })
    const ids = c.transaction(() => addTodos(c, root, 3), { key: 'k7' })
    expect(ids).toEqual(['p:k7:0', 'p:k7:1', 'p:k7:2'])
  })

  it('a separator inside the origin or the key is escaped by a backslash, so two triples never collide', () => {
    const a = boardRig({ origin: 'a:b' })
    const ida = a.c.transaction(() => addTodos(a.c, a.root, 1), { key: 'k\\1' })
    expect(ida).toEqual(['a\\:b:k\\\\1:0'])
    // ('a', 'b:k') and ('a:b', 'k') would read the same without the escape
    const x = boardRig({ origin: 'a' })
    const y = boardRig({ origin: 'a:b' })
    const idx = x.c.transaction(() => addTodos(x.c, x.root, 1), { key: 'b:k' })[0]
    const idy = y.c.transaction(() => addTodos(y.c, y.root, 1), { key: 'k' })[0]
    expect(idx).not.toBe(idy)
  })

  it('the default origin is "o"', () => {
    const { c, root } = boardRig()
    expect(c.transaction(() => addTodos(c, root, 1), { key: 'k' })).toEqual(['o:k:0'])
  })

  it('a numeric key is written as its decimal string: 1 and "1" give the same id', () => {
    const a = boardRig({ origin: 'p' })
    const b = boardRig({ origin: 'p' })
    expect(a.c.transaction(() => addTodos(a.c, a.root, 1), { key: 1 })).toEqual(b.c.transaction(() => addTodos(b.c, b.root, 1), { key: '1' }))
  })
})

describe('the step key', () => {
  it('by default it is the number of the next batch', () => {
    const { c, root } = boardRig({ origin: 'p' })
    expect(c.batchId).toBe(0)
    expect(c.transaction(() => addTodos(c, root, 1))).toEqual(['p:1:0'])
    expect(c.batchId).toBe(1)
    expect(c.transaction(() => addTodos(c, root, 2))).toEqual(['p:2:0', 'p:2:1'])
    expect(c.batchId).toBe(2)
  })

  it('a refused step does not consume the number: the next step takes the same default key', () => {
    const { c, root } = boardRig({ origin: 'p' })
    c.transaction(() => addTodos(c, root, 1))
    expect(() => c.transaction(() => { addTodos(c, root, 1); throw new Error('no') })).toThrow('no')
    expect(c.batchId).toBe(1)
    expect(c.transaction(() => addTodos(c, root, 1))).toEqual(['p:2:0'])
  })

  it('a key given by the caller wins over the batch number, whatever the number is', () => {
    const { c, root } = boardRig({ origin: 'p' })
    c.transaction(() => { root.name = 'one' })
    c.transaction(() => { root.name = 'two' })
    expect(c.batchId).toBe(2)
    expect(c.transaction(() => addTodos(c, root, 1), { key: 'proposal-41' })).toEqual(['p:proposal-41:0'])
    expect(c.transaction(() => addTodos(c, root, 1), { key: 7 })).toEqual(['p:7:0'])
  })

  it('the rank restarts at 0 at each root step', () => {
    const { c, root } = boardRig({ origin: 'p' })
    expect(c.transaction(() => addTodos(c, root, 2), { key: 'a' })).toEqual(['p:a:0', 'p:a:1'])
    expect(c.transaction(() => addTodos(c, root, 2), { key: 'b' })).toEqual(['p:b:0', 'p:b:1'])
  })

  it('a key that is neither a string nor a finite number throws INVALID_VALUE, fn does not run, nothing changes', () => {
    const { c, root, batches } = boardRig()
    const before = stateOf(c)
    let ran = 0
    for (const key of [true, {}, [], null, NaN, Infinity]) {
      expectCode(() => c.transaction(() => { ran++; root.name = 'x' }, { key }), 'INVALID_VALUE')
    }
    expect(ran).toBe(0)
    expect(stateOf(c)).toBe(before)
    expect(batches).toHaveLength(0)
  })

  it('an options object without a key means the default key', () => {
    const { c, root } = boardRig({ origin: 'p' })
    expect(c.transaction(() => addTodos(c, root, 1), {})).toEqual(['p:1:0'])
  })
})

describe('a refused step leaves no trace: the same ids come back', () => {
  it('replay after a refusal: the same step gives the same ids and the same batch, as if the first never ran', () => {
    const { c, root, batches } = boardRig({ origin: 'p' })
    let first: string[] = []
    expect(() => c.transaction(() => { first = addTodos(c, root, 3); throw new Error('refused') }, { key: 'q1' })).toThrow('refused')
    expect(batches).toHaveLength(0)
    const again = c.transaction(() => addTodos(c, root, 3), { key: 'q1' })
    expect(again).toEqual(first)
    expect(idsOf(root.todos).slice(-3)).toEqual(first)
    expect(batches).toHaveLength(1)
    const added = batches[0].patches.filter((p: any) => p.op === 'add').map((p: any) => p.value.$id)
    expect(added).toEqual(first)
  })

  it('same with the default key, and when the created node was attached then removed before the throw', () => {
    const { c, root } = boardRig({ origin: 'p' })
    let first = ''
    expect(() => c.transaction(() => {
      const t = c.create(Todo, todo('x'))
      first = idOf(t)
      root.todos.push(t)
      root.todos.pop() // never mind: net change nil; then fail on purpose
      throw new Error('late')
    })).toThrow('late')
    const next = c.transaction(() => addTodos(c, root, 1))
    expect(next[0]).toBe(first)
  })

  it('two steps of the same key whose first is refused: the second recreates the same ids, without conflict', () => {
    const { c, root } = boardRig({ origin: 'p' })
    let first: string[] = []
    expect(() => c.transaction(() => { first = addTodos(c, root, 2, 'a'); throw new Error('refused') }, { key: 'same' })).toThrow()
    let second: string[] = []
    expect(() => c.transaction(() => { second = addTodos(c, root, 2, 'b') }, { key: 'same' })).not.toThrow()
    expect(second).toEqual(first)
    expect(root.todos.toArray().slice(-2).map((t: any) => t.title)).toEqual(['b0', 'b1'])
    expect(c.batchId).toBe(1)
  })

  it('the instances of the refused step are not alive and the ones of the replay are other objects', () => {
    const { c, root } = boardRig({ origin: 'p' })
    let ghost: any
    expect(() => c.transaction(() => { ghost = c.create(Todo, todo('g')); root.todos.push(ghost); throw new Error('x') }, { key: 'k' })).toThrow()
    let real: any
    c.transaction(() => { real = c.create(Todo, todo('r')); root.todos.push(real) }, { key: 'k' })
    expect(idOf(real)).toBe('p:k:0')
    expect(isAlive(real)).toBe(true)
    expect(root.todos.toArray()).toContain(real)
    expect(root.todos.toArray()).not.toContain(ghost)
  })

  it('a nested transaction that failed and was caught gives its ranks back', () => {
    const { c, root } = boardRig({ origin: 'p' })
    let first: string[] = []
    let more: string[] = []
    expect(() => c.transaction(() => {
      first = addTodos(c, root, 2)
      try { c.transaction(() => { addTodos(c, root, 1, 'n'); throw new Error('inner') }) } catch { /* caught: the root goes on */ }
      more = addTodos(c, root, 1, 'm')
    }, { key: 'k' })).not.toThrow()
    expect(first).toEqual(['p:k:0', 'p:k:1'])
    // the rank of the failed nested transaction was given back: the next todo of the root takes it
    expect(more).toEqual(['p:k:2'])
    expect(c.batchId).toBe(1)
    // the todos are live now: the same key replayed would be DUPLICATE_ID (see the next group)
  })
})

describe('resending an accepted step is harmless', () => {
  it('the same key and the same creations again: DUPLICATE_ID, state, batch number and instances unchanged', () => {
    const { c, root, batches } = boardRig({ origin: 'p' })
    const proposal = () => addTodos(c, root, 2)
    const ids = c.transaction(proposal, { key: 'prop-1' })
    const before = stateOf(c)
    const instances = root.todos.toArray()
    expectCode(() => c.transaction(proposal, { key: 'prop-1' }), 'DUPLICATE_ID')
    expect(stateOf(c)).toBe(before)
    expect(c.batchId).toBe(1)
    expect(batches).toHaveLength(1)
    expect(root.todos.toArray()).toEqual(instances)
    expect(idsOf(root.todos).slice(-2)).toEqual(ids)
    // and the container is still usable
    expect(c.transaction(() => addTodos(c, root, 1), { key: 'prop-2' })).toEqual(['p:prop-2:0'])
  })

  it('the duplicate clashes with a node removed earlier in the same step, but not yet dead', () => {
    const { c, root } = boardRig({ origin: 'p' })
    c.transaction(() => addTodos(c, root, 1), { key: 'k' })
    const batchBefore = c.batchId
    expectCode(() => c.transaction(() => {
      root.todos.pop() // p:k:0 is removed but still held until the commit
      addTodos(c, root, 1)
    }, { key: 'k' }), 'DUPLICATE_ID')
    expect(c.batchId).toBe(batchBefore)
    expect(idsOf(root.todos).slice(-1)).toEqual(['p:k:0'])
  })

  it('an id freed by a death at commit can be minted again by a later step of the same key', () => {
    const { c, root } = boardRig({ origin: 'p' })
    c.transaction(() => addTodos(c, root, 1), { key: 'k' })
    c.transaction(() => { root.todos.pop() }) // dead after the commit
    expect(c.transaction(() => addTodos(c, root, 1), { key: 'k' })).toEqual(['p:k:0'])
  })
})

describe('nested steps share the rank of the root step', () => {
  it('ranks run on through nested steps; the key of a nested step is ignored', () => {
    const { c, root } = boardRig({ origin: 'p' })
    const ids: string[] = []
    c.transaction(() => {
      ids.push(...addTodos(c, root, 1, 'a'))
      c.transaction(() => { ids.push(...addTodos(c, root, 2, 'b')) }, { key: 'other' })
      c.transaction(() => { c.transaction(() => { ids.push(...addTodos(c, root, 1, 'c')) }) })
      ids.push(...addTodos(c, root, 1, 'd'))
    }, { key: 'k' })
    expect(ids).toEqual(['p:k:0', 'p:k:1', 'p:k:2', 'p:k:3', 'p:k:4'])
    expect(new Set(idsOf(root.todos)).size).toBe(root.todos.length)
  })

  it('an uncaught failure of a nested transaction refuses the root, which consumes nothing for good: the next one starts again at rank 0', () => {
    const { c, root } = boardRig({ origin: 'p' })
    expect(() => c.transaction(() => {
      addTodos(c, root, 1)
      c.transaction(() => { addTodos(c, root, 3, 'n'); throw new Error('inner') })
    }, { key: 'k' })).toThrow('inner')
    expect(c.batchId).toBe(0)
    expect(c.transaction(() => addTodos(c, root, 2), { key: 'k' })).toEqual(['p:k:0', 'p:k:1'])
  })
})

describe('the same step recreates the same ids elsewhere', () => {
  it('a container hydrated from the source, with the same origin, replays the step and gets the same ids', () => {
    const src = boardRig({ origin: 'p' })
    const twin: any = createContainer(Board, { hydration: copyOf(src.c.getHydration()), origin: 'p' })
    const a = src.c.transaction(() => addTodos(src.c, src.root, 3), { key: 'prop-9' })
    const b = twin.transaction(() => addTodos(twin, twin.root, 3), { key: 'prop-9' })
    expect(b).toEqual(a)
    expect(twin.getSnapshot()).toEqual(src.c.getSnapshot())
  })

  it('a hydrated container continues at batch + 1, as the source would', () => {
    const src = boardRig({ origin: 'p' })
    src.c.transaction(() => { src.root.name = 'one' })
    src.c.transaction(() => { src.root.name = 'two' })
    const twin: any = createContainer(Board, { hydration: copyOf(src.c.getHydration()), origin: 'p' })
    expect(twin.batchId).toBe(2)
    const fromTwin = twin.transaction(() => addTodos(twin, twin.root, 1))
    const fromSrc = src.c.transaction(() => addTodos(src.c, src.root, 1))
    expect(fromTwin).toEqual(['p:3:0'])
    expect(fromSrc).toEqual(fromTwin)
  })

  it('a replica carries the ids of the source: whatever its own origin, it never mints', () => {
    const src = boardRig({ origin: 'p' })
    const replica: any = replicaOf(Board, src.c, 'r')
    const ids = src.c.transaction(() => addTodos(src.c, src.root, 2), { key: 'k' })
    replica.applyBatch(copyOf(src.batches[0]))
    expect(idsOf(replica.root.todos)).toEqual(idsOf(src.root.todos))
    expect(idsOf(replica.root.todos).slice(-2)).toEqual(ids)
    expect(replica.getHydration().state).toEqual(src.c.getHydration().state)
  })

  it('a replay of the batches on a replica after a refused step on the source gives the same ids too', () => {
    const src = boardRig({ origin: 'p' })
    const replica: any = replicaOf(Board, src.c, 'r')
    expect(() => src.c.transaction(() => { addTodos(src.c, src.root, 2); throw new Error('no') }, { key: 'k' })).toThrow()
    const ids = src.c.transaction(() => addTodos(src.c, src.root, 2), { key: 'k' })
    replica.applyBatch(copyOf(src.batches[0]))
    expect(idsOf(replica.root.todos).slice(-2)).toEqual(ids)
  })
})

describe('two origins never collide', () => {
  it('the same key and the same ranks give different ids', () => {
    const a = boardRig({ origin: 'a' })
    const b = boardRig({ origin: 'b' })
    const ia = a.c.transaction(() => addTodos(a.c, a.root, 3), { key: 'k' })
    const ib = b.c.transaction(() => addTodos(b.c, b.root, 3), { key: 'k' })
    expect(new Set([...ia, ...ib]).size).toBe(6)
    expect(ia.every((id: string) => id.startsWith('a:'))).toBe(true)
    expect(ib.every((id: string) => id.startsWith('b:'))).toBe(true)
  })

  it('the initial trees of two containers of different origins share no id', () => {
    const a = boardRig({ origin: 'a' })
    const b = boardRig({ origin: 'b' })
    const all = [idOf(a.root), ...idsOf(a.root.todos), idOf(b.root), ...idsOf(b.root.todos)]
    expect(new Set(all).size).toBe(all.length)
  })

  it('a container hydrated from another origin mints with its own origin: no DUPLICATE_ID with the source ids', () => {
    const src = boardRig({ origin: 'a' })
    src.c.transaction(() => addTodos(src.c, src.root, 1), { key: 'k' })
    const other: any = createContainer(Board, { hydration: copyOf(src.c.getHydration()), origin: 'b' })
    expect(other.transaction(() => addTodos(other, other.root, 1), { key: 'k' })).toEqual(['b:k:0'])
    expect(new Set(idsOf(other.root.todos)).size).toBe(other.root.todos.length)
  })
})
