/**
 * The hard cases of the emission rule (spec/API.md section 6) as named tests on the core, with an identity check on
 * the replica. They mirror cases 2, 3, 5 and 7 of `test/replay/tools/applier.test.ts`, which only test the reference
 * applier on patches written by hand: here the core must produce the patches itself.
 *
 * Rule: detach from the deepest to the shallowest node of the tree before (a moved node goes to /$limbo/<n>, a node
 * that leaves for good is removed); attach from the shallowest to the deepest node of the tree after; then the values.
 * The numbers of the limbo slots are the core's own business, so they are renamed L0, L1... by order of appearance.
 */
import { idOf, isAlive } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { expectSameIdentities, feed, normalizeLimbo, replicaOf, rigOf, Tree, treeTable, wireOf } from './fixtures'

const tree = (): any =>
  rigOf(
    Tree,
    {
      name: 'root',
      kids: [
        { name: 'a', kids: [{ name: 'a1' }, { name: 'a2' }] },
        { name: 'b' },
        { name: 'c', kids: [{ name: 'c1' }] },
      ],
    },
    { inverse: true },
  )

/** Runs a step on the primary, feeds the replica, and checks everything that must hold for any batch. */
function play(step: (rig: any) => void): { rig: any; patches: any[]; replica: any; before: Map<string, any> } {
  const rig = tree()
  const replica = replicaOf(Tree, rig.c)
  const before = treeTable(replica.root)
  const wireBefore = wireOf(rig.c)
  rig.c.transaction(() => step(rig))
  expect(rig.batches).toHaveLength(1)
  const batch = rig.batches[0]
  // the batch replays on a JSON copy, the inverse gives the previous state back (strict applier)
  expect(fingerprint(applyPatches(wireBefore, batch.patches))).toBe(fingerprint(wireOf(rig.c)))
  expect(fingerprint(applyPatches(wireOf(rig.c), batch.inverse))).toBe(fingerprint(wireBefore))
  // the replica: same state, same instances for every id that survives
  feed(replica, batch)
  expect(replica.getSnapshot()).toEqual(rig.c.getSnapshot())
  expectSameIdentities(before, treeTable(replica.root))
  // and the primary keeps its own instances (checked by the callers through toBe)
  return { rig, patches: normalizeLimbo(batch.patches), replica, before }
}

const kid = (parent: any, name: string): any => parent.kids.toArray().find((k: any) => k.name === name)

describe('case 2: a node moved to another list and edited in the same step', () => {
  it('moves it (same instance) and writes the value at the FINAL path, nothing under the old path', () => {
    let a1: any, bId = '', a1Id = '', aId = ''
    const { patches, rig, replica } = play(({ root }) => {
      const a = kid(root, 'a')
      const b = kid(root, 'b')
      a1 = kid(a, 'a1')
      aId = idOf(a)
      bId = idOf(b)
      a1Id = idOf(a1)
      b.kids.push(a1)
      a1.name = 'A1'
    })
    expect(patches).toEqual([
      { op: 'move', from: `/kids/${aId}/kids/${a1Id}`, path: '/$limbo/L0' },
      { op: 'move', from: '/$limbo/L0', path: `/kids/${bId}/kids/${a1Id}`, after: null },
      { op: 'replace', path: `/kids/${bId}/kids/${a1Id}/name`, value: 'A1' },
    ])
    expect(kid(kid(rig.root, 'b'), 'A1')).toBe(a1) // the primary kept the instance
    expect(isAlive(a1)).toBe(true)
    expect(treeTable(replica.root).get(a1Id).name).toBe('A1')
  })
})

describe('case 3: a child leaves its parent, then the parent is removed', () => {
  it('detaches the child first (limbo), removes the parent, then places the child', () => {
    let a: any, a1: any, ids: Record<string, string> = {}
    const { patches, rig, replica } = play(({ root }) => {
      a = kid(root, 'a')
      a1 = kid(a, 'a1')
      const b = kid(root, 'b')
      ids = { a: idOf(a), a1: idOf(a1), b: idOf(b), a2: idOf(kid(a, 'a2')) }
      b.kids.push(a1) // the child leaves its parent...
      root.kids.splice(0, 1) // ...then the parent is removed with what is left of it
    })
    expect(patches).toEqual([
      { op: 'move', from: `/kids/${ids.a}/kids/${ids.a1}`, path: '/$limbo/L0' },
      { op: 'remove', path: `/kids/${ids.a}` },
      { op: 'move', from: '/$limbo/L0', path: `/kids/${ids.b}/kids/${ids.a1}`, after: null },
    ])
    expect(isAlive(a)).toBe(false)
    expect(isAlive(a1)).toBe(true)
    expect(kid(kid(rig.root, 'b'), 'a1')).toBe(a1)
    const table = treeTable(replica.root)
    expect(table.has(ids.a)).toBe(false)
    expect(table.has(ids.a2)).toBe(false) // the rest of the parent went with it
    expect(table.get(ids.a1).name).toBe('a1')
  })
})

describe('case 5: a node and its descendant both move', () => {
  it('the descendant leaves first, then the ancestor; the shallower destination is placed first', () => {
    let a: any, a1: any, ids: Record<string, string> = {}
    const { patches, rig, replica } = play(({ root }) => {
      a = kid(root, 'a')
      a1 = kid(a, 'a1')
      const b = kid(root, 'b')
      ids = { a: idOf(a), a1: idOf(a1), b: idOf(b), c: idOf(kid(root, 'c')) }
      root.kids.push(a1) // the descendant goes to the root list...
      b.kids.push(a) // ...and its former parent goes under b
    })
    // tree before: a1 at depth 2, a at depth 1 (a1 is deeper): a1 is detached first
    // tree after: a1 at /kids/<a1> (depth 1), a at /kids/<b>/kids/<a> (depth 2): a1 is attached first
    expect(patches).toEqual([
      { op: 'move', from: `/kids/${ids.a}/kids/${ids.a1}`, path: '/$limbo/L0' },
      { op: 'move', from: `/kids/${ids.a}`, path: '/$limbo/L1' },
      { op: 'move', from: '/$limbo/L0', path: `/kids/${ids.a1}`, after: ids.c },
      { op: 'move', from: '/$limbo/L1', path: `/kids/${ids.b}/kids/${ids.a}`, after: null },
    ])
    expect(kid(rig.root, 'a1')).toBe(a1)
    expect(kid(kid(rig.root, 'b'), 'a')).toBe(a)
    expect(isAlive(a)).toBe(true)
    expect(isAlive(a1)).toBe(true)
    expect(treeTable(replica.root).get(ids.a).kids.length).toBe(1) // a2 stayed with a
  })
})

describe('case 7: a node moves into a node that moves too', () => {
  it('the container is placed first, then its new content', () => {
    let a: any, b: any, ids: Record<string, string> = {}
    const { patches, rig, replica } = play(({ root }) => {
      a = kid(root, 'a')
      b = kid(root, 'b')
      const c = kid(root, 'c')
      ids = { a: idOf(a), b: idOf(b), c: idOf(c) }
      b.kids.push(a) // a goes into b...
      c.kids.push(b) // ...and b, which now holds a, goes into c
    })
    // detach: a and b are both at depth 1 of the tree before (their relative order is free)
    const detach = patches.slice(0, 2)
    expect(detach.every((p: any) => p.op === 'move' && String(p.path).startsWith('/$limbo/'))).toBe(true)
    expect(detach.map((p: any) => p.from).sort()).toEqual([`/kids/${ids.a}`, `/kids/${ids.b}`].sort())
    const slotOf = (id: string): string => detach.find((p: any) => p.from === `/kids/${id}`).path
    // attach: b (depth 2 after) before a (depth 3 after, inside b)
    const cKids = rig.root.kids.toArray().find((k: any) => k.name === 'c').kids
    const c1Id = idOf(cKids.at(0)) // c already held c1: b is placed after it
    expect(patches.slice(2)).toEqual([
      { op: 'move', from: slotOf(ids.b), path: `/kids/${ids.c}/kids/${ids.b}`, after: c1Id },
      { op: 'move', from: slotOf(ids.a), path: `/kids/${ids.c}/kids/${ids.b}/kids/${ids.a}`, after: null },
    ])
    expect(kid(kid(kid(rig.root, 'c'), 'b'), 'a')).toBe(a)
    expect(isAlive(a)).toBe(true)
    expect(isAlive(b)).toBe(true)
    const table = treeTable(replica.root)
    expect(table.get(ids.a)).not.toBe(undefined)
    expect(table.get(ids.c).kids.length).toBe(2)
  })
})

describe('case 8: an existing node moves under a node born in the same step', () => {
  it('the add of the newborn carries its state WITHOUT the waiting node, which then leaves the limbo by a move', () => {
    let a1: any, n: any, ids: Record<string, string> = {}
    const { patches, rig, replica } = play(({ root, c }: any) => {
      const a = kid(root, 'a')
      a1 = kid(a, 'a1')
      n = c.create(Tree, { name: 'n' })
      root.kids.push(n)
      n.kids.push(a1) // an existing node enters a node that does not exist yet for the replica
      ids = { a: idOf(a), a1: idOf(a1), n: idOf(n), c: idOf(kid(root, 'c')) }
    })
    expect(patches).toEqual([
      { op: 'move', from: `/kids/${ids.a}/kids/${ids.a1}`, path: '/$limbo/L0' },
      { op: 'add', path: `/kids/${ids.n}`, value: { $id: ids.n, name: 'n', kids: { $list: [] } }, after: ids.c },
      { op: 'move', from: '/$limbo/L0', path: `/kids/${ids.n}/kids/${ids.a1}`, after: null },
    ])
    expect(kid(kid(rig.root, 'n'), 'a1')).toBe(a1) // same instance on the primary
    expect(isAlive(a1)).toBe(true)
    const table = treeTable(replica.root)
    expect(table.get(ids.a1)).not.toBe(undefined)
    expect(table.get(ids.n).kids.length).toBe(1)
    expect(table.get(ids.a).kids.length).toBe(1) // a2 stayed
  })

  it('an existing node that keeps its own subtree, and a newborn child of the newborn, are still carried as they are', () => {
    let a: any, ids: Record<string, string> = {}
    const { patches, rig, replica } = play(({ root, c }: any) => {
      a = kid(root, 'a')
      const n = c.create(Tree, { name: 'n', kids: [{ name: 'n1' }] })
      root.kids.push(n)
      n.kids.push(a) // a (with a1, a2) goes under n, next to n's own newborn child
      ids = { a: idOf(a), n: idOf(n), n1: idOf(n.kids.at(0)), c: idOf(kid(root, 'c')) }
    })
    expect(patches).toEqual([
      { op: 'move', from: `/kids/${ids.a}`, path: '/$limbo/L0' },
      {
        op: 'add',
        path: `/kids/${ids.n}`,
        value: { $id: ids.n, name: 'n', kids: { $list: [{ $id: ids.n1, value: { $id: ids.n1, name: 'n1', kids: { $list: [] } } }] } },
        after: ids.c,
      },
      { op: 'move', from: '/$limbo/L0', path: `/kids/${ids.n}/kids/${ids.a}`, after: ids.n1 },
    ])
    expect(kid(kid(rig.root, 'n'), 'a')).toBe(a)
    expect(treeTable(replica.root).get(ids.a).kids.length).toBe(2)
  })
})
