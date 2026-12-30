/**
 * The joint write of the owner of a free container, `owner.writeStep(patches, entry)` (packages/ravioli-next/spec/VIEWS.md,
 * clause SK37, points 1 to 8; lot L3d, Crafter's half). The name is provisional (OPEN(N13)). The titles give the points pinned.
 *
 * Written before the code: the method is reached through `writeStep` below, which throws "writeStep is not built (SK37)", so
 * that the file type-checks today and each test fails at its first call of the method. Each test prepares its fixtures first
 * (patches made and checked with the writes that exist), so a red test has already validated them.
 *
 * Patches are made as a sink would make them: against the content as it stands. A helper container, built from the hydration
 * of the source, is reconciled with a target; the patches of its batch are what `writeStep` is given.
 *
 * Twin (SK37, tests asked): a container built from the same hydration takes `applyBatch` then `reconcile`. Its reconcile is one
 * step later than the joint one, so what it mints has the step key `batchId + 2` where the joint step has `batchId + 1`
 * (SK37, 7; RC18): that key, and it alone, is mapped before the comparison.
 *
 * Random draws: `WRITE_STEP_SEEDS` seeds (default 100) of `WRITE_STEP_STEPS` steps (default 20), from
 * `WRITE_STEP_SEED_START` (default 1); `WRITE_STEP_SEED` plays one seed (the replay line of a failure).
 */
import { createFreeContainer, CrafterError, idOf, isAlive, keys } from '../../src'
import type { Batch, FreeOwner, Patch, ReadonlyBatch } from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'
import { Rng } from '../replay/tools/rng'

// ---- the method, through the public owner type ------------------------------------------------------------------------

type JointOwner = FreeOwner<any> & { writeStep?(patches: Patch[], entry: () => any): void }

function writeStep(owner: JointOwner, patches: Patch[], entry: () => any): unknown {
  if (typeof owner.writeStep !== 'function') throw new Error('writeStep is not built (SK37)')
  return (owner.writeStep as (p: Patch[], e: () => any) => unknown).call(owner, patches, entry)
}

// ---- helpers ----------------------------------------------------------------------------------------------------------

const T0 = 1766102400000
const copyOf = <T>(v: T): T => JSON.parse(JSON.stringify(v))
/** The test's own copy of a received batch, which it may write into. */
const ownBatch = (b: ReadonlyBatch): Batch => JSON.parse(JSON.stringify(b))
const make = (options: any = {}): JointOwner => createFreeContainer<any>(options) as unknown as JointOwner
/** The container, loosely typed: its content does not follow a type. */
const cont = (owner: JointOwner): any => owner.container
const wireOf = (owner: JointOwner): any => copyOf(cont(owner).getHydration().state)

function thrownBy(fn: () => unknown): any {
  try {
    fn()
  } catch (e) {
    return e
  }
  throw new Error('nothing was thrown')
}

/** The patches a sink would give against the content of `source` to bring it to `target`. */
function patchesTo(source: JointOwner, target: any, tag = 'p'): Patch[] {
  const helper = make({ hydration: copyOf(cont(source).getHydration()), origin: tag })
  const got: Batch[] = []
  cont(helper).subscribe((b: ReadonlyBatch) => { got.push(ownBatch(b)) })
  helper.reconcile(target)
  return got.length === 0 ? [] : got[0].patches
}

/** A container with the content of `source` that took the patches as a batch received. */
function patched(source: JointOwner, patches: Patch[], origin = 'o'): JointOwner {
  const t = make({ hydration: copyOf(cont(source).getHydration()), origin })
  if (patches.length > 0) t.applyBatch({ id: cont(t).batchId + 1, origin: 'p', patches: copyOf(patches) } as Batch)
  return t
}

/** `applyBatch` then `reconcile` on a twin; the step key of what its reconcile minted is brought to the one of a joint step. */
function twinOf(source: JointOwner, patches: Patch[], entry: any): { state: string; snapshot: any } {
  const n: number = cont(source).batchId
  const t = patched(source, patches)
  t.reconcile(entry)
  let state = JSON.stringify(cont(t).getHydration().state)
  if (patches.length > 0) state = state.split(`"o:${n + 2}:`).join(`"o:${n + 1}:`)
  return { state, snapshot: cont(t).getSnapshot() }
}

/** Every `$id` of a wire form (objects and list cells). */
function wireIds(w: any, into: Set<string> = new Set()): Set<string> {
  if (Array.isArray(w)) w.forEach(x => wireIds(x, into))
  else if (w !== null && typeof w === 'object') {
    if (typeof w.$id === 'string') into.add(w.$id)
    for (const k of Object.keys(w)) wireIds(w[k], into)
  }
  return into
}

/** The ids the patches add or remove: an entry of these tests never names one (SK37, 8). */
function touchedIds(source: JointOwner, patches: Patch[]): Set<string> {
  const before = wireOf(source)
  const a = wireIds(before)
  const b = wireIds(applyPatches(before, patches as any))
  const out = new Set<string>()
  for (const id of a) if (!b.has(id)) out.add(id)
  for (const id of b) if (!a.has(id)) out.add(id)
  return out
}

/** The entry without the `$id`s of `drop`. */
function without(v: any, drop: Set<string>): any {
  if (Array.isArray(v)) return v.map(x => without(x, drop))
  if (v instanceof Map) return new Map(Array.from(v, ([k, x]) => [k, without(x, drop)] as [any, any]))
  if (v === null || typeof v !== 'object' || v instanceof Date || v instanceof Set) return v
  const out: any = {}
  for (const k of Object.keys(v)) {
    if (k === '$id' && drop.has(v[k])) continue
    out[k] = without(v[k], drop)
  }
  return out
}

function expectedSnapshot(v: any): any {
  if (v instanceof Date) return { $custom: 'Date', state: v.getTime() }
  if (v instanceof Map) {
    const out: any = {}
    for (const [k, x] of v) out[String(k)] = expectedSnapshot(x)
    return out
  }
  if (v instanceof Set) return Array.from(v).map(expectedSnapshot)
  if (Array.isArray(v)) return v.map(expectedSnapshot)
  if (v !== null && typeof v === 'object') {
    const out: any = {}
    for (const k of Object.keys(v)) if (k !== '$id' && v[k] !== undefined) out[k] = expectedSnapshot(v[k])
    return out
  }
  return v
}

/** A source, the replica fed by its `subscribe`, and the batches its listeners received. */
interface Rig { src: JointOwner; rep: JointOwner; got: Batch[] }

function rig(input?: any, extra: any = {}): Rig {
  const src = make({ origin: 'o', inverse: true, ...(input === undefined ? {} : { input }), ...extra })
  const rep = make({ hydration: copyOf(cont(src).getHydration()), origin: 'r' })
  const got: Batch[] = []
  cont(src).subscribe((b: ReadonlyBatch) => {
    got.push(ownBatch(b))
    rep.applyBatch(copyOf(b))
  })
  return { src, rep, got }
}

/**
 * A wire form without `$keys` on a `$map` that is empty (P31): a kind of keys that the patches fix and the entry empties in
 * the same step is not fixed, and an inverse does not unfix one.
 */
function noEmptyKeys(w: any): any {
  if (Array.isArray(w)) return w.map(noEmptyKeys)
  if (w === null || typeof w !== 'object') return w
  const empty = Array.isArray(w.$map) && w.$map.length === 0
  const out: any = {}
  for (const k of Object.keys(w)) if (!(empty && k === '$keys')) out[k] = noEmptyKeys(w[k])
  return out
}

/**
 * One joint step and all that holds after it: at most one batch, one number; the replica has the hydration of the source, ids
 * included; the reference applier replays the batch and its inverse; content, order and ids are those of the twin; the
 * snapshot is the entry. Returns the batch.
 */
function jointStep(r: Rig, patches: Patch[], entry: any, label: string): any {
  const twin = twinOf(r.src, patches, entry)
  const before = wireOf(r.src)
  const n: number = cont(r.src).batchId
  r.got.length = 0

  const answer = writeStep(r.src, copyOf(patches), () => entry)

  const after = wireOf(r.src)
  const at = (what: string): string => `${label}: ${what}`
  expect([at('returns'), answer]).toEqual([at('returns'), undefined])
  if (fingerprint(before) === fingerprint(after)) {
    expect([at('a batch for a net change of nothing'), r.got.length]).toEqual([at('a batch for a net change of nothing'), 0])
    expect([at('number'), cont(r.src).batchId]).toEqual([at('number'), n])
  } else {
    expect([at('number of batches'), r.got.length]).toEqual([at('number of batches'), 1])
    expect([at('number'), cont(r.src).batchId]).toEqual([at('number'), n + 1])
    const b: any = r.got[0]
    expect([at('the batch does not replay'), fingerprint(applyPatches(copyOf(before), copyOf(b.patches)))])
      .toEqual([at('the batch does not replay'), fingerprint(after)])
    expect([at('the inverse does not replay'), fingerprint(noEmptyKeys(applyPatches(copyOf(after), copyOf(b.inverse))))])
      .toEqual([at('the inverse does not replay'), fingerprint(noEmptyKeys(before))])
  }
  expect([at('the replica differs'), JSON.stringify(cont(r.rep).getHydration())])
    .toEqual([at('the replica differs'), JSON.stringify(cont(r.src).getHydration())])
  expect([at('content, order or ids differ from the twin'), JSON.stringify(noEmptyKeys(cont(r.src).getHydration().state))])
    .toEqual([at('content, order or ids differ from the twin'), JSON.stringify(noEmptyKeys(JSON.parse(twin.state)))])
  expect([at('the snapshot is not the entry'), cont(r.src).getSnapshot()]).toEqual([at('the snapshot is not the entry'), expectedSnapshot(entry)])
  return r.got[0]
}

// ---- points 1, 5, 6: one step, one batch, one wake phase ---------------------------------------------------------------

describe('SK37: one step', () => {
  it('SK37 (1, 5, 6): a patch and an entry that both change something give one batch, one number and one run of a reader of both, which never sees one without the other', () => {
    const r = rig({ a: 1, b: 1 })
    const seen: any[] = []
    const onKeys = { runs: 0 }
    cont(r.src).autorun(() => { seen.push([cont(r.src).root.a, cont(r.src).root.b]) })
    cont(r.src).autorun(() => { onKeys.runs++; void keys(cont(r.src).root) })
    const patches = patchesTo(r.src, { a: 2, b: 1, fromPatch: 'p' })

    jointStep(r, patches, { a: 2, b: 2, fromPatch: 'p', fromEntry: 'e' }, 'one step')

    expect(seen).toEqual([[1, 1], [2, 2]])
    expect(onKeys.runs).toBe(2)
    expect(cont(r.src).batchId).toBe(1)
  })

  it('SK37 (1, 5): with no listener nothing is built and the number advances by one; with alwaysEmit lastBatch is the batch of the whole step', () => {
    const quiet = make({ origin: 'o', input: { a: 1, b: 1 } })
    const kept = make({ origin: 'o', input: { a: 1, b: 1 }, alwaysEmit: true })
    const patches = patchesTo(quiet, { a: 2, b: 1 })

    writeStep(quiet, copyOf(patches), () => ({ a: 2, b: 2 }))
    writeStep(kept, copyOf(patches), () => ({ a: 2, b: 2 }))

    expect(cont(quiet).batchId).toBe(1)
    expect(cont(quiet).lastBatch).toBeUndefined()
    expect(cont(quiet).getSnapshot()).toEqual({ a: 2, b: 2 })
    expect(cont(kept).lastBatch.id).toBe(1)
    expect(cont(kept).lastBatch.patches).toEqual([
      { op: 'replace', path: '/a', value: 2 },
      { op: 'replace', path: '/b', value: 2 },
    ])
  })

  it('SK37 (5): the batch is the net change of the step, not the patches given: a key patched and written again, and a key added then given another value', () => {
    const r = rig({ a: 1 })
    const patches = patchesTo(r.src, { a: 2, q: 'from the patch' })

    const batch = jointStep(r, patches, { a: 3, q: 'from the entry' }, 'net change')

    // the emission rule (API.md section 6): what arrives (phase 2) before the values (phase 4)
    expect(batch.patches).toEqual([
      { op: 'add', path: '/q', value: 'from the entry', after: 'a' },
      { op: 'replace', path: '/a', value: 3 },
    ])
    expect(batch.inverse).toHaveLength(2)
  })

  it('SK37 (2): the patches carry no id and no epoch: the step takes the next number of the container, its origin and its epoch', () => {
    const seed = make({ origin: 'o', input: { a: 1 } })
    const hydration = { ...copyOf(cont(seed).getHydration()), batch: 4, epoch: 3 }
    const src = make({ hydration: copyOf(hydration), origin: 'o' })
    const twin = make({ hydration: copyOf(hydration), origin: 'o', alwaysEmit: true })
    const got: any[] = []
    cont(src).subscribe((b: any) => { got.push(b) })
    const patches = patchesTo(src, { a: 2 }, 'elsewhere')
    twin.reconcile({ a: 2 })

    writeStep(src, patches, () => ({ a: 2 }))

    expect(got).toHaveLength(1)
    expect(got[0].id).toBe(5)
    expect(got[0].origin).toBe('o')
    expect(got[0].epoch).toEqual(cont(twin).lastBatch.epoch)
    expect(cont(src).batchId).toBe(5)
    expect(cont(src).epoch).toBe(3)
  })


  it('SK37 (2, 5): an empty list of patches with an entry that changes something is the entry alone: the batch, the number and the ids of reconcile(entry()) (P28)', () => {
    const r = rig({ a: 1, o: { k: 1 } })
    const entry = { a: 2, o: { k: 1 }, made: { v: 1 }, l: [1, 2] }
    const twin = make({ hydration: copyOf(cont(r.src).getHydration()), origin: 'o', inverse: true, alwaysEmit: true })
    twin.reconcile(entry)

    const batch = jointStep(r, [], entry, 'no patch')

    expect(cont(r.src).batchId).toBe(1)
    expect(batch).toEqual(copyOf(cont(twin).lastBatch))
    expect(cont(r.src).getHydration()).toEqual(cont(twin).getHydration())
  })
})

// ---- points 2, 3, 7: content, order and ids ----------------------------------------------------------------------------

describe('SK37: content, order and ids', () => {
  it('SK37 (2, 3, 7): content, order of the keys and of the collections, and ids equal those of a twin that took applyBatch then reconcile', () => {
    const r = rig({
      z: 1, a: 'x', o: { $id: 'o1', k: 1 }, rows: [{ $id: 'r1', v: 1 }, { $id: 'r2', v: 2 }], m: new Map([['b', 1], ['a', 2]]),
    })
    const patches = patchesTo(r.src, {
      z: 1, a: 'x', o: { $id: 'o1', k: 1 }, rows: [{ $id: 'r2', v: 2 }, { $id: 'r1', v: 1 }], m: new Map([['a', 2], ['b', 1]]), late: [1, 2],
    })

    jointStep(r, patches, {
      z: 2, o: { $id: 'o1', k: 1, j: 2 }, rows: [{ $id: 'r2', v: 3 }, { $id: 'r1', v: 1 }, { $id: 'r3', v: 0 }],
      m: new Map([['a', 2], ['c', 3]]), late: [1, 2, 3], made: { deep: { x: 1 } },
    }, 'twin')

    expect(keys(cont(r.src).root)).toEqual(['z', 'o', 'rows', 'm', 'late', 'made'])
  })

  it('SK37 (7): a node a patch adds has the ids of its wire; a node the entry makes is minted as by any reconcile, <origin>:<key>:<rank> with the key of this step and the ranks of a reconcile alone', () => {
    const r = rig({ a: 1 })
    const patches = patchesTo(r.src, { a: 1, added: { $id: 'w1', inner: { $id: 'w2', v: 1 }, l: [1] } })
    const wire: any = (patches[0] as any).value
    const cellId = wire.$added.find((c: any) => c.$key === 'l').value.$list[0].$id
    const entry = { a: 1, added: { inner: { v: 1 }, l: [1] }, made: { v: 1, sub: { w: 1 }, cells: [5] }, more: { v: 2 } }
    /** The ids of the step of key `key`, by rank. */
    const minted = (owner: JointOwner, key: number): string[] =>
      [...wireIds(wireOf(owner))].filter(id => id.startsWith(`o:${key}:`)).sort()
    // the twin's reconcile is its second step: four ids, ranks 0 to 3, the patches having minted none (P24)
    const twin = patched(r.src, patches)
    twin.reconcile(entry)
    expect(minted(twin, 2)).toEqual(['o:2:0', 'o:2:1', 'o:2:2', 'o:2:3'])

    jointStep(r, patches, entry, 'ids')

    expect(minted(r.src, 1)).toEqual(['o:1:0', 'o:1:1', 'o:1:2', 'o:1:3'])

    const root = cont(r.src).root
    expect(idOf(root.added)).toBe('w1')
    expect(idOf(root.added.inner)).toBe('w2')
    expect(cont(r.src).getHydration().state.$added[1].value.$added[1].value.$list[0].$id).toBe(cellId)
    expect(idOf(root.made)).toMatch(/^o:1:\d+$/)
  })
})

// ---- point 3: what entry reads -----------------------------------------------------------------------------------------

describe('SK37: entry is called once, after the patches', () => {
  it('SK37 (3): entry is called once and reads what the patches left; a list a patch added, given back at its key, is nothing to write', () => {
    const r = rig({ count: 1 })
    const patches = patchesTo(r.src, { count: 3, L: [{ $id: 'i1', v: 1 }, { $id: 'i2', v: 2 }], prim: [1, 2] })
    const read: any[] = []
    let list: any
    let first: any

    writeStep(r.src, copyOf(patches), () => {
      const root = cont(r.src).root
      list = root.L
      first = list.at(0)
      read.push([root.count, list.length, keys(root).slice()])
      return { count: root.count, L: list, prim: root.prim }
    })

    expect(read).toEqual([[3, 2, ['count', 'L', 'prim']]])
    expect(cont(r.src).root.L).toBe(list)
    expect(cont(r.src).root.L.at(0)).toBe(first)
    expect(isAlive(first)).toBe(true)
    expect(r.got).toHaveLength(1)
    // the net change is that of the patches alone
    const only = patched(rig({ count: 1 }).src, patches)
    expect(cont(r.src).getHydration().state).toEqual(cont(only).getHydration().state)
    expect(r.got[0].patches.map((p: any) => [p.op, p.path])).toEqual([['add', '/L'], ['add', '/prim'], ['replace', '/count']])
    expect(cont(r.rep).getHydration()).toEqual(cont(r.src).getHydration())
  })
})

// ---- point 4: all or nothing -------------------------------------------------------------------------------------------

/** A content, its readers and what must still be there after a step that was refused. */
function watched(): { r: Rig; untouched: () => void; runs: () => number } {
  const r = rig({ a: 1, o: { $id: 'o1', k: 1 }, l: [{ $id: 'x', v: 1 }], done: [] })
  let runs = 0
  const root = cont(r.src).root
  cont(r.src).autorun(() => { runs++; void root.a; void root.o?.k; void root.l.length; void root.done.length; void keys(root) })
  const before = JSON.stringify(cont(r.src).getHydration())
  const o = root.o
  const x = root.l.at(0)
  return {
    r,
    runs: () => runs,
    untouched: () => {
      expect(JSON.stringify(cont(r.src).getHydration())).toBe(before)
      expect(cont(r.src).batchId).toBe(0)
      expect(r.got).toHaveLength(0)
      expect(runs).toBe(1)
      expect(cont(r.src).root.o).toBe(o)
      expect(cont(r.src).root.l.at(0)).toBe(x)
      expect([isAlive(o), isAlive(x)]).toEqual([true, true])
    },
  }
}

/** Patches that write a leaf, add an object, move an item and remove an object. */
const goodPatches = (src: JointOwner): Patch[] => patchesTo(src, { a: 2, l: [], done: [{ $id: 'x', v: 1 }], added: { v: 1 } })

/** After a refusal the container still takes a joint step, and the replica follows. */
function stillWorks(r: Rig): void {
  jointStep(r, goodPatches(r.src), { a: 5, l: [], done: [{ $id: 'x', v: 1 }], added: { v: 2 } }, 'after a refusal')
}

describe('SK37: all or nothing', () => {
  const bad: Array<[string, any]> = [
    ['an add of a key the object has', { op: 'add', path: '/a', value: 9, after: null }],
    ['a remove of a key it lacks', { op: 'remove', path: '/nope' }],
    ['a replace by a value of another kind', { op: 'replace', path: '/a', value: 'text' }],
    ['a node wire in a replace', { op: 'replace', path: '/o', value: { $id: 'zz' } }],
    ['a $ref', { op: 'add', path: '/q', value: { $ref: 'o1' }, after: 'a' }],
    ['a write under a node the same call added', { op: 'replace', path: '/added/v', value: 3 }],
    ['a limbo that is not empty at the end', { op: 'move', from: '/o', path: '/$limbo/99' }],
    ['an add of an id a live object holds', { op: 'add', path: '/q', value: { $id: 'o1' }, after: 'a' }],
    ['an unknown op', { op: 'copy', path: '/a' }],
  ]

  it.each(bad)('SK37 (2, 4): a refused patch (%s), after good ones, throws BAD_PATCH, leaves nothing and entry is not called', (_name, patch) => {
    const w = watched()
    const patches = [...goodPatches(w.r.src), patch] as Patch[]
    expect(thrownBy(() => patched(w.r.src, patches)).code).toBe('BAD_PATCH') // the fixture, judged by applyBatch
    let calls = 0

    const e = thrownBy(() => writeStep(w.r.src, patches, () => { calls++; return { a: 9 } }))

    expect([e.message, e.code]).toEqual([e.message, 'BAD_PATCH'])
    expect(e).toBeInstanceOf(CrafterError)
    expect(calls).toBe(0)
    w.untouched()
    stillWorks(w.r)
  })

  const notArrays: Array<[string, unknown]> = [
    ['undefined', undefined],
    ['null', null],
    ['a number', 5],
    ['an object', {}],
    ['an array-like object', { length: 1, 0: { op: 'replace', path: '/a', value: 2 } }],
    ['a text', 'ab'],
  ]

  it.each(notArrays)('SK37 (2, 4): a refused patch (`patches` that is not an array: %s), throws BAD_PATCH, leaves nothing and entry is not called', (_name, patches) => {
    const w = watched()
    let calls = 0

    const e = thrownBy(() => writeStep(w.r.src, patches as Patch[], () => { calls++; return { a: 9 } }))

    expect([e.message, e.code]).toEqual([e.message, 'BAD_PATCH'])
    expect(e).toBeInstanceOf(CrafterError)
    expect(calls).toBe(0)
    w.untouched()
    stillWorks(w.r)
  })

  const refused: Array<[string, (root: any) => any]> = [
    ['a function', () => ({ a: 9, f: () => 1 })],
    ['the same $id twice', () => ({ a: 9, p: { $id: 'dup' }, q: { $id: 'dup' } })],
    ['the root named below itself', root => ({ a: 9, below: { $id: idOf(root) } })],
    ['an entry that is not an object', () => undefined],
    ['a list of two kinds', () => ({ a: 9, l2: [1, 'a'] })],
  ]

  it.each(refused)('SK37 (4): a refused entry (%s) leaves nothing, of the patches either, and its code is not BAD_PATCH', (_name, entryOf) => {
    const w = watched()
    const patches = goodPatches(w.r.src)
    const twin = patched(w.r.src, patches)
    const expected = thrownBy(() => twin.reconcile(entryOf(cont(twin).root))).code // the code of a reconcile of this entry
    expect(expected).not.toBe('BAD_PATCH')

    const e = thrownBy(() => writeStep(w.r.src, patches, () => entryOf(cont(w.r.src).root)))

    expect([e.message, e.code]).toEqual([e.message, expected])
    expect(e).toBeInstanceOf(CrafterError)
    w.untouched()
    expect(cont(w.r.src).root.added).toBeUndefined()
    stillWorks(w.r)
  })

  const thrown: Array<[string, unknown]> = [
    ['an Error', new Error('boom')],
    ['a CrafterError of another code', new CrafterError('INVALID_VALUE', 'from the entry')],
    ['a value that is not an Error', 'boom'],
    ['a CrafterError of code BAD_PATCH', new CrafterError('BAD_PATCH', 'from the entry')],
  ]

  it.each(thrown)('SK37 (4): an entry that throws (%s) leaves nothing, of the patches either, and what it threw is thrown as it is', (_name, boom) => {
    const w = watched()
    const patches = goodPatches(w.r.src)

    const e = thrownBy(() => writeStep(w.r.src, patches, () => { throw boom }))

    expect(e).toBe(boom)
    w.untouched()
    expect(cont(w.r.src).root.added).toBeUndefined()
    stillWorks(w.r)
  })
})

// ---- point 1: RC13 ------------------------------------------------------------------------------------------------------

describe('SK37: the root transaction of RC13', () => {
  it('SK37 (1): called while the observers wake it is queued and runs after the phase, as a step of its own; entry is not called before', () => {
    const r = rig({ a: 1, b: 1 })
    const patches = patchesTo(make({ hydration: copyOf(cont(r.src).getHydration()), origin: 'o' }), { a: 2, b: 1, q: 'patch' })
    const inside: any[] = []
    let calls = 0
    let asked = false
    cont(r.src).autorun(() => {
      if (cont(r.src).root.a === 2 && !asked) {
        asked = true
        const answer = writeStep(r.src, [{ op: 'replace', path: '/b', value: 2 }], () => { calls++; return { a: 3, b: cont(r.src).root.b } })
        inside.push([answer, calls, cont(r.src).root.b, cont(r.src).batchId])
      }
    })

    writeStep(r.src, patches, () => ({ a: 2, b: 1, q: 'patch' }))

    expect(inside).toEqual([[undefined, 0, 1, 1]])
    expect(calls).toBe(1)
    expect(cont(r.src).getSnapshot()).toEqual({ a: 3, b: 2 })
    expect(cont(r.src).batchId).toBe(2)
    expect(r.got).toHaveLength(2)
    expect(cont(r.rep).getHydration()).toEqual(cont(r.src).getHydration())
  })

  it('SK37 (1, 4): a queued call that is refused, by a patch and by its entry, answers undefined and goes to onError; nothing of it remains (P26)', () => {
    const errors: any[] = []
    const r = rig({ a: 1, b: 1 }, { onError: (e: unknown) => { errors.push(e) } })
    const boom = new Error('boom from the entry')
    const patches = patchesTo(r.src, { a: 2, b: 1 })
    const bad: Patch[] = [{ op: 'add', path: '/a', value: 9, after: null }]
    expect(thrownBy(() => patched(r.src, bad)).code).toBe('BAD_PATCH') // the fixture, judged by applyBatch
    const answers: unknown[] = []
    let firstCalls = 0
    let secondCalls = 0
    let asked = false
    let atWake: string | undefined
    cont(r.src).autorun(() => {
      if (cont(r.src).root.a === 2 && !asked) {
        asked = true
        atWake = JSON.stringify(cont(r.src).getHydration())
        answers.push(writeStep(r.src, bad, () => { firstCalls++; return { a: 7, b: 7 } }))
        answers.push(writeStep(r.src, [{ op: 'replace', path: '/b', value: 9 }], () => { secondCalls++; throw boom }))
      }
    })

    writeStep(r.src, patches, () => ({ a: 2, b: 1 }))

    expect(answers).toEqual([undefined, undefined])
    expect(errors).toHaveLength(2)
    expect(errors[0]).toBeInstanceOf(CrafterError)
    expect(errors[0].code).toBe('BAD_PATCH')
    expect(errors[1]).toBe(boom)
    expect([firstCalls, secondCalls]).toEqual([0, 1])
    expect(JSON.stringify(cont(r.src).getHydration())).toBe(atWake)
    expect(cont(r.src).getSnapshot()).toEqual({ a: 2, b: 1 })
    expect(cont(r.src).batchId).toBe(1)
    expect(r.got).toHaveLength(1)
    expect(cont(r.rep).getHydration()).toEqual(cont(r.src).getHydration())
  })

  it('SK37 (1): from the function of a computed it throws TRANSACTION_IN_COMPUTED, entry is not called and nothing changes', () => {
    const r = rig({ a: 1 })
    const patches = patchesTo(r.src, { a: 2 })
    let calls = 0
    let caught: any
    const comp = cont(r.src).computed(() => {
      try {
        writeStep(r.src, patches, () => { calls++; return { a: 3 } })
      } catch (e) {
        caught = e
        throw e
      }
      return 1
    })

    thrownBy(() => comp.get())

    expect([caught.message, caught.code]).toEqual([caught.message, 'TRANSACTION_IN_COMPUTED'])
    expect(calls).toBe(0)
    expect(cont(r.src).getSnapshot()).toEqual({ a: 1 })
    expect(cont(r.src).batchId).toBe(0)
    expect(r.got).toHaveLength(0)
  })
})

// ---- point 5: nothing --------------------------------------------------------------------------------------------------

describe('SK37: a net change of nothing', () => {
  const initial = (): any => ({
    a: 1, rows: [{ $id: 'a', v: 1 }, { $id: 'b', v: 2 }, { $id: 'c', v: 3 }, { $id: 'd', v: 4 }], o: { $id: 'o1', k: 1 }, last: 'x',
  })
  // a key that leaves and comes back goes to the end (RC15): the key of the moved object must be the last one
  const movedLast = (): any => ({ a: 1, rows: initial().rows, last: 'x', o: { $id: 'o1', k: 1 } })
  const cases: Array<[string, any, string[], (() => any)?]> = [
    ['no patch and an entry equal to the content', initial(), []],
    ['a leaf patched and written back', { ...initial(), a: 2 }, ['replace']],
    ['a key added by a patch that the entry lacks', { ...initial(), q: 1 }, ['add']],
    ['the last key removed by a patch and given again', (() => { const s = initial(); delete s.last; return s })(), ['remove']],
    ['a list reordered by a patch and put back', { ...initial(), rows: initial().rows.slice().reverse() }, ['reorder']],
    ['an object moved by a patch and moved back', { a: 1, rows: initial().rows, last: 'x', elsewhere: { $id: 'o1', k: 1 } }, ['move'], movedLast],
  ]

  it.each(cases)('SK37 (5): %s: no batch, no number, no listener, no reader woken', (_name, mid, ops, start = initial) => {
    const r = rig(start())
    const root = cont(r.src).root
    let runs = 0
    cont(r.src).autorun(() => { runs++; void root.a; void keys(root); void root.o.k; void root.last; root.rows.toArray() })
    const patches = patchesTo(r.src, mid)
    expect(patches.map(p => p.op)).toEqual(ops.length === 0 ? [] : expect.arrayContaining(ops))
    const before = JSON.stringify(cont(r.src).getHydration())

    jointStep(r, patches, start(), 'nothing')

    expect(JSON.stringify(cont(r.src).getHydration())).toBe(before)
    expect(cont(r.src).batchId).toBe(0)
    expect(cont(r.src).lastBatch).toBeUndefined()
    expect(r.got).toHaveLength(0)
    expect(runs).toBe(1)
  })
})

// ---- point 5: the differential of the emission, each form of RC24 ------------------------------------------------------

interface Form { name: string; init: any; to: any; ops: string[] }

const item = (id: string, v: number): any => ({ $id: id, v })
const five = (): any[] => ['a', 'b', 'c', 'd', 'e'].map((id, i) => item(id, i))
const pairs = (order: string[]): Map<string, number> => new Map(order.map(k => [k, k.charCodeAt(0)] as [string, number]))

/** `to` is written over `init` (`undefined` removes the key); `ops` are the operations this change emits. */
const FORMS: Form[] = [
  { name: 'a key appears: a leaf, and null', init: { a: 1 }, to: { q: 'new', n0: null }, ops: ['add'] },
  { name: 'a key appears at the head of an object without a key', init: {}, to: { q: 1 }, ops: ['add'] },
  {
    name: 'a key appears with a node: object, lists, maps, set, date',
    init: { a: 1 },
    to: { o: { j: 1 }, l: [1, 2], lo: [item('i1', 1)], m: new Map([['k', 1]]), mn: new Map([[2, 'two']]), st: new Set(['p']), d: new Date(T0) },
    ops: ['add'],
  },
  { name: 'a key disappears', init: { a: 1, b: { j: 1 }, c: [1] }, to: { b: undefined, c: undefined }, ops: ['remove'] },
  { name: 'a leaf takes another value of its kind', init: { a: 1, s: 'x', d: new Date(T0) }, to: { a: 2, s: 'y', d: new Date(T0 + 1) }, ops: ['replace'] },
  {
    name: 'a key takes a value of another kind',
    init: { k: 5, z: 1, n: null, s: 'x', l: [1], w: 1, nums: [1] },
    to: { k: 'text', z: null, n: { j: 1 }, s: new Date(T0), l: { j: 1 }, w: [1], nums: ['one'] },
    ops: ['remove', 'add'],
  },
  { name: 'a key holds another object than the one it held', init: { o: { $id: 'o1', j: 1 } }, to: { o: { $id: 'o2', j: 1 } }, ops: ['remove', 'add'] },
  {
    name: 'an object kept changes list',
    init: { open: [item('x', 1), item('y', 2)], done: [] },
    to: { open: [item('y', 2)], done: [item('x', 1)] },
    ops: ['move'],
  },
  { name: 'an object kept leaves a key empty', init: { a: item('x', 1), b: 1 }, to: { a: undefined, c: item('x', 1) }, ops: ['move'] },
  { name: 'two objects exchange a key and a list', init: { k: item('x', 1), l: [item('y', 2)] }, to: { k: item('y', 2), l: [item('x', 1)] }, ops: ['move'] },
  { name: 'items of a list of primitives', init: { l: [1, 2, 3] }, to: { l: [0, 2, 3, 4] }, ops: ['add', 'remove'] },
  { name: 'the first item of an empty list', init: { l: [] }, to: { l: [1, 2] }, ops: ['add'] },
  { name: 'a list of objects reordered', init: { l: five() }, to: { l: five().reverse() }, ops: ['reorder'] },
  { name: 'one item of a list moved', init: { l: five() }, to: { l: [...five().slice(1), five()[0]] }, ops: ['move'] },
  {
    name: 'the keys of a map: added, removed, replaced',
    init: { m: new Map([['a', 1], ['b', 2]]) },
    to: { m: new Map([['b', 3], ['c', 4]]) },
    ops: ['add', 'remove', 'replace'],
  },
  { name: 'a map reordered', init: { m: pairs(['a', 'b', 'c', 'd', 'e']) }, to: { m: pairs(['e', 'd', 'c', 'b', 'a']) }, ops: ['reorder'] },
  { name: 'the first key of a number map', init: { m: new Map() }, to: { m: new Map([[1, 'a'], [2.5, 'b']]) }, ops: ['add'] },
  { name: 'the members of a set', init: { s: new Set(['p', 'q']) }, to: { s: new Set(['q', 'r']) }, ops: ['add', 'remove'] },
  { name: 'a set reordered', init: { s: new Set([1, 2, 3, 4, 5]) }, to: { s: new Set([5, 4, 3, 2, 1]) }, ops: ['reorder'] },
]

const over = (state: any, to: any): any => {
  const out = { ...state, ...to }
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k]
  return out
}

describe('SK37: the differential of the emission, each form of RC24', () => {
  describe.each(FORMS.map(f => [f.name, f] as [string, Form]))('%s', (_name, form) => {
    const init = (): any => ({ ...form.init, bump: 1 })
    const variants: Array<[string, () => [any, any]]> = [
      ['made by the patches, the entry writes elsewhere', () => [over(init(), form.to), over(over(init(), form.to), { bump: 2 })]],
      ['made by the entry, the patches write elsewhere', () => [over(init(), { bump: 2 }), over(over(init(), { bump: 2 }), form.to)]],
      ['made by the patches and undone by the entry', () => [over(init(), form.to), over(init(), { bump: 2 })]],
    ]

    it.each(variants)('SK37 (5, 7) differential: %s', (variant, states) => {
      const r = rig(init())
      const [mid, final] = states()
      const patches = patchesTo(r.src, mid)
      const entry = without(final, touchedIds(r.src, patches))
      const byEntry = variant.startsWith('made by the entry')
      if (!byEntry) expect(patches.map(p => p.op)).toEqual(expect.arrayContaining(form.ops))

      const batch = jointStep(r, patches, entry, `${form.name}, ${variant}`)

      if (byEntry) expect(batch.patches.map((p: any) => p.op)).toEqual(expect.arrayContaining(form.ops))
    })
  })

  // two writes on the same nodes in one step
  const SAME_NODES: Array<[string, any, any, any]> = [
    ['two layouts of one object', { o: { x: 1, y: 2 } }, { o: { x: 1, y: 2, p: 3 } }, { o: { y: 's', p: 3, z: 1 } }],
    ['an object added by the patches, written by the entry', { a: 1 }, { a: 1, o: { j: 1, l: [1] } }, { a: 1, o: { j: 2, l: [0, 1, 2], k: { v: 1 } } }],
    ['a list added by the patches, shortened and written by the entry', { a: 1 }, { a: 1, L: [{ v: 1 }, { v: 2 }] }, { a: 1, L: [{ v: 3 }] }],
    [
      'an object moved by the patches, moved again by the entry',
      { open: [item('x', 1), item('y', 2)], done: [] },
      { open: [item('y', 2)], done: [item('x', 1)] },
      { open: [], done: [item('y', 2)], kept: item('x', 7) },
    ],
    [
      'an object moved by the patches into an object they add, then written by the entry',
      { a: item('x', 1) },
      { box: { inner: item('x', 1) } },
      { box: { inner: item('x', 2), k: 1 }, c: 1 },
    ],
    [
      'an object moved by the patches into an object they add, moved out by the entry',
      { a: item('x', 1) },
      { box: { inner: item('x', 1) } },
      { out: item('x', 1) },
    ],
    ['a list reordered by the patches, reordered and shortened by the entry', { l: five() }, { l: five().reverse() }, { l: [item('c', 2), item('a', 0), item('e', 9), item('b', 1)] }],
    ['a kind changed by the patches and again by the entry', { k: 5, z: 1 }, { k: 'text', z: 1 }, { k: [1], z: 1 }],
    ['a key removed by the patches and given again by the entry', { a: 1, b: 2, c: 3 }, { a: 1, c: 3 }, { a: 1, b: 'back', c: 3 }],
    ['a key added by the patches, then removed by the entry with its neighbour', { a: 1, b: 2 }, { a: 1, b: 2, q: 3, r: 4 }, { a: 1, r: 4 }],
  ]

  it.each(SAME_NODES)('SK37 (5, 7) differential, the same nodes written twice: %s', (name, init, mid, final) => {
    const r = rig(init)
    const patches = patchesTo(r.src, mid)
    expect(patches.length).toBeGreaterThan(0)
    jointStep(r, patches, without(final, touchedIds(r.src, patches)), name)
  })
})

// ---- what the patches make and the entry lets go (P31) ------------------------------------------------------------------

/** The wire form at a key of the root. */
const atKey = (owner: JointOwner, key: string): any => wireOf(owner).$added.find((c: any) => c.$key === key).value

describe('SK37: what the patches make and the entry lets go in the same step (P31)', () => {
  const object = (): any => new Map([['k1', { $id: 'u', a: 1, b: 2 }]])
  const DEAD = 'SK37 (5, 7) a collection the patches add and the entry lets go in the same step is dead at the commit, with its objects; their `$id` given later is a new object'
  const rows: Array<[string, any, any]> = [
    ['the key leaves', object(), { a: 1 }],
    ['the key takes a leaf', object(), { a: 1, d: 5 }],
    ['the key takes a collection of another kind', object(), { a: 1, d: [] }],
    ['the key takes a map of items of another kind', object(), { a: 1, d: new Map([['k1', 5]]) }],
    ['a list of primitives, the key leaves', [1, 2], { a: 1 }],
  ]

  it.each(rows)(`${DEAD}: %s`, (name, added, entry) => {
    const r = rig({ a: 1 })
    const patches = patchesTo(r.src, { a: 1, d: added })
    let collection: any
    let held: any

    writeStep(r.src, patches, () => {
      collection = cont(r.src).root.d
      held = added instanceof Map ? collection.get('k1') : undefined
      return entry
    })

    expect([name, 'the collection', isAlive(collection)]).toEqual([name, 'the collection', false])
    if (held === undefined) return
    expect([name, 'its object', isAlive(held)]).toEqual([name, 'its object', false])
    r.got.length = 0

    r.src.reconcile({ ...entry, c: { $id: 'u', b: [true] } })

    expect(r.got).toHaveLength(1)
    expect(r.got[0].patches).toEqual([{ op: 'add', path: '/c', value: atKey(r.src, 'c'), after: Object.keys(entry).pop() }])
    expect(idOf(cont(r.src).root.c)).toBe('u')
    expect(cont(r.src).root.c).not.toBe(held)
    expect(cont(r.rep).getHydration()).toEqual(cont(r.src).getHydration())
  })

  const emptyMap = (): any => ({ m: new Map(), bump: 1 })
  const numberKeys = (): any => ({ m: new Map([[1, 'a'], [2.5, 'b']]), bump: 1 })

  it('SK37 (5) number keys that the patches fix and the entry empties in the same step are not kept; string keys are then taken by the same Map', () => {
    const r = rig(emptyMap())
    const patches = patchesTo(r.src, numberKeys())
    const twin = patched(r.src, patches)
    twin.reconcile({ m: new Map(), bump: 2 })
    const map = cont(r.src).root.m

    writeStep(r.src, patches, () => ({ m: new Map(), bump: 2 }))

    expect(r.got).toHaveLength(1)
    expect(r.got[0].patches).toEqual([{ op: 'replace', path: '/bump', value: 2 }])
    expect(atKey(r.src, 'm')).toStrictEqual({ $map: [] })
    expect(atKey(r.rep, 'm')).toStrictEqual({ $map: [] })
    expect(atKey(twin, 'm')).toStrictEqual({ $map: [], $keys: 'number' })

    r.src.reconcile({ m: new Map([['s', 'x']]), bump: 2 })

    expect(cont(r.src).root.m).toBe(map)
    expect(cont(r.src).root.m.get('s')).toBe('x')
    expect(cont(r.rep).getHydration()).toEqual(cont(r.src).getHydration())
  })

  const writes: Array<[string, (r: Rig) => void]> = [
    ['reconcile', r => r.src.reconcile(numberKeys())],
    ['writeStep', r => { writeStep(r.src, patchesTo(r.src, numberKeys()), () => numberKeys()) }],
  ]

  it.each(writes)('SK37 (5) the inverse of the step that fixed number keys empties the map and keeps `$keys`, by reconcile and by writeStep alike: %s', (_name, write) => {
    const r = rig(emptyMap())

    write(r)

    const b: any = r.got[0]
    expect(b.inverse.map((p: any) => [p.op, p.path]).sort()).toEqual([['remove', '/m/1'], ['remove', '/m/2.5']])
    const replayed: any = applyPatches(wireOf(r.src), copyOf(b.inverse))
    expect(replayed.$added.find((c: any) => c.$key === 'm').value).toStrictEqual({ $map: [], $keys: 'number' })
    const back = make({ hydration: copyOf(cont(r.src).getHydration()), origin: 'x' })
    back.applyBatch({ id: cont(back).batchId + 1, origin: 'o', patches: copyOf(b.inverse) } as Batch)
    expect(atKey(back, 'm')).toStrictEqual({ $map: [], $keys: 'number' })
  })
})

// ---- a collection that leaves its key is released once (P32) ------------------------------------------------------------

describe('a collection that leaves its key (P32)', () => {
  const row = (id: string, v: number): any => ({ $id: id, v })
  // by `reconcile`: the object `p` of the collection at `k` is named by the entry at a key read before `k`
  const rows: Array<[string, any, any]> = [
    ['a list becomes a Map', { k: [row('p', 1), row('q', 2)], z: 1 }, { x: row('p', 1), k: new Map([['m', 1]]), z: 1 }],
    ['a Map becomes a list', { k: new Map([['a', row('p', 1)]]), z: 1 }, { x: row('p', 1), k: [1], z: 1 }],
    ['a list becomes a Set, the object named in another list', { k: [row('p', 1)], l: [], z: 1 }, { l: [row('p', 1)], k: new Set([1]), z: 1 }],
    ['a list of objects becomes a list of numbers, a new key before it', { k: [row('p', 1), row('q', 2)], z: 1 }, { x: row('p', 1), k: [1], z: 1 }],
    ['a list of objects becomes a list of numbers, no change of keys', { x: row('o', 0), k: [row('p', 1), row('q', 2)], z: 1 }, { x: row('p', 1), k: [1], z: 1 }],
    ['a Map of objects becomes a Map of numbers', { x: row('o', 0), k: new Map([['a', row('p', 1)]]), z: 1 }, { x: row('p', 1), k: new Map([['a', 1]]), z: 1 }],
    ['a list of objects becomes a list of numbers, the object named in another list', { l: [], k: [row('p', 1)], z: 1 }, { l: [row('p', 1)], k: [1], z: 1 }],
  ]

  it.each(rows)('a collection that leaves its key is released once: an object of it that the entry names at a key read before is alive at its new place: %s', (name, input, entry) => {
    const r = rig(input)
    const held = cont(r.src).root.k
    const p = held.at ? held.at(0) : held.get('a')

    r.src.reconcile(entry)

    const root = cont(r.src).root
    const there = entry.x !== undefined ? root.x : root.l.at(0)
    expect([name, 'the object', isAlive(p)]).toEqual([name, 'the object', true])
    expect(there).toBe(p)
    expect(idOf(p)).toBe('p')
    expect([name, 'the old collection', isAlive(held)]).toEqual([name, 'the old collection', false])
    expect(cont(r.rep).getHydration()).toEqual(cont(r.src).getHydration())
  })
})

// ---- point 5: the differential of the emission, random draws -----------------------------------------------------------

const num = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}
const SEEDS = num('WRITE_STEP_SEEDS', 100)
const STEPS = num('WRITE_STEP_STEPS', 20)
const START = num('WRITE_STEP_SEED_START', 1)
const SINGLE = process.env.WRITE_STEP_SEED ? Number(process.env.WRITE_STEP_SEED) : null

const KEYS = ['a', 'b', 'c', 'd', 'e', 'f']
const IDS = ['p', 'q', 'r', 's', 't', 'u', 'v', 'w']

interface Gen { rng: Rng; used: Set<string> }

function scalar(g: Gen, kind: 'string' | 'number' | 'boolean'): any {
  if (kind === 'string') return g.rng.pick(['x', 'y', 'z'])
  if (kind === 'number') return g.rng.int(4)
  return g.rng.bool()
}

function genObject(g: Gen, depth: number): any {
  const o: any = {}
  if (g.rng.bool(0.6)) {
    const free = IDS.filter(id => !g.used.has(id))
    if (free.length > 0) {
      const id = g.rng.pick(free)
      g.used.add(id)
      o.$id = id
    }
  }
  const n = g.rng.range(0, 4)
  for (let i = 0; i < n; i++) {
    const key = g.rng.pick(KEYS)
    if (!(key in o)) o[key] = genValue(g, depth + 1)
  }
  return o
}

function genValue(g: Gen, depth: number): any {
  const r = g.rng
  const kind = r.weighted<string>([
    ['string', 3], ['number', 3], ['boolean', 1], ['null', 2], ['undefined', 1], ['date', 1],
    ['object', depth < 2 ? 4 : 0], ['list', 3], ['objects', depth < 2 ? 4 : 0], ['map', 2], ['mapNumber', 1],
    ['mapObjects', depth < 2 ? 1 : 0], ['set', 2],
  ])
  switch (kind) {
    case 'string': return scalar(g, 'string')
    case 'number': return scalar(g, 'number')
    case 'boolean': return scalar(g, 'boolean')
    case 'null': return null
    case 'undefined': return undefined
    case 'date': return new Date(T0 + r.int(3) * 1000)
    case 'object': return genObject(g, depth)
    case 'list': {
      const k = r.pick(['string', 'number', 'boolean'] as const)
      return Array.from({ length: r.range(0, 6) }, () => scalar(g, k))
    }
    case 'objects': return Array.from({ length: r.range(0, 5) }, () => genObject(g, depth + 1))
    case 'map': {
      const k = r.pick(['string', 'number'] as const)
      const names = ['k1', 'k2', 'k3', 'k4', 'k5'].filter(() => r.bool(0.6))
      if (r.bool(0.4)) names.reverse()
      return new Map(names.map(n => [n, scalar(g, k)] as [string, any]))
    }
    case 'mapNumber': return new Map([1, 2, 3].filter(() => r.bool(0.6)).map(n => [n, scalar(g, 'string')] as [number, any]))
    case 'mapObjects': return new Map(['k1', 'k2'].filter(() => r.bool(0.6)).map(n => [n, genObject(g, depth + 1)] as [string, any]))
    default: {
      const k = r.pick(['string', 'number'] as const)
      return new Set(Array.from({ length: r.range(0, 5) }, () => scalar(g, k)))
    }
  }
}

function genEntry(rng: Rng, used: Set<string> = new Set(), base: any = {}): any {
  const g: Gen = { rng, used }
  const entry: any = { ...base }
  for (const key of KEYS) if (!(key in entry) && rng.bool(0.55)) entry[key] = genValue(g, 0)
  // three long collections that keep their kind from draw to draw, in another order each time: the `reorder` form (choice 52)
  if (!('gs' in entry) && rng.bool(0.8)) entry.gs = new Set(shuffledSome(rng, [1, 2, 3, 4, 5, 6, 7, 8]))
  if (!('gm' in entry) && rng.bool(0.8)) entry.gm = new Map(shuffledSome(rng, [1, 2, 3, 4, 5, 6, 7, 8]).map(n => [`m${n}`, n % 3] as [string, number]))
  if (!('gl' in entry) && rng.bool(0.8)) entry.gl = shuffledSome(rng, [1, 2, 3, 4, 5, 6, 7, 8]).map(n => ({ $id: `g${n}`, v: rng.int(2) }))
  return entry
}

/** Most of the items, in a random order. */
function shuffledSome<T>(rng: Rng, items: T[]): T[] {
  const out = items.filter(() => rng.bool(0.85))
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(i + 1)
    const t = out[i]
    out[i] = out[j]
    out[j] = t
  }
  return out
}

/** The `$id`s an entry names. */
function entryIds(v: any, into: Set<string> = new Set()): Set<string> {
  if (Array.isArray(v)) v.forEach(x => entryIds(x, into))
  else if (v instanceof Map) for (const x of v.values()) entryIds(x, into)
  else if (v !== null && typeof v === 'object' && !(v instanceof Date) && !(v instanceof Set)) {
    if (typeof v.$id === 'string') into.add(v.$id)
    for (const k of Object.keys(v)) if (k !== '$id') entryIds(v[k], into)
  }
  return into
}

interface Draw { patches: Patch[]; entry: any }

/**
 * One draw against the content of `src`: the patches go to a random content; the entry is, half of the time, another random
 * content, and else that same content with some keys drawn again.
 */
function draw(rng: Rng, src: JointOwner, step: number): Draw {
  const mid = genEntry(rng)
  const patches = patchesTo(src, mid, `p${step}`)
  let next: any
  if (rng.bool(0.5)) next = genEntry(rng)
  else {
    const kept: any = {}
    for (const k of Object.keys(mid)) if (rng.bool(0.7)) kept[k] = mid[k]
    next = genEntry(rng, entryIds(kept), kept)
  }
  return { patches, entry: without(next, touchedIds(src, patches)) }
}

/** One in ten entries is made invalid (RC14, RC19). */
function corrupt(rng: Rng, entry: any): any {
  const bad = { ...entry }
  switch (rng.int(4)) {
    case 0: bad.x1 = { $id: 'dup' }; bad.x2 = [{ $id: 'dup' }]; break
    case 1: bad.fn = () => 1; break
    case 2: bad.nan = NaN; break
    default: bad.mixed = [1, 'a']
  }
  return bad
}

describe('SK37: the differential of the emission, random draws', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  it(`SK37 (2 to 7) differential: ${seeds.length} seed(s) of ${STEPS} joint steps: the replica has the hydration of the source, ids included, the inverse replays, the twin agrees, a refused entry leaves nothing`, () => {
    // the draws, played on twins only, meet each operation in the patches given (not vacuous)
    const met = new Set<string>()
    for (const seed of seeds) {
      const rng = new Rng(seed)
      let shadow = make({ origin: 'o' })
      for (let step = 0; step < STEPS; step++) {
        const d = draw(rng, shadow, step)
        d.patches.forEach(p => met.add(p.op))
        const next = patched(shadow, d.patches)
        next.reconcile(d.entry)
        shadow = next
      }
    }
    if (seeds.length >= 50) expect([...met].sort()).toEqual(['add', 'move', 'remove', 'reorder', 'replace'])

    for (const seed of seeds) {
      const rng = new Rng(seed)
      const faults = new Rng(seed + 1000003)
      const r = rig()
      for (let step = 0; step < STEPS; step++) {
        const where = `seed ${seed} step ${step} (replay: WRITE_STEP_SEED=${seed} WRITE_STEP_STEPS=${STEPS} jest --config packages/crafter/jest.config.js -- test/named/free-write-step.test.ts -t "differential:")`
        try {
          const d = draw(rng, r.src, step)
          if (faults.bool(0.1)) {
            const before = JSON.stringify(cont(r.src).getHydration())
            const n = cont(r.src).batchId
            r.got.length = 0
            const e = thrownBy(() => writeStep(r.src, d.patches, () => corrupt(faults, d.entry)))
            expect([e.message, e instanceof CrafterError]).toEqual([e.message, true])
            expect(e.code).not.toBe('BAD_PATCH')
            expect(JSON.stringify(cont(r.src).getHydration())).toBe(before)
            expect(cont(r.src).batchId).toBe(n)
            expect(r.got).toHaveLength(0)
          } else {
            jointStep(r, d.patches, d.entry, `seed ${seed} step ${step}`)
          }
        } catch (e: any) {
          e.message = `${where}\n${e.message}`
          throw e
        }
      }
    }
  })
})
