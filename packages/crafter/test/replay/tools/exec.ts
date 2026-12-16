/**
 * Executor and checker of the random replay. It drives the core only through the public API passed in `api`
 * (see spec/API.md) and never imports it.
 *
 * Checks, after every step (point 6 of "First piece of code" in the plan):
 *  - the batch replayed on the previous state gives the new state (reference applier);
 *  - the inverse batch gives the previous state back;
 *  - a refused step emits nothing and keeps state and identities;
 *  - an unchanged step emits nothing (and a changed one emits a batch);
 *  - autoruns run at most once per accepted step, only if what they read changed, never on a refused step;
 *  - opaque fields are out of the fingerprint (identity tags are only used for the "unchanged" test);
 *  - a replica fed with the batches stays equal; user snapshots match the wire form; ids are unique and
 *    references resolve; dead instances throw and moved instances keep their id.
 */
import { applyPatches, fingerprint, fullPrint, toUserSnapshot } from './applier'
import { Case, Op } from './ops'
import { Rng } from './rng'
import {
  buildSchema, Counter, FROZEN_POOL, genInput, ItemSpec, modelOf, ModelSpec, newOpaque, Prim, SchemaSpec,
  Skip, snapshotToInput, STRINGS,
} from './schema'

// ---------------------------------------------------------------------------------------------------
// live state walk

interface Slot {
  kind: 'list' | 'map' | 'null' | 'req'
  owner: any
  field: string
  coll?: any
  target: string
}
interface ModelNode {
  inst: any
  spec: ModelSpec
  via: Slot | null
}
interface Collected {
  models: ModelNode[]
  slots: Slot[]
  lists: Array<{ coll: any; item: ItemSpec; owner: any; field: string }>
  maps: Array<{ coll: any; item: ItemSpec; owner: any; field: string }>
  sets: Array<{ coll: any; item: Prim; owner: any; field: string }>
}

function walk(schema: SchemaSpec, inst: any, spec: ModelSpec, via: Slot | null, out: Collected): void {
  out.models.push({ inst, spec, via })
  for (const f of spec.fields) {
    const s = f.spec
    const v = inst[f.name]
    switch (s.k) {
      case 'model': {
        const slot: Slot = { kind: 'req', owner: inst, field: f.name, target: s.name }
        out.slots.push(slot)
        walk(schema, v, modelOf(schema, s.name), slot, out)
        break
      }
      case 'nullModel': {
        const slot: Slot = { kind: 'null', owner: inst, field: f.name, target: s.name }
        out.slots.push(slot)
        if (v !== null) walk(schema, v, modelOf(schema, s.name), slot, out)
        break
      }
      case 'list': {
        out.lists.push({ coll: v, item: s.item, owner: inst, field: f.name })
        const slot: Slot | null = s.item.k === 'model' ? { kind: 'list', owner: inst, field: f.name, coll: v, target: s.item.name } : null
        if (slot) out.slots.push(slot)
        if (s.item.k === 'model') for (const x of v.toArray()) walk(schema, x, modelOf(schema, s.item.name), slot, out)
        break
      }
      case 'map': {
        out.maps.push({ coll: v, item: s.item, owner: inst, field: f.name })
        const slot: Slot | null = s.item.k === 'model' ? { kind: 'map', owner: inst, field: f.name, coll: v, target: s.item.name } : null
        if (slot) out.slots.push(slot)
        if (s.item.k === 'model') for (const x of Array.from(v.values())) walk(schema, x, modelOf(schema, s.item.name), slot, out)
        break
      }
      case 'set':
        out.sets.push({ coll: v, item: s.item, owner: inst, field: f.name })
        break
    }
  }
}

function collect(schema: SchemaSpec, root: any): Collected {
  const out: Collected = { models: [], slots: [], lists: [], maps: [], sets: [] }
  walk(schema, root, schema.models[0], null, out)
  return out
}

function subtreeOf(schema: SchemaSpec, node: ModelNode): Set<any> {
  const out: Collected = { models: [], slots: [], lists: [], maps: [], sets: [] }
  walk(schema, node.inst, node.spec, null, out)
  return new Set(out.models.map(m => m.inst))
}

// ---------------------------------------------------------------------------------------------------
// small helpers

const identities = new WeakMap<object, number>()
let identityCounter = 0
function identityOf(v: any): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v)
  let n = identities.get(v)
  if (n === undefined) {
    n = ++identityCounter
    identities.set(v, n)
  }
  return `#${n}`
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const pickBy = <T>(arr: T[], n: number): T | undefined => (arr.length === 0 ? undefined : arr[n % arr.length])

function primValue(k: Prim, n: number): any {
  return k === 'str' ? STRINGS[n % STRINGS.length] : k === 'num' ? n % 5 : n % 2 === 0
}

function scanWire(wire: any, ids: string[], refs: string[]): void {
  if (Array.isArray(wire)) {
    wire.forEach(x => scanWire(x, ids, refs))
  } else if (wire !== null && typeof wire === 'object') {
    const keys = Object.keys(wire)
    if (keys.length === 1 && keys[0] === '$ref') {
      refs.push(wire.$ref)
      return
    }
    if (typeof wire.$id === 'string') ids.push(wire.$id)
    for (const k of keys) if (k !== '$custom' && k !== 'etat') scanWire(wire[k], ids, refs)
  }
}

// ---------------------------------------------------------------------------------------------------
// autorun read plans

function readPlan(schema: SchemaSpec, api: any, root: any, ints: number[]): string {
  const out: any[] = []
  let cur = root
  let spec = schema.models[0]
  let i = 0
  const next = (): number => ints[i++ % ints.length]
  for (let depth = 0; depth < 5; depth++) {
    const f = spec.fields[next() % spec.fields.length]
    const s = f.spec
    const v = cur[f.name]
    if (s.k === 'str' || s.k === 'num' || s.k === 'bool') {
      out.push(v)
      break
    }
    if (s.k === 'frozen') {
      out.push(s.compare === 'content' ? JSON.stringify(v) : identityOf(v))
      break
    }
    if (s.k === 'opaque') {
      out.push(v === null ? null : v.tag)
      break
    }
    if (s.k === 'custom') {
      out.push(v === null ? null : identityOf(v))
      break
    }
    if (s.k === 'set') {
      out.push(v.size)
      out.push(v.has(primValue(s.item, next())))
      break
    }
    let target: string | null = null
    let node: any = null
    if (s.k === 'model' || s.k === 'nullModel' || s.k === 'ref') {
      if (v === null) {
        out.push('null')
        break
      }
      node = v
      target = s.k === 'ref' ? s.target : s.name
    } else if (s.k === 'list') {
      out.push(v.length)
      if (v.length === 0) break
      const item = v.at(next() % v.length)
      if (s.item.k !== 'model') {
        out.push(item)
        break
      }
      node = item
      target = s.item.name
    } else if (s.k === 'map') {
      out.push(v.size)
      const key = `k${next() % 5}`
      const has = v.has(key)
      out.push(has)
      if (!has) break
      const item = v.get(key)
      if (s.item.k !== 'model') {
        out.push(item)
        break
      }
      node = item
      target = s.item.name
    }
    out.push(api.idOf(node))
    cur = node
    spec = modelOf(schema, target as string)
  }
  return JSON.stringify(out)
}

interface AutorunRecord {
  ints: number[]
  runs: number
  last: string | null
  disposed: boolean
  /** created inside the current step: its first run is expected after the commit */
  fresh: boolean
  error: any
  dispose: () => void
}

// ---------------------------------------------------------------------------------------------------
// the run

export function runCase(c: Case, api: any): string | null {
  try {
    return run(c, api)
  } catch (e: any) {
    return `unexpected exception outside the checks: ${e && e.stack ? e.stack : e}`
  }
}

function run(c: Case, api: any): string | null {
  const schema = c.schema
  const { types, root: rootType } = buildSchema(schema, api)
  const input = genInput(schema, schema.models[0].name, new Rng(c.init), 0, () => undefined)
  const primary = api.createContainer(rootType, { input, origin: 'p', inverse: true })
  const replica = api.createContainer(rootType, { hydration: clone(primary.getHydration()), origin: 'r' })

  const batches: any[] = []
  primary.subscribe((b: any) => batches.push(b))

  const autoruns: AutorunRecord[] = []
  const graveyard: any[] = []
  const failures: string[] = []
  let expectRefuse = false

  const createAutorun = (seed: number, inStep: boolean): void => {
    const rng = new Rng(seed)
    const rec: AutorunRecord = {
      ints: Array.from({ length: 12 }, () => rng.int(1000000)),
      runs: 0, last: null, disposed: false, fresh: inStep, error: null, dispose: () => undefined,
    }
    rec.dispose = primary.autorun(() => {
      rec.runs++
      try {
        rec.last = readPlan(schema, api, primary.root, rec.ints)
      } catch (e) {
        rec.error = e
        rec.last = 'ERROR'
      }
    })
    autoruns.push(rec)
    if (inStep && rec.runs !== 0) failures.push('an autorun created inside a step ran before the commit')
    if (!inStep && rec.runs !== 1) failures.push(`an autorun created outside a step must run once at once, ran ${rec.runs} times`)
  }

  const snapshotState = (): { wire: any; print: string; col: Collected; ids: Map<any, string>; batch: number } => {
    const col = collect(schema, primary.root)
    const hyd = primary.getHydration()
    const tags = col.models.map(m =>
      m.spec.fields.map(f => {
        const v = m.inst[f.name]
        if (f.spec.k === 'opaque') return v === null ? null : v.tag
        if (f.spec.k === 'frozen' && f.spec.compare === 'reference') return identityOf(v)
        return 0
      }),
    )
    const ids = new Map<any, string>()
    col.models.forEach(m => ids.set(m.inst, api.idOf(m.inst)))
    return { wire: clone(hyd.state), print: fullPrint(hyd.state) + JSON.stringify(tags), col, ids, batch: hyd.batch }
  }

  // ----- operations ------------------------------------------------------------------------------
  const refIdFor = (col: Collected, n: number) => (target: string): string | undefined => {
    const m = pickBy(col.models.filter(x => x.spec.name === target), n)
    return m ? api.idOf(m.inst) : undefined
  }
  const make = (col: Collected, name: string, rng: Rng, minimal = false): any =>
    primary.create(types[name], genInput(schema, name, rng, 1, refIdFor(col, rng.int(1000)), minimal))
  const makeItem = (col: Collected, it: ItemSpec, rng: Rng, n: number): any =>
    it.k === 'model' ? make(col, it.name, rng) : primValue(it.k, n)
  const rngOf = (op: Op): Rng => new Rng((op.a * 31 + op.b * 17 + op.c) >>> 0)

  const runOp = (op: Op): void => {
    const col = collect(schema, primary.root)
    const rng = rngOf(op)
    try {
      runOpInner(op, col, rng)
    } catch (e) {
      if (e instanceof Skip) return
      throw e
    }
  }

  const runOpInner = (op: Op, col: Collected, rng: Rng): void => {
    switch (op.k) {
      case 'setPrim': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'str' || f.spec.k === 'num' || f.spec.k === 'bool').map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (t) t.m.inst[t.f.name] = primValue(t.f.spec.k as Prim, op.b)
        break
      }
      case 'setNullModel': {
        const s = pickBy(col.slots.filter(x => x.kind === 'null'), op.a)
        if (!s) break
        s.owner[s.field] = op.b % 3 === 0 ? null : make(col, s.target, rng)
        break
      }
      case 'setFrozen': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'frozen').map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (!t) break
        const pooled = FROZEN_POOL[op.b % FROZEN_POOL.length]
        t.m.inst[t.f.name] = (t.f.spec as any).compare === 'content' ? clone(pooled) : pooled
        break
      }
      case 'setOpaque': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'opaque').map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (!t) break
        const nullable = (t.f.spec as any).nullable
        const v = op.b % 4
        t.m.inst[t.f.name] = v === 0 ? t.m.inst[t.f.name] : v === 1 && nullable ? null : newOpaque()
        break
      }
      case 'signalCustom': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'custom' && m.inst[f.name] !== null).map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (t) t.m.inst[t.f.name].set(op.b % 5)
        break
      }
      case 'replaceCustom': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'custom').map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (!t) break
        if ((t.f.spec as any).nullable && op.c % 4 === 0) {
          t.m.inst[t.f.name] = null
        } else {
          const o = new Counter()
          t.m.inst[t.f.name] = o
          o.set(op.b % 5)
        }
        break
      }
      case 'listPush': case 'listInsert': {
        const l = pickBy(col.lists, op.a)
        if (!l) break
        const x = makeItem(col, l.item, rng, op.b)
        if (op.k === 'listPush') l.coll.push(x)
        else l.coll.insert(op.c % (l.coll.length + 1), x)
        break
      }
      case 'listRemove': {
        const l = pickBy(col.lists.filter(x => x.coll.length > 0), op.a)
        if (!l) break
        const v = op.c % 8
        if (v === 0) l.coll.clear()
        else if (v < 3) l.coll.pop()
        else if (v < 5) l.coll.shift()
        else l.coll.splice(op.b % l.coll.length, 1)
        break
      }
      case 'listMove': case 'listSwap': {
        const l = pickBy(col.lists.filter(x => x.coll.length > 1), op.a)
        if (!l) break
        const i = op.b % l.coll.length
        const j = op.c % l.coll.length
        if (op.k === 'listMove') l.coll.move(i, j)
        else l.coll.swap(i, j)
        break
      }
      case 'listSet': {
        const l = pickBy(col.lists.filter(x => x.coll.length > 0), op.a)
        if (!l) break
        l.coll.set(op.b % l.coll.length, makeItem(col, l.item, rng, op.c))
        break
      }
      case 'replaceByCopy': {
        const m = pickBy(col.models.filter(x => x.via !== null), op.a)
        if (!m || !m.via) break
        const snap = api.getSnapshot(m.inst)
        const copy = primary.create(types[m.spec.name], snapshotToInput(schema, m.spec.name, snap))
        const v = m.via
        if (v.kind === 'list') v.coll.set(v.coll.indexOf(m.inst), copy)
        else if (v.kind === 'map') {
          const entry = (Array.from(v.coll.entries()) as any[]).find(([, x]) => x === m.inst)
          if (entry) v.coll.set(entry[0], copy)
        } else v.owner[v.field] = copy
        break
      }
      case 'moveAcross': {
        const src = pickBy(col.models.filter(x => x.via !== null), op.a)
        if (!src || !src.via) break
        const sub = subtreeOf(schema, src)
        const dests = col.slots.filter(s => s !== src.via && s.target === src.spec.name && !sub.has(s.owner) && !(s.kind === 'list' && s.coll === src.via!.coll))
        const dst = pickBy(dests, op.b)
        if (!dst) break
        if (dst.kind === 'list') dst.coll.insert(op.c % (dst.coll.length + 1), src.inst)
        else if (dst.kind === 'map') dst.coll.set(`k${op.c % 5}`, src.inst)
        else dst.owner[dst.field] = src.inst
        break
      }
      case 'addThenRemove': {
        const l = pickBy(col.lists, op.a)
        const m = pickBy(col.maps, op.b)
        if (l && op.c % 2 === 0) {
          l.coll.push(makeItem(col, l.item, rng, op.d))
          l.coll.pop()
        } else if (m) {
          const key = `k${op.c % 5}`
          if (!m.coll.has(key)) {
            m.coll.set(key, makeItem(col, m.item, rng, op.d))
            m.coll.delete(key)
          }
        }
        break
      }
      case 'addThenFill': {
        const l = pickBy(col.lists.filter(x => x.item.k === 'model'), op.a)
        if (!l || l.item.k !== 'model') break
        const x = make(col, l.item.name, rng, true)
        l.coll.push(x)
        const spec = modelOf(schema, l.item.name)
        for (const f of spec.fields) {
          if (f.spec.k === 'str' || f.spec.k === 'num' || f.spec.k === 'bool') x[f.name] = primValue(f.spec.k, op.b + f.name.length)
          else if (f.spec.k === 'list' && f.spec.item.k !== 'model') x[f.name].push(primValue(f.spec.item.k, op.c))
        }
        break
      }
      case 'mapSet': {
        const m = pickBy(col.maps, op.a)
        if (!m) break
        m.coll.set(`k${op.c % 5}`, makeItem(col, m.item, rng, op.b))
        break
      }
      case 'mapDelete': {
        const m = pickBy(col.maps.filter(x => x.coll.size > 0), op.a)
        if (!m) break
        const keys = Array.from(m.coll.keys()) as string[]
        m.coll.delete(keys[op.b % keys.length])
        break
      }
      case 'mapReinsert': {
        const m = pickBy(col.maps.filter(x => x.coll.size > 0), op.a)
        if (!m) break
        const keys = Array.from(m.coll.keys()) as string[]
        const key = keys[op.b % keys.length]
        const v = m.coll.get(key)
        m.coll.delete(key)
        m.coll.set(key, v)
        break
      }
      case 'setAdd': case 'setDelete': {
        const s = pickBy(col.sets, op.a)
        if (!s) break
        const v = primValue(s.item, op.b)
        if (op.k === 'setAdd') s.coll.add(v)
        else s.coll.delete(v)
        break
      }
      case 'refSet': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'ref').map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (!t) break
        const target = pickBy(col.models.filter(x => x.spec.name === (t.f.spec as any).target), op.b)
        if (target) t.m.inst[t.f.name] = target.inst
        break
      }
      case 'refNull': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'ref' && f.spec.nullify).map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (t) t.m.inst[t.f.name] = null
        break
      }
      case 'deleteTarget': {
        const refs: string[] = []
        scanWire(primary.getHydration().state, [], refs)
        const referenced = new Set(refs)
        const removable = col.models.filter(x => x.via !== null && x.via.kind !== 'req')
        const preferred = removable.filter(x => referenced.has(api.idOf(x.inst)))
        const m = pickBy(preferred.length > 0 && op.d % 4 !== 0 ? preferred : removable, op.a)
        if (!m || !m.via) break
        const v = m.via
        if (v.kind === 'list') v.coll.splice(v.coll.indexOf(m.inst), 1)
        else if (v.kind === 'map') {
          const entry = (Array.from(v.coll.entries()) as any[]).find(([, x]) => x === m.inst)
          if (entry) v.coll.delete(entry[0])
        } else v.owner[v.field] = null
        break
      }
      case 'nested': {
        try {
          primary.step(() => runOps(op.ops || [], op.throws ? (op.ops || []).length : null))
        } catch (e) {
          expectRefuse = true
        }
        break
      }
      case 'autorunCreate': {
        if (autoruns.length < 6) createAutorun(op.a, true)
        break
      }
      case 'autorunDispose': {
        const a = pickBy(autoruns.filter(x => !x.disposed), op.a)
        if (a) {
          a.dispose()
          a.disposed = true
        }
        break
      }
      case 'readDead': {
        const dead = pickBy(graveyard, op.a)
        if (!dead) break
        if (api.isAlive(dead)) failures.push('a dead instance reports isAlive() === true')
        try {
          api.idOf(dead)
          failures.push('reading the id of a dead instance did not throw')
        } catch (e: any) {
          if (!(e instanceof api.CrafterError) || e.code !== 'DEAD_INSTANCE') failures.push(`dead instance read threw ${e && e.code}, expected DEAD_INSTANCE`)
        }
        break
      }
    }
  }

  const runOps = (ops: Op[], throwAfter: number | null): void => {
    for (let i = 0; i < ops.length; i++) {
      if (throwAfter === i) throw new Error('boom')
      runOp(ops[i])
    }
    if (throwAfter !== null && throwAfter >= ops.length) throw new Error('boom')
  }

  // ----- the steps -------------------------------------------------------------------------------
  const unchangedReplicaWire = (): string => fingerprint(replica.getHydration().state)

  for (let si = 0; si < c.steps.length; si++) {
    const step = c.steps[si]
    const at = `step ${si}`
    if (step.autorunBefore !== null) createAutorun(step.autorunBefore, false)

    const before = snapshotState()
    const runsBefore = autoruns.map(a => a.runs)
    const lastBefore = autoruns.map(a => a.last)
    const disposedBefore = autoruns.map(a => a.disposed)
    const aliveBefore = autoruns.length
    batches.length = 0
    expectRefuse = false
    let error: any = null
    try {
      primary.step(() => {
        runOps(step.ops, step.throwAfter)
        for (let i = 0; i < aliveBefore; i++) if (autoruns[i].runs !== runsBefore[i]) failures.push(`autorun ${i} ran during a step`)
      })
    } catch (e) {
      error = e
    }
    const accepted = error === null
    const refusedExpected = step.throwAfter !== null || expectRefuse
    if (refusedExpected && accepted) return `${at}: a step that must be refused (throw or failed nested step) was accepted`
    if (failures.length > 0) return `${at}: ${failures.join('; ')}`

    const after = snapshotState()
    const fresh = autoruns.filter(a => a.fresh)

    if (!accepted) {
      const isBoom = error instanceof Error && error.message === 'boom'
      if (!isBoom && !(error instanceof api.CrafterError)) return `${at}: refused with an error that is not a CrafterError: ${error && error.stack ? error.stack : error}`
      if (batches.length > 0) return `${at}: a refused step emitted a batch`
      if (after.print !== before.print) return `${at}: a refused step changed the state`
      if (after.batch !== before.batch) return `${at}: a refused step consumed a batch number`
      if (after.col.models.length !== before.col.models.length || after.col.models.some((m, i) => m.inst !== before.col.models[i].inst)) {
        return `${at}: a refused step changed the instances (identity lost)`
      }
      for (const [inst, id] of before.ids) if (after.ids.get(inst) !== id) return `${at}: a refused step changed an id`
      for (let i = 0; i < runsBefore.length; i++) if (autoruns[i].runs !== runsBefore[i]) return `${at}: autorun ${i} ran on a refused step`
      for (const a of fresh) {
        if (a.runs !== 0) return `${at}: an autorun created in a refused step ran`
        a.disposed = true
        a.fresh = false
      }
      if (unchangedReplicaWire() !== fingerprint(before.wire)) return `${at}: replica diverged on a refused step`
      continue
    }

    // accepted
    const changed = after.print !== before.print
    if (batches.length > 1) return `${at}: ${batches.length} batches for one root step`
    if (changed && batches.length === 0) return `${at}: the state changed but no batch was emitted`
    if (!changed && batches.length === 1) return `${at}: nothing changed but a batch was emitted: ${JSON.stringify(batches[0].patches)}`

    if (batches.length === 1) {
      const b = batches[0]
      if (b.id !== before.batch + 1 || primary.batchId !== b.id) return `${at}: batch id ${b.id}, expected ${before.batch + 1}`
      if (b.origin !== 'p') return `${at}: batch origin ${b.origin}`
      if (b.patches.length === 0) return `${at}: an empty batch was emitted`
      let replayed: any
      try {
        replayed = applyPatches(before.wire, clone(b.patches))
      } catch (e: any) {
        return `${at}: the batch does not apply to the previous state: ${e.message}\npatches: ${JSON.stringify(b.patches)}`
      }
      if (fingerprint(replayed) !== fingerprint(after.wire)) {
        return `${at}: batch replayed on the previous state differs from the new state\npatches: ${JSON.stringify(b.patches)}\nexpected: ${fingerprint(after.wire)}\ngot:      ${fingerprint(replayed)}`
      }
      if (!Array.isArray(b.inverse)) return `${at}: no inverse batch although the container asked for it`
      let undone: any
      try {
        undone = applyPatches(after.wire, clone(b.inverse))
      } catch (e: any) {
        return `${at}: the inverse batch does not apply: ${e.message}\ninverse: ${JSON.stringify(b.inverse)}`
      }
      if (fingerprint(undone) !== fingerprint(before.wire)) {
        return `${at}: inverse batch does not give back the previous state\ninverse: ${JSON.stringify(b.inverse)}\nexpected: ${fingerprint(before.wire)}\ngot:      ${fingerprint(undone)}`
      }
      try {
        replica.applyBatch(clone(b))
      } catch (e: any) {
        return `${at}: replica rejected the batch: ${e && e.message}`
      }
      const rh = replica.getHydration()
      if (rh.batch !== b.id) return `${at}: replica batch number ${rh.batch}, expected ${b.id}`
      if (fingerprint(rh.state) !== fingerprint(after.wire)) return `${at}: replica differs from the primary after applyBatch`
      if (fingerprint(replica.getSnapshot()) !== fingerprint(toUserSnapshot(after.wire))) return `${at}: replica user snapshot differs`
    } else if (after.batch !== before.batch) {
      return `${at}: batch number moved without a batch`
    }

    if (fingerprint(primary.getSnapshot()) !== fingerprint(toUserSnapshot(after.wire))) {
      return `${at}: user snapshot differs from the wire form\nsnapshot: ${fingerprint(primary.getSnapshot())}\nwire:     ${fingerprint(toUserSnapshot(after.wire))}`
    }

    const ids: string[] = []
    const refs: string[] = []
    scanWire(after.wire, ids, refs)
    if (new Set(ids).size !== ids.length) return `${at}: duplicate ids in the model`
    for (const r of refs) if (!ids.includes(r)) return `${at}: dangling reference ${r} in an accepted state`

    const alive = new Set(after.col.models.map(m => m.inst))
    for (const inst of alive) {
      if (!api.isAlive(inst)) return `${at}: a published instance is not alive`
      const was = before.ids.get(inst)
      if (was !== undefined && was !== api.idOf(inst)) return `${at}: an instance changed its id`
    }
    for (const m of before.col.models) {
      if (alive.has(m.inst)) continue
      if (api.isAlive(m.inst)) return `${at}: a removed instance is still alive after the commit`
      try {
        api.idOf(m.inst)
        return `${at}: a dead instance can still be read`
      } catch (e: any) {
        if (!(e instanceof api.CrafterError) || e.code !== 'DEAD_INSTANCE') return `${at}: dead instance threw ${e && e.code}, expected DEAD_INSTANCE`
      }
      graveyard.push(m.inst)
      if (graveyard.length > 30) graveyard.shift()
    }

    // autoruns
    for (let i = 0; i < autoruns.length; i++) {
      const a = autoruns[i]
      if (a.error) return `${at}: autorun ${i} threw while reading: ${a.error && a.error.stack ? a.error.stack : a.error}`
      const now = a.disposed ? null : readPlan(schema, api, primary.root, a.ints)
      if (a.fresh) {
        if (a.disposed) {
          if (a.runs !== 0) return `${at}: a disposed autorun ran`
        } else {
          if (a.runs !== 1) return `${at}: autorun ${i} created in the step must run exactly once after the commit, ran ${a.runs}`
          if (a.last !== now) return `${at}: autorun ${i} first run did not see the committed state`
        }
        a.fresh = false
        continue
      }
      const delta = a.runs - runsBefore[i]
      if (disposedBefore[i] || a.disposed) {
        if (delta !== 0) return `${at}: disposed autorun ${i} ran`
        continue
      }
      if (delta > 1) return `${at}: autorun ${i} ran ${delta} times for one commit`
      if (delta === 0 && now !== lastBefore[i]) return `${at}: autorun ${i} was not woken although what it reads changed\nbefore: ${lastBefore[i]}\nnow:    ${now}`
      if (delta === 1) {
        if (a.last !== now) return `${at}: autorun ${i} ran on a state that is not the committed one`
        if (now === lastBefore[i]) return `${at}: autorun ${i} ran although what it reads did not change (${now})`
      }
    }
  }
  return null
}
