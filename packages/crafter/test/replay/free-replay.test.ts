/**
 * Random replay of the free container (spec/API.md section 5, rules RC13 to RC27; choice 68, lot C68b, test 63). A generator
 * of plain trees (with and without `$id`, keys that come and go, `null`, kinds that change, lists by identity, by position and
 * of scalars, maps of both kinds of keys, sets, dates), reconciled one after the other by the owner of one container. Oracles:
 *  - the snapshot is the entry (`$id` dropped, a `Map` as a record, a `Set` as an array, a `Date` as its marker);
 *  - a replica made from the first hydration and fed by `owner.applyBatch` has the same hydration, as JSON, after each entry;
 *  - the reference applier replays each batch on the hydration before and gives the hydration after, and the inverse gives
 *    the one before back;
 *  - an object whose `$id` is in two entries in a row is the same object;
 *  - a container created from the last entry has the same snapshot;
 *  - a refused entry (one in ten is made invalid) leaves the hydration of before, no batch, no number.
 * Not vacuous: over the run, an entry met a change of kind, a key that disappeared, and an object moved by its `$id`; and (ruling
 * on pass 1 of G6, W2 to W4) an entry in which a leaf differs before an object moved by its `$id`, and an entry refused after a
 * leaf that differs. The test fails when the run met none of them.
 *
 * Environment (same names as replay.test.ts): CRAFTER_SEEDS, CRAFTER_STEPS, CRAFTER_SEED_START, CRAFTER_SEED
 */
import { CrafterDate, CrafterError, idOf, keys, pathOf } from '../../src'
import { MapNode, SetNode } from '../../src/nodes'
import { makeFree } from '../named/c68-rig'
import { applyPatches, fingerprint } from './tools/applier'
import { Rng } from './tools/rng'

const num0 = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}
const SEEDS = num0('CRAFTER_SEEDS', 100)
const STEPS = num0('CRAFTER_STEPS', 20)
const START = num0('CRAFTER_SEED_START', 1)
const SINGLE = process.env.CRAFTER_SEED === undefined || process.env.CRAFTER_SEED === '' ? null : Number(process.env.CRAFTER_SEED)

const T0 = 1766102400000
const KEYS = ['a', 'b', 'c', 'd', 'e', 'f']
const IDS = ['p', 'q', 'r', 's', 't', 'u', 'v', 'w']
const copyOf = <T>(v: T): T => JSON.parse(JSON.stringify(v))

// ---- the generator ---------------------------------------------------------------------------------------------------

interface Gen { rng: Rng; used: Set<string> }

function scalar(g: Gen, kind: 'string' | 'number' | 'boolean'): any {
  if (kind === 'string') return g.rng.pick(['x', 'y', 'z'])
  if (kind === 'number') return g.rng.int(4)
  return g.rng.bool()
}

function genObject(g: Gen, depth: number): any {
  const o: any = {}
  if (g.rng.bool(0.5)) {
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
  const kinds: Array<readonly [string, number]> = [
    ['string', 3], ['number', 3], ['boolean', 1], ['null', 2], ['undefined', 1], ['date', 1],
    ['object', depth < 2 ? 4 : 0], ['list', 3], ['objects', depth < 2 ? 3 : 0], ['map', 2], ['mapNumber', 1], ['mapObjects', depth < 2 ? 1 : 0], ['set', 2],
  ]
  switch (r.weighted(kinds)) {
    case 'string': return scalar(g, 'string')
    case 'number': return scalar(g, 'number')
    case 'boolean': return scalar(g, 'boolean')
    case 'null': return null
    case 'undefined': return undefined
    case 'date': return new Date(T0 + r.int(3) * 1000)
    case 'object': return genObject(g, depth)
    case 'list': {
      const kind = r.pick(['string', 'number', 'boolean'] as const)
      return Array.from({ length: r.range(0, 4) }, () => scalar(g, kind))
    }
    case 'objects': return Array.from({ length: r.range(0, 4) }, () => genObject(g, depth + 1))
    case 'map': {
      const kind = r.pick(['string', 'number'] as const)
      return new Map(['k1', 'k2', 'k3'].filter(() => r.bool(0.6)).map(k => [k, scalar(g, kind)] as [string, any]))
    }
    case 'mapNumber': return new Map([1, 2, 3].filter(() => r.bool(0.6)).map(k => [k, scalar(g, 'string')] as [number, any]))
    case 'mapObjects': return new Map(['k1', 'k2'].filter(() => r.bool(0.6)).map(k => [k, genObject(g, depth + 1)] as [string, any]))
    default: {
      const kind = r.pick(['string', 'number'] as const)
      return new Set(Array.from({ length: r.range(0, 3) }, () => scalar(g, kind)))
    }
  }
}

function genEntry(rng: Rng, rootId: string): any {
  const g: Gen = { rng, used: new Set() }
  const entry: any = {}
  if (rng.bool(0.1)) entry.$id = rootId
  for (const key of KEYS) if (rng.bool(0.55)) entry[key] = genValue(g, 0)
  return entry
}

/** One in ten entries is made invalid; what breaks is one of the refusals of RC14 and RC19. */
function corrupt(rng: Rng, entry: any): any {
  const bad = { ...entry }
  switch (rng.int(5)) {
    case 0: bad.x1 = { $id: 'dup' }; bad.x2 = [{ $id: 'dup' }]; break
    case 1: bad.fn = () => 1; break
    case 2: bad.nan = NaN; break
    case 3: bad.$k = 1; break
    default: bad.mixed = [1, 'a']
  }
  return bad
}

// ---- the oracles -----------------------------------------------------------------------------------------------------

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

/** The `$id`s an entry names, other than the top one. */
function idsIn(v: any, top = true, into: Set<string> = new Set()): Set<string> {
  if (Array.isArray(v)) v.forEach(x => idsIn(x, false, into))
  else if (v instanceof Map) for (const x of v.values()) idsIn(x, false, into)
  else if (v !== null && typeof v === 'object' && !(v instanceof Date) && !(v instanceof Set)) {
    if (!top && typeof v.$id === 'string') into.add(v.$id)
    for (const k of Object.keys(v)) if (k !== '$id') idsIn(v[k], false, into)
  }
  return into
}

const kindOf = (x: any): string => {
  if (x === null) return 'null'
  if (x instanceof CrafterDate) return 'date'
  if (typeof x !== 'object') return typeof x
  if (typeof x.toArray === 'function') return 'list'
  if (x instanceof Map || x instanceof MapNode) return 'map'
  if (x instanceof Set || x instanceof SetNode) return 'set'
  return 'object'
}

interface Seen { node: any; keys: string[]; kinds: Record<string, string>; path: string | undefined; leaves: Record<string, any> }

const isLeaf = (x: any): boolean => typeof x === 'string' || typeof x === 'number' || typeof x === 'boolean'

/**
 * Reads an entry in its own order (keys in order, array items in order, `Map` values in order) against the table of the objects
 * before the call (ruling on pass 1 of G6: the walk in place writes leaves first and gives up for the general walk; what
 * differs before what moves, or before a fault, is where it could be seen). `differ`: a leaf of an object whose identity is
 * known (the root, or an object that an entry `$id` names and that was alive) holds another primitive than before.
 * `leafBeforeMove`: an object named by an id of `moved` is met after such a leaf.
 */
function scan(entry: any, rootId: string, previous: Map<string, Seen>, moved: Set<string>): { differ: boolean; leafBeforeMove: boolean } {
  let differ = false
  let leafBeforeMove = false
  const visit = (o: any, known: Seen | undefined): void => {
    for (const k of Object.keys(o)) {
      if (k === '$id') continue
      const v = o[k]
      if (isLeaf(v)) {
        if (known !== undefined && k in known.leaves && known.leaves[k] !== v) differ = true
      } else walk(v)
    }
  }
  const walk = (v: any): void => {
    if (v === null || typeof v !== 'object' || v instanceof Date || v instanceof Set) return
    if (Array.isArray(v)) { v.forEach(walk); return }
    if (v instanceof Map) { for (const x of v.values()) walk(x); return }
    const id = typeof v.$id === 'string' ? v.$id : undefined
    if (id !== undefined && differ && moved.has(id)) leafBeforeMove = true
    visit(v, id !== undefined ? previous.get(id) : undefined)
  }
  visit(entry, previous.get(rootId))
  return { differ, leafBeforeMove }
}

/** Every free object of the container, by id. */
function table(root: any): Map<string, Seen> {
  const out = new Map<string, Seen>()
  const visit = (node: any): void => {
    const ks: string[] = keys(node)
    const kinds: Record<string, string> = {}
    const leaves: Record<string, any> = {}
    for (const k of ks) {
      kinds[k] = kindOf(node[k])
      if (isLeaf(node[k])) leaves[k] = node[k]
    }
    out.set(idOf(node), { node, keys: ks, kinds, path: pathOf(node), leaves })
    for (const k of ks) walk(node[k])
  }
  const walk = (x: any): void => {
    const kind = kindOf(x)
    if (kind === 'object') visit(x)
    else if (kind === 'list') for (const i of x.toArray()) walk(i)
    else if (kind === 'map') for (const i of x.values()) walk(i)
  }
  visit(root)
  return out
}

interface Met { kind: boolean; disappeared: boolean; moved: boolean; leafBeforeMove: boolean; refusedAfterLeaf: boolean }

describe('random replay of the free container (RC13 to RC27)', () => {
  const seeds = SINGLE !== null ? [SINGLE] : Array.from({ length: SEEDS }, (_, i) => START + i)

  it(`63. ${seeds.length} seed(s) of ${STEPS} entries: the snapshot is the entry, a replica follows, the batches replay, ids keep objects, a refused entry leaves nothing`, () => {
    const met: Met = { kind: false, disappeared: false, moved: false, leafBeforeMove: false, refusedAfterLeaf: false }
    let refused = 0
    let reconciles = 0
    for (const seed of seeds) {
      const where = (what: string): string => `seed ${seed} (CRAFTER_SEED=${seed} CRAFTER_STEPS=${STEPS}): ${what}`
      const rng = new Rng(seed)
      const owner = makeFree({ origin: 'o', inverse: true })
      const c = owner.container
      const replica = makeFree({ hydration: copyOf(c.getHydration()), origin: 'r' })
      const batches: any[] = []
      c.subscribe((b: any) => {
        batches.push(copyOf(b))
        replica.applyBatch(copyOf(b))
      })
      const rootId = idOf(c.root)
      let previousIds = new Set<string>()
      let previous = table(c.root)

      for (let step = 0; step < STEPS; step++) {
        const entry = genEntry(rng, rootId)
        const invalid = rng.bool(0.1)
        const given = invalid ? corrupt(rng, entry) : entry
        const wireBefore = copyOf(c.getHydration().state)
        const numberBefore = c.batchId
        batches.length = 0

        if (invalid) {
          refused++
          // the fault (added at the end of the entry by `corrupt`) stands after a leaf that differs from the content in place
          if (scan(entry, rootId, previous, new Set()).differ) met.refusedAfterLeaf = true
          let thrown: any
          try { owner.reconcile(given) } catch (e) { thrown = e }
          if (!(thrown instanceof CrafterError)) throw new Error(where(`an invalid entry was not refused with a CrafterError: ${String(thrown)}`))
          expect([where('a refused entry changed the hydration'), copyOf(c.getHydration().state)]).toEqual([where('a refused entry changed the hydration'), wireBefore])
          expect([where('a refused entry moved the number'), c.batchId]).toEqual([where('a refused entry moved the number'), numberBefore])
          expect(batches).toHaveLength(0)
          continue
        }

        owner.reconcile(given)
        reconciles++
        const wireAfter = copyOf(c.getHydration().state)
        const now = table(c.root)

        // the snapshot is the entry
        expect([where('the snapshot is not the entry'), c.getSnapshot()]).toEqual([where('the snapshot is not the entry'), expectedSnapshot(given)])
        // a container created from the entry has the same snapshot
        const { $id: _top, ...input } = given
        void _top
        const twin = makeFree({ origin: 'o', input })
        expect([where('a container created from the entry differs'), twin.container.getSnapshot()]).toEqual([where('a container created from the entry differs'), c.getSnapshot()])
        // the replica follows
        expect([where('the replica differs'), JSON.stringify(replica.container.getHydration())]).toEqual([where('the replica differs'), JSON.stringify(c.getHydration())])
        // the batch replays, and its inverse
        if (batches.length === 0) {
          expect([where('no batch but the hydration moved'), wireAfter]).toEqual([where('no batch but the hydration moved'), wireBefore])
          expect(c.batchId).toBe(numberBefore)
        } else {
          expect(batches).toHaveLength(1)
          expect(c.batchId).toBe(numberBefore + 1)
          const b = batches[0]
          expect([where('the batch does not replay'), fingerprint(applyPatches(copyOf(wireBefore), copyOf(b.patches)))])
            .toEqual([where('the batch does not replay'), fingerprint(wireAfter)])
          expect([where('the inverse does not replay'), fingerprint(applyPatches(copyOf(wireAfter), copyOf(b.inverse)))])
            .toEqual([where('the inverse does not replay'), fingerprint(wireBefore)])
        }
        // an object whose $id is in two entries in a row is the same object
        const ids = idsIn(given)
        for (const id of ids) {
          if (previousIds.has(id) && previous.has(id)) {
            if (now.get(id)?.node !== previous.get(id)?.node) throw new Error(where(`the object of $id ${id} is not the same after two entries in a row`))
          }
        }

        // what the run met
        const movedIds = new Set<string>()
        for (const [id, before] of previous) {
          const after = now.get(id)
          if (after === undefined || after.node !== before.node) continue // it left
          if (before.keys.some(k => !after.keys.includes(k))) met.disappeared = true
          if (before.keys.some(k => after.keys.includes(k) && before.kinds[k] !== after.kinds[k])) met.kind = true
          if (before.path !== after.path && before.path !== undefined) { met.moved = true; movedIds.add(id) }
        }
        // a leaf differs before an object that the entry moves by its `$id`, in the order of the entry
        if (scan(given, rootId, previous, movedIds).leafBeforeMove) met.leafBeforeMove = true
        previousIds = ids
        previous = now
      }
    }
    expect(reconciles).toBeGreaterThan(0)
    if (seeds.length >= 50) {
      expect(refused).toBeGreaterThan(0)
      expect(met).toEqual({ kind: true, disappeared: true, moved: true, leafBeforeMove: true, refusedAfterLeaf: true })
    }
  })
})
