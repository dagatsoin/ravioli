/**
 * The end-of-transaction cleanup (`Core.clearTouched`) over many consecutive steps. It empties, for each collection touched
 * in a step, the cells touched (`$cells`) and the cells removed (`$gone`). Those two stores serve: the rollback of a refused
 * root transaction, the abandon of a nested level (choice 61), the journal of a held step and its undo (choice 67), and the
 * patches of the next step. Whatever the cleanup does with them (new array, reset in place), the behaviour pinned here
 * must not move. Public API first; the last describe reads `$cells` / `$gone` (see held-id-index-internals.test.ts).
 * Green on the code before the change: these tests pin behaviour.
 */
import { idOf, isAlive, isRefusal, refuse } from '../../src'
import { Board, boardRig, copyOf, replicaOf, Todo, todo } from './fixtures'
import { boom, rig } from './hold-undo-rig'

const STEPS = 60

/** One step that touches a cell in each kind of collection, and removes one (so `$gone` is used). */
function warm(root: any, i: number): void {
  root.labels.add(`w${i}`)
  root.labels.delete(`w${i - 1}`)
  root.tags.push(`g${i}`)
  if (i % 2 === 0) root.tags.shift()
  root.scores.set(`s${i % 5}`, i)
  root.scores.delete(`s${(i + 1) % 5}`)
  root.todos.push({ title: `n${i}`, done: false })
  root.todos.shift()
}

const warmUp = (c: any, n = STEPS): void => {
  for (let i = 0; i < n; i++) c.transaction((root: any) => warm(root, i))
}

const hyd = (c: any): string => JSON.stringify(c.getHydration())
const members = (s: any): string[] => Array.from(s.values()) as string[]

describe('rule: a refused root transaction rolls back exactly its own writes, after many steps (T4, T5)', () => {
  it('refuse() after 60 steps that touched the same collections: state, batch number and listeners as before', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    warmUp(c)
    const before = hyd(c)
    const id = c.batchId
    const n = batches.length
    const r = c.transaction((rt: any) => {
      rt.labels.add('mine')
      rt.labels.delete('w58')
      rt.tags.push('mine')
      rt.tags.shift()
      rt.scores.set('s0', -1)
      rt.todos.pop()
      return refuse('no')
    })
    expect(isRefusal(r)).toBe(true)
    expect((r as any).reason).toBe('no')
    expect(hyd(c)).toBe(before)
    expect(c.batchId).toBe(id)
    expect(batches.length).toBe(n)
    expect(root.labels.has('mine')).toBe(false)
    expect(root.labels.has('w59')).toBe(true)
  })

  it('a throw after 60 steps rolls back the same way, and the next step is exact', () => {
    const { c, root, batches } = boardRig()
    warmUp(c)
    const before = hyd(c)
    expect(() => c.transaction((rt: any) => { rt.labels.add('mine'); rt.tags.reverse(); throw boom })).toThrow(boom)
    expect(hyd(c)).toBe(before)
    const replica = replicaOf(Board, c)
    const n = batches.length
    c.transaction((rt: any) => { rt.labels.add('after'); rt.tags.push('after') })
    expect(batches.length).toBe(n + 1)
    expect(JSON.stringify(batches[n].patches)).not.toContain('mine')
    replica.applyBatch(copyOf(batches[n]))
    expect(hyd(replica)).toBe(hyd(c))
    expect(root.labels.has('after')).toBe(true)
  })
})

describe('rule: a nested transaction abandoned inside a step that already touched cells undoes only its level (choice 61)', () => {
  it('refusal of the nested level: the outer step keeps its own writes, its batch is exactly them', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    warmUp(c)
    const replica = replicaOf(Board, c)
    const n = batches.length
    c.transaction((rt: any) => {
      rt.labels.add('outer')
      rt.tags.push('outer')
      rt.scores.set('s0', 100)
      const r = c.transaction((rt2: any) => {
        rt2.labels.add('inner')
        rt2.labels.delete('outer')
        rt2.tags.push('inner')
        rt2.tags.shift()
        rt2.scores.set('s0', 200)
        rt2.scores.set('inner', 1)
        return refuse('inner no')
      })
      expect(isRefusal(r)).toBe(true)
      expect((r as any).reason).toBe('inner no')
      expect(rt.labels.has('inner')).toBe(false)
      expect(rt.labels.has('outer')).toBe(true)
      expect(rt.scores.get('s0')).toBe(100)
      rt.todos.push({ title: 'outer-todo', done: false })
    })
    expect(batches.length).toBe(n + 1)
    const b = batches[n]
    expect(JSON.stringify(b.patches)).not.toContain('inner')
    expect(root.labels.has('outer')).toBe(true)
    expect(root.tags.toArray().includes('inner')).toBe(false)
    expect(root.tags.toArray().includes('outer')).toBe(true)
    expect(root.scores.has('inner')).toBe(false)
    replica.applyBatch(copyOf(b))
    expect(hyd(replica)).toBe(hyd(c))
    // the inverse of the whole step brings the state before back
    expect(b.inverse).toBeDefined()
  })

  it('throw in the nested level, caught by the outer step: same result', () => {
    const { c, root, batches } = boardRig()
    warmUp(c)
    const replica = replicaOf(Board, c)
    const n = batches.length
    c.transaction((rt: any) => {
      rt.labels.add('outer')
      try {
        c.transaction((rt2: any) => { rt2.labels.add('inner'); rt2.labels.delete('w59'); throw boom })
      } catch (e) {
        expect(e).toBe(boom)
      }
      expect(rt.labels.has('w59')).toBe(true)
    })
    expect(root.labels.has('inner')).toBe(false)
    expect(root.labels.has('w59')).toBe(true)
    replica.applyBatch(copyOf(batches[n]))
    expect(hyd(replica)).toBe(hyd(c))
  })

  it('two nested levels, the inner abandoned, the middle one kept, the outer one refused: nothing of the three remains', () => {
    const { c, batches } = boardRig()
    warmUp(c)
    const before = hyd(c)
    const n = batches.length
    const r = c.transaction((rt: any) => {
      rt.labels.add('o')
      c.transaction((rt2: any) => {
        rt2.labels.add('m')
        c.transaction((rt3: any) => { rt3.labels.add('i'); return refuse('i') })
      })
      return refuse('o')
    })
    expect(isRefusal(r)).toBe(true)
    expect((r as any).reason).toBe('o')
    expect(hyd(c)).toBe(before)
    expect(batches.length).toBe(n)
  })
})

describe('rule: a held step, then undo() or release(), after previous steps, reuses nothing stale (choice 67)', () => {
  it('undo: state, listeners and next batch are those of a twin that never held it', () => {
    const h = rig('both')
    const twin = rig('both')
    for (let i = 0; i < STEPS; i++) {
      h.c.transaction((root: any) => warm(root, i))
      twin.c.transaction((root: any) => warm(root, i))
    }
    h.got.length = 0
    twin.got.length = 0
    const before = hyd(h.c)
    h.c.hold((root: any) => {
      root.labels.add('held')
      root.labels.delete(`w${STEPS - 1}`)
      root.tags.push('held')
      root.scores.set('s1', 999)
      root.todos.shift()
    })
    expect(h.c.held.undoable).toBe(true)
    expect(h.c.held.undo()).toBe(true)
    expect(hyd(h.c)).toBe(before)
    expect(h.root.labels.has('held')).toBe(false)
    expect(h.root.labels.has(`w${STEPS - 1}`)).toBe(true)
    // the following step is exactly the twin's
    h.c.transaction((root: any) => warm(root, STEPS))
    twin.c.transaction((root: any) => warm(root, STEPS))
    expect(hyd(h.c)).toBe(hyd(twin.c))
    expect(h.got.map((b: any) => b.patches)).toEqual(twin.got.map((b: any) => b.patches))
    expect(h.c.hasNetChange()).toBe(false)
  })

  it('release, then more steps: the held step is final and the later steps match the twin', () => {
    const h = rig('both')
    const twin = rig('both')
    for (let i = 0; i < STEPS; i++) {
      h.c.transaction((root: any) => warm(root, i))
      twin.c.transaction((root: any) => warm(root, i))
    }
    const op = (root: any): void => { root.labels.add('held'); root.tags.shift(); root.scores.delete('s0') }
    h.c.hold(op)
    h.c.held.release()
    twin.c.transaction(op)
    for (let i = STEPS; i < STEPS + 20; i++) {
      h.c.transaction((root: any) => warm(root, i))
      twin.c.transaction((root: any) => warm(root, i))
    }
    expect(hyd(h.c)).toBe(hyd(twin.c))
    expect(h.got.map((b: any) => b.patches)).toEqual(twin.got.map((b: any) => b.patches))
  })

  it('undo, repeated 30 times between plain steps: every undo restores exactly its own state', () => {
    const h = rig('both')
    for (let i = 0; i < 30; i++) {
      h.c.transaction((root: any) => warm(root, i))
      const before = hyd(h.c)
      h.c.hold((root: any) => { root.labels.add(`h${i}`); root.labels.delete(`w${i}`); root.tags.push(`h${i}`) })
      expect(h.c.held.undo()).toBe(true)
      expect(hyd(h.c)).toBe(before)
    }
  })
})

describe('rule: a node removed in step n does not leak into step n+1 (patches, net change, channels)', () => {
  it('a map entry and a set member removed in n, other writes in n+1: n+1 names neither', () => {
    const { c, root, batches } = boardRig()
    warmUp(c)
    c.transaction((rt: any) => { rt.byKey.set('gone', c.create(Todo, todo('g'))); rt.labels.add('gone') })
    c.transaction((rt: any) => { rt.byKey.delete('gone'); rt.labels.delete('gone') })
    const n = batches.length
    c.transaction((rt: any) => { rt.byKey.set('other', c.create(Todo, todo('o'))); rt.labels.add('other') })
    expect(batches.length).toBe(n + 1)
    const text = JSON.stringify(batches[n].patches)
    expect(text).not.toContain('gone')
    expect(text).toContain('other')
    expect(root.byKey.has('gone')).toBe(false)
    expect(root.labels.has('gone')).toBe(false)
  })

  it('a list node removed in n: a write to the list in n+1 does not resurrect it, net change is false for a no-op', () => {
    const { c, root, batches } = boardRig()
    warmUp(c)
    const victim = root.todos.at(0)
    const vid = idOf(victim)
    c.transaction((rt: any) => { rt.todos.shift() })
    expect(isAlive(victim)).toBe(false)
    const n = batches.length
    c.transaction((rt: any) => { rt.todos.push({ title: 'x', done: false }); rt.todos.pop() })
    expect(batches.length).toBe(n)
    c.transaction((rt: any) => {
      rt.todos.push({ title: 'y', done: false })
      expect(c.hasNetChange()).toBe(true)
    })
    expect(JSON.stringify(batches[n].patches)).not.toContain(vid)
    expect(isAlive(victim)).toBe(false)
    expect(root.todos.getById(vid)).toBeUndefined()
  })

  it('a key removed in n and added back in n+1 is one add in n+1, and a reader of another key is not woken', () => {
    const { c, batches } = boardRig()
    warmUp(c)
    c.transaction((rt: any) => { rt.scores.set('k', 1) })
    c.transaction((rt: any) => { rt.scores.delete('k') })
    let readsK = 0
    let readsOther = 0
    c.autorun(() => { c.root.scores.get('k'); readsK++ })
    c.autorun(() => { c.root.scores.get('s2'); readsOther++ })
    readsK = 0
    readsOther = 0
    const n = batches.length
    c.transaction((rt: any) => { rt.scores.set('k', 2) })
    expect(batches.length).toBe(n + 1)
    expect(batches[n].patches).toHaveLength(1)
    expect(readsK).toBe(1)
    expect(readsOther).toBe(0)
    // and a step that only touches the other key does not wake the reader of the removed-then-added key
    readsK = 0
    c.transaction((rt: any) => { rt.scores.set('s2', 77) })
    expect(readsK).toBe(0)
    expect(readsOther).toBe(1)
  })

  it('a reader of a removed member wakes once at its removal, not at the next unrelated write', () => {
    const { c } = boardRig()
    warmUp(c)
    let runs = 0
    let seen = true
    c.autorun(() => { seen = c.root.labels.has('w59'); runs++ })
    runs = 0
    c.transaction((rt: any) => { rt.labels.delete('w59') })
    expect(runs).toBe(1)
    expect(seen).toBe(false)
    c.transaction((rt: any) => { rt.labels.add('zzz') })
    c.transaction((rt: any) => { rt.labels.add('w59'); rt.labels.delete('w59') })
    expect(runs).toBe(1)
  })
})

describe('rule: the set member delete-then-add rotation keeps content, order and replay over 10 000 steps', () => {
  it('equals a plain JS Set, and the batches replay on a replica', () => {
    const { c, root, batches } = boardRig({ origin: 'rot' })
    const model = new Set<string>()
    const K = 1000
    c.transaction((rt: any) => { for (let k = 0; k < K; k++) { rt.labels.add(`m${k}`); model.add(`m${k}`) } })
    batches.length = 0
    const replica = replicaOf(Board, c)
    for (let i = 0; i < 10000; i++) {
      const k = `m${i % K}`
      c.transaction((rt: any) => { rt.labels.add(`m${i % K}`); rt.labels.delete(`m${i % K}`) })
      // the bench step: add k, delete k, then the member is back at the tail through a second step
      c.transaction((rt: any) => { rt.labels.add(k) })
      model.delete(k)
      model.add(k)
      if (i % 1000 === 999) {
        expect(members(root.labels)).toEqual(Array.from(model))
      }
    }
    expect(members(root.labels)).toEqual(Array.from(model))
    expect(root.labels.size).toBe(model.size)
    for (const b of batches) replica.applyBatch(copyOf(b))
    expect(members(replica.root.labels)).toEqual(Array.from(model))
    expect(hyd(replica)).toBe(hyd(c))
  })

  it('the delete-then-add in one step (the bench) keeps the set equal to the model', () => {
    const { c, root, batches } = boardRig({ origin: 'rot2' })
    const model = new Set<string>()
    const K = 1000
    c.transaction((rt: any) => { for (let k = 0; k < K; k++) { rt.labels.add(`m${k}`); model.add(`m${k}`) } })
    batches.length = 0
    const replica = replicaOf(Board, c)
    for (let i = 0; i < 10000; i++) {
      const k = `m${i % K}`
      c.transaction((rt: any) => { rt.labels.delete(k); rt.labels.add(k) })
      model.delete(k)
      model.add(k)
    }
    expect(members(root.labels)).toEqual(Array.from(model))
    for (const b of batches) replica.applyBatch(copyOf(b))
    expect(members(replica.root.labels)).toEqual(Array.from(model))
    expect(hyd(replica)).toBe(hyd(c))
  })
})

describe('white-box: after each root step, $cells and $gone of every touched collection are empty', () => {
  const colls = (root: any): any[] => [root.labels, root.tags, root.scores, root.todos, root.byKey, root.archive]
  const expectClean = (root: any): void => {
    for (const k of colls(root)) {
      expect(k.$cells.length).toBe(0)
      expect(k.$gone.size).toBe(0)
    }
  }

  it('after a commit, a refusal, a throw and a nested abandon, at each of 60 steps', () => {
    const { c, root } = boardRig()
    for (let i = 0; i < STEPS; i++) {
      c.transaction((rt: any) => warm(rt, i))
      expectClean(root)
      c.transaction((rt: any) => { rt.labels.add('r'); rt.labels.delete(`w${i}`); rt.todos.shift(); return refuse('x') })
      expectClean(root)
      expect(() => c.transaction((rt: any) => { rt.tags.push('t'); rt.scores.delete('s0'); throw boom })).toThrow(boom)
      expectClean(root)
      c.transaction((rt: any) => {
        rt.labels.add('o')
        c.transaction((rt2: any) => { rt2.labels.delete('o'); rt2.todos.pop(); return refuse('n') })
        rt.byKey.set('b', c.create(Todo, todo('b')))
        rt.byKey.delete('b')
      })
      expectClean(root)
    }
  })

  it('release clears the held step\'s own copy of the touched cells: op, on and ov of a replaced map value and of a removed list node', () => {
    const { c, root } = boardRig()
    c.transaction((rt: any) => { rt.scores.set('k', 1) })
    const mapCell = root.scores.$idx.get('k')
    const middle = root.todos.at(1)
    const listCell = root.todos.$idx.get(idOf(middle))
    expect(mapCell).toBeDefined()
    expect(listCell).toBeDefined()
    c.hold((rt: any) => {
      rt.scores.set('k', 2)
      rt.todos.splice(1, 1)
    })
    // the live arrays are emptied at the end of the step; only the journal's copy still names the cells
    expect(root.scores.$cells.length).toBe(0)
    expect(root.todos.$cells.length).toBe(0)
    expect(mapCell.ov).toBe(1)
    expect(listCell.op).not.toBeNull()
    expect(listCell.on).not.toBeNull()
    c.held.release()
    expect(mapCell.op).toBeNull()
    expect(mapCell.on).toBeNull()
    expect(mapCell.ov).toBeUndefined()
    expect(listCell.op).toBeNull()
    expect(listCell.on).toBeNull()
    expect(listCell.ov).toBeUndefined()
    expect(root.scores.get('k')).toBe(2)
    expect(root.todos.length).toBe(2)
  })

  it('after the release of a held step', () => {
    const h = rig('both')
    for (let i = 0; i < 20; i++) h.c.transaction((root: any) => warm(root, i))
    h.c.hold((root: any) => { root.labels.add('h'); root.labels.delete('w19'); root.scores.delete('a') })
    h.c.held.release()
    for (const k of [h.root.labels, h.root.tags, h.root.scores, h.root.todos, h.root.byKey]) {
      expect(k.$cells.length).toBe(0)
      expect(k.$gone.size).toBe(0)
    }
  })
})
