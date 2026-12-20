/**
 * The id index (`SlotIdx`, `Core.ids`) across refused steps that create nodes (diagnosis: REFUSAL-CREATE.md, PC2).
 * A refused step gives its ids back and the next step mints the same ids again: a key deleted with `Map.delete` and set
 * again leaves a chain of holes in V8's Map (+70-83 us for push5 / unshift1 / relabel64 refused). So a removal that comes
 * back (`delete`) leaves a marker, a removal for good (`drop`, a node killed in a commit, fix 9) leaves none, and the Map
 * is rebuilt when the markers outnumber the live keys by a margin (the old `Idx`).
 * Behaviour through the public API, and the structure of the index read on its private Map `m`: the number of
 * `Map.delete` calls on it, and its size. The cost itself is the bench's job.
 */
import { idOf, isAlive, refuse } from '../../src'
import { SlotIdx } from '../../src/nodes'
import { boardRig, Todo, todo } from './fixtures'

const mapOf = (idx: any): Map<string, unknown> => idx.m

/** Counts the `Map.delete` calls made on the current Map of an index (it may be replaced by a rebuild). */
function countDeletes(idx: any): { calls: () => number; stop: () => void } {
  const orig = Map.prototype.delete
  let n = 0
  Map.prototype.delete = function (this: Map<unknown, unknown>, k: unknown): boolean {
    if (this === idx.m) n++
    return orig.call(this, k)
  }
  return { calls: () => n, stop: () => { Map.prototype.delete = orig } }
}

function addTodos(c: any, root: any, n: number, label = 't'): string[] {
  const out: string[] = []
  for (let i = 0; i < n; i++) {
    const t = c.create(Todo, todo(`${label}${i}`))
    root.todos.push(t)
    out.push(idOf(t))
  }
  return out
}

describe('SlotIdx alone', () => {
  it('a key deleted and set again resolves to the new value; a deleted key does not resolve', () => {
    const s = new SlotIdx<{ n: number }>()
    const a = { n: 1 }
    const b = { n: 2 }
    s.set('k', a)
    expect(s.delete('k')).toBe(true)
    expect(s.get('k')).toBeUndefined()
    expect(s.has('k')).toBe(false)
    expect(s.delete('k')).toBe(false)
    s.set('k', b)
    expect(s.get('k')).toBe(b)
    expect(s.has('k')).toBe(true)
  })

  it('delete / set of the same keys, over and over, never calls Map.delete on the index', () => {
    const s = new SlotIdx<{ n: number }>()
    for (let i = 0; i < 5; i++) s.set(`live${i}`, { n: i })
    const spy = countDeletes(s)
    try {
      for (let cycle = 0; cycle < 200; cycle++) {
        for (let i = 0; i < 5; i++) s.set(`k${i}`, { n: cycle })
        for (let i = 0; i < 5; i++) expect(s.delete(`k${i}`)).toBe(true)
      }
      expect(spy.calls()).toBe(0)
    } finally {
      spy.stop()
    }
    for (let i = 0; i < 5; i++) expect(s.has(`live${i}`)).toBe(true)
    for (let i = 0; i < 5; i++) expect(s.get(`k${i}`)).toBeUndefined()
  })

  it('the Map stays compact: markers never outnumber the live keys by more than a small margin', () => {
    const s = new SlotIdx<{ n: number }>()
    for (let i = 0; i < 4; i++) s.set(`live${i}`, { n: i })
    for (let cycle = 0; cycle < 100; cycle++) {
      for (let i = 0; i < 40; i++) s.set(`k${i}`, { n: cycle })
      for (let i = 0; i < 40; i++) s.delete(`k${i}`)
      expect(mapOf(s).size).toBeLessThanOrEqual(4 + 4 + 40)
    }
    for (let i = 0; i < 4; i++) expect(s.get(`live${i}`)).toEqual({ n: i })
  })

  it('drop removes the key for good, with no marker, and frees it for a later set', () => {
    const s = new SlotIdx<{ n: number }>()
    s.set('live', { n: 0 })
    const spy = countDeletes(s)
    try {
      for (let i = 0; i < 30; i++) s.set(`d${i}`, { n: i })
      for (let i = 0; i < 30; i++) s.drop(`d${i}`)
      expect(spy.calls()).toBe(30)
    } finally {
      spy.stop()
    }
    expect(mapOf(s).size).toBe(1)
    for (let i = 0; i < 30; i++) expect(s.has(`d${i}`)).toBe(false)
    s.drop('absent')
    s.set('d3', { n: 99 })
    expect(s.get('d3')).toEqual({ n: 99 })
    expect(mapOf(s).size).toBe(2)
  })
})

describe('the id index of the core across refused steps that create', () => {
  it('ids given back by a refused step resolve to the new nodes of the next step, never to the dead ones', () => {
    const { c, root } = boardRig({ origin: 'p' })
    for (let cycle = 0; cycle < 30; cycle++) {
      let ghost: any
      const r = c.transaction(() => { ghost = c.create(Todo, todo('ghost')); root.todos.push(ghost); return refuse('no') }, { key: 'k' })
      expect(r).not.toBe(undefined)
      expect(isAlive(ghost)).toBe(false)
      expect(root.todos.getById('p:k:0')).toBeUndefined()
      const ids = c.transaction(() => addTodos(c, root, 2, 'real'), { key: 'k' })
      expect(ids).toEqual(['p:k:0', 'p:k:1'])
      expect(root.todos.getById('p:k:0')).not.toBe(ghost)
      expect(root.todos.getById('p:k:0').title).toBe('real0')
      expect(root.todos.getById('p:k:1').title).toBe('real1')
      c.transaction(() => { root.todos.pop(); root.todos.pop() })
      expect(root.todos.getById('p:k:0')).toBeUndefined()
      expect(isAlive(ghost)).toBe(false)
    }
  })

  it('refused steps that create cells never call Map.delete on the index, and its Map stays as small as the live nodes', () => {
    const { c, root } = boardRig({ origin: 'p' })
    const ids = c.core.ids
    const base = mapOf(ids).size
    const spy = countDeletes(ids)
    try {
      for (let i = 0; i < 300; i++) {
        c.transaction(() => { addTodos(c, root, 5); return refuse('no') }, { key: 'k' })
        expect(mapOf(ids).size).toBeLessThanOrEqual(base + 5 + 16 + 5)
      }
      expect(spy.calls()).toBe(0)
    } finally {
      spy.stop()
    }
    expect(root.todos.length).toBe(3)
    expect(root.todos.getById('p:k:0')).toBeUndefined()
    c.transaction(() => addTodos(c, root, 5), { key: 'k' })
    expect(root.todos.getById('p:k:4')).toBe(root.todos.at(root.todos.length - 1))
  })

  it('nodes killed in a commit leave no marker (fix 9): the Map holds exactly the live nodes after any number of cycles', () => {
    const { c, root } = boardRig({ origin: 'p' })
    const ids = c.core.ids
    const base = mapOf(ids).size
    for (let cycle = 0; cycle < 50; cycle++) {
      c.transaction(() => addTodos(c, root, 4), { key: 'k' })
      expect(mapOf(ids).size).toBe(base + 4)
      c.transaction(() => { for (let i = 0; i < 4; i++) root.todos.pop() })
      expect(mapOf(ids).size).toBe(base)
    }
  })
})
